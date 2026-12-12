import type { Vehicle } from '@/types/domain';

/**
 * Side-profile thumbnail drawn in SVG, scaled to the cargo length. Cheaper than one WebGL
 * canvas per vehicle and still shows the body type, cab and axle layout at a glance.
 */
export function VehicleThumb({ vehicle: v, cab = '#F26B1D' }: { vehicle: Vehicle; cab?: string }) {
  const semi = (v.kingpinPosM ?? -1) >= 0;
  const van = v.kind === 'VAN';
  const container = v.kind === 'CONTAINER';
  const reefer = !!v.reefer;
  const scale = 76 / 13.6;
  const bodyL = Math.max(16, v.innerLengthM * scale);
  const bodyH = Math.max(10, v.innerHeightM * 7);
  const cabW = van ? 9 : 12;
  const x0 = 4;
  const bodyX = x0 + cabW + (semi ? 1 : 0.5);
  const ground = 34;
  const deck = ground - (van ? 6 : 9);
  const wheel = (cx: number) => (
    <circle
      key={cx}
      cx={cx}
      cy={ground - 3}
      r={3}
      className="fill-slate-800 stroke-slate-400"
      strokeWidth={0.6}
    />
  );
  const rearAxles = semi ? [bodyX + bodyL - 12, bodyX + bodyL - 5] : [bodyX + bodyL - 7];
  const body = container ? '#7c8ea3' : reefer ? '#e6edf3' : v.model === 'CURTAINSIDE' ? '#9fb3c8' : '#cbd5e1';

  return (
    <svg viewBox="0 0 96 38" className="h-9 w-24 shrink-0" aria-hidden="true">
      {/* body */}
      <rect
        x={bodyX}
        y={deck - bodyH}
        width={bodyL}
        height={bodyH}
        rx={van ? 3 : 1}
        fill={body}
        stroke="#64748b"
        strokeWidth={0.6}
      />
      {container && (
        <g stroke="#5b6b7d" strokeWidth={0.5}>
          {Array.from({ length: Math.floor(bodyL / 3) }, (_, i) => (
            <line
              key={i}
              x1={bodyX + 1.5 + i * 3}
              x2={bodyX + 1.5 + i * 3}
              y1={deck - bodyH + 1}
              y2={deck - 1}
            />
          ))}
        </g>
      )}
      {reefer && <rect x={bodyX - 1} y={deck - bodyH + 2} width={3} height={bodyH * 0.45} fill="#94a3b8" />}
      {v.compartments?.length ? (
        <g stroke="#0d9488" strokeWidth={0.8} strokeDasharray="1.5 1">
          {v.compartments.slice(1).map((c) => (
            <line
              key={c.id}
              x1={bodyX + c.fromM * scale}
              x2={bodyX + c.fromM * scale}
              y1={deck - bodyH}
              y2={deck}
            />
          ))}
        </g>
      ) : null}
      {/* chassis */}
      <rect x={x0 + 2} y={deck} width={bodyX + bodyL - x0 - 2} height={1.6} fill="#334155" />
      {/* cab */}
      <path
        d={
          van
            ? `M${x0} ${deck} L${x0} ${deck - bodyH * 0.55} Q${x0 + 2} ${deck - bodyH} ${x0 + cabW} ${deck - bodyH} L${x0 + cabW} ${deck} Z`
            : `M${x0} ${deck + 1} L${x0} ${deck - 15} L${x0 + cabW} ${deck - 15} L${x0 + cabW} ${deck + 1} Z`
        }
        fill={cab}
      />
      <rect
        x={x0 + 1}
        y={van ? deck - bodyH * 0.8 : deck - 13.5}
        width={van ? 5 : 6}
        height={van ? 4 : 5}
        rx={0.6}
        fill="#1e293b"
        opacity={0.85}
      />
      {wheel(x0 + 5)}
      {semi && wheel(x0 + cabW - 1)}
      {rearAxles.map(wheel)}
    </svg>
  );
}
