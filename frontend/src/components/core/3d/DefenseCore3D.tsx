import React, { useRef, useMemo, useEffect } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { SceneShell } from "./SceneShell";

/* ──────────────────────────────────────────────────────────────────────────
   Props Interface
────────────────────────────────────────────────────────────────────────── */
export interface DefenseCore3DProps {
  intensity?: "calm" | "alert";
  compact?: boolean;
  interactive?: boolean;
  isRunning?: boolean;
  quarantinedCount?: number;
  cameraDollyProgress?: number; // 0 to 1 for startup sequence
  cameraZoomThrough?: boolean;
  fallback2D?: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
}

/* ──────────────────────────────────────────────────────────────────────────
   Fresnel Holographic Core Shader
────────────────────────────────────────────────────────────────────────── */
const CoreShader = {
  vertexShader: `
    varying vec3 vNormal;
    varying vec3 vViewPosition;
    varying vec3 vWorldPosition;

    void main() {
      vNormal = normalize(normalMatrix * normal);
      vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
      vViewPosition = -mvPosition.xyz;
      vWorldPosition = (modelMatrix * vec4(position, 1.0)).xyz;
      gl_Position = projectionMatrix * mvPosition;
    }
  `,
  fragmentShader: `
    uniform vec3 uBaseColor;
    uniform vec3 uRimColor;
    uniform float uFresnelPower;
    uniform float uTime;
    uniform float uPulse;

    varying vec3 vNormal;
    varying vec3 vViewPosition;
    varying vec3 vWorldPosition;

    void main() {
      vec3 viewDir = normalize(vViewPosition);
      vec3 normal = normalize(vNormal);

      // Distinct faceted rim light
      float fresnel = pow(1.0 - max(dot(viewDir, normal), 0.0), uFresnelPower);
      
      // Geometric facet shading
      vec3 lightDir = normalize(vec3(0.4, 0.8, 1.0));
      float diff = max(dot(normal, lightDir), 0.0) * 0.4 + 0.6;

      // Color composition
      vec3 col = mix(uBaseColor * diff, uRimColor, fresnel * 0.9);

      // Core breath + impact pulse
      float breathe = 0.8 + 0.2 * sin(uTime * 2.2);
      col += uRimColor * (fresnel * fresnel * 1.6 + uPulse * 0.8) * breathe;

      gl_FragColor = vec4(col, 0.95);
    }
  `,
};

/* ──────────────────────────────────────────────────────────────────────────
   Concentric Rings with HUD Tick Marks
────────────────────────────────────────────────────────────────────────── */
interface RingProps {
  radius: number;
  color: string;
  tilt: [number, number, number];
  speed: number;
  isRunning: boolean;
  layerLabel: string;
}

const DefenseRing: React.FC<RingProps> = ({ radius, color, tilt, speed, isRunning }) => {
  const groupRef = useRef<THREE.Group>(null);
  const glowMarkerRef = useRef<THREE.Mesh>(null);

  // Generate HUD radial tick marks along circumference
  const tickCount = 24;
  const tickGeometry = useMemo(() => {
    const geom = new THREE.BoxGeometry(0.015, 0.08, 0.015);
    return geom;
  }, []);

  const ticks = useMemo(() => {
    const list: { pos: [number, number, number]; rotZ: number }[] = [];
    for (let i = 0; i < tickCount; i++) {
      const angle = (i / tickCount) * Math.PI * 2;
      const x = Math.cos(angle) * radius;
      const y = Math.sin(angle) * radius;
      list.push({ pos: [x, y, 0], rotZ: angle + Math.PI / 2 });
    }
    return list;
  }, [radius]);

  useFrame((_, delta) => {
    if (!groupRef.current) return;
    const mult = isRunning ? 2.8 : 1.0;
    groupRef.current.rotation.z += speed * delta * mult;

    // Orbiting photon marker
    if (glowMarkerRef.current) {
      const angle = groupRef.current.rotation.z * 1.5;
      glowMarkerRef.current.position.set(
        Math.cos(angle) * radius,
        Math.sin(angle) * radius,
        0
      );
    }
  });

  return (
    <group rotation={tilt}>
      <group ref={groupRef}>
        {/* Main Torus Ring */}
        <mesh>
          <torusGeometry args={[radius, 0.016, 16, 80]} />
          <meshBasicMaterial color={color} transparent opacity={0.65} />
        </mesh>

        {/* Soft Outer Halo Ring */}
        <mesh>
          <torusGeometry args={[radius, 0.035, 16, 80]} />
          <meshBasicMaterial color={color} transparent opacity={0.18} />
        </mesh>

        {/* HUD Tick Marks */}
        {ticks.map((t, idx) => (
          <mesh key={idx} position={t.pos} rotation={[0, 0, t.rotZ]} geometry={tickGeometry}>
            <meshBasicMaterial color={color} transparent opacity={idx % 4 === 0 ? 0.8 : 0.35} />
          </mesh>
        ))}

        {/* Orbiting Photon Glow Marker */}
        <mesh ref={glowMarkerRef}>
          <sphereGeometry args={[0.045, 12, 12]} />
          <meshBasicMaterial color={color} />
        </mesh>
      </group>
    </group>
  );
};

/* ──────────────────────────────────────────────────────────────────────────
   Ambient Star & Dust Particles
────────────────────────────────────────────────────────────────────────── */
const AmbientDust: React.FC = () => {
  const pointsRef = useRef<THREE.Points>(null);

  const [positions, count] = useMemo(() => {
    const ptCount = 90;
    const pos = new Float32Array(ptCount * 3);
    for (let i = 0; i < ptCount; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 14;
      pos[i * 3 + 1] = (Math.random() - 0.5) * 14;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 10;
    }
    return [pos, ptCount];
  }, []);

  useFrame((_, delta) => {
    if (pointsRef.current) {
      pointsRef.current.rotation.y += delta * 0.02;
    }
  });

  return (
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          args={[positions, 3]}
          count={count}
        />
      </bufferGeometry>
      <pointsMaterial
        size={0.035}
        color="#22D3EE"
        transparent
        opacity={0.35}
        sizeAttenuation
      />
    </points>
  );
};

/* ──────────────────────────────────────────────────────────────────────────
   Internal 3D Scene Implementation
────────────────────────────────────────────────────────────────────────── */
interface SceneContentProps {
  intensity: "calm" | "alert";
  compact: boolean;
  interactive: boolean;
  isRunning: boolean;
  quarantinedCount?: number;
  cameraDollyProgress?: number;
  cameraZoomThrough?: boolean;
}

const DefenseCoreScene: React.FC<SceneContentProps> = ({
  intensity,
  compact,
  interactive,
  isRunning,
  quarantinedCount = 0,
  cameraDollyProgress,
  cameraZoomThrough,
}) => {
  const coreGroupRef = useRef<THREE.Group>(null);
  const coreMeshRef = useRef<THREE.Mesh>(null);
  const coreWireRef = useRef<THREE.Mesh>(null);
  const shaderMatRef = useRef<THREE.ShaderMaterial>(null);

  const particlesMeshRef = useRef<THREE.InstancedMesh>(null);
  const debrisMeshRef = useRef<THREE.InstancedMesh>(null);

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const pulseRef = useRef(0);

  // Trigger pulse on round completion with quarantined count
  const prevQuarantinedRef = useRef(quarantinedCount);
  useEffect(() => {
    if (quarantinedCount !== prevQuarantinedRef.current) {
      pulseRef.current = 1.0;
      prevQuarantinedRef.current = quarantinedCount;
    }
  }, [quarantinedCount]);

  // Colors based on intensity
  const colors = useMemo(() => {
    const isAlert = intensity === "alert";
    return {
      base: new THREE.Color(isAlert ? "#381014" : "#061A30"),
      rim: new THREE.Color(isAlert ? "#FF4D6D" : "#22D3EE"),
      wire: new THREE.Color(isAlert ? "#F5A524" : "#22D3EE"),
      benign: [new THREE.Color("#34D399"), new THREE.Color("#22D3EE")],
      malicious: new THREE.Color("#FF4D6D"),
    };
  }, [intensity]);

  // Shader Uniforms
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uBaseColor: { value: colors.base },
      uRimColor: { value: colors.rim },
      uFresnelPower: { value: 2.2 },
      uPulse: { value: 0 },
    }),
    [colors]
  );

  // Client Updates Particles Simulation State (10 stream particles)
  const particleStreams = useMemo(() => {
    const count = 10;
    return Array.from({ length: count }, (_, i) => {
      // Determine if malicious based on alert/calm
      const isMalicious = intensity === "alert" ? i % 2 === 0 : i % 5 === 0;
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      const dist = 5.5 + Math.random() * 2.0;
      const elevation = (Math.random() - 0.5) * 3.0;

      return {
        id: i,
        pos: new THREE.Vector3(Math.cos(angle) * dist, Math.sin(angle) * dist, elevation),
        origin: new THREE.Vector3(Math.cos(angle) * dist, Math.sin(angle) * dist, elevation),
        speed: 1.2 + Math.random() * 0.8,
        isMalicious,
        color: isMalicious ? colors.malicious : colors.benign[i % 2],
        scale: 0.07 + Math.random() * 0.03,
        active: true,
      };
    });
  }, [intensity, colors]);

  // Debris particles pool (24 instances for deflected malicious fragments)
  const debrisPool = useMemo(() => {
    const count = 24;
    return Array.from({ length: count }, () => ({
      pos: new THREE.Vector3(0, 0, 0),
      vel: new THREE.Vector3(0, 0, 0),
      life: 0,
      active: false,
    }));
  }, []);

  const spawnDebris = (pos: THREE.Vector3) => {
    // Pick 3 inactive debris instances
    let spawned = 0;
    for (let i = 0; i < debrisPool.length && spawned < 3; i++) {
      const d = debrisPool[i];
      if (!d.active) {
        d.pos.copy(pos);
        // Deflect radially outwards and disperse
        const dir = pos.clone().normalize().add(
          new THREE.Vector3(
            (Math.random() - 0.5) * 0.8,
            (Math.random() - 0.5) * 0.8,
            (Math.random() - 0.5) * 0.8
          )
        ).normalize();
        d.vel.copy(dir.multiplyScalar(1.5 + Math.random() * 1.5));
        d.life = 0.5; // lifespan in seconds
        d.active = true;
        spawned++;
      }
    }
  };

  useFrame((state, delta) => {
    const time = state.clock.getElapsedTime();
    const speedMult = isRunning ? 2.5 : 1.0;

    // 1. Camera Parallax & Zoom/Dolly
    const targetX = interactive ? state.pointer.x * 0.35 : state.pointer.x * 0.12;
    const targetY = interactive ? state.pointer.y * 0.35 : state.pointer.y * 0.12;
    state.camera.position.x = THREE.MathUtils.lerp(state.camera.position.x, targetX, 0.05);
    state.camera.position.y = THREE.MathUtils.lerp(state.camera.position.y, targetY, 0.05);

    if (cameraZoomThrough) {
      state.camera.position.z = THREE.MathUtils.lerp(state.camera.position.z, 0.6, 0.08);
    } else if (cameraDollyProgress !== undefined) {
      // Dolly in from 7.5 to 4.5
      const targetZ = THREE.MathUtils.lerp(7.5, 4.8, cameraDollyProgress);
      state.camera.position.z = THREE.MathUtils.lerp(state.camera.position.z, targetZ, 0.06);
    } else {
      const baseZ = compact ? 5.2 : 4.6;
      state.camera.position.z = THREE.MathUtils.lerp(state.camera.position.z, baseZ, 0.05);
    }
    state.camera.lookAt(0, 0, 0);

    // 2. Core Breathing & Rotation
    if (coreMeshRef.current && coreGroupRef.current) {
      const breathe = 1.0 + Math.sin(time * 1.6) * 0.045 + pulseRef.current * 0.18;
      const coreScale = (compact ? 0.78 : 0.95) * breathe;
      coreMeshRef.current.scale.set(coreScale, coreScale, coreScale);

      if (coreWireRef.current) {
        const wireScale = coreScale * 1.06;
        coreWireRef.current.scale.set(wireScale, wireScale, wireScale);
        coreWireRef.current.rotation.y -= delta * 0.15;
      }

      coreMeshRef.current.rotation.y += delta * 0.25 * speedMult;
      coreMeshRef.current.rotation.x += delta * 0.12 * speedMult;

      // Interactive tilt towards pointer
      if (interactive) {
        const tiltX = -state.pointer.y * 0.25;
        const tiltY = state.pointer.x * 0.25;
        coreGroupRef.current.rotation.x = THREE.MathUtils.lerp(coreGroupRef.current.rotation.x, tiltX, 0.08);
        coreGroupRef.current.rotation.y = THREE.MathUtils.lerp(coreGroupRef.current.rotation.y, tiltY, 0.08);
      }
    }

    // 3. Shader Uniforms
    if (shaderMatRef.current) {
      shaderMatRef.current.uniforms.uTime.value = time;
      shaderMatRef.current.uniforms.uPulse.value = pulseRef.current;
    }
    if (pulseRef.current > 0) {
      pulseRef.current = Math.max(0, pulseRef.current - delta * 2.0);
    }

    // 4. Update Particle Streams (Instanced Updates)
    if (particlesMeshRef.current) {
      particleStreams.forEach((p, idx) => {
        const dir = new THREE.Vector3().subVectors(new THREE.Vector3(0, 0, 0), p.pos);
        const dist = dir.length();
        dir.normalize();

        // Move towards center
        p.pos.add(dir.multiplyScalar(p.speed * delta * speedMult));

        // Malicious update hits outer firewall ring (~1.9 radius)
        if (p.isMalicious && dist <= 1.95) {
          spawnDebris(p.pos);
          pulseRef.current = Math.min(1.0, pulseRef.current + 0.3);
          // Respawn at outer perimeter
          p.pos.copy(p.origin);
        } else if (!p.isMalicious && dist <= 0.6) {
          // Benign update merges into core
          pulseRef.current = Math.min(1.0, pulseRef.current + 0.2);
          p.pos.copy(p.origin);
        }

        // Apply matrix & color
        dummy.position.copy(p.pos);
        dummy.scale.set(p.scale, p.scale, p.scale);
        dummy.updateMatrix();
        particlesMeshRef.current!.setMatrixAt(idx, dummy.matrix);
        particlesMeshRef.current!.setColorAt(idx, p.color);
      });
      particlesMeshRef.current.instanceMatrix.needsUpdate = true;
      if (particlesMeshRef.current.instanceColor) {
        particlesMeshRef.current.instanceColor.needsUpdate = true;
      }
    }

    // 5. Update Debris Particles (Fading & Flying outwards)
    if (debrisMeshRef.current) {
      debrisPool.forEach((d, idx) => {
        if (d.active) {
          d.life -= delta;
          d.pos.add(d.vel.clone().multiplyScalar(delta));

          if (d.life <= 0) {
            d.active = false;
            dummy.scale.set(0, 0, 0);
          } else {
            const scale = (d.life / 0.5) * 0.045;
            dummy.position.copy(d.pos);
            dummy.scale.set(scale, scale, scale);
          }
        } else {
          dummy.scale.set(0, 0, 0);
        }
        dummy.updateMatrix();
        debrisMeshRef.current!.setMatrixAt(idx, dummy.matrix);
        debrisMeshRef.current!.setColorAt(idx, colors.malicious);
      });
      debrisMeshRef.current.instanceMatrix.needsUpdate = true;
      if (debrisMeshRef.current.instanceColor) {
        debrisMeshRef.current.instanceColor.needsUpdate = true;
      }
    }
  });

  const coreScaleBase = compact ? 0.8 : 1.0;

  return (
    <>
      {/* Background Depth Fog matching --bg-base (#050A18) */}
      <fog attach="fog" args={["#050A18", 4, 18]} />

      {/* Gentle Ambient Lighting */}
      <ambientLight intensity={0.4} />
      <directionalLight position={[4, 6, 5]} intensity={0.8} />

      {/* Ambient Floating Dust */}
      <AmbientDust />

      {/* Central Defensive Core & Concentric Orbiting Rings */}
      <group ref={coreGroupRef} scale={[coreScaleBase, coreScaleBase, coreScaleBase]}>
        {/* Faceted Core (Icosahedron with Fresnel Shader) */}
        <mesh ref={coreMeshRef}>
          <icosahedronGeometry args={[1.0, 0]} />
          <shaderMaterial
            ref={shaderMatRef}
            args={[CoreShader]}
            uniforms={uniforms}
            transparent
          />
        </mesh>

        {/* Outer Holographic Wireframe Cage */}
        <mesh ref={coreWireRef}>
          <icosahedronGeometry args={[1.0, 0]} />
          <meshBasicMaterial
            wireframe
            color={colors.wire}
            transparent
            opacity={0.3}
          />
        </mesh>

        {/* Inner Light Core Pulse */}
        <pointLight
          color={intensity === "alert" ? "#FF4D6D" : "#22D3EE"}
          intensity={1.2 + pulseRef.current * 1.5}
          distance={4}
        />

        {/* Concentric Defense Rings */}
        {/* Layer 1: Statistical Filter (Cyan) */}
        <DefenseRing
          radius={1.85}
          color="#22D3EE"
          tilt={[0.35, 0.2, 0.1]}
          speed={0.45}
          isRunning={isRunning}
          layerLabel="Layer 1: Statistical"
        />

        {/* Layer 2: MARS Backdoor Forensics (Purple) */}
        <DefenseRing
          radius={2.45}
          color="#8B5CF6"
          tilt={[-0.25, 0.45, -0.2]}
          speed={-0.35}
          isRunning={isRunning}
          layerLabel="Layer 2: MARS"
        />

        {/* Layer 3: Trimmed-Mean Aggregator (Green) */}
        <DefenseRing
          radius={3.05}
          color="#34D399"
          tilt={[0.45, -0.3, 0.35]}
          speed={0.25}
          isRunning={isRunning}
          layerLabel="Layer 3: TrimMean"
        />
      </group>

      {/* Instanced Client Update Streams (10 streams) */}
      <instancedMesh
        ref={particlesMeshRef}
        args={[undefined, undefined, 10]}
      >
        <octahedronGeometry args={[1, 0]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>

      {/* Instanced Deflected Debris Fragments (24 debris) */}
      <instancedMesh
        ref={debrisMeshRef}
        args={[undefined, undefined, 24]}
      >
        <tetrahedronGeometry args={[1, 0]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
    </>
  );
};

/* ──────────────────────────────────────────────────────────────────────────
   Exported DefenseCore3D Component (Wrapped in SceneShell)
────────────────────────────────────────────────────────────────────────── */
export const DefenseCore3D: React.FC<DefenseCore3DProps> = ({
  intensity = "calm",
  compact = false,
  interactive = false,
  isRunning = false,
  quarantinedCount = 0,
  cameraDollyProgress,
  cameraZoomThrough = false,
  fallback2D,
  className = "w-full h-full",
  style,
}) => {
  return (
    <SceneShell
      fallback2D={fallback2D}
      className={className}
      style={style}
      camera={{ position: [0, 0, compact ? 5.2 : 4.6], fov: 45 }}
      ariaLabel="Holographic Defense Core 3D Visualization"
    >
      <DefenseCoreScene
        intensity={intensity}
        compact={compact}
        interactive={interactive}
        isRunning={isRunning}
        quarantinedCount={quarantinedCount}
        cameraDollyProgress={cameraDollyProgress}
        cameraZoomThrough={cameraZoomThrough}
      />
    </SceneShell>
  );
};

export default DefenseCore3D;
