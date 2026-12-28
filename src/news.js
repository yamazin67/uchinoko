import { add, clock, isOn, jp, md } from './dates';
import { canon } from './sync';

/* 家族のスマホから届いた変更を、短い言葉にする */
const DO = { send: '送り', pick: 'お迎え' };
export function news(old, doc, got, s) {
  const kid = (id) => s.kids.find((k) => k.id === id)?.name || '';
  const l = [];
  const say = (rank, who, text) => { if (!l.some((x) => x.text === text)) l.push({ rank, who, text }); };
  for (const k of got) {
    const [w, id] = k.split('/');
    const now = doc[k], was = old[k]?.[1] ?? null;
    if (!now) continue;
    const v = now[1], who = now[2];
    if ((w === 'log' || w === 'care') && !old['sick/' + id]) continue; // はじめて届いた体調不良は、まとめて1件
    if (w === 'sick') {
      if (v && !was) say(0, who, kid(v.kid) + (v.from === 'call' ? 'のことで、園から電話がありました' : 'の体調不良を入れました'));
      else if (v?.back && v.back !== was?.back) say(2, who, kid(v.kid) + 'は' + md(v.back) + 'から園に行くことにしました');
    } else if (w === 'asks') {
      if (!v) continue;
      const [key, a] = v, what = md(key) + 'の' + DO[key.slice(11)];
      const st = was?.[1]?.st;
      if (a.st !== 'ask' && a.st !== st && s.people.some((p) => p.id === a.to)) say(1, who, what + 'は「' + (a.st === 'ok' ? 'できます' : 'むずかしい') + '」と返事しました');
      else if (!was) say(1, who, what + (a.time ? '（' + clock(a.time) + '）' : '') + 'のお願いを入れました');
    } else if (w === 'care') { if (v) say(2, who, md(v[1]) + 'に家で見る人を決めました'); }
    else if (w === 'log') { if (v) say(2, who, v[1].c ? '体温（' + v[1].c.toFixed(1) + '℃）を記録しました' : '体調を記録しました'); }
    else if (w === 'duty') { if (v) say(3, who, md(v[0]) + 'の' + DO[v[1]] + 'の担当を変えました'); }
    else if (w === 'events') say(3, who, '予定「' + (v || was)?.name + '」を' + (!v ? '消しました' : was ? 'なおしました' : '入れました'));
    else if (w === 'bag') say(4, who, '持ち物「' + (v || was)?.name + '」を' + (!v ? '消しました' : was ? 'なおしました' : '入れました'));
    else if (w === 'media') { if (v && !was && !v.end) say(4, who, 'テレビ・タブレットの時間をはかり始めました'); }
    else if (w === 'rota') say(4, who, 'いつもの送り迎えを変えました');
    else if (w === 'turns') say(5, who, '順番を変えました');
    else if (w === 'kids' || w === 'people') say(5, who, '名前とマークを変えました');
  }
  if (!l.length) return '';
  l.sort((a, b) => a.rank - b.rank);
  const by = s.people.find((p) => p.id === l[0].who)?.name;
  return (by && l[0].who !== s.me ? by + 'が、' : '') + l[0].text + (l.length > 1 ? '（ほか ' + (l.length - 1) + '件）' : '');
}

/* 家族のスマホへ、すぐに知らせること。was は変える前の内容 {項目の名前: 前の項目 か 0}
   急な熱、お願いと返事、きょうとあしたの変更だけ。ほかは、アプリをひらいたときにそろえば足りる */
export const WORTH = ['sick', 'asks', 'duty', 'events'];
const slim = (e) => e && canon([e.name, e.date, e.time, e.end, e.rep, e.until, e.skip, e.bring, e.kid, e.off]);
export function calls(was, doc, s, day) {
  const name = (id) => s.people.find((p) => p.id === id)?.name || '';
  const kid = (id) => s.kids.find((k) => k.id === id)?.name || 'お子さん';
  const by = name(s.me), next = add(day, 1);
  const word = (d) => (d === day ? 'きょう' : d === next ? 'あした' : jp(d));
  const one = [], all = [], asked = new Set();
  const list = Object.keys(was).map((k) => ({ w: k.slice(0, k.indexOf('/')), v: doc[k]?.[1] ?? null, old: was[k] ? was[k][1] : null, who: was[k] ? was[k][2] : '' })).filter((x) => canon(x.v) !== canon(x.old));
  for (const { v, old } of list.filter((x) => x.w === 'sick')) {
    const go = v?.who ? '迎えは' + name(v.who) + (v.eta ? '（' + clock(v.eta) + 'ごろ）' : '') : '';
    if (v?.from === 'call' && go) asked.add(v.date + '-pick');
    if (v && !old) all.push([v.from === 'call' ? kid(v.kid) + 'のことで、園から電話がありました。' + go : kid(v.kid) + 'が体調不良です。', v.date]);
    else if (v?.back && v.back !== old.back) all.push([kid(v.kid) + 'は、' + jp(v.back) + 'から園に行きます。', v.back]);
    else if (go && (v.who !== old.who || v.eta !== old.eta)) all.push([kid(v.kid) + 'の' + go + 'になりました。', v.date]);
  }
  for (const { v, old, who } of list.filter((x) => x.w === 'asks')) {
    const [key, a] = v || old, b = v && old ? old[1] : v ? null : a, d = key.slice(0, 10), what = word(d) + 'の' + DO[key.slice(11)];
    const g = 'ask-' + key;
    if (d < day) continue;
    // 前にお願いしていた人には、なくなったことを伝える
    if (b && b.st !== 'ng' && b.to !== s.me && (!v || a.to !== b.to)) one.push({ to: b.to, t: by + 'から', b: what + 'のお願いは、なくなりました。', d, g });
    if (!v) continue;
    asked.add(key);
    if (a.st === 'ask' && a.to !== s.me) one.push({ to: a.to, t: by + 'からお願い', b: [jp(d) + (a.time ? ' ' + clock(a.time) : '') + '　' + DO[key.slice(11)], a.kids.map(kid).join('・'), a.memo].filter(Boolean).join('\n'), d, g });
    else if (a.to === s.me && a.st !== 'ask' && b && a.st !== b.st) one.push({ to: who && who !== s.me ? who : '', t: by + 'の返事', b: what + 'は「' + (a.st === 'ok' ? 'できます' : 'むずかしい') + '」', d, g });
  }
  for (const { v } of list.filter((x) => x.w === 'duty')) if (v && [day, next].includes(v[0]) && !asked.has(v[0] + '-' + v[1])) all.push([word(v[0]) + 'の' + DO[v[1]] + 'は、' + (name(v[2]) || '担当なし') + 'に変わりました。', v[0]]);
  for (const { v, old } of list.filter((x) => x.w === 'events')) {
    if (slim(v) === slim(old)) continue;
    const d = [day, next].find((x) => (v && isOn(v, x)) || (old && isOn(old, x)));
    if (d) all.push(['予定「' + (v || old).name + '」（' + word(d) + ((v || old).time ? ' ' + clock((v || old).time) : '') + '）を' + (!v ? '消しました。' : old ? 'なおしました。' : '入れました。'), d]);
  }
  // ひとりに何通も続かないように、まとめて1通にする
  const some = all.length ? [{ t: by + 'から', b: all.slice(0, 4).map((x) => x[0]).join('\n') + (all.length > 4 ? '\nほか ' + (all.length - 4) + '件' : ''), d: all[0][1] }] : [];
  return s.people.filter((p) => p.id !== s.me).flatMap(({ id }) => {
    const l = [...some, ...one.filter((x) => !x.to || x.to === id)];
    if (l.length < 2) return l.map((x) => ({ ...x, to: id }));
    const a = l.find((x) => x.t.endsWith('お願い')) || l[0];
    return [{ to: id, t: a.t, b: l.map((x) => x.b).join('\n'), d: a.d, g: a.g }];
  });
}
