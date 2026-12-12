import { Pause, Play, RotateCcw, SkipBack, SkipForward, StepBack, StepForward } from 'lucide-react';
import type { ReactElement } from 'react';
import { Button } from '@/components/ui/button';
import { describePosition } from '@/engine/packing';
import type { useLoadPlayer } from '@/hooks/useLoadPlayer';
import { SPEEDS, type Speed } from '@/hooks/useLoadPlayer';
import type { Item, Placement, Vehicle } from '@/types/domain';

type Player = ReturnType<typeof useLoadPlayer>;

/** Loader instruction for one step, e.g. "Step 14: Pallet P-07, place at front-left, bottom layer". */
function loaderInstruction(p: Placement, item: Item | undefined, v: Vehicle): string {
  return `Step ${p.loadStep}: ${item ? `${item.name} ${item.sku}` : p.itemId}, place at ${describePosition(p, v)}`;
}

interface Props {
  player: Player;
  current: Placement | undefined;
  item: Item | undefined;
  vehicle: Vehicle;
  onReplayDrive: () => void;
}

export function LoadSequencePlayer({ player, current, item, vehicle, onReplayDrive }: Props) {
  const text = current ? loaderInstruction(current, item, vehicle) : '';
  const cut = text.indexOf(':') + 1;
  return (
    <div className="space-y-2">
      <p className="min-h-5 text-xs" aria-live="polite">
        {current ? (
          <>
            <span className="font-semibold tabular">{text.slice(0, cut)}</span>
            {text.slice(cut)}
          </>
        ) : player.step === 0 ? (
          <span className="text-muted-foreground">Empty vehicle. Press play to watch the load sequence.</span>
        ) : (
          <span className="text-muted-foreground">Fully loaded: {player.total} boxes.</span>
        )}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-0.5" role="group" aria-label="Load sequence controls">
          <IconBtn label="Empty vehicle" onClick={player.toStart} icon={<SkipBack />} />
          <IconBtn label="Previous box" onClick={player.prev} icon={<StepBack />} />
          {player.playing ? (
            <IconBtn label="Pause" onClick={player.pause} icon={<Pause />} />
          ) : (
            <IconBtn label="Play load sequence" onClick={player.play} icon={<Play />} />
          )}
          <IconBtn label="Next box" onClick={player.next} icon={<StepForward />} />
          <IconBtn label="Fully loaded" onClick={player.toEnd} icon={<SkipForward />} />
          <IconBtn label="Replay drive-in" onClick={onReplayDrive} icon={<RotateCcw />} />
        </div>
        <input
          type="range"
          min={0}
          max={player.total}
          value={player.step}
          onChange={(e) => player.setStep(Number(e.target.value))}
          className="min-w-24 flex-1 accent-primary"
          aria-label="Load step"
          aria-valuetext={`Step ${player.step} of ${player.total}`}
        />
        <span className="w-14 text-right text-xs tabular">
          {player.step}/{player.total}
        </span>
        <select
          aria-label="Playback speed"
          value={player.speed}
          onChange={(e) => player.setSpeed(Number(e.target.value) as Speed)}
          className="h-8 rounded-md border bg-background px-2 text-xs"
        >
          {SPEEDS.map((s) => (
            <option key={s} value={s}>
              {s}×
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}

function IconBtn({ label, onClick, icon }: { label: string; onClick: () => void; icon: ReactElement }) {
  return (
    <Button size="icon" variant="ghost" className="size-8" onClick={onClick} aria-label={label} title={label}>
      {icon}
    </Button>
  );
}
