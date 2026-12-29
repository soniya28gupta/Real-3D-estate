import type {
  BookingRecord,
  ChatMessage,
  EnquiryRecord,
  FurnishingStatus,
  LocationSuggestion,
  Property,
  PropertyAvailability,
} from '../types/property.ts';

export interface PropertiesResponse {
  properties: Property[];
  total: number;
  filteredTotal: number;
  lastUpdated: string;
  dataSource: 'sample' | 'verified';
  verifiedLive: boolean;
}

export async function fetchProperties(signal?: AbortSignal): Promise<PropertiesResponse> {
  const res = await fetch('/api/properties', { signal, cache: 'no-store' });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Unable to load listings.' }));
    throw new Error(err.error || `HTTP ${res.status}`);
  }
  return (await res.json()) as PropertiesResponse;
}

export async function fetchLocationSuggestions(
  q: string,
  signal?: AbortSignal
): Promise<LocationSuggestion[]> {
  const res = await fetch(`/api/locations?q=${encodeURIComponent(q)}`, { signal });
  if (!res.ok) return [];
  const data = await res.json().catch(() => ({ suggestions: [] }));
  return Array.isArray(data.suggestions) ? (data.suggestions as LocationSuggestion[]) : [];
}

export async function updatePropertyListing(
  id: string,
  patch: {
    priceCr?: number;
    availability?: PropertyAvailability;
    furnishing?: FurnishingStatus;
  }
): Promise<{ property: Property; lastUpdated: string }> {
  const res = await fetch(`/api/properties/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  });
  const data = await res.json().catch(() => ({ error: 'Update failed.' }));
  if (!res.ok) {
    throw new Error(data.error || `HTTP ${res.status}`);
  }
  return data as { property: Property; lastUpdated: string };
}

export interface BookingPayload {
  propertyId: string;
  propertyName: string;
  name: string;
  email: string;
  phone: string;
  date: string;
  time: string;
  message: string;
}

export async function submitBooking(
  payload: BookingPayload
): Promise<{ booking: BookingRecord; message: string }> {
  const res = await fetch('/api/bookings', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({ error: 'Unable to submit booking.' }));
  if (!res.ok) {
    throw new Error(data.error || `HTTP ${res.status}`);
  }
  return data as { booking: BookingRecord; message: string };
}

export interface EnquiryPayload {
  propertyId: string;
  propertyName: string;
  name: string;
  email: string;
  phone: string;
  message: string;
}

export async function submitEnquiry(
  payload: EnquiryPayload
): Promise<{ enquiry: EnquiryRecord; message: string }> {
  const res = await fetch('/api/enquiries', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({ error: 'Unable to submit enquiry.' }));
  if (!res.ok) {
    throw new Error(data.error || `HTTP ${res.status}`);
  }
  return data as { enquiry: EnquiryRecord; message: string };
}

export async function fetchBookings(signal?: AbortSignal): Promise<{
  bookings: BookingRecord[];
  enquiries: EnquiryRecord[];
  total: number;
  lastUpdated: string;
}> {
  const res = await fetch('/api/bookings', { signal, cache: 'no-store' });
  const data = await res.json().catch(() => ({ error: 'Unable to load bookings.' }));
  if (!res.ok) {
    throw new Error(data.error || `HTTP ${res.status}`);
  }
  return data;
}

export async function sendCatalogQuery(q: string): Promise<{
  reply: string;
  matches: NonNullable<ChatMessage['matches']>;
}> {
  const res = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ q }),
  });
  const data = await res.json().catch(() => ({ error: 'Search helper is unavailable.' }));
  if (!res.ok) {
    throw new Error(data.error || `HTTP ${res.status}`);
  }
  return data;
}

export { formatINRFromCr as formatCr } from '../data/indianLocations.ts';

export function formatRelativeTime(iso: string): string {
  const diffSec = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 15) return 'Just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.round(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.round(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return new Date(iso).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}
