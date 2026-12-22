import React from 'react';
import { Mic, MicOff } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { useVoiceAssistant } from '../../hooks/useVoiceAssistant.js';

export function MicInputButton({ onTranscript, title, className = '' }) {
  const { lang, t } = useLanguage();
  const { showToast } = useToast();

  const { supported, listening, startListening, stopListening } = useVoiceAssistant({
    lang,
    onResult: (text) => {
      onTranscript?.(text);
      showToast(`"${text}"`, 'info', 2500);
    },
    onError: (msg) => showToast(msg, 'warning', 4000),
  });

  const handleClick = () => {
    if (!supported) {
      showToast(t('voiceUnsupported'), 'warning', 4000);
      return;
    }
    if (listening) stopListening();
    else startListening();
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      title={title || t('voiceTapToSpeak')}
      aria-label={title || t('voiceTapToSpeak')}
      className={`inline-flex items-center justify-center rounded-lg p-1.5 transition shrink-0 ${
        listening
          ? 'bg-rose-600 text-white animate-pulse shadow-md shadow-rose-500/40'
          : 'text-emerald-700 hover:bg-emerald-50 border border-transparent hover:border-emerald-200'
      } ${className}`}
    >
      {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
    </button>
  );
}
