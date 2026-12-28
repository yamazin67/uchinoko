import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { plan } from './model';
import { today } from './dates';
import * as Push from './push';

const real = Platform.OS !== 'web';
if (real) {
  // アプリを開いている間に時間が来たときも、上に出す
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
}
const okay = (p) => p.granted || p.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL;

export async function allow() {
  if (!real) return Push.allow();
  const now = await Notifications.getPermissionsAsync();
  if (okay(now)) return true;
  return okay(await Notifications.requestPermissionsAsync());
}
export async function allowed() {
  return real ? okay(await Notifications.getPermissionsAsync()) : Push.allowed();
}

// 予約を作りなおす。続けて呼ばれたときは、最後の内容だけを使う
let last = null;
let busy = null;
export function book(state, sky) {
  last = { state, sky };
  return (busy ||= run().finally(() => { busy = null; }));
}
async function run() {
  while (last) {
    const { state: s, sky: k } = last;
    last = null;
    if (!real) { await Push.book(plan(s, new Date(), k), today()); continue; }
    await Notifications.cancelAllScheduledNotificationsAsync();
    if (!(await allowed())) continue;
    if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync('default', { name: 'お知らせ', importance: Notifications.AndroidImportance.HIGH });
    for (const x of plan(s, new Date(), k)) {
      if (last) break;
      await Notifications.scheduleNotificationAsync({
        content: { title: x.title, body: x.body, sound: true, data: { d: x.d } },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: x.at, channelId: 'default' },
      });
    }
  }
}
// お知らせを押してひらいたときに、その日を出す
export function onOpen(fn) {
  if (!real) return Push.onOpen(fn);
  const read = (r) => {
    const d = r?.notification?.request?.content?.data?.d;
    if (typeof d === 'string') fn(d);
  };
  // 起動のきっかけが分からないときは、ふつうにひらく
  const forget = () => { try { Notifications.clearLastNotificationResponse(); } catch { /* 何もしない */ } };
  try { read(Notifications.getLastNotificationResponse()); } catch { /* 何もしない */ }
  forget();
  const l = Notifications.addNotificationResponseReceivedListener((r) => { read(r); forget(); });
  return () => l.remove();
}
export async function trial() {
  if (!real) return Push.trial();
  await Notifications.scheduleNotificationAsync({
    content: { title: 'お知らせの練習です', body: 'このように届きます。', sound: true },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 5 },
  });
}
