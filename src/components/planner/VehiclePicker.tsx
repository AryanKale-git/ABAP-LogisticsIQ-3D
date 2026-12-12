import { Loader2, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { FleetResult } from '@/engine/packing';
import { formatInr, formatKg, formatPct } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useAppStore } from '@/store/useAppStore';
import { usePlanResultStore } from '@/store/usePlanResultStore';
import type { Vehicle } from '@/types/domain';
import { VehicleThumb } from './VehicleThumb';

interface Props {
  vehicles: Vehicle[];
  onFindMix: () => void;
  onApplyMix: (mix: FleetResult) => void;
  mixRunning: boolean;
}

/** Vehicle list with side-profile thumbnails, plus the Smart cheapest-mix search. */
export function VehiclePicker({ vehicles, onFindMix, onApplyMix, mixRunning }: Props) {
  const vehicleId = useAppStore((s) => s.planner.vehicleId);
  const setVehicle = useAppStore((s) => s.setVehicle);
  const cab = useAppStore((s) => s.settings.cabColorHex);
  const mixOptions = usePlanResultStore((s) => s.mixOptions);
  const shown = usePlanResultStore((s) => s.result?.optimized);

  return (
    <div className="space-y-3">
      <Button size="sm" variant="secondary" className="w-full" onClick={onFindMix} disabled={mixRunning}>
        {mixRunning ? <Loader2 className="animate-spin" /> : <Sparkles />}
        {mixRunning ? 'Comparing every vehicle…' : 'Smart: find cheapest vehicle mix'}
      </Button>
      {mixOptions && (
        <section aria-labelledby="mix-h" className="rounded-lg border p-2">
          <h4 id="mix-h" className="mb-1.5 text-xs font-semibold">
            Cheapest options for this load
          </h4>
          <ol className="space-y-1">
            {mixOptions.map((m, i) => {
              const active = !!shown && shown.label === m.label && shown.totalCostInr === m.totalCostInr;
              return (
                <li
                  key={m.label + i}
                  className={cn('flex items-center gap-2 rounded-md p-1.5 text-xs', active && 'bg-accent/60')}
                >
                  <span className="w-4 text-muted-foreground tabular">{i + 1}.</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{m.label}</span>
                    <span className="text-muted-foreground tabular">
                      {formatInr(m.totalCostInr)} · {formatPct(m.avgVolumeFillPct)} fill
                      {m.unplaced.length ? ` · ${m.unplaced.length} unplaced` : ''}
                    </span>
                  </span>
                  <Button
                    size="sm"
                    variant={active ? 'default' : 'outline'}
                    className="h-6 px-2 text-[11px]"
                    onClick={() => onApplyMix(m)}
                    aria-pressed={active}
                  >
                    {active ? 'Shown' : 'Show'}
                  </Button>
                </li>
              );
            })}
          </ol>
        </section>
      )}
      <ul role="radiogroup" aria-label="Vehicle" className="space-y-1.5">
        {vehicles.map((v) => {
          const on = v.id === vehicleId;
          return (
            <li key={v.id}>
              <button
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setVehicle(v.id)}
                className={cn(
                  'flex w-full items-center gap-2 rounded-lg border p-1.5 text-left text-xs transition-colors hover:bg-accent/50',
                  on && 'border-primary bg-accent/60',
                )}
              >
                <VehicleThumb vehicle={v} cab={cab} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{v.name}</span>
                  <span className="block text-[10px] text-muted-foreground tabular">
                    {v.innerLengthM.toFixed(1)} × {v.innerWidthM.toFixed(2)} × {v.innerHeightM.toFixed(2)} m ·{' '}
                    {formatKg(v.maxPayloadKg)} · ₹{v.costPerKmInr}/km
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
