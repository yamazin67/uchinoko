import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { EMPTY, sweep, tidy } from './model';
import { today } from './dates';
import { book } from './notify';

const KEY = 'uchinoko-1';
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

  const say = useCallback((text, back) => setMsg({ text, back, n: Date.now() }), []);
  const put = useCallback((x) => {
    now.current = x;
    setS(x);
    // 書きこみは1つずつ順番に行う
    chain.current = chain.current.then(() => AsyncStorage.setItem(KEY, JSON.stringify(x))).catch(() => setMsg({ text: '保存できませんでした。端末の空き容量を確認してください', n: Date.now() }));
    clearTimeout(timer.current);
    timer.current = setTimeout(() => book(x).catch(() => {}), 600);
  }, []);
  // set(d => { d.turns.push(...) }, 'メッセージ', もどせるようにするか)
  const set = useCallback((fn, text, undo) => {
    const old = now.current;
    const d = copy(old);
    fn(d);
    put(d);
    if (text) say(text, undo ? () => put(old) : null);
  }, [put, say]);

  useEffect(() => {
    (async () => {
      let raw = null;
      try {
        raw = await AsyncStorage.getItem(KEY);
        const x = sweep(tidy(raw ? JSON.parse(raw) : EMPTY));
        now.current = x;
        setS(x);
        book(x).catch(() => {});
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
      if (now.current) book(now.current).catch(() => {});
    });
    return () => { clearInterval(t); a.remove(); };
  }, []);

  const v = useMemo(() => ({ s, set, day, say, msg, hush: () => setMsg(null) }), [s, set, day, say, msg]);
  return <Ctx.Provider value={v}>{children}</Ctx.Provider>;
}
