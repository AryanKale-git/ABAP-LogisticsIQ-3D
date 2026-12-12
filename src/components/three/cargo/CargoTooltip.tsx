import { Html } from '@react-three/drei';
import { tempClasses } from '@/data';
import { formatKg } from '@/lib/format';
import type { Item, Placement, Vehicle } from '@/types/domain';
import { boxCentre } from '../coords';

interface Props {
  placement: Placement;
  item: Item | undefined;
  vehicle: Vehicle;
  dropStop?: number;
}

/** Hover card for one box: SKU, weight, temperature class, stop and load step. */
export function CargoTooltip({ placement: p, item, vehicle, dropStop }: Props) {
  const [x, y, z] = boxCentre(p, vehicle);
  const temp = tempClasses.find((t) => t.id === item?.tempClass);
  return (
    <Html
      position={[x, y + p.h / 2 + 0.15, z]}
      center
      zIndexRange={[20, 0]}
      style={{ pointerEvents: 'none' }}
    >
      <div className="w-52 rounded-lg border bg-popover/95 p-2.5 text-xs text-popover-foreground shadow-lg backdrop-blur">
        <div className="font-semibold">
          {item?.sku ?? p.itemId} <span className="font-normal text-muted-foreground">#{p.instance}</span>
        </div>
        <div className="truncate text-muted-foreground">{item?.name}</div>
        <dl className="mt-1.5 grid grid-cols-2 gap-x-2 gap-y-0.5 tabular">
          <dt className="text-muted-foreground">Weight</dt>
          <dd>{item ? formatKg(item.weightKg, 1) : '-'}</dd>
          <dt className="text-muted-foreground">Temp</dt>
          <dd>{temp?.label ?? item?.tempClass}</dd>
          {dropStop !== undefined && (
            <>
              <dt className="text-muted-foreground">Stop</dt>
              <dd>{dropStop}</dd>
            </>
          )}
          <dt className="text-muted-foreground">Load step</dt>
          <dd>{p.loadStep}</dd>
          {item?.fragile && <dd className="col-span-2 text-warning">Fragile</dd>}
          {item?.hazmatClass && <dd className="col-span-2 text-warning">UN class {item.hazmatClass}</dd>}
          {item?.priority === 'CRITICAL' && (
            <dd className="col-span-2 text-destructive">Critical priority</dd>
          )}
        </dl>
      </div>
    </Html>
  );
}
