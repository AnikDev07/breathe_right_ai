import { useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Minus, TrendingDown, TrendingUp } from 'lucide-react';
import { computeHistoryTrend } from '../utils/airQuality';
import type { AirQualityHistoryData, AqiScale } from '../types/air';

interface HistoricalTrendChartProps {
  historyData: AirQualityHistoryData | null;
  loading: boolean;
  error: string | null;
  scale: AqiScale;
  reducedMotion: boolean;
  onRetry: () => void;
}

type HistoryMetric = 'avgAqi' | 'peakAqi' | 'pm25';

export function HistoricalTrendChart({
  historyData,
  loading,
  error,
  scale,
  reducedMotion,
  onRetry,
}: HistoricalTrendChartProps) {
  const [metric, setMetric] = useState<HistoryMetric>('avgAqi');

  if (loading && !historyData) {
    return (
      <section
        aria-busy="true"
        aria-label="Loading 7-day historical air quality trend"
        className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
      >
        <div className="h-6 w-56 bg-slate-100 rounded animate-pulse" />
        <div className="h-64 w-full bg-slate-50 rounded-lg animate-pulse" />
      </section>
    );
  }

  if (error && !historyData) {
    return (
      <section className="bg-white border border-rose-200 rounded-xl p-6 space-y-3">
        <h3 className="text-base font-bold text-slate-900">7-Day Historical Air Quality Trend</h3>
        <p className="text-sm text-rose-700">{error}</p>
        <button
          type="button"
          onClick={onRetry}
          className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
        >
          Retry loading history
        </button>
      </section>
    );
  }

  if (!historyData || historyData.days.length === 0) {
    return (
      <section className="bg-white border border-slate-200 rounded-xl p-6 text-sm text-slate-500">
        Historical air-quality data is currently unavailable for this location.
      </section>
    );
  }

  const trend = computeHistoryTrend(historyData.days, scale);

  const chartData = historyData.days.map((d) => ({
    ...d,
    displayAvgAqi: scale === 'eu' ? d.avgEuAqi : d.avgUsAqi,
    displayMaxAqi: scale === 'eu' ? d.maxEuAqi : d.maxUsAqi,
  }));

  const dataKey =
    metric === 'avgAqi'
      ? 'displayAvgAqi'
      : metric === 'peakAqi'
        ? 'displayMaxAqi'
        : 'avgPm25';

  const seriesLabel =
    metric === 'avgAqi'
      ? `Daily Average ${scale.toUpperCase()} AQI`
      : metric === 'peakAqi'
        ? `Daily Peak ${scale.toUpperCase()} AQI`
        : 'Daily Average PM2.5 (µg/m³)';

  const strokeColor =
    metric === 'pm25'
      ? '#0284c7'
      : trend.direction === 'improving'
        ? '#047857'
        : trend.direction === 'declining'
          ? '#c2410c'
          : '#0f766e';

  const TrendIcon =
    trend.direction === 'improving'
      ? TrendingDown
      : trend.direction === 'declining'
        ? TrendingUp
        : Minus;

  const trendBadgeClass =
    trend.direction === 'improving'
      ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
      : trend.direction === 'declining'
        ? 'bg-amber-50 text-amber-950 border-amber-300'
        : 'bg-slate-50 text-slate-800 border-slate-200';

  return (
    <section
      aria-label="7-day historical air quality trend"
      data-testid="historical-trend-section"
      className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
    >
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-slate-100 pb-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-3">
            <h3 className="text-base font-bold text-slate-900">
              7-Day Historical Air Quality Trend
            </h3>
            <span
              data-testid="history-trend-indicator"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-semibold whitespace-nowrap ${trendBadgeClass}`}
            >
              <TrendIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                {trend.label}
                {trend.delta !== 0
                  ? ` (${trend.delta > 0 ? '+' : ''}${trend.delta} ${scale.toUpperCase()} AQI)`
                  : ''}
              </span>
            </span>
          </div>
          <p className="text-xs text-slate-600">
            {trend.summary}{' '}
            <span className="text-slate-400">
              · {historyData.isDemoFallback ? 'Sample 7-day reference' : historyData.source}
            </span>
          </p>
        </div>

        <div className="flex items-center p-1 bg-slate-100 rounded-lg self-start shrink-0">
          <button
            type="button"
            onClick={() => setMetric('avgAqi')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              metric === 'avgAqi' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Avg AQI
          </button>
          <button
            type="button"
            onClick={() => setMetric('peakAqi')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              metric === 'peakAqi' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Daily Peak
          </button>
          <button
            type="button"
            onClick={() => setMetric('pm25')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              metric === 'pm25' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            PM2.5
          </button>
        </div>
      </div>

      <div className="w-full h-64 min-w-0" data-testid="recharts-history-container">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData} margin={{ top: 10, right: 16, left: 0, bottom: 4 }}>
            <defs>
              <linearGradient id="historyAqiFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={strokeColor} stopOpacity={0.22} />
                <stop offset="100%" stopColor={strokeColor} stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
            <XAxis
              dataKey="label"
              tick={{ fill: '#64748b', fontSize: 12 }}
              tickLine={false}
              axisLine={{ stroke: '#cbd5e1' }}
            />
            <YAxis
              tick={{ fill: '#64748b', fontSize: 12 }}
              tickLine={false}
              axisLine={false}
              width={40}
            />
            {metric !== 'pm25' && scale === 'us' && (
              <ReferenceLine
                y={100}
                stroke="#d97706"
                strokeDasharray="4 4"
                label={{
                  value: 'Sensitive Risk (100)',
                  position: 'insideTopRight',
                  fill: '#b45309',
                  fontSize: 11,
                }}
              />
            )}
            <Tooltip
              content={({ active, payload }) => {
                if (!active || !payload || payload.length === 0) return null;
                const row = payload[0].payload as (typeof chartData)[number];
                return (
                  <div className="bg-white border border-slate-200 rounded-lg p-3 shadow-sm text-xs space-y-1">
                    <p className="font-bold text-slate-900">
                      {row.label} ({row.date})
                    </p>
                    <p className="font-mono tabular-nums text-slate-700">
                      Avg {scale.toUpperCase()} AQI: <strong className="text-slate-900">{row.displayAvgAqi}</strong>
                    </p>
                    <p className="font-mono tabular-nums text-slate-700">
                      Peak {scale.toUpperCase()} AQI: <strong className="text-slate-900">{row.displayMaxAqi}</strong>
                    </p>
                    <p className="font-mono tabular-nums text-slate-700">
                      PM2.5: <strong className="text-slate-900">{row.avgPm25.toFixed(1)} µg/m³</strong>
                    </p>
                    <p className="font-mono tabular-nums text-slate-500">
                      PM10: {row.avgPm10.toFixed(1)} µg/m³
                    </p>
                  </div>
                );
              }}
            />
            <Area
              type="monotone"
              dataKey={dataKey}
              name={seriesLabel}
              stroke={strokeColor}
              strokeWidth={2.5}
              fill="url(#historyAqiFill)"
              isAnimationActive={!reducedMotion}
              dot={{ r: 4, fill: '#ffffff', stroke: strokeColor, strokeWidth: 2 }}
              activeDot={{ r: 6, fill: strokeColor, stroke: '#ffffff', strokeWidth: 2 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
