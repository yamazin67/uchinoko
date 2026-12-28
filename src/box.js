import * as Crypto from 'expo-crypto';
import { SERVER } from './config';
import { makeCode, toBytes, toText, wrap } from './sync';

/* 家族で共有する内容に鍵をかけて、預け、受けとる。
   鍵（code）から、部屋の名前、合い言葉、暗号の鍵を別々に作る。預け先に送るのは部屋の名前と合い言葉だけなので、預け先では中身を開けない */
export const ready = !!SERVER;
const VER = 2; // 1:試作8まで 2:家族へのお知らせの届け先（posts）が入る
const hex = (t) => Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, t);
let kept = {};
async function keys(code) {
  if (kept.code !== code) {
    const [room, pass, key] = await Promise.all(['room', 'pass', 'key'].map((k) => hex('uchinoko-' + k + ':' + code)));
    kept = { code, room: room.slice(0, 32), pass, key: await Crypto.AESEncryptionKey.import(key, 'hex') };
  }
  return kept;
}
export const newCode = () => makeCode(Crypto.getRandomBytes(16));

const tag = (k) => toBytes('uchinoko:1:' + k.room); // ほかの部屋の中身とすりかえられないようにする
async function lock(k, o) {
  const x = await Crypto.aesEncryptAsync(toBytes(wrap(o)), k.key, { additionalData: tag(k) });
  return x.combined('base64');
}
async function open(k, { rev, box }) {
  let o;
  try {
    o = JSON.parse(toText(await Crypto.aesDecryptAsync(Crypto.AESSealedData.fromCombined(box), k.key, { additionalData: tag(k) })));
  } catch {
    throw new Error('box');
  }
  if (o.v > VER) return { old: true };
  if (o.rev !== rev || !o.doc) throw new Error('box');
  return { rev, doc: o.doc, cut: o.cut || 0, area: o.area || null };
}
async function call(k, method, path = '', body) {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), 20000);
  try {
    const r = await fetch(SERVER + '/r/' + k.room + path, { method, signal: c.signal, headers: { Authorization: 'Bearer ' + k.pass, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body && JSON.stringify(body) });
    return [r.status, r.status === 200 || r.status === 409 ? await r.json() : null];
  } finally {
    clearTimeout(t);
  }
}
/* 返すもの：{same}変わりなし {rev, doc, cut}新しい内容 {none}預け先にない {gone}共有は終わっている {old}アプリが古い */
export async function pull(code, since) {
  const k = await keys(code);
  const [st, x] = await call(k, 'GET', '?since=' + since);
  if (st === 200) return open(k, x);
  if (st === 204) return { same: true };
  if (st === 404) return { none: true };
  if (st === 410) return { gone: true };
  throw new Error('net');
}
// base の次の版として預ける。先にほかの人が預けていたら {late} を返すので、受けとって合わせてからやりなおす
export async function push(code, base, { doc, cut, area }) {
  const k = await keys(code);
  const [st, x] = await call(k, 'POST', '', { base, box: await lock(k, { v: VER, rev: base + 1, doc, cut, area }) });
  if (st === 200) return { rev: x.rev };
  if (st === 409 || st === 404) return { late: true };
  if (st === 410) return { gone: true };
  throw new Error(st === 413 ? 'big' : 'net');
}
export async function erase(code) {
  const [st] = await call(await keys(code), 'DELETE');
  if (![204, 404, 410].includes(st)) throw new Error('net');
}
