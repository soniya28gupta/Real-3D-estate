import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { createClayBrickMaps } from './proceduralTextures.ts';
import { isSoftwareWebGL, isWebGLAvailable, WebGLErrorBoundary } from './SceneShell.tsx';

interface BrickScrollStage3DProps {
  /** Normalized progress within the brick chapter [0..1] */
  progressRef: React.MutableRefObject<number>;
  /** Normalized pointer offset [-0.5..0.5] */
  pointerRef: React.MutableRefObject<{ x: number; y: number }>;
  /** Pause frame loop when chapter is off-screen / invisible */
  active: boolean;
  /** Respect prefers-reduced-motion */
  reducedMotion: boolean;
}

const ROWS = 9;
const COLS = 20;
const BRICK_COUNT = ROWS * COLS;

interface BrickSlot {
  finalPos: THREE.Vector3;
  finalRotY: number;
  startPos: THREE.Vector3;
  startRot: THREE.Euler;
  order: number;
  tint: THREE.Color;
}

const _dummy = new THREE.Object3D();
const _pos = new THREE.Vector3();
const _camGoal = new THREE.Vector3();
const _lookGoal = new THREE.Vector3();

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

const BrickAssemblyRig: React.FC<{
  progressRef: React.MutableRefObject<number>;
  pointerRef: React.MutableRefObject<{ x: number; y: number }>;
  reducedMotion: boolean;
}> = ({ progressRef, pointerRef, reducedMotion }) => {
  const heroBrickRef = useRef<THREE.Group | null>(null);
  const instancedRef = useRef<THREE.InstancedMesh | null>(null);
  const plinthRef = useRef<THREE.Mesh | null>(null);
  const { camera } = useThree();

  const smoothProgressRef = useRef(0);

  const clayMaps = useMemo(() => createClayBrickMaps(), []);
  useEffect(() => () => clayMaps.dispose(), [clayMaps]);

  const brickGeo = useMemo(() => new THREE.BoxGeometry(0.96, 0.31, 0.46), []);
  useEffect(() => () => brickGeo.dispose(), [brickGeo]);

  // Precompute deterministic curved masonry wall slots along a sweeping architectural arc
  const slots = useMemo<BrickSlot[]>(() => {
    const list: BrickSlot[] = [];
    const radius = 8.4;
    const arcSpan = Math.PI * 0.56;
    const startAngle = -arcSpan * 0.5;
    const courseH = 0.345;
    const baseY = -1.65;

    let seed = 4219;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let row = 0; row < ROWS; row++) {
      const stagger = row % 2 === 0 ? 0 : 0.5;
      for (let col = 0; col < COLS; col++) {
        const u = (col + stagger) / COLS;
        const theta = startAngle + u * arcSpan;
        const fx = Math.sin(theta) * radius;
        const fz = Math.cos(theta) * radius - radius + 0.6;
        const fy = baseY + row * courseH;

        // Bricks start loosely scattered behind/above/below so they fly into the sweeping wall
        const spreadAngle = theta + (rand() - 0.5) * 0.9;
        const spreadDist = 2.6 + rand() * 5.2;
        const sx = Math.sin(spreadAngle) * (radius + spreadDist) * 0.68;
        const sz = fz - 1.5 - rand() * 4.2;
        const sy = fy + (rand() - 0.45) * 4.6;

        // Subtle kiln-fired color variation across the masonry courses
        const shade = 0.78 + rand() * 0.34;
        const tint = new THREE.Color(
          Math.min(1, shade * (0.98 + rand() * 0.08)),
          Math.min(1, shade * (0.86 + rand() * 0.12)),
          Math.min(1, shade * (0.78 + rand() * 0.12))
        );

        // Staggered arrival order sweeps left-to-right and bottom-to-top
        const order = Math.min(0.62, (row / ROWS) * 0.32 + (col / COLS) * 0.28 + rand() * 0.06);

        list.push({
          finalPos: new THREE.Vector3(fx, fy, fz),
          finalRotY: theta,
          startPos: new THREE.Vector3(sx, sy, sz),
          startRot: new THREE.Euler(
            (rand() - 0.5) * Math.PI * 0.9,
            theta + (rand() - 0.5) * Math.PI,
            (rand() - 0.5) * Math.PI * 0.5
          ),
          order,
          tint,
        });
      }
    }
    return list;
  }, []);

  // Apply per-instance kiln variation tint once
  useEffect(() => {
    const mesh = instancedRef.current;
    if (!mesh) return;
    for (let i = 0; i < BRICK_COUNT; i++) {
      mesh.setColorAt(i, slots[i].tint);
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [slots]);

  useFrame((state, rawDelta) => {
    const dt = Math.min(0.05, rawDelta);
    const targetP = Math.max(0, Math.min(1, progressRef.current));
    smoothProgressRef.current = THREE.MathUtils.damp(
      smoothProgressRef.current,
      targetP,
      reducedMotion ? 18 : 6.5,
      dt
    );
    const p = smoothProgressRef.current;

    const mx = pointerRef.current.x;
    const my = pointerRef.current.y;
    const t = state.clock.elapsedTime;

    // -------------------------------------------------------------
    // Phase A (0 -> 0.48): Single sculptural kiln-fired clay brick
    // -------------------------------------------------------------
    const heroBrick = heroBrickRef.current;
    if (heroBrick) {
      const fadeOut = smoothstep(0.32, 0.5, p);
      const scale = Math.max(0.001, 1.0 - fadeOut * 0.72);
      heroBrick.visible = p < 0.54;
      heroBrick.scale.setScalar(scale);

      const floatY = reducedMotion ? 0 : Math.sin(t * 0.9) * 0.08;
      heroBrick.position.x = THREE.MathUtils.damp(heroBrick.position.x, -mx * 0.35 + (1 - fadeOut) * 0.35, 5, dt);
      heroBrick.position.y = THREE.MathUtils.damp(heroBrick.position.y, floatY - fadeOut * 0.4 + my * 0.25, 5, dt);
      heroBrick.position.z = THREE.MathUtils.damp(heroBrick.position.z, 1.2 - fadeOut * 2.1, 5, dt);

      const rotXTarget = 0.28 + my * 0.55 + Math.sin(p * Math.PI) * 0.22;
      const rotYTarget = -0.58 + mx * 0.9 + p * Math.PI * 1.45 + (reducedMotion ? 0 : Math.sin(t * 0.35) * 0.09);
      const rotZTarget = -0.1 + p * 0.18;

      heroBrick.rotation.x = THREE.MathUtils.damp(heroBrick.rotation.x, rotXTarget, 5.5, dt);
      heroBrick.rotation.y = THREE.MathUtils.damp(heroBrick.rotation.y, rotYTarget, 5.5, dt);
      heroBrick.rotation.z = THREE.MathUtils.damp(heroBrick.rotation.z, rotZTarget, 5.5, dt);
    }

    // -------------------------------------------------------------
    // Phase B (0.28 -> 1.0): Curved masonry facade assembling
    // -------------------------------------------------------------
    const mesh = instancedRef.current;
    if (mesh) {
      const wallReveal = smoothstep(0.24, 0.92, p);
      mesh.visible = p > 0.2;

      for (let i = 0; i < BRICK_COUNT; i++) {
        const slot = slots[i];
        const localT = smoothstep(slot.order * 0.65, slot.order * 0.65 + 0.38, wallReveal);

        _pos.lerpVectors(slot.startPos, slot.finalPos, localT);
        _dummy.position.copy(_pos);
        _dummy.rotation.set(
          THREE.MathUtils.lerp(slot.startRot.x, 0, localT),
          THREE.MathUtils.lerp(slot.startRot.y, slot.finalRotY, localT),
          THREE.MathUtils.lerp(slot.startRot.z, 0, localT)
        );
        const s = 0.01 + localT * 0.99;
        _dummy.scale.set(s, s, s);
        _dummy.updateMatrix();
        mesh.setMatrixAt(i, _dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }

    // Subtle dark concrete floor curve beneath the assembling masonry
    if (plinthRef.current) {
      plinthRef.current.position.y = THREE.MathUtils.damp(
        plinthRef.current.position.y,
        -1.86 - (1 - smoothstep(0.25, 0.85, p)) * 0.8,
        5,
        dt
      );
    }

    // Cinematic camera sweep: close studio portrait -> wide architectural curve sweep
    const sweep = smoothstep(0.26, 0.98, p);
    const camX = THREE.MathUtils.lerp(0.15, -2.1, sweep) + mx * 0.85;
    const camY = THREE.MathUtils.lerp(0.45, 0.65, sweep) - my * 0.45;
    const camZ = THREE.MathUtils.lerp(4.9, 6.95, sweep);
    _camGoal.set(camX, camY, camZ);
    camera.position.lerp(_camGoal, 1 - Math.exp(-4.5 * dt));

    _lookGoal.set(THREE.MathUtils.lerp(0.18, 0.45, sweep), THREE.MathUtils.lerp(0.0, -0.05, sweep), 0);
    camera.lookAt(_lookGoal);
  });

  return (
    <>
      <color attach="background" args={['#0F0C0A']} />
      <fog attach="fog" args={['#0F0C0A', 8, 22]} />

      {/* Warm amber studio key + soft skylight reflections */}
      <Environment resolution={64} frames={1} environmentIntensity={0.62}>
        <Lightformer
          form="rect"
          intensity={2.6}
          position={[5, 6, 6]}
          rotation={[0, -0.5, 0]}
          scale={[10, 5, 1]}
          color="#FFD6A0"
        />
        <Lightformer
          form="rect"
          intensity={1.1}
          position={[-6, 3, 2]}
          rotation={[0, 1.0, 0]}
          scale={[8, 4, 1]}
          color="#8BA6C8"
        />
        <Lightformer
          form="ring"
          intensity={1.4}
          position={[0, 8, -4]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[12, 12, 1]}
          color="#D4B47C"
        />
      </Environment>

      <hemisphereLight args={['#B8C4D4', '#382018', 0.68]} />
      <directionalLight
        position={[5.5, 6.8, 5.2]}
        intensity={2.85}
        color="#FFD8AC"
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0005}
        shadow-normalBias={0.02}
      />
      <directionalLight position={[-6.5, 2.2, -3.5]} intensity={1.1} color="#7E9EC4" />
      <pointLight position={[2.8, -1.0, 3.2]} intensity={9} distance={10} decay={2} color="#E69B5C" />

      {/* Hero composite kiln-fired terracotta brick (beveled body + recessed frog stamp) */}
      <group ref={heroBrickRef} position={[0.35, 0, 1.2]}>
        {/* Primary beveled brick mass */}
        <RoundedBox args={[2.55, 0.84, 1.24]} radius={0.065} smoothness={4} castShadow receiveShadow>
          <meshStandardMaterial
            map={clayMaps.map}
            bumpMap={clayMaps.bumpMap}
            bumpScale={0.045}
            roughnessMap={clayMaps.roughnessMap}
            roughness={0.88}
            metalness={0.03}
          />
        </RoundedBox>

        {/* Subtle recessed frog rim lip on top face for unmistakable architectural realism */}
        <mesh position={[0, 0.422, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.68, 0.018, 0.56]} />
          <meshStandardMaterial
            map={clayMaps.map}
            bumpMap={clayMaps.bumpMap}
            bumpScale={0.06}
            color="#5C2617"
            roughness={0.96}
            metalness={0.02}
          />
        </mesh>

        {/* Brushed bronze manufacturer datum bar embedded subtly inside frog */}
        <mesh position={[0, 0.432, 0]}>
          <boxGeometry args={[0.92, 0.008, 0.05]} />
          <meshStandardMaterial color="#D4B47C" metalness={0.9} roughness={0.28} />
        </mesh>
      </group>

      {/* Curved architectural masonry facade assembled from 180 instanced kiln-fired bricks */}
      <instancedMesh
        ref={instancedRef}
        args={[brickGeo, undefined, BRICK_COUNT]}
        castShadow
        receiveShadow
        frustumCulled={false}
      >
        <meshStandardMaterial
          map={clayMaps.map}
          bumpMap={clayMaps.bumpMap}
          bumpScale={0.038}
          roughnessMap={clayMaps.roughnessMap}
          roughness={0.9}
          metalness={0.03}
        />
      </instancedMesh>

      {/* Grounded dark basalt datum floor plane */}
      <mesh ref={plinthRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, -2.6, 0]} receiveShadow>
        <circleGeometry args={[20, 48]} />
        <meshStandardMaterial color="#14100D" roughness={0.62} metalness={0.22} />
      </mesh>
    </>
  );
};

export const BrickScrollStage3D: React.FC<BrickScrollStage3DProps> = ({
  progressRef,
  pointerRef,
  active,
  reducedMotion,
}) => {
  const [webglOk, setWebglOk] = useState(true);
  const isSwGl = useMemo(() => isSoftwareWebGL(), []);

  useEffect(() => {
    setWebglOk(isWebGLAvailable());
  }, []);

  const fallback = (
    <div
      aria-hidden="true"
      className="w-full h-full bg-[radial-gradient(ellipse_at_55%_45%,#5A281A_0%,#1D110D_48%,#0F0C0A_100%)]"
    />
  );

  if (!webglOk) return fallback;

  return (
    <WebGLErrorBoundary fallback={fallback}>
      <Canvas
        frameloop={active ? 'always' : 'never'}
        dpr={isSwGl ? 1 : [1, 1.5]}
        shadows={!isSwGl}
        camera={{ position: [0.15, 0.45, 4.9], fov: 36, near: 0.2, far: 50 }}
        gl={{
          antialias: !isSwGl,
          alpha: false,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.08,
        }}
        className="w-full h-full"
      >
        <BrickAssemblyRig
          progressRef={progressRef}
          pointerRef={pointerRef}
          reducedMotion={reducedMotion}
        />
      </Canvas>
    </WebGLErrorBoundary>
  );
};
