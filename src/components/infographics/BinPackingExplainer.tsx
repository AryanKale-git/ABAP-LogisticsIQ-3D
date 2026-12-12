import { AnimatePresence, motion, useInView } from 'framer-motion';
import { Pause, Play, RotateCcw, StepForward } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { packExtremePoints2d, type Rect } from '@/engine/learn/extremePoints2d';
import { useReducedMotion } from '@/hooks/useReducedMotion';

const W = 12;
const H = 6;
const S = 44; // px per unit
const PAD = 14;
const ITEMS: Rect[] = [
  { w: 4, h: 3 },
  { w: 3, h: 2 },
  { w: 3, h: 3 },
  { w: 2, h: 2 },
  { w: 4, h: 2 },
  { w: 2, h: 3 },
  { w: 3, h: 1 },
  { w: 2, h: 2 },
];
// Muted carton tones; the box being placed is drawn in the accent colour.
const TONES = ['#c49a6c', '#b88a58', '#d2ad80', '#a97c4f'];

const px = (x: number) => PAD + x * S;
const py = (y: number) => PAD + (H - y) * S;

/** Side view of a container: corners ("extreme points") appear, a box drops into the lowest one, new corners spawn. */
export function BinPackingExplainer() {
  const steps = useMemo(() => packExtremePoints2d(W, H, ITEMS), []);
  const reduced = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { amount: 0.4 });
  const [step, setStep] = useState(reduced ? steps.length : 0);
  const [playing, setPlaying] = useState(!reduced);

  useEffect(() => {
    if (!playing || !inView || step >= steps.length) return;
    const t = setTimeout(() => setStep((s) => s + 1), step === 0 ? 900 : 1600);
    return () => clearTimeout(t);
  }, [playing, inView, step, steps.length]);

  const placed = steps.slice(0, step).flatMap((s, i) => (s.placed ? [{ ...s.placed, i }] : []));
  const next = steps[step];
  const last = steps[step - 1];
  const points = next ? next.pointsBefore : [];
  const done = step >= steps.length;

  let caption: string;
  if (step === 0) caption = 'The container is empty. There is one free corner, the front-bottom corner at the floor.';
  else if (!last?.placed) caption = `Box ${step} did not fit anywhere, so it would go on another truck.`;
  else
    caption = `Box ${step} (${last.placed.w} × ${last.placed.h}) goes into the lowest, front-most free corner it fits. Two new corners appear: one to its right and one on its top.`;
  if (done) caption = `All ${placed.length} boxes are in. Filled ${Math.round((100 * placed.reduce((a, b) => a + b.w * b.h, 0)) / (W * H))}% of the side area. The real packer does the same in 3D, trying many box orders and rotations.`;

  return (
    <div ref={ref} className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_260px]">
      <svg
        viewBox={`0 0 ${W * S + PAD * 2} ${H * S + PAD * 2}`}
        className="w-full"
        role="img"
        aria-label={`Bin packing animation, step ${step} of ${steps.length}. ${caption}`}
      >
        {/* Container walls (front wall on the left) */}
        <rect x={px(0)} y={py(H)} width={W * S} height={H * S} className="fill-muted/40 stroke-muted-foreground" strokeWidth={2} rx={4} />
        {Array.from({ length: W - 1 }, (_, i) => (
          <line key={`gx${i}`} x1={px(i + 1)} x2={px(i + 1)} y1={py(H)} y2={py(0)} className="stroke-border" strokeWidth={1} />
        ))}
        {Array.from({ length: H - 1 }, (_, i) => (
          <line key={`gy${i}`} x1={px(0)} x2={px(W)} y1={py(i + 1)} y2={py(i + 1)} className="stroke-border" strokeWidth={1} />
        ))}
        <AnimatePresence>
          {placed.map((b) => (
            <motion.g
              key={b.i}
              initial={reduced ? false : { y: -(py(b.y + b.h) - PAD + 20), opacity: 0.4 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 160, damping: 18 }}
            >
              <rect
                x={px(b.x) + 2}
                y={py(b.y + b.h) + 2}
                width={b.w * S - 4}
                height={b.h * S - 4}
                rx={4}
                fill={b.i === step - 1 ? 'var(--primary)' : TONES[b.i % TONES.length]}
                stroke="rgba(0,0,0,0.25)"
              />
              <text
                x={px(b.x + b.w / 2)}
                y={py(b.y + b.h / 2) + 5}
                textAnchor="middle"
                className="text-sm font-semibold"
                fill={b.i === step - 1 ? 'var(--primary-foreground)' : '#2a1d10'}
              >
                {b.i + 1}
              </text>
            </motion.g>
          ))}
        </AnimatePresence>
        {/* Free corners (extreme points) waiting for the next box */}
        {points.map(([x, y]) => {
          const chosen = next?.chosen && next.chosen[0] === x && next.chosen[1] === y;
          return (
            <motion.circle
              key={`${x}-${y}-${step}`}
              cx={px(x)}
              cy={py(y)}
              r={chosen ? 8 : 6}
              initial={reduced ? false : { scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: 0.35 }}
              className={chosen ? 'fill-primary stroke-background' : 'fill-background stroke-primary'}
              strokeWidth={3}
            />
          );
        })}
        <text x={px(0) + 6} y={py(H) + 16} className="fill-muted-foreground text-[11px]">
          front wall (cab side)
        </text>
      </svg>

      <div className="flex flex-col gap-3">
        <p className="min-h-[7.5rem] text-sm leading-relaxed" aria-live="polite">
          {caption}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={() => setPlaying((p) => !p)} disabled={done} aria-label={playing ? 'Pause' : 'Play'}>
            {playing ? <Pause className="size-4" /> : <Play className="size-4" />}
          </Button>
          <Button size="sm" variant="outline" onClick={() => setStep((s) => Math.min(steps.length, s + 1))} disabled={done} aria-label="Next box">
            <StepForward className="size-4" />
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setStep(0);
              setPlaying(true);
            }}
            aria-label="Start again"
          >
            <RotateCcw className="size-4" />
          </Button>
          <span className="self-center text-xs text-muted-foreground tabular">
            {Math.min(step, steps.length)} / {steps.length}
          </span>
        </div>
        <div className="flex flex-col gap-1.5 text-xs text-muted-foreground">
          <span className="flex items-center gap-2">
            <svg width="14" height="14" aria-hidden="true">
              <circle cx="7" cy="7" r="5" className="fill-background stroke-primary" strokeWidth={2.5} />
            </svg>
            Free corner (extreme point)
          </span>
          <span className="flex items-center gap-2">
            <svg width="14" height="14" aria-hidden="true">
              <circle cx="7" cy="7" r="6" className="fill-primary" />
            </svg>
            Corner the next box will use
          </span>
        </div>
      </div>
    </div>
  );
}
