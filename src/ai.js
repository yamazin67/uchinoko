import { W, add, clock, dow, jp } from './dates';
import { coming, repText } from './model';

// 送り先。写真を読めるAIを、本人が選んでひらく。アプリからは何も送らない
export const AIS = [['ChatGPT', 'https://chatgpt.com/'], ['Claude', 'https://claude.ai/new'], ['Gemini', 'https://gemini.google.com/app'], ['Grok', 'https://grok.com/']];

export const askRead = (day) => `この写真（または、このあとに書く文章）は、保育園や幼稚園のおたよりです。予定と、毎週の持ち物を書き出してください。

次の形だけで、1行に1つずつ答えてください。説明や表はいりません。
予定|2027-01-15|10:00|発表会|白いタイツ、水とう
予定|2027-03-27〜2027-04-05||春休み||休み
毎週|月水金|体操服

・きょうは${day}です。年が書いていない日付は、きょうより後の、いちばん近い日にしてください。
・時間や持ち物がないときは、その場所を空のままにしてください。
・何日も続くものは、日付を「はじまり〜おわり」で書いてください。
・園や学校が休みになる予定は、いちばん後ろに「休み」と書いてください。
・読めない所や、はっきりしない日付は、書かないでください。
・子どもの名前は書かないでください。`;

const real = (y, m, d) => {
  const x = new Date(Date.UTC(y, m - 1, d));
  return x.getUTCFullYear() === y && x.getUTCMonth() === m - 1 && x.getUTCDate() === d ? x.toISOString().slice(0, 10) : '';
};
const half = (t) => t.replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/：/g, ':');
const cut = (t, n) => (t || '').replace(/\*\*|`/g, '').trim().slice(0, n);
const none = (t) => (/^(なし|無し|空|-|ー|—|なし。)?$/.test(t) ? '' : t);

// AIの答えを読む。表になっていたり、記号や説明がまざっていても、形の合う行だけを使う
export function readAnswer(text, day) {
  const events = [];
  const bag = [];
  const seen = new Set();
  for (const raw of String(text || '').split(/\r?\n/).slice(0, 400)) {
    const p = raw.replace(/[｜│]/g, '|').replace(/^[\s\-*・•>|`\d.)]*(?=予定|毎週)/, '').split('|').map((x) => x.trim());
    if (p[0] === '予定' && p.length >= 4) {
      const ds = [...half(p[1]).matchAll(/(\d{4})\s*[-/.年]\s*(\d{1,2})\s*[-/.月]\s*(\d{1,2})/g)].map((d) => real(+d[1], +d[2], +d[3]));
      const date = ds[0] || '';
      const end = ds[1] && ds[1] > date && ds[1] <= add(date, 120) ? ds[1] : '';
      const name = cut(p[3], 40);
      if (!date || !name || (end || date) < add(day, -1) || date > add(day, 550)) continue;
      const t = half(p[2]).match(/^(\d{1,2}):(\d{2})/);
      const time = t && +t[1] < 24 && +t[2] < 60 ? t[1].padStart(2, '0') + ':' + t[2] : '';
      if (seen.has(date + name)) continue;
      seen.add(date + name);
      events.push({ date, time, name, end, off: /休/.test(p[5] || ''), bring: none(cut(p[4], 80)) });
    } else if (p[0] === '毎週' && p.length >= 3) {
      const days = [...new Set([...p[1].replace(/曜日?/g, '')].map((c) => W.indexOf(c)).filter((i) => i >= 0))].sort();
      const name = cut(p[2], 24);
      if (!days.length || !name || seen.has('毎週' + name)) continue;
      seen.add('毎週' + name);
      bag.push({ days, name });
    }
  }
  events.sort((a, b) => (a.date + a.time < b.date + b.time ? -1 : 1));
  return { events: events.slice(0, 60), bag: bag.slice(0, 30) };
}

// これからの予定をAIに見せる文。子どもの名前は「子ども1」のように置きかえる
export function showPlan(s, day) {
  const hide = (t) => s.kids.reduce((x, k, i) => x.split(k.name).join('子ども' + (i + 1)), t || '');
  const who = (e) => (e.kid === 'all' ? '' : '（子ども' + (s.kids.findIndex((k) => k.id === e.kid) + 1) + '）');
  const l = coming(s, day).filter((e) => e.on <= add(day, 31));
  const at = (e) => (e.rep === 'w' ? repText(e) : jp(e.on) + (e.end ? 'から' + jp(e.end) + 'まで' : ''));
  const b = [1, 2, 3, 4, 5, 6, 0].map((i) => [i, [...new Set(s.bag.filter((x) => x.days.includes(i)).map((x) => hide(x.name)))]]).filter((x) => x[1].length);
  return ['うちの子どもの、これから1か月の予定です。忘れやすい準備や、早めに買っておくものを教えてください。', '', ...(l.length ? l.map((e) => '・' + at(e) + (e.time ? ' ' + clock(e.time) : '') + ' ' + hide(e.name) + who(e) + (e.off ? '（園・学校はお休み）' : '') + (e.bring ? '　持ち物：' + hide(e.bring) : '')) : ['・予定はまだありません']), ...(b.length ? ['', '毎週の持ち物', ...b.map(([i, n]) => '・' + W[i] + '：' + n.join('、'))] : [])].join('\n');
}
export { dow };

// 子どものイベントをさがしてもらう文
export const askFind = (day, area, ages) => `${area}とその近く（車で1時間くらいまで）で、${jp(day)}から3週間のあいだにある、子どもが楽しめるイベントを、インターネットで調べてください。${ages ? '子どもは' + ages + 'です。' : ''}

次の形だけで、1行に1つずつ、10件まで答えてください。表はいりません。
予定|2027-01-10|10:00|もちつき大会（中央公民館）|

・きょうは${day}です。終わったものや、定員がいっぱいのものは書かないでください。
・何日も続くものは、その中の土日か祝日を1日だけ選んでください。
・日付は、主催者か施設のページで確かめてください。確かめられないものは書かないでください。
・名前と場所は、あわせて35字までにしてください。
・時間が分からないときは、その場所を空のままにしてください。
・最後に、調べたページのアドレスを並べてください。`;
