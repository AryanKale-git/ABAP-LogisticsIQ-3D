/** Studio-style lighting: soft sky/ground fill plus one shadow-casting key light. No HDRI downloads. */
export function Lighting({ dark }: { dark: boolean }) {
  return (
    <>
      <hemisphereLight
        args={[dark ? '#cfe3ff' : '#ffffff', dark ? '#1a1f27' : '#d9dde3', dark ? 1.1 : 1.4]}
      />
      <directionalLight
        position={[8, 14, 10]}
        intensity={dark ? 1.6 : 2}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-14}
        shadow-camera-right={22}
        shadow-camera-top={12}
        shadow-camera-bottom={-12}
        shadow-bias={-0.0004}
      />
      <directionalLight position={[-10, 6, -8]} intensity={dark ? 0.45 : 0.6} />
    </>
  );
}
