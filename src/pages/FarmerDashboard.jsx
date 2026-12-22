import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Sprout,
  Plus,
  Minus,
  Package,
  Truck,
  Building2,
  Phone,
  Trash2,
  AlertTriangle,
  ArrowRight,
  Lock,
  History,
  Sparkles,
  CheckCircle2,
} from 'lucide-react';
import { COMMON_CROPS, STAGE1_STATUS_FLOW } from '../constants/locations.js';
import {
  classifyCropWeightRoute,
  formatDistance,
} from '../utils/distance.js';
import {
  analyzeMandis,
  formatINR,
  kgToQuintals,
  pricePerKgToQuintal,
} from '../utils/pricing.js';
import { findFixedPriceForCrop } from '../services/fixedPriceService.js';
import { createListing, deleteListing, updateListing } from '../services/listingService.js';
import { updateOrderStatus } from '../services/orderService.js';
import { createMandiBooking } from '../services/bookingService.js';
import {
  createNotificationRecord,
  generateTrackingCode,
} from '../services/notificationService.js';
import {
  CATEGORY_OPTIONS,
  labelCategory,
  labelCrop,
  labelTown,
} from '../i18n/dropdownLabels.js';
import { useToast } from '../context/ToastContext.jsx';
import { useLanguage } from '../context/LanguageContext.jsx';
import { StatusBadge } from '../components/common/StatusBadge.jsx';
import { StageBadge } from '../components/common/StageBadge.jsx';
import { EmptyState } from '../components/common/EmptyState.jsx';
import { MicInputButton } from '../components/common/MicInputButton.jsx';
import { SpeakButton } from '../components/common/SpeakButton.jsx';
import { OrderRouteMap } from '../components/common/OrderRouteMap.jsx';
import { ActivityHistoryPanel } from '../components/common/ActivityHistoryPanel.jsx';
import { Modal } from '../components/common/Modal.jsx';
import { parseCropDetailsFromSpeech } from '../utils/voiceParser.js';

// Big friendly visual crop picker cards (ultra-simple for farmers!)
const QUICK_CROPS = [
  { name: 'Tomatoes', category: 'Vegetables', emoji: '🍅' },
  { name: 'Onions', category: 'Vegetables', emoji: '🧅' },
  { name: 'Guntur Red Chilli', category: 'Spices', emoji: '🌶️' },
  { name: 'Potatoes', category: 'Vegetables', emoji: '🥔' },
  { name: 'Brinjal', category: 'Vegetables', emoji: '🍆' },
  { name: 'Bananas', category: 'Fruits', emoji: '🍌' },
  { name: 'Sona Masoori Rice', category: 'Grains', emoji: '🌾' },
  { name: 'Mangoes (Banganapalli)', category: 'Fruits', emoji: '🥭' },
];

export function FarmerDashboard({
  profile,
  listings = [],
  orders = [],
  batches = [],
  mandis = [],
  bookings = [],
  fixedPrices = [],
  activeSubTab = 'crops',
  onChangeSubTab,
  onShowDispatch,
}) {
  const { showToast } = useToast();
  const { lang, t } = useLanguage();
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    cropName: 'Tomatoes',
    category: 'Vegetables',
    pricePerKg: '28',
    availableKg: '40',
  });
  const [voiceAnswer, setVoiceAnswer] = useState('');

  const announceVoiceAnswer = (answerText) => {
    setVoiceAnswer(answerText);
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(answerText);
        u.lang = lang === 'te' ? 'te-IN' : lang === 'hi' ? 'hi-IN' : 'en-IN';
        window.speechSynthesis.speak(u);
      } catch {
        // ignore synthesis errors
      }
    }
  };

  const buildRouteSummaryText = (cropName, category, weightKg, pricePerKg) => {
    const r = classifyCropWeightRoute({ weightKg, category, cropName });
    const tot = Math.round(Number(weightKg || 0) * Number(pricePerKg || 0));
    const nameLoc = labelCrop(cropName, lang);
    if (r.goToMandi) {
      return `${nameLoc} · ${weightKg} kg → ${r.isVegetable ? t('goToMandiAlert') : r.message}`;
    }
    return `${nameLoc} · ${weightKg} kg × ₹${pricePerKg} = ${formatINR(tot, 0)} → ${r.label}`;
  };

  const [checkForm, setCheckForm] = useState({
    cropName: 'Tomatoes',
    category: 'Vegetables',
    quantityKg: '150',
    mandiId: '',
  });
  const [checkDone, setCheckDone] = useState(false);
  const [slotMandi, setSlotMandi] = useState(null);
  const [slotDate, setSlotDate] = useState(
    new Date(Date.now() + 86400000).toISOString().slice(0, 10)
  );

  // Prevent notification spam while sliding weight past 100 kg
  const lastMandiAlertRef = useRef(false);

  const subTab = activeSubTab === 'stage1' || activeSubTab === 'stage2' ? 'orders' : activeSubTab || 'crops';
  const setSubTab = (tab) => onChangeSubTab?.(tab);

  const myListings = useMemo(
    () => listings.filter((l) => l.farmerId === profile?.uid),
    [listings, profile?.uid]
  );
  const myOrders = useMemo(
    () => orders.filter((o) => o.farmerId === profile?.uid),
    [orders, profile?.uid]
  );
  const myBookings = useMemo(
    () => bookings.filter((b) => b.farmerId === profile?.uid),
    [bookings, profile?.uid]
  );

  const activeOrders = useMemo(
    () => myOrders.filter((o) => !['Delivered', 'Rejected', 'Cancelled', 'Completed'].includes(o.status)),
    [myOrders]
  );

  const historyItems = useMemo(() => {
    const ordRows = myOrders
      .filter((o) => ['Delivered', 'Rejected', 'Cancelled', 'Completed'].includes(o.status))
      .map((o) => ({
        id: `ord-${o.id}`,
        cropName: o.cropName,
        subtitle: `${o.consumerName || 'Buyer'}`,
        weightLabel: `${o.quantityKg} kg`,
        amount: Math.max(0, Number(o.cropTotal || 0) - Number(o.farmerTransportShare || 0)),
        status: o.status,
        timestamp: o.updatedAt || o.createdAt,
        raw: o,
      }));
    const bkgRows = myBookings.map((b) => ({
      id: `bkg-${b.id}`,
      cropName: b.cropName,
      subtitle: `${b.mandiName} · ${b.slotDate}`,
      weightLabel: `${b.quantityKg} kg`,
      amount: b.estimatedValue || 0,
      status: b.status,
      timestamp: b.updatedAt || b.createdAt,
      raw: b,
    }));
    return [...ordRows, ...bkgRows];
  }, [myOrders, myBookings]);

  const totalEarned = historyItems
    .filter((h) => ['Delivered', 'Completed', 'Confirmed'].includes(h.status))
    .reduce((sum, h) => sum + Number(h.amount || 0), 0);

  const batchMap = useMemo(() => {
    const map = {};
    for (const b of batches) map[b.id] = b;
    return map;
  }, [batches]);

  const adminFixed = useMemo(
    () => findFixedPriceForCrop(fixedPrices, form.cropName),
    [fixedPrices, form.cropName]
  );

  const wKg = Math.max(0, Number(form.availableKg || 0));
  const pKg = adminFixed ? Number(adminFixed.fixedPricePerKg) : Math.max(0, Number(form.pricePerKg || 0));
  const route = classifyCropWeightRoute({
    weightKg: wKg,
    category: form.category,
    cropName: form.cropName,
  });
  const totalValue = wKg * pKg;

  // Auto-generate toast + real Firestore notification when crossing into "Go to the Mandi!"
  useEffect(() => {
    if (route.goToMandi && !lastMandiAlertRef.current) {
      lastMandiAlertRef.current = true;
      const alertMsg = route.isVegetable ? t('goToMandiAlert') : route.message;
      showToast(alertMsg, 'warning', 5500);
      createNotificationRecord({
        userId: profile.uid,
        recipientName: profile.name,
        recipientEmail: profile.email,
        recipientPhone: profile.phone,
        title: alertMsg,
        message: `${labelCrop(form.cropName, lang)} (${wKg} kg)\n${alertMsg}`,
        trackingCode: 'KD-MND-ROUTE',
        type: 'mandi_route_alert',
        stage: 3,
      });
    } else if (!route.goToMandi) {
      lastMandiAlertRef.current = false;
    }
  }, [route.goToMandi, route.isVegetable, route.message, form.cropName, wKg, lang, profile, showToast, t]);

  const mandiAnalysis = useMemo(
    () => analyzeMandis(mandis, profile?.location, checkForm.mandiId || null, checkForm.cropName),
    [mandis, profile?.location, checkForm.mandiId, checkForm.cropName]
  );
  const targetMandi = mandiAnalysis.selectedMandi || mandiAnalysis.nearestMandi;
  const targetStatus = targetMandi
    ? targetMandi.activeBuyersCount > targetMandi.activeSellersCount
      ? 'Undersupply'
      : targetMandi.activeSellersCount > targetMandi.activeBuyersCount
      ? 'Oversupply'
      : 'Balanced'
    : 'Balanced';

  const switchToMandiWithCrop = () => {
    setCheckForm((p) => ({
      ...p,
      cropName: form.cropName,
      category: form.category,
      quantityKg: String(wKg),
      mandiId: targetMandi?.id || p.mandiId,
    }));
    setCheckDone(true);
    setSubTab('mandi');
  };

  const handleSaveCrop = async (e) => {
    e.preventDefault();
    if (wKg <= 0 || pKg <= 0) {
      showToast('Enter weight and price.', 'warning');
      return;
    }

    // Automatically redirect Vegetables > 100 kg (or Grain > 500 kg) straight to Mandi!
    if (route.goToMandi) {
      const msg = route.isVegetable ? t('goToMandiAlert') : route.message;
      showToast(msg, 'warning', 5500);
      await createNotificationRecord({
        userId: profile.uid,
        recipientName: profile.name,
        recipientEmail: profile.email,
        recipientPhone: profile.phone,
        title: msg,
        message: `${labelCrop(form.cropName, lang)} (${wKg} kg)\n${msg}`,
        trackingCode: generateTrackingCode('KD-MND', 3),
        type: 'mandi_route_alert',
        stage: 3,
      });
      switchToMandiWithCrop();
      return;
    }

    setSaving(true);
    try {
      await createListing({
        farmerId: profile.uid,
        farmerName: profile.name || 'Farmer',
        farmerEmail: profile.email || '',
        farmerPhone: profile.phone || '',
        cropName: form.cropName,
        category: form.category,
        pricePerKg: pKg,
        availableKg: wKg,
        minOrderKg: 1,
        location: profile.location,
      });

      const code = generateTrackingCode('KD-LST', route.stage);
      const msg = `${labelCrop(form.cropName, lang)} · ${wKg} kg · ${formatINR(pKg)}/kg\nID: ${code}\nAccount: ${profile.email} | ${profile.phone}`;
      await createNotificationRecord({
        userId: profile.uid,
        recipientName: profile.name,
        recipientEmail: profile.email,
        recipientPhone: profile.phone,
        title: `${labelCrop(form.cropName, lang)} (${wKg} kg)`,
        message: msg,
        trackingCode: code,
        type: 'listing',
        stage: route.stage,
      });

      showToast(`Saved ${labelCrop(form.cropName, lang)}!`, 'success');
      onShowDispatch?.({
        title: t('trackingTitle'),
        trackingCode: code,
        recipientName: profile.name,
        recipientEmail: profile.email,
        recipientPhone: profile.phone,
        subject: `KisanDirect (${code})`,
        message: msg,
      });
    } catch (err) {
      showToast(err.message || 'Could not save.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleOrderStatus = async (order, nextStatus) => {
    try {
      await updateOrderStatus(order.id, nextStatus);
      const code = order.trackingCode || generateTrackingCode('KD-ORD', order.stage);
      const msg = `${labelCrop(order.cropName, lang)} (${order.quantityKg} kg)\nStatus: ${nextStatus}\nID: ${code}`;
      await createNotificationRecord({
        userId: order.consumerId,
        recipientName: order.consumerName,
        recipientEmail: order.consumerEmail || '',
        recipientPhone: order.consumerPhone || '',
        title: `${nextStatus}: ${labelCrop(order.cropName, lang)}`,
        message: msg,
        trackingCode: code,
        type: 'order_status',
        stage: order.stage,
      });
      showToast(nextStatus, 'success');
      onShowDispatch?.({
        title: `${t('sendAlert')} → ${order.consumerName}`,
        trackingCode: code,
        recipientName: order.consumerName,
        recipientEmail: order.consumerEmail || '',
        recipientPhone: order.consumerPhone || '',
        subject: `KisanDirect (${code})`,
        message: msg,
      });
    } catch (err) {
      showToast(err.message || 'Failed.', 'error');
    }
  };

  const BIG_TABS = [
    { id: 'crops', label: t('listCropTitle'), emoji: '🌱', count: myListings.length },
    { id: 'orders', label: t('ordersAll'), emoji: '📦', count: activeOrders.length },
    { id: 'mandi', label: t('mandiCheck'), emoji: '🏛️', count: mandis.length },
    { id: 'history', label: t('tabHistory'), emoji: '🕒', count: historyItems.length },
  ];

  return (
    <div className="space-y-5 max-w-4xl mx-auto">
      {/* 4 Giant, Ultra-Simple Home Buttons */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {BIG_TABS.map((tab) => {
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`min-h-[82px] rounded-2xl border-2 p-3 flex flex-col items-center justify-center gap-1 transition shadow-sm ${
                active
                  ? 'border-emerald-700 bg-emerald-700 text-white shadow-md scale-[1.01]'
                  : 'border-stone-200 bg-white text-stone-800 hover:border-emerald-300'
              }`}
            >
              <span className="text-2xl leading-none">{tab.emoji}</span>
              <span className="text-sm font-extrabold">{tab.label}</span>
              <span className={`text-[11px] font-bold ${active ? 'text-emerald-100' : 'text-stone-400'}`}>
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* 1. SUPER-SIMPLE 3-STEP ADD CROP SCREEN */}
      {subTab === 'crops' && (
        <div className="space-y-5">
          <form onSubmit={handleSaveCrop} className="card p-5 sm:p-6 space-y-6">
            {/* Step 1: Visual Crop Picker */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="w-7 h-7 rounded-full bg-emerald-700 text-white text-sm font-extrabold flex items-center justify-center">
                    1
                  </span>
                  <h2 className="text-lg font-extrabold text-stone-900">{t('cropName')}</h2>
                  <SpeakButton text={t('cropName')} />
                </div>
                <MicInputButton
                  title={t('voiceSpeakCrop')}
                  className="bg-emerald-50 border border-emerald-300 p-2.5 rounded-xl"
                  onTranscript={(spoken) => {
                    const p = parseCropDetailsFromSpeech(spoken);
                    const nextCrop = p.cropName || form.cropName;
                    const nextCat = p.category || form.category;
                    const nextWeight = p.weightKg || Number(form.availableKg || 0);
                    const nextPrice = !adminFixed && p.pricePerKg ? p.pricePerKg : pKg;
                    setForm((prev) => ({
                      ...prev,
                      cropName: nextCrop,
                      category: nextCat,
                      availableKg: p.weightKg ? String(p.weightKg) : prev.availableKg,
                      pricePerKg: !adminFixed && p.pricePerKg ? String(p.pricePerKg) : prev.pricePerKg,
                    }));
                    announceVoiceAnswer(buildRouteSummaryText(nextCrop, nextCat, nextWeight, nextPrice));
                  }}
                />
              </div>

              {voiceAnswer && (
                <div className="rounded-xl border-2 border-emerald-300 bg-emerald-50 px-3.5 py-2.5 text-xs font-extrabold text-emerald-950 flex items-center justify-between gap-2">
                  <span>🎤 {voiceAnswer}</span>
                  <SpeakButton text={voiceAnswer} />
                </div>
              )}

              <div className="grid grid-cols-4 gap-2">
                {QUICK_CROPS.map((qc) => {
                  const selected = form.cropName === qc.name;
                  return (
                    <button
                      key={qc.name}
                      type="button"
                      onClick={() => setForm((p) => ({ ...p, cropName: qc.name, category: qc.category }))}
                      className={`rounded-2xl border-2 p-2.5 flex flex-col items-center gap-1 transition ${
                        selected
                          ? 'border-emerald-600 bg-emerald-50 ring-2 ring-emerald-500/20'
                          : 'border-stone-200 bg-white hover:border-stone-300'
                      }`}
                    >
                      <span className="text-2xl sm:text-3xl leading-none">{qc.emoji}</span>
                      <span className="text-[11px] font-bold text-stone-800 text-center leading-tight line-clamp-1">
                        {labelCrop(qc.name, lang)}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <select
                  className="input-field py-2.5 text-sm font-bold"
                  value={COMMON_CROPS.includes(form.cropName) ? form.cropName : 'Tomatoes'}
                  onChange={(e) => setForm({ ...form, cropName: e.target.value })}
                >
                  {COMMON_CROPS.map((c) => <option key={c} value={c}>{labelCrop(c, lang)}</option>)}
                </select>
                <select
                  className="input-field py-2.5 text-sm font-bold"
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                >
                  {CATEGORY_OPTIONS.map((c) => <option key={c} value={c}>{labelCategory(c, lang)}</option>)}
                </select>
              </div>
            </div>

            {/* Step 2: Big Weight +/- & Price */}
            <div className="space-y-3 pt-4 border-t border-stone-100">
              <div className="flex items-center gap-2">
                <span className="w-7 h-7 rounded-full bg-emerald-700 text-white text-sm font-extrabold flex items-center justify-center">
                  2
                </span>
                <h2 className="text-lg font-extrabold text-stone-900">{t('stockKg')} &amp; {t('pricePerKg')}</h2>
                <SpeakButton text={`${t('stockKg')} ${wKg}`} />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="label-text mb-0">{t('stockKg')}</label>
                    <MicInputButton
                      title={`${t('voiceTapToSpeak')} (${t('stockKg')})`}
                      className="bg-emerald-50 border border-emerald-200 p-1 rounded-lg"
                      onTranscript={(spoken) => {
                        const p = parseCropDetailsFromSpeech(spoken);
                        const num = p.weightKg ?? p.pricePerKg;
                        if (num && num > 0) {
                          setForm((prev) => ({ ...prev, availableKg: String(num) }));
                          announceVoiceAnswer(buildRouteSummaryText(form.cropName, form.category, num, pKg));
                        } else {
                          announceVoiceAnswer(`Heard "${spoken}". Please say a number like 120 kg.`);
                        }
                      }}
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setForm((p) => ({ ...p, availableKg: String(Math.max(5, Number(p.availableKg) - 10)) }))}
                      className="h-12 w-12 rounded-xl border-2 border-stone-300 bg-white flex items-center justify-center text-stone-700 hover:bg-stone-100"
                    >
                      <Minus className="w-5 h-5" />
                    </button>
                    <input
                      type="number"
                      min="1"
                      className="input-field h-12 text-center text-2xl font-extrabold text-emerald-800"
                      value={form.availableKg}
                      onChange={(e) => setForm({ ...form, availableKg: e.target.value })}
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setForm((p) => ({ ...p, availableKg: String(Number(p.availableKg) + 10) }))}
                      className="h-12 w-12 rounded-xl border-2 border-emerald-600 bg-emerald-50 flex items-center justify-center text-emerald-800 hover:bg-emerald-100"
                    >
                      <Plus className="w-5 h-5" />
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {[20, 50, 100, 150, 500].map((v) => (
                      <button
                        key={v}
                        type="button"
                        onClick={() => setForm({ ...form, availableKg: String(v) })}
                        className={`rounded-xl px-3 py-1.5 text-xs font-extrabold border ${
                          wKg === v ? 'bg-emerald-700 border-emerald-700 text-white' : 'bg-stone-50 border-stone-200 text-stone-700'
                        }`}
                      >
                        {v} kg
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="label-text mb-0 flex items-center gap-1">
                      {t('pricePerKg')}
                      {adminFixed && <Lock className="w-3.5 h-3.5 text-purple-700" />}
                    </label>
                    {!adminFixed && (
                      <MicInputButton
                        title={`${t('voiceTapToSpeak')} (${t('pricePerKg')})`}
                        className="bg-emerald-50 border border-emerald-200 p-1 rounded-lg"
                        onTranscript={(spoken) => {
                          const p = parseCropDetailsFromSpeech(spoken);
                          const num = p.pricePerKg ?? p.weightKg;
                          if (num && num > 0) {
                            setForm((prev) => ({ ...prev, pricePerKg: String(num) }));
                            announceVoiceAnswer(buildRouteSummaryText(form.cropName, form.category, wKg, num));
                          } else {
                            announceVoiceAnswer(`Heard "${spoken}". Please say a price like 30 rupees.`);
                          }
                        }}
                      />
                    )}
                  </div>
                  <input
                    type="number"
                    min="1"
                    step="0.5"
                    readOnly={Boolean(adminFixed)}
                    className={`input-field h-12 text-center text-2xl font-extrabold ${
                      adminFixed ? 'bg-purple-50 border-purple-300 text-purple-900' : ''
                    }`}
                    value={adminFixed ? adminFixed.fixedPricePerKg : form.pricePerKg}
                    onChange={(e) => !adminFixed && setForm({ ...form, pricePerKg: e.target.value })}
                    required
                  />
                  {adminFixed && (
                    <p className="text-[11px] font-bold text-purple-800 text-center">
                      Fixed by Mandi Admin
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Step 3: One Crystal-Clear Route Verdict & Big Action Button */}
            <div className="space-y-3 pt-4 border-t border-stone-100">
              <div
                className={`rounded-2xl border-2 p-4 flex flex-wrap items-center justify-between gap-3 ${
                  route.goToMandi
                    ? 'border-rose-400 bg-rose-50 text-rose-950'
                    : route.stage === 1
                    ? 'border-emerald-400 bg-emerald-50 text-emerald-950'
                    : 'border-amber-400 bg-amber-50 text-amber-950'
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className="text-3xl">
                    {route.goToMandi ? '🏛️' : route.stage === 1 ? '🟢' : '🚚'}
                  </span>
                  <div>
                    <div className="text-base font-extrabold">
                      {route.goToMandi
                        ? route.isVegetable
                          ? t('goToMandiAlert')
                          : route.message
                        : route.label}
                    </div>
                    <div className="text-xs font-semibold opacity-80">
                      {wKg} kg · {formatINR(totalValue, 0)}
                    </div>
                  </div>
                </div>
                <SpeakButton
                  text={route.goToMandi ? (route.isVegetable ? t('goToMandiAlert') : route.message) : `${route.label} ${formatINR(totalValue, 0)}`}
                />
              </div>

              <button
                type="submit"
                disabled={saving}
                className={`w-full py-4 text-base font-extrabold rounded-2xl shadow-md inline-flex items-center justify-center gap-2 transition text-white ${
                  route.goToMandi
                    ? 'bg-rose-700 hover:bg-rose-800'
                    : 'bg-emerald-700 hover:bg-emerald-800'
                }`}
              >
                {route.goToMandi ? (
                  <>
                    <Building2 className="w-5 h-5" />
                    {t('mandiCheck')}
                    <ArrowRight className="w-5 h-5" />
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-5 h-5" />
                    {saving ? t('publishing') : t('publishCrop')}
                  </>
                )}
              </button>
            </div>
          </form>

          {/* Compact List of Farmer's Active Crops */}
          {myListings.length > 0 && (
            <div className="space-y-2.5">
              <h3 className="text-sm font-extrabold text-stone-700">
                {t('myListings')} ({myListings.length})
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {myListings.map((item) => (
                  <div key={item.id} className="card p-4 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-base font-extrabold truncate">
                          {labelCrop(item.cropName, lang)}
                        </span>
                        <StageBadge stage={item.stage || 1} compact />
                      </div>
                      <p className="text-xs font-bold text-emerald-800 mt-0.5">
                        {item.availableKg} kg · {formatINR(item.pricePerKg)}/kg
                      </p>
                    </div>
                    <div className="flex gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await updateListing(item.id, {
                              status: item.status === 'Active' ? 'Paused' : 'Active',
                              category: item.category,
                              cropName: item.cropName,
                            });
                          } catch (err) {
                            showToast(err.message || 'Failed.', 'error');
                          }
                        }}
                        className="btn-secondary px-2.5 py-1.5 text-xs"
                      >
                        {item.status === 'Active' ? 'Pause' : 'On'}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await deleteListing(item.id);
                          } catch (err) {
                            showToast(err.message || 'Failed.', 'error');
                          }
                        }}
                        className="btn-danger px-2.5 py-1.5 text-xs"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 2. SIMPLE COMBINED ORDERS SCREEN (Direct + Pooled) */}
      {subTab === 'orders' && (
        activeOrders.length === 0 ? (
          <EmptyState icon={Package} title={t('empty')} />
        ) : (
          <div className="space-y-4">
            {activeOrders.map((order) => {
              const batch = order.batchId ? batchMap[order.batchId] : null;
              const nextStatus = order.stage === 1 ? STAGE1_STATUS_FLOW[STAGE1_STATUS_FLOW.indexOf(order.status) + 1] : null;
              const net = Math.max(0, Number(order.cropTotal || 0) - Number(order.farmerTransportShare || 0));
              const showContact = order.stage === 1 && ['Accepted', 'Out for Delivery'].includes(order.status);

              return (
                <div key={order.id} className="card p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-base font-extrabold">
                          {labelCrop(order.cropName, lang)} · {order.quantityKg} kg
                        </h3>
                        <StageBadge stage={order.stage} compact />
                      </div>
                      <p className="text-xs text-stone-500">
                        {formatDistance(order.distanceKm)} · {formatINR(net, 0)}
                      </p>
                    </div>
                    <StatusBadge status={order.status} />
                  </div>

                  <OrderRouteMap
                    farmerLocation={order.farmerLocation || profile?.location}
                    consumerLocation={order.consumerLocation}
                    status={order.status}
                    distanceKm={order.distanceKm}
                    driverName={batch?.driverName || order.assignedDriverName || ''}
                  />

                  {showContact && (
                    <div className="rounded-xl bg-sky-50 border border-sky-200 p-2.5 text-xs text-sky-900 flex justify-between">
                      <span className="font-bold">{order.consumerName}</span>
                      <span className="flex items-center gap-1"><Phone className="w-3 h-3" /> {order.consumerPhone}</span>
                    </div>
                  )}

                  {order.stage === 1 && (
                    <div className="flex gap-2">
                      {order.status === 'Pending' && (
                        <button type="button" onClick={() => handleOrderStatus(order, 'Rejected')} className="btn-danger py-2.5 text-xs">
                          {t('decline')}
                        </button>
                      )}
                      {nextStatus && (
                        <button type="button" onClick={() => handleOrderStatus(order, nextStatus)} className="btn-primary flex-1 py-2.5 text-sm font-extrabold">
                          {t('markAs')} {nextStatus}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )
      )}

      {/* 3. FARMER'S SIMPLE MANDI CHECK */}
      {subTab === 'mandi' && (
        <div className="space-y-4">
          <div className="card p-5 space-y-4 border-indigo-200">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-extrabold text-stone-900 flex items-center gap-2">
                <Building2 className="w-5 h-5 text-indigo-700" />
                {t('mandiCheck')}
              </h2>
              <MicInputButton
                className="bg-indigo-50 border border-indigo-200 text-indigo-700 p-2.5 rounded-xl"
                onTranscript={(spoken) => {
                  const p = parseCropDetailsFromSpeech(spoken);
                  const nextCrop = p.cropName || checkForm.cropName;
                  const nextCat = p.category || checkForm.category;
                  const nextQty = p.weightKg ? String(p.weightKg) : checkForm.quantityKg;
                  setCheckForm((prev) => ({
                    ...prev,
                    cropName: nextCrop,
                    category: nextCat,
                    quantityKg: nextQty,
                  }));
                  setCheckDone(true);
                  const statusMsg = targetMandi
                    ? `${labelCrop(nextCrop, lang)} (${nextQty} kg) at ${targetMandi.name}: ${targetStatus}`
                    : `${labelCrop(nextCrop, lang)} (${nextQty} kg)`;
                  announceVoiceAnswer(statusMsg);
                }}
              />
            </div>

            {voiceAnswer && (
              <div className="rounded-xl border-2 border-indigo-200 bg-indigo-50 px-3.5 py-2.5 text-xs font-extrabold text-indigo-950 flex items-center justify-between gap-2">
                <span>🎤 {voiceAnswer}</span>
                <SpeakButton text={voiceAnswer} />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="label-text">{t('cropName')}</label>
                <select
                  className="input-field py-3 text-sm font-bold"
                  value={checkForm.cropName}
                  onChange={(e) => setCheckForm({ ...checkForm, cropName: e.target.value })}
                >
                  {COMMON_CROPS.map((c) => <option key={c} value={c}>{labelCrop(c, lang)}</option>)}
                </select>
              </div>
              <div>
                <label className="label-text">{t('category')}</label>
                <select
                  className="input-field py-3 text-sm font-bold"
                  value={checkForm.category}
                  onChange={(e) => setCheckForm({ ...checkForm, category: e.target.value })}
                >
                  {CATEGORY_OPTIONS.map((c) => <option key={c} value={c}>{labelCategory(c, lang)}</option>)}
                </select>
              </div>
              <div>
                <label className="label-text">{t('stockKg')}</label>
                <input
                  type="number"
                  min="1"
                  className="input-field py-3 text-sm font-extrabold"
                  placeholder="150"
                  value={checkForm.quantityKg}
                  onChange={(e) => setCheckForm({ ...checkForm, quantityKg: e.target.value })}
                />
              </div>
              <div>
                <label className="label-text">Government Mandi</label>
                <select
                  className="input-field py-3 text-sm font-bold"
                  value={checkForm.mandiId || targetMandi?.id || ''}
                  onChange={(e) => setCheckForm({ ...checkForm, mandiId: e.target.value })}
                >
                  {mandiAnalysis.enrichedMandis.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({labelTown(m.district, lang)})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <button type="button" onClick={() => setCheckDone(true)} className="btn-primary w-full bg-indigo-700 hover:bg-indigo-800 py-3.5 text-sm font-extrabold">
              {t('mandiCheck')}
            </button>
          </div>

          {checkDone && targetMandi && (
            <div className={`rounded-2xl border-2 p-5 space-y-3 ${targetStatus === 'Oversupply' ? 'border-rose-300 bg-rose-50' : targetStatus === 'Undersupply' ? 'border-emerald-300 bg-emerald-50' : 'border-sky-300 bg-sky-50'}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-lg font-extrabold">{targetMandi.name}</h3>
                  <p className="text-xs font-bold text-stone-700">
                    {t('buyers')}: {targetMandi.activeBuyersCount} · {t('sellers')}: {targetMandi.activeSellersCount} · {formatINR(targetMandi.avgModalPrice, 0)}/{t('quintals')}
                  </p>
                </div>
                <StatusBadge status={targetStatus} />
              </div>

              <button type="button" onClick={() => setSlotMandi(targetMandi)} className="btn-primary w-full py-3 text-sm font-extrabold">
                {t('bookSlot')}
              </button>

              {targetStatus === 'Oversupply' && mandiAnalysis.recommendations.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2">
                  {mandiAnalysis.recommendations.slice(0, 2).map((rec) => (
                    <button
                      key={rec.id}
                      type="button"
                      onClick={() => setSlotMandi(rec)}
                      className="rounded-xl border border-emerald-300 bg-white p-3 text-left flex items-center justify-between gap-2 hover:bg-emerald-50"
                    >
                      <div>
                        <div className="text-xs font-extrabold text-emerald-800 flex items-center gap-1">
                          <Sparkles className="w-3.5 h-3.5" /> {rec.name}
                        </div>
                        <div className="text-[11px] text-stone-500">{formatDistance(rec.distanceKm)} · {rec.demandRatio}x</div>
                      </div>
                      <ArrowRight className="w-4 h-4 text-emerald-700" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* 4. FARMER HISTORY */}
      {subTab === 'history' && (
        <ActivityHistoryPanel
          title={t('tabHistory')}
          items={historyItems}
          summaryCards={[
            { label: t('totalEarned'), value: formatINR(totalEarned, 0) },
            { label: t('ordersAll'), value: myOrders.length },
            { label: t('tabBookings'), value: myBookings.length },
          ]}
        />
      )}

      <Modal open={Boolean(slotMandi)} onClose={() => setSlotMandi(null)} title={slotMandi?.name || ''}>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              const qty = Number(checkForm.quantityKg || wKg || 150);
              const modalPrice = slotMandi.avgModalPrice || pricePerKgToQuintal(pKg);
              await createMandiBooking({
                mandiId: slotMandi.id,
                mandiName: slotMandi.name,
                mandiDistrict: slotMandi.district,
                farmerId: profile.uid,
                farmerName: profile.name || 'Farmer',
                farmerPhone: profile.phone || '',
                cropName: checkForm.cropName,
                quantityKg: qty,
                estimatedPricePerQuintal: modalPrice,
                slotDate,
              });
              const code = generateTrackingCode('KD-MND', 3);
              await createNotificationRecord({
                userId: profile.uid,
                recipientName: profile.name,
                recipientEmail: profile.email,
                recipientPhone: profile.phone,
                title: `Mandi Slot: ${slotMandi.name}`,
                message: `${labelCrop(checkForm.cropName, lang)} · ${qty} kg · ${slotDate}\nID: ${code}`,
                trackingCode: code,
                type: 'mandi_booking',
                stage: 3,
              });
              showToast(`Booked (${code})!`, 'success');
              setSlotMandi(null);
              setSubTab('history');
            } catch (err) {
              showToast(err.message || 'Failed.', 'error');
            }
          }}
          className="space-y-4"
        >
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-sm font-bold text-emerald-900">
            {labelCrop(checkForm.cropName, lang)} · {checkForm.quantityKg} kg ({kgToQuintals(checkForm.quantityKg)} {t('quintals')})
          </div>
          <input type="date" className="input-field py-3" value={slotDate} onChange={(e) => setSlotDate(e.target.value)} required />
          <button type="submit" className="btn-primary w-full py-3 text-base font-extrabold">{t('bookSlot')}</button>
        </form>
      </Modal>
    </div>
  );
}
