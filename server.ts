import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import express, { type NextFunction, type Request, type Response } from 'express';
import { GoogleGenAI, Type } from '@google/genai';
import { createFallbackAirQuality, createFallbackAirQualityHistory, PRESET_CITIES } from './src/data/catalog.ts';
import { aggregateHourlyToDailyHistory, assessWinterSmogConditions, buildDetectedCityLocation } from './src/utils/airQuality.ts';
import type { AirQualityData, AirQualityHistoryData, CityLocation, PlanItem, ReductionActionLog, UserProfile } from './src/types/air.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const DB_PATH = path.resolve(__dirname, process.env.SQLITE_DB_PATH || './data/breathe-right.db');

function formatAiErrorMessage(err: unknown, fallback: string): string {
  const raw = err instanceof Error ? err.message : fallback;
  const trimmed = raw.trim();
  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed) as { error?: { message?: string }; message?: string };
      const inner = parsed?.error?.message || parsed?.message;
      if (typeof inner === 'string' && inner.trim()) {
        return inner.trim();
      }
    } catch {
      // fall through to raw message
    }
  }
  return raw;
}

fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
const db = new DatabaseSync(DB_PATH);

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS profiles (
    user_id TEXT PRIMARY KEY,
    data_json TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS saved_cities (
    user_id TEXT NOT NULL,
    city_id TEXT NOT NULL,
    data_json TEXT NOT NULL,
    created_at TEXT NOT NULL,
    PRIMARY KEY (user_id, city_id)
  );
  CREATE TABLE IF NOT EXISTS plans (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    data_json TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS action_logs (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    data_json TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
`);

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, stored: string): boolean {
  const [salt, hashHex] = stored.split(':');
  if (!salt || !hashHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(hashHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

interface SessionPayload {
  uid: string;
  email: string;
  exp: number;
}

function signSessionToken(payload: SessionPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifySessionToken(token: string): SessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (!parsed.uid || !parsed.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

interface AuthedRequest extends Request {
  session?: SessionPayload;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const session = verifySessionToken(token);
  if (!session) {
    res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
    return;
  }
  req.session = session;
  next();
}

const aqiCache = new Map<string, { data: AirQualityData; expiresAt: number }>();
const historyCache = new Map<string, { data: AirQualityHistoryData; expiresAt: number }>();
const aiResponseCache = new Map<string, { payload: unknown; expiresAt: number }>();
const aiRateLimitWindow = new Map<string, { count: number; resetAt: number }>();

function checkAiRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = aiRateLimitWindow.get(ip);
  if (!entry || entry.resetAt <= now) {
    aiRateLimitWindow.set(ip, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (entry.count >= 20) {
    return false;
  }
  entry.count += 1;
  return true;
}

function getCachedAiResponse<T>(key: string): T | null {
  const entry = aiResponseCache.get(key);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    aiResponseCache.delete(key);
    return null;
  }
  return entry.payload as T;
}

function setCachedAiResponse(key: string, payload: unknown): void {
  if (aiResponseCache.size >= 100) {
    const firstKey = aiResponseCache.keys().next().value;
    if (firstKey) aiResponseCache.delete(firstKey);
  }
  aiResponseCache.set(key, { payload, expiresAt: Date.now() + 5 * 60_000 });
}

async function fetchJsonWithTimeout(url: string, timeoutMs = 6000): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetch(url, { signal: controller.signal });
    if (!resp.ok) {
      throw new Error(`Upstream HTTP ${resp.status}`);
    }
    return await resp.json();
  } finally {
    clearTimeout(timer);
  }
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '512kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'breathe-right-ai' });
  });

  // --- Live Air Quality & Weather Proxy (Open-Meteo CAMS + Forecast) ---
  app.get('/api/air-quality', async (req, res) => {
    const lat = Number(req.query.lat);
    const lon = Number(req.query.lon);
    const name = typeof req.query.name === 'string' && req.query.name.trim() ? req.query.name.trim().slice(0, 80) : 'Selected Location';
    const country = typeof req.query.country === 'string' && req.query.country.trim() ? req.query.country.trim().slice(0, 80) : '';
    const id = typeof req.query.id === 'string' && req.query.id.trim() ? req.query.id.trim().slice(0, 80) : `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;

    if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
      res.status(400).json({ error: 'Valid latitude and longitude coordinates are required.' });
      return;
    }

    const location: CityLocation = { id, name, country: country || 'Global', lat, lon };
    const cacheKey = `${lat.toFixed(2)},${lon.toFixed(2)}`;
    const cached = aqiCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      res.json({
        ...cached.data,
        location,
      });
      return;
    }

    try {
      const aqUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&current=us_aqi,european_aqi,pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone&hourly=us_aqi,european_aqi,pm10,pm2_5,nitrogen_dioxide,ozone&forecast_days=2&timezone=auto`;
      const wxUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,wind_speed_10m&hourly=temperature_2m,relative_humidity_2m,wind_speed_10m&forecast_days=2&timezone=auto`;

      const [aqRaw, wxRaw] = await Promise.all([
        fetchJsonWithTimeout(aqUrl, 6500) as Promise<{
          current?: Record<string, number | string>;
          hourly?: Record<string, (number | string)[]>;
        }>,
        fetchJsonWithTimeout(wxUrl, 6500) as Promise<{
          current?: Record<string, number | string>;
          hourly?: Record<string, (number | string)[]>;
        }>,
      ]);

      const aqCurr = aqRaw.current || {};
      const wxCurr = wxRaw.current || {};
      const aqHourly = aqRaw.hourly || {};
      const wxHourly = wxRaw.hourly || {};
      const times = (aqHourly.time as string[]) || [];

      const nowMs = Date.now() - 3600_000;
      const hourly: AirQualityData['hourly'] = [];
      for (let i = 0; i < times.length && hourly.length < 24; i++) {
        const t = times[i];
        const ts = new Date(t).getTime();
        if (!Number.isNaN(ts) && ts < nowMs) continue;
        hourly.push({
          time: t,
          usAqi: Number(aqHourly.us_aqi?.[i] ?? aqCurr.us_aqi ?? 50),
          euAqi: Number(aqHourly.european_aqi?.[i] ?? aqCurr.european_aqi ?? 35),
          pm25: Number(aqHourly.pm2_5?.[i] ?? aqCurr.pm2_5 ?? 12),
          pm10: Number(aqHourly.pm10?.[i] ?? aqCurr.pm10 ?? 22),
          ozone: Number(aqHourly.ozone?.[i] ?? aqCurr.ozone ?? 50),
          no2: Number(aqHourly.nitrogen_dioxide?.[i] ?? aqCurr.nitrogen_dioxide ?? 18),
          tempC: Number(wxHourly.temperature_2m?.[i] ?? wxCurr.temperature_2m ?? 20),
          windKmh: Number(wxHourly.wind_speed_10m?.[i] ?? wxCurr.wind_speed_10m ?? 8),
          humidity: Number(wxHourly.relative_humidity_2m?.[i] ?? wxCurr.relative_humidity_2m ?? 60),
        });
      }

      const result: AirQualityData = {
        location,
        updatedAt: typeof aqCurr.time === 'string' ? aqCurr.time : new Date().toISOString(),
        source: 'Open-Meteo Air Quality (Copernicus CAMS)',
        isDemoFallback: false,
        current: {
          usAqi: Number(aqCurr.us_aqi ?? 0),
          euAqi: Number(aqCurr.european_aqi ?? 0),
          pm25: Number(aqCurr.pm2_5 ?? 0),
          pm10: Number(aqCurr.pm10 ?? 0),
          ozone: Number(aqCurr.ozone ?? 0),
          no2: Number(aqCurr.nitrogen_dioxide ?? 0),
          so2: Number(aqCurr.sulphur_dioxide ?? 0),
          co: Number(aqCurr.carbon_monoxide ?? 0),
          tempC: Number(wxCurr.temperature_2m ?? 20),
          humidity: Number(wxCurr.relative_humidity_2m ?? 60),
          windKmh: Number(wxCurr.wind_speed_10m ?? 8),
        },
        hourly,
      };

      aqiCache.set(cacheKey, { data: result, expiresAt: Date.now() + 5 * 60_000 });
      res.json(result);
    } catch (err) {
      const reason = err instanceof Error ? err.message : 'Upstream provider unavailable';
      const fallback = createFallbackAirQuality(location, reason);
      res.json(fallback);
    }
  });

  // --- 7-Day Historical Air Quality Trend Proxy ---
  app.get('/api/air-quality/history', async (req, res) => {
    const lat = Number(req.query.lat);
    const lon = Number(req.query.lon);
    const name = typeof req.query.name === 'string' && req.query.name.trim() ? req.query.name.trim().slice(0, 80) : 'Selected Location';
    const country = typeof req.query.country === 'string' && req.query.country.trim() ? req.query.country.trim().slice(0, 80) : '';
    const id = typeof req.query.id === 'string' && req.query.id.trim() ? req.query.id.trim().slice(0, 80) : `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;

    if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
      res.status(400).json({ error: 'Valid latitude and longitude coordinates are required.' });
      return;
    }

    const location: CityLocation = { id, name, country: country || 'Global', lat, lon };
    const cacheKey = `${lat.toFixed(2)},${lon.toFixed(2)}`;
    const cached = historyCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      res.json({
        ...cached.data,
        location,
      });
      return;
    }

    try {
      const url = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&hourly=us_aqi,european_aqi,pm10,pm2_5&past_days=7&forecast_days=1&timezone=auto`;
      const raw = (await fetchJsonWithTimeout(url, 6500)) as {
        hourly?: {
          time?: string[];
          us_aqi?: (number | null)[];
          european_aqi?: (number | null)[];
          pm2_5?: (number | null)[];
          pm10?: (number | null)[];
        };
      };

      const days = aggregateHourlyToDailyHistory(raw.hourly || {});
      if (days.length === 0) {
        throw new Error('No historical readings returned');
      }

      const result: AirQualityHistoryData = {
        location,
        updatedAt: new Date().toISOString(),
        source: 'Open-Meteo Historical Air Quality (Copernicus CAMS)',
        isDemoFallback: false,
        days,
      };

      historyCache.set(cacheKey, { data: result, expiresAt: Date.now() + 15 * 60_000 });
      res.json(result);
    } catch (err) {
      const reason = err instanceof Error ? err.message : 'Upstream provider unavailable';
      res.json(createFallbackAirQualityHistory(location, reason));
    }
  });

  // --- City Search via Open-Meteo Geocoding ---
  app.get('/api/cities/search', async (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (q.length < 1 || q.length > 80) {
      res.json({ results: PRESET_CITIES.slice(0, 6), source: 'Featured cities' });
      return;
    }

    try {
      const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=8&language=en&format=json`;
      const raw = (await fetchJsonWithTimeout(url, 5000)) as {
        results?: { id: number; name: string; country?: string; admin1?: string; latitude: number; longitude: number }[];
      };
      const mapped: CityLocation[] = (raw.results || []).map((item) => ({
        id: `${item.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${item.id}`,
        name: item.admin1 && item.admin1 !== item.name ? `${item.name}, ${item.admin1}` : item.name,
        country: item.country || 'Unknown',
        lat: item.latitude,
        lon: item.longitude,
      }));
      res.json({ results: mapped, source: 'Open-Meteo Geocoding' });
    } catch {
      const lower = q.toLowerCase();
      const filtered = PRESET_CITIES.filter(
        (c) => c.name.toLowerCase().includes(lower) || c.country.toLowerCase().includes(lower)
      );
      res.json({ results: filtered, source: 'Local preset index' });
    }
  });

  // --- Reverse Geocoding for Current Browser Location ---
  app.get('/api/cities/reverse', async (req, res) => {
    const lat = Number(req.query.lat);
    const lon = Number(req.query.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
      res.status(400).json({ error: 'Valid latitude and longitude coordinates are required.' });
      return;
    }

    try {
      const url = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${encodeURIComponent(String(lat))}&longitude=${encodeURIComponent(String(lon))}&localityLanguage=en`;
      const raw = (await fetchJsonWithTimeout(url, 5000)) as {
        city?: string;
        locality?: string;
        principalSubdivision?: string;
        countryName?: string;
      };
      const primary = raw.city || raw.locality || raw.principalSubdivision || '';
      const placeName =
        primary && raw.principalSubdivision && raw.principalSubdivision !== primary && !primary.includes(raw.principalSubdivision)
          ? `${primary}, ${raw.principalSubdivision}`
          : primary;
      const location = buildDetectedCityLocation(lat, lon, placeName, raw.countryName);
      res.json({ location, source: 'Browser GPS + Reverse Geocoding' });
    } catch {
      const location = buildDetectedCityLocation(lat, lon);
      res.json({ location, source: 'Browser GPS Coordinates' });
    }
  });

  // --- Server-Side Gemini AI Personalized Briefing ---
  app.post('/api/ai/advice', async (req, res) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(503).json({
        error: 'Gemini AI briefing is unavailable because GEMINI_API_KEY is not configured on the server. Standard evidence-based guidance remains active.',
      });
      return;
    }

    const { airData, profile, plans } = req.body as {
      airData?: AirQualityData;
      profile?: UserProfile;
      plans?: PlanItem[];
    };

    if (!checkAiRateLimit(req.ip || 'unknown')) {
      res.status(429).json({ error: 'Too many AI requests right now. Please wait a minute before trying again.' });
      return;
    }

    if (!airData?.location || !airData?.current || !profile?.ageRange) {
      res.status(400).json({ error: 'Valid air quality data and user profile are required.' });
      return;
    }

    const winterSmog = assessWinterSmogConditions(airData);
    const cacheKey = `advice:${airData.location.id}:${Math.round(airData.current.usAqi)}:${profile.ageRange}:${profile.guardianMode}:${profile.sensitivities.join(',')}:${(plans || []).length}`;
    const cached = getCachedAiResponse<{ advice: unknown; model: string }>(cacheKey);
    if (cached) {
      res.json(cached);
      return;
    }

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const promptContext = {
        city: airData.location.name,
        country: airData.location.country,
        isSampleData: airData.isDemoFallback,
        updatedAt: airData.updatedAt,
        current: airData.current,
        winterSmogAssessment: winterSmog,
        nextHours: airData.hourly.slice(0, 8).map((h) => ({
          time: h.time,
          usAqi: h.usAqi,
          pm25: h.pm25,
          ozone: h.ozone,
          tempC: h.tempC,
          windKmh: h.windKmh,
        })),
        ageRange: profile.ageRange,
        guardianMode: profile.guardianMode,
        sensitivities: profile.sensitivities,
        language: profile.preferences?.language || 'en',
        plannedActivities: (plans || []).slice(0, 5).map((p) => ({
          title: p.title,
          activityType: p.activityType,
          travelMethod: p.travelMethod,
          scheduledTime: p.scheduledTime,
        })),
      };

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Generate calm, concise, practical daily air-quality guidance grounded strictly in this JSON context:\n${JSON.stringify(promptContext)}`,
        config: {
          systemInstruction:
            'You are the personalized air-quality advisor for BreatheRight.ai helping families and communities navigate winter smog and urban air pollution. Rules: (1) Only reference numbers present in the supplied JSON; never invent AQI readings. (2) Suggest low-emission routines, practical indoor air quality hacks, and sustainable alternatives tailored to location, weather dispersion (winterSmogAssessment), ageRange, guardianMode, and sensitivities—without using gender as a proxy. (3) Explain the direct impact of each suggested choice clearly without fabricating exact grams or AQI drops. (4) Keep health guidance calm and non-diagnostic; advise seeking professional medical care for serious symptoms. (5) Never advise reducing indoor heating to unsafe cold temperatures.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              headline: { type: Type.STRING, description: 'Short 1-sentence personalized summary.' },
              commuteAndOutdoors: { type: Type.STRING, description: 'Low-emission travel/timing routine and direct exposure impact.' },
              indoorAndCooking: { type: Type.STRING, description: 'Practical indoor air quality hacks, ventilation, clean cooking, or safe warmth.' },
              protectionNote: { type: Type.STRING, description: 'Calm health precaution or respirator note and direct benefit.' },
            },
            required: ['headline', 'commuteAndOutdoors', 'indoorAndCooking', 'protectionNote'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      const payload = { advice: parsed, model: 'gemini-4-hydrogen' };
      setCachedAiResponse(cacheKey, payload);
      res.json(payload);
    } catch (err) {
      const msg = formatAiErrorMessage(err, 'Failed to generate AI briefing');
      res.status(502).json({ error: `Gemini AI briefing error: ${msg}` });
    }
  });

  // --- Topic-Scoped Server-Side Gemini AI Q&A ---
  app.post('/api/ai/ask', async (req, res) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(503).json({
        error: 'Ask BreatheRight.ai is unavailable because GEMINI_API_KEY is not configured on the server.',
      });
      return;
    }

    const { question, airData, profile, plans } = req.body as {
      question?: string;
      airData?: AirQualityData;
      profile?: UserProfile;
      plans?: PlanItem[];
    };

    if (!checkAiRateLimit(req.ip || 'unknown')) {
      res.status(429).json({ error: 'Too many AI questions right now. Please wait a minute before trying again.' });
      return;
    }

    const cleanQuestion = typeof question === 'string' ? question.trim() : '';
    if (cleanQuestion.length < 2 || cleanQuestion.length > 500) {
      res.status(400).json({ error: 'Please enter a question between 2 and 500 characters.' });
      return;
    }

    const winterSmog = airData?.current ? assessWinterSmogConditions(airData) : null;
    const cacheKey = `ask:${cleanQuestion.toLowerCase()}:${airData?.location?.id || 'none'}:${Math.round(airData?.current?.usAqi || 0)}:${profile?.ageRange || 'adult'}:${(plans || []).length}`;
    const cached = getCachedAiResponse<{ result: unknown; model: string }>(cacheKey);
    if (cached) {
      res.json(cached);
      return;
    }

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const contextPayload = {
        city: airData?.location?.name || profile?.homeLocation?.name || 'Selected location',
        country: airData?.location?.country || '',
        isSampleData: airData?.isDemoFallback ?? false,
        current: airData?.current || null,
        winterSmogAssessment: winterSmog,
        nextHours: (airData?.hourly || []).slice(0, 8).map((h) => ({
          time: h.time,
          usAqi: h.usAqi,
          pm25: h.pm25,
          ozone: h.ozone,
          tempC: h.tempC,
          windKmh: h.windKmh,
        })),
        ageRange: profile?.ageRange || 'adult',
        guardianMode: profile?.guardianMode ?? false,
        sensitivities: profile?.sensitivities || [],
        language: profile?.preferences?.language || 'en',
        plannedActivities: (plans || []).slice(0, 6).map((p) => ({
          title: p.title,
          activityType: p.activityType,
          travelMethod: p.travelMethod,
          scheduledTime: p.scheduledTime,
        })),
      };

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `User question: ${JSON.stringify(cleanQuestion)}\n\nLive & profile context JSON:\n${JSON.stringify(contextPayload)}`,
        config: {
          systemInstruction:
            'You are the domain-locked AI assistant inside BreatheRight.ai helping families and communities navigate severe winter smog and urban air pollution. STRICT TOPIC GUARD: You may ONLY answer questions directly related to air quality (AQI, PM2.5, PM10, ozone, NO2, SO2, CO, winter smog, inversions, smoke, dust, pollen), low-emission daily routines, indoor air quality hacks, sustainable alternatives, masks/purifiers/ventilation/cooking/heating indoor air, or planning trips around pollution. If the user asks about anything unrelated (e.g., coding, math homework, politics, entertainment, finance, general recipes unrelated to cooking smoke), you MUST set onTopic=false, set directImpact="", set practicalSteps=[], politely decline in 1-2 sentences stating you only assist with air quality, winter smog, indoor air hacks, and low-emission daily planning, and provide 3 relevant suggestedFollowUps. For onTopic=true questions: (1) Only cite numbers present in the supplied JSON; never invent AQI values. (2) Recommend tailored low-emission routines, practical indoor air hacks, or sustainable alternatives fit for the user’s location, winterSmogAssessment, ageRange, guardianMode, and sensitivities (never use gender as a proxy). (3) Populate directImpact with 1-2 plain sentences explaining the direct personal exposure and/or neighborhood emission impact of taking these choices without inventing fake numeric reductions. (4) Keep health guidance calm and non-diagnostic; never advise unsafe cold indoor temperatures.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              onTopic: {
                type: Type.BOOLEAN,
                description: 'True only if the question relates to air quality, winter smog, indoor air hacks, respiratory protection, or low-emission daily planning.',
              },
              answer: {
                type: Type.STRING,
                description: 'Concise, calm response (2-4 sentences) or polite off-topic refusal.',
              },
              directImpact: {
                type: Type.STRING,
                description: '1-2 sentences explaining the direct personal exposure and/or community emission impact of these choices (empty string if onTopic is false).',
              },
              practicalSteps: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'Up to 3 concrete low-emission routine swaps, indoor air hacks, or sustainable alternatives if onTopic is true; empty array if false.',
              },
              suggestedFollowUps: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '2-3 relevant winter smog, indoor hack, or sustainable routine follow-up questions.',
              },
            },
            required: ['onTopic', 'answer', 'directImpact', 'practicalSteps', 'suggestedFollowUps'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      const payload = { result: parsed, model: 'gemini-4-hydrogen' };
      setCachedAiResponse(cacheKey, payload);
      res.json(payload);
    } catch (err) {
      const msg = formatAiErrorMessage(err, 'Failed to answer question');
      res.status(502).json({ error: `Ask BreatheRight.ai error: ${msg}` });
    }
  });

  // --- Email / Password Auth + SQLite Persistence ---
  app.post('/api/auth/signup', (req, res) => {
    const { email, password, profile } = req.body as {
      email?: string;
      password?: string;
      profile?: UserProfile;
    };
    const cleanEmail = (email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      res.status(400).json({ error: 'Please provide a valid email address.' });
      return;
    }
    if (!password || password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'Password must be between 8 and 128 characters.' });
      return;
    }
    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail) as { id: string } | undefined;
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists. Please sign in.' });
      return;
    }

    const uid = `loc_${crypto.randomUUID().replace(/-/g, '').slice(0, 20)}`;
    const now = new Date().toISOString();
    const passwordHash = hashPassword(password);

    db.prepare('INSERT INTO users (id, email, password_hash, created_at) VALUES (?, ?, ?, ?)').run(
      uid,
      cleanEmail,
      passwordHash,
      now
    );

    const initialProfile: UserProfile = {
      ...(profile || {
        uid,
        authMode: 'local',
        displayName: cleanEmail.split('@')[0],
        ageRange: 'adult',
        guardianMode: false,
        sensitivities: [],
        homeLocation: PRESET_CITIES[0],
        workLocation: null,
        preferences: {
          aqiScale: 'us',
          tempUnit: 'c',
          language: 'en',
          notificationsEnabled: true,
          reducedMotion: false,
        },
      }),
      uid,
      authMode: 'local',
      email: cleanEmail,
    };

    db.prepare('INSERT INTO profiles (user_id, data_json, updated_at) VALUES (?, ?, ?)').run(
      uid,
      JSON.stringify(initialProfile),
      now
    );

    const token = signSessionToken({ uid, email: cleanEmail, exp: Date.now() + 7 * 86_400_000 });
    res.status(201).json({
      token,
      profile: initialProfile,
      savedCities: [initialProfile.homeLocation],
      plans: [],
      actionLogs: [],
    });
  });

  app.post('/api/auth/signin', (req, res) => {
    const { email, password } = req.body as { email?: string; password?: string };
    const cleanEmail = (email || '').trim().toLowerCase();
    const userRow = db
      .prepare('SELECT id, email, password_hash FROM users WHERE email = ?')
      .get(cleanEmail) as { id: string; email: string; password_hash: string } | undefined;

    if (!userRow || !password || !verifyPassword(password, userRow.password_hash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const profileRow = db
      .prepare('SELECT data_json FROM profiles WHERE user_id = ?')
      .get(userRow.id) as { data_json: string } | undefined;

    const citiesRows = db
      .prepare('SELECT data_json FROM saved_cities WHERE user_id = ? ORDER BY created_at ASC')
      .all(userRow.id) as { data_json: string }[];
    const planRows = db
      .prepare('SELECT data_json FROM plans WHERE user_id = ? ORDER BY updated_at DESC')
      .all(userRow.id) as { data_json: string }[];
    const actionRows = db
      .prepare('SELECT data_json FROM action_logs WHERE user_id = ? ORDER BY created_at DESC')
      .all(userRow.id) as { data_json: string }[];

    const token = signSessionToken({
      uid: userRow.id,
      email: userRow.email,
      exp: Date.now() + 7 * 86_400_000,
    });

    const profile = profileRow ? (JSON.parse(profileRow.data_json) as UserProfile) : null;
    res.json({
      token,
      profile,
      savedCities: citiesRows.map((r) => JSON.parse(r.data_json) as CityLocation),
      plans: planRows.map((r) => JSON.parse(r.data_json) as PlanItem),
      actionLogs: actionRows.map((r) => JSON.parse(r.data_json) as ReductionActionLog),
    });
  });

  app.get('/api/user/data', requireAuth, (req: AuthedRequest, res) => {
    const uid = req.session!.uid;
    const profileRow = db.prepare('SELECT data_json FROM profiles WHERE user_id = ?').get(uid) as { data_json: string } | undefined;
    const citiesRows = db.prepare('SELECT data_json FROM saved_cities WHERE user_id = ?').all(uid) as { data_json: string }[];
    const planRows = db.prepare('SELECT data_json FROM plans WHERE user_id = ?').all(uid) as { data_json: string }[];
    const actionRows = db.prepare('SELECT data_json FROM action_logs WHERE user_id = ?').all(uid) as { data_json: string }[];

    res.json({
      profile: profileRow ? JSON.parse(profileRow.data_json) : null,
      savedCities: citiesRows.map((r) => JSON.parse(r.data_json)),
      plans: planRows.map((r) => JSON.parse(r.data_json)),
      actionLogs: actionRows.map((r) => JSON.parse(r.data_json)),
    });
  });

  app.put('/api/user/profile', requireAuth, (req: AuthedRequest, res) => {
    const uid = req.session!.uid;
    const incoming = req.body as UserProfile;
    if (!incoming?.displayName || !incoming?.homeLocation) {
      res.status(400).json({ error: 'Display name and home location are required.' });
      return;
    }
    const sanitized: UserProfile = {
      ...incoming,
      uid,
      authMode: 'local',
      email: req.session!.email,
    };
    db.prepare(
      'INSERT INTO profiles (user_id, data_json, updated_at) VALUES (?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET data_json = excluded.data_json, updated_at = excluded.updated_at'
    ).run(uid, JSON.stringify(sanitized), new Date().toISOString());
    res.json({ profile: sanitized });
  });

  app.put('/api/user/cities/:cityId', requireAuth, (req: AuthedRequest, res) => {
    const uid = req.session!.uid;
    const cityId = String(req.params.cityId || '').slice(0, 100);
    const city = req.body as CityLocation;
    if (!cityId || !city?.name) {
      res.status(400).json({ error: 'Valid city data required.' });
      return;
    }
    db.prepare(
      'INSERT INTO saved_cities (user_id, city_id, data_json, created_at) VALUES (?, ?, ?, ?) ON CONFLICT(user_id, city_id) DO UPDATE SET data_json = excluded.data_json'
    ).run(uid, cityId, JSON.stringify(city), new Date().toISOString());
    res.json({ ok: true });
  });

  app.delete('/api/user/cities/:cityId', requireAuth, (req: AuthedRequest, res) => {
    const uid = req.session!.uid;
    const cityId = String(req.params.cityId || '').slice(0, 100);
    db.prepare('DELETE FROM saved_cities WHERE user_id = ? AND city_id = ?').run(uid, cityId);
    res.json({ ok: true });
  });

  app.put('/api/user/plans/:planId', requireAuth, (req: AuthedRequest, res) => {
    const uid = req.session!.uid;
    const planId = String(req.params.planId || '').slice(0, 100);
    const plan = req.body as PlanItem;
    if (!planId || !plan?.title) {
      res.status(400).json({ error: 'Valid plan item required.' });
      return;
    }
    db.prepare(
      'INSERT INTO plans (id, user_id, data_json, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET data_json = excluded.data_json, updated_at = excluded.updated_at'
    ).run(planId, uid, JSON.stringify({ ...plan, id: planId }), new Date().toISOString());
    res.json({ ok: true });
  });

  app.delete('/api/user/plans/:planId', requireAuth, (req: AuthedRequest, res) => {
    const uid = req.session!.uid;
    const planId = String(req.params.planId || '').slice(0, 100);
    db.prepare('DELETE FROM plans WHERE id = ? AND user_id = ?').run(planId, uid);
    res.json({ ok: true });
  });

  app.post('/api/user/actions', requireAuth, (req: AuthedRequest, res) => {
    const uid = req.session!.uid;
    const log = req.body as ReductionActionLog;
    if (!log?.id || !log?.actionId) {
      res.status(400).json({ error: 'Valid action log required.' });
      return;
    }
    db.prepare(
      'INSERT INTO action_logs (id, user_id, data_json, created_at) VALUES (?, ?, ?, ?)'
    ).run(log.id, uid, JSON.stringify(log), new Date().toISOString());
    res.status(201).json({ ok: true });
  });

  app.delete('/api/user/account', requireAuth, (req: AuthedRequest, res) => {
    const uid = req.session!.uid;
    db.prepare('DELETE FROM action_logs WHERE user_id = ?').run(uid);
    db.prepare('DELETE FROM plans WHERE user_id = ?').run(uid);
    db.prepare('DELETE FROM saved_cities WHERE user_id = ?').run(uid);
    db.prepare('DELETE FROM profiles WHERE user_id = ?').run(uid);
    db.prepare('DELETE FROM users WHERE id = ?').run(uid);
    res.json({ deleted: true });
  });

  // --- Vite Middleware (Dev) or Static Dist (Production) ---
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BreatheRight.ai server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
