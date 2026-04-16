"use client";

import { Html, RoundedBox } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef, useState } from "react";
import { Group, MathUtils } from "three";

interface MemoryBankNodeProps {
  id: number;
  position: [number, number, number];
  state: "idle" | "active" | "conflict" | "queued";
  queue: number;
  showLabel: boolean;
  hbmMode: boolean;
  revealProgress?: number;
  setupLabel?: string;
  isFocused?: boolean;
  dimmed?: boolean;
  animationSpeed?: number;
  activeCell?: { row: number; col: number };
  activeOperation?: "read" | "write";
  activePhase?: "arrival" | "processing" | "completion" | "read-return" | "write-store";
  cinematicInspect?: boolean;
  usageRatio?: number;
  finalUsageMode?: boolean;
  onHover: (entered: boolean) => void;
  onSelect: () => void;
}

const colorByState = {
  idle: "#7c3aed",
  active: "#22c55e",
  conflict: "#ef4444",
  queued: "#f59e0b"
};

const opColor = {
  read: "#3b82f6",
  write: "#a855f7"
};

export function MemoryBankNode({
  id,
  position,
  state,
  queue,
  showLabel,
  hbmMode,
  revealProgress = 1,
  setupLabel,
  isFocused = false,
  dimmed = false,
  animationSpeed = 1,
  activeCell,
  activeOperation,
  activePhase,
  cinematicInspect = false,
  usageRatio = 0,
  finalUsageMode = false,
  onHover,
  onSelect
}: MemoryBankNodeProps) {
  const rootRef = useRef<Group>(null);
  const [isHovered, setIsHovered] = useState(false);
  const gridRows = 6;
  const gridCols = 6;

  const normalizedCell = useMemo(() => {
    if (!activeCell) {
      return undefined;
    }
    return {
      row: ((activeCell.row % gridRows) + gridRows) % gridRows,
      col: ((activeCell.col % gridCols) + gridCols) % gridCols
    };
  }, [activeCell]);

  useFrame((clockState, delta) => {
    const t = clockState.clock.elapsedTime;
    const speed = Math.max(0.4, animationSpeed);
    if (!rootRef.current) return;

    const reveal = Math.max(0, Math.min(1, revealProgress));
    const pulse = state === "active" ? 1 + Math.sin(t * 4.2 + id) * 0.04 : 1;
    const hoverScale = isHovered ? 1.06 : 1;
    const conflictPulse = state === "conflict" ? 1 + Math.sin(t * 16) * 0.08 : 1;
    const macroScale = cinematicInspect ? 1.34 : 1;
    const target = pulse * hoverScale * conflictPulse * (isFocused ? 1.16 : 1) * macroScale * reveal;

    rootRef.current.scale.x += (target - rootRef.current.scale.x) * Math.min(delta * (7 * speed), 1);
    rootRef.current.scale.y += (target - rootRef.current.scale.y) * Math.min(delta * (7 * speed), 1);
    rootRef.current.scale.z += (target - rootRef.current.scale.z) * Math.min(delta * (7 * speed), 1);
    rootRef.current.position.y += ((position[1] + (1 - reveal) * 1.1) - rootRef.current.position.y) * Math.min(delta * (6 * speed), 1);
  });

  const yScale = hbmMode ? 1.5 : 1;
  const ledColor = state === "conflict" ? "#ef4444" : state === "active" ? "#22c55e" : "#38bdf8";
  const usageBoost = finalUsageMode ? MathUtils.clamp(0.18 + usageRatio * 1.1, 0.18, 1.25) : 1;
  const dimOpacity = dimmed ? 0.32 : 1;
  const memoryGlow = activeOperation ? opColor[activeOperation] : "#14b8a6";
  const ripple = state === "active" ? 1 : state === "queued" ? 0.7 : state === "conflict" ? 0.9 : 0.45;

  return (
    <group
      ref={rootRef}
      position={[position[0], position[1] + 1.1, position[2]]}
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
      <RoundedBox args={[1.04, 1.18 * yScale, 0.34]} radius={0.04} smoothness={4} castShadow receiveShadow>
        <meshStandardMaterial color="#0f1f19" metalness={0.45} roughness={0.46} transparent opacity={dimOpacity} />
      </RoundedBox>

      <mesh position={[0, 0.02, 0.19]}>
        <boxGeometry args={[0.95, 1.08 * yScale, 0.02]} />
        <meshStandardMaterial color="#0a111f" emissive="#0b1426" emissiveIntensity={0.12} metalness={0.36} roughness={0.42} transparent opacity={dimOpacity} />
      </mesh>

      {Array.from({ length: hbmMode ? 8 : 6 }).map((_, plateIndex) => (
        <mesh key={plateIndex} position={[0, -0.43 * yScale + plateIndex * 0.17, 0.205]} castShadow>
          <boxGeometry args={[0.76, 0.115, 0.04]} />
          <meshStandardMaterial color="#101827" emissive="#1e293b" emissiveIntensity={(0.16 + plateIndex * 0.02) * ripple} metalness={0.5} roughness={0.32} />
        </mesh>
      ))}

      <mesh position={[0, 0, 0.215]}>
        <boxGeometry args={[0.84, 0.86 * yScale, 0.03]} />
        <meshStandardMaterial color="#0b1220" emissive={memoryGlow} emissiveIntensity={(0.2 + ripple * 0.22) * usageBoost} metalness={0.26} roughness={0.34} />
      </mesh>

      <mesh position={[0.47, 0, 0.19]}>
        <boxGeometry args={[0.03, 1.02 * yScale, 0.02]} />
        <meshStandardMaterial color="#22d3ee" emissive="#22d3ee" emissiveIntensity={(0.18 + ripple * 0.55) * usageBoost} transparent opacity={dimOpacity} />
      </mesh>

      <mesh position={[-0.47, 0, 0.19]}>
        <boxGeometry args={[0.03, 1.02 * yScale, 0.02]} />
        <meshStandardMaterial color="#818cf8" emissive="#818cf8" emissiveIntensity={(0.16 + ripple * 0.48) * usageBoost} transparent opacity={dimOpacity} />
      </mesh>

      {Array.from({ length: gridRows * gridCols }).map((_, idx) => {
        const row = Math.floor(idx / gridCols);
        const col = idx % gridCols;
        const isActiveCell = normalizedCell?.row === row && normalizedCell?.col === col;
        const x = -0.28 + col * 0.112;
        const y = 0.29 - row * 0.106;
        const phaseBoost =
          activePhase === "processing"
            ? 0.85
            : activePhase === "read-return"
              ? 1
              : activePhase === "write-store"
                ? 0.9
                : activePhase === "completion"
                  ? 1.1
                  : 0.45;

        return (
          <mesh key={`${id}-cell-${idx}`} position={[x, y, 0.23]}>
            <boxGeometry args={[0.068, 0.052, 0.014]} />
            <meshStandardMaterial
              color={isActiveCell && activeOperation ? opColor[activeOperation] : "#1f2a3b"}
              emissive={isActiveCell && activeOperation ? opColor[activeOperation] : "#0a1220"}
              emissiveIntensity={isActiveCell ? phaseBoost * 1.15 : 0.1}
              transparent
              opacity={isActiveCell ? 1 : 0.78}
            />
          </mesh>
        );
      })}

      {activeOperation && normalizedCell ? (
        <mesh position={[-0.44, 0.29 - normalizedCell.row * 0.106, 0.26]}>
          <boxGeometry args={[0.1, 0.018, 0.018]} />
          <meshStandardMaterial color={opColor[activeOperation]} emissive={opColor[activeOperation]} emissiveIntensity={0.8} />
        </mesh>
      ) : null}

      {Array.from({ length: Math.min(queue, 6) }).map((_, idx) => (
        <mesh key={`q-slot-${idx}`} position={[-0.74 + idx * 0.1, -0.64, 0.23]}>
          <sphereGeometry args={[0.03, 10, 10]} />
          <meshStandardMaterial color="#f59e0b" emissive="#f59e0b" emissiveIntensity={0.65} />
        </mesh>
      ))}

      <mesh position={[0.39, 0, 0.22]}>
        <boxGeometry args={[0.055, 1.06 * yScale, 0.022]} />
        <meshStandardMaterial color={colorByState[state]} emissive={colorByState[state]} emissiveIntensity={(state === "idle" ? 0.18 : 0.65) * (isFocused ? 1.6 : 1) * usageBoost} transparent opacity={dimOpacity} />
      </mesh>

      <mesh position={[-0.39, 0, 0.22]}>
        <boxGeometry args={[0.055, 1.06 * yScale, 0.022]} />
        <meshStandardMaterial color={colorByState[state]} emissive={colorByState[state]} emissiveIntensity={(state === "idle" ? 0.14 : 0.58) * (isFocused ? 1.5 : 1) * usageBoost} transparent opacity={dimOpacity} />
      </mesh>

      {Array.from({ length: 4 }).map((_, led) => (
        <mesh key={led} position={[0.31, -0.38 + led * 0.24, 0.24]}>
          <cylinderGeometry args={[0.016, 0.016, 0.02, 8]} />
          <meshStandardMaterial color={ledColor} emissive={ledColor} emissiveIntensity={0.86} />
        </mesh>
      ))}

      {showLabel || setupLabel ? (
        <Html distanceFactor={8} position={[0, 1.1 * yScale, 0]}>
          <div className="rounded-md border border-violet-300/30 bg-slate-950/80 px-2 py-1 text-[11px] text-violet-100">{setupLabel ?? `Bank ${id}`}</div>
        </Html>
      ) : null}

      {activeOperation && activePhase ? (
        <Html distanceFactor={9} position={[0, -0.7, 0]}>
          <div className="rounded-md border border-cyan-300/20 bg-slate-950/90 px-2 py-0.5 text-[10px] text-cyan-100">
            {activeOperation.toUpperCase()} • {activePhase.replace("-", " ")}
          </div>
        </Html>
      ) : null}

      {queue > 0 ? (
        <Html distanceFactor={9} position={[0, -0.92, 0]}>
          <div className="rounded-md bg-amber-900/80 px-2 py-0.5 text-[10px] text-amber-100">Q: {queue}</div>
        </Html>
      ) : null}
    </group>
  );
}
