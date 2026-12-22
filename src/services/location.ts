import * as Location from 'expo-location';
import { deviceTimeZone } from '@/core/time';
import type { SavedLocation } from '@/stores/settingsStore';

type CityRow = [name: string, country: string, iso2: string, province: string, lat: number, lng: number, tz: string, pop: number];

let cities: CityRow[] | null = null;
function loadCities(): CityRow[] {
  if (!cities) {
    // Loaded lazily: ~7,000 cities used offline for search and reverse geocoding.
    cities = require('@/data/content/cities.json') as CityRow[];
  }
  return cities;
}

export interface City {
  name: string;
  country: string;
  iso2: string;
  province: string;
  latitude: number;
  longitude: number;
  timeZone: string;
  population: number;
}

const toCity = (r: CityRow): City => ({
  name: r[0],
  country: r[1],
  iso2: r[2],
  province: r[3],
  latitude: r[4],
  longitude: r[5],
  timeZone: r[6],
  population: r[7],
});

const fold = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

export function searchCities(query: string, limit = 40): City[] {
  const q = fold(query);
  if (q.length < 2) return loadCities().slice(0, limit).map(toCity);
  const starts: CityRow[] = [];
  const contains: CityRow[] = [];
  for (const r of loadCities()) {
    const name = fold(r[0]);
    const hay = `${name} ${fold(r[1])} ${fold(r[3])}`;
    if (name.startsWith(q)) starts.push(r);
    else if (hay.includes(q)) contains.push(r);
    if (starts.length >= limit) break;
  }
  return [...starts, ...contains].slice(0, limit).map(toCity);
}

export function nearestCity(latitude: number, longitude: number): City | null {
  let best: CityRow | null = null;
  let bestD = Infinity;
  const cosLat = Math.cos((latitude * Math.PI) / 180);
  for (const r of loadCities()) {
    const dLat = r[4] - latitude;
    const dLng = (r[5] - longitude) * cosLat;
    const d = dLat * dLat + dLng * dLng;
    if (d < bestD) {
      bestD = d;
      best = r;
    }
  }
  return best ? toCity(best) : null;
}

export class LocationError extends Error {
  constructor(public code: 'denied' | 'unavailable' | 'timeout') {
    super(code);
  }
}

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const id = setTimeout(() => reject(new LocationError('timeout')), ms);
    p.then(
      (v) => {
        clearTimeout(id);
        resolve(v);
      },
      (e) => {
        clearTimeout(id);
        reject(e);
      },
    );
  });
}

export async function hasLocationPermission() {
  const p = await Location.getForegroundPermissionsAsync();
  return p.granted;
}

/**
 * Reads the device position (foreground only) and resolves a city name offline.
 * No coordinates are sent anywhere.
 */
export async function detectLocation(): Promise<SavedLocation> {
  const perm = await Location.requestForegroundPermissionsAsync();
  if (!perm.granted) throw new LocationError('denied');
  const enabled = await Location.hasServicesEnabledAsync().catch(() => true);
  if (!enabled) throw new LocationError('unavailable');
  let pos = await Location.getLastKnownPositionAsync({ maxAge: 15 * 60 * 1000, requiredAccuracy: 5000 }).catch(() => null);
  if (!pos) {
    pos = await withTimeout(Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }), 20000);
  }
  const { latitude, longitude } = pos.coords;
  const city = nearestCity(latitude, longitude);
  return {
    mode: 'gps',
    latitude,
    longitude,
    city: city?.name ?? `${latitude.toFixed(3)}, ${longitude.toFixed(3)}`,
    country: city?.country ?? '',
    iso2: city?.iso2 ?? '',
    timeZone: deviceTimeZone(),
    updatedAt: Date.now(),
  };
}

export function cityToLocation(c: City): SavedLocation {
  return {
    mode: 'manual',
    latitude: c.latitude,
    longitude: c.longitude,
    city: c.name,
    country: c.country,
    iso2: c.iso2,
    timeZone: c.timeZone,
    updatedAt: Date.now(),
  };
}

export const FALLBACK_LOCATION: SavedLocation = {
  mode: 'manual',
  latitude: 21.4225,
  longitude: 39.8262,
  city: 'Makkah',
  country: 'Saudi Arabia',
  iso2: 'SA',
  timeZone: 'Asia/Riyadh',
  updatedAt: 0,
};
