import { DurableObject } from 'cloudflare:workers';

/* うちの子ノートの預かり所。アプリの画面（dist）も、ここから配る。
   アプリが鍵をかけた文字列を、家族ごとに1つだけ預かる。鍵はここには届かないので、中身は読めない。
   GET    /r/{部屋}?since={版}   新しい版があれば {rev, box}、なければ 204
   POST   /r/{部屋}  {base, box}  base がいまの版と同じなら入れかえる。ちがえば 409 と、いまの {rev, box}
   DELETE /r/{部屋}               中身を消す
   どれも Authorization: Bearer {合い言葉} が要る。部屋の名前と合い言葉は、どちらも鍵から計算した値

   お知らせの取りつぎ（ホーム画面に置いたアプリ用）。文はスマホの中で、届け先のスマホだけが開ける暗号にしてから預かる。
   ここで分かるのは、届ける時刻と、届け先の番号だけ。
   GET    /k                      お知らせの公開鍵
   PUT    /b/{箱} {url, post, list}  端末の持ち主が、これから出すお知らせを全部入れかえる
   POST   /b/{箱} {box}            家族が、すぐに1通届ける（post の合い言葉が要る）
   DELETE /b/{箱}                  やめる */
const MAX = 700_000; // 預かる文字数の上限
const IDLE = 400 * 864e5; // だれも使わなくなって400日たったら消す
const GONE = 120 * 864e5; // 「消した」ことをおぼえておく長さ

const HEAD = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type',
  'Cache-Control': 'no-store',
};
const say = (status, body) => new Response(body ? JSON.stringify(body) : null, { status, headers: body ? { ...HEAD, 'Content-Type': 'application/json' } : HEAD });
const hash = async (t) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map((b) => b.toString(16).padStart(2, '0')).join('');
const same = (a, b) => { let x = a.length ^ b.length; for (let i = 0; i < a.length; i++) x |= a.charCodeAt(i) ^ b.charCodeAt(i % b.length); return !x; };

export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS room (id INTEGER PRIMARY KEY CHECK (id = 1), pass TEXT, rev INTEGER, box TEXT, day INTEGER)');
  }
  row() { return this.ctx.storage.sql.exec('SELECT * FROM room WHERE id = 1').toArray()[0]; }
  // 使った日は、1日に1回だけ書く（書きこみの回数をへらす）
  async touch(r) {
    const day = Math.floor(Date.now() / 864e5);
    if (r.day === day) return;
    this.ctx.storage.sql.exec('UPDATE room SET day = ? WHERE id = 1', day);
    await this.ctx.storage.setAlarm(Date.now() + IDLE);
  }
  // 返す数は HTTP の番号。知らない部屋と、合い言葉ちがいは区別しない
  check(pass) {
    const r = this.row();
    if (!r || !same(r.pass, pass)) return { no: 404, r: null, empty: !r };
    return r.rev < 0 ? { no: 410, r: null } : { no: 0, r };
  }
  async read(pass, since) {
    const { no, r } = this.check(pass);
    if (no) return [no];
    await this.touch(r);
    return r.rev === since ? [204] : [200, { rev: r.rev, box: r.box }];
  }
  async write(pass, base, box) {
    const { no, r, empty } = this.check(pass);
    if (no && !empty) return [no];
    if ((r?.rev || 0) !== base) return r ? [409, { rev: r.rev, box: r.box }] : [404];
    const rev = base + 1, day = Math.floor(Date.now() / 864e5);
    this.ctx.storage.sql.exec('INSERT OR REPLACE INTO room (id, pass, rev, box, day) VALUES (1, ?, ?, ?, ?)', pass, rev, box, day);
    if (r?.day !== day) await this.ctx.storage.setAlarm(Date.now() + IDLE);
    return [200, { rev }];
  }
  async drop(pass) {
    const { no } = this.check(pass);
    if (no) return [no];
    this.ctx.storage.sql.exec("UPDATE room SET rev = -1, box = '' WHERE id = 1");
    await this.ctx.storage.setAlarm(Date.now() + GONE);
    return [204];
  }
  async alarm() { await this.ctx.storage.deleteAll(); }
}

/* お知らせ */
const LIST = 80; // 1台で予約できる数
const BOX = 5500; // 1通の大きさ（文字）
const REST = 60 * 864e5; // 60日ひらかなければ、送り先を消す
const LATE = 36e5; // うまく届かないとき、やりなおす長さ
const b64u = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
// 知っているお知らせの会社だけに送る（ほかの住所へ送る道具にされないように）
const HOSTS = ['.push.apple.com', 'fcm.googleapis.com', '.push.services.mozilla.com', '.notify.windows.com'];
const known = (t, test) => {
  let u;
  try { u = new URL(t); } catch { return false; }
  if (test && u.origin === test) return true;
  return t.length < 1000 && u.protocol === 'https:' && !u.port && !u.username && HOSTS.some((h) => (h[0] === '.' ? u.hostname.endsWith(h) : u.hostname === h));
};

export class Bell extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS bell (id INTEGER PRIMARY KEY CHECK (id = 1), pass TEXT, post TEXT, url TEXT, list TEXT, dead TEXT, used INTEGER, day INTEGER, n INTEGER)');
  }
  row() { return this.sql.exec('SELECT * FROM bell WHERE id = 1').toArray()[0]; }
  async next(list, used, soon = 0) {
    const t = Math.min(list[0]?.[0] ?? Infinity, used + REST);
    await this.ctx.storage.setAlarm(Math.max(t, soon));
  }
  async put(pass, post, url, list) {
    const r = this.row(), now = Date.now();
    if (r && !same(r.pass, pass)) return [404];
    if (r?.dead === url) return [410]; // もう届かない送り先。アプリが取りなおす
    list = list.filter((x) => x[0] > now - 6e4).sort((a, b) => a[0] - b[0]);
    this.sql.exec('INSERT OR REPLACE INTO bell (id, pass, post, url, list, dead, used, day, n) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?)', pass, post, url, JSON.stringify(list), '', now, r?.day || 0, r?.n || 0);
    await this.next(list, now);
    return [200, { n: list.length }];
  }
  async drop(pass) {
    const r = this.row();
    if (!r || !same(r.pass, pass)) return [404];
    await this.ctx.storage.deleteAlarm();
    this.sql.exec('DELETE FROM bell');
    return [204];
  }
  async send(post, box) {
    const r = this.row();
    if (!r || !r.url || !same(r.post, post)) return [404];
    const day = Math.floor(Date.now() / 864e5), n = r.day === day ? r.n : 0;
    if (n >= 200) return [429];
    this.sql.exec('UPDATE bell SET day = ?, n = ? WHERE id = 1', day, n + 1);
    const st = await this.toss(r.url, box, 86400);
    if (st === 410) { this.gone(r.url); return [404]; }
    return [st < 300 ? 204 : 502];
  }
  gone(url) { this.sql.exec("UPDATE bell SET url = '', list = '[]', dead = ? WHERE id = 1", url); }
  async toss(url, box, ttl) {
    try {
      const { pub, jwt } = await this.env.BELL.get(this.env.BELL.idFromName('seal')).cert(new URL(url).origin);
      const r = await fetch(url, { method: 'POST', redirect: 'manual', headers: { Authorization: `vapid t=${jwt}, k=${pub}`, TTL: String(ttl), Urgency: 'high', 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream' }, body: Uint8Array.from(atob(box), (c) => c.charCodeAt(0)) });
      await r.body?.cancel();
      return r.status === 404 ? 410 : r.status;
    } catch {
      return 599;
    }
  }
  async alarm() {
    const r = this.row(), now = Date.now();
    if (!r || r.used + REST <= now) return this.ctx.storage.deleteAll();
    const l = JSON.parse(r.list), due = l.filter((x) => x[0] <= now + 5000);
    let list = l.filter((x) => x[0] > now + 5000);
    // 先に予約から外してから送る。途中で止まっても、同じものが二度届かないように
    this.sql.exec('UPDATE bell SET list = ? WHERE id = 1', JSON.stringify(list));
    const again = [];
    for (const [t, box] of due) {
      if (!r.url || now - t > LATE) continue;
      const st = await this.toss(r.url, box, 10800);
      if (st === 410) { this.gone(r.url); return this.next([], r.used); }
      if (st === 429 || st >= 500) again.push([t, box]);
    }
    // 送っている間に、アプリが新しく入れかえていたら、それを使う
    const cur = this.row();
    if (!cur) return;
    list = JSON.parse(cur.list);
    if (again.length && cur.used === r.used) {
      list = [...again, ...list];
      this.sql.exec('UPDATE bell SET list = ? WHERE id = 1', JSON.stringify(list));
      return this.next(list, cur.used, now + 6e4);
    }
    await this.next(list, cur.used);
  }

  /* お知らせに押す判子。はじめて使うときに自分で作り、ここから外へは出さない（'seal' の1つだけが使う） */
  async cert(aud) {
    this.sql.exec('CREATE TABLE IF NOT EXISTS seal (id INTEGER PRIMARY KEY CHECK (id = 1), pub TEXT, jwk TEXT)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS pass (aud TEXT PRIMARY KEY, jwt TEXT, till INTEGER)');
    const get = () => this.sql.exec('SELECT * FROM seal WHERE id = 1').toArray()[0];
    if (!get()) {
      const p = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
      const pub = b64u(await crypto.subtle.exportKey('raw', p.publicKey)), jwk = JSON.stringify(await crypto.subtle.exportKey('jwk', p.privateKey));
      this.sql.exec('INSERT OR IGNORE INTO seal (id, pub, jwk) VALUES (1, ?, ?)', pub, jwk);
    }
    const k = get();
    if (!aud) return { pub: k.pub };
    const old = this.sql.exec('SELECT * FROM pass WHERE aud = ?', aud).toArray()[0];
    if (old && old.till > Date.now() + 36e5) return { pub: k.pub, jwt: old.jwt };
    const till = Date.now() + 12 * 36e5;
    const enc = (o) => b64u(new TextEncoder().encode(JSON.stringify(o)));
    const head = enc({ typ: 'JWT', alg: 'ES256' }) + '.' + enc({ aud, exp: Math.floor(till / 1000), sub: this.env.HOME });
    const key = await crypto.subtle.importKey('jwk', JSON.parse(k.jwk), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
    const jwt = head + '.' + b64u(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(head)));
    this.sql.exec('INSERT OR REPLACE INTO pass (aud, jwt, till) VALUES (?, ?, ?)', aud, jwt, till);
    return { pub: k.pub, jwt };
  }
}
const HEX = /^[0-9a-f]{64}$/;
const isBox = (b) => typeof b === 'string' && b.length > 100 && b.length <= BOX && /^[A-Za-z0-9+/]+=*$/.test(b);
async function bell(req, env, id, pass) {
  const box = env.BELL.get(env.BELL.idFromName(id), { locationHint: 'apac-ne' });
  const key = await hash(pass);
  if (req.method === 'DELETE') return say(...(await box.drop(key)));
  if (req.method !== 'PUT' && req.method !== 'POST') return say(405);
  if (Number(req.headers.get('Content-Length')) > LIST * BOX + 5000) return say(413);
  const x = await req.json().catch(() => null);
  if (req.method === 'POST') return isBox(x?.box) ? say(...(await box.send(key, x.box))) : say(400);
  const far = Date.now() + REST;
  if (!x || !known(x.url, env.PUSH_TEST) || !HEX.test(x.post) || !Array.isArray(x.list) || x.list.length > LIST || !x.list.every((y) => Array.isArray(y) && Number.isInteger(y[0]) && y[0] > 0 && y[0] < far && isBox(y[1]))) return say(400);
  return say(...(await box.put(key, await hash(x.post), x.url, x.list.map(([t, b]) => [t, b]))));
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') return say(204);
    if (url.pathname === '/k') return req.method === 'GET' ? say(200, await env.BELL.get(env.BELL.idFromName('seal'), { locationHint: 'apac-ne' }).cert()) : say(405);
    const [, w, id] = url.pathname.match(/^\/([rb])\/([0-9a-f]{32})$/) || [];
    const pass = (req.headers.get('Authorization') || '').match(/^Bearer ([0-9a-f]{64})$/)?.[1];
    if (!id || !pass) return say(404);
    if (w === 'b') return bell(req, env, id, pass);
    const room = env.ROOM.get(env.ROOM.idFromName(id), { locationHint: 'apac-ne' });
    const key = await hash(pass); // 合い言葉そのものは残さない
    if (req.method === 'GET') return say(...(await room.read(key, Number(url.searchParams.get('since')) || 0)));
    if (req.method === 'DELETE') return say(...(await room.drop(key)));
    if (req.method !== 'POST') return say(405);
    if (Number(req.headers.get('Content-Length')) > MAX + 1000) return say(413);
    const x = await req.json().catch(() => null);
    if (!x || !Number.isInteger(x.base) || x.base < 0 || typeof x.box !== 'string' || !/^[A-Za-z0-9+/=]+$/.test(x.box)) return say(400);
    if (x.box.length > MAX) return say(413);
    return say(...(await room.write(key, x.base, x.box)));
  },
};
