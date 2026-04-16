"use client";

import { Html, RoundedBox } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useRef, useState } from "react";
import { Group, MathUtils, Mesh } from "three";

interface CPUNodeProps {
  showLabel: boolean;
  active: boolean;
  revealProgress?: number;
  setupLabel?: string;
  isFocused?: boolean;
  dimmed?: boolean;
  animationSpeed?: number;
  onHover: (entered: boolean) => void;
  onSelect: () => void;
}

export function CPUNode({
  showLabel,
  active,
  revealProgress = 1,
  setupLabel,
  isFocused = false,
  dimmed = false,
  animationSpeed = 1,
  onHover,
  onSelect
}: CPUNodeProps) {
  const rootRef = useRef<Group>(null);
  const glowRef = useRef<Mesh>(null);
  const coreRef = useRef<Mesh>(null);
  const [isHovered, setIsHovered] = useState(false);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    const speed = Math.max(0.4, animationSpeed);
    if (rootRef.current) {
      const target = isFocused ? 1.12 : isHovered ? 1.05 : 1;
      const reveal = MathUtils.clamp(revealProgress, 0, 1);
      const scaledTarget = target * reveal;
      rootRef.current.scale.x += (scaledTarget - rootRef.current.scale.x) * Math.min(delta * (8 * speed), 1);
      rootRef.current.scale.y += (scaledTarget - rootRef.current.scale.y) * Math.min(delta * (8 * speed), 1);
      rootRef.current.scale.z += (scaledTarget - rootRef.current.scale.z) * Math.min(delta * (8 * speed), 1);
    }

    if (glowRef.current) {
      const material = glowRef.current.material;
      if ("emissiveIntensity" in material) {
        material.emissiveIntensity = ((active ? 0.55 : 0.25) + Math.sin(t * (2.4 * speed)) * 0.08 + (isHovered ? 0.2 : 0)) * (isFocused ? 1.45 : 1) * (dimmed ? 0.45 : 1);
      }
    }

    if (coreRef.current) {
      const material = coreRef.current.material;
      if ("emissiveIntensity" in material) {
        material.emissiveIntensity = ((active ? 1.05 : 0.5) + Math.sin(t * (3.2 * speed)) * 0.24 + (isHovered ? 0.28 : 0)) * (isFocused ? 1.38 : 1) * (dimmed ? 0.55 : 1);
      }
    }
  });

  const dimOpacity = dimmed ? 0.35 : 1;

  return (
    <group
      ref={rootRef}
      position={[0, 0.82, 0]}
      onPointerOver={() => {
        if (revealProgress < 0.95) return;
        setIsHovered(true);
        onHover(true);
      }}
      onPointerOut={() => {
        setIsHovered(false);
        onHover(false);
      }}
      onClick={() => {
        if (revealProgress >= 0.95) {
          onSelect();
        }
      }}
    >
      <RoundedBox args={[2.5, 0.16, 1.9]} radius={0.08} smoothness={4} receiveShadow castShadow>
        <meshStandardMaterial color="#090f1b" metalness={0.92} roughness={0.24} transparent opacity={dimOpacity} />
      </RoundedBox>

      <RoundedBox args={[2.06, 0.14, 1.52]} radius={0.06} smoothness={4} position={[0, 0.14, 0]} receiveShadow castShadow>
        <meshStandardMaterial color="#141d2f" metalness={0.88} roughness={0.26} transparent opacity={dimOpacity} />
      </RoundedBox>

      <RoundedBox args={[1.44, 0.11, 1.06]} radius={0.035} smoothness={5} position={[0, 0.255, 0]} receiveShadow castShadow>
        <meshStandardMaterial color="#0f1628" metalness={0.86} roughness={0.22} emissive="#1d4ed8" emissiveIntensity={0.18} transparent opacity={dimOpacity} />
      </RoundedBox>

      <RoundedBox args={[1.02, 0.08, 0.74]} radius={0.03} smoothness={6} position={[0, 0.34, 0]} receiveShadow castShadow>
        <meshStandardMaterial color="#b8c3d4" metalness={0.96} roughness={0.12} emissive="#0b1322" emissiveIntensity={0.28} transparent opacity={dimOpacity} />
      </RoundedBox>

      <mesh ref={glowRef} position={[0, 0.37, 0]} castShadow>
        <torusGeometry args={[0.46, 0.022, 14, 42]} />
        <meshStandardMaterial color="#22d3ee" emissive="#22d3ee" emissiveIntensity={0.55} metalness={0.55} roughness={0.18} />
      </mesh>

      {Array.from({ length: 8 }).map((_, i) => (
        <mesh key={`trace-top-${i}`} position={[-0.82 + i * 0.235, 0.365, 0.57]}>
          <planeGeometry args={[0.12, 0.014]} />
          <meshStandardMaterial color="#38bdf8" emissive="#38bdf8" emissiveIntensity={0.34} />
        </mesh>
      ))}

      {Array.from({ length: 6 }).map((_, i) => (
        <mesh key={`trace-side-${i}`} position={[-0.62 + i * 0.25, 0.365, -0.57]}>
          <planeGeometry args={[0.1, 0.012]} />
          <meshStandardMaterial color="#0ea5e9" emissive="#0ea5e9" emissiveIntensity={0.3} />
        </mesh>
      ))}

      {Array.from({ length: 10 }).map((_, i) => (
        <mesh key={`pin-left-${i}`} position={[-1.16, 0.14, -0.78 + i * 0.17]}>
          <boxGeometry args={[0.05, 0.02, 0.08]} />
          <meshStandardMaterial color="#8f9db0" metalness={0.96} roughness={0.18} />
        </mesh>
      ))}

      {Array.from({ length: 10 }).map((_, i) => (
        <mesh key={`pin-right-${i}`} position={[1.16, 0.14, -0.78 + i * 0.17]}>
          <boxGeometry args={[0.05, 0.02, 0.08]} />
          <meshStandardMaterial color="#8f9db0" metalness={0.96} roughness={0.18} />
        </mesh>
      ))}

      <mesh ref={coreRef} position={[0, 0.382, 0]}>
        <cylinderGeometry args={[0.13, 0.13, 0.03, 6]} />
        <meshStandardMaterial color="#67e8f9" emissive="#67e8f9" emissiveIntensity={active ? 1.05 : 0.5} metalness={0.45} roughness={0.16} />
      </mesh>

      {showLabel || setupLabel ? (
        <Html distanceFactor={8} position={[0, 1.12, 0]}>
          <div className="rounded-md border border-cyan-300/30 bg-slate-950/80 px-2 py-1 text-[11px] text-cyan-100">{setupLabel ?? "CPU"}</div>
        </Html>
      ) : null}
    </group>
  );
}
