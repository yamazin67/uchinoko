import { W, add, at, clock, dow, hol, isOn, jp, md, num, today, uid } from './dates';
import { away, sickLines, sickOn, tidySick } from './call';
import { skyName, skyOn } from './sky';
import { tidyTv, tvBells } from './tv';

export const EMPTY = {
  v: 1,
  kids: [], // {id, name, face}
  people: [], // 送り迎えをする人 {id, name}
  turns: [], // 順番 {id, name, first, date}
  bag: [], // 毎週の持ち物 {id, name, kid, days, done}
  rota: { send: {}, pick: {} }, // 曜日ごとの担当 {1: 'p0'}
  duty: {}, // その日だけの変更 {'2026-12-24': {send, pick}}
  asks: {}, // お願い {'2026-12-24-pick': {to, time, kids, memo, st}}
  events: [], // {id, name, date, time, kid, bring, ready} ＋ end:何日も続くときの最後の日 / rep:'w'毎週 'y'毎年 / until:毎週の終わり / skip:その日だけ休み / off:園や学校が休み / bell:この予定だけのお知らせ
  sick: [], // 急な熱・園からの呼び出し（call.js）
  team: [], // 呼び出しの番に入る人。空なら、はじめのふたり
  media: [], // テレビ・タブレットの時間（tv.js）
  mlim: 0, // 1日のめやす（分）。0は決めない
  area: null, // 住んでいる地域 {code, name, pref, …}。緯度と経度は持たない
  follow: false, // 出かけた先の天気に合わせる
  ages: [], // イベントをさがす年れい
  note: { on: false, eve: '20:00', eveOn: true, morn: '07:00', mornOn: true, before: true, fam: true }, // fam:家族からのお知らせ（ホーム画面に置いたアプリだけ）
  posts: [], // 家族からすぐにお知らせを受けとる端末 {id, who, key, auth, tok}
  // ここから下は、この端末だけのこと
  me: '', // このスマホを使う人
  here: [], // この端末ではかり始めた、テレビの時間の番号
  share: null, // 家族との共有 {code:鍵, rev:預け先の版, doc:項目の集まり, n:変えた回数, sent:送った所, at:最後にそろえた時刻}
};

export const WHAT = { send: '送り', pick: '迎え' };
export const DO = { send: '送り', pick: 'お迎え' };
export const ST = { ask: '返事まち', ok: 'できます', ng: 'むずかしい' };

export const kidOf = (s, id) => s.kids.find((k) => k.id === id);
export const kidName = (s, id) => (id === 'all' ? 'みんな' : kidOf(s, id)?.name || 'みんな');
export const personName = (s, id) => s.people.find((p) => p.id === id)?.name || '';

// 1日ごとに入れかわる順番
export const turnOrder = (t, kids, date) => {
  const n = kids.length;
  const i = Math.max(0, kids.findIndex((k) => k.id === t.first));
  const k = (((i + num(date) - num(t.date)) % n) + n) % n;
  return kids.map((_, j) => kids[(k + j) % n]);
};

// つぎにある日。続いている途中の予定は、はじまりの日を返す
export const nextOf = (e, day) => {
  if (!e.rep) return (e.end || e.date) >= day ? e.date : '';
  const from = e.date > day ? e.date : day;
  if (e.rep === 'w') {
    let d = add(from, (7 - ((num(from) - num(e.date)) % 7)) % 7);
    for (let i = 0; i < 60 && (!e.until || d <= e.until); i++, d = add(d, 7)) if (isOn(e, d)) return d;
    return '';
  }
  for (let i = 0; i < 366; i++) if (isOn(e, add(from, i))) return add(from, i);
  return '';
};
export const coming = (s, day) =>
  s.events.map((e) => ({ ...e, on: nextOf(e, day) })).filter((e) => e.on).sort((a, b) => (a.on + (a.time || '') < b.on + (b.time || '') ? -1 : 1));
export const repText = (e) => (e.rep === 'w' ? '毎週' + W[dow(e.date)] + '曜' + (e.until ? '（' + md(e.until) + 'まで）' : '') : e.rep === 'y' ? '毎年' : e.end ? md(e.date) + 'から' + md(e.end) + 'まで' : '');
// 冬休みや体調不良で、園や学校を休む日
export const restOf = (s, d, kid) => s.events.find((e) => e.off && (e.kid === 'all' || e.kid === kid) && isOn(e, d)) || (sickOn(s, d, kid) ? { name: '体調不良', sick: true } : null);
export const restAll = (s, d) => s.kids.length > 0 && s.kids.every((k) => restOf(s, d, k.id));

const usual = (s, d, w) => (dow(d) === 0 || hol(d) || restAll(s, d) ? '' : s.rota[w][dow(d)] || '');
export const dutyOf = (s, d) => {
  const x = s.duty[d] || {};
  const live = (id) => (s.people.some((p) => p.id === id) ? id : '');
  return {
    send: live(x.send !== undefined ? x.send : usual(s, d, 'send')),
    pick: live(x.pick !== undefined ? x.pick : usual(s, d, 'pick')),
  };
};
// いまの担当とずれたお願いは、もう無いものとして扱う
export const askOf = (s, d, w) => {
  const a = s.asks[d + '-' + w];
  return a && a.to === dutyOf(s, d)[w] ? a : null;
};
export const eventsOn = (s, d) =>
  s.events.filter((e) => isOn(e, d)).sort((a, b) => ((a.time || '') < (b.time || '') ? -1 : 1));
export const bagOn = (s, d, kid) => (restOf(s, d, kid) ? [] : s.bag.filter((b) => b.kid === kid && b.days.includes(dow(d))));

export const askText = (s, d, w, again) => {
  const a = s.asks[d + '-' + w];
  if (!a) return '';
  const who = a.kids.map((k) => kidOf(s, k)?.name).filter(Boolean).join('・');
  const head = jp(d) + (a.time ? ' ' + clock(a.time) : '') + ' に、' + (who ? who + 'の' : '') + DO[w];
  return (again ? '確認です。' + head + 'をお願いしています。よろしくお願いします。' : head + 'をお願いできますか？') + (a.memo ? '\n' + a.memo : '');
};

export const skyText = (k) => [k.text || skyName(k.code), k.max != null && '最高' + k.max + '℃', k.min != null && '最低' + k.min + '℃', k.pop != null && '雨や雪' + k.pop + '%'].filter(Boolean).join(' ');
export const dayText = (s, d, k) => {
  const l = [jp(d)];
  if (k) l.push('天気：' + skyText(k));
  const o = dutyOf(s, d);
  for (const w of ['send', 'pick']) {
    if (o[w]) {
      const a = askOf(s, d, w);
      l.push(DO[w] + '：' + personName(s, o[w]) + (a?.time ? ' ' + clock(a.time) : ''));
    }
  }
  for (const x of sickLines(s, d, '', false)) l.push(x);
  for (const e of eventsOn(s, d)) l.push('予定：' + (e.time ? clock(e.time) + ' ' : '') + e.name + (e.kid !== 'all' ? '（' + kidName(s, e.kid) + '）' : '') + (e.off ? '　園・学校はお休み' : '') + (away(s, e, d) ? '　休みます' : '') + (e.bring ? '　持ち物 ' + e.bring : ''));
  for (const k of s.kids) {
    const b = bagOn(s, d, k.id);
    if (b.length && !hol(d)) l.push(k.name + 'の持ち物：' + b.map((x) => x.name).join('、'));
  }
  return l.join('\n');
};

const kidsBag = (s, d) => (hol(d) ? [] : [...new Set(s.kids.flatMap((k) => bagOn(s, d, k.id).map((b) => b.name)))]);
const dutyLine = (s, d) => {
  const o = dutyOf(s, d);
  return ['send', 'pick']
    .filter((w) => o[w])
    .map((w) => {
      const a = askOf(s, d, w);
      return DO[w] + 'は' + personName(s, o[w]) + (a?.time ? '（' + clock(a.time) + '）' : '') + (a?.st === 'ask' ? '・返事まち' : '');
    })
    .join('、');
};
// お知らせを出す予定。予定ごとに決めてあればそれに、なければ全体の設定に合わせる。何日も続くものは初日だけ
export const rings = (e, x, n) => (e.bell ? e.bell.includes(x) : x === 'eve' ? n.eveOn : x === 'morn' ? n.mornOn : false);
const eventLine = (s, d, x, bring) =>
  eventsOn(s, d).filter((e) => (e.rep || e.date === d) && !away(s, e, d) && rings(e, x, s.note)).map((e) => (e.time ? clock(e.time) + ' ' : '') + e.name + (bring && e.bring ? '（' + e.bring + '）' : '')).join('、');

/* これから出すお知らせを全部ならべる。1日ぶんは1通にまとめる。
   iPhoneが予約できるのは64通までなので、近いものから60通だけにする */
export const DAYS = 28;
export function plan(s, now = new Date(), sky = null) {
  const n = s.note;
  const out = tvBells(s, now.getTime());
  const cut = (l) => l.filter((x) => x.at.getTime() > now.getTime() + 5000).sort((a, b) => a.at - b.at).slice(0, 60);
  if (!n.on) return cut(out);

  const base = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((x) => String(x).padStart(2, '0')).join('-');
  for (let i = 0; i < DAYS; i++) {
    const d = add(base, i);
    const duty = dutyLine(s, d);
    // 天気は、出す時刻から見て新しい予報（20時間以内）があるときだけ添える
    const air = (t) => {
      const k = skyOn(sky, d), old = k ? t - new Date(sky.at) : 0;
      return k && old >= 0 && old <= 20 * 36e5 ? '天気：' + (k.text || skyName(k.code)) + (k.pop != null ? ' ' + k.pop + '%' : '') + '（' + +sky.at.slice(11, 13) + '時の予報）' : '';
    };
    const bags = n.eveOn ? kidsBag(s, d).join('、') : '';
    const eve = [...(n.eveOn ? sickLines(s, d, base, true) : []), eventLine(s, d, 'eve', true), n.eveOn && duty, bags && '持ち物：' + bags].filter(Boolean);
    if (eve.length) {
      const t = at(add(d, -1), n.eve);
      out.push({ at: t, title: 'あした ' + md(d) + ' のこと', body: [...eve, air(t)].filter(Boolean).join('\n'), d });
    }
    const morn = [...(n.mornOn ? sickLines(s, d, base, false) : []), eventLine(s, d, 'morn', false), n.mornOn && duty].filter(Boolean);
    if (morn.length) {
      const t = at(d, n.morn);
      out.push({ at: t, title: 'きょう ' + md(d) + ' のこと', body: [...morn, air(t)].filter(Boolean).join('\n'), d });
    }
    for (const e of eventsOn(s, d)) {
      if (e.time && (e.rep || e.date === d) && !away(s, e, d) && rings(e, 'hour', n)) out.push({ at: new Date(at(d, e.time).getTime() - 36e5), title: 'まもなく ' + e.name, body: clock(e.time) + 'から' + (e.kid === 'all' ? '' : '　' + kidName(s, e.kid)) + (e.bring ? '\n持ち物：' + e.bring : ''), d });
    }
    if (n.before) {
      for (const w of ['send', 'pick']) {
        const a = askOf(s, d, w);
        if (a?.time && a.st !== 'ng') {
          out.push({ at: new Date(at(d, a.time).getTime() - 36e5), title: 'まもなく' + DO[w] + 'です', body: clock(a.time) + ' ' + personName(s, a.to) + (a.st === 'ask' ? '（まだ返事がありません）' : ''), d });
        }
      }
    }
  }
  return cut(out);
}

// 保存されていた内容を、今の形にそろえる。知らない項目や壊れた項目で止まらないようにする
export function tidy(x) {
  const o = x && typeof x === 'object' ? x : {};
  const arr = (a) => (Array.isArray(a) ? a.filter((y) => y && typeof y === 'object') : []);
  const s = { ...EMPTY, ...o };
  s.kids = arr(o.kids).filter((k) => k.id && k.name);
  s.people = arr(o.people).filter((p) => p.id && p.name);
  s.turns = arr(o.turns).filter((t) => t.id && t.name && t.date);
  s.bag = arr(o.bag).filter((b) => b.id && b.name && Array.isArray(b.days)).map((b) => ({ ...b, done: Array.isArray(b.done) ? b.done : [] }));
  const ok = (d) => typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d) && !isNaN(num(d)) && add(d, 0) === d;
  s.events = arr(o.events).filter((e) => e.id && e.name && ok(e.date)).map((e) => {
    const x = { ...e, name: String(e.name), kid: e.kid || 'all', bring: String(e.bring || ''), time: /^([01]\d|2[0-3]):[0-5]\d$/.test(e.time) ? e.time : '', rep: e.rep === 'w' || e.rep === 'y' ? e.rep : '' };
    x.end = !x.rep && ok(e.end) && e.end > e.date ? e.end : '';
    x.until = x.rep === 'w' && ok(e.until) && e.until >= e.date ? e.until : '';
    x.skip = Array.isArray(e.skip) ? e.skip.filter(ok) : [];
    x.off = !!e.off;
    x.bell = Array.isArray(e.bell) ? e.bell.filter((b) => ['eve', 'morn', 'hour'].includes(b)) : null;
    return x;
  });
  s.sick = tidySick(o.sick, ok);
  s.team = Array.isArray(o.team) ? o.team : [];
  s.media = tidyTv(o.media, ok);
  s.mlim = +o.mlim > 0 ? +o.mlim : 0;
  s.posts = arr(o.posts).filter((p) => p.id && p.key && p.auth && p.tok);
  s.me = String(o.me || '');
  s.here = Array.isArray(o.here) ? o.here : [];
  s.share = o.share?.code && o.share.doc ? o.share : null;
  s.rota = { send: { ...(o.rota?.send || {}) }, pick: { ...(o.rota?.pick || {}) } };
  s.duty = { ...(o.duty || {}) };
  s.asks = { ...(o.asks || {}) };
  s.area = o.area?.code && o.area.name && o.area.c10 && o.area.office && Array.isArray(o.area.spots) && Array.isArray(o.area.weeks) ? o.area : null;
  s.ages = Array.isArray(o.ages) ? o.ages : [];
  s.follow = !!o.follow;
  s.note = { ...EMPTY.note, ...(o.note || {}) };
  return s;
}
// 古い送り迎えの記録やチェックは90日で片づける（予定は残す）
export function sweep(s, t = today()) {
  const old = add(t, -90);
  for (const k of Object.keys(s.duty)) if (k < old) delete s.duty[k];
  for (const k of Object.keys(s.asks)) if (k.slice(0, 10) < old) delete s.asks[k];
  s.sick = s.sick.filter((c) => c.date >= add(t, -400)); // 番は4月から数えるので、1年と少し残す
  s.media = s.media.filter((m) => m.d >= add(t, -60));
  s.here = s.here.filter((id) => s.media.some((m) => m.id === id && m.d >= add(t, -2)));
  for (const b of s.bag) b.done = b.done.filter((d) => d >= add(t, -7));
  return s;
}

/* 家族に渡す・控えをとる。内容をひとつの文にする。お知らせの設定と、チェックの印は入れない */
const MARK = 'UCHINOKO:';
export function pack(s, t = today()) {
  const from = add(t, -60);
  const thin = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v && !(Array.isArray(v) && !v.length)));
  const late = (o, n) => Object.fromEntries(Object.entries(o).filter(([k]) => k.slice(0, 10) >= add(t, n)));
  const o = {
    v: 1, at: t, kids: s.kids, people: s.people, turns: s.turns, rota: s.rota, area: s.area, ages: s.ages, team: s.team,
    sick: s.sick.map(({ old, ...c }) => thin(c)).map((c) => ({ ...c, small: s.sick.find((x) => x.id === c.id).small })),
    bag: s.bag.map(({ done, ...b }) => b),
    duty: late(s.duty, 0), asks: late(s.asks, 0),
    events: s.events.filter((e) => e.rep || (e.end || e.date) >= from).map(({ ready, bell, ...e }) => thin(e)),
  };
  return 'うちの子ノートの内容です（' + md(t) + '）。\nアプリの「せってい」の「受けとる」を押して、この文を全部貼りつけてください。\n' + MARK + JSON.stringify(o);
}
export function unpack(text) {
  const t = String(text || '');
  const i = t.indexOf(MARK);
  if (i < 0) return null;
  try {
    const x = JSON.parse(t.slice(t.indexOf('{', i), t.lastIndexOf('}') + 1));
    const s = tidy(x);
    return s.kids.length ? { ...s, at: x.at } : null;
  } catch {
    return null;
  }
}
// 今ある内容は変えずに、足りないものだけ足す。人は名前で見分ける
export function mix(s, x) {
  const kid = { all: 'all' }, man = { '': '' };
  for (const k of x.kids) {
    const same = s.kids.find((y) => y.name === k.name);
    const id = same?.id || ['k1', 'k2', 'k3', 'k4'].find((i) => !s.kids.some((y) => y.id === i));
    if (!same && id) s.kids.push({ ...k, id });
    kid[k.id] = id || '';
  }
  for (const p of x.people) {
    const same = s.people.find((y) => y.name === p.name);
    const id = same?.id || (s.people.some((y) => y.id === p.id) ? 'p' + uid() : p.id);
    if (!same) s.people.push({ ...p, id });
    man[p.id] = id;
  }
  let n = 0;
  for (const e of x.events) {
    if (s.events.some((y) => y.id === e.id || (y.date === e.date && y.name === e.name))) continue;
    s.events.push({ ...e, kid: kid[e.kid] || 'all', ready: false });
    n++;
  }
  for (const b of x.bag) {
    const k = kid[b.kid];
    if (!k || k === 'all' || s.bag.some((y) => y.name === b.name && y.kid === k)) continue;
    s.bag.push({ ...b, id: s.bag.some((y) => y.id === b.id) ? uid() + n : b.id, kid: k, done: [] });
    n++;
  }
  for (const t of x.turns) if (!s.turns.some((y) => y.name === t.name)) { s.turns.push({ ...t, id: uid() + n, first: kid[t.first] || s.kids[0].id }); n++; }
  for (const w of ['send', 'pick']) for (const [i, p] of Object.entries(x.rota[w])) if (!s.rota[w][i] && man[p]) { s.rota[w][i] = man[p]; n++; }
  for (const c of x.sick) {
    if (!kid[c.kid] || s.sick.some((y) => y.id === c.id || (y.kid === kid[c.kid] && y.date === c.date))) continue;
    s.sick.push({ ...c, kid: kid[c.kid], who: man[c.who] || '', was: man[c.was] || '', care: Object.fromEntries(Object.entries(c.care).map(([d, p]) => [d, man[p]]).filter((y) => y[1])) });
    n++;
  }
  if (!s.team.length) s.team = x.team.map((p) => man[p]).filter(Boolean);
  if (!s.area && x.area) s.area = x.area;
  return n;
}
export { isOn, uid };
