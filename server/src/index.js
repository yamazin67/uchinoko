import { DurableObject } from 'cloudflare:workers';

/* うちの子ノートの預かり所。
   アプリが鍵をかけた文字列を、家族ごとに1つだけ預かる。鍵はここには届かないので、中身は読めない。
   GET    /r/{部屋}?since={版}   新しい版があれば {rev, box}、なければ 204
   POST   /r/{部屋}  {base, box}  base がいまの版と同じなら入れかえる。ちがえば 409 と、いまの {rev, box}
   DELETE /r/{部屋}               中身を消す
   どれも Authorization: Bearer {合い言葉} が要る。部屋の名前と合い言葉は、どちらも鍵から計算した値 */
const MAX = 700_000; // 預かる文字数の上限
const IDLE = 400 * 864e5; // だれも使わなくなって400日たったら消す
const GONE = 120 * 864e5; // 「消した」ことをおぼえておく長さ

const HEAD = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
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

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') return say(204);
    if (url.pathname === '/') return new Response('うちの子ノートの預かり所です。', { headers: { ...HEAD, 'Content-Type': 'text/plain; charset=utf-8' } });
    const id = url.pathname.match(/^\/r\/([0-9a-f]{32})$/)?.[1];
    const pass = (req.headers.get('Authorization') || '').match(/^Bearer ([0-9a-f]{64})$/)?.[1];
    if (!id || !pass) return say(404);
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
