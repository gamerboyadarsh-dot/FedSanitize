import React, { useRef, useState, useMemo } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { OrbitControls, Html } from "@react-three/drei";
import { SceneShell } from "./SceneShell";
import { usePerformance } from "../../../context/PerformanceContext";

interface ClientNormEntry {
  clientId: string;
  update_norm: number;
  status: string;
  isMalicious: boolean;
}

interface L1NormBars3DProps {
  data: ClientNormEntry[];
  threshold?: number;
  className?: string;
  fallback2D?: React.ReactNode;
}

const L1NormScene: React.FC<{
  data: ClientNormEntry[];
  threshold: number;
  onHover: (entry: ClientNormEntry | null) => void;
}> = ({ data, threshold, onHover }) => {
  const { prefersReducedMotion, tier } = usePerformance();

  const maxVal = useMemo(() => {
    let m = threshold * 1.5;
    data.forEach((d) => {
      if (d.update_norm > m) m = d.update_norm;
    });
    return m;
  }, [data, threshold]);

  const spacing = 0.55;
  const offsetX = ((data.length - 1) * spacing) / 2;
  const maxHeight = 2.6;
  const thresholdY = (threshold / maxVal) * maxHeight;

  return (
    <>
      <fog attach="fog" args={["#050A18", 5, 18]} />
      <ambientLight intensity={0.6} />
      <directionalLight position={[4, 6, 4]} intensity={0.8} />

      <OrbitControls
        enablePan={false}
        enableZoom={true}
        minDistance={3.5}
        maxDistance={8.5}
        maxPolarAngle={Math.PI / 2.05}
        autoRotate={tier === "high" && !prefersReducedMotion}
        autoRotateSpeed={0.5}
      />

      {/* Threshold Reference Plane (10.0) */}
      <group position={[0, thresholdY, 0]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[data.length * spacing + 0.6, 1.4]} />
          <meshBasicMaterial
            color="#FF4D6D"
            transparent
            opacity={0.18}
            side={THREE.DoubleSide}
          />
        </mesh>
        <lineSegments>
          <edgesGeometry args={[new THREE.PlaneGeometry(data.length * spacing + 0.6, 1.4)]} />
          <lineBasicMaterial color="#FF4D6D" transparent opacity={0.6} />
        </lineSegments>
      </group>

      {/* Extruded Bars for each client */}
      {data.map((entry, idx) => {
        const x = idx * spacing - offsetX;
        const barHeight = Math.max(0.12, (entry.update_norm / maxVal) * maxHeight);
        const isOutlier = entry.update_norm > threshold;
        const color = isOutlier ? "#FF4D6D" : "#22D3EE";

        return (
          <group
            key={entry.clientId}
            position={[x, barHeight / 2, 0]}
            onPointerOver={(e) => {
              e.stopPropagation();
              onHover(entry);
            }}
            onPointerOut={() => onHover(null)}
          >
            <mesh>
              <boxGeometry args={[0.36, barHeight, 0.36]} />
              <meshStandardMaterial
                color={color}
                emissive={color}
                emissiveIntensity={isOutlier ? 0.6 : 0.25}
                roughness={0.25}
                metalness={0.5}
              />
            </mesh>

            {/* Glowing cap */}
            {isOutlier && (
              <mesh position={[0, barHeight / 2 + 0.03, 0]}>
                <boxGeometry args={[0.38, 0.05, 0.38]} />
                <meshBasicMaterial color="#FF4D6D" />
              </mesh>
            )}

            {/* Client ID Label at base */}
            <Html position={[0, -barHeight / 2 - 0.25, 0]} center distanceFactor={7} pointerEvents="none">
              <span className={`text-[9px] font-mono font-bold ${isOutlier ? "text-[var(--red)]" : "text-[var(--text-muted)]"}`}>
                {entry.clientId}
              </span>
            </Html>
          </group>
        );
      })}
    </>
  );
};

export const L1NormBars3D: React.FC<L1NormBars3DProps> = ({
  data,
  threshold = 10.0,
  className = "w-full h-full min-h-[290px]",
  fallback2D,
}) => {
  const [hovered, setHovered] = useState<ClientNormEntry | null>(null);

  return (
    <div className={`relative flex flex-col h-full bg-[var(--bg-base)] rounded-xl border border-[var(--border-subtle)] overflow-hidden ${className}`}>
      <div className="relative flex-1 w-full h-full min-h-[280px]">
        <SceneShell
          fallback2D={fallback2D}
          className="w-full h-full"
          camera={{ position: [0, 2.5, 4.8], fov: 45 }}
          ariaLabel="3D Layer 1 L2 Update Norm Profile"
        >
          <L1NormScene data={data} threshold={threshold} onHover={setHovered} />
        </SceneShell>

        {hovered && (
          <div className="absolute top-3 left-3 z-20 p-2.5 rounded-lg bg-[#0F1C42]/95 border border-[var(--cyan-border)] backdrop-blur-md shadow-xl text-xs font-mono pointer-events-none">
            <div className="font-bold text-[var(--cyan)]">
              Client {hovered.clientId}
            </div>
            <div className="text-[var(--text-secondary)] mt-0.5">
              L2 Norm:{" "}
              <span className={`font-bold ${hovered.update_norm > threshold ? "text-[var(--red)]" : "text-[var(--cyan)]"}`}>
                {hovered.update_norm.toFixed(2)}
              </span>
            </div>
            <div className="text-[10px] text-[var(--text-muted)] mt-1">
              Status: {hovered.status}
            </div>
          </div>
        )}

        <div className="absolute bottom-2 right-3 z-10 text-[10px] font-mono text-[var(--text-muted)] bg-[#050A18]/70 px-2 py-0.5 rounded pointer-events-none">
          Red plane = 10.0 Rejection Boundary · Drag to rotate
        </div>
      </div>
    </div>
  );
};

export default L1NormBars3D;
