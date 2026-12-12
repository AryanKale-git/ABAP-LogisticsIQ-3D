import { Canvas } from '@react-three/fiber';
import { Suspense, type ReactNode } from 'react';
import { isSoftwareRenderer } from '@/lib/gpu';
import { cn } from '@/lib/utils';

interface Props {
  children: ReactNode;
  /** Accessible name of the 3D view. */
  label: string;
  /** Text description of what the 3D view shows, for screen readers. */
  summary: string;
  className?: string;
}

/**
 * The WebGL canvas. Exposed to assistive tech as an image with a text summary of the plan.
 * preserveDrawingBuffer lets the planner snapshot the view into the PDF load sheet. On software WebGL
 * (no GPU) it renders at 1× pixel ratio without shadows or antialiasing.
 */
export function Scene({ children, label, summary, className }: Props) {
  const lite = isSoftwareRenderer();
  const summaryId = `scene-summary-${label.replace(/\W+/g, '-').toLowerCase()}`;
  return (
    <div
      className={cn('relative h-full w-full', className)}
      role="img"
      aria-label={label}
      aria-describedby={summaryId}
    >
      <p id={summaryId} className="sr-only">
        {summary}
      </p>
      <Canvas
        shadows={!lite}
        dpr={lite ? 1 : [1, 2]}
        camera={{ fov: 38, near: 0.1, far: 300, position: [18, 9, 16] }}
        gl={{ preserveDrawingBuffer: true, antialias: !lite }}
      >
        <Suspense fallback={null}>{children}</Suspense>
      </Canvas>
    </div>
  );
}
