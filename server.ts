import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';
import { INDIAN_CITIES } from './src/data/indianLocations.ts';
import { SEED_PROPERTIES } from './src/data/seedProperties.ts';
import type {
  BookingRecord,
  EnquiryRecord,
  FurnishingStatus,
  LocationSuggestion,
  Property,
  PropertyAvailability,
} from './src/types/property.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.resolve(__dirname, 'data');
const STORE_PATH = path.join(DATA_DIR, 'estateverse-store.json');
const SCHEMA_VERSION = 2;

interface StoreData {
  schemaVersion: number;
  properties: Property[];
  bookings: BookingRecord[];
  enquiries: EnquiryRecord[];
  lastUpdated: string;
}

function loadStore(): StoreData {
  try {
    if (fs.existsSync(STORE_PATH)) {
      const raw = fs.readFileSync(STORE_PATH, 'utf8');
      const parsed = JSON.parse(raw) as Partial<StoreData>;
      if (
        parsed.schemaVersion === SCHEMA_VERSION &&
        Array.isArray(parsed.properties) &&
        parsed.properties.length > 0
      ) {
        return {
          schemaVersion: SCHEMA_VERSION,
          properties: parsed.properties,
          bookings: Array.isArray(parsed.bookings) ? parsed.bookings : [],
          enquiries: Array.isArray(parsed.enquiries) ? parsed.enquiries : [],
          lastUpdated: parsed.lastUpdated || new Date().toISOString(),
        };
      }
      // Preserve any real user bookings/enquiries when upgrading schema version
      const preservedBookings = Array.isArray(parsed.bookings) ? parsed.bookings : [];
      const preservedEnquiries = Array.isArray(parsed.enquiries) ? parsed.enquiries : [];
      const upgraded: StoreData = {
        schemaVersion: SCHEMA_VERSION,
        properties: SEED_PROPERTIES.map((p) => ({ ...p })),
        bookings: preservedBookings,
        enquiries: preservedEnquiries,
        lastUpdated: new Date().toISOString(),
      };
      persistStore(upgraded);
      return upgraded;
    }
  } catch (err) {
    console.error('[store] Failed to read store, re-seeding:', err);
  }

  const seeded: StoreData = {
    schemaVersion: SCHEMA_VERSION,
    properties: SEED_PROPERTIES.map((p) => ({ ...p })),
    bookings: [],
    enquiries: [],
    lastUpdated: new Date().toISOString(),
  };
  persistStore(seeded);
  return seeded;
}

function persistStore(data: StoreData) {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(STORE_PATH, JSON.stringify(data, null, 2), 'utf8');
  } catch (err) {
    console.error('[store] Failed to persist store:', err);
  }
}

const store = loadStore();

// Connected SSE clients for live property & booking updates
const sseClients = new Set<express.Response>();

function broadcast(event: string, payload: unknown) {
  const frame = `event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const res of sseClients) {
    try {
      res.write(frame);
    } catch {
      sseClients.delete(res);
    }
  }
}

function buildLocationSuggestions(rawQ: string): LocationSuggestion[] {
  const q = rawQ.trim().toLowerCase();
  const out: LocationSuggestion[] = [];
  const seen = new Set<string>();

  const cityCounts: Record<string, number> = {};
  const stateCounts: Record<string, number> = {};
  const localityCounts: Record<string, { count: number; city: string; state: string; coords: { lat: number; lng: number } }> = {};

  for (const p of store.properties) {
    cityCounts[p.city] = (cityCounts[p.city] || 0) + 1;
    stateCounts[p.state] = (stateCounts[p.state] || 0) + 1;
    const locKey = `${p.locality}__${p.city}`;
    if (!localityCounts[locKey]) {
      localityCounts[locKey] = {
        count: 0,
        city: p.city,
        state: p.state,
        coords: { lat: p.coordinates.lat, lng: p.coordinates.lng },
      };
    }
    localityCounts[locKey].count += 1;
  }

  for (const meta of INDIAN_CITIES) {
    const cityHay = `${meta.city} ${meta.state}`.toLowerCase();
    if (!q || cityHay.includes(q)) {
      const k = `city:${meta.city}`;
      if (!seen.has(k)) {
        seen.add(k);
        out.push({
          key: k,
          label: meta.city,
          sublabel: `${meta.state} · India`,
          type: 'city',
          city: meta.city,
          state: meta.state,
          queryValue: meta.city,
          count: cityCounts[meta.city] || 0,
          coordinates: { lat: meta.lat, lng: meta.lng },
        });
      }
    }

    for (const loc of meta.popularLocalities) {
      const locHay = `${loc}, ${meta.city} ${meta.state}`.toLowerCase();
      if (q && locHay.includes(q)) {
        const k = `loc:${loc}:${meta.city}`;
        if (!seen.has(k)) {
          seen.add(k);
          const stats = localityCounts[`${loc}__${meta.city}`];
          out.push({
            key: k,
            label: `${loc}, ${meta.city}`,
            sublabel: `${meta.state} · Locality`,
            type: 'locality',
            city: meta.city,
            state: meta.state,
            queryValue: `${loc}, ${meta.city}`,
            count: stats?.count || 0,
            coordinates: stats?.coords || { lat: meta.lat, lng: meta.lng },
          });
        }
      }
    }
  }

  if (q) {
    for (const p of store.properties) {
      if (p.pincode.startsWith(q)) {
        const k = `pin:${p.pincode}`;
        if (!seen.has(k)) {
          seen.add(k);
          out.push({
            key: k,
            label: p.pincode,
            sublabel: `${p.locality}, ${p.city} · PIN`,
            type: 'pincode',
            city: p.city,
            state: p.state,
            queryValue: p.pincode,
            count: store.properties.filter((x) => x.pincode === p.pincode).length,
            coordinates: { lat: p.coordinates.lat, lng: p.coordinates.lng },
          });
        }
      }
    }

    for (const [st, cnt] of Object.entries(stateCounts)) {
      if (st.toLowerCase().includes(q)) {
        const k = `state:${st}`;
        if (!seen.has(k)) {
          seen.add(k);
          out.push({
            key: k,
            label: st,
            sublabel: 'State · India',
            type: 'state',
            state: st,
            queryValue: st,
            count: cnt,
          });
        }
      }
    }
  }

  return out.sort((a, b) => b.count - a.count || a.label.localeCompare(b.label)).slice(0, 10);
}

function filterAndSortProperties(
  items: Property[],
  query: Record<string, string | undefined>
): Property[] {
  const q = (query.q || '').trim().toLowerCase();
  const state = (query.state || '').trim().toLowerCase();
  const city = (query.city || '').trim().toLowerCase();
  const category = (query.category || '').trim().toLowerCase();
  const bhks = (query.bhks || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const minLakh = Number(query.minPriceLakh || 0);
  const maxLakh = query.maxPriceLakh ? Number(query.maxPriceLakh) : Infinity;
  const furnishing = (query.furnishing || '').trim().toLowerCase();
  const listingType = (query.listingType || '').trim().toLowerCase();
  const availability = (query.availability || '').trim().toLowerCase();
  const ownerListedOnly = query.ownerListedOnly === 'true';
  const sort = query.sort || 'relevant';

  const tokens = q ? q.split(/[\s,]+/).filter(Boolean) : [];

  const filtered = items.filter((p) => {
    if (tokens.length > 0) {
      const hay = `${p.name} ${p.locality} ${p.city} ${p.state} ${p.country} ${p.pincode} ${p.nearbyLandmarks.join(' ')} ${p.category} ${p.bhkLabel}`.toLowerCase();
      if (!tokens.every((t) => hay.includes(t))) return false;
    }
    if (state && p.state.toLowerCase() !== state) return false;
    if (city && p.city.toLowerCase() !== city) return false;
    if (category && p.category.toLowerCase() !== category) return false;
    if (bhks.length > 0 && !bhks.includes(p.bhkLabel)) return false;
    const priceLakh = p.priceCr * 100;
    if (minLakh > 0 && priceLakh < minLakh) return false;
    if (Number.isFinite(maxLakh) && maxLakh > 0 && priceLakh > maxLakh) return false;
    if (furnishing && p.furnishing.toLowerCase() !== furnishing) return false;
    if (listingType && p.listingType.toLowerCase() !== listingType) return false;
    if (availability && p.availability.toLowerCase() !== availability) return false;
    if (ownerListedOnly && !p.ownerListed) return false;
    return true;
  });

  const sorted = [...filtered];
  if (sort === 'price-asc') sorted.sort((a, b) => a.priceCr - b.priceCr);
  else if (sort === 'price-desc') sorted.sort((a, b) => b.priceCr - a.priceCr);
  else if (sort === 'area-desc') sorted.sort((a, b) => b.areaSqFt - a.areaSqFt);
  else if (sort === 'newest') {
    sorted.sort((a, b) => new Date(b.listedAt).getTime() - new Date(a.listedAt).getTime());
  } else if (sort === 'updated-desc') {
    sorted.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  }
  return sorted;
}

function formatINR(priceCr: number): string {
  const lakhs = priceCr * 100;
  if (lakhs < 100) return `₹${Math.round(lakhs * 10) / 10} Lakh`;
  return `₹${Math.round(priceCr * 100) / 100} Cr`;
}

function handleCatalogChat(rawQuery: string) {
  const q = rawQuery.trim();
  const lower = q.toLowerCase();

  const bhkMatch = lower.match(/(\d+)\s*(rk|bed|beds|bedroom|bedrooms|bhk)/);
  const requestedRk = Boolean(bhkMatch && bhkMatch[2] === 'rk');
  const requestedBhk = bhkMatch && !requestedRk ? Number(bhkMatch[1]) : 0;

  const budgetMatch = lower.match(/(?:under|below|max|upto|up to)?\s*(\d+(?:\.\d+)?)\s*(cr|crore|crores|lakh|lakhs)/);
  const maxBudgetCr = budgetMatch
    ? budgetMatch[2].startsWith('lakh')
      ? Number(budgetMatch[1]) / 100
      : Number(budgetMatch[1])
    : 0;

  const cities = Array.from(new Set(store.properties.map((p) => p.city)));
  const matchedCity = cities.find((c) => lower.includes(c.toLowerCase()));
  const matchedLocality = store.properties
    .map((p) => p.locality)
    .find((l) => lower.includes(l.toLowerCase()));

  if (
    !requestedRk &&
    !requestedBhk &&
    !maxBudgetCr &&
    !matchedCity &&
    !matchedLocality &&
    !lower.includes('villa') &&
    !lower.includes('flat') &&
    !lower.includes('apartment') &&
    !lower.includes('plot')
  ) {
    return {
      reply:
        'Try specifying a city, locality, BHK, or budget—for example: "3 BHK in Kota under 1 crore" or "2 BHK in Mumbai" or "Villa in Goa".',
      matches: [],
    };
  }

  const results = store.properties
    .filter((p) => {
      if (requestedRk && p.bhkLabel !== '1 RK') return false;
      if (requestedBhk && p.bhk !== requestedBhk && !(requestedBhk >= 5 && p.bhk >= 5)) return false;
      if (maxBudgetCr && p.priceCr > maxBudgetCr) return false;
      if (matchedCity && p.city !== matchedCity) return false;
      if (matchedLocality && p.locality !== matchedLocality) return false;
      if (p.availability === 'Sold' && !lower.includes('sold')) return false;
      return true;
    })
    .slice(0, 5);

  if (results.length === 0) {
    return {
      reply:
        'No current sample listings match all of those filters. Try widening your budget or searching a neighbouring city.',
      matches: [],
    };
  }

  const lines = results.map(
    (p) =>
      `${p.name} · ${p.locality}, ${p.city} — ${p.bhkLabel}, ${p.areaSqFt.toLocaleString('en-IN')} sq. ft., ${formatINR(p.priceCr)} (${p.listingType})`
  );

  return {
    reply: `Found ${results.length} matching sample listing${results.length > 1 ? 's' : ''}:\n${lines.join('\n')}\n\nSelect any property below to inspect details or schedule a viewing.`,
    matches: results.map((p) => ({
      id: p.id,
      name: p.name,
      locality: p.locality,
      city: p.city,
      bhkLabel: p.bhkLabel,
      priceCr: p.priceCr,
      availability: p.availability,
    })),
  };
}

function validateAndCreateBooking(input: Record<string, unknown>) {
  const name = String(input.name || '').trim();
  const email = String(input.email || '').trim().toLowerCase();
  const phone = String(input.phone || '').trim();
  const date = String(input.date || '').trim();
  const time = String(input.time || '').trim();
  const message = String(input.message || '').trim().slice(0, 600);
  const rawPropertyId = String(input.propertyId || '').trim();
  const rawPropertyName = String(input.villa || input.propertyName || '').trim();

  if (name.length < 2 || name.length > 80) {
    return { ok: false, status: 400, error: 'Please provide your full name (2–80 characters).' };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, status: 400, error: 'Please enter a valid email address.' };
  }
  if (!/^[0-9+\-\s()]{7,20}$/.test(phone)) {
    return { ok: false, status: 400, error: 'Please enter a valid Indian or international phone number.' };
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return { ok: false, status: 400, error: 'Please choose a valid viewing date.' };
  }
  const todayStr = new Date().toISOString().slice(0, 10);
  if (date < todayStr) {
    return { ok: false, status: 400, error: 'Viewing date cannot be in the past.' };
  }
  if (!/^\d{2}:\d{2}$/.test(time)) {
    return { ok: false, status: 400, error: 'Please select a preferred viewing time.' };
  }

  const matchedProp = store.properties.find(
    (p) => p.id === rawPropertyId || p.name === rawPropertyName
  );
  const propertyId = matchedProp ? matchedProp.id : 'general';
  const propertyName = matchedProp ? matchedProp.name : rawPropertyName || 'General portfolio viewing';

  const now = Date.now();
  const duplicate = store.bookings.find(
    (b) =>
      b.email === email &&
      b.propertyId === propertyId &&
      b.date === date &&
      b.time === time &&
      now - new Date(b.createdAt).getTime() < 5 * 60 * 1000
  );
  if (duplicate) {
    return {
      ok: false,
      status: 409,
      error: 'A viewing request for this exact residence and time slot was already received.',
    };
  }

  const booking: BookingRecord = {
    id: `bk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    propertyId,
    propertyName,
    name,
    email,
    phone,
    date,
    time,
    message,
    createdAt: new Date().toISOString(),
    status: 'Received',
  };

  store.bookings.unshift(booking);
  store.lastUpdated = new Date().toISOString();
  persistStore(store);
  broadcast('booking-created', { bookingCount: store.bookings.length, latestBooking: booking });

  return { ok: true, status: 201, booking };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '100kb' }));

  // SSE stream endpoint for real-time updates
  app.get('/api/properties/stream', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    res.write(
      `event: connected\ndata: ${JSON.stringify({
        connectedAt: new Date().toISOString(),
        lastUpdated: store.lastUpdated,
        count: store.properties.length,
      })}\n\n`
    );

    sseClients.add(res);
    const heartbeat = setInterval(() => {
      try {
        res.write(`event: heartbeat\ndata: ${JSON.stringify({ ts: new Date().toISOString() })}\n\n`);
      } catch {
        clearInterval(heartbeat);
        sseClients.delete(res);
      }
    }, 25000);

    req.on('close', () => {
      clearInterval(heartbeat);
      sseClients.delete(res);
    });
  });

  // Location autocomplete endpoint
  app.get('/api/locations', (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    res.json({ suggestions: buildLocationSuggestions(q) });
  });

  // Primary REST API: GET /api/properties
  app.get('/api/properties', (req, res) => {
    const query: Record<string, string | undefined> = {};
    for (const [key, val] of Object.entries(req.query)) {
      if (typeof val === 'string') query[key] = val;
    }
    const items = filterAndSortProperties(store.properties, query);
    res.json({
      properties: items,
      total: store.properties.length,
      filteredTotal: items.length,
      lastUpdated: store.lastUpdated,
      dataSource: 'sample',
      verifiedLive: false,
    });
  });

  // Update listing (Admin console) -> broadcasts live via SSE
  app.patch('/api/properties/:id', (req, res) => {
    const idx = store.properties.findIndex((p) => p.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Property not found.' });
      return;
    }

    const current = store.properties[idx];
    const body = (req.body || {}) as Partial<Property>;
    const allowedAvailability: PropertyAvailability[] = ['Available', 'Reserved', 'Sold'];
    const allowedFurnishing: FurnishingStatus[] = ['Furnished', 'Semi-Furnished', 'Unfurnished'];

    let nextPrice = current.priceCr;
    if (body.priceCr !== undefined) {
      const parsed = Number(body.priceCr);
      if (!Number.isFinite(parsed) || parsed < 0.05 || parsed > 500) {
        res.status(400).json({ error: 'Price must be between ₹5 Lakh (0.05 Cr) and ₹500 Cr.' });
        return;
      }
      nextPrice = Math.round(parsed * 1000) / 1000;
    }

    let nextAvailability = current.availability;
    if (body.availability !== undefined) {
      if (!allowedAvailability.includes(body.availability)) {
        res.status(400).json({ error: 'Invalid availability status.' });
        return;
      }
      nextAvailability = body.availability;
    }

    let nextFurnishing = current.furnishing;
    if (body.furnishing !== undefined) {
      if (!allowedFurnishing.includes(body.furnishing)) {
        res.status(400).json({ error: 'Invalid furnishing status.' });
        return;
      }
      nextFurnishing = body.furnishing;
    }

    const updated: Property = {
      ...current,
      priceCr: nextPrice,
      availability: nextAvailability,
      furnishing: nextFurnishing,
      updatedAt: new Date().toISOString(),
    };

    store.properties[idx] = updated;
    store.lastUpdated = updated.updatedAt;
    persistStore(store);

    broadcast('properties-updated', { property: updated, lastUpdated: store.lastUpdated });
    res.json({ property: updated, lastUpdated: store.lastUpdated });
  });

  // Bookings & Enquiries
  app.get('/api/bookings', (_req, res) => {
    res.json({
      bookings: store.bookings,
      enquiries: store.enquiries,
      total: store.bookings.length,
      lastUpdated: store.lastUpdated,
    });
  });

  app.post('/api/bookings', (req, res) => {
    const result = validateAndCreateBooking((req.body || {}) as Record<string, unknown>);
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.status(201).json({
      booking: result.booking,
      message: `Viewing request #${result.booking!.id} saved for ${result.booking!.propertyName}.`,
    });
  });

  app.post('/api/enquiries', (req, res) => {
    const input = (req.body || {}) as Record<string, unknown>;
    const name = String(input.name || '').trim();
    const email = String(input.email || '').trim().toLowerCase();
    const phone = String(input.phone || '').trim();
    const message = String(input.message || '').trim().slice(0, 600);
    const propertyId = String(input.propertyId || '').trim();
    const propertyName = String(input.propertyName || 'General enquiry').trim();

    if (name.length < 2 || name.length > 80) {
      res.status(400).json({ error: 'Please enter your name.' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (!/^[0-9+\-\s()]{7,20}$/.test(phone)) {
      res.status(400).json({ error: 'Please enter a valid phone number.' });
      return;
    }
    if (message.length < 5) {
      res.status(400).json({ error: 'Please include a short enquiry message.' });
      return;
    }

    const enquiry: EnquiryRecord = {
      id: `enq_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      propertyId,
      propertyName,
      name,
      email,
      phone,
      message,
      createdAt: new Date().toISOString(),
    };
    store.enquiries.unshift(enquiry);
    store.lastUpdated = enquiry.createdAt;
    persistStore(store);

    res.status(201).json({
      enquiry,
      message: `Enquiry #${enquiry.id} saved for ${enquiry.propertyName}.`,
    });
  });

  // Catalog search helper endpoint
  app.post('/api/chat', (req, res) => {
    const q = String(req.body?.q || '').trim().slice(0, 400);
    if (!q) {
      res.status(400).json({ error: 'Please enter a search query.' });
      return;
    }
    res.json(handleCatalogChat(q));
  });

  // Backwards-compatible legacy API endpoint (/api?a=...)
  app.all('/api', (req, res) => {
    const action = String(req.query.a || '');
    if (action === 'villas') {
      res.json({
        properties: store.properties,
        villas: store.properties.map((p) => [
          p.name,
          p.city,
          p.category,
          p.bhk,
          p.bathrooms,
          p.areaSqFt,
          p.priceCr,
          p.images[0],
          p.availability,
          p.description,
          p.locality,
          p.amenities.join(', '),
        ]),
        lastUpdated: store.lastUpdated,
        dataSource: 'sample',
      });
      return;
    }
    if (action === 'book' && req.method === 'POST') {
      const result = validateAndCreateBooking((req.body || {}) as Record<string, unknown>);
      if (!result.ok) {
        res.status(result.status).json({ error: result.error });
        return;
      }
      res.status(201).json({ ok: true, booking: result.booking });
      return;
    }
    if (action === 'chat' && req.method === 'POST') {
      const q = String(req.body?.q || '').trim().slice(0, 400);
      res.json(handleCatalogChat(q));
      return;
    }
    res.status(404).json({ error: 'Unknown API action.' });
  });

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      schemaVersion: store.schemaVersion,
      lastUpdated: store.lastUpdated,
      properties: store.properties.length,
    });
  });

  // Immutable caching for timestamped image assets so repeat visits paint instantly
  app.use('/src/assets/images', (_req, res, next) => {
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    next();
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(
      express.static(distDir, {
        maxAge: '1y',
        immutable: true,
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('.html')) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      })
    );
    app.use((req, res) => {
      if (req.path.startsWith('/api')) {
        res.status(404).json({ error: 'API route not found.' });
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`EstateVerse server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start EstateVerse server:', err);
  process.exit(1);
});
