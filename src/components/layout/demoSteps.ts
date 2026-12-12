import { useAppStore } from '@/store/useAppStore';
import { usePlanResultStore } from '@/store/usePlanResultStore';

/** One stop of the demo tour. `scrolls` move the page to a heading (or CSS selector) after a delay (ms into the step). */
export interface DemoStep {
  route: string;
  title: string;
  caption: string;
  seconds: number;
  enter?: () => void;
  scrolls?: { at: number; heading?: string; selector?: string }[];
}

/**
 * Auto-playing tour for screen recording (about 2½ minutes). Order follows the spec:
 * Dashboard → Planner (pharma reefer) → Cold Chain (excursion) → Green Corridor (organ) → Inventory → Learn.
 */
export const DEMO_STEPS: DemoStep[] = [
  {
    route: '/',
    title: 'Mission control',
    caption: 'LoadLens 3D plans truck loads, watches the cold chain, clears green corridors and tracks stock, all in the browser.',
    seconds: 9,
  },
  {
    route: '/',
    title: 'Smart insights and live shipments',
    caption: 'Smart insights flag trucks that can be combined, under-filled departures and risky lanes. The map shows simulated shipments.',
    seconds: 12,
    scrolls: [
      { at: 300, heading: 'Smart insights' },
      { at: 6500, heading: 'Live shipments (simulated)' },
    ],
  },
  {
    route: '/planner',
    title: '3D Load Planner: vaccine reefer',
    caption: 'A 2–8 °C vaccine order for a 32 ft reefer. The Smart packer places every carton in a background worker and replays it step by step.',
    seconds: 20,
    enter: () => {
      useAppStore.getState().loadScenario('vaccine-reefer');
      usePlanResultStore.getState().clear();
    },
  },
  {
    route: '/planner',
    title: 'Savings vs manual loading',
    caption: 'Fill, axle loads and centre of gravity are checked against the rules, and the plan is compared with packing by hand: fewer trucks, less ₹ and CO₂.',
    seconds: 11,
    scrolls: [{ at: 300, heading: 'Key figures' }],
  },
  {
    route: '/cold-chain',
    title: 'Cold chain: an excursion',
    caption: 'Simulated data loggers stream temperatures. This shipment’s reefer fails mid-trip, the line leaves the safe band and an alert is raised.',
    seconds: 18,
  },
  {
    route: '/cold-chain',
    title: 'Temperature ladder and MKT',
    caption: 'From room temperature down to −196 °C. Mean kinetic temperature turns a bumpy trip into one effective temperature.',
    seconds: 9,
    scrolls: [{ at: 300, heading: 'Temperature ladder' }],
  },
  {
    route: '/green-corridor',
    title: 'Green corridor: heart transfer',
    caption: 'A donor heart crosses Chennai on real road geometry. Junctions are held green ahead of the ambulance; the viability clock keeps counting.',
    seconds: 22,
    enter: () => useAppStore.getState().setCorridorScenario('chennai-heart'),
    scrolls: [{ at: 1500, selector: '.leaflet-container' }],
  },
  {
    route: '/inventory',
    title: 'Inventory',
    caption: 'Smart forecasts, safety stock and reorder alerts, FEFO batches and a 3D warehouse twin. One click turns a draft into a truck plan.',
    seconds: 14,
    scrolls: [{ at: 7000, heading: 'Warehouse twin' }],
  },
  {
    route: '/learn',
    title: 'Learn',
    caption: 'Animated lessons explain bin packing, cube-out vs weigh-out and the bullwhip effect in plain language.',
    seconds: 18,
    scrolls: [
      { at: 300, heading: 'How 3D bin packing works' },
      { at: 10000, heading: 'Bullwhip effect simulator' },
    ],
  },
  {
    route: '/about',
    title: 'LoadLens 3D',
    caption: 'Developed by ARYAN KALE. Open source, offline, no sign-up. Every value is an illustrative demo value.',
    seconds: 8,
  },
];

export const DEMO_TOTAL_SECONDS = DEMO_STEPS.reduce((a, s) => a + s.seconds, 0);
