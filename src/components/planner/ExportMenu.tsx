import { Braces, FileDown, FileSpreadsheet, FileText, Loader2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import type { PlanResponse } from '@/engine/packing';
import { downloadFile } from '@/lib/csv';
import { exportBaseName, placementsCsv, planJson, type ExportContext } from '@/lib/planExport';
import { snapshotPlanCanvas } from '@/lib/snapshot';
import type { FreightType, Item, OrderLine } from '@/types/domain';

interface Props {
  result: PlanResponse | null;
  items: Map<string, Item>;
  lines: OrderLine[];
  freightType: FreightType;
}

export function ExportMenu({ result, items, lines, freightType }: Props) {
  const [busy, setBusy] = useState(false);
  const ctx = (): ExportContext | null =>
    result ? { result, items, lines, freightType, generatedAt: new Date() } : null;
  const base = (c: ExportContext) =>
    exportBaseName(c.result.optimized.vehicles[0]?.id ?? 'plan', c.generatedAt);

  const pdf = async () => {
    const c = ctx();
    if (!c) return;
    setBusy(true);
    try {
      const { buildLoadSheet } = await import('@/lib/pdf');
      const blob = await buildLoadSheet(c, snapshotPlanCanvas());
      downloadFile(`${base(c)}.pdf`, blob);
      toast.success('Load sheet downloaded');
    } catch (e) {
      toast.error('Could not build the PDF', { description: e instanceof Error ? e.message : String(e) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button size="sm" variant="outline" disabled={!result || busy}>
          {busy ? <Loader2 className="animate-spin" /> : <FileDown />} Export
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>Export current plan</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => void pdf()}>
          <FileText /> PDF load sheet
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={() => {
            const c = ctx();
            if (c) downloadFile(`${base(c)}.csv`, placementsCsv(c), 'text/csv');
          }}
        >
          <FileSpreadsheet /> Placements CSV
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={() => {
            const c = ctx();
            if (c) downloadFile(`${base(c)}.json`, planJson(c), 'application/json');
          }}
        >
          <Braces /> Plan JSON
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
