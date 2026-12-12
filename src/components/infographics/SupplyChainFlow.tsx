import { motion } from 'framer-motion';
import { ClipboardList, Factory, PackageCheck, RotateCcw, ShoppingCart, Truck, type LucideIcon } from 'lucide-react';
import { Fragment } from 'react';
import { useReducedMotion } from '@/hooks/useReducedMotion';

interface Stage {
  name: string;
  icon: LucideIcon;
  text: string;
}

const STAGES: Stage[] = [
  { name: 'Plan', icon: ClipboardList, text: 'Guess how much customers will want and decide what to buy, make and stock.' },
  { name: 'Source', icon: ShoppingCart, text: 'Buy raw materials and goods from suppliers.' },
  { name: 'Make', icon: Factory, text: 'Turn materials into finished products and pack them.' },
  { name: 'Deliver', icon: Truck, text: 'Store, pick, load and truck the goods to customers. LoadLens lives here.' },
  { name: 'Return', icon: RotateCcw, text: 'Bring back damaged, expired or unwanted goods and empty crates.' },
];

const P2P = [
  { code: 'PR', name: 'Purchase requisition', text: 'Someone inside asks to buy' },
  { code: 'PO', name: 'Purchase order', text: 'The official order sent to the supplier' },
  { code: 'GR', name: 'Goods receipt', text: 'The warehouse checks the goods in' },
  { code: 'Invoice', name: 'Invoice', text: 'The supplier’s bill is matched to PO and GR' },
  { code: 'Payment', name: 'Payment', text: 'The supplier is paid' },
];

function Arrow({ i, vertical }: { i: number; vertical?: boolean }) {
  const reduced = useReducedMotion();
  return (
    <svg
      viewBox="0 0 40 16"
      className={vertical ? 'mx-auto h-8 w-4 rotate-90 text-primary' : 'h-4 w-8 shrink-0 self-center text-primary sm:w-10'}
      aria-hidden="true"
    >
      <motion.path
        d="M2 8 H32"
        stroke="currentColor"
        strokeWidth={2}
        fill="none"
        initial={reduced ? false : { pathLength: 0 }}
        whileInView={{ pathLength: 1 }}
        viewport={{ once: true }}
        transition={{ delay: 0.25 + i * 0.25, duration: 0.4 }}
      />
      <motion.path
        d="M30 3 L38 8 L30 13"
        stroke="currentColor"
        strokeWidth={2}
        fill="none"
        initial={reduced ? false : { opacity: 0 }}
        whileInView={{ opacity: 1 }}
        viewport={{ once: true }}
        transition={{ delay: 0.55 + i * 0.25 }}
      />
    </svg>
  );
}

/** Plan → Source → Make → Deliver → Return, with the procure-to-pay steps inside Source. */
export function SupplyChainFlow() {
  const reduced = useReducedMotion();
  return (
    <div>
      <ol className="flex flex-col gap-1 md:flex-row md:items-stretch" aria-label="Supply chain stages">
        {STAGES.map((s, i) => (
          <Fragment key={s.name}>
            {i > 0 && (
              <li aria-hidden="true" className="flex justify-center">
                <span className="hidden md:flex">
                  <Arrow i={i} />
                </span>
                <span className="md:hidden">
                  <Arrow i={i} vertical />
                </span>
              </li>
            )}
            <motion.li
              className={
                'flex-1 rounded-lg border p-3 ' + (s.name === 'Deliver' ? 'border-primary/60 bg-primary/10' : 'bg-muted/30')
              }
              initial={reduced ? false : { opacity: 0, scale: 0.92 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.25, duration: 0.35 }}
            >
              <s.icon className="size-5 text-primary" aria-hidden="true" />
              <div className="mt-1.5 text-sm font-semibold">{s.name}</div>
              <p className="mt-0.5 text-xs leading-snug text-muted-foreground">{s.text}</p>
            </motion.li>
          </Fragment>
        ))}
      </ol>

      <div className="mt-5 rounded-lg border border-dashed p-3">
        <div className="flex items-center gap-2 text-xs font-medium">
          <PackageCheck className="size-4 text-primary" aria-hidden="true" />
          Inside “Source”: procure-to-pay (P2P), the five steps of buying something
        </div>
        <ol className="mt-3 flex flex-col gap-1 md:flex-row md:items-stretch" aria-label="Procure-to-pay steps">
          {P2P.map((p, i) => (
            <Fragment key={p.code}>
              {i > 0 && (
                <li aria-hidden="true" className="hidden md:flex">
                  <Arrow i={i + 4} />
                </li>
              )}
              <motion.li
                className="min-w-0 flex-1 rounded-md bg-muted/40 px-2.5 py-2"
                initial={reduced ? false : { opacity: 0, y: 10 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: 1.2 + i * 0.2 }}
              >
                <div className="text-sm font-semibold text-primary">{p.code}</div>
                <div className="text-xs font-medium">{p.name}</div>
                <div className="text-[11px] leading-snug text-muted-foreground">{p.text}</div>
              </motion.li>
            </Fragment>
          ))}
        </ol>
      </div>
    </div>
  );
}
