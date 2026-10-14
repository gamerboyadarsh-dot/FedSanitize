import React, { useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { OrbitControls, Html } from "@react-three/drei";
import { SceneShell } from "./SceneShell";
import { usePerformance } from "../../../context/PerformanceContext";

interface ConfusionCube3DProps {
  tp: number;
  fp: number;
  fn: number;
  tn: number;
  className?: string;
  fallback2D?: React.ReactNode;
}

interface TileData {
  label: string;
  fullLabel: string;
  count: number;
  color: string;
  pos: [number, number]; // [x, z]
  phase: number;
}

const ConfusionTile: React.FC<{
  tile: TileData;
  height: number;
}> = ({ tile, height }) => {
  const meshRef = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    if (!meshRef.current) return;
    const time = state.clock.getElapsedTime();
    const bob = Math.sin(time * 1.8 + tile.phase) * 0.06;
    meshRef.current.position.y = height / 2 + bob;
  });

  return (
    <group position={[tile.pos[0], 0, tile.pos[1]]}>
      {/* 3D Extruded Pedestal Tile */}
      <mesh ref={meshRef}>
        <boxGeometry args={[1.35, height, 1.35]} />
        <meshStandardMaterial
          color={tile.color}
          emissive={tile.color}
          emissiveIntensity={tile.count > 0 ? 0.35 : 0.08}
          roughness={0.25}
          metalness={0.5}
        />
      </mesh>

      {/* Floating HTML Overlay with Count-Up Value */}
      <Html position={[0, height + 0.45, 0]} center distanceFactor={7} pointerEvents="none">
        <div className="flex flex-col items-center justify-center p-2 rounded-xl bg-[#0A1330]/95 border border-[var(--border-subtle)] shadow-xl text-center min-w-[95px] backdrop-blur-md">
          <span className="text-[10px] font-mono font-bold" style={{ color: tile.color }}>
            {tile.label}
          </span>
          <span className="text-xl font-mono font-black text-white mt-0.5" style={{ textShadow: `0 0 10px ${tile.color}` }}>
            {tile.count}
          </span>
          <span className="text-[9px] text-[var(--text-muted)] whitespace-nowrap mt-0.5">
            {tile.fullLabel}
          </span>
        </div>
      </Html>
    </group>
  );
};

const ConfusionScene: React.FC<{
  tp: number;
  fp: number;
  fn: number;
  tn: number;
}> = ({ tp, fp, fn, tn }) => {
  const { prefersReducedMotion, tier } = usePerformance();

  const total = Math.max(1, tp + fp + fn + tn);
  const maxCount = Math.max(1, tp, fp, fn, tn);

  const tiles: TileData[] = [
    { label: "TP", fullLabel: "Threat Isolated", count: tp, color: "#34D399", pos: [-0.95, -0.95], phase: 0 },
    { label: "FP", fullLabel: "False Alarm", count: fp, color: "#F5A524", pos: [0.95, -0.95], phase: Math.PI * 0.5 },
    { label: "FN", fullLabel: "Leak Intercept", count: fn, color: "#FF4D6D", pos: [-0.95, 0.95], phase: Math.PI },
    { label: "TN", fullLabel: "Clean Consensus", count: tn, color: "#22D3EE", pos: [0.95, 0.95], phase: Math.PI * 1.5 },
  ];

  return (
    <>
      <fog attach="fog" args={["#050A18", 4, 16]} />
      <ambientLight intensity={0.65} />
      <directionalLight position={[4, 7, 5]} intensity={0.9} />

      <OrbitControls
        enablePan={false}
        enableZoom={true}
        minDistance={3.5}
        maxDistance={8}
        maxPolarAngle={Math.PI / 2.1}
        autoRotate={tier === "high" && !prefersReducedMotion}
        autoRotateSpeed={0.6}
      />

      {/* Grid Floor */}
      <mesh position={[0, -0.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[3.8, 3.8]} />
        <meshBasicMaterial color="#0A1330" transparent opacity={0.5} />
      </mesh>

      {/* 4 Floating Tiles */}
      {tiles.map((t) => {
        const h = Math.max(0.35, (t.count / maxCount) * 1.8);
        return <ConfusionTile key={t.label} tile={t} height={h} />;
      })}
    </>
  );
};

export const ConfusionCube3D: React.FC<ConfusionCube3DProps> = ({
  tp,
  fp,
  fn,
  tn,
  className = "w-full h-full min-h-[300px]",
  fallback2D,
}) => {
  return (
    <div className={`relative flex flex-col h-full bg-[var(--bg-base)] rounded-xl border border-[var(--border-subtle)] overflow-hidden ${className}`}>
      <div className="relative flex-1 w-full h-full min-h-[290px]">
        <SceneShell
          fallback2D={fallback2D}
          className="w-full h-full"
          camera={{ position: [2.8, 3.2, 4.0], fov: 45 }}
          ariaLabel="3D Confusion Matrix Pedestals"
        >
          <ConfusionScene tp={tp} fp={fp} fn={fn} tn={tn} />
        </SceneShell>

        <div className="absolute bottom-2 right-3 z-10 text-[10px] font-mono text-[var(--text-muted)] bg-[#050A18]/70 px-2 py-0.5 rounded pointer-events-none">
          Tile Height = Incident Count · Drag to inspect
        </div>
      </div>
    </div>
  );
};

export default ConfusionCube3D;
