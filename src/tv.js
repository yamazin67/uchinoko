/* テレビ・タブレットの時間 {id, kids, d:日付, at:はじめた時刻, min:予定の分（0は決めない）, end:おわった時刻（0は見ている途中）} */
const LONG = 180;
// 「おわり」を押し忘れても数えつづけないように、予定を30分すぎたら予定どおりに終わったことにする
export const endOf = (m, now) => m.end || (now > m.at + ((m.min || LONG) + 30) * 6e4 ? m.at + (m.min || LONG) * 6e4 : 0);
export const used = (m, now) => Math.max(0, Math.round(((endOf(m, now) || now) - m.at) / 6e4));
export const dayMin = (s, kid, d, now) => s.media.filter((m) => m.d === d && m.kids.includes(kid)).reduce((n, m) => n + used(m, now), 0);
export const onAir = (s, now) => s.media.filter((m) => !endOf(m, now));
// 「タブレット」などの順番。決めてあれば、きょうがだれの番か分かる
export const tvTurn = (s) => (s.kids.length > 1 ? s.turns.find((t) => /タブレット|テレビ|ipad|アイパッド|youtube|ゲーム/i.test(t.name)) : null) || null;
export const span = (n) => (n >= 60 ? Math.floor(n / 60) + '時間' + (n % 60 ? (n % 60) + '分' : '') : n + '分');
export const tidyTv = (l, ok) =>
  (Array.isArray(l) ? l : []).filter((m) => m && m.id && Array.isArray(m.kids) && ok(m.d) && +m.at > 0)
    .map((m) => ({ id: m.id, kids: m.kids.map(String), d: m.d, at: +m.at, min: Math.min(600, Math.max(0, +m.min || 0)), end: +m.end > +m.at ? +m.end : 0 }));
// はかり始めた端末だけに出すお知らせ
export const tvBells = (s, now) =>
  onAir(s, now).filter((m) => m.min && s.here.includes(m.id)).flatMap((m) => {
    const who = s.kids.filter((k) => m.kids.includes(k.id)).map((k) => k.name).join('・');
    const t = m.at + m.min * 6e4;
    return [
      ...(m.min >= 15 ? [{ at: new Date(t - 3e5), title: 'テレビ・タブレットは、あと5分です', body: who, d: m.d }] : []),
      { at: new Date(t), title: 'おしまいの時間です', body: who + '　テレビ・タブレット ' + span(m.min), d: m.d },
    ];
  });
