import { clock, md } from './dates';

/* 家族のスマホから届いた変更を、短い言葉にする */
const DO = { send: '送り', pick: 'お迎え' };
export function news(old, doc, got, s) {
  const kid = (id) => s.kids.find((k) => k.id === id)?.name || '';
  const l = [];
  const say = (rank, who, text) => { if (!l.some((x) => x.text === text)) l.push({ rank, who, text }); };
  for (const k of got) {
    const [w, id] = k.split('/');
    const now = doc[k], was = old[k]?.[1] ?? null;
    if (!now) continue;
    const v = now[1], who = now[2];
    if ((w === 'log' || w === 'care') && !old['sick/' + id]) continue; // はじめて届いた体調不良は、まとめて1件
    if (w === 'sick') {
      if (v && !was) say(0, who, kid(v.kid) + (v.from === 'call' ? 'のことで、園から電話がありました' : 'の体調不良を入れました'));
      else if (v?.back && v.back !== was?.back) say(2, who, kid(v.kid) + 'は' + md(v.back) + 'から園に行くことにしました');
    } else if (w === 'asks') {
      if (!v) continue;
      const [key, a] = v, what = md(key) + 'の' + DO[key.slice(11)];
      const st = was?.[1]?.st;
      if (a.st !== 'ask' && a.st !== st && s.people.some((p) => p.id === a.to)) say(1, who, what + 'は「' + (a.st === 'ok' ? 'できます' : 'むずかしい') + '」と返事しました');
      else if (!was) say(1, who, what + (a.time ? '（' + clock(a.time) + '）' : '') + 'のお願いを入れました');
    } else if (w === 'care') { if (v) say(2, who, md(v[1]) + 'に家で見る人を決めました'); }
    else if (w === 'log') { if (v) say(2, who, v[1].c ? '体温（' + v[1].c.toFixed(1) + '℃）を記録しました' : '体調を記録しました'); }
    else if (w === 'duty') { if (v) say(3, who, md(v[0]) + 'の' + DO[v[1]] + 'の担当を変えました'); }
    else if (w === 'events') say(3, who, '予定「' + (v || was)?.name + '」を' + (!v ? '消しました' : was ? 'なおしました' : '入れました'));
    else if (w === 'bag') say(4, who, '持ち物「' + (v || was)?.name + '」を' + (!v ? '消しました' : was ? 'なおしました' : '入れました'));
    else if (w === 'media') { if (v && !was && !v.end) say(4, who, 'テレビ・タブレットの時間をはかり始めました'); }
    else if (w === 'rota') say(4, who, 'いつもの送り迎えを変えました');
    else if (w === 'turns') say(5, who, '順番を変えました');
    else if (w === 'kids' || w === 'people') say(5, who, '名前とマークを変えました');
  }
  if (!l.length) return '';
  l.sort((a, b) => a.rank - b.rank);
  const by = s.people.find((p) => p.id === l[0].who)?.name;
  return (by && l[0].who !== s.me ? by + 'が、' : '') + l[0].text + (l.length > 1 ? '（ほか ' + (l.length - 1) + '件）' : '');
}
