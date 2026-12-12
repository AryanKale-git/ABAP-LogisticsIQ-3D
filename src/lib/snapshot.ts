/**
 * Snapshot of the 3D plan canvas as a JPEG data URL. Works because the canvas is created with
 * preserveDrawingBuffer. Returns null when no 3D view is on screen.
 */
export function snapshotPlanCanvas(selector = '[data-plan-canvas] canvas'): string | null {
  const canvas = document.querySelector<HTMLCanvasElement>(selector);
  if (!canvas || canvas.width === 0) return null;
  try {
    return canvas.toDataURL('image/jpeg', 0.88);
  } catch {
    return null;
  }
}
