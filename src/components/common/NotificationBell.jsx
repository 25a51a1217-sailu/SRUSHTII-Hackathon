import React, { useState } from 'react';
import { Bell, Mail, MessageSquare, Send, X } from 'lucide-react';
import {
  buildGmailComposeUrl,
  buildSmsUrl,
  buildWhatsAppUrl,
  markNotificationRead,
} from '../../services/notificationService.js';
import { formatRelativeTime } from '../../services/firestoreUtils.js';
import { useLanguage } from '../../context/LanguageContext.jsx';

export function NotificationBell({ notifications = [] }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleToggle = () => {
    setOpen((prev) => !prev);
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={handleToggle}
        className="relative inline-flex items-center justify-center rounded-xl border border-stone-200 p-2 text-stone-700 hover:bg-stone-50 transition"
        aria-label={t('notifications')}
        title={t('notifications')}
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="fixed sm:absolute right-3 sm:right-0 top-16 sm:top-12 z-50 w-[calc(100%-1.5rem)] sm:w-96 rounded-2xl border border-stone-200 bg-white shadow-2xl overflow-hidden">
          <div className="flex items-center justify-between border-b border-stone-100 px-4 py-3 bg-stone-50">
            <h3 className="text-sm font-bold text-stone-900">{t('trackingTitle')}</h3>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-lg p-1 text-stone-400 hover:bg-stone-200/70 hover:text-stone-700"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="max-h-96 overflow-y-auto divide-y divide-stone-100">
            {notifications.length === 0 ? (
              <div className="p-6 text-center text-xs text-stone-500">
                {t('noNotifications')}
              </div>
            ) : (
              notifications.slice(0, 15).map((n) => (
                <div
                  key={n.id}
                  onClick={() => !n.read && markNotificationRead(n.id)}
                  className={`p-3.5 space-y-2 transition ${
                    n.read ? 'bg-white' : 'bg-emerald-50/40'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-stone-900 truncate">{n.title}</p>
                      {n.trackingCode && (
                        <span className="inline-block mt-0.5 rounded bg-stone-100 px-1.5 py-0.5 text-[10px] font-mono font-semibold text-stone-700">
                          {n.trackingCode}
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] text-stone-400 shrink-0">
                      {formatRelativeTime(n.createdAt)}
                    </span>
                  </div>

                  <p className="text-[11px] text-stone-600 whitespace-pre-line line-clamp-3">
                    {n.message}
                  </p>

                  <div className="flex flex-wrap gap-1.5 pt-1">
                    <a
                      href={buildGmailComposeUrl({
                        to: n.recipientEmail || '',
                        subject: `${n.title} ${n.trackingCode ? `(${n.trackingCode})` : ''}`,
                        body: n.message || '',
                      })}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg bg-rose-50 border border-rose-200 px-2 py-1 text-[10px] font-bold text-rose-700 hover:bg-rose-100"
                    >
                      <Mail className="w-3 h-3" /> Gmail
                    </a>
                    <a
                      href={buildSmsUrl({ phone: n.recipientPhone || '', body: n.message || '' })}
                      className="inline-flex items-center gap-1 rounded-lg bg-sky-50 border border-sky-200 px-2 py-1 text-[10px] font-bold text-sky-700 hover:bg-sky-100"
                    >
                      <MessageSquare className="w-3 h-3" /> SMS
                    </a>
                    <a
                      href={buildWhatsAppUrl({ phone: n.recipientPhone || '', body: n.message || '' })}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 border border-emerald-200 px-2 py-1 text-[10px] font-bold text-emerald-700 hover:bg-emerald-100"
                    >
                      <Send className="w-3 h-3" /> WhatsApp
                    </a>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
