#!/usr/bin/env node
/**
 * Builds src/data/content/cities.json — a compact offline world-city list used for manual city search
 * and for privacy-friendly offline reverse geocoding (nearest city to a GPS fix, no network call).
 * Source: `city-timezones` (MIT), derived from Natural Earth populated places (public domain).
 * Row format: [name, country, iso2, province, lat, lng, timezone, population]
 */
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { cityMapping } = require('city-timezones');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const seen = new Set();
const rows = [];
for (const c of cityMapping) {
  if (!c.timezone || !Number.isFinite(c.lat) || !Number.isFinite(c.lng)) continue;
  const name = (c.city || c.city_ascii).trim();
  const key = `${name}|${c.iso2}|${c.province}`;
  if (seen.has(key)) continue;
  seen.add(key);
  rows.push([
    name,
    c.country,
    c.iso2,
    c.province || '',
    Math.round(c.lat * 1e4) / 1e4,
    Math.round(c.lng * 1e4) / 1e4,
    c.timezone,
    Math.round(c.pop || 0),
  ]);
}
rows.sort((a, b) => b[7] - a[7]);
writeFileSync(path.join(root, 'src', 'data', 'content', 'cities.json'), JSON.stringify(rows));
console.log(`cities.json: ${rows.length} cities`);
