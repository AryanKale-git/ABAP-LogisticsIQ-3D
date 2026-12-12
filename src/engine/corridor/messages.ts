/** Simulated stakeholder message log for a corridor run. No real messages are sent. */
import type { CheckpointPass } from './eta';

export type Stakeholder = 'SENDING' | 'RECEIVING' | 'TRAFFIC' | 'CREW';

export interface CorridorMessage {
  /** Seconds relative to departure (negative = before). */
  t: number;
  from: Stakeholder;
  text: string;
}

export const STAKEHOLDER_LABEL: Record<Stakeholder, string> = {
  SENDING: 'Sending hospital',
  RECEIVING: 'Receiving hospital',
  TRAFFIC: 'Traffic control',
  CREW: 'Ambulance crew',
};

const mmss = (s: number) => {
  const a = Math.round(Math.abs(s));
  return `${s < 0 ? '−' : '+'}${Math.floor(a / 60)}:${String(a % 60).padStart(2, '0')}`;
};

export function corridorMessages(
  cargoLabel: string,
  origin: string,
  destination: string,
  passes: CheckpointPass[],
  arrivalS: number,
): CorridorMessage[] {
  const m: CorridorMessage[] = [
    {
      t: -1500,
      from: 'SENDING',
      text: `${cargoLabel} retrieval under way. Requesting green corridor ${origin} → ${destination}.`,
    },
    {
      t: -1320,
      from: 'TRAFFIC',
      text: `Corridor approved. ${passes.length} junctions will be held; pilot vehicle assigned.`,
    },
    { t: -1200, from: 'RECEIVING', text: 'Recipient team informed. Theatre being prepared.' },
    {
      t: -600,
      from: 'CREW',
      text: 'Ambulance at the sending hospital bay. Transport box checked and sealed.',
    },
    { t: -120, from: 'TRAFFIC', text: 'All junction officers in position.' },
    { t: 0, from: 'CREW', text: 'Departed. Box temperature in range, data logger running.' },
  ];
  for (const p of passes) {
    m.push({
      t: Math.max(1, p.actualS - 90),
      from: 'TRAFFIC',
      text: p.signalsHeld
        ? `${p.id} ${p.road}: signals held green.`
        : `${p.id} ${p.road}: cross traffic still clearing, holding now.`,
    });
    const delta = p.actualS - p.plannedS;
    m.push({
      t: p.actualS,
      from: 'CREW',
      text: `Passed ${p.id} (${p.road}), ${mmss(delta)} vs plan.`,
    });
  }
  m.push({ t: Math.max(1, arrivalS - 300), from: 'RECEIVING', text: 'Team waiting at the ambulance bay.' });
  m.push({ t: arrivalS, from: 'CREW', text: 'Arrived. Handover started, chain-of-custody form signed.' });
  m.push({ t: arrivalS + 60, from: 'TRAFFIC', text: 'Corridor released; normal signal plans restored.' });
  return m.sort((a, b) => a.t - b.t);
}
