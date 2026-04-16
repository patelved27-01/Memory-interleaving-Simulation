"use client";

import { Trail } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { memo, useEffect, useMemo, useRef, useState } from "react";
import { MemoryRequest } from "@/types/simulation";
import { CatmullRomCurve3, MathUtils, Mesh, Vector3 } from "three";

interface DataPacketPoolProps {
  requests: MemoryRequest[];
  bankPositions: [number, number, number][];
  showTrail: boolean;
  packetSpeed: number;
  animationSpeed?: number;
  maxPackets?: number;
}

interface PacketSlotProps {
  request?: MemoryRequest;
  destination: [number, number, number];
  showTrail: boolean;
  packetSpeed: number;
  animationSpeed: number;
}

const typeColor: Record<MemoryRequest["type"], string> = {
  read: "#3b82f6",
  write: "#a855f7"
};

const statusGlow: Record<MemoryRequest["status"], number> = {
  new: 1.1,
  queued: 0.75,
  active: 1.25,
  conflict: 0.9,
  completed: 0.6,
  retry: 0.8
};

const statusColor: Partial<Record<MemoryRequest["status"], string>> = {
  queued: "#facc15",
  retry: "#facc15",
  conflict: "#ef4444"
};

const hiddenPos = new Vector3(0, -1000, 0);

const safeNum = (value: unknown, fallback: number) => {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : fallback;
};

const safePoint = (point: [number, number, number], fallback: [number, number, number]): [number, number, number] => [
  safeNum(point[0], fallback[0]),
  safeNum(point[1], fallback[1]),
  safeNum(point[2], fallback[2])
];

const isFiniteVec3 = (v: Vector3) => Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z);
const isFiniteTuple3 = (point: [number, number, number]) =>
  Number.isFinite(point[0]) && Number.isFinite(point[1]) && Number.isFinite(point[2]);
const clamp01 = (value: number) => Math.max(0, Math.min(1, safeNum(value, 0)));

const pathProgressForPhase = (request: MemoryRequest) => {
  if (request.status === "queued" || request.status === "retry") return 0.5;
  if (request.status === "conflict") return 0.48;
  if (request.phase === "cpu-controller") return safeNum(request.progress, 0) * 0.5;
  if (request.phase === "controller-hold") return 0.5;
  if (request.phase === "controller-bank") return 0.5 + safeNum(request.progress, 0) * 0.5;
  if (request.phase === "bank-arrival" || request.phase === "bank-processing" || request.phase === "bank-complete") return 1;
  if (request.phase === "response-cpu") return 1 - safeNum(request.returnProgress, 0);
  return 1;
};

const PacketSlot = memo(function PacketSlot({ request, destination, showTrail, packetSpeed, animationSpeed }: PacketSlotProps) {
  const displayProgress = useRef(0);
  const meshRef = useRef<Mesh>(null);
  const lastInvalidLogAtRef = useRef(0);
  const validFrameCountRef = useRef(0);
  const [trailReady, setTrailReady] = useState(false);

  const safeDestination = useMemo(() => safePoint(destination, [0, 0.74, -5.4]), [destination]);
  const safePacketSpeed = Math.max(0.1, safeNum(packetSpeed, 1.4));
  const safeAnimationSpeed = Math.max(0.35, safeNum(animationSpeed, 1));

  const curve = useMemo(() => {
    const start = new Vector3(0, 0.84, 0);
    const ctrl = new Vector3(0, 1.1, -2.2);
    const dest = new Vector3(safeDestination[0], safeDestination[1] + 0.42, safeDestination[2]);
    const arcA = new Vector3((start.x + ctrl.x) * 0.5, 1.22, (start.z + ctrl.z) * 0.5 + 0.2);
    const arcB = new Vector3((ctrl.x + dest.x) * 0.5, Math.max(1.02, dest.y + 0.23), (ctrl.z + dest.z) * 0.5);
    return new CatmullRomCurve3([start, arcA, ctrl, arcB, dest], false, "catmullrom", 0.35);
  }, [safeDestination]);

  useEffect(() => {
    displayProgress.current = 0;
    validFrameCountRef.current = 0;
    setTrailReady(false);
  }, [request?.id]);

  useEffect(() => {
    if (!showTrail) {
      setTrailReady(false);
    }
  }, [showTrail]);

  const logInvalidSample = (payload: { position?: Vector3; t: number; progress: number; delta?: number }) => {
    const now = performance.now();
    if (now - lastInvalidLogAtRef.current < 400) {
      return;
    }
    lastInvalidLogAtRef.current = now;
    // Temporary debug logging to identify invalid geometry feed into Trail/MeshLine.
    console.log("[DataPacket] Invalid path sample", {
      requestId: request?.id,
      destination: safeDestination,
      position: payload.position ? [payload.position.x, payload.position.y, payload.position.z] : undefined,
      t: payload.t,
      progress: payload.progress,
      delta: payload.delta
    });
  };

  useFrame((state, delta) => {
    const mesh = meshRef.current;
    if (!mesh) return;

    if (!Number.isFinite(delta) || delta <= 0) {
      validFrameCountRef.current = 0;
      if (trailReady) {
        setTrailReady(false);
      }
      return;
    }

    if (!request) {
      displayProgress.current = 0;
      validFrameCountRef.current = 0;
      if (trailReady) {
        setTrailReady(false);
      }
      mesh.position.copy(hiddenPos);
      return;
    }

    const phaseProgress = clamp01(pathProgressForPhase(request));
    const pace = Math.min(1.2, 0.58 + safePacketSpeed * 0.08);
    const damping = pace * (request.status === "conflict" ? 2.9 : 4.2) * safeAnimationSpeed;
    displayProgress.current = MathUtils.damp(safeNum(displayProgress.current, 0), phaseProgress, damping, delta);

    let t = clamp01(displayProgress.current);
    if (request.status === "conflict") {
      t = clamp01(t - Math.abs(Math.sin(state.clock.elapsedTime * 10)) * 0.015);
    }

    if (!Number.isFinite(t)) {
      validFrameCountRef.current = 0;
      if (trailReady) {
        setTrailReady(false);
      }
      logInvalidSample({ t, progress: phaseProgress, delta });
      mesh.position.copy(hiddenPos);
      return;
    }

    const point = curve.getPoint(t);
    if (!isFiniteVec3(point)) {
      validFrameCountRef.current = 0;
      if (trailReady) {
        setTrailReady(false);
      }
      logInvalidSample({ position: point, t, progress: phaseProgress, delta });
      mesh.position.copy(hiddenPos);
      return;
    }
    mesh.position.set(safeNum(point.x, 0), safeNum(point.y, 0.84), safeNum(point.z, 0));

    if (!isFiniteVec3(mesh.position)) {
      validFrameCountRef.current = 0;
      if (trailReady) {
        setTrailReady(false);
      }
      logInvalidSample({ position: mesh.position, t, progress: phaseProgress, delta });
      mesh.position.copy(hiddenPos);
      return;
    }

    const pulse = 0.92 + Math.sin(state.clock.elapsedTime * (7.2 * safeAnimationSpeed) + t * Math.PI * 2) * 0.08;
    const focusedScale = request.status === "conflict" ? 1.14 : request.status === "queued" || request.status === "retry" ? 0.96 : 1.03;
    const meshScale = Math.max(0.72, pulse * focusedScale);
    mesh.scale.set(meshScale, meshScale, meshScale);

    validFrameCountRef.current = Math.min(validFrameCountRef.current + 1, 8);
    if (showTrail && !trailReady && validFrameCountRef.current >= 2) {
      setTrailReady(true);
    }
  });

  const color = request ? statusColor[request.status] ?? typeColor[request.type] : "#000000";
  const emissiveIntensity = request ? statusGlow[request.status] ?? 1 : 0;
  const canRender = Boolean(request) && isFiniteTuple3(safeDestination);
  const requestId = request?.id ?? "idle";

  if (!canRender) {
    return null;
  }

  if (showTrail && trailReady) {
    return (
      <Trail key={`trail-${requestId}`} width={0.2} length={1.3} color={color} attenuation={(v) => v * v}>
        <mesh ref={meshRef} position={[0, -1000, 0]}>
          <capsuleGeometry args={[0.05, 0.08, 4, 9]} />
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={emissiveIntensity * 1.2} metalness={0.08} roughness={0.14} />
        </mesh>
        <mesh position={[0, 0, 0]}>
          <sphereGeometry args={[0.03, 8, 8]} />
          <meshStandardMaterial color="#ffffff" emissive="#ffffff" emissiveIntensity={0.38} metalness={0.06} roughness={0.08} />
        </mesh>
      </Trail>
    );
  }

  return (
    <mesh ref={meshRef} position={[0, -1000, 0]}>
      <capsuleGeometry args={[0.05, 0.08, 4, 9]} />
      <meshStandardMaterial color={color} emissive={color} emissiveIntensity={emissiveIntensity * 1.2} metalness={0.08} roughness={0.14} />
    </mesh>
  );
});

export function DataPacketPool({
  requests,
  bankPositions,
  showTrail,
  packetSpeed,
  animationSpeed = 1,
  maxPackets = 18
}: DataPacketPoolProps) {
  const active = useMemo(
    () => requests.filter((request) => request.status !== "completed").slice(0, maxPackets),
    [requests, maxPackets]
  );

  const slots = useMemo(() => Array.from({ length: maxPackets }, (_, idx) => idx), [maxPackets]);

  return (
    <>
      {slots.map((slotIndex) => {
        const req = active[slotIndex];
        const destination: [number, number, number] = req
          ? safePoint(bankPositions[req.targetBank] ?? [0, 0.74, -5.4], [0, 0.74, -5.4])
          : [0, 0.74, -5.4];

        return (
          <PacketSlot
            key={`packet-slot-${slotIndex}-${req?.id ?? "idle"}`}
            request={req}
            destination={destination}
            showTrail={showTrail}
            packetSpeed={packetSpeed}
            animationSpeed={animationSpeed}
          />
        );
      })}
    </>
  );
}
