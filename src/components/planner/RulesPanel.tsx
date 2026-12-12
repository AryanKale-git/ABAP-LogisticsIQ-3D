import { Lock, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { LOCKED_RULES, RULE_META } from '@/engine/packing';
import { cn } from '@/lib/utils';
import { useAppStore } from '@/store/useAppStore';

/** Toggle packing rules. Bounds and no-overlap are physical constraints and stay on. */
export function RulesPanel() {
  const enabled = useAppStore((s) => s.planner.enabledRules);
  const toggleRule = useAppStore((s) => s.toggleRule);
  const resetRules = useAppStore((s) => s.resetRules);
  const locked = new Set<string>(LOCKED_RULES);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>
          Hard rules reject a position; soft rules add a penalty. {enabled.length} of {RULE_META.length} on.
        </span>
        <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={resetRules}>
          <RotateCcw className="size-3" /> Defaults
        </Button>
      </div>
      <ul className="space-y-1">
        {RULE_META.map((r) => {
          const isLocked = locked.has(r.id);
          const on = isLocked || enabled.includes(r.id);
          const id = `rule-${r.id}`;
          return (
            <li key={r.id} className={cn('rounded-lg border p-2', !on && 'opacity-70')}>
              <label htmlFor={id} className="flex cursor-pointer items-start gap-2 text-xs">
                <input
                  id={id}
                  type="checkbox"
                  role="switch"
                  className="mt-0.5 size-4 accent-primary"
                  checked={on}
                  disabled={isLocked}
                  onChange={() => toggleRule(r.id)}
                  aria-describedby={`${id}-d`}
                />
                <span className="flex-1">
                  <span className="flex items-center gap-1.5 font-medium">
                    {r.label}
                    <span
                      className={cn(
                        'rounded px-1 py-px text-[10px] font-normal',
                        r.hard ? 'bg-primary/15 text-primary' : 'bg-muted text-muted-foreground',
                      )}
                    >
                      {r.hard ? 'hard' : 'soft'}
                    </span>
                    {isLocked && <Lock className="size-3 text-muted-foreground" aria-label="always on" />}
                  </span>
                  <span id={`${id}-d`} className="mt-0.5 block text-muted-foreground">
                    {r.description}
                  </span>
                </span>
              </label>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
