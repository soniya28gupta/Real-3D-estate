/// <reference types="google.maps" />
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { ArrowUpRight, MapPin, Navigation, Search, X } from 'lucide-react';
import type { Property } from '../types/property.ts';
import { INDIAN_CITIES } from '../data/indianLocations.ts';
import { formatCr } from '../services/api.ts';
import { ArchImage } from './ArchImage.tsx';

interface PropertyMapSectionProps {
  properties: Property[];
  allPropertiesCount: number;
  activeCity: string;
  onSelectCity: (city: string) => void;
  onViewDetails: (property: Property) => void;
  mapsEnabled: boolean;
  quotaExceeded: boolean;
}

const INDIA_CENTER = { lat: 21.8, lng: 78.6 };
const DEFAULT_ZOOM = 5;

const QUICK_MAP_CITIES = [
  'All India',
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

function isQuotaError(err: unknown): boolean {
  const msg = String(err || '').toLowerCase();
  return (
    msg.includes('resource_exhausted') ||
    msg.includes('quota') ||
    msg.includes('over_query_limit') ||
    msg.includes('429')
  );
}

interface PlaceSearchBarProps {
  onFocusLocation: (pos: { lat: number; lng: number }, label: string) => void;
}

const PlacesNewSearchControl: React.FC<PlaceSearchBarProps> = ({ onFocusLocation }) => {
  const placesLib = useMapsLibrary('places');
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [predictions, setPredictions] = useState<
    Array<{ id: string; text: string; secondary: string; prediction: google.maps.places.PlacePrediction }>
  >([]);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const sessionTokenRef = useRef<google.maps.places.AutocompleteSessionToken | null>(null);
  const blockedRef = useRef(false);

  useEffect(() => {
    if (!placesLib || blockedRef.current) return;
    const trimmed = query.trim();
    if (trimmed.length < 3) {
      setPredictions([]);
      setStatusNote(null);
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        if (!sessionTokenRef.current) {
          sessionTokenRef.current = new placesLib.AutocompleteSessionToken();
        }
        const { suggestions } =
          await placesLib.AutocompleteSuggestion.fetchAutocompleteSuggestions({
            input: trimmed,
            includedRegionCodes: ['in'],
            sessionToken: sessionTokenRef.current,
          });
        if (cancelled) return;
        const mapped = (suggestions || [])
          .filter((s: google.maps.places.AutocompleteSuggestion) => Boolean(s.placePrediction))
          .slice(0, 5)
          .map((s: google.maps.places.AutocompleteSuggestion) => {
            const p = s.placePrediction!;
            return {
              id: p.placeId || p.text.text,
              text: p.mainText?.text || p.text.text,
              secondary: p.secondaryText?.text || 'India',
              prediction: p,
            };
          });
        setPredictions(mapped);
        setStatusNote(mapped.length === 0 ? 'No Indian locations matched this search.' : null);
      } catch (err) {
        if (cancelled) return;
        if (isQuotaError(err)) {
          blockedRef.current = true;
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
          setStatusNote('Location search temporarily unavailable due to quota.');
        } else {
          setStatusNote('Unable to retrieve place suggestions.');
        }
        setPredictions([]);
      }
    }, 360);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [placesLib, query]);

  const handleSelect = async (item: (typeof predictions)[number]) => {
    setOpen(false);
    setQuery(item.text);
    setPredictions([]);
    try {
      const place = item.prediction.toPlace();
      await place.fetchFields({ fields: ['location', 'displayName'] });
      sessionTokenRef.current = null;
      if (place.location) {
        onFocusLocation(
          { lat: place.location.lat(), lng: place.location.lng() },
          place.displayName || item.text
        );
      }
    } catch (err) {
      if (isQuotaError(err)) {
        window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
      }
    }
  };

  return (
    <div className="relative w-full sm:w-80">
      <div className="relative flex items-center bg-[#FBF9F5] border border-[#D8CFC2]">
        <Search className="w-4 h-4 text-[#8C6526] ml-3 shrink-0" aria-hidden="true" />
        <input
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => window.setTimeout(() => setOpen(false), 200)}
          placeholder="Jump to Indian locality (Places)"
          aria-label="Search any Indian locality on Google Maps"
          className="w-full bg-transparent px-2.5 py-2 text-[13px] text-[#191715] placeholder:text-[#8A8277] focus:outline-none min-h-[38px]"
        />
        {query && (
          <button
            type="button"
            aria-label="Clear place search"
            onClick={() => {
              setQuery('');
              setPredictions([]);
              setStatusNote(null);
            }}
            className="pr-2.5 text-[#5F584F] hover:text-[#191715] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {open && (predictions.length > 0 || statusNote) && (
        <div
          role="listbox"
          aria-label="Google Places suggestions"
          className="absolute z-30 inset-x-0 top-full mt-1 bg-[#FBF9F5] border border-[#E4DDD2] shadow-xl divide-y divide-[#E4DDD2]"
        >
          {predictions.map((item) => (
            <button
              key={item.id}
              type="button"
              onMouseDown={() => handleSelect(item)}
              className="w-full px-3.5 py-2.5 text-left hover:bg-[#F3EFE8] transition-colors cursor-pointer"
            >
              <p className="text-[13px] font-medium text-[#191715] truncate">{item.text}</p>
              <p className="text-[11px] text-[#6E675F] truncate">{item.secondary}</p>
            </button>
          ))}
          {predictions.length === 0 && statusNote && (
            <p className="px-3.5 py-2.5 text-[12px] text-[#6E675F]">{statusNote}</p>
          )}
        </div>
      )}
    </div>
  );
};

interface MapCameraControllerProps {
  target: { lat: number; lng: number; zoom: number } | null;
}

const MapCameraController: React.FC<MapCameraControllerProps> = ({ target }) => {
  const map = useMap();
  const targetLat = target?.lat;
  const targetLng = target?.lng;
  const targetZoom = target?.zoom;

  useEffect(() => {
    if (!map || targetLat === undefined || targetLng === undefined || targetZoom === undefined) {
      return;
    }
    map.panTo({ lat: targetLat, lng: targetLng });
    map.setZoom(targetZoom);
  }, [map, targetLat, targetLng, targetZoom]);

  return null;
};

export const PropertyMapSection: React.FC<PropertyMapSectionProps> = ({
  properties,
  allPropertiesCount,
  activeCity,
  onSelectCity,
  onViewDetails,
  mapsEnabled,
  quotaExceeded,
}) => {
  const [selectedPinId, setSelectedPinId] = useState<string | null>(null);
  const [cameraTarget, setCameraTarget] = useState<{
    lat: number;
    lng: number;
    zoom: number;
  } | null>(null);
  const [focusLabel, setFocusLabel] = useState<string | null>(null);

  const selectedProperty = useMemo(
    () => properties.find((p) => p.id === selectedPinId) || null,
    [properties, selectedPinId]
  );

  // Sync map focus when city filter changes externally
  useEffect(() => {
    if (!activeCity) {
      setCameraTarget({ lat: INDIA_CENTER.lat, lng: INDIA_CENTER.lng, zoom: DEFAULT_ZOOM });
      setFocusLabel(null);
      return;
    }
    const meta = INDIAN_CITIES.find((c) => c.city.toLowerCase() === activeCity.toLowerCase());
    if (meta) {
      setCameraTarget({ lat: meta.lat, lng: meta.lng, zoom: 11 });
      setFocusLabel(meta.city);
    }
  }, [activeCity]);

  const handleCityJump = (city: string) => {
    setSelectedPinId(null);
    if (city === 'All India') {
      onSelectCity('');
      setCameraTarget({ lat: INDIA_CENTER.lat, lng: INDIA_CENTER.lng, zoom: DEFAULT_ZOOM });
      setFocusLabel(null);
      return;
    }
    onSelectCity(city);
  };

  const handleFocusPlace = (pos: { lat: number; lng: number }, label: string) => {
    setCameraTarget({ lat: pos.lat, lng: pos.lng, zoom: 12 });
    setFocusLabel(label);
    setSelectedPinId(null);
  };

  const handleCardSelect = (p: Property) => {
    setSelectedPinId(p.id);
    setCameraTarget({ lat: p.coordinates.lat, lng: p.coordinates.lng, zoom: 12 });
    setFocusLabel(`${p.locality}, ${p.city}`);
  };

  return (
    <section
      id="map-discovery"
      aria-labelledby="map-discovery-heading"
      className="bg-[#F3EFE8] border-b border-[#E4DDD2]"
    >
      <div className="mx-auto max-w-[1360px] px-5 sm:px-8 py-20 sm:py-24">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-[#DDD5C8]">
          <div className="max-w-2xl">
            <p className="text-[12px] tracking-[0.1em] text-[#8C6526] mb-3">
              Interactive Map · Pan-India Discovery
            </p>
            <h2
              id="map-discovery-heading"
              className="font-serif text-[clamp(2rem,3.6vw,3.1rem)] font-normal leading-[1.08] text-[#191715]"
            >
              Explore Locations Across India
            </h2>
            <p className="mt-3 text-[15px] leading-[1.6] text-[#5F584F]">
              Markers are synchronized with your active BHK, budget, and property type filters. All
              sample pins indicate approximate city or locality centroids rather than surveyed
              plot boundaries.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-3 shrink-0">
            {mapsEnabled && !quotaExceeded && (
              <PlacesNewSearchControl onFocusLocation={handleFocusPlace} />
            )}
            <span className="text-[12px] text-[#5F584F] tabular-nums whitespace-nowrap">
              {properties.length} of {allPropertiesCount} pins shown
            </span>
          </div>
        </div>

        {/* City quick-jump strip */}
        <div
          aria-label="Quick jump to Indian city"
          className="mt-5 flex items-center gap-1.5 overflow-x-auto pb-2"
        >
          {QUICK_MAP_CITIES.map((city) => {
            const active =
              (city === 'All India' && !activeCity) ||
              city.toLowerCase() === activeCity.toLowerCase();
            return (
              <button
                key={city}
                type="button"
                onClick={() => handleCityJump(city)}
                className={`px-3.5 py-2 text-[12px] font-medium whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#191715] text-[#FBF9F5] border-[#191715]'
                    : 'bg-[#FBF9F5] text-[#4A443C] border-[#DDD5C8] hover:border-[#8C6526] hover:text-[#191715]'
                }`}
              >
                {city}
              </button>
            );
          })}
        </div>

        {/* Map + Synchronized Results Rail */}
        <div className="mt-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          <div className="lg:col-span-8 relative bg-[#E8E2D8] border border-[#D8CFC2] h-[440px] sm:h-[520px] lg:h-[580px] overflow-hidden">
            {mapsEnabled && !quotaExceeded ? (
              <GoogleMap
                defaultCenter={INDIA_CENTER}
                defaultZoom={DEFAULT_ZOOM}
                mapId="DEMO_MAP_ID"
                gestureHandling="cooperative"
                disableDefaultUI={false}
                streetViewControl={false}
                mapTypeControl={false}
                internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                className="w-full h-full"
                onClick={() => setSelectedPinId(null)}
              >
                <MapCameraController target={cameraTarget} />

                {properties.map((p) => {
                  const selected = selectedPinId === p.id;
                  return (
                    <AdvancedMarker
                      key={p.id}
                      position={{ lat: p.coordinates.lat, lng: p.coordinates.lng }}
                      title={`${p.name} — ${p.locality}, ${p.city} (Indicative pin)`}
                      onClick={() => setSelectedPinId(p.id)}
                      zIndex={selected ? 20 : 1}
                    >
                      <button
                        type="button"
                        aria-label={`Preview ${p.name} in ${p.city} at ${formatCr(p.priceCr)}`}
                        className={`px-2.5 py-1 text-[11px] font-medium tabular-nums shadow-md border transition-transform duration-150 whitespace-nowrap cursor-pointer ${
                          selected
                            ? 'bg-[#8C6526] text-[#FBF9F5] border-[#FBF9F5] scale-110'
                            : 'bg-[#191715] text-[#FBF9F5] border-[#D4B47C]/60 hover:bg-[#8C6526] hover:scale-105'
                        }`}
                      >
                        {formatCr(p.priceCr)}
                      </button>
                    </AdvancedMarker>
                  );
                })}

                {selectedProperty && (
                  <InfoWindow
                    position={{
                      lat: selectedProperty.coordinates.lat,
                      lng: selectedProperty.coordinates.lng,
                    }}
                    pixelOffset={[0, -34]}
                    onCloseClick={() => setSelectedPinId(null)}
                  >
                    <div className="w-60 text-[#191715] font-sans">
                      <div className="aspect-[16/10] w-full overflow-hidden bg-[#EBE5DC] mb-2">
                        <ArchImage
                          src={selectedProperty.images[0]}
                          alt={selectedProperty.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <p className="text-[10px] tracking-[0.06em] uppercase text-[#8C6526]">
                        {selectedProperty.bhkLabel} · {selectedProperty.locality},{' '}
                        {selectedProperty.city}
                      </p>
                      <p className="font-serif text-[18px] leading-tight mt-0.5 text-[#191715]">
                        {selectedProperty.name}
                      </p>
                      <p className="text-[14px] font-semibold tabular-nums mt-1 text-[#191715]">
                        {formatCr(selectedProperty.priceCr)}
                      </p>
                      <p className="text-[10px] text-[#6E675F] mt-1">
                        Indicative locality pin · Sample data
                      </p>
                      <button
                        type="button"
                        onClick={() => onViewDetails(selectedProperty)}
                        className="mt-2.5 w-full py-1.5 bg-[#191715] text-[#FBF9F5] text-[11px] font-medium hover:bg-[#8C6526] transition-colors cursor-pointer"
                      >
                        Open Residence Details
                      </button>
                    </div>
                  </InfoWindow>
                )}
              </GoogleMap>
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-[#EBE5DC]">
                <MapPin className="w-8 h-8 text-[#8C6526] mb-3" aria-hidden="true" />
                <p className="font-serif text-[26px] text-[#191715]">
                  {quotaExceeded
                    ? 'Interactive map temporarily paused'
                    : 'Google Maps view awaiting configuration'}
                </p>
                <p className="mt-2 text-[13px] text-[#5F584F] max-w-md leading-[1.6]">
                  {quotaExceeded
                    ? 'The map request quota has been reached for now. All listings remain browsable in the rail beside this panel and in the catalog above.'
                    : 'Set VITE_GOOGLE_MAPS_API_KEY in your environment to render interactive Indian locality maps and Places autocomplete.'}
                </p>
              </div>
            )}

            {focusLabel && mapsEnabled && !quotaExceeded && (
              <div className="pointer-events-none absolute top-3 left-3 bg-[#191715]/90 text-[#FBF9F5] px-3 py-1.5 text-[11px] flex items-center gap-1.5">
                <Navigation className="w-3 h-3 text-[#D4B47C]" aria-hidden="true" />
                <span>Focused: {focusLabel}</span>
              </div>
            )}
          </div>

          {/* Synchronized side rail */}
          <aside className="lg:col-span-4 bg-[#FBF9F5] border border-[#D8CFC2] flex flex-col h-[360px] lg:h-[580px]">
            <div className="px-4 py-3.5 border-b border-[#E4DDD2] flex items-center justify-between gap-2 bg-[#FBF9F5]">
              <span className="text-[12px] font-medium tracking-[0.04em] text-[#191715]">
                Matching Locations ({properties.length})
              </span>
              {activeCity && (
                <button
                  type="button"
                  onClick={() => handleCityJump('All India')}
                  className="text-[11px] text-[#8C6526] hover:text-[#191715] underline underline-offset-2 cursor-pointer"
                >
                  Reset map
                </button>
              )}
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-[#E4DDD2]">
              {properties.length === 0 ? (
                <div className="p-6 text-center text-[13px] text-[#5F584F]">
                  No sample listings match your current filters in this view.
                </div>
              ) : (
                properties.map((p) => {
                  const active = selectedPinId === p.id;
                  return (
                    <div
                      key={p.id}
                      onClick={() => handleCardSelect(p)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleCardSelect(p);
                        }
                      }}
                      className={`p-3.5 flex gap-3 transition-colors cursor-pointer ${
                        active ? 'bg-[#F3EFE8]' : 'hover:bg-[#F3EFE8]/60'
                      }`}
                    >
                      <div className="w-20 aspect-[4/3] shrink-0 overflow-hidden bg-[#EBE5DC]">
                        <ArchImage
                          src={p.images[0]}
                          alt={p.imageAlts[0] || p.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0 flex-1 flex flex-col justify-between">
                        <div>
                          <p className="text-[10px] tracking-[0.05em] uppercase text-[#6E675F] truncate">
                            {p.locality}, {p.city}
                          </p>
                          <p className="font-serif text-[18px] leading-tight text-[#191715] truncate">
                            {p.name}
                          </p>
                        </div>
                        <div className="mt-1 flex items-center justify-between gap-2">
                          <span className="text-[12px] font-medium tabular-nums text-[#8C6526]">
                            {formatCr(p.priceCr)} · {p.bhkLabel}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onViewDetails(p);
                            }}
                            aria-label={`Open full details for ${p.name}`}
                            className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[#191715] hover:text-[#8C6526] cursor-pointer"
                          >
                            <span>Inspect</span>
                            <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </aside>
        </div>
      </div>
    </section>
  );
};
