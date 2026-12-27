export const W = ['日', '月', '火', '水', '木', '金', '土'];
const p2 = (n) => String(n).padStart(2, '0');

// 日付はすべて "2026-12-24" の形で持つ（時差や夏時間でずれないように、計算は日数で行う）
export const iso = (d) => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
export const num = (s) => {
  const [y, m, d] = s.split('-').map(Number);
  return Date.UTC(y, m - 1, d) / 864e5;
};
export const add = (s, n) => new Date((num(s) + n) * 864e5).toISOString().slice(0, 10);
export const dow = (s) => new Date(num(s) * 864e5).getUTCDay();
export const today = () => iso(new Date());
export const md = (s) => +s.slice(5, 7) + '/' + +s.slice(8, 10);
export const jp = (s) => +s.slice(5, 7) + '月' + +s.slice(8, 10) + '日（' + W[dow(s)] + '）';
export const hm = (d) => p2(d.getHours()) + ':' + p2(d.getMinutes());
export const at = (s, t) => {
  const [y, m, d] = s.split('-').map(Number);
  const [h, n] = t.split(':').map(Number);
  return new Date(y, m - 1, d, h, n, 0, 0);
};
export const clock = (t) => +t.slice(0, 2) + ':' + t.slice(3, 5);
// 作った順にならぶ番号。同じ瞬間に作ったものも、作った順になる
let seq = 0;
export const uid = () => Date.now().toString(36) + (seq = (seq + 1) % 1296).toString(36).padStart(2, '0') + Math.random().toString(36).slice(2, 6);

// 日本の祝日（いまの法律の決まりから計算）
const HOL = {};
export function hol(d) {
  const y = +d.slice(0, 4);
  if (!HOL[y]) {
    const h = (HOL[y] = {});
    const on = (m, x) => y + '-' + p2(m) + '-' + p2(x);
    const mon = (m, n) => 1 + ((8 - dow(on(m, 1))) % 7) + (n - 1) * 7;
    const eq = (b) => Math.floor(b + 0.242194 * (y - 1980) - Math.floor((y - 1980) / 4));
    for (const [m, x, n] of [
      [1, 1, '元日'], [1, mon(1, 2), '成人の日'], [2, 11, '建国記念の日'], [2, 23, '天皇誕生日'],
      [3, eq(20.8431), '春分の日'], [4, 29, '昭和の日'], [5, 3, '憲法記念日'], [5, 4, 'みどりの日'],
      [5, 5, 'こどもの日'], [7, mon(7, 3), '海の日'], [8, 11, '山の日'], [9, mon(9, 3), '敬老の日'],
      [9, eq(23.2488), '秋分の日'], [10, mon(10, 2), 'スポーツの日'], [11, 3, '文化の日'], [11, 23, '勤労感謝の日'],
    ]) h[on(m, x)] = n;
    const ks = Object.keys(h);
    for (const k of ks) {
      const b = add(k, 1);
      if (!h[b] && ks.includes(add(k, 2))) h[b] = '国民の休日';
    }
    for (const k of ks) {
      if (!dow(k)) {
        let b = add(k, 1);
        while (h[b]) b = add(b, 1);
        h[b] = '振替休日';
      }
    }
  }
  return HOL[y][d] || '';
}

/* 予定がその日にあるか。何日も続くもの、毎週、毎年もここで決める */
export const isOn = (e, d) => {
  if (d < e.date || e.skip?.includes(d)) return false;
  if (e.rep === 'w') return (num(d) - num(e.date)) % 7 === 0 && (!e.until || d <= e.until);
  if (e.rep === 'y') return d.slice(5) === e.date.slice(5) || (e.date.slice(5) === '02-29' && d.slice(5) === '02-28' && add(d, 1).slice(5) === '03-01');
  return d <= (e.end || e.date);
};
