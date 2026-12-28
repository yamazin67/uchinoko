import { add } from './dates';

/* 家族のスマホで内容をそろえるときの計算。通信と暗号は share.js
   内容を小さな項目に分けて {項目の名前: [変えた時刻, 中身, 変えた人]} で持ち、項目ごとに新しいほうを残す。
   だから、ふたりが同時に別の所を変えても、どちらも残る。消した項目は中身を null にして、しばらくおぼえておく */
export const canon = (v) => {
  if (Array.isArray(v)) return '[' + v.map(canon).join() + ']';
  if (v && typeof v === 'object') return '{' + Object.keys(v).sort().filter((k) => v[k] !== undefined).map((k) => JSON.stringify(k) + ':' + canon(v[k])).join() + '}';
  return JSON.stringify(v ?? null);
};
const LISTS = ['turns', 'events', 'media', 'posts'];

export function flat(s, day) {
  const o = {};
  for (const k of ['kids', 'people']) {
    for (const x of s[k]) o[k + '/' + x.id] = x;
    o['order/' + k] = s[k].map((x) => x.id);
  }
  for (const k of LISTS) for (const x of s[k]) o[k + '/' + x.id] = x;
  for (const { done, ...b } of s.bag) {
    o['bag/' + b.id] = b;
    for (const d of done) o['done/' + b.id + '/' + d] = [b.id, d];
  }
  for (const w of ['send', 'pick']) for (const [i, p] of Object.entries(s.rota[w])) if (p) o['rota/' + w + '/' + i] = [w, i, p];
  for (const [d, x] of Object.entries(s.duty)) for (const [w, p] of Object.entries(x)) o['duty/' + d + '/' + w] = [d, w, p];
  for (const [k, x] of Object.entries(s.asks)) o['asks/' + k] = [k, x];
  for (const { log, care, told, ...c } of s.sick) {
    o['sick/' + c.id] = c;
    for (const x of log) o['log/' + c.id + '/' + [x.d, x.t, x.c, x.memo].join('|')] = [c.id, x];
    for (const [d, p] of Object.entries(care)) o['care/' + c.id + '/' + d] = [c.id, d, p];
    for (const k of told) o['told/' + c.id + '/' + k] = [c.id, k];
  }
  o.team = s.team;
  o.mlim = s.mlim;
  if (day) for (const k of Object.keys(o)) if (stale(k, o[k], day)) delete o[k];
  return o;
}
// 日がたって片づけるもの。どのスマホでも同じ日に片づくので、「消した」とは数えない
const stale = (k, v, day) => {
  const w = k.slice(0, k.indexOf('/'));
  if (!v) return false;
  if (w === 'done') return v[1] < add(day, -7);
  if (w === 'duty') return v[0] < add(day, -90);
  if (w === 'asks') return v[0].slice(0, 10) < add(day, -90);
  if (w === 'media') return v.d < add(day, -60);
  if (w === 'sick') return v.date < add(day, -400);
  return false;
};

// この端末で変えた所を、時刻をつけて書きこむ
export function absorb(doc, s, now, by, day) {
  const cur = flat(s, day);
  const out = { ...doc };
  let n = 0;
  const mark = (k, v) => { out[k] = [Math.max(now, (doc[k]?.[0] || 0) + 1), v, by]; n++; };
  for (const k of Object.keys(cur)) if (!doc[k] || canon(doc[k][1]) !== canon(cur[k])) mark(k, cur[k]);
  for (const k of Object.keys(doc)) {
    if (doc[k][1] === null || k in cur) continue;
    if (stale(k, doc[k][1], day)) delete out[k];
    else mark(k, null);
  }
  return { doc: n ? out : doc, n };
}
const newer = (a, b) => a[0] - b[0] || (canon(a[1]) < canon(b[1]) ? -1 : canon(a[1]) > canon(b[1]) ? 1 : 0);
const KEEP = 120 * 864e5; // 「消した」しるしを残しておく長さ

// 預ける前に、古くなったしるしを片づける
const old = (k, x, now, day) => (x[1] === null ? x[0] < now - KEEP : stale(k, x[1], day));
export const trim = (doc, now, day) => {
  const l = Object.entries(doc).filter(([k, x]) => !old(k, x, now, day));
  return { doc: l.length === Object.keys(doc).length ? doc : Object.fromEntries(l), cut: now - KEEP };
};

/* 家族の分と合わせる。got は相手のほうが新しかった項目、push は預け先に送りなおす必要があるか */
export function merge(mine, theirs, { now, day, cut = 0, last = 0 }) {
  const doc = {};
  const got = [];
  let push = false;
  cut = Math.min(cut, now - KEEP); // 時計がくるった端末のしるしで、まだ預けていない分を消さないように
  for (const k of new Set([...Object.keys(mine), ...Object.keys(theirs)])) {
    const a = mine[k], b = theirs[k];
    // 長く使っていなかった端末だけに残っている古い項目は、その間に消されたもの
    if (!b && last < cut && a[0] < cut) { got.push(k); continue; }
    const won = !a || (b && newer(b, a) > 0);
    const x = won ? b : a;
    if (old(k, x, now, day)) continue;
    doc[k] = x;
    if (won) got.push(k);
    else if (!b || newer(a, b) > 0) push = true;
  }
  return { doc, got, push };
}

// 項目の集まりから、アプリの中身を組み立てる
export function build(doc) {
  const by = {};
  for (const [k, [, v]] of Object.entries(doc)) if (v !== null) (by[k.split('/')[0]] ||= []).push(v);
  const l = (k) => [...(by[k] || [])].sort((a, b) => (a.id < b.id ? -1 : 1));
  const rank = (k) => {
    const o = doc['order/' + k]?.[1] || [];
    const at = (x) => (o.includes(x.id) ? o.indexOf(x.id) : 99);
    return l(k).sort((a, b) => at(a) - at(b));
  };
  const of = (k, id) => (by[k] || []).filter((v) => v[0] === id);
  const kids = rank('kids');
  const here = (id) => kids.some((k) => k.id === id);
  const s = {
    kids, people: rank('people'), turns: l('turns'), media: l('media'), posts: l('posts'),
    events: l('events').map((e) => (e.kid === 'all' || here(e.kid) ? e : { ...e, kid: 'all' })),
    bag: l('bag').filter((b) => here(b.kid)).map((b) => ({ ...b, done: of('done', b.id).map((v) => v[1]).sort() })),
    sick: l('sick').filter((c) => here(c.kid)).map((c) => ({
      ...c,
      log: of('log', c.id).map((v) => v[1]).sort((a, b) => (a.d + a.t < b.d + b.t ? -1 : 1)),
      care: Object.fromEntries(of('care', c.id).map((v) => [v[1], v[2]])),
      told: of('told', c.id).map((v) => v[1]).sort(),
    })),
    rota: { send: {}, pick: {} }, duty: {}, asks: {}, team: doc.team?.[1] || [], mlim: doc.mlim?.[1] || 0,
  };
  for (const [w, i, p] of by.rota || []) s.rota[w][i] = p;
  for (const [d, w, p] of by.duty || []) (s.duty[d] ||= {})[w] = p;
  for (const [k, x] of by.asks || []) s.asks[k] = x;
  return s;
}

/* 鍵。16バイトの乱数を、読みまちがえにくい字（0〜9とAからZのうち I L O U をのぞく）で28文字にする。おわりの2文字は、写しまちがいを見つける印 */
const AZ = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const sum = (t) => { let h = 7; for (const c of t) h = (h * 33 + c.charCodeAt(0)) % 1021; return AZ[h >> 5] + AZ[h & 31]; };
export const makeCode = (bytes) => {
  let bits = 0, n = 0, t = '';
  for (const b of [...bytes, 0]) {
    bits = (bits << 8) | b; n += 8;
    while (n >= 5 && t.length < 26) { t += AZ[(bits >> (n - 5)) & 31]; n -= 5; }
    bits &= 255;
  }
  return t + sum(t);
};
export const showCode = (c) => c.match(/.{4}/g).join('-');
export const readCode = (text) => {
  const t = String(text || '').replace(/[！-～]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).toUpperCase();
  const fix = (x) => x.replace(/[^0-9A-Z]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
  const ok = (x) => x.length === 28 && [...x].every((c) => AZ.includes(c)) && sum(x.slice(0, 26)) === x.slice(26);
  // 文の中から、それらしい所をさがす。なければ全体を鍵として読む
  for (const m of t.match(/[0-9A-Z]{4}(?:[-ー‐−–— ]?[0-9A-Z]{4}){6}/g) || []) if (ok(fix(m))) return fix(m);
  return ok(fix(t)) ? fix(t) : '';
};

export const toBytes = (t) => {
  if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(t);
  return Uint8Array.from(encodeURIComponent(t).match(/%..|[^%]/g) || [], (x) => (x[0] === '%' ? parseInt(x.slice(1), 16) : x.charCodeAt(0)));
};
export const toText = (b) => {
  if (typeof TextDecoder !== 'undefined') return new TextDecoder().decode(b);
  return decodeURIComponent(Array.from(b, (x) => '%' + x.toString(16).padStart(2, '0')).join(''));
};
// 大きさから中身を当てられないように、2KBごとの長さにそろえる
export const wrap = (o) => { const t = JSON.stringify(o); return t + ' '.repeat((2048 - (toBytes(t).length % 2048)) % 2048); };
