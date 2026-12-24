import React from 'react';
import { SvgXml } from 'react-native-svg';

export const COL = { k1: '#4db5ff', k2: '#ff7a63', k3: '#3cc6b0', k4: '#b79bff' };
const eyes = '<circle cx="38" cy="53" r="4.5" fill="#2b2205"/><circle cx="62" cy="53" r="4.5" fill="#2b2205"/><path d="M42 66q8 8 16 0" fill="none" stroke="#2b2205" stroke-width="3.5" stroke-linecap="round"/>';
export const FACES = {
bear:['くま','<circle cx="27" cy="32" r="12" fill="#8a552c"/><circle cx="73" cy="32" r="12" fill="#8a552c"/><circle cx="50" cy="54" r="32" fill="#a96b3b"/><ellipse cx="50" cy="66" rx="15" ry="11" fill="#f3d9b8"/>'+eyes],
rabbit:['うさぎ','<ellipse cx="37" cy="24" rx="8" ry="21" fill="#fff"/><ellipse cx="63" cy="24" rx="8" ry="21" fill="#fff"/><ellipse cx="37" cy="26" rx="3.5" ry="14" fill="#ffb3bf"/><ellipse cx="63" cy="26" rx="3.5" ry="14" fill="#ffb3bf"/><circle cx="50" cy="58" r="29" fill="#fff"/><circle cx="31" cy="64" r="5" fill="#ffb3bf"/><circle cx="69" cy="64" r="5" fill="#ffb3bf"/>'+eyes],
cat:['ねこ','<path d="M22 46L25 16l22 14zM78 46L75 16 53 30z" fill="#6b6470"/><circle cx="50" cy="55" r="31" fill="#8c8492"/><path d="M12 58l16 3M12 68l16-1M88 58l-16 3M88 68l-16-1" stroke="#fff" stroke-width="2.5"/>'+eyes],
chick:['ひよこ','<path d="M50 24q-6-12 2-15 0 7 7 8z" fill="#e88a00"/><circle cx="50" cy="55" r="32" fill="#ffd94a"/><circle cx="38" cy="50" r="4.5" fill="#2b2205"/><circle cx="62" cy="50" r="4.5" fill="#2b2205"/><path d="M41 60h18l-9 11z" fill="#e8730c"/>'],
fire:['しょうぼうしゃ','<path d="M14 40h48v30H14z" fill="#e0301e"/><path d="M62 46h14l10 14v10H62z" fill="#c02415"/><path d="M66 50h9l6 9H66z" fill="#d8f1ff"/><path d="M14 58h72v4H14z" fill="#fff"/><path d="M12 34l48-9M13 40l48-9M22 32v6M34 30v6M46 28v6" stroke="#f4f4f4" stroke-width="3"/><circle cx="68" cy="42" r="4" fill="#2a7bff"/><circle cx="30" cy="72" r="8.5" fill="#2b2205"/><circle cx="72" cy="72" r="8.5" fill="#2b2205"/><circle cx="30" cy="72" r="3.5" fill="#ddd"/><circle cx="72" cy="72" r="3.5" fill="#ddd"/>'],
digger:['ショベルカー','<path d="M52 44L34 24 20 44" fill="none" stroke="#d98a00" stroke-width="8" stroke-linejoin="round"/><path d="M10 44h20l-4 16H16z" fill="#5b5344"/><path d="M42 42h40v22H42z" fill="#ffb300"/><path d="M52 28h22v22H52z" fill="#ffc93d"/><path d="M56 32h14v12H56z" fill="#d8f1ff"/><rect x="36" y="64" width="50" height="16" rx="8" fill="#2b2205"/><circle cx="46" cy="72" r="4" fill="#aaa"/><circle cx="61" cy="72" r="4" fill="#aaa"/><circle cx="76" cy="72" r="4" fill="#aaa"/>'],
};
export function Face({ kid, size }) {
  const xml = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="${COL[kid.id] || COL.k1}"/>${(FACES[kid.face] || FACES.bear)[1]}</svg>`;
  return <SvgXml xml={xml} width={size} height={size} accessible={false} />;
}
const LINE = {
  today: '<circle cx="12" cy="12" r="4.5"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.4M17.6 17.6L19 19M19 5l-1.4 1.4M6.4 17.6L5 19"/>',
  plan: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 2v5M16 2v5"/>',
  set: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2.3"/><circle cx="8" cy="17" r="2.3"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
};
export function Icon({ name, size = 24, color, width = 2 }) {
  return <SvgXml width={size} height={size} accessible={false} xml={`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round">${LINE[name]}</svg>`} />;
}
