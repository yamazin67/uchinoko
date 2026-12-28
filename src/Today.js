import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { Band, Btn, Check, Row, T, useC } from './ui';
import { Face } from './faces';
import { useStore } from './store';
import { bagOn, coming, dayText, eventsOn, restAll, restOf, turnOrder } from './model';
import { CareCards } from './Care';
import { AskCards } from './Together';
import { WatchBand } from './Watch';
import { Duty, EventRow, SkyLine, hasDuty } from './parts';
import { isWet, skyKinds, skyOn } from './sky';
import { send } from './forms';
import { HomeBand, loose } from './Start';
import { hosted } from './push';
import { W, add, dow, hol, jp } from './dates';

export function Today({ open, go, wide, top, spot }) {
  const { s, set, day, sky } = useStore();
  const c = useC();
  const [n, setN] = useState(spot && spot > day ? 1 : 0);
  const [edit, setEdit] = useState(false);
  const [big, setBig] = useState(null);
  const d = add(day, n);
  const w = n ? 'あした' : 'きょう';
  const ev = eventsOn(s, d);
  const air = skyOn(sky, d);
  const duty = hasDuty(s, d);
  // 毎週のものは、いつもの持ち物なので出さない
  const soon = coming(s, add(d, 1)).filter((e) => e.bring && e.rep !== 'w' && e.on > d && e.on <= add(d, 10));
  const got = (e) => e.ready === e.on || (e.ready === true && !e.rep);
  const off = restAll(s, d) ? restOf(s, d, s.kids[0].id) : null;
  const bags = s.kids.map((k) => [k, bagOn(s, d, k.id)]);
  const any = bags.some((x) => x[1].length);
  const noRota = !Object.values({ ...s.rota.send, ...s.rota.pick }).some(Boolean) && !Object.keys(s.duty).length;
  const tick = (id, k) => set((x) => { const b = x.bag.find((y) => y.id === id); b.done = k ? b.done.filter((y) => y !== d) : [...b.done, d]; });

  const plan = (
    <Band wide={wide} key="plan">
      <Row style={{ justifyContent: 'space-between' }}><T k="h2" accessibilityRole="header">{w}の予定</T><Btn small title="ふやす" label={w + 'の予定をふやす'} onPress={() => open({ k: 'event', date: d })} /></Row>
      {duty ? <Duty s={s} date={d} open={open} /> : null}
      {ev.length ? <View>{ev.map((e) => <EventRow key={e.id} s={s} e={e} on={d} open={open} same />)}</View> : duty ? null : <T k="sub">予定はありません。</T>}
      {n || !s.people.length ? null : <Row><Btn title="急な熱・園からの電話" onPress={() => open({ k: 'call' })} /></Row>}
    </Band>
  );
  const care = n ? null : <><AskCards wide={wide} /><CareCards open={open} wide={wide} /><WatchBand live open={open} wide={wide} /></>;
  const tv = n ? null : <WatchBand live={false} open={open} wide={wide} />;
  const bag = (
    <Band tone="soft" wide={wide} key="bag">
      <Row style={{ justifyContent: 'space-between' }}>
        <T k="h2" accessibilityRole="header">{w}の持ち物</T>
        {any ? <Btn small on={edit} title={edit ? 'おわる' : 'なおす'} label={edit ? 'なおすのをおわる' : '持ち物をなおす'} onPress={() => setEdit(!edit)} /> : null}
      </Row>
      {edit && any ? <T k="sub">なおしたい持ち物を押してください。</T> : null}
      {gear(air) ? <T style={{ fontWeight: '700' }}>{gear(air)}</T> : null}
      {hol(d) && any ? <T k="sub">{hol(d)}です。園が休みなら、持ち物はいりません。</T> : null}
      {any ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16 }}>
          {bags.map(([k, l]) => (
            <View key={k.id} style={{ flexGrow: 1, flexBasis: 150 }}>
              <Row style={{ flexWrap: 'nowrap', gap: 8, marginBottom: 4 }}>
                <Face kid={k} size={34} />
                <T k="h3" style={{ flexShrink: 1 }}>{k.name}</T>
                {l.length ? <T k="sub">{l.every((b) => b.done.includes(d)) ? 'そろった' : l.filter((b) => b.done.includes(d)).length + ' / ' + l.length}</T> : null}
              </Row>
              {l.length ? l.map((b) => (edit ? <Btn key={b.id} title={b.name} label={b.name + 'をなおす'} onPress={() => open({ k: 'bag', id: b.id })} style={{ marginTop: 6, alignItems: 'flex-start', borderRadius: 16 }} /> : <Check key={b.id} title={b.name} on={b.done.includes(d)} onPress={() => tick(b.id, b.done.includes(d))} />)) : <T k="sub">{restOf(s, d, k.id) ? 'お休み（' + restOf(s, d, k.id).name + '）' : 'この曜日はありません'}</T>}
            </View>
          ))}
        </View>
      ) : <T k="sub">{off ? off.name + 'なので、毎週の持ち物はお休みです。' : s.bag.length ? W[dow(d)] + '曜日の持ち物はありません。' : 'すいとうや着替えなど、毎週もっていくものを入れておけます。'}</T>}
      <Row>
        {edit || !any ? <Btn title="持ち物をふやす" onPress={() => open({ k: 'bag' })} /> : null}
        {any || ev.length || duty ? <Btn title={w + 'のことを送る'} onPress={() => send(dayText(s, d, air))} /> : null}
      </Row>
    </Band>
  );
  const ready = soon.length ? (
    <Band wide={wide} key="ready">
      <T k="h2" accessibilityRole="header">早めにそろえるもの</T>
      <View>{soon.map((e) => <Check key={e.id} title={e.bring} sub={jp(e.on) + '　' + e.name} on={got(e)} onPress={() => set((x) => { x.events.find((z) => z.id === e.id).ready = got(e) ? false : e.on; })} />)}</View>
    </Band>
  ) : null;
  const rota = noRota ? (
    <Band wide={wide} key="rota">
      <T k="h2" accessibilityRole="header">送り迎えの担当を決める</T>
      <T>曜日ごとに決めておくと、毎日ここに出ます。おばあちゃんなどに、メッセージでお願いすることもできます。</T>
      <Row><Btn kind="main" title="担当を決める" onPress={() => open({ k: 'rota' })} /></Row>
    </Band>
  ) : null;
  const bell = !s.note.on && loose() ? <HomeBand key="bell" open={open} wide={wide} /> : !s.note.on ? (
    <Band tone={wide ? 'bg' : 'soft'} wide={wide} key="bell">
      <T k="h2" accessibilityRole="header">{hosted && s.share ? 'お知らせを受けとる' : '前の日の夜に知らせる'}</T>
      <T>{hosted && s.share ? '家族からのお願いや急な熱が、すぐに届きます。' : ''}あしたの予定、送り迎え、持ち物を、前の日の夜と当日の朝にお知らせします。</T>
      <Row><Btn kind="main" title="お知らせを使う" onPress={() => open({ k: 'bell' })} /></Row>
    </Band>
  ) : null;

  const area = !s.area ? (
    <Band wide={wide} key="area">
      <T k="h2" accessibilityRole="header">天気とおでかけ先を出す</T>
      <T>住んでいる地域を決めると、きょうとあしたの天気、休みの日の子ども向けイベントを見られます。</T>
      <Row><Btn kind="main" title="地域を決める" onPress={() => open({ k: 'area' })} /></Row>
    </Band>
  ) : null;

  return (
    <View>
      <View style={{ backgroundColor: c.sun, paddingTop: top + 14, paddingBottom: 22, paddingHorizontal: 18 }}>
        <View style={wide ? S.wide : null}>
          <Row style={{ justifyContent: 'space-between' }}>
            <T style={{ fontWeight: '700' }}>{jp(d) + (hol(d) ? '\n' + hol(d) : '')}</T>
            <Row style={{ gap: 6 }}><SunBtn on={!n} title="きょう" onPress={() => setN(0)} /><SunBtn on={!!n} title="あした" onPress={() => setN(1)} /></Row>
          </Row>
          {air ? (
            <Pressable onPress={() => go('out')} accessibilityRole="button" accessibilityHint="1週間の天気を見る" style={({ pressed }) => [S.sky, { backgroundColor: c.card, opacity: pressed ? 0.7 : 1 }]}>
              <SkyLine d={air} head={s.area.name + 'の天気'} />
            </Pressable>
          ) : null}
          <T k="h1" accessibilityRole="header" style={{ marginTop: 6 }}>{s.kids.length > 1 ? 'だれが さき？' : w + 'の ' + s.kids[0].name}</T>
          {s.kids.length > 1 ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 12 }}>
              {s.turns.map((t) => {
                const k = turnOrder(t, s.kids, d)[0];
                return (
                  <Pressable key={t.id} onPress={() => setBig(t.id)} accessibilityRole="button" accessibilityLabel={`${t.name}は、${k.name}が先。大きく見る`} style={({ pressed }) => [S.turn, { backgroundColor: c.card, opacity: pressed ? 0.7 : 1 }, wide && { flexGrow: 0, flexBasis: 220 }]}>
                    <Face kid={k} size={58} />
                    <View style={{ flex: 1 }}><T k="sub" style={{ fontWeight: '500', lineHeight: 19 }}>{t.name}</T><T style={{ fontSize: 19, lineHeight: 26, fontWeight: '900' }}>{k.name}</T></View>
                  </Pressable>
                );
              })}
              {s.turns.length < 2 ? <SunBtn title="順番をふやす" onPress={() => open({ k: 'turn' })} /> : null}
            </View>
          ) : null}
        </View>
      </View>
      {wide ? <View style={S.cols}><View style={S.col}>{care}{plan}{bag}</View><View style={S.col}>{ready}{tv}{bell}{rota}{area}</View></View> : <View>{care}{plan}{bag}{ready}{tv}{bell}{rota}{area}</View>}
      <Big id={big} date={d} w={w} canSwap={!n} onClose={() => setBig(null)} />
    </View>
  );
}
// 天気に合わせて、出しておくとよい物
const gear = (d) => {
  if (!d) return '';
  const k = skyKinds(d.code);
  if (isWet(d)) return k.includes('snow') ? '雪や雨の予報です。長ぐつ、手ぶくろ、かさも。' : '雨の予報です。かさと長ぐつも。';
  if (d.max != null && d.max >= 30) return '暑くなる予報です。ぼうしと飲みものを多めに。';
  return '';
};
function SunBtn({ on, title, onPress }) {
  const c = useC();
  return <Btn small on={on} title={title} onPress={onPress} style={on ? null : { backgroundColor: c.card }} />;
}

// 字が読めなくても分かるように、マークを大きく見せる
function Big({ id, date, w, canSwap, onClose }) {
  const { s, set } = useStore();
  const c = useC();
  const t = s.turns.find((x) => x.id === id);
  if (!t) return null;
  const o = turnOrder(t, s.kids, date);
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose} supportedOrientations={['portrait', 'landscape']}>
      <Pressable style={S.veil} onPress={onClose} accessibilityLabel="とじる">
        <Pressable style={[S.big, { backgroundColor: c.dark ? c.soft : c.bg }]} accessible={false}>
          <T>{w}の</T>
          <T style={{ fontSize: 28, lineHeight: 38, fontWeight: '900', textAlign: 'center' }}>{t.name}</T>
          <Face kid={o[0]} size={210} />
          <T style={{ fontSize: 32, lineHeight: 44, fontWeight: '900', textAlign: 'center' }}>{o[0].name}が さき</T>
          <Row style={{ justifyContent: 'center', gap: 8 }}><T>つぎは</T>{o.slice(1).map((k) => <Row key={k.id} style={{ gap: 6 }}><Face kid={k} size={38} /><T style={{ fontWeight: '700' }}>{k.name}</T></Row>)}</Row>
          <Row style={{ justifyContent: 'center', marginTop: 8 }}>
            {canSwap ? <Btn title="いれかえ" onPress={() => set((x) => { Object.assign(x.turns.find((y) => y.id === id), { first: o[1].id, date }); })} style={{ backgroundColor: c.dark ? c.card : c.soft }} /> : null}
            <Btn kind="main" title="とじる" onPress={onClose} />
          </Row>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
const S = StyleSheet.create({
  wide: { width: '100%', maxWidth: 1080, alignSelf: 'center' },
  sky: { borderRadius: 24, paddingHorizontal: 14, paddingVertical: 10, marginTop: 12, marginBottom: 6, maxWidth: 560 },
  turn: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 24, padding: 10, flexGrow: 1, flexBasis: 155, minHeight: 78 },
  cols: { flexDirection: 'row', gap: 18, padding: 18, width: '100%', maxWidth: 1160, alignSelf: 'center' },
  col: { flex: 1, gap: 18 },
  veil: { flex: 1, backgroundColor: 'rgba(43,34,5,.6)', alignItems: 'center', justifyContent: 'center', padding: 18 },
  big: { width: '100%', maxWidth: 420, borderRadius: 30, padding: 24, alignItems: 'center', gap: 6 },
});
