import React, { createContext, useContext } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useColorScheme } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Icon } from './faces';
import { at, hm, iso } from './dates';

const LIGHT = { dark: false, sun: '#ffd22e', bg: '#ffffff', ink: '#2b2205', sub: '#6a5d33', card: '#ffffff', soft: '#fff4c7', line: '#eadfb6', red: '#d5321d', btn: '#2b2205', btnInk: '#ffffff', field: '#ffffff' };
const DARK = { dark: true, sun: '#5a4300', bg: '#1c1709', ink: '#fff4cf', sub: '#cdbd8a', card: '#43381a', soft: '#2d250f', line: '#4a3f1e', red: '#ff8a73', btn: '#ffd22e', btnInk: '#2b2205', field: '#1c1709' };
export const useC = () => (useColorScheme() === 'dark' ? DARK : LIGHT);

// 文字を大きくする設定でも、ボタンが画面からはみ出さない範囲で大きくする
const MAX = 1.5;
export function T({ k = 'p', style, children, ...r }) {
  const c = useC();
  return <Text maxFontSizeMultiplier={MAX} style={[S[k], { color: k === 'sub' ? c.sub : c.ink }, style]} {...r}>{children}</Text>;
}

// 置く場所の色によって、ボタンの色を変える（白い所では淡い黄色、黄色い所では白）
const On = createContext('bg');
export function Band({ tone = 'bg', children, style, wide }) {
  const c = useC();
  const bg = { bg: c.bg, soft: c.soft, sun: c.sun }[tone];
  return (
    <On.Provider value={tone}>
      <View style={[S.band, { backgroundColor: bg }, wide && { borderRadius: 28, borderWidth: 1, borderColor: c.line, padding: 20 }, style]}>{children}</View>
    </On.Provider>
  );
}
export const Row = ({ children, style }) => <View style={[S.row, style]}>{children}</View>;

export function Btn({ title, onPress, kind, on, small, label, style, disabled }) {
  const c = useC();
  const tone = useContext(On);
  const main = kind === 'main' || on;
  const bg = kind === 'danger' ? 'transparent' : main ? c.btn : tone === 'bg' ? c.soft : c.card;
  const ink = kind === 'danger' ? c.red : main ? c.btnInk : c.ink;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label || title}
      accessibilityState={{ selected: on, disabled }}
      style={({ pressed }) => [S.btn, small && S.small, { backgroundColor: bg, opacity: disabled ? 0.5 : pressed ? 0.7 : 1 }, style]}
    >
      <Text maxFontSizeMultiplier={MAX} style={[S.btnT, small && { fontSize: 14 }, { color: ink }]}>{title}</Text>
    </Pressable>
  );
}

export function Check({ on, title, sub, onPress }) {
  const c = useC();
  return (
    <Pressable onPress={onPress} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={title} style={({ pressed }) => [S.check, { borderBottomColor: c.line, opacity: pressed ? 0.7 : 1 }]}>
      <View style={[S.box, { borderColor: on ? c.red : c.sub, backgroundColor: on ? c.red : c.field }]}>{on ? <Icon name="check" size={20} color={c.dark ? '#2b2205' : '#fff'} width={3.2} /> : null}</View>
      <View style={{ flex: 1 }}>
        <T style={on && { textDecorationLine: 'line-through', color: c.sub }}>{title}</T>
        {sub ? <T k="sub">{sub}</T> : null}
      </View>
    </Pressable>
  );
}

export function Field({ label, note, error, children }) {
  const c = useC();
  return (
    <View style={{ gap: 6 }}>
      <T style={{ fontWeight: '700' }}>{label}</T>
      {children}
      {error ? <T k="sub" style={{ color: c.red, fontWeight: '700' }} accessibilityLiveRegion="polite">{error}</T> : note ? <T k="sub">{note}</T> : null}
    </View>
  );
}
export function Input(p) {
  const c = useC();
  return <TextInput maxFontSizeMultiplier={MAX} placeholderTextColor={c.sub} {...p} style={[S.input, { color: c.ink, borderColor: c.line, backgroundColor: c.field }, p.multiline && { minHeight: 84, textAlignVertical: 'top' }, p.style]} />;
}
export function Chips({ items, value, onChange, multi }) {
  const has = (v) => (multi ? value.includes(v) : value === v);
  return (
    <Row style={{ gap: 8 }}>
      {items.map(([v, l, icon]) => (
        <Chip key={String(v)} on={has(v)} label={l} icon={icon} onPress={() => onChange(multi ? (has(v) ? value.filter((x) => x !== v) : [...value, v]) : v)} />
      ))}
    </Row>
  );
}
function Chip({ on, label, icon, onPress }) {
  const c = useC();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: on }} style={({ pressed }) => [S.chip, { backgroundColor: on ? c.btn : c.soft, opacity: pressed ? 0.7 : 1 }, icon && { paddingLeft: 6 }]}>
      {icon}
      <Text maxFontSizeMultiplier={MAX} style={[S.btnT, { color: on ? c.btnInk : c.ink }]}>{label}</Text>
    </Pressable>
  );
}

// 日付や時刻は、iPhoneにもともとある選び方を使う
export function Pick({ mode, value, onChange, label }) {
  const c = useC();
  if (Platform.OS === 'web')
    return React.createElement('input', { type: mode, value, 'aria-label': label, onChange: (e) => e.target.value && onChange(e.target.value), style: { minHeight: 46, boxSizing: 'border-box', border: '2px solid ' + c.line, borderRadius: 16, padding: '8px 14px', font: 'inherit', fontSize: 17, color: c.ink, background: c.field, colorScheme: c.dark ? 'dark' : 'light' } });
  const d = mode === 'date' ? at(value, '12:00') : at('2026-01-01', value);
  return (
    <View style={{ alignItems: 'flex-start' }}>
      <DateTimePicker mode={mode} value={d} display="compact" locale="ja-JP" minuteInterval={5} themeVariant={c.dark ? 'dark' : 'light'} accentColor={c.dark ? '#ffd22e' : '#b3261e'} accessibilityLabel={label} onValueChange={(_, x) => x && onChange(mode === 'date' ? iso(x) : hm(x))} />
    </View>
  );
}

export function Sheet({ open, title, onClose, onSave, saveText = '保存する', children, foot }) {
  const c = useC();
  const pad = useSafeAreaInsets();
  return (
    <Modal visible={open} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <On.Provider value="bg">
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: c.bg }}>
          <View style={[S.head, { borderBottomColor: c.line }]}>
            <Btn small title={onSave ? 'やめる' : 'とじる'} onPress={onClose} />
            <T k="h3" style={{ flex: 1, textAlign: 'center' }} accessibilityRole="header">{title}</T>
            {onSave ? <Btn small kind="main" title={saveText} onPress={onSave} /> : <View style={{ width: 72 }} />}
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20, paddingBottom: 40 + pad.bottom, gap: 22, width: '100%', maxWidth: 640, alignSelf: 'center' }}>
            {children}
            {foot}
          </ScrollView>
        </KeyboardAvoidingView>
      </On.Provider>
    </Modal>
  );
}

export const S = StyleSheet.create({
  p: { fontSize: 16, lineHeight: 25 },
  sub: { fontSize: 14, lineHeight: 21 },
  h1: { fontSize: 32, lineHeight: 42, fontWeight: '900' },
  h2: { fontSize: 23, lineHeight: 32, fontWeight: '900' },
  h3: { fontSize: 17, lineHeight: 25, fontWeight: '800' },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 },
  band: { paddingHorizontal: 18, paddingVertical: 24, gap: 14 },
  btn: { minHeight: 48, borderRadius: 24, paddingHorizontal: 18, paddingVertical: 10, alignItems: 'center', justifyContent: 'center' },
  small: { minHeight: 44, paddingHorizontal: 14, paddingVertical: 8 },
  btnT: { fontSize: 16, fontWeight: '700' },
  chip: { minHeight: 46, borderRadius: 23, paddingHorizontal: 16, paddingVertical: 6, flexDirection: 'row', alignItems: 'center', gap: 8 },
  check: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 50, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  box: { width: 26, height: 26, borderRadius: 7, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  input: { minHeight: 50, borderWidth: 2, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 10, fontSize: 17 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth },
});
