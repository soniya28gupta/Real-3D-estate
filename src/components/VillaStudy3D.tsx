import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, RotateCcw, Sun, Sunset } from 'lucide-react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

type LightingMode = 'dusk' | 'daylight';
type ViewPreset = 'establishing' | 'poolside' | 'terrace' | 'aerial';
type StudyTypology = 'villa' | 'tower';

const CAMERA_PRESETS: Record<
  ViewPreset,
  { label: string; pos: [number, number, number]; target: [number, number, number] }
> = {
  establishing: {
    label: 'Establishing',
    pos: [18, 6.2, 22],
    target: [0, 2.2, -1.5],
  },
  poolside: {
    label: 'Poolside',
    pos: [-9.5, 2.4, 15.5],
    target: [1.5, 2.0, -3.0],
  },
  terrace: {
    label: 'Upper Terrace',
    pos: [13.5, 5.4, 7.5],
    target: [-1.5, 2.6, -4.0],
  },
  aerial: {
    label: 'Aerial Plan',
    pos: [4, 24, 19],
    target: [0, 0.5, 0],
  },
};

// Module-scope reusable math helpers (zero GC inside animation loop)
const _presetPos = new THREE.Vector3();
const _presetTarget = new THREE.Vector3();
const _raycaster = new THREE.Raycaster();
const _pointerNdc = new THREE.Vector2();
const _hoverBox = new THREE.Box3();

type InspectZoneId = 'pool' | 'pavilion' | 'terrace' | 'roof' | 'tower-podium' | 'tower-core' | 'tower-crown';

const INSPECT_ZONES: Record<
  InspectZoneId,
  { label: string; spec: string; preset?: ViewPreset; camPos?: [number, number, number]; target?: [number, number, number] }
> = {
  pool: {
    label: 'Infinity Pool',
    spec: '14 m cantilevered lap basin · travertine coping',
    preset: 'poolside',
  },
  pavilion: {
    label: 'Living Pavilion',
    spec: 'Double-height travertine & bronze glazing salon',
    preset: 'establishing',
  },
  terrace: {
    label: 'Upper Terrace',
    spec: 'Cantilevered suite wing with teak brise-soleil',
    preset: 'terrace',
  },
  roof: {
    label: 'Roof Pergola',
    spec: 'Solar-shaded timber rafters & deep overhang',
    preset: 'aerial',
  },
  'tower-podium': {
    label: 'Arrival Podium',
    spec: 'Double-height lobby plinth & landscaped court',
    camPos: [18, 5.2, 18],
    target: [0, 2.2, 0],
  },
  'tower-core': {
    label: 'Sky Residences',
    spec: '10 alternating sky-terrace residential plates',
    camPos: [22, 12, 26],
    target: [0, 8.8, 0],
  },
  'tower-crown': {
    label: 'Rooftop Crown',
    spec: 'Setback penthouse slab & timber pergola',
    camPos: [14, 21.5, 16],
    target: [0, 18.2, 0],
  },
};

function detectSoftwareGl(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createPoolRippleTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const k = (Math.PI * 2) / size;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const nx =
        Math.sin(x * k * 4 + y * k * 2) * 0.45 +
        Math.cos(x * k * 7 - y * k * 5) * 0.25 +
        Math.sin((x + y) * k * 3) * 0.2;
      const ny =
        Math.cos(y * k * 5 - x * k * 2) * 0.45 +
        Math.sin(y * k * 8 + x * k * 4) * 0.25;
      img.data[idx] = Math.round(128 + nx * 38);
      img.data[idx + 1] = Math.round(128 + ny * 38);
      img.data[idx + 2] = 255;
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3.5, 1.8);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createTravertineTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#DBD3C5';
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 2) {
    const shade = 208 + Math.round(Math.sin(y * 0.14) * 9 + Math.cos(y * 0.47) * 5);
    ctx.fillStyle = `rgb(${shade + 6}, ${shade}, ${shade - 12})`;
    ctx.fillRect(0, y, 256, 2);
  }
  ctx.strokeStyle = 'rgba(110, 96, 78, 0.18)';
  ctx.lineWidth = 1;
  for (let row = 0; row <= 256; row += 64) {
    ctx.beginPath();
    ctx.moveTo(0, row);
    ctx.lineTo(256, row);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createDeckTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#8F8273';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    for (let x = 0; x < 256; x += 64) {
      const offset = (y / 32) % 2 === 0 ? 0 : 32;
      const v = 134 + ((x * 7 + y * 13) % 18);
      ctx.fillStyle = `rgb(${v + 8}, ${v - 2}, ${v - 14})`;
      ctx.fillRect((x + offset) % 256, y, 62, 30);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 3);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export const VillaStudy3D: React.FC = () => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const [lighting, setLighting] = useState<LightingMode>('dusk');
  const [activePreset, setActivePreset] = useState<ViewPreset>('establishing');
  const [typology, setTypology] = useState<StudyTypology>('villa');
  const [dockOpen, setDockOpen] = useState(true);
  const [hoveredZone, setHoveredZone] = useState<InspectZoneId | null>(null);

  const controlsApiRef = useRef<{
    setView: (preset: ViewPreset) => void;
    setLightingMode: (mode: LightingMode) => void;
    setTypologyMode: (mode: StudyTypology) => void;
  } | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let isSoftwareGl = true;
    try {
      const testCanvas = document.createElement('canvas');
      const ok = !!(testCanvas.getContext('webgl2') || testCanvas.getContext('webgl'));
      if (!ok) {
        setWebglUnavailable(true);
        return;
      }
      isSoftwareGl = detectSoftwareGl();
    } catch {
      setWebglUnavailable(true);
      return;
    }

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isSmallScreen = window.innerWidth < 768;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, isSmallScreen ? 1.5 : 2)
    );
    renderer.shadowMap.enabled = !isSoftwareGl && !isSmallScreen;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = container.clientWidth || 960;
    const height = container.clientHeight || 540;
    renderer.setSize(width, height);
    renderer.domElement.setAttribute(
      'aria-label',
      'Interactive 3D architectural massing study of a cantilevered modern villa with infinity pool'
    );
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x2a2630);
    scene.fog = new THREE.FogExp2(0x3a3238, 0.013);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.2, 220);
    camera.position.set(...CAMERA_PRESETS.establishing.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...CAMERA_PRESETS.establishing.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI * 0.485;
    controls.minPolarAngle = 0.16;
    controls.minDistance = 8;
    controls.maxDistance = 42;
    controls.enablePan = false;
    controls.update();

    // Sky dome gradient shader
    const skyGeo = new THREE.SphereGeometry(140, 32, 18);
    const skyUniforms = {
      uTop: { value: new THREE.Color(0x111524) },
      uMid: { value: new THREE.Color(0x3c3340) },
      uHorizon: { value: new THREE.Color(0xd28b5b) },
    };
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: skyUniforms,
      vertexShader: `
        varying float vH;
        void main() {
          vH = normalize(position).y;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uTop;
        uniform vec3 uMid;
        uniform vec3 uHorizon;
        varying float vH;
        void main() {
          float h = clamp(vH, 0.0, 1.0);
          vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.24, h));
          col = mix(col, uTop, smoothstep(0.2, 0.72, h));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const skyDome = new THREE.Mesh(skyGeo, skyMat);
    scene.add(skyDome);

    // 3-point warm/cool architectural lighting rig
    const hemiLight = new THREE.HemisphereLight(0x8fa1cc, 0x3b3127, 0.65);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xffb880, 1.9);
    sunLight.position.set(-22, 15, 16);
    sunLight.castShadow = !isSoftwareGl && !isSmallScreen;
    sunLight.shadow.camera.left = -20;
    sunLight.shadow.camera.right = 20;
    sunLight.shadow.camera.top = 18;
    sunLight.shadow.camera.bottom = -18;
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 65;
    sunLight.shadow.mapSize.set(2048, 2048);
    sunLight.shadow.bias = -0.0004;
    sunLight.shadow.normalBias = 0.025;
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight(0x9fb8e8, 0.55);
    rimLight.position.set(18, 9, -18);
    scene.add(rimLight);

    const interiorLightA = new THREE.PointLight(0xffc980, 3.2, 16, 1.8);
    interiorLightA.position.set(-2.5, 2.7, -3.5);
    scene.add(interiorLightA);

    const interiorLightB = new THREE.PointLight(0xffc980, 2.8, 16, 1.8);
    interiorLightB.position.set(3.5, 2.7, -3.8);
    scene.add(interiorLightB);

    const upperLight = new THREE.PointLight(0xffd092, 2.2, 14, 1.8);
    upperLight.position.set(1.2, 5.4, -4.5);
    scene.add(upperLight);

    // Procedural PBR textures & materials
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const rippleTex = createPoolRippleTexture(maxAniso);
    const travertineTex = createTravertineTexture(maxAniso);
    const deckTex = createDeckTexture(maxAniso);

    const disposables: Array<{ dispose: () => void }> = [
      envTarget,
      skyGeo,
      skyMat,
      rippleTex,
      travertineTex,
      deckTex,
    ];

    const makeMat = (params: THREE.MeshStandardMaterialParameters) => {
      const m = new THREE.MeshStandardMaterial(params);
      disposables.push(m);
      return m;
    };

    const matTravertine = makeMat({
      map: travertineTex,
      color: 0xe6ded0,
      roughness: 0.78,
      metalness: 0.02,
    });
    const matConcrete = makeMat({
      color: 0xa49e95,
      roughness: 0.9,
      metalness: 0.03,
    });
    const matDeck = makeMat({
      map: deckTex,
      color: 0xb8aa97,
      roughness: 0.82,
      metalness: 0.0,
    });
    const matTeak = makeMat({
      color: 0x734a2b,
      roughness: 0.58,
      metalness: 0.04,
    });
    const matBronze = makeMat({
      color: 0x26221e,
      roughness: 0.28,
      metalness: 0.86,
    });
    const matGlow = makeMat({
      color: 0xffecd0,
      emissive: 0xffb35c,
      emissiveIntensity: 1.35,
      roughness: 0.5,
    });
    const matFabric = makeMat({
      color: 0xeae2d3,
      roughness: 0.96,
      metalness: 0.0,
    });
    const matLawn = makeMat({
      color: 0x354434,
      roughness: 0.95,
      metalness: 0.0,
    });
    const matGlass = new THREE.MeshPhysicalMaterial({
      color: 0xa8cad8,
      roughness: 0.06,
      metalness: 0.15,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      reflectivity: 0.9,
    });
    disposables.push(matGlass);

    const matWater = new THREE.MeshPhysicalMaterial({
      color: 0x1e5c6b,
      roughness: 0.08,
      metalness: 0.18,
      normalMap: rippleTex,
      normalScale: new THREE.Vector2(0.24, 0.24),
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
    });
    disposables.push(matWater);

    // Helper for composite architectural boxes
    const villaGroup = new THREE.Group();
    scene.add(villaGroup);

    const addBox = (
      w: number,
      h: number,
      d: number,
      mat: THREE.Material,
      x: number,
      y: number,
      z: number,
      parent: THREE.Object3D = villaGroup,
      castShadow = true,
      zone?: InspectZoneId
    ) => {
      const geo = new THREE.BoxGeometry(w, h, d);
      disposables.push(geo);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, y, z);
      mesh.castShadow = castShadow && mat !== matGlass;
      mesh.receiveShadow = true;
      if (zone) mesh.userData.zone = zone;
      parent.add(mesh);
      return mesh;
    };

    // Extended landscape terrain with horizon fog fade-off
    const groundGeo = new THREE.PlaneGeometry(180, 180);
    disposables.push(groundGeo);
    const ground = new THREE.Mesh(groundGeo, matLawn);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.22;
    ground.receiveShadow = true;
    scene.add(ground);

    // Raised stone plinth & deck around pool (offset >= 0.02 to prevent Z-fighting)
    addBox(26, 0.34, 22, matConcrete, 0, -0.05, 0.5, villaGroup, false);
    addBox(24.5, 0.12, 16.5, matDeck, 0, 0.16, -0.8, villaGroup, false);

    // Infinity pool basin + coping rim + water plane
    addBox(14.8, 0.18, 0.5, matTravertine, 0, 0.28, 1.35, villaGroup, true, 'pool');
    addBox(14.8, 0.18, 0.5, matTravertine, 0, 0.28, 6.25, villaGroup, true, 'pool');
    addBox(0.5, 0.18, 5.4, matTravertine, -7.25, 0.28, 3.8, villaGroup, true, 'pool');
    addBox(0.5, 0.18, 5.4, matTravertine, 7.25, 0.28, 3.8, villaGroup, true, 'pool');
    const poolBottom = addBox(14, 0.08, 4.4, makeMat({ color: 0x0d3642, roughness: 0.5 }), 0, 0.12, 3.8, villaGroup, false, 'pool');
    poolBottom.receiveShadow = true;

    const waterGeo = new THREE.PlaneGeometry(14, 4.4);
    disposables.push(waterGeo);
    const waterMesh = new THREE.Mesh(waterGeo, matWater);
    waterMesh.rotation.x = -Math.PI / 2;
    waterMesh.position.set(0, 0.25, 3.8);
    waterMesh.receiveShadow = true;
    waterMesh.userData.zone = 'pool';
    villaGroup.add(waterMesh);

    // Ground Floor Pavilion (double-height living + dining + feature walls)
    addBox(16.6, 0.36, 7.6, matTravertine, 0, 0.38, -4.4, villaGroup, true, 'pavilion'); // Floor slab
    addBox(16.2, 3.1, 0.5, matTravertine, 0, 2.05, -7.95, villaGroup, true, 'pavilion'); // Back solid stone wall
    addBox(0.65, 3.1, 7.4, matTravertine, -8.0, 2.05, -4.4, villaGroup, true, 'pavilion'); // West wing wall
    addBox(0.65, 3.1, 7.4, matTravertine, 8.0, 2.05, -4.4, villaGroup, true, 'pavilion'); // East wing wall
    addBox(5.0, 2.95, 0.4, matTeak, 4.2, 2.0, -7.55, villaGroup, true, 'pavilion'); // Interior teak feature panel
    addBox(16.4, 2.7, 0.12, matGlow, 0, 1.9, -7.45, villaGroup, false, 'pavilion'); // Warm glowing interior wall wash

    // Interior furniture composition (sofa plinths, dining table, pendant fixtures)
    addBox(4.8, 0.55, 1.6, matFabric, -3.2, 0.85, -4.6, villaGroup, true, 'pavilion');
    addBox(1.8, 0.55, 3.6, matFabric, -5.0, 0.85, -3.2, villaGroup, true, 'pavilion');
    addBox(2.2, 0.34, 1.3, matTravertine, -3.2, 0.72, -3.0, villaGroup, true, 'pavilion');
    addBox(3.4, 0.12, 1.4, matTeak, 3.8, 1.15, -4.2, villaGroup, true, 'pavilion');
    addBox(0.18, 0.6, 0.8, matBronze, 2.6, 0.85, -4.2, villaGroup, true, 'pavilion');
    addBox(0.18, 0.6, 0.8, matBronze, 5.0, 0.85, -4.2, villaGroup, true, 'pavilion');

    // Slim bronze glazing mullions & optical glass (sorted after solid interiors)
    for (let x = -7.2; x <= 7.21; x += 2.4) {
      addBox(0.1, 3.05, 0.14, matBronze, x, 2.05, -1.05, villaGroup, true, 'pavilion');
    }
    const groundGlass = addBox(15.2, 3.0, 0.06, matGlass, 0, 2.05, -1.05, villaGroup, false, 'pavilion');
    groundGlass.renderOrder = 2;

    // Cantilevered Mid Slab
    addBox(19.6, 0.46, 9.6, matTravertine, -0.6, 3.8, -3.8, villaGroup, true, 'terrace');

    // Upper Floor Cantilevered Volume
    addBox(13.8, 2.85, 0.5, matTravertine, 2.1, 5.45, -7.9, villaGroup, true, 'terrace');
    addBox(0.55, 2.85, 7.6, matTravertine, 8.75, 5.45, -4.2, villaGroup, true, 'terrace');
    addBox(0.55, 2.85, 6.2, matConcrete, -4.55, 5.45, -4.9, villaGroup, true, 'terrace');
    addBox(12.2, 2.5, 0.1, matGlow, 2.2, 5.3, -7.45, villaGroup, false, 'terrace');

    // Teak brise-soleil louvers on upper right facade
    for (let i = 0; i < 10; i++) {
      addBox(0.1, 2.75, 0.34, matTeak, 5.2 + i * 0.34, 5.4, -0.75, villaGroup, true, 'terrace');
    }

    // Upper glass & balcony balustrade
    for (let x = -4.2; x <= 4.8; x += 2.25) {
      addBox(0.08, 2.8, 0.12, matBronze, x, 5.45, -1.45, villaGroup, true, 'terrace');
    }
    const upperGlass = addBox(9.1, 2.76, 0.06, matGlass, 0.3, 5.45, -1.45, villaGroup, false, 'terrace');
    upperGlass.renderOrder = 2;

    // Balcony railing
    addBox(13.4, 0.07, 0.08, matBronze, -3.2, 4.95, 0.85, villaGroup, true, 'terrace');
    for (let x = -9.6; x <= 3.2; x += 1.6) {
      addBox(0.05, 0.92, 0.05, matBronze, x, 4.48, 0.85, villaGroup, true, 'terrace');
    }

    // Cantilevered dramatic upper roof slab + pergola rafters
    addBox(17.8, 0.42, 9.8, matConcrete, 0.8, 7.05, -3.6, villaGroup, true, 'roof');
    for (let x = -9.4; x <= -4.4; x += 0.62) {
      addBox(0.12, 0.18, 6.2, matTeak, x, 6.95, -2.5, villaGroup, true, 'roof');
    }
    addBox(0.22, 2.9, 0.22, matBronze, -9.4, 5.45, 0.45, villaGroup, true, 'roof');

    // Poolside timber sun loungers (composite multi-part)
    [-5.6, -3.6, 3.6, 5.6].forEach((lx) => {
      const lounge = new THREE.Group();
      lounge.position.set(lx, 0.22, 7.3);
      addBox(0.86, 0.18, 2.05, matTeak, 0, 0.15, 0, lounge, true, 'pool');
      addBox(0.76, 0.14, 1.32, matFabric, 0, 0.3, 0.28, lounge, true, 'pool');
      const backrest = addBox(0.76, 0.12, 0.72, matFabric, 0, 0.48, -0.62, lounge, true, 'pool');
      backrest.rotation.x = 0.55;
      villaGroup.add(lounge);
    });

    // Architectural perimeter lighting bollards (warm accent cylinders)
    const bollardGeo = new THREE.CylinderGeometry(0.09, 0.1, 0.72, 10);
    const bollardCapGeo = new THREE.CylinderGeometry(0.095, 0.095, 0.12, 10);
    disposables.push(bollardGeo, bollardCapGeo);
    [
      [-8.8, 1.2],
      [-8.8, 5.6],
      [8.8, 1.2],
      [8.8, 5.6],
      [-6.5, 8.2],
      [6.5, 8.2],
    ].forEach(([bx, bz]) => {
      const body = new THREE.Mesh(bollardGeo, matBronze);
      body.position.set(bx, 0.55, bz);
      villaGroup.add(body);
      const cap = new THREE.Mesh(bollardCapGeo, matGlow);
      cap.position.set(bx, 0.85, bz);
      villaGroup.add(cap);
    });

    // Instanced ornamental shrubs along rear & side landscape
    const shrubGeo = new THREE.IcosahedronGeometry(0.68, 1);
    const matShrub = makeMat({ color: 0x314a34, roughness: 0.94, flatShading: true });
    disposables.push(shrubGeo);
    const shrubPositions: Array<[number, number, number, number]> = [];
    for (let x = -14; x <= 14; x += 1.65) {
      shrubPositions.push([x, 0.38, -9.8 - (Math.abs(x) % 2) * 0.5, 0.82 + (Math.abs(Math.sin(x)) * 0.4)]);
    }
    for (let z = -7; z <= 9; z += 1.9) {
      shrubPositions.push([-11.6, 0.36, z, 0.8 + (Math.abs(Math.cos(z)) * 0.35)]);
      shrubPositions.push([11.6, 0.36, z, 0.8 + (Math.abs(Math.sin(z)) * 0.35)]);
    }
    const shrubs = new THREE.InstancedMesh(shrubGeo, matShrub, shrubPositions.length);
    const dummy = new THREE.Object3D();
    const tint = new THREE.Color();
    shrubPositions.forEach(([sx, sy, sz, sc], idx) => {
      dummy.position.set(sx, sy, sz);
      dummy.scale.set(sc * 1.15, sc * 0.72, sc);
      dummy.rotation.y = idx * 0.85;
      dummy.updateMatrix();
      shrubs.setMatrixAt(idx, dummy.matrix);
      tint.setHSL(0.32 + (idx % 3) * 0.015, 0.25, 0.24 + (idx % 4) * 0.025);
      shrubs.setColorAt(idx, tint);
    });
    shrubs.instanceMatrix.needsUpdate = true;
    if (shrubs.instanceColor) shrubs.instanceColor.needsUpdate = true;
    shrubs.computeBoundingSphere();
    scene.add(shrubs);

    // Tall coastal palms (composite trunk + curved fronds)
    const trunkGeo = new THREE.CylinderGeometry(0.11, 0.22, 6.2, 8);
    const frondGeo = new THREE.ConeGeometry(0.36, 2.75, 4);
    const matTrunk = makeMat({ color: 0x5c4636, roughness: 0.96 });
    const matFrond = makeMat({ color: 0x2e4a31, roughness: 0.86, side: THREE.DoubleSide });
    disposables.push(trunkGeo, frondGeo);
    [
      [-10.6, -2.5, 1.0],
      [-12.2, 5.2, 0.88],
      [10.8, -1.8, 1.08],
      [12.4, 5.8, 0.92],
      [-13.5, -8.5, 1.15],
      [13.8, -8.2, 1.04],
    ].forEach(([px, pz, s]) => {
      const palm = new THREE.Group();
      palm.position.set(px, 0.1, pz);
      palm.scale.setScalar(s);
      const trunk = new THREE.Mesh(trunkGeo, matTrunk);
      trunk.position.y = 3.1;
      trunk.castShadow = !isSoftwareGl && !isSmallScreen;
      palm.add(trunk);
      for (let j = 0; j < 8; j++) {
        const pivot = new THREE.Group();
        pivot.position.y = 6.15;
        pivot.rotation.y = (j * Math.PI * 2) / 8;
        const frond = new THREE.Mesh(frondGeo, matFrond);
        frond.position.set(1.25, -0.2, 0);
        frond.rotation.z = -1.75;
        frond.scale.z = 0.12;
        pivot.add(frond);
        palm.add(pivot);
      }
      scene.add(palm);
    });

    // Secondary typology inside the same renderer: Urban Residential Tower massing
    const towerGroup = new THREE.Group();
    towerGroup.visible = false;
    scene.add(towerGroup);

    // Tower podium & landscaped courtyard deck
    addBox(19, 0.9, 17, matConcrete, 0, 0.25, 0, towerGroup, false, 'tower-podium');
    addBox(17.2, 0.16, 15.2, matDeck, 0, 0.74, 0, towerGroup, false, 'tower-podium');
    // Double-height lobby core
    addBox(10.8, 2.2, 8.6, matTravertine, 0, 1.85, 0, towerGroup, true, 'tower-podium');
    addBox(10.9, 1.9, 0.1, matGlow, 0, 1.85, 4.35, towerGroup, false, 'tower-podium');
    // Repeating sky-apartment floor plates (10 storeys)
    for (let fl = 0; fl < 10; fl++) {
      const y = 3.25 + fl * 1.48;
      const setback = fl >= 8 ? 0.85 : 1.0;
      addBox(11.4 * setback, 0.22, 9.2 * setback, matTravertine, 0, y, 0, towerGroup, true, 'tower-core');
      // Warm interior floor wash core
      addBox(9.6 * setback, 1.18, 7.2 * setback, matConcrete, 0, y + 0.68, 0, towerGroup, true, 'tower-core');
      addBox(9.7 * setback, 0.82, 0.08, matGlow, 0, y + 0.62, 3.65 * setback, towerGroup, false, 'tower-core');
      // Front cantilevered sky terrace glass band
      const glassBand = addBox(
        10.2 * setback,
        1.1,
        0.06,
        matGlass,
        0,
        y + 0.66,
        4.35 * setback,
        towerGroup,
        false,
        'tower-core'
      );
      glassBand.renderOrder = 2;
      // Alternating teak privacy louvers on facade wings
      const side = fl % 2 === 0 ? -1 : 1;
      for (let lv = 0; lv < 5; lv++) {
        addBox(
          0.12,
          1.2,
          0.32,
          matTeak,
          side * (3.0 + lv * 0.48) * setback,
          y + 0.66,
          4.42 * setback,
          towerGroup,
          true,
          'tower-core'
        );
      }
      // Slim bronze edge rail
      addBox(11.4 * setback, 0.07, 0.08, matBronze, 0, y + 0.48, 4.55 * setback, towerGroup, true, 'tower-core');
    }
    // Crown canopy slab & rooftop pergola
    addBox(11.2, 0.36, 9.0, matConcrete, 0, 18.2, 0, towerGroup, true, 'tower-crown');
    addBox(6.8, 1.05, 5.2, matTravertine, 0, 18.9, -0.4, towerGroup, true, 'tower-crown');
    for (let x = -3.8; x <= 3.8; x += 0.85) {
      addBox(0.12, 0.14, 4.4, matTeak, x, 19.55, 0.2, towerGroup, true, 'tower-crown');
    }

    // Architectural BIM-style bronze bounding-box highlight for raycasted zones
    const highlightHelper = new THREE.Box3Helper(_hoverBox, 0xd4b47c);
    highlightHelper.visible = false;
    (highlightHelper.material as THREE.LineBasicMaterial).transparent = true;
    (highlightHelper.material as THREE.LineBasicMaterial).opacity = 0.85;
    scene.add(highlightHelper);
    disposables.push(highlightHelper.geometry, highlightHelper.material as THREE.Material);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Smooth camera preset transition state
    let transitionActive = false;
    let isVisible = true;
    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();

    function applyLighting(mode: LightingMode) {
      if (mode === 'daylight') {
        skyUniforms.uTop.value.setHex(0x4b7cb8);
        skyUniforms.uMid.value.setHex(0x8fb5d9);
        skyUniforms.uHorizon.value.setHex(0xe5e0d7);
        (scene.fog as THREE.FogExp2).color.setHex(0xd4d4ce);
        (scene.fog as THREE.FogExp2).density = 0.008;
        scene.background = new THREE.Color(0xcad5e0);
        sunLight.color.setHex(0xfff4df);
        sunLight.intensity = 2.45;
        sunLight.position.set(18, 28, 20);
        hemiLight.color.setHex(0xdbe8f8);
        hemiLight.groundColor.setHex(0x6e6252);
        hemiLight.intensity = 0.95;
        interiorLightA.intensity = 0.6;
        interiorLightB.intensity = 0.6;
        upperLight.intensity = 0.5;
        matGlow.emissiveIntensity = 0.25;
        renderer.toneMappingExposure = 1.02;
      } else {
        skyUniforms.uTop.value.setHex(0x111524);
        skyUniforms.uMid.value.setHex(0x3c3340);
        skyUniforms.uHorizon.value.setHex(0xd28b5b);
        (scene.fog as THREE.FogExp2).color.setHex(0x3a3238);
        (scene.fog as THREE.FogExp2).density = 0.013;
        scene.background = new THREE.Color(0x2a2630);
        sunLight.color.setHex(0xffb880);
        sunLight.intensity = 1.9;
        sunLight.position.set(-22, 15, 16);
        hemiLight.color.setHex(0x8fa1cc);
        hemiLight.groundColor.setHex(0x3b3127);
        hemiLight.intensity = 0.65;
        interiorLightA.intensity = 3.2;
        interiorLightB.intensity = 2.8;
        upperLight.intensity = 2.2;
        matGlow.emissiveIntensity = 1.35;
        renderer.toneMappingExposure = 1.08;
      }
      requestRender();
    }

    let renderBusy = false;
    let renderDirty = false;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function requestRender() {
      if (disposed || !isVisible) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = window.requestAnimationFrame((now) => {
        if (disposed) return;
        const delta = Math.min(0.05, (now - lastTime) / 1000);
        lastTime = now;
        renderDirty = false;

        if (!prefersReducedMotion) {
          rippleTex.offset.x = (now * 0.000018) % 1;
          rippleTex.offset.y = (now * 0.000012) % 1;
        }

        if (transitionActive) {
          const lambda = isSoftwareGl || prefersReducedMotion ? 50 : 5.5;
          camera.position.x = THREE.MathUtils.damp(camera.position.x, _presetPos.x, lambda, delta);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, _presetPos.y, lambda, delta);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, _presetPos.z, lambda, delta);
          controls.target.x = THREE.MathUtils.damp(controls.target.x, _presetTarget.x, lambda, delta);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, _presetTarget.y, lambda, delta);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, _presetTarget.z, lambda, delta);
          if (
            camera.position.distanceTo(_presetPos) < 0.06 &&
            controls.target.distanceTo(_presetTarget) < 0.05
          ) {
            transitionActive = false;
          } else {
            renderDirty = true;
          }
        }

        controls.update();
        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (renderDirty && !disposed) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }

    const onControlStart = () => {
      transitionActive = false;
    };
    const onControlChange = () => {
      requestRender();
    };
    controls.addEventListener('start', onControlStart);
    controls.addEventListener('change', onControlChange);

    const onResize = () => {
      if (!container || disposed) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w === 0 || h === 0) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };
    window.addEventListener('resize', onResize);

    const observer = new IntersectionObserver(
      (entries) => {
        isVisible = entries[0]?.isIntersecting ?? true;
        if (isVisible) requestRender();
      },
      { threshold: 0.05 }
    );
    observer.observe(container);

    // Real THREE.Raycaster hover/click zone inspection (zero extra WebGL context)
    let activeZone: InspectZoneId | null = null;
    let pointerDownPos: { x: number; y: number } | null = null;
    let isDragging = false;
    let lastRaycastMs = 0;

    const getIntersectedMesh = (clientX: number, clientY: number): THREE.Mesh | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return null;
      _pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      _pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      _raycaster.setFromCamera(_pointerNdc, camera);
      const activeGroup = villaGroup.visible ? villaGroup : towerGroup;
      const hits = _raycaster.intersectObjects(activeGroup.children, true);
      for (const hit of hits) {
        if (hit.object instanceof THREE.Mesh && hit.object.userData.zone) {
          return hit.object;
        }
      }
      return null;
    };

    const setHighlightMesh = (mesh: THREE.Mesh | null) => {
      const nextZone: InspectZoneId | null = mesh?.userData.zone ?? null;
      if (mesh && nextZone) {
        _hoverBox.setFromObject(mesh);
        _hoverBox.expandByScalar(0.06);
        highlightHelper.visible = true;
      } else {
        highlightHelper.visible = false;
      }
      if (nextZone !== activeZone) {
        activeZone = nextZone;
        setHoveredZone(nextZone);
        renderer.domElement.style.cursor = nextZone ? 'pointer' : 'grab';
        requestRender();
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
      isDragging = true;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (isDragging) return;
      const now = performance.now();
      if (now - lastRaycastMs < 48) return;
      lastRaycastMs = now;
      setHighlightMesh(getIntersectedMesh(e.clientX, e.clientY));
    };

    const onPointerUp = (e: PointerEvent) => {
      isDragging = false;
      if (!pointerDownPos) return;
      const dx = e.clientX - pointerDownPos.x;
      const dy = e.clientY - pointerDownPos.y;
      pointerDownPos = null;
      if (dx * dx + dy * dy > 25) return; // Ignore orbit drags

      const hit = getIntersectedMesh(e.clientX, e.clientY);
      const z = hit?.userData.zone as InspectZoneId | undefined;
      if (!z) return;
      const info = INSPECT_ZONES[z];
      if (info.preset) {
        controlsApiRef.current?.setView(info.preset);
      } else if (info.camPos && info.target) {
        _presetPos.set(...info.camPos);
        _presetTarget.set(...info.target);
        transitionActive = true;
        requestRender();
      }
    };

    const onPointerLeave = () => {
      isDragging = false;
      pointerDownPos = null;
      setHighlightMesh(null);
    };

    renderer.domElement.style.cursor = 'grab';
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointerleave', onPointerLeave);

    controlsApiRef.current = {
      setView: (preset: ViewPreset) => {
        const cfg = CAMERA_PRESETS[preset];
        _presetPos.set(...cfg.pos);
        _presetTarget.set(...cfg.target);
        transitionActive = true;
        setActivePreset(preset);
        requestRender();
      },
      setLightingMode: (mode: LightingMode) => {
        setLighting(mode);
        applyLighting(mode);
      },
      setTypologyMode: (mode: StudyTypology) => {
        setTypology(mode);
        setHighlightMesh(null);
        villaGroup.visible = mode === 'villa';
        towerGroup.visible = mode === 'tower';
        if (mode === 'tower') {
          _presetPos.set(22, 12, 26);
          _presetTarget.set(0, 8.8, 0);
        } else {
          const cfg = CAMERA_PRESETS.establishing;
          _presetPos.set(...cfg.pos);
          _presetTarget.set(...cfg.target);
          setActivePreset('establishing');
        }
        transitionActive = true;
        requestRender();
      },
    };

    requestRender();

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointerleave', onPointerLeave);
      observer.disconnect();
      controls.removeEventListener('start', onControlStart);
      controls.removeEventListener('change', onControlChange);
      controls.dispose();
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      controlsApiRef.current = null;
    };
  }, []);

  return (
    <section
      id="study-3d"
      aria-labelledby="study-3d-heading"
      className="bg-[#11100E] text-[#FBF9F5] border-b border-[#292520]"
    >
      <div className="mx-auto max-w-[1360px] px-5 sm:px-8 py-20 sm:py-24">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
          <div className="max-w-2xl">
            <p className="text-[12px] tracking-[0.12em] text-[#D4B47C] mb-3">
              Interactive Architecture · WebGL Study
            </p>
            <h2
              id="study-3d-heading"
              className="font-serif text-[clamp(2rem,3.6vw,3.1rem)] font-normal leading-[1.08] text-[#FBF9F5]"
            >
              Spatial Massing Study
            </h2>
            <p className="mt-3 text-[15px] leading-[1.6] text-[#FBF9F5]/75">
              Drag to orbit and inspect cantilever proportions, sun orientation, and pool courtyard
              geometry in real time. Built as a supporting volumetric preview alongside architectural
              photography.
            </p>
          </div>
          <p className="text-[12px] text-[#FBF9F5]/55 shrink-0">
            Drag to rotate · Scroll to zoom
          </p>
        </div>

        {/* Dedicated unobstructed 3D viewport container */}
        <div className="relative w-full aspect-[16/10] sm:aspect-[16/9] max-h-[620px] bg-[#191715] border border-[#2C2824] overflow-hidden">
          {webglUnavailable ? (
            <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center">
              <p className="font-serif text-[26px] text-[#FBF9F5]">
                Interactive 3D view unavailable on this device.
              </p>
              <p className="mt-2 text-[14px] text-[#FBF9F5]/70 max-w-md">
                WebGL is disabled or unsupported in your browser. Explore full architectural
                photography and SVG floor plans inside any residence monograph above.
              </p>
            </div>
          ) : (
            <>
              <div ref={mountRef} data-cursor="DRAG" className="w-full h-full" />

              {/* Live raycasted architectural zone readout (solid surface — no backdrop-filter over WebGL) */}
              {hoveredZone && (
                <div className="pointer-events-none absolute top-4 left-4 z-10 bg-[#141210]/92 border border-[#D4B47C]/55 px-3.5 py-2.5 max-w-[280px]">
                  <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#D4B47C]">
                    {INSPECT_ZONES[hoveredZone].label} · Click to inspect
                  </p>
                  <p className="mt-0.5 text-[12px] text-[#FBF9F5]/85 leading-[1.4]">
                    {INSPECT_ZONES[hoveredZone].spec}
                  </p>
                </div>
              )}

              {/* Collapsible unified bottom control dock (solid rgba surface — no backdrop-filter over WebGL) */}
              <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-10 w-[min(92vw,760px)] flex flex-col items-center">
                <button
                  type="button"
                  onClick={() => setDockOpen((prev) => !prev)}
                  aria-expanded={dockOpen}
                  className="mb-1.5 inline-flex items-center gap-1.5 px-3 py-1 bg-[#141210]/90 border border-[#3B352F] text-[11px] tracking-[0.06em] text-[#FBF9F5]/85 hover:text-[#FBF9F5] transition-colors cursor-pointer"
                >
                  {dockOpen ? (
                    <>
                      <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Hide Controls</span>
                    </>
                  ) : (
                    <>
                      <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Show Controls</span>
                    </>
                  )}
                </button>

                {dockOpen && (
                  <div className="w-full bg-[#141210]/92 border border-[#3B352F] px-3 py-2.5 flex flex-wrap items-center justify-center sm:justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1">
                      <button
                        type="button"
                        onClick={() => controlsApiRef.current?.setTypologyMode('villa')}
                        className={`px-2.5 py-1.5 text-[11px] font-medium border transition-colors cursor-pointer min-h-[34px] whitespace-nowrap ${
                          typology === 'villa'
                            ? 'bg-[#FBF9F5] text-[#141210] border-[#FBF9F5]'
                            : 'text-[#FBF9F5]/80 border-[#3B352F] hover:bg-[#FBF9F5]/10'
                        }`}
                      >
                        Villa
                      </button>
                      <button
                        type="button"
                        onClick={() => controlsApiRef.current?.setTypologyMode('tower')}
                        className={`px-2.5 py-1.5 text-[11px] font-medium border transition-colors cursor-pointer min-h-[34px] whitespace-nowrap mr-1.5 ${
                          typology === 'tower'
                            ? 'bg-[#FBF9F5] text-[#141210] border-[#FBF9F5]'
                            : 'text-[#FBF9F5]/80 border-[#3B352F] hover:bg-[#FBF9F5]/10'
                        }`}
                      >
                        Tower
                      </button>
                      {(Object.keys(CAMERA_PRESETS) as ViewPreset[]).map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => controlsApiRef.current?.setView(preset)}
                          className={`px-3 py-1.5 text-[12px] font-medium transition-colors cursor-pointer min-h-[34px] whitespace-nowrap ${
                            activePreset === preset && typology === 'villa'
                              ? 'bg-[#D4B47C] text-[#141210]'
                              : 'text-[#FBF9F5]/80 hover:bg-[#FBF9F5]/10 hover:text-[#FBF9F5]'
                          }`}
                        >
                          {CAMERA_PRESETS[preset].label}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-1.5 border-l border-[#3B352F] pl-2.5">
                      <button
                        type="button"
                        onClick={() =>
                          controlsApiRef.current?.setLightingMode(
                            lighting === 'dusk' ? 'daylight' : 'dusk'
                          )
                        }
                        aria-label={
                          lighting === 'dusk' ? 'Switch to daylight lighting' : 'Switch to dusk lighting'
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] text-[#FBF9F5]/85 hover:bg-[#FBF9F5]/10 transition-colors cursor-pointer min-h-[34px] whitespace-nowrap"
                      >
                        {lighting === 'dusk' ? (
                          <>
                            <Sun className="w-3.5 h-3.5 text-[#D4B47C]" aria-hidden="true" />
                            <span>Daylight</span>
                          </>
                        ) : (
                          <>
                            <Sunset className="w-3.5 h-3.5 text-[#D4B47C]" aria-hidden="true" />
                            <span>Dusk</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => controlsApiRef.current?.setView('establishing')}
                        aria-label="Reset camera view"
                        className="inline-flex items-center justify-center w-8 h-8 text-[#FBF9F5]/80 hover:bg-[#FBF9F5]/10 hover:text-[#FBF9F5] transition-colors cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
};
