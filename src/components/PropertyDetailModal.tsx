import React, { useEffect, useState } from 'react';
import { AdvancedMarker, Map as GoogleMap } from '@vis.gl/react-google-maps';
import {
  Calculator,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Heart,
  Mail,
  MapPin,
  Phone,
  X,
} from 'lucide-react';
import type { EnquiryRecord, FloorPlanRoom, Property } from '../types/property.ts';
import { formatCr, submitEnquiry } from '../services/api.ts';
import { ArchImage } from './ArchImage.tsx';

interface PropertyDetailModalProps {
  property: Property | null;
  allProperties: Property[];
  isFavourite: boolean;
  onToggleFavourite: (id: string) => void;
  onClose: () => void;
  onSchedule: (property: Property) => void;
  onEstimate: (property: Property) => void;
  onSelectProperty: (property: Property) => void;
  mapsEnabled: boolean;
  quotaExceeded: boolean;
}

const ZONE_FILL: Record<FloorPlanRoom['zone'], string> = {
  living: '#EFEAE1',
  private: '#E6DFD3',
  service: '#ECE8E2',
  outdoor: '#E8EDE4',
  water: '#DCE8EC',
};

export const PropertyDetailModal: React.FC<PropertyDetailModalProps> = ({
  property,
  allProperties,
  isFavourite,
  onToggleFavourite,
  onClose,
  onSchedule,
  onEstimate,
  onSelectProperty,
  mapsEnabled,
  quotaExceeded,
}) => {
  const [activeImageIdx, setActiveImageIdx] = useState(0);

  // Direct enquiry form state
  const [enqName, setEnqName] = useState('');
  const [enqEmail, setEnqEmail] = useState('');
  const [enqPhone, setEnqPhone] = useState('');
  const [enqMessage, setEnqMessage] = useState('');
  const [enqSubmitting, setEnqSubmitting] = useState(false);
  const [enqError, setEnqError] = useState<string | null>(null);
  const [enqReceipt, setEnqReceipt] = useState<EnquiryRecord | null>(null);

  useEffect(() => {
    setActiveImageIdx(0);
    setEnqError(null);
    setEnqReceipt(null);
  }, [property?.id]);

  useEffect(() => {
    if (!property) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') {
        setActiveImageIdx((i) => (i + 1) % property.images.length);
      }
      if (e.key === 'ArrowLeft') {
        setActiveImageIdx((i) => (i - 1 + property.images.length) % property.images.length);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [property, onClose]);

  if (!property) return null;

  const handleEnquirySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (enqSubmitting) return;
    setEnqError(null);
    setEnqReceipt(null);

    if (enqName.trim().length < 2) {
      setEnqError('Please enter your name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(enqEmail.trim())) {
      setEnqError('Please enter a valid email address.');
      return;
    }
    if (!/^[0-9+\-\s()]{7,20}$/.test(enqPhone.trim())) {
      setEnqError('Please enter a valid phone number.');
      return;
    }
    if (enqMessage.trim().length < 5) {
      setEnqError('Please share a brief question or message.');
      return;
    }

    setEnqSubmitting(true);
    try {
      const res = await submitEnquiry({
        propertyId: property.id,
        propertyName: property.name,
        name: enqName.trim(),
        email: enqEmail.trim(),
        phone: enqPhone.trim(),
        message: enqMessage.trim(),
      });
      setEnqReceipt(res.enquiry);
      setEnqName('');
      setEnqEmail('');
      setEnqPhone('');
      setEnqMessage('');
    } catch (err) {
      setEnqError(err instanceof Error ? err.message : 'Unable to send enquiry.');
    } finally {
      setEnqSubmitting(false);
    }
  };

  const similar = allProperties
    .filter((p) => p.id !== property.id)
    .sort((a, b) => {
      const scoreA =
        (a.city === property.city ? 3 : 0) +
        (a.bhkLabel === property.bhkLabel ? 2 : 0) +
        (a.category === property.category ? 1 : 0);
      const scoreB =
        (b.city === property.city ? 3 : 0) +
        (b.bhkLabel === property.bhkLabel ? 2 : 0) +
        (b.category === property.category ? 1 : 0);
      return scoreB - scoreA;
    })
    .slice(0, 2);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="detail-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#11100E]/75 p-0 sm:p-6"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-[1080px] h-full sm:h-auto sm:max-h-[92vh] overflow-y-auto bg-[#FBF9F5] text-[#191715] border border-[#E4DDD2] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sticky modal header */}
        <div className="sticky top-0 z-10 flex items-center justify-between gap-4 px-5 sm:px-8 py-4 bg-[#FBF9F5]/95 border-b border-[#E4DDD2]">
          <div className="min-w-0">
            <p className="text-[11px] tracking-[0.08em] text-[#8C6526] truncate">
              {property.locality} · {property.city}, {property.state} · PIN {property.pincode}
            </p>
            <h2
              id="detail-modal-title"
              className="font-serif text-[26px] sm:text-[32px] leading-[1.08] text-[#191715] truncate"
            >
              {property.name}
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onToggleFavourite(property.id)}
              aria-label={isFavourite ? 'Remove from saved' : 'Save residence'}
              aria-pressed={isFavourite}
              className="w-10 h-10 inline-flex items-center justify-center border border-[#E4DDD2] hover:border-[#8C6526] transition-colors cursor-pointer"
            >
              <Heart
                className={`w-4 h-4 ${isFavourite ? 'fill-[#8C6526] text-[#8C6526]' : ''}`}
              />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close residence details"
              className="w-10 h-10 inline-flex items-center justify-center border border-[#E4DDD2] hover:bg-[#191715] hover:text-[#FBF9F5] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-5 sm:p-8 space-y-10">
          {/* Image gallery */}
          <div>
            <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#EBE5DC]">
              <ArchImage
                src={property.images[activeImageIdx] || property.images[0]}
                alt={property.imageAlts[activeImageIdx] || property.name}
                loading="eager"
                className="w-full h-full object-cover"
              />
              {property.images.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Previous image"
                    onClick={() =>
                      setActiveImageIdx(
                        (i) => (i - 1 + property.images.length) % property.images.length
                      )
                    }
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center bg-[#FBF9F5]/90 text-[#191715] hover:bg-[#FBF9F5] transition-colors cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next image"
                    onClick={() => setActiveImageIdx((i) => (i + 1) % property.images.length)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center bg-[#FBF9F5]/90 text-[#191715] hover:bg-[#FBF9F5] transition-colors cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </>
              )}
            </div>

            {property.images.length > 1 && (
              <div className="mt-3 grid grid-cols-3 gap-3">
                {property.images.map((imgSrc, idx) => (
                  <button
                    key={`${property.id}-thumb-${idx}`}
                    type="button"
                    onClick={() => setActiveImageIdx(idx)}
                    aria-label={`View gallery photograph ${idx + 1}`}
                    className={`aspect-[16/10] overflow-hidden border transition-all cursor-pointer ${
                      idx === activeImageIdx
                        ? 'border-[#8C6526] opacity-100'
                        : 'border-transparent opacity-65 hover:opacity-100'
                    }`}
                  >
                    <ArchImage
                      src={imgSrc}
                      alt={property.imageAlts[idx] || property.name}
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Primary details + advisory & enquiry sidebar */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10">
            <div className="lg:col-span-7 space-y-8">
              <div>
                <p className="font-serif italic text-[21px] leading-[1.45] text-[#4A443C]">
                  “{property.architectNote}”
                </p>
                <p className="mt-4 text-[15px] leading-[1.7] text-[#35302B]">
                  {property.description}
                </p>
              </div>

              {/* Specifications definition list */}
              <div>
                <h3 className="font-serif text-[22px] text-[#191715] pb-2 border-b border-[#E4DDD2]">
                  Specifications
                </h3>
                <dl className="grid grid-cols-2 gap-x-6 divide-y divide-[#E4DDD2] text-[14px]">
                  {[
                    [
                      'Configuration',
                      `${property.bhkLabel}${property.bathrooms > 0 ? ` · ${property.bathrooms} Baths` : ''}`,
                    ],
                    ['Built-up / Super area', `${property.areaSqFt.toLocaleString('en-IN')} sq. ft.`],
                    [
                      'Carpet area',
                      property.carpetAreaSqFt
                        ? `${property.carpetAreaSqFt.toLocaleString('en-IN')} sq. ft.`
                        : 'Not applicable',
                    ],
                    [
                      'Plot area',
                      property.plotSqFt > 0
                        ? `${property.plotSqFt.toLocaleString('en-IN')} sq. ft.`
                        : 'Undivided share',
                    ],
                    ['Floor / Elevation', property.floorLabel],
                    ['Stage', property.listingType],
                    ['Furnishing', property.furnishing],
                    ['Property Type', property.category],
                    ['Orientation', property.orientation],
                    ['Parking', property.parking],
                    ['Completed / Est.', String(property.yearBuilt)],
                    [
                      'Listed',
                      new Date(property.listedAt).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      }),
                    ],
                  ].map(([term, value]) => (
                    <div key={term} className="py-3 flex flex-col gap-0.5">
                      <dt className="text-[11px] tracking-[0.06em] text-[#6E675F]">{term}</dt>
                      <dd className="text-[#191715] font-medium tabular-nums">{value}</dd>
                    </div>
                  ))}
                </dl>
              </div>

              {/* Nearby landmarks */}
              {property.nearbyLandmarks.length > 0 && (
                <div>
                  <h3 className="font-serif text-[22px] text-[#191715] pb-2 border-b border-[#E4DDD2]">
                    Nearby Landmarks
                  </h3>
                  <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-[14px] text-[#35302B]">
                    {property.nearbyLandmarks.map((lm) => (
                      <li key={lm} className="inline-flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-[#8C6526] shrink-0" aria-hidden="true" />
                        <span>{lm}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Amenities */}
              <div>
                <h3 className="font-serif text-[22px] text-[#191715] pb-2 border-b border-[#E4DDD2]">
                  Key Amenities
                </h3>
                <ul className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-y-2.5 gap-x-6 text-[14px] text-[#35302B]">
                  {property.amenities.map((amenity) => (
                    <li key={amenity} className="flex items-start gap-2.5">
                      <span className="text-[#8C6526] mt-0.5" aria-hidden="true">
                        —
                      </span>
                      <span>{amenity}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Right summary, advisory & direct enquiry form */}
            <aside className="lg:col-span-5 space-y-6">
              <div className="p-6 bg-[#F3EFE8] border border-[#E4DDD2] space-y-5">
                <div className="flex items-baseline justify-between gap-4 pb-4 border-b border-[#DDD5C8]">
                  <div>
                    <p className="text-[11px] tracking-[0.08em] text-[#5F584F]">Guide price</p>
                    <p className="mt-1 text-[28px] font-medium tabular-nums text-[#191715]">
                      {formatCr(property.priceCr)}
                    </p>
                  </div>
                  <span className="text-[13px] font-medium text-[#8C6526]">
                    {property.availability}
                  </span>
                </div>

                <p className="text-[12px] text-[#5F584F] leading-[1.55]">
                  {property.dataSource === 'sample'
                    ? 'Sample listing (Demonstration data) — verify RERA registration, title, and final pricing independently before transacting.'
                    : 'Verified partner feed listing.'}{' '}
                  Last updated{' '}
                  {new Date(property.updatedAt).toLocaleDateString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })}
                  . Excludes stamp duty &amp; GST where applicable.
                </p>

                <div className="space-y-3">
                  <button
                    type="button"
                    disabled={property.availability === 'Sold'}
                    onClick={() => onSchedule(property)}
                    className={`w-full py-3.5 text-[13px] font-medium tracking-[0.02em] min-h-[46px] transition-colors ${
                      property.availability === 'Sold'
                        ? 'bg-[#DDD5C8] text-[#5F584F] cursor-not-allowed'
                        : 'bg-[#191715] text-[#FBF9F5] hover:bg-[#8C6526] cursor-pointer'
                    }`}
                  >
                    {property.availability === 'Sold'
                      ? 'Property Sold'
                      : 'Schedule Private Viewing'}
                  </button>

                  <button
                    type="button"
                    onClick={() => onEstimate(property)}
                    className="w-full py-3 border border-[#191715]/25 text-[#191715] text-[13px] font-medium flex items-center justify-center gap-2 hover:border-[#191715] transition-colors min-h-[44px] cursor-pointer"
                  >
                    <Calculator className="w-4 h-4" aria-hidden="true" />
                    <span>Estimate Monthly EMI</span>
                  </button>
                </div>

                <div className="pt-4 border-t border-[#DDD5C8] space-y-2 text-[13px]">
                  <p className="text-[11px] tracking-[0.06em] text-[#5F584F]">
                    {property.contactRole}
                    {property.ownerListed ? ' · Owner Listed' : ''}
                  </p>
                  <p className="font-medium text-[#191715]">{property.contactName}</p>
                  <div className="flex items-center gap-2 text-[#4A443C]">
                    <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                    <span className="tabular-nums">{property.contactPhone}</span>
                  </div>
                  <div className="flex items-center gap-2 text-[#4A443C]">
                    <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{property.contactEmail}</span>
                  </div>
                </div>
              </div>

              {/* Direct Enquiry Form (persisted to POST /api/enquiries) */}
              <form
                onSubmit={handleEnquirySubmit}
                noValidate
                className="p-6 bg-[#FBF9F5] border border-[#E4DDD2] space-y-3.5"
              >
                <h3 className="font-serif text-[21px] text-[#191715]">Send an Enquiry</h3>
                <p className="text-[12px] text-[#5F584F]">
                  Saved directly to our backend enquiry log inside Portfolio Manage.
                </p>

                <input
                  type="text"
                  value={enqName}
                  onChange={(e) => setEnqName(e.target.value)}
                  placeholder="Your full name"
                  aria-label="Enquiry name"
                  className="w-full bg-[#F3EFE8] border border-[#D8CFC2] px-3 py-2 text-[13px] text-[#191715]"
                />
                <input
                  type="email"
                  value={enqEmail}
                  onChange={(e) => setEnqEmail(e.target.value)}
                  placeholder="Email address"
                  aria-label="Enquiry email"
                  className="w-full bg-[#F3EFE8] border border-[#D8CFC2] px-3 py-2 text-[13px] text-[#191715]"
                />
                <input
                  type="tel"
                  value={enqPhone}
                  onChange={(e) => setEnqPhone(e.target.value)}
                  placeholder="+91 98200 00000"
                  aria-label="Enquiry phone"
                  className="w-full bg-[#F3EFE8] border border-[#D8CFC2] px-3 py-2 text-[13px] text-[#191715]"
                />
                <textarea
                  rows={2}
                  value={enqMessage}
                  onChange={(e) => setEnqMessage(e.target.value)}
                  placeholder={`Ask about floor plans, possession, or pricing for ${property.name}`}
                  aria-label="Enquiry message"
                  className="w-full bg-[#F3EFE8] border border-[#D8CFC2] px-3 py-2 text-[13px] text-[#191715]"
                />

                {enqError && (
                  <p role="alert" className="text-[12px] text-[#9A3412]">
                    {enqError}
                  </p>
                )}

                {enqReceipt && (
                  <div
                    role="status"
                    className="flex items-start gap-2 text-[12px] text-[#1F452E] bg-[#EEF5F0] border border-[#2D5A3D]/25 p-2.5"
                  >
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      Enquiry logged (Ref: <strong className="font-mono">{enqReceipt.id}</strong>).
                    </span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={enqSubmitting}
                  className="w-full py-2.5 bg-[#191715] text-[#FBF9F5] text-[12px] font-medium tracking-[0.03em] hover:bg-[#8C6526] disabled:opacity-60 transition-colors cursor-pointer min-h-[40px]"
                >
                  {enqSubmitting ? 'Sending enquiry…' : 'Submit Enquiry'}
                </button>
              </form>
            </aside>
          </div>

          {/* Embedded Google Map preview */}
          <div className="pt-6 border-t border-[#E4DDD2]">
            <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 mb-4">
              <h3 className="font-serif text-[24px] text-[#191715]">Locality Location</h3>
              <p className="text-[12px] text-[#5F584F]">
                {property.locality}, {property.city}, {property.state} · {property.pincode}
                {property.coordinates.isApproximatePin ? ' (Indicative centroid)' : ''}
              </p>
            </div>
            <div className="h-64 w-full bg-[#E8E2D8] border border-[#E4DDD2] overflow-hidden">
              {mapsEnabled && !quotaExceeded ? (
                <GoogleMap
                  key={property.id}
                  defaultCenter={{ lat: property.coordinates.lat, lng: property.coordinates.lng }}
                  defaultZoom={12}
                  mapId="DEMO_MAP_ID"
                  gestureHandling="cooperative"
                  streetViewControl={false}
                  mapTypeControl={false}
                  internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                  className="w-full h-full"
                >
                  <AdvancedMarker
                    position={{ lat: property.coordinates.lat, lng: property.coordinates.lng }}
                    title={`${property.name} (${property.locality}, ${property.city})`}
                  >
                    <div className="px-2.5 py-1 bg-[#191715] text-[#FBF9F5] text-[11px] font-medium border border-[#D4B47C] shadow-md whitespace-nowrap">
                      {formatCr(property.priceCr)}
                    </div>
                  </AdvancedMarker>
                </GoogleMap>
              ) : (
                <div className="w-full h-full flex items-center justify-center p-6 text-center text-[13px] text-[#5F584F]">
                  Map preview unavailable — indicative area: {property.locality}, {property.city} (
                  {property.pincode}).
                </div>
              )}
            </div>
          </div>

          {/* Architectural Floor Plan Schematic (SVG) */}
          <div className="pt-6 border-t border-[#E4DDD2]">
            <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 mb-4">
              <h3 className="font-serif text-[24px] text-[#191715]">Architectural Floor Plan</h3>
              <p className="text-[12px] font-mono text-[#5F584F]">{property.floorPlanLevel}</p>
            </div>
            <div className="bg-[#F3EFE8] border border-[#E4DDD2] p-4 sm:p-6">
              <svg
                viewBox="0 0 100 100"
                className="w-full max-h-[380px] mx-auto"
                role="img"
                aria-label={`Indicative floor plan schematic for ${property.name}`}
              >
                <rect
                  x="4"
                  y="6"
                  width="92"
                  height="88"
                  fill="#FBF9F5"
                  stroke="#191715"
                  strokeWidth="0.6"
                />
                {property.floorPlanRooms.map((room) => (
                  <g key={room.name}>
                    <rect
                      x={room.x}
                      y={room.y}
                      width={room.w}
                      height={room.h}
                      fill={ZONE_FILL[room.zone]}
                      stroke="#5F584F"
                      strokeWidth="0.35"
                    />
                    <text
                      x={room.x + room.w / 2}
                      y={room.y + room.h / 2 - 1}
                      textAnchor="middle"
                      fontSize="2.7"
                      fontFamily="DM Sans, sans-serif"
                      fontWeight="500"
                      fill="#191715"
                    >
                      {room.name}
                    </text>
                    <text
                      x={room.x + room.w / 2}
                      y={room.y + room.h / 2 + 2.8}
                      textAnchor="middle"
                      fontSize="2.0"
                      fontFamily="IBM Plex Mono, monospace"
                      fill="#5F584F"
                    >
                      {room.dimensions}
                    </text>
                  </g>
                ))}
              </svg>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-[11px] text-[#5F584F]">
                <div className="flex flex-wrap items-center gap-4">
                  {(
                    [
                      ['Living', ZONE_FILL.living],
                      ['Private', ZONE_FILL.private],
                      ['Service', ZONE_FILL.service],
                      ['Landscape', ZONE_FILL.outdoor],
                      ['Water', ZONE_FILL.water],
                    ] as const
                  ).map(([label, hex]) => (
                    <span key={label} className="inline-flex items-center gap-1.5">
                      <span
                        className="w-3 h-3 border border-[#5F584F]/40 inline-block"
                        style={{ backgroundColor: hex }}
                      />
                      <span>{label}</span>
                    </span>
                  ))}
                </div>
                <span>Illustrative zoning schematic · Not to construction scale</span>
              </div>
            </div>
          </div>

          {/* Similar residences */}
          {similar.length > 0 && (
            <div className="pt-6 border-t border-[#E4DDD2]">
              <h3 className="font-serif text-[24px] text-[#191715] mb-5">Similar Residences</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                {similar.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectProperty(item)}
                    className="group text-left flex gap-4 p-3 border border-[#E4DDD2] hover:border-[#8C6526] bg-[#FBF9F5] transition-colors cursor-pointer"
                  >
                    <div className="w-28 aspect-[4/3] shrink-0 overflow-hidden bg-[#EBE5DC]">
                      <ArchImage
                        src={item.images[0]}
                        alt={item.imageAlts[0] || item.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                    </div>
                    <div className="min-w-0 flex flex-col justify-center">
                      <p className="text-[11px] text-[#6E675F] truncate">
                        {item.city} · {item.bhkLabel}
                      </p>
                      <p className="font-serif text-[20px] leading-tight text-[#191715] truncate mt-0.5">
                        {item.name}
                      </p>
                      <p className="text-[13px] font-medium tabular-nums text-[#8C6526] mt-1">
                        {formatCr(item.priceCr)}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
