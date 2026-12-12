/** Centre of gravity of a set of boxes, assuming uniform density per box. */
export interface MassBox {
  x: number;
  y: number;
  z: number;
  l: number;
  w: number;
  h: number;
  weightKg: number;
}

export interface Cog {
  x: number;
  y: number;
  z: number;
  totalKg: number;
}

export function centreOfGravity(boxes: MassBox[]): Cog {
  let m = 0;
  let sx = 0;
  let sy = 0;
  let sz = 0;
  for (const b of boxes) {
    m += b.weightKg;
    sx += b.weightKg * (b.x + b.l / 2);
    sy += b.weightKg * (b.y + b.w / 2);
    sz += b.weightKg * (b.z + b.h / 2);
  }
  if (m === 0) return { x: 0, y: 0, z: 0, totalKg: 0 };
  return { x: sx / m, y: sy / m, z: sz / m, totalKg: m };
}
