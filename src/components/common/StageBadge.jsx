import React from 'react';
import { Truck, Sprout, Building2 } from 'lucide-react';
import { STAGE_META } from '../../constants/locations.js';
import { useLanguage } from '../../context/LanguageContext.jsx';

const ICONS = {
  1: Sprout,
  2: Truck,
  3: Building2,
};

export function StageBadge({ stage, compact = false, className = '' }) {
  const { t } = useLanguage();
  const meta = STAGE_META[stage] || STAGE_META[1];
  const Icon = ICONS[stage] || Sprout;
  const label = compact ? `S${stage}` : t(`stage${stage}Short`);

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${meta.badgeClass} ${className}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" />
      {label}
    </span>
  );
}
