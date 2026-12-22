import React from 'react';
import { Mail, MessageSquare, CheckCircle2, Phone, Send } from 'lucide-react';
import {
  buildGmailComposeUrl,
  buildSmsUrl,
  buildWhatsAppUrl,
} from '../../services/notificationService.js';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { Modal } from './Modal.jsx';

export function TrackingDispatchModal({ dispatchInfo, onClose }) {
  const { t } = useLanguage();

  if (!dispatchInfo) return null;

  const {
    title,
    trackingCode,
    recipientName,
    recipientEmail,
    recipientPhone,
    subject,
    message,
  } = dispatchInfo;

  const gmailUrl = buildGmailComposeUrl({
    to: recipientEmail || '',
    subject: subject || `KisanDirect Tracking ${trackingCode || ''}`,
    body: message || '',
  });
  const smsUrl = buildSmsUrl({
    phone: recipientPhone || '',
    body: message || '',
  });
  const waUrl = buildWhatsAppUrl({
    phone: recipientPhone || '',
    body: message || '',
  });

  return (
    <Modal
      open={Boolean(dispatchInfo)}
      onClose={onClose}
      title={title || t('trackingTitle')}
      subtitle={trackingCode ? `${t('trackingId')}: ${trackingCode}` : ''}
      maxWidth="max-w-md"
    >
      <div className="space-y-4">
        <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-900">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
          <p>{t('sentNotice')}</p>
        </div>

        {(recipientName || recipientEmail || recipientPhone) && (
          <div className="rounded-xl border border-stone-200 bg-stone-50 p-3 text-xs space-y-1">
            {recipientName && (
              <div className="font-bold text-stone-900">{recipientName}</div>
            )}
            {recipientEmail && (
              <div className="flex items-center gap-1.5 text-stone-600">
                <Mail className="w-3.5 h-3.5 text-rose-600" />
                {recipientEmail}
              </div>
            )}
            {recipientPhone && (
              <div className="flex items-center gap-1.5 text-stone-600">
                <Phone className="w-3.5 h-3.5 text-emerald-700" />
                {recipientPhone}
              </div>
            )}
          </div>
        )}

        <pre className="whitespace-pre-wrap rounded-xl border border-stone-200 bg-white p-3.5 text-xs font-sans text-stone-700 leading-relaxed max-h-44 overflow-y-auto">
          {message}
        </pre>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <a
            href={gmailUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-3 py-2.5 text-xs font-bold text-white hover:bg-rose-700 transition"
          >
            <Mail className="w-3.5 h-3.5" />
            {t('sendGmail')}
          </a>
          <a
            href={smsUrl}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-sky-600 px-3 py-2.5 text-xs font-bold text-white hover:bg-sky-700 transition"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            {t('sendSms')}
          </a>
          <a
            href={waUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 transition"
          >
            <Send className="w-3.5 h-3.5" />
            {t('sendWhatsApp')}
          </a>
        </div>

        <button type="button" onClick={onClose} className="btn-secondary w-full py-2 text-xs">
          {t('clearAll')}
        </button>
      </div>
    </Modal>
  );
}
