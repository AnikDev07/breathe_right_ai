import { useState } from 'react';
import { ArrowRight, Lock, ShieldCheck, Wind } from 'lucide-react';
import { AGE_RANGE_META, PRESET_CITIES, SENSITIVITY_OPTIONS } from '../data/catalog';
import type { AgeRange, CityLocation, SensitivityTag } from '../types/air';

interface AuthOnboardingProps {
  onGoogleSignIn: () => Promise<void>;
  onLocalSignUp: (params: {
    email: string;
    password: string;
    displayName: string;
    ageRange: AgeRange;
    guardianMode: boolean;
    homeLocation: CityLocation;
    sensitivities: SensitivityTag[];
  }) => Promise<void>;
  onLocalSignIn: (email: string, password: string) => Promise<void>;
  onDemoEnter: () => void;
  authError: string | null;
  authBusy: boolean;
}

export function AuthOnboarding({
  onGoogleSignIn,
  onLocalSignUp,
  onLocalSignIn,
  onDemoEnter,
  authError,
  authBusy,
}: AuthOnboardingProps) {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [ageRange, setAgeRange] = useState<AgeRange>('student');
  const [guardianMode, setGuardianMode] = useState(false);
  const [homeCityId, setHomeCityId] = useState(PRESET_CITIES[0].id);
  const [sensitivities, setSensitivities] = useState<SensitivityTag[]>([]);
  const [formError, setFormError] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  const toggleSensitivity = (id: SensitivityTag) => {
    setSensitivities((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : prev.length < 6 ? [...prev, id] : prev
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!email.trim() || !password) {
      setFormError('Please enter your email and password.');
      return;
    }
    if (mode === 'signup') {
      if (!displayName.trim()) {
        setFormError('Please enter your name or nickname.');
        return;
      }
      if (password.length < 8) {
        setFormError('Password must be at least 8 characters.');
        return;
      }
      const homeLocation = PRESET_CITIES.find((c) => c.id === homeCityId) || PRESET_CITIES[0];
      await onLocalSignUp({
        email: email.trim(),
        password,
        displayName: displayName.trim(),
        ageRange,
        guardianMode: ageRange === 'child' ? true : guardianMode,
        homeLocation,
        sensitivities,
      });
    } else {
      await onLocalSignIn(email.trim(), password);
    }
  };

  return (
    <div className="min-h-screen bg-[#f6f9f8] text-slate-900 flex flex-col">
      <header className="border-b border-slate-200 bg-white">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
            BreatheRight.ai
          </span>
          <span className="hidden sm:inline text-xs text-slate-500 whitespace-nowrap">
            Air-Quality Intelligence · Personal Planning · All Ages
          </span>
          <button
            type="button"
            onClick={onDemoEnter}
            className="px-4 py-2 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
          >
            Try Demo Mode
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* Left editorial hero + clean visual */}
        <section className="lg:col-span-6 flex flex-col justify-between bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-6 sm:p-8 space-y-5">
            <p className="text-xs font-medium text-teal-800">
              Local Air Quality · Daily Planner · Respiratory Care
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 text-balance leading-tight">
              Plan your day around the air you breathe.
            </h1>
            <p className="text-base text-slate-600 leading-relaxed max-w-xl">
              See live local AQI and pollutant breakdowns in plain language, compare cities, receive calm age-appropriate guidance, and adjust commutes, outdoor play, cooking, or heating safely.
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onDemoEnter}
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors min-h-[44px]"
              >
                <span>Open Kolkata Student Demo</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <span className="text-xs text-slate-500">
                No sign-up required to explore
              </span>
            </div>
          </div>

          <div className="relative h-64 sm:h-72 lg:h-80 w-full bg-gradient-to-br from-teal-900 via-slate-800 to-sky-900">
            {!imgFailed ? (
              <img
                src="/src/assets/images/hero_clean_city_air_1795863099650.jpg"
                alt="Sunlit urban riverside promenade lined with trees, walkers, and cyclists under clear morning skies"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center text-white/90 p-6 text-center gap-3">
                <Wind className="w-10 h-10 text-teal-300" aria-hidden="true" />
                <p className="text-sm font-medium max-w-sm">
                  Real-time city air quality and cleaner daily travel planning
                </p>
              </div>
            )}
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/80 via-slate-950/35 to-transparent p-5 text-white">
              <p className="text-xs text-slate-200">
                Data sourced from Open-Meteo Copernicus CAMS · Private by design
              </p>
            </div>
          </div>
        </section>

        {/* Right sign-in / sign-up card */}
        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col justify-between space-y-6">
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <h2 className="font-display text-xl font-bold text-slate-900">
                  {mode === 'signin' ? 'Sign in to your profile' : 'Create a personalized profile'}
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Save your home, school or work locations, plans, and preferences.
                </p>
              </div>
              <div className="flex items-center p-1 bg-slate-100 rounded-lg shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setMode('signin');
                    setFormError(null);
                  }}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    mode === 'signin' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('signup');
                    setFormError(null);
                  }}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    mode === 'signup' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  Sign Up
                </button>
              </div>
            </div>

            <button
              type="button"
              disabled={authBusy}
              onClick={onGoogleSignIn}
              className="w-full flex items-center justify-center gap-3 px-4 py-3 border border-slate-300 bg-white hover:bg-slate-50 rounded-lg text-sm font-semibold text-slate-800 transition-colors min-h-[44px] disabled:opacity-60"
            >
              <span>Continue with Google (Cloud Sync)</span>
            </button>

            <div className="flex items-center gap-3 text-xs text-slate-400">
              <div className="h-px flex-1 bg-slate-200" />
              <span>or use email & password</span>
              <div className="h-px flex-1 bg-slate-200" />
            </div>

            {(formError || authError) && (
              <div
                role="alert"
                className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800"
              >
                {formError || authError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'signup' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="auth-name" className="block text-xs font-semibold text-slate-700 mb-1">
                      Name or nickname
                    </label>
                    <input
                      id="auth-name"
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="e.g., Aarav"
                      maxLength={80}
                      className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                      required
                    />
                  </div>
                  <div>
                    <label htmlFor="auth-city" className="block text-xs font-semibold text-slate-700 mb-1">
                      Home city
                    </label>
                    <select
                      id="auth-city"
                      value={homeCityId}
                      onChange={(e) => setHomeCityId(e.target.value)}
                      className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                    >
                      {PRESET_CITIES.map((city) => (
                        <option key={city.id} value={city.id}>
                          {city.name}, {city.country}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="auth-email" className="block text-xs font-semibold text-slate-700 mb-1">
                    Email address
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    autoComplete="email"
                    className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                    required
                  />
                </div>
                <div>
                  <label htmlFor="auth-password" className="block text-xs font-semibold text-slate-700 mb-1">
                    Password {mode === 'signup' ? '(min 8 chars)' : ''}
                  </label>
                  <input
                    id="auth-password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                    className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                    required
                  />
                </div>
              </div>

              {mode === 'signup' && (
                <div className="space-y-4 pt-1">
                  <div>
                    <label htmlFor="auth-age" className="block text-xs font-semibold text-slate-700 mb-1">
                      Age range (personalizes activity & breathing guidance)
                    </label>
                    <select
                      id="auth-age"
                      value={ageRange}
                      onChange={(e) => setAgeRange(e.target.value as AgeRange)}
                      className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                    >
                      {(Object.keys(AGE_RANGE_META) as AgeRange[]).map((k) => (
                        <option key={k} value={k}>
                          {AGE_RANGE_META[k].label} ({AGE_RANGE_META[k].rangeText})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <p className="text-xs font-semibold text-slate-700">
                      Optional health sensitivities (private · never shared)
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5 mb-2">
                      Sharing respiratory or heart needs lowers alert thresholds appropriately. We never ask for gender or unrelated personal traits.
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {SENSITIVITY_OPTIONS.slice(0, 4).map((opt) => {
                        const checked = sensitivities.includes(opt.id);
                        return (
                          <label
                            key={opt.id}
                            className={`flex items-start gap-2.5 p-2.5 border rounded-lg cursor-pointer text-xs transition-colors ${
                              checked
                                ? 'border-teal-600 bg-teal-50 text-teal-950'
                                : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleSensitivity(opt.id)}
                              className="mt-0.5 accent-teal-700"
                            />
                            <span className="font-medium">{opt.label}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={ageRange === 'child' ? true : guardianMode}
                      onChange={(e) => setGuardianMode(e.target.checked)}
                      className="accent-teal-700"
                    />
                    <span>Enable Parent / Guardian guidance for children in my household</span>
                  </label>
                </div>
              )}

              <button
                type="submit"
                disabled={authBusy}
                className="w-full py-3 px-4 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors min-h-[44px] disabled:opacity-60"
              >
                {authBusy
                  ? 'Please wait...'
                  : mode === 'signin'
                    ? 'Sign In'
                    : 'Create Account & Open Dashboard'}
              </button>
            </form>

            {mode === 'signin' && (
              <div className="pt-4 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                <div>
                  <p className="font-semibold text-slate-900">Saved Locations</p>
                  <p className="text-slate-500 mt-0.5">Home, school, or work cities synced for quick switching.</p>
                </div>
                <div>
                  <p className="font-semibold text-slate-900">Age-Aware Guidance</p>
                  <p className="text-slate-500 mt-0.5">Tailored for children, students, adults, and older adults.</p>
                </div>
                <div>
                  <p className="font-semibold text-slate-900">Daily Air Planner</p>
                  <p className="text-slate-500 mt-0.5">Commute, play, cooking, and safe heating checklists.</p>
                </div>
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-slate-100 flex items-start gap-2.5 text-xs text-slate-500">
            <ShieldCheck className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" aria-hidden="true" />
            <p>
              <Lock className="w-3.5 h-3.5 inline mr-1 -mt-0.5 text-slate-400" aria-hidden="true" />
              Your home location and optional sensitivities stay private to your account and can be edited or deleted anytime.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
