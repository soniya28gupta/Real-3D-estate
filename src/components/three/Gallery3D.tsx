import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';
import { ArrowLeft, ArrowRight, ArrowUpRight } from 'lucide-react';
import type { Property } from '../../types/property.ts';
import { MEDIA_ASSETS } from '../../data/seedProperties.ts';
import { ArchImage } from '../ArchImage.tsx';
import {
  isSoftwareWebGL,
  isWebGLAvailable,
  useSceneInView,
  WebGLErrorBoundary,
} from './SceneShell.tsx';

export interface GalleryPlateItem {
  key: string;
  src: string;
  title: string;
  location: string;
  note: string;
  matchCity: string;
}

export const GALLERY_PLATES: GalleryPlateItem[] = [
  {
    key: 'twilight',
    src: MEDIA_ASSETS.heroTwilight,
    title: 'Twilight Cantilever',
    location: 'Assagao Ridge, Goa',
    note: 'Infinity edge · Travertine plinth',
    matchCity: 'Goa',
  },
  {
    key: 'interior',
    src: MEDIA_ASSETS.heroLiving,
    title: 'Timber Living Hall',
    location: 'Candolim Cliffside, Goa',
    note: 'Double-height smoked oak volume',
    matchCity: 'Goa',
  },
  {
    key: 'jaipur',
    src: MEDIA_ASSETS.jaipurEstate,
    title: 'Sandstone Courtyard',
    location: 'Vaishali Nagar, Jaipur',
    note: 'Shaded colonnade · Carved stone',
    matchCity: 'Jaipur',
  },
  {
    key: 'alibaug',
    src: MEDIA_ASSETS.alibaugCoast,
    title: 'Coastal Louver House',
    location: 'Awas Beachfront, Alibaug',
    note: 'Teak brise-soleil · Saltwater lap pool',
    matchCity: 'Alibaug',
  },
  {
    key: 'bengaluru',
    src: MEDIA_ASSETS.bengaluruHorizon,
    title: 'Garden Glass Pavilion',
    location: 'Whitefield, Bengaluru',
    note: 'Low-iron glazing · Mature rain trees',
    matchCity: 'Bengaluru',
  },
  {
    key: 'udaipur',
    src: MEDIA_ASSETS.udaipurRetreat,
    title: 'Lake Horizon Terrace',
    location: 'Fateh Sagar, Udaipur',
    note: 'Limestone steps · Panoramic sunset axis',
    matchCity: 'Udaipur',
  },
];

const RADIUS = 6.2;
const _camGoal = new THREE.Vector3();
const _targetScale = new THREE.Vector3(1, 1, 1);

interface PanelMeshProps {
  plate: GalleryPlateItem;
  index: number;
  total: number;
  activeIndex: number;
  hoveredIndex: number | null;
  onHover: (idx: number | null) => void;
  onSelect: (idx: number) => void;
}

const FloatingGalleryPanel: React.FC<PanelMeshProps> = ({
  plate,
  index,
  total,
  activeIndex,
  hoveredIndex,
  onHover,
  onSelect,
}) => {
  const groupRef = useRef<THREE.Group | null>(null);
  const frameMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const [texture, setTexture] = useState<THREE.Texture | null>(null);

  useEffect(() => {
    const loader = new THREE.TextureLoader();
    let cancelled = false;
    let loadedTex: THREE.Texture | null = null;
    loader.load(plate.src, (tex) => {
      if (cancelled) {
        tex.dispose();
        return;
      }
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      loadedTex = tex;
      setTexture(tex);
    });
    return () => {
      cancelled = true;
      loadedTex?.dispose();
    };
  }, [plate.src]);

  const angle = (index / total) * Math.PI * 2;
  const x = Math.sin(angle) * RADIUS;
  const z = Math.cos(angle) * RADIUS;

  useFrame((state, rawDelta) => {
    const dt = Math.min(0.05, rawDelta);
    const g = groupRef.current;
    if (!g) return;
    const isActive = index === activeIndex;
    const isHovered = index === hoveredIndex;

    const scaleNum = isActive ? 1.12 : isHovered ? 1.06 : 0.94;
    _targetScale.set(scaleNum, scaleNum, scaleNum);
    g.scale.lerp(_targetScale, 1 - Math.exp(-6 * dt));

    const floatY = Math.sin(state.clock.elapsedTime * 0.8 + index * 1.1) * 0.14;
    const targetY = (isActive ? 0.35 : 0.0) + floatY;
    g.position.y = THREE.MathUtils.damp(g.position.y, targetY, 5, dt);

    const push = isActive ? 0.45 : isHovered ? 0.25 : 0;
    g.position.x = THREE.MathUtils.damp(g.position.x, Math.sin(angle) * (RADIUS + push), 5, dt);
    g.position.z = THREE.MathUtils.damp(g.position.z, Math.cos(angle) * (RADIUS + push), 5, dt);

    if (frameMatRef.current) {
      const targetEmissive = isActive ? 0.42 : isHovered ? 0.26 : 0.02;
      frameMatRef.current.emissiveIntensity = THREE.MathUtils.damp(
        frameMatRef.current.emissiveIntensity,
        targetEmissive,
        6,
        dt
      );
    }
  });

  return (
    <group
      ref={groupRef}
      position={[x, 0, z]}
      rotation={[0, angle, 0]}
      onPointerOver={(e) => {
        e.stopPropagation();
        onHover(index);
      }}
      onPointerOut={() => onHover(null)}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(index);
      }}
    >
      {/* Beveled architectural backing frame */}
      <mesh position={[0, 0, -0.09]} castShadow>
        <boxGeometry args={[4.42, 3.36, 0.16]} />
        <meshStandardMaterial
          ref={frameMatRef}
          color="#26211B"
          metalness={0.85}
          roughness={0.32}
          emissive="#D4B47C"
          emissiveIntensity={0.02}
        />
      </mesh>

      {/* Thin bronze accent perimeter rail */}
      <mesh position={[0, 1.7, 0.01]}>
        <boxGeometry args={[4.48, 0.04, 0.06]} />
        <meshStandardMaterial color="#D4B47C" metalness={0.92} roughness={0.22} />
      </mesh>
      <mesh position={[0, -1.7, 0.01]}>
        <boxGeometry args={[4.48, 0.04, 0.06]} />
        <meshStandardMaterial color="#D4B47C" metalness={0.92} roughness={0.22} />
      </mesh>

      {/* Architectural photograph face */}
      <mesh position={[0, 0, 0.01]}>
        <planeGeometry args={[4.16, 3.12]} />
        {texture ? (
          <meshStandardMaterial
            map={texture}
            roughness={0.38}
            metalness={0.08}
          />
        ) : (
          <meshStandardMaterial color="#2C2721" roughness={0.6} />
        )}
      </mesh>
    </group>
  );
};

const GalleryRig: React.FC<{
  activeIndex: number;
  hoveredIndex: number | null;
  pointerRef: React.MutableRefObject<{ x: number; y: number }>;
  onHover: (idx: number | null) => void;
  onSelect: (idx: number) => void;
}> = ({ activeIndex, hoveredIndex, pointerRef, onHover, onSelect }) => {
  const carouselRef = useRef<THREE.Group | null>(null);
  const ringRef = useRef<THREE.Mesh | null>(null);
  const { camera } = useThree();
  const rotCurRef = useRef(0);

  useFrame((state, rawDelta) => {
    const dt = Math.min(0.05, rawDelta);
    const total = GALLERY_PLATES.length;
    const targetRot = -(activeIndex / total) * Math.PI * 2;

    // Shortest angular delta wrap so carousel never spins the long way around
    let delta = targetRot - rotCurRef.current;
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;
    rotCurRef.current += delta * (1 - Math.exp(-4.5 * dt));

    if (carouselRef.current) {
      carouselRef.current.rotation.y = rotCurRef.current;
    }
    if (ringRef.current) {
      ringRef.current.rotation.z = state.clock.elapsedTime * 0.09;
    }

    const mx = pointerRef.current.x;
    const my = pointerRef.current.y;
    _camGoal.set(mx * 2.2, 1.35 - my * 0.9, 13.4);
    camera.position.lerp(_camGoal, 1 - Math.exp(-4 * dt));
    camera.lookAt(0, 0.15, 0);
  });

  return (
    <>
      <color attach="background" args={['#11100E']} />
      <fog attach="fog" args={['#11100E', 14, 34]} />

      <Environment resolution={64} frames={1} environmentIntensity={0.45}>
        <Lightformer
          form="rect"
          intensity={2.1}
          position={[0, 8, 8]}
          scale={[16, 6, 1]}
          color="#F7DFBA"
        />
      </Environment>

      <hemisphereLight args={['#A4B2C8', '#2C251F', 0.6]} />
      <spotLight
        position={[0, 10, 12]}
        angle={0.46}
        penumbra={0.6}
        intensity={45}
        distance={30}
        decay={1.5}
        color="#FFE2B8"
      />
      <directionalLight position={[-8, 5, -6]} intensity={0.75} color="#8BAAD4" />

      {/* Grounded obsidian gallery floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -2.05, 0]}>
        <circleGeometry args={[28, 48]} />
        <meshStandardMaterial color="#171512" roughness={0.42} metalness={0.45} />
      </mesh>

      {/* Architectural rotating brass datum ring */}
      <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, -2.02, 0]}>
        <ringGeometry args={[RADIUS - 0.1, RADIUS + 0.04, 64]} />
        <meshBasicMaterial color="#D4B47C" transparent opacity={0.35} side={THREE.DoubleSide} />
      </mesh>

      {/* Curved 3D carousel of floating photographic panels */}
      <group ref={carouselRef} position={[0, 0.25, 0]}>
        {GALLERY_PLATES.map((plate, idx) => (
          <FloatingGalleryPanel
            key={plate.key}
            plate={plate}
            index={idx}
            total={GALLERY_PLATES.length}
            activeIndex={activeIndex}
            hoveredIndex={hoveredIndex}
            onHover={onHover}
            onSelect={onSelect}
          />
        ))}
      </group>
    </>
  );
};

interface Gallery3DProps {
  properties: Property[];
  onSelectProperty: (property: Property) => void;
}

export const Gallery3D: React.FC<Gallery3DProps> = ({ properties, onSelectProperty }) => {
  const [mountRef, hasEntered, inView] = useSceneInView(false, '280px 0px');
  const [activeIndex, setActiveIndex] = useState(0);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [webglOk, setWebglOk] = useState(true);
  const [reduced, setReduced] = useState(false);
  const pointerRef = useRef({ x: 0, y: 0 });
  const isSwGl = useMemo(() => isSoftwareWebGL(), []);

  useEffect(() => {
    setWebglOk(isWebGLAvailable());
    setReduced(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }, []);

  const currentPlate = GALLERY_PLATES[activeIndex];

  const openPlateProperty = (plate: GalleryPlateItem) => {
    const match =
      properties.find((p) => p.images.includes(plate.src)) ||
      properties.find((p) => p.city.toLowerCase() === plate.matchCity.toLowerCase()) ||
      properties[0];
    if (match) onSelectProperty(match);
  };

  const handlePanelClick = (idx: number) => {
    if (idx === activeIndex) {
      openPlateProperty(GALLERY_PLATES[idx]);
    } else {
      setActiveIndex(idx);
    }
  };

  const step = (dir: -1 | 1) => {
    setActiveIndex((prev) => (prev + dir + GALLERY_PLATES.length) % GALLERY_PLATES.length);
  };

  const fallbackStrip = (
    <div className="ev-no-scrollbar flex gap-5 overflow-x-auto snap-x snap-mandatory px-5 sm:px-8 pb-6">
      {GALLERY_PLATES.map((plate) => (
        <button
          key={plate.key}
          type="button"
          onClick={() => openPlateProperty(plate)}
          className="snap-start shrink-0 w-[84vw] sm:w-[420px] aspect-[4/3] overflow-hidden bg-[#1D1A16] relative text-left cursor-pointer"
        >
          <ArchImage src={plate.src} alt={plate.title} className="w-full h-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#11100E]/90 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 p-5">
            <p className="font-mono text-[10px] tracking-[0.14em] uppercase text-[#D4B47C]">
              {plate.location}
            </p>
            <p className="font-serif text-[26px] text-[#FBF9F5]">{plate.title}</p>
          </div>
        </button>
      ))}
    </div>
  );

  return (
    <section
      id="gallery"
      ref={mountRef}
      aria-labelledby="gallery-heading"
      className="bg-[#11100E] text-[#FBF9F5] border-b border-[#292520] overflow-hidden"
    >
      <div className="mx-auto max-w-[1360px] px-5 sm:px-8 pt-20 sm:pt-24 pb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-6">
        <div className="max-w-2xl">
          <p className="text-[12px] tracking-[0.12em] text-[#D4B47C] mb-3">
            Interactive 3D Folio · WebGL Carousel
          </p>
          <h2
            id="gallery-heading"
            className="font-serif text-[clamp(2rem,3.6vw,3.2rem)] font-normal leading-[1.06] text-[#FBF9F5]"
          >
            Light, stone, and quiet thresholds
          </h2>
          <p className="mt-2.5 text-[14px] text-[#FBF9F5]/68 max-w-xl">
            Click any floating panel to swing the 3D carousel into focus, or click the active frame
            to inspect its residence dossier.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => step(-1)}
            aria-label="Rotate gallery left"
            className="w-11 h-11 inline-flex items-center justify-center border border-[#FBF9F5]/25 hover:border-[#D4B47C] hover:bg-[#D4B47C] hover:text-[#191715] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => step(1)}
            aria-label="Rotate gallery right"
            className="w-11 h-11 inline-flex items-center justify-center border border-[#FBF9F5]/25 hover:border-[#D4B47C] hover:bg-[#D4B47C] hover:text-[#191715] transition-colors cursor-pointer"
          >
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {!webglOk || reduced ? (
        <div className="pb-16">{fallbackStrip}</div>
      ) : (
        <div
          className="relative w-full h-[460px] sm:h-[520px] lg:h-[560px]"
          data-cursor="OPEN"
          onMouseMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            pointerRef.current.x = (e.clientX - rect.left) / rect.width - 0.5;
            pointerRef.current.y = (e.clientY - rect.top) / rect.height - 0.5;
          }}
          onMouseLeave={() => {
            pointerRef.current.x = 0;
            pointerRef.current.y = 0;
            setHoveredIndex(null);
          }}
        >
          <WebGLErrorBoundary fallback={fallbackStrip}>
            {hasEntered && (
              <Canvas
                frameloop={inView ? 'always' : 'never'}
                dpr={isSwGl ? 1 : [1, 1.75]}
                camera={{ position: [0, 1.35, 13.4], fov: 38, near: 0.2, far: 80 }}
                gl={{
                  antialias: !isSwGl,
                  toneMapping: THREE.ACESFilmicToneMapping,
                  toneMappingExposure: 1.05,
                }}
              >
                <GalleryRig
                  activeIndex={activeIndex}
                  hoveredIndex={hoveredIndex}
                  pointerRef={pointerRef}
                  onHover={setHoveredIndex}
                  onSelect={handlePanelClick}
                />
              </Canvas>
            )}
          </WebGLErrorBoundary>
        </div>
      )}

      {/* Active plate metadata & inspect CTA */}
      <div className="mx-auto max-w-[1360px] px-5 sm:px-8 pb-20 pt-4 flex flex-col sm:flex-row sm:items-end justify-between gap-6 border-t border-[#26221E]">
        <div>
          <p className="font-mono text-[10.5px] tracking-[0.14em] uppercase text-[#D4B47C] tabular-nums">
            0{activeIndex + 1} / 0{GALLERY_PLATES.length} · {currentPlate.location}
          </p>
          <h3 className="mt-1 font-serif text-[30px] leading-tight text-[#FBF9F5]">
            {currentPlate.title}
          </h3>
          <p className="mt-1 text-[13px] text-[#FBF9F5]/65">{currentPlate.note}</p>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-1.5">
            {GALLERY_PLATES.map((p, idx) => (
              <button
                key={p.key}
                type="button"
                aria-label={`Focus ${p.title}`}
                onClick={() => setActiveIndex(idx)}
                className={`h-[2px] transition-all duration-300 cursor-pointer ${
                  idx === activeIndex ? 'w-10 bg-[#D4B47C]' : 'w-4 bg-[#FBF9F5]/25 hover:bg-[#FBF9F5]/55'
                }`}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={() => openPlateProperty(currentPlate)}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-[#FBF9F5] text-[#191715] text-[13px] font-medium hover:bg-[#D4B47C] transition-colors cursor-pointer min-h-[42px]"
          >
            <span>Open Residence</span>
            <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  );
};
