import type {
  ActivityType,
  AirQualityData,
  AqiCategoryMeta,
  AqiScale,
  CityLocation,
  DailyHistoryPoint,
  HourlyPoint,
  PlanSuggestion,
  ReductionActionLog,
  SensitivityTag,
  TempUnit,
  TravelMethod,
  UserProfile,
} from '../types/air';

export function buildDetectedCityLocation(
  lat: number,
  lon: number,
  placeName?: string,
  country?: string
): CityLocation {
  const clampedLat = Math.max(-90, Math.min(90, Number(lat) || 0));
  const clampedLon = Math.max(-180, Math.min(180, Number(lon) || 0));
  const cleanName = (placeName || '').trim().slice(0, 80);
  const cleanCountry = (country || '').trim().slice(0, 80) || 'Current GPS';
  const fallbackName = `My Location (${clampedLat.toFixed(2)}, ${clampedLon.toFixed(2)})`;
  const finalName = cleanName || fallbackName;
  const latTag = clampedLat.toFixed(2).replace(/\./g, '_').replace(/-/g, 'm');
  const lonTag = clampedLon.toFixed(2).replace(/\./g, '_').replace(/-/g, 'm');
  const idSlug = finalName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);

  return {
    id: `loc-${idSlug || 'gps'}-${latTag}-${lonTag}`.slice(0, 120),
    name: finalName,
    country: cleanCountry,
    lat: Number(clampedLat.toFixed(4)),
    lon: Number(clampedLon.toFixed(4)),
  };
}

export function getAqiCategory(aqiValue: number, scale: AqiScale = 'us'): AqiCategoryMeta {
  // Normalize EU AQI roughly onto US breakpoints if scale === 'eu'
  const normalized =
    scale === 'eu'
      ? aqiValue <= 20
        ? 35
        : aqiValue <= 40
          ? 75
          : aqiValue <= 60
            ? 120
            : aqiValue <= 80
              ? 170
              : aqiValue <= 100
                ? 240
                : 320
      : aqiValue;

  if (normalized <= 50) {
    return {
      key: 'good',
      label: 'Good',
      shortLabel: 'Good',
      summary: 'Air quality is clean and poses minimal risk for most people.',
      iconName: 'check',
      bgClass: 'bg-emerald-50',
      textClass: 'text-emerald-900',
      borderClass: 'border-emerald-200',
      badgeClass: 'bg-emerald-700 text-white',
      accentHex: '#047857',
    };
  }
  if (normalized <= 100) {
    return {
      key: 'moderate',
      label: 'Moderate',
      shortLabel: 'Moderate',
      summary:
        'Air quality is acceptable overall, though unusually sensitive individuals may notice mild irritation.',
      iconName: 'minus',
      bgClass: 'bg-sky-50',
      textClass: 'text-sky-950',
      borderClass: 'border-sky-200',
      badgeClass: 'bg-sky-700 text-white',
      accentHex: '#0369A1',
    };
  }
  if (normalized <= 150) {
    return {
      key: 'sensitive',
      label: 'Unhealthy for Sensitive Groups',
      shortLabel: 'Sensitive Risk',
      summary:
        'Children, older adults, and people with asthma or respiratory conditions may feel effects.',
      iconName: 'alert',
      bgClass: 'bg-amber-50',
      textClass: 'text-amber-950',
      borderClass: 'border-amber-300',
      badgeClass: 'bg-amber-700 text-white',
      accentHex: '#B45309',
    };
  }
  if (normalized <= 200) {
    return {
      key: 'unhealthy',
      label: 'Unhealthy',
      shortLabel: 'Unhealthy',
      summary:
        'Everyone may begin to experience irritation; sensitive groups should cut back prolonged outdoor exertion.',
      iconName: 'shield',
      bgClass: 'bg-orange-50',
      textClass: 'text-orange-950',
      borderClass: 'border-orange-300',
      badgeClass: 'bg-orange-700 text-white',
      accentHex: '#C2410C',
    };
  }
  if (normalized <= 300) {
    return {
      key: 'very_unhealthy',
      label: 'Very Unhealthy',
      shortLabel: 'Very Unhealthy',
      summary:
        'Health alert: increased risk for everyone. Shift vigorous activity indoors and filter indoor air.',
      iconName: 'octagon',
      bgClass: 'bg-rose-50',
      textClass: 'text-rose-950',
      borderClass: 'border-rose-300',
      badgeClass: 'bg-rose-700 text-white',
      accentHex: '#BE123C',
    };
  }
  return {
    key: 'hazardous',
    label: 'Hazardous',
    shortLabel: 'Hazardous',
    summary:
      'Emergency conditions: stay indoors with windows sealed, run filtration if available, and avoid outdoor exertion.',
    iconName: 'skull',
    bgClass: 'bg-purple-50',
    textClass: 'text-purple-950',
    borderClass: 'border-purple-300',
    badgeClass: 'bg-purple-800 text-white',
    accentHex: '#6B21A8',
  };
}

export function formatTemperature(tempC: number, unit: TempUnit): string {
  if (unit === 'f') {
    return `${Math.round((tempC * 9) / 5 + 32)}°F`;
  }
  return `${Math.round(tempC)}°C`;
}

export function getDisplayAqi(data: AirQualityData, scale: AqiScale): number {
  return scale === 'eu' ? data.current.euAqi : data.current.usAqi;
}

export interface PollutantDetail {
  key: 'pm25' | 'pm10' | 'ozone' | 'no2';
  name: string;
  formula: string;
  value: number;
  unit: string;
  levelLabel: 'Low' | 'Elevated' | 'High';
  plainMeaning: string;
}

export function getPollutantBreakdown(data: AirQualityData): PollutantDetail[] {
  const { pm25, pm10, ozone, no2 } = data.current;
  return [
    {
      key: 'pm25',
      name: 'Fine Particles',
      formula: 'PM2.5',
      value: Number(pm25.toFixed(1)),
      unit: 'µg/m³',
      levelLabel: pm25 <= 15 ? 'Low' : pm25 <= 35 ? 'Elevated' : 'High',
      plainMeaning:
        'Microscopic particles from vehicle exhaust, smoke, and cooking that can travel deep into lungs.',
    },
    {
      key: 'pm10',
      name: 'Coarse Dust',
      formula: 'PM10',
      value: Number(pm10.toFixed(1)),
      unit: 'µg/m³',
      levelLabel: pm10 <= 45 ? 'Low' : pm10 <= 90 ? 'Elevated' : 'High',
      plainMeaning:
        'Road dust, construction grit, and pollen that irritate eyes, nose, and upper airways.',
    },
    {
      key: 'ozone',
      name: 'Ground Ozone',
      formula: 'O₃',
      value: Math.round(ozone),
      unit: 'µg/m³',
      levelLabel: ozone <= 100 ? 'Low' : ozone <= 140 ? 'Elevated' : 'High',
      plainMeaning:
        'Gas formed when sunlight reacts with traffic fumes; peaks in warm afternoons and narrows airways.',
    },
    {
      key: 'no2',
      name: 'Nitrogen Dioxide',
      formula: 'NO₂',
      value: Number(no2.toFixed(1)),
      unit: 'µg/m³',
      levelLabel: no2 <= 25 ? 'Low' : no2 <= 50 ? 'Elevated' : 'High',
      plainMeaning:
        'Traffic and fuel-burning gas strongest near busy roads and intersections during rush hours.',
    },
  ];
}

export interface PersonalizedAdviceResult {
  headline: string;
  summary: string;
  recommendations: { title: string; detail: string }[];
  bestWindow: string | null;
}

export function findCleanestWindow(hourly: HourlyPoint[], scale: AqiScale): string | null {
  if (!hourly || hourly.length === 0) return null;
  let best = hourly[0];
  let bestScore = scale === 'eu' ? best.euAqi : best.usAqi;
  for (const pt of hourly.slice(0, 18)) {
    const val = scale === 'eu' ? pt.euAqi : pt.usAqi;
    if (val < bestScore) {
      bestScore = val;
      best = pt;
    }
  }
  const d = new Date(best.time);
  if (Number.isNaN(d.getTime())) return null;
  const hh = d.getHours().toString().padStart(2, '0');
  const nextHh = ((d.getHours() + 2) % 24).toString().padStart(2, '0');
  return `${hh}:00–${nextHh}:00 (${scale === 'eu' ? 'EU' : 'US'} AQI ~${Math.round(bestScore)})`;
}

export function getPersonalizedAdvice(
  data: AirQualityData,
  profile: UserProfile
): PersonalizedAdviceResult {
  const scale = profile.preferences.aqiScale;
  const aqi = getDisplayAqi(data, scale);
  const category = getAqiCategory(aqi, scale);
  const isSensitive =
    profile.sensitivities.length > 0 ||
    profile.ageRange === 'child' ||
    profile.ageRange === 'older_adult' ||
    profile.guardianMode;

  const bestWindow = findCleanestWindow(data.hourly, scale);
  const recs: { title: string; detail: string }[] = [];

  const isElevatedOrWorse =
    category.key === 'sensitive' ||
    category.key === 'unhealthy' ||
    category.key === 'very_unhealthy' ||
    category.key === 'hazardous';

  if (profile.ageRange === 'child' || profile.guardianMode) {
    recs.push({
      title: 'Parent / Guardian Play & School Note',
      detail: isElevatedOrWorse
        ? 'Air quality is strained right now. Choose indoor play or short shaded walks, keep school-run car windows closed in traffic, and avoid placing N95 masks on toddlers under 2.'
        : 'Conditions are generally suitable for schoolyard play and outdoor walks. Keep an eye on afternoon breeze and busy pickup lanes.',
    });
  } else if (profile.ageRange === 'student') {
    recs.push({
      title: 'Campus Commute & Sports',
      detail: isElevatedOrWorse
        ? 'Take metro/rail or an enclosed bus on busy corridors rather than cycling beside heavy traffic, and shift intense outdoor training indoors.'
        : 'Walking or cycling to class is comfortable today; quieter tree-lined side streets keep roadside NO₂ lower than main avenues.',
    });
  } else if (profile.ageRange === 'older_adult') {
    recs.push({
      title: 'Daily Pacing & Comfort',
      detail: isElevatedOrWorse
        ? 'Keep outdoor errands brief and unhurried. Keep living spaces comfortably warm in cool weather and consider running an indoor HEPA filter.'
        : 'Clean air supports gentle outdoor walks. Stick to calmer morning streets and stay hydrated.',
    });
  } else {
    recs.push({
      title: 'Outdoors & Commuting',
      detail: isElevatedOrWorse
        ? 'Swap vigorous outdoor cardio for indoor exercise or lighter errands, and wear a well-fitted N95/KN95 if spending prolonged time near traffic or haze.'
        : 'Good conditions for outdoor workouts and active commuting.',
    });
  }

  if (profile.sensitivities.includes('asthma') || profile.sensitivities.includes('copd_respiratory')) {
    recs.push({
      title: 'Airway Protection',
      detail: isElevatedOrWorse
        ? 'Keep rescue medication accessible, close windows during rush-hour spikes, and use a well-fitted N95/KN95 outdoors if smoke or PM2.5 is high.'
        : 'Carry your regular inhaler as a precaution and monitor how your breathing feels if wind shifts dust.',
    });
  }

  if (data.current.ozone > 110) {
    recs.push({
      title: 'Watch Afternoon Ozone',
      detail:
        'Ground-level ozone is elevated. Particulate masks do not block ozone gas, so timing vigorous activity for early morning helps most.',
    });
  } else {
    recs.push({
      title: 'Indoor Ventilation Timing',
      detail:
        category.key === 'good' || category.key === 'moderate'
          ? 'Brief cross-ventilation helps refresh indoor air after cooking, especially during breezy hours.'
          : 'Keep windows closed while outdoor AQI is elevated, and rely on a range hood or HEPA purifier after cooking.',
    });
  }

  const headline = isSensitive && category.key === 'moderate'
    ? `Moderate air in ${data.location.name} — take light precautions`
    : `${category.label} air in ${data.location.name} (${scale.toUpperCase()} AQI ${Math.round(aqi)})`;

  const summary =
    isSensitive && isElevatedOrWorse
      ? `Because your profile prioritizes ${profile.guardianMode || profile.ageRange === 'child' ? 'child & family safety' : 'sensitive airways'}, aim for lower-exertion indoor options or cleaner forecast hours today.`
      : category.summary;

  return {
    headline,
    summary,
    recommendations: recs,
    bestWindow,
  };
}

function parseScheduledHour(scheduledTime: string): number {
  const parts = scheduledTime.split(':');
  const h = Number.parseInt(parts[0] || '9', 10);
  return Number.isFinite(h) ? Math.min(23, Math.max(0, h)) : 9;
}

function pickForecastForTime(data: AirQualityData, scheduledTime: string): HourlyPoint | null {
  if (!data.hourly.length) return null;
  const targetHour = parseScheduledHour(scheduledTime);
  let best = data.hourly[0];
  let minDiff = 24;
  for (const pt of data.hourly) {
    const h = new Date(pt.time).getHours();
    const diff = Math.abs(h - targetHour);
    if (diff < minDiff) {
      minDiff = diff;
      best = pt;
    }
  }
  return best;
}

export function generatePlanSuggestion(
  input: {
    activityType: ActivityType;
    travelMethod: TravelMethod;
    scheduledTime: string;
    durationMinutes: number;
    locationName: string;
  },
  airData: AirQualityData,
  profile: UserProfile
): PlanSuggestion {
  const scale = profile.preferences.aqiScale;
  const forecastAtTime = pickForecastForTime(airData, input.scheduledTime);
  const aqiAtTime = forecastAtTime
    ? scale === 'eu'
      ? forecastAtTime.euAqi
      : forecastAtTime.usAqi
    : getDisplayAqi(airData, scale);
  const cat = getAqiCategory(aqiAtTime, scale);
  const isSensitive =
    profile.sensitivities.length > 0 ||
    profile.ageRange === 'child' ||
    profile.ageRange === 'older_adult' ||
    profile.guardianMode;

  // Find cleaner forecast hour if available
  const cleanerSlot = airData.hourly.slice(0, 24).find((pt) => {
    const v = scale === 'eu' ? pt.euAqi : pt.usAqi;
    return v <= aqiAtTime - 18;
  });
  const cleanerTimeStr = cleanerSlot
    ? `${new Date(cleanerSlot.time).getHours().toString().padStart(2, '0')}:00`
    : undefined;

  if (input.activityType === 'commute_college' || input.activityType === 'commute_work') {
    const activeTransit = input.travelMethod === 'walk' || input.travelMethod === 'cycle';
    if (cat.key !== 'good' && activeTransit) {
      return {
        summary: cleanerTimeStr
          ? `Switch to metro/bus or shift departure toward ${cleanerTimeStr} along quieter side streets.`
          : 'Switch to enclosed metro or bus transit instead of walking/cycling beside heavy traffic.',
        rationale: `Forecast for ${input.locationName} around ${input.scheduledTime} shows ${cat.label} air (${scale.toUpperCase()} AQI ~${Math.round(aqiAtTime)}). Active breathing during walking/cycling near traffic increases particle intake.`,
        recommendedTravelMethod: 'metro_train',
        recommendedTime: cleanerTimeStr,
      };
    }
    if (input.travelMethod === 'car' && (cat.key === 'good' || cat.key === 'moderate')) {
      return {
        summary: 'Transit or walking on tree-lined side streets works well today and cuts tailpipe idling.',
        rationale: `Air quality around ${input.scheduledTime} is ${cat.label} (${scale.toUpperCase()} AQI ~${Math.round(aqiAtTime)}), making bus, metro, or a calm walk comfortable.`,
        recommendedTravelMethod: 'bus_transit',
      };
    }
    return {
      summary: `Your planned ${input.travelMethod.replace('_', ' ')} trip looks appropriate; pick routes set back from congested intersections.`,
      rationale: `Hourly forecast near ${input.scheduledTime} indicates ${cat.label} conditions (${scale.toUpperCase()} AQI ~${Math.round(aqiAtTime)}).`,
    };
  }

  if (input.activityType === 'outdoor_exercise' || input.activityType === 'outdoor_play') {
    const highRisk =
      cat.key === 'unhealthy' ||
      cat.key === 'very_unhealthy' ||
      cat.key === 'hazardous' ||
      (isSensitive && cat.key === 'sensitive');

    if (highRisk) {
      return {
        summary: cleanerTimeStr
          ? `Move outdoor ${input.activityType === 'outdoor_play' ? 'play' : 'exercise'} indoors, or reschedule to ${cleanerTimeStr} when AQI is forecast lower.`
          : `Move ${input.activityType === 'outdoor_play' ? 'children’s play' : 'vigorous exercise'} indoors today and avoid strenuous outdoor effort.`,
        rationale: `At ${input.scheduledTime}, ${input.locationName} is forecast at ${cat.label} (${scale.toUpperCase()} AQI ~${Math.round(aqiAtTime)}), which increases airway strain during deep breathing.`,
        recommendedTime: cleanerTimeStr,
      };
    }
    return {
      summary: `${input.activityType === 'outdoor_play' ? 'Outdoor play' : 'Outdoor exercise'} is fine at ${input.scheduledTime}; stay hydrated and watch for local traffic dust.`,
      rationale: `Forecast shows ${cat.label} air (${scale.toUpperCase()} AQI ~${Math.round(aqiAtTime)}).`,
    };
  }

  if (input.activityType === 'barbecue') {
    const lowWind = (forecastAtTime?.windKmh ?? airData.current.windKmh) < 8;
    return {
      summary: lowWind
        ? 'Use an electric or clean gas grill instead of charcoal/wood, trim fat flare-ups, and position seating upwind.'
        : 'Choose clean gas or electric grilling over charcoal/wood, avoid lighter fluid, and keep smoke away from open house windows.',
      rationale: lowWind
        ? `Light wind (~${Math.round(forecastAtTime?.windKmh ?? airData.current.windKmh)} km/h) around ${input.scheduledTime} slows smoke dispersion, allowing fine PM2.5 particles to linger near guests.`
        : 'Charcoal and wood smoke create sharp local PM2.5 spikes; cleaner fuel and fat-drip control keep smoke substantially lower.',
    };
  }

  if (input.activityType === 'cooking') {
    const canVent = cat.key === 'good' || cat.key === 'moderate';
    return {
      summary: canVent
        ? 'Run your kitchen exhaust hood on medium-high and crack a window briefly while cooking.'
        : 'Run a vented exhaust hood or portable HEPA cleaner while cooking, and keep exterior windows closed until outdoor AQI improves.',
      rationale: canVent
        ? `Indoor cooking releases PM2.5 and NO₂; outdoor air is ${cat.label}, so brief cross-ventilation clears indoor fumes safely.`
        : `Because outdoor air is ${cat.label}, mechanical kitchen exhaust and indoor filtration prevent bringing outdoor haze inside.`,
    };
  }

  if (input.activityType === 'heater_use') {
    const tempC = forecastAtTime?.tempC ?? airData.current.tempC;
    const isCold = tempC < 15;
    const vulnerablePresent =
      profile.ageRange === 'child' ||
      profile.ageRange === 'older_adult' ||
      profile.guardianMode ||
      profile.sensitivities.includes('cardiovascular') ||
      profile.sensitivities.includes('copd_respiratory');

    return {
      summary: vulnerablePresent
        ? 'Maintain a safe indoor temperature (at least 20–21°C / 68–70°F for children or older adults). Save energy safely by sealing window drafts and wearing warm layers rather than dropping heat too low.'
        : isCold
          ? 'Keep living areas at a safe comfortable baseline (19–21°C / 66–70°F), wear warm layers, and lower the thermostat only by 1°C in unoccupied rooms.'
          : 'Outdoor temperatures are mild—turn off supplemental combustion heaters, use warm sweaters if needed, and avoid unvented fuel heaters indoors.',
      rationale:
        'Safe indoor warmth is essential for respiratory and cardiovascular health; lowering energy waste via draft-proofing, zoning, and warm layers avoids any cold-stress risk.',
      safetyNote: 'Health first: never turn heating down to unsafe indoor temperatures.',
    };
  }

  if (input.activityType === 'school_dropoff') {
    const activeTransit = input.travelMethod === 'walk' || input.travelMethod === 'cycle';
    if (cat.key !== 'good' && activeTransit) {
      return {
        summary: 'Use side streets away from drop-off traffic or switch to an enclosed bus/car with cabin recirculation on, and switch off engines while waiting at the gate.',
        rationale: `At ${input.scheduledTime}, ${input.locationName} is forecast at ${cat.label} (${scale.toUpperCase()} AQI ~${Math.round(aqiAtTime)}). School pickup lanes concentrate tailpipe PM2.5 and NO₂ at child breathing height.`,
        recommendedTravelMethod: 'bus_transit',
      };
    }
    return {
      summary: 'Turn off the engine while parked outside school (no idling >30s), and use cabin air recirculation in dense pickup queues.',
      rationale: `Forecast near ${input.scheduledTime} shows ${cat.label} conditions (${scale.toUpperCase()} AQI ~${Math.round(aqiAtTime)}); avoiding idling protects children along the sidewalk.`,
    };
  }

  if (input.activityType === 'errands_shopping') {
    if (input.travelMethod === 'car') {
      return {
        summary: cleanerTimeStr
          ? `Combine stops into one round trip around ${cleanerTimeStr} or take shared transit to avoid cold-start exhaust.`
          : 'Combine stops into one continuous trip, avoid drive-thru idling, or use bus/metro where convenient.',
        rationale: `Combining errands cuts repeated cold-engine emissions; forecast around ${input.scheduledTime} is ${cat.label} (${scale.toUpperCase()} AQI ~${Math.round(aqiAtTime)}).`,
        recommendedTravelMethod: cat.key === 'good' || cat.key === 'moderate' ? 'bus_transit' : undefined,
        recommendedTime: cleanerTimeStr,
      };
    }
    return {
      summary:
        cat.key === 'good' || cat.key === 'moderate'
          ? `Good window for errands at ${input.scheduledTime}; carry a reusable bag and stick to quieter streets.`
          : 'Keep outdoor errand stops brief, wear a well-fitted N95/KN95 if hazy, and cluster stops into a single trip.',
      rationale: `Forecast around ${input.scheduledTime} shows ${cat.label} air (${scale.toUpperCase()} AQI ~${Math.round(aqiAtTime)}).`,
    };
  }

  if (input.activityType === 'morning_walk') {
    const elevated = cat.key !== 'good' && (isSensitive || cat.key !== 'moderate');
    return {
      summary: elevated
        ? cleanerTimeStr
          ? `Shorten the walk or shift to ${cleanerTimeStr} along tree-lined parks away from arterial roads.`
          : 'Keep the walk brief on calmer residential streets, or substitute gentle indoor stretching today.'
        : `Comfortable conditions for a calm walk around ${input.scheduledTime}; parks and side streets keep roadside dust lower.`,
      rationale: `Forecast for ${input.locationName} near ${input.scheduledTime} is ${cat.label} (${scale.toUpperCase()} AQI ~${Math.round(aqiAtTime)}).`,
      recommendedTime: elevated ? cleanerTimeStr : undefined,
    };
  }

  if (input.activityType === 'cycling_ride') {
    const elevated = cat.key !== 'good' && (isSensitive || cat.key !== 'moderate');
    return {
      summary: elevated
        ? cleanerTimeStr
          ? `Move cycling to ${cleanerTimeStr} on separated park trails, or swap to an indoor stationary ride.`
          : 'Heavy traffic corridors raise particle intake during cycling; shift to indoor cycling or a well-fitted N95/KN95 on low-traffic paths.'
        : `Good riding weather at ${input.scheduledTime}; choose low-traffic bike lanes set back from diesel bus routes.`,
      rationale: `Cycling increases ventilation rate by 2–4×; at ${input.scheduledTime}, ${input.locationName} is forecast at ${cat.label} (${scale.toUpperCase()} AQI ~${Math.round(aqiAtTime)}).`,
      recommendedTime: elevated ? cleanerTimeStr : undefined,
    };
  }

  if (input.activityType === 'gardening_yard') {
    const dustyOrElevated = airData.current.pm10 > 55 || cat.key !== 'good';
    return {
      summary: dustyOrElevated
        ? 'Lightly mist dry soil before sweeping, skip leaf blowers or burning garden trimmings, and wear a dust/KN95 mask if stirring up soil.'
        : 'Comfortable time for gardening; compost trimmings instead of burning leaves to keep local PM2.5 low.',
      rationale: dustyOrElevated
        ? `PM10 coarse dust (${airData.current.pm10.toFixed(0)} µg/m³) and ${cat.label} air increase airway irritation when soil and pollen become airborne.`
        : 'Composting avoids sudden open-smoke spikes while outdoor air conditions are supportive.',
    };
  }

  if (input.activityType === 'cleaning_vacuuming') {
    const canVent = cat.key === 'good' || cat.key === 'moderate';
    return {
      summary: canVent
        ? 'Use damp microfiber cloths and a HEPA vacuum instead of dry sweeping, skip aerosol sprays, and open windows briefly afterward.'
        : 'Use damp mopping and a HEPA vacuum without harsh aerosol cleaners, and run a room air purifier instead of opening windows.',
      rationale: canVent
        ? `Dry sweeping resuspends settled PM2.5/PM10; since outdoor air is ${cat.label}, brief ventilation clears indoor dust and cleaning fumes.`
        : `Because outdoor AQI is ~${Math.round(aqiAtTime)} (${cat.label}), wet cleaning plus indoor HEPA filtration captures dust without letting outdoor haze inside.`,
    };
  }

  if (input.activityType === 'air_purifier') {
    const elevated = cat.key !== 'good';
    return {
      summary: elevated
        ? 'Close exterior windows and run a true-HEPA purifier on medium-high 30–60 minutes before sleeping or resting (skip ozone ionizer modes).'
        : 'Run your HEPA purifier on a quiet low/auto setting if near busy roads, and keep windows cracked only during clean breezy hours.',
      rationale: `At ${scale.toUpperCase()} AQI ~${Math.round(aqiAtTime)} (${cat.label}), enclosed filtration substantially lowers indoor fine particles when doors and windows stay shut.`,
    };
  }

  if (input.activityType === 'wood_incense_smoke') {
    const elevated = cat.key !== 'good';
    return {
      summary: elevated
        ? 'Skip burning candles, incense, or wood indoors today—outdoor AQI is already elevated, so indoor smoke traps fine PM2.5. Use electric LED diffusers or warmers instead.'
        : 'Limit incense or candle burning to brief periods with active cross-ventilation or an exhaust fan, or choose flameless LED alternatives.',
      rationale: `Burning sticks, candles, or wood emits concentrated indoor PM2.5 and ultrafine soot; with outdoor air at ${cat.label} (${scale.toUpperCase()} AQI ~${Math.round(aqiAtTime)}), venting smoke safely is harder.`,
      safetyNote: 'Smoke-sensitive households and children benefit most from keeping indoor air completely smoke-free.',
    };
  }

  // Ventilation
  const cleanOutdoors = cat.key === 'good' || (cat.key === 'moderate' && !isSensitive);
  return {
    summary: cleanOutdoors
      ? `Good window to ventilate for 15–20 minutes around ${input.scheduledTime}.`
      : cleanerTimeStr
        ? `Keep windows closed at ${input.scheduledTime}; try ventilating briefly around ${cleanerTimeStr} instead.`
        : 'Keep windows sealed and use indoor HEPA air filtration until outdoor particulate levels ease.',
    rationale: cleanOutdoors
      ? `Outdoor ${scale.toUpperCase()} AQI is forecast around ${Math.round(aqiAtTime)} (${cat.label}), helping clear indoor CO₂ and cooking moisture.`
      : `Outdoor ${scale.toUpperCase()} AQI near ${input.scheduledTime} is ${Math.round(aqiAtTime)} (${cat.label}), so opening windows would pull outdoor pollutants inside.`,
    recommendedTime: cleanOutdoors ? undefined : cleanerTimeStr,
  };
}

export interface ActionProgressStats {
  totalLogs: number;
  thisWeekLogs: number;
  streakDays: number;
  weeklyGoal: number;
  badgeTitle: string;
}

export function calculateActionStats(
  logs: ReductionActionLog[],
  referenceDate: Date = new Date()
): ActionProgressStats {
  const weeklyGoal = 5;
  const msPerDay = 86_400_000;
  const todayMidnight = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  ).getTime();

  const weekAgo = todayMidnight - 6 * msPerDay;
  const dayKeys = new Set<string>();
  let thisWeekLogs = 0;

  for (const log of logs) {
    dayKeys.add(log.dateKey);
    const parsed = new Date(`${log.dateKey}T00:00:00`).getTime();
    if (!Number.isNaN(parsed) && parsed >= weekAgo && parsed <= todayMidnight + msPerDay) {
      thisWeekLogs += 1;
    }
  }

  let streakDays = 0;
  for (let offset = 0; offset < 60; offset++) {
    const d = new Date(todayMidnight - offset * msPerDay);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`;
    if (dayKeys.has(key)) {
      streakDays += 1;
    } else if (offset === 0) {
      // Allow active streak up to yesterday if today hasn't been logged yet
      continue;
    } else {
      break;
    }
  }

  const badgeTitle =
    logs.length >= 15
      ? 'Clean Air Steward'
      : logs.length >= 5
        ? 'Steady Contributor'
        : logs.length >= 1
          ? 'First Step Taken'
          : 'Ready to Begin';

  return {
    totalLogs: logs.length,
    thisWeekLogs,
    streakDays,
    weeklyGoal,
    badgeTitle,
  };
}

export function validateProfileInput(input: {
  displayName: string;
  homeLocationName: string;
  sensitivities: SensitivityTag[];
}): { valid: boolean; error?: string } {
  const name = input.displayName.trim();
  if (name.length < 1 || name.length > 80) {
    return { valid: false, error: 'Display name must be between 1 and 80 characters.' };
  }
  if (input.homeLocationName.trim().length < 1) {
    return { valid: false, error: 'Please select a home city or neighborhood.' };
  }
  if (input.sensitivities.length > 6) {
    return { valid: false, error: 'Please select up to 6 sensitivity options.' };
  }
  return { valid: true };
}

export function aggregateHourlyToDailyHistory(hourly: {
  time?: string[];
  us_aqi?: (number | null)[];
  european_aqi?: (number | null)[];
  pm2_5?: (number | null)[];
  pm10?: (number | null)[];
}): DailyHistoryPoint[] {
  const times = hourly.time || [];
  const buckets = new Map<
    string,
    { us: number[]; eu: number[]; pm25: number[]; pm10: number[] }
  >();

  for (let i = 0; i < times.length; i++) {
    const rawTime = times[i];
    if (typeof rawTime !== 'string' || rawTime.length < 10) continue;
    const dateKey = rawTime.slice(0, 10);
    const us = hourly.us_aqi?.[i];
    const eu = hourly.european_aqi?.[i];
    const pm25 = hourly.pm2_5?.[i];
    const pm10 = hourly.pm10?.[i];

    if (typeof us !== 'number' && typeof eu !== 'number' && typeof pm25 !== 'number') {
      continue;
    }

    let bucket = buckets.get(dateKey);
    if (!bucket) {
      bucket = { us: [], eu: [], pm25: [], pm10: [] };
      buckets.set(dateKey, bucket);
    }
    if (typeof us === 'number' && Number.isFinite(us)) bucket.us.push(us);
    if (typeof eu === 'number' && Number.isFinite(eu)) bucket.eu.push(eu);
    if (typeof pm25 === 'number' && Number.isFinite(pm25)) bucket.pm25.push(pm25);
    if (typeof pm10 === 'number' && Number.isFinite(pm10)) bucket.pm10.push(pm10);
  }

  const avg = (arr: number[]) =>
    arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0;

  const sortedKeys = Array.from(buckets.keys()).sort().slice(-7);
  return sortedKeys.map((dateKey) => {
    const b = buckets.get(dateKey)!;
    const d = new Date(`${dateKey}T12:00:00`);
    const label = Number.isNaN(d.getTime())
      ? dateKey
      : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    return {
      date: dateKey,
      label,
      avgUsAqi: Math.round(avg(b.us)),
      maxUsAqi: b.us.length ? Math.round(Math.max(...b.us)) : 0,
      avgEuAqi: Math.round(avg(b.eu)),
      maxEuAqi: b.eu.length ? Math.round(Math.max(...b.eu)) : 0,
      avgPm25: Number(avg(b.pm25).toFixed(1)),
      avgPm10: Number(avg(b.pm10).toFixed(1)),
    };
  });
}

export interface HistoryTrendSummary {
  direction: 'improving' | 'declining' | 'steady';
  delta: number;
  firstHalfAvg: number;
  secondHalfAvg: number;
  label: string;
  summary: string;
}

export function computeHistoryTrend(
  days: DailyHistoryPoint[],
  scale: AqiScale = 'us'
): HistoryTrendSummary {
  if (days.length < 2) {
    return {
      direction: 'steady',
      delta: 0,
      firstHalfAvg: 0,
      secondHalfAvg: 0,
      label: 'Insufficient history',
      summary: 'More daily readings are needed to calculate a multi-day trend.',
    };
  }

  const values = days.map((d) => (scale === 'eu' ? d.avgEuAqi : d.avgUsAqi));
  const mid = Math.floor(values.length / 2);
  const firstHalf = values.slice(0, mid);
  const secondHalf = values.slice(mid);
  const mean = (arr: number[]) => arr.reduce((a, b) => a + b, 0) / Math.max(1, arr.length);

  const firstHalfAvg = Math.round(mean(firstHalf));
  const secondHalfAvg = Math.round(mean(secondHalf));
  const delta = secondHalfAvg - firstHalfAvg;

  if (delta <= -5) {
    return {
      direction: 'improving',
      delta,
      firstHalfAvg,
      secondHalfAvg,
      label: 'Improving',
      summary: `Average ${scale.toUpperCase()} AQI fell by ${Math.abs(delta)} points compared with earlier in the 7-day window (${firstHalfAvg} → ${secondHalfAvg}).`,
    };
  }
  if (delta >= 5) {
    return {
      direction: 'declining',
      delta,
      firstHalfAvg,
      secondHalfAvg,
      label: 'Declining',
      summary: `Average ${scale.toUpperCase()} AQI rose by ${delta} points compared with earlier in the 7-day window (${firstHalfAvg} → ${secondHalfAvg}).`,
    };
  }
  return {
    direction: 'steady',
    delta,
    firstHalfAvg,
    secondHalfAvg,
    label: 'Steady',
    summary: `Average ${scale.toUpperCase()} AQI stayed steady across the 7-day window (${firstHalfAvg} → ${secondHalfAvg}).`,
  };
}

export interface WinterSmogAssessment {
  level: 'high' | 'moderate' | 'low';
  label: string;
  summary: string;
  actionTip: string;
  drivers: string[];
}

export function assessWinterSmogConditions(data: AirQualityData): WinterSmogAssessment {
  const { tempC, windKmh, pm25, no2, usAqi, humidity } = data.current;
  const isCool = tempC <= 18;
  const isCalm = windKmh < 9;
  const highParticles = pm25 >= 35 || usAqi >= 120;
  const moderateParticles = pm25 >= 20 || usAqi >= 80 || no2 >= 35;

  const drivers: string[] = [];
  if (isCool) drivers.push(`Cool air (${Math.round(tempC)}°C) slows vertical mixing`);
  if (isCalm) drivers.push(`Light wind (${Math.round(windKmh)} km/h) reduces dispersion`);
  if (highParticles) drivers.push(`Elevated fine particles (PM2.5 ${pm25.toFixed(1)} µg/m³)`);
  if (no2 >= 35) drivers.push(`Traffic NO₂ buildup (${no2.toFixed(1)} µg/m³)`);
  if (humidity >= 72 && isCool) drivers.push(`Cool moisture (${Math.round(humidity)}% RH) can thicken haze`);

  if ((isCool || isCalm) && highParticles) {
    return {
      level: 'high',
      label: 'High Winter Smog & Trapping Risk',
      summary:
        'Cool temperatures and light wind are trapping traffic and heating particles close to street level (an inversion-like pattern).',
      actionTip:
        'Keep windows sealed during calm evenings, run HEPA or MERV-13 filtration in bedrooms, skip outdoor burning/idling, and shift outdoor routines to mid-afternoon breezes.',
      drivers,
    };
  }

  if ((isCool && isCalm) || moderateParticles) {
    return {
      level: 'moderate',
      label: 'Moderate Haze / Dispersion Watch',
      summary:
        'Limited wind or moderate pollutant levels can cause street-level emissions to linger during morning and evening rush hours.',
      actionTip:
        'Batch errands to cut cold-start driving, ventilate only during breezy daytime windows, and use exhaust fans when cooking.',
      drivers: drivers.length ? drivers : [`Current wind ${Math.round(windKmh)} km/h at ${Math.round(tempC)}°C`],
    };
  }

  return {
    level: 'low',
    label: 'Favorable Atmospheric Dispersion',
    summary:
      'Active airflow and lower particle levels are helping urban emissions disperse well right now.',
    actionTip:
      'Good window to briefly refresh indoor air and lock in low-emission commuting or walking habits.',
    drivers: [`Wind ${Math.round(windKmh)} km/h clearing local air`, `PM2.5 ${pm25.toFixed(1)} µg/m³`],
  };
}

export interface ImpactCategoryItem {
  category: string;
  label: string;
  count: number;
  directImpactSummary: string;
}

export function calculateImpactBreakdown(logs: ReductionActionLog[]): ImpactCategoryItem[] {
  const counts = new Map<string, number>();
  for (const log of logs) {
    counts.set(log.category, (counts.get(log.category) || 0) + 1);
  }

  const defs: { category: string; label: string; directImpactSummary: string }[] = [
    {
      category: 'mobility',
      label: 'Low-Emission Mobility',
      directImpactSummary: 'Cuts cold-start tailpipe exhaust & roadside NO₂ exposure.',
    },
    {
      category: 'indoor_air',
      label: 'Indoor Air Hacks',
      directImpactSummary: 'Reduces household fine dust & keeps bedroom air cleaner.',
    },
    {
      category: 'cooking',
      label: 'Cleaner Cooking',
      directImpactSummary: 'Prevents sudden indoor PM2.5 bursts during meal prep.',
    },
    {
      category: 'energy',
      label: 'Safe Home Energy',
      directImpactSummary: 'Lowers off-peak grid waste without risking cold indoor air.',
    },
    {
      category: 'community',
      label: 'Community Clean Air',
      directImpactSummary: 'Helps prevent neighborhood smoke plumes & school-gate idling.',
    },
  ];

  return defs.map((d) => ({
    ...d,
    count: counts.get(d.category) || 0,
  }));
}


