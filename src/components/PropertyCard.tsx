import React from 'react';
import { ArrowUpRight, Heart, MapPin } from 'lucide-react';
import type { Property } from '../types/property.ts';
import { formatCr } from '../services/api.ts';
import { ArchImage } from './ArchImage.tsx';
import {
  applyCardTiltAndSpotlight,
  applyMagnetic,
  resetCardTilt,
  resetMagnetic,
} from '../utils/motion.ts';

interface PropertyCardProps {
  property: Property;
  isFavourite: boolean;
  onToggleFavourite: (id: string) => void;
  onViewDetails: (property: Property) => void;
  onSchedule: (property: Property) => void;
}

const AVAILABILITY_TEXT_CLASS: Record<Property['availability'], string> = {
  Available: 'text-[#2D5A3D]',
  Reserved: 'text-[#8C6526]',
  Sold: 'text-[#6E675F]',
};

export const PropertyCard: React.FC<PropertyCardProps> = ({
  property,
  isFavourite,
  onToggleFavourite,
  onViewDetails,
  onSchedule,
}) => {
  return (
    <article
      onMouseMove={(e) => applyCardTiltAndSpotlight(e, 4.5, 5.5)}
      onMouseLeave={resetCardTilt}
      className="ev-property-card ev-tilt-card ev-spotlight-surface group flex flex-col bg-[#FBF9F5] border border-[#E4DDD2]"
    >
      {/* Edge-to-edge architectural photograph with hover zoom + gradient reveal overlay */}
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#EBE5DC]">
        <button
          type="button"
          data-cursor="VIEW"
          onClick={() => onViewDetails(property)}
          aria-label={`Inspect ${property.name}`}
          className="block w-full h-full cursor-pointer relative"
        >
          <ArchImage
            src={property.images[0]}
            alt={property.imageAlts[0] || property.name}
            loading="lazy"
            className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.07]"
          />

          {/* Smooth gradient hover overlay */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#11100E]/75 via-[#11100E]/12 to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-4 bottom-3.5 inline-flex items-center gap-1.5 font-mono text-[10px] tracking-[0.14em] uppercase text-[#FBF9F5] translate-y-2 opacity-0 transition-all duration-400 ease-out group-hover:translate-y-0 group-hover:opacity-100"
          >
            View Property
            <ArrowUpRight className="w-3.5 h-3.5 text-[#D4B47C]" />
          </span>
        </button>

        {/* Functional floating favourite toggle */}
        <button
          type="button"
          onClick={() => onToggleFavourite(property.id)}
          aria-label={
            isFavourite
              ? `Remove ${property.name} from favourites`
              : `Save ${property.name} to favourites`
          }
          aria-pressed={isFavourite}
          className="absolute top-3.5 right-3.5 z-10 w-10 h-10 flex items-center justify-center bg-[#FBF9F5]/94 text-[#191715] hover:bg-[#FBF9F5] transition-all duration-300 group-hover:-translate-y-0.5 cursor-pointer"
        >
          <Heart
            className={`w-4 h-4 transition-transform duration-200 hover:scale-110 ${
              isFavourite ? 'fill-[#8C6526] text-[#8C6526]' : 'text-[#191715]'
            }`}
          />
        </button>
      </div>

      {/* Unboxed editorial metadata & typography */}
      <div className="relative z-[2] flex flex-col flex-1 p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3 text-[12px] tracking-[0.02em] text-[#5F584F]">
          <span className="inline-flex items-center gap-1 min-w-0 truncate">
            <MapPin
              className="w-3.5 h-3.5 text-[#8C6526] shrink-0 transition-transform duration-300 group-hover:-translate-y-0.5"
              aria-hidden="true"
            />
            <span className="truncate">
              {property.locality} · {property.city}
            </span>
          </span>
          <span className={`font-medium shrink-0 ${AVAILABILITY_TEXT_CLASS[property.availability]}`}>
            {property.availability}
          </span>
        </div>

        <h3 className="mt-2.5 font-serif text-[25px] leading-[1.12] font-normal text-[#191715]">
          <button
            type="button"
            onClick={() => onViewDetails(property)}
            className="text-left hover:text-[#8C6526] transition-colors cursor-pointer"
          >
            {property.name}
          </button>
        </h3>

        <p className="mt-2 text-[14px] leading-[1.55] text-[#5F584F] line-clamp-2">
          {property.architectNote}
        </p>

        <div className="mt-4 pt-4 border-t border-[#E4DDD2] flex items-baseline justify-between gap-4">
          <span className="font-sans text-[19px] font-medium tabular-nums text-[#191715] transition-transform duration-300 group-hover:-translate-y-0.5">
            {formatCr(property.priceCr)}
          </span>
          <span className="text-[12px] text-[#5F584F] tabular-nums whitespace-nowrap">
            {property.bhkLabel} · {property.areaSqFt.toLocaleString('en-IN')} sq. ft.
          </span>
        </div>

        <p className="mt-1.5 text-[12px] text-[#6E675F] truncate">
          {property.category} · {property.furnishing} · {property.listingType}
          {property.ownerListed ? ' · Owner Listed' : ''}
        </p>
        <p className="mt-1 text-[11px] text-[#8A8277]">
          {property.dataSource === 'sample' ? 'Sample listing (Demonstration data)' : 'Verified feed'}
          {' · '}PIN {property.pincode}
        </p>

        <div className="mt-5 pt-4 border-t border-[#E4DDD2] flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onViewDetails(property)}
            className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#191715] hover:text-[#8C6526] transition-colors min-h-[40px] cursor-pointer whitespace-nowrap"
          >
            <span>View Details</span>
            <ArrowUpRight
              className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
              aria-hidden="true"
            />
          </button>

          <button
            type="button"
            onClick={() => onSchedule(property)}
            onMouseMove={(e) => {
              if (property.availability !== 'Sold') applyMagnetic(e, 6, 4);
            }}
            onMouseLeave={resetMagnetic}
            disabled={property.availability === 'Sold'}
            className={`ev-magnetic px-4 py-2 text-[12px] font-medium tracking-[0.02em] transition-colors min-h-[40px] whitespace-nowrap ${
              property.availability === 'Sold'
                ? 'bg-[#EBE5DC] text-[#6E675F] cursor-not-allowed'
                : 'ev-cta-sheen bg-[#191715] text-[#FBF9F5] hover:bg-[#8C6526] cursor-pointer'
            }`}
          >
            {property.availability === 'Sold' ? 'Sold' : 'Schedule Visit'}
          </button>
        </div>
      </div>
    </article>
  );
};
