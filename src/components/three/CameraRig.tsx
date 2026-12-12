import { OrbitControls } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import { useEffect, useRef, type ComponentRef } from 'react';

interface Props {
  target: [number, number, number];
  /** Rough size of the vehicle, used to frame it. */
  span: number;
  /** Change this value to re-frame the camera (e.g. a new vehicle). */
  frameKey: string;
}

/** Orbit controls framed on the cargo space; re-frames when frameKey changes. */
export function CameraRig({ target, span, frameKey }: Props) {
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null);
  const camera = useThree((s) => s.camera);
  const aspect = useThree((s) => s.size.width / Math.max(1, s.size.height));

  useEffect(() => {
    // Fit the vehicle's projected length (seen at roughly 40 degrees) into the narrower field of view.
    const vfov = ('fov' in camera ? (camera.fov as number) : 38) * (Math.PI / 180);
    const hfov = 2 * Math.atan(Math.tan(vfov / 2) * aspect);
    const half = (span * 0.85) / 2 + 1;
    const d = Math.max(9, half / Math.tan(Math.min(vfov, hfov) / 2));
    const n = Math.hypot(0.55, 0.45, 0.85);
    camera.position.set(target[0] + (d * 0.55) / n, target[1] + (d * 0.45) / n, (d * 0.85) / n);
    camera.lookAt(...target);
    controls.current?.target.set(...target);
    controls.current?.update();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- re-frame when the vehicle or canvas shape changes
  }, [frameKey, Math.round(aspect * 10)]);

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      target={target}
      enableDamping
      dampingFactor={0.08}
      minDistance={3}
      maxDistance={40}
      maxPolarAngle={Math.PI / 2 - 0.05}
    />
  );
}
