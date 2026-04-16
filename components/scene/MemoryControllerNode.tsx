"use client";

import { Html } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useRef, useState } from "react";
import { Group } from "three";

interface MemoryControllerNodeProps {
  showLabel: boolean;
  revealProgress?: number;
  setupLabel?: string;
  isFocused?: boolean;
  dimmed?: boolean;
  animationSpeed?: number;
  onHover: (entered: boolean) => void;
  onSelect: () => void;
}

export function MemoryControllerNode({
  showLabel,
  revealProgress = 1,
  setupLabel,
  isFocused = false,
  dimmed = false,
  animationSpeed = 1,
  onHover,
  onSelect
}: MemoryControllerNodeProps) {
  const ringRef = useRef<Group>(null);
  const rootRef = useRef<Group>(null);
  const [isHovered, setIsHovered] = useState(false);

  useFrame((state, delta) => {
    const speed = Math.max(0.4, animationSpeed);
    if (rootRef.current) {
      const reveal = Math.max(0, Math.min(1, revealProgress));
      const targetScale = (isFocused ? 1.12 : isHovered ? 1.04 : 1) * reveal;
      rootRef.current.scale.x += (targetScale - rootRef.current.scale.x) * Math.min(delta * (8 * speed), 1);
      rootRef.current.scale.y += (targetScale - rootRef.current.scale.y) * Math.min(delta * (8 * speed), 1);
      rootRef.current.scale.z += (targetScale - rootRef.current.scale.z) * Math.min(delta * (8 * speed), 1);
      rootRef.current.position.y += ((0.86 + (1 - reveal) * 0.8) - rootRef.current.position.y) * Math.min(delta * (9 * speed), 1);
    }

    if (ringRef.current) {
      ringRef.current.rotation.y += delta * (0.9 * speed);
      ringRef.current.rotation.x = Math.sin(state.clock.elapsedTime * (0.6 * speed)) * 0.15;
      const target = isHovered ? 1.08 : 1;
      ringRef.current.scale.x += (target - ringRef.current.scale.x) * Math.min(delta * (8 * speed), 1);
      ringRef.current.scale.y += (target - ringRef.current.scale.y) * Math.min(delta * (8 * speed), 1);
      ringRef.current.scale.z += (target - ringRef.current.scale.z) * Math.min(delta * (8 * speed), 1);
    }
  });

  const dimOpacity = dimmed ? 0.33 : 1;

  return (
    <group
      ref={rootRef}
      position={[0, 1.65, -2.2]}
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
      <mesh castShadow receiveShadow>
        <cylinderGeometry args={[0.82, 1.02, 0.2, 6]} />
        <meshStandardMaterial color="#171b31" metalness={0.9} roughness={0.2} emissive="#2e3a8c" emissiveIntensity={isFocused ? 0.82 : 0.34} transparent opacity={dimOpacity} />
      </mesh>

      <mesh position={[0, 0.13, 0]} castShadow>
        <cylinderGeometry args={[0.58, 0.64, 0.12, 10]} />
        <meshStandardMaterial color="#131b2d" metalness={0.88} roughness={0.18} emissive="#1d4ed8" emissiveIntensity={0.34} transparent opacity={dimOpacity} />
      </mesh>

      <group ref={ringRef}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.82, 0.03, 12, 42]} />
          <meshStandardMaterial color="#6366f1" emissive="#8b5cf6" emissiveIntensity={0.82} metalness={0.42} roughness={0.16} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, Math.PI / 2]}>
          <torusGeometry args={[0.58, 0.022, 12, 34]} />
          <meshStandardMaterial color="#22d3ee" emissive="#22d3ee" emissiveIntensity={0.76} metalness={0.25} roughness={0.14} />
        </mesh>

        {Array.from({ length: 6 }).map((_, spoke) => {
          const angle = (spoke / 6) * Math.PI * 2;
          return (
            <mesh key={`spoke-${spoke}`} position={[Math.cos(angle) * 0.3, 0, Math.sin(angle) * 0.3]} rotation={[0, -angle, 0]}>
              <boxGeometry args={[0.42, 0.02, 0.05]} />
              <meshStandardMaterial color="#1d4ed8" emissive="#38bdf8" emissiveIntensity={0.46} metalness={0.35} roughness={0.2} />
            </mesh>
          );
        })}
      </group>

      <mesh position={[0, 0.12, 0]} castShadow>
        <sphereGeometry args={[0.14, 18, 18]} />
        <meshStandardMaterial color="#dbeafe" emissive="#67e8f9" emissiveIntensity={isHovered ? 1.7 : 1.1} metalness={0.2} roughness={0.06} />
      </mesh>

      <mesh position={[0, 0.12, 0]}>
        <torusGeometry args={[0.2, 0.016, 10, 28]} />
        <meshStandardMaterial color="#a78bfa" emissive="#a78bfa" emissiveIntensity={isFocused ? 1.18 : 0.75} metalness={0.2} roughness={0.12} />
      </mesh>

      {showLabel || setupLabel ? (
        <Html distanceFactor={8} position={[0, 1, 0]}>
          <div className="rounded-md border border-violet-300/30 bg-slate-950/80 px-2 py-1 text-[11px] text-violet-100">{setupLabel ?? "memory interleaving"}</div>
        </Html>
      ) : null}
    </group>
  );
}
