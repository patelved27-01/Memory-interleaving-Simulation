export function GridBackground() {
  return (
    <group position={[0, -0.02, 0]}>
      <gridHelper args={[24, 48, "#1e3a8a", "#13213c"]} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.03, 0]}>
        <planeGeometry args={[28, 28]} />
        <meshStandardMaterial color="#040915" transparent opacity={0.85} />
      </mesh>
    </group>
  );
}
