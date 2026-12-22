import {
  collection,
  addDoc,
  doc,
  getDoc,
  getDocs,
  updateDoc,
  onSnapshot,
  query,
  where,
  arrayUnion,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '../firebase.js';
import {
  classifyOrderStage,
  calculateDistanceKm,
  getCorridorInfo,
  isGrainCrop,
  findNearestTownName,
} from '../utils/distance.js';
import { calculateBatchCostSplit } from '../utils/pricing.js';
import {
  DEFAULT_BATCH_THRESHOLD_KG,
  DEFAULT_FARMER_SPLIT_PCT,
} from '../constants/locations.js';
import { sortByCreatedDesc, toJsDate } from './firestoreUtils.js';

const ORDERS_COLLECTION = 'orders';
const LISTINGS_COLLECTION = 'listings';
const BATCHES_COLLECTION = 'transport_batches';
const USERS_COLLECTION = 'users';

export const LOCAL_VEG_TRUCK_LIMIT_KG = 100;

/**
 * Resolve all drivers registered in the same locality (e.g., Srikakulam),
 * sorted deterministically by registration order.
 */
async function getDriversInLocality(localityTown) {
  const q = query(collection(db, USERS_COLLECTION), where('role', '==', 'driver'));
  const snap = await getDocs(q);
  const target = String(localityTown || '').trim().toLowerCase();

  const drivers = snap.docs
    .map((d) => ({ uid: d.id, ...d.data() }))
    .filter((u) => {
      const driverTown = String(
        u.location?.town || u.location?.address || ''
      ).toLowerCase();
      return target && driverTown.includes(target);
    });

  drivers.sort((a, b) => {
    const tA = toJsDate(a.createdAt)?.getTime() ?? 0;
    const tB = toJsDate(b.createdAt)?.getTime() ?? 0;
    if (tA !== tB) return tA - tB;
    return (a.name || '').localeCompare(b.name || '');
  });

  return drivers;
}

/**
 * Place an order with:
 * - Grain > 500 kg guard ("Go to Mandi")
 * - Grain 101–500 kg → Vehicle Transportation
 * - Non-grain > 100 kg → Transport Facility
 * - Locality-based pooling for <= 100 kg orders:
 *    Assigns multiple consumer orders (different crops) to the SAME local driver's
 *    truck in that locality (e.g. Srikakulam) until the truck limit (default 100 kg)
 *    is hit, then automatically overflows to the very next registered driver in the
 *    same locality!
 */
export async function placeOrder({ listing, consumer, quantityKg }) {
  const qty = Number(quantityKg);
  if (Number.isNaN(qty) || qty <= 0) {
    throw new Error('Please enter a valid quantity in kg.');
  }
  if (qty > Number(listing.availableKg)) {
    throw new Error(`Only ${listing.availableKg} kg available in this listing.`);
  }

  const distanceKm = calculateDistanceKm(listing.location, consumer.location) ?? 0;
  const grain = isGrainCrop(listing.category, listing.cropName);
  const isVegetable =
    String(listing.category).toLowerCase() === 'vegetables' ||
    ['tomato', 'onion', 'brinjal', 'okra', 'bhindi', 'potato', 'cabbage', 'chilli', 'chili'].some((k) =>
      String(listing.cropName).toLowerCase().includes(k)
    );

  // Vegetables > 100 kg automatically route to Mandi!
  if (isVegetable && !grain && qty > 100) {
    throw new Error('Vegetables > 100 kg — Go to the Mandi!');
  }

  // Grain > 500 kg must go to Mandi
  if (grain && qty > 500) {
    throw new Error('Grain > 500 kg — Go to the Mandi!');
  }

  let stage = classifyOrderStage(distanceKm, qty);
  if (grain && qty > 100 && qty <= 500) {
    stage = 2; // Dedicated Vehicle Transportation for grain 101–500 kg
  } else if (!grain && qty > 100 && qty <= 500) {
    stage = 2; // Transport facility above 100 kg for non-grain crops
  }

  if (stage === 3) {
    throw new Error(
      grain
        ? 'Grain weight exceeds 500 kg — Go to Mandi!'
        : 'Orders beyond 100 km or 500 kg route to Stage 3 (Smart Nearby Mandi).'
    );
  }

  const pricePerKg = Number(listing.pricePerKg);
  const cropTotal = Math.round(qty * pricePerKg * 100) / 100;

  let batchId = null;
  let batchData = null;
  let assignedDriver = null;
  let overflowedToNextDriver = false;
  let transportMode = stage === 1 ? 'direct' : grain && qty > 100 ? 'vehicle_transport' : 'pooled_local';

  // Stage 2: Locality-based truck pooling with automatic overflow to next driver
  if (stage === 2) {
    const localityTown =
      consumer.location?.town ||
      listing.location?.town ||
      findNearestTownName(consumer.location);
    const { corridorKey, routeName } = getCorridorInfo(
      listing.location,
      consumer.location
    );

    const localDrivers = await getDriversInLocality(localityTown);
    const openSnap = await getDocs(
      query(
        collection(db, BATCHES_COLLECTION),
        where('corridorKey', '==', corridorKey)
      )
    );
    const localitySnap = await getDocs(
      query(
        collection(db, BATCHES_COLLECTION),
        where('localityTown', '==', localityTown)
      )
    );

    // Combine unique open batches for this locality/corridor
    const batchById = {};
    for (const d of [...openSnap.docs, ...localitySnap.docs]) {
      const data = { id: d.id, ...d.data() };
      if (data.status === 'Pooling' || data.status === 'Ready for Dispatch') {
        batchById[data.id] = data;
      }
    }
    const openBatches = Object.values(batchById);

    const isLocalVegPool = !grain && qty <= LOCAL_VEG_TRUCK_LIMIT_KG;

    if (isLocalVegPool && localDrivers.length > 0) {
      // Try drivers in queue order: fill Driver #1's truck until limit, then move to Driver #2, etc.
      for (let i = 0; i < localDrivers.length; i++) {
        const drv = localDrivers[i];
        const capacityKg = Number(drv.truckCapacityKg || LOCAL_VEG_TRUCK_LIMIT_KG);

        const drvOpenBatch = openBatches.find((b) => b.driverId === drv.uid);
        if (drvOpenBatch) {
          const currentLoad = Number(drvOpenBatch.totalPooledKg || 0);
          if (currentLoad + qty <= capacityKg) {
            batchId = drvOpenBatch.id;
            batchData = drvOpenBatch;
            assignedDriver = drv;
            if (i > 0) overflowedToNextDriver = true;
            break;
          }
          // Full / would exceed limit → continue to very next registered driver in same locality!
          overflowedToNextDriver = true;
          continue;
        } else {
          // Driver has no open batch yet → create one assigned to this driver
          const newBatchRef = await addDoc(collection(db, BATCHES_COLLECTION), {
            routeName: `${localityTown} Local Truck #${i + 1}`,
            corridorKey,
            localityTown,
            driverId: drv.uid,
            driverName: drv.name || 'Local Driver',
            driverPhone: drv.phone || '',
            driverQueueIndex: i + 1,
            maxCapacityKg: capacityKg,
            minThresholdKg: Math.min(capacityKg, DEFAULT_BATCH_THRESHOLD_KG),
            totalPooledKg: 0,
            totalTripCost: 0,
            perKgCost: 0,
            farmerSplitPct: DEFAULT_FARMER_SPLIT_PCT,
            transportMode: 'pooled_local',
            orderIds: [],
            stops: [],
            status: 'Pooling',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          batchId = newBatchRef.id;
          batchData = {
            id: batchId,
            routeName: `${localityTown} Local Truck #${i + 1}`,
            corridorKey,
            localityTown,
            driverId: drv.uid,
            driverName: drv.name || 'Local Driver',
            driverPhone: drv.phone || '',
            maxCapacityKg: capacityKg,
            minThresholdKg: Math.min(capacityKg, DEFAULT_BATCH_THRESHOLD_KG),
            totalPooledKg: 0,
            totalTripCost: 0,
            perKgCost: 0,
            farmerSplitPct: DEFAULT_FARMER_SPLIT_PCT,
            status: 'Pooling',
          };
          assignedDriver = drv;
          if (i > 0) overflowedToNextDriver = true;
          break;
        }
      }
    }

    // Fallback: existing open corridor batch OR fresh unassigned overflow/vehicle batch
    if (!batchId) {
      const reusable = openBatches.find((b) => {
        const cap = Number(b.maxCapacityKg || 500);
        return Number(b.totalPooledKg || 0) + qty <= cap;
      });

      if (reusable) {
        batchId = reusable.id;
        batchData = reusable;
        if (reusable.driverId) {
          assignedDriver = {
            uid: reusable.driverId,
            name: reusable.driverName,
            phone: reusable.driverPhone,
          };
        }
      } else {
        const cap =
          grain && qty > 100
            ? 500
            : isLocalVegPool
            ? LOCAL_VEG_TRUCK_LIMIT_KG
            : 500;
        const label =
          grain && qty > 100
            ? `${localityTown} Vehicle Transport (Grain)`
            : overflowedToNextDriver
            ? `${localityTown} Overflow Truck (Next Driver Needed)`
            : routeName;

        const newBatchRef = await addDoc(collection(db, BATCHES_COLLECTION), {
          routeName: label,
          corridorKey,
          localityTown,
          driverId: null,
          driverName: '',
          driverPhone: '',
          maxCapacityKg: cap,
          minThresholdKg: cap <= 100 ? cap : DEFAULT_BATCH_THRESHOLD_KG,
          totalPooledKg: 0,
          totalTripCost: 0,
          perKgCost: 0,
          farmerSplitPct: DEFAULT_FARMER_SPLIT_PCT,
          transportMode,
          orderIds: [],
          stops: [],
          status: 'Pooling',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        batchId = newBatchRef.id;
        batchData = {
          id: batchId,
          routeName: label,
          corridorKey,
          localityTown,
          maxCapacityKg: cap,
          minThresholdKg: cap <= 100 ? cap : DEFAULT_BATCH_THRESHOLD_KG,
          totalPooledKg: 0,
          totalTripCost: 0,
          perKgCost: 0,
          farmerSplitPct: DEFAULT_FARMER_SPLIT_PCT,
          status: 'Pooling',
        };
      }
    }
  }

  let perKgTransportCost = 0;
  let farmerTransportShare = 0;
  let consumerTransportShare = 0;
  let farmerSplitPct = DEFAULT_FARMER_SPLIT_PCT;
  const newBatchTotalKg = stage === 2 ? Number(batchData.totalPooledKg || 0) + qty : 0;

  if (stage === 2) {
    farmerSplitPct = Number(batchData.farmerSplitPct ?? DEFAULT_FARMER_SPLIT_PCT);
    if (Number(batchData.totalTripCost || 0) > 0) {
      const split = calculateBatchCostSplit({
        totalTripCost: batchData.totalTripCost,
        totalPooledKg: newBatchTotalKg,
        orderWeightKg: qty,
        cropTotal,
        farmerSplitPct,
      });
      perKgTransportCost = split.perKgTransportCost;
      farmerTransportShare = split.farmerTransportShare;
      consumerTransportShare = split.consumerTransportShare;
    }
  }

  const trackingCode = `KD-S${stage}-${Math.floor(1000 + Math.random() * 9000)}${String(Date.now()).slice(-2)}`;

  // Look up exact farmer email & phone from users collection for per-account notification delivery
  let farmerEmail = listing.farmerEmail || '';
  let farmerPhone = listing.farmerPhone || '';
  if (listing.farmerId && (!farmerEmail || !farmerPhone)) {
    try {
      const fSnap = await getDoc(doc(db, USERS_COLLECTION, listing.farmerId));
      if (fSnap.exists()) {
        farmerEmail = farmerEmail || fSnap.data().email || '';
        farmerPhone = farmerPhone || fSnap.data().phone || '';
      }
    } catch {
      // keep existing fallback values
    }
  }

  const orderDoc = {
    listingId: listing.id,
    trackingCode,
    farmerId: listing.farmerId,
    farmerName: listing.farmerName || 'Farmer',
    farmerEmail,
    farmerPhone,
    farmerLocation: listing.location || null,
    consumerId: consumer.uid,
    consumerName: consumer.name || 'Consumer',
    consumerEmail: consumer.email || '',
    consumerPhone: consumer.phone || '',
    consumerLocation: consumer.location || null,
    cropName: listing.cropName,
    category: listing.category || 'Vegetables',
    quantityKg: qty,
    pricePerKg,
    cropTotal,
    stage,
    transportMode,
    distanceKm,
    batchId,
    assignedDriverName: assignedDriver?.name || batchData?.driverName || '',
    perKgTransportCost,
    farmerTransportShare,
    consumerTransportShare,
    farmerSplitPct,
    status: stage === 1 ? 'Pending' : 'Pooling',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const orderRef = await addDoc(collection(db, ORDERS_COLLECTION), orderDoc);

  // Decrement listing stock
  const listingRef = doc(db, LISTINGS_COLLECTION, listing.id);
  const listingSnap = await getDoc(listingRef);
  if (listingSnap.exists()) {
    const currentKg = Number(listingSnap.data().availableKg || 0);
    const remainingKg = Math.max(0, Math.round((currentKg - qty) * 100) / 100);
    await updateDoc(listingRef, {
      availableKg: remainingKg,
      status: remainingKg > 0 ? 'Active' : 'Sold Out',
      updatedAt: serverTimestamp(),
    });
  }

  // Update batch with order & stop
  if (stage === 2 && batchId) {
    const batchRef = doc(db, BATCHES_COLLECTION, batchId);
    const minThreshold = Number(batchData.minThresholdKg || DEFAULT_BATCH_THRESHOLD_KG);
    const newPerKgCost =
      Number(batchData.totalTripCost || 0) > 0 && newBatchTotalKg > 0
        ? Math.round((Number(batchData.totalTripCost) / newBatchTotalKg) * 100) / 100
        : 0;
    const nextStatus =
      batchData.status === 'Pooling' && newBatchTotalKg >= minThreshold
        ? 'Ready for Dispatch'
        : batchData.status || 'Pooling';

    await updateDoc(batchRef, {
      totalPooledKg: Math.round(newBatchTotalKg * 100) / 100,
      orderIds: arrayUnion(orderRef.id),
      perKgCost: newPerKgCost,
      status: nextStatus,
      stops: arrayUnion({
        orderId: orderRef.id,
        cropName: listing.cropName,
        quantityKg: qty,
        pickup: listing.location?.address || 'Farm Pickup',
        drop: consumer.location?.address || 'Consumer Drop',
        farmerName: listing.farmerName || 'Farmer',
        consumerName: consumer.name || 'Consumer',
      }),
      updatedAt: serverTimestamp(),
    });
  }

  return {
    id: orderRef.id,
    trackingCode,
    stage,
    batchId,
    distanceKm,
    transportMode,
    farmerEmail,
    farmerPhone,
    assignedDriverName: assignedDriver?.name || batchData?.driverName || '',
    batchRouteName: batchData?.routeName || '',
    overflowedToNextDriver,
  };
}

export async function updateOrderStatus(orderId, status) {
  await updateDoc(doc(db, ORDERS_COLLECTION, orderId), {
    status,
    updatedAt: serverTimestamp(),
  });
}

export function subscribeToOrders(callback, onError) {
  if (!db) return () => {};
  return onSnapshot(
    collection(db, ORDERS_COLLECTION),
    (snapshot) => {
      const items = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
      callback(sortByCreatedDesc(items));
    },
    (err) => {
      console.error('Error subscribing to orders:', err);
      onError?.(err);
    }
  );
}

export function subscribeToConsumerOrders(consumerId, callback, onError) {
  if (!db || !consumerId) return () => {};
  const q = query(
    collection(db, ORDERS_COLLECTION),
    where('consumerId', '==', consumerId)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
      callback(sortByCreatedDesc(items));
    },
    (err) => {
      console.error('Error subscribing to consumer orders:', err);
      onError?.(err);
    }
  );
}

export function subscribeToFarmerOrders(farmerId, callback, onError) {
  if (!db || !farmerId) return () => {};
  const q = query(
    collection(db, ORDERS_COLLECTION),
    where('farmerId', '==', farmerId)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
      callback(sortByCreatedDesc(items));
    },
    (err) => {
      console.error('Error subscribing to farmer orders:', err);
      onError?.(err);
    }
  );
}

export function subscribeToStage2Orders(callback, onError) {
  if (!db) return () => {};
  const q = query(collection(db, ORDERS_COLLECTION), where('stage', '==', 2));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
      callback(sortByCreatedDesc(items));
    },
    (err) => {
      console.error('Error subscribing to Stage 2 orders:', err);
      onError?.(err);
    }
  );
}
