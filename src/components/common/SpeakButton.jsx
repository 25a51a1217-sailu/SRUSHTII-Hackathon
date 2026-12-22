import React from 'react';
import { Volume2 } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { getSpeechLocale } from '../../utils/voiceParser.js';

/**
 * Simple Read-Aloud button so users who prefer listening can hear any heading,
 * status, price, or instruction in English, Telugu, or Hindi.
 */
export function SpeakButton({ text, className = '' }) {
  const { lang } = useLanguage();

  const handleSpeak = (e) => {
    e.stopPropagation();
    if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(String(text));
      utter.lang = getSpeechLocale(lang);
      utter.rate = 0.95;
      window.speechSynthesis.speak(utter);
    } catch {
      // ignore synthesis errors
    }
  };

  return (
    <button
      type="button"
      onClick={handleSpeak}
      title="Listen"
      aria-label="Listen"
      className={`inline-flex items-center justify-center rounded-lg border border-stone-200 bg-white p-1.5 text-emerald-700 hover:bg-emerald-50 hover:border-emerald-300 transition shrink-0 ${className}`}
    >
      <Volume2 className="w-4 h-4" />
    </button>
  );
}
