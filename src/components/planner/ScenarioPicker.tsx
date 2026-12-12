import { scenarios } from '@/data';
import { cn } from '@/lib/utils';
import { useAppStore } from '@/store/useAppStore';

/** Ready-made demo scenarios. Selecting one replaces freight type, vehicle, rules and items. */
export function ScenarioPicker({ onLoaded }: { onLoaded?: () => void }) {
  const current = useAppStore((s) => s.planner.scenarioId);
  const loadScenario = useAppStore((s) => s.loadScenario);
  return (
    <ul className="space-y-1.5" aria-label="Demo scenarios">
      {scenarios.map((sc) => (
        <li key={sc.id}>
          <button
            type="button"
            onClick={() => {
              loadScenario(sc.id);
              onLoaded?.();
            }}
            aria-pressed={current === sc.id}
            className={cn(
              'w-full rounded-lg border p-2.5 text-left text-xs transition-colors hover:bg-accent/50',
              current === sc.id && 'border-primary bg-accent/60',
            )}
          >
            <div className="font-medium">{sc.name}</div>
            <div className="mt-0.5 text-muted-foreground">{sc.description}</div>
          </button>
        </li>
      ))}
    </ul>
  );
}
