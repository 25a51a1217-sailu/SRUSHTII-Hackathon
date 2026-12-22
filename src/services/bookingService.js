import {
  collection,
  addDoc,
  doc,
  updateDoc,
  onSnapshot,
  query,
  where,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '../firebase.js';
import { kgToQuintals } from '../utils/pricing.js';
import { sortByCreatedDesc } from './firestoreUtils.js';

const BOOKINGS_COLLECTION = 'mandi_bookings';

export async function createMandiBooking(data) {
  const quantityKg = Number(data.quantityKg ?? 0);
  const modalPricePerQuintal = Number(data.estimatedPricePerQuintal ?? 0);
  const estimatedValue = Math.round(kgToQuintals(quantityKg) * modalPricePerQuintal);

  const ref = await addDoc(collection(db, BOOKINGS_COLLECTION), {
    mandiId: data.mandiId,
    mandiName: data.mandiName,
    mandiDistrict: data.mandiDistrict || '',
    farmerId: data.farmerId,
    farmerName: data.farmerName || 'Farmer',
    farmerPhone: data.farmerPhone || '',
    cropName: data.cropName.trim(),
    quantityKg,
    estimatedPricePerQuintal: modalPricePerQuintal,
    estimatedValue,
    slotDate: data.slotDate || new Date().toISOString().slice(0, 10),
    notes: data.notes?.trim() || '',
    status: 'Requested',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return ref.id;
}

export async function updateBookingStatus(bookingId, status) {
  await updateDoc(doc(db, BOOKINGS_COLLECTION, bookingId), {
    status,
    updatedAt: serverTimestamp(),
  });
}

export function subscribeToBookings(callback, onError) {
  if (!db) return () => {};
  return onSnapshot(
    collection(db, BOOKINGS_COLLECTION),
    (snapshot) => {
      const items = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
      callback(sortByCreatedDesc(items));
    },
    (err) => {
      console.error('Error subscribing to mandi bookings:', err);
      onError?.(err);
    }
  );
}

export function subscribeToFarmerBookings(farmerId, callback, onError) {
  if (!db || !farmerId) return () => {};
  const q = query(
    collection(db, BOOKINGS_COLLECTION),
    where('farmerId', '==', farmerId)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
      callback(sortByCreatedDesc(items));
    },
    (err) => {
      console.error('Error subscribing to farmer bookings:', err);
      onError?.(err);
    }
  );
}
