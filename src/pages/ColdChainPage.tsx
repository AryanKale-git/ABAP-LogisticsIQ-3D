import { ColdChainMonitor } from '@/components/coldchain/ColdChainMonitor';
import { CompartmentDesigner } from '@/components/coldchain/CompartmentDesigner';
import { MktCard } from '@/components/coldchain/MktCard';
import { TempLadder } from '@/components/coldchain/TempLadder';
import { PageHeader } from '@/components/ui/PageHeader';

function Section({
  id,
  title,
  description,
  children,
}: {
  id: string;
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="space-y-3">
      <div>
        <h2 id={id} className="text-base font-semibold">
          {title}
        </h2>
        <p className="text-xs text-muted-foreground">{description}</p>
      </div>
      {children}
    </section>
  );
}

export default function ColdChainPage() {
  return (
    <div className="space-y-8">
      <PageHeader
        title="Cold Chain"
        description="Temperature classes, multi-temp compartments, simulated data loggers with excursion alerts, mean kinetic temperature and a GDP checklist per shipment."
      />

      <Section
        id="monitor-h"
        title="Live trip monitor (simulated)"
        description="Seeded logger streams per compartment. Doors open at every stop; switch on a reefer failure to see an excursion unfold."
      >
        <ColdChainMonitor />
      </Section>

      <div className="grid gap-8 xl:grid-cols-2">
        <Section
          id="ladder-h"
          title="Temperature ladder"
          description="Pick a class to see its band on the thermometer."
        >
          <div className="rounded-xl border bg-card p-4">
            <TempLadder />
          </div>
        </Section>
        <div className="space-y-8">
          <Section
            id="designer-h"
            title="Compartment designer"
            description="Multi-temp trailer layout. The planner and the trip monitor both use it."
          >
            <div className="rounded-xl border bg-card p-4">
              <CompartmentDesigner />
            </div>
          </Section>
          <Section
            id="mkt-h"
            title="Mean kinetic temperature (CRT shipment)"
            description="48-hour tablet shipment in an ambient truck, label storage 20–25 °C, excursions allowed 15–30 °C."
          >
            <div className="rounded-xl border bg-card p-4">
              <MktCard />
            </div>
          </Section>
        </div>
      </div>
    </div>
  );
}
