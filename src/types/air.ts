export type AgeRange = 'child' | 'student' | 'adult' | 'older_adult';

export type SensitivityTag =
  | 'asthma'
  | 'copd_respiratory'
  | 'allergies'
  | 'cardiovascular'
  | 'pregnant'
  | 'sensitive_child';

export type AqiScale = 'us' | 'eu';
export type TempUnit = 'c' | 'f';
export type AppLanguage = 'en' | 'hi' | 'bn' | 'es';

export interface CityLocation {
  id: string;
  name: string;
  country: string;
  lat: number;
  lon: number;
}

export interface UserPreferences {
  aqiScale: AqiScale;
  tempUnit: TempUnit;
  language: AppLanguage;
  notificationsEnabled: boolean;
  reducedMotion: boolean;
}

export interface UserProfile {
  uid: string;
  authMode: 'firebase' | 'local' | 'guest';
  displayName: string;
  email?: string;
  ageRange: AgeRange;
  guardianMode: boolean;
  sensitivities: SensitivityTag[];
  homeLocation: CityLocation;
  workLocation?: CityLocation | null;
  preferences: UserPreferences;
}

export interface HourlyPoint {
  time: string;
  usAqi: number;
  euAqi: number;
  pm25: number;
  pm10: number;
  ozone: number;
  no2: number;
  tempC: number;
  windKmh: number;
  humidity: number;
}

export interface AirQualityData {
  location: CityLocation;
  updatedAt: string;
  source: string;
  isDemoFallback: boolean;
  fallbackReason?: string;
  current: {
    usAqi: number;
    euAqi: number;
    pm25: number;
    pm10: number;
    ozone: number;
    no2: number;
    so2: number;
    co: number;
    tempC: number;
    humidity: number;
    windKmh: number;
  };
  hourly: HourlyPoint[];
}

export interface DailyHistoryPoint {
  date: string;
  label: string;
  avgUsAqi: number;
  maxUsAqi: number;
  avgEuAqi: number;
  maxEuAqi: number;
  avgPm25: number;
  avgPm10: number;
}

export interface AirQualityHistoryData {
  location: CityLocation;
  updatedAt: string;
  source: string;
  isDemoFallback: boolean;
  fallbackReason?: string;
  days: DailyHistoryPoint[];
}

export type AqiCategoryKey =
  | 'good'
  | 'moderate'
  | 'sensitive'
  | 'unhealthy'
  | 'very_unhealthy'
  | 'hazardous';

export interface AqiCategoryMeta {
  key: AqiCategoryKey;
  label: string;
  shortLabel: string;
  summary: string;
  iconName: 'check' | 'minus' | 'alert' | 'shield' | 'octagon' | 'skull';
  bgClass: string;
  textClass: string;
  borderClass: string;
  badgeClass: string;
  accentHex: string;
}

export type ActivityType =
  | 'commute_college'
  | 'commute_work'
  | 'school_dropoff'
  | 'errands_shopping'
  | 'outdoor_exercise'
  | 'outdoor_play'
  | 'morning_walk'
  | 'cycling_ride'
  | 'gardening_yard'
  | 'cooking'
  | 'barbecue'
  | 'cleaning_vacuuming'
  | 'air_purifier'
  | 'wood_incense_smoke'
  | 'heater_use'
  | 'ventilation';

export type TravelMethod =
  | 'walk'
  | 'cycle'
  | 'bus_transit'
  | 'metro_train'
  | 'car'
  | 'none';

export type SuggestionStatus = 'pending' | 'accepted' | 'dismissed';

export interface PlanSuggestion {
  summary: string;
  rationale: string;
  recommendedTravelMethod?: TravelMethod;
  recommendedTime?: string;
  safetyNote?: string;
}

export interface PlanItem {
  id: string;
  title: string;
  activityType: ActivityType;
  travelMethod: TravelMethod;
  locationName: string;
  lat: number;
  lon: number;
  scheduledTime: string;
  durationMinutes: number;
  completed: boolean;
  reminderEnabled: boolean;
  suggestionStatus: SuggestionStatus;
  suggestionSummary: string;
  suggestionRationale: string;
  createdAt: string;
  updatedAt: string;
}

export interface ReductionActionDef {
  id: string;
  title: string;
  category: 'mobility' | 'energy' | 'cooking' | 'indoor_air' | 'community';
  description: string;
  sustainableAlternative: string;
  directImpact: string;
  whyItMatters: string;
}

export interface ReductionActionLog {
  id: string;
  actionId: string;
  title: string;
  category: string;
  dateKey: string;
  createdAt: string;
}

export type NavTab = 'dashboard' | 'planner' | 'cities' | 'health' | 'actions';
