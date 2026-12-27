import React, { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { Band, Btn, Chips, Field, Input, Pick, Row, Sheet, T, useC } from './ui';
import { Face } from './faces';
import { useStore } from './store';
import { Kill, kidItems, send } from './forms';
import { askOf, dutyOf, personName, uid } from './model';
import { ILL, WHY, away, dayWord, doctorText, familyText, fill, goBack, headText, hits, lessonText, live, logText, needs, nextOpen, nextUp, opens, readTemp, soon, tally, team, workText } from './call';
import { add, clock, hm, jp, md } from './dates';

const LAW = 'https://laws.e-gov.go.jp/law/333M50000080018';
const REST = 'https://ryouritsu.mhlw.go.jp/qa01_06.html';
const SAFE = '夜や休日に受診を迷ったら、子ども医療電話相談「#8000」。ぐったりしている、息が苦しそう、けいれんしているときは、119番へ。';
const get = (d, id) => d.sick.find((x) => x.id === id);

/* きょうの画面に出す、今おやすみ中の子のまとめ */
export function CareCards({ open, wide }) {
  const { s, day } = useStore();
  return live(s, day).map((c) => <Card key={c.id} c={c} open={open} wide={wide} />);
}
function Card({ c, open, wide }) {
  const { s, set, day } = useStore();
  const col = useC();
  const kid = s.kids.find((k) => k.id === c.kid);
  if (!kid) return null;
  const days = needs(s, c, day);
  const bare = days.filter((d) => !c.care[d] && c.back !== d);
  const up = nextUp(s, day);
  const est = goBack(c, day);
  const ev = hits(s, c, day);
  const calling = c.from === 'call' && c.date === day;
  const choose = (d, v) => set((x) => {
    const y = get(x, c.id);
    if (v === 'go') { y.back = d; for (const k of Object.keys(y.care)) if (k >= d) delete y.care[k]; }
    else { if (y.back && y.back <= d) y.back = ''; if (y.care[d] === v) delete y.care[d]; else y.care[d] = v; }
  });
  const tell = (e, d) => {
    const k = e.id + '|' + d;
    if (away(s, e, d)) return set((x) => { for (const y of x.sick) y.told = y.told.filter((t) => t !== k); });
    open({ k: 'say', id: c.id, title: '休むと伝える', text: lessonText(s, c, e, d), told: k });
  };
  return (
    <Band tone="soft" wide={wide}>
      <Row style={{ flexWrap: 'nowrap' }}>
        <Face kid={kid} size={48} />
        <View style={{ flex: 1 }}>
          <T k="h2" accessibilityRole="header">{kid.name}の おやすみ</T>
          <T k="sub">{headText(c, day)}</T>
        </View>
        <Btn small title="なおす" label={kid.name + 'のおやすみをなおす'} onPress={() => open({ k: 'call', id: c.id })} />
      </Row>
      {calling ? <T style={{ fontWeight: '800', fontSize: 19, lineHeight: 28 }}>お迎え　{personName(s, c.who) || 'まだ決まっていません'}{c.eta ? '　' + clock(c.eta) + 'ごろ' : ''}</T> : null}
      <Row>
        <Btn title="家族に知らせる" onPress={() => open({ k: 'say', title: '家族に知らせる', text: familyText(s, c, day) })} />
        <Btn title="職場に伝える" onPress={() => open({ k: 'say', title: '職場に伝える', work: c.id })} />
        <Btn title="体温を記録する" onPress={() => open({ k: 'log', id: c.id })} />
        <Btn title="病院で見せる" onPress={() => open({ k: 'doc', id: c.id })} />
      </Row>

      <View style={[X.part, { borderTopColor: col.line }]}>
        <Row style={{ justifyContent: 'space-between' }}>
          <T k="h3">だれが 家で見る？</T>
          {bare.length && team(s).length > 1 ? <Btn small title="順番でわりふる" onPress={() => set((x) => fill(x, get(x, c.id), day), '順番でわりふりました', true)} /> : null}
        </Row>
        {bare.length && up.text ? <T k="sub">{up.text}</T> : null}
        {days.map((d) => (
          <View key={d} style={{ gap: 6 }}>
            <T style={{ fontWeight: '700' }}>{dayWord(d, day) + (d <= add(day, 1) ? '　' + md(d) : '')}</T>
            <Chips value={c.back === d ? 'go' : c.care[d] || ''} onChange={(v) => choose(d, v)} items={[...s.people.map((p) => [p.id, p.name]), ['go', '園に行く']]} />
            {c.back === d && est > d ? <T k="sub" style={{ color: col.red, fontWeight: '700' }}>国のめやすでは、早くて {jp(est)} です。</T> : null}
          </View>
        ))}
      </View>

      <View style={[X.part, { borderTopColor: col.line }]}>
        <Row style={{ justifyContent: 'space-between' }}><T k="h3">いつから園に行ける？</T><Btn small title={c.ill ? 'かえる' : '病名を入れる'} label="病名と熱が下がった日を入れる" onPress={() => open({ k: 'ill', id: c.id })} /></Row>
        {est ? <T style={{ fontWeight: '800', fontSize: 19, lineHeight: 28 }}>{c.down ? '' : '早くて '}{jp(est)}から</T> : null}
        <T k="sub">{est ? (c.down ? '' : (c.ill === 'cov' ? '軽くなった日' : '熱が下がった日') + 'を入れると、日にちが決まります。') + 'お医者さんや園の指示があれば、そちらが先です。' : c.ill === 'etc' ? 'お医者さんと園に、いつから行けるか確かめてください。' : 'インフルエンザと新型コロナは、日にちを計算できます。'}</T>
      </View>

      {ev.length ? (
        <View style={[X.part, { borderTopColor: col.line }]}>
          <T k="h3">この間の予定</T>
          {ev.map(({ e, d }) => (
            <Row key={e.id + d} style={{ flexWrap: 'nowrap', justifyContent: 'space-between' }}>
              <T style={{ flex: 1 }}>{dayWord(d, day) + (e.time ? ' ' + clock(e.time) : '') + '　' + e.name}</T>
              <Btn small on={away(s, e, d)} title={away(s, e, d) ? 'お休み' : '休むと伝える'} label={e.name + (away(s, e, d) ? 'のお休みをやめる' : 'を休むと伝える')} onPress={() => tell(e, d)} />
            </Row>
          ))}
        </View>
      ) : null}
      <T k="sub">{SAFE}</T>
    </Band>
  );
}

/* 電話を受けたとき・熱に気づいたとき */
export function CallForm({ id, onClose, toTop }) {
  const { s, set, day } = useStore();
  const c = s.sick.find((x) => x.id === id);
  const now = hm(new Date());
  const up = nextUp(s, day);
  const usual = dutyOf(s, day).pick;
  // 家で気づいたのが朝で、きょう園があるなら「きょう」、そうでなければ次に園がある日のことを決める
  const homeDay = (kid) => (now < '12:00' && opens(s, day, kid) ? day : nextOpen(s, day, kid));
  const [v, setV] = useState(c || { kid: s.kids.length > 1 ? '' : s.kids[0].id, from: s.kids.some((k) => opens(s, day, k.id)) && now >= '08:30' && now < '19:00' ? 'call' : 'home', why: 'heat', who: up.id || usual || '', both: true });
  const [t, setT] = useState(c?.log[0]?.c ? c.log[0].c.toFixed(1) : '');
  const [min, setMin] = useState(c ? 0 : 60);
  const [eta, setEta] = useState(c?.eta || soon(60));
  const [err, setErr] = useState({});
  const upd = (x) => { setErr({}); setV({ ...v, ...x }); };
  const call = v.from === 'call';
  const d0 = homeDay(v.kid);
  const kid = s.kids.find((k) => k.id === v.kid);
  const busy = !c && live(s, day).some((x) => x.kid === v.kid);
  const save = () => {
    const n = v.why === 'heat' ? readTemp(t) : 0;
    if (!kid) return setErr({ kid: 'お子さんを選んでください' });
    if (n < 0) return setErr({ t: '38.2 のように、34から43の間で入れてください' });
    if (busy) return setErr({ kid: kid.name + 'は、もうお休み中です。「きょう」の画面でなおせます' });
    if (call && !v.who) return setErr({ who: '迎えに行く人を選んでください' });
    const at = c?.time || now, date = c?.date || day;
    const when = call ? (min ? soon(min) : eta) : '';
    const with2 = v.both || s.kids.length < 2;
    set((d) => {
      const x = c ? get(d, id) : { id: uid(), date, time: at, log: [], ill: '', onset: date, down: '', small: true, care: {}, back: '', told: [], was: '', old: null };
      Object.assign(x, { kid: v.kid, from: v.from, why: v.why, who: call ? v.who : '', eta: when, both: with2 });
      x.log = [...(n ? [{ d: date, t: at, c: n, memo: '' }] : []), ...x.log.slice(c?.log[0]?.c && c.log[0].t === at && c.log[0].d === date ? 1 : 0)];
      if (!c) {
        if (!call && v.who) x.care[d0] = v.who;
        d.sick.push(x);
      }
      // その日の迎えの担当も、いっしょに入れかえる
      if (call && with2) {
        const key = date + '-pick', a = askOf(s, date, 'pick');
        if (!x.old) Object.assign(x, { old: { pick: s.duty[date]?.pick ?? null, ask: s.asks[key] || null }, was: a && a.to !== v.who && a.st !== 'ng' ? a.to : '' });
        d.duty[date] = { ...(d.duty[date] || {}), pick: v.who };
        d.asks[key] = { to: v.who, time: when, kids: s.kids.map((k) => k.id), memo: '', st: 'ok' };
      } else if (x.old) back(d, x);
    }, c ? 'なおしました' : '', false);
    onClose();
    if (!c) toTop(); // できたまとめが見えるように
  };
  const drop = () => { onClose(); set((d) => { back(d, get(d, id)); d.sick = d.sick.filter((x) => x.id !== id); }, 'おやすみの記録を消しました', true); };
  const people = s.people.map((p) => [p.id, p.name]);
  const skip = !c && up.id && v.who && v.who !== up.id && team(s).some((p) => p.id === v.who) ? personName(s, up.id) + 'の番は、つぎにまわします。' : '';
  return (
    <Sheet open title={c ? 'おやすみをなおす' : '急な熱・園からの電話'} onClose={onClose} onSave={save} saveText={c ? '保存する' : '決める'} foot={c ? <Kill title="この記録を消す" onPress={drop} /> : null}>
      <Field label="どこで分かった？"><Chips value={v.from} onChange={(from) => upd({ from })} items={[['call', '園から電話がきた'], ['home', '家で気づいた']]} /></Field>
      {s.kids.length > 1 ? <Field label="だれ？" error={err.kid}><Chips value={v.kid} onChange={(k) => upd({ kid: k })} items={kidItems(s)} /></Field> : err.kid ? <T style={{ fontWeight: '700' }}>{err.kid}</T> : null}
      <Field label="どうした？"><Chips value={v.why} onChange={(why) => upd({ why })} items={WHY} /></Field>
      {v.why === 'heat' ? <Field label="体温" error={err.t} note="分からなければ、空けておきます。"><Input value={t} onChangeText={(x) => { setErr({}); setT(x); }} placeholder="38.2" keyboardType="decimal-pad" maxLength={5} accessibilityLabel="体温" style={{ width: 130 }} /></Field> : null}
      {call ? (
        <>
          <Field label="だれが迎えに行く？" error={err.who} note={c ? '' : skip || up.text || ('行った人をおぼえておき、つぎからは順番を出します。')}><Chips value={v.who} onChange={(who) => upd({ who })} items={people} /></Field>
          <Field label="園に着くのは？" note={min ? clock(soon(min)) + 'ごろ。園に伝えておくと、先生が助かります。' : ''}>
            <Chips value={min} onChange={setMin} items={[[30, '30分後'], [60, '1時間後'], [90, '1時間半後'], [0, '時間を決める']]} />
            {min ? null : <Pick mode="time" value={eta} onChange={setEta} label="着く時間" />}
          </Field>
          {s.kids.length > 1 && kid ? <Field label={s.kids.filter((k) => k.id !== v.kid).map((k) => k.name).join('・') + 'は？'} note={v.both ? 'きょうのお迎えの担当も、この人に変わります。' : 'きょうのお迎えの担当は、そのままにします。'}><Chips value={v.both ? 1 : 0} onChange={(x) => upd({ both: !!x })} items={[[1, '一緒に帰る'], [0, 'いつもどおり']]} /></Field> : null}
        </>
      ) : c ? null : (
        <Field label={dayWord(d0, day) + '、だれが家で見る？'} note={skip || up.text}><Chips value={v.who} onChange={(who) => upd({ who })} items={[...people, ['', 'まだ決めない']]} /></Field>
      )}
    </Sheet>
  );
}
// 迎えの担当を、電話の前の状態にもどす
const back = (d, x) => {
  const o = x.old, key = x.date + '-pick';
  if (!o) return;
  if (d.duty[x.date]) { if (o.pick === null) delete d.duty[x.date].pick; else d.duty[x.date].pick = o.pick; if (!Object.keys(d.duty[x.date]).length) delete d.duty[x.date]; }
  if (o.ask) d.asks[key] = o.ask; else delete d.asks[key];
  Object.assign(x, { old: null, was: '' });
};

export function LogForm({ id, onClose }) {
  const { s, set, day } = useStore();
  const c = s.sick.find((x) => x.id === id);
  const [t, setT] = useState('');
  const [time, setTime] = useState(() => { const n = new Date(); return hm(new Date(Math.floor(n.getTime() / 3e5) * 3e5)); });
  const [memo, setMemo] = useState('');
  const [err, setErr] = useState('');
  if (!c) return null;
  const save = () => {
    const n = readTemp(t);
    if (n < 0) return setErr('38.2 のように、34から43の間で入れてください');
    if (!n && !memo.trim()) return setErr('体温か、ひとことを入れてください');
    set((d) => { get(d, id).log.push({ d: day, t: time, c: n, memo: memo.trim() }); }, '記録しました');
    onClose();
  };
  const l = c.log.map((x, i) => ({ ...x, i })).sort((a, b) => (a.d + a.t < b.d + b.t ? 1 : -1));
  return (
    <Sheet open title="体温を記録する" onClose={onClose} onSave={save}>
      <Field label="体温" error={err}><Input value={t} onChangeText={(x) => { setErr(''); setT(x); }} placeholder="38.2" keyboardType="decimal-pad" maxLength={5} accessibilityLabel="体温" style={{ width: 130 }} /></Field>
      <Field label="時間"><Pick mode="time" value={time} onChange={setTime} label="時間" /></Field>
      <Field label="ひとこと" note="病院で見せる画面にも出ます。"><Input value={memo} onChangeText={(x) => { setErr(''); setMemo(x); }} placeholder="薬をのんだ、水分はとれている" maxLength={60} accessibilityLabel="ひとこと" /></Field>
      {l.length ? <Field label="これまでの記録">{l.map((x) => <Row key={x.i} style={{ flexWrap: 'nowrap', justifyContent: 'space-between' }}><T style={{ flex: 1 }}>{logText(x)}</T><Btn small title="消す" label={logText(x) + 'を消す'} onPress={() => set((d) => { get(d, id).log.splice(x.i, 1); })} /></Row>)}</Field> : null}
    </Sheet>
  );
}

export function IllForm({ id, onClose }) {
  const { s, set, day } = useStore();
  const c = s.sick.find((x) => x.id === id);
  const [v, setV] = useState(c);
  if (!c) return null;
  const up = (x) => setV({ ...v, ...x });
  const timed = v.ill === 'flu' || v.ill === 'cov';
  const est = goBack(v, day);
  const word = v.ill === 'cov' ? '軽くなった日' : '熱が下がった日';
  const save = () => { set((d) => { Object.assign(get(d, id), { ill: v.ill, onset: v.onset, down: v.down, small: v.small }); }, '保存しました'); onClose(); };
  return (
    <Sheet open title="いつから園に行ける？" onClose={onClose} onSave={save}>
      <Field label="お医者さんに言われた病名"><Chips value={v.ill} onChange={(ill) => up({ ill })} items={ILL} /></Field>
      <Field label="熱などが出はじめた日"><Pick mode="date" value={v.onset} onChange={(x) => up({ onset: x > day ? day : x, down: v.down && v.down < x ? '' : v.down })} label="出はじめた日" /></Field>
      <Field label={word} note={v.ill === 'cov' ? '熱を下げる薬を使わずに熱が下がり、せきなども良くなってきた日です。' : ''}>
        <Chips value={v.down ? 1 : 0} onChange={(x) => up({ down: x ? v.down || day : '' })} items={[[0, 'まだ'], [1, '下がった']]} />
        {v.down ? <Pick mode="date" value={v.down} onChange={(x) => up({ down: x > day ? day : x < v.onset ? v.onset : x })} label={word} /> : null}
      </Field>
      {v.ill === 'flu' ? <Field label="通っているのは？"><Chips value={v.small ? 1 : 0} onChange={(x) => up({ small: !!x })} items={[[1, '保育園・幼稚園'], [0, '小学校']]} /></Field> : null}
      {timed ? (
        <View style={{ gap: 6 }}>
          <T k="h2">{v.down ? '' : '早くて '}{jp(est)}から</T>
          <T>{v.ill === 'flu' ? '「出はじめてから5日」と「熱が下がってから' + (v.small ? 3 : 2) + '日」の、両方が過ぎた日です。' : '「出はじめてから5日」と「軽くなってから1日」の、両方が過ぎた日です。'}{v.down ? '' : 'きょう下がったとして計算しています。'}</T>
          <T k="sub">日数は、国の決まり（学校保健安全法施行規則 第19条）によります。お医者さんや園の指示があれば、そちらが先です。書類がいるかどうかも、園に確かめてください。</T>
          <Row><Btn small title="国の決まりを見る" onPress={() => Linking.openURL(LAW).catch(() => {})} /></Row>
        </View>
      ) : <T k="sub">{v.ill === 'etc' ? '病気によって決まりがちがいます。いつから行けるか、書類がいるかを、お医者さんと園に確かめてください。' : '病名が分かったら、あとで入れてください。'}</T>}
    </Sheet>
  );
}

/* 送る前に、文を直せるようにする。told があれば、その予定を休みにする */
export function SayForm({ id, title, text, work, told, onClose }) {
  const { s, set, say, day } = useStore();
  const c = work && s.sick.find((x) => x.id === work);
  const days = c ? [...new Set([...(c.date === day && c.from === 'call' ? [day] : []), ...needs(s, c, day).filter((d) => c.back !== d)])] : [];
  const [d, setD] = useState(days[0]);
  const [v, setV] = useState(c ? workText(c, d, day) : text);
  const mark = () => { if (told) set((x) => { get(x, id).told.push(told); }); };
  const go = () => { onClose(); mark(); setTimeout(() => send(v), 700); };
  const copy = () => Clipboard.setStringAsync(v).then(() => { onClose(); mark(); say('コピーしました'); }, () => say('コピーできませんでした'));
  return (
    <Sheet open title={title} onClose={onClose} onSave={go} saveText="送る">
      {days.length > 1 ? <Field label="いつのこと？"><Chips value={d} onChange={(x) => { setD(x); setV(workText(c, x, day)); }} items={days.map((x) => [x, x === c.date && x === day && c.from === 'call' ? 'きょうの早退' : dayWord(x, day) + 'の休み'])} /></Field> : null}
      <Field label="送る文" note="ここで直せます。「送る」のあと、LINEなどの送り先を選べます。"><Input multiline value={v} onChangeText={setV} maxLength={600} style={{ minHeight: 190 }} accessibilityLabel="送る文" /></Field>
      <Row><Btn title="コピーする" onPress={copy} />{told ? <Btn title="伝えずにお休みにする" onPress={() => { onClose(); mark(); }} /> : null}</Row>
      {c ? <Leave n={s.kids.length} /> : null}
    </Sheet>
  );
}
const Leave = ({ n }) => (
  <View style={{ gap: 8 }}>
    <T k="sub">会社などで働く人は、小学3年生までの子がいると、1年度に5日（ふたり以上なら10日）まで「子の看護等休暇」を申し出られます。当日の電話でも申し出られます。給料が出るかどうかや、使えない場合の条件は、会社の決まりと厚生労働省のページで確かめてください。</T>
    <Row><Btn small title="厚生労働省のページ" onPress={() => Linking.openURL(REST).catch(() => {})} /></Row>
  </View>
);

export function DocForm({ id, onClose }) {
  const { s } = useStore();
  const c = s.sick.find((x) => x.id === id);
  if (!c) return null;
  const t = doctorText(s, c);
  return (
    <Sheet open title="病院で見せる" onClose={onClose} onSave={() => { onClose(); setTimeout(() => send(t), 700); }} saveText="送る">
      <T style={{ fontSize: 20, lineHeight: 34, fontWeight: '700' }}>{t}</T>
      {c.log.length ? null : <T k="sub">「体温を記録する」で入れた体温とひとことが、ここにならびます。</T>}
      <T k="sub">{SAFE}</T>
    </Sheet>
  );
}

/* 呼び出しの番の記録 */
export const sumText = (s, day) => tally(s, day).filter((p) => p.days || team(s).some((q) => q.id === p.id)).map((p) => p.name + '　' + p.days + '日（迎え ' + p.go + '回、家で見た ' + p.stay + '日）');
export function BookForm({ onClose }) {
  const { s, set, day } = useStore();
  const [t, setT] = useState(team(s).map((p) => p.id));
  const l = [...s.sick].sort((a, b) => (a.date < b.date ? 1 : -1));
  const save = () => { if (t.length) set((d) => { d.team = t; }, '保存しました'); onClose(); };
  return (
    <Sheet open title="呼び出しの番" onClose={onClose} onSave={save}>
      <Field label="番に入る人" note="少ない人が、つぎの番になります。" error={t.length ? '' : 'ひとり以上選んでください'}><Chips multi value={t} onChange={setT} items={s.people.map((p) => [p.id, p.name])} /></Field>
      <Field label="4月から動いた日" note="同じ日に迎えに行って家でも見たときは、1日と数えます。">{sumText(s, day).map((x) => <T key={x}>{x}</T>)}</Field>
      <Field label="これまでのこと">
        {l.length ? l.slice(0, 30).map((c) => (
          <View key={c.id} style={{ paddingVertical: 4 }}>
            <T style={{ fontWeight: '700' }}>{jp(c.date)}　{s.kids.find((k) => k.id === c.kid)?.name}　{c.ill && c.ill !== 'etc' ? ILL.find((i) => i[0] === c.ill)[1] : WHY.find((w) => w[0] === c.why)[1]}</T>
            <T k="sub">{[c.from === 'call' && '迎え ' + (personName(s, c.who) || '—'), ...Object.keys(c.care).sort().map((d) => md(d) + ' ' + (personName(s, c.care[d]) || '—'))].filter(Boolean).join('、')}</T>
          </View>
        )) : <T k="sub">まだありません。「きょう」の画面の「急な熱・園からの電話」から入れます。</T>}
      </Field>
      <Leave n={s.kids.length} />
    </Sheet>
  );
}
const X = StyleSheet.create({ part: { gap: 10, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 14 } });
