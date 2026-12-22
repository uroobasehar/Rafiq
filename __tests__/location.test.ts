import { cityToLocation, nearestCity, searchCities } from '@/services/location';

describe('offline city search', () => {
  it('finds cities by prefix and ignores accents and case', () => {
    expect(searchCities('karach')[0].name).toBe('Karachi');
    expect(searchCities('MAKKAH').length + searchCities('mecca').length).toBeGreaterThan(0);
    expect(searchCities('sao paulo').some((c) => c.iso2 === 'BR')).toBe(true);
  });

  it('resolves GPS coordinates to the nearest city with its time zone', () => {
    const c = nearestCity(24.86, 67.0);
    expect(c?.name).toBe('Karachi');
    expect(c?.timeZone).toBe('Asia/Karachi');
    const loc = cityToLocation(c!);
    expect(loc.mode).toBe('manual');
    expect(loc.iso2).toBe('PK');
  });
});
