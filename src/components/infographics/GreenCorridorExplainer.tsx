import { motion, useInView } from 'framer-motion';
import { Ambulance, Building2, HeartPulse, Radio, ShieldCheck, Users, type LucideIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from '@/hooks/useReducedMotion';

// Schematic city route from the donor hospital (left) to the recipient hospital (right).
const ROUTE: [number, number][] = [
  [40, 150],
  [130, 150],
  [190, 90],
  [300, 90],
  [360, 150],
  [470, 150],
  [540, 70],
  [620, 70],
];
const JUNCTIONS = [1, 2, 3, 4, 5, 6]; // indexes into ROUTE
const SECONDS = 9;
const GREEN = '#22c55e';

const STAKEHOLDERS: { name: string; icon: LucideIcon; role: string }[] = [
  { name: 'Donor hospital', icon: Building2, role: 'Retrieves the organ and packs it in a cold box.' },
  { name: 'Organ allocation authority', icon: ShieldCheck, role: 'Matches the organ to a waiting patient and asks for the corridor.' },
  { name: 'Traffic police control room', icon: Radio, role: 'Holds every signal on the route green and posts officers at junctions.' },
  { name: 'Ambulance crew', icon: Ambulance, role: 'Drives the route and reports position live.' },
  { name: 'Recipient hospital', icon: HeartPulse, role: 'Has the surgical team ready the moment the box arrives.' },
  { name: 'The public', icon: Users, role: 'Pulls aside when the siren and escort pass.' },
];

const pathD = ROUTE.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y}`).join(' ');
const segLen = ROUTE.slice(1).map(([x, y], i) => Math.hypot(x - ROUTE[i]![0], y - ROUTE[i]![1]));
const total = segLen.reduce((a, b) => a + b, 0);
/** Fraction of the trip at which each route point is reached. */
const atFrac = ROUTE.map((_, i) => segLen.slice(0, i).reduce((a, b) => a + b, 0) / total);

/** Animated schematic: an ambulance runs the cleared route while junction lights turn green ahead of it. */
export function GreenCorridorExplainer() {
  const reduced = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { amount: 0.4 });
  const [t, setT] = useState(reduced ? 1 : 0);

  useEffect(() => {
    if (reduced || !inView) return;
    let raf = 0;
    const start = performance.now() - t * SECONDS * 1000;
    const tick = (now: number) => {
      const f = ((now - start) / (SECONDS * 1000)) % 1.15; // short pause at the end
      setT(Math.min(1, f));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- restart only when visibility changes
  }, [inView, reduced]);

  // Position of the ambulance along the route.
  let seg = 0;
  while (seg < segLen.length - 1 && atFrac[seg + 1]! < t) seg++;
  const segT = Math.min(1, Math.max(0, (t - atFrac[seg]!) / (segLen[seg]! / total)));
  const [x0, y0] = ROUTE[seg]!;
  const [x1, y1] = ROUTE[seg + 1]!;
  const ax = x0 + (x1 - x0) * segT;
  const ay = y0 + (y1 - y0) * segT;

  return (
    <div ref={ref} className="space-y-5">
      <svg viewBox="0 0 660 200" className="w-full" role="img" aria-label="Schematic green corridor: an ambulance drives from the donor hospital to the recipient hospital while six traffic signals ahead of it are held green.">
        {/* Side streets with normal traffic */}
        {[130, 300, 470].map((x) => (
          <line key={x} x1={x} x2={x} y1={20} y2={190} className="stroke-border" strokeWidth={10} strokeLinecap="round" />
        ))}
        <path d={pathD} fill="none" className="stroke-muted" strokeWidth={14} strokeLinecap="round" strokeLinejoin="round" />
        <motion.path
          d={pathD}
          fill="none"
          stroke={GREEN}
          strokeWidth={5}
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={reduced ? false : { pathLength: 0 }}
          whileInView={{ pathLength: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 1.2 }}
        />
        {JUNCTIONS.map((j) => {
          const [x, y] = ROUTE[j]!;
          // Lights turn green a little before the ambulance arrives, and stay green until it has passed.
          const green = t >= atFrac[j]! - 0.18 && t <= atFrac[j]! + 0.05;
          const passed = t > atFrac[j]! + 0.05;
          return (
            <g key={j}>
              <rect x={x - 7} y={y - 30} width={14} height={22} rx={3} className="fill-foreground/80" />
              <circle cx={x} cy={y - 24} r={4} fill={green || passed ? '#3f3f46' : '#ef4444'} />
              <circle cx={x} cy={y - 14} r={4} fill={green ? GREEN : passed ? '#86efac' : '#3f3f46'} />
            </g>
          );
        })}
        <g>
          <rect x={10} y={128} width={60} height={44} rx={6} className="fill-card stroke-muted-foreground" />
          <text x={40} y={156} textAnchor="middle" className="fill-foreground text-[11px]">Donor</text>
          <rect x={590} y={48} width={64} height={44} rx={6} className="fill-card stroke-muted-foreground" />
          <text x={622} y={76} textAnchor="middle" className="fill-foreground text-[11px]">Recipient</text>
        </g>
        <g transform={`translate(${ax} ${ay})`}>
          <circle r={11} fill={GREEN} opacity={0.25} />
          <rect x={-9} y={-6} width={18} height={12} rx={3} fill="#ffffff" stroke={GREEN} strokeWidth={2} />
          <path d="M-3 0 H3 M0 -3 V3" stroke="#ef4444" strokeWidth={2} />
        </g>
      </svg>
      <p className="text-xs text-muted-foreground" aria-live="off">
        Red light = normal traffic. A signal turns green just before the ambulance reaches it and returns to normal once it has passed, so
        cross traffic waits only briefly.
      </p>
      <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {STAKEHOLDERS.map((s, i) => (
          <motion.li
            key={s.name}
            className="flex gap-2.5 rounded-lg bg-muted/40 p-2.5"
            initial={reduced ? false : { opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.3 + i * 0.12 }}
          >
            <s.icon className="mt-0.5 size-4 shrink-0" style={{ color: GREEN }} aria-hidden="true" />
            <div>
              <div className="text-sm font-medium">{s.name}</div>
              <div className="text-xs text-muted-foreground">{s.role}</div>
            </div>
          </motion.li>
        ))}
      </ul>
    </div>
  );
}
