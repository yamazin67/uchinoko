import { add, clock, dow, hm, hol, isOn, jp, md } from './dates';

/* 急な熱・園からの呼び出し。ひとつの体調不良を1件で持つ
   {id, kid, from:'call'園から電話 'home'家で気づいた, date, time, why, who:迎えに行く人, eta:着く時間, both:きょうだいも一緒に帰る, was:取り消したお願いの相手,
    log:[{d, t, c:体温, memo}], ill:病名, onset:出はじめた日, down:下がった日, small:幼児か, care:{日付:家で見る人}, back:園に行く日, told:['予定id|日付'], old:もとの担当} */
export const WHY = [['heat', '熱'], ['belly', '吐いた・おなか'], ['hurt', 'けが'], ['etc', 'そのほか']];
export const ILL = [['', 'まだ分からない'], ['flu', 'インフルエンザ'], ['cov', '新型コロナ'], ['etc', 'そのほか']];
const kidName = (s, c) => s.kids.find((k) => k.id === c.kid)?.name || '';
const man = (s, id) => s.people.find((p) => p.id === id)?.name || '';

// 園がある日か。土曜は、送り迎えを決めている家だけ
export const opens = (s, d, kid) =>
  dow(d) !== 0 && !hol(d) && (dow(d) !== 6 || !!(s.rota.send[6] || s.rota.pick[6])) && !s.events.some((e) => e.off && (e.kid === 'all' || e.kid === kid) && isOn(e, d));
export const nextOpen = (s, d, kid) => {
  for (let i = 1; i < 40; i++) if (opens(s, add(d, i), kid)) return add(d, i);
  return add(d, 1);
};

/* 園に行けるようになる、いちばん早い日。学校保健安全法施行規則 第19条の日数から出す（はじまりの日と下がった日は0日目）
   インフルエンザ：発症して5日、かつ熱が下がって2日（幼児は3日）が過ぎてから　新型コロナ：発症して5日、かつ軽くなって1日が過ぎてから */
export const goBack = (c, day = '') => {
  if (c.ill !== 'flu' && c.ill !== 'cov') return '';
  const n = c.ill === 'cov' ? 2 : c.small ? 4 : 3;
  const a = add(c.onset, 6);
  const b = c.down ? add(c.down, n) : day ? add(day, n) : '';
  return b > a ? b : a;
};
const firstOff = (c) => (c.from === 'home' ? c.date : add(c.date, 1));
export const lastOff = (c) => {
  if (c.back) return add(c.back, -1);
  const est = goBack(c);
  return [firstOff(c), ...Object.keys(c.care), ...(est ? [add(est, -1)] : [])].sort().pop();
};
export const sickOn = (s, d, kid) => s.sick.find((c) => c.kid === kid && d >= firstOff(c) && d <= lastOff(c)) || null;
// まだ終わっていないもの。決めないまま3日たったら、おわったことにする
export const isLive = (c, day) => day >= c.date && (c.back ? day < c.back : day <= add(lastOff(c), 3));
export const live = (s, day) => s.sick.filter((c) => isLive(c, day));
export const away = (s, e, d) => s.sick.some((c) => c.told.includes(e.id + '|' + d));

// だれが見るかを決める日。きょうと、つぎに園がある日。休む日数が決まっている病気なら、その間の全部
export const needs = (s, c, day) => {
  const l = [];
  if (day >= firstOff(c) && opens(s, day, c.kid)) l.push(day);
  l.push(nextOpen(s, day, c.kid));
  for (let d = nextOpen(s, l[l.length - 1], c.kid); l.length < 7 && d < goBack(c, day); d = nextOpen(s, d, c.kid)) l.push(d);
  return l.filter((d) => !c.back || d <= c.back);
};
export const dayWord = (d, day) => (d === day ? 'きょう' : d === add(day, 1) ? 'あした' : jp(d));

/* 番。4月からの「迎えに行った日」と「家で見た日」を合わせて、少ない人が次になる */
const april = (d) => (+d.slice(0, 4) - (d.slice(5) < '04-01' ? 1 : 0)) + '-04-01';
export const team = (s) => {
  const t = s.people.filter((p) => s.team.includes(p.id));
  return t.length ? t : s.people.slice(0, 2);
};
export const tally = (s, day) => {
  const from = april(day);
  return s.people.map((p) => {
    const go = [...new Set(s.sick.filter((c) => c.from === 'call' && c.who === p.id && c.date >= from).map((c) => c.date))];
    const stay = [...new Set(s.sick.flatMap((c) => Object.keys(c.care).filter((d) => c.care[d] === p.id && d >= from)))];
    const all = [...new Set([...go, ...stay])].sort();
    return { ...p, go: go.length, stay: stay.length, days: all.length, last: all.pop() || '' };
  });
};
const inTeam = (s, day) => tally(s, day).filter((p) => team(s).some((q) => q.id === p.id));
const order = (t) => [...t].sort((a, b) => a.days - b.days || (a.last < b.last ? -1 : a.last > b.last ? 1 : 0));
// まだ決めていない日を、番の順にうめる
export const fill = (s, c, day) => {
  for (const d of needs(s, c, day)) if (!c.care[d] && c.back !== d) c.care[d] = order(inTeam(s, day))[0].id;
};
export const nextUp = (s, day) => {
  const t = inTeam(s, day);
  const l = order(t);
  if (l.length < 2 || l.every((p) => !p.days)) return { id: '', text: '' };
  const [a, b] = l;
  const sum = t.map((p) => p.name + ' ' + p.days + '日').join('、');
  if (a.days === b.days && a.last === b.last) return { id: '', text: '4月から動いた日は、' + sum + 'で同じです。' };
  return { id: a.id, text: '4月から動いた日は、' + sum + (a.days === b.days ? '。前は' + [...l].sort((x, y) => (x.last < y.last ? 1 : -1))[0].name + 'でした' : '') + '。順番だと、' + a.name + 'です。' };
};

// つぶれそうな予定。毎年のもの（誕生日など）は出さない
export const hits = (s, c, day) => {
  const l = [];
  const end = [lastOff(c), add(day, 7)].sort()[0];
  for (let d = c.date > day ? c.date : day; d <= (end > day ? end : day); d = add(d, 1))
    for (const e of s.events) if (!e.off && e.rep !== 'y' && (e.kid === c.kid || e.kid === 'all') && isOn(e, d) && (e.rep || e.date === d || d === day)) l.push({ e, d });
  return l.slice(0, 6);
};

export const lastLog = (c) => [...c.log].filter((x) => x.c).sort((a, b) => (a.d + a.t < b.d + b.t ? 1 : -1))[0] || null;
const temp = (x) => Number(x).toFixed(1) + '℃';
export const logText = (x) => md(x.d) + ' ' + clock(x.t) + (x.c ? '　' + temp(x.c) : '') + (x.memo ? '　' + x.memo : '');
const state = (c) => {
  const x = c.log.find((y) => y.c);
  return { heat: '熱' + (x ? '（' + temp(x.c) + '）' : '') + 'です', belly: '吐いたり、おなかをこわしたりしています', hurt: 'けがをしました', etc: '体調がよくないようです' }[c.why];
};
export const headText = (c, day) => {
  const x = lastLog(c);
  const on = (d) => (d === day ? '' : md(d) + ' ');
  return on(c.date) + clock(c.time) + (c.from === 'call' ? ' 園から電話' : ' 家で気づいた') + '\n' + (x ? '体温 ' + temp(x.c) + '（' + on(x.d) + clock(x.t) + '）' : WHY.find((w) => w[0] === c.why)[1]);
};

/* 送る文。送る前に、画面で直せる */
export const familyText = (s, c, day) => {
  const l = [(c.from === 'call' ? '園から電話がありました。' : '') + kidName(s, c) + 'が' + state(c) + '。'];
  if (c.from === 'call' && c.date === day) {
    l.push('お迎え：' + (man(s, c.who) || 'まだ決まっていません') + (c.eta ? '（' + clock(c.eta) + 'ごろ着く予定）' : ''));
    if (c.both && s.kids.length > 1) l.push(s.kids.filter((k) => k.id !== c.kid).map((k) => k.name).join('・') + 'も一緒に帰ります。');
    if (c.was && man(s, c.was)) l.push(man(s, c.was) + 'にお願いしていたお迎えは、なしでお願いします。');
  }
  for (const d of needs(s, c, day)) if (c.care[d]) l.push(dayWord(d, day) + 'は、' + man(s, c.care[d]) + 'が家で見ます。');
  if (c.back) l.push(dayWord(c.back, day) + 'から園に行きます。');
  const b = goBack(c, day);
  if (!c.back && b) l.push('園に行けるのは、早くて' + jp(b) + 'です。');
  return l.join('\n');
};
export const workText = (c, d, day) =>
  d === c.date && c.from === 'call' && d === day
    ? 'お疲れさまです。\n子どもが園で' + { heat: '熱を出し', belly: '体調をくずし', hurt: 'けがをし', etc: '体調をくずし' }[c.why] + '、迎えに行くことになりました。\n急で申し訳ありませんが、本日は早退させてください。\nよろしくお願いします。'
    : 'お疲れさまです。\n子どもの体調不良のため、' + (d === day ? '本日' : jp(d)) + 'はお休みをいただきたく、ご連絡しました。\nご迷惑をおかけしますが、よろしくお願いします。';
export const lessonText = (s, c, e, d) => 'お世話になっております。\n' + kidName(s, c) + 'の体調がよくないため、' + jp(d) + (e.time ? ' ' + clock(e.time) : '') + 'の「' + e.name + '」をお休みします。\nよろしくお願いします。';
export const doctorText = (s, c) => {
  const l = [...c.log].sort((a, b) => (a.d + a.t < b.d + b.t ? -1 : 1));
  return [kidName(s, c) + 'の体調の記録', 'はじまり：' + jp(c.date) + ' ' + clock(c.time) + '　' + WHY.find((w) => w[0] === c.why)[1], ...(l.length ? ['', ...l.map(logText)] : []), ...(c.down ? ['', (c.ill === 'cov' ? '軽くなった日：' : '熱が下がった日：') + jp(c.down)] : [])].join('\n');
};

// 前の日の夜と当日の朝に添える1行。まだ決めていないことは、つぎの日の分だけ出す
export const sickLines = (s, d, base, eve) =>
  s.sick.flatMap((c) => {
    const n = kidName(s, c);
    if (!n) return [];
    if (c.care[d] && !(c.back && d >= c.back)) return [n + 'はお休み' + (man(s, c.care[d]) ? '（見る人：' + man(s, c.care[d]) + '）' : '')];
    if (c.back === d) return [n + 'は、' + (eve ? 'あした' : 'きょう') + 'から園に行きます'];
    if (eve && d === add(base, 1) && isLive(c, base) && !c.back && opens(s, d, c.kid) && !(goBack(c) > d)) return [n + 'のあしたが、まだ決まっていません'];
    return [];
  });

export const soon = (min, now = new Date()) => {
  const t = new Date(Math.ceil((now.getTime() + min * 6e4) / 3e5) * 3e5);
  return t.getDate() === now.getDate() ? hm(t) : '23:55';
};
export const readTemp = (t) => {
  const x = String(t || '').replace(/[０-９．]/g, (c) => (c === '．' ? '.' : String.fromCharCode(c.charCodeAt(0) - 0xfee0))).replace(/[、,。]/, '.').replace(/[℃度\s]/g, '');
  if (!x) return 0;
  const n = /^\d{3}$/.test(x) ? +x / 10 : +x; // 382 と入れても 38.2 と読む
  return n >= 34 && n <= 43 ? Math.round(n * 10) / 10 : -1;
};
export const tidySick = (l, ok) =>
  (Array.isArray(l) ? l : []).filter((c) => c && c.id && c.kid && ok(c.date)).map((c) => {
    const t = (x, y) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(x) ? x : y);
    return {
      id: c.id, kid: c.kid, from: c.from === 'home' ? 'home' : 'call', date: c.date, time: t(c.time, '09:00'), why: WHY.some((w) => w[0] === c.why) ? c.why : 'etc',
      who: String(c.who || ''), eta: t(c.eta, ''), both: !!c.both, was: String(c.was || ''),
      log: (Array.isArray(c.log) ? c.log : []).filter((x) => x && ok(x.d) && t(x.t, '')).map((x) => ({ d: x.d, t: x.t, c: +x.c >= 34 && +x.c <= 43 ? +x.c : 0, memo: String(x.memo || '') })),
      ill: ILL.some((i) => i[0] === c.ill) ? c.ill : '', onset: ok(c.onset) ? c.onset : c.date, down: ok(c.down) ? c.down : '', small: c.small !== false,
      care: Object.fromEntries(Object.entries(c.care || {}).filter(([d, p]) => ok(d) && p)), back: ok(c.back) ? c.back : '', told: Array.isArray(c.told) ? c.told.map(String) : [], old: c.old || null,
    };
  });
