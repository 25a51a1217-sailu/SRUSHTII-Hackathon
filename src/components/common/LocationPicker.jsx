import React, { useState } from 'react';
import { MapPin, Crosshair, Loader2 } from 'lucide-react';
import { AP_TOWNS } from '../../constants/locations.js';
import { findNearestTownName } from '../../utils/distance.js';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { labelTown } from '../../i18n/dropdownLabels.js';

export function LocationPicker({ value, onChange, label }) {
  const { lang, t } = useLanguage();
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState('');

  const current = value || {
    lat: AP_TOWNS[13].lat,
    lng: AP_TOWNS[13].lng,
    address: 'Guntur, Guntur',
    town: 'Guntur',
  };

  const handleSelectTown = (e) => {
    const selected = AP_TOWNS.find((x) => x.name === e.target.value);
    if (!selected) return;
    setGeoError('');
    onChange({
      lat: selected.lat,
      lng: selected.lng,
      address: `${selected.name}, ${selected.district}`,
      town: selected.name,
    });
  };

  const handleUseGps = () => {
    if (!navigator.geolocation) {
      setGeoError('GPS unavailable.');
      return;
    }
    setLocating(true);
    setGeoError('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(5));
        const lng = Number(pos.coords.longitude.toFixed(5));
        const town = findNearestTownName({ lat, lng });
        onChange({
          lat,
          lng,
          address: `GPS (near ${town})`,
          town,
        });
        setLocating(false);
      },
      (err) => {
        setGeoError(err.message || 'Unable to fetch GPS.');
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const matchedTown = AP_TOWNS.find((x) => x.name === current.town)?.name || '';

  return (
    <div className="space-y-2.5 rounded-xl border border-stone-200 bg-earth-50/70 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-700">
          <MapPin className="w-3.5 h-3.5 text-emerald-700" />
          {label || t('locationLabel')}
        </span>
        <button
          type="button"
          onClick={handleUseGps}
          disabled={locating}
          className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100 transition disabled:opacity-50"
        >
          {locating ? (
            <Loader2 className="w-3 h-3 animate-spin" />
          ) : (
            <Crosshair className="w-3 h-3" />
          )}
          {t('useGps')}
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <select
          className="input-field py-2 text-xs"
          value={matchedTown}
          onChange={handleSelectTown}
          aria-label={t('presetTown')}
        >
          <option value="">{t('presetTown')}...</option>
          {AP_TOWNS.map((item) => (
            <option key={item.name} value={item.name}>
              {labelTown(item.name, lang)} — {labelTown(item.district, lang)}
            </option>
          ))}
        </select>

        <input
          type="text"
          className="input-field py-2 text-xs"
          placeholder={t('villageAddr')}
          value={current.address || ''}
          onChange={(e) => onChange({ ...current, address: e.target.value })}
        />
      </div>

      <div className="grid grid-cols-2 gap-2">
        <input
          type="number"
          step="0.0001"
          className="input-field py-1.5 text-[11px] font-mono"
          placeholder="Lat"
          value={current.lat}
          onChange={(e) =>
            onChange({ ...current, lat: e.target.value === '' ? '' : Number(e.target.value) })
          }
        />
        <input
          type="number"
          step="0.0001"
          className="input-field py-1.5 text-[11px] font-mono"
          placeholder="Lng"
          value={current.lng}
          onChange={(e) =>
            onChange({ ...current, lng: e.target.value === '' ? '' : Number(e.target.value) })
          }
        />
      </div>

      {geoError && <p className="text-[11px] text-rose-600 font-medium">{geoError}</p>}
    </div>
  );
}
