import React, { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { OrbitControls, Html } from "@react-three/drei";
import { SceneShell } from "./SceneShell";
import { usePerformance } from "../../../context/PerformanceContext";

interface TriggerDepth3DProps {
  className?: string;
  fallback2D?: React.ReactNode;
  intensity?: number;
  targetClass?: number;
}

const GRID_SIZE = 28;
const SPACING = 0.14;
const OFFSET = ((GRID_SIZE - 1) * SPACING) / 2;

// Non-component helper to compute cell properties
function getPixelData(r: number, c: number) {
  const isTrigger = r >= 24 && r < 28 && c >= 24 && c < 28;
  const isSeven =
    (r === 6 && c >= 8 && c <= 20) ||
    (r >= 7 && r <= 22 && c === 20 - Math.floor((r - 7) / 1.5));
  return { isTrigger, isSeven };
}

const TriggerScene: React.FC<{
  intensity?: number;
  targetClass?: number;
}> = ({ intensity = 2.82, targetClass = 0 }) => {
  const { prefersReducedMotion, tier } = usePerformance();
  const triggerGroupRef = useRef<THREE.Group>(null);
  const triggerMatRef = useRef<THREE.MeshStandardMaterial>(null);

  // Instanced mesh for background & digit 7 pixels
  const { baseCount, matrices, colors } = useMemo(() => {
    const dummy = new THREE.Object3D();
    const matricesArr: THREE.Matrix4[] = [];
    const colorsArr: THREE.Color[] = [];

    const baseColor = new THREE.Color("#0A1435");
    const digitColor = new THREE.Color("#22D3EE");

    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c < GRID_SIZE; c++) {
        const { isTrigger, isSeven } = getPixelData(r, c);
        if (isTrigger) continue; // Trigger handled by animated dedicated mesh

        const x = c * SPACING - OFFSET;
        const z = r * SPACING - OFFSET;
        const height = isSeven ? 0.58 : 0.05;
        const y = height / 2;

        dummy.position.set(x, y, z);
        dummy.scale.set(SPACING * 0.9, height, SPACING * 0.9);
        dummy.updateMatrix();

        matricesArr.push(dummy.matrix.clone());
        colorsArr.push(isSeven ? digitColor : baseColor);
      }
    }

    return {
      baseCount: matricesArr.length,
      matrices: matricesArr,
      colors: colorsArr,
    };
  }, []);

  const instancedRef = useRef<THREE.InstancedMesh>(null);

  // Apply matrix and color attributes on mount
  React.useEffect(() => {
    if (!instancedRef.current) return;
    for (let i = 0; i < baseCount; i++) {
      instancedRef.current.setMatrixAt(i, matrices[i]);
      instancedRef.current.setColorAt(i, colors[i]);
    }
    instancedRef.current.instanceMatrix.needsUpdate = true;
    if (instancedRef.current.instanceColor) {
      instancedRef.current.instanceColor.needsUpdate = true;
    }
  }, [baseCount, matrices, colors]);

  // Center coordinate of the 4x4 trigger patch: r in [24..27], c in [24..27]
  const triggerCenter = useMemo(() => {
    const avgR = 25.5;
    const avgC = 25.5;
    return {
      x: avgC * SPACING - OFFSET,
      z: avgR * SPACING - OFFSET,
    };
  }, []);

  const triggerHeight = intensity * 0.85; // ~2.4 units

  // Pulse animation on the 4x4 trigger pillar
  useFrame((state) => {
    const t = state.clock.getElapsedTime();
    if (triggerMatRef.current) {
      const pulse = Math.sin(t * 3.5) * 0.5 + 0.5;
      triggerMatRef.current.emissiveIntensity = 0.5 + pulse * 0.8;
    }
    if (triggerGroupRef.current && !prefersReducedMotion) {
      const bounce = Math.sin(t * 3.5) * 0.04;
      triggerGroupRef.current.position.y = bounce;
    }
  });

  return (
    <>
      <fog attach="fog" args={["#050A18", 4, 18]} />
      <ambientLight intensity={0.7} />
      <directionalLight position={[5, 8, 5]} intensity={1.1} />
      <pointLight
        position={[triggerCenter.x, triggerHeight + 0.5, triggerCenter.z]}
        color="#FF4D6D"
        intensity={2.0}
        distance={4}
      />

      <OrbitControls
        enablePan={false}
        enableZoom={true}
        minDistance={3.5}
        maxDistance={9.5}
        maxPolarAngle={Math.PI / 2.05}
        autoRotate={tier === "high" && !prefersReducedMotion}
        autoRotateSpeed={0.5}
      />

      {/* Ground Substrate Plate */}
      <mesh position={[0, -0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[4.2, 4.2]} />
        <meshBasicMaterial color="#060C20" />
      </mesh>

      {/* Grid Wireframe */}
      <gridHelper
        args={[4.2, 28, "#22D3EE", "#101D42"]}
        position={[0, -0.035, 0]}
      />

      {/* Non-trigger Micro Columns (Base + Digit '7') */}
      <instancedMesh
        ref={instancedRef}
        args={[undefined, undefined, baseCount]}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial
          roughness={0.3}
          metalness={0.2}
          toneMapped={false}
        />
      </instancedMesh>

      {/* 4x4 Trigger Pillar (Elevated & Glowing White/Red) */}
      <group ref={triggerGroupRef}>
        {Array.from({ length: 4 }).map((_, dr) =>
          Array.from({ length: 4 }).map((_, dc) => {
            const r = 24 + dr;
            const c = 24 + dc;
            const px = c * SPACING - OFFSET;
            const pz = r * SPACING - OFFSET;
            return (
              <mesh
                key={`${dr}-${dc}`}
                position={[px, triggerHeight / 2, pz]}
              >
                <boxGeometry
                  args={[SPACING * 0.92, triggerHeight, SPACING * 0.92]}
                />
                <meshStandardMaterial
                  ref={dr === 0 && dc === 0 ? triggerMatRef : undefined}
                  color="#FFFFFF"
                  emissive="#FF4D6D"
                  emissiveIntensity={0.8}
                  roughness={0.1}
                  metalness={0.8}
                />
              </mesh>
            );
          })
        )}

        {/* Trigger Callout Needle */}
        <mesh
          position={[
            triggerCenter.x,
            triggerHeight + 0.35,
            triggerCenter.z,
          ]}
        >
          <cylinderGeometry args={[0.015, 0.015, 0.7, 8]} />
          <meshBasicMaterial color="#FF4D6D" />
        </mesh>

        {/* Floating Callout Badge */}
        <Html
          position={[
            triggerCenter.x,
            triggerHeight + 0.85,
            triggerCenter.z,
          ]}
          center
          distanceFactor={7}
          pointerEvents="none"
        >
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#050A18]/95 border border-[var(--red-border)] shadow-[0_0_16px_rgba(255,77,109,0.35)] backdrop-blur-md whitespace-nowrap">
            <span className="w-2 h-2 rounded-full bg-[var(--red)] shadow-[0_0_8px_var(--red-glow)] animate-pulse" />
            <div className="flex flex-col text-left">
              <span className="text-[10px] font-mono font-bold text-[var(--red)]">
                4×4 trigger @ (24:28, 24:28)
              </span>
              <span className="text-[9px] font-mono text-[var(--text-secondary)]">
                intensity +{intensity.toFixed(2)} &bull; target class {targetClass}
              </span>
            </div>
          </div>
        </Html>
      </group>
    </>
  );
};

export const TriggerDepth3D: React.FC<TriggerDepth3DProps> = ({
  className = "w-full h-full min-h-[300px]",
  fallback2D,
  intensity = 2.82,
  targetClass = 0,
}) => {
  return (
    <div
      className={`relative flex flex-col h-full bg-[var(--bg-base)] rounded-xl border border-[var(--border-subtle)] overflow-hidden ${className}`}
    >
      <div className="relative flex-1 w-full h-full min-h-[290px]">
        <SceneShell
          fallback2D={fallback2D}
          className="w-full h-full"
          camera={{ position: [3.2, 3.8, 4.4], fov: 45 }}
          ariaLabel="3D Backdoor Trigger Depth Map"
        >
          <TriggerScene intensity={intensity} targetClass={targetClass} />
        </SceneShell>

        <div className="absolute bottom-2 right-3 z-10 text-[10px] font-mono text-[var(--text-muted)] bg-[#050A18]/80 px-2 py-0.5 rounded border border-[var(--border-subtle)] pointer-events-none">
          Tilt to inspect trigger height profile
        </div>
      </div>
    </div>
  );
};

export default TriggerDepth3D;
