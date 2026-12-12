import type { Item, OrderLine, Rotation, TempClassId } from '@/types/domain';
import { parseCsvObjects } from './csv';

export interface ImportResult {
  lines: OrderLine[];
  customItems: Item[];
  errors: string[];
}

const TEMP_CLASSES: TempClassId[] = [
  'AMBIENT',
  'CRT',
  'COOL',
  'CHILLED_FOOD',
  'REFRIGERATED',
  'FROZEN_PHARMA',
  'FROZEN_FOOD',
  'ULTRA_LOW',
  'CRYOGENIC',
];

const num = (v: string | undefined) => (v === undefined || v === '' ? NaN : Number(v));
const bool = (v: string | undefined, dflt: boolean) =>
  v === undefined || v === '' ? dflt : /^(1|true|yes|y)$/i.test(v);

export const CSV_TEMPLATE =
  'sku,qty,dropStop,name,lengthM,widthM,heightM,weightKg,stackable,fragile,tempClass,valueInr\r\n' +
  'P-10,6,1,,,,,,,,,\r\n' +
  'CUSTOM-1,10,2,Spare parts crate,0.8,0.6,0.5,42,true,false,AMBIENT,18000\r\n';

/**
 * Reads order lines from CSV. A row whose `sku` matches the catalogue only needs `qty` (and
 * optionally `dropStop`). An unknown SKU becomes a custom item and needs name, dimensions (m)
 * and weight (kg). Bad rows are skipped and reported, never thrown.
 */
export function importItemsCsv(text: string, catalogue: Item[]): ImportResult {
  const rows = parseCsvObjects(text);
  const bySku = new Map(catalogue.map((i) => [i.sku.toLowerCase(), i]));
  const out: ImportResult = { lines: [], customItems: [], errors: [] };
  if (!rows.length) {
    out.errors.push('No rows found. The first row must be a header with at least sku and qty.');
    return out;
  }
  rows.forEach((r, idx) => {
    const rowNo = idx + 2;
    const sku = r['sku'] ?? '';
    const qty = Math.round(num(r['qty']));
    const dropStop = Number.isFinite(num(r['dropstop'])) ? Math.max(1, Math.round(num(r['dropstop']))) : 1;
    if (!sku) return void out.errors.push(`Row ${rowNo}: missing sku.`);
    if (!Number.isFinite(qty) || qty < 1 || qty > 999)
      return void out.errors.push(`Row ${rowNo}: qty must be a whole number from 1 to 999.`);
    const known = bySku.get(sku.toLowerCase());
    if (known) return void out.lines.push({ itemId: known.id, qty, dropStop });

    const [l, w, h, kg] = ['lengthm', 'widthm', 'heightm', 'weightkg'].map((k) => num(r[k]));
    if (![l, w, h, kg].every((v) => Number.isFinite(v) && v! > 0))
      return void out.errors.push(
        `Row ${rowNo}: unknown SKU "${sku}" needs lengthM, widthM, heightM and weightKg.`,
      );
    if (l! > 13.6 || w! > 2.5 || h! > 2.8)
      return void out.errors.push(`Row ${rowNo}: "${sku}" is larger than any vehicle.`);
    const tc = (r['tempclass'] ?? '').toUpperCase() as TempClassId;
    const fragile = bool(r['fragile'], false);
    const rotations: Rotation[] = bool(r['thissideup'], false) ? ['XY', 'YX'] : ['ALL'];
    const item: Item = {
      id: `CSV-${sku.toUpperCase()}`,
      sku: sku.toUpperCase(),
      name: r['name'] || sku,
      lengthM: l!,
      widthM: w!,
      heightM: h!,
      weightKg: kg!,
      stackable: bool(r['stackable'], true),
      maxLoadOnTopKg: Number.isFinite(num(r['maxloadontopkg'])) ? num(r['maxloadontopkg']) : kg! * 2,
      fragile,
      thisSideUp: rotations[0] !== 'ALL',
      allowedRotations: rotations,
      tempClass: TEMP_CLASSES.includes(tc) ? tc : 'AMBIENT',
      hazmatClass: r['hazmatclass'] || undefined,
      valueInr: Number.isFinite(num(r['valueinr'])) ? num(r['valueinr']) : 0,
      priority: /critical/i.test(r['priority'] ?? '')
        ? 'CRITICAL'
        : /high/i.test(r['priority'] ?? '')
          ? 'HIGH'
          : 'NORMAL',
      packaging: 'CARTON',
    };
    out.customItems.push(item);
    out.lines.push({ itemId: item.id, qty, dropStop });
  });
  return out;
}
