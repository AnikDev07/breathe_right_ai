# BreatheRight.ai

A responsive full-stack web application that helps people of all ages understand local air quality, plan daily trips and household activities safely, follow age-appropriate respiratory guidance, compare cities worldwide, and track practical pollution-reduction actions.

## Key Features

- **Authentication & Personalization**: Google Sign-In (synced to Cloud Firestore), Email Sign-Up / Sign-In (backed by server-side `node:sqlite` + `scrypt` password hashing + HMAC-signed Bearer tokens), and an instant **Kolkata Student Demo / Guest Mode**.
- **Main Dashboard**: Live US/EU AQI readings, accessible color + text + icon category badges, PM2.5, PM10, Ozone (O₃), Nitrogen Dioxide (NO₂), SO₂, and CO breakdowns with plain-language explanations, 24-hour forecast SVG chart, and personalized daily advice (with optional server-side Gemini AI briefing).
- **Daily Planner**: Schedule commutes, outdoor play/exercise, cooking, barbecues, indoor heater use, and ventilation; receive grounded suggestions with clear *why* explanations, accept/edit/dismiss actions, timeline/checklist views, and safe indoor temperature protections.
- **City Exploration**: Search worldwide cities, save watchlists, compare up to 3 cities side-by-side, and switch between List and Interactive Coordinate Map views with explicit measurement limitation notes.
- **Health Guidance & Pollution-Reduction Actions**: Age-specific guidance (Children/Parents, Students, Adults, Older Adults), N95/KN95 mask effectiveness and limits, authoritative WHO/EPA/CDC references, and an encouraging emissions-reduction habit tracker kept distinct from personal health protection.

## Data Providers & Attribution

- **Air Quality & Hourly Forecasts**: [Open-Meteo Air Quality API](https://open-meteo.com/en/docs/air-quality-api) (Copernicus Atmosphere Monitoring Service / CAMS)
- **Weather & Geocoding**: [Open-Meteo Weather & Geocoding APIs](https://open-meteo.com/)
- **Fallback Policy**: If the live upstream air-quality provider is unreachable, the server returns a clearly labeled sample reference snapshot with its timestamp (`isDemoFallback: true`) rather than fabricating live readings.

## Environment Variables

Copy `.env.example` to `.env` and configure:

| Variable | Required | Description |
| --- | --- | --- |
| `GEMINI_API_KEY` | Optional (for AI Briefing) | Server-side Google Gemini API key (`@google/genai`). Never exposed to the browser. |
| `SESSION_SECRET` | Recommended in production | Secret string for signing local email-auth session tokens. |
| `PORT` | Optional (default `3000`) | HTTP port for the Express server. |
| `APP_URL` | Optional | Public deployment URL. |
| `SQLITE_DB_PATH` | Optional | Path to the SQLite database file (defaults to `./data/breathe-right.db`). |

Firebase client configuration for Google Sign-In and Firestore is stored in `firebase-applet-config.json`.

## Local Setup & Development

```bash
npm install
npm run dev
```

The server listens on `http://localhost:3000`.

### Running Tests & Checks

```bash
# Pure logic unit tests
npx --yes tsx --test src/utils/airQuality.test.ts

# TypeScript check
npm run lint

# Firestore rules lint
npx eslint firestore.rules

# Production build
npm run build
```

## Deployment

1. Build the frontend bundle:
   ```bash
   npm run build
   ```
2. Set `NODE_ENV=production`, `GEMINI_API_KEY`, and `SESSION_SECRET` in your hosting provider's environment variables.
3. Start the Express server:
   ```bash
   npm run start
   ```
4. If updating `firestore.rules`, deploy them to your Firebase project (`firebase deploy --only firestore:rules`).
