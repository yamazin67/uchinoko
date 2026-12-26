import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Band, Btn, Row, T, useC } from './ui';
import { COL } from './faces';
import { useStore } from './store';
import { coming, eventsOn, restAll } from './model';
import { Duty, EventRow, SkyLine, hasDuty } from './parts';
import { skyOn } from './sky';
import { W, add, dow, hol, jp } from './dates';

export function Plan({ open, wide, top, spot }) {
  const { s, day, sky } = useStore();
  const c = useC();
  const [off, setOff] = useState(spot ? (+spot.slice(0, 4) - +day.slice(0, 4)) * 12 + (+spot.slice(5, 7) - +day.slice(5, 7)) : 0);
  const [sel, setSel] = useState(spot || '');
  const [all, setAll] = useState(false);
  const y0 = +day.slice(0, 4), m0 = +day.slice(5, 7) - 1 + off;
  const y = y0 + Math.floor(m0 / 12), m = ((m0 % 12) + 12) % 12;
  const first = y + '-' + String(m + 1).padStart(2, '0') + '-01';
  const len = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  const cells = [...Array(dow(first)).fill(null), ...Array.from({ length: len }, (_, i) => add(first, i))];
  while (cells.length % 7) cells.push(null);
  const pick = sel || (off ? first : day);
  const ev = eventsOn(s, pick);
  const later = coming(s, day);
  const mx = all ? 999 : 8;
  const past = pick < day;

  const cal = (
    <Band wide={wide}>
      <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
        <Btn small title="まえ" label="まえの月" onPress={() => { setOff(off - 1); setSel(''); }} />
        <T k="h2" accessibilityRole="header">{y}年{m + 1}月</T>
        <Btn small title="つぎ" label="つぎの月" onPress={() => { setOff(off + 1); setSel(''); }} />
      </Row>
      <View>
        <View style={{ flexDirection: 'row' }}>{W.map((x) => <Text key={x} maxFontSizeMultiplier={1.2} style={{ flex: 1, textAlign: 'center', fontWeight: '700', fontSize: 13, color: c.ink, paddingVertical: 4 }}>{x}</Text>)}</View>
        {Array.from({ length: cells.length / 7 }, (_, r) => (
          <View key={r} style={{ flexDirection: 'row', gap: 3, marginTop: 3 }}>
            {cells.slice(r * 7, r * 7 + 7).map((d, i) => {
              if (!d) return <View key={i} style={S.cell} />;
              const l = eventsOn(s, d), on = d === pick, red = i === 0 || hol(d) || restAll(s, d);
              return (
                <Pressable key={d} onPress={() => setSel(d)} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={jp(d) + (hol(d) ? ' ' + hol(d) : '') + (l.length ? ' 予定' + l.length + '件' : '')} style={[S.cell, { backgroundColor: on ? c.btn : c.soft, opacity: d < day && !on ? 0.55 : 1 }]}>
                  <Text maxFontSizeMultiplier={1.2} style={{ fontWeight: '700', fontSize: 15, color: on ? c.btnInk : red ? c.red : c.ink, textDecorationLine: d === day ? 'underline' : 'none' }}>{+d.slice(8)}</Text>
                  {l.slice(0, 2).map((e) => (
                    <View key={e.id} style={{ alignSelf: 'stretch', borderRadius: 5, paddingHorizontal: 3, backgroundColor: e.kid === 'all' ? '#ffd22e' : COL[e.kid] || '#ffd22e' }}>
                      <Text numberOfLines={1} ellipsizeMode="clip" allowFontScaling={false} style={{ fontSize: 10, lineHeight: 14, fontWeight: '700', color: '#2b2205' }}>{e.name}</Text>
                    </View>
                  ))}
                  {l.length > 2 ? <Text allowFontScaling={false} style={{ fontSize: 10, lineHeight: 12, fontWeight: '700', color: on ? c.btnInk : c.ink }}>+{l.length - 2}</Text> : null}
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
    </Band>
  );
  const one = (
    <Band tone="soft" wide={wide}>
      <T k="h2" accessibilityRole="header">{jp(pick) + (hol(pick) ? '　' + hol(pick) : '')}</T>
      {!past && skyOn(sky, pick) ? <SkyLine d={skyOn(sky, pick)} /> : null}
      {ev.length ? <View>{ev.map((e) => <EventRow key={e.id} s={s} e={e} on={pick} open={open} same />)}</View> : <T k="sub">この日の予定はありません</T>}
      {hasDuty(s, pick) ? <Duty s={s} date={pick} open={open} onSoft /> : null}
      {past ? null : <Row><Btn title="この日に予定を入れる" onPress={() => open({ k: 'event', date: pick })} />{s.people.length ? <Btn title="お迎えをお願いする" onPress={() => open({ k: 'duty', date: pick, what: 'pick' })} /> : null}</Row>}
    </Band>
  );
  const list = (
    <Band wide={wide}>
      <T k="h2" accessibilityRole="header">これからの予定</T>
      {later.length ? <View>{later.slice(0, mx).map((e) => <EventRow key={e.id} s={s} e={e} open={open} />)}</View> : <T k="sub">まだありません。園のおたよりを見ながら入れてみてください。</T>}
      {later.length > mx ? <Row><Btn title={'ぜんぶ見る（' + later.length + '）'} onPress={() => setAll(true)} /></Row> : null}
    </Band>
  );
  return (
    <View>
      <View style={{ backgroundColor: c.sun, paddingTop: top + 14, paddingBottom: 22, paddingHorizontal: 18 }}>
        <Row style={[{ justifyContent: 'space-between' }, wide && { width: '100%', maxWidth: 1080, alignSelf: 'center' }]}>
          <T k="h1" accessibilityRole="header">よてい</T>
          <Row style={{ gap: 8 }}><Btn title="AIにたのむ" onPress={() => open({ k: 'ai' })} style={{ backgroundColor: c.card }} /><Btn kind="main" title="予定を入れる" onPress={() => open({ k: 'event', date: past ? day : pick })} /></Row>
        </Row>
      </View>
      {wide ? <View style={S.cols}><View style={S.col}>{cal}</View><View style={S.col}>{one}{list}</View></View> : <View>{cal}{one}{list}</View>}
    </View>
  );
}
const S = StyleSheet.create({
  cell: { flex: 1, minHeight: 62, borderRadius: 12, padding: 3, gap: 2, alignItems: 'center', overflow: 'hidden' },
  cols: { flexDirection: 'row', gap: 18, padding: 18, width: '100%', maxWidth: 1160, alignSelf: 'center' },
  col: { flex: 1, gap: 18 },
});
