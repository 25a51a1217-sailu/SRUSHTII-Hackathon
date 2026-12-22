import {
  collection,
  addDoc,
  doc,
  updateDoc,
  onSnapshot,
  writeBatch,
  query,
  where,
  getDocs,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '../firebase.js';
import { calculateBatchCostSplit } from '../utils/pricing.js';
import {
  DEFAULT_BATCH_THRESHOLD_KG,
  DEFAULT_FARMER_SPLIT_PCT,
} from '../constants/locations.js';
import { sortByCreatedDesc } from './firestoreUtils.js';

const BATCHES_COLLECTION = 'transport_batches';
const ORDERS_COLLECTION = 'orders';

export async function createTransportBatch(data) {
  const ref = await addDoc(collection(db, BATCHES_COLLECTION), {
    routeName: data.routeName,
    corridorKey: data.corridorKey || data.routeName.toLowerCase().replace(/\s+/g, '-'),
    driverId: data.driverId || null,
    driverName: data.driverName || '',
    driverPhone: data.driverPhone || '',
    minThresholdKg: Number(data.minThresholdKg || DEFAULT_BATCH_THRESHOLD_KG),
    totalPooledKg: Number(data.totalPooledKg || 0),
    totalTripCost: Number(data.totalTripCost || 0),
    perKgCost: 0,
    farmerSplitPct: Number(data.farmerSplitPct ?? DEFAULT_FARMER_SPLIT_PCT),
    orderIds: [],
    stops: [],
    status: 'Pooling',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return ref.id;
}

export async function updateBatchThreshold(batch, newThresholdKg) {
  const threshold = Math.max(10, Number(newThresholdKg || DEFAULT_BATCH_THRESHOLD_KG));
  const pooled = Number(batch.totalPooledKg || 0);
  let nextStatus = batch.status;

  if (batch.status === 'Pooling' && pooled >= threshold) {
    nextStatus = 'Ready for Dispatch';
  } else if (batch.status === 'Ready for Dispatch' && pooled < threshold) {
    nextStatus = 'Pooling';
  }

  await updateDoc(doc(db, BATCHES_COLLECTION, batch.id), {
    minThresholdKg: threshold,
    status: nextStatus,
    updatedAt: serverTimestamp(),
  });
}

export async function claimBatch(batch, driver) {
  await updateDoc(doc(db, BATCHES_COLLECTION, batch.id), {
    driverId: driver.uid,
    driverName: driver.name || 'Local Driver',
    driverPhone: driver.phone || '',
    updatedAt: serverTimestamp(),
  });
}

/**
 * Dynamically calculate and persist per-kg transport cost split across ALL orders in a batch.
 */
export async function updateBatchTripCostAndSplit({
  batch,
  totalTripCost,
  farmerSplitPct = DEFAULT_FARMER_SPLIT_PCT,
}) {
  const tripCost = Math.max(0, Number(totalTripCost || 0));
  const splitPct = Math.min(100, Math.max(0, Number(farmerSplitPct ?? 50)));

  const q = query(
    collection(db, ORDERS_COLLECTION),
    where('batchId', '==', batch.id)
  );
  const orderSnap = await getDocs(q);
  const batchOrders = orderSnap.docs.map((d) => ({ id: d.id, ...d.data() }));

  const recomputedTotalKg =
    batchOrders.length > 0
      ? batchOrders.reduce((sum, o) => sum + Number(o.quantityKg || 0), 0)
      : Number(batch.totalPooledKg || 0);

  const perKgCost =
    recomputedTotalKg > 0
      ? Math.round((tripCost / recomputedTotalKg) * 100) / 100
      : 0;

  const wb = writeBatch(db);
  const batchRef = doc(db, BATCHES_COLLECTION, batch.id);
  wb.update(batchRef, {
    totalTripCost: tripCost,
    totalPooledKg: Math.round(recomputedTotalKg * 100) / 100,
    perKgCost,
    farmerSplitPct: splitPct,
    updatedAt: serverTimestamp(),
  });

  for (const order of batchOrders) {
    const split = calculateBatchCostSplit({
      totalTripCost: tripCost,
      totalPooledKg: recomputedTotalKg,
      orderWeightKg: order.quantityKg,
      cropTotal: order.cropTotal,
      farmerSplitPct: splitPct,
    });
    wb.update(doc(db, ORDERS_COLLECTION, order.id), {
      perKgTransportCost: split.perKgTransportCost,
      farmerTransportShare: split.farmerTransportShare,
      consumerTransportShare: split.consumerTransportShare,
      farmerSplitPct: split.farmerSplitPct,
      updatedAt: serverTimestamp(),
    });
  }

  await wb.commit();
  return { perKgCost, totalPooledKg: recomputedTotalKg, updatedOrders: batchOrders.length };
}

/**
 * Update batch lifecycle status ('Pooling' → 'Ready for Dispatch' → 'In Transit' → 'Completed').
 * Enforces minimum dispatch threshold before transitioning to 'In Transit'.
 */
export async function updateBatchStatus(batch, newStatus, driver = null) {
  const pooled = Number(batch.totalPooledKg || 0);
  const minThreshold = Number(batch.minThresholdKg || DEFAULT_BATCH_THRESHOLD_KG);

  if (newStatus === 'In Transit' && pooled < minThreshold) {
    throw new Error(
      `Cannot start trip yet: ${pooled} kg / ${minThreshold} kg minimum threshold required.`
    );
  }

  const wb = writeBatch(db);
  const batchUpdate = {
    status: newStatus,
    updatedAt: serverTimestamp(),
  };

  if (driver && !batch.driverId) {
    batchUpdate.driverId = driver.uid;
    batchUpdate.driverName = driver.name || 'Local Driver';
    batchUpdate.driverPhone = driver.phone || '';
  }

  wb.update(doc(db, BATCHES_COLLECTION, batch.id), batchUpdate);

  // Sync status to all pooled orders inside this batch
  const orderStatusMap = {
    Pooling: 'Pooling',
    'Ready for Dispatch': 'Ready for Dispatch',
    'In Transit': 'In Transit',
    Completed: 'Delivered',
  };
  const targetOrderStatus = orderStatusMap[newStatus];
  if (targetOrderStatus) {
    const q = query(
      collection(db, ORDERS_COLLECTION),
      where('batchId', '==', batch.id)
    );
    const snap = await getDocs(q);
    for (const d of snap.docs) {
      wb.update(doc(db, ORDERS_COLLECTION, d.id), {
        status: targetOrderStatus,
        updatedAt: serverTimestamp(),
      });
    }
  }

  await wb.commit();
}

export function subscribeToTransportBatches(callback, onError) {
  if (!db) return () => {};
  return onSnapshot(
    collection(db, BATCHES_COLLECTION),
    (snapshot) => {
      const items = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
      callback(sortByCreatedDesc(items));
    },
    (err) => {
      console.error('Error subscribing to transport batches:', err);
      onError?.(err);
    }
  );
}
