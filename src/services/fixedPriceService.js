import {
  collection,
  doc,
  setDoc,
  deleteDoc,
  onSnapshot,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '../firebase.js';

const FIXED_PRICES_COLLECTION = 'fixed_crop_prices';

export function makeCropKey(cropName = '') {
  return String(cropName).trim().toLowerCase().replace(/[^a-z0-9]+/g, '_');
}

export async function setFixedCropPrice({ cropName, pricePerKg, pricePerQuintal, updatedBy }) {
  const key = makeCropKey(cropName);
  if (!key) throw new Error('Crop name is required.');

  const perKg =
    pricePerKg !== undefined && pricePerKg !== ''
      ? Number(pricePerKg)
      : Math.round((Number(pricePerQuintal || 0) / 100) * 100) / 100;
  const perQuintal =
    pricePerQuintal !== undefined && pricePerQuintal !== ''
      ? Number(pricePerQuintal)
      : Math.round(perKg * 100);

  if (Number.isNaN(perKg) || perKg <= 0) {
    throw new Error('Enter a valid positive price.');
  }

  await setDoc(
    doc(db, FIXED_PRICES_COLLECTION, key),
    {
      cropKey: key,
      cropName: cropName.trim(),
      fixedPricePerKg: Math.round(perKg * 100) / 100,
      fixedPricePerQuintal: Math.round(perQuintal),
      updatedBy: updatedBy || 'Mandi Admin',
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
  return key;
}

export async function removeFixedCropPrice(cropKey) {
  await deleteDoc(doc(db, FIXED_PRICES_COLLECTION, cropKey));
}

export function findFixedPriceForCrop(fixedPrices = [], cropName = '') {
  const key = makeCropKey(cropName);
  if (!key) return null;
  return (
    fixedPrices.find((p) => p.cropKey === key) ||
    fixedPrices.find(
      (p) => p.cropName?.trim().toLowerCase() === String(cropName).trim().toLowerCase()
    ) ||
    null
  );
}

export function subscribeToFixedCropPrices(callback, onError) {
  if (!db) return () => {};
  return onSnapshot(
    collection(db, FIXED_PRICES_COLLECTION),
    (snapshot) => {
      const items = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
      items.sort((a, b) => (a.cropName || '').localeCompare(b.cropName || ''));
      callback(items);
    },
    (err) => {
      console.warn('Fixed prices listener error:', err?.message);
      onError?.(err);
    }
  );
}
