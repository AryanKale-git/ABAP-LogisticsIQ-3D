import { motion } from 'framer-motion';
import { useState } from 'react';
import { bloodComponents, tempClasses, tempClassNote } from '@/data';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { formatTempRange } from '@/lib/format';
import { cn } from '@/lib/utils';

/**
 * Piecewise scale so the crowded 0–25 °C region stays readable next to −196 °C:
 * −200…−30 °C uses the bottom 30% of the tube, −30…+35 °C the top 70%. The break is marked.
 */
const H = 420;
const TOP = 16;
const BOTTOM = H - 16;
const BREAK_C = -30;
const BREAK_AT = 0.3;
function yOf(c: number): number {
  const f =
    c <= BREAK_C
      ? (BREAK_AT * (Math.max(c, -200) + 200)) / (BREAK_C + 200)
      : BREAK_AT + ((1 - BREAK_AT) * (Math.min(c, 35) - BREAK_C)) / (35 - BREAK_C);
  return BOTTOM - f * (BOTTOM - TOP);
}

const TICKS = [35, 25, 15, 8, 2, -10, -18, -30, -60, -90, -150, -196];
const ladder = tempClasses.filter((t) => t.id !== 'AMBIENT').sort((a, b) => b.maxC - a.maxC);

/** Animated thermometer with every temperature class as a band; pick a rung to fill the tube. */
export function TempLadder() {
  const reduced = useReducedMotion();
  const [sel, setSel] = useState(ladder.find((t) => t.id === 'REFRIGERATED')!.id);
  const cls = ladder.find((t) => t.id === sel)!;
  const mercuryTop = yOf(cls.maxC);
  const minus = (n: number) => (n < 0 ? `−${Math.abs(n)}` : String(n));

  return (
    <div className="grid gap-4 md:grid-cols-[150px_1fr]">
      <svg
        viewBox={`0 0 150 ${H + 40}`}
        className="mx-auto h-[460px] w-[150px]"
        role="img"
        aria-label={`Thermometer showing ${cls.label}: ${formatTempRange(cls.minC, cls.maxC)}`}
      >
        {/* tube */}
        <rect
          x={52}
          y={TOP - 8}
          width={26}
          height={BOTTOM - TOP + 16}
          rx={13}
          className="fill-muted stroke-border"
        />
        {/* class bands */}
        {ladder.map((t) => (
          <rect
            key={t.id}
            x={56}
            y={yOf(t.maxC)}
            width={18}
            height={Math.max(2, yOf(t.minC) - yOf(t.maxC))}
            fill={t.colorHex}
            opacity={t.id === sel ? 0.95 : 0.25}
          />
        ))}
        {/* mercury */}
        <motion.rect
          x={61}
          width={8}
          rx={4}
          className="fill-primary"
          initial={false}
          animate={{ y: mercuryTop, height: BOTTOM + 24 - mercuryTop }}
          transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 90, damping: 18 }}
        />
        <circle cx={65} cy={BOTTOM + 26} r={16} className="fill-primary" />
        {/* scale break */}
        <g className="stroke-muted-foreground" strokeWidth={1}>
          <line x1={44} x2={86} y1={yOf(BREAK_C) + 3} y2={yOf(BREAK_C) - 3} />
          <line x1={44} x2={86} y1={yOf(BREAK_C) + 7} y2={yOf(BREAK_C) + 1} />
        </g>
        {TICKS.map((c) => (
          <g key={c}>
            <line x1={80} x2={88} y1={yOf(c)} y2={yOf(c)} className="stroke-muted-foreground" />
            <text x={92} y={yOf(c) + 3.5} className="fill-muted-foreground text-[10px] tabular-nums">
              {minus(c)} °C
            </text>
          </g>
        ))}
        <text x={4} y={yOf(BREAK_C) + 18} className="fill-muted-foreground text-[8px]">
          scale
        </text>
        <text x={4} y={yOf(BREAK_C) + 27} className="fill-muted-foreground text-[8px]">
          compressed
        </text>
      </svg>

      <div className="space-y-1.5">
        <ul role="radiogroup" aria-label="Temperature class" className="space-y-1.5">
          {ladder.map((t) => (
            <li key={t.id} role="none">
              <button
                type="button"
                role="radio"
                aria-checked={t.id === sel}
                onClick={() => setSel(t.id)}
                onMouseEnter={() => setSel(t.id)}
                className={cn(
                  'flex w-full items-center gap-3 rounded-lg border p-2 text-left text-xs transition-colors hover:bg-accent/50',
                  t.id === sel && 'border-primary bg-accent/60',
                )}
              >
                <span
                  className="h-8 w-1.5 shrink-0 rounded-full"
                  style={{ background: t.colorHex }}
                  aria-hidden="true"
                />
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-baseline justify-between gap-x-2">
                    <span className="font-medium">{t.label}</span>
                    <span className="font-semibold tabular">{formatTempRange(t.minC, t.maxC)}</span>
                  </span>
                  <span className="block text-muted-foreground">
                    {t.typicalGoods}
                    {t.excursionMinC !== undefined && t.excursionMaxC !== undefined
                      ? ` · excursions allowed ${formatTempRange(t.excursionMinC, t.excursionMaxC)}`
                      : ''}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
        <div className="rounded-lg border p-2 text-xs">
          <p className="mb-1 font-medium">Blood components</p>
          <ul className="grid gap-1 sm:grid-cols-3">
            {bloodComponents.map((b) => (
              <li key={b.id} className="rounded-md bg-muted/50 p-1.5">
                <span className="block font-medium">{b.label.replace(/^Blood: /, '')}</span>
                <span className="block tabular">{formatTempRange(b.minC, b.maxC)}</span>
                <span className="block text-muted-foreground">{b.note}</span>
              </li>
            ))}
          </ul>
        </div>
        <p className="text-[11px] text-muted-foreground">{tempClassNote}</p>
      </div>
    </div>
  );
}
