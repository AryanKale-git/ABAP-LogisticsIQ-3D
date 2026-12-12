import { useCallback, useEffect, useState } from 'react';

export const SPEEDS = [0.5, 1, 2, 4] as const;
export type Speed = (typeof SPEEDS)[number];

/** Base time per box at 1× speed (ms). */
const STEP_MS = 420;

/**
 * Load-sequence player state: current step (0 = empty, total = fully loaded), play/pause, speed.
 * Resets whenever `resetKey` changes (a new plan): to fully loaded, so the plan is visible at once.
 */
export function useLoadPlayer(total: number, resetKey: unknown, reducedMotion: boolean) {
  const [step, setStep] = useState(total);
  const [playingRaw, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<Speed>(reducedMotion ? 4 : 2);
  const [seenKey, setSeenKey] = useState(resetKey);

  // Reset during render when a new plan arrives (React's recommended alternative to an effect).
  if (seenKey !== resetKey) {
    setSeenKey(resetKey);
    setStep(total);
    setPlaying(false);
  }

  const playing = playingRaw && step < total;

  useEffect(() => {
    if (!playing) return;
    const id = window.setTimeout(() => setStep((s) => Math.min(total, s + 1)), STEP_MS / speed);
    return () => window.clearTimeout(id);
  }, [playing, step, total, speed]);

  const play = useCallback(() => {
    setStep((s) => (s >= total ? 0 : s));
    setPlaying(true);
  }, [total]);
  const pause = useCallback(() => setPlaying(false), []);
  const next = useCallback(() => {
    setPlaying(false);
    setStep((s) => Math.min(total, s + 1));
  }, [total]);
  const prev = useCallback(() => {
    setPlaying(false);
    setStep((s) => Math.max(0, s - 1));
  }, []);
  const toEnd = useCallback(() => {
    setPlaying(false);
    setStep(total);
  }, [total]);
  const toStart = useCallback(() => {
    setPlaying(false);
    setStep(0);
  }, []);
  const seek = useCallback(
    (s: number) => {
      setPlaying(false);
      setStep(Math.max(0, Math.min(total, s)));
    },
    [total],
  );

  return {
    step,
    setStep: seek,
    playing,
    play,
    pause,
    next,
    prev,
    toEnd,
    toStart,
    speed,
    setSpeed,
    total,
    stepMs: STEP_MS / speed,
  };
}
