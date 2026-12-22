import React from 'react';
import { Globe } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { LANGUAGES } from '../../i18n/translations.js';

export function LanguageSwitcher({ dark = false }) {
  const { lang, setLang } = useLanguage();

  return (
    <div
      className={`inline-flex items-center gap-0.5 rounded-xl border p-0.5 ${
        dark
          ? 'border-white/20 bg-white/10 text-white'
          : 'border-stone-200 bg-stone-100 text-stone-700'
      }`}
      role="group"
      aria-label="Language switcher"
    >
      <Globe
        className={`w-3.5 h-3.5 ml-1.5 mr-0.5 shrink-0 ${
          dark ? 'text-emerald-300' : 'text-emerald-700'
        }`}
      />
      {LANGUAGES.map((item) => {
        const active = lang === item.code;
        return (
          <button
            key={item.code}
            type="button"
            onClick={() => setLang(item.code)}
            title={item.label}
            className={`rounded-lg px-2 py-1 text-[11px] font-bold transition ${
              active
                ? dark
                  ? 'bg-white text-emerald-900 shadow-sm'
                  : 'bg-white text-emerald-800 shadow-sm'
                : dark
                ? 'text-white/80 hover:text-white'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            {item.short}
          </button>
        );
      })}
    </div>
  );
}
