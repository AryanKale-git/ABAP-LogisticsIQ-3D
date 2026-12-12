import {
  Gem,
  HeartPulse,
  MapPinned,
  Package,
  Snowflake,
  Syringe,
  TriangleAlert,
  type LucideIcon,
} from 'lucide-react';
import { freightTypes, tempClasses } from '@/data';
import { cn } from '@/lib/utils';
import { useAppStore } from '@/store/useAppStore';
import type { FreightType, Vehicle } from '@/types/domain';

const FREIGHT_ICONS: Record<FreightType, LucideIcon> = {
  GENERAL: Package,
  ECOMMERCE_MULTIDROP: MapPinned,
  PHARMA: Syringe,
  CRITICAL_MEDICAL: HeartPulse,
  COLD_CHAIN_FOOD: Snowflake,
  FRAGILE_HIGH_VALUE: Gem,
  HAZMAT: TriangleAlert,
};

/** Freight-type cards. Choosing one applies its default vehicle and rule set. */
export function FreightTypeSelector({ vehicles }: { vehicles: Vehicle[] }) {
  const current = useAppStore((s) => s.planner.freightType);
  const setFreightType = useAppStore((s) => s.setFreightType);
  const def = freightTypes.find((f) => f.id === current);
  const tc = tempClasses.find((t) => t.id === def?.defaultTempClass);
  const vehicle = vehicles.find((v) => v.id === def?.defaultVehicleId);

  return (
    <div className="space-y-3">
      <div role="radiogroup" aria-label="Freight type" className="grid grid-cols-2 gap-2">
        {freightTypes.map((f) => {
          const Icon = FREIGHT_ICONS[f.id];
          const on = f.id === current;
          const green = f.id === 'CRITICAL_MEDICAL';
          return (
            <button
              key={f.id}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setFreightType(f.id)}
              title={f.description}
              className={cn(
                'flex items-center gap-2 rounded-lg border p-2 text-left text-xs transition-all hover:-translate-y-0.5 hover:bg-accent/50',
                on && 'border-primary bg-accent/60 ring-1 ring-primary/40',
              )}
            >
              <Icon
                className={cn('size-4 shrink-0', green ? 'text-emerald-500' : 'text-primary')}
                aria-hidden="true"
              />
              <span className="font-medium leading-tight">{f.label}</span>
            </button>
          );
        })}
      </div>
      {def && (
        <section aria-labelledby="biz-rules-h" className="rounded-lg border bg-muted/30 p-3 text-xs">
          <h4 id="biz-rules-h" className="mb-1 font-semibold">
            Business rules for {def.label.toLowerCase()}
          </h4>
          <p className="mb-2 text-muted-foreground">{def.description}</p>
          <ul className="list-disc space-y-0.5 pl-4">
            {def.businessRules.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
          <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-2 gap-y-0.5 text-muted-foreground">
            <dt>Default vehicle</dt>
            <dd className="text-foreground">{vehicle?.name ?? def.defaultVehicleId}</dd>
            <dt>Temperature</dt>
            <dd className="text-foreground">{tc?.label ?? def.defaultTempClass}</dd>
            <dt>Rules on</dt>
            <dd className="text-foreground">{def.rules.length}</dd>
          </dl>
        </section>
      )}
    </div>
  );
}
