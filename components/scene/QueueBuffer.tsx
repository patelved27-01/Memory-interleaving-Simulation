"use client";

import { Html } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useRef, useState } from "react";
import { Group } from "three";

interface QueueBufferProps {
  count: number;
  showLabel: boolean;
  revealProgress?: number;
  setupLabel?: string;
  visibleSlots?: number;
  isFocused?: boolean;
  dimmed?: boolean;
  animationSpeed?: number;
  onHover: (entered: boolean) => void;
  onSelect: () => void;
}

export function QueueBuffer({
  count,
  showLabel,
  revealProgress = 1,
  setupLabel,
  visibleSlots = 10,
  isFocused = false,
  dimmed = false,
  animationSpeed = 1,
  onHover,
  onSelect
}: QueueBufferProps) {
  const rootRef = useRef<Group>(null);
  const [isHovered, setIsHovered] = useState(false);
  const occupied = Math.min(count, 10);

  useFrame((state, delta) => {
    if (!rootRef.current) return;
    const speed = Math.max(0.4, animationSpeed);
    const reveal = Math.max(0, Math.min(1, revealProgress));
    const target = (isFocused ? 1.1 : isHovered ? 1.05 : 1) * reveal;
    rootRef.current.scale.x += (target - rootRef.current.scale.x) * Math.min(delta * (9 * speed), 1);
    rootRef.current.scale.y += (target - rootRef.current.scale.y) * Math.min(delta * (9 * speed), 1);
    rootRef.current.scale.z += (target - rootRef.current.scale.z) * Math.min(delta * (9 * speed), 1);

    rootRef.current.position.y = 0.3 + Math.sin(state.clock.elapsedTime * (1.8 * speed)) * 0.015 + (1 - reveal) * 0.6;
  });

  const dimOpacity = dimmed ? 0.34 : 1;

  return (
    <group
      ref={rootRef}
      position={[-3.2, 0.3, -2.3]}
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
        <cylinderGeometry args={[1.16, 1.16, 0.14, 8]} />
        <meshStandardMaterial color="#0d1626" emissive="#1e3a8a" emissiveIntensity={isFocused ? 0.84 : 0.34} metalness={0.7} roughness={0.3} transparent opacity={0.65 * dimOpacity} />
      </mesh>

      <mesh position={[0, 0.09, 0]}>
        <torusGeometry args={[1.04, 0.022, 10, 48]} />
        <meshStandardMaterial color="#22d3ee" emissive="#22d3ee" emissiveIntensity={isHovered || isFocused ? 0.95 : 0.55} metalness={0.2} roughness={0.22} transparent opacity={dimOpacity} />
      </mesh>

      {Array.from({ length: Math.min(10, Math.max(0, visibleSlots)) }).map((_, slotIdx) => (
        <mesh key={`slot-${slotIdx}`} position={[-0.72 + slotIdx * 0.16, 0.105, 0]}>
          <boxGeometry args={[0.115, 0.022, 0.38]} />
          <meshStandardMaterial
            color={slotIdx < occupied ? "#93c5fd" : "#1e293b"}
            emissive={slotIdx < occupied ? "#38bdf8" : "#0f172a"}
            emissiveIntensity={slotIdx < occupied ? 0.9 : 0.12}
            metalness={0.4}
            roughness={0.5}
          />
        </mesh>
      ))}

      {Array.from({ length: occupied }).map((_, idx) => (
        <mesh key={idx} position={[-0.72 + idx * 0.16, 0.18 + Math.floor(idx / 5) * 0.05, 0]} castShadow>
          <capsuleGeometry args={[0.028, 0.05, 4, 8]} />
          <meshStandardMaterial color="#fde68a" emissive="#f59e0b" emissiveIntensity={1} metalness={0.12} roughness={0.16} />
        </mesh>
      ))}
      {showLabel || setupLabel ? (
        <Html distanceFactor={8} position={[0, 0.6, 0]}>
          <div className="rounded-md border border-amber-300/30 bg-slate-950/80 px-2 py-1 text-[11px] text-amber-100">{setupLabel ?? "queue buffer"}</div>
        </Html>
      ) : null}
    </group>
  );
}
