import React, { useEffect, useRef, useState } from 'react';
import { Linking, Platform, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import * as Clipboard from 'expo-clipboard';
import { CameraView, useCameraPermissions } from 'expo-camera';
import qrcode from 'qrcode-generator';
import { Band, Btn, Chips, Field, Input, Row, Sheet, T, useC } from './ui';
import { useStore } from './store';
import { ask, send } from './forms';
import { DO, askOf, kidOf, personName } from './model';
import { readCode, showCode } from './sync';
import { ready } from './box';
import { clock, hm, jp } from './dates';
import { hosted, invite } from './push';

/* 家族のスマホとつなぐ。せっていに出すまとめ */
export function ShareBand({ open, wide, tone }) {
  const { s, set, link, meet } = useStore();
  const c = useC();
  if (!ready) return null;
  if (!s.share)
    return (
      <Band tone={tone} wide={wide}>
        <T k="h2" accessibilityRole="header">家族のスマホとつなぐ</T>
        <T>予定、持ち物、送り迎え、体調の記録が、家族のスマホで自動でそろいます。</T>
        <Row><Btn kind="main" title="はじめる" label="家族の共有をはじめる" onPress={() => open({ k: 'share' })} /><Btn title="鍵を受けとって入る" onPress={() => open({ k: 'join' })} /></Row>
      </Band>
    );
  const bad = { off: '今はつながりません。電波がもどったら、自動でそろえます。この端末で変えた分は、なくなりません。', box: '預けた内容を開けませんでした。いちど抜けて、鍵を受けとりなおしてください。', old: 'ほかのスマホのアプリのほうが新しいようです。このアプリを新しくしてください。', big: '内容が大きすぎて、そろえられませんでした。古い予定を消してみてください。' }[link.st];
  return (
    <Band tone={tone} wide={wide}>
      <T k="h2" accessibilityRole="header">家族のスマホとつながっています</T>
      {bad ? <T style={{ color: c.red, fontWeight: '700' }}>{bad}</T> : <T>{link.at ? hm(new Date(link.at)) + ' にそろえました。' : 'そろえています。'}</T>}
      <T style={{ fontWeight: '700' }}>このスマホを使う人</T>
      <Chips value={s.me} onChange={(me) => set((d) => { d.me = me; })} items={s.people.map((p) => [p.id, p.name])} />
      <Row>
        <Btn title="鍵を見せる" onPress={() => open({ k: 'key' })} />
        <Btn title="今すぐそろえる" onPress={meet} />
        <Btn title="つなぐのをやめる" onPress={() => open({ k: 'stop' })} />
      </Row>
    </Band>
  );
}

const Say = ({ list }) => list.map((x) => <View key={x} style={{ flexDirection: 'row', gap: 8 }}><T>・</T><T style={{ flex: 1 }}>{x}</T></View>);

export function ShareForm({ onClose, open }) {
  const { s, share } = useStore();
  const [me, setMe] = useState(s.me);
  const [err, setErr] = useState('');
  const [wait, setWait] = useState(false);
  const save = async () => {
    if (wait) return;
    if (!me) return setErr('このスマホを使う人を選んでください');
    setWait(true);
    const bad = await share.start(me);
    setWait(false);
    if (bad) setErr(bad); else open({ k: 'key' });
  };
  return (
    <Sheet open title="家族とつなぐ" onClose={onClose} onSave={save} saveText={wait ? 'つないでいます…' : '同意してはじめる'}>
      <T>だれかが予定を入れたり、担当を変えたりすると、家族みんなのスマホがそろいます。</T>
      <Field label="このスマホを使うのは？" error={err}><Chips value={me} onChange={(x) => { setErr(''); setMe(x); }} items={s.people.map((p) => [p.id, p.name])} /></Field>
      <View style={{ gap: 6 }}>
        <T k="h3">預けるもの</T>
        <T>お子さんと家族のよび名、予定、持ち物、送り迎え、体調の記録、テレビの時間です。インターネットの預け先（Cloudflare）に置きます。</T>
      </View>
      <View style={{ gap: 6 }}>
        <T k="h3">安全のために</T>
        <Say list={['送る前に、このスマホの中で鍵をかけます。鍵は家族のスマホにだけあり、アプリを作った人も預け先の会社も、中身は読めません。', '会員登録はいりません。名前やメールアドレスも聞きません。', 'いつでもやめられます。預けた内容も消せます。']} />
      </View>
      <View style={{ gap: 6 }}>
        <T k="h3">知っておいてほしいこと</T>
        <Say list={['鍵の入ったスマホを全部なくすと、だれにも開けません。ときどき控えもとってください。', hosted ? 'お迎えのお願いや急な熱は、相手が「お知らせ」を使っていれば、すぐに届きます。ほかの変更は、相手がアプリをひらいたときにそろいます。急ぐことは、電話でも伝えてください。' : '家族のスマホに届くのは、相手がアプリをひらいたときです。急ぐことは、電話やメッセージでも伝えてください。']} />
      </View>
    </Sheet>
  );
}

export function KeyForm({ onClose }) {
  const { s, say } = useStore();
  if (!s.share) return null;
  const code = showCode(s.share.code);
  const words = '「うちの子ノート」で、予定や送り迎えをいっしょに見られるようにしたいです。\n\n1. このリンクをひらいて、ホーム画面に置く\n' + invite(code) + '\n\n2. アプリで「家族の鍵を受けとって入る」を押して、鍵を入れる\n' + code + '\n\nこの鍵で中身を全部見られるので、ほかの人には送らないでください。';
  return (
    <Sheet open title="鍵をわたす" onClose={onClose}>
      <T>相手のスマホの、ふつうのカメラで読んでください。アプリの置き方と鍵が出ます。</T>
      <Qr text={invite(code)} />
      <T style={{ textAlign: 'center', fontSize: 19, lineHeight: 30, fontWeight: '800' }} selectable>{code.slice(0, 19) + '\n' + code.slice(20)}</T>
      <T style={{ fontWeight: '700' }}>この鍵を持っている人は、内容を全部見て、変えられます。家族だけに見せてください。</T>
      <View style={{ gap: 8 }}>
        <T k="sub">はなれている家族には、文で送れます。ほかの人も見る場所には送らないでください。</T>
        <Row><Btn title="鍵を送る" onPress={() => { onClose(); setTimeout(() => send(words), 700); }} /><Btn title="鍵をコピーする" onPress={() => Clipboard.setStringAsync(words).then(() => { onClose(); say('コピーしました'); }, () => say('コピーできませんでした'))} /></Row>
      </View>
    </Sheet>
  );
}
function Qr({ text }) {
  const q = qrcode(0, 'M');
  q.addData(text);
  q.make();
  const n = q.getModuleCount();
  let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += 'M' + (c + 4) + ' ' + (r + 4) + 'h1v1h-1z';
  // 暗い画面でも読めるように、いつも白い地に黒で描く
  return <View style={{ alignSelf: 'center', borderRadius: 20, overflow: 'hidden' }} accessible accessibilityLabel="鍵のQRコード"><SvgXml width={248} height={248} xml={`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n + 8} ${n + 8}" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h${n + 8}v${n + 8}H0z"/><path fill="#000" d="${d}"/></svg>`} /></View>;
}

export function JoinForm({ onClose, first, code: given }) {
  const { share } = useStore();
  const [text, setText] = useState(given || '');
  const [err, setErr] = useState('');
  const [got, setGot] = useState(null);
  const [me, setMe] = useState('');
  const [mine, setMine] = useState(0);
  const [wait, setWait] = useState(false);
  const read = async (t) => {
    if (wait) return;
    const code = readCode(t);
    if (!code) return setErr('鍵が見つかりませんでした。28文字を、最初から最後まで入れてください。');
    setErr('');
    setWait(true);
    const r = await share.look(code);
    setWait(false);
    if (r.err) return setErr(r.err);
    setGot({ ...r, code });
  };
  // 招待のリンクからひらいたときは、すぐに中身をさがす
  const now = useRef(read);
  now.current = read;
  useEffect(() => { if (given) now.current(given); }, [given]);
  const paste = async () => {
    const t = await Clipboard.getStringAsync().catch(() => '');
    if (!t) return setErr('コピーした鍵が見つかりませんでした。下の欄に入れてください。');
    setText(t.slice(0, 400));
    read(t);
  };
  if (got) {
    const save = () => {
      if (!me && got.s.people.length) return setErr('このスマホを使う人を選んでください');
      share.join(got.code, got, me, !!mine);
      onClose();
    };
    return (
      <Sheet open title="家族とつなぐ" onClose={onClose} onSave={save} saveText="同意してつなぐ">
        <View style={{ gap: 4 }}><T k="h2">{got.s.kids.map((k) => k.name).join('・')}</T><T>予定 {got.s.events.length}件、毎週の持ち物 {got.s.bag.length}件</T></View>
        {got.s.people.length ? <Field label="このスマホを使うのは？" error={err}><Chips value={me} onChange={(x) => { setErr(''); setMe(x); }} items={got.s.people.map((p) => [p.id, p.name])} /></Field> : null}
        {first ? null : <Field label="このスマホに今ある内容は？" note={mine ? '名前が同じ子や人は、ひとつにまとめます。' : 'このスマホの名前、予定、持ち物、送り迎え、体調の記録は、家族の内容に変わります。'}><Chips value={mine} onChange={setMine} items={[[0, '家族の内容に入れかえる'], [1, '家族の内容に足す']]} /></Field>}
        <T k="sub">つなぐと、このスマホで入れた名前、予定、送り迎え、体調の記録などを、鍵をかけてインターネットの預け先（Cloudflare）に置きます。中身を読めるのは、同じ鍵を持つ家族だけです。</T>
      </Sheet>
    );
  }
  return (
    <Sheet open title="鍵を受けとって入る" onClose={onClose}>
      <T>先につないだ人のスマホで、「せってい」の「鍵を見せる」をひらいてもらってください。</T>
      <Scan onRead={read} />
      <Field label="送られてきた鍵を使う" error={err}>
        <Row><Btn title="貼りつける" onPress={paste} /></Row>
        <Input value={text} onChangeText={(t) => { setErr(''); setText(t); }} placeholder="28文字の鍵" autoCapitalize="characters" autoCorrect={false} maxLength={400} accessibilityLabel="鍵" />
      </Field>
      {wait ? <T style={{ fontWeight: '700' }} accessibilityLiveRegion="polite">さがしています…</T> : text ? <Row><Btn kind="main" title="この鍵で入る" onPress={() => read(text)} /></Row> : null}
    </Sheet>
  );
}
// 鍵のQRコードを読む。カメラは、ボタンを押したときだけ使う
function Scan({ onRead }) {
  const c = useC();
  const [p, askCam] = useCameraPermissions();
  const [on, setOn] = useState(false);
  const last = useRef('');
  if (Platform.OS === 'web') return null;
  const start = async () => { const x = p?.granted ? p : await askCam().catch(() => null); if (x?.granted) { last.current = ''; setOn(true); } };
  const seen = ({ data }) => {
    const k = readCode(data);
    if (!k || k === last.current) return;
    last.current = k;
    setOn(false);
    onRead(k);
  };
  return (
    <View style={{ gap: 10 }}>
      {on ? <View style={{ height: 300, borderRadius: 24, overflow: 'hidden', backgroundColor: '#000' }}><CameraView style={{ flex: 1 }} facing="back" barcodeScannerSettings={{ barcodeTypes: ['qr'] }} onBarcodeScanned={seen} /></View> : null}
      <Row><Btn kind={on ? undefined : 'main'} title={on ? 'カメラをとじる' : 'カメラで読む'} onPress={on ? () => setOn(false) : start} /></Row>
      {p && !p.granted && !p.canAskAgain ? <><T style={{ color: c.red, fontWeight: '700' }}>カメラが許可されていません。端末の設定で許可するか、下に鍵を入れてください。</T><Row><Btn small title="設定をひらく" onPress={() => Linking.openSettings()} /></Row></> : null}
    </View>
  );
}

export function StopForm({ onClose }) {
  const { share } = useStore();
  const [err, setErr] = useState('');
  const quit = () => ask('みんなの共有をやめますか？', '預けた内容を消します。それぞれのスマホの内容は残ります。', 'やめて消す', async () => { if (await share.quit()) onClose(); else setErr('預け先につながりませんでした。電波のよい所で、もういちど試してください。'); });
  return (
    <Sheet open title="つなぐのをやめる" onClose={onClose}>
      <View style={{ gap: 8 }}>
        <T k="h3">このスマホだけ抜ける</T>
        <T>ほかの家族は、つながったままです。このスマホの内容は残りますが、これからはそろいません。</T>
        <Row><Btn title="抜ける" onPress={() => { share.leave(); onClose(); }} /></Row>
      </View>
      <View style={{ gap: 8 }}>
        <T k="h3">みんなの共有をやめる</T>
        <T>預けた内容を消して、全員のつながりを切ります。それぞれのスマホの内容は残ります。スマホをなくしたときも、これでやめてから、新しい鍵でつなぎなおせます。</T>
        <Row><Btn kind="danger" title="やめて、預けた内容を消す" onPress={quit} /></Row>
        {err ? <T style={{ fontWeight: '700' }} accessibilityLiveRegion="polite">{err}</T> : null}
      </View>
    </Sheet>
  );
}

/* 自分あてのお願い。アプリの中で返事ができる */
export function AskCards({ wide }) {
  const { s, set, day } = useStore();
  if (!s.me) return null;
  const l = Object.keys(s.asks).filter((k) => k.slice(0, 10) >= day && s.asks[k].to === s.me && s.asks[k].st === 'ask' && askOf(s, k.slice(0, 10), k.slice(11))).sort();
  if (!l.length) return null;
  const answer = (k, st) => set((d) => { d.asks[k].st = st; }, st === 'ok' ? '「できます」と返事しました' : '「むずかしい」と返事しました', true);
  return (
    <Band wide={wide} tone="soft">
      <T k="h2" accessibilityRole="header">お願いがきています</T>
      {l.map((k) => {
        const a = s.asks[k], d = k.slice(0, 10), who = personName(s, s.share?.doc['asks/' + k]?.[2]);
        return (
          <View key={k} style={{ gap: 6 }}>
            <T style={{ fontWeight: '800', fontSize: 19, lineHeight: 28 }}>{jp(d) + (a.time ? ' ' + clock(a.time) : '') + '　' + DO[k.slice(11)]}</T>
            <T>{[a.kids.map((x) => kidOf(s, x)?.name).filter(Boolean).join('・'), a.memo, who && who !== personName(s, s.me) && who + 'から'].filter(Boolean).join('\n')}</T>
            <Row><Btn kind="main" title="できます" label={jp(d) + 'のお願いに、できますと返事する'} onPress={() => answer(k, 'ok')} /><Btn title="むずかしい" label={jp(d) + 'のお願いに、むずかしいと返事する'} onPress={() => answer(k, 'ng')} /></Row>
          </View>
        );
      })}
    </Band>
  );
}
