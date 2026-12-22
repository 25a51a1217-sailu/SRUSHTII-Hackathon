import { useCallback, useEffect, useRef, useState } from 'react';
import { getSpeechLocale } from '../utils/voiceParser.js';

function getRecognitionConstructor() {
  if (typeof window === 'undefined') return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

/**
 * Hardened Web Speech API hook supporting English (en-IN), Telugu (te-IN), and Hindi (hi-IN).
 * Requests microphone permission explicitly via getUserMedia before starting recognition
 * to prevent silent failures and InvalidStateError in Chrome / Edge / Android.
 */
export function useVoiceAssistant({ lang = 'en', onResult, onError } = {}) {
  const [supported] = useState(() => Boolean(getRecognitionConstructor()));
  const [listening, setListening] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [finalText, setFinalText] = useState('');
  const [error, setError] = useState('');

  const recognitionRef = useRef(null);
  const onResultRef = useRef(onResult);
  const onErrorRef = useRef(onError);
  const mountedRef = useRef(true);

  useEffect(() => {
    onResultRef.current = onResult;
  }, [onResult]);

  useEffect(() => {
    onErrorRef.current = onError;
  }, [onError]);

  const cleanupRecognition = useCallback(() => {
    const rec = recognitionRef.current;
    if (!rec) return;
    rec.onstart = null;
    rec.onresult = null;
    rec.onerror = null;
    rec.onend = null;
    try {
      rec.abort();
    } catch {
      // ignore already aborted
    }
    recognitionRef.current = null;
  }, []);

  const stopListening = useCallback(() => {
    const rec = recognitionRef.current;
    if (rec) {
      try {
        rec.stop();
      } catch {
        cleanupRecognition();
      }
    }
    if (mountedRef.current) setListening(false);
  }, [cleanupRecognition]);

  const startListening = useCallback(
    async (overrideLang) => {
      const Recognition = getRecognitionConstructor();
      if (!Recognition) {
        const msg = 'Use Google Chrome or Microsoft Edge for voice microphone.';
        setError(msg);
        onErrorRef.current?.(msg);
        return;
      }

      // Stop any previous active session cleanly before starting a new one
      cleanupRecognition();
      setError('');
      setInterimText('');
      setFinalText('');

      // Request real microphone access first so browser prompts clearly & errors are accurate
      if (navigator?.mediaDevices?.getUserMedia) {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          // Immediately release stream track — SpeechRecognition opens its own mic handle
          stream.getTracks().forEach((track) => track.stop());
        } catch (permErr) {
          const name = permErr?.name || '';
          const msg =
            name === 'NotAllowedError' || name === 'PermissionDeniedError'
              ? 'Mic blocked. Click the lock icon in the browser address bar and allow Microphone.'
              : name === 'NotFoundError' || name === 'DevicesNotFoundError'
              ? 'No microphone detected on this device.'
              : 'Could not access microphone. Check browser permissions.';
          if (mountedRef.current) {
            setError(msg);
            setListening(false);
          }
          onErrorRef.current?.(msg);
          return;
        }
      }

      if (!mountedRef.current) return;

      const recognition = new Recognition();
      recognition.lang = getSpeechLocale(overrideLang || lang);
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.maxAlternatives = 3;

      recognition.onstart = () => {
        if (mountedRef.current) setListening(true);
      };

      recognition.onresult = (event) => {
        let interim = '';
        let finalStr = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const chunk = event.results[i][0]?.transcript || '';
          if (event.results[i].isFinal) {
            finalStr += chunk;
          } else {
            interim += chunk;
          }
        }
        if (!mountedRef.current) return;
        setInterimText(interim);
        if (finalStr.trim()) {
          const cleaned = finalStr.trim();
          setFinalText(cleaned);
          setInterimText('');
          onResultRef.current?.(cleaned);
        }
      };

      recognition.onerror = (event) => {
        const code = event?.error || '';
        if (code === 'aborted') return;
        const friendly =
          code === 'not-allowed' || code === 'service-not-allowed'
            ? 'Mic permission denied. Allow Microphone in browser settings.'
            : code === 'audio-capture'
            ? 'No working microphone found.'
            : code === 'no-speech'
            ? 'Nothing heard. Tap mic and speak clearly.'
            : code === 'network'
            ? 'Voice service needs an active internet connection.'
            : `Mic error (${code}). Please try again.`;
        if (mountedRef.current) {
          setError(friendly);
          setListening(false);
        }
        onErrorRef.current?.(friendly);
      };

      recognition.onend = () => {
        if (mountedRef.current) setListening(false);
      };

      recognitionRef.current = recognition;
      try {
        recognition.start();
      } catch (err) {
        cleanupRecognition();
        const msg = err?.message || 'Could not start microphone.';
        if (mountedRef.current) {
          setError(msg);
          setListening(false);
        }
        onErrorRef.current?.(msg);
      }
    },
    [lang, cleanupRecognition]
  );

  const speak = useCallback(
    (text, overrideLang) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text) return;
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(String(text));
        utter.lang = getSpeechLocale(overrideLang || lang);
        utter.rate = 0.95;
        window.speechSynthesis.speak(utter);
      } catch {
        // ignore synthesis errors
      }
    },
    [lang]
  );

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      cleanupRecognition();
    };
  }, [cleanupRecognition]);

  return {
    supported,
    listening,
    interimText,
    finalText,
    error,
    startListening,
    stopListening,
    speak,
  };
}
