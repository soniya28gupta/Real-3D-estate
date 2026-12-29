import React, { useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  Clock,
  Map as MapIcon,
  RefreshCw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import type {
  BhkOption,
  LocationSuggestion,
  Property,
  PropertyFilters,
  StreamStatus,
} from '../types/property.ts';
import {
  BHK_OPTIONS,
  BUDGET_BRACKETS,
  FURNISHING_OPTIONS,
  INDIAN_CITIES,
  LISTING_TYPES,
  POPULAR_SEARCHES,
  PROPERTY_TYPES,
  getBudgetBoundsLakh,
} from '../data/indianLocations.ts';
import { fetchLocationSuggestions, formatRelativeTime } from '../services/api.ts';
import { PropertyCard } from './PropertyCard.tsx';

gsap.registerPlugin(ScrollTrigger);

interface PropertyCollectionProps {
  properties: Property[];
  filters: PropertyFilters;
  onFiltersChange: (next: PropertyFilters) => void;
  onResetFilters: () => void;
  favourites: string[];
  onToggleFavourite: (id: string) => void;
  onViewDetails: (property: Property) => void;
  onSchedule: (property: Property) => void;
  onOpenMap: () => void;
  recentSearches: string[];
  onRecordSearch: (term: string) => void;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  lastUpdated: string | null;
  streamStatus: StreamStatus;
}

const AVAILABILITY_TABS: Array<{ value: string; label: string }> = [
  { value: '', label: 'All Status' },
  { value: 'Available', label: 'Available' },
  { value: 'Reserved', label: 'Reserved' },
  { value: 'Sold', label: 'Sold' },
];

const STREAM_LABEL: Record<StreamStatus, string> = {
  live: 'Live updates connected',
  polling: 'Auto-refresh polling active',
  connecting: 'Connecting to feed',
  offline: 'Offline snapshot',
};

const REQUESTED_CITY_CHIPS = [
  'Mumbai',
  'Delhi',
  'Noida',
  'Gurugram',
  'Bengaluru',
  'Hyderabad',
  'Pune',
  'Jaipur',
  'Kota',
  'Ahmedabad',
  'Chennai',
  'Kolkata',
  'Lucknow',
  'Indore',
  'Chandigarh',
];

export const PropertyCollection: React.FC<PropertyCollectionProps> = ({
  properties,
  filters,
  onFiltersChange,
  onResetFilters,
  favourites,
  onToggleFavourite,
  onViewDetails,
  onSchedule,
  onOpenMap,
  recentSearches,
  onRecordSearch,
  loading,
  error,
  onRetry,
  lastUpdated,
  streamStatus,
}) => {
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);
  const [suggestions, setSuggestions] = useState<LocationSuggestion[]>([]);
  const [visibleCount, setVisibleCount] = useState(6);
  const gridRef = useRef<HTMLDivElement | null>(null);

  // Reset pagination whenever filters change
  useEffect(() => {
    setVisibleCount(6);
  }, [
    filters.q,
    filters.state,
    filters.city,
    filters.category,
    filters.bhks,
    filters.budgetBracket,
    filters.minPriceLakh,
    filters.maxPriceLakh,
    filters.furnishing,
    filters.listingType,
    filters.availability,
    filters.ownerListedOnly,
    filters.favouritesOnly,
    filters.sort,
  ]);

  // Debounced backend location autocomplete
  useEffect(() => {
    if (!searchFocused) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      fetchLocationSuggestions(filters.q.trim(), controller.signal)
        .then((items) => setSuggestions(items))
        .catch(() => {
          if (!controller.signal.aborted) setSuggestions([]);
        });
    }, 180);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [filters.q, searchFocused]);

  const states = useMemo(() => {
    const all = new Set<string>(INDIAN_CITIES.map((c) => c.state));
    properties.forEach((p) => all.add(p.state));
    return Array.from(all).sort();
  }, [properties]);

  const cities = useMemo(() => {
    const all = new Set<string>(INDIAN_CITIES.map((c) => c.city));
    properties.forEach((p) => all.add(p.city));
    return Array.from(all).sort();
  }, [properties]);

  const filteredProperties = useMemo(() => {
    const q = filters.q.trim().toLowerCase();
    const tokens = q ? q.split(/[\s,]+/).filter(Boolean) : [];
    const { min: minLakh, max: maxLakh } = getBudgetBoundsLakh(
      filters.budgetBracket,
      filters.minPriceLakh,
      filters.maxPriceLakh
    );

    const list = properties.filter((p) => {
      if (tokens.length > 0) {
        const hay = `${p.name} ${p.locality} ${p.city} ${p.state} ${p.country} ${p.pincode} ${p.nearbyLandmarks.join(' ')} ${p.category} ${p.bhkLabel} ${p.architectNote}`.toLowerCase();
        if (!tokens.every((t) => hay.includes(t))) return false;
      }
      if (filters.state && p.state.toLowerCase() !== filters.state.toLowerCase()) return false;
      if (filters.city && p.city.toLowerCase() !== filters.city.toLowerCase()) return false;
      if (filters.category && p.category !== filters.category) return false;
      if (filters.bhks.length > 0 && !filters.bhks.includes(p.bhkLabel)) return false;

      const priceLakh = p.priceCr * 100;
      if (minLakh > 0 && priceLakh < minLakh) return false;
      if (Number.isFinite(maxLakh) && maxLakh > 0 && priceLakh > maxLakh) return false;

      if (filters.furnishing && p.furnishing !== filters.furnishing) return false;
      if (filters.listingType && p.listingType !== filters.listingType) return false;
      if (filters.availability && p.availability !== filters.availability) return false;
      if (filters.ownerListedOnly && !p.ownerListed) return false;
      if (filters.verifiedOnly && !p.verifiedListing) return false;
      if (filters.favouritesOnly && !favourites.includes(p.id)) return false;
      return true;
    });

    const sorted = [...list];
    if (filters.sort === 'price-asc') sorted.sort((a, b) => a.priceCr - b.priceCr);
    else if (filters.sort === 'price-desc') sorted.sort((a, b) => b.priceCr - a.priceCr);
    else if (filters.sort === 'area-desc') sorted.sort((a, b) => b.areaSqFt - a.areaSqFt);
    else if (filters.sort === 'newest') {
      sorted.sort((a, b) => new Date(b.listedAt).getTime() - new Date(a.listedAt).getTime());
    } else if (filters.sort === 'updated-desc') {
      sorted.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
    }
    return sorted;
  }, [properties, filters, favourites]);

  const hasActiveFilters = Boolean(
    filters.q ||
      filters.state ||
      filters.city ||
      filters.category ||
      filters.bhks.length > 0 ||
      filters.budgetBracket ||
      filters.minPriceLakh ||
      filters.maxPriceLakh ||
      filters.furnishing ||
      filters.listingType ||
      filters.availability ||
      filters.ownerListedOnly ||
      filters.verifiedOnly ||
      filters.favouritesOnly
  );

  const update = <K extends keyof PropertyFilters>(key: K, value: PropertyFilters[K]) => {
    onFiltersChange({ ...filters, [key]: value });
  };

  const toggleBhk = (option: BhkOption) => {
    const next = filters.bhks.includes(option)
      ? filters.bhks.filter((b) => b !== option)
      : [...filters.bhks, option];
    update('bhks', next);
  };

  const applySuggestion = (s: LocationSuggestion) => {
    onRecordSearch(s.label);
    if (s.type === 'city') {
      onFiltersChange({ ...filters, q: '', city: s.queryValue, state: '' });
    } else if (s.type === 'state') {
      onFiltersChange({ ...filters, q: '', state: s.queryValue, city: '' });
    } else {
      onFiltersChange({ ...filters, q: s.queryValue, city: '', state: '' });
    }
    setSearchFocused(false);
  };

  const paginated = filteredProperties.slice(0, visibleCount);
  const remaining = Math.max(0, filteredProperties.length - paginated.length);

  // Subtle staggered scroll entrance for property cards
  useEffect(() => {
    const grid = gridRef.current;
    if (!grid || paginated.length === 0) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const ctx = gsap.context(() => {
      const cards = gsap.utils.toArray<HTMLElement>('.ev-property-card', grid);
      if (cards.length === 0) return;
      gsap.fromTo(
        cards,
        {
          y: 34,
          opacity: 0,
          rotateX: 12,
          transformPerspective: 1000,
          transformOrigin: '50% 100%',
        },
        {
          y: 0,
          opacity: 1,
          rotateX: 0,
          transformPerspective: 1000,
          duration: 0.72,
          stagger: 0.065,
          ease: 'power3.out',
          clearProps: 'opacity,transform',
          scrollTrigger: {
            trigger: grid,
            start: 'top 88%',
            once: true,
          },
        }
      );
    }, grid);

    return () => ctx.revert();
  }, [paginated.length, filters.city, filters.state, filters.category, filters.availability, filters.sort]);

  return (
    <section
      id="properties"
      aria-labelledby="properties-heading"
      className="bg-[#FBF9F5] border-b border-[#E4DDD2]"
    >
      <div className="mx-auto max-w-[1360px] px-5 sm:px-8 py-20 sm:py-24">
        {/* Editorial section header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-[#E4DDD2]">
          <div className="max-w-2xl">
            <p className="text-[12px] tracking-[0.1em] text-[#8C6526] mb-3">
              Pan-India Portfolio · Sample Data Feed
            </p>
            <h2
              id="properties-heading"
              className="font-serif text-[clamp(2rem,3.6vw,3.1rem)] font-normal leading-[1.08] text-[#191715]"
            >
              Browse Residences Across India
            </h2>
            <p className="mt-3 text-[15px] leading-[1.6] text-[#5F584F]">
              Connected to our live backend API with automatic Server-Sent Events updates. Sample
              listings remain labeled until connected to a verified RERA or partner MLS feed.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[12px] text-[#5F584F] shrink-0">
            <span>{STREAM_LABEL[streamStatus]}</span>
            {lastUpdated && (
              <>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">Updated {formatRelativeTime(lastUpdated)}</span>
              </>
            )}
            <button
              type="button"
              onClick={onRetry}
              aria-label="Refresh property listings"
              className="inline-flex items-center gap-1.5 text-[#191715] hover:text-[#8C6526] transition-colors cursor-pointer min-h-[36px]"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* City quick-discovery strip covering all 15 requested Indian cities */}
        <div
          aria-label="Browse by Indian city"
          className="mt-6 flex items-center gap-1.5 overflow-x-auto pb-2"
        >
          <button
            type="button"
            onClick={() => onFiltersChange({ ...filters, city: '', state: '' })}
            className={`px-3.5 py-1.5 text-[12px] font-medium whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
              !filters.city && !filters.state
                ? 'bg-[#191715] text-[#FBF9F5] border-[#191715]'
                : 'bg-[#F3EFE8]/70 text-[#4A443C] border-[#E4DDD2] hover:border-[#8C6526]'
            }`}
          >
            All Cities
          </button>
          {REQUESTED_CITY_CHIPS.map((city) => {
            const active = filters.city.toLowerCase() === city.toLowerCase();
            return (
              <button
                key={city}
                type="button"
                onClick={() =>
                  onFiltersChange({
                    ...filters,
                    city: active ? '' : city,
                    state: '',
                  })
                }
                className={`px-3.5 py-1.5 text-[12px] font-medium whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#191715] text-[#FBF9F5] border-[#191715]'
                    : 'bg-[#FBF9F5] text-[#4A443C] border-[#E4DDD2] hover:border-[#8C6526] hover:text-[#191715]'
                }`}
              >
                {city}
              </button>
            );
          })}
        </div>

        {/* Availability tabs, Map toggle & sorting toolbar */}
        <div className="mt-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div
            role="tablist"
            aria-label="Filter by availability"
            className="flex flex-wrap items-center gap-1 border-b border-[#E4DDD2] md:border-b-0"
          >
            {AVAILABILITY_TABS.map((tab) => {
              const active = filters.availability === tab.value;
              return (
                <button
                  key={tab.label}
                  role="tab"
                  aria-selected={active}
                  type="button"
                  onClick={() => update('availability', tab.value)}
                  className={`px-3.5 py-2 text-[13px] font-medium transition-colors cursor-pointer min-h-[40px] border-b-2 whitespace-nowrap ${
                    active
                      ? 'border-[#191715] text-[#191715]'
                      : 'border-transparent text-[#5F584F] hover:text-[#191715]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => update('favouritesOnly', !filters.favouritesOnly)}
              aria-pressed={filters.favouritesOnly}
              className={`ml-1 px-3.5 py-2 text-[13px] font-medium transition-colors cursor-pointer min-h-[40px] border-b-2 whitespace-nowrap ${
                filters.favouritesOnly
                  ? 'border-[#8C6526] text-[#8C6526]'
                  : 'border-transparent text-[#5F584F] hover:text-[#191715]'
              }`}
            >
              Saved ({favourites.length})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onOpenMap}
              className="inline-flex items-center gap-1.5 border border-[#191715] bg-[#FBF9F5] px-4 py-2 text-[13px] font-medium text-[#191715] hover:bg-[#191715] hover:text-[#FBF9F5] transition-colors min-h-[40px] cursor-pointer whitespace-nowrap"
            >
              <MapIcon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Map View</span>
            </button>

            <button
              type="button"
              onClick={() => setShowAdvanced((prev) => !prev)}
              aria-expanded={showAdvanced}
              className="md:hidden inline-flex items-center gap-2 border border-[#E4DDD2] bg-[#F3EFE8] px-4 py-2 text-[13px] font-medium text-[#191715] min-h-[40px] cursor-pointer"
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span>{showAdvanced ? 'Hide Filters' : 'Filters'}</span>
            </button>

            <label className="flex items-center gap-2 text-[13px] text-[#5F584F]">
              <span className="whitespace-nowrap">Sort</span>
              <select
                value={filters.sort}
                onChange={(e) => update('sort', e.target.value as PropertyFilters['sort'])}
                className="border border-[#E4DDD2] bg-[#FBF9F5] px-3 py-2 text-[13px] text-[#191715] min-h-[40px] cursor-pointer"
              >
                <option value="relevant">Relevance</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
                <option value="newest">Newest listed</option>
                <option value="updated-desc">Recently updated</option>
                <option value="area-desc">Largest area</option>
              </select>
            </label>
          </div>
        </div>

        {/* Full filter panel */}
        <div
          className={`mt-5 p-5 bg-[#F3EFE8] border border-[#E4DDD2] space-y-4 ${
            showAdvanced ? 'block' : 'hidden md:block'
          }`}
        >
          {/* Row 1: Search, State, City, Property Type, Budget Bracket */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-4">
            <div className="relative sm:col-span-2 lg:col-span-4">
              <label className="block text-[11px] font-medium tracking-[0.06em] text-[#5F584F] mb-1.5">
                Location, Locality, Sector, Landmark or PIN
              </label>
              <div className="relative">
                <Search
                  className="w-4 h-4 text-[#5F584F] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={filters.q}
                  onChange={(e) => update('q', e.target.value)}
                  onFocus={() => setSearchFocused(true)}
                  onBlur={() => window.setTimeout(() => setSearchFocused(false), 180)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && filters.q.trim()) {
                      onRecordSearch(filters.q.trim());
                      setSearchFocused(false);
                    }
                  }}
                  placeholder="e.g. Talwandi Kota, Whitefield, 400050"
                  aria-label="Search by locality, city, state, landmark, or PIN code"
                  className="w-full bg-[#FBF9F5] border border-[#E4DDD2] pl-9 pr-8 py-2.5 text-[14px] text-[#191715] placeholder:text-[#8A8277] min-h-[42px]"
                />
                {filters.q && (
                  <button
                    type="button"
                    aria-label="Clear search query"
                    onClick={() => update('q', '')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[#5F584F] hover:text-[#191715] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {searchFocused && (suggestions.length > 0 || !filters.q.trim()) && (
                <div
                  role="listbox"
                  aria-label="Search suggestions"
                  className="absolute z-20 inset-x-0 top-full mt-1 bg-[#FBF9F5] border border-[#E4DDD2] shadow-lg divide-y divide-[#E4DDD2] max-h-64 overflow-y-auto"
                >
                  {suggestions.slice(0, 6).map((s) => (
                    <button
                      key={s.key}
                      type="button"
                      onMouseDown={() => applySuggestion(s)}
                      className="w-full flex items-center justify-between px-3.5 py-2.5 text-left text-[13px] hover:bg-[#F3EFE8] transition-colors cursor-pointer"
                    >
                      <span className="font-medium text-[#191715] truncate">{s.label}</span>
                      <span className="text-[11px] text-[#6E675F] shrink-0 ml-2">{s.sublabel}</span>
                    </button>
                  ))}

                  {!filters.q.trim() && recentSearches.length > 0 && (
                    <div className="p-3 bg-[#F3EFE8]/45">
                      <p className="text-[10px] tracking-[0.08em] uppercase text-[#6E675F] mb-1.5 flex items-center gap-1">
                        <Clock className="w-3 h-3" /> Recent
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {recentSearches.slice(0, 4).map((term) => (
                          <button
                            key={term}
                            type="button"
                            onMouseDown={() => {
                              update('q', term);
                              setSearchFocused(false);
                            }}
                            className="px-2 py-1 text-[11px] bg-[#FBF9F5] border border-[#E4DDD2] hover:border-[#8C6526] cursor-pointer"
                          >
                            {term}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            <label className="block lg:col-span-2">
              <span className="block text-[11px] font-medium tracking-[0.06em] text-[#5F584F] mb-1.5">
                State
              </span>
              <select
                value={filters.state}
                onChange={(e) => onFiltersChange({ ...filters, state: e.target.value, city: '' })}
                className="w-full bg-[#FBF9F5] border border-[#E4DDD2] px-3 py-2.5 text-[14px] text-[#191715] min-h-[42px] cursor-pointer"
              >
                <option value="">All states</option>
                {states.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </label>

            <label className="block lg:col-span-2">
              <span className="block text-[11px] font-medium tracking-[0.06em] text-[#5F584F] mb-1.5">
                City
              </span>
              <select
                value={filters.city}
                onChange={(e) => update('city', e.target.value)}
                className="w-full bg-[#FBF9F5] border border-[#E4DDD2] px-3 py-2.5 text-[14px] text-[#191715] min-h-[42px] cursor-pointer"
              >
                <option value="">All cities</option>
                {cities.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>

            <label className="block lg:col-span-2">
              <span className="block text-[11px] font-medium tracking-[0.06em] text-[#5F584F] mb-1.5">
                Property type
              </span>
              <select
                value={filters.category}
                onChange={(e) => update('category', e.target.value)}
                className="w-full bg-[#FBF9F5] border border-[#E4DDD2] px-3 py-2.5 text-[14px] text-[#191715] min-h-[42px] cursor-pointer"
              >
                <option value="">All types</option>
                {PROPERTY_TYPES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </label>

            <label className="block lg:col-span-2">
              <span className="block text-[11px] font-medium tracking-[0.06em] text-[#5F584F] mb-1.5">
                Budget bracket
              </span>
              <select
                value={filters.budgetBracket}
                onChange={(e) =>
                  onFiltersChange({
                    ...filters,
                    budgetBracket: e.target.value,
                    minPriceLakh: '',
                    maxPriceLakh: '',
                  })
                }
                className="w-full bg-[#FBF9F5] border border-[#E4DDD2] px-3 py-2.5 text-[14px] text-[#191715] min-h-[42px] cursor-pointer"
              >
                {BUDGET_BRACKETS.map((b) => (
                  <option key={b.id || 'any'} value={b.id}>
                    {b.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Row 2: Prominent multi-select BHK chips */}
          <div className="pt-3 border-t border-[#E4DDD2] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-medium tracking-[0.06em] text-[#5F584F] mr-1">
                BHK
              </span>
              {BHK_OPTIONS.map((opt) => {
                const active = filters.bhks.includes(opt);
                return (
                  <button
                    key={opt}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleBhk(opt)}
                    className={`px-3.5 py-1.5 text-[12px] font-medium border transition-colors cursor-pointer min-h-[34px] ${
                      active
                        ? 'bg-[#191715] text-[#FBF9F5] border-[#191715]'
                        : 'bg-[#FBF9F5] text-[#191715] border-[#D8CFC2] hover:border-[#8C6526]'
                    }`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-3 text-[13px]">
              <label className="flex items-center gap-2 text-[#5F584F]">
                <span className="text-[11px] tracking-[0.04em]">Furnishing</span>
                <select
                  value={filters.furnishing}
                  onChange={(e) => update('furnishing', e.target.value)}
                  className="bg-[#FBF9F5] border border-[#E4DDD2] px-2.5 py-1.5 text-[13px] text-[#191715] min-h-[36px] cursor-pointer"
                >
                  <option value="">Any</option>
                  {FURNISHING_OPTIONS.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex items-center gap-2 text-[#5F584F]">
                <span className="text-[11px] tracking-[0.04em]">Stage</span>
                <select
                  value={filters.listingType}
                  onChange={(e) => update('listingType', e.target.value)}
                  className="bg-[#FBF9F5] border border-[#E4DDD2] px-2.5 py-1.5 text-[13px] text-[#191715] min-h-[36px] cursor-pointer"
                >
                  <option value="">Any</option>
                  {LISTING_TYPES.map((lt) => (
                    <option key={lt} value={lt}>
                      {lt}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          {/* Row 3: Custom Lakh budget, Owner Listed toggle, Result count & Clear */}
          <div className="pt-3 border-t border-[#E4DDD2] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-4 text-[13px] text-[#5F584F]">
              <label className="flex items-center gap-2">
                <span>Min ₹ Lakh</span>
                <input
                  type="number"
                  min={0}
                  max={50000}
                  step={5}
                  value={filters.minPriceLakh}
                  onChange={(e) => update('minPriceLakh', e.target.value)}
                  placeholder="0"
                  className="w-24 bg-[#FBF9F5] border border-[#E4DDD2] px-2.5 py-1.5 text-[13px] text-[#191715] tabular-nums min-h-[36px]"
                />
              </label>
              <label className="flex items-center gap-2">
                <span>Max ₹ Lakh</span>
                <input
                  type="number"
                  min={0}
                  max={50000}
                  step={10}
                  value={filters.maxPriceLakh}
                  onChange={(e) => update('maxPriceLakh', e.target.value)}
                  placeholder="Any"
                  className="w-24 bg-[#FBF9F5] border border-[#E4DDD2] px-2.5 py-1.5 text-[13px] text-[#191715] tabular-nums min-h-[36px]"
                />
              </label>

              <label className="inline-flex items-center gap-2 cursor-pointer text-[#191715]">
                <input
                  type="checkbox"
                  checked={filters.ownerListedOnly}
                  onChange={(e) => update('ownerListedOnly', e.target.checked)}
                  className="accent-[#8C6526] w-4 h-4 cursor-pointer"
                />
                <span>Owner Listed</span>
              </label>

              <label
                className="inline-flex items-center gap-2 cursor-pointer text-[#5F584F]"
                title="Sample demonstration listings are marked unverified until linked to a live partner feed."
              >
                <input
                  type="checkbox"
                  checked={filters.verifiedOnly}
                  onChange={(e) => update('verifiedOnly', e.target.checked)}
                  className="accent-[#8C6526] w-4 h-4 cursor-pointer"
                />
                <span>Verified Feed Only</span>
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between lg:justify-end gap-4 text-[13px]">
              <span className="text-[#5F584F] tabular-nums">
                Showing{' '}
                <strong className="font-medium text-[#191715]">{filteredProperties.length}</strong>{' '}
                of {properties.length} listings
              </span>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={onResetFilters}
                  className="text-[#8C6526] font-medium hover:text-[#191715] transition-colors cursor-pointer underline underline-offset-4"
                >
                  Clear all filters
                </button>
              )}
            </div>
          </div>

          {/* Popular locality shortcuts */}
          {!hasActiveFilters && (
            <div className="pt-2 flex flex-wrap items-center gap-2 text-[11px] text-[#6E675F]">
              <span>Popular searches:</span>
              {POPULAR_SEARCHES.slice(0, 6).map((loc) => (
                <button
                  key={loc}
                  type="button"
                  onClick={() => {
                    onRecordSearch(loc);
                    update('q', loc);
                  }}
                  className="underline decoration-[#D8CFC2] underline-offset-4 hover:text-[#191715] hover:decoration-[#8C6526] cursor-pointer"
                >
                  {loc}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Error state */}
        {error && (
          <div
            role="alert"
            className="mt-8 p-6 border border-[#9A3412]/30 bg-[#FEF2F2] text-[#7F1D1D] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div>
              <p className="font-medium text-[15px]">Unable to reach the property service.</p>
              <p className="text-[13px] mt-1">{error}</p>
            </div>
            <button
              type="button"
              onClick={onRetry}
              className="px-5 py-2.5 bg-[#191715] text-[#FBF9F5] text-[13px] font-medium min-h-[40px] cursor-pointer hover:bg-[#8C6526] transition-colors whitespace-nowrap"
            >
              Retry Connection
            </button>
          </div>
        )}

        {/* Loading skeleton */}
        {loading && properties.length === 0 ? (
          <div className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="border border-[#E4DDD2] bg-[#F3EFE8] animate-pulse">
                <div className="aspect-[4/3] bg-[#E4DDD2]" />
                <div className="p-6 space-y-3">
                  <div className="h-3 w-1/2 bg-[#DDD5C8]" />
                  <div className="h-6 w-3/4 bg-[#DDD5C8]" />
                  <div className="h-4 w-full bg-[#DDD5C8]" />
                  <div className="h-8 w-1/3 bg-[#DDD5C8] mt-4" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredProperties.length === 0 ? (
          <div className="mt-10 py-16 px-6 text-center border border-[#E4DDD2] bg-[#F3EFE8]/60">
            <h3 className="font-serif text-[28px] text-[#191715]">
              No residences match your selection.
            </h3>
            <p className="mt-2 text-[14px] text-[#5F584F] max-w-md mx-auto">
              {filters.verifiedOnly
                ? 'All seeded demonstration records are honestly marked as sample data until a verified MLS or RERA feed is connected. Uncheck Verified Feed Only to browse sample listings.'
                : 'Adjust your BHK selection, budget range, or location search to explore more Indian listings.'}
            </p>
            <button
              type="button"
              onClick={onResetFilters}
              className="mt-6 px-6 py-3 bg-[#191715] text-[#FBF9F5] text-[13px] font-medium min-h-[44px] hover:bg-[#8C6526] transition-colors cursor-pointer"
            >
              Reset All Filters
            </button>
          </div>
        ) : (
          <>
            <div ref={gridRef} className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
              {paginated.map((property) => (
                <PropertyCard
                  key={property.id}
                  property={property}
                  isFavourite={favourites.includes(property.id)}
                  onToggleFavourite={onToggleFavourite}
                  onViewDetails={onViewDetails}
                  onSchedule={onSchedule}
                />
              ))}
            </div>

            {remaining > 0 && (
              <div className="mt-12 flex flex-col items-center gap-2">
                <button
                  type="button"
                  onClick={() => setVisibleCount((prev) => prev + 6)}
                  className="px-8 py-3.5 border border-[#191715] bg-[#FBF9F5] text-[#191715] text-[13px] font-medium tracking-[0.02em] hover:bg-[#191715] hover:text-[#FBF9F5] transition-colors min-h-[46px] cursor-pointer"
                >
                  Load More Residences ({remaining} remaining)
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
};
