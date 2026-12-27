import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Store, useStore } from './src/store';
import { Btn, T, useC } from './src/ui';
import { Face, Icon } from './src/faces';
import { Today } from './src/Today';
import { Plan } from './src/Plan';
import { AreaForm, Out } from './src/Out';
import { BellForm, Settings } from './src/Settings';
import { BookForm, CallForm, DocForm, IllForm, LogForm, SayForm } from './src/Care';
import { JoinForm, KeyForm, ShareForm, StopForm } from './src/Together';
import { WatchForm } from './src/Watch';
import { ready } from './src/box';
import { AiForm, BagForm, DutyForm, EventForm, Family, GetForm, RotaForm, TurnForm } from './src/forms';
import { onOpen } from './src/notify';
import { add, today } from './src/dates';

const TABS = [['today', 'きょう', Today], ['plan', 'よてい', Plan], ['out', 'おでかけ', Out], ['set', 'せってい', Settings]];
const FORMS = { ai: AiForm, area: AreaForm, family: Family, turn: TurnForm, bag: BagForm, event: EventForm, get: GetForm, rota: RotaForm, duty: DutyForm, bell: BellForm, call: CallForm, log: LogForm, ill: IllForm, say: SayForm, doc: DocForm, book: BookForm, share: ShareForm, key: KeyForm, join: JoinForm, stop: StopForm, watch: WatchForm };

// name は、見本で2台のスマホを並べるときだけ使う（保存する場所を分ける）
export default function App({ name }) {
  return <SafeAreaProvider><Store name={name}><Main /></Store></SafeAreaProvider>;
}

function Main() {
  const { s } = useStore();
  const c = useC();
  const pad = useSafeAreaInsets();
  const wide = useWindowDimensions().width >= 820;
  const [tab, setTab] = useState('today');
  const [spot, setSpot] = useState({ n: 0 }); // お知らせからひらいた日
  const go = (k) => { setTab(k); setSpot((x) => ({ n: x.d ? x.n + 1 : x.n })); };
  useEffect(() => onOpen((d) => {
    setTab(d === today() || d === add(today(), 1) ? 'today' : 'plan');
    setSpot((x) => ({ d, n: x.n + 1 }));
  }), []);
  const [form, setForm] = useState(null);
  if (!s) return <View style={[X.full, { backgroundColor: c.sun, alignItems: 'center', justifyContent: 'center' }]}><ActivityIndicator color={c.ink} /></View>;
  const Form = form && FORMS[form.k];
  const sheet = Form ? <Form {...form} key={JSON.stringify(form)} first={!s.kids.length} open={setForm} toTop={() => setSpot((x) => ({ n: x.n + 1 }))} onClose={() => setForm(null)} /> : null;
  if (!s.kids.length)
    return (
      <ScrollView style={{ backgroundColor: c.sun }} contentContainerStyle={{ flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 26, gap: 18 }}>
        <StatusBar style={c.dark ? 'light' : 'dark'} />
        <View style={{ flexDirection: 'row', gap: 14 }}><Face kid={{ id: 'k2', face: 'fire' }} size={124} /><Face kid={{ id: 'k1', face: 'rabbit' }} size={124} /></View>
        <T k="h1" accessibilityRole="header" style={{ textAlign: 'center' }}>うちの子ノート</T>
        <T style={{ textAlign: 'center', maxWidth: 340 }}>だれが先か、送り迎え、あしたの持ち物。{'\n'}毎日のことを、ひとつにまとめます。</T>
        <Btn kind="main" title="なまえを入れて はじめる" onPress={() => setForm({ k: 'family' })} />
        {ready ? <Btn title="家族の鍵を受けとって入る" onPress={() => setForm({ k: 'join' })} style={{ backgroundColor: c.card }} /> : null}
        <Btn title={ready ? '控えからもどす' : '家族から受けとる'} onPress={() => setForm({ k: 'get' })} style={{ backgroundColor: c.card }} />
        {sheet}
      </ScrollView>
    );
  return (
    <View style={[X.full, { backgroundColor: c.bg }]}>
      <StatusBar style={c.dark ? 'light' : 'dark'} />
      {TABS.map(([k, , Screen]) => (k === tab ? <ScrollView key={k + spot.n} contentContainerStyle={{ paddingBottom: 28 }}><Screen open={setForm} go={go} spot={spot.d} wide={wide} top={pad.top} /></ScrollView> : null))}
      <View style={[X.nav, { backgroundColor: c.dark ? c.card : c.bg, borderTopColor: c.line, paddingBottom: Math.max(pad.bottom - 6, 8) }]}>
        {TABS.map(([k, l]) => {
          const on = k === tab;
          return (
            <Pressable key={k} onPress={() => go(k)} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={l} style={[X.tab, on && { backgroundColor: c.sun }]}>
              <Icon name={k} color={on ? c.ink : c.sub} />
              <Text maxFontSizeMultiplier={1.3} style={{ fontSize: 13, fontWeight: '700', color: on ? c.ink : c.sub }}>{l}</Text>
            </Pressable>
          );
        })}
      </View>
      <Toast />
      {sheet}
    </View>
  );
}

function Toast() {
  const { msg, hush } = useStore();
  const c = useC();
  const pad = useSafeAreaInsets();
  const t = useRef(null);
  useEffect(() => {
    clearTimeout(t.current);
    if (msg) t.current = setTimeout(hush, msg.back ? 7000 : 3500);
    return () => clearTimeout(t.current);
  }, [msg?.n]);
  if (!msg) return null;
  return (
    <View accessibilityLiveRegion="polite" style={[X.toast, { bottom: 84 + pad.bottom, backgroundColor: c.dark ? '#fff4cf' : '#2b2205' }]}>
      <Text maxFontSizeMultiplier={1.4} style={{ flex: 1, fontSize: 15, lineHeight: 22, fontWeight: '700', color: c.dark ? '#2b2205' : '#fff' }}>{msg.text}</Text>
      {msg.back ? <Btn small title="もどす" color="#2b2205" onPress={() => { msg.back(); hush(); }} style={{ backgroundColor: c.dark ? '#e6d79f' : '#fff4c7' }} /> : null}
    </View>
  );
}

const X = StyleSheet.create({
  full: { flex: 1 },
  nav: { flexDirection: 'row', gap: 8, paddingHorizontal: 12, paddingTop: 6, borderTopWidth: StyleSheet.hairlineWidth },
  tab: { flex: 1, minHeight: 52, borderRadius: 18, alignItems: 'center', justifyContent: 'center', gap: 1 },
  toast: { position: 'absolute', left: 14, right: 14, maxWidth: 480, alignSelf: 'center', marginHorizontal: 'auto', borderRadius: 20, paddingHorizontal: 16, paddingVertical: 10, minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: 12 },
});
