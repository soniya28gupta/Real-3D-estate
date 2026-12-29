import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Building2,
  Calculator,
  Compass,
  Layers,
  MapPin,
  ShieldCheck,
  Sparkles,
  CalendarClock,
} from 'lucide-react';
import type { Property } from '../types/property.ts';
import { MEDIA_ASSETS } from '../data/seedProperties.ts';
import { formatINRFromCr } from '../data/indianLocations.ts';
import { ArchImage } from './ArchImage.tsx';
import {
  applyCardTiltAndSpotlight,
  resetCardTilt,
} from '../utils/motion.ts';
import { AmbientPrism3D } from './AmbientPrism3D.tsx';

const ServicesStage3D = lazy(() =>
  import('./three/ServicesStage3D.tsx').then((m) => ({ default: m.ServicesStage3D }))
);

gsap.registerPlugin(ScrollTrigger);

interface AboutSectionProps {
  properties: Property[];
}

export const AboutSection: React.FC<AboutSectionProps> = ({ properties }) => {
  const sectionRef = useRef<HTMLElement | null>(null);
  const photoRef = useRef<HTMLDivElement | null>(null);
  const insetRef = useRef<HTMLDivElement | null>(null);

  const stats = useMemo(() => {
    const count = properties.length;
    const cities = new Set(properties.map((p) => p.city)).size;
    const types = new Set(properties.map((p) => p.category)).size;
    const minPriceCr = count > 0 ? Math.min(...properties.map((p) => p.priceCr)) : 0;
    return { count, cities, types, minPriceCr };
  }, [properties]);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const ctx = gsap.context(() => {
      if (photoRef.current) {
        gsap.fromTo(
          photoRef.current,
          { y: 28, rotateY: -6, rotateX: 3, transformPerspective: 1100 },
          {
            y: -26,
            rotateY: 4,
            rotateX: -2,
            transformPerspective: 1100,
            ease: 'none',
            scrollTrigger: {
              trigger: section,
              start: 'top bottom',
              end: 'bottom top',
              scrub: 0.7,
            },
          }
        );
      }
      if (insetRef.current) {
        gsap.fromTo(
          insetRef.current,
          { y: 42, rotateY: 7, rotateX: -3, transformPerspective: 1000 },
          {
            y: -18,
            rotateY: -5,
            rotateX: 2,
            transformPerspective: 1000,
            ease: 'none',
            scrollTrigger: {
              trigger: section,
              start: 'top bottom',
              end: 'bottom top',
              scrub: 0.9,
            },
          }
        );
      }
    }, section);

    return () => ctx.revert();
  }, []);

  return (
    <section
      id="about"
      ref={sectionRef}
      aria-labelledby="about-heading"
      className="bg-[#F3EFE8] border-b border-[#E4DDD2] overflow-hidden"
    >
      <div className="mx-auto max-w-[1360px] px-5 sm:px-8 py-20 sm:py-28">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
          {/* Left: Story + Real Backend Counters */}
          <div className="lg:col-span-6">
            <p className="text-[12px] tracking-[0.12em] text-[#8C6526] mb-3">
              About EstateVerse · Design Philosophy
            </p>
            <h2
              id="about-heading"
              className="font-serif text-[clamp(2.1rem,3.9vw,3.4rem)] font-normal leading-[1.06] text-[#191715]"
            >
              Built from patient ground, <span className="italic text-[#5F584F]">curated for light and longevity.</span>
            </h2>
            <p className="mt-5 text-[15px] leading-[1.72] text-[#4A443C] max-w-[54ch]">
              Every residence in EstateVerse is framed through architectural clarity rather than
              marketplace noise: natural cross-ventilation, honest material palettes, locality
              context, carpet-to-built-up ratios, and interactive spatial massing studies.
            </p>
            <p className="mt-4 text-[14.5px] leading-[1.7] text-[#5F584F] max-w-[54ch]">
              Our platform runs on a live backend catalog with Server-Sent Events synchronization.
              Sample listings are transparently labeled while partner MLS and RERA feeds connect.
            </p>

            {/* Real computed metrics from live backend catalog */}
            <dl className="mt-10 pt-8 border-t border-[#D8CFC2] grid grid-cols-2 sm:grid-cols-4 gap-6">
              <div>
                <dt className="text-[11px] tracking-[0.06em] text-[#6E675F]">Sample listings</dt>
                <dd className="mt-1 font-serif text-[34px] leading-none text-[#191715] tabular-nums">
                  {stats.count}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] tracking-[0.06em] text-[#6E675F]">Indian cities</dt>
                <dd className="mt-1 font-serif text-[34px] leading-none text-[#191715] tabular-nums">
                  {stats.cities}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] tracking-[0.06em] text-[#6E675F]">Formats</dt>
                <dd className="mt-1 font-serif text-[34px] leading-none text-[#191715] tabular-nums">
                  {stats.types}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] tracking-[0.06em] text-[#6E675F]">Starting from</dt>
                <dd className="mt-1 font-serif text-[28px] leading-none text-[#8C6526] tabular-nums whitespace-nowrap">
                  {stats.minPriceCr > 0 ? formatINRFromCr(stats.minPriceCr) : '—'}
                </dd>
              </div>
            </dl>
          </div>

          {/* Right: Layered 3D parallax photography + rotating wireframe architectural prism */}
          <div className="lg:col-span-6 relative">
            <AmbientPrism3D
              size={148}
              tone="light"
              className="hidden sm:block absolute -top-10 -right-6 z-0 opacity-85"
            />
            <div
              ref={photoRef}
              className="relative z-10 aspect-[4/3] w-full overflow-hidden bg-[#E4DDD2] shadow-2xl shadow-[#191715]/12 will-change-transform"
              data-cursor="EXPLORE"
            >
              <ArchImage
                src={MEDIA_ASSETS.heroLiving}
                alt="Sunlit double-height timber living room opening onto a dusk terrace"
                loading="lazy"
                className="w-full h-full object-cover transition-transform duration-700 hover:scale-[1.04]"
              />
            </div>

            <div
              ref={insetRef}
              className="hidden sm:block relative z-20 -mt-20 ml-auto mr-6 w-[52%] aspect-[4/3] overflow-hidden border-4 border-[#F3EFE8] bg-[#E4DDD2] shadow-xl shadow-[#191715]/18 will-change-transform"
            >
              <ArchImage
                src={MEDIA_ASSETS.jaipurEstate}
                alt="Warm sandstone courtyard estate framed by arches and manicured garden"
                loading="lazy"
                className="w-full h-full object-cover transition-transform duration-700 hover:scale-[1.06]"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

interface ServicesSectionProps {
  onNavigate: (sectionId: string) => void;
}

const SERVICES = [
  {
    index: '01',
    title: 'Locality & Discovery',
    desc: 'Search across 15+ Indian cities by neighborhood, PIN code, BHK mix, furnishing stage, and INR budget.',
    actionLabel: 'Browse portfolio',
    target: 'properties',
    Icon: Compass,
  },
  {
    index: '02',
    title: '3D Massing & Orientation',
    desc: 'Examine daylight, cantilever overhang, and dusk-to-daylight elevation studies in an interactive viewport.',
    actionLabel: 'Open 3D study',
    target: 'study-3d',
    Icon: Layers,
  },
  {
    index: '03',
    title: 'INR Affordability Modeling',
    desc: 'Stress-test down payment, tenure, and interest rate splits with transparent principal-to-interest breakdowns.',
    actionLabel: 'Calculate EMI',
    target: 'afford',
    Icon: Calculator,
  },
  {
    index: '04',
    title: 'Private Viewing Desk',
    desc: 'Reserve in-person or guided virtual walk-throughs directly with regional advisory desks across India.',
    actionLabel: 'Book appointment',
    target: 'booking',
    Icon: CalendarClock,
  },
];

export const ServicesSection: React.FC<ServicesSectionProps> = ({ onNavigate }) => {
  const [activeServiceIdx, setActiveServiceIdx] = useState(0);

  return (
    <section
      id="services"
      aria-labelledby="services-heading"
      className="bg-[#FBF9F5] border-b border-[#E4DDD2]"
    >
      <div className="mx-auto max-w-[1360px] px-5 sm:px-8 py-20 sm:py-24">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
          <div className="max-w-2xl">
            <p className="text-[12px] tracking-[0.12em] text-[#8C6526] mb-3">
              Advisory Capabilities · Interactive 3D Stage
            </p>
            <h2
              id="services-heading"
              className="font-serif text-[clamp(2rem,3.6vw,3.1rem)] font-normal leading-[1.08] text-[#191715]"
            >
              From first survey to final handover
            </h2>
          </div>
          <p className="text-[14px] leading-[1.6] text-[#5F584F] max-w-md">
            Hover any capability card or sculptural 3D model below to illuminate, rotate, and glide
            the camera directly to its architectural form.
          </p>
        </div>

        {/* Shared real WebGL React Three Fiber stage synced to all 4 cards */}
        <Suspense fallback={<div className="h-[260px] mb-6 bg-[#11100E]" aria-hidden="true" />}>
          <ServicesStage3D
            activeIndex={activeServiceIdx}
            onSelectIndex={setActiveServiceIdx}
          />
        </Suspense>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {SERVICES.map(({ index, title, desc, actionLabel, target, Icon }, idx) => {
            const active = idx === activeServiceIdx;
            return (
              <button
                key={index}
                type="button"
                onClick={() => onNavigate(target)}
                onMouseEnter={() => setActiveServiceIdx(idx)}
                onFocus={() => setActiveServiceIdx(idx)}
                onMouseMove={(e) => applyCardTiltAndSpotlight(e, 5.5, 6.5)}
                onMouseLeave={resetCardTilt}
                data-cursor="OPEN"
                className={`ev-tilt-card ev-spotlight-surface group text-left border p-6 sm:p-7 flex flex-col justify-between min-h-[268px] cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#FBF9F5] border-[#8C6526]/70 shadow-[0_18px_36px_-22px_rgba(25,23,21,0.28)]'
                    : 'bg-[#F3EFE8]/65 border-[#E4DDD2] hover:bg-[#FBF9F5]'
                }`}
              >
                <div className="relative z-[2]">
                  <div className="flex items-center justify-between gap-4 mb-6">
                    <span className="font-mono text-[11px] tracking-[0.12em] text-[#8C6526]">
                      {index}.
                    </span>
                    <Icon
                      className={`w-5 h-5 transition-all duration-300 ${
                        active
                          ? 'text-[#8C6526] -translate-y-1 scale-110'
                          : 'text-[#191715] group-hover:text-[#8C6526] group-hover:-translate-y-1'
                      }`}
                      aria-hidden="true"
                    />
                  </div>
                  <h3 className="font-serif text-[25px] leading-[1.14] font-normal text-[#191715]">
                    {title}
                  </h3>
                  <p className="mt-3 text-[14px] leading-[1.6] text-[#5F584F]">{desc}</p>
                </div>

                <span className="relative z-[2] mt-6 inline-flex items-center gap-1.5 text-[13px] font-medium text-[#191715] group-hover:text-[#8C6526] transition-colors">
                  <span>{actionLabel}</span>
                  <ArrowUpRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};

interface ArchitecturalGallerySectionProps {
  properties: Property[];
  onSelectProperty: (property: Property) => void;
}

const GALLERY_PLATES = [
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

export const ArchitecturalGallerySection: React.FC<ArchitecturalGallerySectionProps> = ({
  properties,
  onSelectProperty,
}) => {
  const railRef = useRef<HTMLDivElement | null>(null);

  const scrollRail = (dir: -1 | 1) => {
    const rail = railRef.current;
    if (!rail) return;
    rail.scrollBy({ left: dir * Math.round(rail.clientWidth * 0.72), behavior: 'smooth' });
  };

  const handlePlateClick = (plate: (typeof GALLERY_PLATES)[number]) => {
    const match =
      properties.find((p) => p.images.includes(plate.src)) ||
      properties.find((p) => p.city.toLowerCase() === plate.matchCity.toLowerCase()) ||
      properties[0];
    if (match) onSelectProperty(match);
  };

  return (
    <section
      id="gallery"
      aria-labelledby="gallery-heading"
      className="bg-[#11100E] text-[#FBF9F5] border-b border-[#292520] overflow-hidden"
    >
      <div className="mx-auto max-w-[1360px] px-5 sm:px-8 pt-20 sm:pt-24 pb-10 flex flex-col sm:flex-row sm:items-end justify-between gap-6">
        <div className="max-w-2xl">
          <p className="text-[12px] tracking-[0.12em] text-[#D4B47C] mb-3">
            Architectural Studies · Visual Folio
          </p>
          <h2
            id="gallery-heading"
            className="font-serif text-[clamp(2rem,3.6vw,3.2rem)] font-normal leading-[1.06] text-[#FBF9F5]"
          >
            Light, stone, and quiet thresholds
          </h2>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => scrollRail(-1)}
            aria-label="Scroll gallery left"
            className="w-11 h-11 inline-flex items-center justify-center border border-[#FBF9F5]/25 hover:border-[#D4B47C] hover:bg-[#D4B47C] hover:text-[#191715] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => scrollRail(1)}
            aria-label="Scroll gallery right"
            className="w-11 h-11 inline-flex items-center justify-center border border-[#FBF9F5]/25 hover:border-[#D4B47C] hover:bg-[#D4B47C] hover:text-[#191715] transition-colors cursor-pointer"
          >
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Horizontal cinematic scroll gallery */}
      <div
        ref={railRef}
        className="ev-no-scrollbar flex gap-6 overflow-x-auto snap-x snap-mandatory px-5 sm:px-8 lg:px-[max(2rem,calc((100vw-1360px)/2+2rem))] pb-20 sm:pb-24"
      >
        {GALLERY_PLATES.map((plate, idx) => (
          <button
            key={plate.key}
            type="button"
            data-cursor="OPEN"
            onClick={() => handlePlateClick(plate)}
            className="group relative snap-start shrink-0 w-[84vw] sm:w-[460px] lg:w-[520px] aspect-[4/3] overflow-hidden bg-[#1D1A16] text-left cursor-pointer"
          >
            <ArchImage
              src={plate.src}
              alt={`${plate.title} — ${plate.location}`}
              loading="lazy"
              className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.08]"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-[#11100E]/90 via-[#11100E]/20 to-transparent opacity-80 transition-opacity duration-500 group-hover:opacity-95"
            />

            <div className="absolute inset-x-0 bottom-0 p-6 flex items-end justify-between gap-4">
              <div>
                <p className="font-mono text-[10px] tracking-[0.14em] uppercase text-[#D4B47C]">
                  0{idx + 1} · {plate.location}
                </p>
                <h3 className="mt-1 font-serif text-[28px] leading-[1.08] text-[#FBF9F5] transition-transform duration-300 group-hover:-translate-y-0.5">
                  {plate.title}
                </h3>
                <p className="mt-1 text-[12px] text-[#FBF9F5]/72">{plate.note}</p>
              </div>
              <span className="w-10 h-10 shrink-0 inline-flex items-center justify-center border border-[#FBF9F5]/35 text-[#FBF9F5] transition-all duration-300 group-hover:bg-[#D4B47C] group-hover:border-[#D4B47C] group-hover:text-[#191715]">
                <ArrowUpRight className="w-4 h-4" />
              </span>
            </div>
          </button>
        ))}
      </div>
    </section>
  );
};

export const WhyEstateVerseSection: React.FC = () => {
  const pillars = [
    {
      title: 'Live Synced Backend',
      desc: 'Listings update across sessions via Server-Sent Events with graceful polling fallback when disconnected.',
      Icon: Sparkles,
    },
    {
      title: 'Honest Provenance',
      desc: 'Every sample property is explicitly flagged as demonstration data with approximate pins until verified feeds attach.',
      Icon: ShieldCheck,
    },
    {
      title: 'Pan-India Precision',
      desc: 'Filter seamlessly by state, city, locality, PIN code, carpet area, furnishing status, and multi-BHK layouts.',
      Icon: MapPin,
    },
    {
      title: 'Architectural Clarity',
      desc: 'Pair high-resolution elevations with interactive floor diagrams and real-time 3D solar massing studies.',
      Icon: Building2,
    },
  ];

  return (
    <section
      id="why-us"
      aria-labelledby="why-heading"
      className="relative overflow-hidden bg-[#F3EFE8] border-b border-[#E4DDD2]"
    >
      <AmbientPrism3D
        size={130}
        tone="light"
        className="hidden lg:block absolute top-12 right-12 z-0 opacity-65"
      />
      <div className="relative z-10 mx-auto max-w-[1360px] px-5 sm:px-8 py-20 sm:py-24">
        <div className="max-w-2xl mb-12">
          <p className="text-[12px] tracking-[0.12em] text-[#8C6526] mb-3">
            Why EstateVerse
          </p>
          <h2
            id="why-heading"
            className="font-serif text-[clamp(2rem,3.6vw,3.1rem)] font-normal leading-[1.08] text-[#191715]"
          >
            Engineering that stays invisible
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {pillars.map(({ title, desc, Icon }) => (
            <div
              key={title}
              onMouseMove={(e) => applyCardTiltAndSpotlight(e, 5.5, 6.5)}
              onMouseLeave={resetCardTilt}
              className="ev-tilt-card ev-spotlight-surface group border border-[#E4DDD2] bg-[#FBF9F5] p-7 sm:p-8 flex flex-col justify-between transition-colors hover:bg-[#F8F5EF]"
            >
              <div className="relative z-[2]">
                <Icon
                  className="w-5 h-5 text-[#8C6526] transition-transform duration-300 group-hover:-translate-y-1 group-hover:scale-110"
                  aria-hidden="true"
                />
                <h3 className="mt-5 font-serif text-[24px] leading-[1.15] text-[#191715]">
                  {title}
                </h3>
                <p className="mt-3 text-[14px] leading-[1.62] text-[#5F584F]">{desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

const PERSPECTIVES = [
  {
    quote:
      'Viewing the cantilevered slab in daylight and dusk before flying to Goa immediately ruled out two competing plots with harsh western glare.',
    attribution: 'Design Brief Note · Coastal Villa Buyer Persona',
    context: 'Illustrative perspective — Goa / Alibaug search',
  },
  {
    quote:
      'Having locality names, PIN codes, and carpet-area breakdowns next to the live INR EMI split replaces three separate spreadsheets during shortlisting.',
    attribution: 'Family Office Advisory Scenario · Residential Acquisition',
    context: 'Illustrative perspective — Mumbai / Bengaluru search',
  },
  {
    quote:
      'Quiet typography, honest sample labeling, and map pins synchronized to every filter make it effortless to brief architects on site context.',
    attribution: 'Studio Partner Workflow · Site Review Scenario',
    context: 'Illustrative perspective — Jaipur / Udaipur search',
  },
];

export const PerspectivesSection: React.FC = () => {
  const [index, setIndex] = useState(0);
  const current = PERSPECTIVES[index];

  const step = (dir: -1 | 1) => {
    setIndex((prev) => (prev + dir + PERSPECTIVES.length) % PERSPECTIVES.length);
  };

  return (
    <section
      id="perspectives"
      aria-labelledby="perspectives-heading"
      className="relative overflow-hidden bg-[#191715] text-[#FBF9F5] border-b border-[#2D2823]"
    >
      <AmbientPrism3D
        size={190}
        tone="dark"
        className="hidden md:block absolute top-1/2 -translate-y-1/2 right-12 z-0 opacity-60"
      />
      <div
        className="relative z-10 mx-auto max-w-[1160px] px-5 sm:px-8 py-20 sm:py-24"
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft') step(-1);
          if (e.key === 'ArrowRight') step(1);
        }}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-8 border-b border-[#2D2823]">
          <div>
            <p className="text-[12px] tracking-[0.12em] text-[#D4B47C]">
              Buyer &amp; Studio Perspectives
            </p>
            <h2 id="perspectives-heading" className="sr-only">
              Illustrative buyer and architect perspectives
            </h2>
          </div>
          <p className="text-[11px] text-[#FBF9F5]/55">
            Illustrative workflow scenarios (not verified client reviews)
          </p>
        </div>

        <div className="pt-10 sm:pt-12 min-h-[210px] flex flex-col justify-between">
          <blockquote
            key={index}
            className="ev-quote-flip3d font-serif italic text-[clamp(1.65rem,3vw,2.55rem)] leading-[1.28] text-[#FBF9F5] max-w-[34ch]"
          >
            &ldquo;{current.quote}&rdquo;
          </blockquote>

          <div className="mt-10 flex flex-col sm:flex-row sm:items-end justify-between gap-6">
            <div>
              <p className="text-[14px] font-medium text-[#D4B47C]">{current.attribution}</p>
              <p className="mt-1 text-[12px] text-[#FBF9F5]/58">{current.context}</p>
            </div>

            <div className="flex items-center gap-4">
              <div className="flex items-center gap-1.5" aria-label="Slide indicators">
                {PERSPECTIVES.map((item, idx) => (
                  <button
                    key={item.attribution}
                    type="button"
                    aria-label={`Show perspective ${idx + 1}`}
                    onClick={() => setIndex(idx)}
                    className={`h-[2px] transition-all duration-300 cursor-pointer ${
                      idx === index ? 'w-10 bg-[#D4B47C]' : 'w-4 bg-[#FBF9F5]/25 hover:bg-[#FBF9F5]/55'
                    }`}
                  />
                ))}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => step(-1)}
                  aria-label="Previous perspective"
                  className="w-10 h-10 inline-flex items-center justify-center border border-[#FBF9F5]/25 hover:border-[#D4B47C] hover:bg-[#D4B47C] hover:text-[#191715] transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => step(1)}
                  aria-label="Next perspective"
                  className="w-10 h-10 inline-flex items-center justify-center border border-[#FBF9F5]/25 hover:border-[#D4B47C] hover:bg-[#D4B47C] hover:text-[#191715] transition-colors cursor-pointer"
                >
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
