import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer, Sparkles } from '@react-three/drei';
import * as THREE from 'three';
import { isSoftwareWebGL, isWebGLAvailable, WebGLErrorBoundary } from './SceneShell.tsx';
import {
  createRadialShadowMap,
  createTeakMap,
  createTerracottaBrickMap,
  createTravertineMap,
} from './proceduralTextures.ts';

export type HeroLightingMode = 'twilight' | 'golden';
export type HeroFocusZone = 'overview' | 'pool' | 'pavilion' | 'terrace';

interface HeroScene3DProps {
  scrollProgressRef: React.MutableRefObject<number>;
  pointerRef: React.MutableRefObject<{ x: number; y: number }>;
  lighting: HeroLightingMode;
  focusZone: HeroFocusZone;
  onSelectZone: (zone: HeroFocusZone) => void;
  paused: boolean;
  reducedMotion: boolean;
  fallbackImage: string;
}

const CAMERA_ZONES: Record<
  HeroFocusZone,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  overview: { pos: [14.5, 5.2, 16.5], target: [-2.4, 2.0, -0.5] },
  pool: { pos: [6.8, 2.4, 12.0], target: [-0.8, 0.8, 1.5] },
  pavilion: { pos: [10.0, 3.0, 9.2], target: [0.4, 1.6, -0.4] },
  terrace: { pos: [11.2, 7.6, 10.6], target: [-0.2, 3.4, -0.8] },
};

const HERO_HOTSPOTS: Array<{
  zone: Exclude<HeroFocusZone, 'overview'>;
  label: string;
  pos: [number, number, number];
}> = [
  { zone: 'pool', label: 'Infinity Pool', pos: [-2.4, 0.72, 3.6] },
  { zone: 'pavilion', label: 'Terracotta Core', pos: [-4.2, 3.8, 0.6] },
  { zone: 'terrace', label: 'Upper Terrace', pos: [2.6, 4.4, 2.2] },
];

// Reusable vectors for zero GC inside useFrame
const _camGoal = new THREE.Vector3();
const _targetGoal = new THREE.Vector3();
const _lookCur = new THREE.Vector3(-2.4, 2.0, -0.5);
const _scaleVec = new THREE.Vector3(1, 1, 1);
const _projVec = new THREE.Vector3();
const _dummy = new THREE.Object3D();
const _col = new THREE.Color();

/**
 * Custom GLSL atmospheric twilight/golden sky dome shader.
 */
const SkyDome: React.FC<{ lighting: HeroLightingMode }> = ({ lighting }) => {
  const matRef = useRef<THREE.ShaderMaterial | null>(null);

  const uniforms = useMemo(
    () => ({
      uTopColor: { value: new THREE.Color('#0E131E') },
      uMidColor: { value: new THREE.Color('#342828') },
      uHorizonColor: { value: new THREE.Color('#C48752') },
      uSunDir: { value: new THREE.Vector3(-0.65, 0.16, -0.74).normalize() },
      uSunIntensity: { value: 1.0 },
    }),
    []
  );

  useFrame((_, rawDelta) => {
    const dt = Math.min(0.05, rawDelta);
    const mat = matRef.current;
    if (!mat) return;
    const isGolden = lighting === 'golden';
    const k = 1 - Math.exp(-3.0 * dt);
    mat.uniforms.uTopColor.value.lerp(
      _col.set(isGolden ? '#2B4C73' : '#0E131E'),
      k
    );
    mat.uniforms.uMidColor.value.lerp(
      _col.set(isGolden ? '#8C7A72' : '#322627'),
      k
    );
    mat.uniforms.uHorizonColor.value.lerp(
      _col.set(isGolden ? '#EFC693' : '#C2824E'),
      k
    );
    mat.uniforms.uSunIntensity.value = THREE.MathUtils.lerp(
      mat.uniforms.uSunIntensity.value,
      isGolden ? 1.3 : 0.9,
      k
    );
  });

  return (
    <mesh scale={[-1, 1, 1]}>
      <sphereGeometry args={[72, 32, 20]} />
      <shaderMaterial
        ref={matRef}
        side={THREE.BackSide}
        depthWrite={false}
        uniforms={uniforms}
        vertexShader={`
          varying vec3 vWorldDir;
          void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldDir = normalize(position);
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `}
        fragmentShader={`
          uniform vec3 uTopColor;
          uniform vec3 uMidColor;
          uniform vec3 uHorizonColor;
          uniform vec3 uSunDir;
          uniform float uSunIntensity;
          varying vec3 vWorldDir;
          void main() {
            float h = clamp(vWorldDir.y, 0.0, 1.0);
            vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.24, h));
            col = mix(col, uTopColor, smoothstep(0.2, 0.78, h));
            float sunDot = max(dot(normalize(vWorldDir), uSunDir), 0.0);
            col += vec3(1.0, 0.74, 0.44) * pow(sunDot, 18.0) * 0.42 * uSunIntensity;
            col += vec3(1.0, 0.88, 0.72) * pow(sunDot, 140.0) * 0.85 * uSunIntensity;
            gl_FragColor = vec4(col, 1.0);
          }
        `}
      />
    </mesh>
  );
};

/**
 * Custom GLSL animated infinity reflection pool surface.
 */
const InfinityPoolWater: React.FC<{
  lighting: HeroLightingMode;
  hovered: boolean;
  onHover: (v: boolean) => void;
  onClick: () => void;
}> = ({ lighting, hovered, onHover, onClick }) => {
  const matRef = useRef<THREE.ShaderMaterial | null>(null);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uShallowColor: { value: new THREE.Color('#1B6D7A') },
      uDeepColor: { value: new THREE.Color('#0B2732') },
      uSkyTint: { value: new THREE.Color('#E8B17A') },
      uGlow: { value: 0 },
    }),
    []
  );

  useFrame((state, rawDelta) => {
    const dt = Math.min(0.05, rawDelta);
    const mat = matRef.current;
    if (!mat) return;
    mat.uniforms.uTime.value = state.clock.elapsedTime;
    mat.uniforms.uGlow.value = THREE.MathUtils.lerp(
      mat.uniforms.uGlow.value,
      hovered ? 0.3 : 0.0,
      1 - Math.exp(-6 * dt)
    );
    mat.uniforms.uSkyTint.value.lerp(
      _col.set(lighting === 'golden' ? '#F3D8AC' : '#DF9B62'),
      1 - Math.exp(-3 * dt)
    );
  });

  return (
    <mesh
      position={[-1.0, 0.14, 3.05]}
      rotation={[-Math.PI / 2, 0, 0]}
      onPointerOver={(e) => {
        e.stopPropagation();
        onHover(true);
      }}
      onPointerOut={() => onHover(false)}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
    >
      <planeGeometry args={[8.6, 2.8, 36, 16]} />
      <shaderMaterial
        ref={matRef}
        transparent
        uniforms={uniforms}
        vertexShader={`
          uniform float uTime;
          varying vec2 vUv;
          varying vec3 vWorldPos;
          void main() {
            vUv = uv;
            vec3 p = position;
            float wave = sin(p.x * 2.1 + uTime * 1.4) * 0.018
                       + cos(p.y * 3.4 - uTime * 1.1) * 0.014;
            p.z += wave;
            vec4 wp = modelMatrix * vec4(p, 1.0);
            vWorldPos = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `}
        fragmentShader={`
          uniform float uTime;
          uniform vec3 uShallowColor;
          uniform vec3 uDeepColor;
          uniform vec3 uSkyTint;
          uniform float uGlow;
          varying vec2 vUv;
          varying vec3 vWorldPos;
          void main() {
            float r1 = sin(vUv.x * 26.0 + uTime * 1.3 + sin(vUv.y * 12.0));
            float r2 = cos(vUv.y * 18.0 - uTime * 1.0 + cos(vUv.x * 15.0));
            float caustic = smoothstep(0.35, 1.0, (r1 + r2) * 0.5) * 0.22;
            vec3 viewDir = normalize(cameraPosition - vWorldPos);
            vec3 norm = normalize(vec3(r1 * 0.055, 1.0, r2 * 0.055));
            float fresnel = pow(1.0 - max(dot(viewDir, norm), 0.0), 3.0);
            vec3 water = mix(uDeepColor, uShallowColor, 0.45 + vUv.y * 0.35);
            water += uSkyTint * fresnel * 0.65;
            water += vec3(0.42, 0.72, 0.76) * caustic;
            water += vec3(0.84, 0.66, 0.35) * uGlow;
            gl_FragColor = vec4(water, 0.92);
          }
        `}
      />
    </mesh>
  );
};

/**
 * Instanced coastal architectural cypress trees flanking the villa grounds.
 */
const InstancedTrees: React.FC = () => {
  const trunkRef = useRef<THREE.InstancedMesh | null>(null);
  const foliageRef = useRef<THREE.InstancedMesh | null>(null);

  const treeCoords = useMemo(
    () => [
      [-10.2, -4.5, 1.1],
      [-11.8, -1.8, 0.95],
      [-9.0, -7.2, 1.25],
      [9.4, -5.0, 1.05],
      [11.2, -2.4, 0.9],
      [10.2, -7.6, 1.2],
      [-7.2, 6.2, 0.78],
      [7.8, 5.4, 0.85],
      [-14.5, -6.5, 1.35],
      [14.2, -6.2, 1.3],
      [-4.2, -8.8, 1.12],
      [3.8, -9.2, 1.0],
    ],
    []
  );

  useEffect(() => {
    const trunks = trunkRef.current;
    const foliage = foliageRef.current;
    if (!trunks || !foliage) return;

    treeCoords.forEach(([x, z, s], i) => {
      _dummy.position.set(x, 0.9 * s, z);
      _dummy.rotation.set(0, i * 0.7, 0);
      _dummy.scale.set(s, s, s);
      _dummy.updateMatrix();
      trunks.setMatrixAt(i, _dummy.matrix);

      _dummy.position.set(x, 2.75 * s, z);
      _dummy.scale.set(s * (0.92 + (i % 3) * 0.08), s * (1.0 + (i % 2) * 0.14), s * 0.95);
      _dummy.updateMatrix();
      foliage.setMatrixAt(i, _dummy.matrix);
      _col.set(i % 2 === 0 ? '#273828' : '#304230');
      foliage.setColorAt(i, _col);
    });

    trunks.instanceMatrix.needsUpdate = true;
    foliage.instanceMatrix.needsUpdate = true;
    if (foliage.instanceColor) foliage.instanceColor.needsUpdate = true;
    trunks.computeBoundingSphere();
    foliage.computeBoundingSphere();
  }, [treeCoords]);

  return (
    <group>
      <instancedMesh ref={trunkRef} args={[undefined, undefined, treeCoords.length]} castShadow>
        <cylinderGeometry args={[0.1, 0.16, 1.8, 7]} />
        <meshStandardMaterial color="#4A3A2E" roughness={0.9} metalness={0.02} />
      </instancedMesh>
      <instancedMesh ref={foliageRef} args={[undefined, undefined, treeCoords.length]} castShadow>
        <coneGeometry args={[0.85, 3.4, 8]} />
        <meshStandardMaterial color="#FFFFFF" roughness={0.82} metalness={0.02} />
      </instancedMesh>
    </group>
  );
};

/**
 * Main procedural luxury cantilevered villa estate + interactive raycasted zones.
 */
const VillaEstateAssembly: React.FC<{
  scrollProgressRef: React.MutableRefObject<number>;
  pointerRef: React.MutableRefObject<{ x: number; y: number }>;
  lighting: HeroLightingMode;
  focusZone: HeroFocusZone;
  onSelectZone: (zone: HeroFocusZone) => void;
  paused: boolean;
  reducedMotion: boolean;
  isSwGl: boolean;
  hoveredZone: HeroFocusZone | null;
  setHoveredZone: (zone: HeroFocusZone | null) => void;
  hotspotRefs: React.MutableRefObject<Record<Exclude<HeroFocusZone, 'overview'>, HTMLButtonElement | null>>;
}> = ({
  scrollProgressRef,
  pointerRef,
  lighting,
  focusZone,
  onSelectZone,
  paused,
  reducedMotion,
  isSwGl,
  hoveredZone,
  setHoveredZone,
  hotspotRefs,
}) => {
  const { camera, size } = useThree();
  const rootRef = useRef<THREE.Group | null>(null);
  const groundFloorRef = useRef<THREE.Group | null>(null);
  const upperFloorRef = useRef<THREE.Group | null>(null);
  const roofSlabRef = useRef<THREE.Group | null>(null);
  const terracottaRef = useRef<THREE.Group | null>(null);
  const datumRingRef = useRef<THREE.Mesh | null>(null);
  const floatPrismRef = useRef<THREE.Mesh | null>(null);

  const introRef = useRef(reducedMotion ? 1 : 0);

  // Procedural PBR textures disposed on unmount
  const textures = useMemo(() => {
    const travertine = createTravertineMap(3, 2);
    const terracotta = createTerracottaBrickMap(2, 4);
    const teak = createTeakMap(1, 2);
    const shadow = createRadialShadowMap();
    return { travertine, terracotta, teak, shadow };
  }, []);

  useEffect(() => {
    return () => {
      textures.travertine.dispose();
      textures.terracotta.dispose();
      textures.teak.dispose();
      textures.shadow.dispose();
    };
  }, [textures]);

  useFrame((state, rawDelta) => {
    const dt = Math.min(0.05, rawDelta);
    const t = state.clock.elapsedTime;
    const sp = scrollProgressRef.current;

    // 1. Animated building assembly reveal on mount
    if (introRef.current < 1) {
      introRef.current = Math.min(1, introRef.current + dt * 0.72);
    }
    const e = 1 - Math.pow(1 - introRef.current, 3);

    if (groundFloorRef.current) {
      groundFloorRef.current.position.y = (1 - e) * -0.9;
    }
    if (upperFloorRef.current) {
      const eu = THREE.MathUtils.clamp((introRef.current - 0.14) / 0.86, 0, 1);
      const easeU = 1 - Math.pow(1 - eu, 3);
      upperFloorRef.current.position.y = (1 - easeU) * 1.45;
      upperFloorRef.current.position.x = (1 - easeU) * 0.75;
    }
    if (roofSlabRef.current) {
      const er = THREE.MathUtils.clamp((introRef.current - 0.25) / 0.75, 0, 1);
      const easeR = 1 - Math.pow(1 - er, 3);
      roofSlabRef.current.position.y = (1 - easeR) * 2.2;
    }

    // 2. Sculptural terracotta shear monolith rotates smoothly with scroll & intro
    if (terracottaRef.current) {
      const targetRotY = (1 - e) * 1.15 + sp * 0.85 + (hoveredZone === 'pavilion' ? 0.18 : 0);
      terracottaRef.current.rotation.y = THREE.MathUtils.damp(
        terracottaRef.current.rotation.y,
        targetRotY,
        4.5,
        dt
      );
      const targetScale = hoveredZone === 'pavilion' ? 1.045 : 1.0;
      _scaleVec.set(targetScale, targetScale, targetScale);
      terracottaRef.current.scale.lerp(_scaleVec, 1 - Math.exp(-6 * dt));
    }

    // 3. Subtle floating architectural datum ring & glass prism
    if (datumRingRef.current && !paused && !reducedMotion) {
      datumRingRef.current.rotation.z = t * 0.08 + sp * 1.4;
      datumRingRef.current.position.y = 0.08 + Math.sin(t * 0.6) * 0.05;
    }
    if (floatPrismRef.current && !paused && !reducedMotion) {
      floatPrismRef.current.rotation.y = t * 0.28 + pointerRef.current.x * 0.65;
      floatPrismRef.current.rotation.x = 0.35 + pointerRef.current.y * 0.35;
      floatPrismRef.current.position.y = 5.45 + Math.sin(t * 0.9) * 0.22;
    }

    // 4. Camera choreography blending scroll timeline + active zone + mouse parallax
    const mx = pointerRef.current.x; // -0.5 .. 0.5
    const my = pointerRef.current.y; // -0.5 .. 0.5

    if (sp > 0.02) {
      // Multi-keyframe cinematic scroll fly-through inspired by architectural showreels
      const angle = THREE.MathUtils.lerp(0.58, 1.88, sp) + mx * 0.32;
      const radius = THREE.MathUtils.lerp(18.5, 13.8, Math.sin(sp * Math.PI * 0.95));
      const height =
        sp < 0.5
          ? THREE.MathUtils.lerp(5.2, 2.75, sp * 2)
          : THREE.MathUtils.lerp(2.75, 8.6, (sp - 0.5) * 2);

      _camGoal.set(
        Math.sin(angle) * radius,
        height - my * 1.4,
        Math.cos(angle) * radius
      );
      _targetGoal.set(
        THREE.MathUtils.lerp(-2.2, 0.2, sp),
        THREE.MathUtils.lerp(2.0, 2.4, sp),
        THREE.MathUtils.lerp(-0.4, -0.8, sp)
      );
    } else {
      const zone = CAMERA_ZONES[focusZone];
      const drift = paused || reducedMotion ? 0 : Math.sin(t * 0.22) * 0.65;
      _camGoal.set(
        zone.pos[0] + mx * 3.8 + drift,
        zone.pos[1] - my * 1.9,
        zone.pos[2] - mx * 1.4
      );
      _targetGoal.set(
        zone.target[0] + mx * 0.6,
        zone.target[1] - my * 0.4,
        zone.target[2]
      );
    }

    const damp = 1 - Math.exp(-3.4 * dt);
    camera.position.lerp(_camGoal, damp);
    _lookCur.lerp(_targetGoal, damp);
    camera.lookAt(_lookCur);

    // Subtle whole-estate mouse depth counter-shift
    if (rootRef.current) {
      rootRef.current.rotation.y = THREE.MathUtils.damp(
        rootRef.current.rotation.y,
        mx * 0.14,
        3.5,
        dt
      );
      rootRef.current.updateMatrixWorld();

      // Project 3D hotspot anchors directly onto sibling DOM buttons (no nested ReactDOM roots)
      for (let i = 0; i < HERO_HOTSPOTS.length; i++) {
        const hs = HERO_HOTSPOTS[i];
        const btn = hotspotRefs.current[hs.zone];
        if (!btn) continue;
        _projVec.set(hs.pos[0], hs.pos[1], hs.pos[2]);
        rootRef.current.localToWorld(_projVec);
        _projVec.project(camera);
        const visible = _projVec.z >= -1 && _projVec.z <= 1;
        if (!visible) {
          btn.style.opacity = '0';
          btn.style.pointerEvents = 'none';
          continue;
        }
        const sx = (_projVec.x * 0.5 + 0.5) * size.width;
        const sy = (-_projVec.y * 0.5 + 0.5) * size.height;
        const scale = hoveredZone === hs.zone || focusZone === hs.zone ? 1.06 : 1;
        btn.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -50%) scale(${scale})`;
        btn.style.opacity = '1';
        btn.style.pointerEvents = 'auto';
      }
    }
  });

  const isGolden = lighting === 'golden';

  return (
    <>
      <color attach="background" args={[isGolden ? '#D7B994' : '#191414']} />
      <fog attach="fog" args={[isGolden ? '#D8BC98' : '#2C211D', 24, 68]} />

      <SkyDome lighting={lighting} />

      {/* Studio Procedural Environment Map (zero external HDR files) */}
      <Environment resolution={128} frames={1} environmentIntensity={isGolden ? 0.72 : 0.48}>
        <Lightformer
          form="rect"
          intensity={2.4}
          position={[12, 9, 8]}
          scale={[18, 8, 1]}
          color="#FFD8A8"
          target={[0, 1, 0]}
        />
        <Lightformer
          form="rect"
          intensity={1.1}
          position={[-14, 6, -10]}
          scale={[20, 10, 1]}
          color={isGolden ? '#9EC0E6' : '#5F779B'}
          target={[0, 0, 0]}
        />
      </Environment>

      {/* Warm/Cool Architectural 3-Point Lighting Rig */}
      <hemisphereLight
        args={[isGolden ? '#DCE9FA' : '#7D8FB5', '#3A2E24', isGolden ? 0.9 : 0.52]}
      />
      <directionalLight
        position={isGolden ? [16, 14, 10] : [-14, 9, 10]}
        intensity={isGolden ? 2.6 : 2.15}
        color={isGolden ? '#FFF0D6' : '#FFC484'}
        castShadow={!isSwGl}
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-15}
        shadow-camera-right={15}
        shadow-camera-top={12}
        shadow-camera-bottom={-12}
        shadow-camera-near={2}
        shadow-camera-far={44}
        shadow-bias={-0.0005}
        shadow-normalBias={0.025}
      />
      <directionalLight
        position={[12, 6, -14]}
        intensity={0.75}
        color="#8EB2DB"
      />
      {/* Warm glowing interior architectural light pools */}
      <pointLight
        position={[0.6, 1.5, -0.5]}
        intensity={isGolden ? 14 : 26}
        distance={13}
        decay={2}
        color="#FFB86B"
      />
      <pointLight
        position={[1.8, 3.8, -0.4]}
        intensity={isGolden ? 10 : 20}
        distance={12}
        decay={2}
        color="#FFC078"
      />

      {/* Extended coastal terrain fading into atmospheric fog */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.42, 0]} receiveShadow>
        <circleGeometry args={[68, 48]} />
        <meshStandardMaterial
          color={isGolden ? '#3F3B33' : '#1E1B18'}
          roughness={0.94}
          metalness={0.02}
        />
      </mesh>

      {/* Soft contact shadow plane directly beneath the estate plinth */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.4, 0]}>
        <planeGeometry args={[24, 18]} />
        <meshBasicMaterial
          map={textures.shadow}
          transparent
          opacity={0.78}
          depthWrite={false}
        />
      </mesh>

      {/* Subtle golden atmospheric embers / dust motes */}
      {!isSwGl && !reducedMotion && (
        <Sparkles
          count={32}
          scale={[24, 9, 18]}
          position={[0, 3.5, 0]}
          size={1.6}
          speed={0.25}
          opacity={0.38}
          color="#D4B47C"
        />
      )}

      {/* Main Architectural Villa Assembly */}
      <group ref={rootRef} position={[1.3, 0, 0]}>
        {/* Stepped dark basalt plinth base */}
        <mesh position={[0, -0.2, 0]} castShadow receiveShadow>
          <boxGeometry args={[14.8, 0.44, 10.6]} />
          <meshStandardMaterial color="#211E1B" roughness={0.78} metalness={0.08} />
        </mesh>
        <mesh position={[0, 0.05, 0]} castShadow receiveShadow>
          <boxGeometry args={[13.8, 0.14, 9.6]} />
          <meshStandardMaterial
            map={textures.travertine}
            roughness={0.62}
            metalness={0.05}
          />
        </mesh>

        {/* Animated custom-shader infinity pool */}
        <mesh position={[-1.0, 0.08, 3.05]} receiveShadow>
          <boxGeometry args={[9.0, 0.16, 3.16]} />
          <meshStandardMaterial color="#182B31" roughness={0.4} metalness={0.2} />
        </mesh>
        <InfinityPoolWater
          lighting={lighting}
          hovered={hoveredZone === 'pool'}
          onHover={(v) => setHoveredZone(v ? 'pool' : null)}
          onClick={() => onSelectZone('pool')}
        />

        {/* Pool deck timber walkway */}
        <mesh position={[4.5, 0.14, 2.9]} castShadow receiveShadow>
          <boxGeometry args={[2.9, 0.08, 3.2]} />
          <meshStandardMaterial map={textures.teak} roughness={0.68} metalness={0.04} />
        </mesh>

        {/* Ground Floor Cantilevered Living Pavilion */}
        <group
          ref={groundFloorRef}
          onPointerOver={(e) => {
            e.stopPropagation();
            setHoveredZone('pavilion');
          }}
          onPointerOut={() => setHoveredZone(null)}
          onClick={(e) => {
            e.stopPropagation();
            onSelectZone('pavilion');
          }}
        >
          {/* Rear limestone structural wall */}
          <mesh position={[0.4, 1.38, -3.2]} castShadow receiveShadow>
            <boxGeometry args={[10.4, 2.6, 0.42]} />
            <meshStandardMaterial map={textures.travertine} roughness={0.64} metalness={0.04} />
          </mesh>
          {/* Side flanking wall */}
          <mesh position={[5.4, 1.38, -1.2]} castShadow receiveShadow>
            <boxGeometry args={[0.42, 2.6, 4.4]} />
            <meshStandardMaterial map={textures.travertine} roughness={0.64} metalness={0.04} />
          </mesh>
          {/* Warm glowing interior back wall */}
          <mesh position={[0.8, 1.3, -2.9]}>
            <boxGeometry args={[8.4, 2.1, 0.08]} />
            <meshStandardMaterial
              color="#FFE6C2"
              emissive="#FFAD54"
              emissiveIntensity={hoveredZone === 'pavilion' ? 2.1 : isGolden ? 0.65 : 1.55}
              roughness={0.5}
            />
          </mesh>
          {/* Recessed minimalist interior sofa / hearth volumes */}
          <mesh position={[1.2, 0.45, -1.1]} castShadow>
            <boxGeometry args={[3.4, 0.55, 1.1]} />
            <meshStandardMaterial color="#3A332C" roughness={0.85} metalness={0.04} />
          </mesh>
          <mesh position={[-1.4, 0.35, -1.1]} castShadow>
            <boxGeometry args={[1.4, 0.3, 0.9]} />
            <meshStandardMaterial color="#C8B9A4" roughness={0.5} metalness={0.12} />
          </mesh>

          {/* Clearcoat architectural glass facade */}
          <mesh position={[0.8, 1.38, 0.9]}>
            <boxGeometry args={[8.8, 2.48, 0.08]} />
            <meshPhysicalMaterial
              color="#B8D0DA"
              transparent
              opacity={0.28}
              roughness={0.08}
              metalness={0.2}
              clearcoat={1.0}
              clearcoatRoughness={0.06}
              depthWrite={false}
            />
          </mesh>

          {/* Anodized bronze structural mullions */}
          {[-3.4, -1.2, 1.0, 3.2, 5.2].map((x) => (
            <mesh key={x} position={[x, 1.38, 0.95]} castShadow>
              <boxGeometry args={[0.1, 2.55, 0.14]} />
              <meshStandardMaterial color="#201C18" roughness={0.28} metalness={0.88} />
            </mesh>
          ))}
        </group>

        {/* Signature Rotating Terracotta Masonry Monolith Core (reference video nod) */}
        <group
          ref={terracottaRef}
          position={[-4.2, 2.95, -1.2]}
          onPointerOver={(e) => {
            e.stopPropagation();
            setHoveredZone('pavilion');
          }}
          onPointerOut={() => setHoveredZone(null)}
          onClick={(e) => {
            e.stopPropagation();
            onSelectZone('pavilion');
          }}
        >
          <mesh castShadow receiveShadow>
            <boxGeometry args={[1.5, 5.7, 2.6]} />
            <meshStandardMaterial
              map={textures.terracotta}
              roughness={0.82}
              metalness={0.04}
              emissive="#A65C3E"
              emissiveIntensity={hoveredZone === 'pavilion' ? 0.25 : 0.0}
            />
          </mesh>
          {/* Cap coping trim */}
          <mesh position={[0, 2.92, 0]} castShadow>
            <boxGeometry args={[1.7, 0.16, 2.8]} />
            <meshStandardMaterial color="#231F1B" roughness={0.28} metalness={0.86} />
          </mesh>
        </group>

        {/* Upper Cantilevered Master Wing + Teak Brise-Soleil Louvers */}
        <group
          ref={upperFloorRef}
          onPointerOver={(e) => {
            e.stopPropagation();
            setHoveredZone('terrace');
          }}
          onPointerOut={() => setHoveredZone(null)}
          onClick={(e) => {
            e.stopPropagation();
            onSelectZone('terrace');
          }}
        >
          {/* Bold horizontal cantilevered floor slab */}
          <mesh position={[-0.2, 2.82, -0.5]} castShadow receiveShadow>
            <boxGeometry args={[12.8, 0.34, 6.2]} />
            <meshStandardMaterial map={textures.travertine} roughness={0.58} metalness={0.06} />
          </mesh>
          {/* Glowing bronze soffit accent strip */}
          <mesh position={[-0.2, 2.63, 2.48]}>
            <boxGeometry args={[12.6, 0.05, 0.08]} />
            <meshStandardMaterial
              color="#FFD9A0"
              emissive="#D4B47C"
              emissiveIntensity={isGolden ? 0.5 : 1.3}
            />
          </mesh>

          {/* Upper suite travertine enclosure */}
          <mesh position={[1.4, 4.12, -2.5]} castShadow receiveShadow>
            <boxGeometry args={[9.0, 2.28, 0.38]} />
            <meshStandardMaterial map={textures.travertine} roughness={0.62} metalness={0.05} />
          </mesh>
          <mesh position={[5.72, 4.12, -0.7]} castShadow receiveShadow>
            <boxGeometry args={[0.38, 2.28, 4.0]} />
            <meshStandardMaterial map={textures.travertine} roughness={0.62} metalness={0.05} />
          </mesh>
          {/* Upper warm interior glow */}
          <mesh position={[1.4, 4.06, -2.2]}>
            <boxGeometry args={[7.8, 1.85, 0.08]} />
            <meshStandardMaterial
              color="#FFE4BC"
              emissive="#FFAD54"
              emissiveIntensity={hoveredZone === 'terrace' ? 2.15 : isGolden ? 0.6 : 1.45}
            />
          </mesh>
          {/* Glass balustrade along cantilevered terrace */}
          <mesh position={[-1.4, 3.35, 2.52]}>
            <boxGeometry args={[8.8, 0.72, 0.06]} />
            <meshPhysicalMaterial
              color="#CFE0E6"
              transparent
              opacity={0.3}
              roughness={0.08}
              clearcoat={1}
              depthWrite={false}
            />
          </mesh>
          {/* 18 vertical teak privacy louvers */}
          {Array.from({ length: 18 }).map((_, i) => (
            <mesh
              key={i}
              position={[1.0 + i * 0.28, 4.12, 1.15]}
              castShadow
            >
              <boxGeometry args={[0.075, 2.24, 0.34]} />
              <meshStandardMaterial map={textures.teak} roughness={0.56} metalness={0.05} />
            </mesh>
          ))}
        </group>

        {/* Floating Overhanging Roof Plane */}
        <group ref={roofSlabRef}>
          <mesh position={[0.4, 5.4, -0.55]} castShadow receiveShadow>
            <boxGeometry args={[12.2, 0.28, 6.4]} />
            <meshStandardMaterial color="#1F1C19" roughness={0.34} metalness={0.78} />
          </mesh>
          <mesh position={[0.4, 5.24, 2.6]}>
            <boxGeometry args={[12.24, 0.06, 0.08]} />
            <meshStandardMaterial color="#D4B47C" roughness={0.28} metalness={0.9} />
          </mesh>
        </group>

        {/* Instanced landscape trees grounded around courtyard */}
        <InstancedTrees />

        {/* Subtle rotating architectural datum ring */}
        <mesh ref={datumRingRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.06, 0]}>
          <ringGeometry args={[8.8, 8.92, 64]} />
          <meshBasicMaterial
            color="#D4B47C"
            transparent
            opacity={0.28}
            side={THREE.DoubleSide}
          />
        </mesh>

        {/* Floating interactive geometric brass prism */}
        <mesh
          ref={floatPrismRef}
          position={[-5.4, 5.45, 2.2]}
          onClick={(e) => {
            e.stopPropagation();
            onSelectZone(focusZone === 'terrace' ? 'overview' : 'terrace');
          }}
        >
          <octahedronGeometry args={[0.38, 0]} />
          <meshPhysicalMaterial
            color="#D4B47C"
            roughness={0.18}
            metalness={0.92}
            clearcoat={0.8}
          />
        </mesh>

      </group>
    </>
  );
};

export const HeroScene3D: React.FC<HeroScene3DProps> = (props) => {
  const [webglOk, setWebglOk] = useState(true);
  const [hoveredZone, setHoveredZone] = useState<HeroFocusZone | null>(null);
  const hotspotRefs = useRef<Record<Exclude<HeroFocusZone, 'overview'>, HTMLButtonElement | null>>({
    pool: null,
    pavilion: null,
    terrace: null,
  });
  const isSwGl = useMemo(() => isSoftwareWebGL(), []);

  useEffect(() => {
    setWebglOk(isWebGLAvailable());
  }, []);

  const fallback = (
    <img
      src={props.fallbackImage}
      alt="Cantilevered travertine luxury villa overlooking the sea beside an infinity pool at twilight"
      className="h-full w-full object-cover object-center"
    />
  );

  if (!webglOk) {
    return fallback;
  }

  return (
    <WebGLErrorBoundary fallback={fallback}>
      <div className="absolute inset-0 w-full h-full overflow-hidden" data-cursor="EXPLORE">
        <Canvas
          shadows={!isSwGl}
          dpr={isSwGl ? 1 : [1, 1.75]}
          camera={{ position: [14.5, 5.2, 16.5], fov: 38, near: 0.25, far: 140 }}
          gl={{
            antialias: !isSwGl,
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.08,
            powerPreference: 'high-performance',
          }}
        >
          <VillaEstateAssembly
            {...props}
            isSwGl={isSwGl}
            hoveredZone={hoveredZone}
            setHoveredZone={setHoveredZone}
            hotspotRefs={hotspotRefs}
          />
        </Canvas>

        {/* Native DOM overlay buttons projected from 3D world space — avoids Drei <Html> nested root unmount errors in React 19 */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden z-[5]">
          {HERO_HOTSPOTS.map((hs) => {
            const active = props.focusZone === hs.zone || hoveredZone === hs.zone;
            return (
              <button
                key={hs.zone}
                ref={(el) => {
                  hotspotRefs.current[hs.zone] = el;
                }}
                type="button"
                data-cursor="INSPECT"
                onClick={(e) => {
                  e.stopPropagation();
                  props.onSelectZone(hs.zone);
                }}
                onMouseEnter={() => setHoveredZone(hs.zone)}
                onMouseLeave={() => setHoveredZone(null)}
                style={{ left: 0, top: 0, opacity: 0 }}
                className={`absolute will-change-transform whitespace-nowrap px-2.5 py-1 border text-[10px] font-mono tracking-[0.12em] uppercase transition-colors duration-200 cursor-pointer ${
                  active
                    ? 'bg-[#D4B47C] text-[#141210] border-[#D4B47C]'
                    : 'bg-[#141210]/85 text-[#FBF9F5] border-[#FBF9F5]/35 hover:border-[#D4B47C]'
                }`}
              >
                {hs.label}
              </button>
            );
          })}
        </div>
      </div>
    </WebGLErrorBoundary>
  );
};
