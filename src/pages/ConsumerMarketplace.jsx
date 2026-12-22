import React, { useEffect, useMemo, useState } from 'react';
import {
  ShoppingBasket,
  Search,
  MapPin,
  TrendingDown,
  Truck,
  Sprout,
  Phone,
  CheckCircle2,
  Package,
  AlertTriangle,
  Send,
  History,
} from 'lucide-react';
import {
  calculateDistanceKm,
  classifyOrderStage,
  formatDistance,
  isGrainCrop,
} from '../utils/distance.js';
import {
  calculateMiddlemanComparison,
  formatINR,
} from '../utils/pricing.js';
import { placeOrder } from '../services/orderService.js';
import { createNotificationRecord } from '../services/notificationService.js';
import { STAGE1_STATUS_FLOW } from '../constants/locations.js';
import { labelCrop, labelTown } from '../i18n/dropdownLabels.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useLanguage } from '../context/LanguageContext.jsx';
import { StageBadge } from '../components/common/StageBadge.jsx';
import { StatusBadge } from '../components/common/StatusBadge.jsx';
import { EmptyState } from '../components/common/EmptyState.jsx';
import { Modal } from '../components/common/Modal.jsx';
import { LocationPicker } from '../components/common/LocationPicker.jsx';
import { MicInputButton } from '../components/common/MicInputButton.jsx';
import { SpeakButton } from '../components/common/SpeakButton.jsx';
import { OrderRouteMap } from '../components/common/OrderRouteMap.jsx';
import { ActivityHistoryPanel } from '../components/common/ActivityHistoryPanel.jsx';
import { parseCropDetailsFromSpeech, matchCropFromSpeech } from '../utils/voiceParser.js';

export function ConsumerMarketplace({
  profile,
  listings = [],
  orders = [],
  batches = [],
  voiceSearchQuery = '',
  onConsumeVoiceSearch,
  activeSubTab = 'browse',
  onChangeSubTab,
  onShowDispatch,
}) {
  const { updateLocation } = useAuth();
  const { showToast } = useToast();
  const { lang, t } = useLanguage();

  const subTab = activeSubTab || 'browse';
  const setSubTab = (tab) => onChangeSubTab?.(tab);

  const [stageFilter, setStageFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('distance');
  const [showLocationModal, setShowLocationModal] = useState(false);
  const [tempLocation, setTempLocation] = useState(profile?.location);
  const [selectedListing, setSelectedListing] = useState(null);
  const [orderQty, setOrderQty] = useState('15');
  const [placing, setPlacing] = useState(false);

  useEffect(() => {
    if (!voiceSearchQuery) return;
    setSubTab('browse');
    setSearchQuery(voiceSearchQuery);
    onConsumeVoiceSearch?.();
  }, [voiceSearchQuery]);

  const batchMap = useMemo(() => {
    const map = {};
    for (const b of batches) map[b.id] = b;
    return map;
  }, [batches]);

  const enrichedListings = useMemo(() => {
    return listings
      .filter((l) => l.status === 'Active' && Number(l.availableKg) > 0)
      .map((l) => {
        const distanceKm = calculateDistanceKm(profile?.location, l.location) ?? 0;
        return {
          ...l,
          distanceKm,
          canStage1: distanceKm < 30,
          canStage2: distanceKm <= 100,
          comparison: calculateMiddlemanComparison(l.pricePerKg, 1),
        };
      })
      .filter((l) => {
        if (stageFilter === '1' && !l.canStage1) return false;
        if (stageFilter === '2' && !l.canStage2) return false;
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          return (
            l.cropName?.toLowerCase().includes(q) ||
            labelCrop(l.cropName, lang).toLowerCase().includes(q) ||
            l.farmerName?.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) =>
        sortBy === 'price' ? Number(a.pricePerKg) - Number(b.pricePerKg) : a.distanceKm - b.distanceKm
      );
  }, [listings, profile?.location, stageFilter, searchQuery, sortBy, lang]);

  const myOrders = useMemo(
    () => orders.filter((o) => o.consumerId === profile?.uid),
    [orders, profile?.uid]
  );

  const activeOrders = useMemo(
    () => myOrders.filter((o) => !['Delivered', 'Rejected', 'Cancelled', 'Completed'].includes(o.status)),
    [myOrders]
  );

  const historyItems = useMemo(
    () =>
      myOrders
        .filter((o) => ['Delivered', 'Rejected', 'Cancelled', 'Completed'].includes(o.status))
        .map((o) => ({
          id: o.id,
          cropName: o.cropName,
          subtitle: `${o.farmerName} · ${o.trackingCode || ''}`,
          weightLabel: `${o.quantityKg} kg`,
          amount: Number(o.cropTotal || 0) + Number(o.consumerTransportShare || 0),
          status: o.status,
          timestamp: o.updatedAt || o.createdAt,
          raw: o,
        })),
    [myOrders]
  );

  const totalSpent = historyItems
    .filter((h) => ['Delivered', 'Completed'].includes(h.status))
    .reduce((sum, h) => sum + Number(h.amount || 0), 0);

  const qtyNum = Math.max(0, Number(orderQty || 0));
  const selectedIsGrain = selectedListing
    ? isGrainCrop(selectedListing.category, selectedListing.cropName)
    : false;
  const selectedIsVegetable = selectedListing
    ? String(selectedListing.category).toLowerCase() === 'vegetables' ||
      ['tomato', 'onion', 'brinjal', 'okra', 'bhindi', 'potato', 'cabbage', 'chilli', 'chili'].some((k) =>
        String(selectedListing.cropName).toLowerCase().includes(k)
      )
    : false;
  const vegExceedsMandi = selectedIsVegetable && !selectedIsGrain && qtyNum > 100;
  const grainExceeds = selectedIsGrain && qtyNum > 500;
  const mustGoToMandi = vegExceedsMandi || grainExceeds;
  const modalStage = selectedListing
    ? mustGoToMandi
      ? 3
      : classifyOrderStage(selectedListing.distanceKm, qtyNum)
    : 1;
  const modalCropTotal = selectedListing ? qtyNum * Number(selectedListing.pricePerKg) : 0;

  const handlePlaceOrder = async (e) => {
    e.preventDefault();
    if (!selectedListing) return;
    if (mustGoToMandi) {
      const msg = vegExceedsMandi ? t('goToMandiAlert') : 'Grain > 500 kg — Go to the Mandi!';
      showToast(msg, 'warning', 5000);
      await createNotificationRecord({
        userId: profile.uid,
        recipientName: profile.name,
        recipientEmail: profile.email,
        recipientPhone: profile.phone,
        title: msg,
        message: `${labelCrop(selectedListing.cropName, lang)} (${qtyNum} kg)\n${msg}`,
        trackingCode: 'KD-MND-ROUTE',
        type: 'mandi_route_alert',
        stage: 3,
      });
      return;
    }
    if (qtyNum < Number(selectedListing.minOrderKg || 1) || qtyNum > Number(selectedListing.availableKg)) {
      showToast(`Min ${selectedListing.minOrderKg || 1} – Max ${selectedListing.availableKg} kg.`, 'warning');
      return;
    }
    setPlacing(true);
    try {
      const result = await placeOrder({
        listing: selectedListing,
        consumer: profile,
        quantityKg: qtyNum,
      });

      const msg = [
        `KisanDirect Order Confirmed`,
        `ID: ${result.trackingCode}`,
        `Crop: ${labelCrop(selectedListing.cropName, lang)} (${qtyNum} kg)`,
        `Total: ${formatINR(modalCropTotal)}`,
        result.assignedDriverName ? `Driver: ${result.assignedDriverName}` : null,
        `To: ${profile.email} | ${profile.phone}`,
      ].filter(Boolean).join('\n');

      // Exact per-account alert to Consumer's UID / Gmail / Phone
      await createNotificationRecord({
        userId: profile.uid,
        recipientName: profile.name,
        recipientEmail: profile.email,
        recipientPhone: profile.phone,
        title: `${labelCrop(selectedListing.cropName, lang)} (${qtyNum} kg)`,
        message: msg,
        trackingCode: result.trackingCode,
        type: 'order_confirmed',
        stage: result.stage,
      });

      // Exact per-account alert to Farmer's UID / Gmail / Phone
      await createNotificationRecord({
        userId: selectedListing.farmerId,
        recipientName: selectedListing.farmerName,
        recipientEmail: result.farmerEmail || '',
        recipientPhone: result.farmerPhone || '',
        title: `New Order: ${labelCrop(selectedListing.cropName, lang)}`,
        message: msg,
        trackingCode: result.trackingCode,
        type: 'new_order',
        stage: result.stage,
      });

      showToast(
        result.overflowedToNextDriver
          ? `Truck full → Next driver: ${result.assignedDriverName || 'Overflow'}`
          : `Order placed (${result.trackingCode})!`,
        result.overflowedToNextDriver ? 'warning' : 'success'
      );
      setSelectedListing(null);
      setSubTab('orders');
      onShowDispatch?.({
        title: t('trackingTitle'),
        trackingCode: result.trackingCode,
        recipientName: profile.name,
        recipientEmail: profile.email,
        recipientPhone: profile.phone,
        subject: `KisanDirect Order (${result.trackingCode})`,
        message: msg,
      });
    } catch (err) {
      showToast(err.message || 'Order failed.', 'error');
    } finally {
      setPlacing(false);
    }
  };

  const TABS = [
    { id: 'browse', label: t('browseCrops'), icon: ShoppingBasket, count: enrichedListings.length },
    { id: 'orders', label: t('myOrders'), icon: Package, count: activeOrders.length },
    { id: 'history', label: t('tabHistory'), icon: History, count: historyItems.length },
  ];

  return (
    <div className="space-y-5">
      {/* Big Simple Pictorial Tabs */}
      <div className="grid grid-cols-3 gap-2.5">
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
                  ? 'border-emerald-700 bg-emerald-700 text-white shadow-md'
                  : 'border-stone-200 bg-white text-stone-700 hover:border-emerald-300'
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

      {subTab === 'browse' && (
        <div className="space-y-4">
          <div className="card p-3.5 flex flex-col md:flex-row gap-2.5 items-stretch md:items-center">
            <div className="relative flex-1 flex items-center">
              <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                className="input-field py-2.5 pl-9 pr-10 text-sm"
                placeholder={t('searchPlaceholder')}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              <div className="absolute right-1.5">
                <MicInputButton
                  onTranscript={(spoken) => {
                    const matched = matchCropFromSpeech(spoken);
                    setSearchQuery(matched ? matched.cropName : spoken);
                  }}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { id: 'all', label: t('filterAll') },
                { id: '1', label: t('filterS1') },
                { id: '2', label: t('filterS2') },
              ].map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setStageFilter(c.id)}
                  className={`rounded-full px-3 py-2 text-xs font-bold border ${
                    stageFilter === c.id ? 'bg-emerald-700 border-emerald-700 text-white' : 'bg-stone-50 border-stone-200 text-stone-700'
                  }`}
                >
                  {c.label}
                </button>
              ))}
              <select className="input-field w-auto py-2 text-xs font-bold" value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
                <option value="distance">{t('sortNearest')}</option>
                <option value="price">{t('sortPrice')}</option>
              </select>
              <button
                type="button"
                onClick={() => {
                  setTempLocation(profile?.location);
                  setShowLocationModal(true);
                }}
                className="btn-secondary py-2 px-3 text-xs"
              >
                <MapPin className="w-3.5 h-3.5 text-emerald-700" />
                {labelTown(profile?.location?.town, lang) || t('change')}
              </button>
            </div>
          </div>

          {enrichedListings.length === 0 ? (
            <EmptyState icon={ShoppingBasket} title={t('empty')} />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {enrichedListings.map((item) => {
                const nameLoc = labelCrop(item.cropName, lang);
                return (
                  <div key={item.id} className="card p-4 flex flex-col justify-between gap-3">
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="text-lg font-extrabold text-stone-900">{nameLoc}</h3>
                          <p className="text-xs text-stone-500">
                            {item.farmerName} · {formatDistance(item.distanceKm)}
                          </p>
                        </div>
                        <SpeakButton text={`${nameLoc} ${item.pricePerKg}`} />
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {item.canStage1 && <StageBadge stage={1} compact />}
                        {item.canStage2 && <StageBadge stage={2} compact />}
                      </div>
                      <div className="rounded-xl bg-emerald-50 border border-emerald-100 p-3 flex items-center justify-between">
                        <span className="text-xl font-extrabold text-emerald-800">{formatINR(item.pricePerKg)}/kg</span>
                        <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2 py-1 text-xs font-bold text-white">
                          <TrendingDown className="w-3.5 h-3.5" />
                          {item.comparison.savingsPercent}%
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={!item.canStage2}
                      onClick={() => {
                        setSelectedListing(item);
                        setOrderQty(String(Math.min(Number(item.availableKg), 15)));
                      }}
                      className={item.canStage1 ? 'btn-primary w-full py-3 text-sm font-extrabold' : 'btn-amber w-full py-3 text-sm font-extrabold'}
                    >
                      {item.canStage1 ? <Sprout className="w-4 h-4" /> : <Truck className="w-4 h-4" />}
                      {item.canStage1 ? t('placeDirect') : t('joinPool')}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {subTab === 'orders' && (
        activeOrders.length === 0 ? (
          <EmptyState icon={Package} title={t('empty')} />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {activeOrders.map((order) => {
              const batch = order.batchId ? batchMap[order.batchId] : null;
              const statusIdx = STAGE1_STATUS_FLOW.indexOf(order.status);
              const showContact = order.stage === 1 && ['Accepted', 'Out for Delivery'].includes(order.status);
              const total = Number(order.cropTotal || 0) + Number(order.consumerTransportShare || 0);
              return (
                <div key={order.id} className="card p-4 space-y-3">
                  <div className="flex justify-between gap-2">
                    <div>
                      <h3 className="text-base font-extrabold">{labelCrop(order.cropName, lang)} · {order.quantityKg} kg</h3>
                      <p className="text-xs text-stone-500">{order.trackingCode || ''} · {formatDistance(order.distanceKm)}</p>
                    </div>
                    <StatusBadge status={order.status} />
                  </div>
                  {order.stage === 1 && (
                    <div className="grid grid-cols-4 gap-1">
                      {STAGE1_STATUS_FLOW.map((step, i) => (
                        <div key={step} className={`h-2 rounded-full ${statusIdx >= i ? 'bg-emerald-600' : 'bg-stone-200'}`} />
                      ))}
                    </div>
                  )}
                  {order.stage === 2 && batch && (
                    <div className="rounded-xl bg-amber-50 border border-amber-200 p-2.5 text-xs font-bold text-amber-900">
                      {batch.routeName} · {batch.totalPooledKg}/{batch.minThresholdKg} kg
                    </div>
                  )}
                  <OrderRouteMap
                    farmerLocation={order.farmerLocation}
                    consumerLocation={order.consumerLocation || profile?.location}
                    status={order.status}
                    distanceKm={order.distanceKm}
                    driverName={batch?.driverName || order.assignedDriverName || ''}
                  />
                  <div className="flex justify-between rounded-xl bg-stone-50 p-3 font-extrabold text-emerald-800">
                    <span>{t('total')}</span>
                    <span>{formatINR(total, 0)}</span>
                  </div>
                  {showContact && (
                    <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-2.5 text-xs text-emerald-900 flex justify-between">
                      <span className="font-bold flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5" /> {order.farmerName}</span>
                      <span className="flex items-center gap-1"><Phone className="w-3 h-3" /> {order.farmerPhone}</span>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      onShowDispatch?.({
                        title: t('trackingTitle'),
                        trackingCode: order.trackingCode || order.id,
                        recipientName: profile.name,
                        recipientEmail: profile.email,
                        recipientPhone: profile.phone,
                        subject: `KisanDirect Tracking (${order.trackingCode || ''})`,
                        message: `${labelCrop(order.cropName, lang)} · ${order.quantityKg} kg\nStatus: ${order.status}\nTotal: ${formatINR(total, 0)}`,
                      })
                    }
                    className="btn-secondary w-full py-2 text-xs"
                  >
                    <Send className="w-3.5 h-3.5" /> {t('sendAlert')}
                  </button>
                </div>
              );
            })}
          </div>
        )
      )}

      {subTab === 'history' && (
        <ActivityHistoryPanel
          title={t('tabHistory')}
          items={historyItems}
          summaryCards={[
            { label: t('totalSpent'), value: formatINR(totalSpent, 0) },
            { label: t('myOrders'), value: myOrders.length },
            { label: t('tabHistory'), value: historyItems.length },
          ]}
          onSendAlert={(item) =>
            onShowDispatch?.({
              title: t('trackingTitle'),
              trackingCode: item.raw?.trackingCode || item.id,
              recipientName: profile.name,
              recipientEmail: profile.email,
              recipientPhone: profile.phone,
              subject: `KisanDirect Receipt (${item.raw?.trackingCode || ''})`,
              message: `${labelCrop(item.cropName, lang)}\n${item.weightLabel}\n${item.status}\n${formatINR(item.amount, 0)}`,
            })
          }
        />
      )}

      <Modal open={Boolean(selectedListing)} onClose={() => setSelectedListing(null)} title={selectedListing ? labelCrop(selectedListing.cropName, lang) : ''}>
        {selectedListing && (
          <form onSubmit={handlePlaceOrder} className="space-y-4">
            <div className="relative flex items-center">
              <input
                type="number"
                min={selectedListing.minOrderKg || 1}
                max={selectedListing.availableKg}
                className="input-field py-3 text-xl font-extrabold pr-12"
                value={orderQty}
                onChange={(e) => setOrderQty(e.target.value)}
                required
              />
              <div className="absolute right-2">
                <MicInputButton
                  onTranscript={(spoken) => {
                    const p = parseCropDetailsFromSpeech(spoken);
                    if (p.weightKg) setOrderQty(String(p.weightKg));
                  }}
                />
              </div>
            </div>

            {mustGoToMandi && (
              <div className="rounded-xl border-2 border-rose-300 bg-rose-50 p-3 text-xs font-extrabold text-rose-900 flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 shrink-0 text-rose-700" />
                {vegExceedsMandi ? t('goToMandiAlert') : 'Grain > 500 kg — Go to the Mandi!'}
              </div>
            )}

            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 flex justify-between font-extrabold text-emerald-900">
              <span>{t('total')} ({t(`stage${modalStage}Short`)})</span>
              <span>{formatINR(modalCropTotal, 0)}</span>
            </div>

            <button type="submit" disabled={placing} className={`${mustGoToMandi ? 'btn-danger' : 'btn-primary'} w-full py-3.5 text-base font-extrabold`}>
              {placing ? '...' : mustGoToMandi ? t('mandiCheck') : t('confirmOrder')}
            </button>
          </form>
        )}
      </Modal>

      <Modal open={showLocationModal} onClose={() => setShowLocationModal(false)} title={t('locationLabel')}>
        <div className="space-y-4">
          <LocationPicker value={tempLocation} onChange={setTempLocation} />
          <button
            type="button"
            onClick={async () => {
              await updateLocation(tempLocation);
              showToast('Updated!', 'success');
              setShowLocationModal(false);
            }}
            className="btn-primary w-full py-3"
          >
            {t('saveUpdates')}
          </button>
        </div>
      </Modal>
    </div>
  );
}
