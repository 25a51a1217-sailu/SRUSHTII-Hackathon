import React, { useMemo, useState } from 'react';
import {
  Truck,
  Calculator,
  MapPin,
  CheckCircle2,
  Lock,
  Play,
  FileCheck2,
  History,
  Users,
} from 'lucide-react';
import { calculateBatchCostSplit, formatINR } from '../utils/pricing.js';
import {
  claimBatch,
  updateBatchStatus,
  updateBatchThreshold,
  updateBatchTripCostAndSplit,
} from '../services/batchService.js';
import { DEFAULT_BATCH_THRESHOLD_KG, DEFAULT_FARMER_SPLIT_PCT } from '../constants/locations.js';
import { labelCrop, labelTown } from '../i18n/dropdownLabels.js';
import { useToast } from '../context/ToastContext.jsx';
import { useLanguage } from '../context/LanguageContext.jsx';
import { StatusBadge } from '../components/common/StatusBadge.jsx';
import { EmptyState } from '../components/common/EmptyState.jsx';
import { MicInputButton } from '../components/common/MicInputButton.jsx';
import { SpeakButton } from '../components/common/SpeakButton.jsx';
import { ActivityHistoryPanel } from '../components/common/ActivityHistoryPanel.jsx';
import { parseCropDetailsFromSpeech } from '../utils/voiceParser.js';

export function DriverDashboard({
  profile,
  batches = [],
  orders = [],
  drivers = [],
  activeSubTab = 'trips',
  onChangeSubTab,
  onShowDispatch,
}) {
  const { showToast } = useToast();
  const { lang, t } = useLanguage();

  const subTab = activeSubTab || 'trips';
  const setSubTab = (tab) => onChangeSubTab?.(tab);

  const [costDrafts, setCostDrafts] = useState({});
  const [splitDrafts, setSplitDrafts] = useState({});
  const [thresholdDrafts, setThresholdDrafts] = useState({});
  const [busyBatchId, setBusyBatchId] = useState(null);

  const ordersByBatch = useMemo(() => {
    const map = {};
    for (const o of orders) {
      if (o.stage !== 2 || !o.batchId) continue;
      if (!map[o.batchId]) map[o.batchId] = [];
      map[o.batchId].push(o);
    }
    return map;
  }, [orders]);

  const activeBatches = useMemo(
    () => batches.filter((b) => b.status !== 'Completed'),
    [batches]
  );

  const completedMine = useMemo(
    () =>
      batches.filter(
        (b) => b.status === 'Completed' && (!b.driverId || b.driverId === profile?.uid)
      ),
    [batches, profile?.uid]
  );

  const historyItems = useMemo(
    () =>
      completedMine.map((b) => ({
        id: b.id,
        title: b.routeName,
        subtitle: `${b.orderIds?.length || 0} orders · ${labelTown(b.localityTown, lang) || ''}`,
        weightLabel: `${b.totalPooledKg || 0} kg`,
        amount: Number(b.totalTripCost || 0),
        status: b.status,
        timestamp: b.updatedAt || b.createdAt,
        raw: b,
      })),
    [completedMine, lang]
  );

  const totalEarned = completedMine.reduce((s, b) => s + Number(b.totalTripCost || 0), 0);
  const totalKg = completedMine.reduce((s, b) => s + Number(b.totalPooledKg || 0), 0);

  const localityQueues = useMemo(() => {
    const byTown = {};
    for (const d of drivers) {
      const town = d.location?.town || 'General';
      if (!byTown[town]) byTown[town] = [];
      const activeBatch = batches.find(
        (b) => b.driverId === d.uid && (b.status === 'Pooling' || b.status === 'Ready for Dispatch')
      );
      const cap = Number(d.truckCapacityKg || 100);
      const load = Number(activeBatch?.totalPooledKg || 0);
      byTown[town].push({
        uid: d.uid,
        name: d.name,
        capacityKg: cap,
        currentLoadKg: load,
        isFull: load >= cap,
        orderCount: activeBatch?.orderIds?.length || 0,
      });
    }
    return Object.entries(byTown).sort((a, b) => a[0].localeCompare(b[0]));
  }, [drivers, batches]);

  const getDraftCost = (b) => (costDrafts[b.id] !== undefined ? costDrafts[b.id] : String(b.totalTripCost ?? 0));
  const getDraftSplit = (b) => (splitDrafts[b.id] !== undefined ? splitDrafts[b.id] : Number(b.farmerSplitPct ?? DEFAULT_FARMER_SPLIT_PCT));
  const getDraftThreshold = (b) => (thresholdDrafts[b.id] !== undefined ? thresholdDrafts[b.id] : String(b.minThresholdKg ?? DEFAULT_BATCH_THRESHOLD_KG));

  const TABS = [
    { id: 'trips', label: t('activeTrips'), icon: Truck, count: activeBatches.length },
    { id: 'queue', label: t('truckQueue'), icon: Users, count: localityQueues.length },
    { id: 'history', label: t('tabHistory'), icon: History, count: historyItems.length },
  ];

  return (
    <div className="space-y-5">
      {/* Licence Badge (Prototype) */}
      {profile?.licence?.fileName && (
        <div className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-900">
          <FileCheck2 className="w-4 h-4 text-emerald-700" />
          {t('licenceBadge')}: {profile.licence.fileName}
        </div>
      )}

      {/* Big Clear Pictorial Tabs */}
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
                  ? 'border-amber-600 bg-amber-600 text-white shadow-md'
                  : 'border-stone-200 bg-white text-stone-700 hover:border-amber-300'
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

      {subTab === 'trips' && (
        activeBatches.length === 0 ? (
          <EmptyState icon={Truck} title={t('empty')} />
        ) : (
          <div className="space-y-4">
            {activeBatches.map((batch) => {
              const batchOrders = ordersByBatch[batch.id] || [];
              const pooledKg = Number(batch.totalPooledKg || 0);
              const minThreshold = Number(batch.minThresholdKg || DEFAULT_BATCH_THRESHOLD_KG);
              const progressPct = Math.min(100, Math.round((pooledKg / Math.max(minThreshold, 1)) * 100));
              const thresholdMet = pooledKg >= minThreshold;
              const draftCost = Number(getDraftCost(batch) || 0);
              const draftSplit = Number(getDraftSplit(batch));
              const perKgPreview = pooledKg > 0 ? draftCost / pooledKg : 0;
              const busy = busyBatchId === batch.id;

              return (
                <div key={batch.id} className="card overflow-hidden">
                  <div className="border-b border-stone-100 bg-stone-50 px-4 py-3.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-base font-extrabold text-stone-900">{batch.routeName}</h2>
                      <StatusBadge status={batch.status} />
                      <SpeakButton text={`${batch.routeName} ${pooledKg} kg`} />
                    </div>

                    <div className="flex gap-2">
                      {!batch.driverId && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={async () => {
                            setBusyBatchId(batch.id);
                            try {
                              await claimBatch(batch, profile);
                              showToast('Claimed!', 'success');
                            } catch (err) {
                              showToast(err.message || 'Failed.', 'error');
                            } finally {
                              setBusyBatchId(null);
                            }
                          }}
                          className="btn-secondary py-2 text-xs"
                        >
                          {t('claimBatch')}
                        </button>
                      )}
                      {(batch.status === 'Pooling' || batch.status === 'Ready for Dispatch') && (
                        <button
                          type="button"
                          disabled={busy || !thresholdMet}
                          onClick={async () => {
                            setBusyBatchId(batch.id);
                            try {
                              await updateBatchStatus(batch, 'In Transit', profile);
                              showToast('Started!', 'success');
                            } catch (err) {
                              showToast(err.message || 'Failed.', 'error');
                            } finally {
                              setBusyBatchId(null);
                            }
                          }}
                          className="btn-primary py-2 text-xs"
                        >
                          {thresholdMet ? <Play className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                          {thresholdMet ? t('startTrip') : `${pooledKg}/${minThreshold} kg`}
                        </button>
                      )}
                      {batch.status === 'In Transit' && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={async () => {
                            setBusyBatchId(batch.id);
                            try {
                              await updateBatchStatus(batch, 'Completed', profile);
                              showToast('Completed!', 'success');
                              setSubTab('history');
                            } catch (err) {
                              showToast(err.message || 'Failed.', 'error');
                            } finally {
                              setBusyBatchId(null);
                            }
                          }}
                          className="btn-primary py-2 text-xs"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> {t('markDone')}
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="p-4 space-y-4">
                    <div className="space-y-1.5">
                      <div className="flex justify-between text-xs font-extrabold">
                        <span>{pooledKg} / {minThreshold} kg ({progressPct}%)</span>
                      </div>
                      <div className="h-3 rounded-full bg-stone-200 overflow-hidden">
                        <div className={`h-full rounded-full ${thresholdMet ? 'bg-emerald-600' : 'bg-amber-500'}`} style={{ width: `${progressPct}%` }} />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                      <div className="lg:col-span-5 rounded-xl bg-earth-50 border border-stone-200 p-3.5 space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-extrabold flex items-center gap-1.5 text-stone-900">
                            <Calculator className="w-4 h-4 text-emerald-700" />
                            Trip Cost &amp; Per-Kg Split Calculator
                          </span>
                          <MicInputButton
                            className="bg-white border border-emerald-200 p-1.5 rounded-lg"
                            onTranscript={(spoken) => {
                              const parsed = parseCropDetailsFromSpeech(spoken);
                              const num = parsed.pricePerKg ?? parsed.weightKg;
                              if (num !== null && !Number.isNaN(num)) {
                                setCostDrafts((prev) => ({ ...prev, [batch.id]: String(num) }));
                              }
                            }}
                          />
                        </div>

                        {/* Formula Display */}
                        <div className="rounded-lg bg-amber-50 border border-amber-200 px-2.5 py-2 text-[11px] font-mono text-amber-950">
                          <div>
                            perKgCost = <strong>{formatINR(draftCost, 0)}</strong> ÷ <strong>{pooledKg} kg</strong> = <strong>{formatINR(perKgPreview)}/kg</strong>
                          </div>
                          <div className="text-[10px] text-amber-800 mt-0.5 font-sans">
                            orderCost = orderWeightKg × perKgCost
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2.5">
                          <div>
                            <label className="label-text text-[10px]">{t('totalTripCost')}</label>
                            <input
                              type="number"
                              min="0"
                              step="50"
                              placeholder="e.g. 1200"
                              className="input-field py-2 text-base font-extrabold"
                              value={getDraftCost(batch)}
                              onChange={(e) => setCostDrafts({ ...costDrafts, [batch.id]: e.target.value })}
                            />
                          </div>
                          <div>
                            <label className="label-text text-[10px]">{t('minThreshold')}</label>
                            <div className="flex gap-1">
                              <input
                                type="number"
                                min="10"
                                step="10"
                                placeholder="200"
                                className="input-field py-2 text-sm font-bold"
                                value={getDraftThreshold(batch)}
                                onChange={(e) => setThresholdDrafts({ ...thresholdDrafts, [batch.id]: e.target.value })}
                              />
                              <button
                                type="button"
                                onClick={async () => {
                                  try {
                                    await updateBatchThreshold(batch, Number(getDraftThreshold(batch)));
                                    showToast('Saved!', 'success');
                                  } catch (err) {
                                    showToast(err.message || 'Failed.', 'error');
                                  }
                                }}
                                className="btn-secondary px-2.5 py-1 text-[11px]"
                              >
                                Set
                              </button>
                            </div>
                          </div>
                        </div>

                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-[11px] font-bold text-stone-700">
                            <span>{t('splitRatio')}</span>
                            <span>
                              {t('role_farmer')} {draftSplit}% / {t('role_consumer')} {100 - draftSplit}%
                            </span>
                          </div>
                          <input
                            type="range"
                            min="0"
                            max="100"
                            step="5"
                            value={draftSplit}
                            onChange={(e) => setSplitDrafts({ ...splitDrafts, [batch.id]: Number(e.target.value) })}
                            className="w-full accent-emerald-700"
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-2 rounded-xl bg-white border border-stone-200 p-2.5 text-center">
                          <div>
                            <span className="text-[10px] font-semibold text-stone-500 block">{t('perKgRate')}</span>
                            <span className="text-base font-extrabold text-amber-800">{formatINR(perKgPreview)}/kg</span>
                          </div>
                          <div>
                            <span className="text-[10px] font-semibold text-stone-500 block">{t('earnings')}</span>
                            <span className="text-base font-extrabold text-emerald-800">{formatINR(draftCost, 0)}</span>
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={busy}
                          onClick={async () => {
                            setBusyBatchId(batch.id);
                            try {
                              await updateBatchTripCostAndSplit({
                                batch,
                                totalTripCost: draftCost,
                                farmerSplitPct: draftSplit,
                              });
                              showToast('Updated!', 'success');
                            } catch (err) {
                              showToast(err.message || 'Failed.', 'error');
                            } finally {
                              setBusyBatchId(null);
                            }
                          }}
                          className="btn-amber w-full py-2.5 text-xs font-extrabold"
                        >
                          {t('saveSplit')}
                        </button>
                      </div>

                      <div className="lg:col-span-7 overflow-x-auto rounded-xl border border-stone-200">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-stone-50 text-[10px] uppercase text-stone-500 border-b border-stone-200">
                            <tr>
                              <th className="px-3 py-2">{t('cropName')}</th>
                              <th className="px-3 py-2 text-right">Weight</th>
                              <th className="px-3 py-2 text-right">Crop ₹</th>
                              <th className="px-3 py-2 text-right">{t('role_farmer')} −</th>
                              <th className="px-3 py-2 text-right">{t('role_consumer')} +</th>
                              <th className="px-3 py-2 text-right">Net / Total</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-stone-100">
                            {batchOrders.map((o) => {
                              const s = calculateBatchCostSplit({
                                totalTripCost: draftCost,
                                totalPooledKg: pooledKg,
                                orderWeightKg: o.quantityKg,
                                cropTotal: o.cropTotal,
                                farmerSplitPct: draftSplit,
                              });
                              return (
                                <tr key={o.id} className="hover:bg-stone-50/60">
                                  <td className="px-3 py-2.5">
                                    <div className="font-bold text-stone-900">{labelCrop(o.cropName, lang)}</div>
                                    <div className="text-[10px] text-stone-500 flex items-center gap-1">
                                      <MapPin className="w-2.5 h-2.5 text-emerald-600 shrink-0" />
                                      <span className="truncate max-w-[150px]">
                                        {labelTown(o.farmerLocation?.town, lang) || o.farmerName} → {labelTown(o.consumerLocation?.town, lang) || o.consumerName}
                                      </span>
                                    </div>
                                  </td>
                                  <td className="px-3 py-2.5 text-right font-semibold whitespace-nowrap">{o.quantityKg} kg</td>
                                  <td className="px-3 py-2.5 text-right whitespace-nowrap">{formatINR(o.cropTotal, 0)}</td>
                                  <td className="px-3 py-2.5 text-right font-semibold text-rose-700 whitespace-nowrap">−{formatINR(s.farmerTransportShare)}</td>
                                  <td className="px-3 py-2.5 text-right font-semibold text-amber-700 whitespace-nowrap">+{formatINR(s.consumerTransportShare)}</td>
                                  <td className="px-3 py-2.5 text-right whitespace-nowrap">
                                    <div className="font-bold text-emerald-800">F: {formatINR(s.farmerNetPayout, 0)}</div>
                                    <div className="text-[10px] text-sky-800 font-semibold">C: {formatINR(s.consumerTotal, 0)}</div>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )
      )}

      {subTab === 'queue' && (
        localityQueues.length === 0 ? (
          <EmptyState icon={Users} title={t('empty')} />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {localityQueues.map(([town, queue]) => (
              <div key={town} className="card p-4 space-y-2.5">
                <div className="flex items-center justify-between text-sm font-extrabold text-stone-900">
                  <span className="flex items-center gap-1.5">
                    <MapPin className="w-4 h-4 text-emerald-700" />
                    {labelTown(town, lang)}
                  </span>
                  <span className="text-xs text-stone-500">{queue.length}</span>
                </div>
                {queue.map((drv, idx) => {
                  const pct = Math.min(100, Math.round((drv.currentLoadKg / Math.max(drv.capacityKg, 1)) * 100));
                  return (
                    <div key={drv.uid} className="rounded-xl bg-stone-50 border border-stone-200 p-2.5 space-y-1 text-xs">
                      <div className="flex justify-between font-bold">
                        <span className="truncate">#{idx + 1} {drv.name}</span>
                        <span className={drv.isFull ? 'text-rose-700' : 'text-emerald-700'}>
                          {drv.currentLoadKg}/{drv.capacityKg} kg
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-stone-200 overflow-hidden">
                        <div className={`h-full rounded-full ${drv.isFull ? 'bg-rose-500' : 'bg-emerald-600'}`} style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        )
      )}

      {subTab === 'history' && (
        <ActivityHistoryPanel
          title={t('tabHistory')}
          items={historyItems}
          summaryCards={[
            { label: t('totalEarned'), value: formatINR(totalEarned, 0) },
            { label: t('totalDelivered'), value: `${totalKg} kg` },
            { label: t('tabHistory'), value: completedMine.length },
          ]}
          onSendAlert={(item) =>
            onShowDispatch?.({
              title: t('trackingTitle'),
              trackingCode: item.id,
              recipientName: profile.name,
              recipientEmail: profile.email,
              recipientPhone: profile.phone,
              subject: `KisanDirect Trip Summary: ${item.title}`,
              message: `${item.title}\n${item.weightLabel}\n${formatINR(item.amount, 0)}`,
            })
          }
        />
      )}
    </div>
  );
}
