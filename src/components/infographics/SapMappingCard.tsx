import { motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { Fragment } from 'react';
import { useReducedMotion } from '@/hooks/useReducedMotion';

const STEPS = [
  {
    code: 'MARA / MARM',
    name: 'Material master',
    text: 'Each product’s size, weight and units (box, case, pallet).',
    here: 'Items list: lengthM, widthM, heightM, weightKg',
  },
  {
    code: 'LIKP / LIPS',
    name: 'Outbound deliveries',
    text: 'What goes to which customer: delivery header and its lines.',
    here: 'Order lines with drop stops',
  },
  {
    code: 'EWM',
    name: 'Warehouse management',
    text: 'Bins, stock, picking and staging at the dock.',
    here: 'Inventory page: bins, FEFO, warehouse twin',
  },
  {
    code: 'TM',
    name: 'Transportation management',
    text: 'Chooses vehicles, plans loads and routes, books carriers.',
    here: '3D Load Planner and Green Corridor',
  },
];

/** How the data in LoadLens maps onto the standard tables and modules of a typical ERP (SAP) system. */
export function SapMappingCard() {
  const reduced = useReducedMotion();
  return (
    <div>
      <ol className="flex flex-col gap-2 lg:flex-row lg:items-stretch" aria-label="Data flow from master data to load planning">
        {STEPS.map((s, i) => (
          <Fragment key={s.code}>
            {i > 0 && (
              <li aria-hidden="true" className="flex items-center justify-center text-primary">
                <ArrowRight className="size-5 rotate-90 lg:rotate-0" />
              </li>
            )}
            <motion.li
              className="flex-1 rounded-lg border p-3"
              initial={reduced ? false : { opacity: 0, x: -14 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.2 }}
            >
              <div className="font-mono text-sm font-semibold text-primary">{s.code}</div>
              <div className="text-sm font-medium">{s.name}</div>
              <p className="mt-1 text-xs text-muted-foreground">{s.text}</p>
              <div className="mt-2 rounded-md bg-muted/50 px-2 py-1 text-[11px]">
                <span className="text-muted-foreground">In LoadLens: </span>
                {s.here}
              </div>
            </motion.li>
          </Fragment>
        ))}
      </ol>
      <p className="mt-3 text-[11px] text-muted-foreground">
        Table and module names are the standard ones used in SAP ERP and S/4HANA, given only to help people who work with those systems
        relate the concepts. LoadLens has no connection to, and is not endorsed by, SAP SE.
      </p>
    </div>
  );
}
