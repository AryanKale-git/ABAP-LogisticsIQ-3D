/** Bin codes are "R-BB-L": rack letter A–F, bay 01–12, level 1–4 (1 = floor). */
export const RACKS = 6;
export const BAYS = 12;
export const LEVELS = 4;

export interface BinAddress {
  code: string;
  rack: number;
  bay: number;
  level: number;
}

export function parseBin(code: string): BinAddress | null {
  const m = /^([A-Z])-(\d{1,2})-(\d)$/.exec(code.trim());
  if (!m) return null;
  const rack = m[1]!.charCodeAt(0) - 65;
  const bay = Number(m[2]) - 1;
  const level = Number(m[3]) - 1;
  if (rack >= RACKS || bay < 0 || bay >= BAYS || level < 0 || level >= LEVELS) return null;
  return { code, rack, bay, level };
}

export const binCode = (rack: number, bay: number, level: number) =>
  `${String.fromCharCode(65 + rack)}-${String(bay + 1).padStart(2, '0')}-${level + 1}`;

/** Every bin address in a warehouse, rack by rack. */
export function allBins(): BinAddress[] {
  const out: BinAddress[] = [];
  for (let r = 0; r < RACKS; r++)
    for (let b = 0; b < BAYS; b++) for (let l = 0; l < LEVELS; l++) out.push({ code: binCode(r, b, l), rack: r, bay: b, level: l });
  return out;
}
