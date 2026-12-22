import React, { useState } from 'react';
import {
  Sprout,
  Truck,
  Building2,
  ArrowRight,
  Loader2,
  ShoppingBasket,
  UserCheck,
  UploadCloud,
  FileCheck2,
  X,
  Eye,
  EyeOff,
  AlertCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useLanguage } from '../context/LanguageContext.jsx';
import { AP_TOWNS } from '../constants/locations.js';
import { LocationPicker } from '../components/common/LocationPicker.jsx';
import { LanguageSwitcher } from '../components/common/LanguageSwitcher.jsx';
import { MicInputButton } from '../components/common/MicInputButton.jsx';
import { VoiceAssistantButton } from '../components/common/VoiceAssistantButton.jsx';
import { parseVoiceCommand } from '../utils/voiceParser.js';

const ROLE_OPTIONS = [
  { key: 'farmer', icon: Sprout },
  { key: 'consumer', icon: ShoppingBasket },
  { key: 'driver', icon: Truck },
  { key: 'mandi_admin', icon: Building2 },
];

export function LandingAuthPage() {
  const { register, login } = useAuth();
  const { showToast } = useToast();
  const { t, setLang } = useLanguage();

  const [mode, setMode] = useState('login');
  const [submitting, setSubmitting] = useState(false);
  const [authError, setAuthError] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const defaultTown = AP_TOWNS.find((x) => x.name === 'Guntur') || AP_TOWNS[0];
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    role: 'farmer',
    truckCapacityKg: '100',
    location: {
      lat: defaultTown.lat,
      lng: defaultTown.lng,
      address: `${defaultTown.name}, ${defaultTown.district}`,
      town: defaultTown.name,
    },
  });

  const [licenceFile, setLicenceFile] = useState(null);
  const [licencePreview, setLicencePreview] = useState('');

  const handleLicenceChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLicenceFile({
      fileName: file.name,
      fileType: file.type || 'document',
      fileSizeKB: Math.max(1, Math.round(file.size / 1024)),
      uploadedAt: new Date().toISOString(),
      status: 'Uploaded (Prototype)',
    });
    if (file.type?.startsWith('image/') && file.size < 180000) {
      const reader = new FileReader();
      reader.onload = () => setLicencePreview(String(reader.result || ''));
      reader.readAsDataURL(file);
    } else {
      setLicencePreview('');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setAuthError('');
    const cleanEmail = form.email.trim();
    if (!cleanEmail || !form.password) {
      const m = 'Please enter both email and password.';
      setAuthError(m);
      showToast(m, 'warning');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(cleanEmail, form.password);
        showToast('Welcome to KisanDirect!', 'success');
      } else {
        if (!form.name.trim() || !form.phone.trim()) {
          const m = 'Enter full name and phone number.';
          setAuthError(m);
          showToast(m, 'warning');
          setSubmitting(false);
          return;
        }
        if (form.password.length < 6) {
          const m = 'Password must be at least 6 characters.';
          setAuthError(m);
          showToast(m, 'warning');
          setSubmitting(false);
          return;
        }
        if (form.role === 'driver' && !licenceFile) {
          const m = 'Please upload a licence document (any file).';
          setAuthError(m);
          showToast(m, 'warning');
          setSubmitting(false);
          return;
        }
        const safeLat = Number(form.location?.lat);
        const safeLng = Number(form.location?.lng);
        const safeLocation = {
          lat: Number.isNaN(safeLat) ? defaultTown.lat : safeLat,
          lng: Number.isNaN(safeLng) ? defaultTown.lng : safeLng,
          address: form.location?.address || `${defaultTown.name}, ${defaultTown.district}`,
          town: form.location?.town || defaultTown.name,
        };
        await register({
          name: form.name.trim(),
          email: cleanEmail,
          password: form.password,
          phone: form.phone.trim(),
          role: form.role,
          location: safeLocation,
          truckCapacityKg: Number(form.truckCapacityKg || 100),
          licence:
            form.role === 'driver' && licenceFile
              ? { ...licenceFile, previewDataUrl: licencePreview || '' }
              : null,
        });
        showToast(`Registered as ${t(`role_${form.role}`)}!`, 'success');
      }
    } catch (err) {
      const code = err?.code || '';
      const msg =
        code === 'auth/invalid-credential' || code === 'auth/wrong-password'
          ? 'Incorrect email or password. If you are new, click Register.'
          : code === 'auth/user-not-found'
          ? 'No account found with this email. Please Register first.'
          : code === 'auth/invalid-email'
          ? 'Please enter a valid email address.'
          : code === 'auth/email-already-in-use'
          ? 'This email is already registered. Please click Sign In.'
          : code === 'auth/weak-password'
          ? 'Password must be at least 6 characters.'
          : code === 'auth/too-many-requests'
          ? 'Too many attempts. Please wait a minute and try again.'
          : code === 'auth/network-request-failed'
          ? 'Network error. Check your internet connection.'
          : code === 'auth/operation-not-allowed'
          ? 'Enable Email/Password sign-in in Firebase Console → Authentication.'
          : err.message || 'Authentication failed. Please try again.';
      setAuthError(msg);
      showToast(msg, 'error', 6000);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-950 via-emerald-900 to-stone-900 flex flex-col">
      {/* Minimal top-right language & voice bar */}
      <div className="w-full px-4 sm:px-6 pt-4 flex justify-end items-center gap-2">
        <MicInputButton
          className="bg-white/10 border border-white/20 text-white hover:bg-white/20 rounded-xl p-2"
          onTranscript={(spoken) => {
            const cmd = parseVoiceCommand(spoken);
            if (cmd.type === 'language') {
              setLang(cmd.lang);
              showToast(`Language → ${cmd.lang.toUpperCase()}`, 'success');
            }
          }}
        />
        <LanguageSwitcher dark />
      </div>

      {/* Centered Clean Title + Sign In / Register Only */}
      <main className="flex-1 flex flex-col items-center justify-center px-4 py-8">
        <div className="w-full max-w-md space-y-6">
          {/* Title */}
          <div className="flex flex-col items-center text-center gap-2.5 text-white">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 shadow-lg">
              <Sprout className="w-8 h-8" />
            </div>
            <h1 className="text-4xl font-extrabold tracking-tight">
              Kisan<span className="text-amber-400">Direct</span>
            </h1>
            <p className="text-sm font-medium text-emerald-100/80">
              {t('brandSub')}
            </p>
          </div>

          {/* Auth Card */}
          <div className="rounded-3xl bg-white p-6 shadow-2xl border border-stone-200">
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-stone-100 p-1 mb-5">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setAuthError('');
                }}
                className={`rounded-lg py-2.5 text-sm font-extrabold transition ${
                  mode === 'login' ? 'bg-white text-emerald-800 shadow-sm' : 'text-stone-600'
                }`}
              >
                {t('signIn')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setAuthError('');
                }}
                className={`rounded-lg py-2.5 text-sm font-extrabold transition ${
                  mode === 'register' ? 'bg-white text-emerald-800 shadow-sm' : 'text-stone-600'
                }`}
              >
                {t('register')}
              </button>
            </div>

            {authError && (
              <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-bold text-rose-800 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                <span>{authError}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'register' && (
                <>
                  <div>
                    <label className="label-text">{t('selectRole')}</label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {ROLE_OPTIONS.map((opt) => {
                        const Icon = opt.icon;
                        const active = form.role === opt.key;
                        return (
                          <button
                            key={opt.key}
                            type="button"
                            onClick={() => setForm({ ...form, role: opt.key })}
                            className={`flex flex-col items-center gap-1 rounded-xl border-2 p-2.5 text-center transition ${
                              active
                                ? 'border-emerald-600 bg-emerald-50 text-emerald-900'
                                : 'border-stone-200 bg-white text-stone-600 hover:border-stone-300'
                            }`}
                          >
                            <Icon className={`w-5 h-5 ${active ? 'text-emerald-700' : 'text-stone-400'}`} />
                            <span className="text-[11px] font-bold leading-tight">
                              {t(`role_${opt.key}`)}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="label-text">{t('fullName')}</label>
                      <div className="relative flex items-center">
                        <input
                          type="text"
                          required
                          className="input-field pr-10"
                          placeholder="Ramesh Babu"
                          value={form.name}
                          onChange={(e) => setForm({ ...form, name: e.target.value })}
                        />
                        <div className="absolute right-1.5">
                          <MicInputButton
                            onTranscript={(spoken) => setForm((p) => ({ ...p, name: spoken }))}
                          />
                        </div>
                      </div>
                    </div>
                    <div>
                      <label className="label-text">{t('phone')}</label>
                      <div className="relative flex items-center">
                        <input
                          type="tel"
                          required
                          className="input-field pr-10"
                          placeholder="+91 98480 12345"
                          value={form.phone}
                          onChange={(e) => setForm({ ...form, phone: e.target.value })}
                        />
                        <div className="absolute right-1.5">
                          <MicInputButton
                            onTranscript={(spoken) =>
                              setForm((p) => ({ ...p, phone: spoken.replace(/[^\d+\s]/g, '').trim() }))
                            }
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                </>
              )}

              <div>
                <label className="label-text">{t('email')}</label>
                <input
                  type="email"
                  required
                  className="input-field"
                  placeholder="name@gmail.com"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </div>

              <div>
                <label className="label-text">{t('password')}</label>
                <div className="relative flex items-center">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    className="input-field pr-11"
                    placeholder="••••••"
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 p-1 text-stone-400 hover:text-stone-700"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {mode === 'register' && (
                <LocationPicker
                  value={form.location}
                  onChange={(loc) => setForm({ ...form, location: loc })}
                />
              )}

              {mode === 'register' && form.role === 'driver' && (
                <div className="space-y-2.5">
                  <div>
                    <label className="label-text">Local Truck Limit (kg)</label>
                    <input
                      type="number"
                      min="20"
                      max="1000"
                      step="10"
                      className="input-field py-2 text-xs font-bold"
                      value={form.truckCapacityKg}
                      onChange={(e) => setForm({ ...form, truckCapacityKg: e.target.value })}
                    />
                  </div>
                  <div className="rounded-xl border-2 border-dashed border-amber-300 bg-amber-50/70 p-3 space-y-2">
                    <span className="text-xs font-bold text-amber-900 block">
                      {t('uploadLicence')}
                    </span>
                    {licenceFile ? (
                      <div className="flex items-center justify-between gap-2 rounded-lg bg-white border border-emerald-200 px-3 py-2">
                        <div className="flex items-center gap-2 min-w-0">
                          {licencePreview ? (
                            <img src={licencePreview} alt="Licence" className="w-10 h-7 rounded object-cover border shrink-0" />
                          ) : (
                            <FileCheck2 className="w-5 h-5 text-emerald-600 shrink-0" />
                          )}
                          <span className="text-xs font-bold truncate">{licenceFile.fileName}</span>
                        </div>
                        <button type="button" onClick={() => { setLicenceFile(null); setLicencePreview(''); }} className="p-1 text-stone-400 hover:text-rose-600">
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <label className="flex items-center justify-center gap-2 rounded-xl bg-white border border-amber-200 px-3 py-2.5 text-xs font-bold text-amber-800 cursor-pointer hover:bg-amber-100/60">
                        <UploadCloud className="w-4 h-4" />
                        <span>Choose File</span>
                        <input type="file" accept="image/*,.pdf,.doc,.docx,.txt" className="hidden" onChange={handleLicenceChange} />
                      </label>
                    )}
                  </div>
                </div>
              )}

              <button type="submit" disabled={submitting} className="btn-primary w-full py-3.5 text-sm font-extrabold">
                {submitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : mode === 'login' ? (
                  <UserCheck className="w-4 h-4" />
                ) : (
                  <ArrowRight className="w-4 h-4" />
                )}
                {mode === 'login' ? t('signInBtn') : t('createAccountBtn')}
              </button>
            </form>
          </div>
        </div>
      </main>

      <VoiceAssistantButton
        isAuthPage
        onAuthAction={(action) => {
          if (action.type === 'mode') setMode(action.mode);
          if (action.type === 'role') {
            setMode('register');
            setForm((p) => ({ ...p, role: action.role }));
          }
        }}
      />
    </div>
  );
}
