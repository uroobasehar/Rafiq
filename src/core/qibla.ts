import { Coordinates, Qibla } from 'adhan';

export const KAABA = { latitude: 21.422487, longitude: 39.826206 };

/** Great-circle bearing from true north to the Kaaba, in degrees 0..360. */
export function qiblaBearing(latitude: number, longitude: number): number {
  return normalizeDegrees(Qibla(new Coordinates(latitude, longitude)));
}

/** Distance in kilometres (haversine). */
export function distanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371.0088;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}

export function distanceToKaabaKm(latitude: number, longitude: number) {
  return distanceKm(latitude, longitude, KAABA.latitude, KAABA.longitude);
}

export function normalizeDegrees(d: number) {
  return ((d % 360) + 360) % 360;
}

/** Signed smallest difference a - b in degrees (-180..180). */
export function angleDelta(a: number, b: number) {
  const d = normalizeDegrees(a - b);
  return d > 180 ? d - 360 : d;
}

/** Exponential smoothing on a circle (avoids the 359°→0° jump). */
export function smoothHeading(prev: number | null, next: number, factor = 0.25) {
  if (prev === null) return normalizeDegrees(next);
  return normalizeDegrees(prev + angleDelta(next, prev) * factor);
}

const COMPASS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
export function compassPoint(deg: number) {
  return COMPASS[Math.round(normalizeDegrees(deg) / 45) % 8];
}
