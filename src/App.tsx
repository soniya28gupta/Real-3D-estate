import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import { ArrowUpRight, Mail, MapPin, Phone } from 'lucide-react';
import type { BhkOption, Property, PropertyFilters, StreamStatus } from './types/property.ts';
import { SEED_PROPERTIES } from './data/seedProperties.ts';
import { getBudgetBoundsLakh } from './data/indianLocations.ts';
import { fetchProperties } from './services/api.ts';
import { CustomCursor } from './components/CustomCursor.tsx';
import { ScrollProgressBar } from './components/ScrollProgressBar.tsx';
import { Navbar } from './components/Navbar.tsx';
import { HeroSection } from './components/HeroSection.tsx';
import {
  AboutSection,
  PerspectivesSection,
  ServicesSection,
  WhyEstateVerseSection,
} from './components/EditorialSections.tsx';
import { PropertyCollection } from './components/PropertyCollection.tsx';
import { AmbientPrism3D } from './components/AmbientPrism3D.tsx';

const Gallery3D = lazy(() =>
  import('./components/three/Gallery3D.tsx').then((m) => ({ default: m.Gallery3D }))
);
const PropertyMapSection = lazy(() =>
  import('./components/PropertyMapSection.tsx').then((m) => ({ default: m.PropertyMapSection }))
);
const VillaStudy3D = lazy(() =>
  import('./components/VillaStudy3D.tsx').then((m) => ({ default: m.VillaStudy3D }))
);
const AffordabilitySection = lazy(() =>
  import('./components/AffordabilitySection.tsx').then((m) => ({ default: m.AffordabilitySection }))
);
const JournalSection = lazy(() =>
  import('./components/JournalSection.tsx').then((m) => ({ default: m.JournalSection }))
);
const BookingSection = lazy(() =>
  import('./components/BookingSection.tsx').then((m) => ({ default: m.BookingSection }))
);
const PropertyDetailModal = lazy(() =>
  import('./components/PropertyDetailModal.tsx').then((m) => ({ default: m.PropertyDetailModal }))
);
const CatalogAssistant = lazy(() =>
  import('./components/CatalogAssistant.tsx').then((m) => ({ default: m.CatalogAssistant }))
);
const AdminPanel = lazy(() =>
  import('./components/AdminPanel.tsx').then((m) => ({ default: m.AdminPanel }))
);

const DEFAULT_FILTERS: PropertyFilters = {
  q: '',
  state: '',
  city: '',
  category: '',
  bhks: [],
  budgetBracket: '',
  minPriceLakh: '',
  maxPriceLakh: '',
  furnishing: '',
  listingType: '',
  availability: '',
  ownerListedOnly: false,
  verifiedOnly: false,
  favouritesOnly: false,
  sort: 'relevant',
};

const FAV_KEY = 'evfav_v2';
const RECENT_KEY = 'ev_recent_searches_v1';

const GOOGLE_MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) || '';

function loadInitialFavourites(): string[] {
  try {
    const raw = localStorage.getItem(FAV_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed.filter((x): x is string => typeof x === 'string');
    }
    const legacyRaw = localStorage.getItem('evfav');
    if (legacyRaw) {
      const legacyNames = JSON.parse(legacyRaw);
      if (Array.isArray(legacyNames)) {
        return SEED_PROPERTIES.filter((p) => legacyNames.includes(p.name)).map((p) => p.id);
      }
    }
  } catch {
    // Ignore storage access failures
  }
  return [];
}

function loadRecentSearches(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.filter((x): x is string => typeof x === 'string').slice(0, 6);
      }
    }
  } catch {
    // Ignore storage access failures
  }
  return [];
}

export default function App() {
  const [properties, setProperties] = useState<Property[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [streamStatus, setStreamStatus] = useState<StreamStatus>('connecting');
  const [quotaExceeded, setQuotaExceeded] = useState(false);

  const [filters, setFilters] = useState<PropertyFilters>(DEFAULT_FILTERS);
  const [favourites, setFavourites] = useState<string[]>(loadInitialFavourites);
  const [recentSearches, setRecentSearches] = useState<string[]>(loadRecentSearches);

  const [selectedProperty, setSelectedProperty] = useState<Property | null>(null);
  const [adminOpen, setAdminOpen] = useState<boolean>(
    () => typeof window !== 'undefined' && window.location.pathname === '/admin'
  );

  const [bookingPropertyId, setBookingPropertyId] = useState<string>('general');
  const [bookingFocusTrigger, setBookingFocusTrigger] = useState<number>(0);

  // Affordability estimator state
  const [calcPrice, setCalcPrice] = useState<number>(85000000);
  const [calcDown, setCalcDown] = useState<number>(17000000);
  const [calcRate, setCalcRate] = useState<number>(8.5);
  const [calcYears, setCalcYears] = useState<number>(20);
  const [calcPropertyName, setCalcPropertyName] = useState<string | null>('The Palm Residence');

  const activeAbortRef = useRef<AbortController | null>(null);

  // Top-level listener for Google Maps Platform quota defense
  useEffect(() => {
    const onQuota = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  const loadListings = useCallback(async (isInitial = false) => {
    activeAbortRef.current?.abort();
    const controller = new AbortController();
    activeAbortRef.current = controller;

    if (isInitial) setLoading(true);
    setError(null);

    try {
      const data = await fetchProperties(controller.signal);
      setProperties(data.properties);
      setLastUpdated(data.lastUpdated);
      setError(null);
    } catch (err) {
      if ((err as Error).name === 'AbortError') return;
      const msg = err instanceof Error ? err.message : 'Unable to load property catalog.';
      setError(msg);
      setStreamStatus('offline');
      setProperties((prev) => (prev.length > 0 ? prev : SEED_PROPERTIES));
    } finally {
      if (activeAbortRef.current === controller) {
        setLoading(false);
      }
    }
  }, []);

  // Initial load + genuine Server-Sent Events stream with polling fallback
  useEffect(() => {
    loadListings(true);

    let pollTimer: number | null = null;
    let source: EventSource | null = null;

    const startPolling = () => {
      if (pollTimer !== null) return;
      setStreamStatus('polling');
      pollTimer = window.setInterval(() => {
        loadListings(false);
      }, 30000);
    };

    const stopPolling = () => {
      if (pollTimer !== null) {
        window.clearInterval(pollTimer);
        pollTimer = null;
      }
    };

    if (typeof EventSource !== 'undefined') {
      try {
        source = new EventSource('/api/properties/stream');

        source.addEventListener('connected', (event) => {
          stopPolling();
          setStreamStatus('live');
          try {
            const payload = JSON.parse((event as MessageEvent).data);
            if (payload.lastUpdated) setLastUpdated(payload.lastUpdated);
          } catch {
            // ignore malformed heartbeat
          }
        });

        source.addEventListener('properties-updated', (event) => {
          try {
            const payload = JSON.parse((event as MessageEvent).data) as {
              property: Property;
              lastUpdated: string;
            };
            if (payload.property) {
              setProperties((prev) =>
                prev.map((p) => (p.id === payload.property.id ? payload.property : p))
              );
              setSelectedProperty((prev) =>
                prev && prev.id === payload.property.id ? payload.property : prev
              );
              setLastUpdated(payload.lastUpdated);
            }
          } catch {
            loadListings(false);
          }
        });

        source.onerror = () => {
          source?.close();
          source = null;
          startPolling();
        };
      } catch {
        startPolling();
      }
    } else {
      startPolling();
    }

    return () => {
      activeAbortRef.current?.abort();
      source?.close();
      stopPolling();
    };
  }, [loadListings]);

  // Subtle GPU-composited scroll reveals obeying prefers-reduced-motion
  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const nodes = document.querySelectorAll<HTMLElement>('.ev-reveal, .ev-mask-reveal');
    if (prefersReduced || typeof IntersectionObserver === 'undefined') {
      nodes.forEach((n) => n.classList.add('is-visible'));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: '0px 0px -40px 0px' }
    );
    nodes.forEach((n) => io.observe(n));
    return () => io.disconnect();
  }, []);

  const toggleFavourite = useCallback((id: string) => {
    setFavourites((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        localStorage.setItem(FAV_KEY, JSON.stringify(next));
      } catch {
        // ignore quota errors
      }
      return next;
    });
  }, []);

  const recordSearch = useCallback((term: string) => {
    const clean = term.trim();
    if (!clean) return;
    setRecentSearches((prev) => {
      const next = [clean, ...prev.filter((item) => item.toLowerCase() !== clean.toLowerCase())].slice(
        0,
        6
      );
      try {
        localStorage.setItem(RECENT_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleScheduleGeneral = () => {
    setSelectedProperty(null);
    setBookingFocusTrigger((n) => n + 1);
    scrollToSection('booking');
  };

  const handleScheduleProperty = (property: Property) => {
    setSelectedProperty(null);
    setBookingPropertyId(property.id);
    setBookingFocusTrigger((n) => n + 1);
    scrollToSection('booking');
  };

  const handleEstimateProperty = (property: Property) => {
    const price = Math.round(property.priceCr * 1e7);
    setSelectedProperty(null);
    setCalcPrice(price);
    setCalcDown(Math.round(price * 0.2));
    setCalcPropertyName(property.name);
    scrollToSection('afford');
  };

  const handleHeroSearch = ({
    q,
    city,
    state,
    category,
    bhks,
    budgetBracket,
  }: {
    q: string;
    city: string;
    state: string;
    category: string;
    bhks: BhkOption[];
    budgetBracket: string;
  }) => {
    if (city) recordSearch(city);
    else if (q) recordSearch(q);

    setFilters((prev) => ({
      ...prev,
      q,
      city,
      state,
      category,
      bhks,
      budgetBracket,
      minPriceLakh: '',
      maxPriceLakh: '',
    }));
    scrollToSection('properties');
  };

  const handlePropertyUpdated = (updated: Property, ts: string) => {
    setProperties((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    setSelectedProperty((prev) => (prev && prev.id === updated.id ? updated : prev));
    setLastUpdated(ts);
  };

  const budgetBounds = getBudgetBoundsLakh(
    filters.budgetBracket,
    filters.minPriceLakh,
    filters.maxPriceLakh
  );

  const filteredForMap = properties.filter((p) => {
    if (filters.state && p.state.toLowerCase() !== filters.state.toLowerCase()) return false;
    if (filters.city && p.city.toLowerCase() !== filters.city.toLowerCase()) return false;
    if (filters.category && p.category !== filters.category) return false;
    if (filters.bhks.length > 0 && !filters.bhks.includes(p.bhkLabel)) return false;
    const priceLakh = p.priceCr * 100;
    if (budgetBounds.min > 0 && priceLakh < budgetBounds.min) return false;
    if (Number.isFinite(budgetBounds.max) && budgetBounds.max > 0 && priceLakh > budgetBounds.max) {
      return false;
    }
    if (filters.furnishing && p.furnishing !== filters.furnishing) return false;
    if (filters.listingType && p.listingType !== filters.listingType) return false;
    if (filters.availability && p.availability !== filters.availability) return false;
    if (filters.ownerListedOnly && !p.ownerListed) return false;
    if (filters.verifiedOnly && !p.verifiedListing) return false;
    if (filters.favouritesOnly && !favourites.includes(p.id)) return false;
    if (filters.q.trim()) {
      const tokens = filters.q.trim().toLowerCase().split(/[\s,]+/).filter(Boolean);
      const hay = `${p.name} ${p.locality} ${p.city} ${p.state} ${p.pincode} ${p.nearbyLandmarks.join(' ')} ${p.category} ${p.bhkLabel}`.toLowerCase();
      if (!tokens.every((t) => hay.includes(t))) return false;
    }
    return true;
  });

  const mapsEnabled = Boolean(GOOGLE_MAPS_API_KEY);

  const shell = (
    <div className="min-h-screen bg-[#FBF9F5] text-[#191715]">
      {quotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      <ScrollProgressBar />
      <CustomCursor />

      <Navbar
        onScheduleClick={handleScheduleGeneral}
        onOpenAdmin={() => setAdminOpen(true)}
        favouritesCount={favourites.length}
      />

      <main>
        <HeroSection
          properties={properties}
          recentSearches={recentSearches}
          onSearchSubmit={handleHeroSearch}
          onScheduleClick={handleScheduleGeneral}
          onViewProperty={(p) => setSelectedProperty(p)}
        />

        <div className="ev-reveal">
          <AboutSection properties={properties} />
        </div>

        <div className="ev-reveal">
          <PropertyCollection
            properties={properties}
            filters={filters}
            onFiltersChange={setFilters}
            onResetFilters={() => setFilters(DEFAULT_FILTERS)}
            favourites={favourites}
            onToggleFavourite={toggleFavourite}
            onViewDetails={(p) => setSelectedProperty(p)}
            onSchedule={handleScheduleProperty}
            onOpenMap={() => scrollToSection('map-discovery')}
            recentSearches={recentSearches}
            onRecordSearch={recordSearch}
            loading={loading}
            error={error}
            onRetry={() => loadListings(false)}
            lastUpdated={lastUpdated}
            streamStatus={streamStatus}
          />
        </div>

        <div className="ev-reveal">
          <ServicesSection onNavigate={scrollToSection} />
        </div>

        <Suspense fallback={<div className="min-h-[520px] bg-[#11100E]" aria-hidden="true" />}>
          <Gallery3D
            properties={properties}
            onSelectProperty={(p) => setSelectedProperty(p)}
          />
        </Suspense>

        <div className="ev-reveal">
          <Suspense fallback={<div className="min-h-[480px] bg-[#F3EFE8]" aria-hidden="true" />}>
            <PropertyMapSection
              properties={filteredForMap}
              allPropertiesCount={properties.length}
              activeCity={filters.city}
              onSelectCity={(city) => setFilters((prev) => ({ ...prev, city, state: '' }))}
              onViewDetails={(p) => setSelectedProperty(p)}
              mapsEnabled={mapsEnabled}
              quotaExceeded={quotaExceeded}
            />
          </Suspense>
        </div>

        <Suspense fallback={<div className="min-h-[560px] bg-[#11100E]" aria-hidden="true" />}>
          <VillaStudy3D />
        </Suspense>

        <div className="ev-reveal">
          <WhyEstateVerseSection />
        </div>

        <div className="ev-reveal">
          <Suspense fallback={<div className="min-h-[380px] bg-[#FBF9F5]" aria-hidden="true" />}>
            <AffordabilitySection
              priceRupees={calcPrice}
              downPaymentRupees={calcDown}
              interestRate={calcRate}
              tenureYears={calcYears}
              selectedPropertyName={calcPropertyName}
              onChange={(patch) => {
                if (patch.priceRupees !== undefined) {
                  setCalcPrice(patch.priceRupees);
                  setCalcPropertyName(null);
                }
                if (patch.downPaymentRupees !== undefined) setCalcDown(patch.downPaymentRupees);
                if (patch.interestRate !== undefined) setCalcRate(patch.interestRate);
                if (patch.tenureYears !== undefined) setCalcYears(patch.tenureYears);
              }}
            />
          </Suspense>
        </div>

        <div className="ev-reveal">
          <PerspectivesSection />
        </div>

        <div className="ev-reveal">
          <Suspense fallback={<div className="min-h-[320px] bg-[#FBF9F5]" aria-hidden="true" />}>
            <JournalSection />
          </Suspense>
        </div>

        <div className="ev-reveal">
          <Suspense fallback={<div className="min-h-[420px] bg-[#F3EFE8]" aria-hidden="true" />}>
            <BookingSection
              properties={properties}
              selectedPropertyId={bookingPropertyId}
              onSelectPropertyId={setBookingPropertyId}
              focusTrigger={bookingFocusTrigger}
            />
          </Suspense>
        </div>
      </main>

      {/* Quiet editorial footer with ambient bronze light wash */}
      <footer className="relative overflow-hidden bg-[#11100E] text-[#FBF9F5]/80">
        <div aria-hidden="true" className="ev-footer-glow pointer-events-none absolute inset-0" />
        <AmbientPrism3D
          size={180}
          tone="dark"
          className="hidden lg:block absolute top-10 right-14 z-0 opacity-50"
        />

        <div className="ev-reveal relative z-10 mx-auto max-w-[1360px] px-5 sm:px-8 py-16 flex flex-col lg:flex-row lg:items-end justify-between gap-12 border-b border-[#292520]">
          <div>
            <p className="font-serif text-[34px] leading-none text-[#FBF9F5] tracking-[0.01em]">
              EstateVerse
            </p>
            <p className="mt-4 text-[13px] text-[#FBF9F5]/65 max-w-lg leading-[1.65]">
              Pan-India real-estate discovery platform backed by a live local API and Server-Sent
              Events stream. Currently populated with sample demonstration records across 15+
              Indian cities; connect a licensed MLS or RERA data feed in{' '}
              <code className="font-mono text-[11px] text-[#FBF9F5]/85">server.ts</code> for
              verified live inventory.
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-5 text-[12px] text-[#FBF9F5]/70">
              <a
                href="#booking"
                className="group inline-flex items-center gap-1.5 hover:text-[#D4B47C] transition-colors"
              >
                <Mail className="w-3.5 h-3.5 text-[#D4B47C] transition-transform duration-200 group-hover:-translate-y-0.5" />
                <span>Concierge Desk</span>
              </a>
              <a
                href="#booking"
                className="group inline-flex items-center gap-1.5 hover:text-[#D4B47C] transition-colors tabular-nums"
              >
                <Phone className="w-3.5 h-3.5 text-[#D4B47C] transition-transform duration-200 group-hover:-translate-y-0.5" />
                <span>+91 22 4000 0140</span>
              </a>
              <a
                href="#map-discovery"
                className="group inline-flex items-center gap-1.5 hover:text-[#D4B47C] transition-colors"
              >
                <MapPin className="w-3.5 h-3.5 text-[#D4B47C] transition-transform duration-200 group-hover:-translate-y-0.5" />
                <span>Pan-India Map</span>
              </a>
            </div>
          </div>

          <nav
            aria-label="Footer navigation"
            className="flex flex-wrap gap-x-8 gap-y-3.5 text-[13px] text-[#FBF9F5]/78"
          >
            {[
              { label: 'Story', href: '#about' },
              { label: 'Residences', href: '#properties' },
              { label: 'Gallery', href: '#gallery' },
              { label: 'Map Discovery', href: '#map-discovery' },
              { label: 'Spatial Study 3D', href: '#study-3d' },
              { label: 'Affordability', href: '#afford' },
              { label: 'Private Viewing', href: '#booking' },
            ].map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="relative hover:text-[#D4B47C] transition-colors after:content-[''] after:absolute after:left-0 after:-bottom-0.5 after:h-px after:w-0 after:bg-[#D4B47C] after:transition-all after:duration-300 hover:after:w-full"
              >
                {item.label}
              </a>
            ))}
            <button
              type="button"
              onClick={() => setAdminOpen(true)}
              className="inline-flex items-center gap-1 relative hover:text-[#D4B47C] transition-colors cursor-pointer after:content-[''] after:absolute after:left-0 after:-bottom-0.5 after:h-px after:w-0 after:bg-[#D4B47C] after:transition-all after:duration-300 hover:after:w-full"
            >
              <span>Manage Portfolio</span>
              <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </nav>
        </div>

        <div className="relative z-10 mx-auto max-w-[1360px] px-5 sm:px-8 py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[12px] text-[#FBF9F5]/52">
          <p>
            © {new Date().getFullYear()} EstateVerse. Sample listings shown for demonstration.
          </p>
          <p>
            Interactive scroll-driven architecture · Live local catalog API
          </p>
        </div>
      </footer>

      {/* On-demand lazy interactive overlays */}
      {selectedProperty && (
        <Suspense fallback={null}>
          <PropertyDetailModal
            property={selectedProperty}
            allProperties={properties}
            isFavourite={favourites.includes(selectedProperty.id)}
            onToggleFavourite={toggleFavourite}
            onClose={() => setSelectedProperty(null)}
            onSchedule={handleScheduleProperty}
            onEstimate={handleEstimateProperty}
            onSelectProperty={(p) => setSelectedProperty(p)}
            mapsEnabled={mapsEnabled}
            quotaExceeded={quotaExceeded}
          />
        </Suspense>
      )}

      <Suspense fallback={null}>
        <CatalogAssistant
          properties={properties}
          onSelectProperty={(p) => setSelectedProperty(p)}
        />
      </Suspense>

      {adminOpen && (
        <Suspense fallback={null}>
          <AdminPanel
            open={adminOpen}
            onClose={() => setAdminOpen(false)}
            properties={properties}
            onPropertyUpdated={handlePropertyUpdated}
          />
        </Suspense>
      )}
    </div>
  );

  if (!mapsEnabled) {
    return shell;
  }

  return (
    <APIProvider apiKey={GOOGLE_MAPS_API_KEY} language="en" region="IN">
      {shell}
    </APIProvider>
  );
}
