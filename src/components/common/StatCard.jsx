import React from 'react';

const TONE_MAP = {
  emerald: 'bg-emerald-50 text-emerald-700 border-emerald-100',
  amber: 'bg-amber-50 text-amber-700 border-amber-100',
  sky: 'bg-sky-50 text-sky-700 border-sky-100',
  indigo: 'bg-indigo-50 text-indigo-700 border-indigo-100',
  rose: 'bg-rose-50 text-rose-700 border-rose-100',
  stone: 'bg-stone-100 text-stone-700 border-stone-200',
};

export function StatCard({ icon: Icon, label, value, subtext, tone = 'emerald' }) {
  const iconStyle = TONE_MAP[tone] || TONE_MAP.emerald;
  return (
    <div className="card p-4 sm:p-5 flex items-start gap-3.5 hover:shadow-md transition-shadow">
      <div className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 ${iconStyle}`}>
        {Icon && <Icon className="w-5 h-5" />}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold uppercase tracking-wide text-stone-500 truncate">
          {label}
        </p>
        <p className="mt-1 text-xl sm:text-2xl font-bold text-stone-900 tracking-tight">
          {value}
        </p>
        {subtext && (
          <p className="mt-0.5 text-xs text-stone-500 leading-snug">{subtext}</p>
        )}
      </div>
    </div>
  );
}
