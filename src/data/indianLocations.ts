import type {
  BhkOption,
  FurnishingStatus,
  ListingType,
  PropertyCategory,
} from '../types/property.ts';

export interface IndianCityMeta {
  city: string;
  state: string;
  lat: number;
  lng: number;
  popularLocalities: string[];
}

// Reference city centers (approximate geographic centroids for regional discovery)
export const INDIAN_CITIES: IndianCityMeta[] = [
  {
    city: 'Mumbai',
    state: 'Maharashtra',
    lat: 19.076,
    lng: 72.8777,
    popularLocalities: ['Bandra West', 'Andheri West', 'Worli', 'Powai'],
  },
  {
    city: 'Delhi',
    state: 'Delhi NCR',
    lat: 28.6139,
    lng: 77.209,
    popularLocalities: ['Vasant Vihar', 'Defence Colony', 'Greater Kailash'],
  },
  {
    city: 'Noida',
    state: 'Uttar Pradesh',
    lat: 28.5355,
    lng: 77.391,
    popularLocalities: ['Sector 62', 'Sector 150', 'Sector 44'],
  },
  {
    city: 'Gurugram',
    state: 'Haryana',
    lat: 28.4595,
    lng: 77.0266,
    popularLocalities: ['Golf Course Road', 'DLF Phase 4', 'Sohna Road'],
  },
  {
    city: 'Bengaluru',
    state: 'Karnataka',
    lat: 12.9716,
    lng: 77.5946,
    popularLocalities: ['Whitefield', 'Electronic City', 'Indiranagar'],
  },
  {
    city: 'Hyderabad',
    state: 'Telangana',
    lat: 17.385,
    lng: 78.4867,
    popularLocalities: ['Gachibowli', 'Hitech City', 'Jubilee Hills'],
  },
  {
    city: 'Pune',
    state: 'Maharashtra',
    lat: 18.5204,
    lng: 73.8567,
    popularLocalities: ['Hinjewadi', 'Baner', 'Koregaon Park'],
  },
  {
    city: 'Jaipur',
    state: 'Rajasthan',
    lat: 26.9124,
    lng: 75.7873,
    popularLocalities: ['Vaishali Nagar', 'Mansarovar', 'Civil Lines'],
  },
  {
    city: 'Kota',
    state: 'Rajasthan',
    lat: 25.2138,
    lng: 75.8648,
    popularLocalities: ['Talwandi', 'Vigyan Nagar', 'Mahaveer Nagar'],
  },
  {
    city: 'Ahmedabad',
    state: 'Gujarat',
    lat: 23.0225,
    lng: 72.5714,
    popularLocalities: ['SG Highway', 'Satellite', 'Sindhu Bhavan Road'],
  },
  {
    city: 'Chennai',
    state: 'Tamil Nadu',
    lat: 13.0827,
    lng: 80.2707,
    popularLocalities: ['Adyar', 'OMR', 'Boat Club Road'],
  },
  {
    city: 'Kolkata',
    state: 'West Bengal',
    lat: 22.5726,
    lng: 88.3639,
    popularLocalities: ['Ballygunge', 'New Town', 'Alipore'],
  },
  {
    city: 'Lucknow',
    state: 'Uttar Pradesh',
    lat: 26.8467,
    lng: 80.9462,
    popularLocalities: ['Gomti Nagar', 'Hazratganj', 'Shaheed Path'],
  },
  {
    city: 'Indore',
    state: 'Madhya Pradesh',
    lat: 22.7196,
    lng: 75.8577,
    popularLocalities: ['Vijay Nagar', 'Super Corridor', 'AB Road'],
  },
  {
    city: 'Chandigarh',
    state: 'Chandigarh',
    lat: 30.7333,
    lng: 76.7794,
    popularLocalities: ['Sector 9', 'Sector 17', 'Sector 35'],
  },
  {
    city: 'Goa',
    state: 'Goa',
    lat: 15.5527,
    lng: 73.7603,
    popularLocalities: ['Assagao Ridge', 'Candolim Cliffside'],
  },
  {
    city: 'Alibaug',
    state: 'Maharashtra',
    lat: 18.6414,
    lng: 72.8722,
    popularLocalities: ['Awas Beachfront'],
  },
  {
    city: 'Udaipur',
    state: 'Rajasthan',
    lat: 24.5854,
    lng: 73.7125,
    popularLocalities: ['Fateh Sagar Ridge'],
  },
  {
    city: 'Lonavala',
    state: 'Maharashtra',
    lat: 18.7557,
    lng: 73.4091,
    popularLocalities: ['Tungarli Hills'],
  },
];

export const BHK_OPTIONS: BhkOption[] = [
  '1 RK',
  '1 BHK',
  '2 BHK',
  '3 BHK',
  '4 BHK',
  '5+ BHK',
];

export const PROPERTY_TYPES: PropertyCategory[] = [
  'Apartment',
  'Flat',
  'Villa',
  'Independent House',
  'Builder Floor',
  'Penthouse',
  'Residential Plot',
  'Studio Apartment',
  'Commercial Property',
];

export const FURNISHING_OPTIONS: FurnishingStatus[] = [
  'Furnished',
  'Semi-Furnished',
  'Unfurnished',
];

export const LISTING_TYPES: ListingType[] = [
  'Ready to Move',
  'Under Construction',
  'New Launch',
  'Resale',
];

export interface BudgetBracket {
  id: string;
  label: string;
  minLakh: number;
  maxLakh: number | null;
}

export const BUDGET_BRACKETS: BudgetBracket[] = [
  { id: '', label: 'Any budget', minLakh: 0, maxLakh: null },
  { id: 'under-20l', label: 'Under ₹20 Lakh', minLakh: 0, maxLakh: 20 },
  { id: '20-40l', label: '₹20–40 Lakh', minLakh: 20, maxLakh: 40 },
  { id: '40-60l', label: '₹40–60 Lakh', minLakh: 40, maxLakh: 60 },
  { id: '60-80l', label: '₹60–80 Lakh', minLakh: 60, maxLakh: 80 },
  { id: '80l-1cr', label: '₹80 Lakh–₹1 Cr', minLakh: 80, maxLakh: 100 },
  { id: '1-2cr', label: '₹1–2 Crore', minLakh: 100, maxLakh: 200 },
  { id: '2cr-plus', label: '₹2 Crore+', minLakh: 200, maxLakh: null },
];

export const POPULAR_SEARCHES = [
  'Kota',
  'Talwandi, Kota',
  'Whitefield, Bengaluru',
  'Bandra West, Mumbai',
  'Gachibowli, Hyderabad',
  'Golf Course Road, Gurugram',
  'Vaishali Nagar, Jaipur',
  'Sector 62, Noida',
];

export function formatINRFromCr(priceCr: number): string {
  const lakhs = priceCr * 100;
  if (lakhs < 100) {
    const rounded = Math.round(lakhs * 10) / 10;
    return `₹${rounded.toLocaleString('en-IN', {
      minimumFractionDigits: rounded % 1 === 0 ? 0 : 1,
      maximumFractionDigits: 1,
    })} Lakh`;
  }
  const roundedCr = Math.round(priceCr * 100) / 100;
  return `₹${roundedCr.toLocaleString('en-IN', {
    minimumFractionDigits: roundedCr % 1 === 0 ? 0 : roundedCr % 0.1 === 0 ? 1 : 2,
    maximumFractionDigits: 2,
  })} Cr`;
}

export function getBudgetBoundsLakh(
  budgetBracket: string,
  customMinLakh: string,
  customMaxLakh: string
): { min: number; max: number } {
  const bracket = BUDGET_BRACKETS.find((b) => b.id === budgetBracket);
  const bMin = bracket ? bracket.minLakh : 0;
  const bMax = bracket && bracket.maxLakh !== null ? bracket.maxLakh : Infinity;

  const cMin = customMinLakh.trim() !== '' ? Number(customMinLakh) : NaN;
  const cMax = customMaxLakh.trim() !== '' ? Number(customMaxLakh) : NaN;

  return {
    min: Number.isFinite(cMin) && cMin >= 0 ? cMin : bMin,
    max: Number.isFinite(cMax) && cMax > 0 ? cMax : bMax,
  };
}
