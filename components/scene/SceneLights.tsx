export function SceneLights() {
  return (
    <>
      <ambientLight intensity={0.2} color="#98b7e2" />
      <directionalLight
        intensity={1.1}
        position={[5.6, 8.4, 2.8]}
        color="#77e7ff"
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
      />
      <directionalLight intensity={0.45} position={[-7, 4, -6]} color="#93c5fd" />
      <pointLight intensity={2.2} distance={11} position={[0, 1.7, 0.2]} color="#22d3ee" castShadow />
      <pointLight intensity={1.5} distance={13} position={[0.2, 1.55, -2.2]} color="#8b5cf6" />
      <pointLight intensity={1.3} distance={11} position={[0.1, 1.5, -6.1]} color="#34d399" />
      <pointLight intensity={0.9} distance={18} position={[4.8, 1.8, -3.8]} color="#67e8f9" />
      <pointLight intensity={0.75} distance={18} position={[-4.8, 1.8, -3.8]} color="#a78bfa" />
      <spotLight intensity={1.15} angle={0.36} penumbra={0.45} position={[-5.8, 7.6, 3.2]} color="#38bdf8" />
    </>
  );
}
