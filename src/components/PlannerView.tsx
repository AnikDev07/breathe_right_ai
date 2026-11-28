import { useState } from 'react';
import {
  Bell,
  BellOff,
  Check,
  Clock,
  Edit3,
  ListChecks,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { AqiBadge } from './AqiBadge';
import { askAirAi, type AskAiResult } from '../lib/apiClient';
import { generatePlanSuggestion, getDisplayAqi } from '../utils/airQuality';
import type {
  ActivityType,
  AirQualityData,
  CityLocation,
  PlanItem,
  TravelMethod,
  UserProfile,
} from '../types/air';

interface PlannerViewProps {
  profile: UserProfile;
  selectedCity: CityLocation;
  airData: AirQualityData | null;
  plans: PlanItem[];
  onSavePlan: (plan: PlanItem, isNew: boolean) => Promise<void>;
  onDeletePlan: (planId: string) => Promise<void>;
}

const ACTIVITY_LABELS: Record<ActivityType, string> = {
  commute_college: 'Commute to college',
  commute_work: 'Commute to work',
  school_dropoff: 'School drop-off / pickup',
  errands_shopping: 'Groceries & errands',
  outdoor_exercise: 'Outdoor exercise / run',
  outdoor_play: 'Children’s outdoor play',
  morning_walk: 'Casual / dog walk',
  cycling_ride: 'Cycling / bike ride',
  gardening_yard: 'Gardening / yard work',
  cooking: 'Home cooking',
  barbecue: 'Barbecue / grilling',
  cleaning_vacuuming: 'House cleaning / vacuuming',
  air_purifier: 'Indoor air purifier run',
  wood_incense_smoke: 'Candles, incense, or fireplace',
  heater_use: 'Indoor heater use',
  ventilation: 'Home ventilation (windows)',
};

const ACTIVITY_GROUPS: { label: string; items: ActivityType[] }[] = [
  {
    label: 'Commuting & Errands',
    items: ['commute_college', 'commute_work', 'school_dropoff', 'errands_shopping'],
  },
  {
    label: 'Outdoors & Recreation',
    items: ['outdoor_exercise', 'outdoor_play', 'morning_walk', 'cycling_ride', 'gardening_yard'],
  },
  {
    label: 'Home, Cooking & Indoor Air',
    items: [
      'cooking',
      'barbecue',
      'cleaning_vacuuming',
      'air_purifier',
      'wood_incense_smoke',
      'heater_use',
      'ventilation',
    ],
  },
];

const HOME_ONLY_ACTIVITIES = new Set<ActivityType>([
  'cooking',
  'barbecue',
  'cleaning_vacuuming',
  'air_purifier',
  'wood_incense_smoke',
  'heater_use',
  'ventilation',
  'gardening_yard',
]);

const QUICK_ACTIVITY_PRESETS: {
  label: string;
  activityType: ActivityType;
  travelMethod: TravelMethod;
  scheduledTime: string;
  durationMinutes: number;
}[] = [
  { label: 'School Run', activityType: 'school_dropoff', travelMethod: 'car', scheduledTime: '08:00', durationMinutes: 25 },
  { label: 'Dog Walk', activityType: 'morning_walk', travelMethod: 'walk', scheduledTime: '07:15', durationMinutes: 30 },
  { label: 'Bike Ride', activityType: 'cycling_ride', travelMethod: 'cycle', scheduledTime: '17:30', durationMinutes: 45 },
  { label: 'HEPA Purifier', activityType: 'air_purifier', travelMethod: 'none', scheduledTime: '21:30', durationMinutes: 120 },
  { label: 'House Cleaning', activityType: 'cleaning_vacuuming', travelMethod: 'none', scheduledTime: '10:30', durationMinutes: 45 },
  { label: 'Gardening', activityType: 'gardening_yard', travelMethod: 'none', scheduledTime: '09:00', durationMinutes: 50 },
];

const TRAVEL_LABELS: Record<TravelMethod, string> = {
  walk: 'Walk',
  cycle: 'Bicycle',
  bus_transit: 'Bus / Shared transit',
  metro_train: 'Metro / Rail',
  car: 'Car',
  none: 'At home / No travel',
};

export function PlannerView({
  profile,
  selectedCity,
  airData,
  plans,
  onSavePlan,
  onDeletePlan,
}: PlannerViewProps) {
  const [viewMode, setViewMode] = useState<'timeline' | 'checklist'>('timeline');
  const [title, setTitle] = useState('');
  const [activityType, setActivityType] = useState<ActivityType>('commute_college');
  const [travelMethod, setTravelMethod] = useState<TravelMethod>('walk');
  const [locationName, setLocationName] = useState(selectedCity.name);
  const [scheduledTime, setScheduledTime] = useState('08:30');
  const [durationMinutes, setDurationMinutes] = useState(40);
  const [reminderEnabled, setReminderEnabled] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [aiReview, setAiReview] = useState<AskAiResult | null>(null);
  const [aiReviewLoading, setAiReviewLoading] = useState(false);
  const [aiReviewError, setAiReviewError] = useState<string | null>(null);

  const sortedPlans = [...plans].sort((a, b) =>
    a.scheduledTime.localeCompare(b.scheduledTime)
  );

  const resetForm = () => {
    setTitle('');
    setActivityType('commute_college');
    setTravelMethod('walk');
    setLocationName(selectedCity.name);
    setScheduledTime('08:30');
    setDurationMinutes(40);
    setReminderEnabled(true);
    setEditingId(null);
    setFormError(null);
  };

  const handleCreateOrUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const cleanTitle = (title.trim() || ACTIVITY_LABELS[activityType]).slice(0, 120);
    const cleanLoc = locationName.trim() || selectedCity.name;
    if (!cleanLoc) {
      setFormError('Please enter a location or destination.');
      return;
    }

    const suggestion = airData
      ? generatePlanSuggestion(
          {
            activityType,
            travelMethod,
            scheduledTime,
            durationMinutes,
            locationName: cleanLoc,
          },
          airData,
          profile
        )
      : {
          summary: 'Air-quality readings are loading; check local AQI before heading out.',
          rationale: 'Live conditions determine optimal travel mode and timing.',
        };

    const now = new Date().toISOString();
    const existing = editingId ? plans.find((p) => p.id === editingId) : undefined;

    const item: PlanItem = {
      id: existing ? existing.id : `plan_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      title: cleanTitle,
      activityType,
      travelMethod,
      locationName: cleanLoc,
      lat: selectedCity.lat,
      lon: selectedCity.lon,
      scheduledTime,
      durationMinutes: Math.max(5, Math.min(720, Number(durationMinutes) || 30)),
      completed: existing ? existing.completed : false,
      reminderEnabled,
      suggestionStatus: 'pending',
      suggestionSummary: suggestion.summary,
      suggestionRationale: suggestion.rationale,
      createdAt: existing ? existing.createdAt : now,
      updatedAt: now,
    };

    await onSavePlan(item, !existing);
    resetForm();
  };

  const handleStartEdit = (plan: PlanItem) => {
    setEditingId(plan.id);
    setTitle(plan.title);
    setActivityType(plan.activityType);
    setTravelMethod(plan.travelMethod);
    setLocationName(plan.locationName);
    setScheduledTime(plan.scheduledTime);
    setDurationMinutes(plan.durationMinutes);
    setReminderEnabled(plan.reminderEnabled);
  };

  const handleAcceptSuggestion = async (plan: PlanItem) => {
    if (!airData) return;
    const fresh = generatePlanSuggestion(
      {
        activityType: plan.activityType,
        travelMethod: plan.travelMethod,
        scheduledTime: plan.scheduledTime,
        durationMinutes: plan.durationMinutes,
        locationName: plan.locationName,
      },
      airData,
      profile
    );
    await onSavePlan(
      {
        ...plan,
        travelMethod: fresh.recommendedTravelMethod || plan.travelMethod,
        scheduledTime: fresh.recommendedTime || plan.scheduledTime,
        suggestionStatus: 'accepted',
        updatedAt: new Date().toISOString(),
      },
      false
    );
  };

  const handleDismissSuggestion = async (plan: PlanItem) => {
    await onSavePlan(
      {
        ...plan,
        suggestionStatus: 'dismissed',
        updatedAt: new Date().toISOString(),
      },
      false
    );
  };

  const handleToggleCompleted = async (plan: PlanItem) => {
    await onSavePlan(
      {
        ...plan,
        completed: !plan.completed,
        updatedAt: new Date().toISOString(),
      },
      false
    );
  };

  const handleToggleReminder = async (plan: PlanItem) => {
    await onSavePlan(
      {
        ...plan,
        reminderEnabled: !plan.reminderEnabled,
        updatedAt: new Date().toISOString(),
      },
      false
    );
  };

  const handleRecalculateAll = async () => {
    if (!airData) return;
    for (const plan of plans) {
      const fresh = generatePlanSuggestion(
        {
          activityType: plan.activityType,
          travelMethod: plan.travelMethod,
          scheduledTime: plan.scheduledTime,
          durationMinutes: plan.durationMinutes,
          locationName: plan.locationName,
        },
        airData,
        profile
      );
      await onSavePlan(
        {
          ...plan,
          suggestionSummary: fresh.summary,
          suggestionRationale: fresh.rationale,
          suggestionStatus: plan.suggestionStatus === 'dismissed' ? 'pending' : plan.suggestionStatus,
          updatedAt: new Date().toISOString(),
        },
        false
      );
    }
  };

  const handleAiScheduleReview = async () => {
    setAiReviewLoading(true);
    setAiReviewError(null);
    try {
      const prompt =
        plans.length > 0
          ? `Review my planned activities for today in ${selectedCity.name} and suggest the best timing, travel mode, or indoor air adjustments based on current AQI and hourly forecast.`
          : `Suggest 3 air-safe ways to schedule commuting, outdoor time, and indoor air care today in ${selectedCity.name} given the current AQI.`;
      const res = await askAirAi({
        question: prompt,
        airData,
        profile,
        plans,
      });
      setAiReview(res.result);
    } catch (err) {
      setAiReviewError(err instanceof Error ? err.message : 'Unable to run AI schedule review.');
    } finally {
      setAiReviewLoading(false);
    }
  };

  const scale = profile.preferences.aqiScale;
  const completedCount = plans.filter((p) => p.completed).length;

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1 max-w-2xl">
          <h1 className="font-display text-2xl font-bold text-slate-900">Daily Air-Safe Planner</h1>
          <p className="text-sm text-slate-600">
            Schedule commutes, school runs, walks, cycling, cleaning, cooking, purifiers, or heating and get grounded air-quality advice for {selectedCity.name}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {airData && <AqiBadge aqi={getDisplayAqi(airData, scale)} scale={scale} compact />}
          <div className="flex items-center p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setViewMode('timeline')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                viewMode === 'timeline' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              <Clock className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Timeline</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('checklist')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                viewMode === 'checklist' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              <ListChecks className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Checklist ({completedCount}/{plans.length})</span>
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Add / Edit Plan Form */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-base font-bold text-slate-900">
              {editingId ? 'Edit Planned Item' : 'Add Trip or Activity'}
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs font-semibold text-slate-500 hover:text-slate-800 underline"
              >
                Cancel edit
              </button>
            )}
          </div>

          {formError && (
            <div role="alert" className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
              {formError}
            </div>
          )}

          {!editingId && (
            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold text-slate-500">Quick-fill common activities:</p>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_ACTIVITY_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setActivityType(preset.activityType);
                      setTravelMethod(preset.travelMethod);
                      setScheduledTime(preset.scheduledTime);
                      setDurationMinutes(preset.durationMinutes);
                      setTitle('');
                    }}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md border transition-colors ${
                      activityType === preset.activityType
                        ? 'bg-teal-50 border-teal-600 text-teal-900 font-semibold'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <form onSubmit={handleCreateOrUpdate} className="space-y-4">
            <div>
              <label htmlFor="plan-activity" className="block text-xs font-semibold text-slate-700 mb-1">
                Activity type
              </label>
              <select
                id="plan-activity"
                value={activityType}
                onChange={(e) => {
                  const val = e.target.value as ActivityType;
                  setActivityType(val);
                  if (HOME_ONLY_ACTIVITIES.has(val)) {
                    setTravelMethod('none');
                  } else if (val === 'cycling_ride') {
                    setTravelMethod('cycle');
                  } else if (travelMethod === 'none') {
                    setTravelMethod('walk');
                  }
                }}
                className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                {ACTIVITY_GROUPS.map((group) => (
                  <optgroup key={group.label} label={group.label}>
                    {group.items.map((k) => (
                      <option key={k} value={k}>
                        {ACTIVITY_LABELS[k]}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="plan-title" className="block text-xs font-semibold text-slate-700 mb-1">
                Description (optional)
              </label>
              <input
                id="plan-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={`e.g., ${ACTIVITY_LABELS[activityType]}`}
                maxLength={120}
                className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="plan-location" className="block text-xs font-semibold text-slate-700 mb-1">
                  Destination / area
                </label>
                <input
                  id="plan-location"
                  type="text"
                  value={locationName}
                  onChange={(e) => setLocationName(e.target.value)}
                  placeholder="e.g., College Street, Kolkata"
                  maxLength={100}
                  className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  required
                />
              </div>

              <div>
                <label htmlFor="plan-travel" className="block text-xs font-semibold text-slate-700 mb-1">
                  Travel method
                </label>
                <select
                  id="plan-travel"
                  value={travelMethod}
                  onChange={(e) => setTravelMethod(e.target.value as TravelMethod)}
                  className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                >
                  {(Object.keys(TRAVEL_LABELS) as TravelMethod[]).map((k) => (
                    <option key={k} value={k}>
                      {TRAVEL_LABELS[k]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label htmlFor="plan-time" className="block text-xs font-semibold text-slate-700 mb-1">
                  Start time
                </label>
                <input
                  id="plan-time"
                  type="time"
                  value={scheduledTime}
                  onChange={(e) => setScheduledTime(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-teal-600"
                  required
                />
              </div>
              <div>
                <label htmlFor="plan-duration" className="block text-xs font-semibold text-slate-700 mb-1">
                  Duration (minutes)
                </label>
                <input
                  id="plan-duration"
                  type="number"
                  min={5}
                  max={720}
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value))}
                  className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-teal-600"
                  required
                />
              </div>
            </div>

            <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={reminderEnabled}
                onChange={(e) => setReminderEnabled(e.target.checked)}
                className="accent-teal-700"
              />
              <span>Enable reminder if air conditions change before this activity</span>
            </label>

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors min-h-[44px]"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>{editingId ? 'Save Changes & Update Suggestion' : 'Add to Plan & Check Air Advice'}</span>
            </button>
          </form>
        </section>

        {/* Timeline / Checklist List */}
        <section className="lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-900">
              {viewMode === 'timeline' ? 'Your Daily Timeline' : 'Daily Action Checklist'}
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleAiScheduleReview}
                disabled={aiReviewLoading}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-800 bg-teal-50 border border-teal-200 hover:bg-teal-100 rounded-lg whitespace-nowrap min-h-[36px] disabled:opacity-60"
              >
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{aiReviewLoading ? 'Checking...' : 'AI Day Check'}</span>
              </button>
              {plans.length > 0 && (
                <button
                  type="button"
                  onClick={handleRecalculateAll}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg whitespace-nowrap min-h-[36px]"
                >
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Revise for Current Conditions</span>
                </button>
              )}
            </div>
          </div>

          {aiReviewError && (
            <div role="alert" className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-950">
              {aiReviewError}
            </div>
          )}

          {aiReview && (
            <div className="bg-[#f6f9f8] border border-teal-200 rounded-xl p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-teal-800 inline-flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>AI Air-Safe Schedule Review</span>
                </span>
                <button
                  type="button"
                  onClick={() => setAiReview(null)}
                  className="text-slate-500 hover:text-slate-800 underline"
                >
                  Dismiss
                </button>
              </div>
              <p className="text-sm text-slate-800 leading-relaxed">{aiReview.answer}</p>
              {aiReview.practicalSteps.length > 0 && (
                <ul className="space-y-1 text-xs text-slate-700 list-disc pl-5">
                  {aiReview.practicalSteps.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {sortedPlans.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
              <p className="text-sm font-semibold text-slate-900">No trips or activities planned yet</p>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Add a commute, school run, walk, bike ride, house cleaning, cooking, purifier session, or heating block to receive tailored air-quality suggestions.
              </p>
            </div>
          ) : (
            <div className="space-y-4" data-testid="planner-list">
              {sortedPlans.map((plan) => (
                <article
                  key={plan.id}
                  className={`bg-white border border-slate-200 rounded-xl p-5 space-y-3 transition-opacity ${
                    plan.completed ? 'opacity-70' : ''
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <input
                        type="checkbox"
                        checked={plan.completed}
                        onChange={() => handleToggleCompleted(plan)}
                        aria-label={`Mark "${plan.title}" as completed`}
                        className="mt-1 h-4 w-4 accent-teal-700 cursor-pointer"
                      />
                      <div>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 font-mono tabular-nums">
                          <span className="font-semibold text-teal-800">{plan.scheduledTime}</span>
                          <span aria-hidden="true">·</span>
                          <span>{plan.durationMinutes} min</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-sans">{plan.locationName}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-sans">{TRAVEL_LABELS[plan.travelMethod]}</span>
                        </div>
                        <h3
                          className={`text-base font-bold text-slate-900 mt-1 ${
                            plan.completed ? 'line-through' : ''
                          }`}
                        >
                          {plan.title}
                        </h3>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleToggleReminder(plan)}
                        aria-label={
                          plan.reminderEnabled
                            ? `Disable reminder for "${plan.title}"`
                            : `Enable reminder for "${plan.title}"`
                        }
                        className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100"
                      >
                        {plan.reminderEnabled ? (
                          <Bell className="w-4 h-4 text-teal-700" aria-hidden="true" />
                        ) : (
                          <BellOff className="w-4 h-4" aria-hidden="true" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStartEdit(plan)}
                        aria-label={`Edit "${plan.title}"`}
                        className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100"
                      >
                        <Edit3 className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeletePlan(plan.id)}
                        aria-label={`Delete "${plan.title}"`}
                        className="p-2 text-slate-500 hover:text-rose-700 rounded-lg hover:bg-rose-50"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {viewMode === 'timeline' && plan.suggestionStatus !== 'dismissed' && (
                    <div className="pt-3 border-t border-slate-100 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-teal-800">
                          {plan.suggestionStatus === 'accepted'
                            ? 'Suggestion accepted'
                            : 'Air-aware suggestion'}
                        </span>
                        {plan.suggestionStatus === 'pending' && (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleAcceptSuggestion(plan)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-md whitespace-nowrap"
                            >
                              <Check className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Accept</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDismissSuggestion(plan)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-slate-600 bg-white border border-slate-300 hover:bg-slate-50 rounded-md whitespace-nowrap"
                            >
                              <X className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Dismiss</span>
                            </button>
                          </div>
                        )}
                      </div>
                      <p className="text-sm font-medium text-slate-900">{plan.suggestionSummary}</p>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        <strong className="text-slate-700">Why: </strong>
                        {plan.suggestionRationale}
                      </p>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
