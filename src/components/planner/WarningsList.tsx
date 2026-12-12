import { CircleCheck, TriangleAlert } from 'lucide-react';
import type { PlanResponse } from '@/engine/packing';
import type { Item } from '@/types/domain';

/** Rule warnings per vehicle plus anything the packer could not place, with the reason. */
export function WarningsList({ result, items }: { result: PlanResponse; items: Map<string, Item> }) {
  const f = result.optimized;
  const warnings = f.plans.flatMap((p, i) =>
    p.warnings.map((w) => ({ w: f.plans.length > 1 ? `Vehicle ${i + 1}: ${w}` : w, key: `${i}-${w}` })),
  );
  const unplaced = new Map<string, { n: number; reason: string }>();
  for (const u of f.unplaced) {
    const cur = unplaced.get(u.itemId);
    unplaced.set(u.itemId, { n: (cur?.n ?? 0) + 1, reason: u.reason });
  }
  if (!warnings.length && !unplaced.size)
    return (
      <p className="flex items-center gap-2 text-xs text-muted-foreground">
        <CircleCheck className="size-4 text-primary" aria-hidden="true" /> No warnings. Every enabled rule is
        met.
      </p>
    );
  return (
    <ul className="space-y-1.5 text-xs" aria-label="Plan warnings">
      {[...unplaced.entries()].map(([id, u]) => (
        <li key={id} className="flex gap-2 rounded-md border border-red-500/40 bg-red-500/10 p-2">
          <TriangleAlert className="mt-px size-3.5 shrink-0 text-red-500" aria-hidden="true" />
          <span>
            <span className="font-semibold">Not loaded:</span> {u.n} × {items.get(id)?.name ?? id}. {u.reason}
          </span>
        </li>
      ))}
      {warnings.map(({ w, key }) => (
        <li key={key} className="flex gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 p-2">
          <TriangleAlert className="mt-px size-3.5 shrink-0 text-amber-500" aria-hidden="true" />
          <span>
            <span className="sr-only">Warning: </span>
            {w}
          </span>
        </li>
      ))}
    </ul>
  );
}
