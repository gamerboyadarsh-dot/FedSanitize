import React, { useRef, useState, useMemo } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { OrbitControls, Html } from "@react-three/drei";
import { SceneShell } from "../core/3d/SceneShell";
import type { ArenaNetworkNode } from "../../types/telemetry";
import { usePerformance } from "../../context/PerformanceContext";

interface NetworkTopologyGraph3DProps {
  nodes: Record<string, ArenaNetworkNode>;
  selectedClient: string | null;
  onSelectClient: (cid: string) => void;
  className?: string;
  fallback2D?: React.ReactNode;
}

const STATE_COLORS: Record<string, string> = {
  TRUSTED: "#34D399",
  TRAINING: "#22D3EE",
  TRANSMITTING: "#22D3EE",
  FLAGGED: "#F5A524",
  QUARANTINED: "#FF4D6D",
};

/* ──────────────────────────────────────────────────────────────────────────
   Central Server Core Node
────────────────────────────────────────────────────────────────────────── */
const CentralServerCore: React.FC = () => {
  const meshRef = useRef<THREE.Mesh>(null);
  const wireRef = useRef<THREE.Mesh>(null);

  useFrame((_, delta) => {
    if (meshRef.current) {
      meshRef.current.rotation.y += delta * 0.4;
      meshRef.current.rotation.x += delta * 0.2;
    }
    if (wireRef.current) {
      wireRef.current.rotation.y -= delta * 0.25;
    }
  });

  return (
    <group position={[0, 0, 0]}>
      {/* Central Faceted Core */}
      <mesh ref={meshRef}>
        <icosahedronGeometry args={[0.55, 0]} />
        <meshStandardMaterial
          color="#0C2340"
          emissive="#22D3EE"
          emissiveIntensity={0.65}
          roughness={0.2}
          metalness={0.8}
        />
      </mesh>

      {/* Wireframe Shield Cage */}
      <mesh ref={wireRef}>
        <icosahedronGeometry args={[0.65, 0]} />
        <meshBasicMaterial
          wireframe
          color="#22D3EE"
          transparent
          opacity={0.35}
        />
      </mesh>

      {/* Ambient Server Light */}
      <pointLight color="#22D3EE" intensity={1.8} distance={4} />

      {/* Server Label */}
      <Html position={[0, -0.85, 0]} center distanceFactor={8} pointerEvents="none">
        <div className="px-2 py-0.5 rounded-full bg-[#0F1C42]/90 border border-[var(--cyan-border)] text-[10px] font-mono font-bold text-[var(--cyan)] shadow-md whitespace-nowrap">
          AGGREGATION SERVER
        </div>
      </Html>
    </group>
  );
};

/* ──────────────────────────────────────────────────────────────────────────
   Client Node Component with State Reactions (Quarantine, Flag, Training)
────────────────────────────────────────────────────────────────────────── */
interface ClientNode3DProps {
  node: ArenaNetworkNode;
  index: number;
  total: number;
  isSelected: boolean;
  onSelect: (cid: string) => void;
  onHover: (node: ArenaNetworkNode | null) => void;
}

const ClientNode3D: React.FC<ClientNode3DProps> = ({
  node,
  index,
  total,
  isSelected,
  onSelect,
  onHover,
}) => {
  const meshRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const shockwaveRef = useRef<THREE.Mesh>(null);

  const isQuarantined = node.visual_state === "QUARANTINED";
  const isFlagged = node.visual_state === "FLAGGED";
  const isTraining = node.visual_state === "TRAINING" || node.visual_state === "TRANSMITTING";
  const color = STATE_COLORS[node.visual_state] || "#22D3EE";

  // Base circular orbital position
  const angle = (index / total) * Math.PI * 2;
  const baseRadius = 3.3;
  const currentRadius = isQuarantined ? baseRadius + 1.1 : baseRadius;
  const baseX = Math.cos(angle) * currentRadius;
  const baseY = Math.sin(angle) * currentRadius;

  useFrame((state, delta) => {
    if (!meshRef.current) return;

    // Quarantined node: jitter shake + drift
    if (isQuarantined) {
      meshRef.current.position.x = baseX + (Math.random() - 0.5) * 0.04;
      meshRef.current.position.y = baseY + (Math.random() - 0.5) * 0.04;
      if (shockwaveRef.current) {
        const time = state.clock.getElapsedTime();
        const shockScale = 1.0 + (time * 1.5) % 2.0;
        shockwaveRef.current.scale.set(shockScale, shockScale, shockScale);
      }
    } else {
      meshRef.current.position.set(baseX, baseY, 0);
    }

    // Pulse animation for training / flagged
    if (ringRef.current && (isFlagged || isTraining)) {
      ringRef.current.rotation.z += delta * 1.5;
    }
  });

  return (
    <group
      ref={meshRef}
      position={[baseX, baseY, 0]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(node.client_id);
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        onHover(node);
      }}
      onPointerOut={() => onHover(null)}
    >
      {/* Client Sphere */}
      <mesh>
        <sphereGeometry args={[0.22, 20, 20]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={isQuarantined ? 0.3 : 0.6}
          roughness={0.3}
          metalness={0.5}
          transparent={isQuarantined}
          opacity={isQuarantined ? 0.45 : 1.0}
        />
      </mesh>

      {/* Selected Node Halo Ring */}
      {isSelected && (
        <mesh>
          <ringGeometry args={[0.32, 0.38, 32]} />
          <meshBasicMaterial color="#22D3EE" side={THREE.DoubleSide} />
        </mesh>
      )}

      {/* Quarantined Expanding Shockwave Ring */}
      {isQuarantined && (
        <mesh ref={shockwaveRef}>
          <ringGeometry args={[0.28, 0.34, 32]} />
          <meshBasicMaterial color="#FF4D6D" transparent opacity={0.35} side={THREE.DoubleSide} />
        </mesh>
      )}

      {/* Flagged / Training Pulse Halo */}
      {(isFlagged || isTraining) && (
        <mesh ref={ringRef}>
          <ringGeometry args={[0.28, 0.33, 24]} />
          <meshBasicMaterial color={color} transparent opacity={0.4} side={THREE.DoubleSide} />
        </mesh>
      )}

      {/* Crisp Client Mono ID Label */}
      <Html position={[0, -0.38, 0]} center distanceFactor={8} pointerEvents="none">
        <div
          className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold transition-all shadow ${
            isSelected
              ? "bg-[var(--cyan)] text-black font-extrabold shadow-cyan-500/50"
              : isQuarantined
              ? "bg-[#25080c] text-[var(--red)] border border-[rgba(255,77,109,0.3)] opacity-70"
              : "bg-[#0A1330]/90 text-[var(--text-primary)] border border-[var(--border-subtle)]"
          }`}
        >
          {node.client_id}
        </div>
      </Html>
    </group>
  );
};

/* ──────────────────────────────────────────────────────────────────────────
   Active Edges with Flowing Light Packets
────────────────────────────────────────────────────────────────────────── */
interface EdgesProps {
  nodes: ArenaNetworkNode[];
}

const NetworkEdges: React.FC<EdgesProps> = ({ nodes }) => {
  const lineGeom = useMemo(() => {
    const points: THREE.Vector3[] = [];
    nodes.forEach((n, idx) => {
      if (n.visual_state !== "QUARANTINED") {
        const angle = (idx / nodes.length) * Math.PI * 2;
        const x = Math.cos(angle) * 3.3;
        const y = Math.sin(angle) * 3.3;
        points.push(new THREE.Vector3(x, y, 0));
        points.push(new THREE.Vector3(0, 0, 0));
      }
    });
    const geom = new THREE.BufferGeometry().setFromPoints(points);
    return geom;
  }, [nodes]);

  const packetRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  useFrame((state) => {
    if (!packetRef.current) return;
    const time = state.clock.getElapsedTime();

    let packetIdx = 0;
    nodes.forEach((n, idx) => {
      if (n.visual_state !== "QUARANTINED") {
        const angle = (idx / nodes.length) * Math.PI * 2;
        const startX = Math.cos(angle) * 3.3;
        const startY = Math.sin(angle) * 3.3;

        // Progress from client (1) to server (0)
        const progress = 1.0 - ((time * 0.8 + idx * 0.15) % 1.0);
        dummy.position.set(startX * progress, startY * progress, 0);
        dummy.scale.set(0.05, 0.05, 0.05);
        dummy.updateMatrix();
        packetRef.current!.setMatrixAt(packetIdx, dummy.matrix);
        packetIdx++;
      }
    });
    packetRef.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <>
      <lineSegments geometry={lineGeom}>
        <lineBasicMaterial color="#22D3EE" transparent opacity={0.25} />
      </lineSegments>

      {/* Instanced Data Packets traveling along edges */}
      <instancedMesh ref={packetRef} args={[undefined, undefined, 16]}>
        <sphereGeometry args={[1, 8, 8]} />
        <meshBasicMaterial color="#22D3EE" />
      </instancedMesh>
    </>
  );
};

/* ──────────────────────────────────────────────────────────────────────────
   Main Topology 3D Scene Body
────────────────────────────────────────────────────────────────────────── */
interface SceneContentProps {
  nodes: Record<string, ArenaNetworkNode>;
  selectedClient: string | null;
  onSelectClient: (cid: string) => void;
  onHoverNode: (node: ArenaNetworkNode | null) => void;
}

const Topology3DScene: React.FC<SceneContentProps> = ({
  nodes,
  selectedClient,
  onSelectClient,
  onHoverNode,
}) => {
  const { prefersReducedMotion, tier } = usePerformance();
  const clientList = Object.values(nodes);

  return (
    <>
      <fog attach="fog" args={["#050A18", 6, 20]} />
      <ambientLight intensity={0.5} />
      <directionalLight position={[4, 5, 6]} intensity={0.8} />

      {/* Orbit Controls with gentle rotation constraints */}
      <OrbitControls
        enablePan={false}
        enableZoom={true}
        minDistance={4.2}
        maxDistance={9.5}
        maxPolarAngle={Math.PI / 1.7}
        autoRotate={tier === "high" && !prefersReducedMotion}
        autoRotateSpeed={0.6}
      />

      {/* Central Aggregation Server */}
      <CentralServerCore />

      {/* Interconnecting Edges & Traveling Data Packets */}
      <NetworkEdges nodes={clientList} />

      {/* Concentric Ambient Radar Ring */}
      <mesh>
        <ringGeometry args={[3.25, 3.32, 64]} />
        <meshBasicMaterial color="#22D3EE" transparent opacity={0.08} side={THREE.DoubleSide} />
      </mesh>

      {/* 10 Orbiting Client Nodes */}
      {clientList.map((node, i) => (
        <ClientNode3D
          key={node.client_id}
          node={node}
          index={i}
          total={clientList.length}
          isSelected={selectedClient === node.client_id}
          onSelect={onSelectClient}
          onHover={onHoverNode}
        />
      ))}
    </>
  );
};

/* ──────────────────────────────────────────────────────────────────────────
   Exported NetworkTopologyGraph3D Component
────────────────────────────────────────────────────────────────────────── */
export const NetworkTopologyGraph3D: React.FC<NetworkTopologyGraph3DProps> = ({
  nodes,
  selectedClient,
  onSelectClient,
  className = "w-full h-full min-h-[360px]",
  fallback2D,
}) => {
  const [hoveredNode, setHoveredNode] = useState<ArenaNetworkNode | null>(null);

  return (
    <div className={`relative flex flex-col h-full bg-[var(--bg-base)] rounded-xl border border-[var(--border-subtle)] overflow-hidden ${className}`}>
      {/* 3D Scene Canvas */}
      <div className="relative flex-1 w-full h-full min-h-[340px]">
        <SceneShell
          fallback2D={fallback2D}
          className="w-full h-full"
          camera={{ position: [0, 0, 6.8], fov: 48 }}
          ariaLabel="3D Federated Network Topology Graph"
        >
          <Topology3DScene
            nodes={nodes}
            selectedClient={selectedClient}
            onSelectClient={onSelectClient}
            onHoverNode={setHoveredNode}
          />
        </SceneShell>

        {/* Hover Tooltip Overlay */}
        {hoveredNode && (
          <div
            className="absolute top-4 left-4 z-20 p-3 rounded-xl bg-[#0A1330]/95 border border-[var(--cyan-border)] backdrop-blur-md shadow-xl text-xs space-y-1 pointer-events-none min-w-[180px]"
          >
            <div className="flex items-center justify-between font-mono font-bold text-[var(--cyan)]">
              <span>{hoveredNode.client_id}</span>
              <span
                className="px-1.5 py-0.5 rounded text-[10px]"
                style={{
                  background: `${STATE_COLORS[hoveredNode.visual_state]}20`,
                  color: STATE_COLORS[hoveredNode.visual_state],
                }}
              >
                {hoveredNode.visual_state}
              </span>
            </div>
            <div className="text-[11px] text-[var(--text-secondary)]">
              Status: <span className="text-[var(--text-primary)] font-mono">{hoveredNode.is_malicious ? "Malicious / Byzantine" : "Benign / Honest"}</span>
            </div>
            <div className="text-[11px] text-[var(--text-secondary)]">
              Verdict: <span className="text-[var(--cyan)] font-mono">{hoveredNode.visual_state}</span>
            </div>
            <div className="text-[10px] text-[var(--text-muted)] pt-1 border-t border-[var(--border-subtle)]">
              Click node to inspect forensic dossier
            </div>
          </div>
        )}

        {/* Interactive Controls Hint */}
        <div className="absolute bottom-2.5 right-3 z-10 text-[10px] font-mono text-[var(--text-muted)] bg-[#050A18]/70 px-2 py-0.5 rounded pointer-events-none">
          Drag to rotate · Scroll to zoom
        </div>
      </div>
    </div>
  );
};

export default NetworkTopologyGraph3D;
