import { Grid } from '@react-three/drei';

/** Faint 1 m grid around the truck for scale. The floor itself is the warehouse's; the key light casts the truck's shadow. */
export function Ground({ dark, centreX }: { dark: boolean; centreX: number }) {
  return (
    <group>
      <Grid
        position={[centreX, 0.001, 0]}
        args={[44, 10]}
        cellSize={1}
        sectionSize={5}
        cellColor={dark ? '#202834' : '#d3d8df'}
        sectionColor={dark ? '#2b3644' : '#c2c8d1'}
        fadeDistance={40}
        fadeStrength={1.5}
        infiniteGrid={false}
      />
    </group>
  );
}
