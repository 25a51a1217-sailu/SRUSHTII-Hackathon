import React from 'react';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { labelStatus } from '../../i18n/dropdownLabels.js';

const STATUS_STYLES = {
  Active: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  'Sold Out': 'bg-stone-100 text-stone-600 border-stone-200',
  Paused: 'bg-amber-100 text-amber-800 border-amber-200',

  Pending: 'bg-amber-100 text-amber-800 border-amber-200',
  Accepted: 'bg-sky-100 text-sky-800 border-sky-200',
  'Out for Delivery': 'bg-indigo-100 text-indigo-800 border-indigo-200',
  Delivered: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  Rejected: 'bg-rose-100 text-rose-800 border-rose-200',
  Cancelled: 'bg-rose-100 text-rose-800 border-rose-200',

  Pooling: 'bg-amber-100 text-amber-800 border-amber-200',
  'Ready for Dispatch': 'bg-emerald-100 text-emerald-800 border-emerald-200',
  'In Transit': 'bg-sky-100 text-sky-800 border-sky-200',
  Completed: 'bg-emerald-100 text-emerald-800 border-emerald-200',

  Requested: 'bg-amber-100 text-amber-800 border-amber-200',
  Confirmed: 'bg-emerald-100 text-emerald-800 border-emerald-200',

  'High Demand - Recommended': 'bg-emerald-100 text-emerald-800 border-emerald-200',
  Undersupply: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  Balanced: 'bg-sky-100 text-sky-800 border-sky-200',
  Oversupplied: 'bg-rose-100 text-rose-800 border-rose-200',
  Oversupply: 'bg-rose-100 text-rose-800 border-rose-200',
};

export function StatusBadge({ status, className = '' }) {
  const { lang } = useLanguage();
  const style = STATUS_STYLES[status] || 'bg-stone-100 text-stone-700 border-stone-200';
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${style} ${className}`}
    >
      <span className="w-1.5 h-1.5 rounded-full bg-current opacity-80" />
      {labelStatus(status, lang)}
    </span>
  );
}
