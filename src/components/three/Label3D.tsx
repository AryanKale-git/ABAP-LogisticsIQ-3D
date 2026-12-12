import { useEffect, useMemo } from 'react';
import { CanvasTexture, SRGBColorSpace } from 'three';

interface Props {
  text: string;
  position: [number, number, number];
  rotation?: [number, number, number];
  /** Text height in metres. */
  size?: number;
  color?: string;
  background?: string;
  /** Face the camera (sprite) instead of a fixed plane. */
  billboard?: boolean;
  glow?: boolean;
}

/**
 * Text drawn on a canvas texture. Works offline (no font downloads, unlike SDF text helpers) and
 * uses the page's own font stack.
 */
export function Label3D({
  text,
  position,
  rotation,
  size = 0.2,
  color = '#e2e8f0',
  background,
  billboard = false,
  glow = false,
}: Props) {
  const { texture, aspect } = useMemo(() => {
    const px = 64;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d')!;
    const font = `600 ${px}px "Inter Variable", system-ui, sans-serif`;
    ctx.font = font;
    const w = Math.ceil(ctx.measureText(text).width + px * 0.6);
    canvas.width = w;
    canvas.height = Math.ceil(px * 1.4);
    const c = canvas.getContext('2d')!;
    if (background) {
      c.fillStyle = background;
      const r = px * 0.25;
      c.beginPath();
      c.roundRect(0, 0, canvas.width, canvas.height, r);
      c.fill();
    }
    c.font = font;
    c.textBaseline = 'middle';
    c.textAlign = 'center';
    if (glow) {
      c.shadowColor = color;
      c.shadowBlur = px * 0.3;
    }
    c.fillStyle = color;
    c.fillText(text, canvas.width / 2, canvas.height / 2);
    const tex = new CanvasTexture(canvas);
    tex.colorSpace = SRGBColorSpace;
    tex.anisotropy = 4;
    return { texture: tex, aspect: canvas.width / canvas.height };
  }, [text, color, background, glow]);

  useEffect(() => () => texture.dispose(), [texture]);

  const h = size * 1.4;
  if (billboard)
    return (
      <sprite position={position} scale={[h * aspect, h, 1]}>
        <spriteMaterial map={texture} transparent depthWrite={false} />
      </sprite>
    );
  return (
    <mesh position={position} rotation={rotation}>
      <planeGeometry args={[h * aspect, h]} />
      <meshBasicMaterial map={texture} transparent depthWrite={false} toneMapped={false} />
    </mesh>
  );
}
