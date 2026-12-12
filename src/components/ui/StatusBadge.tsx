import { AlertTriangle, CheckCircle2, Clock, Info, XCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

export type Status = 'ok' | 'warning' | 'danger' | 'info' | 'pending';

const styles: Record<Status, { cls: string; Icon: typeof Info }> = {
  ok: { cls: 'bg-success/15 text-success', Icon: CheckCircle2 },
  warning: { cls: 'bg-warning/15 text-warning', Icon: AlertTriangle },
  danger: { cls: 'bg-destructive/15 text-destructive', Icon: XCircle },
  info: { cls: 'bg-primary/15 text-primary', Icon: Info },
  pending: { cls: 'bg-muted text-muted-foreground', Icon: Clock },
};

/** Status pill with icon + text, so colour is never the only signal. */
export function StatusBadge({
  status,
  children,
  className,
}: {
  status: Status;
  children: React.ReactNode;
  className?: string;
}) {
  const { cls, Icon } = styles[status];
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium',
        cls,
        className,
      )}
    >
      <Icon className="size-3.5" aria-hidden="true" />
      {children}
    </span>
  );
}
