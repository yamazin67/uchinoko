import { add, at, clock, dow, hol, jp, md, num, today, uid } from './dates';

export const EMPTY = {
  v: 1,
  kids: [], // {id, name, face}
  people: [], // 送り迎えをする人 {id, name}
  turns: [], // 順番 {id, name, first, date}
  bag: [], // 毎週の持ち物 {id, name, kid, days, done}
  rota: { send: {}, pick: {} }, // 曜日ごとの担当 {1: 'p0'}
  duty: {}, // その日だけの変更 {'2026-12-24': {send, pick}}
  asks: {}, // お願い {'2026-12-24-pick': {to, time, kids, memo, st}}
  events: [], // {id, name, date, time, kid, bring, ready}
  area: null, // 住んでいる地域 {code, name, pref, …}。緯度と経度は持たない
  follow: false, // 出かけた先の天気に合わせる
  ages: [], // イベントをさがす年れい
  note: { on: false, eve: '20:00', eveOn: true, morn: '07:00', mornOn: true, before: true },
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

const usual = (s, d, w) => (dow(d) === 0 || hol(d) ? '' : s.rota[w][dow(d)] || '');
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
  s.events.filter((e) => e.date === d).sort((a, b) => ((a.time || '') < (b.time || '') ? -1 : 1));
export const bagOn = (s, d, kid) => s.bag.filter((b) => b.kid === kid && b.days.includes(dow(d)));

export const askText = (s, d, w, again) => {
  const a = s.asks[d + '-' + w];
  if (!a) return '';
  const who = a.kids.map((k) => kidOf(s, k)?.name).filter(Boolean).join('・');
  const head = jp(d) + (a.time ? ' ' + clock(a.time) : '') + ' に、' + (who ? who + 'の' : '') + DO[w];
  return (again ? '確認です。' + head + 'をお願いしています。よろしくお願いします。' : head + 'をお願いできますか？') + (a.memo ? '\n' + a.memo : '');
};

export const dayText = (s, d) => {
  const l = [jp(d)];
  const o = dutyOf(s, d);
  for (const w of ['send', 'pick']) {
    if (o[w]) {
      const a = askOf(s, d, w);
      l.push(DO[w] + '：' + personName(s, o[w]) + (a?.time ? ' ' + clock(a.time) : ''));
    }
  }
  for (const e of eventsOn(s, d)) l.push('予定：' + (e.time ? clock(e.time) + ' ' : '') + e.name + (e.kid !== 'all' ? '（' + kidName(s, e.kid) + '）' : '') + (e.bring ? '　持ち物 ' + e.bring : ''));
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
const eventLine = (s, d, bring) =>
  eventsOn(s, d).map((e) => (e.time ? clock(e.time) + ' ' : '') + e.name + (bring && e.bring ? '（' + e.bring + '）' : '')).join('、');

/* これから出すお知らせを全部ならべる。1日ぶんは1通にまとめる。
   iPhoneが予約できるのは64通までなので、近いものから60通だけにする */
export const DAYS = 28;
export function plan(s, now = new Date()) {
  const n = s.note;
  const out = [];
  if (!n.on) return out;

  const base = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((x) => String(x).padStart(2, '0')).join('-');
  for (let i = 0; i < DAYS; i++) {
    const d = add(base, i);
    const duty = dutyLine(s, d);
    if (n.eveOn) {
      const lines = [eventLine(s, d, true), duty, kidsBag(s, d).join('、')];
      const body = [lines[0], lines[1], lines[2] && '持ち物：' + lines[2]].filter(Boolean).join('\n');
      if (body) out.push({ at: at(add(d, -1), n.eve), title: 'あした ' + md(d) + ' のこと', body, d });
    }
    if (n.mornOn) {
      const body = [eventLine(s, d, false), duty].filter(Boolean).join('\n');
      if (body) out.push({ at: at(d, n.morn), title: 'きょう ' + md(d) + ' のこと', body, d });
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
  return out.filter((x) => x.at.getTime() > now.getTime() + 5000).sort((a, b) => a.at - b.at).slice(0, 60);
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
  s.events = arr(o.events).filter((e) => e.id && e.name && /^\d{4}-\d\d-\d\d$/.test(e.date));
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
  for (const b of s.bag) b.done = b.done.filter((d) => d >= add(t, -7));
  return s;
}
export { uid };
