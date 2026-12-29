import * as THREE from 'three';

/**
 * Generates seamless procedural travertine limestone albedo texture.
 */
export function createTravertineMap(repeatX = 2, repeatY = 2): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#E1D9CC';
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 2) {
    const wave = Math.sin(y * 0.13) * 10 + Math.cos(y * 0.41) * 5;
    const base = Math.round(216 + wave);
    ctx.fillStyle = `rgb(${base + 5}, ${base}, ${base - 11})`;
    ctx.fillRect(0, y, 256, 2);
  }

  // Subtle architectural stone joint lines
  ctx.strokeStyle = 'rgba(110, 96, 78, 0.2)';
  ctx.lineWidth = 1;
  for (let r = 0; r <= 256; r += 64) {
    ctx.beginPath();
    ctx.moveTo(0, r);
    ctx.lineTo(256, r);
    ctx.stroke();
  }
  for (let c = 0; c <= 256; c += 128) {
    ctx.beginPath();
    ctx.moveTo(c, 0);
    ctx.lineTo(c, 256);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  return tex;
}

/**
 * Generates procedural hand-laid terracotta masonry brick texture.
 */
export function createTerracottaBrickMap(repeatX = 2, repeatY = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  // Mortar bed
  ctx.fillStyle = '#6D5244';
  ctx.fillRect(0, 0, 256, 256);

  const brickH = 22;
  const brickW = 60;
  const gap = 3;

  for (let row = 0; row < Math.ceil(256 / brickH); row++) {
    const offset = row % 2 === 0 ? 0 : brickW / 2;
    for (let col = -1; col < Math.ceil(256 / brickW) + 1; col++) {
      const seed = Math.sin(row * 12.9898 + col * 78.233) * 43758.5453;
      const rand = seed - Math.floor(seed);
      const r = Math.round(158 + rand * 30);
      const g = Math.round(88 + rand * 20);
      const b = Math.round(62 + rand * 16);
      ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
      ctx.fillRect(col * brickW + offset + gap / 2, row * brickH + gap / 2, brickW - gap, brickH - gap);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  return tex;
}

/**
 * Generates procedural warm brushed teak wood texture for privacy louvers.
 */
export function createTeakMap(repeatX = 1, repeatY = 2): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#7C5030';
  ctx.fillRect(0, 0, 128, 256);

  for (let x = 0; x < 128; x += 2) {
    const grain = Math.sin(x * 0.25) * 10 + Math.cos(x * 0.7) * 5;
    ctx.fillStyle = `rgb(${Math.round(124 + grain)}, ${Math.round(78 + grain * 0.65)}, ${Math.round(45 + grain * 0.45)})`;
    ctx.fillRect(x, 0, 2, 256);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  return tex;
}

/**
 * Generates soft radial ground contact shadow texture.
 */
export function createRadialShadowMap(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 18, 128, 128, 122);
  grad.addColorStop(0, 'rgba(8, 7, 6, 0.7)');
  grad.addColorStop(0.55, 'rgba(8, 7, 6, 0.3)');
  grad.addColorStop(1, 'rgba(8, 7, 6, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  return tex;
}

/**
 * Generates paired procedural PBR maps (SRGB albedo + linear bump/roughness)
 * for a single tactile kiln-fired terracotta clay brick.
 */
export function createClayBrickMaps(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  dispose: () => void;
} {
  const size = 256;

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const aCtx = albedoCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  // Base kiln-fired terracotta wash with warm ochre-to-sienna gradient
  const grad = aCtx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, '#9E4D31');
  grad.addColorStop(0.45, '#8A3E26');
  grad.addColorStop(0.8, '#7A3520');
  grad.addColorStop(1, '#682C1B');
  aCtx.fillStyle = grad;
  aCtx.fillRect(0, 0, size, size);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  rCtx.fillStyle = '#D4D4D4';
  rCtx.fillRect(0, 0, size, size);

  // Deterministic pseudo-random helper
  let s = 1337;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };

  // Subtle kiln-flashing horizontal streaks
  for (let y = 0; y < size; y += 2) {
    const wave = Math.sin(y * 0.09) * 0.5 + Math.cos(y * 0.34) * 0.35;
    const alpha = 0.04 + Math.max(0, wave) * 0.05;
    aCtx.fillStyle = wave > 0 ? `rgba(218, 138, 92, ${alpha})` : `rgba(46, 20, 14, ${alpha * 1.3})`;
    aCtx.fillRect(0, y, size, 2);
  }

  // Fine sand grain & grog speckles for tactile fired clay
  for (let i = 0; i < 2000; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 0.6 + rand() * 2.1;
    const mode = rand();
    if (mode < 0.35) {
      aCtx.fillStyle = `rgba(48, 22, 16, ${0.14 + rand() * 0.28})`;
      bCtx.fillStyle = `rgba(40, 40, 40, ${0.25 + rand() * 0.35})`;
      rCtx.fillStyle = `rgba(235, 235, 235, 0.45)`;
    } else if (mode < 0.72) {
      aCtx.fillStyle = `rgba(196, 118, 82, ${0.08 + rand() * 0.18})`;
      bCtx.fillStyle = `rgba(195, 195, 195, ${0.18 + rand() * 0.25})`;
      rCtx.fillStyle = `rgba(195, 195, 195, 0.3)`;
    } else {
      aCtx.fillStyle = `rgba(218, 178, 146, ${0.07 + rand() * 0.12})`;
      bCtx.fillStyle = `rgba(210, 210, 210, 0.18)`;
      rCtx.fillStyle = `rgba(170, 170, 170, 0.24)`;
    }
    aCtx.beginPath();
    aCtx.arc(x, y, r, 0, Math.PI * 2);
    aCtx.fill();

    bCtx.beginPath();
    bCtx.arc(x, y, r * 0.9, 0, Math.PI * 2);
    bCtx.fill();

    rCtx.beginPath();
    rCtx.arc(x, y, r, 0, Math.PI * 2);
    rCtx.fill();
  }

  // Subtle hand-molded hairline creases & pores
  for (let i = 0; i < 42; i++) {
    const x0 = rand() * size;
    const y0 = rand() * size;
    const len = 18 + rand() * 68;
    const angle = (rand() - 0.5) * 0.55;
    aCtx.strokeStyle = `rgba(42, 18, 12, ${0.12 + rand() * 0.18})`;
    aCtx.lineWidth = 0.7 + rand() * 1.1;
    aCtx.beginPath();
    aCtx.moveTo(x0, y0);
    aCtx.lineTo(x0 + Math.cos(angle) * len, y0 + Math.sin(angle) * len);
    aCtx.stroke();

    bCtx.strokeStyle = `rgba(30, 30, 30, 0.38)`;
    bCtx.lineWidth = 1;
    bCtx.beginPath();
    bCtx.moveTo(x0, y0);
    bCtx.lineTo(x0 + Math.cos(angle) * len, y0 + Math.sin(angle) * len);
    bCtx.stroke();
  }

  // Subtle soft vignette darkening edges for kiln rim burn
  const edgeGrad = aCtx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.28,
    size / 2,
    size / 2,
    size * 0.72
  );
  edgeGrad.addColorStop(0, 'rgba(0,0,0,0)');
  edgeGrad.addColorStop(1, 'rgba(34, 14, 10, 0.26)');
  aCtx.fillStyle = edgeGrad;
  aCtx.fillRect(0, 0, size, size);

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = 4;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = 4;

  return {
    map,
    bumpMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      bumpMap.dispose();
      roughnessMap.dispose();
    },
  };
}

