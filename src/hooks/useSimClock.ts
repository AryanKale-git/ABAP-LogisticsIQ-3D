import { useEffect, useState } from 'react';

const TICK_MS = 200;

/**
 * Simulated clock in minutes, advancing `speed` simulated minutes per real second while playing.
 * Restarts from 0 when `resetKey` changes; under reduced motion it jumps to the end instead.
 */
export function useSimClock(durationMin: number, resetKey: unknown, reducedMotion: boolean) {
  const [now, setNow] = useState(reducedMotion ? durationMin : 0);
  const [playing, setPlaying] = useState(!reducedMotion);
  const [speed, setSpeed] = useState(30);
  const [seen, setSeen] = useState(resetKey);

  if (seen !== resetKey) {
    setSeen(resetKey);
    setNow(reducedMotion ? durationMin : 0);
    setPlaying(!reducedMotion);
  }

  const running = playing && now < durationMin;
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(
      () => setNow((n) => Math.min(durationMin, n + (speed * TICK_MS) / 1000)),
      TICK_MS,
    );
    return () => window.clearInterval(id);
  }, [running, speed, durationMin]);

  return {
    now: Math.floor(now),
    playing: running,
    play: () => {
      if (now >= durationMin) setNow(0);
      setPlaying(true);
    },
    pause: () => setPlaying(false),
    seek: (m: number) => {
      setPlaying(false);
      setNow(Math.max(0, Math.min(durationMin, m)));
    },
    speed,
    setSpeed,
  };
}

/** Trip clock label: trips start at 06:00. */
export function clockLabel(min: number, startHour = 6): string {
  const total = startHour * 60 + Math.round(min);
  const day = Math.floor(total / 1440);
  const h = Math.floor((total % 1440) / 60);
  const m = total % 60;
  return `${day ? `D+${day} ` : ''}${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}
