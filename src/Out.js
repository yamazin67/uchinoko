import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Platform, StyleSheet, View } from 'react-native';
import { Band, Btn, Chips, Field, Input, Row, Sheet, T, useC } from './ui';
import { SkyIcon } from './faces';
import { hosted } from './push';
import { useStore } from './store';
import { eventsOn } from './model';
import { SkyLine } from './parts';
import { AGES, LINKS, findAreas, isWet, loadAreas, matchPlace, prefName, skyKinds, skyName, toArea } from './sky';
import { whereAmI } from './place';
import { W, add, clock, dow, hol, jp, md } from './dates';

const off = (d) => dow(d) === 0 || dow(d) === 6 || !!hol(d);

export function Out({ open, wide, top }) {
  const { s, set, day, sky, skyBad, look, say } = useStore();
  const c = useC();
  const visit = (url) => Linking.openURL(url).catch(() => say('ページをひらけませんでした'));
  const area = s.area;
  const days = sky ? sky.days.filter((d) => d.date >= day) : [];
  // 予報がまだ無くても、つぎの休みは出しておく
  const rest = Array.from({ length: 7 }, (_, i) => add(day, i)).filter(off).slice(0, 4);
  const wet = days.some((d) => rest.includes(d.date) && isWet(d));
  const when = sky ? jp(sky.at.slice(0, 10)) + ' ' + +sky.at.slice(11, 13) + '時' : ''; // 日本時間のまま出す

  const head = (
    <View style={{ backgroundColor: c.sun, paddingTop: top + 14, paddingBottom: 22, paddingHorizontal: 18 }}>
      <Row style={[{ justifyContent: 'space-between' }, wide && { width: '100%', maxWidth: 1080, alignSelf: 'center' }]}>
        <T k="h1" accessibilityRole="header">おでかけ</T>
        {area ? <Btn title={area.name} label={'地域は' + area.name + '。かえる'} onPress={() => open({ k: 'area' })} style={{ backgroundColor: c.card }} /> : null}
      </Row>
    </View>
  );
  if (!area)
    return (
      <View>
        {head}
        <Band wide={wide} style={wide && { margin: 18, maxWidth: 640 }}>
          <T k="h2" accessibilityRole="header">どこの天気とイベントを出しますか？</T>
          <T>市区町村を決めると、1週間の天気と、近くの子ども向けイベントを見られます。</T>
          <Row><Btn kind="main" title="地域を決める" onPress={() => open({ k: 'area' })} /></Row>
        </Band>
      </View>
    );

  const weekend = (
    <Band wide={wide} key="rest">
      <T k="h2" accessibilityRole="header">つぎのお休み</T>
      {rest.map((d) => {
        const k = days.find((x) => x.date === d);
        const ev = eventsOn(s, d);
        return (
          <View key={d} style={[O.rest, { backgroundColor: c.soft }]}>
            <T k="h3">{jp(d) + (d === day ? '　きょう' : '') + (hol(d) ? '　' + hol(d) : '')}</T>
            {k ? <SkyLine d={k} /> : null}
            {ev.map((e) => <T key={e.id} style={{ fontWeight: '700' }}>{(e.time ? clock(e.time) + '　' : '') + e.name}</T>)}
            <Row><Btn small title="予定を入れる" label={jp(d) + 'に予定を入れる'} onPress={() => open({ k: 'event', date: d })} style={{ backgroundColor: c.card }} /></Row>
          </View>
        );
      })}
    </Band>
  );
  const find = (
    <Band tone="soft" wide={wide} key="find">
      <T k="h2" accessibilityRole="header">子どものイベントをさがす</T>
      <Field label="お子さんの年れい"><Chips multi value={s.ages} onChange={(v) => set((d) => { d.ages = v; })} items={AGES.map(([k, l]) => [k, l])} /></Field>
      <View style={{ gap: 10 }}>
        {wet ? <Go title="雨でも遊べる所" sub={'いこーよ・' + prefName(area.pref)} onPress={() => visit(LINKS.rain(area))} /> : null}
        <Go title="この週末のイベント" sub={'いこーよ・' + prefName(area.pref)} onPress={() => visit(LINKS.iko(area, s.ages, true))} />
        <Go title="これから2か月のイベント" sub={'いこーよ・' + prefName(area.pref)} onPress={() => visit(LINKS.iko(area, s.ages))} />
        <Go title="おまつりや展示も" sub={'ウォーカープラス・' + prefName(area.pref) + 'の週末'} onPress={() => visit(LINKS.walker(area))} />
        <Go title={area.name + 'の催し'} sub="市や施設のお知らせをGoogleでさがす" onPress={() => visit(LINKS.city(area, +add(day, 10).slice(5, 7)))} />
      </View>
      <T style={{ marginTop: 6 }}>AIに近くのイベントを調べてもらって、答えをそのまま予定に入れることもできます。</T>
      <Row><Btn kind="main" title="AIにさがしてもらう" onPress={() => open({ k: 'ai', find: true })} /></Row>
    </Band>
  );
  const week = (
    <Band wide={wide} key="week">
      <T k="h2" accessibilityRole="header">1週間の天気</T>
      {days.length ? (
        <View>
          {days.map((d) => (
            <View key={d.date} accessible accessibilityLabel={jp(d.date) + ' ' + skyName(d.code) + (d.max != null ? ' 最高' + d.max + '度' : '') + (d.min != null ? ' 最低' + d.min + '度' : '') + (d.pop != null ? ' 雨や雪' + d.pop + 'パーセント' : '')} style={[O.day, { borderBottomColor: c.line }]}>
              <T style={{ width: 74, fontWeight: '800', color: dow(d.date) === 0 || hol(d.date) ? c.red : c.ink }}>{md(d.date) + ' ' + W[dow(d.date)]}</T>
              <SkyIcon kinds={skyKinds(d.code)} size={36} dark={c.dark} />
              <T k="sub" style={{ flex: 1 }}>{skyName(d.code)}</T>
              <View style={{ alignItems: 'flex-end' }}>
                <T style={{ fontWeight: '700' }}>{d.max != null ? d.max + '℃' + (d.min != null ? ' / ' + d.min + '℃' : '') : ''}</T>
                {d.pop != null ? <T k="sub">雨や雪 {d.pop}%</T> : null}
              </View>
            </View>
          ))}
        </View>
      ) : skyBad ? <T>天気を受け取れませんでした。電波のよい所で、もう一度ためしてください。</T> : <ActivityIndicator color={c.ink} />}
      {when ? <T k="sub">{when + 'の発表。' + [sky.spot && '気温は' + sky.spot, sky.weekSpot && sky.weekSpot !== sky.spot && md(days.find((d) => d.far)?.date || day) + 'からは' + sky.weekSpot].filter(Boolean).join('、') + (sky.spot || sky.weekSpot ? 'の予想です。' : '') + '\n出典：気象庁ホームページ（見やすく加工しています）'}</T> : null}
      {when && skyBad ? <T k="sub">新しい予報を受け取れなかったので、前の予報を出しています。</T> : null}
      <Row>
        <Btn title="警報・注意報を見る" onPress={() => visit(LINKS.warn(area))} />
        <Btn title="取りなおす" label="天気を取りなおす" onPress={() => look(true)} />
      </Row>
    </Band>
  );
  return (
    <View>
      {head}
      {wide ? <View style={O.cols}><View style={O.col}>{weekend}{week}</View><View style={O.col}>{find}</View></View> : <View>{weekend}{find}{week}</View>}
    </View>
  );
}
function Go({ title, sub, onPress }) {
  const c = useC();
  return (
    <View style={[O.go, { backgroundColor: c.card }]}>
      <View style={{ flex: 1 }}><T k="h3">{title}</T><T k="sub">{sub}</T></View>
      <Btn small title="ひらく" label={title + 'をひらく。' + sub} onPress={onPress} style={{ backgroundColor: c.soft }} />
    </View>
  );
}

/* 地域を決める */
export function AreaForm({ onClose }) {
  const { s, set } = useStore();
  const [q, setQ] = useState('');
  const [list, setList] = useState(null);
  const [sel, setSel] = useState(s.area ? s.area.code : '');
  const [follow, setFollow] = useState(s.follow);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [no, setNo] = useState(false);
  const live = useRef(true);
  useEffect(() => () => { live.current = false; }, []);
  const NET = '地域の一覧を受け取れませんでした。電波のよい所で、もう一度ためしてください。';

  const pick = ([code]) => { setSel(code); setErr(''); };
  const search = async (t) => {
    setQ(t);
    setErr('');
    if (!t.trim()) return setList(null);
    try {
      const b = await loadAreas();
      if (live.current) setList(findAreas(b, t));
    } catch {
      if (live.current) setErr(NET);
    }
  };
  const here = async () => {
    setBusy(true);
    setErr('');
    setNo(false);
    try {
      const p = await whereAmI(true);
      if (!live.current) return;
      if (p.no) { setNo(true); return; }
      const b = await loadAreas().catch(() => null);
      if (!live.current) return;
      if (!b) { setErr(NET); return; }
      const l = matchPlace(b, p);
      if (!l.length) { setErr('今いる市区町村が分かりませんでした。下に名前を入れてください。'); return; }
      setQ('');
      setList(l);
      pick(l[0]);
    } catch {
      if (live.current) setErr('今いる場所を調べられませんでした。下に市区町村の名前を入れてください。');
    } finally {
      if (live.current) setBusy(false);
    }
  };
  const save = async () => {
    if (!sel) return setErr('市区町村をえらんでください。');
    try {
      const area = sel === s.area?.code ? s.area : toArea(await loadAreas(), sel);
      if (!area) return setErr('この地域の予報が見つかりませんでした。近くの市区町村をえらんでください。');
      set((d) => { d.area = area; d.follow = follow; }, area.name + 'に決めました');
      onClose();
    } catch {
      setErr(NET);
    }
  };
  const l = list || (s.area ? [[s.area.code, s.area.name, prefName(s.area.pref)]] : []);
  const same = new Set(l.map((x) => x[1])).size < l.length || !!list;
  return (
    <Sheet open title="地域" onClose={onClose} onSave={save} saveText="決める">
      {hosted ? null : <View style={{ gap: 10 }}>
        <Row><Btn kind="main" title={busy ? '調べています…' : '今いる場所で決める'} disabled={busy} onPress={here} /></Row>
        {no ? <><T style={{ fontWeight: '700' }}>位置情報が許可されていません。下に名前を入れるか、設定で許可してください。</T><Row><Btn title="設定をひらく" onPress={() => Linking.openSettings()} /></Row></> : null}
      </View>}
      <Field label="名前でさがす" note="例：よこはま、長野市" error={err}>
        <Input value={q} onChangeText={search} placeholder="市区町村の名前" autoCorrect={false} accessibilityLabel="市区町村の名前" maxLength={30} />
      </Field>
      {l.length ? <Chips value={sel} onChange={(v) => pick(l.find((x) => x[0] === v))} items={l.map(([k, n, p]) => [k, same ? n + '（' + p + '）' : n])} /> : q ? <T>見つかりませんでした。ひらがなでも、ためしてみてください。</T> : null}
      {Platform.OS === 'web' ? null : (
        <Field label="出かけた先では" note="合わせると、アプリをひらいたときに、今いる市区町村の天気とイベントに変わります。">
          <Chips value={follow ? 1 : 0} onChange={(v) => setFollow(!!v)} items={[[0, '同じ地域のまま'], [1, '今いる場所に合わせる']]} />
        </Field>
      )}
      {hosted ? null : <T k="sub">位置情報は、市区町村を調べるときだけ使います。保存するのは、市区町村の名前だけです。</T>}
    </Sheet>
  );
}
const O = StyleSheet.create({
  rest: { borderRadius: 24, padding: 16, gap: 10 },
  day: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  go: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 20, paddingHorizontal: 16, paddingVertical: 12 },
  cols: { flexDirection: 'row', gap: 18, padding: 18, width: '100%', maxWidth: 1160, alignSelf: 'center' },
  col: { flex: 1, gap: 18 },
});
