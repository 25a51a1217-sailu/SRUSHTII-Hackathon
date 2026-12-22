import {
  collection,
  addDoc,
  doc,
  updateDoc,
  onSnapshot,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '../firebase.js';

const MANDIS_COLLECTION = 'mandis';

export async function createMandi(data) {
  const ref = await addDoc(collection(db, MANDIS_COLLECTION), {
    name: data.name.trim(),
    district: data.district.trim(),
    location: {
      lat: Number(data.location?.lat ?? 16.3067),
      lng: Number(data.location?.lng ?? 80.4365),
    },
    activeBuyersCount: Math.max(0, Number(data.activeBuyersCount ?? 10)),
    activeSellersCount: Math.max(0, Number(data.activeSellersCount ?? 10)),
    crops: Array.isArray(data.crops) ? data.crops : [],
    updatedAt: serverTimestamp(),
  });
  return ref.id;
}

export async function updateMandiStats(mandiId, { activeBuyersCount, activeSellersCount }) {
  await updateDoc(doc(db, MANDIS_COLLECTION, mandiId), {
    activeBuyersCount: Math.max(0, Number(activeBuyersCount ?? 0)),
    activeSellersCount: Math.max(0, Number(activeSellersCount ?? 0)),
    updatedAt: serverTimestamp(),
  });
}

export async function updateMandiCrops(mandiId, crops) {
  const normalized = crops
    .filter((c) => c.name && String(c.name).trim() !== '')
    .map((c) => ({
      name: String(c.name).trim(),
      modalPricePerQuintal: Math.max(0, Number(c.modalPricePerQuintal ?? 0)),
    }));

  await updateDoc(doc(db, MANDIS_COLLECTION, mandiId), {
    crops: normalized,
    updatedAt: serverTimestamp(),
  });
}

export function subscribeToMandis(callback, onError) {
  if (!db) return () => {};
  return onSnapshot(
    collection(db, MANDIS_COLLECTION),
    (snapshot) => {
      const items = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
      items.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
      callback(items);
    },
    (err) => {
      console.error('Error subscribing to mandis:', err);
      onError?.(err);
    }
  );
}
