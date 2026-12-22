import React, { useState } from 'react';
import {
  ArrowLeft,
  Sprout,
  ShoppingBasket,
  Truck,
  Building2,
  MapPin,
  LogOut,
  Database,
  Menu,
  X,
  Loader2,
  Mic,
} from 'lucide-react';
import { ROLE_META } from '../../constants/locations.js';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { labelTown } from '../../i18n/dropdownLabels.js';
import { LanguageSwitcher } from './LanguageSwitcher.jsx';
import { NotificationBell } from './NotificationBell.jsx';

const ROLE_ICONS = {
  farmer: Sprout,
  consumer: ShoppingBasket,
  driver: Truck,
  mandi_admin: Building2,
};

export function Navbar({
  profile,
  onBack,
  canGoBack = false,
  onLogout,
  onSeedData,
  seeding,
  onOpenVoice,
  notifications = [],
}) {
  const { lang, t } = useLanguage();
  const [mobileOpen, setMobileOpen] = useState(false);
  const roleKey = profile?.role || 'consumer';
  const roleMeta = ROLE_META[roleKey] || ROLE_META.consumer;
  const RoleIcon = ROLE_ICONS[roleKey] || Sprout;
  const townLabel = profile?.location?.town
    ? labelTown(profile.location.town, lang)
    : profile?.location?.address || 'AP';

  return (
    <header className="sticky top-0 z-40 border-b border-stone-200/80 bg-white/95 backdrop-blur-md">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between gap-2.5">
          {/* Top-left Back Arrow + Brand */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onBack}
              disabled={!canGoBack}
              title={t('back')}
              aria-label={t('back')}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-stone-200 bg-white text-stone-700 transition hover:bg-stone-100 disabled:opacity-30 disabled:cursor-not-allowed"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2 shrink-0">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-600 to-emerald-800 text-white shadow-sm">
                <Sprout className="w-5 h-5" />
              </div>
              <div className="leading-tight hidden sm:block">
                <div className="text-base font-extrabold tracking-tight text-stone-900">
                  Kisan<span className="text-emerald-700">Direct</span>
                </div>
                <div className="text-[10px] font-semibold text-stone-400">
                  {t('brandSub')}
                </div>
              </div>
            </div>
          </div>

          {/* Center: Single Locked Role Pill (strict RBAC — users see ONLY their own role) */}
          <div className={`hidden md:inline-flex items-center gap-2 rounded-2xl border px-4 py-1.5 text-sm font-extrabold ${roleMeta.badgeClass}`}>
            <RoleIcon className="w-4 h-4" />
            <span>{t(`role_${roleKey}`)}</span>
            <span className="text-stone-400 font-normal">·</span>
            <span className="inline-flex items-center gap-1 text-xs font-semibold opacity-85">
              <MapPin className="w-3.5 h-3.5" />
              {townLabel}
            </span>
          </div>

          {/* Right controls */}
          <div className="flex items-center gap-2">
            <LanguageSwitcher />

            <button
              type="button"
              onClick={onOpenVoice}
              title={t('voiceTapToSpeak')}
              aria-label={t('voiceTapToSpeak')}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition"
            >
              <Mic className="w-5 h-5" />
            </button>

            <NotificationBell notifications={notifications} />

            {roleKey === 'mandi_admin' && (
              <button
                type="button"
                onClick={onSeedData}
                disabled={seeding}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-800 hover:bg-amber-100 transition disabled:opacity-50"
              >
                {seeding ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Database className="w-3.5 h-3.5" />
                )}
                <span className="hidden xl:inline">{seeding ? t('seeding') : t('seedData')}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onLogout}
              className="hidden sm:inline-flex h-10 items-center gap-1.5 rounded-xl border border-stone-200 px-3 text-xs font-bold text-stone-700 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 transition"
              title={t('signOut')}
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden lg:inline">{t('signOut')}</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              className="sm:hidden inline-flex h-10 w-10 items-center justify-center rounded-xl border border-stone-200 text-stone-700"
              aria-label="Menu"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {mobileOpen && (
        <div className="sm:hidden border-t border-stone-200 bg-white px-4 py-3 space-y-3 shadow-lg">
          <div className="flex items-center justify-between rounded-xl bg-stone-50 border border-stone-200 p-3">
            <div className="min-w-0">
              <p className="text-sm font-bold text-stone-900 truncate">{profile?.name}</p>
              <p className="text-xs text-stone-500 truncate">{profile?.email}</p>
              <p className="text-xs text-stone-500 flex items-center gap-1 mt-0.5">
                <MapPin className="w-3 h-3 text-emerald-600" />
                {townLabel}
              </p>
            </div>
            <span className={`rounded-full border px-2.5 py-1 text-xs font-bold ${roleMeta.badgeClass}`}>
              {t(`role_${roleKey}`)}
            </span>
          </div>

          <div className="flex gap-2">
            {roleKey === 'mandi_admin' && (
              <button
                type="button"
                onClick={() => {
                  onSeedData();
                  setMobileOpen(false);
                }}
                disabled={seeding}
                className="btn-amber flex-1 py-2.5 text-xs"
              >
                <Database className="w-4 h-4" />
                {seeding ? t('seeding') : t('seedData')}
              </button>
            )}
            <button type="button" onClick={onLogout} className="btn-danger flex-1 py-2.5 text-xs">
              <LogOut className="w-4 h-4" />
              {t('signOut')}
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
