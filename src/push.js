import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SERVER } from './config';

/* ホーム画面に置いたアプリのお知らせ。
   文は、この端末の中で、届け先の端末だけが開ける暗号（RFC 8291）にしてから預ける。預け先に分かるのは、届ける時刻と届け先の番号だけ */
const web = Platform.OS === 'web' && typeof window !== 'undefined' && typeof navigator !== 'undefined';
// アプリの画面を、預かり所から配っているとき（見本のページなどでは使わない）
export const hosted = web && !!SERVER && (window.location.origin === SERVER || /^(localhost|127\.0\.0\.1)$/.test(window.location.hostname));
export const apple = () => web && (/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));
export const pad = () => apple() && !/iPhone|iPod/.test(navigator.userAgent);
export const atHome = () => web && (navigator.standalone === true || !!window.matchMedia?.('(display-mode: standalone)').matches);
// LINEなどのアプリの中でひらいた画面。ここからはホーム画面に置けないことがある
export const inside = () => web && /\bLine\/|FBAN|FBAV|Instagram/i.test(navigator.userAgent);
const crypt = () => globalThis.crypto?.subtle;
/* お知らせを使えるか 'yes' / 'home':ホーム画面に置けば使える / 'no' */
export const can = () => {
  if (!web) return 'yes';
  if (!hosted) return 'no';
  if ('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && crypt()) return 'yes';
  return apple() && !atHome() ? 'home' : 'no';
};

const KEY = 'uchinoko-bell';
const hex = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => b.toString(16).padStart(2, '0')).join('');
const b64 = (b) => { let t = ''; for (const x of new Uint8Array(b)) t += String.fromCharCode(x); return btoa(t); };
export const b64u = (b) => b64(b).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const un = (t) => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const enc = (t) => new TextEncoder().encode(t);
const cat = (...l) => { const o = new Uint8Array(l.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of l) { o.set(x, i); i += x.length; } return o; };

let me = null; // {id, pass, post, sum:さいごに預けた内容の印}
const load = async () => {
  if (!me) { try { me = JSON.parse(await AsyncStorage.getItem(KEY)); } catch { /* 新しく作る */ } }
  if (!me?.id) me = { id: hex(16), pass: hex(32), post: hex(32), sum: '' };
  return me;
};
const save = () => AsyncStorage.setItem(KEY, JSON.stringify(me)).catch(() => {});

let reg = null;
let pub = null;
export function wake() {
  if (!hosted || !('serviceWorker' in navigator)) return;
  reg = navigator.serviceWorker.register('/sw.js').then(() => navigator.serviceWorker.ready).catch(() => null);
  // 許可のボタンを押したときに待たせないように、先に受けとっておく
  if (can() === 'yes') key().catch(() => {});
}
const key = async () => (pub ||= await fetch(SERVER + '/k').then((r) => (r.ok ? r.json() : Promise.reject(new Error('net')))).then((x) => x.pub));
async function call(method, id, pass, body) {
  const r = await fetch(SERVER + '/b/' + id, { method, headers: { Authorization: 'Bearer ' + pass, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body && JSON.stringify(body) });
  return r.status;
}
export const allowed = () => can() === 'yes' && Notification.permission === 'granted';
// 許可をもらう。ボタンを押した流れの中で、まっさきに呼ぶ
export async function allow() {
  if (can() !== 'yes') return false;
  const p = await Notification.requestPermission();
  if (p !== 'granted') return false;
  return !!(await line().catch(() => null));
}
async function line(again) {
  const r = await reg;
  if (!r) return null;
  const k = await key();
  let s = await r.pushManager.getSubscription();
  const was = s?.options?.applicationServerKey;
  if (s && (again || (was && b64u(was) !== k))) { await s.unsubscribe(); s = null; }
  return s || r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: un(k) });
}

async function hkdf(salt, ikm, info, n) {
  const k = await crypt().importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypt().deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, k, n * 8));
}
export async function seal(to, o) {
  let text = enc(JSON.stringify(o));
  if (text.length > 3000) text = enc(JSON.stringify({ ...o, b: String(o.b).slice(0, 800) + '…' }));
  // 長さから中身を当てられないように、512文字ごとの長さにそろえる
  const plain = new Uint8Array(Math.ceil((text.length + 1) / 512) * 512);
  plain.set(text);
  plain[text.length] = 2;
  const ua = un(to.key), ec = { name: 'ECDH', namedCurve: 'P-256' };
  const mine = await crypt().generateKey(ec, true, ['deriveBits']);
  const my = new Uint8Array(await crypt().exportKey('raw', mine.publicKey));
  const both = new Uint8Array(await crypt().deriveBits({ name: 'ECDH', public: await crypt().importKey('raw', ua, ec, false, []) }, mine.privateKey, 256));
  const ikm = await hkdf(un(to.auth), both, cat(enc('WebPush: info\0'), ua, my), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await crypt().importKey('raw', await hkdf(salt, ikm, enc('Content-Encoding: aes128gcm\0'), 16), 'AES-GCM', false, ['encrypt']);
  const iv = await hkdf(salt, ikm, enc('Content-Encoding: nonce\0'), 12);
  const body = new Uint8Array(await crypt().encrypt({ name: 'AES-GCM', iv }, cek, plain));
  return b64(cat(salt, new Uint8Array([0, 0, 16, 0, my.length]), my, body));
}

/* これから出すお知らせを、全部預けなおす。前と同じなら何もしない（1日に1回は送って、使っていることを伝える） */
let card = null;
export const myCard = () => card;
export async function book(list, day) {
  if (!allowed()) { card = null; return; }
  const m = await load();
  for (let i = 0; i < 2; i++) {
    const s = await line(i > 0);
    if (!s) return;
    const j = s.toJSON(), to = { key: j.keys.p256dh, auth: j.keys.auth };
    const l = list.map((x) => [x.at.getTime(), { t: x.title, b: x.body, d: x.d }]);
    const sum = JSON.stringify([day, j.endpoint, m.id, l]);
    const mine = { id: m.id, ...to, tok: m.post };
    if (m.sum === sum) { card = mine; return; }
    const boxes = [];
    for (const [t, o] of l) boxes.push([t, await seal(to, o)]);
    const st = await call('PUT', m.id, m.pass, { url: j.endpoint, post: m.post, list: boxes });
    if (st === 410) continue; // もう届かない送り先。取りなおす
    if (st !== 200) throw new Error('net');
    if (me !== m) return; // 待っている間に、番号を取りかえた
    m.sum = sum;
    card = mine;
    return save();
  }
}
// やめる。共有から抜けたときは番号も取りかえて、前の家族から届かないようにする
export async function quit() {
  if (!web || !hosted) return;
  const m = await load();
  card = null;
  me = { id: hex(16), pass: hex(32), post: hex(32), sum: '' };
  await save();
  if (m.sum) await call('DELETE', m.id, m.pass).catch(() => {});
}
// 練習。自分あてに1通送る
export async function trial() {
  await load();
  if (!card) throw new Error('card');
  const st = await call('POST', card.id, card.tok, { box: await seal(card, { t: 'お知らせの練習です', b: 'このように届きます。', d: '' }) });
  if (st !== 204) throw new Error('net');
}
/* 家族の端末へ、すぐに届ける。届かなくなった端末の番号を返す */
export const canTell = () => web && hosted && !!crypt();
export async function tell(cards, o) {
  const gone = [];
  await Promise.all(cards.map(async (p) => {
    const st = await call('POST', p.id, p.tok, { box: await seal(p, o) });
    if (st === 404) gone.push(p.id);
  }).map((x) => x.catch(() => {})));
  return gone;
}
// お知らせを押してひらいたとき
export function onOpen(fn) {
  if (!hosted) return () => {};
  const ok = (d) => typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d);
  const q = new URLSearchParams(window.location.search).get('d');
  if (ok(q)) { fn(q); window.history.replaceState(null, '', '/' + window.location.hash); }
  const l = (e) => { if (ok(e.data?.d)) fn(e.data.d); };
  navigator.serviceWorker?.addEventListener('message', l);
  return () => navigator.serviceWorker?.removeEventListener('message', l);
}
// 招待のリンクについてきた鍵。「#」のうしろなので、預け先には送られない
export const keyInLink = () => { try { return hosted ? decodeURIComponent(window.location.hash.slice(1)) : ''; } catch { return ''; } };
export const invite = (code) => SERVER + '/?openExternalBrowser=1#' + code;
