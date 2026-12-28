import React, { useEffect, useState } from 'react';
import { AppState, Linking, Platform, View } from 'react-native';
import { Band, Btn, Chips, Field, Pick, Row, Sheet, T, useC } from './ui';
import { Face } from './faces';
import { useStore } from './store';
import { EMPTY, personName } from './model';
import { sumText } from './Care';
import { ShareBand } from './Together';
import { ready } from './box';
import { nextUp } from './call';
import { NO, ask, give, keep } from './forms';
import { HomeBand } from './Start';
import { can, hosted } from './push';
import { allow, allowed, book, trial } from './notify';
import { prefName } from './sky';
import { W, clock } from './dates';

export function Settings({ open, wide, top }) {
  const { s, set, say, day } = useStore();
  const c = useC();
  const [no, setNo] = useState(false);
  useEffect(() => {
    const look = () => { if (s.note.on) allowed().then((x) => setNo(!x)).catch(() => {}); else setNo(false); };
    look();
    const a = AppState.addEventListener('change', (x) => x === 'active' && look());
    return () => a.remove();
  }, [s.note.on]);
  const n = s.note;
  const rota = [1, 2, 3, 4, 5, 6].filter((i) => s.rota.send[i] || s.rota.pick[i]);
  const left = (
    <>
      <HomeBand open={open} wide={wide} />
      <ShareBand open={open} wide={wide} tone={wide ? 'bg' : 'soft'} />
      <Band wide={wide}>
        <T k="h2" accessibilityRole="header">お知らせ</T>
        {no ? <><T style={{ color: c.red, fontWeight: '700' }}>{Platform.OS === 'web' ? NO[can()] : 'iPhoneの設定で、このアプリの通知が止まっています。'}</T>{Platform.OS === 'web' ? null : <Row><Btn kind="main" title="設定をひらく" onPress={() => Linking.openSettings()} /></Row>}</> : null}
        <T>{n.on ? [n.eveOn && '前の日の ' + clock(n.eve), n.mornOn && '当日の ' + clock(n.morn), n.before && 'お願いの1時間前', hosted && s.share && n.fam && '家族から'].filter(Boolean).join('、') || '全部とめています' : '使っていません'}</T>
        <Row><Btn title={n.on ? '時間をかえる' : 'お知らせを使う'} onPress={() => open({ k: 'bell' })} /></Row>
      </Band>
      <Band tone="soft" wide={wide}>
        <Row style={{ justifyContent: 'space-between' }}><T k="h2" accessibilityRole="header">天気とイベントの地域</T><Btn small title={s.area ? 'かえる' : '決める'} label="地域をかえる" onPress={() => open({ k: 'area' })} /></Row>
        <T>{s.area ? prefName(s.area.pref) + ' ' + s.area.name + (s.follow ? '（今いる場所に合わせる）' : '') : 'まだ決めていません'}</T>
      </Band>
      <Band wide={wide}>
        <Row style={{ justifyContent: 'space-between' }}><T k="h2" accessibilityRole="header">いつもの送り迎え</T><Btn small title={rota.length ? 'なおす' : '決める'} label="いつもの送り迎えをなおす" onPress={() => open({ k: 'rota' })} /></Row>
        {rota.length ? rota.map((i) => <T key={i}>{W[i]}　送り {personName(s, s.rota.send[i]) || 'なし'}　迎え {personName(s, s.rota.pick[i]) || 'なし'}</T>) : <T k="sub">曜日ごとの担当を決めておけます。</T>}
      </Band>
    </>
  );
  const right = (
    <>
      {s.people.length ? (
        <Band tone={wide ? 'bg' : 'soft'} wide={wide}>
          <Row style={{ justifyContent: 'space-between' }}><T k="h2" accessibilityRole="header">呼び出しの番</T><Btn small title="ひらく" label="呼び出しの番をひらく" onPress={() => open({ k: 'book' })} /></Row>
          {s.sick.length ? <>{sumText(s, day).map((x) => <T key={x}>{x}</T>)}{nextUp(s, day).id ? <T style={{ fontWeight: '700' }}>つぎは {personName(s, nextUp(s, day).id)} の番です。</T> : null}</> : <T>園から電話がきたとき、だれが行ったかをおぼえて、つぎの番を出します。</T>}
        </Band>
      ) : null}
      {s.kids.length > 1 ? (
        <Band wide={wide}>
          <Row style={{ justifyContent: 'space-between' }}><T k="h2" accessibilityRole="header">順番を決めること</T><Btn small title="ふやす" label="順番をふやす" onPress={() => open({ k: 'turn' })} /></Row>
          {s.turns.length ? s.turns.map((t) => <Row key={t.id} style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}><T style={{ flex: 1 }}>{t.name}</T><Btn small title="なおす" label={t.name + 'をなおす'} onPress={() => open({ k: 'turn', id: t.id })} /></Row>) : <T k="sub">おふろやエレベーターのボタンなど、もめやすいことを入れておけます。</T>}
        </Band>
      ) : null}
      <Band tone="soft" wide={wide}>
        <T k="h2" accessibilityRole="header">{ready ? '控えをとる' : '家族に渡す・控えをとる'}</T>
        <T>{ready ? '今の内容を文にして残せます。スマホを変えたときや、つないでいない家族に渡すときは、「受けとる」に貼りつけると同じ内容になります。' : '今の内容を文にして、LINEなどで家族に送れます。受けとった人は、アプリの「受けとる」に貼りつけると、同じ内容になります。'}</T>
        <Row>
          <Btn title="送る" label="今の内容を家族に送る" onPress={() => give(s)} />
          <Btn title="コピーする" label="今の内容をコピーする" onPress={() => keep(s).then(() => say('コピーしました。メモなどに貼って残せます'), () => say('コピーできませんでした'))} />
          <Btn title="受けとる" onPress={() => open({ k: 'get' })} />
        </Row>
        <T k="sub">お子さんの名前や、体調の記録も入っています。家族だけに送ってください。あとから変えた所は、もういちど送ると伝わります。</T>
      </Band>
      <Band wide={wide}>
        <T k="h2" accessibilityRole="header">データについて</T>
        <T>{s.share ? '入れた内容は、この端末と、つないだ家族の端末に保存します。預け先には、鍵をかけたものだけを置きます。中身を読めるのは家族だけです。広告もありません。' : '入れた内容は、この端末の中だけに保存します。自分で送ったり、つないだりしないかぎり、外には出ません。広告もありません。'}</T>
        {hosted && n.on ? <T k="sub">お知らせの文は、この端末の中で鍵をかけてから、預け先（Cloudflare）に置きます。預け先に分かるのは、届ける時刻と、届け先の番号だけです。</T> : null}
        <T k="sub">天気は、気象庁のホームページから受け取ります。{hosted ? '位置情報は使いません。' : '位置情報は、今いる市区町村を調べるときだけ使い、保存するのは市区町村の名前だけです。'}</T>
        <T k="sub">{hosted ? 'ホーム画面からアプリを消したり、ブラウザーの履歴とデータを消したりすると、内容も消えます。' : 'アプリを消すと、内容も消えます。'}機種を変える前に、控えをとってください。</T>
        <Row><Btn kind="danger" title="入れた内容を全部消す" onPress={() => ask('全部消しますか？', '名前、予定、持ち物、送り迎え、体調の記録がすべて消えます。もとにもどせません。' + (s.share ? 'つながっている家族のスマホには残ります。' : ''), '全部消す', () => set((d) => { for (const k of Object.keys(d)) delete d[k]; Object.assign(d, JSON.parse(JSON.stringify(EMPTY))); }))} /></Row>
      </Band>
    </>
  );
  return (
    <View>
      <View style={{ backgroundColor: c.sun, paddingTop: top + 14, paddingBottom: 22, paddingHorizontal: 18 }}>
        <View style={[{ gap: 12 }, wide && { width: '100%', maxWidth: 1080, alignSelf: 'center' }]}>
          <T k="h1" accessibilityRole="header">せってい</T>
          <Row style={{ gap: 16 }}>{s.kids.map((k) => <View key={k.id} style={{ alignItems: 'center', gap: 4 }}><Face kid={k} size={72} /><T style={{ fontWeight: '700' }}>{k.name}</T></View>)}</Row>
          <T>送り迎えをする人：{s.people.map((p) => p.name).join('、') || 'まだいません'}</T>
          <Row><Btn kind="main" title="名前とマークをかえる" onPress={() => open({ k: 'family' })} /></Row>
        </View>
      </View>
      {wide ? <View style={{ flexDirection: 'row', gap: 18, padding: 18, width: '100%', maxWidth: 1160, alignSelf: 'center' }}><View style={{ flex: 1, gap: 18 }}>{left}</View><View style={{ flex: 1, gap: 18 }}>{right}</View></View> : <View>{left}{right}</View>}
    </View>
  );
}

export function BellForm({ onClose }) {
  const { s, set } = useStore();
  const c = useC();
  const [n, setN] = useState({ ...s.note, on: true });
  const [no, setNo] = useState(false);
  const [told, setTold] = useState('');
  const yes = [[1, '出す'], [0, '出さない']];
  const save = async () => {
    const ok = await allow().catch(() => false);
    if (!ok) return setNo(true);
    set((d) => { d.note = n; }, 'お知らせを予約しました');
    onClose();
  };
  return (
    <Sheet open title="お知らせ" onClose={onClose} onSave={save}>
      {no ? <View style={{ gap: 10 }}><T style={{ color: c.red, fontWeight: '700' }}>{NO[can()]}</T>{Platform.OS === 'web' ? null : <Row><Btn title="設定をひらく" onPress={() => Linking.openSettings()} /></Row>}</View> : null}
      <Field label="前の日の夜" note="あしたの予定、送り迎え、持ち物をまとめて1通で知らせます。">
        <Chips value={n.eveOn ? 1 : 0} onChange={(v) => setN({ ...n, eveOn: !!v })} items={yes} />
        {n.eveOn ? <Pick mode="time" value={n.eve} onChange={(eve) => setN({ ...n, eve })} label="前の日の夜の時間" /> : null}
      </Field>
      <Field label="当日の朝" note="きょうの予定と送り迎えを知らせます。">
        <Chips value={n.mornOn ? 1 : 0} onChange={(v) => setN({ ...n, mornOn: !!v })} items={yes} />
        {n.mornOn ? <Pick mode="time" value={n.morn} onChange={(morn) => setN({ ...n, morn })} label="当日の朝の時間" /> : null}
      </Field>
      <Field label="送り迎えをお願いした日の1時間前" note="時間を決めてお願いしたときだけ出ます。">
        <Chips value={n.before ? 1 : 0} onChange={(v) => setN({ ...n, before: !!v })} items={yes} />
      </Field>
      {hosted ? (
        <Field label="家族からのお知らせ" note={(s.share ? '' : '家族のスマホとつなぐと使えます。') + 'お迎えのお願いと返事、急な熱、きょうとあしたの変更が、すぐに届きます。'}>
          <Chips value={n.fam ? 1 : 0} onChange={(v) => setN({ ...n, fam: !!v })} items={yes} />
        </Field>
      ) : null}
      <T k="sub">上で決めた時間のお知らせは、この端末だけに届きます。約4週間先までを予約するので、ときどきアプリを開いてください。</T>
      <Row>
        <Btn title="ためしに出す" onPress={async () => { if (!(await allow().catch(() => false))) return setNo(true); if (!hosted) { await trial().catch(() => {}); return setTold('5秒後に届きます。'); } setTold('送っています…'); try { await book(s, null); await trial(); setTold('送りました。すぐに届きます。'); } catch { setTold('送れませんでした。電波のよい所で、もういちど試してください。'); } }} />
        {s.note.on ? <Btn kind="danger" title="お知らせをやめる" onPress={() => { set((d) => { d.note.on = false; }, 'お知らせをやめました'); onClose(); }} /> : null}
      </Row>
      {told ? <T style={{ fontWeight: '700' }} accessibilityLiveRegion="polite">{told}</T> : null}
    </Sheet>
  );
}
