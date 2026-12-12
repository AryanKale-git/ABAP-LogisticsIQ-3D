/**
 * PDF load sheet: 3D snapshot, KPIs, savings vs the manual baseline, warnings and the loading
 * steps for every vehicle. jsPDF is imported on demand so it is not in the initial bundle.
 * The built-in PDF fonts are WinAnsi, so text is reduced to characters they can draw (₹ → INR).
 */
import { describePosition } from '@/engine/packing';
import type { Vehicle } from '@/types/domain';
import { formatDate, formatInr, formatKg, formatPct } from './format';
import type { ExportContext } from './planExport';

const DISCLAIMER =
  'Educational demo. Values are illustrative and configurable; not for clinical or regulatory use.';

export const pdfSafe = (s: string) =>
  s
    .replace(/\u20b9\s?/g, 'INR ')
    .replace(/\u2212/g, '-')
    .replace(/\u2082/g, '2')
    .replace(/[\u2009\u202f\u00a0]/g, ' ')
    .replace(/[^\x20-\x7e\u00a0-\u00ff\u2013\u2014\u2018\u2019\u201c\u201d\u2022\u2026]/g, '?');

export async function buildLoadSheet(ctx: ExportContext, snapshot: string | null): Promise<Blob> {
  const [{ jsPDF }, { autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
  const { result, items, lines, freightType, generatedAt } = ctx;
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const W = doc.internal.pageSize.getWidth();
  const M = 14;
  const teal: [number, number, number] = [13, 148, 136];
  let y = M;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text('LoadLens 3D - Load sheet', M, y + 4);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(90);
  const opt = result.optimized;
  doc.text(
    pdfSafe(
      `${opt.label} | Freight: ${freightType.replace(/_/g, ' ').toLowerCase()} | Generated ${formatDate(generatedAt.toISOString())} ${generatedAt.toTimeString().slice(0, 5)}`,
    ),
    M,
    y + 10,
  );
  doc.setTextColor(0);
  y += 15;

  if (snapshot) {
    const props = doc.getImageProperties(snapshot);
    const w = W - 2 * M;
    const h = Math.min(85, (w * props.height) / props.width);
    doc.addImage(
      snapshot,
      'JPEG',
      M + (w - (h * props.width) / props.height) / 2,
      y,
      (h * props.width) / props.height,
      h,
    );
    y += h + 4;
  }

  const s = result.savings;
  autoTable(doc, {
    startY: y,
    margin: { left: M, right: M },
    theme: 'grid',
    headStyles: { fillColor: teal },
    styles: { fontSize: 8.5, cellPadding: 1.6 },
    head: [['KPI', 'Smart plan', 'Manual baseline']],
    body: [
      ['Vehicles', String(opt.plans.length), String(result.baseline.plans.length)],
      ['Volume fill (avg)', formatPct(opt.avgVolumeFillPct), formatPct(result.baseline.avgVolumeFillPct)],
      ['Weight fill (avg)', formatPct(opt.avgWeightFillPct), formatPct(result.baseline.avgWeightFillPct)],
      ['Trip cost', formatInr(opt.totalCostInr), formatInr(result.baseline.totalCostInr)],
      ['CO2', formatKg(opt.totalCo2Kg), formatKg(result.baseline.totalCo2Kg)],
      ['Units loaded', String(opt.loadedUnits), String(result.baseline.loadedUnits)],
      ['Value loaded', formatInr(opt.loadedValueInr), formatInr(result.baseline.loadedValueInr)],
      ['Unplaced units', String(opt.unplaced.length), String(result.baseline.unplaced.length)],
    ].map((r) => r.map(pdfSafe)),
  });
  y = lastY(doc) + 3;
  doc.setFontSize(9);
  doc.text(
    pdfSafe(
      `Savings vs manual: ${s.vehicles} vehicle(s), ${formatInr(s.costInr)}, ${formatKg(s.co2Kg)} CO2, ${s.fillPctPoints.toFixed(1)} fill points.`,
    ),
    M,
    y + 3,
  );
  y += 7;

  const stop = new Map(lines.map((l) => [l.itemId, l.dropStop]));
  opt.plans.forEach((plan, vi) => {
    const v: Vehicle = opt.vehicles[vi]!;
    const k = plan.kpis;
    if (y > 250) {
      doc.addPage();
      y = M;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text(pdfSafe(`Vehicle ${vi + 1} of ${opt.plans.length}: ${v.name}`), M, y + 4);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.text(
      pdfSafe(
        `Fill ${formatPct(k.volumeFillPct)} volume, ${formatPct(k.weightFillPct)} weight (limited by ${k.limitedBy.toLowerCase()}). COG ${k.cogXM.toFixed(2)} m from front wall.` +
          (k.axleGroupKg !== undefined ? ` Axle group ${formatKg(k.axleGroupKg)}.` : '') +
          (k.kingpinKg !== undefined ? ` Kingpin ${formatKg(k.kingpinKg)}.` : ''),
      ),
      M,
      y + 9,
    );
    y += 12;
    if (plan.warnings.length) {
      autoTable(doc, {
        startY: y,
        margin: { left: M, right: M },
        theme: 'plain',
        styles: { fontSize: 8, textColor: [146, 64, 14], cellPadding: 0.8 },
        body: plan.warnings.map((w) => [pdfSafe(`! ${w}`)]),
      });
      y = lastY(doc) + 2;
    }
    autoTable(doc, {
      startY: y,
      margin: { left: M, right: M },
      theme: 'striped',
      headStyles: { fillColor: [30, 41, 59] },
      styles: { fontSize: 7.5, cellPadding: 1.1 },
      head: [['Step', 'SKU', 'Item', 'Place at', 'Weight', 'Stop', 'Done']],
      columnStyles: {
        0: { cellWidth: 11 },
        4: { halign: 'right' },
        5: { halign: 'center' },
        6: { cellWidth: 12 },
      },
      body: [...plan.placements]
        .sort((a, b) => a.loadStep - b.loadStep)
        .map((p) => {
          const it = items.get(p.itemId);
          return [
            String(p.loadStep),
            it?.sku ?? p.itemId,
            it?.name ?? '',
            describePosition(p, v),
            it ? formatKg(it.weightKg) : '',
            String(stop.get(p.itemId) ?? ''),
            '[  ]',
          ].map(pdfSafe);
        }),
    });
    y = lastY(doc) + 6;
  });

  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    doc.setFontSize(7);
    doc.setTextColor(120);
    const H = doc.internal.pageSize.getHeight();
    doc.text(DISCLAIMER, M, H - 7);
    doc.text(`Page ${i} of ${pages}`, W - M, H - 7, { align: 'right' });
    doc.setTextColor(0);
  }
  return doc.output('blob');
}

// jspdf-autotable stores the last table on the document.
const lastY = (doc: unknown) => (doc as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 20;
