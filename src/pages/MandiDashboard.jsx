import React, { useMemo, useState } from 'react';
import {
  Building2,
  Plus,
  Calendar,
  CheckCircle2,
  Edit3,
  Save,
  Trash2,
  Lock,
  History,
  ShieldCheck,
} from 'lucide-react';
import { AP_TOWNS, COMMON_CROPS } from '../constants/locations.js';
import { analyzeMandis, formatINR, kgToQuintals } from '../utils/pricing.js';
import { createMandi, updateMandiCrops, updateMandiStats } from '../services/mandiService.js';
import { updateBookingStatus } from '../services/bookingService.js';
import { setFixedCropPrice, removeFixedCropPrice } from '../services/fixedPriceService.js';
import { labelCrop, labelTown } from '../i18n/dropdownLabels.js';
import { useToast } from '../context/ToastContext.jsx';
import { useLanguage } from '../context/LanguageContext.jsx';
import { StatusBadge } from '../components/common/StatusBadge.jsx';
import { EmptyState } from '../components/common/EmptyState.jsx';
import { Modal } from '../components/common/Modal.jsx';
import { MicInputButton } from '../components/common/MicInputButton.jsx';
import { SpeakButton } from '../components/common/SpeakButton.jsx';
import { ActivityHistoryPanel } from '../components/common/ActivityHistoryPanel.jsx';
import { parseCropDetailsFromSpeech } from '../utils/voiceParser.js';

export function MandiDashboard({
  profile,
  mandis = [],
  bookings = [],
  fixedPrices = [],
  activeSubTab = 'connector',
  onChangeSubTab,
  onShowDispatch,
}) {
  const { showToast } = useToast();
  const { lang, t } = useLanguage();

  const subTab = activeSubTab || 'connector';
  const setSubTab = (tab) => onChangeSubTab?.(tab);

  const [showAddMandi, setShowAddMandi] = useState(false);
  const [newMandiForm, setNewMandiForm] = useState({
    name: '',
    district: 'Guntur',
    townPreset: 'Guntur',
    lat: 16.3067,
    lng: 80.4365,
    activeBuyersCount: 30,
    activeSellersCount: 15,
    cropName: 'Guntur Red Chilli',
    modalPricePerQuintal: 18500,
  });

  const [editingMandi, setEditingMandi] = useState(null);
  const [editStats, setEditStats] = useState({ activeBuyersCount: 0, activeSellersCount: 0, crops: [] });
  const [savingEdit, setSavingEdit] = useState(false);

  const [fixedForm, setFixedForm] = useState({ cropName: 'Tomatoes', pricePerKg: '30' });
  const [savingFixed, setSavingFixed] = useState(false);

  const analysis = useMemo(
    () => analyzeMandis(mandis, profile?.location),
    [mandis, profile?.location]
  );

  const activeBookings = useMemo(
    () => bookings.filter((b) => !['Completed', 'Cancelled'].includes(b.status)),
    [bookings]
  );

  const historyItems = useMemo(
    () =>
      bookings
        .filter((b) => ['Confirmed', 'Completed', 'Cancelled'].includes(b.status))
        .map((b) => ({
          id: b.id,
          cropName: b.cropName,
          subtitle: `${b.mandiName} · ${b.farmerName}`,
          weightLabel: `${b.quantityKg} kg (${kgToQuintals(b.quantityKg)} ${t('quintals')})`,
          amount: b.estimatedValue || 0,
          status: b.status,
          timestamp: b.updatedAt || b.createdAt,
          raw: b,
        })),
    [bookings, t]
  );

  const TABS = [
    { id: 'connector', label: t('mandiTitle'), icon: Building2, count: mandis.length },
    { id: 'admin', label: 'Fixed ₹', icon: Lock, count: fixedPrices.length },
    { id: 'bookings', label: t('tabBookings'), icon: Calendar, count: activeBookings.length },
    { id: 'history', label: t('tabHistory'), icon: History, count: historyItems.length },
  ];

  return (
    <div className="space-y-5">
      <div className="inline-flex items-center gap-1.5 rounded-full border border-purple-200 bg-purple-50 px-3 py-1 text-xs font-bold text-purple-800">
        <ShieldCheck className="w-4 h-4" />
        Government Mandi Admin
      </div>

      {/* Big Clear Pictorial Tabs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`min-h-[68px] rounded-2xl border-2 p-3 flex flex-col items-center justify-center gap-1 transition ${
                active
                  ? 'border-purple-700 bg-purple-700 text-white shadow-md'
                  : 'border-stone-200 bg-white text-stone-700 hover:border-purple-300'
              }`}
            >
              <div className="flex items-center gap-1.5">
                <Icon className="w-5 h-5" />
                <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${active ? 'bg-white/25' : 'bg-stone-100'}`}>
                  {tab.count}
                </span>
              </div>
              <span className="text-xs font-extrabold">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB: MANAGE GOVT MANDIS */}
      {subTab === 'connector' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button type="button" onClick={() => setShowAddMandi(true)} className="btn-primary bg-purple-700 hover:bg-purple-800 py-2.5 text-xs">
              <Plus className="w-4 h-4" /> {t('addMandi')}
            </button>
          </div>
          {analysis.enrichedMandis.length === 0 ? (
            <EmptyState icon={Building2} title={t('empty')} />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {analysis.enrichedMandis.map((m) => {
                const status = m.activeBuyersCount > m.activeSellersCount ? 'Undersupply' : m.activeSellersCount > m.activeBuyersCount ? 'Oversupply' : 'Balanced';
                return (
                  <div key={m.id} className="card p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-extrabold text-stone-900">{m.name}</h3>
                        <p className="text-xs text-stone-500">{labelTown(m.district, lang)}</p>
                      </div>
                      <SpeakButton text={`${m.name} ${status}`} />
                    </div>
                    <StatusBadge status={status} />
                    <div className="grid grid-cols-3 gap-2 rounded-xl bg-stone-50 p-2.5 text-center text-xs">
                      <div><span className="text-[10px] text-stone-500 block">{t('buyers')}</span><span className="font-extrabold text-emerald-700">{m.activeBuyersCount}</span></div>
                      <div><span className="text-[10px] text-stone-500 block">{t('sellers')}</span><span className="font-extrabold text-rose-600">{m.activeSellersCount}</span></div>
                      <div><span className="text-[10px] text-stone-500 block">{t('ratio')}</span><span className="font-extrabold">{m.demandRatio}x</span></div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingMandi(m);
                        setEditStats({
                          activeBuyersCount: m.activeBuyersCount,
                          activeSellersCount: m.activeSellersCount,
                          crops: (m.crops || []).map((c) => ({ ...c })),
                        });
                      }}
                      className="btn-secondary w-full py-2 text-xs"
                    >
                      <Edit3 className="w-3.5 h-3.5" /> {t('editLive')}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB: FIXED CROP PRICES */}
      {subTab === 'admin' && (
        <div className="card p-5 space-y-4 border-purple-200">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-extrabold text-purple-950 flex items-center gap-1.5">
              <Lock className="w-5 h-5 text-purple-700" /> Fixed ₹/kg
            </h2>
            <MicInputButton
              className="bg-purple-50 border border-purple-200 text-purple-700 p-2 rounded-xl"
              onTranscript={(spoken) => {
                const p = parseCropDetailsFromSpeech(spoken);
                setFixedForm((prev) => ({
                  cropName: p.cropName || prev.cropName,
                  pricePerKg: p.pricePerKg ? String(p.pricePerKg) : p.weightKg ? String(p.weightKg) : prev.pricePerKg,
                }));
              }}
            />
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setSavingFixed(true);
              try {
                await setFixedCropPrice({
                  cropName: fixedForm.cropName,
                  pricePerKg: Number(fixedForm.pricePerKg),
                  updatedBy: profile?.name || 'Mandi Admin',
                });
                showToast('Fixed!', 'success');
              } catch (err) {
                showToast(err.message || 'Failed.', 'error');
              } finally {
                setSavingFixed(false);
              }
            }}
            className="flex flex-col sm:flex-row gap-2.5"
          >
            <select
              className="input-field py-2.5 text-sm font-bold flex-1"
              value={fixedForm.cropName}
              onChange={(e) => setFixedForm({ ...fixedForm, cropName: e.target.value })}
            >
              {COMMON_CROPS.map((c) => <option key={c} value={c}>{labelCrop(c, lang)}</option>)}
            </select>
            <input
              type="number"
              min="1"
              step="0.5"
              className="input-field py-2.5 text-sm font-extrabold w-full sm:w-36"
              value={fixedForm.pricePerKg}
              onChange={(e) => setFixedForm({ ...fixedForm, pricePerKg: e.target.value })}
              required
            />
            <button type="submit" disabled={savingFixed} className="btn-primary bg-purple-700 hover:bg-purple-800 py-2.5 px-5">
              <Lock className="w-4 h-4" /> Save
            </button>
          </form>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {fixedPrices.map((fp) => (
              <div key={fp.cropKey} className="rounded-xl bg-purple-50 border border-purple-200 p-3 flex items-center justify-between gap-2 text-xs">
                <div>
                  <div className="font-bold text-stone-900">{labelCrop(fp.cropName, lang)}</div>
                  <div className="font-extrabold text-purple-800">{formatINR(fp.fixedPricePerKg)}/kg</div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await removeFixedCropPrice(fp.cropKey);
                      showToast('Removed.', 'info');
                    } catch (err) {
                      showToast(err.message || 'Failed.', 'error');
                    }
                  }}
                  className="p-1.5 text-stone-400 hover:text-rose-600"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB: SLOT BOOKINGS */}
      {subTab === 'bookings' && (
        activeBookings.length === 0 ? (
          <EmptyState icon={Calendar} title={t('empty')} />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {activeBookings.map((b) => (
              <div key={b.id} className="card p-4 space-y-3">
                <div className="flex justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-extrabold">{b.mandiName}</h3>
                    <p className="text-xs text-stone-500">
                      {labelCrop(b.cropName, lang)} · {b.quantityKg} kg · {b.farmerName}
                    </p>
                  </div>
                  <StatusBadge status={b.status} />
                </div>
                <div className="flex gap-2">
                  {b.status === 'Requested' && (
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await updateBookingStatus(b.id, 'Confirmed');
                          showToast('Confirmed!', 'success');
                        } catch (err) {
                          showToast(err.message || 'Failed.', 'error');
                        }
                      }}
                      className="btn-primary flex-1 py-2 text-xs"
                    >
                      {t('confirmSlot')}
                    </button>
                  )}
                  {b.status === 'Confirmed' && (
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await updateBookingStatus(b.id, 'Completed');
                          showToast('Completed!', 'success');
                        } catch (err) {
                          showToast(err.message || 'Failed.', 'error');
                        }
                      }}
                      className="btn-primary flex-1 py-2 text-xs"
                    >
                      <CheckCircle2 className="w-4 h-4" /> {t('markDone')}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {/* TAB: ADMIN HISTORY */}
      {subTab === 'history' && (
        <ActivityHistoryPanel
          title={t('tabHistory')}
          items={historyItems}
          summaryCards={[
            { label: t('mandiTitle'), value: mandis.length },
            { label: 'Fixed ₹', value: fixedPrices.length },
            { label: t('tabHistory'), value: historyItems.length },
          ]}
          onSendAlert={(item) =>
            onShowDispatch?.({
              title: t('trackingTitle'),
              trackingCode: item.id,
              recipientName: item.raw?.farmerName || profile.name,
              recipientEmail: profile.email,
              recipientPhone: item.raw?.farmerPhone || profile.phone,
              subject: `KisanDirect Mandi Booking: ${item.raw?.mandiName || ''}`,
              message: `${labelCrop(item.cropName, lang)}\n${item.weightLabel}\n${item.status}`,
            })
          }
        />
      )}

      <Modal open={showAddMandi} onClose={() => setShowAddMandi(false)} title={t('addMandi')}>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              await createMandi({
                name: newMandiForm.name,
                district: newMandiForm.district,
                location: { lat: Number(newMandiForm.lat), lng: Number(newMandiForm.lng) },
                activeBuyersCount: Number(newMandiForm.activeBuyersCount),
                activeSellersCount: Number(newMandiForm.activeSellersCount),
                crops: [{ name: newMandiForm.cropName, modalPricePerQuintal: Number(newMandiForm.modalPricePerQuintal) }],
              });
              showToast('Added!', 'success');
              setShowAddMandi(false);
            } catch (err) {
              showToast(err.message || 'Failed.', 'error');
            }
          }}
          className="space-y-3.5"
        >
          <div>
            <label className="label-text">Mandi Name</label>
            <input
              className="input-field"
              required
              placeholder="e.g. Kurnool Onion Yard"
              value={newMandiForm.name}
              onChange={(e) => setNewMandiForm({ ...newMandiForm, name: e.target.value })}
            />
          </div>

          <div>
            <label className="label-text">{t('presetTown')}</label>
            <select
              className="input-field"
              value={newMandiForm.townPreset}
              onChange={(e) => {
                const x = AP_TOWNS.find((twn) => twn.name === e.target.value);
                if (x) setNewMandiForm({ ...newMandiForm, townPreset: x.name, district: x.district, lat: x.lat, lng: x.lng });
              }}
            >
              {AP_TOWNS.map((x) => (
                <option key={x.name} value={x.name}>
                  {labelTown(x.name, lang)} — {labelTown(x.district, lang)}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label-text">{t('buyers')}</label>
              <input
                type="number"
                min="0"
                className="input-field font-bold"
                placeholder="30"
                value={newMandiForm.activeBuyersCount}
                onChange={(e) => setNewMandiForm({ ...newMandiForm, activeBuyersCount: e.target.value })}
                required
              />
            </div>
            <div>
              <label className="label-text">{t('sellers')}</label>
              <input
                type="number"
                min="0"
                className="input-field font-bold"
                placeholder="15"
                value={newMandiForm.activeSellersCount}
                onChange={(e) => setNewMandiForm({ ...newMandiForm, activeSellersCount: e.target.value })}
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label-text">{t('cropName')}</label>
              <select
                className="input-field font-semibold"
                value={newMandiForm.cropName}
                onChange={(e) => setNewMandiForm({ ...newMandiForm, cropName: e.target.value })}
              >
                {COMMON_CROPS.map((c) => <option key={c} value={c}>{labelCrop(c, lang)}</option>)}
              </select>
            </div>
            <div>
              <label className="label-text">{t('modalPrice')} (₹/{t('quintals')})</label>
              <input
                type="number"
                min="1"
                className="input-field font-bold"
                placeholder="18500"
                value={newMandiForm.modalPricePerQuintal}
                onChange={(e) => setNewMandiForm({ ...newMandiForm, modalPricePerQuintal: e.target.value })}
                required
              />
            </div>
          </div>

          <button type="submit" className="btn-primary w-full py-3 text-sm font-extrabold">{t('addMandi')}</button>
        </form>
      </Modal>

      <Modal open={Boolean(editingMandi)} onClose={() => setEditingMandi(null)} title={editingMandi?.name || ''}>
        {editingMandi && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="label-text">{t('buyers')}</label>
                <input type="number" min="0" className="input-field font-bold" value={editStats.activeBuyersCount} onChange={(e) => setEditStats({ ...editStats, activeBuyersCount: Number(e.target.value) })} />
              </div>
              <div>
                <label className="label-text">{t('sellers')}</label>
                <input type="number" min="0" className="input-field font-bold" value={editStats.activeSellersCount} onChange={(e) => setEditStats({ ...editStats, activeSellersCount: Number(e.target.value) })} />
              </div>
            </div>
            <div className="space-y-2">
              <div className="grid grid-cols-[1fr_96px_32px] gap-2 px-0.5">
                <span className="label-text mb-0">{t('cropName')}</span>
                <span className="label-text mb-0">₹/{t('quintals')}</span>
                <span />
              </div>
              {editStats.crops.map((crop, idx) => (
                <div key={idx} className="flex gap-2 items-center">
                  <select className="input-field py-1.5 text-xs flex-1" value={crop.name} onChange={(e) => { const next = [...editStats.crops]; next[idx] = { ...next[idx], name: e.target.value }; setEditStats({ ...editStats, crops: next }); }}>
                    {COMMON_CROPS.map((c) => <option key={c} value={c}>{labelCrop(c, lang)}</option>)}
                  </select>
                  <input type="number" className="input-field py-1.5 text-xs w-24 font-bold" value={crop.modalPricePerQuintal} onChange={(e) => { const next = [...editStats.crops]; next[idx] = { ...next[idx], modalPricePerQuintal: Number(e.target.value) }; setEditStats({ ...editStats, crops: next }); }} />
                  <button type="button" onClick={() => setEditStats({ ...editStats, crops: editStats.crops.filter((_, i) => i !== idx) })} className="text-stone-400 hover:text-rose-600"><Trash2 className="w-4 h-4" /></button>
                </div>
              ))}
              <button type="button" onClick={() => setEditStats({ ...editStats, crops: [...editStats.crops, { name: 'Tomatoes', modalPricePerQuintal: 2000 }] })} className="text-xs font-bold text-emerald-700 hover:underline">
                + {t('cropName')}
              </button>
            </div>
            <button
              type="button"
              disabled={savingEdit}
              onClick={async () => {
                setSavingEdit(true);
                try {
                  await updateMandiStats(editingMandi.id, { activeBuyersCount: editStats.activeBuyersCount, activeSellersCount: editStats.activeSellersCount });
                  await updateMandiCrops(editingMandi.id, editStats.crops);
                  showToast('Saved!', 'success');
                  setEditingMandi(null);
                } catch (err) {
                  showToast(err.message || 'Failed.', 'error');
                } finally {
                  setSavingEdit(false);
                }
              }}
              className="btn-primary w-full"
            >
              <Save className="w-4 h-4" /> {t('saveUpdates')}
            </button>
          </div>
        )}
      </Modal>
    </div>
  );
}
