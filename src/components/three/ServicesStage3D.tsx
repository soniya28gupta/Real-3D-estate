import React, { useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';
import {
  isSoftwareWebGL,
  isWebGLAvailable,
  useSceneInView,
  WebGLErrorBoundary,
} from './SceneShell.tsx';

interface ServicesStage3DProps {
  activeIndex: number;
  onSelectIndex: (idx: number) => void;
}

const POS_X = [-4.2, -1.4, 1.4, 4.2];
const _camGoal = new THREE.Vector3();
const _targetVec = new THREE.Vector3();
const _scaleVec = new THREE.Vector3();

const Sculptures: React.FC<{
  activeIndex: number;
  onSelectIndex: (idx: number) => void;
}> = ({ activeIndex, onSelectIndex }) => {
  const { camera } = useThree();
  const refs = useRef<Array<THREE.Group | null>>([null, null, null, null]);

  useFrame((state, rawDelta) => {
    const dt = Math.min(0.05, rawDelta);
    const t = state.clock.elapsedTime;

    refs.current.forEach((group, idx) => {
      if (!group) return;
      const active = idx === activeIndex;
      const s = active ? 1.24 : 0.92;
      _scaleVec.set(s, s, s);
      group.scale.lerp(_scaleVec, 1 - Math.exp(-6 * dt));
      group.rotation.y += dt * (active ? 0.95 : 0.32);
      group.position.y = (active ? 0.25 : 0) + Math.sin(t * 1.1 + idx * 1.3) * 0.1;
    });

    const tx = POS_X[activeIndex] * 0.38;
    _camGoal.set(tx, 1.85, 8.2);
    camera.position.lerp(_camGoal, 1 - Math.exp(-4 * dt));
    _targetVec.set(POS_X[activeIndex] * 0.22, 0.1, 0);
    camera.lookAt(_targetVec);
  });

  const matColor = (idx: number) => (idx === activeIndex ? '#D4B47C' : '#6A5B47');
  const matEmissive = (idx: number) => (idx === activeIndex ? 0.35 : 0.04);

  return (
    <>
      <color attach="background" args={['#F3EFE8']} />
      <Environment resolution={64} frames={1} environmentIntensity={0.65}>
        <Lightformer
          form="rect"
          intensity={2.2}
          position={[8, 6, 8]}
          scale={[14, 8, 1]}
          color="#FFF3DF"
        />
        <Lightformer
          form="rect"
          intensity={1.2}
          position={[-8, 3, -6]}
          scale={[12, 8, 1]}
          color="#BDD2EC"
        />
      </Environment>

      <hemisphereLight args={['#FFFFFF', '#D8CEC0', 0.85]} />
      <directionalLight position={[6, 9, 8]} intensity={1.85} color="#FFF0D8" />
      <directionalLight position={[-6, 4, -5]} intensity={0.7} color="#A6C1DF" />

      {/* Subtle architectural plinth baseline */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.08, 0]}>
        <planeGeometry args={[18, 8]} />
        <meshStandardMaterial color="#EAE3D8" roughness={0.85} metalness={0.04} />
      </mesh>
      <mesh position={[0, -1.06, 0]}>
        <boxGeometry args={[11.2, 0.02, 0.02]} />
        <meshBasicMaterial color="#8C6526" />
      </mesh>

      {/* 01. Compass Octahedron Spire */}
      <group
        ref={(el) => { refs.current[0] = el; }}
        position={[POS_X[0], 0, 0]}
        onPointerOver={(e) => { e.stopPropagation(); onSelectIndex(0); }}
        onClick={(e) => { e.stopPropagation(); onSelectIndex(0); }}
      >
        <mesh castShadow>
          <octahedronGeometry args={[0.78, 0]} />
          <meshStandardMaterial
            color={matColor(0)}
            metalness={0.72}
            roughness={0.28}
            emissive="#8C6526"
            emissiveIntensity={matEmissive(0)}
          />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[1.05, 0.025, 10, 40]} />
          <meshStandardMaterial color="#191715" metalness={0.8} roughness={0.25} />
        </mesh>
      </group>

      {/* 02. Stacked Cantilever Floorplates */}
      <group
        ref={(el) => { refs.current[1] = el; }}
        position={[POS_X[1], 0, 0]}
        onPointerOver={(e) => { e.stopPropagation(); onSelectIndex(1); }}
        onClick={(e) => { e.stopPropagation(); onSelectIndex(1); }}
      >
        <mesh position={[0, -0.45, 0]}>
          <boxGeometry args={[1.35, 0.2, 0.95]} />
          <meshStandardMaterial color="#191715" roughness={0.4} metalness={0.75} />
        </mesh>
        <mesh position={[0.14, 0, 0.06]}>
          <boxGeometry args={[1.38, 0.22, 0.92]} />
          <meshStandardMaterial
            color={matColor(1)}
            roughness={0.34}
            metalness={0.62}
            emissive="#8C6526"
            emissiveIntensity={matEmissive(1)}
          />
        </mesh>
        <mesh position={[-0.12, 0.44, -0.05]}>
          <boxGeometry args={[1.28, 0.18, 0.88]} />
          <meshStandardMaterial color="#D8CFC2" roughness={0.65} metalness={0.05} />
        </mesh>
      </group>

      {/* 03. Sculptural Terracotta Ratio Block */}
      <group
        ref={(el) => { refs.current[2] = el; }}
        position={[POS_X[2], 0, 0]}
        onPointerOver={(e) => { e.stopPropagation(); onSelectIndex(2); }}
        onClick={(e) => { e.stopPropagation(); onSelectIndex(2); }}
      >
        <mesh position={[-0.25, -0.1, 0]}>
          <boxGeometry args={[0.45, 1.15, 0.72]} />
          <meshStandardMaterial
            color={activeIndex === 2 ? '#A95C3C' : '#7E5442'}
            roughness={0.78}
            metalness={0.04}
            emissive="#A95C3C"
            emissiveIntensity={matEmissive(2)}
          />
        </mesh>
        <mesh position={[0.3, -0.35, 0]}>
          <boxGeometry args={[0.45, 0.65, 0.72]} />
          <meshStandardMaterial color={matColor(2)} roughness={0.35} metalness={0.68} />
        </mesh>
        <mesh position={[0.3, 0.3, 0]}>
          <boxGeometry args={[0.45, 0.45, 0.45]} />
          <meshStandardMaterial color="#191715" roughness={0.32} metalness={0.8} />
        </mesh>
      </group>

      {/* 04. Stepped Architectural Key Plinth */}
      <group
        ref={(el) => { refs.current[3] = el; }}
        position={[POS_X[3], 0, 0]}
        onPointerOver={(e) => { e.stopPropagation(); onSelectIndex(3); }}
        onClick={(e) => { e.stopPropagation(); onSelectIndex(3); }}
      >
        <mesh position={[0, -0.32, 0]}>
          <cylinderGeometry args={[0.78, 0.88, 0.24, 6]} />
          <meshStandardMaterial color="#191715" roughness={0.38} metalness={0.76} />
        </mesh>
        <mesh position={[0, 0.16, 0]}>
          <cylinderGeometry args={[0.52, 0.62, 0.72, 6]} />
          <meshStandardMaterial
            color={matColor(3)}
            roughness={0.3}
            metalness={0.72}
            emissive="#8C6526"
            emissiveIntensity={matEmissive(3)}
          />
        </mesh>
        <mesh position={[0, 0.72, 0]}>
          <octahedronGeometry args={[0.24, 0]} />
          <meshStandardMaterial color="#D4B47C" roughness={0.2} metalness={0.92} />
        </mesh>
      </group>
    </>
  );
};

export const ServicesStage3D: React.FC<ServicesStage3DProps> = ({
  activeIndex,
  onSelectIndex,
}) => {
  const [mountRef, hasEntered, inView] = useSceneInView(false, '220px 0px');
  const isSwGl = useMemo(() => isSoftwareWebGL(), []);
  const webglOk = useMemo(() => isWebGLAvailable(), []);

  if (!webglOk) return null;

  return (
    <div
      ref={mountRef}
      data-cursor="INSPECT"
      className="w-full h-[180px] sm:h-[210px] mb-6 border border-[#E4DDD2] bg-[#F3EFE8] overflow-hidden"
    >
      <WebGLErrorBoundary fallback={null}>
        {hasEntered && (
          <Canvas
            frameloop={inView ? 'always' : 'never'}
            dpr={isSwGl ? 1 : [1, 1.5]}
            camera={{ position: [0, 1.85, 8.2], fov: 34, near: 0.1, far: 40 }}
            gl={{
              antialias: !isSwGl,
              toneMapping: THREE.ACESFilmicToneMapping,
              toneMappingExposure: 1.05,
            }}
          >
            <Sculptures activeIndex={activeIndex} onSelectIndex={onSelectIndex} />
          </Canvas>
        )}
      </WebGLErrorBoundary>
    </div>
  );
};
