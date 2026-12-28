import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Band, Btn, Chips, Field, Row, Sheet, T, useC } from './ui';
import { COL } from './faces';
import { useStore } from './store';
import { kidItems } from './forms';
import { allow } from './notify';
import { dayMin, endOf, onAir, span, tvTurn } from './tv';
import { turnOrder, uid } from './model';
import { W, add, dow, md } from './dates';

const useNow = (on) => {
  const [n, setN] = useState(Date.now());
  useEffect(() => {
    setN(Date.now());
    if (!on) return undefined;
    const t = setInterval(() => setN(Date.now()), 5000);
    return () => clearInterval(t);
  }, [on]);
  return n;
};
const names = (s, m) => s.kids.filter((k) => m.kids.includes(k.id)).map((k) => k.name).join('・');

/* テレビ・タブレットの時間。はかっている間は上のほうに出す */
export function WatchBand({ open, wide, live }) {
  const { s, set, day } = useStore();
  const c = useC();
  const run = onAir(s, Date.now());
  const now = useNow(run.length > 0);
  if (live !== run.length > 0) return null;
  const sum = s.kids.map((k) => [k, dayMin(s, k.id, day, now)]);
  const turn = tvTurn(s);
  const over = s.mlim ? sum.filter((x) => x[1] > s.mlim) : [];
  const end = (m) => set((d) => { const x = d.media.find((y) => y.id === m.id); x.end = Date.now(); }, names(s, m) + 'の時間をおわりました', true);
  const more = (m) => set((d) => { const x = d.media.find((y) => y.id === m.id); x.min = Math.max(x.min, Math.ceil((Date.now() - x.at) / 6e4)) + 10; if (!d.here.includes(m.id)) d.here.push(m.id); }, 'あと10分のばしました', true);
  return (
    <Band wide={wide} tone={live ? 'soft' : 'bg'}>
      <Row style={{ justifyContent: 'space-between' }}><T k="h2" accessibilityRole="header">テレビ・タブレット</T>{live ? null : <Btn small title="これまで" label="テレビ・タブレットのこれまで" onPress={() => open({ k: 'watch', past: true })} />}</Row>
      {run.map((m) => {
        const left = m.min ? Math.ceil((m.at + m.min * 6e4 - now) / 6e4) : 0;
        return (
          <View key={m.id} style={{ gap: 6 }}>
            <T>{names(s, m)}</T>
            <T style={[{ fontSize: 30, lineHeight: 42, fontWeight: '900' }, m.min && left <= 0 && { color: c.red }]} accessibilityLiveRegion="polite">{!m.min ? span(Math.floor((now - m.at) / 6e4)) + ' 見ています' : left > 0 ? 'のこり ' + span(left) : 'おしまいの時間です'}</T>
            <Row><Btn kind="main" title="おわり" label={names(s, m) + 'の時間をおわる'} onPress={() => end(m)} />{m.min ? <Btn title="あと10分" onPress={() => more(m)} /> : null}</Row>
          </View>
        );
      })}
      {turn && !live ? <T style={{ fontWeight: '700' }}>{turn.name}は、きょうは{turnOrder(turn, s.kids, day)[0].name}、あしたは{turnOrder(turn, s.kids, add(day, 1))[0].name}の番です。</T> : null}
      {sum.some((x) => x[1]) || s.mlim ? <T k={live ? 'sub' : 'p'}>{'きょう　' + sum.map(([k, n]) => k.name + ' ' + span(n)).join('、') + (s.mlim ? '（1日 ' + span(s.mlim) + 'まで）' : '')}</T> : <T>時間を決めてはじめると、5分前とおしまいの時間にお知らせします。</T>}
      {over.length ? <T style={{ color: c.red, fontWeight: '700' }}>{over.map(([k]) => k.name).join('・')}は、1日のめやすをこえました。</T> : null}
      {live ? null : <Row><Btn title="はかる" label="テレビ・タブレットの時間をはかる" onPress={() => open({ k: 'watch' })} />{s.kids.length > 1 && !turn ? <Btn title="だれの番か決める" onPress={() => open({ k: 'turn', preset: 'タブレット' })} /> : null}</Row>}
    </Band>
  );
}

export function WatchForm({ onClose, past, toTop }) {
  const { s, set, day } = useStore();
  const c = useC();
  const turn = tvTurn(s);
  // 番を決めてあるときは、きょうの番の子から
  const [kids, setKids] = useState(turn ? [turnOrder(turn, s.kids, day)[0].id] : s.kids.map((k) => k.id));
  const [min, setMin] = useState(30);
  const [done, setDone] = useState(0);
  const [lim, setLim] = useState(s.mlim);
  const [err, setErr] = useState('');
  const now = Date.now();
  const save = async () => {
    if (past) { set((d) => { d.mlim = lim; }, lim !== s.mlim ? '保存しました' : ''); return onClose(); }
    if (!kids.length) return setErr('だれが見るか選んでください');
    const ok = done || !min || (await allow().catch(() => false));
    const id = uid(), at = Date.now();
    set((d) => {
      d.media.push(done ? { id, kids, d: day, at: at - min * 6e4, min, end: at } : { id, kids, d: day, at, min, end: 0 });
      if (!done) d.here = [...d.here, id];
    }, done ? span(min) + 'を足しました' : ok ? '' : '通知が許可されていないので、時間になっても音は出ません', !!done);
    onClose();
    if (!done) toTop();
  };
  const days = Array.from({ length: 7 }, (_, i) => add(day, i - 6));
  const top = Math.max(60, s.mlim, ...days.flatMap((d) => s.kids.map((k) => dayMin(s, k.id, d, now))));
  if (past)
    return (
      <Sheet open title="テレビ・タブレット" onClose={onClose} onSave={save}>
        <Field label="この1週間">
          {days.map((d) => (
            <View key={d} style={Z.day}>
              <T k="sub" style={{ width: 74 }}>{md(d)}（{W[dow(d)]}）</T>
              <View style={{ flex: 1, gap: 3 }}>
                {s.kids.every((k) => !dayMin(s, k.id, d, now)) ? <T k="sub">記録なし</T> : s.kids.map((k) => {
                  const n = dayMin(s, k.id, d, now), over = s.mlim && n > s.mlim;
                  return (
                    <View key={k.id} style={Z.row} accessible accessibilityLabel={k.name + ' ' + span(n) + (over ? ' めやすをこえています' : '')}>
                      <View style={{ width: `${(n / top) * 55}%`, height: 12, borderRadius: 4, backgroundColor: COL[k.id] }} />
                      <T k="sub" style={over ? { color: c.red, fontWeight: '700' } : null}>{k.name + ' ' + span(n)}</T>
                    </View>
                  );
                })}
              </View>
            </View>
          ))}
        </Field>
        <Field label="1日のめやす" note={lim ? 'こえた日は、赤い字で出します。' : ''}><Chips value={lim} onChange={setLim} items={[[0, '決めない'], [30, '30分'], [60, '1時間'], [90, '1時間半'], [120, '2時間']]} /></Field>
        {s.media.some((m) => m.d === day && endOf(m, now)) ? (
          <Field label="きょうの記録をなおす">
            {s.media.filter((m) => m.d === day && endOf(m, now)).map((m) => {
              const n = Math.round((endOf(m, now) - m.at) / 6e4);
              return <Row key={m.id} style={{ flexWrap: 'nowrap', justifyContent: 'space-between' }}><T style={{ flex: 1 }}>{names(s, m)}　{span(n)}</T><Btn small title="消す" label={names(s, m) + ' ' + span(n) + 'を消す'} onPress={() => set((d) => { d.media = d.media.filter((x) => x.id !== m.id); }, '消しました', true)} /></Row>;
            })}
          </Field>
        ) : null}
      </Sheet>
    );
  return (
    <Sheet open title="時間をはかる" onClose={onClose} onSave={save} saveText={done ? '足す' : 'はじめる'}>
      {s.kids.length > 1 ? <Field label="だれが見る？" error={err}><Chips multi value={kids} onChange={(x) => { setErr(''); setKids(x); }} items={kidItems(s)} /></Field> : null}
      <Field label={done ? '何分見た？' : '何分見る？'} note={done ? '' : min ? '5分前と、おしまいの時間に、この端末でお知らせします。' : '「おわり」を押すまではかります。'}>
        <Chips value={min} onChange={setMin} items={[...(done ? [] : [[0, '決めない']]), [15, '15分'], [20, '20分'], [30, '30分'], [45, '45分'], [60, '1時間'], [90, '1時間半']]} />
      </Field>
      <Field label="いつの分？"><Chips value={done} onChange={(x) => { setDone(x); if (x && !min) setMin(30); }} items={[[0, 'これから見る'], [1, 'もう見た']]} /></Field>
    </Sheet>
  );
}
const Z = StyleSheet.create({ day: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 5 }, row: { flexDirection: 'row', alignItems: 'center', gap: 8 } });
