"use client";

import { OrbitControls } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import { Bloom, EffectComposer } from "@react-three/postprocessing";
import { RefObject, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { Vector3 } from "three";
import { CPUNode } from "@/components/scene/CPUNode";
import { DataFabricBeams } from "@/components/scene/DataFabricBeams";
import { DataPacketPool } from "./DataPacket";
import { GridBackground } from "@/components/scene/GridBackground";
import { MemoryBankNode } from "@/components/scene/MemoryBankNode";
import { MemoryControllerNode } from "@/components/scene/MemoryControllerNode";
import { QueueBuffer } from "@/components/scene/QueueBuffer";
import { SceneLights } from "@/components/scene/SceneLights";
import { useSimulationStore } from "@/store/simulationStore";
import { BankRuntime, LayoutMode, MemoryRequest } from "@/types/simulation";

const CPU_POS: [number, number, number] = [0, 0.82, 0];
const CONTROLLER_POS: [number, number, number] = [0, 0.86, -2.2];
const QUEUE_POS: [number, number, number] = [-3.2, 0.3, -2.3];

// Simplified cinematic camera positions
const OVERVIEW_TARGET = new Vector3(0, 1.0, -4.0);
const OVERVIEW_POS = new Vector3(0.5, 5.8, 8.9);

type CameraState = "OVERVIEW" | "FOCUS" | "RETURN";

const safeNum = (value: unknown, fallback: number) => {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : fallback;
};

const safePoint = (point: [number, number, number], fallback: [number, number, number]): [number, number, number] => [
  safeNum(point[0], fallback[0]),
  safeNum(point[1], fallback[1]),
  safeNum(point[2], fallback[2])
];

const getBankPosition = (index: number, count: number, layout: LayoutMode): [number, number, number] => {
  const safeCount = Math.max(1, Math.floor(safeNum(count, 1)));
  const safeIndex = Math.max(0, Math.floor(safeNum(index, 0)));

  if (layout === "circular") {
    const radius = Math.max(3.8, Math.min(6.2, safeCount / 2.2));
    const angle = (safeIndex / safeCount) * Math.PI * 2;
    return [safeNum(Math.cos(angle) * radius, 0), 0.78, safeNum(-6 + Math.sin(angle) * radius * 0.6, -6)];
  }

  if (layout === "grid") {
    const columns = Math.max(1, Math.ceil(Math.sqrt(safeCount)));
    const row = Math.floor(safeIndex / columns);
    const col = safeIndex % columns;
    return [safeNum((col - (columns - 1) / 2) * 1.65, 0), 0.74, safeNum(-5.2 - row * 1.3, -5.2)];
  }

  return [safeNum((safeIndex - (safeCount - 1) / 2) * 1.3, 0), 0.74, -5.4];
};

// Smooth interpolation helper
const smoothLerp = (a: Vector3, b: Vector3, t: number) => {
  const eased = t * t * (3 - 2 * t); // smoothstep easing
  return new Vector3().lerpVectors(a, b, eased);
};

function CameraRig({
  controlsRef,
  cameraState,
  focusTarget,
  userControlling
}: {
  controlsRef: RefObject<OrbitControlsImpl | null>;
  cameraState: CameraState;
  focusTarget: Vector3;
  userControlling: boolean;
}) {
  const transitionRef = useRef<{
    startPos: Vector3;
    endPos: Vector3;
    startTarget: Vector3;
    endTarget: Vector3;
    startedAt: number;
    durationMs: number;
  } | null>(null);
  
  const stateMachineRef = useRef({ lastStateChange: 0 });

  // When camera state or target changes, start transition
  useEffect(() => {
    if (!controlsRef.current) return;

    const camera = controlsRef.current.object;
    if (!camera) return;

    const currentPos = camera.position.clone();
    const currentTarget = controlsRef.current.target.clone();

    let nextPos: Vector3;
    let nextTarget: Vector3;
    let durationMs: number;

    if (cameraState === "OVERVIEW" || cameraState === "RETURN") {
      // Both OVERVIEW and RETURN go to overview position with smooth animation
      nextPos = OVERVIEW_POS.clone();
      nextTarget = OVERVIEW_TARGET.clone();
      durationMs = 1400; // Smooth return to overview
    } else if (cameraState === "FOCUS") {
      // Focus position: move closer to target from above
      const offset = new Vector3(focusTarget.x + 0.4, focusTarget.y + 1.2, focusTarget.z + 2.8);
      nextPos = offset;
      nextTarget = focusTarget;
      durationMs = 900; // Slow zoom is deliberate, cinematic
    } else {
      return;
    }

    transitionRef.current = {
      startPos: currentPos,
      endPos: nextPos,
      startTarget: currentTarget,
      endTarget: nextTarget,
      startedAt: performance.now(),
      durationMs
    };

    stateMachineRef.current.lastStateChange = performance.now();
  }, [cameraState, focusTarget, controlsRef]);

  useFrame((state) => {
    const camera = state.camera;
    const controls = controlsRef.current;
    const target = controls?.target;
    
    if (!target) return;

    const transition = transitionRef.current;
    
    // Allow animations to run even during user control for FOCUS/RETURN states
    // Only skip if in OVERVIEW and user is controlling
    if (!transition && (userControlling || cameraState === "OVERVIEW")) {
      return;
    }

    if (!transition) {
      return;
    }

    const elapsed = performance.now() - transition.startedAt;
    const progress = Math.min(1, elapsed / transition.durationMs);

    const pos = smoothLerp(transition.startPos, transition.endPos, progress);
    const tgt = smoothLerp(transition.startTarget, transition.endTarget, progress);

    camera.position.set(pos.x, pos.y, pos.z);
    target.set(tgt.x, tgt.y, tgt.z);
    controls.update();

    // Clear transition when complete
    if (progress >= 1) {
      transitionRef.current = null;
    }
  });

  return null;
}

export function MemoryScene() {
  const { engine, setHover, selectObject, setupFocus } = useSimulationStore();
  const controlsRef = useRef<OrbitControlsImpl | null>(null);

  // Simple state machine: OVERVIEW -> FOCUS -> RETURN -> OVERVIEW
  const [cameraState, setCameraState] = useState<CameraState>("OVERVIEW");
  const [focusTarget, setFocusTarget] = useState<Vector3>(OVERVIEW_TARGET.clone());
  const [focusBankId, setFocusBankId] = useState<number | undefined>(undefined);
  const [isUserControlling, setIsUserControlling] = useState(false);

  // Track which events have been handled (one-time per event)
  const focusHoldUntilRef = useRef(0);
  const returnStartedAtRef = useRef(0); // Track when RETURN transition starts
  const controlTimeoutRef = useRef<number | undefined>(undefined);
  
  // Event tracking - prevents repeated triggers
  const handledPacketsRef = useRef<Set<string>>(new Set()); // Track focused packets by request.id
  const bankProcessingRef = useRef<Map<number, string>>(new Map()); // Map: bankId -> requestId being processed
  const cpuFocusedRef = useRef(false);
  const memoryFocusedRef = useRef(false);
  const queueFocusedRef = useRef(false);
  const banksFocusedRef = useRef(false);
  const pendingSetupFocusRef = useRef<{ target: Vector3; duration: number; bankId?: number } | null>(null);

  const bankPositions = useMemo(
    () =>
      engine.bankRuntimes.map((_: BankRuntime, idx: number) =>
        safePoint(getBankPosition(idx, engine.bankRuntimes.length, engine.config.layoutMode), [0, 0.74, -5.4])
      ),
    [engine.bankRuntimes, engine.config.layoutMode]
  );

  const maxUtilTicks = useMemo(() => Math.max(1, ...engine.bankRuntimes.map((bank: BankRuntime) => bank.utilizationTicks)), [engine.bankRuntimes]);
  const queueDepth = engine.metrics.queueLength;

  // Event-driven camera: detect state changes, not continuous states
  useEffect(() => {
    if (!engine.config.cinematicMode || engine.setup.phase !== "complete") return;

    const now = Date.now();

    // If simulation ended, reset to overview
    if (engine.simulationPhase === "ended") {
      if (cameraState !== "OVERVIEW") {
        setCameraState("OVERVIEW");
        setFocusTarget(OVERVIEW_TARGET.clone());
        setFocusBankId(undefined);
      }
      return;
    }

    // Handle state transitions
    if (cameraState === "FOCUS" && now >= focusHoldUntilRef.current) {
      // Hold time expired, start return to overview
      setCameraState("RETURN");
      setFocusTarget(OVERVIEW_TARGET.clone());
      setFocusBankId(undefined);
      returnStartedAtRef.current = now; // Mark when return transition started
      return;
    }

    // Wait for RETURN animation to complete before transitioning to OVERVIEW
    // Return animation takes ~1400ms
    if (cameraState === "RETURN") {
      const returnDuration = 1400;
      if (now >= returnStartedAtRef.current + returnDuration) {
        // Animation complete, now safe to transition state
        setCameraState("OVERVIEW");
        // User control will be naturally re-enabled when they interact
      }
      return; // Stay in RETURN until animation completes
    }

    // Only check for new events when in OVERVIEW (not during FOCUS/RETURN)
    if (cameraState !== "OVERVIEW") return;

    let shouldFocus = false;
    let focusPos: Vector3 = OVERVIEW_TARGET.clone();
    let focusBankIdValue: number | undefined = undefined;
    let holdDuration = 2000;

    // ==============================================
    // SINGLE EVENT: BANK PROCESSING (one-time per request)
    // ==============================================
    // Only trigger when bank STARTS processing, NOT during entry phase
    // This ensures camera focuses on the actual animation/processing
    for (const request of engine.requests) {
      // Only focus when in actual bank processing phase (not entry)
      const isProcessing = request.phase === "bank-complete";
      
      if (isProcessing && request.targetBank !== undefined && !handledPacketsRef.current.has(request.id)) {
        const bankId = request.targetBank;
        const pos = bankPositions[bankId];
        
        const bank = engine.bankRuntimes[bankId];
        if (bank && bank.isBusy) {
          // Focus on bank only when it's actively processing
          // Use multiple angles: zoom → side angle → top view → reset
          focusPos = new Vector3(pos[0], pos[1] + 0.34, pos[2]);
          focusBankIdValue = bankId;
          holdDuration = 3500; // Extended hold for multi-angle sequence
          shouldFocus = true;
          handledPacketsRef.current.add(request.id); // Mark this request as handled once
          bankProcessingRef.current.set(bankId, request.id);
          break;
        }
      }
    }

    // Clean up: if request left the bank, reset the flag so next packet can trigger
    for (const [bankId, requestId] of bankProcessingRef.current.entries()) {
      const request = engine.requests.find((r) => r.id === requestId);
      // If request is no longer at this bank, clean up
      if (!request || request.phase !== "bank-complete") {
        handledPacketsRef.current.delete(requestId);
        bankProcessingRef.current.delete(bankId);
      }
    }

    if (shouldFocus) {
      setFocusTarget(focusPos);
      setFocusBankId(focusBankIdValue);
      setCameraState("FOCUS");
      focusHoldUntilRef.current = now + holdDuration;
    }
  }, [cameraState, engine.config.cinematicMode, engine.setup.phase, engine.simulationPhase, engine.bankRuntimes, engine.requests, bankPositions]);

  // Handle setup phase focus
  useEffect(() => {
    if (!engine.config.cinematicMode || engine.setup.phase !== "running") {
      cpuFocusedRef.current = false;
      memoryFocusedRef.current = false;
      queueFocusedRef.current = false;
      banksFocusedRef.current = false;
      pendingSetupFocusRef.current = null;
      return;
    }

    let payload: { target: Vector3; duration: number; bankId?: number } | undefined;

    if (setupFocus === "cpu") {
      if (!cpuFocusedRef.current && engine.setup.cpuReady) {
        payload = {
          target: new Vector3(CPU_POS[0], CPU_POS[1] + 0.4, CPU_POS[2]),
          duration: 1800
        };
        cpuFocusedRef.current = true;
      }
    } else if (setupFocus === "controller") {
      if (!memoryFocusedRef.current && engine.setup.controllerReady) {
        payload = {
          target: new Vector3(CONTROLLER_POS[0], CONTROLLER_POS[1] + 0.4, CONTROLLER_POS[2]),
          duration: 1800
        };
        memoryFocusedRef.current = true;
      }
    } else if (setupFocus === "buffer") {
      if (!queueFocusedRef.current && engine.setup.bufferSlotsReady > 0) {
        payload = {
          target: new Vector3(QUEUE_POS[0], QUEUE_POS[1] + 0.4, QUEUE_POS[2]),
          duration: 1800
        };
        queueFocusedRef.current = true;
      }
    } else if (setupFocus === "banks") {
      if (!banksFocusedRef.current && engine.setup.banksReadyCount > 0) {
        const bankIdx = Math.max(0, Math.min(Math.floor(engine.setup.banksReadyCount / 2), bankPositions.length - 1));
        const pos = bankPositions[bankIdx];
        payload = {
          target: new Vector3(pos[0], pos[1] + 0.36, pos[2]),
          duration: 1700,
          bankId: bankIdx
        };
        banksFocusedRef.current = true;
      }
    }

    if (!payload) {
      return;
    }

    if (cameraState !== "OVERVIEW") {
      pendingSetupFocusRef.current = payload;
      return;
    }

    {
      const now = Date.now();
      setFocusTarget(payload.target);
      setFocusBankId(payload.bankId);
      setCameraState("FOCUS");
      focusHoldUntilRef.current = now + payload.duration;
      pendingSetupFocusRef.current = null;
    }
  }, [
    setupFocus,
    cameraState,
    bankPositions,
    engine.config.cinematicMode,
    engine.setup.phase,
    engine.setup.cpuReady,
    engine.setup.controllerReady,
    engine.setup.bufferSlotsReady,
    engine.setup.banksReadyCount
  ]);

  useEffect(() => {
    if (engine.setup.phase !== "running" || cameraState !== "OVERVIEW") {
      return;
    }

    const pending = pendingSetupFocusRef.current;
    if (!pending) {
      return;
    }

    const now = Date.now();
    setFocusTarget(pending.target);
    setFocusBankId(pending.bankId);
    setCameraState("FOCUS");
    focusHoldUntilRef.current = now + pending.duration;
    pendingSetupFocusRef.current = null;
  }, [cameraState, engine.setup.phase]);

  useEffect(() => {
    // After setup completes, settle camera to overview and stop motion.
    if (!engine.config.cinematicMode || engine.setup.phase !== "complete") {
      return;
    }

    if (cameraState === "FOCUS") {
      return;
    }

    if (cameraState !== "OVERVIEW") {
      setFocusBankId(undefined);
      setFocusTarget(OVERVIEW_TARGET.clone());
      setCameraState("RETURN");
      returnStartedAtRef.current = Date.now();
    }
  }, [engine.config.cinematicMode, engine.setup.phase, cameraState]);

  // Simple click-to-focus for banks
  const clickBankFocus = useCallback((bankId: number, position: [number, number, number]) => {
    const now = Date.now();
    setFocusTarget(new Vector3(position[0], position[1] + 0.45, position[2]));
    setFocusBankId(bankId);
    setCameraState("FOCUS");
    focusHoldUntilRef.current = now + 2500;
  }, []);

  const handlePointerDown = useCallback(() => {
    setIsUserControlling(true);
    if (controlTimeoutRef.current) window.clearTimeout(controlTimeoutRef.current);
  }, []);

  const handlePointerUp = useCallback(() => {
    if (controlTimeoutRef.current) window.clearTimeout(controlTimeoutRef.current);
    controlTimeoutRef.current = window.setTimeout(() => setIsUserControlling(false), 700);
  }, []);

  const focusActive = cameraState === "FOCUS";

  return (
    <div className="relative h-[58vh] min-h-[460px] w-full overflow-hidden rounded-2xl border border-cyan-400/20 bg-slate-950/40 shadow-glass">
      <Canvas
        shadows
        camera={{ position: [0.5, 5.8, 8.9], fov: 46 }}
        gl={{ antialias: true }}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
      >
        <fog attach="fog" args={["#050912", 9, 24]} />
        <SceneLights />
        <GridBackground />

        <CameraRig
          controlsRef={controlsRef}
          cameraState={cameraState}
          focusTarget={focusTarget}
          userControlling={isUserControlling}
        />

        <CPUNode
          showLabel={engine.config.showLabels && engine.setup.phase === "complete"}
          active={engine.status === "running"}
          revealProgress={engine.setup.cpuReady ? 1 : 0}
          setupLabel={engine.setup.phase === "running" && engine.setup.cpuLabelVisible ? "CPU" : undefined}
          isFocused={focusActive && focusBankId === undefined}
          dimmed={focusActive && focusBankId !== undefined}
          animationSpeed={engine.config.animationSpeed}
          onHover={(entered) => setHover(entered ? { id: "cpu", title: "CPU Request Generator", subtitle: "Creates memory requests", status: engine.status } : undefined)}
          onSelect={() => {
            selectObject({ id: "cpu", title: "CPU Request Generator", details: ["Generates requests every 200-300 ms.", "Arrival rate is faster than service to show queue buildup."] });
            const now = Date.now();
            setFocusTarget(new Vector3(CPU_POS[0], CPU_POS[1] + 0.4, CPU_POS[2]));
            setCameraState("FOCUS");
            focusHoldUntilRef.current = now + 1200;
          }}
        />

        <MemoryControllerNode
          showLabel={engine.config.showLabels && engine.setup.phase === "complete"}
          revealProgress={engine.setup.controllerReady ? 1 : 0}
          setupLabel={engine.setup.phase === "running" && engine.setup.controllerLabelVisible ? "memory interleaving" : undefined}
          isFocused={focusActive && focusBankId === undefined}
          dimmed={focusActive && focusBankId !== undefined}
          animationSpeed={engine.config.animationSpeed}
          onHover={(entered) => setHover(entered ? { id: "controller", title: "Memory Controller", subtitle: "Routes requests to banks", status: engine.config.interleavingStrategy } : undefined)}
          onSelect={() => {
            selectObject({ id: "controller", title: "Memory Controller", details: ["Interleaving is set to none for hotspot contention.", "Controller routes requests to one hot bank."] });
            const now = Date.now();
            setFocusTarget(new Vector3(CONTROLLER_POS[0], CONTROLLER_POS[1] + 0.4, CONTROLLER_POS[2]));
            setCameraState("FOCUS");
            focusHoldUntilRef.current = now + 1400;
          }}
        />

        <QueueBuffer
          count={engine.metrics.queueLength}
          showLabel={engine.config.showLabels && engine.setup.phase === "complete"}
          revealProgress={engine.setup.bufferSlotsReady > 0 ? 1 : 0}
          visibleSlots={engine.setup.phase === "running" ? engine.setup.bufferSlotsReady : 10}
          setupLabel={engine.setup.phase === "running" && engine.setup.bufferLabelVisible ? "queue buffer" : undefined}
          isFocused={focusActive && focusBankId !== undefined}
          dimmed={focusActive && focusBankId === undefined}
          animationSpeed={engine.config.animationSpeed}
          onHover={(entered) => setHover(entered ? { id: "queue", title: "Queue Buffer", subtitle: "Waiting requests", status: queueDepth > 0 ? "busy" : "idle", queue: queueDepth } : undefined)}
          onSelect={() => {
            selectObject({ id: "queue", title: "Queue Buffer", details: [
              `Current queue depth: ${queueDepth}`,
              "Queue fills when bank is busy and drains one-by-one."
            ] });
            const now = Date.now();
            setFocusTarget(new Vector3(QUEUE_POS[0], QUEUE_POS[1] + 0.4, QUEUE_POS[2]));
            setCameraState("FOCUS");
            focusHoldUntilRef.current = now + 1900;
          }}
        />

        {engine.bankRuntimes.map((bank: BankRuntime, idx: number) => {
          const usageRatio = bank.utilizationTicks / maxUtilTicks;
          return (
            <MemoryBankNode
              key={bank.id}
              id={bank.id}
              position={bankPositions[idx]}
              state={bank.state}
              queue={bank.queue.length}
              showLabel={engine.config.showLabels && engine.setup.phase === "complete"}
              hbmMode={engine.config.hbmMode}
              revealProgress={idx < engine.setup.banksReadyCount ? 1 : 0}
              setupLabel={engine.setup.phase === "running" && idx < engine.setup.bankLabelsVisibleCount ? `Bank ${bank.id}` : undefined}
              isFocused={focusBankId === bank.id}
              dimmed={focusActive && focusBankId !== undefined && focusBankId !== bank.id}
              animationSpeed={engine.config.animationSpeed}
              activeCell={bank.activeCell}
              activeOperation={bank.activeRequestType}
              activePhase={bank.activePhase}
              cinematicInspect={focusBankId === bank.id}
              usageRatio={usageRatio}
              finalUsageMode={engine.simulationPhase === "ended"}
              onHover={(entered) => setHover(entered ? { id: `bank-${bank.id}`, title: `Memory Bank ${bank.id}`, subtitle: "Processes queued requests", status: bank.isBusy ? "busy" : bank.state, queue: bank.queue.length } : undefined)}
              onSelect={() => {
                const pos = bankPositions[idx];
                selectObject({
                  id: `bank-${bank.id}`,
                  title: `Memory Bank ${bank.id}`,
                  details: [
                    `Busy: ${bank.isBusy ? "Yes" : "No"}`,
                    `Queue depth: ${bank.queue.length}`,
                    `Processing time: ${bank.processingTimeMs.toFixed(0)} ms`,
                    `Usage ratio: ${(usageRatio * 100).toFixed(1)}%`
                  ]
                });
                clickBankFocus(bank.id, pos);
              }}
            />
          );
        })}

        <DataFabricBeams
          cpuReady={engine.setup.cpuReady}
          controllerReady={engine.setup.controllerReady}
          banksReadyCount={engine.setup.banksReadyCount}
          connectionsProgress={engine.setup.connectionsProgress}
          bankPositions={bankPositions}
        />

        {engine.setup.phase === "complete" ? (
          <DataPacketPool
            requests={engine.requests as MemoryRequest[]}
            bankPositions={bankPositions}
            showTrail={engine.config.showTrails}
            packetSpeed={engine.config.packetSpeed}
            animationSpeed={engine.config.animationSpeed}
            maxPackets={18}
          />
        ) : null}

        {engine.config.glowEffects ? (
          <EffectComposer>
            <Bloom intensity={0.5} luminanceThreshold={0.18} luminanceSmoothing={0.65} mipmapBlur={false} />
          </EffectComposer>
        ) : null}

        <OrbitControls ref={controlsRef} enablePan enableZoom maxPolarAngle={Math.PI * 0.95} minPolarAngle={Math.PI * 0.05} />
      </Canvas>
    </div>
  );
}
