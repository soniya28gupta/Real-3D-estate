import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  ArrowDown,
  ArrowUpRight,
  Check,
  ChevronDown,
  Clock,
  MapPin,
  Search,
  X,
} from 'lucide-react';
import type { BhkOption, LocationSuggestion, Property } from '../types/property.ts';
import {
  BHK_OPTIONS,
  BUDGET_BRACKETS,
  POPULAR_SEARCHES,
  PROPERTY_TYPES,
  formatINRFromCr,
} from '../data/indianLocations.ts';
import { MEDIA_ASSETS } from '../data/seedProperties.ts';
import { fetchLocationSuggestions } from '../services/api.ts';
import { ArchImage } from './ArchImage.tsx';

const HeroDepthStage3D = lazy(() =>
  import('./three/HeroDepthStage3D.tsx').then((m) => ({ default: m.HeroDepthStage3D }))
);
const BrickScrollStage3D = lazy(() =>
  import('./three/BrickScrollStage3D.tsx').then((m) => ({ default: m.BrickScrollStage3D }))
);

gsap.registerPlugin(ScrollTrigger);

interface HeroSectionProps {
  properties: Property[];
  recentSearches: string[];
  onSearchSubmit: (payload: {
    q: string;
    city: string;
    state: string;
    category: string;
    bhks: BhkOption[];
    budgetBracket: string;
  }) => void;
  onScheduleClick: () => void;
  onViewProperty: (property: Property) => void;
}

const CHAPTERS = [
  { id: '01', label: 'Horizon', progress: 0.04 },
  { id: '02', label: 'Ground', progress: 0.24 },
  { id: '03', label: 'Craft 3D', progress: 0.45 },
  { id: '04', label: 'Structure', progress: 0.67 },
  { id: '05', label: 'Threshold', progress: 0.83 },
  { id: '06', label: 'Interior', progress: 0.96 },
] as const;

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function segFade(p: number, a: number, b: number, c: number, d: number): number {
  if (p <= a || p >= d) return 0;
  if (p >= b && p <= c) return 1;
  if (p < b) return clamp01((p - a) / (b - a));
  return clamp01((d - p) / (d - c));
}

export const HeroSection: React.FC<HeroSectionProps> = ({
  properties,
  recentSearches,
  onSearchSubmit,
  onScheduleClick,
  onViewProperty,
}) => {
  const stageWrapperRef = useRef<HTMLDivElement | null>(null);
  const triggerInstanceRef = useRef<ScrollTrigger | null>(null);
  const bhkDropdownRef = useRef<HTMLDivElement | null>(null);

  // Direct DOM refs updated smoothly inside ScrollTrigger onUpdate (zero React re-renders per frame)
  const ch1LayerRef = useRef<HTMLDivElement | null>(null);
  const ch1ImgRef = useRef<HTMLImageElement | null>(null);
  const ch1CopyRef = useRef<HTMLDivElement | null>(null);

  const ch2LayerRef = useRef<HTMLDivElement | null>(null);
  const ch2ImgRef = useRef<HTMLImageElement | null>(null);
  const ch2CopyRef = useRef<HTMLDivElement | null>(null);

  const ch3LayerRef = useRef<HTMLDivElement | null>(null);
  const ch3CopyRef = useRef<HTMLDivElement | null>(null);

  const ch4LayerRef = useRef<HTMLDivElement | null>(null);
  const ch4ImgRef = useRef<HTMLImageElement | null>(null);
  const ch4CopyRef = useRef<HTMLDivElement | null>(null);

  const ch5LayerRef = useRef<HTMLDivElement | null>(null);
  const ch5ImgRef = useRef<HTMLImageElement | null>(null);
  const ch5CopyARef = useRef<HTMLDivElement | null>(null);
  const ch5CopyBRef = useRef<HTMLDivElement | null>(null);
  const ch5GlowRef = useRef<HTMLDivElement | null>(null);

  const ch6LayerRef = useRef<HTMLDivElement | null>(null);
  const ch6ImgRef = useRef<HTMLImageElement | null>(null);
  const ch6CopyRef = useRef<HTMLDivElement | null>(null);

  const chapterBarRef = useRef<HTMLDivElement | null>(null);
  const pointerShiftRef = useRef<HTMLDivElement | null>(null);
  const brickProgressRef = useRef<number>(0);
  const pointerRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const scrollProgressRef = useRef<number>(0);

  const [reducedMotion, setReducedMotion] = useState(false);
  const [activeChapter, setActiveChapter] = useState(0);
  const [heroTowerActive, setHeroTowerActive] = useState(true);
  const [brickMounted, setBrickMounted] = useState(false);
  const [brickActive, setBrickActive] = useState(false);
  const [isDesktop, setIsDesktop] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches
  );
  const ch1Headline3dRef = useRef<HTMLHeadingElement | null>(null);

  // 5-control Pan-India Search Bar state
  const [locationInput, setLocationInput] = useState('');
  const [selectedCity, setSelectedCity] = useState('');
  const [selectedState, setSelectedState] = useState('');
  const [category, setCategory] = useState('');
  const [selectedBhks, setSelectedBhks] = useState<BhkOption[]>([]);
  const [budgetBracket, setBudgetBracket] = useState('');
  const [locFocused, setLocFocused] = useState(false);
  const [bhkOpen, setBhkOpen] = useState(false);
  const [suggestions, setSuggestions] = useState<LocationSuggestion[]>([]);

  const realStats = useMemo(() => {
    const count = properties.length;
    const citySet = new Set(properties.map((p) => p.city));
    const minPriceCr = count > 0 ? Math.min(...properties.map((p) => p.priceCr)) : 0;
    const featured =
      properties.find((p) => p.availability === 'Available' && p.category === 'Villa') ||
      properties[0] ||
      null;
    return { count, cities: citySet.size, minPriceCr, featured };
  }, [properties]);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const deskMq = window.matchMedia('(min-width: 1024px)');
    const apply = () => {
      setReducedMotion(mq.matches);
      setIsDesktop(deskMq.matches);
    };
    apply();
    mq.addEventListener('change', apply);
    deskMq.addEventListener('change', apply);
    return () => {
      mq.removeEventListener('change', apply);
      deskMq.removeEventListener('change', apply);
    };
  }, []);

  // Apply scroll progress cleanly across all 6 cinematic chapters using compositor properties only
  const applyScrollProgress = (p: number) => {
    scrollProgressRef.current = p;

    if (chapterBarRef.current) {
      chapterBarRef.current.style.transform = `scaleY(${p.toFixed(4)})`;
    }

    // Chapter index indicator (low-frequency React state update)
    const idx =
      p < 0.16 ? 0 : p < 0.34 ? 1 : p < 0.6 ? 2 : p < 0.76 ? 3 : p < 0.9 ? 4 : 5;
    setActiveChapter((prev) => (prev === idx ? prev : idx));

    // Keep ONLY the visible chapter's WebGL canvas ticking for silky GPU performance
    const nearHeroTower = p < 0.25;
    setHeroTowerActive((prev) => (prev === nearHeroTower ? prev : nearHeroTower));

    if (p > 0.14) {
      setBrickMounted(true);
    }
    const nearBrick = p > 0.22 && p < 0.68;
    setBrickActive((prev) => (prev === nearBrick ? prev : nearBrick));

    // 1. Horizon sunset opening (0.00 -> 0.19)
    const o1 = p < 0.12 ? 1 : 1 - clamp01((p - 0.12) / 0.08);
    if (ch1LayerRef.current) {
      ch1LayerRef.current.style.opacity = o1.toFixed(3);
      ch1LayerRef.current.style.pointerEvents = o1 > 0.4 ? 'auto' : 'none';
    }
    if (ch1ImgRef.current) {
      const s1 = 1.02 + clamp01(p / 0.2) * 0.1;
      ch1ImgRef.current.style.transform = `scale(${s1.toFixed(4)}) translate3d(0, ${(p * -38).toFixed(1)}px, 0)`;
    }
    if (ch1CopyRef.current) {
      const local = clamp01(p / 0.16);
      ch1CopyRef.current.style.transform = `translate3d(0, ${(local * -42).toFixed(1)}px, 0)`;
      ch1CopyRef.current.style.opacity = (1 - clamp01((p - 0.09) / 0.09)).toFixed(3);
    }

    // 2. Patient ground horizon (0.14 -> 0.37)
    const o2 = segFade(p, 0.13, 0.2, 0.3, 0.37);
    if (ch2LayerRef.current) {
      ch2LayerRef.current.style.opacity = o2.toFixed(3);
    }
    if (ch2ImgRef.current) {
      const local = clamp01((p - 0.13) / 0.24);
      const s2 = 1.12 - local * 0.08;
      ch2ImgRef.current.style.transform = `scale(${s2.toFixed(4)}) translate3d(0, ${(22 - local * 42).toFixed(1)}px, 0)`;
    }
    if (ch2CopyRef.current) {
      const local = clamp01((p - 0.16) / 0.12);
      ch2CopyRef.current.style.transform = `translate3d(0, ${(26 - local * 34).toFixed(1)}px, 0)`;
      ch2CopyRef.current.style.opacity = segFade(p, 0.16, 0.22, 0.3, 0.36).toFixed(3);
    }

    // 3. Real Three.js Terracotta Brick -> Curved Facade (0.31 -> 0.63)
    const o3 = segFade(p, 0.31, 0.38, 0.56, 0.63);
    if (ch3LayerRef.current) {
      ch3LayerRef.current.style.opacity = o3.toFixed(3);
    }
    brickProgressRef.current = clamp01((p - 0.33) / 0.26);
    if (ch3CopyRef.current) {
      const brickP = brickProgressRef.current;
      ch3CopyRef.current.style.opacity = segFade(p, 0.34, 0.4, 0.56, 0.62).toFixed(3);
      ch3CopyRef.current.style.transform = `translate3d(0, ${(18 - brickP * 26).toFixed(1)}px, 0)`;
    }

    // 4. Sweeping curved structural facade (0.57 -> 0.78)
    const o4 = segFade(p, 0.57, 0.64, 0.72, 0.79);
    if (ch4LayerRef.current) {
      ch4LayerRef.current.style.opacity = o4.toFixed(3);
    }
    if (ch4ImgRef.current) {
      const local = clamp01((p - 0.57) / 0.22);
      const s4 = 1.13 - local * 0.08;
      const x4 = (0.5 - local) * 3.2;
      ch4ImgRef.current.style.transform = `scale(${s4.toFixed(4)}) translate3d(${x4.toFixed(2)}%, 0, 0)`;
    }
    if (ch4CopyRef.current) {
      const local = clamp01((p - 0.6) / 0.12);
      ch4CopyRef.current.style.transform = `translate3d(0, ${(24 - local * 30).toFixed(1)}px, 0)`;
      ch4CopyRef.current.style.opacity = segFade(p, 0.6, 0.65, 0.72, 0.77).toFixed(3);
    }

    // 5. Completed facade -> Optical zoom straight into glowing amber window (0.73 -> 0.93)
    const o5 = segFade(p, 0.73, 0.79, 0.89, 0.94);
    if (ch5LayerRef.current) {
      ch5LayerRef.current.style.opacity = o5.toFixed(3);
    }
    if (ch5ImgRef.current) {
      const local = clamp01((p - 0.74) / 0.19);
      // Accelerating ease-in dive straight toward the centered glowing living room window (50% 60%)
      const dive = Math.pow(local, 2.25);
      const scale5 = 1.02 + local * 0.18 + dive * 2.55;
      const blur5 = dive > 0.35 ? clamp01((dive - 0.35) / 0.65) * 6 : 0;
      ch5ImgRef.current.style.transform = `scale(${scale5.toFixed(4)})`;
      ch5ImgRef.current.style.filter = blur5 > 0.1 ? `blur(${blur5.toFixed(2)}px)` : 'none';
    }
    if (ch5GlowRef.current) {
      const dive = clamp01((p - 0.84) / 0.08);
      const out = 1 - clamp01((p - 0.91) / 0.05);
      ch5GlowRef.current.style.opacity = (dive * out * 0.58).toFixed(3);
    }
    if (ch5CopyARef.current) {
      ch5CopyARef.current.style.opacity = segFade(p, 0.75, 0.79, 0.825, 0.855).toFixed(3);
      const local = clamp01((p - 0.75) / 0.09);
      ch5CopyARef.current.style.transform = `translate3d(0, ${(18 - local * 22).toFixed(1)}px, 0)`;
    }
    if (ch5CopyBRef.current) {
      ch5CopyBRef.current.style.opacity = segFade(p, 0.83, 0.86, 0.895, 0.92).toFixed(3);
      const local = clamp01((p - 0.83) / 0.08);
      ch5CopyBRef.current.style.transform = `translate3d(0, ${(18 - local * 24).toFixed(1)}px, 0)`;
    }

    // 6. Warm living interior reveal (0.89 -> 1.00)
    const o6 = clamp01((p - 0.885) / 0.065);
    if (ch6LayerRef.current) {
      ch6LayerRef.current.style.opacity = o6.toFixed(3);
      ch6LayerRef.current.style.pointerEvents = o6 > 0.5 ? 'auto' : 'none';
    }
    if (ch6ImgRef.current) {
      const local = clamp01((p - 0.89) / 0.11);
      const s6 = 1.18 - local * 0.16;
      ch6ImgRef.current.style.transform = `scale(${s6.toFixed(4)})`;
    }
    if (ch6CopyRef.current) {
      const local = clamp01((p - 0.91) / 0.08);
      ch6CopyRef.current.style.opacity = local.toFixed(3);
      ch6CopyRef.current.style.transform = `translate3d(0, ${(22 - local * 22).toFixed(1)}px, 0)`;
    }
  };

  // GSAP intro entrance + Desktop pinned ScrollTrigger timeline
  useEffect(() => {
    const wrapper = stageWrapperRef.current;
    if (!wrapper || reducedMotion) {
      applyScrollProgress(0);
      return;
    }

    const ctx = gsap.context(() => {
      // Crisp monumental entrance on initial page load
      gsap.from('.ev-hero-open-line', {
        yPercent: 90,
        opacity: 0,
        duration: 0.95,
        stagger: 0.09,
        ease: 'power4.out',
        clearProps: 'transform,opacity',
      });

      gsap.from('.ev-hero-open-meta', {
        y: 16,
        opacity: 0,
        duration: 0.75,
        delay: 0.35,
        stagger: 0.08,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      });

      const mm = gsap.matchMedia();
      mm.add('(min-width: 1024px)', () => {
        applyScrollProgress(0);
        const st = ScrollTrigger.create({
          trigger: wrapper,
          start: 'top top',
          end: '+=440%',
          pin: true,
          scrub: 0.55,
          anticipatePin: 1,
          onUpdate: (self) => applyScrollProgress(self.progress),
        });
        triggerInstanceRef.current = st;
      });
    }, wrapper);

    return () => {
      triggerInstanceRef.current = null;
      ctx.revert();
    };
  }, [reducedMotion]);

  // Smooth jump to any chapter dot along the right-edge scroll rail
  const scrollToChapterProgress = (targetProgress: number) => {
    const st = triggerInstanceRef.current;
    if (!st) {
      const target = document.getElementById('hero-search');
      target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    const y = st.start + (st.end - st.start) * targetProgress;
    window.scrollTo({ top: y, behavior: 'smooth' });
  };

  // Debounced backend location autocomplete
  useEffect(() => {
    if (!locFocused) return;
    const trimmed = locationInput.trim();
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      fetchLocationSuggestions(trimmed, controller.signal)
        .then((items) => setSuggestions(items))
        .catch(() => {
          if (!controller.signal.aborted) setSuggestions([]);
        });
    }, 180);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [locationInput, locFocused]);

  useEffect(() => {
    if (!bhkOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (bhkDropdownRef.current && !bhkDropdownRef.current.contains(e.target as Node)) {
        setBhkOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [bhkOpen]);

  // Subtle GPU mouse depth parallax across hero layers + 3D headline tilt + live 3D WebGL tracking
  const handleStageMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = Math.max(-0.5, Math.min(0.5, (e.clientX - rect.left) / rect.width - 0.5));
    const ny = Math.max(-0.5, Math.min(0.5, (e.clientY - rect.top) / rect.height - 0.5));
    pointerRef.current.x = nx;
    pointerRef.current.y = ny;

    if (!reducedMotion && pointerShiftRef.current) {
      pointerShiftRef.current.style.transform = `translate3d(${(nx * -12).toFixed(2)}px, ${(ny * -8).toFixed(2)}px, 0)`;
    }
    if (!reducedMotion && ch1Headline3dRef.current) {
      const rx = (-ny * 7.5).toFixed(2);
      const ry = (nx * 9.5).toFixed(2);
      ch1Headline3dRef.current.style.transform = `perspective(1100px) rotateX(${rx}deg) rotateY(${ry}deg) translateZ(18px)`;
    }
  };

  const handleStageMouseLeave = () => {
    pointerRef.current.x = 0;
    pointerRef.current.y = 0;
    if (pointerShiftRef.current) {
      pointerShiftRef.current.style.transform = 'translate3d(0px, 0px, 0)';
    }
    if (ch1Headline3dRef.current) {
      ch1Headline3dRef.current.style.transform = 'perspective(1100px) rotateX(0deg) rotateY(0deg) translateZ(0px)';
    }
  };

  const handleMagneticMove = (e: React.MouseEvent<HTMLElement>) => {
    if (reducedMotion) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const dx = ((e.clientX - rect.left) / rect.width - 0.5) * 10;
    const dy = ((e.clientY - rect.top) / rect.height - 0.5) * 7;
    e.currentTarget.style.setProperty('--bx', `${dx.toFixed(2)}px`);
    e.currentTarget.style.setProperty('--by', `${dy.toFixed(2)}px`);
  };

  const handleMagneticLeave = (e: React.MouseEvent<HTMLElement>) => {
    e.currentTarget.style.setProperty('--bx', '0px');
    e.currentTarget.style.setProperty('--by', '0px');
  };

  const toggleBhk = (option: BhkOption) => {
    setSelectedBhks((prev) =>
      prev.includes(option) ? prev.filter((item) => item !== option) : [...prev, option]
    );
  };

  const applySuggestion = (s: LocationSuggestion) => {
    if (s.type === 'city') {
      setLocationInput(s.label);
      setSelectedCity(s.queryValue);
      setSelectedState('');
    } else if (s.type === 'state') {
      setLocationInput(s.label);
      setSelectedCity('');
      setSelectedState(s.queryValue);
    } else {
      setLocationInput(s.label);
      setSelectedCity('');
      setSelectedState('');
    }
    setLocFocused(false);
  };

  const applyQuickText = (val: string) => {
    setLocationInput(val);
    setSelectedCity('');
    setSelectedState('');
    setLocFocused(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setBhkOpen(false);
    setLocFocused(false);
    onSearchSubmit({
      q: selectedCity || selectedState ? '' : locationInput.trim(),
      city: selectedCity,
      state: selectedState,
      category,
      bhks: selectedBhks,
      budgetBracket,
    });
  };

  const bhkSummary =
    selectedBhks.length === 0
      ? 'Any BHK'
      : selectedBhks.length <= 2
        ? selectedBhks.join(', ')
        : `${selectedBhks.length} selected`;

  return (
    <section id="top" aria-label="EstateVerse cinematic architectural showcase">
      {/* ===================================================================
          DESKTOP: Pinned 6-Chapter Scroll-Driven Experience + 3D Brick Stage
         =================================================================== */}
      <div
        ref={stageWrapperRef}
        onMouseMove={handleStageMouseMove}
        onMouseLeave={handleStageMouseLeave}
        className="hidden lg:block relative w-full h-screen min-h-[680px] max-h-[1080px] overflow-hidden bg-[#0F0C0A] text-[#FBF9F5]"
      >
        {/* CH 01 — Golden-hour sunset clouds & monumental headline */}
        <div
          ref={ch1LayerRef}
          className="absolute inset-0 z-10 overflow-hidden will-change-[opacity]"
          style={{ opacity: 1 }}
        >
          <img
            ref={ch1ImgRef}
            src={MEDIA_ASSETS.chapterSkyline}
            alt="Golden hour sunset clouds over a modern luxury architectural tower"
            fetchPriority="high"
            decoding="async"
            className="pointer-events-none absolute inset-0 w-full h-full object-cover object-center will-change-transform"
            style={{ transform: 'scale(1.02)' }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#120E0B]/74 via-[#17120E]/28 to-[#0F0C0A]/32"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#17120E]/38 via-transparent to-[#0F0C0A]/82"
          />

          {/* Live transparent Three.js 3D glass-and-bronze tower rising & exploding on scroll */}
          {isDesktop && (
            <div className="pointer-events-none absolute inset-0 z-[2]">
              <Suspense fallback={null}>
                <HeroDepthStage3D
                  scrollProgressRef={scrollProgressRef}
                  pointerRef={pointerRef}
                  active={heroTowerActive && !reducedMotion}
                  reducedMotion={reducedMotion}
                />
              </Suspense>
            </div>
          )}

          <div
            ref={pointerShiftRef}
            className="relative z-10 h-full w-full flex flex-col justify-end pb-12 px-10 xl:px-14 transition-transform duration-300 ease-out will-change-transform"
          >
            <div ref={ch1CopyRef} className="mx-auto w-full max-w-[1360px] will-change-transform">
              <p className="ev-hero-open-meta font-mono text-[11px] tracking-[0.18em] uppercase text-[#F2E9DA]/88 mb-4">
                EstateVerse · Curated Indian Residences
              </p>

              <h1
                ref={ch1Headline3dRef}
                className="font-sans font-semibold uppercase tracking-[-0.03em] leading-[0.88] text-[#FBF9F5] text-[clamp(3.6rem,7.2vw,6.8rem)] max-w-[15ch] transition-transform duration-300 ease-out will-change-transform"
                style={{ transformStyle: 'preserve-3d' }}
              >
                <span className="block overflow-hidden pb-1">
                  <span className="ev-hero-open-line inline-block">Residential &amp;</span>
                </span>
                <span className="block overflow-hidden pb-1 text-[#F2E9DA]">
                  <span className="ev-hero-open-line inline-block">Architectural</span>
                </span>
              </h1>

              <div className="ev-hero-open-meta mt-8 pt-6 border-t border-[#FBF9F5]/22 flex items-end justify-between gap-8">
                <p className="max-w-[54ch] text-[15px] leading-[1.6] text-[#FBF9F5]/86">
                  Bespoke villas, sky residences, and courtyard estates across fifteen Indian
                  cities—presented with live pricing, locality discovery, and interactive 3D
                  architectural studies.
                </p>

                <div className="flex items-center gap-6 shrink-0" data-cursor="DOT">
                  <a
                    href="#hero-search"
                    className="text-[12px] font-mono tracking-[0.12em] uppercase text-[#D4B47C] hover:text-[#FBF9F5] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Search className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Search Residences</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => scrollToChapterProgress(0.24)}
                    className="text-[12px] font-mono tracking-[0.12em] uppercase text-[#FBF9F5]/86 hover:text-[#FBF9F5] transition-colors inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
                  >
                    <span>Scroll to build</span>
                    <ArrowDown className="w-3.5 h-3.5 animate-scroll-cue" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* CH 02 — "Every landmark begins as patient ground." */}
        <div
          ref={ch2LayerRef}
          className="absolute inset-0 z-10 overflow-hidden pointer-events-none will-change-[opacity]"
          style={{ opacity: 0 }}
        >
          <img
            ref={ch2ImgRef}
            src={MEDIA_ASSETS.chapterGround}
            alt="Sunlit coastal limestone plateau with golden grasses at dawn"
            loading="lazy"
            decoding="async"
            className="absolute inset-0 w-full h-full object-cover object-center will-change-transform"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#120F0C]/78 via-[#120F0C]/32 to-transparent"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#0F0C0A]/65 via-transparent to-[#120F0C]/22"
          />
          <div className="relative z-10 h-full mx-auto max-w-[1360px] px-10 xl:px-14 flex items-center">
            <div ref={ch2CopyRef} className="max-w-xl will-change-transform">
              <p className="font-mono text-[11px] tracking-[0.16em] uppercase text-[#D4B47C] mb-3">
                02 · Site &amp; Topography
              </p>
              <h2 className="font-serif font-normal text-[clamp(2.8rem,4.8vw,4.6rem)] leading-[1.03] text-[#FBF9F5]">
                Every landmark begins
                <br />
                <span className="italic text-[#F2E9DA]">as patient ground.</span>
              </h2>
              <p className="mt-5 text-[15px] leading-[1.65] text-[#FBF9F5]/82 max-w-[44ch]">
                Before concrete rises, we study wind corridors, monsoon runoff, morning light, and
                the quiet horizon lines that endure for decades.
              </p>
            </div>
          </div>
        </div>

        {/* CH 03 — Real Three.js 3D Terracotta Brick → Curved Masonry Facade */}
        <div
          ref={ch3LayerRef}
          className="absolute inset-0 z-10 overflow-hidden bg-[#0F0C0A] pointer-events-none will-change-[opacity]"
          style={{ opacity: 0 }}
        >
          <div className="absolute inset-0">
            {isDesktop && brickMounted && (
              <Suspense fallback={null}>
                <BrickScrollStage3D
                  progressRef={brickProgressRef}
                  pointerRef={pointerRef}
                  active={brickActive && !reducedMotion}
                  reducedMotion={reducedMotion}
                />
              </Suspense>
            )}
          </div>
          {/* Soft dark scrim strictly at bottom-left for readable copy (NO backdrop-filter over WebGL) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_24%_72%,rgba(15,12,10,0.82)_0%,rgba(15,12,10,0.22)_46%,transparent_72%)]"
          />
          <div className="relative z-10 h-full mx-auto max-w-[1360px] px-10 xl:px-14 flex items-end pb-20">
            <div ref={ch3CopyRef} className="max-w-md will-change-transform">
              <p className="font-mono text-[11px] tracking-[0.16em] uppercase text-[#D4B47C] mb-3">
                03 · Material Honesty
              </p>
              <h2 className="font-serif font-normal text-[clamp(2.8rem,4.6vw,4.35rem)] leading-[1.03] text-[#FBF9F5]">
                One brick
                <br />
                <span className="italic text-[#E8C89E]">at a time.</span>
              </h2>
              <p className="mt-4 text-[14px] leading-[1.65] text-[#FBF9F5]/80">
                Move your cursor to turn the kiln-fired terracotta unit. Keep scrolling as
                courses assemble into a sweeping architectural masonry curve.
              </p>
            </div>
          </div>
        </div>

        {/* CH 04 — "Engineering that stays invisible." */}
        <div
          ref={ch4LayerRef}
          className="absolute inset-0 z-10 overflow-hidden pointer-events-none will-change-[opacity]"
          style={{ opacity: 0 }}
        >
          <img
            ref={ch4ImgRef}
            src={MEDIA_ASSETS.chapterCurve}
            alt="Sweeping curved concrete, brushed steel, and terracotta structure at dusk"
            loading="lazy"
            decoding="async"
            className="absolute inset-0 w-full h-full object-cover object-center will-change-transform"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#0F0C0A]/82 via-[#0F0C0A]/36 to-transparent"
          />
          <div className="relative z-10 h-full mx-auto max-w-[1360px] px-10 xl:px-14 flex items-center">
            <div ref={ch4CopyRef} className="max-w-lg will-change-transform">
              <p className="font-mono text-[11px] tracking-[0.16em] uppercase text-[#D4B47C] mb-3">
                04 · Structure &amp; Precision
              </p>
              <h2 className="font-serif font-normal text-[clamp(2.8rem,4.8vw,4.6rem)] leading-[1.03] text-[#FBF9F5]">
                Engineering that
                <br />
                <span className="italic text-[#F2E9DA]">stays invisible.</span>
              </h2>
              <p className="mt-5 text-[15px] leading-[1.65] text-[#FBF9F5]/82 max-w-[42ch]">
                Deep cantilevers, thermally broken glazing, and acoustic stone cores that let
                every room feel effortless and quiet.
              </p>
            </div>
          </div>
        </div>

        {/* CH 05 — Completed facade zooming smoothly into the centered glowing amber window */}
        <div
          ref={ch5LayerRef}
          className="absolute inset-0 z-10 overflow-hidden pointer-events-none will-change-[opacity]"
          style={{ opacity: 0 }}
        >
          <img
            ref={ch5ImgRef}
            src={MEDIA_ASSETS.chapterFacadeWindow}
            alt="Completed luxury residential facade with a glowing amber center window at twilight"
            loading="lazy"
            decoding="async"
            className="absolute inset-0 w-full h-full object-cover object-center will-change-transform"
            style={{ transformOrigin: '50% 60%' }}
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#0F0C0A]/75 via-[#0F0C0A]/12 to-[#0F0C0A]/38"
          />
          {/* Warm amber glass bloom during optical dive */}
          <div
            ref={ch5GlowRef}
            aria-hidden="true"
            className="absolute inset-0 bg-[radial-gradient(circle_at_50%_58%,rgba(255,214,154,0.88)_0%,rgba(212,160,92,0.28)_42%,transparent_72%)]"
            style={{ opacity: 0 }}
          />

          <div
            ref={ch5CopyARef}
            className="absolute left-10 xl:left-14 top-1/2 -translate-y-1/2 max-w-md z-10 will-change-transform"
            style={{ opacity: 0 }}
          >
            <p className="font-mono text-[11px] tracking-[0.16em] uppercase text-[#D4B47C] mb-3">
              05 · Handover &amp; Longevity
            </p>
            <h2 className="font-serif font-normal text-[clamp(2.6rem,4.2vw,4rem)] leading-[1.04] text-[#FBF9F5]">
              Delivered.
              <br />
              <span className="italic text-[#F2E9DA]">Then kept for life.</span>
            </h2>
          </div>

          <div
            ref={ch5CopyBRef}
            className="absolute right-10 xl:right-14 bottom-24 max-w-sm text-right z-10 will-change-transform"
            style={{ opacity: 0 }}
          >
            <h2 className="font-serif font-normal text-[clamp(2.3rem,3.6vw,3.4rem)] leading-[1.05] text-[#FBF9F5]">
              Closer, the detail
              <br />
              <span className="italic text-[#E8C89E]">holds up.</span>
            </h2>
          </div>
        </div>

        {/* CH 06 — Living room interior revealed through the glass window */}
        <div
          ref={ch6LayerRef}
          className="absolute inset-0 z-10 overflow-hidden will-change-[opacity]"
          style={{ opacity: 0, pointerEvents: 'none' }}
        >
          <img
            ref={ch6ImgRef}
            src={MEDIA_ASSETS.heroLiving}
            alt="Warm twilight luxury living hall interior with timber ceilings and soft lighting"
            loading="lazy"
            decoding="async"
            className="pointer-events-none absolute inset-0 w-full h-full object-cover object-center will-change-transform"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0F0C0A]/86 via-[#0F0C0A]/42 to-transparent"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0F0C0A]/85 via-transparent to-[#0F0C0A]/25"
          />

          <div className="relative z-10 h-full mx-auto max-w-[1360px] px-10 xl:px-14 flex items-end pb-14 justify-between gap-10">
            <div ref={ch6CopyRef} className="max-w-xl will-change-transform" style={{ opacity: 0 }}>
              <p className="font-mono text-[11px] tracking-[0.16em] uppercase text-[#D4B47C] mb-3">
                06 · Inside EstateVerse
              </p>
              <h2 className="font-serif font-normal text-[clamp(2.8rem,4.6vw,4.4rem)] leading-[1.03] text-[#FBF9F5]">
                Architecture shaped for
                <br />
                <span className="italic text-[#F2E9DA]">quiet permanence.</span>
              </h2>
              <p className="mt-4 text-[15px] leading-[1.6] text-[#FBF9F5]/84 max-w-[46ch]">
                Explore sample residences across India, compare live availability on the map, or
                orbit interactive 3D massing studies right below.
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-4" data-cursor="DOT">
                <a
                  href="#hero-search"
                  onMouseMove={handleMagneticMove}
                  onMouseLeave={handleMagneticLeave}
                  className="ev-magnetic ev-cta-sheen inline-flex items-center justify-center bg-[#FBF9F5] text-[#191715] px-7 py-3 text-[13px] font-medium tracking-[0.03em] hover:bg-[#D4B47C] transition-colors min-h-[46px] whitespace-nowrap"
                >
                  Search Residences
                </a>
                <button
                  type="button"
                  onClick={onScheduleClick}
                  onMouseMove={handleMagneticMove}
                  onMouseLeave={handleMagneticLeave}
                  className="ev-magnetic ev-cta-wipe inline-flex items-center justify-center border border-[#FBF9F5]/55 text-[#FBF9F5] px-7 py-3 text-[13px] font-medium tracking-[0.03em] min-h-[46px] whitespace-nowrap cursor-pointer"
                >
                  Schedule a Visit
                </button>
              </div>

              {realStats.count > 0 && (
                <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-2 text-[12px] text-[#FBF9F5]/80">
                  <span className="inline-flex items-baseline gap-1.5">
                    <span className="font-serif text-[24px] leading-none text-[#FBF9F5] tabular-nums">
                      {realStats.count}
                    </span>
                    <span>sample listings</span>
                  </span>
                  <span aria-hidden="true" className="text-[#FBF9F5]/30">
                    ·
                  </span>
                  <span className="inline-flex items-baseline gap-1.5">
                    <span className="font-serif text-[24px] leading-none text-[#FBF9F5] tabular-nums">
                      {realStats.cities}
                    </span>
                    <span>Indian cities</span>
                  </span>
                  <span aria-hidden="true" className="text-[#FBF9F5]/30">
                    ·
                  </span>
                  <span className="inline-flex items-baseline gap-1.5">
                    <span>from</span>
                    <span className="font-serif text-[24px] leading-none text-[#D4B47C] tabular-nums">
                      {formatINRFromCr(realStats.minPriceCr)}
                    </span>
                  </span>
                </div>
              )}
            </div>

            {realStats.featured && (
              <div className="pointer-events-auto w-[310px] bg-[#141210]/92 border border-[#FBF9F5]/20 shadow-2xl shadow-black/45 p-3.5 flex items-center gap-3.5 shrink-0">
                <div className="w-20 aspect-[4/3] shrink-0 overflow-hidden bg-[#292520]">
                  <ArchImage
                    src={realStats.featured.images[0]}
                    alt={realStats.featured.name}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-mono text-[9.5px] tracking-[0.12em] uppercase text-[#D4B47C] truncate">
                    {realStats.featured.bhkLabel} · {realStats.featured.city}
                  </p>
                  <p className="font-serif text-[19px] leading-tight text-[#FBF9F5] truncate mt-0.5">
                    {realStats.featured.name}
                  </p>
                  <div className="mt-1 flex items-center justify-between gap-2">
                    <span className="text-[12px] font-medium tabular-nums text-[#FBF9F5]/90">
                      {formatINRFromCr(realStats.featured.priceCr)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onViewProperty(realStats.featured!)}
                      className="text-[11px] text-[#D4B47C] hover:text-[#FBF9F5] inline-flex items-center gap-0.5 cursor-pointer"
                    >
                      <span>View</span>
                      <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Quiet right-edge chapter progress rail */}
        <div
          aria-label="Hero chapter navigation"
          className="absolute right-6 xl:right-8 top-1/2 -translate-y-1/2 z-30 flex flex-col items-end gap-3"
        >
          <div className="relative h-28 w-[2px] bg-[#FBF9F5]/20 mb-1 overflow-hidden">
            <div
              ref={chapterBarRef}
              className="absolute inset-x-0 top-0 h-full bg-[#D4B47C] origin-top"
              style={{ transform: 'scaleY(0)' }}
            />
          </div>
          {CHAPTERS.map((ch, idx) => {
            const isCurrent = activeChapter === idx;
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => scrollToChapterProgress(ch.progress)}
                aria-label={`Jump to chapter ${ch.id}: ${ch.label}`}
                className={`group flex items-center gap-2 font-mono text-[10px] tracking-[0.12em] uppercase transition-colors cursor-pointer ${
                  isCurrent ? 'text-[#D4B47C]' : 'text-[#FBF9F5]/48 hover:text-[#FBF9F5]/88'
                }`}
              >
                <span
                  className={`transition-opacity duration-200 ${
                    isCurrent ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                  }`}
                >
                  {ch.label}
                </span>
                <span className="tabular-nums">{ch.id}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ===================================================================
          MOBILE & TABLET (<1024px): Crisp, unpinned editorial hero + chapters
         =================================================================== */}
      {!isDesktop && (
      <div className="lg:hidden bg-[#0F0C0A] text-[#FBF9F5]">
        <div className="relative min-h-[92svh] flex flex-col justify-end overflow-hidden px-5 pt-24 pb-10">
          <img
            src={MEDIA_ASSETS.chapterSkyline}
            alt="Golden hour sunset clouds over a modern luxury architectural tower"
            fetchPriority="high"
            decoding="async"
            className="pointer-events-none absolute inset-0 w-full h-full object-cover object-center"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#17120E]/48 via-[#17120E]/20 to-[#0F0C0A]/90"
          />
          <div className="relative z-10">
            <p className="font-mono text-[10.5px] tracking-[0.16em] uppercase text-[#D4B47C] mb-3">
              EstateVerse · Pan-India Residences
            </p>
            <h1 className="font-sans font-semibold uppercase tracking-[-0.03em] leading-[0.9] text-[#FBF9F5] text-[clamp(2.65rem,11vw,4.2rem)]">
              Residential &amp;
              <br />
              <span className="text-[#F2E9DA]">Architectural</span>
            </h1>
            <p className="mt-4 text-[14px] leading-[1.6] text-[#FBF9F5]/86 max-w-[40ch]">
              Bespoke villas, sky residences, and courtyard estates across fifteen Indian cities—
              with live pricing and interactive 3D studies.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <a
                href="#hero-search"
                className="inline-flex items-center justify-center bg-[#FBF9F5] text-[#191715] px-6 py-3 text-[13px] font-medium min-h-[44px]"
              >
                Search Properties
              </a>
              <button
                type="button"
                onClick={onScheduleClick}
                className="inline-flex items-center justify-center border border-[#FBF9F5]/50 text-[#FBF9F5] px-6 py-3 text-[13px] font-medium min-h-[44px] cursor-pointer"
              >
                Schedule Visit
              </button>
            </div>
          </div>
        </div>

        {/* Mobile horizontal visual story strip */}
        <div className="ev-no-scrollbar flex gap-3 overflow-x-auto snap-x snap-mandatory px-5 pb-8 pt-2">
          {[
            {
              img: MEDIA_ASSETS.chapterGround,
              kicker: '02 · Ground',
              title: 'Every landmark begins as patient ground.',
            },
            {
              img: MEDIA_ASSETS.chapterCurve,
              kicker: '03 · Structure',
              title: 'Engineering that stays invisible.',
            },
            {
              img: MEDIA_ASSETS.chapterFacadeWindow,
              kicker: '04 · Facade',
              title: 'Delivered. Then kept for life.',
            },
            {
              img: MEDIA_ASSETS.heroLiving,
              kicker: '05 · Interior',
              title: 'Architecture shaped for quiet permanence.',
            },
          ].map((card) => (
            <div
              key={card.kicker}
              className="snap-start shrink-0 w-[82vw] aspect-[4/3] relative overflow-hidden bg-[#1D1814]"
            >
              <img
                src={card.img}
                alt={card.title}
                loading="lazy"
                decoding="async"
                className="w-full h-full object-cover object-center"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0F0C0A]/88 via-transparent to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-4">
                <p className="font-mono text-[10px] tracking-[0.14em] uppercase text-[#D4B47C]">
                  {card.kicker}
                </p>
                <p className="font-serif text-[22px] leading-tight text-[#FBF9F5] mt-0.5">
                  {card.title}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
      )}

      {/* ===================================================================
          DOCKED 5-CONTROL PAN-INDIA SEARCH PLINTH (Always cleanly accessible)
         =================================================================== */}
      <div
        id="hero-search"
        className="relative z-20 bg-[#F3EFE8] border-b border-[#E4DDD2] px-5 sm:px-8 py-8 sm:py-10"
      >
        <div className="mx-auto max-w-[1360px]">
          <form
            onSubmit={handleSubmit}
            aria-label="Pan-India property search"
            data-cursor="DOT"
            className="w-full bg-[#FBF9F5] text-[#191715] border border-[#E4DDD2] shadow-[0_18px_40px_-28px_rgba(25,23,21,0.35)] relative"
          >
            <div className="grid grid-cols-1 md:grid-cols-12 divide-y md:divide-y-0 md:divide-x divide-[#E4DDD2]">
              <div className="ev-search-cell relative md:col-span-4 px-5 py-3.5 hover:bg-[#F3EFE8]/55 transition-colors">
                <label
                  htmlFor="hero-location-input"
                  className="block text-[11px] font-medium tracking-[0.08em] text-[#5F584F] mb-1"
                >
                  Location, Locality or PIN
                </label>
                <div className="relative flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-[#8C6526] shrink-0" aria-hidden="true" />
                  <input
                    id="hero-location-input"
                    type="text"
                    value={locationInput}
                    onChange={(e) => {
                      setLocationInput(e.target.value);
                      setSelectedCity('');
                      setSelectedState('');
                    }}
                    onFocus={() => setLocFocused(true)}
                    onBlur={() => window.setTimeout(() => setLocFocused(false), 180)}
                    placeholder="City, e.g. Talwandi, Kota or 400050"
                    autoComplete="off"
                    className="w-full bg-transparent text-[14px] text-[#191715] placeholder:text-[#8A8277] focus:outline-none min-w-0"
                  />
                  {locationInput && (
                    <button
                      type="button"
                      aria-label="Clear location search"
                      onClick={() => {
                        setLocationInput('');
                        setSelectedCity('');
                        setSelectedState('');
                      }}
                      className="p-0.5 text-[#5F584F] hover:text-[#191715] cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {locFocused && (
                  <div
                    role="listbox"
                    aria-label="Location suggestions"
                    className="absolute z-40 inset-x-0 top-full mt-[1px] bg-[#FBF9F5] border border-[#E4DDD2] shadow-xl max-h-72 overflow-y-auto divide-y divide-[#E4DDD2] animate-fade-up"
                  >
                    {suggestions.length > 0 && (
                      <div className="py-1">
                        {suggestions.slice(0, 6).map((s) => (
                          <button
                            key={s.key}
                            type="button"
                            onMouseDown={() => applySuggestion(s)}
                            className="w-full px-4 py-2.5 text-left hover:bg-[#F3EFE8] transition-colors flex items-center justify-between gap-3 cursor-pointer"
                          >
                            <div className="min-w-0">
                              <p className="text-[13px] font-medium text-[#191715] truncate">
                                {s.label}
                              </p>
                              <p className="text-[11px] text-[#6E675F] truncate">{s.sublabel}</p>
                            </div>
                            <span className="text-[11px] text-[#8C6526] shrink-0 tabular-nums">
                              {s.count > 0 ? `${s.count}` : s.type}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}

                    {!locationInput.trim() && recentSearches.length > 0 && (
                      <div className="p-3 bg-[#F3EFE8]/50">
                        <p className="text-[10px] tracking-[0.08em] uppercase text-[#6E675F] mb-2 flex items-center gap-1.5">
                          <Clock className="w-3 h-3" aria-hidden="true" />
                          Recent searches
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {recentSearches.slice(0, 4).map((item) => (
                            <button
                              key={item}
                              type="button"
                              onMouseDown={() => applyQuickText(item)}
                              className="px-2.5 py-1 text-[12px] bg-[#FBF9F5] border border-[#E4DDD2] hover:border-[#8C6526] text-[#191715] transition-colors cursor-pointer"
                            >
                              {item}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {!locationInput.trim() && (
                      <div className="p-3">
                        <p className="text-[10px] tracking-[0.08em] uppercase text-[#6E675F] mb-2">
                          Popular Indian localities
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {POPULAR_SEARCHES.slice(0, 6).map((loc) => (
                            <button
                              key={loc}
                              type="button"
                              onMouseDown={() => applyQuickText(loc)}
                              className="px-2.5 py-1 text-[12px] bg-[#F3EFE8] hover:bg-[#E4DDD2] text-[#191715] transition-colors cursor-pointer"
                            >
                              {loc}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <label className="ev-search-cell md:col-span-2 flex flex-col px-4 py-3.5 cursor-pointer hover:bg-[#F3EFE8]/55 transition-colors">
                <span className="text-[11px] font-medium tracking-[0.08em] text-[#5F584F] mb-1">
                  Property Type
                </span>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  aria-label="Select property type"
                  className="bg-transparent text-[14px] text-[#191715] font-normal focus:outline-none cursor-pointer truncate"
                >
                  <option value="">All types</option>
                  {PROPERTY_TYPES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </label>

              <div
                ref={bhkDropdownRef}
                className="ev-search-cell relative md:col-span-2 px-4 py-3.5 hover:bg-[#F3EFE8]/55 transition-colors"
              >
                <span className="block text-[11px] font-medium tracking-[0.08em] text-[#5F584F] mb-1">
                  Bedrooms (BHK)
                </span>
                <button
                  type="button"
                  aria-expanded={bhkOpen}
                  aria-haspopup="listbox"
                  onClick={() => setBhkOpen((prev) => !prev)}
                  className="w-full flex items-center justify-between gap-2 text-[14px] text-[#191715] cursor-pointer text-left"
                >
                  <span className="truncate">{bhkSummary}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-[#5F584F] shrink-0 transition-transform duration-200 ${
                      bhkOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {bhkOpen && (
                  <div
                    role="listbox"
                    aria-multiselectable="true"
                    aria-label="Select BHK options"
                    className="absolute z-40 left-0 right-0 md:right-auto md:w-64 top-full mt-[1px] bg-[#FBF9F5] border border-[#E4DDD2] shadow-xl p-3 animate-fade-up"
                  >
                    <div className="grid grid-cols-2 gap-1.5">
                      {BHK_OPTIONS.map((opt) => {
                        const active = selectedBhks.includes(opt);
                        return (
                          <button
                            key={opt}
                            type="button"
                            role="option"
                            aria-selected={active}
                            onClick={() => toggleBhk(opt)}
                            className={`flex items-center justify-between px-3 py-2 text-[13px] border transition-colors cursor-pointer ${
                              active
                                ? 'bg-[#191715] text-[#FBF9F5] border-[#191715]'
                                : 'bg-[#F3EFE8]/60 text-[#191715] border-[#E4DDD2] hover:border-[#8C6526]'
                            }`}
                          >
                            <span>{opt}</span>
                            {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                    {selectedBhks.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setSelectedBhks([])}
                        className="mt-2.5 w-full text-center text-[11px] text-[#8C6526] hover:text-[#191715] underline underline-offset-4 cursor-pointer"
                      >
                        Clear BHK selection
                      </button>
                    )}
                  </div>
                )}
              </div>

              <label className="ev-search-cell md:col-span-2 flex flex-col px-4 py-3.5 cursor-pointer hover:bg-[#F3EFE8]/55 transition-colors">
                <span className="text-[11px] font-medium tracking-[0.08em] text-[#5F584F] mb-1">
                  Budget (INR)
                </span>
                <select
                  value={budgetBracket}
                  onChange={(e) => setBudgetBracket(e.target.value)}
                  aria-label="Select INR budget bracket"
                  className="bg-transparent text-[14px] text-[#191715] font-normal focus:outline-none cursor-pointer truncate"
                >
                  {BUDGET_BRACKETS.map((b) => (
                    <option key={b.id || 'any'} value={b.id}>
                      {b.label}
                    </option>
                  ))}
                </select>
              </label>

              <button
                type="submit"
                className="ev-cta-sheen md:col-span-2 flex items-center justify-center gap-2 bg-[#191715] text-[#FBF9F5] px-5 py-4 text-[13px] font-medium tracking-[0.03em] hover:bg-[#8C6526] transition-colors cursor-pointer min-h-[54px] whitespace-nowrap"
              >
                <Search className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Search Properties</span>
              </button>
            </div>
          </form>

          {realStats.count > 0 && (
            <div className="mt-5 flex flex-wrap items-center justify-between gap-4 text-[12px] text-[#5F584F]">
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
                <span className="tabular-nums">
                  <strong className="font-serif text-[19px] font-normal text-[#191715] mr-1">
                    {realStats.count}
                  </strong>
                  sample listings
                </span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  <strong className="font-serif text-[19px] font-normal text-[#191715] mr-1">
                    {realStats.cities}
                  </strong>
                  Indian cities
                </span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  from{' '}
                  <strong className="font-serif text-[19px] font-normal text-[#8C6526]">
                    {formatINRFromCr(realStats.minPriceCr)}
                  </strong>
                </span>
              </div>

              <a
                href="#study-3d"
                className="inline-flex items-center gap-1.5 text-[12px] text-[#191715] hover:text-[#8C6526] transition-colors"
              >
                <span>Inspect Interactive 3D Study</span>
                <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
