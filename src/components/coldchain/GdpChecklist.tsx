import { ClipboardCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { CompartmentTrace } from '@/engine/coldchain/trip';
import { inBand } from '@/engine/coldchain/tempClasses';
import { formatTempRange } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useAppStore } from '@/store/useAppStore';
import { emptyGdp } from '@/store/slices/coldchainSlice';

interface Props {
  shipmentId: string;
  /** Trace the dispatch / receipt temperatures are checked against (the product compartment). */
  trace: CompartmentTrace;
  confirmedExcursions: number;
  tripDone: boolean;
}

/** Good Distribution Practice checklist for one shipment. Saved in this browser only. */
export function GdpChecklist({ shipmentId, trace, confirmedExcursions, tripDone }: Props) {
  const rec = useAppStore((s) => s.coldchain.gdp[shipmentId]) ?? emptyGdp;
  const update = useAppStore((s) => s.updateGdp);
  const set = (patch: Partial<typeof rec>) => update(shipmentId, patch);
  const first = trace.readings[0]?.tempC;
  const last = trace.readings[trace.readings.length - 1]?.tempC;
  const band = trace.band;
  const tempOk = (v: number | null) => v !== null && inBand(v, band);
  const needsReport = confirmedExcursions > 0;

  const checks = [
    rec.preCooled,
    rec.loggerActive,
    rec.sensorCalibrated,
    rec.sealNumber.trim().length >= 4,
    tempOk(rec.dispatchTempC),
    tempOk(rec.receiptTempC),
    !needsReport || rec.excursionReportFiled,
  ];
  const done = checks.filter(Boolean).length;
  const status =
    needsReport && !rec.excursionReportFiled
      ? {
          text: 'Hold: excursion report missing',
          cls: 'border-red-500/50 bg-red-500/10 text-red-600 dark:text-red-400',
        }
      : done === checks.length
        ? { text: 'Ready to release', cls: 'border-primary/40 bg-primary/10 text-primary' }
        : {
            text: `${checks.length - done} item(s) open`,
            cls: 'border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-400',
          };

  const box = (key: 'preCooled' | 'loggerActive' | 'sensorCalibrated', label: string, hint: string) => (
    <li>
      <label className="flex cursor-pointer items-start gap-2">
        <input
          type="checkbox"
          className="mt-0.5 size-4 accent-primary"
          checked={rec[key]}
          onChange={(e) => set({ [key]: e.target.checked })}
        />
        <span>
          {label}
          <span className="block text-muted-foreground">{hint}</span>
        </span>
      </label>
    </li>
  );

  const temp = (
    key: 'dispatchTempC' | 'receiptTempC',
    label: string,
    fill: number | undefined,
    enabled: boolean,
  ) => {
    const v = rec[key];
    return (
      <li className="flex flex-wrap items-center gap-2">
        <span
          className={cn(
            'size-4 shrink-0 rounded-full border-2',
            tempOk(v)
              ? 'border-primary bg-primary'
              : v === null
                ? 'border-muted-foreground'
                : 'border-red-500',
          )}
          aria-hidden="true"
        />
        <label className="flex flex-1 items-center gap-2">
          {label}
          <input
            type="number"
            step={0.1}
            value={v ?? ''}
            disabled={!enabled}
            onChange={(e) => set({ [key]: e.target.value === '' ? null : Number(e.target.value) })}
            className="w-20 rounded border bg-background px-1.5 py-0.5 tabular disabled:opacity-50"
            aria-invalid={v !== null && !tempOk(v)}
          />
          °C
        </label>
        {fill !== undefined && enabled && (
          <Button
            size="sm"
            variant="ghost"
            className="h-6 px-2 text-[11px]"
            onClick={() => set({ [key]: fill })}
          >
            From logger
          </Button>
        )}
        {v !== null && !tempOk(v) && (
          <span className="w-full text-red-500">Outside {formatTempRange(band.minC, band.maxC)}.</span>
        )}
      </li>
    );
  };

  return (
    <div className="space-y-3 text-xs">
      <div
        className={cn('flex items-center gap-2 rounded-md border p-2 font-medium', status.cls)}
        role="status"
      >
        <ClipboardCheck className="size-4" aria-hidden="true" />
        {shipmentId}: {status.text}
        <span className="ml-auto tabular">
          {done}/{checks.length}
        </span>
      </div>
      <ul className="space-y-2.5">
        {box('preCooled', 'Vehicle pre-cooled', 'Body at set point before loading starts.')}
        {box('loggerActive', 'Data logger active', 'Started and recording at 1-minute intervals.')}
        {box('sensorCalibrated', 'Sensor calibrated', 'Calibration certificate in date.')}
        <li className="flex items-center gap-2">
          <span
            className={cn(
              'size-4 shrink-0 rounded-full border-2',
              rec.sealNumber.trim().length >= 4 ? 'border-primary bg-primary' : 'border-muted-foreground',
            )}
            aria-hidden="true"
          />
          <label className="flex flex-1 items-center gap-2">
            Seal number
            <input
              value={rec.sealNumber}
              onChange={(e) => set({ sealNumber: e.target.value.toUpperCase().slice(0, 16) })}
              placeholder="e.g. SL-48213"
              className="w-32 rounded border bg-background px-1.5 py-0.5"
            />
          </label>
        </li>
        {temp('dispatchTempC', 'Temperature at dispatch', first, true)}
        {temp('receiptTempC', 'Temperature at receipt', last, tripDone)}
        <li>
          <label className={cn('flex items-start gap-2', needsReport ? 'cursor-pointer' : 'opacity-60')}>
            <input
              type="checkbox"
              className="mt-0.5 size-4 accent-primary"
              checked={rec.excursionReportFiled}
              disabled={!needsReport}
              onChange={(e) => set({ excursionReportFiled: e.target.checked })}
            />
            <span>
              Excursion report filed
              <span className="block text-muted-foreground">
                {needsReport
                  ? `${confirmedExcursions} confirmed excursion(s) on this trip: report, quarantine and QA decision required.`
                  : 'Not required: no confirmed excursion so far.'}
              </span>
            </span>
          </label>
        </li>
      </ul>
      <p className="text-[11px] text-muted-foreground">
        Illustrative checklist based on common GDP practice; your quality system defines the real one.
      </p>
    </div>
  );
}
