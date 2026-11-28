import type {
  AgeRange,
  AirQualityData,
  AirQualityHistoryData,
  CityLocation,
  DailyHistoryPoint,
  PlanItem,
  ReductionActionDef,
  SensitivityTag,
  UserProfile,
} from '../types/air';

export const PRESET_CITIES: CityLocation[] = [
  { id: 'kolkata-in', name: 'Kolkata', country: 'India', lat: 22.5726, lon: 88.3639 },
  { id: 'delhi-in', name: 'New Delhi', country: 'India', lat: 28.6139, lon: 77.209 },
  { id: 'mumbai-in', name: 'Mumbai', country: 'India', lat: 19.076, lon: 72.8777 },
  { id: 'bengaluru-in', name: 'Bengaluru', country: 'India', lat: 12.9716, lon: 77.5946 },
  { id: 'london-gb', name: 'London', country: 'United Kingdom', lat: 51.5074, lon: -0.1278 },
  { id: 'tokyo-jp', name: 'Tokyo', country: 'Japan', lat: 35.6762, lon: 139.6503 },
  { id: 'new-york-us', name: 'New York', country: 'United States', lat: 40.7128, lon: -74.006 },
  { id: 'san-francisco-us', name: 'San Francisco', country: 'United States', lat: 37.7749, lon: -122.4194 },
  { id: 'singapore-sg', name: 'Singapore', country: 'Singapore', lat: 1.3521, lon: 103.8198 },
  { id: 'paris-fr', name: 'Paris', country: 'France', lat: 48.8566, lon: 2.3522 },
];

export const SENSITIVITY_OPTIONS: { id: SensitivityTag; label: string; helpText: string }[] = [
  {
    id: 'asthma',
    label: 'Asthma or reactive airways',
    helpText: 'Lowers thresholds for exercise and ozone/particulate alerts.',
  },
  {
    id: 'copd_respiratory',
    label: 'Chronic respiratory condition',
    helpText: 'Prioritizes cleaner indoor windows and low-exertion travel advice.',
  },
  {
    id: 'allergies',
    label: 'Seasonal or dust allergies',
    helpText: 'Factors PM10 coarse particles and windy hours into ventilation timing.',
  },
  {
    id: 'cardiovascular',
    label: 'Heart or vascular sensitivity',
    helpText: 'Flags sustained fine-particle (PM2.5) spikes during physical exertion.',
  },
  {
    id: 'pregnant',
    label: 'Pregnancy care',
    helpText: 'Applies conservative particulate exposure guidance for outdoor errands.',
  },
  {
    id: 'sensitive_child',
    label: 'Caring for a young child',
    helpText: 'Tailors stroller, schoolyard, and indoor heating safety notes.',
  },
];

export const AGE_RANGE_META: Record<
  AgeRange,
  { label: string; rangeText: string; focusSummary: string }
> = {
  child: {
    label: 'Child (Parent / Guardian)',
    rangeText: '0–12 years',
    focusSummary:
      'Developing lungs breathe faster per body weight. Guidance emphasizes parent/guardian planning for school runs, playtimes, and safe indoor temperatures.',
  },
  student: {
    label: 'Student & Young Adult',
    rangeText: '13–24 years',
    focusSummary:
      'Balanced around campus commutes, outdoor sports practice, and practical low-exposure transit choices.',
  },
  adult: {
    label: 'Adult',
    rangeText: '25–64 years',
    focusSummary:
      'Focused on daily commuting, outdoor workouts, home cooking ventilation, and indoor air management.',
  },
  older_adult: {
    label: 'Older Adult',
    rangeText: '65+ years',
    focusSummary:
      'Prioritizes gentle exertion pacing, clean indoor comfort, and maintaining safe warmth during cooler weather.',
  },
};

export const REDUCTION_ACTIONS: ReductionActionDef[] = [
  {
    id: 'public-transit-commute',
    title: 'Take bus, metro, or rail instead of a solo car ride',
    category: 'mobility',
    description: 'Shift one commute or campus trip to shared public transit.',
    sustainableAlternative: 'Metro, electric bus, rail, or carpooling on busy corridors.',
    directImpact: 'Cuts your household tailpipe footprint per trip and avoids breathing elevated in-cabin rush-hour fumes.',
    whyItMatters:
      'Shared transit moves far more people per vehicle-kilometer, reducing road nitrogen oxides (NO₂) and brake/tire particles.',
  },
  {
    id: 'combine-errands',
    title: 'Combine two errands into one single trip',
    category: 'mobility',
    description: 'Group grocery, pharmacy, or pickup stops to avoid cold-start emissions.',
    sustainableAlternative: 'Batch neighborhood stops into one warm-engine loop or walkable route.',
    directImpact: 'Eliminates repeated cold-engine exhaust bursts that spike during chilly winter mornings.',
    whyItMatters:
      'Catalytic converters take minutes to warm up, so short separate winter drives release disproportionately high emissions.',
  },
  {
    id: 'zero-idling',
    title: 'Turn off the engine while waiting more than 30 seconds',
    category: 'mobility',
    description: 'Avoid idling outside schools, stations, or pickup zones.',
    sustainableAlternative: 'Switch off the ignition and park a short walk away from crowded school gates.',
    directImpact: 'Immediately prevents concentrated NO₂ and soot from pooling at child breathing height along sidewalks.',
    whyItMatters:
      'Idling exhaust lingers at curb level during calm winter inversions instead of dispersing.',
  },
  {
    id: 'clean-cooking-vent',
    title: 'Cook with lids on, induction/kettle, and active exhaust',
    category: 'cooking',
    description: 'Keep indoor cooking smoke low and avoid open charcoal/wood grilling when calm winds trap smoke.',
    sustainableAlternative: 'Electric kettle, induction cooktop, pressure cooker, or gas/electric grill with fat trimmed.',
    directImpact: 'Sharply reduces sudden indoor PM2.5 and NO₂ spikes inside kitchens and adjoining bedrooms.',
    whyItMatters:
      'Solid fuels and unvented frying can push indoor particle counts higher than outdoor winter smog.',
  },
  {
    id: 'seal-drafts-clean-zone',
    title: 'Create a sealed bedroom clean-air zone & wet-dust floors',
    category: 'indoor_air',
    description: 'Stop winter smog infiltration while capturing settled particles without dry sweeping.',
    sustainableAlternative: 'Door-sweep towels, weatherstripping, damp microfiber mopping, and HEPA or MERV-13 box-fan filtration.',
    directImpact: 'Keeps indoor PM2.5 noticeably lower overnight without turning off essential winter heating.',
    whyItMatters:
      'Damp cleaning traps soot and dust instead of tossing it back into family breathing zones.',
  },
  {
    id: 'skip-solid-fuel-heating',
    title: 'Keep home heating smoke-free (no indoor wood, coal, or incense)',
    category: 'indoor_air',
    description: 'Avoid burning wood, charcoal, candles, or incense indoors during high-smog evenings.',
    sustainableAlternative: 'Electric heat, warm layered clothing, draft-sealing, and flameless LED lighting.',
    directImpact: 'Prevents trapped ultrafine soot indoors while maintaining safe, healthy room warmth.',
    whyItMatters:
      'Combustion indoors quickly overwhelms natural ventilation on cold, stagnant winter nights.',
  },
  {
    id: 'save-electricity',
    title: 'Switch off standby loads & zone heat unoccupied rooms safely',
    category: 'energy',
    description: 'Trim wasted electricity while keeping occupied rooms safely warm.',
    sustainableAlternative: 'Insulate window frames, close blinds at dusk, and run heavy appliances off-peak.',
    directImpact: 'Lowers energy waste and utility demand while keeping bedrooms at safe winter temperatures (19–21°C).',
    whyItMatters:
      'Reducing peak electricity waste eases reliance on fossil-fuel power plants without risking cold stress.',
  },
  {
    id: 'community-clean-air',
    title: 'Organize car-free school walks or report open waste burning',
    category: 'community',
    description: 'Share clean-air practices with neighbors, schools, or local civic channels.',
    sustainableAlternative: 'Walking school buses on low-AQI mornings and neighborhood leaf/organic composting.',
    directImpact: 'Targets sudden local smoke plumes from trash or leaf burning that hit nearby homes hardest.',
    whyItMatters:
      'Open waste burning is one of the most preventable sources of toxic fine particles during winter smog.',
  },
];

export const HEALTH_GUIDANCE_SECTIONS = {
  ageGroups: [
    {
      id: 'child' as AgeRange,
      title: 'Children (Parent & Guardian Guide)',
      subtitle: 'Ages 0–12 · School, playground & home comfort',
      bullets: [
        'Children breathe more air per kilogram of body weight and spend more time running outdoors, so check morning AQI before school drop-off.',
        'When AQI reaches Moderate or higher, move energetic playground games to lower-pollution morning hours or shaded indoor spaces.',
        'Never compromise safe indoor warmth in winter to save energy; keep bedrooms comfortably warm and use a HEPA purifier rather than opening windows during outdoor smoke spikes.',
        'Do not place tight-fitting N95/KN95 masks on infants or toddlers under 2 years old; use indoor clean-air spaces instead.',
      ],
    },
    {
      id: 'student' as AgeRange,
      title: 'Students & Young Adults',
      subtitle: 'Ages 13–24 · Campus commutes & sports',
      bullets: [
        'During elevated PM2.5 or traffic-heavy NO2 hours, choose metro/rail or quieter side streets set back from arterial roads.',
        'If afternoon ozone rises on warm sunny days, schedule intense track or field training before 10:00 or indoors.',
        'Keep a well-fitted N95/KN95/FFP2 respirator in your backpack for sudden haze or roadside dust days.',
      ],
    },
    {
      id: 'adult' as AgeRange,
      title: 'Adults',
      subtitle: 'Ages 25–64 · Commutes, exercise & home air',
      bullets: [
        'Substitute vigorous outdoor runs with brisk walks or indoor cardio when AQI moves into Unhealthy for Sensitive Groups or above.',
        'Run a range hood vented outdoors (or open a window briefly if outdoor air is clean) when frying or grilling indoors.',
        'Use car cabin recirculation mode while stuck in dense tunnel or intersection traffic.',
      ],
    },
    {
      id: 'older_adult' as AgeRange,
      title: 'Older Adults',
      subtitle: 'Ages 65+ · Pacing, indoor warmth & respiratory care',
      bullets: [
        'Fine particles (PM2.5) can aggravate both lungs and circulation; pace outdoor errands during cleaner mid-morning windows.',
        'Maintain safe indoor heating at all times during cold weather—wear warm layers and keep living rooms at a doctor-recommended safe temperature.',
        'Keep prescribed inhalers or medications handy and discuss an air-quality action plan with your clinician.',
      ],
    },
  ],
  maskGuidance: {
    whenHelpful: [
      'A well-fitted N95, KN95, or FFP2 respirator filters fine particulate matter (PM2.5), dust, and wildfire/urban smoke effectively when sealed snugly against the face.',
      'Helpful during elevated particulate AQI (>= 101), roadside commutes near heavy diesel traffic, or smoky outdoor conditions.',
    ],
    limits: [
      'Standard cloth or loose surgical masks provide very limited protection against tiny PM2.5 particles due to edge gaps.',
      'Particulate respirators (N95/KN95) do NOT filter gaseous pollutants like ground-level ozone (O3) or nitrogen dioxide (NO2).',
      'Anyone experiencing shortness of breath, dizziness, or discomfort should remove the mask in a clean indoor environment and seek rest or medical advice. Not for children under 2.',
    ],
  },
  indoorCare: [
    'Keep windows closed during rush-hour traffic spikes or smoky winter evenings; ventilate briefly when the hourly forecast shows cleaner air and light breeze.',
    'Run a true HEPA portable air purifier (sized for your room, without ozone-generating ionizers) in bedrooms.',
    'Avoid indoor incense, candles, tobacco smoke, or unvented combustion heaters when air quality is already strained.',
  ],
  indoorHacks: [
    {
      title: 'Damp Mop & Microfiber Wipe Instead of Dry Sweeping',
      hack: 'Use a damp mop or wet microfiber cloth on floors, window sills, and ceiling fans rather than a dry broom or feather duster.',
      directImpact: 'Captures settled PM2.5 and winter soot immediately instead of kicking fine dust back into breathing height.',
    },
    {
      title: 'DIY Box-Fan + MERV-13 Filter Backup Zone',
      hack: 'If commercial HEPA purifiers are out of budget, tape a pleated MERV-13 furnace filter snugly onto the intake side of a UL-listed box fan in one closed bedroom.',
      directImpact: 'Creates an affordable low-particle sanctuary room during severe smog episodes while consuming minimal electricity.',
    },
    {
      title: 'Seal Winter Window Drafts While Keeping Safe Warmth',
      hack: 'Tuck rolled towels, silicone strips, or draft stoppers under exterior doors and leaky window frames during smog peaks.',
      directImpact: 'Slows outdoor haze infiltration and retains indoor heat so families stay safely warm without extra fuel burning.',
    },
    {
      title: 'Lid-On Simmering & Post-Cook Purge',
      hack: 'Keep pot lids on, use electric kettles or induction when possible, and run the range hood 10 minutes past cooking.',
      directImpact: 'Traps cooking moisture and cuts kitchen fine-particle bursts that otherwise linger for hours in sealed winter homes.',
    },
  ],
  sources: [
    {
      name: 'World Health Organization (WHO) — Air Quality Guidelines',
      url: 'https://www.who.int/news-room/fact-sheets/detail/ambient-(outdoor)-air-quality-and-health',
    },
    {
      name: 'US EPA AirNow — AQI & Health Basics',
      url: 'https://www.airnow.gov/aqi/aqi-basics/',
    },
    {
      name: 'CDC — Particle Pollution & Respiratory Protection',
      url: 'https://www.cdc.gov/air-quality/about/',
    },
  ],
};

export function createDemoProfile(): UserProfile {
  return {
    uid: 'demo-student-kolkata',
    authMode: 'guest',
    displayName: 'Aarav Sen (Demo Student)',
    ageRange: 'student',
    guardianMode: false,
    sensitivities: ['allergies'],
    homeLocation: PRESET_CITIES[0], // Kolkata
    workLocation: {
      id: 'kolkata-campus',
      name: 'Kolkata · College Street Campus',
      country: 'India',
      lat: 22.5769,
      lon: 88.3634,
    },
    preferences: {
      aqiScale: 'us',
      tempUnit: 'c',
      language: 'en',
      notificationsEnabled: true,
      reducedMotion: false,
    },
  };
}

export function createDemoPlans(): PlanItem[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'demo-plan-1',
      title: 'Morning commute to college',
      activityType: 'commute_college',
      travelMethod: 'bus_transit',
      locationName: 'Kolkata · College Street Campus',
      lat: 22.5726,
      lon: 88.3639,
      scheduledTime: '08:30',
      durationMinutes: 40,
      completed: false,
      reminderEnabled: true,
      suggestionStatus: 'pending',
      suggestionSummary:
        'Consider taking the metro or an AC bus on quieter feeder streets rather than walking along main arterial traffic.',
      suggestionRationale:
        'Morning rush-hour NO2 and PM2.5 are typically elevated along busy corridors; transit reduces exertion and time spent beside vehicle exhaust.',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'demo-plan-2',
      title: 'Evening rooftop barbecue with friends',
      activityType: 'barbecue',
      travelMethod: 'none',
      locationName: 'Kolkata',
      lat: 22.5726,
      lon: 88.3639,
      scheduledTime: '19:00',
      durationMinutes: 90,
      completed: false,
      reminderEnabled: false,
      suggestionStatus: 'pending',
      suggestionSummary:
        'Use an electric or clean gas grill instead of charcoal/wood, preheat briefly, and trim excess fat drips to minimize smoke.',
      suggestionRationale:
        'Evening wind speeds often drop, which slows smoke dispersion and exposes everyone nearby—especially anyone with allergies—to concentrated PM2.5.',
      createdAt: now,
      updatedAt: now,
    },
  ];
}

export function createFallbackAirQuality(location: CityLocation, reason: string): AirQualityData {
  // Deterministic baseline snapshots by city coordinates so fallback never shows blank screens,
  // always explicitly tagged isDemoFallback: true with its timestamp.
  const seedMap: Record<string, { usAqi: number; pm25: number; pm10: number; ozone: number; no2: number; tempC: number }> = {
    kolkata: { usAqi: 138, pm25: 50.4, pm10: 84.2, ozone: 68, no2: 41.5, tempC: 24.5 },
    'new delhi': { usAqi: 178, pm25: 94.0, pm10: 152.0, ozone: 74, no2: 56.2, tempC: 21.0 },
    mumbai: { usAqi: 108, pm25: 38.2, pm10: 69.0, ozone: 64, no2: 33.0, tempC: 28.4 },
    bengaluru: { usAqi: 66, pm25: 19.2, pm10: 36.4, ozone: 58, no2: 24.1, tempC: 23.2 },
    london: { usAqi: 34, pm25: 8.1, pm10: 15.2, ozone: 49, no2: 21.8, tempC: 9.4 },
    tokyo: { usAqi: 42, pm25: 10.1, pm10: 19.0, ozone: 54, no2: 26.5, tempC: 14.0 },
    'new york': { usAqi: 46, pm25: 11.2, pm10: 21.3, ozone: 52, no2: 28.4, tempC: 8.5 },
    'san francisco': { usAqi: 31, pm25: 7.4, pm10: 14.6, ozone: 45, no2: 15.2, tempC: 15.1 },
    singapore: { usAqi: 54, pm25: 13.8, pm10: 25.0, ozone: 48, no2: 22.0, tempC: 29.8 },
    paris: { usAqi: 44, pm25: 10.6, pm10: 18.8, ozone: 51, no2: 25.1, tempC: 10.2 },
  };
  const key = location.name.toLowerCase();
  const base = seedMap[key] || { usAqi: 64, pm25: 18.4, pm10: 34.0, ozone: 56, no2: 22.5, tempC: 20.0 };
  const now = new Date();
  const hourly = Array.from({ length: 24 }, (_, idx) => {
    const dt = new Date(now.getTime() + idx * 3600_000);
    const hour = dt.getHours();
    // Realistic diurnal pattern: morning/evening traffic bumps, afternoon cleaner mixing
    const factor = hour >= 7 && hour <= 10 ? 1.12 : hour >= 13 && hour <= 16 ? 0.84 : hour >= 19 && hour <= 22 ? 1.15 : 0.95;
    const usAqi = Math.max(15, Math.round(base.usAqi * factor));
    const pm25 = Number((base.pm25 * factor).toFixed(1));
    return {
      time: dt.toISOString(),
      usAqi,
      euAqi: Math.max(12, Math.round(usAqi * 0.72)),
      pm25,
      pm10: Number((base.pm10 * factor).toFixed(1)),
      ozone: Math.round(base.ozone * (hour >= 12 && hour <= 16 ? 1.18 : 0.9)),
      no2: Number((base.no2 * (hour >= 7 && hour <= 10 || hour >= 18 && hour <= 21 ? 1.2 : 0.85)).toFixed(1)),
      tempC: Number((base.tempC + Math.sin((hour - 6) * (Math.PI / 12)) * 3.5).toFixed(1)),
      windKmh: hour >= 12 && hour <= 17 ? 13 : 7,
      humidity: hour >= 12 && hour <= 17 ? 56 : 74,
    };
  });

  return {
    location,
    updatedAt: now.toISOString(),
    source: 'Sample reference snapshot (live provider unavailable)',
    isDemoFallback: true,
    fallbackReason: reason,
    current: {
      usAqi: base.usAqi,
      euAqi: Math.round(base.usAqi * 0.72),
      pm25: base.pm25,
      pm10: base.pm10,
      ozone: base.ozone,
      no2: base.no2,
      so2: 9.4,
      co: 410,
      tempC: base.tempC,
      humidity: 66,
      windKmh: 9.2,
    },
    hourly,
  };
}

export function createFallbackAirQualityHistory(
  location: CityLocation,
  reason: string
): AirQualityHistoryData {
  const baseAq = createFallbackAirQuality(location, reason).current;
  const now = new Date();
  const multipliers = [1.14, 1.08, 1.04, 0.96, 0.92, 0.95, 1.0];
  const days: DailyHistoryPoint[] = multipliers.map((mult, idx) => {
    const dt = new Date(now.getTime() - (6 - idx) * 86_400_000);
    const dateKey = dt.toISOString().slice(0, 10);
    const label = dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    const avgUsAqi = Math.max(15, Math.round(baseAq.usAqi * mult));
    return {
      date: dateKey,
      label,
      avgUsAqi,
      maxUsAqi: Math.round(avgUsAqi * 1.18),
      avgEuAqi: Math.max(12, Math.round(avgUsAqi * 0.72)),
      maxEuAqi: Math.round(avgUsAqi * 0.85),
      avgPm25: Number((baseAq.pm25 * mult).toFixed(1)),
      avgPm10: Number((baseAq.pm10 * mult).toFixed(1)),
    };
  });

  return {
    location,
    updatedAt: now.toISOString(),
    source: 'Sample 7-day reference snapshot (live provider unavailable)',
    isDemoFallback: true,
    fallbackReason: reason,
    days,
  };
}

