import React, { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as Clipboard from 'expo-clipboard';
import { Band, Btn, Row, Sheet, T, useC } from './ui';
import { Face } from './faces';
import { useStore } from './store';
import { keep } from './forms';
import { readCode, showCode } from './sync';
import { ready } from './box';
import { apple, atHome, hosted, inside, keyInLink, pad } from './push';

// ブラウザーでひらいていて、ホーム画面に置けるとき
export const loose = () => hosted && apple() && !atHome();
// 招待のリンクでひらいたときの鍵。はじめに1回だけ読む
const KEY = readCode(keyInLink());
export const linkKey = () => KEY;

function Steps({ list }) {
  const c = useC();
  return (
    <View style={{ gap: 12 }}>
      {list.map((x, i) => (
        <View key={i} style={{ flexDirection: 'row', gap: 12 }}>
          <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: c.btn, alignItems: 'center', justifyContent: 'center' }}><T style={{ color: c.btnInk, fontWeight: '900', fontSize: 15, lineHeight: 20 }}>{i + 1}</T></View>
          <View style={{ flex: 1, gap: 8 }}>{typeof x === 'string' ? <T style={{ paddingTop: 2 }}>{x}</T> : x}</View>
        </View>
      ))}
    </View>
  );
}
function Place({ code, before }) {
  const { say } = useStore();
  const [ok, setOk] = useState(false);
  const copy = () => Clipboard.setStringAsync(showCode(code)).then(() => setOk(true), () => say('コピーできませんでした。鍵の文を、手でコピーしてください'));
  return (
    <Steps
      list={[
        ...(before ? [before] : []),
        ...(code ? [<React.Fragment key="k"><T style={{ paddingTop: 2 }}>家族の鍵をコピーする</T><Row><Btn kind="main" title={ok ? 'コピーしました' : '鍵をコピーする'} onPress={copy} /></Row></React.Fragment>] : []),
        pad() ? '画面の上の、共有ボタン（四角から矢印が出ているマーク）を押す' : '画面の下の、共有ボタン（四角から矢印が出ているマーク）を押す。見えないときは「…」を押して「共有」',
        '一覧を下に送って「ホーム画面に追加」を押す。見えないときは「その他」を押す',
        '「ウェブアプリとして開く」がオンなのを見て「追加」を押す',
        'ホーム画面にできた「うちの子ノート」をひらく' + (code ? '。「家族の鍵を受けとって入る」を押して、「貼りつける」を押す' : ''),
      ]}
    />
  );
}

/* はじめの画面 */
export function Start({ open, sheet }) {
  const c = useC();
  const [stay, setStay] = useState(!loose());
  const white = { backgroundColor: c.card };
  return (
    <ScrollView style={{ backgroundColor: c.sun }} contentContainerStyle={{ flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 26, paddingVertical: 48, gap: 18 }}>
      <StatusBar style={c.dark ? 'light' : 'dark'} />
      <View style={{ flexDirection: 'row', gap: 14 }}><Face kid={{ id: 'k2', face: 'fire' }} size={stay ? 124 : 84} /><Face kid={{ id: 'k1', face: 'rabbit' }} size={stay ? 124 : 84} /></View>
      <T k="h1" accessibilityRole="header" style={{ textAlign: 'center' }}>うちの子ノート</T>
      <T style={{ textAlign: 'center', maxWidth: 340 }}>だれが先か、送り迎え、あしたの持ち物。{'\n'}毎日のことを、ひとつにまとめます。</T>
      {stay ? (
        <>
          {KEY && !loose() ? <Btn kind="main" title="もらった鍵で、家族とつなぐ" onPress={() => open({ k: 'join', code: KEY })} /> : null}
          <Btn kind={KEY && !loose() ? undefined : 'main'} title="なまえを入れて はじめる" onPress={() => open({ k: 'family' })} style={KEY && !loose() ? white : null} />
          {ready ? <Btn title="家族の鍵を受けとって入る" onPress={() => open({ k: 'join' })} style={white} /> : null}
          <Btn title={ready ? '控えからもどす' : '家族から受けとる'} onPress={() => open({ k: 'get' })} style={white} />
        </>
      ) : (
        <>
          <View style={{ backgroundColor: c.card, borderRadius: 28, padding: 20, gap: 16, width: '100%', maxWidth: 440 }}>
            <T k="h2" accessibilityRole="header">まず、ホーム画面に置く</T>
            {inside() ? <T style={{ fontWeight: '700' }}>ほかのアプリの中でひらいています。メニューから「Safariで開く」などを選んで、ひらきなおしてください。</T> : <Place code={KEY} />}
            <T k="sub">アプリのようにひらけて、お知らせも届くようになります。</T>
          </View>
          <Btn title="置かずに、ためしに使う" onPress={() => setStay(true)} style={white} />
        </>
      )}
      {sheet}
    </ScrollView>
  );
}

/* ブラウザーのまま使っている人に、置き方を伝える */
export function HomeBand({ open, wide }) {
  if (!loose()) return null;
  return (
    <Band wide={wide}>
      <T k="h2" accessibilityRole="header">ホーム画面に置く</T>
      <T>いまはブラウザーで使っています。ホーム画面に置くと、お知らせが届くようになります。</T>
      <Row><Btn kind="main" title="置き方を見る" onPress={() => open({ k: 'home' })} /></Row>
    </Band>
  );
}
export function HomeForm({ onClose }) {
  const { s, say } = useStore();
  const [ok, setOk] = useState(false);
  const code = s.share?.code || '';
  const copy = () => keep(s).then(() => setOk(true), () => say('コピーできませんでした'));
  return (
    <Sheet open title="ホーム画面に置く" onClose={onClose}>
      <T>ここに入れた内容は、ホーム画面のアプリへは自動では移りません。{code ? '家族の鍵で入ると、同じ内容になります。' : '先にコピーして、置いたあとに貼りつけてください。'}</T>
      <Place
        code={code}
        before={code ? null : <React.Fragment key="b"><T style={{ paddingTop: 2 }}>今の内容をコピーする</T><Row><Btn kind="main" title={ok ? 'コピーしました' : '今の内容をコピーする'} onPress={copy} /></Row></React.Fragment>}
      />
      {code ? null : <T>ひらいたら「控えからもどす」を押して、「貼りつける」を押してください。</T>}
    </Sheet>
  );
}
