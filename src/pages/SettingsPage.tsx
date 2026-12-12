import { RotateCcw } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/PageHeader';
import { vehicles } from '@/data';
import { formatDims, formatInr, formatKg } from '@/lib/format';
import { STORE_KEY } from '@/store/useAppStore';
import { ThemeToggle } from '@/components/layout/ThemeToggle';
import { AiCopilotSettings } from '@/components/settings/AiCopilotSettings';

export default function SettingsPage() {
  const reset = () => {
    localStorage.removeItem(STORE_KEY);
    toast.success('Saved data cleared', { description: 'Reloading with seed data.' });
    setTimeout(() => window.location.reload(), 600);
  };
  return (
    <div>
      <PageHeader
        title="Settings"
        description="Vehicles, cost model and data. Editing arrives with the pages that use it."
        actions={
          <>
            <ThemeToggle />
            <Button variant="outline" size="sm" onClick={reset} className="gap-1.5">
              <RotateCcw className="size-4" /> Reset to seed data
            </Button>
          </>
        }
      />
      <div className="mb-4">
        <AiCopilotSettings />
      </div>
      <div className="overflow-x-auto rounded-xl border bg-card">
        <table className="w-full text-sm">
          <caption className="p-4 text-left text-sm font-semibold">
            Vehicles (approximate inner dimensions, illustrative costs)
          </caption>
          <thead className="border-y bg-muted/40 text-xs text-muted-foreground">
            <tr>
              <th scope="col" className="px-4 py-2 text-left font-medium">
                Vehicle
              </th>
              <th scope="col" className="px-4 py-2 text-left font-medium">
                Inner L × W × H
              </th>
              <th scope="col" className="px-4 py-2 text-right font-medium">
                Payload
              </th>
              <th scope="col" className="px-4 py-2 text-right font-medium">
                ₹ / km
              </th>
              <th scope="col" className="px-4 py-2 text-right font-medium">
                Fixed trip
              </th>
              <th scope="col" className="px-4 py-2 text-right font-medium">
                CO₂ kg / km
              </th>
            </tr>
          </thead>
          <tbody className="tabular">
            {vehicles.map((v) => (
              <tr key={v.id} className="border-b last:border-0">
                <td className="px-4 py-2">{v.name}</td>
                <td className="px-4 py-2">{formatDims(v.innerLengthM, v.innerWidthM, v.innerHeightM)}</td>
                <td className="px-4 py-2 text-right">{formatKg(v.maxPayloadKg)}</td>
                <td className="px-4 py-2 text-right">{formatInr(v.costPerKmInr)}</td>
                <td className="px-4 py-2 text-right">{formatInr(v.fixedTripCostInr)}</td>
                <td className="px-4 py-2 text-right">{v.co2KgPerKm.toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
