import { useState } from 'react';
import { LogOut, Shield, Trash2, X } from 'lucide-react';
import { AGE_RANGE_META, PRESET_CITIES, SENSITIVITY_OPTIONS } from '../data/catalog';
import { validateProfileInput } from '../utils/airQuality';
import type {
  AgeRange,
  AppLanguage,
  AqiScale,
  SensitivityTag,
  TempUnit,
  UserProfile,
} from '../types/air';

interface ProfileModalProps {
  profile: UserProfile;
  onClose: () => void;
  onSaveProfile: (updated: UserProfile) => Promise<void>;
  onDeleteAccountData: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

export function ProfileModal({
  profile,
  onClose,
  onSaveProfile,
  onDeleteAccountData,
  onSignOut,
}: ProfileModalProps) {
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [ageRange, setAgeRange] = useState<AgeRange>(profile.ageRange);
  const [guardianMode, setGuardianMode] = useState(profile.guardianMode);
  const [sensitivities, setSensitivities] = useState<SensitivityTag[]>(profile.sensitivities);
  const [homeId, setHomeId] = useState(profile.homeLocation.id);
  const [workId, setWorkId] = useState(profile.workLocation?.id || '');
  const [aqiScale, setAqiScale] = useState<AqiScale>(profile.preferences.aqiScale);
  const [tempUnit, setTempUnit] = useState<TempUnit>(profile.preferences.tempUnit);
  const [language, setLanguage] = useState<AppLanguage>(profile.preferences.language);
  const [notificationsEnabled, setNotificationsEnabled] = useState(
    profile.preferences.notificationsEnabled
  );
  const [reducedMotion, setReducedMotion] = useState(profile.preferences.reducedMotion);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleSensitivity = (id: SensitivityTag) => {
    setSensitivities((prev) =>
      prev.includes(id) ? prev.filter((s) => s !== id) : prev.length < 6 ? [...prev, id] : prev
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const homeLoc = PRESET_CITIES.find((c) => c.id === homeId) || profile.homeLocation;
    const workLoc = workId ? PRESET_CITIES.find((c) => c.id === workId) || profile.workLocation : null;

    const check = validateProfileInput({
      displayName,
      homeLocationName: homeLoc.name,
      sensitivities,
    });
    if (!check.valid) {
      setError(check.error || 'Invalid profile settings.');
      return;
    }

    setSaving(true);
    try {
      await onSaveProfile({
        ...profile,
        displayName: displayName.trim(),
        ageRange,
        guardianMode: ageRange === 'child' ? true : guardianMode,
        sensitivities,
        homeLocation: homeLoc,
        workLocation: workLoc || null,
        preferences: {
          aqiScale,
          tempUnit,
          language,
          notificationsEnabled,
          reducedMotion,
        },
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save preferences.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-modal-title"
      className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="bg-white border border-slate-200 rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8 space-y-6">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <h2 id="profile-modal-title" className="font-display text-xl font-bold text-slate-900">
              Profile, Preferences & Privacy
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              {profile.authMode === 'firebase'
                ? `Signed in with Google (${profile.email || 'Cloud synced'})`
                : profile.authMode === 'local'
                  ? `Signed in (${profile.email})`
                  : 'Guest Demo Session (stored locally in your browser session)'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close profile preferences"
            className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {error && (
          <div role="alert" className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
            {error}
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="prof-name" className="block text-xs font-semibold text-slate-700 mb-1">
                Display name
              </label>
              <input
                id="prof-name"
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                maxLength={80}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                required
              />
            </div>

            <div>
              <label htmlFor="prof-age" className="block text-xs font-semibold text-slate-700 mb-1">
                Age range
              </label>
              <select
                id="prof-age"
                value={ageRange}
                onChange={(e) => setAgeRange(e.target.value as AgeRange)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                {(Object.keys(AGE_RANGE_META) as AgeRange[]).map((k) => (
                  <option key={k} value={k}>
                    {AGE_RANGE_META[k].label} ({AGE_RANGE_META[k].rangeText})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="prof-home" className="block text-xs font-semibold text-slate-700 mb-1">
                Home location
              </label>
              <select
                id="prof-home"
                value={homeId}
                onChange={(e) => setHomeId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                {!PRESET_CITIES.some((c) => c.id === profile.homeLocation.id) && (
                  <option value={profile.homeLocation.id}>
                    {profile.homeLocation.name}, {profile.homeLocation.country}
                  </option>
                )}
                {PRESET_CITIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}, {c.country}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="prof-work" className="block text-xs font-semibold text-slate-700 mb-1">
                Work / school location (optional)
              </label>
              <select
                id="prof-work"
                value={workId}
                onChange={(e) => setWorkId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                <option value="">None selected</option>
                {PRESET_CITIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}, {c.country}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={ageRange === 'child' ? true : guardianMode}
              onChange={(e) => setGuardianMode(e.target.checked)}
              className="accent-teal-700"
            />
            <span>Parent / Guardian guidance mode (includes child outdoor play & school-run advice)</span>
          </label>

          {/* Optional Sensitivities */}
          <div className="space-y-2 pt-2 border-t border-slate-100">
            <h3 className="text-xs font-bold text-slate-900">
              Optional Health Sensitivities (Private)
            </h3>
            <p className="text-xs text-slate-500">
              Sharing these helps us adjust activity thresholds directly for respiratory or cardiovascular needs—never inferred from gender or shared publicly.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {SENSITIVITY_OPTIONS.map((opt) => {
                const checked = sensitivities.includes(opt.id);
                return (
                  <label
                    key={opt.id}
                    className={`flex items-start gap-2.5 p-2.5 border rounded-lg cursor-pointer text-xs ${
                      checked
                        ? 'border-teal-600 bg-teal-50 text-teal-950'
                        : 'border-slate-200 text-slate-700'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleSensitivity(opt.id)}
                      className="mt-0.5 accent-teal-700"
                    />
                    <span>
                      <strong className="block">{opt.label}</strong>
                      <span className="text-[11px] text-slate-500">{opt.helpText}</span>
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Units, Language & Accessibility */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-100">
            <div>
              <label htmlFor="prof-aqi-scale" className="block text-xs font-semibold text-slate-700 mb-1">
                AQI scale
              </label>
              <select
                id="prof-aqi-scale"
                value={aqiScale}
                onChange={(e) => setAqiScale(e.target.value as AqiScale)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="us">US EPA AQI</option>
                <option value="eu">European AQI</option>
              </select>
            </div>
            <div>
              <label htmlFor="prof-temp-unit" className="block text-xs font-semibold text-slate-700 mb-1">
                Temperature unit
              </label>
              <select
                id="prof-temp-unit"
                value={tempUnit}
                onChange={(e) => setTempUnit(e.target.value as TempUnit)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="c">Celsius (°C)</option>
                <option value="f">Fahrenheit (°F)</option>
              </select>
            </div>
            <div>
              <label htmlFor="prof-lang" className="block text-xs font-semibold text-slate-700 mb-1">
                Language preference
              </label>
              <select
                id="prof-lang"
                value={language}
                onChange={(e) => setLanguage(e.target.value as AppLanguage)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="en">English</option>
                <option value="bn">Bengali (বাংলা)</option>
                <option value="hi">Hindi (हिन्दी)</option>
                <option value="es">Spanish (Español)</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap gap-6 text-xs text-slate-700">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={notificationsEnabled}
                onChange={(e) => setNotificationsEnabled(e.target.checked)}
                className="accent-teal-700"
              />
              <span>In-app planner reminders</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={reducedMotion}
                onChange={(e) => setReducedMotion(e.target.checked)}
                className="accent-teal-700"
              />
              <span>Reduced motion (disables transitions)</span>
            </label>
          </div>

          {/* Privacy Disclosure */}
          <div className="bg-[#f6f9f8] border border-slate-200 rounded-lg p-3.5 text-xs text-slate-600 flex items-start gap-2.5">
            <Shield className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" aria-hidden="true" />
            <p className="leading-relaxed">
              <strong>Data stored & why:</strong> We store your selected cities, age range, optional sensitivities, daily plans, and logged habits solely to personalize your guidance. Exact locations are never published or shared with other users.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Sign Out</span>
              </button>

              {!confirmDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 hover:bg-rose-100 rounded-lg"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Delete My Data</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onDeleteAccountData}
                  className="px-3 py-2 text-xs font-semibold text-white bg-rose-700 hover:bg-rose-800 rounded-lg"
                >
                  Confirm Permanent Delete
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-semibold text-slate-700 hover:text-slate-900"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg min-h-[40px]"
              >
                {saving ? 'Saving...' : 'Save Preferences'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
