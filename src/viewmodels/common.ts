import { useCallback, useEffect, useEffectEvent, useState } from 'react';
import { AppState } from 'react-native';
import { create } from 'zustand';
import { toDateKey } from '@/core/time';
import { FALLBACK_LOCATION } from '@/services/location';
import { useSettings, type SavedLocation } from '@/stores/settingsStore';

/** Bumped after any write so observing view models re-query (the app's LiveData equivalent). */
export const useDataVersion = create<{ version: number; bump: () => void }>((set) => ({
  version: 0,
  bump: () => set((s) => ({ version: s.version + 1 })),
}));

export const bumpData = () => useDataVersion.getState().bump();

/** Re-renders every `intervalMs`, aligned to the wall clock, and immediately when the app resumes. */
export function useNow(intervalMs = 1000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      setNow(new Date());
      timer = setTimeout(tick, intervalMs - (Date.now() % intervalMs) + 5);
    };
    timer = setTimeout(tick, intervalMs - (Date.now() % intervalMs) + 5);
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') setNow(new Date());
    });
    return () => {
      clearTimeout(timer);
      sub.remove();
    };
  }, [intervalMs]);
  return now;
}

export function useLocation(): { location: SavedLocation; isSet: boolean } {
  const location = useSettings((s) => s.location);
  return { location: location ?? FALLBACK_LOCATION, isSet: !!location };
}

/** Today's date key in the selected location's time zone (updates at local midnight). */
export function useToday(): string {
  const { location } = useLocation();
  const now = useNow(60_000);
  return toDateKey(now, location.timeZone);
}

export interface AsyncState<T> {
  data: T | undefined;
  loading: boolean;
  error: Error | null;
  reload: () => void;
}

function sameDeps(a: readonly unknown[], b: readonly unknown[]): boolean {
  return a.length === b.length && a.every((v, i) => Object.is(v, b[i]));
}

/**
 * Runs an async loader whenever deps or the global data version change (ViewModel → View binding).
 * `loading` is derived: true until a result for the current deps has settled.
 */
export function useAsync<T>(loader: () => Promise<T>, deps: unknown[]): AsyncState<T> {
  const version = useDataVersion((s) => s.version);
  const [nonce, setNonce] = useState(0);
  const allDeps = [...deps, version, nonce];
  const [state, setState] = useState<{ data: T | undefined; error: Error | null; settled: unknown[] | null }>({
    data: undefined,
    error: null,
    settled: null,
  });
  const run = useEffectEvent(() => loader());
  useEffect(() => {
    let alive = true;
    const snapshot = allDeps;
    run()
      .then((data) => {
        if (alive) setState({ data, error: null, settled: snapshot });
      })
      .catch((error: unknown) => {
        if (alive) setState((s) => ({ data: s.data, error: error instanceof Error ? error : new Error(String(error)), settled: snapshot }));
      });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, allDeps);
  const reload = useCallback(() => setNonce((n) => n + 1), []);
  const loading = !state.settled || !sameDeps(state.settled, allDeps);
  return { data: state.data, error: state.error, loading, reload };
}
