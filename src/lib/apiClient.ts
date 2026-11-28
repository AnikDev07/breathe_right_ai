import type {
  AirQualityData,
  AirQualityHistoryData,
  CityLocation,
  PlanItem,
  ReductionActionLog,
  UserProfile,
} from '../types/air';

export async function fetchAirQuality(location: CityLocation): Promise<AirQualityData> {
  const params = new URLSearchParams({
    lat: String(location.lat),
    lon: String(location.lon),
    name: location.name,
    country: location.country,
    id: location.id,
  });
  const res = await fetch(`/api/air-quality?${params.toString()}`);
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || 'Could not load air-quality readings.');
  }
  return (await res.json()) as AirQualityData;
}

export async function fetchAirQualityHistory(location: CityLocation): Promise<AirQualityHistoryData> {
  const params = new URLSearchParams({
    lat: String(location.lat),
    lon: String(location.lon),
    name: location.name,
    country: location.country,
    id: location.id,
  });
  const res = await fetch(`/api/air-quality/history?${params.toString()}`);
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || 'Could not load 7-day air-quality history.');
  }
  return (await res.json()) as AirQualityHistoryData;
}

export async function searchCities(queryText: string): Promise<{ results: CityLocation[]; source: string }> {
  const res = await fetch(`/api/cities/search?q=${encodeURIComponent(queryText)}`);
  if (!res.ok) {
    throw new Error('Could not search cities.');
  }
  return (await res.json()) as { results: CityLocation[]; source: string };
}

export interface GeminiAdvicePayload {
  headline: string;
  commuteAndOutdoors: string;
  indoorAndCooking: string;
  protectionNote: string;
}

export async function fetchAiAdvice(
  airData: AirQualityData,
  profile: UserProfile,
  plans: PlanItem[]
): Promise<{ advice: GeminiAdvicePayload; model: string }> {
  const res = await fetch('/api/ai/advice', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ airData, profile, plans }),
  });
  const body = (await res.json().catch(() => ({}))) as {
    advice?: GeminiAdvicePayload;
    model?: string;
    error?: string;
  };
  if (!res.ok || !body.advice) {
    throw new Error(body.error || 'AI briefing unavailable.');
  }
  return { advice: body.advice, model: body.model || 'gemini-4-hydrogen' };
}

export interface AskAiResult {
  onTopic: boolean;
  answer: string;
  directImpact?: string;
  practicalSteps: string[];
  suggestedFollowUps: string[];
}

export async function askAirAi(params: {
  question: string;
  airData: AirQualityData | null;
  profile: UserProfile;
  plans: PlanItem[];
}): Promise<{ result: AskAiResult; model: string }> {
  const res = await fetch('/api/ai/ask', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const body = (await res.json().catch(() => ({}))) as {
    result?: AskAiResult;
    model?: string;
    error?: string;
  };
  if (!res.ok || !body.result) {
    throw new Error(body.error || 'Ask BreatheRight.ai is currently unavailable.');
  }
  return { result: body.result, model: body.model || 'gemini-4-hydrogen' };
}

export async function reverseGeocodeCoords(
  lat: number,
  lon: number
): Promise<{ location: CityLocation; source: string }> {
  const params = new URLSearchParams({ lat: String(lat), lon: String(lon) });
  const res = await fetch(`/api/cities/reverse?${params.toString()}`);
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || 'Could not resolve your coordinates.');
  }
  return (await res.json()) as { location: CityLocation; source: string };
}

export async function fetchCurrentBrowserLocation(): Promise<{ location: CityLocation; source: string }> {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    throw new Error('Location detection is not supported by this browser.');
  }

  const position = await new Promise<GeolocationPosition>((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      resolve,
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          reject(new Error('Location permission was denied. Allow location access in your browser or search for a city instead.'));
        } else if (err.code === err.POSITION_UNAVAILABLE) {
          reject(new Error('Your device could not determine your current position right now.'));
        } else if (err.code === err.TIMEOUT) {
          reject(new Error('Location lookup timed out. Please try again or search for your city.'));
        } else {
          reject(new Error('Could not fetch your current location.'));
        }
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 180000 }
    );
  });

  return reverseGeocodeCoords(position.coords.latitude, position.coords.longitude);
}

export interface LocalAuthResponse {
  token: string;
  profile: UserProfile;
  savedCities: CityLocation[];
  plans: PlanItem[];
  actionLogs: ReductionActionLog[];
}

export async function localSignUp(
  email: string,
  password: string,
  profile: UserProfile
): Promise<LocalAuthResponse> {
  const res = await fetch('/api/auth/signup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, profile }),
  });
  const data = (await res.json().catch(() => ({}))) as LocalAuthResponse & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || 'Sign-up failed.');
  }
  return data;
}

export async function localSignIn(email: string, password: string): Promise<LocalAuthResponse> {
  const res = await fetch('/api/auth/signin', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const data = (await res.json().catch(() => ({}))) as LocalAuthResponse & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || 'Sign-in failed.');
  }
  return data;
}

export async function localUpdateProfile(token: string, profile: UserProfile): Promise<void> {
  const res = await fetch('/api/user/profile', {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(profile),
  });
  if (!res.ok) throw new Error('Failed to save profile.');
}

export async function localSaveCity(token: string, city: CityLocation): Promise<void> {
  await fetch(`/api/user/cities/${encodeURIComponent(city.id)}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(city),
  });
}

export async function localRemoveCity(token: string, cityId: string): Promise<void> {
  await fetch(`/api/user/cities/${encodeURIComponent(cityId)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
}

export async function localSavePlan(token: string, plan: PlanItem): Promise<void> {
  await fetch(`/api/user/plans/${encodeURIComponent(plan.id)}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(plan),
  });
}

export async function localDeletePlan(token: string, planId: string): Promise<void> {
  await fetch(`/api/user/plans/${encodeURIComponent(planId)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
}

export async function localAddActionLog(token: string, log: ReductionActionLog): Promise<void> {
  await fetch('/api/user/actions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(log),
  });
}

export async function localDeleteAccount(token: string): Promise<void> {
  const res = await fetch('/api/user/account', {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error('Failed to delete account.');
}
