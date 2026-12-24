import React, { useState } from 'react';
import { Alert, Platform, Share, View } from 'react-native';
import { Btn, Chips, Field, Input, Pick, Row, Sheet, T } from './ui';
import { FACES, Face } from './faces';
import { useStore } from './store';
import { DO, ST, WHAT, askOf, askText, dutyOf, kidName, personName, uid } from './model';
import { W, add, clock, jp } from './dates';

export const send = async (message) => {
  try {
    await Share.share({ message });
  } catch {
    // 送り先を選ばずに閉じたときなど。何もしない
  }
};
export const ask = (title, text, ok, go) => {
  if (Platform.OS === 'web') return go();
  Alert.alert(title, text, [{ text: 'やめる', style: 'cancel' }, { text: ok, style: 'destructive', onPress: go }]);
};
const Kill = ({ title, onPress }) => <View style={{ alignItems: 'flex-start' }}><Btn kind="danger" title={title} onPress={onPress} /></View>;
const kidItems = (s, all) => [...(all ? [['all', 'みんな']] : []), ...s.kids.map((k) => [k.id, k.name, <Face key="f" kid={k} size={34} />])];

/* 名前とマーク */
export function Family({ onClose, first }) {
  const { s, set } = useStore();
  const [kids, setKids] = useState(() => [0, 1, 2, 3].map((i) => s.kids[i] || { id: '', name: '', face: ['rabbit', 'fire', 'bear', 'cat'][i] }));
  const [n, setN] = useState(Math.max(2, s.kids.length));
  const [pp, setPp] = useState(() => (s.people.length ? s.people : [{ id: 'p0', name: 'パパ' }, { id: 'p1', name: 'ママ' }]));
  const [err, setErr] = useState('');
  const save = () => {
    const k = kids.map((x) => ({ ...x, name: x.name.trim() })).filter((x) => x.name);
    if (!k.length) return setErr('お子さんの名前を、ひとり以上入れてください');
    set((d) => {
      const free = ['k1', 'k2', 'k3', 'k4'].filter((id) => !k.some((x) => x.id === id));
      d.kids = k.map((x) => ({ ...x, id: x.id || free.shift() }));
      d.people = pp.map((p) => ({ ...p, name: p.name.trim() })).filter((p) => p.name);
      d.bag = d.bag.filter((b) => d.kids.some((x) => x.id === b.kid));
      d.events.forEach((e) => { if (e.kid !== 'all' && !d.kids.some((x) => x.id === e.kid)) e.kid = 'all'; });
      if (first && d.kids.length > 1) {
        const t = new Date();
        const day = [t.getFullYear(), String(t.getMonth() + 1).padStart(2, '0'), String(t.getDate()).padStart(2, '0')].join('-');
        d.turns = ['おふろ', 'はみがき'].map((name, i) => ({ id: uid() + i, name, first: d.kids[i % d.kids.length].id, date: day }));
      }
    }, first ? '' : '保存しました');
    onClose();
  };
  const upd = (i, x) => { setErr(''); setKids(kids.map((k, j) => (j === i ? { ...k, ...x } : k))); };
  return (
    <Sheet open title={first ? 'はじめに' : '名前とマーク'} onClose={onClose} onSave={save}>
      {kids.slice(0, n).map((k, i) => (
        <Field key={i} label={`お子さん ${i + 1}`} error={i === 0 ? err : ''} note={i && !k.id ? 'いないときは空けておきます' : ''}>
          <Input value={k.name} onChangeText={(name) => upd(i, { name })} placeholder="よび名" maxLength={12} accessibilityLabel={`お子さん ${i + 1} のよび名`} />
          <Chips value={k.face} onChange={(face) => upd(i, { face })} items={Object.entries(FACES).map(([v, [l]]) => [v, l, <Face key="f" kid={{ id: k.id || 'k' + (i + 1), face: v }} size={34} />])} />
        </Field>
      ))}
      {n < 4 ? <Row><Btn small title="お子さんをふやす" onPress={() => setN(n + 1)} /></Row> : null}
      <Field label="送り迎えをする人" note="おばあちゃんなど、お願いする人も入れておくと便利です。">
        {pp.map((p, i) => (
          <Input key={p.id} value={p.name} onChangeText={(name) => setPp(pp.map((q, j) => (j === i ? { ...q, name } : q)))} placeholder="よび名" maxLength={12} accessibilityLabel={`送り迎えをする人 ${i + 1}`} />
        ))}
        {pp.length < 6 ? <Row><Btn small title="人をふやす" onPress={() => setPp([...pp, { id: 'p' + uid(), name: '' }])} /></Row> : null}
      </Field>
    </Sheet>
  );
}

/* 順番を決めること */
export function TurnForm({ id, onClose }) {
  const { s, set, day } = useStore();
  const t = s.turns.find((x) => x.id === id);
  const [name, setName] = useState(t?.name || '');
  const [first, setFirst] = useState(s.kids[0].id);
  const [err, setErr] = useState('');
  const save = () => {
    if (!name.trim()) return setErr('何の順番か入れてください');
    set((d) => {
      if (t) Object.assign(d.turns.find((x) => x.id === id), { name: name.trim() });
      else d.turns.push({ id: uid(), name: name.trim(), first, date: day });
    });
    onClose();
  };
  return (
    <Sheet open title={t ? '順番をなおす' : '順番をふやす'} onClose={onClose} onSave={save} foot={t ? <Kill title="この順番を消す" onPress={() => { onClose(); set((d) => { d.turns = d.turns.filter((x) => x.id !== id); }, t.name + 'の順番を消しました', true); }} /> : null}>
      <Field label="何の順番？" error={err}><Input value={name} onChangeText={(x) => { setErr(''); setName(x); }} placeholder="ボタンを おす" maxLength={14} accessibilityLabel="何の順番" /></Field>
      {t ? null : <Field label="きょう、先なのは？" note="あしたからは、1日ごとに入れかわります。"><Chips value={first} onChange={setFirst} items={kidItems(s)} /></Field>}
    </Sheet>
  );
}

/* 毎週の持ち物 */
export function BagForm({ id, onClose }) {
  const { s, set } = useStore();
  const b = s.bag.find((x) => x.id === id);
  const [name, setName] = useState(b?.name || '');
  const [kids, setKids] = useState(b ? [b.kid] : s.kids.map((k) => k.id));
  const [days, setDays] = useState(b?.days || [1, 2, 3, 4, 5]);
  const [err, setErr] = useState({});
  const save = () => {
    const e = { name: name.trim() ? '' : '持ち物の名前を入れてください', kids: kids.length ? '' : 'だれの持ち物か選んでください', days: days.length ? '' : '曜日を選んでください' };
    if (e.name || e.kids || e.days) return setErr(e);
    set((d) => {
      if (b) Object.assign(d.bag.find((x) => x.id === id), { name: name.trim(), kid: kids[0], days });
      else kids.forEach((kid, i) => d.bag.push({ id: uid() + i, name: name.trim(), kid, days, done: [] }));
    });
    onClose();
  };
  return (
    <Sheet open title={b ? '持ち物をなおす' : '持ち物をふやす'} onClose={onClose} onSave={save} foot={b ? <Kill title="この持ち物を消す" onPress={() => { onClose(); set((d) => { d.bag = d.bag.filter((x) => x.id !== id); }, b.name + 'を消しました', true); }} /> : null}>
      <Field label="持ち物" error={err.name}><Input value={name} onChangeText={(x) => { setErr({}); setName(x); }} placeholder="すいとう" maxLength={24} accessibilityLabel="持ち物" /></Field>
      <Field label="だれの？" error={err.kids}><Chips multi={!b} value={b ? kids[0] : kids} onChange={(v) => { setErr({}); setKids(b ? [v] : v); }} items={kidItems(s)} /></Field>
      <Field label="何曜日？" error={err.days}><Chips multi value={days} onChange={(v) => { setErr({}); setDays([...v].sort()); }} items={[1, 2, 3, 4, 5, 6, 0].map((i) => [i, W[i]])} /></Field>
    </Sheet>
  );
}

/* 予定 */
export function EventForm({ id, date, onClose }) {
  const { s, set, day } = useStore();
  const e = s.events.find((x) => x.id === id);
  const [v, setV] = useState(e || { name: '', date: date || day, time: '', kid: 'all', bring: '' });
  const [err, setErr] = useState('');
  const up = (x) => { setErr(''); setV({ ...v, ...x }); };
  const save = () => {
    if (!v.name.trim()) return setErr('予定の名前を入れてください');
    if (!/^\d{4}-\d\d-\d\d$/.test(v.date)) return setErr('日付を選んでください');
    set((d) => {
      const x = { ...v, name: v.name.trim(), bring: v.bring.trim() };
      if (e) d.events = d.events.map((y) => (y.id === id ? x : y));
      else d.events.push({ ...x, id: uid(), ready: false });
    }, jp(v.date) + 'に入れました');
    onClose();
  };
  return (
    <Sheet open title={e ? '予定をなおす' : '予定を入れる'} onClose={onClose} onSave={save} foot={e ? <Kill title="この予定を消す" onPress={() => { onClose(); set((d) => { d.events = d.events.filter((x) => x.id !== id); }, e.name + 'を消しました', true); }} /> : null}>
      <Field label="予定" error={err}><Input value={v.name} onChangeText={(name) => up({ name })} placeholder="発表会" maxLength={40} accessibilityLabel="予定" /></Field>
      <Field label="日付"><Pick mode="date" value={v.date} onChange={(x) => up({ date: x })} label="日付" /></Field>
      <Field label="時間">
        <Chips value={v.time ? 1 : 0} onChange={(x) => up({ time: x ? v.time || '09:00' : '' })} items={[[0, '決めない'], [1, '決める']]} />
        {v.time ? <Pick mode="time" value={v.time} onChange={(x) => up({ time: x })} label="時間" /> : null}
      </Field>
      <Field label="だれの？"><Chips value={v.kid} onChange={(kid) => up({ kid })} items={kidItems(s, true)} /></Field>
      <Field label="持ち物" note="前の日の夜のお知らせにも出ます。"><Input value={v.bring} onChangeText={(bring) => up({ bring })} placeholder="白いタイツ、水とう" maxLength={80} accessibilityLabel="持ち物" /></Field>
    </Sheet>
  );
}

/* 曜日ごとの担当 */
export function RotaForm({ onClose }) {
  const { s, set } = useStore();
  const [r, setR] = useState(s.rota);
  const items = [['', 'なし'], ...s.people.map((p) => [p.id, p.name])];
  return (
    <Sheet open title="いつもの送り迎え" onClose={onClose} onSave={() => { set((d) => { d.rota = r; }, '保存しました'); onClose(); }}>
      <T k="sub">祝日と日曜は、担当なしになります。その日だけ変えるときは「きょう」や「よてい」で変えられます。</T>
      {[1, 2, 3, 4, 5, 6].map((i) => (
        <View key={i} style={{ gap: 8 }}>
          <T k="h3">{W[i]}曜日</T>
          {['send', 'pick'].map((w) => (
            <Row key={w} style={{ flexWrap: 'nowrap', alignItems: 'flex-start' }}>
              <T style={{ width: 44, paddingTop: 10 }}>{WHAT[w]}</T>
              <View style={{ flex: 1 }}><Chips value={r[w][i] || ''} onChange={(v) => setR({ ...r, [w]: { ...r[w], [i]: v } })} items={items} /></View>
            </Row>
          ))}
        </View>
      ))}
    </Sheet>
  );
}

/* その日の担当を変える・お願いする */
export function DutyForm({ date, what, onClose }) {
  const { s, set } = useStore();
  const key = date + '-' + what;
  const cur = dutyOf(s, date)[what];
  const a = askOf(s, date, what);
  const [to, setTo] = useState(cur);
  const [req, setReq] = useState(!!a);
  const [timeOn, setTimeOn] = useState(a ? !!a.time : what === 'pick');
  const [time, setTime] = useState(a?.time || (what === 'pick' ? '16:30' : '08:00'));
  const [kids, setKids] = useState(a?.kids || s.kids.map((k) => k.id));
  const [memo, setMemo] = useState(a?.memo || '');
  const save = () => {
    const x = { to, time: timeOn ? time : '', kids: kids.length ? kids : s.kids.map((k) => k.id), memo: memo.trim(), st: 'ask' };
    const same = a && a.to === x.to && a.time === x.time && a.memo === x.memo && String(a.kids) === String(x.kids);
    set((d) => {
      d.duty[date] = { ...(d.duty[date] || {}), [what]: to };
      if (to && req) d.asks[key] = same ? a : x;
      else delete d.asks[key];
    });
    onClose();
    if (to && req && !same) {
      // 小窓が閉じきってから、送り先を選ぶ画面を出す
      const d = { ...s, asks: { ...s.asks, [key]: x } };
      setTimeout(() => send(askText(d, date, what)), 700);
    }
  };
  return (
    <Sheet open title={jp(date) + 'の' + DO[what]} onClose={onClose} onSave={save} saveText={req && to ? '次へ' : '保存する'}>
      <Field label="だれが行く？"><Chips value={to} onChange={setTo} items={[...s.people.map((p) => [p.id, p.name]), ['', 'なし']]} /></Field>
      {to ? (
        <Field label={personName(s, to) + 'に、メッセージでお願いする？'} note={req ? '「次へ」のあと、LINEやメッセージなどの送り先を選べます。前の日と当日、1時間前に、この端末へお知らせを出せます。' : ''}>
          <Chips value={req ? 1 : 0} onChange={(v) => setReq(!!v)} items={[[0, 'しない'], [1, 'お願いする']]} />
        </Field>
      ) : null}
      {to && req ? (
        <>
          <Field label="時間">
            <Chips value={timeOn ? 1 : 0} onChange={(v) => setTimeOn(!!v)} items={[[0, '決めない'], [1, '決める']]} />
            {timeOn ? <Pick mode="time" value={time} onChange={setTime} label="時間" /> : null}
          </Field>
          {s.kids.length > 1 ? <Field label="だれの？"><Chips multi value={kids} onChange={setKids} items={kidItems(s)} /></Field> : null}
          <Field label="ひとこと"><Input multiline value={memo} onChangeText={setMemo} placeholder="チャイルドシートは車にあります" maxLength={120} accessibilityLabel="ひとこと" /></Field>
        </>
      ) : null}
      {a ? (
        <Field label={'返事：' + ST[a.st]} note="返事が来たら、ここで変えておきます。">
          <Chips value={a.st} onChange={(st) => set((d) => { d.asks[key].st = st; })} items={Object.entries(ST)} />
          <Row><Btn small title="もういちど知らせる" onPress={() => send(askText(s, date, what, true))} /></Row>
        </Field>
      ) : null}
    </Sheet>
  );
}
export { add, clock, kidName };
