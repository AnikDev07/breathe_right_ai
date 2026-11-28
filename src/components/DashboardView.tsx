import { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  Compass,
  Droplets,
  Info,
  LocateFixed,
  MapPin,
  RefreshCw,
  Sparkles,
  Thermometer,
  Wind,
} from 'lucide-react';
import { motion } from 'motion/react';
import { AirAiAssistantCard } from './AirAiAssistantCard';
import { AqiBadge } from './AqiBadge';
import { HistoricalTrendChart } from './HistoricalTrendChart';
import { HourlyTrendChart } from './HourlyTrendChart';
import { AGE_RANGE_META, PRESET_CITIES } from '../data/catalog';
import {
  fetchAiAdvice,
  fetchAirQualityHistory,
  fetchCurrentBrowserLocation,
  type GeminiAdvicePayload,
} from '../lib/apiClient';
import {
  assessWinterSmogConditions,
  formatTemperature,
  getAqiCategory,
  getDisplayAqi,
  getPersonalizedAdvice,
  getPollutantBreakdown,
} from '../utils/airQuality';
import type {
  AirQualityData,
  AirQualityHistoryData,
  CityLocation,
  NavTab,
  PlanItem,
  UserProfile,
} from '../types/air';

interface DashboardViewProps {
  profile: UserProfile;
  selectedCity: CityLocation;
  savedCities: CityLocation[];
  airData: AirQualityData | null;
  loadingAir: boolean;
  airError: string | null;
  plans: PlanItem[];
  onSelectCity: (city: CityLocation) => void;
  onRefreshAir: () => void;
  onNavigate: (tab: NavTab) => void;
}

export function DashboardView({
  profile,
  selectedCity,
  savedCities,
  airData,
  loadingAir,
  airError,
  plans,
  onSelectCity,
  onRefreshAir,
  onNavigate,
}: DashboardViewProps) {
  const [aiBriefing, setAiBriefing] = useState<GeminiAdvicePayload | null>(null);
  const [aiModel, setAiModel] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const [historyData, setHistoryData] = useState<AirQualityHistoryData | null>(null);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);

  const loadHistory = useCallback(async (city: CityLocation) => {
    setLoadingHistory(true);
    setHistoryError(null);
    try {
      const data = await fetchAirQualityHistory(city);
      setHistoryData(data);
    } catch (err) {
      setHistoryError(err instanceof Error ? err.message : 'Unable to load 7-day history.');
    } finally {
      setLoadingHistory(false);
    }
  }, []);

  useEffect(() => {
    setAiBriefing(null);
    setAiError(null);
  }, [selectedCity.id, profile.ageRange, profile.guardianMode]);

  useEffect(() => {
    void loadHistory(selectedCity);
  }, [selectedCity.id, loadHistory]);

  const handleUseCurrentLocation = async () => {
    setLocating(true);
    setGeoError(null);
    try {
      const { location } = await fetchCurrentBrowserLocation();
      onSelectCity(location);
    } catch (err) {
      setGeoError(
        err instanceof Error ? err.message : 'Could not fetch your current location.'
      );
    } finally {
      setLocating(false);
    }
  };

  const quickLocations: CityLocation[] = [];
  const seenIds = new Set<string>();
  for (const loc of [
    selectedCity,
    profile.homeLocation,
    ...(profile.workLocation ? [profile.workLocation] : []),
    ...savedCities,
    ...PRESET_CITIES.slice(0, 4),
  ]) {
    if (!seenIds.has(loc.id)) {
      seenIds.add(loc.id);
      quickLocations.push(loc);
    }
  }

  const scale = profile.preferences.aqiScale;
  const reducedMotion = profile.preferences.reducedMotion;

  const handleGenerateAiBriefing = async () => {
    if (!airData) return;
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await fetchAiAdvice(airData, profile, plans);
      setAiBriefing(res.advice);
      setAiModel(res.model);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Unable to fetch AI briefing.');
    } finally {
      setAiLoading(false);
    }
  };

  if (loadingAir && !airData) {
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Loading air quality data">
        <div className="h-14 bg-white border border-slate-200 rounded-xl animate-pulse" />
        <div className="h-56 bg-white border border-slate-200 rounded-xl animate-pulse" />
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-32 bg-white border border-slate-200 rounded-xl animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (airError && !airData) {
    return (
      <div className="bg-white border border-rose-200 rounded-xl p-8 space-y-4">
        <h2 className="text-lg font-bold text-slate-900">Unable to load readings for {selectedCity.name}</h2>
        <p className="text-sm text-rose-700">{airError}</p>
        <button
          type="button"
          onClick={onRefreshAir}
          className="px-4 py-2.5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
        >
          Retry loading
        </button>
      </div>
    );
  }

  if (!airData) return null;

  const displayAqi = getDisplayAqi(airData, scale);
  const category = getAqiCategory(displayAqi, scale);
  const pollutants = getPollutantBreakdown(airData);
  const advice = getPersonalizedAdvice(airData, profile);
  const winterSmog = assessWinterSmogConditions(airData);
  const ageMeta = AGE_RANGE_META[profile.ageRange];
  const updatedTime = new Date(airData.updatedAt);
  const formattedUpdated = Number.isNaN(updatedTime.getTime())
    ? airData.updatedAt
    : updatedTime.toLocaleString([], {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });

  return (
    <div className="space-y-6">
      {/* Location Switcher Toolbar */}
      <section
        aria-label="Location switcher"
        className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4"
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 mr-1">
            <MapPin className="w-4 h-4 text-teal-700" aria-hidden="true" />
            <span>Location:</span>
          </span>
          {quickLocations.slice(0, 6).map((loc) => {
            const active = loc.id === selectedCity.id;
            return (
              <button
                key={loc.id}
                type="button"
                onClick={() => onSelectCity(loc)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap min-h-[36px] ${
                  active
                    ? 'bg-teal-700 text-white border-teal-700 font-semibold'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {loc.name}
                {loc.id === profile.homeLocation.id ? ' (Home)' : ''}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleUseCurrentLocation}
            disabled={locating}
            title="Fetch air quality for my current location"
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-teal-800 bg-teal-50 border border-teal-200 hover:bg-teal-100 rounded-lg whitespace-nowrap min-h-[36px] disabled:opacity-60"
          >
            <LocateFixed className={`w-3.5 h-3.5 ${locating ? 'animate-pulse' : ''}`} aria-hidden="true" />
            <span>{locating ? 'Locating...' : 'Use My Location'}</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('cities')}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg whitespace-nowrap min-h-[36px]"
          >
            <Compass className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Explore & Compare Cities</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onRefreshAir();
              void loadHistory(selectedCity);
            }}
            aria-label="Refresh current air quality readings"
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg whitespace-nowrap min-h-[36px]"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingAir ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>Refresh</span>
          </button>
        </div>
      </section>

      {geoError && (
        <div
          role="alert"
          className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-xs text-amber-950 flex items-center justify-between gap-3"
        >
          <span>{geoError}</span>
          <button
            type="button"
            onClick={() => setGeoError(null)}
            className="font-semibold underline shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Sample / Demo Data Transparency Banner (only shown if fallback triggered) */}
      {airData.isDemoFallback && (
        <div
          role="status"
          className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-start gap-3 text-sm text-amber-950"
        >
          <Info className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <p className="font-semibold">
              Showing sample reference data (live provider temporarily unreachable)
            </p>
            <p className="text-xs text-amber-800 mt-0.5">
              Snapshot timestamp: {formattedUpdated}. Live readings will resume automatically when the upstream feed responds.
            </p>
          </div>
        </div>
      )}

      {/* Primary Hero AQI & Weather Card */}
      <motion.section
        key={selectedCity.id}
        initial={reducedMotion ? false : { opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reducedMotion ? 0 : 0.2 }}
        className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center"
      >
        <div className="lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span className="font-semibold text-slate-700">
              {airData.location.name}, {airData.location.country}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">Updated {formattedUpdated}</span>
            <span aria-hidden="true">·</span>
            <span>{airData.source}</span>
          </div>

          <div className="flex flex-wrap items-center gap-6">
            <div>
              <p className="text-xs font-medium text-slate-500">
                Current {scale.toUpperCase()} AQI
              </p>
              <p
                data-testid="current-aqi-value"
                className="font-display font-mono tabular-nums text-5xl sm:text-6xl font-extrabold tracking-tight text-slate-900 mt-1"
              >
                {Math.round(displayAqi)}
              </p>
            </div>
            <div className="space-y-2">
              <AqiBadge aqi={displayAqi} scale={scale} />
              <p className="text-sm text-slate-700 max-w-md leading-relaxed">
                {category.summary}
              </p>
            </div>
          </div>

          <div className="pt-2 flex flex-wrap items-center gap-6 border-t border-slate-100 text-sm text-slate-700 font-mono tabular-nums">
            <span className="inline-flex items-center gap-1.5">
              <Thermometer className="w-4 h-4 text-slate-500" aria-hidden="true" />
              <span>{formatTemperature(airData.current.tempC, profile.preferences.tempUnit)}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Droplets className="w-4 h-4 text-slate-500" aria-hidden="true" />
              <span>{Math.round(airData.current.humidity)}% humidity</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Wind className="w-4 h-4 text-slate-500" aria-hidden="true" />
              <span>{Math.round(airData.current.windKmh)} km/h wind</span>
            </span>
          </div>
        </div>

        {/* Personalized Summary Box */}
        <div className="lg:col-span-5 bg-[#f6f9f8] border border-slate-200 rounded-xl p-5 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 text-xs text-slate-600">
            <span className="font-semibold text-teal-800">
              Personalized for {profile.guardianMode ? 'Parent / Guardian' : ageMeta.label}
            </span>
            {advice.bestWindow && (
              <span className="font-mono tabular-nums text-slate-600">
                Cleaner window: {advice.bestWindow}
              </span>
            )}
          </div>
          <h2 className="font-display text-lg font-bold text-slate-900 leading-snug">
            {advice.headline}
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">{advice.summary}</p>
          <div className="pt-2 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('planner')}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap min-h-[38px]"
            >
              <span>Plan Today’s Trips</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('health')}
              className="px-3 py-2 text-xs font-semibold text-slate-700 hover:text-slate-900 underline underline-offset-4 whitespace-nowrap"
            >
              Read Health Guide
            </button>
          </div>
        </div>
      </motion.section>

      {/* Winter Smog & Atmospheric Trapping Watch */}
      <section
        aria-label="Winter smog and weather dispersion assessment"
        className={`rounded-xl border p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 ${
          winterSmog.level === 'high'
            ? 'bg-amber-50/70 border-amber-300'
            : winterSmog.level === 'moderate'
              ? 'bg-sky-50/70 border-sky-200'
              : 'bg-emerald-50/60 border-emerald-200'
        }`}
      >
        <div className="space-y-1.5 max-w-3xl">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`text-xs font-bold px-2.5 py-0.5 rounded-md ${
                winterSmog.level === 'high'
                  ? 'bg-amber-800 text-white'
                  : winterSmog.level === 'moderate'
                    ? 'bg-sky-800 text-white'
                    : 'bg-emerald-800 text-white'
              }`}
            >
              {winterSmog.label}
            </span>
            <span className="text-xs text-slate-600 font-mono tabular-nums">
              {winterSmog.drivers.slice(0, 3).join(' · ')}
            </span>
          </div>
          <p className="text-sm font-medium text-slate-900">{winterSmog.summary}</p>
          <p className="text-xs text-slate-700 leading-relaxed">
            <strong className="text-slate-900">Best routine adjustment: </strong>
            {winterSmog.actionTip}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('health')}
            className="px-3.5 py-2 text-xs font-semibold text-slate-800 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg whitespace-nowrap min-h-[36px]"
          >
            Indoor Air Hacks
          </button>
          <button
            type="button"
            onClick={() => onNavigate('actions')}
            className="px-3.5 py-2 text-xs font-semibold text-teal-900 bg-white hover:bg-teal-50 border border-teal-300 rounded-lg whitespace-nowrap min-h-[36px]"
          >
            Low-Emission Choices
          </button>
        </div>
      </section>

      {/* Pollutant Readings Grid */}
      <section aria-label="Pollutant readings" className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-lg font-bold text-slate-900">
            Pollutant Breakdown & Plain-Language Meaning
          </h2>
          <span className="text-xs text-slate-500 font-mono tabular-nums">
            SO₂ {airData.current.so2.toFixed(1)} µg/m³ · CO {Math.round(airData.current.co)} µg/m³
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {pollutants.map((p) => (
            <article
              key={p.key}
              className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-3"
            >
              <div className="space-y-1">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-500">{p.formula}</span>
                  <span
                    className={`text-xs font-semibold ${
                      p.levelLabel === 'Low'
                        ? 'text-emerald-700'
                        : p.levelLabel === 'Elevated'
                          ? 'text-amber-700'
                          : 'text-rose-700'
                    }`}
                  >
                    {p.levelLabel}
                  </span>
                </div>
                <h3 className="text-sm font-bold text-slate-900">{p.name}</h3>
              </div>

              <p className="font-mono tabular-nums text-2xl font-bold text-slate-900">
                {p.value}{' '}
                <span className="text-xs font-normal text-slate-500">{p.unit}</span>
              </p>

              <p className="text-xs text-slate-600 leading-relaxed">{p.plainMeaning}</p>
            </article>
          ))}
        </div>
      </section>

      {/* 24-Hour Trend Chart + Personalized Guidance Columns */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
          <HourlyTrendChart
            hourly={airData.hourly}
            scale={scale}
            reducedMotion={reducedMotion}
          />
        </section>

        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-base font-semibold text-slate-900">Today’s Personalized Advice</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Tailored to {ageMeta.label}
                {profile.sensitivities.length > 0
                  ? ` · ${profile.sensitivities.length} sensitivity factor(s)`
                  : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={handleGenerateAiBriefing}
              disabled={aiLoading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg transition-colors whitespace-nowrap min-h-[36px] disabled:opacity-60"
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{aiLoading ? 'Generating...' : 'AI Briefing'}</span>
            </button>
          </div>

          {aiError && (
            <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
              {aiError}
            </div>
          )}

          {aiBriefing ? (
            <div className="space-y-3 bg-[#f6f9f8] border border-teal-200 rounded-lg p-4">
              <div className="flex items-center justify-between text-xs text-teal-800 font-semibold">
                <span>AI Briefing ({aiModel})</span>
                <button
                  type="button"
                  onClick={() => setAiBriefing(null)}
                  className="text-slate-500 hover:text-slate-800 underline"
                >
                  Show standard view
                </button>
              </div>
              <p className="text-sm font-bold text-slate-900">{aiBriefing.headline}</p>
              <p className="text-xs text-slate-700 leading-relaxed">
                <strong className="text-slate-900">Commute & Outdoors: </strong>
                {aiBriefing.commuteAndOutdoors}
              </p>
              <p className="text-xs text-slate-700 leading-relaxed">
                <strong className="text-slate-900">Indoor & Home: </strong>
                {aiBriefing.indoorAndCooking}
              </p>
              <p className="text-xs text-slate-700 leading-relaxed">
                <strong className="text-slate-900">Health Precaution: </strong>
                {aiBriefing.protectionNote}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {advice.recommendations.map((rec) => (
                <div key={rec.title} className="pb-3 border-b border-slate-100 last:border-b-0 last:pb-0">
                  <h4 className="text-sm font-semibold text-slate-900">{rec.title}</h4>
                  <p className="text-xs text-slate-600 leading-relaxed mt-1">{rec.detail}</p>
                </div>
              ))}
            </div>
          )}

          <p className="text-[11px] text-slate-500 pt-2 border-t border-slate-100">
            Note: City-level measurements reflect neighborhood monitoring models and may differ indoors or directly beside heavy road traffic.
          </p>
        </section>
      </div>

      {/* 7-Day Historical Air Quality Trend (Recharts) */}
      <HistoricalTrendChart
        historyData={historyData}
        loading={loadingHistory}
        error={historyError}
        scale={scale}
        reducedMotion={reducedMotion}
        onRetry={() => void loadHistory(selectedCity)}
      />

      {/* Topic-Scoped Ask BreatheRight.ai Q&A */}
      <AirAiAssistantCard airData={airData} profile={profile} plans={plans} />
    </div>
  );
}
