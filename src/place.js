import * as Location from 'expo-location';

const wait = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('time')), ms))]);

// 今いる市区町村を調べる。場所の数字（緯度・経度）は残さない
export async function whereAmI(askFirst) {
  const p = askFirst ? await Location.requestForegroundPermissionsAsync() : await Location.getForegroundPermissionsAsync();
  if (!p.granted) return { no: true };
  const last = await Location.getLastKnownPositionAsync({ maxAge: 18e5, requiredAccuracy: 5000 }).catch(() => null);
  const at = last || (await wait(Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low }), 20000));
  const [a] = await wait(Location.reverseGeocodeAsync({ latitude: at.coords.latitude, longitude: at.coords.longitude }), 15000);
  return a || {};
}
