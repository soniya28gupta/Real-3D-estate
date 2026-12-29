import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, CheckCircle2, Mail, MapPin, Phone } from 'lucide-react';
import type { BookingRecord, Property } from '../types/property.ts';
import { submitBooking } from '../services/api.ts';
import {
  applyCardTiltAndSpotlight,
  applyMagnetic,
  applySpotlight,
  resetCardTilt,
  resetMagnetic,
} from '../utils/motion.ts';
import { AmbientPrism3D } from './AmbientPrism3D.tsx';

interface BookingSectionProps {
  properties: Property[];
  selectedPropertyId: string;
  onSelectPropertyId: (id: string) => void;
  focusTrigger: number;
}

const ADVISORY_DESKS = [
  { city: 'Mumbai', region: 'West · Bandra & Worli' },
  { city: 'Bengaluru', region: 'South · Whitefield & Indiranagar' },
  { city: 'Jaipur', region: 'North · Vaishali & C-Scheme' },
  { city: 'Kota', region: 'Rajasthan · Talwandi & Vigyan Nagar' },
];

export const BookingSection: React.FC<BookingSectionProps> = ({
  properties,
  selectedPropertyId,
  onSelectPropertyId,
  focusTrigger,
}) => {
  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('11:00');
  const [message, setMessage] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<BookingRecord | null>(null);

  const minDate = new Date().toISOString().slice(0, 10);

  useEffect(() => {
    if (focusTrigger > 0) {
      window.setTimeout(() => {
        nameInputRef.current?.focus({ preventScroll: true });
      }, 450);
    }
  }, [focusTrigger]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    setConfirmation(null);

    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    const trimmedPhone = phone.trim();

    if (trimmedName.length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!/^[0-9+\-\s()]{7,20}$/.test(trimmedPhone)) {
      setError('Please enter a valid phone number.');
      return;
    }
    if (!date || date < minDate) {
      setError('Please choose today or a future viewing date.');
      return;
    }
    if (!time) {
      setError('Please select a preferred time.');
      return;
    }

    const matched = properties.find((p) => p.id === selectedPropertyId);
    setSubmitting(true);
    try {
      const res = await submitBooking({
        propertyId: matched ? matched.id : 'general',
        propertyName: matched ? matched.name : 'General portfolio viewing',
        name: trimmedName,
        email: trimmedEmail,
        phone: trimmedPhone,
        date,
        time,
        message: message.trim(),
      });
      setConfirmation(res.booking);
      setName('');
      setEmail('');
      setPhone('');
      setDate('');
      setTime('11:00');
      setMessage('');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to submit your viewing request. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const conciergeEmail =
    (import.meta.env.VITE_CONCIERGE_EMAIL as string | undefined) || 'concierge@estateverse.example';

  return (
    <section
      id="booking"
      aria-labelledby="booking-heading"
      className="relative overflow-hidden bg-[#FBF9F5] border-b border-[#E4DDD2]"
    >
      <AmbientPrism3D
        size={140}
        tone="light"
        className="hidden lg:block absolute bottom-12 right-12 z-0 opacity-55"
      />
      <div className="relative z-10 mx-auto max-w-[1360px] px-5 sm:px-8 py-20 sm:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
          {/* Left editorial contact column */}
          <div className="lg:col-span-5">
            <p className="text-[12px] tracking-[0.12em] text-[#8C6526] mb-3">
              Private Appointments
            </p>
            <h2
              id="booking-heading"
              className="font-serif text-[clamp(2rem,3.6vw,3.1rem)] font-normal leading-[1.08] text-[#191715]"
            >
              Schedule a Private Viewing
            </h2>
            <p className="mt-4 text-[15px] leading-[1.65] text-[#5F584F] max-w-[44ch]">
              Every appointment is arranged directly with our regional architectural advisor. Select
              a residence and preferred date; requests are saved directly to our server and visible
              inside Portfolio Manage.
            </p>

            {/* Subtle animated 3D regional advisory desk grid */}
            <div className="mt-8 grid grid-cols-2 gap-3">
              {ADVISORY_DESKS.map((desk) => (
                <div
                  key={desk.city}
                  onMouseMove={(e) => applyCardTiltAndSpotlight(e, 5.5, 6.5)}
                  onMouseLeave={resetCardTilt}
                  className="ev-tilt-card ev-spotlight-surface group border border-[#E4DDD2] bg-[#F3EFE8]/55 p-3.5 transition-colors hover:border-[#8C6526]/60 hover:bg-[#FBF9F5]"
                >
                  <p className="relative z-[2] font-serif text-[19px] leading-tight text-[#191715] group-hover:text-[#8C6526] transition-colors">
                    {desk.city}
                  </p>
                  <p className="relative z-[2] mt-0.5 text-[11px] text-[#6E675F]">{desk.region}</p>
                </div>
              ))}
            </div>

            <dl className="mt-8 divide-y divide-[#E4DDD2] border-t border-b border-[#E4DDD2] text-[14px]">
              <div className="py-4 flex items-start gap-3 group">
                <MapPin className="w-4 h-4 text-[#8C6526] mt-0.5 shrink-0 transition-transform duration-300 group-hover:-translate-y-0.5" aria-hidden="true" />
                <div>
                  <dt className="text-[11px] tracking-[0.06em] text-[#6E675F]">Advisory desks</dt>
                  <dd className="text-[#191715] mt-0.5">
                    Mumbai · Goa · Jaipur · Bengaluru · Kota
                  </dd>
                </div>
              </div>
              <div className="py-4 flex items-start gap-3 group">
                <Phone className="w-4 h-4 text-[#8C6526] mt-0.5 shrink-0 transition-transform duration-300 group-hover:-translate-y-0.5" aria-hidden="true" />
                <div>
                  <dt className="text-[11px] tracking-[0.06em] text-[#6E675F]">Direct desk</dt>
                  <dd className="text-[#191715] tabular-nums mt-0.5">+91 22 4000 0140</dd>
                </div>
              </div>
              <div className="py-4 flex items-start gap-3 group">
                <Mail className="w-4 h-4 text-[#8C6526] mt-0.5 shrink-0 transition-transform duration-300 group-hover:-translate-y-0.5" aria-hidden="true" />
                <div>
                  <dt className="text-[11px] tracking-[0.06em] text-[#6E675F]">Email</dt>
                  <dd className="text-[#191715] mt-0.5">{conciergeEmail}</dd>
                </div>
              </div>
            </dl>
          </div>

          {/* Right validated booking form with animated underline focus fields */}
          <div className="lg:col-span-7">
            <form
              onSubmit={handleSubmit}
              noValidate
              onMouseMove={applySpotlight}
              className="ev-spotlight-surface bg-[#F3EFE8] border border-[#E4DDD2] p-6 sm:p-8 space-y-5"
            >
              <div className="relative z-[2] grid grid-cols-1 sm:grid-cols-2 gap-5">
                <label className="ev-field-wrap block sm:col-span-2">
                  <span className="block text-[11px] font-medium tracking-[0.06em] text-[#4A443C] mb-1.5">
                    Residence of interest
                  </span>
                  <select
                    name="propertyId"
                    value={selectedPropertyId}
                    onChange={(e) => onSelectPropertyId(e.target.value)}
                    className="w-full bg-[#FBF9F5] border border-[#D8CFC2] px-4 py-3 text-[15px] text-[#191715] min-h-[46px] cursor-pointer focus:border-[#8C6526] focus:outline-none transition-colors"
                  >
                    <option value="general">General portfolio viewing</option>
                    {properties.map((p) => (
                      <option key={p.id} value={p.id} disabled={p.availability === 'Sold'}>
                        {p.name} — {p.city} ({p.availability})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="ev-field-wrap block">
                  <span className="block text-[11px] font-medium tracking-[0.06em] text-[#4A443C] mb-1.5">
                    Full name *
                  </span>
                  <input
                    ref={nameInputRef}
                    type="text"
                    name="name"
                    autoComplete="name"
                    required
                    maxLength={80}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Rohan Kulkarni"
                    className="w-full bg-[#FBF9F5] border border-[#D8CFC2] px-4 py-3 text-[15px] text-[#191715] placeholder:text-[#8A8277] min-h-[46px] focus:border-[#8C6526] focus:outline-none transition-colors"
                  />
                </label>

                <label className="ev-field-wrap block">
                  <span className="block text-[11px] font-medium tracking-[0.06em] text-[#4A443C] mb-1.5">
                    Email address *
                  </span>
                  <input
                    type="email"
                    name="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@domain.com"
                    className="w-full bg-[#FBF9F5] border border-[#D8CFC2] px-4 py-3 text-[15px] text-[#191715] placeholder:text-[#8A8277] min-h-[46px] focus:border-[#8C6526] focus:outline-none transition-colors"
                  />
                </label>

                <label className="ev-field-wrap block">
                  <span className="block text-[11px] font-medium tracking-[0.06em] text-[#4A443C] mb-1.5">
                    Phone number *
                  </span>
                  <input
                    type="tel"
                    name="phone"
                    autoComplete="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98200 00000"
                    className="w-full bg-[#FBF9F5] border border-[#D8CFC2] px-4 py-3 text-[15px] text-[#191715] placeholder:text-[#8A8277] min-h-[46px] focus:border-[#8C6526] focus:outline-none transition-colors"
                  />
                </label>

                <div className="grid grid-cols-2 gap-3">
                  <label className="ev-field-wrap block">
                    <span className="block text-[11px] font-medium tracking-[0.06em] text-[#4A443C] mb-1.5">
                      Visit date *
                    </span>
                    <input
                      type="date"
                      name="date"
                      min={minDate}
                      required
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className="w-full bg-[#FBF9F5] border border-[#D8CFC2] px-3 py-3 text-[14px] text-[#191715] min-h-[46px] focus:border-[#8C6526] focus:outline-none transition-colors"
                    />
                  </label>
                  <label className="ev-field-wrap block">
                    <span className="block text-[11px] font-medium tracking-[0.06em] text-[#4A443C] mb-1.5">
                      Time *
                    </span>
                    <input
                      type="time"
                      name="time"
                      required
                      value={time}
                      onChange={(e) => setTime(e.target.value)}
                      className="w-full bg-[#FBF9F5] border border-[#D8CFC2] px-3 py-3 text-[14px] text-[#191715] min-h-[46px] focus:border-[#8C6526] focus:outline-none transition-colors"
                    />
                  </label>
                </div>

                <label className="ev-field-wrap block sm:col-span-2">
                  <span className="block text-[11px] font-medium tracking-[0.06em] text-[#4A443C] mb-1.5">
                    Notes or questions (optional)
                  </span>
                  <textarea
                    name="message"
                    rows={3}
                    maxLength={600}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Share preferred language, virtual vs in-person viewing, or specific architectural questions."
                    className="w-full bg-[#FBF9F5] border border-[#D8CFC2] px-4 py-3 text-[15px] text-[#191715] placeholder:text-[#8A8277] focus:border-[#8C6526] focus:outline-none transition-colors"
                  />
                </label>
              </div>

              {error && (
                <p
                  role="alert"
                  className="relative z-[2] animate-fade-up text-[13px] text-[#9A3412] bg-[#FEF2F2] border border-[#9A3412]/25 px-4 py-3"
                >
                  {error}
                </p>
              )}

              {confirmation && (
                <div
                  role="status"
                  className="relative z-[2] ev-success-pop flex items-start gap-3 text-[13px] text-[#1F452E] bg-[#EEF5F0] border border-[#2D5A3D]/25 px-4 py-4"
                >
                  <CheckCircle2 className="w-5 h-5 mt-0.5 shrink-0 text-[#2D5A3D]" aria-hidden="true" />
                  <div>
                    <p className="font-medium text-[14px]">
                      Viewing request saved for {confirmation.propertyName}.
                    </p>
                    <p className="mt-1 text-[#2D5A3D] tabular-nums">
                      Reference: {confirmation.id} · {confirmation.date} at {confirmation.time}
                    </p>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                onMouseMove={(e) => {
                  if (!submitting) applyMagnetic(e, 8, 5);
                }}
                onMouseLeave={resetMagnetic}
                data-cursor="SEND"
                className="relative z-[2] ev-magnetic ev-cta-sheen w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-3.5 bg-[#191715] text-[#FBF9F5] text-[13px] font-medium tracking-[0.02em] hover:bg-[#8C6526] disabled:opacity-60 disabled:cursor-not-allowed transition-colors min-h-[46px] cursor-pointer"
              >
                <span>{submitting ? 'Submitting request…' : 'Request Private Viewing'}</span>
                {!submitting && <ArrowRight className="w-4 h-4" aria-hidden="true" />}
              </button>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
};
