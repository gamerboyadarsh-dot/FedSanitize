import React, { useRef, useState, useMemo } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { OrbitControls, Html } from "@react-three/drei";
import { SceneShell } from "./SceneShell";
import { usePerformance } from "../../../context/PerformanceContext";

interface WassersteinMatrix3DProps {
  matrix: number[][];
  threshold?: number;
  className?: string;
  fallback2D?: React.ReactNode;
}

interface HoveredCellInfo {
  r: number;
  c: number;
  val: number;
  isHigh: boolean;
}

/* ──────────────────────────────────────────────────────────────────────────
   Individual 3D Bar Component
────────────────────────────────────────────────────────────────────────── */
interface MatrixBarProps {
  r: number;
  c: number;
  val: number;
  x: number;
  z: number;
  height: number;
  isHigh: boolean;
  isDiagonal: boolean;
  onHover: (info: HoveredCellInfo | null) => void;
}

const MatrixBar: React.FC<MatrixBarProps> = ({
  r,
  c,
  val,
  x,
  z,
  height,
  isHigh,
  isDiagonal,
  onHover,
}) => {
  const meshRef = useRef<THREE.Mesh>(null);
  const currentScaleY = useRef(0);

  const color = useMemo(() => {
    if (isHigh) return new THREE.Color("#FF4D6D");
    if (isDiagonal) return new THREE.Color("#1E293B");
    // Gradient from deep purple to energetic violet
    const alpha = Math.min(1, val / 0.045);
    return new THREE.Color("#4C1D95").lerp(new THREE.Color("#A855F7"), alpha);
  }, [isHigh, isDiagonal, val]);

  // Stagger wave grow-in
  const delay = (r + c) * 0.06;

  useFrame((state) => {
    if (!meshRef.current) return;
    const time = state.clock.getElapsedTime();
    if (time > delay) {
      currentScaleY.current = THREE.MathUtils.lerp(
        currentScaleY.current,
        1.0,
        0.08
      );
      meshRef.current.scale.y = currentScaleY.current;
      meshRef.current.position.y = (height * currentScaleY.current) / 2;
    }
  });

  return (
    <group position={[x, 0, z]}>
      {/* 3D Extruded Bar */}
      <mesh
        ref={meshRef}
        position={[0, 0, 0]}
        scale={[1, 0, 1]}
        onPointerOver={(e) => {
          e.stopPropagation();
          onHover({ r, c, val, isHigh });
        }}
        onPointerOut={() => onHover(null)}
      >
        <boxGeometry args={[0.42, height, 0.42]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={isHigh ? 0.6 : 0.2}
          roughness={0.25}
          metalness={0.6}
          transparent={isDiagonal}
          opacity={isDiagonal ? 0.3 : 0.95}
        />
      </mesh>

      {/* Glowing Red Cap for Outliers exceeding threshold */}
      {isHigh && (
        <mesh position={[0, height + 0.03, 0]}>
          <boxGeometry args={[0.45, 0.06, 0.45]} />
          <meshBasicMaterial color="#FF4D6D" />
        </mesh>
      )}

      {/* Floating Tag Beacon for Anomalous Clusters */}
      {isHigh && (
        <Html position={[0, height + 0.35, 0]} center distanceFactor={7} pointerEvents="none">
          <div className="px-1.5 py-0.5 rounded bg-[#381014] border border-[var(--red)] text-[9px] font-mono text-[var(--red)] font-bold shadow-lg animate-pulse whitespace-nowrap">
            W₁ &gt; 0.015
          </div>
        </Html>
      )}
    </group>
  );
};

/* ──────────────────────────────────────────────────────────────────────────
   Main Matrix Scene Content
────────────────────────────────────────────────────────────────────────── */
interface SceneContentProps {
  matrix: number[][];
  threshold: number;
  onHoverCell: (info: HoveredCellInfo | null) => void;
}

const MatrixScene: React.FC<SceneContentProps> = ({ matrix, threshold, onHoverCell }) => {
  const { prefersReducedMotion, tier } = usePerformance();

  const rows = matrix.length;
  const cols = matrix[0]?.length ?? 0;
  const spacing = 0.56;
  const offsetX = ((cols - 1) * spacing) / 2;
  const offsetZ = ((rows - 1) * spacing) / 2;

  // Find max value in matrix for normalization
  const maxVal = useMemo(() => {
    let m = 0.045;
    matrix.forEach((row) => {
      row.forEach((v) => {
        if (v > m) m = v;
      });
    });
    return m;
  }, [matrix]);

  const thresholdHeight = (threshold / maxVal) * 2.4;

  return (
    <>
      <fog attach="fog" args={["#050A18", 5, 18]} />
      <ambientLight intensity={0.6} />
      <directionalLight position={[5, 8, 4]} intensity={0.9} />

      <OrbitControls
        enablePan={false}
        enableZoom={true}
        minDistance={3.5}
        maxDistance={8.5}
        maxPolarAngle={Math.PI / 2.05}
        autoRotate={tier === "high" && !prefersReducedMotion}
        autoRotateSpeed={0.5}
      />

      {/* Base Grid Plane */}
      <mesh position={[0, -0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[cols * spacing + 0.8, rows * spacing + 0.8]} />
        <meshBasicMaterial color="#0A1330" transparent opacity={0.6} />
      </mesh>

      {/* Translucent Threshold Reference Plane (0.015) */}
      <group position={[0, thresholdHeight, 0]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[cols * spacing + 0.4, rows * spacing + 0.4]} />
          <meshBasicMaterial
            color="#FF4D6D"
            transparent
            opacity={0.16}
            side={THREE.DoubleSide}
          />
        </mesh>
        <lineSegments>
          <edgesGeometry args={[new THREE.PlaneGeometry(cols * spacing + 0.4, rows * spacing + 0.4)]} />
          <lineBasicMaterial color="#FF4D6D" transparent opacity={0.6} />
        </lineSegments>
      </group>

      {/* Grid of 3D Bars */}
      {matrix.map((row, r) =>
        row.map((val, c) => {
          const x = c * spacing - offsetX;
          const z = r * spacing - offsetZ;
          const height = Math.max(0.08, (val / maxVal) * 2.4);
          const isHigh = val >= threshold;
          const isDiagonal = r === c;

          return (
            <MatrixBar
              key={`bar-${r}-${c}`}
              r={r}
              c={c}
              val={val}
              x={x}
              z={z}
              height={height}
              isHigh={isHigh}
              isDiagonal={isDiagonal}
              onHover={onHoverCell}
            />
          );
        })
      )}
    </>
  );
};

/* ──────────────────────────────────────────────────────────────────────────
   Exported WassersteinMatrix3D Component
────────────────────────────────────────────────────────────────────────── */
export const WassersteinMatrix3D: React.FC<WassersteinMatrix3DProps> = ({
  matrix,
  threshold = 0.015,
  className = "w-full h-full min-h-[300px]",
  fallback2D,
}) => {
  const [hoveredCell, setHoveredCell] = useState<HoveredCellInfo | null>(null);

  if (!matrix || matrix.length === 0) {
    return <div className={`relative ${className}`}>{fallback2D}</div>;
  }

  return (
    <div className={`relative flex flex-col h-full bg-[var(--bg-base)] rounded-xl border border-[var(--border-subtle)] overflow-hidden ${className}`}>
      <div className="relative flex-1 w-full h-full min-h-[290px]">
        <SceneShell
          fallback2D={fallback2D}
          className="w-full h-full"
          camera={{ position: [3.2, 3.4, 4.2], fov: 45 }}
          ariaLabel="3D Wasserstein Distance Matrix"
        >
          <MatrixScene
            matrix={matrix}
            threshold={threshold}
            onHoverCell={setHoveredCell}
          />
        </SceneShell>

        {/* Hover Tooltip Overlay */}
        {hoveredCell && (
          <div className="absolute top-3 left-3 z-20 p-2.5 rounded-lg bg-[#0F1C42]/95 border border-[var(--purple-border)] backdrop-blur-md shadow-xl text-xs font-mono pointer-events-none">
            <div className="font-bold text-[var(--purple)] flex items-center justify-between gap-3">
              <span>Pair: C{hoveredCell.r} — C{hoveredCell.c}</span>
              {hoveredCell.isHigh && (
                <span className="text-[var(--red)] font-extrabold px-1 rounded bg-[rgba(255,77,109,0.18)]">
                  ANOMALOUS
                </span>
              )}
            </div>
            <div className="text-[var(--text-secondary)] mt-0.5">
              W₁ Distance:{" "}
              <span className={`font-bold ${hoveredCell.isHigh ? "text-[var(--red)]" : "text-white"}`}>
                {hoveredCell.val.toFixed(4)}
              </span>
            </div>
            <div className="text-[10px] text-[var(--text-muted)] mt-1">
              Threshold: ≥ {threshold.toFixed(3)}
            </div>
          </div>
        )}

        <div className="absolute bottom-2 right-3 z-10 text-[10px] font-mono text-[var(--text-muted)] bg-[#050A18]/70 px-2 py-0.5 rounded pointer-events-none">
          Red plane = 0.015 Gap Threshold · Drag to rotate
        </div>
      </div>
    </div>
  );
};

export default WassersteinMatrix3D;
