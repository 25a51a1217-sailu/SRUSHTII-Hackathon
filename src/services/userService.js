import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  collection,
  onSnapshot,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '../firebase.js';

const USERS_COLLECTION = 'users';

export async function saveUserProfile(uid, profile) {
  const userRef = doc(db, USERS_COLLECTION, uid);
  const payload = {
    uid,
    name: profile.name?.trim() || 'User',
    email: profile.email?.trim() || '',
    phone: profile.phone?.trim() || '',
    role: profile.role || 'consumer',
    location: {
      lat: Number(profile.location?.lat ?? 16.3067),
      lng: Number(profile.location?.lng ?? 80.4365),
      address: profile.location?.address?.trim() || 'Guntur, Andhra Pradesh',
      town: profile.location?.town || '',
    },
    updatedAt: serverTimestamp(),
    createdAt: profile.createdAt || serverTimestamp(),
  };

  if (profile.licence) {
    payload.licence = profile.licence;
  }
  if (profile.role === 'driver') {
    payload.truckCapacityKg = Math.max(10, Number(profile.truckCapacityKg ?? 100));
  }

  await setDoc(userRef, payload, { merge: true });
  return getUserProfile(uid);
}

export async function getUserProfile(uid) {
  const userRef = doc(db, USERS_COLLECTION, uid);
  const snap = await getDoc(userRef);
  if (!snap.exists()) return null;
  return { uid: snap.id, ...snap.data() };
}

export async function updateUserLocation(uid, location) {
  const userRef = doc(db, USERS_COLLECTION, uid);
  await updateDoc(userRef, {
    location: {
      lat: Number(location.lat),
      lng: Number(location.lng),
      address: location.address?.trim() || 'Custom Location',
      town: location.town || '',
    },
    updatedAt: serverTimestamp(),
  });
}

export function subscribeToUserProfile(uid, callback, onError) {
  if (!db || !uid) return () => {};
  const userRef = doc(db, USERS_COLLECTION, uid);
  return onSnapshot(
    userRef,
    (snap) => {
      callback(snap.exists() ? { uid: snap.id, ...snap.data() } : null);
    },
    (err) => {
      console.error('Error subscribing to user profile:', err);
      onError?.(err);
    }
  );
}

export function subscribeToUsers(callback, onError) {
  if (!db) return () => {};
  return onSnapshot(
    collection(db, USERS_COLLECTION),
    (snapshot) => {
      const users = snapshot.docs.map((d) => ({ uid: d.id, ...d.data() }));
      callback(users);
    },
    (err) => {
      console.error('Error subscribing to users:', err);
      onError?.(err);
    }
  );
}
