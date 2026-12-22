import {
  collection,
  addDoc,
  doc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  where,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '../firebase.js';
import {
  classifyListingPrimaryStage,
  getEligibleListingStages,
} from '../utils/distance.js';
import { sortByCreatedDesc } from './firestoreUtils.js';

const LISTINGS_COLLECTION = 'listings';

export async function createListing(data) {
  const availableKg = Number(data.availableKg ?? 0);
  const pricePerKg = Number(data.pricePerKg ?? 0);
  const minOrderKg = Math.max(1, Number(data.minOrderKg ?? 1));
  const stage = classifyListingPrimaryStage(availableKg, data.category, data.cropName);
  const eligibleStages = getEligibleListingStages(availableKg, data.category, data.cropName);

  const docRef = await addDoc(collection(db, LISTINGS_COLLECTION), {
    farmerId: data.farmerId,
    farmerName: data.farmerName,
    farmerEmail: data.farmerEmail || '',
    farmerPhone: data.farmerPhone || '',
    cropName: data.cropName.trim(),
    category: data.category || 'Vegetables',
    pricePerKg,
    availableKg,
    minOrderKg,
    stage,
    eligibleStages,
    location: {
      lat: Number(data.location?.lat ?? 16.3067),
      lng: Number(data.location?.lng ?? 80.4365),
      address: data.location?.address || 'Andhra Pradesh',
      town: data.location?.town || '',
    },
    description: data.description?.trim() || '',
    status: availableKg > 0 ? 'Active' : 'Sold Out',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return docRef.id;
}

export async function updateListing(listingId, updates) {
  const ref = doc(db, LISTINGS_COLLECTION, listingId);
  const payload = { ...updates, updatedAt: serverTimestamp() };

  if (updates.availableKg !== undefined) {
    const qty = Math.max(0, Number(updates.availableKg));
    payload.availableKg = qty;
    payload.stage = classifyListingPrimaryStage(qty, updates.category, updates.cropName);
    payload.eligibleStages = getEligibleListingStages(qty, updates.category, updates.cropName);
    if (!updates.status) {
      payload.status = qty > 0 ? 'Active' : 'Sold Out';
    }
  }
  if (updates.pricePerKg !== undefined) {
    payload.pricePerKg = Number(updates.pricePerKg);
  }
  if (updates.minOrderKg !== undefined) {
    payload.minOrderKg = Math.max(1, Number(updates.minOrderKg));
  }

  await updateDoc(ref, payload);
}

export async function deleteListing(listingId) {
  await deleteDoc(doc(db, LISTINGS_COLLECTION, listingId));
}

export function subscribeToListings(callback, onError) {
  if (!db) return () => {};
  return onSnapshot(
    collection(db, LISTINGS_COLLECTION),
    (snapshot) => {
      const items = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
      callback(sortByCreatedDesc(items));
    },
    (err) => {
      console.error('Error subscribing to listings:', err);
      onError?.(err);
    }
  );
}

export function subscribeToFarmerListings(farmerId, callback, onError) {
  if (!db || !farmerId) return () => {};
  const q = query(
    collection(db, LISTINGS_COLLECTION),
    where('farmerId', '==', farmerId)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
      callback(sortByCreatedDesc(items));
    },
    (err) => {
      console.error('Error subscribing to farmer listings:', err);
      onError?.(err);
    }
  );
}
