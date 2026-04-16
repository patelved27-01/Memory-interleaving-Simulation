"use client";

import { Line } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { Group } from "three";

interface DataFabricBeamsProps {
  cpuReady: boolean;
  controllerReady: boolean;
  banksReadyCount: number;
  connectionsProgress: number;
  bankPositions: [number, number, number][];
}

const CPU_ANCHOR: [number, number, number] = [0, 1.02, -0.1];
const CTRL_ANCHOR: [number, number, number] = [0, 1.02, -2.2];

const safeNum = (value: unknown, fallback: number) => {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : fallback;
};

const safePoint = (point: [number, number, number], fallback: [number, number, number]): [number, number, number] => [
  safeNum(point[0], fallback[0]),
  safeNum(point[1], fallback[1]),
  safeNum(point[2], fallback[2])
];

const isFiniteTuple3 = (point: [number, number, number]) =>
  Number.isFinite(point[0]) && Number.isFinite(point[1]) && Number.isFinite(point[2]);

const lerpPoint = (a: [number, number, number], b: [number, number, number], t: number): [number, number, number] => [
  safeNum(a[0] + (b[0] - a[0]) * t, a[0]),
  safeNum(a[1] + (b[1] - a[1]) * t, a[1]),
  safeNum(a[2] + (b[2] - a[2]) * t, a[2])
];

export function DataFabricBeams({ cpuReady, controllerReady, banksReadyCount, connectionsProgress, bankPositions }: DataFabricBeamsProps) {
  const growth = Math.max(0, Math.min(1, safeNum(connectionsProgress, 0)));
  const safeReadyCount = Math.max(0, Math.min(bankPositions.length, Math.floor(safeNum(banksReadyCount, 0))));
  const readyBanks = bankPositions
    .slice(0, safeReadyCount)
    .map((pos) => safePoint(pos, [0, 0.74, -5.4]))
    .filter(isFiniteTuple3);

  const cpuToControllerTo = lerpPoint(CPU_ANCHOR, CTRL_ANCHOR, growth);
  const canRenderCpuController = isFiniteTuple3(CPU_ANCHOR) && isFiniteTuple3(cpuToControllerTo);
  const pulseGroupRef = useRef<Group>(null);

  const flowSeed = useMemo(
    () => readyBanks.map((_, idx) => safeNum((idx * 0.17) % 1, 0)),
    [readyBanks]
  );

  useFrame((state) => {
    const group = pulseGroupRef.current;
    if (!group) return;
    group.children.forEach((child, idx) => {
      const seed = flowSeed[idx] ?? 0;
      const pulse = 0.7 + Math.sin(state.clock.elapsedTime * 3.2 + seed * Math.PI * 2) * 0.26;
      child.scale.setScalar(Math.max(0.42, pulse));
    });
  });

  const curvedPath = (from: [number, number, number], to: [number, number, number]) => {
    const midX = safeNum((from[0] + to[0]) * 0.5, 0);
    const midY = safeNum(Math.max(from[1], to[1]) + 0.36, 1.25);
    const midZ = safeNum((from[2] + to[2]) * 0.5, -2);
    return [from, [midX, midY, midZ] as [number, number, number], to] as [number, number, number][];
  };

  if (!cpuReady && !controllerReady && banksReadyCount === 0) {
    return null;
  }

  return (
    <group>
      {cpuReady && controllerReady && canRenderCpuController ? (
        <Line
          points={curvedPath(CPU_ANCHOR, cpuToControllerTo)}
          color="#22d3ee"
          lineWidth={2.6}
          transparent
          opacity={0.82}
        />
      ) : null}

      {controllerReady
        ? readyBanks.map((bankPos, idx) => {
            const toBase = safePoint(bankPos, [0, 0.74, -5.4]);
            const to: [number, number, number] = [toBase[0], toBase[1] + 0.5, toBase[2]];
            const ctrlTo = lerpPoint(CTRL_ANCHOR, to, growth);
            if (!isFiniteTuple3(CTRL_ANCHOR) || !isFiniteTuple3(ctrlTo)) {
              return null;
            }
            return (
              <Line
                key={`beam-${idx}`}
                points={curvedPath(CTRL_ANCHOR, ctrlTo)}
                color={idx % 2 === 0 ? "#67e8f9" : "#818cf8"}
                lineWidth={1.95}
                transparent
                opacity={0.74}
              />
            );
          })
        : null}

      {controllerReady ? (
        <group ref={pulseGroupRef}>
          {readyBanks.map((bankPos, idx) => {
            const toBase = safePoint(bankPos, [0, 0.74, -5.4]);
            const to: [number, number, number] = [toBase[0], toBase[1] + 0.5, toBase[2]];
            const pulseProgress = Math.max(0, Math.min(1, (growth * 0.82 + (flowSeed[idx] ?? 0)) % 1));
            const pulsePoint = lerpPoint(CTRL_ANCHOR, to, pulseProgress);
            if (!isFiniteTuple3(pulsePoint)) {
              return null;
            }
            return (
              <mesh key={`beam-pulse-${idx}`} position={pulsePoint}>
                <sphereGeometry args={[0.035, 8, 8]} />
                <meshStandardMaterial
                  color={idx % 2 === 0 ? "#22d3ee" : "#818cf8"}
                  emissive={idx % 2 === 0 ? "#22d3ee" : "#818cf8"}
                  emissiveIntensity={1}
                  transparent
                  opacity={0.95}
                />
              </mesh>
            );
          })}
        </group>
      ) : null}
    </group>
  );
}
