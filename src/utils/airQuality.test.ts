import test from 'node:test';
import assert from 'node:assert/strict';
import {
  aggregateHourlyToDailyHistory,
  assessWinterSmogConditions,
  buildDetectedCityLocation,
  calculateActionStats,
  calculateImpactBreakdown,
  computeHistoryTrend,
  generatePlanSuggestion,
  getAqiCategory,
  getPersonalizedAdvice,
  getPollutantBreakdown,
  validateProfileInput,
} from './airQuality';
import { createDemoProfile, createFallbackAirQuality, PRESET_CITIES } from '../data/catalog';

test('getAqiCategory pairs accessible labels and distinct icons across US AQI bands', () => {
  const good = getAqiCategory(38, 'us');
  assert.equal(good.key, 'good');
  assert.equal(good.label, 'Good');
  assert.equal(good.iconName, 'check');

  const sensitive = getAqiCategory(138, 'us');
  assert.equal(sensitive.key, 'sensitive');
  assert.equal(sensitive.label, 'Unhealthy for Sensitive Groups');
  assert.equal(sensitive.iconName, 'alert');

  const hazardous = getAqiCategory(315, 'us');
  assert.equal(hazardous.key, 'hazardous');
  assert.equal(hazardous.iconName, 'skull');
});

test('getPollutantBreakdown returns PM2.5, PM10, O3, and NO2 with plain-language explanations', () => {
  const kolkata = createFallbackAirQuality(PRESET_CITIES[0], 'unit test');
  const breakdown = getPollutantBreakdown(kolkata);
  assert.equal(breakdown.length, 4);
  assert.deepEqual(
    breakdown.map((p) => p.formula),
    ['PM2.5', 'PM10', 'O₃', 'NO₂']
  );
  assert.ok(breakdown.every((p) => p.plainMeaning.length > 15));
});

test('getPersonalizedAdvice adapts guidance for child guardian mode and student profile', () => {
  const kolkata = createFallbackAirQuality(PRESET_CITIES[0], 'unit test');
  const studentProfile = createDemoProfile();
  const studentAdvice = getPersonalizedAdvice(kolkata, studentProfile);
  assert.ok(studentAdvice.headline.includes('Kolkata'));
  assert.ok(
    studentAdvice.recommendations.some((r) => r.title.includes('Campus Commute'))
  );

  const childProfile = {
    ...studentProfile,
    ageRange: 'child' as const,
    guardianMode: true,
    sensitivities: ['asthma' as const],
  };
  const childAdvice = getPersonalizedAdvice(kolkata, childProfile);
  assert.ok(
    childAdvice.recommendations.some((r) => r.title.includes('Parent / Guardian'))
  );
  assert.ok(
    childAdvice.recommendations.some((r) => r.title.includes('Airway Protection'))
  );
});

test('generatePlanSuggestion recommends safer transit for walking commute in elevated Kolkata AQI', () => {
  const kolkata = createFallbackAirQuality(PRESET_CITIES[0], 'unit test');
  const profile = createDemoProfile();
  const suggestion = generatePlanSuggestion(
    {
      activityType: 'commute_college',
      travelMethod: 'walk',
      scheduledTime: '08:30',
      durationMinutes: 35,
      locationName: 'Kolkata',
    },
    kolkata,
    profile
  );

  assert.equal(suggestion.recommendedTravelMethod, 'metro_train');
  assert.ok(suggestion.rationale.includes('Kolkata'));
});

test('generatePlanSuggestion never advises unsafe cold indoor temperatures for heater_use', () => {
  const london = createFallbackAirQuality(PRESET_CITIES[4], 'unit test');
  const olderAdult = {
    ...createDemoProfile(),
    ageRange: 'older_adult' as const,
  };
  const suggestion = generatePlanSuggestion(
    {
      activityType: 'heater_use',
      travelMethod: 'none',
      scheduledTime: '20:00',
      durationMinutes: 180,
      locationName: 'London',
    },
    london,
    olderAdult
  );

  assert.ok(suggestion.summary.includes('safe indoor temperature'));
  assert.ok(suggestion.safetyNote?.includes('Health first'));
});

test('calculateActionStats counts weekly logs, consecutive streak days, and milestone badge', () => {
  const ref = new Date('2026-11-28T12:00:00');
  const logs = [
    { id: '1', actionId: 'a1', title: 'Transit', category: 'mobility', dateKey: '2026-11-28', createdAt: '' },
    { id: '2', actionId: 'a2', title: 'No idling', category: 'mobility', dateKey: '2026-11-27', createdAt: '' },
    { id: '3', actionId: 'a3', title: 'Clean cooking', category: 'cooking', dateKey: '2026-11-26', createdAt: '' },
    { id: '4', actionId: 'a4', title: 'Save electricity', category: 'energy', dateKey: '2026-11-24', createdAt: '' },
    { id: '5', actionId: 'a5', title: 'Combine errands', category: 'mobility', dateKey: '2026-11-23', createdAt: '' },
  ];
  const stats = calculateActionStats(logs, ref);
  assert.equal(stats.totalLogs, 5);
  assert.equal(stats.thisWeekLogs, 5);
  assert.equal(stats.streakDays, 3);
  assert.equal(stats.badgeTitle, 'Steady Contributor');
});

test('validateProfileInput rejects empty names or excessive sensitivity tags', () => {
  assert.equal(
    validateProfileInput({ displayName: '  ', homeLocationName: 'Kolkata', sensitivities: [] }).valid,
    false
  );
  assert.equal(
    validateProfileInput({
      displayName: 'Aarav',
      homeLocationName: 'Kolkata',
      sensitivities: ['asthma', 'allergies', 'cardiovascular', 'copd_respiratory', 'pregnant', 'sensitive_child', 'asthma'],
    }).valid,
    false
  );
  assert.equal(
    validateProfileInput({ displayName: 'Aarav', homeLocationName: 'Kolkata', sensitivities: ['asthma'] }).valid,
    true
  );
});

test('aggregateHourlyToDailyHistory groups 7 days of hourly readings cleanly', () => {
  const hourly = {
    time: [
      '2026-11-22T08:00',
      '2026-11-22T14:00',
      '2026-11-23T08:00',
      '2026-11-23T14:00',
    ],
    us_aqi: [100, 140, 80, 100],
    european_aqi: [60, 80, 50, 60],
    pm2_5: [30, 50, 20, 30],
    pm10: [50, 70, 35, 45],
  };
  const days = aggregateHourlyToDailyHistory(hourly);
  assert.equal(days.length, 2);
  assert.equal(days[0].date, '2026-11-22');
  assert.equal(days[0].avgUsAqi, 120);
  assert.equal(days[0].maxUsAqi, 140);
  assert.equal(days[1].avgPm25, 25);
});

test('computeHistoryTrend identifies improving, declining, and steady 7-day trends', () => {
  const improvingDays = [
    { date: '2026-11-22', label: 'Nov 22', avgUsAqi: 160, maxUsAqi: 180, avgEuAqi: 90, maxEuAqi: 100, avgPm25: 60, avgPm10: 90 },
    { date: '2026-11-23', label: 'Nov 23', avgUsAqi: 150, maxUsAqi: 170, avgEuAqi: 85, maxEuAqi: 95, avgPm25: 55, avgPm10: 85 },
    { date: '2026-11-24', label: 'Nov 24', avgUsAqi: 120, maxUsAqi: 140, avgEuAqi: 70, maxEuAqi: 80, avgPm25: 40, avgPm10: 70 },
    { date: '2026-11-25', label: 'Nov 25', avgUsAqi: 110, maxUsAqi: 130, avgEuAqi: 65, maxEuAqi: 75, avgPm25: 35, avgPm10: 60 },
  ];
  const imp = computeHistoryTrend(improvingDays, 'us');
  assert.equal(imp.direction, 'improving');
  assert.ok(imp.delta < 0);

  const decliningDays = [...improvingDays].reverse();
  const dec = computeHistoryTrend(decliningDays, 'us');
  assert.equal(dec.direction, 'declining');
  assert.ok(dec.delta > 0);

  const steadyDays = improvingDays.map((d) => ({ ...d, avgUsAqi: 100 }));
  const std = computeHistoryTrend(steadyDays, 'us');
  assert.equal(std.direction, 'steady');
});

test('buildDetectedCityLocation builds Firestore-safe IDs and clamps coordinates', () => {
  const loc = buildDetectedCityLocation(22.57264, 88.36389, 'Salt Lake, Kolkata', 'India');
  assert.match(loc.id, /^[a-zA-Z0-9_-]+$/);
  assert.equal(loc.name, 'Salt Lake, Kolkata');
  assert.equal(loc.country, 'India');
  assert.equal(loc.lat, 22.5726);
  assert.equal(loc.lon, 88.3639);

  const clamped = buildDetectedCityLocation(-120, 210);
  assert.equal(clamped.lat, -90);
  assert.equal(clamped.lon, 180);
  assert.ok(clamped.name.includes('-90.00'));
});

test('generatePlanSuggestion handles expanded planner activity types accurately', () => {
  const kolkata = createFallbackAirQuality(PRESET_CITIES[0], 'unit test');
  const profile = createDemoProfile();

  const schoolRun = generatePlanSuggestion(
    {
      activityType: 'school_dropoff',
      travelMethod: 'walk',
      scheduledTime: '08:00',
      durationMinutes: 25,
      locationName: 'Kolkata',
    },
    kolkata,
    profile
  );
  assert.equal(schoolRun.recommendedTravelMethod, 'bus_transit');

  const cycling = generatePlanSuggestion(
    {
      activityType: 'cycling_ride',
      travelMethod: 'cycle',
      scheduledTime: '18:00',
      durationMinutes: 45,
      locationName: 'Kolkata',
    },
    kolkata,
    profile
  );
  assert.ok(cycling.rationale.includes('Cycling increases ventilation'));

  const purifier = generatePlanSuggestion(
    {
      activityType: 'air_purifier',
      travelMethod: 'none',
      scheduledTime: '22:00',
      durationMinutes: 120,
      locationName: 'Kolkata',
    },
    kolkata,
    profile
  );
  assert.ok(purifier.summary.toLowerCase().includes('hepa'));

  const smoke = generatePlanSuggestion(
    {
      activityType: 'wood_incense_smoke',
      travelMethod: 'none',
      scheduledTime: '19:30',
      durationMinutes: 30,
      locationName: 'Kolkata',
    },
    kolkata,
    profile
  );
  assert.ok(smoke.safetyNote?.includes('smoke-free'));
});

test('assessWinterSmogConditions detects high winter inversion trapping vs favorable dispersion', () => {
  const delhi = createFallbackAirQuality(PRESET_CITIES[1], 'unit test');
  delhi.current.tempC = 11;
  delhi.current.windKmh = 4.5;
  delhi.current.pm25 = 98;
  delhi.current.usAqi = 175;
  const highSmog = assessWinterSmogConditions(delhi);
  assert.equal(highSmog.level, 'high');
  assert.ok(highSmog.summary.includes('inversion'));
  assert.ok(highSmog.drivers.length >= 2);

  const sf = createFallbackAirQuality(PRESET_CITIES[7], 'unit test');
  sf.current.tempC = 20;
  sf.current.windKmh = 16;
  sf.current.pm25 = 6.2;
  sf.current.usAqi = 28;
  sf.current.no2 = 12;
  const clearAir = assessWinterSmogConditions(sf);
  assert.equal(clearAir.level, 'low');
});

test('calculateImpactBreakdown aggregates logged actions across all 5 focus categories', () => {
  const logs = [
    { id: '1', actionId: 'a1', title: 'Transit', category: 'mobility', dateKey: '2026-11-28', createdAt: '' },
    { id: '2', actionId: 'a2', title: 'Draft seal', category: 'indoor_air', dateKey: '2026-11-28', createdAt: '' },
    { id: '3', actionId: 'a3', title: 'Induction', category: 'cooking', dateKey: '2026-11-27', createdAt: '' },
  ];
  const breakdown = calculateImpactBreakdown(logs);
  assert.equal(breakdown.length, 5);
  assert.equal(breakdown.find((b) => b.category === 'mobility')?.count, 1);
  assert.equal(breakdown.find((b) => b.category === 'indoor_air')?.count, 1);
  assert.equal(breakdown.find((b) => b.category === 'energy')?.count, 0);
});


