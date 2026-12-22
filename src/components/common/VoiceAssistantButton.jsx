import React, { useEffect, useState } from 'react';
import { Mic, MicOff, X, Volume2 } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { LANGUAGES } from '../../i18n/translations.js';
import { useVoiceAssistant } from '../../hooks/useVoiceAssistant.js';
import { parseVoiceCommand } from '../../utils/voiceParser.js';

export function VoiceAssistantButton({
  onNavigate,
  onBack,
  onSearchCrop,
  onAuthAction,
  isAuthPage = false,
  allowedRole = null,
  externalOpenTrigger = 0,
}) {
  const { lang, setLang, t } = useLanguage();
  const { showToast } = useToast();
  const [open, setOpen] = useState(false);
  const [voiceLang, setVoiceLang] = useState(lang);
  const [feedback, setFeedback] = useState('');

  const handleVoiceResult = (spokenText) => {
    const lower = String(spokenText).toLowerCase().trim();
    const cmd = parseVoiceCommand(spokenText);

    if (cmd.type === 'language') {
      setLang(cmd.lang);
      setVoiceLang(cmd.lang);
      const label = LANGUAGES.find((l) => l.code === cmd.lang)?.label || cmd.lang;
      setFeedback(`Language → ${label}`);
      showToast(`Language switched to ${label}`, 'success');
      return;
    }

    if (isAuthPage && onAuthAction) {
      if (/(?:register|sign up|signup|new account|రిజిస్టర్|ఖాతా|रजिस्टर|खाता)/i.test(lower)) {
        onAuthAction({ type: 'mode', mode: 'register' });
        setFeedback('Switched to Register');
        return;
      }
      if (/(?:login|sign in|signin|లాగిన్|लॉग इन|लॉगिन)/i.test(lower)) {
        onAuthAction({ type: 'mode', mode: 'login' });
        setFeedback('Switched to Sign In');
        return;
      }
      if (cmd.type === 'navigate') {
        const roleMap = {
          farmer: 'farmer',
          consumer: 'consumer',
          driver: 'driver',
          mandi: 'mandi_admin',
        };
        const targetRole = roleMap[cmd.view];
        if (targetRole) {
          onAuthAction({ type: 'role', role: targetRole });
          setFeedback(`Selected role: ${t(`role_${targetRole}`)}`);
          return;
        }
      }
    }

    if (cmd.type === 'back' && !isAuthPage) {
      onBack?.();
      setFeedback('← Back');
      return;
    }

    if (cmd.type === 'navigate' && !isAuthPage) {
      const targetRole = cmd.view === 'mandi' ? 'mandi_admin' : cmd.view;
      if (allowedRole && targetRole !== allowedRole) {
        const msg = t('accessLocked');
        setFeedback(msg);
        showToast(msg, 'warning');
        return;
      }
      onNavigate?.(cmd.view);
      setFeedback(`Opened ${cmd.view}`);
      return;
    }

    if (cmd.type === 'search_crop' && !isAuthPage) {
      onSearchCrop?.(cmd.cropName);
      setFeedback(`Crop: ${cmd.cropName}`);
      showToast(`${cmd.cropName}`, 'success');
      return;
    }

    if (cmd.text && !isAuthPage) {
      onSearchCrop?.(cmd.text);
      setFeedback(`"${cmd.text}"`);
      return;
    }

    setFeedback(`Heard: "${spokenText}"`);
  };

  const {
    supported,
    listening,
    interimText,
    finalText,
    error,
    startListening,
    stopListening,
    speak,
  } = useVoiceAssistant({
    lang: voiceLang,
    onResult: handleVoiceResult,
    onError: (msg) => setFeedback(msg),
  });

  const openAndListen = () => {
    setVoiceLang(lang);
    setFeedback('');
    setOpen(true);
    if (supported) {
      startListening(lang);
    }
  };

  useEffect(() => {
    if (externalOpenTrigger > 0) {
      openAndListen();
    }
  }, [externalOpenTrigger]);

  const handleClose = () => {
    stopListening();
    setOpen(false);
  };

  const activeHints = isAuthPage
    ? voiceLang === 'te'
      ? ['రిజిస్టర్', 'లాగిన్', 'రైతు', 'డ్రైవర్', 'తెలుగు', 'हिन्दी']
      : voiceLang === 'hi'
      ? ['रजिस्टर', 'लॉग इन', 'किसान', 'ड्राइवर', 'తెలుగు', 'हिन्दी']
      : ['Register', 'Login', 'Farmer', 'Driver', 'Telugu', 'Hindi']
    : voiceLang === 'te'
    ? ['టమాటా', 'మండీ', 'రైతు', 'డ్రైవర్', 'వెనక్కి']
    : voiceLang === 'hi'
    ? ['टमाटर', 'मंडी', 'किसान', 'ड्राइवर', 'वापस']
    : ['Tomatoes', 'Mandis', 'Farmer', 'Driver', 'Go back'];

  return (
    <>
      {/* Floating Google-style Mic FAB (available on ALL screens) */}
      <button
        type="button"
        onClick={openAndListen}
        title={t('voiceTapToSpeak')}
        aria-label={t('voiceTapToSpeak')}
        className="fixed bottom-20 lg:bottom-6 right-4 lg:right-6 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-emerald-600 to-emerald-800 text-white shadow-xl shadow-emerald-900/30 hover:scale-105 active:scale-95 transition border-2 border-white"
      >
        <Mic className="w-6 h-6" />
      </button>

      {/* Google-style Voice Listening Overlay */}
      {open && (
        <div
          className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-stone-900/45 backdrop-blur-[2px] p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) handleClose();
          }}
        >
          <div className="w-full max-w-sm rounded-3xl bg-white p-5 shadow-2xl border border-stone-200 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Volume2 className="w-4 h-4 text-emerald-700" />
                <h3 className="text-sm font-extrabold text-stone-900">
                  {t('voiceTitle')}
                </h3>
              </div>
              <button
                type="button"
                onClick={handleClose}
                className="rounded-lg p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-stone-100 p-1">
              {LANGUAGES.map((l) => {
                const active = voiceLang === l.code;
                return (
                  <button
                    key={l.code}
                    type="button"
                    onClick={() => {
                      setVoiceLang(l.code);
                      setLang(l.code);
                      setFeedback('');
                      if (supported) startListening(l.code);
                    }}
                    className={`rounded-lg py-1.5 text-xs font-bold transition ${
                      active
                        ? 'bg-white text-emerald-800 shadow-sm'
                        : 'text-stone-600 hover:text-stone-900'
                    }`}
                  >
                    {l.label}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-col items-center py-3 gap-3">
              <button
                type="button"
                disabled={!supported}
                onClick={() => (listening ? stopListening() : startListening(voiceLang))}
                className={`relative flex h-20 w-20 items-center justify-center rounded-full transition ${
                  listening
                    ? 'bg-rose-600 text-white shadow-xl shadow-rose-500/40'
                    : 'bg-emerald-700 text-white shadow-lg hover:bg-emerald-800'
                } disabled:opacity-40`}
              >
                {listening && (
                  <span className="absolute inset-0 rounded-full bg-rose-500/40 animate-ping" />
                )}
                {listening ? (
                  <MicOff className="w-8 h-8 relative z-10" />
                ) : (
                  <Mic className="w-8 h-8 relative z-10" />
                )}
              </button>

              <p className="text-xs font-bold text-stone-700">
                {!supported
                  ? t('voiceUnsupported')
                  : listening
                  ? t('voiceListening')
                  : t('voiceTapToSpeak')}
              </p>

              <div className="w-full min-h-[44px] rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-center text-sm font-semibold text-stone-800">
                {interimText || finalText || (
                  <span className="text-xs font-normal text-stone-400">{t('voiceHint')}</span>
                )}
              </div>

              {(feedback || error) && (
                <p className={`text-xs font-semibold text-center ${error ? 'text-rose-600' : 'text-emerald-700'}`}>
                  {error || feedback}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <p className="text-[10px] font-bold uppercase tracking-wide text-stone-400 text-center">
                Try saying
              </p>
              <div className="flex flex-wrap justify-center gap-1.5">
                {activeHints.map((hint) => (
                  <button
                    key={hint}
                    type="button"
                    onClick={() => {
                      speak(hint, voiceLang);
                      handleVoiceResult(hint);
                    }}
                    className="rounded-full border border-stone-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-stone-700 hover:border-emerald-400 hover:bg-emerald-50 transition"
                  >
                    {hint}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
