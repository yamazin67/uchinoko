import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Btn, Row, T, useC } from './ui';
import { Face, SkyIcon } from './faces';
import { skyKinds, skyName } from './sky';
import { away } from './call';
import { ST, WHAT, askOf, dutyOf, kidName, personName, repText, restAll } from './model';
import { W, clock, dow, hol, md } from './dates';

// 送りと迎えを横にならべる。担当を決めていない家や、土日祝では出さない
export const hasDuty = (s, d) => {
  const o = dutyOf(s, d);
  return !!(o.send || o.pick || s.duty[d]) || (!restAll(s, d) && !hol(d) && dow(d) !== 0 && dow(d) !== 6 && Object.values({ ...s.rota.send, ...s.rota.pick }).some(Boolean));
};
export function Duty({ s, date, open, onSoft }) {
  const c = useC();
  const o = dutyOf(s, date);
  return (
    <View style={{ flexDirection: 'row', gap: 12 }}>
      {['send', 'pick'].map((w) => {
        const a = askOf(s, date, w);
        return (
          <View key={w} style={[P.duty, { backgroundColor: onSoft ? c.card : c.soft }]}>
            <T>{WHAT[w]}</T>
            <T style={{ fontSize: 22, lineHeight: 30, fontWeight: '900', textAlign: 'center' }}>{personName(s, o[w]) || 'なし'}</T>
            {a ? <T k="sub" style={{ fontWeight: '700', textAlign: 'center' }}>{(a.time ? clock(a.time) + '　' : '') + ST[a.st]}</T> : null}
            <Btn small title={a ? 'ひらく' : 'かえる'} label={WHAT[w] + (a ? 'のお願いをひらく' : 'の担当をかえる')} onPress={() => open({ k: 'duty', date, what: w })} style={{ marginTop: 6, backgroundColor: onSoft ? c.soft : c.card }} />
          </View>
        );
      })}
    </View>
  );
}
// on は、くり返す予定の「その日」
export function EventRow({ s, e, open, same, on = e.on || e.date }) {
  const c = useC();
  const kids = e.kid === 'all' ? s.kids : s.kids.filter((k) => k.id === e.kid);
  return (
    <View style={[P.ev, { borderBottomColor: c.line }]}>
      {same ? (
        <View style={{ flexDirection: 'row' }}>{kids.map((k, i) => <View key={k.id} style={i ? { marginLeft: -12 } : null}><Face kid={k} size={38} /></View>)}</View>
      ) : (
        <View style={{ width: 58, alignItems: 'center' }}><T style={{ fontSize: 21, lineHeight: 26, fontWeight: '900' }}>{md(on)}</T><T style={{ fontSize: 13, lineHeight: 18, fontWeight: '700' }}>{W[dow(on)]}曜日</T></View>
      )}
      <View style={{ flex: 1 }}>
        <T k="h3">{e.name}</T>
        <T k="sub">{[kidName(s, e.kid), e.time && clock(e.time) + 'から', repText(e)].filter(Boolean).join('　')}</T>
        {e.off ? <T k="sub" style={{ fontWeight: '700' }}>園・学校はお休み</T> : null}
        {away(s, e, on) ? <T k="sub" style={{ fontWeight: '700' }}>体調不良でお休みします</T> : null}
        {e.bring ? <T k="sub">持ち物：{e.bring}</T> : null}
      </View>
      <Btn small title="なおす" label={e.name + 'をなおす'} onPress={() => open({ k: 'event', id: e.id, date: on })} />
    </View>
  );
}
// 天気を1日ぶん。色だけに頼らず、言葉と数字でも出す
export const deg = (d) => [d.max != null && '最高 ' + d.max + '℃', d.min != null && '最低 ' + d.min + '℃'].filter(Boolean).join('　');
export function SkyLine({ d, head, style }) {
  const c = useC();
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 12 }, style]}>
      <SkyIcon kinds={skyKinds(d.code)} size={46} dark={c.dark} />
      <View style={{ flex: 1 }}>
        {head ? <T k="sub" style={{ fontWeight: '700' }}>{head}</T> : null}
        <T style={{ fontWeight: '800' }}>{d.text || skyName(d.code)}</T>
        <T k="sub">{[deg(d), d.pop != null && '雨や雪 ' + d.pop + '%'].filter(Boolean).join('　')}</T>
      </View>
    </View>
  );
}
const P = StyleSheet.create({
  duty: { flex: 1, borderRadius: 22, paddingHorizontal: 10, paddingVertical: 14, alignItems: 'center' },
  ev: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth },
});
export { Row };
