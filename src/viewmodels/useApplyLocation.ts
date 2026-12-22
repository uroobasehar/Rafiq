import { recommendedForCountry } from '@/core/prayer';
import { useSettings, type SavedLocation, type SettingsState } from '@/stores/settingsStore';

/** Saves a location and, for a first location or a new country, adopts the locally customary method. */
export function useApplyLocation() {
  const set = useSettings((s) => s.set);
  const prayer = useSettings((s) => s.prayer);
  const location = useSettings((s) => s.location);
  return (loc: SavedLocation, adoptMethod = !location) => {
    const patch: Partial<SettingsState> = { location: loc };
    if (adoptMethod || (location && location.iso2 !== loc.iso2)) {
      const rec = recommendedForCountry(loc.iso2);
      patch.prayer = { ...prayer, method: rec.method, madhab: rec.madhab };
    }
    set(patch);
  };
}
