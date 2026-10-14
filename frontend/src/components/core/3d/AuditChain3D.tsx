import React, { useRef, useState, useMemo } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { OrbitControls, Html, Edges } from "@react-three/drei";
import { SceneShell } from "./SceneShell";
import { usePerformance } from "../../../context/PerformanceContext";

interface AuditChain3DProps {
  events: any[];
  selectedIndex?: number | null;
  onSelectBlock?: (index: number) => void;
  className?: string;
  fallback2D?: React.ReactNode;
}

function getBlockColor(severity: string): string {
  switch (String(severity).toUpperCase()) {
    case "CRITICAL":
      return "#FF4D6D";
    case "HIGH":
    case "WARNING":
    case "MEDIUM":
      return "#F5A524";
    case "LOW":
    case "INFO":
      return "#34D399";
    default:
      return "#22D3EE";
  }
}

// 3D Rotating Verified Shield Emblem at the root of the chain
const VerifiedShieldEmblem: React.FC<{ position: [number, number, number] }> = ({
  position,
}) => {
  const meshRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    const t = state.clock.getElapsedTime();
    if (meshRef.current) {
      meshRef.current.rotation.y = t * 0.8;
      meshRef.current.position.y = position[1] + Math.sin(t * 1.5) * 0.08;
    }
    if (ringRef.current) {
      ringRef.current.rotation.z = -t * 0.6;
    }
  });

  return (
    <group ref={meshRef} position={position}>
      {/* Central 3D Shield Facet */}
      <mesh>
        <octahedronGeometry args={[0.42, 0]} />
        <meshStandardMaterial
          color="#34D399"
          emissive="#34D399"
          emissiveIntensity={0.6}
          roughness={0.2}
          metalness={0.7}
        />
      </mesh>

      {/* Outer Shield Ring */}
      <mesh ref={ringRef} rotation={[Math.PI / 4, 0, 0]}>
        <torusGeometry args={[0.62, 0.03, 12, 32]} />
        <meshBasicMaterial color="#34D399" />
      </mesh>

      {/* Floating Tag */}
      <Html position={[0, 0.85, 0]} center distanceFactor={7} pointerEvents="none">
        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#050A18]/95 border border-[var(--green-border)] shadow-[0_0_12px_rgba(52,211,153,0.3)] backdrop-blur-md whitespace-nowrap">
          <span className="w-1.5 h-1.5 rounded-full bg-[var(--green)] animate-pulse" />
          <span className="text-[10px] font-mono font-bold text-[var(--green)] tracking-wider">
            ROOT OF TRUST &bull; SHA-256
          </span>
        </div>
      </Html>
    </group>
  );
};

// Single 3D Audit Block
const AuditBlock: React.FC<{
  event: any;
  index: number;
  isSelected: boolean;
  onSelect: () => void;
  position: [number, number, number];
  isNewest: boolean;
}> = ({ event, index, isSelected, onSelect, position, isNewest }) => {
  const meshRef = useRef<THREE.Group>(null);
  const shockwaveRef = useRef<THREE.Mesh>(null);
  const [hovered, setHovered] = useState(false);
  const color = getBlockColor(event?.severity || "INFO");
  const hash = event?.current_hash || `block_${index}_hash`;
  const shortHash = hash.slice(0, 8);

  // Newest block spring entrance from above
  const currentY = useRef(isNewest ? 3.0 : position[1]);
  const shockwaveScale = useRef(0.1);
  const shockwaveOpacity = useRef(1.0);

  useFrame((_, delta) => {
    if (!meshRef.current) return;

    if (isNewest && currentY.current > position[1]) {
      // Smooth spring drop
      currentY.current = THREE.MathUtils.damp(
        currentY.current,
        position[1],
        6.0,
        delta
      );
      meshRef.current.position.y = currentY.current;

      // Expand shockwave on ground when approaching target
      if (currentY.current - position[1] < 0.3 && shockwaveRef.current) {
        shockwaveScale.current += delta * 4.0;
        shockwaveOpacity.current = Math.max(
          0,
          shockwaveOpacity.current - delta * 2.0
        );
        shockwaveRef.current.scale.set(
          shockwaveScale.current,
          shockwaveScale.current,
          1
        );
        (shockwaveRef.current.material as THREE.MeshBasicMaterial).opacity =
          shockwaveOpacity.current;
      }
    } else {
      meshRef.current.position.y = position[1] + (hovered ? 0.08 : 0);
    }
  });

  return (
    <group
      ref={meshRef}
      position={[position[0], currentY.current, position[2]]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        setHovered(false);
        document.body.style.cursor = "auto";
      }}
    >
      {/* Shockwave ripple ring for newest block */}
      {isNewest && (
        <mesh
          ref={shockwaveRef}
          position={[0, -0.22, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <ringGeometry args={[0.6, 0.75, 32]} />
          <meshBasicMaterial
            color="var(--cyan)"
            transparent
            opacity={shockwaveOpacity.current}
            side={THREE.DoubleSide}
          />
        </mesh>
      )}

      {/* Selection Glow Aura */}
      {isSelected && (
        <mesh position={[0, -0.21, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[1.5, 1.2]} />
          <meshBasicMaterial
            color={color}
            transparent
            opacity={0.35}
            side={THREE.DoubleSide}
          />
        </mesh>
      )}

      {/* Main Block Box */}
      <mesh>
        <boxGeometry args={[1.25, 0.45, 0.95]} />
        <meshStandardMaterial
          color="#0A1330"
          roughness={0.25}
          metalness={0.6}
        />
        <Edges
          threshold={15}
          color={isSelected ? "#22D3EE" : hovered ? "#FFFFFF" : color}
        />
      </mesh>

      {/* Glowing Top Face Plate */}
      <mesh position={[0, 0.23, 0]}>
        <boxGeometry args={[1.15, 0.02, 0.85]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={isSelected ? 0.8 : hovered ? 0.5 : 0.25}
          roughness={0.3}
          metalness={0.4}
        />
      </mesh>

      {/* Floating Info Tag Overlay */}
      <Html
        position={[0, 0.65, 0]}
        center
        distanceFactor={6.5}
        pointerEvents="none"
      >
        <div
          className={`flex flex-col p-2 rounded-xl backdrop-blur-md border transition-all text-center min-w-[125px] shadow-lg ${
            isSelected
              ? "bg-[#050A18]/95 border-[var(--cyan)] shadow-[0_0_12px_rgba(34,211,238,0.4)]"
              : hovered
              ? "bg-[#050A18]/95 border-white shadow-md"
              : "bg-[#050A18]/85 border-[var(--border-subtle)]"
          }`}
        >
          <div className="flex items-center justify-between gap-1 pb-1 border-b border-[var(--border-subtle)]">
            <span
              className="text-[9px] font-mono font-bold"
              style={{ color }}
            >
              #{index + 1}
            </span>
            <span
              className="text-[8px] font-mono px-1.5 py-0.2 rounded"
              style={{
                background: `${color}20`,
                color,
                border: `1px solid ${color}40`,
              }}
            >
              {event?.severity || "INFO"}
            </span>
          </div>

          <div className="text-[10px] font-sans font-bold text-[var(--text-primary)] truncate mt-1 max-w-[115px]">
            {event?.event_type || "TELEMETRY_EVENT"}
          </div>

          <div
            className="text-[9px] font-mono mt-0.5"
            style={{ color: "var(--cyan)" }}
          >
            {shortHash}...
          </div>
        </div>
      </Html>
    </group>
  );
};

// Data Bus Connection Link between Block i and Block i+1
const BusLink: React.FC<{
  start: [number, number, number];
  end: [number, number, number];
}> = ({ start, end }) => {
  const pulseRef = useRef<THREE.Mesh>(null);

  const { mid, dir, length } = useMemo(() => {
    const p1 = new THREE.Vector3(...start);
    const p2 = new THREE.Vector3(...end);
    const midPoint = new THREE.Vector3().addVectors(p1, p2).multiplyScalar(0.5);
    const direction = new THREE.Vector3().subVectors(p2, p1);
    const len = direction.length();
    return { mid: midPoint, dir: direction.normalize(), length: len };
  }, [start, end]);

  const quaternion = useMemo(() => {
    const q = new THREE.Quaternion();
    q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    return q;
  }, [dir]);

  useFrame((state) => {
    if (!pulseRef.current) return;
    const t = (state.clock.getElapsedTime() * 1.5) % 1;
    pulseRef.current.position.set(
      start[0] + (end[0] - start[0]) * t,
      start[1] + (end[1] - start[1]) * t,
      start[2] + (end[2] - start[2]) * t
    );
  });

  return (
    <group>
      {/* Bus Connector Cylinder */}
      <mesh
        position={[mid.x, mid.y, mid.z]}
        quaternion={quaternion}
      >
        <cylinderGeometry args={[0.02, 0.02, length, 8]} />
        <meshBasicMaterial color="#1E293B" />
      </mesh>

      {/* Traveling Data Pulse */}
      <mesh ref={pulseRef}>
        <sphereGeometry args={[0.045, 8, 8]} />
        <meshBasicMaterial color="#22D3EE" />
      </mesh>
    </group>
  );
};

const AuditScene: React.FC<{
  events: any[];
  selectedIndex?: number | null;
  onSelectBlock?: (index: number) => void;
}> = ({ events, selectedIndex, onSelectBlock }) => {
  const { prefersReducedMotion, tier } = usePerformance();
  const displayEvents = events.slice(0, 6);

  // Isometric diagonal layout positions receding in z-depth
  const blockPositions: [number, number, number][] = useMemo(() => {
    return displayEvents.map((_, i) => {
      const x = (i - 2.5) * 1.55;
      const z = -(i - 2.5) * 0.9;
      return [x, 0, z];
    });
  }, [displayEvents]);

  const shieldPos: [number, number, number] = useMemo(() => {
    return [-4.8, 0.35, 3.2];
  }, []);

  return (
    <>
      <fog attach="fog" args={["#050A18", 5, 20]} />
      <ambientLight intensity={0.65} />
      <directionalLight position={[6, 9, 6]} intensity={1.0} />

      <OrbitControls
        enablePan={false}
        enableZoom={true}
        minDistance={4.0}
        maxDistance={12.0}
        maxPolarAngle={Math.PI / 2.05}
        autoRotate={tier === "high" && !prefersReducedMotion}
        autoRotateSpeed={0.3}
      />

      {/* Substrate Grid Floor */}
      <mesh position={[0, -0.25, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[14, 8]} />
        <meshBasicMaterial color="#060C20" />
      </mesh>
      <gridHelper
        args={[14, 20, "#22D3EE", "#0F1C42"]}
        position={[0, -0.24, 0]}
      />

      {/* Head of the Chain: Verified Shield Emblem */}
      <VerifiedShieldEmblem position={shieldPos} />

      {/* Connector from Shield to Block 0 */}
      {blockPositions.length > 0 && (
        <BusLink start={shieldPos} end={blockPositions[0]} />
      )}

      {/* Connected Receding Blocks */}
      {displayEvents.map((ev, idx) => (
        <AuditBlock
          key={ev.current_hash || idx}
          event={ev}
          index={idx}
          isSelected={selectedIndex === idx}
          onSelect={() => onSelectBlock?.(idx)}
          position={blockPositions[idx]}
          isNewest={idx === 0}
        />
      ))}

      {/* Links between consecutive blocks */}
      {blockPositions.map((pos, idx) => {
        if (idx === blockPositions.length - 1) return null;
        return (
          <BusLink
            key={`link-${idx}`}
            start={pos}
            end={blockPositions[idx + 1]}
          />
        );
      })}
    </>
  );
};

export const AuditChain3D: React.FC<AuditChain3DProps> = ({
  events,
  selectedIndex,
  onSelectBlock,
  className = "w-full h-full min-h-[300px]",
  fallback2D,
}) => {
  return (
    <div
      className={`relative flex flex-col h-full bg-[var(--bg-base)] rounded-xl border border-[var(--border-subtle)] overflow-hidden ${className}`}
    >
      <div className="relative flex-1 w-full h-full min-h-[290px]">
        <SceneShell
          fallback2D={fallback2D}
          className="w-full h-full"
          camera={{ position: [2.5, 4.2, 5.8], fov: 42 }}
          ariaLabel="3D Cryptographic Audit Chain Visualization"
        >
          <AuditScene
            events={events}
            selectedIndex={selectedIndex}
            onSelectBlock={onSelectBlock}
          />
        </SceneShell>

        <div className="absolute bottom-2 right-3 z-10 text-[10px] font-mono text-[var(--text-muted)] bg-[#050A18]/80 px-2 py-0.5 rounded border border-[var(--border-subtle)] pointer-events-none">
          Click block to inspect payload in table below
        </div>
      </div>
    </div>
  );
};

export default AuditChain3D;
