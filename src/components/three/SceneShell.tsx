import React, { Component, useEffect, useRef, useState } from 'react';

let cachedSoftwareGl: boolean | null = null;
let cachedWebglAvailable: boolean | null = null;

/**
 * Detects software WebGL strictly from the GPU renderer string (never UA).
 * Cached so we never waste extra WebGL probe contexts across mounted scenes.
 */
export function isSoftwareWebGL(): boolean {
  if (cachedSoftwareGl !== null) return cachedSoftwareGl;
  if (typeof document === 'undefined') return true;
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) {
      cachedWebglAvailable = false;
      cachedSoftwareGl = true;
      return true;
    }
    cachedWebglAvailable = true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    cachedSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    return cachedSoftwareGl;
  } catch {
    cachedWebglAvailable = false;
    cachedSoftwareGl = true;
    return true;
  }
}

export function isWebGLAvailable(): boolean {
  if (cachedWebglAvailable === null) {
    isSoftwareWebGL();
  }
  return Boolean(cachedWebglAvailable);
}

interface BoundaryProps {
  fallback: React.ReactNode;
  children: React.ReactNode;
}

interface BoundaryState {
  hasError: boolean;
}

export class WebGLErrorBoundary extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { hasError: false };

  static getDerivedStateFromError(): BoundaryState {
    return { hasError: true };
  }

  componentDidCatch() {
    // Graceful fallback rendered silently
  }

  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

/**
 * Tracks element visibility to lazily mount heavy 3D canvases and pause
 * off-screen rendering so multiple WebGL scenes stay fast across devices.
 */
export function useSceneInView(
  eager = false,
  rootMargin = '240px 0px'
): [React.RefObject<HTMLDivElement | null>, boolean, boolean] {
  const ref = useRef<HTMLDivElement | null>(null);
  const [hasEntered, setHasEntered] = useState(eager);
  const [inView, setInView] = useState(eager);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setHasEntered(true);
      setInView(true);
      return;
    }

    const io = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        setInView(entry.isIntersecting);
        if (entry.isIntersecting) setHasEntered(true);
      },
      { rootMargin, threshold: 0.01 }
    );

    io.observe(el);
    return () => io.disconnect();
  }, [rootMargin]);

  return [ref, hasEntered, inView];
}
