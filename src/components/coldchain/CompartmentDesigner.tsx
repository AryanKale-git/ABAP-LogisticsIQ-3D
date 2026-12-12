import { Minus, Plus, RotateCcw, Truck } from 'lucide-react';
import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { tempClasses, vehicles } from '@/data';
import { formatTempRange } from '@/lib/format';
import { useAppStore } from '@/store/useAppStore';
import type { Compartment, TempClassId } from '@/types/domain';

const MIN_LEN = 1.2;
const SNAP = 0.1;
const IDS = ['A', 'B', 'C', 'D'];
const trailer = vehicles.find((v) => v.kind === 'MULTI_TEMP_TRAILER')!;
const L = trailer.innerLengthM;
const W = 760;
const PAD = 20;
const BODY_H = 96;
const xOf = (m: number) => PAD + (m / L) * (W - 2 * PAD);
const round = (m: number) => Math.round(m / SNAP) * SNAP;
const choices = tempClasses.filter((t) =>
  ['AMBIENT', 'COOL', 'REFRIGERATED', 'CHILLED_FOOD', 'FROZEN_PHARMA', 'FROZEN_FOOD', 'CRT'].includes(t.id),
);

/** Rebuild contiguous compartments from bulkhead positions and classes, front to rear. */
function rebuild(cuts: number[], classes: TempClassId[]): Compartment[] {
  const edges = [0, ...cuts, L];
  return classes.map((tc, i) => ({
    id: IDS[i]!,
    fromM: Math.round(edges[i]! * 100) / 100,
    toM: Math.round(edges[i + 1]! * 100) / 100,
    tempClass: tc,
  }));
}

/**
 * Top view of the multi-temp trailer. Drag a bulkhead (or focus it and use the arrow keys) to
 * resize compartments. The load planner packs against this layout.
 */
export function CompartmentDesigner() {
  const compartments = useAppStore((s) => s.coldchain.compartments);
  const setCompartments = useAppStore((s) => s.setCompartments);
  const resetCompartments = useAppStore((s) => s.resetCompartments);
  const setVehicle = useAppStore((s) => s.setVehicle);
  const navigate = useNavigate();
  const svg = useRef<SVGSVGElement>(null);
  const [drag, setDrag] = useState<number | null>(null);

  const cuts = compartments.slice(1).map((c) => c.fromM);
  const classes = compartments.map((c) => c.tempClass);

  const moveCut = (i: number, m: number) => {
    const lo = (i === 0 ? 0 : cuts[i - 1]!) + MIN_LEN;
    const hi = (i === cuts.length - 1 ? L : cuts[i + 1]!) - MIN_LEN;
    const next = cuts.slice();
    next[i] = Math.min(hi, Math.max(lo, round(m)));
    setCompartments(rebuild(next, classes));
  };

  const toMetres = (e: PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * W;
    return ((x - PAD) / (W - 2 * PAD)) * L;
  };

  const onKey = (e: KeyboardEvent, i: number) => {
    const step = e.shiftKey ? 1 : SNAP;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') moveCut(i, cuts[i]! - step);
    else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') moveCut(i, cuts[i]! + step);
    else return;
    e.preventDefault();
  };

  const addCompartment = () => {
    if (compartments.length >= 4) return;
    // Split the longest compartment in half.
    const longest = compartments.reduce((a, b) => (b.toM - b.fromM > a.toM - a.fromM ? b : a));
    if (longest.toM - longest.fromM < 2 * MIN_LEN) return;
    const idx = compartments.indexOf(longest);
    const nextCuts = [...cuts, round((longest.fromM + longest.toM) / 2)].sort((a, b) => a - b);
    const nextClasses = classes.slice();
    nextClasses.splice(idx + 1, 0, longest.tempClass);
    setCompartments(rebuild(nextCuts, nextClasses));
  };
  const removeCompartment = () => {
    if (compartments.length <= 1) return;
    setCompartments(rebuild(cuts.slice(0, -1), classes.slice(0, -1)));
  };

  return (
    <div className="space-y-3">
      <svg
        ref={svg}
        viewBox={`0 0 ${W} ${BODY_H + 56}`}
        className="w-full touch-none select-none"
        role="group"
        aria-label={`Multi-temp trailer, ${L} m, ${compartments.length} compartments`}
        onPointerMove={(e) => drag !== null && moveCut(drag, toMetres(e))}
        onPointerUp={() => setDrag(null)}
        onPointerLeave={() => setDrag(null)}
      >
        {/* cab direction marker */}
        <text x={PAD} y={14} className="fill-muted-foreground text-[11px]">
          ◀ Front (cab, reefer unit)
        </text>
        <text x={W - PAD} y={14} textAnchor="end" className="fill-muted-foreground text-[11px]">
          Rear doors ▶
        </text>
        {compartments.map((c) => {
          const t = tempClasses.find((x) => x.id === c.tempClass);
          const x0 = xOf(c.fromM);
          const x1 = xOf(c.toM);
          return (
            <g key={c.id}>
              <rect
                x={x0}
                y={22}
                width={x1 - x0}
                height={BODY_H}
                fill={t?.colorHex ?? '#94a3b8'}
                opacity={0.22}
              />
              <rect x={x0} y={22} width={x1 - x0} height={5} fill={t?.colorHex ?? '#94a3b8'} />
              <text
                x={(x0 + x1) / 2}
                y={22 + BODY_H / 2 - 4}
                textAnchor="middle"
                className="fill-foreground text-[15px] font-semibold"
              >
                {c.id}
              </text>
              <text
                x={(x0 + x1) / 2}
                y={22 + BODY_H / 2 + 14}
                textAnchor="middle"
                className="fill-muted-foreground text-[11px] tabular-nums"
              >
                {(c.toM - c.fromM).toFixed(1)} m · {t ? formatTempRange(t.minC, t.maxC) : ''}
              </text>
            </g>
          );
        })}
        <rect
          x={PAD}
          y={22}
          width={W - 2 * PAD}
          height={BODY_H}
          fill="none"
          className="stroke-muted-foreground"
          strokeWidth={2}
          rx={4}
        />
        {cuts.map((m, i) => (
          <g
            key={i}
            role="slider"
            tabIndex={0}
            aria-label={`Bulkhead between ${compartments[i]!.id} and ${compartments[i + 1]!.id}`}
            aria-valuemin={0}
            aria-valuemax={L}
            aria-valuenow={m}
            aria-valuetext={`${m.toFixed(1)} m from the front wall`}
            onKeyDown={(e) => onKey(e, i)}
            onPointerDown={(e) => {
              (e.target as Element).setPointerCapture?.(e.pointerId);
              setDrag(i);
            }}
            className="cursor-ew-resize outline-none [&:focus-visible>rect:last-child]:stroke-primary"
          >
            <rect x={xOf(m) - 12} y={16} width={24} height={BODY_H + 12} fill="transparent" />
            <rect
              x={xOf(m) - 3}
              y={18}
              width={6}
              height={BODY_H + 8}
              rx={3}
              className="fill-foreground"
              stroke="transparent"
              strokeWidth={3}
            />
            <text
              x={xOf(m)}
              y={BODY_H + 46}
              textAnchor="middle"
              className="fill-muted-foreground text-[11px] tabular-nums"
            >
              {m.toFixed(1)} m
            </text>
          </g>
        ))}
      </svg>

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {compartments.map((c, i) => (
          <label key={c.id} className="rounded-lg border p-2 text-xs">
            <span className="mb-1 block font-medium">Compartment {c.id}</span>
            <select
              value={c.tempClass}
              onChange={(e) => {
                const next = classes.slice();
                next[i] = e.target.value as TempClassId;
                setCompartments(rebuild(cuts, next));
              }}
              className="h-8 w-full rounded-md border bg-background px-2"
            >
              {choices.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="outline" onClick={addCompartment} disabled={compartments.length >= 4}>
          <Plus /> Add bulkhead
        </Button>
        <Button size="sm" variant="outline" onClick={removeCompartment} disabled={compartments.length <= 1}>
          <Minus /> Remove bulkhead
        </Button>
        <Button size="sm" variant="ghost" onClick={resetCompartments}>
          <RotateCcw /> Reset
        </Button>
        <Button
          size="sm"
          className="ml-auto"
          onClick={() => {
            setVehicle(trailer.id);
            void navigate('/planner');
          }}
        >
          <Truck /> Plan this trailer
        </Button>
      </div>
      <p className="text-[11px] text-muted-foreground">
        Drag a bulkhead, or focus it and use the arrow keys (Shift for 1 m steps). Minimum compartment length{' '}
        {MIN_LEN} m. The load planner keeps each item in a compartment of its temperature class.
      </p>
    </div>
  );
}
