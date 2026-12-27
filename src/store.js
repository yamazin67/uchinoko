import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { EMPTY, mix, sweep, tidy } from './model';
import { today } from './dates';
import { book } from './notify';
import { absorb, build, merge, trim } from './sync';
import { erase, newCode, pull, push, ready } from './box';
import { news } from './news';
import { loadAreas, loadSky, matchPlace, toArea } from './sky';
import { whereAmI } from './place';

const FRESH = 30 * 6e4;
const Ctx = createContext(null);
export const useStore = () => useContext(Ctx);
const copy = (x) => JSON.parse(JSON.stringify(x));

export function Store({ children, name = '' }) {
  const KEY = 'uchinoko-1' + name;
  const SKY = 'uchinoko-sky' + name;
  const [s, setS] = useState(null);
  const [day, setDay] = useState(today());
  const [msg, setMsg] = useState(null);
  const now = useRef(null);
  const chain = useRef(Promise.resolve());
  const timer = useRef(null);
  const [sky, setSky] = useState(null);
  const [skyBad, setSkyBad] = useState(false);
  const air = useRef({ got: 0, code: '', busy: false, again: false, trip: 0, sky: null });

  const tie = useRef({ busy: false, again: false, timer: null });
  const meetRef = useRef(null);
  const [link, setLink] = useState({ st: '', at: 0 }); // 共有のようす ''まだ 'ok' 'off'つながらない 'box'開けない 'old'アプリが古い 'big'大きすぎる

  const say = useCallback((text, back) => setMsg({ text, back, n: Date.now() }), []);
  const put = useCallback((x, quiet) => {
    if (x.share && !quiet) {
      const r = absorb(x.share.doc, x, Date.now(), x.me, today());
      if (r.n) {
        x = { ...x, share: { ...x.share, doc: r.doc, n: x.share.n + 1 } };
        clearTimeout(tie.current.timer);
        tie.current.timer = setTimeout(() => meetRef.current?.(), 1200);
      }
    }
    now.current = x;
    setS(x);
    // 書きこみは1つずつ順番に行う
    chain.current = chain.current.then(() => AsyncStorage.setItem(KEY, JSON.stringify(x))).catch(() => setMsg({ text: '保存できませんでした。端末の空き容量を確認してください', n: Date.now() }));
    clearTimeout(timer.current);
    timer.current = setTimeout(() => book(x, air.current.sky).catch(() => {}), 600);
  }, []);
  // set(d => { d.turns.push(...) }, 'メッセージ', もどせるようにするか)
  const set = useCallback((fn, text, undo) => {
    const old = now.current;
    const d = copy(old);
    fn(d);
    put(d);
    // もどすときも、共有の記録は今のものを使う（もどしたことが家族にも伝わる）
    if (text) say(text, undo ? () => put({ ...old, share: now.current.share, me: now.current.me, here: now.current.here }) : null);
    else setMsg((m) => (m?.back ? null : m)); // ほかを変えたあとに「もどす」で巻きもどらないように
  }, [put, say]);

  /* 家族と内容をそろえる。受けとる → 合わせる → 変えた分があれば預ける。だれかが先に預けていたら、もういちど受けとる */
  const meet = useCallback(async () => {
    const t = tie.current;
    const code = now.current?.share?.code;
    if (!ready || !code) return;
    if (t.busy) { t.again = true; return; }
    t.busy = true;
    const sh = () => (now.current?.share?.code === code ? now.current.share : null);
    const patch = (x) => put({ ...now.current, share: { ...now.current.share, ...x } }, true);
    const over = () => { put({ ...now.current, share: null, me: '' }, true); say('家族の共有が終わりました。この端末の内容は残っています'); };
    try {
      for (let i = 0; i < 6; i++) {
        const r = await pull(code, sh().rev);
        if (!sh()) return;
        if (r.gone) return over();
        if (r.old) return setLink((l) => ({ ...l, st: 'old' }));
        if (r.none && sh().rev) patch({ rev: 0, sent: -1 });
        if (r.doc) {
          // ここから put までは待たずに行う。途中で入力された分をなくさないため
          const cur = now.current;
          const a = absorb(cur.share.doc, cur, Date.now(), cur.me, today());
          const m = merge(a.doc, r.doc, { now: Date.now(), day: today(), cut: r.cut, last: cur.share.at });
          const n = cur.share.n + 1;
          const share = { ...cur.share, doc: m.doc, rev: r.rev, n, sent: m.push ? n - 1 : n };
          if (m.got.length) {
            const x = tidy({ ...cur, ...build(m.doc), share });
            const text = news(cur.share.doc, m.doc, m.got, x);
            put(x);
            setMsg((k) => (text ? { text, n: Date.now() } : k?.back ? null : k));
          } else patch(share);
        }
        const { n, sent, rev, doc } = sh();
        if (n === sent) break;
        const w = await push(code, rev, { ...trim(doc, Date.now(), today()), area: now.current.follow ? null : now.current.area });
        if (!sh()) return;
        if (w.gone) return over();
        if (w.late) continue;
        patch({ rev: w.rev, sent: n, at: Date.now() });
        if (sh().n === n) break;
      }
      if (Date.now() - sh().at > 36e5) patch({ at: Date.now() });
      setLink({ st: 'ok', at: Date.now() });
    } catch (e) {
      const st = ['box', 'big'].includes(e?.message) ? e.message : 'off';
      setLink((l) => ({ ...l, st }));
    } finally {
      t.busy = false;
      if (t.again) { t.again = false; setTimeout(() => meetRef.current?.(), 300); }
    }
  }, [put, say]);
  meetRef.current = meet;

  /* 共有をはじめる・入る・やめる。うまくいかなかったときは、理由の言葉を返す */
  const share = useMemo(() => ({
    async start(me) {
      const code = newCode();
      const x = { ...now.current, me, share: { code, rev: 0, doc: {}, n: 0, sent: 0, at: 0 } };
      const a = absorb({}, x, Date.now(), me, today());
      let w;
      try { w = await push(code, 0, { ...trim(a.doc, Date.now(), today()), area: x.follow ? null : x.area }); } catch { return '預け先につながりませんでした。電波のよい所で、もういちど試してください。'; }
      if (!w.rev) return 'はじめられませんでした。もういちど試してください。';
      put({ ...now.current, me, share: { ...x.share, doc: a.doc, rev: w.rev, n: 1, sent: 1, at: Date.now() } });
      setLink({ st: 'ok', at: Date.now() });
      return '';
    },
    async look(code) {
      try {
        const r = await pull(code, 0);
        if (r.doc) return { ...r, s: tidy(build(r.doc)) };
        return { err: r.old ? 'このアプリが古いようです。新しくしてから試してください。' : r.gone ? 'この共有は、もう終わっています。' : '共有が見つかりませんでした。鍵をもういちど確かめてください。' };
      } catch (e) {
        return { err: e?.message === 'box' ? '内容を開けませんでした。鍵をもういちど確かめてください。' : '預け先につながりませんでした。電波のよい所で、もういちど試してください。' };
      }
    },
    join(code, r, me, keepMine) {
      const cur = now.current;
      const x = tidy({ ...cur, ...build(r.doc), area: cur.area || r.area, me, share: { code, rev: r.rev, doc: r.doc, n: 0, sent: 0, at: Date.now() } });
      if (keepMine) mix(x, tidy(copy({ ...cur, share: null })));
      put(x);
      setLink({ st: 'ok', at: Date.now() });
      say('家族とつながりました');
    },
    leave() { put({ ...now.current, share: null, me: '' }, true); say('この端末だけ、共有から抜けました'); },
    async quit() {
      try { await erase(now.current.share.code); } catch { return false; }
      put({ ...now.current, share: null, me: '' }, true);
      say('共有をやめて、預けた内容を消しました');
      return true;
    },
  }), [put, say]);
  const on = !!s?.share;
  useEffect(() => {
    if (!on || !ready) return undefined;
    meet();
    // ひらいている間は30秒ごとに見にいく
    const t = setInterval(() => { if (AppState.currentState === 'active' || !AppState.currentState) meet(); }, 30000);
    return () => clearInterval(t);
  }, [on, meet]);

  /* 天気は、ひらいたときに30分より古ければ取りなおす。電波がないときは前の予報を出す */
  const look = useCallback(async (force) => {
    const x = air.current;
    const s0 = now.current;
    if (!s0) return;
    if (x.busy) { x.again = true; return; } // 取っている途中で地域が変わったら、終わってからもう一度
    x.busy = true;
    try {
      if (s0.follow && (force || Date.now() - x.trip > FRESH)) {
        x.trip = Date.now();
        const p = await whereAmI(false).catch(() => null);
        if (p?.city) {
          const book2 = await loadAreas();
          const hit = matchPlace(book2, p);
          const area = hit.length && !hit.some((h) => h[0] === now.current.area?.code) && toArea(book2, hit[0][0]);
          if (area && area.name !== now.current.area?.name) set((d) => { d.area = area; }, '今いる ' + area.name + ' に合わせました');
        }
      }
      const area = now.current.area;
      if (!area) { x.sky = null; return setSky(null); }
      if (x.code !== area.code) { Object.assign(x, { code: area.code, got: 0, sky: null }); setSky(null); setSkyBad(false); }
      if (!force && Date.now() - x.got < FRESH) return;
      const k = await loadSky(area);
      if (now.current.area?.code !== area.code) return; // 待っている間に地域が変わった
      x.got = Date.now();
      x.sky = k;
      setSky(k);
      setSkyBad(false);
      book(now.current, k).catch(() => {});
      AsyncStorage.setItem(SKY, JSON.stringify({ got: x.got, sky: k })).catch(() => {});
    } catch {
      setSkyBad(true);
    } finally {
      x.busy = false;
      if (x.again) { x.again = false; setTimeout(look, 0); }
    }
  }, [set]);
  useEffect(() => { if (s) look(); }, [s?.area?.code, s?.follow, !!s, look]);

  useEffect(() => {
    (async () => {
      let raw = null;
      try {
        raw = await AsyncStorage.getItem(KEY);
        const x = sweep(tidy(raw ? JSON.parse(raw) : EMPTY));
        const old = x.area && JSON.parse((await AsyncStorage.getItem(SKY).catch(() => null)) || 'null');
        if (old?.sky?.code === x.area?.code && Array.isArray(old?.sky?.days)) { Object.assign(air.current, { got: old.got, code: x.area.code, sky: old.sky }); setSky(old.sky); }
        now.current = x;
        setS(x);
        book(x, air.current.sky).catch(() => {});
      } catch {
        // 読めなかった内容は捨てずに残しておく
        if (raw) AsyncStorage.setItem(KEY + '-broken', raw).catch(() => {});
        now.current = copy(EMPTY);
        setS(now.current);
      }
    })();
    const roll = () => setDay((d) => (d === today() ? d : today()));
    const t = setInterval(roll, 20000);
    const a = AppState.addEventListener('change', (st) => {
      if (st !== 'active') return;
      roll();
      if (now.current) book(now.current, air.current.sky).catch(() => {});
      look();
      meetRef.current?.();
    });
    return () => { clearInterval(t); a.remove(); };
  }, []);

  // 2日より前の予報は、もう当てにならないので出さない
  const live = sky && s?.area && sky.code === s.area.code && Date.now() - new Date(sky.at).getTime() < 48 * 36e5 ? sky : null;
  const v = useMemo(() => ({ s, set, day, say, msg, sky: live, skyBad, look, share, link, meet, hush: () => setMsg(null) }), [s, set, day, say, msg, live, skyBad, look, share, link, meet]);
  return <Ctx.Provider value={v}>{children}</Ctx.Provider>;
}
