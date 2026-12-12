import { useEffect, useRef, useState, type ReactNode } from 'react';
import { BaselineComparison } from '@/components/planner/BaselineComparison';
import { ExportMenu } from '@/components/planner/ExportMenu';
import { FreightTypeSelector } from '@/components/planner/FreightTypeSelector';
import { ItemTable } from '@/components/planner/ItemTable';
import { PanelTabs } from '@/components/planner/PanelTabs';
import { PlanKpis } from '@/components/planner/PlanKpis';
import { PlanStage } from '@/components/planner/PlanStage';
import { RulesPanel } from '@/components/planner/RulesPanel';
import { ScenarioPicker } from '@/components/planner/ScenarioPicker';
import { VehiclePicker } from '@/components/planner/VehiclePicker';
import { WarningsList } from '@/components/planner/WarningsList';
import { PageHeader } from '@/components/ui/PageHeader';
import { DEFAULT_PARAMS } from '@/engine/packing';
import { usePlanner } from '@/hooks/usePlanner';
import { useAppStore } from '@/store/useAppStore';
import { usePlanResultStore } from '@/store/usePlanResultStore';

type Tab = 'scenarios' | 'freight' | 'items' | 'vehicle' | 'rules';

export default function LoadPlannerPage() {
  const planner = useAppStore((s) => s.planner);
  const p = usePlanner();
  const active = usePlanResultStore((s) => s.active);
  const [tab, setTab] = useState<Tab>('scenarios');

  // Plan automatically on first visit and whenever a demo scenario is loaded.
  const generateRef = useRef(p.generate);
  useEffect(() => {
    generateRef.current = p.generate;
  });
  const scenarioId = planner.scenarioId;
  useEffect(() => {
    if (scenarioId !== null || !usePlanResultStore.getState().result) void generateRef.current();
  }, [scenarioId]);

  const units = planner.lines.reduce((n, l) => n + l.qty, 0);

  return (
    <div>
      <PageHeader
        title="3D Load Planner"
        description="Choose a freight type, items and vehicle. The Smart packer plans the load in a background worker and shows it in 3D, step by step."
        actions={
          <ExportMenu
            result={p.result}
            items={p.catalogue.map}
            lines={planner.lines}
            freightType={planner.freightType}
          />
        }
      />
      <div className="grid gap-4 lg:grid-cols-[340px_minmax(0,1fr)] 2xl:grid-cols-[340px_minmax(0,1fr)_320px]">
        <aside
          aria-label="Plan inputs"
          className="rounded-xl border bg-card p-3 lg:row-span-2 2xl:row-span-1"
        >
          <PanelTabs<Tab>
            label="Plan inputs"
            value={tab}
            onChange={setTab}
            tabs={[
              { id: 'scenarios', label: 'Demo' },
              { id: 'freight', label: 'Freight' },
              { id: 'items', label: 'Items', badge: units },
              { id: 'vehicle', label: 'Vehicle' },
              { id: 'rules', label: 'Rules', badge: planner.enabledRules.length },
            ]}
          >
            {tab === 'scenarios' && <ScenarioPicker />}
            {tab === 'freight' && <FreightTypeSelector vehicles={p.vehicles} />}
            {tab === 'items' && <ItemTable catalogue={p.catalogue} />}
            {tab === 'vehicle' && (
              <VehiclePicker
                vehicles={p.vehicles}
                onFindMix={() => void p.findCheapestMix()}
                onApplyMix={p.applyMix}
                mixRunning={p.mixRunning}
              />
            )}
            {tab === 'rules' && <RulesPanel />}
          </PanelTabs>
        </aside>

        <section aria-label="3D load plan" className="min-w-0">
          <PlanStage
            result={p.result}
            items={p.catalogue.map}
            lines={planner.lines}
            running={p.running || p.mixRunning}
            stale={p.stale}
            error={p.error}
            onGenerate={() => void p.generate()}
          />
        </section>

        <aside aria-label="Plan results" className="min-w-0 space-y-4">
          {p.result ? (
            <>
              <Panel title="Key figures">
                <PlanKpis result={p.result} active={active} />
              </Panel>
              <Panel title="Savings vs manual loading">
                <BaselineComparison result={p.result} />
              </Panel>
              <Panel title="Warnings">
                <WarningsList result={p.result} items={p.catalogue.map} />
              </Panel>
              <p className="text-[11px] text-muted-foreground">
                Solved in {p.result.runtimeMs} ms in a Web Worker. Cost and CO₂ use illustrative per-km rates
                for a {DEFAULT_PARAMS.distanceKm} km trip.
              </p>
            </>
          ) : (
            // Reserve roughly the results' height so the page does not jump when the plan arrives.
            <div className="min-h-[44rem]">
              <Panel title="Key figures">
                <p className="text-xs text-muted-foreground">Figures appear once a plan is generated.</p>
              </Panel>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border bg-card p-3">
      <h3 className="mb-2 text-sm font-semibold">{title}</h3>
      {children}
    </section>
  );
}
