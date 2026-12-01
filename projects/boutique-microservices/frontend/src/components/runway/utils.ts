import { useCallback, useEffect, useRef, useState } from 'react';

/** Shows a transient confirmation (e.g. "Added") for `ms`, cleaning up its timer on unmount. */
export const useFlash = <T,>(ms = 1800) => {
  const [value, setValue] = useState<T | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const flash = useCallback(
    (next: T) => {
      window.clearTimeout(timer.current);
      setValue(next);
      timer.current = window.setTimeout(() => setValue(null), ms);
    },
    [ms]
  );
  useEffect(() => () => window.clearTimeout(timer.current), []);
  return [value, flash] as const;
};

export { formatPrice } from '../../config/currency';

/** Tracks the user's "reduce motion" OS setting and reacts if it changes. */
export const usePrefersReducedMotion = () => {
  const query = '(prefers-reduced-motion: reduce)';
  const [reduced, setReduced] = useState(
    () => typeof window !== 'undefined' && window.matchMedia(query).matches
  );

  useEffect(() => {
    const mql = window.matchMedia(query);
    const onChange = () => setReduced(mql.matches);
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, []);

  return reduced;
};

/** Closes overlays on Escape. */
export const useEscapeKey = (active: boolean, onEscape: () => void) => {
  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onEscape();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, onEscape]);
};

/** Base reset for plain <button>s (Tailwind preflight is disabled to protect MUI pages). */
// No background here on purpose: a shared `bg-transparent` beats per-button `bg-*`
// classes in Tailwind's output order and made a white-text button invisible.
// Add `bg-transparent` on the individual plain buttons instead.
export const BTN_RESET = 'appearance-none border-0 p-0 m-0 font-sans cursor-pointer';
