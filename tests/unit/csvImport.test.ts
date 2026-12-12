import { items } from '@/data';
import { parseCsv, parseCsvObjects, toCsv } from '@/lib/csv';
import { CSV_TEMPLATE, importItemsCsv } from '@/lib/itemImport';
import { pdfSafe } from '@/lib/pdf';

describe('csv', () => {
  it('parses quotes, escaped quotes, CRLF and a BOM', () => {
    const rows = parseCsv('\uFEFFa,b\r\n"x, y","say ""hi"""\n\n3,4');
    expect(rows).toEqual([
      ['a', 'b'],
      ['x, y', 'say "hi"'],
      ['3', '4'],
    ]);
  });

  it('round-trips through toCsv', () => {
    const text = toCsv(
      ['name', 'note'],
      [
        ['Box, large', 'a "quoted" word'],
        ['plain', 2],
      ],
    );
    expect(parseCsv(text)).toEqual([
      ['name', 'note'],
      ['Box, large', 'a "quoted" word'],
      ['plain', '2'],
    ]);
  });

  it('keys objects by lower-cased header', () => {
    expect(parseCsvObjects('SKU,Qty\nP-10,3')).toEqual([{ sku: 'P-10', qty: '3' }]);
  });
});

describe('importItemsCsv', () => {
  it('reads the template: one catalogue SKU and one custom SKU', () => {
    const r = importItemsCsv(CSV_TEMPLATE, items);
    expect(r.errors).toEqual([]);
    expect(r.lines).toHaveLength(2);
    expect(r.lines[0]).toEqual({ itemId: items.find((i) => i.sku === 'P-10')!.id, qty: 6, dropStop: 1 });
    expect(r.customItems).toHaveLength(1);
    expect(r.customItems[0]).toMatchObject({
      sku: 'CUSTOM-1',
      lengthM: 0.8,
      weightKg: 42,
      tempClass: 'AMBIENT',
    });
  });

  it('reports bad rows instead of throwing', () => {
    const r = importItemsCsv('sku,qty\nP-10,0\nNOPE,2\n,5\nP-10,abc', items);
    expect(r.lines).toEqual([]);
    expect(r.errors).toHaveLength(4);
  });

  it('rejects custom items larger than any vehicle', () => {
    const r = importItemsCsv('sku,qty,lengthM,widthM,heightM,weightKg\nBIG,1,20,1,1,10', items);
    expect(r.errors[0]).toMatch(/larger than any vehicle/);
  });
});

describe('pdfSafe', () => {
  it('maps characters the built-in PDF fonts cannot draw', () => {
    expect(pdfSafe('₹1,200 at \u22122 °C')).toBe('INR 1,200 at -2 °C');
    expect(pdfSafe('CO₂')).toBe('CO2');
  });
});
