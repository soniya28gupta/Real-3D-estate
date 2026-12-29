export type PropertyAvailability = 'Available' | 'Reserved' | 'Sold';

export type FurnishingStatus = 'Furnished' | 'Semi-Furnished' | 'Unfurnished';

export type ListingType =
  | 'Ready to Move'
  | 'Under Construction'
  | 'New Launch'
  | 'Resale';

export type BhkOption = '1 RK' | '1 BHK' | '2 BHK' | '3 BHK' | '4 BHK' | '5+ BHK';

export type PropertyCategory =
  | 'Apartment'
  | 'Flat'
  | 'Villa'
  | 'Independent House'
  | 'Builder Floor'
  | 'Penthouse'
  | 'Residential Plot'
  | 'Studio Apartment'
  | 'Commercial Property';

export interface FloorPlanRoom {
  name: string;
  dimensions: string;
  x: number;
  y: number;
  w: number;
  h: number;
  zone: 'living' | 'private' | 'service' | 'outdoor' | 'water';
}

export interface PropertyCoordinates {
  lat: number;
  lng: number;
  /** True when coordinates reflect a general city/locality center for sample records rather than a surveyed plot */
  isApproximatePin: boolean;
}

export interface Property {
  id: string;
  slug: string;
  name: string;
  locality: string;
  city: string;
  state: string;
  country: string;
  pincode: string;
  nearbyLandmarks: string[];
  coordinates: PropertyCoordinates;
  category: PropertyCategory;
  bhkLabel: BhkOption;
  /** Numeric bedroom count for sorting/chat matching (0 for plot/commercial/studio RK) */
  bhk: number;
  bathrooms: number;
  carpetAreaSqFt?: number;
  areaSqFt: number;
  plotSqFt: number;
  floorLabel: string;
  /** Price stored in INR Lakhs for exact precision across ₹18 Lakh to ₹14.5 Cr */
  priceCr: number;
  furnishing: FurnishingStatus;
  listingType: ListingType;
  ownerListed: boolean;
  verifiedListing: boolean;
  availability: PropertyAvailability;
  orientation: string;
  yearBuilt: number;
  parking: string;
  architectNote: string;
  description: string;
  amenities: string[];
  images: string[];
  imageAlts: string[];
  listedAt: string;
  updatedAt: string;
  dataSource: 'sample' | 'verified';
  contactRole: 'Sample Advisor' | 'Owner Representative' | 'Builder Desk';
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  floorPlanLevel: string;
  floorPlanRooms: FloorPlanRoom[];
}

export interface BookingRecord {
  id: string;
  propertyId: string;
  propertyName: string;
  name: string;
  email: string;
  phone: string;
  date: string;
  time: string;
  message: string;
  createdAt: string;
  status: 'Received';
}

export interface EnquiryRecord {
  id: string;
  propertyId: string;
  propertyName: string;
  name: string;
  email: string;
  phone: string;
  message: string;
  createdAt: string;
}

export interface PropertyFilters {
  q: string;
  state: string;
  city: string;
  category: string;
  bhks: BhkOption[];
  budgetBracket: string;
  minPriceLakh: string;
  maxPriceLakh: string;
  furnishing: string;
  listingType: string;
  availability: string;
  ownerListedOnly: boolean;
  verifiedOnly: boolean;
  favouritesOnly: boolean;
  sort: 'relevant' | 'price-asc' | 'price-desc' | 'newest' | 'updated-desc' | 'area-desc';
}

export interface LocationSuggestion {
  key: string;
  label: string;
  sublabel: string;
  type: 'city' | 'locality' | 'state' | 'pincode';
  city?: string;
  state?: string;
  queryValue: string;
  count: number;
  coordinates?: { lat: number; lng: number };
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  matches?: Array<{
    id: string;
    name: string;
    locality: string;
    city: string;
    bhkLabel: BhkOption;
    priceCr: number;
    availability: PropertyAvailability;
  }>;
  timestamp: string;
}

export interface JournalEntry {
  id: string;
  issue: string;
  title: string;
  deck: string;
  readTime: string;
  published: string;
  category: string;
  body: string;
}

export type StreamStatus = 'connecting' | 'live' | 'polling' | 'offline';
