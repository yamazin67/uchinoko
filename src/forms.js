import React, { useState } from 'react';
import { Alert, Linking, Platform, Share, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { Btn, Check, Chips, Field, Input, Pick, Row, Sheet, T, useC } from './ui';
import { AIS, askFind, askRead, readAnswer, showPlan } from './ai';
import { AGES, prefName } from './sky';
import { allow } from './notify';
import { can, canTell } from './push';
import { FACES, Face } from './faces';
import { useStore } from './store';
import { DO, ST, WHAT, askOf, askText, dutyOf, isOn, kidName, mix, nextOf, pack, personName, rings, tidy, uid, unpack } from './model';
import { W, add, at, clock, dow, hm, jp } from './dates';

export const send = async (message) => {
  try {
    await Share.share({ message });
  } catch {
    // 送り先を選ばずに閉じたときなど。何もしない
  }
};
export const ask = (title, text, ok, go) => {
  if (Platform.OS === 'web') return window.confirm(title + '\n' + text) ? go() : undefined;
  Alert.alert(title, text, [{ text: 'やめる', style: 'cancel' }, { text: ok, style: 'destructive', onPress: go }]);
};
// お知らせを使えないときの理由
export const NO = {
  yes: '通知が許可されていません。端末の「設定」の「通知」で、うちの子ノートの通知を許可してください。',
  home: 'お知らせを使うには、先にこのアプリをホーム画面に置いてください。「せってい」に、置き方があります。',
  no: 'この画面では、お知らせを使えません。',
};
export const Kill = ({ title, onPress }) => <View style={{ alignItems: 'flex-start' }}><Btn kind="danger" title={title} onPress={onPress} /></View>;
export const kidItems = (s, all) => [...(all ? [['all', 'みんな']] : []), ...s.kids.map((k) => [k.id, k.name, <Face key="f" kid={k} size={34} />])];

/* 名前とマーク */
export function Family({ onClose, first }) {
  const { s, set, day } = useStore();
  const [kids, setKids] = useState(() => [0, 1, 2, 3].map((i) => s.kids[i] || { id: '', name: '', face: ['rabbit', 'fire', 'bear', 'cat'][i] }));
  const [n, setN] = useState(Math.max(2, s.kids.length));
  const [pp, setPp] = useState(() => (s.people.length ? s.people : [{ id: 'p0', name: 'パパ' }, { id: 'p1', name: 'ママ' }]));
  const [err, setErr] = useState('');
  const save = () => {
    const k = kids.map((x) => ({ ...x, name: x.name.trim() })).filter((x) => x.name);
    if (!k.length) return setErr('お子さんの名前を、ひとり以上入れてください');
    const gone = s.kids.filter((x) => !k.some((y) => y.id === x.id));
    set((d) => {
      const free = ['k1', 'k2', 'k3', 'k4'].filter((id) => !k.some((x) => x.id === id));
      d.kids = k.map((x) => ({ ...x, id: x.id || free.shift() }));
      d.people = pp.map((p) => ({ ...p, name: p.name.trim() })).filter((p) => p.name);
      d.bag = d.bag.filter((b) => d.kids.some((x) => x.id === b.kid));
      d.sick = d.sick.filter((x) => d.kids.some((y) => y.id === x.kid));
      d.events.forEach((e) => { if (e.kid !== 'all' && !d.kids.some((x) => x.id === e.kid)) e.kid = 'all'; });
      if (first && d.kids.length > 1) {
        d.turns = ['おふろ', 'はみがき'].map((name, i) => ({ id: uid() + i, name, first: d.kids[i % d.kids.length].id, date: day }));
      }
    }, first ? '' : gone.length ? gone.map((x) => x.name).join('・') + 'と、その持ち物を消しました' : '保存しました', gone.length > 0);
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
export function TurnForm({ id, preset, onClose }) {
  const { s, set, day } = useStore();
  const t = s.turns.find((x) => x.id === id);
  const [name, setName] = useState(t?.name || preset || '');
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
const BAGS = ['すいとう', '着替え', 'コップ', 'タオル', 'ハンカチ', 'おむつ', '連絡帳', 'お弁当', '上ばき', 'ぼうし', '体操着', 'ビニール袋'];
export function BagForm({ id, onClose }) {
  const { s, set } = useStore();
  const b = s.bag.find((x) => x.id === id);
  const [name, setName] = useState(b?.name || '');
  const [kids, setKids] = useState(b ? [b.kid] : s.kids.map((k) => k.id));
  const [days, setDays] = useState(b?.days || [1, 2, 3, 4, 5]);
  const [many, setMany] = useState([]);
  const [err, setErr] = useState({});
  const save = () => {
    const l = [...new Set([...many, name.trim()].filter(Boolean))];
    const e = { name: l.length ? '' : b ? '持ち物の名前を入れてください' : '持ち物を選ぶか、名前を入れてください', kids: kids.length ? '' : 'だれの持ち物か選んでください', days: days.length ? '' : '曜日を選んでください' };
    if (e.name || e.kids || e.days) return setErr(e);
    set((d) => {
      if (b) Object.assign(d.bag.find((x) => x.id === id), { name: name.trim(), kid: kids[0], days });
      else kids.forEach((kid) => l.forEach((x) => { if (!d.bag.some((y) => y.kid === kid && y.name === x)) d.bag.push({ id: uid(), name: x, kid, days, done: [] }); }));
    }, b || l.length < 2 ? '' : l.length + 'つの持ち物を入れました');
    onClose();
  };
  return (
    <Sheet open title={b ? '持ち物をなおす' : '持ち物をふやす'} onClose={onClose} onSave={save} foot={b ? <Kill title="この持ち物を消す" onPress={() => { onClose(); set((d) => { d.bag = d.bag.filter((x) => x.id !== id); }, b.name + 'を消しました', true); }} /> : null}>
      {b ? null : <Field label="よくある持ち物（いくつでも）"><Chips multi value={many} onChange={(x) => { setErr({}); setMany(x); }} items={BAGS.map((x) => [x, x])} /></Field>}
      <Field label={b ? '持ち物' : 'ほかの持ち物'} error={err.name}><Input value={name} onChangeText={(x) => { setErr({}); setName(x); }} placeholder={b ? 'すいとう' : 'お昼寝ふとん'} maxLength={24} accessibilityLabel="持ち物" /></Field>
      <Field label="だれの？" error={err.kids}><Chips multi={!b} value={b ? kids[0] : kids} onChange={(v) => { setErr({}); setKids(b ? [v] : v); }} items={kidItems(s)} /></Field>
      <Field label="何曜日？" error={err.days}><Chips multi value={days} onChange={(v) => { setErr({}); setDays([...v].sort()); }} items={[1, 2, 3, 4, 5, 6, 0].map((i) => [i, W[i]])} /></Field>
    </Sheet>
  );
}

/* 予定 */
const EVENTS = ['遠足', '参観日', '発表会', '運動会', '健診', '予防接種', '歯医者', '習い事', 'お休み', '誕生日'];
export function EventForm({ id, date, onClose }) {
  const { s, set, day } = useStore();
  const e = s.events.find((x) => x.id === id);
  const [v, setV] = useState(e || { name: '', date: date || day, time: '', kid: 'all', bring: '', end: '', rep: '', until: '', skip: [], off: false, bell: null });
  const [kind, setKind] = useState(e?.rep || (e?.end ? 'span' : ''));
  const [err, setErr] = useState({});
  const [eve, setEve] = useState(s.note.eve);
  const [no, setNo] = useState(false);
  const usual = s.note.on ? ['eve', 'morn'].filter((x) => rings({}, x, s.note)) : [];
  const [bell, setBell] = useState(e?.bell || usual);
  const [mine, setMine] = useState(!!e?.bell); // この予定だけ、全体の設定と変えたか
  const up = (x) => { setErr({}); setV({ ...v, ...x }); };
  const turn = (k) => { setKind(k); up({ rep: k === 'w' || k === 'y' ? k : '', end: k === 'span' ? (v.end > v.date ? v.end : add(v.date, 1)) : '', until: k === 'w' ? v.until : '' }); };
  // よくある予定は、名前といっしょに、くり返しや休みも合わせる
  const quick = (name) => {
    const k = name === '誕生日' ? 'y' : name === '習い事' ? 'w' : '';
    setKind(k);
    up({ name, rep: k, end: '', until: '', off: name === 'お休み' });
  };
  const move = (x) => up({ date: x, end: kind === 'span' && v.end <= x ? add(x, 1) : v.end, until: v.until && v.until < x ? '' : v.until });
  const rang = bell.filter((x) => x !== 'hour' || v.time);
  const next = nextOf({ ...v, skip: [] }, day) || v.date;
  const when = { eve: at(add(next, -1), eve), morn: at(next, s.note.morn), hour: v.time ? new Date(at(next, v.time).getTime() - 36e5) : null };
  const late = rang.filter((x) => when[x] <= new Date());
  const words = { eve: jp(add(next, -1)) + ' ' + clock(eve), morn: jp(next) + ' ' + clock(s.note.morn), hour: v.time ? jp(next) + ' ' + clock(hm(when.hour)) : '' };
  const note = !rang.length
    ? (s.note.on ? 'この予定のお知らせは出しません。' : 'お知らせはまだ使っていません。選ぶと、使えるようになります。')
    : (late.length < rang.length ? rang.filter((x) => !late.includes(x)).map((x) => words[x]).join('、') + ' に届きます。' : '') + (late.length ? late.map((x) => words[x]).join('、') + ' は、もうすぎています。' : '');
  const save = async () => {
    if (!v.name.trim()) return setErr({ name: '予定の名前を入れてください' });
    if (kind === 'span' && v.end <= v.date) return setErr({ end: 'はじまりの日より、あとの日にしてください' });
    if (mine && rang.length && !s.note.on && !(await allow().catch(() => false))) return setNo(true);
    set((d) => {
      // はじめて使うときは、選んだものだけを出す（毎晩の持ち物などが急に届かないように）
      if (mine && rang.length && !d.note.on) Object.assign(d.note, { on: true, eveOn: rang.includes('eve'), mornOn: rang.includes('morn') });
      if (rang.includes('eve')) d.note.eve = eve;
      const x = { ...v, name: v.name.trim(), bring: v.bring.trim(), bell: mine ? rang : null };
      if (e) d.events = d.events.map((y) => (y.id === id ? x : y));
      else d.events.push({ ...x, id: uid(), ready: false });
    }, e ? 'なおしました' : jp(v.date) + 'に入れました');
    onClose();
  };
  const drop = () => { onClose(); set((d) => { d.events = d.events.filter((x) => x.id !== id); }, e.name + 'を消しました', true); };
  const skip = () => { onClose(); set((d) => { const x = d.events.find((y) => y.id === id); x.skip = [...(x.skip || []), date]; }, jp(date) + 'の' + e.name + 'を休みにしました', true); };
  return (
    <Sheet open title={e ? '予定をなおす' : '予定を入れる'} onClose={onClose} onSave={save} foot={e ? <View style={{ gap: 10, alignItems: 'flex-start' }}>{e.rep === 'w' && date && isOn(e, date) ? <Btn title={jp(date) + 'だけ休みにする'} onPress={skip} /> : null}<Kill title={e.rep ? 'この予定を、これからも全部消す' : 'この予定を消す'} onPress={drop} /></View> : null}>
      <Field label="予定" error={err.name}><Input value={v.name} onChangeText={(name) => up({ name })} placeholder="発表会" maxLength={40} accessibilityLabel="予定" />{e || (v.name && !EVENTS.includes(v.name)) ? null : <Chips value={v.name} onChange={quick} items={EVENTS.map((x) => [x, x])} />}</Field>
      <Field label={kind ? 'はじまりの日' : '日付'}>
        <Pick mode="date" value={v.date} onChange={move} label="日付" />
        <Chips value={kind} onChange={turn} items={[['', '1日だけ'], ['span', '何日も'], ['w', '毎週'], ['y', '毎年']]} />
      </Field>
      {kind === 'span' ? <Field label="さいごの日" error={err.end}><Pick mode="date" value={v.end} onChange={(end) => up({ end })} label="さいごの日" /></Field> : null}
      {kind === 'w' ? (
        <Field label={'毎週' + W[dow(v.date)] + '曜日、いつまで？'}>
          <Chips value={v.until ? 1 : 0} onChange={(x) => up({ until: x ? add(v.date, 91) : '' })} items={[[0, 'ずっと'], [1, '決める']]} />
          {v.until ? <Pick mode="date" value={v.until} onChange={(until) => up({ until: until < v.date ? v.date : until })} label="いつまで" /> : null}
        </Field>
      ) : null}
      <Field label="時間">
        <Chips value={v.time ? 1 : 0} onChange={(x) => up({ time: x ? v.time || '09:00' : '' })} items={[[0, '決めない'], [1, '決める']]} />
        {v.time ? <Pick mode="time" value={v.time} onChange={(x) => up({ time: x })} label="時間" /> : null}
      </Field>
      <Field label="だれの？"><Chips value={v.kid} onChange={(kid) => up({ kid })} items={kidItems(s, true)} /></Field>
      <Field label="園や学校" note={v.off ? 'この予定の日は、毎週の持ち物' + (v.kid === 'all' || s.kids.length < 2 ? 'と、いつもの送り迎え' : '') + 'を出しません。' : ''}>
        <Chips value={v.off ? 1 : 0} onChange={(x) => up({ off: !!x })} items={[[0, 'いつもどおり'], [1, 'お休み']]} />
      </Field>
      <Field label="持ち物" note="お知らせにも出ます。"><Input value={v.bring} onChangeText={(bring) => up({ bring })} placeholder="白いタイツ、水とう" maxLength={80} accessibilityLabel="持ち物" /></Field>
      <Field label="この予定のお知らせ" note={note} error={no ? NO[can()] : ''}>
        <Chips multi value={rang} onChange={(x) => { setNo(false); setMine(true); setBell(x); }} items={[['eve', '前の日の夜'], ['morn', 'その日の朝'], ...(v.time ? [['hour', '1時間前']] : [])]} />
        {rang.includes('eve') ? <><T k="sub">前の日の夜の時間（ほかの予定とも共通）</T><Pick mode="time" value={eve} onChange={setEve} label="前の日の夜の時間" /></> : null}
        {no && Platform.OS !== 'web' ? <Row><Btn small title="設定をひらく" onPress={() => Linking.openSettings()} /></Row> : null}
      </Field>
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
  // 相手がお知らせを使っていれば、アプリからすぐに届く
  const near = !!to && !!s.share && to !== s.me && canTell() && s.posts.some((p) => p.who === to);
  const save = () => {
    const x = { to, time: timeOn ? time : '', kids: kids.length ? kids : s.kids.map((k) => k.id), memo: memo.trim(), st: 'ask' };
    const same = a && a.to === x.to && a.time === x.time && a.memo === x.memo && String(a.kids) === String(x.kids);
    set((d) => {
      d.duty[date] = { ...(d.duty[date] || {}), [what]: to };
      if (to && req) d.asks[key] = same ? a : x;
      else delete d.asks[key];
      // 呼び出しの日の迎えを変えたら、番の記録も合わせる
      if (what === 'pick' && to) for (const y of d.sick) if (y.from === 'call' && y.date === date && y.both) Object.assign(y, { who: to, eta: req ? x.time : y.who === to ? y.eta : '' });
    }, near && req && !same ? personName(s, to) + 'のスマホに知らせます' : '');
    onClose();
    if (to && req && !same && !near) {
      // 小窓が閉じきってから、送り先を選ぶ画面を出す
      const d = { ...s, asks: { ...s.asks, [key]: x } };
      setTimeout(() => send(askText(d, date, what)), 700);
    }
  };
  return (
    <Sheet open title={jp(date) + 'の' + DO[what]} onClose={onClose} onSave={save} saveText={req && to ? (near ? 'お願いする' : '次へ') : '保存する'}>
      <Field label="だれが行く？"><Chips value={to} onChange={setTo} items={[...s.people.map((p) => [p.id, p.name]), ['', 'なし']]} /></Field>
      {to ? (
        <Field label={personName(s, to) + (near ? 'に、お願いする？' : 'に、メッセージでお願いする？')} note={near ? (req ? personName(s, to) + 'のスマホに、すぐお知らせが届きます。返事は、このアプリに届きます。' : '') : req ? (s.share ? 'つながっている家族なら、アプリの中でも返事ができます。' : '') + '「次へ」のあと、LINEやメッセージなどの送り先を選べます。前の日と当日、1時間前に、この端末へお知らせを出せます。' : ''}>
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
          <Row><Btn small title={near ? 'LINEなどでも送る' : 'もういちど知らせる'} onPress={() => send(askText(s, date, what, true))} /></Row>
        </Field>
      ) : null}
    </Sheet>
  );
}
/* 好きなAIにおたよりを読んでもらい、答えを貼りつけて予定に入れる */
export function AiForm({ onClose, find }) {
  const { s, set, day } = useStore();
  const c = useC();
  const [text, setText] = useState('');
  const [got, setGot] = useState(null);
  const [off, setOff] = useState([]);
  const [kid, setKid] = useState('all');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const go = async (name, url, t) => {
    try {
      await Clipboard.setStringAsync(t);
      setMsg('頼み方をコピーしました。' + name + 'に貼りつけてください。');
      await Linking.openURL(url);
    } catch {
      setMsg(name + 'をひらけませんでした。頼み方はコピーしてあるので、自分でひらいて貼りつけてください。');
    }
  };
  const had = (e) => s.events.some((x) => x.date === e.date && x.name === e.name);
  const own = (b) => s.bag.some((x) => x.name === b.name);
  const read = (t) => {
    const r = readAnswer(t, day);
    if (!r.events.length && !r.bag.length) return setErr('予定が見つかりませんでした。AIの答えを、最初から最後までコピーして貼りつけてください。');
    setErr('');
    setOff([...r.events.filter(had).map((e) => e.date + e.name), ...r.bag.filter(own).map((b) => '毎週' + b.name)]);
    setGot(r);
  };
  const paste = async () => {
    const t = await Clipboard.getStringAsync().catch(() => '');
    if (!t) return setErr('コピーした文が見つかりませんでした。下の欄に貼りつけてください。');
    setText(t);
    read(t);
  };
  const flip = (k) => setOff(off.includes(k) ? off.filter((x) => x !== k) : [...off, k]);
  if (got) {
    const n = got.events.filter((e) => !off.includes(e.date + e.name)).length + got.bag.filter((b) => !off.includes('毎週' + b.name)).length;
    const save = () => {
      if (!n) return onClose();
      set((d) => {
        got.events.forEach((e, i) => { if (!off.includes(e.date + e.name)) d.events.push({ rep: '', until: '', skip: [], bell: null, ...e, id: uid() + i, kid, ready: false }); });
        got.bag.forEach((b, i) => { if (!off.includes('毎週' + b.name)) (kid === 'all' ? s.kids.map((k) => k.id) : [kid]).forEach((k, j) => d.bag.push({ ...b, id: uid() + 'b' + i + j, kid: k, done: [] })); });
      }, n + '件を入れました', true);
      onClose();
    };
    return (
      <Sheet open title="たしかめる" onClose={onClose} onSave={save} saveText={n + '件を入れる'}>
        <T>{find ? 'AIはまちがえることがあります。行く前に、主催者や施設のページで日付と時間を確かめてください。' : 'AIは読みまちがえることがあります。日付と時間を、おたよりと見くらべてください。'}</T>
        <Field label="だれの？"><Chips value={kid} onChange={setKid} items={kidItems(s, true)} /></Field>
        <View>
          {got.events.map((e) => <Check key={e.date + e.name} on={!off.includes(e.date + e.name)} plain title={jp(e.date) + (e.end ? 'から ' + jp(e.end) : '') + (e.time ? '　' + clock(e.time) : '') + '\n' + e.name} sub={[e.off && '園・学校はお休み', e.bring && '持ち物：' + e.bring, had(e) && '（もう入っています）'].filter(Boolean).join('　')} onPress={() => flip(e.date + e.name)} />)}
          {got.bag.map((b) => <Check key={'毎週' + b.name} on={!off.includes('毎週' + b.name)} plain title={'毎週 ' + b.days.map((i) => W[i]).join('・') + '\n' + b.name} sub={'毎週の持ち物' + (own(b) ? '（もう入っています）' : '')} onPress={() => flip('毎週' + b.name)} />)}
        </View>
        <Row><Btn title="貼りなおす" onPress={() => { setGot(null); setText(''); }} /></Row>
      </Sheet>
    );
  }
  return (
    <Sheet open title={find ? 'AIにさがしてもらう' : 'AIにたのむ'} onClose={onClose}>
      <View style={{ gap: 10 }}>
        <T k="h2">{find ? '子どものイベントをさがす' : 'おたよりから予定を入れる'}</T>
        <T>{find ? '1. AIを選ぶと、「' + s.area.name + 'の近くで、子どもが楽しめるイベント」の頼み方をコピーしてひらきます。貼りつけて送ってください。' : '1. AIを選ぶと、頼み方をコピーしてひらきます。貼りつけて、おたよりの写真をつけて送ってください。'}</T>
        <Row>{AIS.map(([name, url]) => <Btn key={name} title={name} label={name + 'をひらく'} onPress={() => go(name, url, find ? askFind(day, prefName(s.area.pref) + s.area.name, AGES.filter((x) => s.ages.includes(x[0])).map((x) => x[1]).join('と')) : askRead(day))} />)}</Row>
        {msg ? <T style={{ fontWeight: '700', backgroundColor: c.soft, padding: 12, borderRadius: 14, overflow: 'hidden' }} accessibilityLiveRegion="polite">{msg}</T> : null}
        <T style={{ marginTop: 8 }}>2. 返ってきた答えを全部コピーして、ここにもどります。</T>
        <Row><Btn kind="main" title="答えを貼りつける" onPress={paste} /></Row>
        <Field label="うまく貼れないとき" error={err}>
          <Input multiline value={text} onChangeText={(t) => { setErr(''); setText(t); }} placeholder="ここに貼りつけ" maxLength={20000} accessibilityLabel="AIの答え" />
        </Field>
        {text ? <Row><Btn title="この文から読みとる" onPress={() => read(text)} /></Row> : null}
      </View>
      {find ? null : <View style={{ gap: 10 }}>
        <T k="h2">予定を見せて相談する</T>
        <T>これから1か月の予定をコピーして、AIをひらきます。お子さんの名前は「子ども1」のように置きかえます。</T>
        <Row>{AIS.map(([name, url]) => <Btn key={name} small title={name} label={name + 'に予定を相談する'} onPress={() => go(name, url, showPlan(s, day))} />)}</Row>
      </View>}
      <T k="sub">{find ? '貼りつけた文は、選んだAIの会社に送られます。文に入るのは、市区町村の名前と年れいの範囲だけです。' : '写真や文章は、選んだAIの会社に送られます。名前や住所が写っているときは、隠してから送ってください。このアプリから勝手に送ることはありません。'}</T>
    </Sheet>
  );
}

/* 家族から受けとる。控えをもどすときも同じ */
export function GetForm({ onClose, first }) {
  const { s, set } = useStore();
  const [text, setText] = useState('');
  const [got, setGot] = useState(null);
  const [all, setAll] = useState(first || !s.events.length ? 1 : 0);
  const [err, setErr] = useState('');
  const read = (t) => {
    const x = unpack(t);
    if (!x) return setErr('うちの子ノートの内容が見つかりませんでした。送られてきた文を、最初から最後までコピーして貼りつけてください。');
    setErr('');
    setGot(x);
  };
  const paste = async () => {
    const t = await Clipboard.getStringAsync().catch(() => '');
    if (!t) return setErr('コピーした文が見つかりませんでした。下の欄に貼りつけてください。');
    setText(t.slice(0, 60000));
    read(t);
  };
  const save = () => {
    if (all) {
      const { at: _, ...x } = got;
      set((d) => { const keep = { note: d.note, follow: d.follow, me: d.me, here: d.here, share: d.share, posts: d.posts, media: d.media, mlim: d.mlim }; Object.assign(d, x, keep); }, '受けとった内容にしました', !first);
    } else {
      const n = mix(tidy(JSON.parse(JSON.stringify(s))), got);
      if (n) set((d) => { mix(d, got); }, n + '件を足しました', true);
      else set(() => {}, '足りないものはありませんでした');
    }
    onClose();
  };
  if (got)
    return (
      <Sheet open title="受けとる" onClose={onClose} onSave={save} saveText={all ? '入れかえる' : '足す'}>
        <View style={{ gap: 4 }}>
          <T k="h2">{got.kids.map((k) => k.name).join('・')}</T>
          <T>{'予定 ' + got.events.length + '件、毎週の持ち物 ' + got.bag.length + '件' + (got.at ? '（' + jp(got.at) + 'の内容）' : '')}</T>
        </View>
        {first ? null : (
          <Field label="どうやって受けとる？" note={all ? '今この端末に入っている名前、予定、持ち物、送り迎えは、受けとった内容に変わります。' + (s.share ? 'つながっている家族のスマホも、同じように変わります。' : '') : '今ある内容はそのまま残して、入っていない予定や持ち物だけを足します。'}>
            <Chips value={all} onChange={setAll} items={[[0, '足りないものだけ足す'], [1, '全部入れかえる']]} />
          </Field>
        )}
      </Sheet>
    );
  return (
    <Sheet open title="受けとる" onClose={onClose}>
      <T>家族から送られてきた文を、全部コピーしてから押してください。</T>
      <Row><Btn kind="main" title="貼りつける" onPress={paste} /></Row>
      <Field label="うまく貼れないとき" error={err}>
        <Input multiline value={text} onChangeText={(t) => { setErr(''); setText(t); }} placeholder="ここに貼りつけ" maxLength={60000} style={{ maxHeight: 200 }} accessibilityLabel="受けとった文" />
      </Field>
      {text ? <Row><Btn title="この文を読みとる" onPress={() => read(text)} /></Row> : null}
    </Sheet>
  );
}
export const give = (s) => send(pack(s));
export const keep = (s) => Clipboard.setStringAsync(pack(s));
export { add, clock, kidName };
