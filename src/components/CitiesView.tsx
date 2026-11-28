import { useEffect, useState } from 'react';
import { Bookmark, BookmarkCheck, Info, List, LocateFixed, Map as MapIcon, Search } from 'lucide-react';
import { AqiBadge } from './AqiBadge';
import { PRESET_CITIES } from '../data/catalog';
import { fetchAirQuality, fetchCurrentBrowserLocation, searchCities } from '../lib/apiClient';
import { formatTemperature, getAqiCategory, getDisplayAqi } from '../utils/airQuality';
import type { AirQualityData, CityLocation, UserProfile } from '../types/air';

interface CitiesViewProps {
  profile: UserProfile;
  savedCities: CityLocation[];
  selectedCity: CityLocation;
  onSelectCity: (city: CityLocation) => void;
  onToggleSaveCity: (city: CityLocation) => Promise<void>;
}

export function CitiesView({
  profile,
  savedCities,
  selectedCity,
  onSelectCity,
  onToggleSaveCity,
}: CitiesViewProps) {
  const [queryText, setQueryText] = useState('');
  const [searchResults, setSearchResults] = useState<CityLocation[]>(PRESET_CITIES.slice(0, 6));
  const [searchSource, setSearchSource] = useState('Featured cities');
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'list' | 'map'>('list');
  const [cityReadings, setCityReadings] = useState<Record<string, AirQualityData>>({});
  const [compareIds, setCompareIds] = useState<string[]>(() => {
    const initial = [selectedCity.id];
    const second = PRESET_CITIES.find((c) => c.id !== selectedCity.id);
    if (second) initial.push(second.id);
    return initial;
  });

  const scale = profile.preferences.aqiScale;

  // Load readings for saved cities + comparison cities + visible search results
  useEffect(() => {
    const targets = new Map<string, CityLocation>();
    for (const c of [...savedCities, ...searchResults.slice(0, 6), ...PRESET_CITIES.slice(0, 4)]) {
      targets.set(c.id, c);
    }

    let cancelled = false;
    const missing = Array.from(targets.values()).filter((c) => !cityReadings[c.id]);
    if (missing.length === 0) return;

    void Promise.allSettled(
      missing.map(async (city) => {
        const data = await fetchAirQuality(city);
        return { id: city.id, data };
      })
    ).then((results) => {
      if (cancelled) return;
      const updates: Record<string, AirQualityData> = {};
      for (const res of results) {
        if (res.status === 'fulfilled') {
          updates[res.value.id] = res.value.data;
        }
      }
      if (Object.keys(updates).length > 0) {
        setCityReadings((prev) => ({ ...prev, ...updates }));
      }
    });

    return () => {
      cancelled = true;
    };
  }, [savedCities, searchResults]);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setSearching(true);
    setGeoError(null);
    try {
      const res = await searchCities(queryText);
      setSearchResults(res.results);
      setSearchSource(res.source);
    } finally {
      setSearching(false);
    }
  };

  const handleUseMyLocation = async () => {
    setLocating(true);
    setGeoError(null);
    try {
      const { location, source } = await fetchCurrentBrowserLocation();
      setQueryText(location.name);
      setSearchSource(source);
      setSearchResults((prev) => [location, ...prev.filter((c) => c.id !== location.id)]);
      setCompareIds((prev) =>
        prev.includes(location.id)
          ? prev
          : [location.id, ...prev.slice(0, 2)]
      );
    } catch (err) {
      setGeoError(
        err instanceof Error ? err.message : 'Unable to detect your current location.'
      );
    } finally {
      setLocating(false);
    }
  };

  const toggleCompare = (city: CityLocation) => {
    setCompareIds((prev) => {
      if (prev.includes(city.id)) {
        return prev.filter((id) => id !== city.id);
      }
      if (prev.length >= 3) {
        return [...prev.slice(1), city.id];
      }
      return [...prev, city.id];
    });
  };

  const allKnownCities = new Map<string, CityLocation>();
  for (const c of [...PRESET_CITIES, ...savedCities, ...searchResults]) {
    allKnownCities.set(c.id, c);
  }
  const comparedCities = compareIds
    .map((id) => allKnownCities.get(id))
    .filter((c): c is CityLocation => Boolean(c));

  const savedSet = new Set(savedCities.map((c) => c.id));

  return (
    <div className="space-y-6">
      {/* Search & View Toggle Header */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-900">Explore & Compare Cities</h1>
            <p className="text-sm text-slate-600 mt-1">
              Search worldwide locations, save cities to your watchlist, and compare readings side-by-side.
            </p>
          </div>

          <div className="flex items-center p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                viewMode === 'list' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              <List className="w-3.5 h-3.5" aria-hidden="true" />
              <span>List View</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('map')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                viewMode === 'map' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              <MapIcon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Map View</span>
            </button>
          </div>
        </div>

        <form onSubmit={handleSearch} className="flex flex-wrap gap-3">
          <div className="flex-1 min-w-[220px] relative">
            <label htmlFor="city-search-input" className="sr-only">
              Search city name
            </label>
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              id="city-search-input"
              type="text"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="Search any city (e.g., Kolkata, Delhi, London, Tokyo)..."
              className="w-full pl-10 pr-4 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>
          <button
            type="submit"
            disabled={searching}
            className="px-5 py-2.5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors min-h-[42px] whitespace-nowrap"
          >
            {searching ? 'Searching...' : 'Search'}
          </button>
          <button
            type="button"
            onClick={handleUseMyLocation}
            disabled={locating}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg transition-colors min-h-[42px] whitespace-nowrap disabled:opacity-60"
          >
            <LocateFixed className={`w-4 h-4 ${locating ? 'animate-pulse' : ''}`} aria-hidden="true" />
            <span>{locating ? 'Locating...' : 'Use My Location'}</span>
          </button>
        </form>

        {geoError && (
          <div role="alert" className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-950">
            {geoError}
          </div>
        )}

        <div className="flex items-start gap-2 text-xs text-slate-600 bg-[#f6f9f8] border border-slate-200 rounded-lg p-3">
          <Info className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" aria-hidden="true" />
          <p>
            City-level readings reflect regional air-quality grids and monitoring stations. Street-level traffic intersections, construction zones, and indoor kitchens can differ substantially.
          </p>
        </div>
      </section>

      {/* Side-by-Side Comparison */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-base font-bold text-slate-900">
            Side-by-Side City Comparison ({comparedCities.length}/3 selected)
          </h2>
          <span className="text-xs text-slate-500">
            Click “Compare” on any city below to add or swap it here.
          </span>
        </div>

        {comparedCities.length === 0 ? (
          <p className="text-sm text-slate-500 py-4">Select up to 3 cities below to compare.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                  <th className="py-2.5 pr-4">City</th>
                  <th className="py-2.5 px-3">{scale.toUpperCase()} AQI</th>
                  <th className="py-2.5 px-3">Category</th>
                  <th className="py-2.5 px-3 text-right">PM2.5</th>
                  <th className="py-2.5 px-3 text-right">PM10</th>
                  <th className="py-2.5 px-3 text-right">O₃</th>
                  <th className="py-2.5 px-3 text-right">NO₂</th>
                  <th className="py-2.5 pl-3">Source & Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {comparedCities.map((city) => {
                  const reading = cityReadings[city.id];
                  const aqi = reading ? getDisplayAqi(reading, scale) : null;
                  return (
                    <tr key={city.id} className="hover:bg-slate-50/70">
                      <td className="py-3 pr-4 font-semibold text-slate-900">
                        <button
                          type="button"
                          onClick={() => onSelectCity(city)}
                          className="text-left hover:text-teal-700 underline underline-offset-2"
                        >
                          {city.name}
                        </button>
                        <div className="text-xs font-normal text-slate-500">{city.country}</div>
                      </td>
                      <td className="py-3 px-3 font-mono tabular-nums font-bold text-slate-900">
                        {aqi !== null ? Math.round(aqi) : '—'}
                      </td>
                      <td className="py-3 px-3">
                        {aqi !== null ? <AqiBadge aqi={aqi} scale={scale} compact /> : 'Loading...'}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700">
                        {reading ? `${reading.current.pm25.toFixed(1)}` : '—'}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700">
                        {reading ? `${reading.current.pm10.toFixed(1)}` : '—'}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700">
                        {reading ? `${Math.round(reading.current.ozone)}` : '—'}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700">
                        {reading ? `${reading.current.no2.toFixed(1)}` : '—'}
                      </td>
                      <td className="py-3 pl-3 text-xs text-slate-500">
                        {reading ? (
                          <>
                            <div>{reading.isDemoFallback ? 'Sample snapshot' : reading.source}</div>
                            <div className="font-mono tabular-nums">
                              {new Date(reading.updatedAt).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </div>
                          </>
                        ) : (
                          'Fetching...'
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Map View or List View */}
      {viewMode === 'map' ? (
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-baseline justify-between">
            <h2 className="text-base font-bold text-slate-900">Interactive Coordinate Map</h2>
            <span className="text-xs text-slate-500">Click any city marker to inspect or set active</span>
          </div>
          <div className="w-full overflow-x-auto bg-[#edf5f3] border border-slate-200 rounded-xl p-4">
            <svg
              viewBox="0 0 800 380"
              className="w-full h-auto min-w-[540px]"
              role="img"
              aria-label="Global city air quality coordinate map"
            >
              {/* Subtle latitude/longitude reference grid */}
              {[-60, -30, 0, 30, 60].map((lat) => {
                const y = ((90 - lat) / 180) * 380;
                return (
                  <line key={lat} x1={0} y1={y} x2={800} y2={y} stroke="#cbd5e1" strokeDasharray="3 4" />
                );
              })}
              {[-120, -60, 0, 60, 120].map((lon) => {
                const x = ((lon + 180) / 360) * 800;
                return (
                  <line key={lon} x1={x} y1={0} x2={x} y2={380} stroke="#cbd5e1" strokeDasharray="3 4" />
                );
              })}

              {Array.from(allKnownCities.values()).map((city) => {
                const x = ((city.lon + 180) / 360) * 800;
                const y = ((90 - city.lat) / 180) * 380;
                const reading = cityReadings[city.id];
                const aqi = reading ? getDisplayAqi(reading, scale) : 50;
                const color = getAqiCategory(aqi, scale).accentHex;
                const isSelected = city.id === selectedCity.id;

                return (
                  <g
                    key={city.id}
                    className="cursor-pointer"
                    onClick={() => onSelectCity(city)}
                  >
                    <circle
                      cx={x}
                      cy={y}
                      r={isSelected ? 10 : 7}
                      fill={color}
                      stroke="#ffffff"
                      strokeWidth={2}
                    />
                    <text
                      x={x}
                      y={y - 12}
                      textAnchor="middle"
                      className="fill-slate-900 text-[11px] font-semibold"
                    >
                      {city.name.split(',')[0]} ({reading ? Math.round(aqi) : '…'})
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </section>
      ) : (
        <section className="space-y-3">
          <div className="flex items-baseline justify-between">
            <h2 className="text-base font-bold text-slate-900">
              {queryText.trim() ? `Search Results (${searchSource})` : 'Saved & Featured Cities'}
            </h2>
            <span className="text-xs text-slate-500">{savedCities.length} saved</span>
          </div>

          {searchResults.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
              No matching cities found for “{queryText}”. Try another city name.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {searchResults.map((city) => {
                const reading = cityReadings[city.id];
                const aqi = reading ? getDisplayAqi(reading, scale) : null;
                const isSaved = savedSet.has(city.id);
                const isCompared = compareIds.includes(city.id);
                const isActive = city.id === selectedCity.id;

                return (
                  <article
                    key={city.id}
                    className={`bg-white border rounded-xl p-5 flex flex-col justify-between gap-4 ${
                      isActive ? 'border-teal-700' : 'border-slate-200'
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="text-base font-bold text-slate-900">{city.name}</h3>
                          <p className="text-xs text-slate-500">{city.country}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onToggleSaveCity(city)}
                          aria-label={isSaved ? `Remove ${city.name} from saved cities` : `Save ${city.name}`}
                          className="p-2 text-slate-500 hover:text-teal-700 rounded-lg hover:bg-slate-50"
                        >
                          {isSaved ? (
                            <BookmarkCheck className="w-4 h-4 text-teal-700" aria-hidden="true" />
                          ) : (
                            <Bookmark className="w-4 h-4" aria-hidden="true" />
                          )}
                        </button>
                      </div>

                      <div className="flex items-center justify-between gap-3 pt-1">
                        <span className="font-mono tabular-nums text-3xl font-extrabold text-slate-900">
                          {aqi !== null ? Math.round(aqi) : '…'}
                        </span>
                        {aqi !== null && <AqiBadge aqi={aqi} scale={scale} compact />}
                      </div>

                      {reading && (
                        <div className="text-xs text-slate-600 font-mono tabular-nums space-y-1 pt-1">
                          <div>
                            PM2.5 {reading.current.pm25.toFixed(1)} · PM10 {reading.current.pm10.toFixed(1)} ·{' '}
                            {formatTemperature(reading.current.tempC, profile.preferences.tempUnit)}
                          </div>
                          <div className="text-[11px] font-sans text-slate-500">
                            {reading.isDemoFallback ? 'Sample snapshot' : reading.source} ·{' '}
                            {new Date(reading.updatedAt).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => onSelectCity(city)}
                        className={`flex-1 py-2 px-3 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                          isActive
                            ? 'bg-teal-700 text-white'
                            : 'bg-slate-900 text-white hover:bg-slate-800'
                        }`}
                      >
                        {isActive ? 'Active on Dashboard' : 'View Dashboard'}
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleCompare(city)}
                        className={`py-2 px-3 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                          isCompared
                            ? 'border-teal-700 bg-teal-50 text-teal-800'
                            : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {isCompared ? 'Comparing' : 'Compare'}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
