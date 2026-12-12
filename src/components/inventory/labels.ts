import type { Status } from '@/components/ui/StatusBadge';
import type { ReorderStatus } from '@/engine/inventory';

export const REORDER_BADGE: Record<ReorderStatus, { status: Status; text: string }> = {
  REORDER_NOW: { status: 'danger', text: 'Reorder now' },
  REORDER_SOON: { status: 'warning', text: 'Reorder soon' },
  OK: { status: 'ok', text: 'OK' },
};
