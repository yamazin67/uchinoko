/* 天気。気象庁ホームページの予報を、そのままの内容で小さく並べる。
   気象庁が画面用に置いているデータなので、形が変わっても落ちないように読む */
const J = 'https://www.jma.go.jp/bosai/';
export const PREF = '北海道 青森県 岩手県 宮城県 秋田県 山形県 福島県 茨城県 栃木県 群馬県 埼玉県 千葉県 東京都 神奈川県 新潟県 富山県 石川県 福井県 山梨県 長野県 岐阜県 静岡県 愛知県 三重県 滋賀県 京都府 大阪府 兵庫県 奈良県 和歌山県 鳥取県 島根県 岡山県 広島県 山口県 徳島県 香川県 愛媛県 高知県 福岡県 佐賀県 長崎県 熊本県 大分県 宮崎県 鹿児島県 沖縄県'.split(' ');
export const prefName = (n) => PREF[n - 1] || '';

// 天気の番号と言葉
const CODE = {};
('100晴れ|101晴れ時々くもり|102晴れ一時雨|103晴れ時々雨|104晴れ一時雪|105晴れ時々雪|106晴れ一時雨か雪|107晴れ時々雨か雪|108晴れ一時雨か雷雨|110晴れのち時々くもり|111晴れのちくもり|112晴れのち一時雨|113晴れのち時々雨|114晴れのち雨|115晴れのち一時雪|116晴れのち時々雪|117晴れのち雪|118晴れのち雨か雪|119晴れのち雨か雷雨|120晴れ朝夕一時雨|121晴れ朝の内一時雨|122晴れ夕方一時雨|123晴れ山沿い雷雨|124晴れ山沿い雪|125晴れ午後は雷雨|126晴れ昼頃から雨|127晴れ夕方から雨|128晴れ夜は雨|130朝の内霧のち晴れ|131晴れ明け方霧|132晴れ朝夕くもり|140晴れ時々雨で雷を伴う|160晴れ一時雪か雨|170晴れ時々雪か雨|181晴れのち雪か雨|' +
  '200くもり|201くもり時々晴れ|202くもり一時雨|203くもり時々雨|204くもり一時雪|205くもり時々雪|206くもり一時雨か雪|207くもり時々雨か雪|208くもり一時雨か雷雨|209霧|210くもりのち時々晴れ|211くもりのち晴れ|212くもりのち一時雨|213くもりのち時々雨|214くもりのち雨|215くもりのち一時雪|216くもりのち時々雪|217くもりのち雪|218くもりのち雨か雪|219くもりのち雨か雷雨|220くもり朝夕一時雨|221くもり朝の内一時雨|222くもり夕方一時雨|223くもり日中時々晴れ|224くもり昼頃から雨|225くもり夕方から雨|226くもり夜は雨|228くもり昼頃から雪|229くもり夕方から雪|230くもり夜は雪|231くもり海上海岸は霧か霧雨|240くもり時々雨で雷を伴う|250くもり時々雪で雷を伴う|260くもり一時雪か雨|270くもり時々雪か雨|281くもりのち雪か雨|' +
  '300雨|301雨時々晴れ|302雨時々止む|303雨時々雪|304雨か雪|306大雨|308雨で暴風を伴う|309雨一時雪|311雨のち晴れ|313雨のちくもり|314雨のち時々雪|315雨のち雪|316雨か雪のち晴れ|317雨か雪のちくもり|320朝の内雨のち晴れ|321朝の内雨のちくもり|322雨朝晩一時雪|323雨昼頃から晴れ|324雨夕方から晴れ|325雨夜は晴れ|326雨夕方から雪|327雨夜は雪|328雨一時強く降る|329雨一時みぞれ|340雪か雨|350雨で雷を伴う|361雪か雨のち晴れ|371雪か雨のちくもり|' +
  '400雪|401雪時々晴れ|402雪時々止む|403雪時々雨|405大雪|406風雪強い|407暴風雪|409雪一時雨|411雪のち晴れ|413雪のちくもり|414雪のち雨|420朝の内雪のち晴れ|421朝の内雪のちくもり|422雪昼頃から雨|423雪夕方から雨|425雪一時強く降る|426雪のちみぞれ|427雪一時みぞれ|450雪で雷を伴う').split('|').forEach((x) => { CODE[x.slice(0, 3)] = x.slice(3); });
export const skyName = (code) => CODE[code] || { 1: '晴れ', 2: 'くもり', 3: '雨', 4: '雪' }[String(code)[0]] || '';
const KIND = { 晴れ: 'sun', くもり: 'cloud', 霧: 'cloud', 雨: 'rain', 雷: 'rain', みぞれ: 'snow', 雪: 'snow' };
// 絵は、中心の天気と、もうひとつの天気まで
export const skyKinds = (code) => {
  const l = (skyName(code).match(/晴れ|くもり|みぞれ|霧|雨|雪|雷/g) || []).map((x) => KIND[x]);
  return [...new Set(l)].slice(0, 2);
};
export const isWet = (d) => !!d && (d.pop == null ? /^[34]/.test(d.code) : d.pop >= 50);
const plain = (t) => (t || '').replace(/[ 　]+/g, ' ').replace(/ (から|まで|を伴う|では|で)(?= |$)/g, '$1').trim();

async function get(path) {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), 15000);
  try {
    const r = await fetch(J + path, { signal: c.signal });
    if (!r.ok) throw new Error(String(r.status));
    return await r.json();
  } finally {
    clearTimeout(t);
  }
}

/* 地域 */
let book = null;
export async function loadAreas() {
  if (!book) {
    const [a, f, w, w5] = await Promise.all(['common/const/area.json', 'forecast/const/forecast_area.json', 'forecast/const/week_area.json', 'forecast/const/week_area05.json'].map(get));
    if (!a?.class20s) throw new Error('area');
    book = { a, f, w, w5 };
  }
  return book;
}
// 市区町村の番号から、予報に使う地域と気温の地点をたどる
export function toArea({ a, f, w, w5 }, code) {
  const c = a.class20s[code];
  const c10 = a.class15s[c?.parent]?.parent;
  const office = a.class10s[c10]?.parent;
  if (!office) return null;
  const spots = (f[office] || []).find((x) => x.class10 === c10)?.amedas || [];
  const weeks = (w5[c10] || [office]).map((k) => [k, (w[office] || []).find((x) => x.week === k)?.amedas || '']);
  // 「長野市長野」のように分かれている市は、市の名前だけにする
  const name = /[市区町村]$/.test(c.name) ? c.name : c.name.match(/^(.+?[市町村])(?![市町村])/)?.[1] || c.name;
  return { code, name, pref: +code.slice(0, 2), c10, office, spots, weeks };
}
const hira = (t) => t.replace(/[ァ-ヶ]/g, (x) => String.fromCharCode(x.charCodeAt(0) - 96));
export function findAreas({ a }, text) {
  let q = hira(String(text || '').replace(/[\s　]/g, ''));
  let pref = 0;
  PREF.forEach((p, i) => { if (q.length > p.length && q.startsWith(p)) { pref = i + 1; q = q.slice(p.length); } });
  if (!q) return [];
  return Object.entries(a.class20s)
    .filter(([k, c]) => (!pref || +k.slice(0, 2) === pref) && (hira(c.name).includes(q) || (c.kana || '').startsWith(q)))
    .sort(([, x], [, y]) => (hira(y.name).startsWith(q) - hira(x.name).startsWith(q)) || x.name.length - y.name.length)
    .slice(0, 12)
    .map(([k, c]) => [k, c.name, prefName(+k.slice(0, 2))]);
}
// iPhoneが教えてくれた住所から、市区町村をさがす
export function matchPlace({ a }, p) {
  const city = (p?.city || '').trim();
  if (!city) return [];
  const pref = PREF.indexOf(p.region) + 1;
  const l = Object.entries(a.class20s).filter(([k]) => !pref || +k.slice(0, 2) === pref);
  const en = (t) => (t || '').toLowerCase().replace(/[ōô]/g, 'o').replace(/[ūû]/g, 'u').replace(/[ -]?(city|town|village|ward|shi|machi|cho|mura|son|ku)$/, '');
  const hit = [([, c]) => c.name === city, ([, c]) => c.name.startsWith(city), ([, c]) => city.startsWith(c.name), ([, c]) => en(c.enName) === en(city)].map((t) => l.filter(t)).find((x) => x.length) || [];
  return hit.slice(0, 8).map(([k, c]) => [k, c.name, prefName(+k.slice(0, 2))]);
}

/* 予報 */
const FILE = { '014030': '014100', '460040': '460100' }; // となりの地方と同じファイルに入っている
export async function loadSky(area) {
  return readSky(await get('forecast/data/forecast/' + (FILE[area.office] || area.office) + '.json'), area);
}
export function readSky(j, area) {
  const days = {};
  const day = (t) => { const d = t.slice(0, 10); return (days[d] = days[d] || { date: d, code: '', text: '', pop: null, min: null, max: null }); };
  const val = (x) => (x === '' || x == null || isNaN(+x) ? null : +x);
  const near = j[0], far = j[1];
  const report = near.reportDatetime;
  const [t0, t1, t2] = near.timeSeries;
  const me = (t) => t?.areas.find((x) => x.area.code === area.c10);
  const w = me(t0);
  if (!w) throw new Error('sky');
  t0.timeDefines.forEach((t, i) => { const d = day(t); d.code = w.weatherCodes[i] || ''; d.text = plain(w.weathers?.[i]); });
  const p = me(t1);
  if (p) t1.timeDefines.forEach((t, i) => { const v = val(p.pops?.[i]); const d = day(t); if (v != null) d.pop = Math.max(d.pop ?? 0, v); });
  let spot = '';
  const h = area.spots.map((k) => t2?.areas.find((x) => x.area.code === k)).find(Boolean);
  if (h) {
    spot = h.area.name;
    // 0時のところが朝の最低、9時のところが日中の最高。発表した日の「0時」は最高と同じ値が入るので使わない
    t2.timeDefines.forEach((t, i) => {
      const v = val(h.temps?.[i]);
      const d = day(t);
      if (v == null) return;
      if (t.slice(11, 13) !== '00') d.max = v;
      else if (d.date !== report.slice(0, 10)) d.min = v;
    });
  }
  let weekSpot = '';
  const [s0, s1] = far?.timeSeries || [];
  const hit = area.weeks.find(([k]) => s0?.areas.some((x) => x.area.code === k));
  if (hit) {
    const a = s0.areas.find((x) => x.area.code === hit[0]);
    const m = s1?.areas.find((x) => x.area.code === hit[1]);
    weekSpot = m?.area.name || '';
    s0.timeDefines.forEach((t, i) => {
      const d = day(t);
      if (!d.code) d.code = a.weatherCodes?.[i] || '';
      if (d.pop == null) d.pop = val(a.pops?.[i]);
      const lo = val(m?.tempsMin?.[i]), hi = val(m?.tempsMax?.[i]);
      if (d.min == null && d.max == null && hi != null) Object.assign(d, { min: lo, max: hi, far: true });
    });
  }
  return { code: area.code, at: report, spot, weekSpot, days: Object.values(days).filter((d) => d.code).sort((x, y) => (x.date < y.date ? -1 : 1)) };
}
export const skyOn = (sky, d) => sky?.days.find((x) => x.date === d) || null;

/* 子どものイベントをさがすページ */
export const AGES = [['a', '0〜2歳', [1, 2, 3]], ['b', '3〜6歳', [4, 5, 6, 7]], ['c', '小学生', [8, 9, 10, 11, 12, 13]]];
const REGION = [1, 7, 14, -1, 18, 24, 30, 35, 39, 47];
const two = (n) => String(n).padStart(2, '0');
const block = (n) => (n === 15 || n === 19 || n === 20 ? 4 : REGION.findIndex((x) => n <= x) + 1);
export const LINKS = {
  iko: (area, ages, weekend) => 'https://iko-yo.net/events?prefecture_ids%5B%5D=' + area.pref + AGES.filter((x) => ages.includes(x[0])).flatMap((x) => x[2]).map((n) => '&target_age_ids%5B%5D=' + n).join('') + (weekend ? '&term=7' : ''),
  rain: (area) => 'https://iko-yo.net/facilities?prefecture_ids%5B%5D=' + area.pref + '&tags%5B%5D=' + encodeURIComponent('雨の日でもOK'),
  walker: (area) => 'https://www.walkerplus.com/event_list/weekend/ar' + two(block(area.pref)) + two(area.pref) + '/',
  city: (area, month) => 'https://www.google.com/search?q=' + encodeURIComponent(area.name + ' 子ども イベント ' + month + '月'),
  jma: (area) => 'https://www.jma.go.jp/bosai/forecast/#area_type=class20s&area_code=' + area.code,
  warn: (area) => 'https://www.jma.go.jp/bosai/warning/#area_type=class20s&area_code=' + area.code + '&lang=ja',
};
