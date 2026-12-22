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
import { sortByCreatedDesc } from './firestoreUtils.js';

const NOTIFICATIONS_COLLECTION = 'notifications';

export function generateTrackingCode(prefix = 'KD', stage = 1) {
  const rand = Math.floor(1000 + Math.random() * 9000);
  const stamp = String(Date.now()).slice(-3);
  return `${prefix}-S${stage}-${rand}${stamp}`;
}

export function buildGmailComposeUrl({ to = '', subject = '', body = '' }) {
  const params = new URLSearchParams({
    view: 'cm',
    fs: '1',
    to,
    su: subject,
    body,
  });
  return `https://mail.google.com/mail/?${params.toString()}`;
}

export function buildMailtoUrl({ to = '', subject = '', body = '' }) {
  const params = new URLSearchParams({ subject, body });
  return `mailto:${encodeURIComponent(to)}?${params.toString()}`;
}

export function buildSmsUrl({ phone = '', body = '' }) {
  const clean = String(phone).replace(/[^\d+]/g, '');
  return `sms:${clean}?body=${encodeURIComponent(body)}`;
}

export function buildWhatsAppUrl({ phone = '', body = '' }) {
  let digits = String(phone).replace(/\D/g, '');
  if (digits.length === 10) digits = `91${digits}`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(body)}`;
}

export async function createNotificationRecord({
  userId,
  recipientName = '',
  recipientEmail = '',
  recipientPhone = '',
  title,
  message,
  trackingCode = '',
  type = 'order',
  stage = 1,
}) {
  if (!db) return null;
  const docData = {
    userId: userId || 'system',
    recipientName,
    recipientEmail,
    recipientPhone,
    title,
    message,
    trackingCode,
    type,
    stage,
    read: false,
    createdAt: serverTimestamp(),
  };

  try {
    const ref = await addDoc(collection(db, NOTIFICATIONS_COLLECTION), docData);
    return { id: ref.id, ...docData };
  } catch (err) {
    console.warn('Could not persist notification record:', err?.message);
    return { id: `local-${Date.now()}`, ...docData };
  }
}

export async function markNotificationRead(id) {
  if (!db || !id || id.startsWith('local-')) return;
  try {
    await updateDoc(doc(db, NOTIFICATIONS_COLLECTION, id), { read: true });
  } catch (err) {
    console.warn('Could not mark notification read:', err?.message);
  }
}

export function subscribeToUserNotifications(userId, callback, onError) {
  if (!db || !userId) return () => {};
  const q = query(
    collection(db, NOTIFICATIONS_COLLECTION),
    where('userId', '==', userId)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
      callback(sortByCreatedDesc(items));
    },
    (err) => {
      console.warn('Notification listener error:', err?.message);
      onError?.(err);
    }
  );
}
