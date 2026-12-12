import { Bot, CornerDownLeft, Loader2, Search, Sparkles, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { corridorScenarios, items, scenarios, vehicles } from '@/data';
import { parseIntent, type Intent } from '@/engine/copilot/intent';
import { askCopilot, getLlmKey, LlmError } from '@/lib/llm';
import { cn } from '@/lib/utils';
import { useAppStore } from '@/store/useAppStore';
import { usePlanResultStore } from '@/store/usePlanResultStore';

const CTX = { items, vehicles, scenarios, corridorScenarios };
const EXAMPLES = [
  'plan 12 pallets of 2–8 °C vaccines in a reefer for 2 stops',
  'load 30 detergent pallets in a 32 ft truck',
  'load the multi-temp grocery scenario',
  'heart transfer chennai',
  'open inventory',
  'light mode',
];
const vehicleName = new Map(vehicles.map((v) => [v.id, v.name]));

function describe(i: Intent): string {
  switch (i.kind) {
    case 'NAVIGATE':
      return `Open ${i.label}`;
    case 'SCENARIO':
      return `Load planner scenario: ${i.label}`;
    case 'CORRIDOR':
      return `Open Green Corridor: ${i.label}`;
    case 'THEME':
      return `Switch to ${i.theme} mode`;
    case 'PLAN':
      return `Plan ${i.label}${i.vehicleId ? ` in a ${vehicleName.get(i.vehicleId)}` : ''}`;
    case 'UNKNOWN':
      return '';
  }
}

/** Ctrl/Cmd+K command bar: offline Smart intent parser, optional AI copilot for free questions. */
export function CommandBar({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [text, setText] = useState('');
  const [answer, setAnswer] = useState<{ q: string; a: string; error?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const intent = useMemo(() => parseIntent(text, CTX), [text]);
  const hasKey = open && !!getLlmKey();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        onOpenChange(!open);
      } else if (e.key === 'Escape' && open) onOpenChange(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onOpenChange]);

  useEffect(() => {
    if (open) input.current?.focus();
  }, [open]);

  if (!open) return null;

  const close = () => {
    onOpenChange(false);
    setText('');
    setAnswer(null);
  };

  const run = async (i: Intent) => {
    const s = useAppStore.getState();
    switch (i.kind) {
      case 'NAVIGATE':
        void navigate(i.route);
        break;
      case 'THEME':
        s.setTheme(i.theme);
        break;
      case 'SCENARIO':
        s.loadScenario(i.scenarioId);
        usePlanResultStore.getState().clear();
        void navigate('/planner');
        break;
      case 'CORRIDOR':
        s.setCorridorScenario(i.scenarioId);
        void navigate('/green-corridor');
        break;
      case 'PLAN':
        if (i.freightType) s.setFreightType(i.freightType);
        if (i.vehicleId) s.setVehicle(i.vehicleId);
        s.importLines(i.lines, [], true);
        usePlanResultStore.getState().clear();
        void navigate('/planner');
        toast.success('Plan request sent to the Load Planner', { description: describe(i) });
        break;
      case 'UNKNOWN': {
        if (!getLlmKey() || !text.trim()) return;
        setBusy(true);
        try {
          const a = await askCopilot(text, appContext(pathname));
          setAnswer({ q: text, a });
        } catch (e) {
          setAnswer({ q: text, a: e instanceof LlmError ? e.message : 'Something went wrong.', error: true });
        } finally {
          setBusy(false);
        }
        return;
      }
    }
    close();
  };

  const preview = describe(intent);
  return (
    <div className="fixed inset-0 z-[1300] flex items-start justify-center bg-black/50 p-4 pt-[12vh] backdrop-blur-sm" onClick={close}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command bar"
        className="w-full max-w-xl overflow-hidden rounded-xl border bg-card shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <form
          className="flex items-center gap-2 border-b px-3"
          onSubmit={(e) => {
            e.preventDefault();
            void run(intent);
          }}
        >
          <Search className="size-4 text-muted-foreground" aria-hidden="true" />
          <input
            ref={input}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setAnswer(null);
            }}
            placeholder="Plan, open or ask… e.g. plan 12 pallets of vaccines in a reefer"
            aria-label="Command"
            className="h-12 flex-1 bg-transparent text-sm outline-none"
          />
          <button type="button" onClick={close} aria-label="Close command bar" className="text-muted-foreground hover:text-foreground">
            <X className="size-4" />
          </button>
        </form>

        <div className="max-h-[50vh] overflow-auto p-2 text-sm">
          {text && intent.kind !== 'UNKNOWN' && (
            <button
              type="button"
              onClick={() => void run(intent)}
              className="flex w-full items-center gap-2 rounded-lg bg-primary/10 px-3 py-2 text-left text-primary hover:bg-primary/15"
            >
              <Sparkles className="size-4 shrink-0" aria-hidden="true" />
              <span className="flex-1">{preview}</span>
              <CornerDownLeft className="size-3.5" aria-label="Enter" />
            </button>
          )}
          {text && intent.kind === 'UNKNOWN' && (
            <div className="space-y-2 px-1 py-1">
              {hasKey ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void run(intent)}
                  className="flex w-full items-center gap-2 rounded-lg border px-3 py-2 text-left hover:bg-muted/50"
                >
                  {busy ? <Loader2 className="size-4 animate-spin" /> : <Bot className="size-4" />}
                  <span className="flex-1">Ask the AI copilot (optional LLM, your key)</span>
                  <CornerDownLeft className="size-3.5" aria-label="Enter" />
                </button>
              ) : (
                <p className="px-2 text-xs text-muted-foreground">
                  Not understood by the offline parser. Try one of the examples below. For free-form questions, add your
                  own API key under Settings → AI copilot (optional).
                </p>
              )}
              {answer && (
                <div className={cn('rounded-lg p-3 text-xs whitespace-pre-wrap', answer.error ? 'bg-destructive/10 text-destructive' : 'bg-muted/50')} role="status">
                  {!answer.error && <div className="mb-1 font-medium text-primary">AI copilot</div>}
                  {answer.a}
                </div>
              )}
            </div>
          )}
          {!text && (
            <>
              <div className="px-2 pt-1 pb-2 text-[11px] text-muted-foreground uppercase">Try</div>
              <ul>
                {EXAMPLES.map((ex) => (
                  <li key={ex}>
                    <button
                      type="button"
                      onClick={() => setText(ex)}
                      className="w-full rounded-md px-3 py-1.5 text-left text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                    >
                      {ex}
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
        <div className="border-t px-3 py-2 text-[11px] text-muted-foreground">
          Commands are understood offline by a Smart keyword parser.{' '}
          {hasKey ? 'Other questions go to the optional AI copilot.' : 'No AI is used unless you add a key.'}
        </div>
      </div>
    </div>
  );
}

/** Short text summary of the current state for the AI copilot. */
function appContext(pathname: string): string {
  const { planner } = useAppStore.getState();
  const r = usePlanResultStore.getState().result;
  const lines = planner.lines
    .map((l) => `${l.qty} × ${items.find((i) => i.id === l.itemId)?.name ?? l.itemId} (stop ${l.dropStop})`)
    .join('; ');
  const plan = r
    ? `Smart plan: ${r.optimized.plans.length} vehicle(s), volume fill ${r.optimized.avgVolumeFillPct.toFixed(1)}%, weight fill ${r.optimized.avgWeightFillPct.toFixed(1)}%, cost ₹${Math.round(r.optimized.totalCostInr)}, CO2 ${Math.round(r.optimized.totalCo2Kg)} kg, ${r.optimized.unplaced.length} unplaced. Manual baseline: ${r.baseline.plans.length} vehicle(s). Warnings: ${r.optimized.plans.flatMap((p) => p.warnings).slice(0, 5).join(' | ') || 'none'}.`
    : 'No plan generated yet.';
  return `Page: ${pathname}. Freight type: ${planner.freightType}. Vehicle: ${vehicleName.get(planner.vehicleId) ?? planner.vehicleId}. Order lines: ${lines || 'none'}. ${plan}`;
}
