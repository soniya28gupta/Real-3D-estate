import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';
import { isSoftwareWebGL, isWebGLAvailable, WebGLErrorBoundary } from './SceneShell.tsx';

interface HeroDepthStage3DProps {
  /** Overall hero scroll progress [0..1] (0.00 - 0.19 is Chapter 01) */
  scrollProgressRef: React.MutableRefObject<number>;
  /** Normalized pointer offset [-0.5..0.5] */
  pointerRef: React.MutableRefObject<{ x: number; y: number }>;
  /** Pause frame loop when scrolled past Chapter 01 */
  active: boolean;
  /** Respect prefers-reduced-motion */
  reducedMotion: boolean;
}

interface FloorSpec {
  y: number;
  w: number;
  d: number;
  h: number;
  slabThick: number;
  litIntensity: number;
  tier: number;
}

const _camGoal = new THREE.Vector3();
const _lookGoal = new THREE.Vector3();
const _dummy = new THREE.Object3D();

// Build a sculptural modern terraced luxury sky-tower with setback volumes (12 floors + podium + crown)
function buildFloorSpecs(): FloorSpec[] {
  const specs: FloorSpec[] = [];
  let y = -2.25;
  const count = 13;
  for (let i = 0; i < count; i++) {
    const tier = i < 2 ? 0 : i < 7 ? 1 : i < 11 ? 2 : 3;
    const w = tier === 0 ? 2.85 : tier === 1 ? 2.15 : tier === 2 ? 1.72 : 1.24;
    const d = tier === 0 ? 2.05 : tier === 1 ? 1.52 : tier === 2 ? 1.26 : 0.96;
    const h = i === 0 ? 0.44 : i === count - 1 ? 0.34 : 0.31;
    const slabThick = i === 0 ? 0.08 : 0.055;
    // Alternating subtle warm architectural interior glow pattern
    const litPattern = [0.65, 0.38, 0.85, 0.28, 0.92, 0.48, 0.72, 0.35, 0.9, 0.52, 0.8, 0.4, 0.96];
    specs.push({
      y,
      w,
      d,
      h,
      slabThick,
      litIntensity: litPattern[i % litPattern.length],
      tier,
    });
    y += h;
  }
  return specs;
}

const HeroTowerRig: React.FC<{
  scrollProgressRef: React.MutableRefObject<number>;
  pointerRef: React.MutableRefObject<{ x: number; y: number }>;
  reducedMotion: boolean;
}> = ({ scrollProgressRef, pointerRef, reducedMotion }) => {
  const towerRef = useRef<THREE.Group | null>(null);
  const floorRefs = useRef<(THREE.Group | null)[]>([]);
  const motesRef = useRef<THREE.InstancedMesh | null>(null);
  const gridLineMatRef = useRef<THREE.LineBasicMaterial | null>(null);
  const ringMatRef = useRef<THREE.MeshBasicMaterial | null>(null);
  const { camera } = useThree();

  const specs = useMemo(() => buildFloorSpecs(), []);
  const moteCount = 68;

  const moteSeeds = useMemo(() => {
    let s = 9012;
    const rand = () => {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };
    return Array.from({ length: moteCount }, () => ({
      x: (rand() - 0.5) * 14,
      y: (rand() - 0.42) * 7.5,
      z: (rand() - 0.5) * 8 - 1,
      speed: 0.14 + rand() * 0.28,
      phase: rand() * Math.PI * 2,
      scale: 0.018 + rand() * 0.036,
    }));
  }, []);

  // Architectural ground datum lines (clean minimal radial hairline grid fading outward)
  const datumLinesGeo = useMemo(() => {
    const pts: number[] = [];
    const extent = 9;
    const step = 0.9;
    for (let i = -extent; i <= extent; i += step) {
      pts.push(i, 0, -extent, i, 0, extent);
      pts.push(-extent, 0, i, extent, 0, i);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    return g;
  }, []);

  useEffect(() => () => datumLinesGeo.dispose(), [datumLinesGeo]);

  // Smooth vertical rising assembly on initial mount
  const introRef = useRef(reducedMotion ? 1 : 0);

  useFrame((state, rawDelta) => {
    const dt = Math.min(0.05, rawDelta);
    const t = state.clock.elapsedTime;
    const mx = pointerRef.current.x;
    const my = pointerRef.current.y;
    const scrollP = Math.max(0, Math.min(1, scrollProgressRef.current));
    const exitP = Math.max(0, Math.min(1, scrollP / 0.19));

    // Smooth cinematic entrance (0 -> 1 over ~1.4s)
    if (introRef.current < 1) {
      introRef.current = Math.min(1, introRef.current + dt * 0.72);
    }
    const introEase = 1 - Math.pow(1 - introRef.current, 3);

    // Whole architectural tower responds cleanly to pointer + scroll + subtle gentle breath
    const tower = towerRef.current;
    if (tower) {
      const targetRotY = -0.58 + mx * 0.72 + exitP * 1.15 + (reducedMotion ? 0 : Math.sin(t * 0.24) * 0.11);
      const targetRotX = 0.05 + my * 0.18 + exitP * 0.08;
      tower.rotation.y = THREE.MathUtils.damp(tower.rotation.y, targetRotY, 4.2, dt);
      tower.rotation.x = THREE.MathUtils.damp(tower.rotation.x, targetRotX, 4.2, dt);
      tower.position.y = THREE.MathUtils.damp(
        tower.position.y,
        (1 - introEase) * -1.4 + exitP * 1.25 + (reducedMotion ? 0 : Math.sin(t * 0.45) * 0.05),
        4.5,
        dt
      );
      tower.position.x = THREE.MathUtils.damp(tower.position.x, 2.35 - mx * 0.35 - exitP * 0.8, 4.5, dt);
      tower.position.z = THREE.MathUtils.damp(tower.position.z, -0.35 + exitP * 2.1, 4.5, dt);
    }

    // Exploded architectural floorplate cascade on scroll & staggered entrance rise
    for (let i = 0; i < specs.length; i++) {
      const fg = floorRefs.current[i];
      if (!fg) continue;
      const spec = specs[i];
      const staggerDelay = i * 0.045;
      const localIntro = Math.max(0, Math.min(1, (introRef.current - staggerDelay) / 0.55));
      const easedIntro = 1 - Math.pow(1 - localIntro, 3);

      // Gentle breathing separation on scroll so users literally watch the tower expand in 3D
      const explodeOffset = exitP * (i - 3) * 0.22;
      const targetY = spec.y + explodeOffset - (1 - easedIntro) * 0.9;
      fg.position.y = THREE.MathUtils.damp(fg.position.y, targetY, 6, dt);
      const scaleXZ = 0.94 + easedIntro * 0.06;
      fg.scale.set(scaleXZ, Math.max(0.01, easedIntro), scaleXZ);
      fg.rotation.y = THREE.MathUtils.damp(fg.rotation.y, exitP * i * 0.045, 5, dt);
    }

    // Ambient sunlit golden dust motes floating in true 3D space
    const motes = motesRef.current;
    if (motes) {
      for (let i = 0; i < moteCount; i++) {
        const m = moteSeeds[i];
        const driftY = reducedMotion ? 0 : Math.sin(t * m.speed + m.phase) * 0.55;
        const driftX = reducedMotion ? 0 : Math.cos(t * m.speed * 0.7 + m.phase) * 0.32;
        _dummy.position.set(m.x + driftX - mx * 1.4, m.y + driftY + exitP * 1.4, m.z);
        const pulse = reducedMotion ? 1 : 0.78 + Math.sin(t * 1.4 + m.phase) * 0.22;
        _dummy.scale.setScalar(m.scale * pulse);
        _dummy.rotation.set(t * 0.2, t * 0.3, m.phase);
        _dummy.updateMatrix();
        motes.setMatrixAt(i, _dummy.matrix);
      }
      motes.instanceMatrix.needsUpdate = true;
    }

    if (gridLineMatRef.current) {
      gridLineMatRef.current.opacity = Math.max(0.03, 0.18 * (1 - exitP * 0.78));
    }
    if (ringMatRef.current) {
      ringMatRef.current.opacity = Math.max(0.04, 0.24 * (1 - exitP * 0.78));
    }

    // Smooth cinematic camera parallax matching pointer movement
    _camGoal.set(mx * 1.45, 1.05 - my * 0.65 + exitP * 0.9, 8.85 - exitP * 1.65);
    camera.position.lerp(_camGoal, 1 - Math.exp(-4 * dt));
    _lookGoal.set(0.85, 0.15 + exitP * 0.5, 0);
    camera.lookAt(_lookGoal);
  });

  return (
    <>
      {/* Studio warm golden-hour reflection softboxes for crisp bronze & glass highlights */}
      <Environment resolution={64} frames={1} environmentIntensity={0.8}>
        <Lightformer
          form="rect"
          intensity={3.2}
          position={[8, 6, 5]}
          rotation={[0, -0.8, 0]}
          scale={[12, 5, 1]}
          color="#FFD8A6"
        />
        <Lightformer
          form="rect"
          intensity={1.5}
          position={[-7, 4, 2]}
          rotation={[0, 0.9, 0]}
          scale={[9, 5, 1]}
          color="#9AB6D8"
        />
        <Lightformer
          form="ring"
          intensity={1.6}
          position={[0, 10, -2]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[14, 14, 1]}
          color="#F4D39B"
        />
      </Environment>

      <hemisphereLight args={['#B9CBE0', '#5E3D22', 0.85]} />
      <directionalLight position={[7, 8, 6]} intensity={2.6} color="#FFE0B2" />
      <directionalLight position={[-6, 3, -5]} intensity={1.15} color="#8BAAD4" />
      <pointLight position={[2.4, 2.2, 2.5]} intensity={8} distance={10} decay={2} color="#F2B872" />

      {/* Ground architectural hairline datum plane */}
      <group position={[2.35, -2.35, -0.35]}>
        <lineSegments geometry={datumLinesGeo}>
          <lineBasicMaterial
            ref={gridLineMatRef}
            color="#E8C89E"
            transparent
            opacity={0.18}
            depthWrite={false}
          />
        </lineSegments>
        {/* Subtle dark circular base plinth anchoring the model */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
          <ringGeometry args={[1.65, 2.45, 48]} />
          <meshBasicMaterial
            ref={ringMatRef}
            color="#D4B47C"
            transparent
            opacity={0.24}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
      </group>

      {/* Sculptural composite multi-tier glass & brushed-bronze architectural tower */}
      <group ref={towerRef} position={[2.35, 0, -0.35]} rotation={[0.05, -0.58, 0]}>
        {specs.map((spec, idx) => (
          <group
            key={`floor-${idx}`}
            ref={(el) => {
              floorRefs.current[idx] = el;
            }}
            position={[0, spec.y, 0]}
          >
            {/* Dark architectural floor slab with slight cantilever */}
            <mesh position={[0, -spec.h * 0.42, 0]}>
              <boxGeometry args={[spec.w + 0.14, spec.slabThick, spec.d + 0.14]} />
              <meshStandardMaterial color="#211C17" metalness={0.62} roughness={0.34} />
            </mesh>

            {/* Thin luminous champagne-bronze perimeter fascia edge */}
            <mesh position={[0, -spec.h * 0.42 + spec.slabThick * 0.52, 0]}>
              <boxGeometry args={[spec.w + 0.16, 0.016, spec.d + 0.16]} />
              <meshStandardMaterial
                color="#D4B47C"
                metalness={0.94}
                roughness={0.2}
                emissive="#A67A3D"
                emissiveIntensity={0.2}
              />
            </mesh>

            {/* Smoked low-iron architectural glass curtain wall */}
            <mesh>
              <boxGeometry args={[spec.w, spec.h - spec.slabThick, spec.d]} />
              <meshStandardMaterial
                color="#1E2630"
                metalness={0.38}
                roughness={0.14}
                transparent
                opacity={0.46}
                depthWrite={false}
              />
            </mesh>

            {/* Warm amber recessed interior core glowing softly behind the glazing */}
            <mesh>
              <boxGeometry args={[spec.w * 0.72, (spec.h - spec.slabThick) * 0.78, spec.d * 0.72]} />
              <meshStandardMaterial
                color="#3B2B1E"
                emissive="#E8A456"
                emissiveIntensity={spec.litIntensity * 0.52}
                roughness={0.6}
                metalness={0.15}
              />
            </mesh>

            {/* Corner vertical structural bronze fins */}
            {[
              [-1, -1],
              [1, -1],
              [-1, 1],
              [1, 1],
            ].map(([sx, sz], fi) => (
              <mesh
                key={fi}
                position={[sx * (spec.w * 0.5 + 0.01), 0, sz * (spec.d * 0.5 + 0.01)]}
              >
                <boxGeometry args={[0.042, spec.h, 0.042]} />
                <meshStandardMaterial color="#C8A26A" metalness={0.92} roughness={0.24} />
              </mesh>
            ))}

            {/* Side vertical louver mullions along wide facade */}
            <mesh position={[-spec.w * 0.22, 0, spec.d * 0.5 + 0.012]}>
              <boxGeometry args={[0.018, spec.h, 0.032]} />
              <meshStandardMaterial color="#D4B47C" metalness={0.88} roughness={0.26} />
            </mesh>
            <mesh position={[spec.w * 0.22, 0, spec.d * 0.5 + 0.012]}>
              <boxGeometry args={[0.018, spec.h, 0.032]} />
              <meshStandardMaterial color="#D4B47C" metalness={0.88} roughness={0.26} />
            </mesh>
            <mesh position={[-spec.w * 0.22, 0, -spec.d * 0.5 - 0.012]}>
              <boxGeometry args={[0.018, spec.h, 0.032]} />
              <meshStandardMaterial color="#D4B47C" metalness={0.88} roughness={0.26} />
            </mesh>
            <mesh position={[spec.w * 0.22, 0, -spec.d * 0.5 - 0.012]}>
              <boxGeometry args={[0.018, spec.h, 0.032]} />
              <meshStandardMaterial color="#D4B47C" metalness={0.88} roughness={0.26} />
            </mesh>

            {/* Rooftop architectural sky-pavilion pergola on crown floor */}
            {idx === specs.length - 1 && (
              <group position={[0, spec.h * 0.55, 0]}>
                <mesh position={[0, 0.24, 0]}>
                  <boxGeometry args={[spec.w * 1.15, 0.045, spec.d * 1.15]} />
                  <meshStandardMaterial color="#D4B47C" metalness={0.92} roughness={0.22} />
                </mesh>
                <mesh position={[0, 0.44, 0]}>
                  <boxGeometry args={[0.025, 0.45, 0.025]} />
                  <meshStandardMaterial color="#F4DFB8" metalness={0.95} roughness={0.18} />
                </mesh>
              </group>
            )}
          </group>
        ))}
      </group>

      {/* Ambient sunlit golden atmospheric motes drifting in genuine 3D space */}
      <instancedMesh ref={motesRef} args={[undefined, undefined, moteCount]} frustumCulled={false}>
        <octahedronGeometry args={[1, 0]} />
        <meshBasicMaterial color="#F7DEC0" transparent opacity={0.62} depthWrite={false} />
      </instancedMesh>
    </>
  );
};

export const HeroDepthStage3D: React.FC<HeroDepthStage3DProps> = ({
  scrollProgressRef,
  pointerRef,
  active,
  reducedMotion,
}) => {
  const [webglOk, setWebglOk] = useState(true);
  const isSwGl = useMemo(() => isSoftwareWebGL(), []);

  useEffect(() => {
    setWebglOk(isWebGLAvailable());
  }, []);

  if (!webglOk) return null;

  return (
    <WebGLErrorBoundary fallback={null}>
      <Canvas
        frameloop={active ? 'always' : 'never'}
        dpr={isSwGl ? 1 : [1, 1.5]}
        camera={{ position: [0, 1.05, 8.85], fov: 36, near: 0.2, far: 60 }}
        gl={{
          antialias: !isSwGl,
          alpha: true,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.12,
        }}
        className="w-full h-full"
      >
        <HeroTowerRig
          scrollProgressRef={scrollProgressRef}
          pointerRef={pointerRef}
          reducedMotion={reducedMotion}
        />
      </Canvas>
    </WebGLErrorBoundary>
  );
};
