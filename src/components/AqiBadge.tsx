import {
  AlertTriangle,
  CheckCircle2,
  MinusCircle,
  OctagonAlert,
  ShieldAlert,
  Skull,
} from 'lucide-react';
import { getAqiCategory } from '../utils/airQuality';
import type { AqiScale } from '../types/air';

interface AqiBadgeProps {
  aqi: number;
  scale: AqiScale;
  compact?: boolean;
}

export function AqiBadge({ aqi, scale, compact = false }: AqiBadgeProps) {
  const cat = getAqiCategory(aqi, scale);

  const IconComponent =
    cat.iconName === 'check'
      ? CheckCircle2
      : cat.iconName === 'minus'
        ? MinusCircle
        : cat.iconName === 'alert'
          ? AlertTriangle
          : cat.iconName === 'shield'
            ? ShieldAlert
            : cat.iconName === 'octagon'
              ? OctagonAlert
              : Skull;

  return (
    <span
      className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-sm font-semibold whitespace-nowrap ${cat.bgClass} ${cat.textClass} ${cat.borderClass}`}
    >
      <IconComponent className="w-4 h-4 shrink-0" aria-hidden="true" />
      <span>{compact ? cat.shortLabel : cat.label}</span>
    </span>
  );
}
