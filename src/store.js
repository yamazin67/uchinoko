import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { EMPTY, sweep, tidy } from './model';
import { today } from './dates';
import { book } from './notify';
import { loadAreas, loadSky, matchPlace, toArea } from './sky';
import { whereAmI } from './place';

const KEY = 'uchinoko-1';
const SKY = 'uchinoko-sky';
const FRESH = 30 * 6e4;
const Ctx = createContext(null);
export const useStore = () => useContext(Ctx);
const copy = (x) => JSON.parse(JSON.stringify(x));

export function Store({ children }) {
  const [s, setS] = useState(null);
  const [day, setDay] = useState(today());
  const [msg, setMsg] = useState(null);
  const now = useRef(null);
  const chain = useRef(Promise.resolve());
  const timer = useRef(null);
  const [sky, setSky] = useState(null);
  const [skyBad, setSkyBad] = useState(false);
  const air = useRef({ got: 0, code: '', busy: false, again: false, trip: 0, sky: null });

  const say = useCallback((text, back) => setMsg({ text, back, n: Date.now() }), []);
  const put = useCallback((x) => {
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
    if (text) say(text, undo ? () => put(old) : null);
    else setMsg((m) => (m?.back ? null : m)); // ほかを変えたあとに「もどす」で巻きもどらないように
  }, [put, say]);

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
    });
    return () => { clearInterval(t); a.remove(); };
  }, []);

  // 2日より前の予報は、もう当てにならないので出さない
  const live = sky && s?.area && sky.code === s.area.code && Date.now() - new Date(sky.at).getTime() < 48 * 36e5 ? sky : null;
  const v = useMemo(() => ({ s, set, day, say, msg, sky: live, skyBad, look, hush: () => setMsg(null) }), [s, set, day, say, msg, live, skyBad, look]);
  return <Ctx.Provider value={v}>{children}</Ctx.Provider>;
}
