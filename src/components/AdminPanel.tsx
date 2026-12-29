import React, { useEffect, useState } from 'react';
import { RefreshCw, X } from 'lucide-react';
import type {
  BookingRecord,
  EnquiryRecord,
  FurnishingStatus,
  Property,
  PropertyAvailability,
} from '../types/property.ts';
import { fetchBookings, formatCr, updatePropertyListing } from '../services/api.ts';

interface AdminPanelProps {
  open: boolean;
  onClose: () => void;
  properties: Property[];
  onPropertyUpdated: (updated: Property, lastUpdated: string) => void;
}

export const AdminPanel: React.FC<AdminPanelProps> = ({
  open,
  onClose,
  properties,
  onPropertyUpdated,
}) => {
  const [tab, setTab] = useState<'listings' | 'bookings' | 'enquiries'>('listings');
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [enquiries, setEnquiries] = useState<EnquiryRecord[]>([]);
  const [loadingBookings, setLoadingBookings] = useState(false);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadBookings = async () => {
    setLoadingBookings(true);
    setError(null);
    try {
      const res = await fetchBookings();
      setBookings(res.bookings || []);
      setEnquiries(res.enquiries || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load requests.');
    } finally {
      setLoadingBookings(false);
    }
  };

  useEffect(() => {
    if (open) {
      loadBookings();
      setFeedback(null);
      setError(null);
    }
  }, [open]);

  if (!open) return null;

  const handleUpdate = async (
    id: string,
    patch: {
      priceCr?: number;
      availability?: PropertyAvailability;
      furnishing?: FurnishingStatus;
    }
  ) => {
    setSavingId(id);
    setError(null);
    setFeedback(null);
    try {
      const res = await updatePropertyListing(id, patch);
      onPropertyUpdated(res.property, res.lastUpdated);
      setFeedback(`Updated ${res.property.name} and broadcast live via SSE.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update failed.');
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Portfolio management console"
      className="fixed inset-0 z-50 flex justify-end bg-[#11100E]/65"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl h-full bg-[#FBF9F5] border-l border-[#E4DDD2] flex flex-col shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="px-6 py-5 border-b border-[#E4DDD2] flex items-center justify-between gap-4 bg-[#F3EFE8]">
          <div>
            <p className="text-[11px] tracking-[0.08em] text-[#8C6526]">
              Backend Admin · Live SSE Broadcast
            </p>
            <h2 className="font-serif text-[28px] leading-tight text-[#191715]">
              Manage Portfolio
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close management panel"
            className="w-10 h-10 inline-flex items-center justify-center border border-[#D8CFC2] hover:bg-[#191715] hover:text-[#FBF9F5] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        <div className="px-6 pt-4 border-b border-[#E4DDD2] flex items-center gap-6 text-[13px] overflow-x-auto">
          <button
            type="button"
            onClick={() => setTab('listings')}
            className={`pb-3 border-b-2 font-medium transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'listings'
                ? 'border-[#191715] text-[#191715]'
                : 'border-transparent text-[#5F584F] hover:text-[#191715]'
            }`}
          >
            Listings ({properties.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('bookings');
              loadBookings();
            }}
            className={`pb-3 border-b-2 font-medium transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'bookings'
                ? 'border-[#191715] text-[#191715]'
                : 'border-transparent text-[#5F584F] hover:text-[#191715]'
            }`}
          >
            Viewings ({bookings.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('enquiries');
              loadBookings();
            }}
            className={`pb-3 border-b-2 font-medium transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'enquiries'
                ? 'border-[#191715] text-[#191715]'
                : 'border-transparent text-[#5F584F] hover:text-[#191715]'
            }`}
          >
            Enquiries ({enquiries.length})
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {feedback && (
            <p
              role="status"
              className="text-[13px] text-[#1F452E] bg-[#EEF5F0] border border-[#2D5A3D]/25 px-4 py-2.5"
            >
              {feedback}
            </p>
          )}
          {error && (
            <p
              role="alert"
              className="text-[13px] text-[#9A3412] bg-[#FEF2F2] border border-[#9A3412]/25 px-4 py-2.5"
            >
              {error}
            </p>
          )}

          {tab === 'listings' && (
            <div className="divide-y divide-[#E4DDD2] border-t border-b border-[#E4DDD2]">
              {properties.map((p) => (
                <div key={p.id} className="py-4 space-y-3">
                  <div className="flex items-baseline justify-between gap-4">
                    <div className="min-w-0">
                      <h3 className="font-serif text-[21px] text-[#191715] leading-snug truncate">
                        {p.name}
                      </h3>
                      <p className="text-[12px] text-[#5F584F]">
                        {p.bhkLabel} · {p.locality}, {p.city} · {formatCr(p.priceCr)} · Updated{' '}
                        {new Date(p.updatedAt).toLocaleTimeString('en-IN', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </p>
                    </div>
                    {savingId === p.id && (
                      <span className="text-[12px] text-[#8C6526] shrink-0">Saving…</span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-[13px]">
                    <label className="block">
                      <span className="block text-[11px] text-[#6E675F] mb-1">
                        Price (₹ Cr, e.g. 0.45 = 45L)
                      </span>
                      <input
                        type="number"
                        step={0.05}
                        min={0.05}
                        max={500}
                        defaultValue={p.priceCr}
                        onBlur={(e) => {
                          const next = Number(e.target.value);
                          if (Number.isFinite(next) && next >= 0.05 && next !== p.priceCr) {
                            handleUpdate(p.id, { priceCr: next });
                          }
                        }}
                        className="w-full bg-[#F3EFE8] border border-[#D8CFC2] px-3 py-2 tabular-nums text-[#191715]"
                      />
                    </label>

                    <label className="block">
                      <span className="block text-[11px] text-[#6E675F] mb-1">Availability</span>
                      <select
                        value={p.availability}
                        onChange={(e) =>
                          handleUpdate(p.id, {
                            availability: e.target.value as PropertyAvailability,
                          })
                        }
                        className="w-full bg-[#F3EFE8] border border-[#D8CFC2] px-3 py-2 text-[#191715] cursor-pointer"
                      >
                        <option value="Available">Available</option>
                        <option value="Reserved">Reserved</option>
                        <option value="Sold">Sold</option>
                      </select>
                    </label>

                    <label className="block">
                      <span className="block text-[11px] text-[#6E675F] mb-1">Furnishing</span>
                      <select
                        value={p.furnishing}
                        onChange={(e) =>
                          handleUpdate(p.id, {
                            furnishing: e.target.value as FurnishingStatus,
                          })
                        }
                        className="w-full bg-[#F3EFE8] border border-[#D8CFC2] px-3 py-2 text-[#191715] cursor-pointer"
                      >
                        <option value="Furnished">Furnished</option>
                        <option value="Semi-Furnished">Semi-Furnished</option>
                        <option value="Unfurnished">Unfurnished</option>
                      </select>
                    </label>
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === 'bookings' && (
            <div>
              <div className="flex justify-end mb-3">
                <button
                  type="button"
                  onClick={loadBookings}
                  className="inline-flex items-center gap-1.5 text-[12px] text-[#5F584F] hover:text-[#191715] cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingBookings ? 'animate-spin' : ''}`} />
                  <span>Refresh requests</span>
                </button>
              </div>
              {bookings.length === 0 ? (
                <div className="py-12 text-center border border-[#E4DDD2] bg-[#F3EFE8]/60 text-[14px] text-[#5F584F]">
                  No viewing requests submitted yet. Submit the Schedule a Visit form on the page to
                  verify live persistence.
                </div>
              ) : (
                <div className="divide-y divide-[#E4DDD2] border-t border-b border-[#E4DDD2]">
                  {bookings.map((bk) => (
                    <div key={bk.id} className="py-4 space-y-1.5 text-[13px]">
                      <div className="flex items-baseline justify-between gap-3">
                        <span className="font-serif text-[20px] text-[#191715]">
                          {bk.propertyName}
                        </span>
                        <span className="font-mono text-[11px] text-[#6E675F]">{bk.id}</span>
                      </div>
                      <p className="text-[#35302B]">
                        {bk.name} · {bk.email} · <span className="tabular-nums">{bk.phone}</span>
                      </p>
                      <p className="text-[#8C6526] tabular-nums">
                        Requested visit: {bk.date} at {bk.time}
                      </p>
                      {bk.message && <p className="text-[#5F584F] italic">“{bk.message}”</p>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'enquiries' && (
            <div>
              <div className="flex justify-end mb-3">
                <button
                  type="button"
                  onClick={loadBookings}
                  className="inline-flex items-center gap-1.5 text-[12px] text-[#5F584F] hover:text-[#191715] cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingBookings ? 'animate-spin' : ''}`} />
                  <span>Refresh enquiries</span>
                </button>
              </div>
              {enquiries.length === 0 ? (
                <div className="py-12 text-center border border-[#E4DDD2] bg-[#F3EFE8]/60 text-[14px] text-[#5F584F]">
                  No direct enquiries submitted yet. Open any residence detail modal and send an
                  enquiry to test live persistence.
                </div>
              ) : (
                <div className="divide-y divide-[#E4DDD2] border-t border-b border-[#E4DDD2]">
                  {enquiries.map((enq) => (
                    <div key={enq.id} className="py-4 space-y-1.5 text-[13px]">
                      <div className="flex items-baseline justify-between gap-3">
                        <span className="font-serif text-[20px] text-[#191715]">
                          {enq.propertyName}
                        </span>
                        <span className="font-mono text-[11px] text-[#6E675F]">{enq.id}</span>
                      </div>
                      <p className="text-[#35302B]">
                        {enq.name} · {enq.email} · <span className="tabular-nums">{enq.phone}</span>
                      </p>
                      <p className="text-[#5F584F]">{enq.message}</p>
                      <p className="text-[11px] text-[#8A8277]">
                        {new Date(enq.createdAt).toLocaleString('en-IN')}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
