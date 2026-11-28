import { useState } from 'react';
import { getAqiCategory } from '../utils/airQuality';
import type { AqiScale, HourlyPoint } from '../types/air';

interface HourlyTrendChartProps {
  hourly: HourlyPoint[];
  scale: AqiScale;
  reducedMotion: boolean;
}

export function HourlyTrendChart({ hourly, scale, reducedMotion }: HourlyTrendChartProps) {
  const points = hourly.slice(0, 24);
  const [selectedIndex, setSelectedIndex] = useState(0);

  if (points.length === 0) {
    return (
      <div className="py-10 text-center text-sm text-slate-500">
        Hourly forecast data is currently unavailable for this location.
      </div>
    );
  }

  const values = points.map((p) => (scale === 'eu' ? p.euAqi : p.usAqi));
  const maxVal = Math.max(100, ...values, 1);
  const minVal = 0;

  const width = 720;
  const height = 210;
  const padLeft = 40;
  const padRight = 18;
  const padTop = 18;
  const padBottom = 34;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const coords = points.map((pt, idx) => {
    const x = padLeft + (idx / Math.max(1, points.length - 1)) * plotW;
    const val = scale === 'eu' ? pt.euAqi : pt.usAqi;
    const y = padTop + plotH - ((val - minVal) / (maxVal - minVal)) * plotH;
    return { x, y, val, pt };
  });

  const linePath = coords
    .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`;

  const active = coords[Math.min(selectedIndex, coords.length - 1)];
  const activeCat = getAqiCategory(active.val, scale);
  const activeTime = new Date(active.pt.time);
  const activeHourLabel = Number.isNaN(activeTime.getTime())
    ? active.pt.time
    : activeTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  const yTicks = [0, Math.round(maxVal * 0.5), maxVal];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-slate-100 pb-3">
        <div>
          <h3 className="text-base font-semibold text-slate-900">24-Hour Air Quality Forecast</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Select any hour point below to inspect projected {scale.toUpperCase()} AQI, PM2.5, and wind conditions.
          </p>
        </div>
        <div className="text-right font-mono tabular-nums text-xs text-slate-700">
          <span className="font-semibold text-slate-900">{activeHourLabel}</span>
          <span className="mx-2 text-slate-300" aria-hidden="true">·</span>
          <span>
            {scale.toUpperCase()} AQI {Math.round(active.val)} ({activeCat.shortLabel})
          </span>
          <span className="mx-2 text-slate-300" aria-hidden="true">·</span>
          <span>PM2.5 {active.pt.pm25.toFixed(1)} µg/m³</span>
          <span className="mx-2 text-slate-300" aria-hidden="true">·</span>
          <span>Wind {Math.round(active.pt.windKmh)} km/h</span>
        </div>
      </div>

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto min-w-[500px]"
          role="img"
          aria-label="24-hour air quality forecast line chart"
        >
          <defs>
            <linearGradient id="aqiAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0f766e" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#0f766e" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {yTicks.map((tick) => {
            const y = padTop + plotH - ((tick - minVal) / (maxVal - minVal)) * plotH;
            return (
              <g key={tick}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="#e2e8f0"
                  strokeDasharray="3 3"
                />
                <text
                  x={padLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-slate-400 text-[11px] font-mono"
                >
                  {tick}
                </text>
              </g>
            );
          })}

          <path d={areaPath} fill="url(#aqiAreaGrad)" />
          <path
            d={linePath}
            fill="none"
            stroke="#0f766e"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            className={reducedMotion ? '' : 'transition-opacity duration-200'}
          />

          {coords.map((c, idx) => {
            const dt = new Date(c.pt.time);
            const showLabel = idx % 4 === 0 || idx === coords.length - 1;
            const hourStr = Number.isNaN(dt.getTime())
              ? `${idx}h`
              : `${dt.getHours().toString().padStart(2, '0')}:00`;
            const isSelected = idx === selectedIndex;
            const ptColor = getAqiCategory(c.val, scale).accentHex;

            return (
              <g key={c.pt.time + idx}>
                {showLabel && (
                  <text
                    x={c.x}
                    y={height - 10}
                    textAnchor="middle"
                    className="fill-slate-500 text-[11px] font-mono"
                  >
                    {hourStr}
                  </text>
                )}
                <circle
                  cx={c.x}
                  cy={c.y}
                  r={isSelected ? 5.5 : 3}
                  fill={isSelected ? ptColor : '#ffffff'}
                  stroke={ptColor}
                  strokeWidth={isSelected ? 2.5 : 1.8}
                />
                <circle
                  cx={c.x}
                  cy={c.y}
                  r={14}
                  fill="transparent"
                  className="cursor-pointer"
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onClick={() => setSelectedIndex(idx)}
                />
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
