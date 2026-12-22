import React from 'react';
import { History, Send, Clock } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { formatINR } from '../../utils/pricing.js';
import { formatDateTime } from '../../services/firestoreUtils.js';
import { labelCrop } from '../../i18n/dropdownLabels.js';
import { StatusBadge } from './StatusBadge.jsx';
import { EmptyState } from './EmptyState.jsx';

export function ActivityHistoryPanel({
  title,
  items = [],
  summaryCards = [],
  onSendAlert,
}) {
  const { lang, t } = useLanguage();

  return (
    <div className="space-y-4">
      {summaryCards.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {summaryCards.map((c) => (
            <div key={c.label} className="card p-4 text-center">
              <div className="text-[11px] font-bold uppercase tracking-wide text-stone-500">
                {c.label}
              </div>
              <div className="mt-1 text-xl font-extrabold text-emerald-800">
                {c.value}
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="flex items-center gap-2">
        <History className="w-5 h-5 text-emerald-700" />
        <h2 className="text-base font-extrabold text-stone-900">
          {title || t('tabHistory')} ({items.length})
        </h2>
      </div>

      {items.length === 0 ? (
        <EmptyState icon={History} title={t('noHistory')} />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {items.map((item) => (
            <div key={item.id} className="card p-4 flex flex-col justify-between gap-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-sm font-extrabold text-stone-900 truncate">
                    {item.cropName ? labelCrop(item.cropName, lang) : item.title}
                  </div>
                  {item.subtitle && (
                    <p className="text-xs text-stone-500 mt-0.5 truncate">{item.subtitle}</p>
                  )}
                  <p className="text-[11px] text-stone-400 flex items-center gap-1 mt-1">
                    <Clock className="w-3 h-3" />
                    {formatDateTime(item.timestamp)}
                  </p>
                </div>
                <StatusBadge status={item.status} />
              </div>

              <div className="flex items-center justify-between rounded-xl bg-stone-50 border border-stone-100 px-3 py-2 text-xs">
                <span className="font-bold text-stone-700">
                  {item.weightLabel || '—'}
                </span>
                <span className="text-sm font-extrabold text-emerald-800">
                  {item.amount !== undefined ? formatINR(item.amount, 0) : '—'}
                </span>
              </div>

              {onSendAlert && (
                <button
                  type="button"
                  onClick={() => onSendAlert(item)}
                  className="btn-secondary w-full py-2 text-xs"
                >
                  <Send className="w-3.5 h-3.5" />
                  {t('sendAlert')}
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
