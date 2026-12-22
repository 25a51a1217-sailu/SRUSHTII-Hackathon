import { doc, writeBatch, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase.js';

const SEED_USERS = [
  {
    uid: 'seed_farmer_ramesh',
    name: 'Ramesh Babu',
    email: 'ramesh.farmer@kisandirect.demo',
    phone: '+91 98480 11223',
    role: 'farmer',
    isSeed: true,
    location: {
      lat: 16.3067,
      lng: 80.4365,
      address: 'Tadikonda Road, Guntur',
      town: 'Guntur',
    },
  },
  {
    uid: 'seed_farmer_lakshmi',
    name: 'Lakshmi Narayana',
    email: 'lakshmi.farmer@kisandirect.demo',
    phone: '+91 98480 33445',
    role: 'farmer',
    isSeed: true,
    location: {
      lat: 16.2428,
      lng: 80.6400,
      address: 'Kollipara Village, Tenali',
      town: 'Tenali',
    },
  },
  {
    uid: 'seed_farmer_srinivas',
    name: 'Srinivas Rao',
    email: 'srinivas.farmer@kisandirect.demo',
    phone: '+91 98480 55667',
    role: 'farmer',
    isSeed: true,
    location: {
      lat: 16.4307,
      lng: 80.5681,
      address: 'Nowluru Fields, Mangalagiri',
      town: 'Mangalagiri',
    },
  },
  {
    uid: 'seed_consumer_anitha',
    name: 'Anitha Reddy',
    email: 'anitha.consumer@kisandirect.demo',
    phone: '+91 94401 77889',
    role: 'consumer',
    isSeed: true,
    location: {
      lat: 16.5062,
      lng: 80.6480,
      address: 'Benz Circle, Vijayawada',
      town: 'Vijayawada',
    },
  },
  {
    uid: 'seed_driver_venkat',
    name: 'Venkateswara Rao',
    email: 'venkat.driver@kisandirect.demo',
    phone: '+91 99890 22334',
    role: 'driver',
    truckCapacityKg: 100,
    isSeed: true,
    location: {
      lat: 16.3860,
      lng: 80.5200,
      address: 'Mangalagiri NH-16 Hub',
      town: 'Mangalagiri',
    },
  },
  {
    uid: 'seed_driver_sklm_1',
    name: 'Sai Prasad (SKLM #1)',
    email: 'saiprasad.driver@kisandirect.demo',
    phone: '+91 94402 10101',
    role: 'driver',
    truckCapacityKg: 100,
    isSeed: true,
    location: {
      lat: 18.2949,
      lng: 83.8938,
      address: 'Day & Night Junction, Srikakulam',
      town: 'Srikakulam',
    },
  },
  {
    uid: 'seed_driver_sklm_2',
    name: 'Mohan Rao (SKLM #2)',
    email: 'mohan.driver@kisandirect.demo',
    phone: '+91 94402 20202',
    role: 'driver',
    truckCapacityKg: 100,
    isSeed: true,
    location: {
      lat: 18.2995,
      lng: 83.8980,
      address: 'Palakonda Road, Srikakulam',
      town: 'Srikakulam',
    },
  },
  {
    uid: 'seed_admin_kiran',
    name: 'Kiran Kumar (APMC)',
    email: 'kiran.admin@kisandirect.demo',
    phone: '+91 90001 44556',
    role: 'mandi_admin',
    isSeed: true,
    location: {
      lat: 16.3067,
      lng: 80.4365,
      address: 'Guntur APMC Office',
      town: 'Guntur',
    },
  },
];

const SEED_LISTINGS = [
  {
    id: 'seed_list_tomatoes',
    farmerId: 'seed_farmer_ramesh',
    farmerName: 'Ramesh Babu',
    farmerPhone: '+91 98480 11223',
    cropName: 'Tomatoes',
    category: 'Vegetables',
    pricePerKg: 24,
    availableKg: 45,
    minOrderKg: 5,
    stage: 1,
    eligibleStages: [1, 2],
    description: 'Farm-fresh vine-ripened desi tomatoes harvested this morning.',
    location: {
      lat: 16.3067,
      lng: 80.4365,
      address: 'Tadikonda Road, Guntur',
      town: 'Guntur',
    },
    status: 'Active',
  },
  {
    id: 'seed_list_brinjal',
    farmerId: 'seed_farmer_srinivas',
    farmerName: 'Srinivas Rao',
    farmerPhone: '+91 98480 55667',
    cropName: 'Brinjal',
    category: 'Vegetables',
    pricePerKg: 32,
    availableKg: 40,
    minOrderKg: 5,
    stage: 1,
    eligibleStages: [1, 2],
    description: 'Tender purple bharta brinjals grown with organic vermicompost.',
    location: {
      lat: 16.4307,
      lng: 80.5681,
      address: 'Nowluru Fields, Mangalagiri',
      town: 'Mangalagiri',
    },
    status: 'Active',
  },
  {
    id: 'seed_list_onions',
    farmerId: 'seed_farmer_lakshmi',
    farmerName: 'Lakshmi Narayana',
    farmerPhone: '+91 98480 33445',
    cropName: 'Onions',
    category: 'Vegetables',
    pricePerKg: 28,
    availableKg: 320,
    minOrderKg: 10,
    stage: 2,
    eligibleStages: [1, 2],
    description: 'Dry cured red onions suitable for households and local restaurants.',
    location: {
      lat: 16.2428,
      lng: 80.6400,
      address: 'Kollipara Village, Tenali',
      town: 'Tenali',
    },
    status: 'Active',
  },
  {
    id: 'seed_list_bananas',
    farmerId: 'seed_farmer_srinivas',
    farmerName: 'Srinivas Rao',
    farmerPhone: '+91 98480 55667',
    cropName: 'Bananas',
    category: 'Fruits',
    pricePerKg: 36,
    availableKg: 260,
    minOrderKg: 10,
    stage: 2,
    eligibleStages: [1, 2],
    description: 'Naturally ripened Karpura Chakkerakeli bananas from Krishna belt.',
    location: {
      lat: 16.4307,
      lng: 80.5681,
      address: 'Nowluru Fields, Mangalagiri',
      town: 'Mangalagiri',
    },
    status: 'Active',
  },
  {
    id: 'seed_list_chilli',
    farmerId: 'seed_farmer_ramesh',
    farmerName: 'Ramesh Babu',
    farmerPhone: '+91 98480 11223',
    cropName: 'Guntur Red Chilli',
    category: 'Spices',
    pricePerKg: 185,
    availableKg: 1400,
    minOrderKg: 25,
    stage: 3,
    eligibleStages: [1, 2, 3],
    description: 'Sun-dried Teja grade Guntur red chillies with high pungency & deep colour.',
    location: {
      lat: 16.3067,
      lng: 80.4365,
      address: 'Tadikonda Road, Guntur',
      town: 'Guntur',
    },
    status: 'Active',
  },
  {
    id: 'seed_list_rice',
    farmerId: 'seed_farmer_lakshmi',
    farmerName: 'Lakshmi Narayana',
    farmerPhone: '+91 98480 33445',
    cropName: 'Sona Masoori Rice',
    category: 'Grains',
    pricePerKg: 48,
    availableKg: 2200,
    minOrderKg: 25,
    stage: 3,
    eligibleStages: [1, 2, 3],
    description: 'Aged 12-month single-origin Krishna Delta Sona Masoori rice.',
    location: {
      lat: 16.2428,
      lng: 80.6400,
      address: 'Kollipara Village, Tenali',
      town: 'Tenali',
    },
    status: 'Active',
  },
];

const SEED_MANDIS = [
  {
    id: 'seed_mandi_guntur',
    name: 'Guntur Mirchi & Agri Yard',
    district: 'Guntur',
    location: { lat: 16.2991, lng: 80.4575 },
    activeBuyersCount: 18,
    activeSellersCount: 44, // Oversupplied (0.41)
    crops: [
      { name: 'Guntur Red Chilli', modalPricePerQuintal: 17400 },
      { name: 'Tomatoes', modalPricePerQuintal: 1850 },
      { name: 'Onions', modalPricePerQuintal: 2300 },
      { name: 'Cotton', modalPricePerQuintal: 6950 },
    ],
  },
  {
    id: 'seed_mandi_tenali',
    name: 'Tenali Rythu Wholesale Market',
    district: 'Guntur',
    location: { lat: 16.2435, lng: 80.6458 },
    activeBuyersCount: 12,
    activeSellersCount: 29, // Oversupplied (0.41)
    crops: [
      { name: 'Sona Masoori Rice', modalPricePerQuintal: 4450 },
      { name: 'Onions', modalPricePerQuintal: 2400 },
      { name: 'Bananas', modalPricePerQuintal: 2900 },
      { name: 'Turmeric', modalPricePerQuintal: 12100 },
    ],
  },
  {
    id: 'seed_mandi_vijayawada',
    name: 'Vijayawada Gollapudi Mandi',
    district: 'NTR',
    location: { lat: 16.5222, lng: 80.5880 },
    activeBuyersCount: 54,
    activeSellersCount: 22, // High Demand (2.45)
    crops: [
      { name: 'Guntur Red Chilli', modalPricePerQuintal: 19600 },
      { name: 'Tomatoes', modalPricePerQuintal: 2650 },
      { name: 'Sona Masoori Rice', modalPricePerQuintal: 4950 },
      { name: 'Onions', modalPricePerQuintal: 2900 },
      { name: 'Bananas', modalPricePerQuintal: 3650 },
    ],
  },
  {
    id: 'seed_mandi_amaravati',
    name: 'Amaravati Central Agri Hub',
    district: 'Guntur',
    location: { lat: 16.5131, lng: 80.5165 },
    activeBuyersCount: 38,
    activeSellersCount: 16, // High Demand (2.38)
    crops: [
      { name: 'Tomatoes', modalPricePerQuintal: 2550 },
      { name: 'Guntur Red Chilli', modalPricePerQuintal: 19200 },
      { name: 'Sona Masoori Rice', modalPricePerQuintal: 4880 },
      { name: 'Brinjal', modalPricePerQuintal: 3100 },
    ],
  },
  {
    id: 'seed_mandi_ongole',
    name: 'Ongole Grain & Spice Mandi',
    district: 'Prakasam',
    location: { lat: 15.5057, lng: 80.0499 },
    activeBuyersCount: 24,
    activeSellersCount: 24, // Balanced (1.00)
    crops: [
      { name: 'Guntur Red Chilli', modalPricePerQuintal: 18400 },
      { name: 'Sona Masoori Rice', modalPricePerQuintal: 4650 },
      { name: 'Groundnut', modalPricePerQuintal: 6400 },
    ],
  },
  {
    id: 'seed_mandi_eluru',
    name: 'Eluru Agricultural Market',
    district: 'Eluru',
    location: { lat: 16.7107, lng: 81.0952 },
    activeBuyersCount: 33,
    activeSellersCount: 19, // High Demand (1.74)
    crops: [
      { name: 'Sona Masoori Rice', modalPricePerQuintal: 4920 },
      { name: 'Bananas', modalPricePerQuintal: 3580 },
      { name: 'Onions', modalPricePerQuintal: 2850 },
      { name: 'Mangoes (Banganapalli)', modalPricePerQuintal: 6100 },
    ],
  },
];

const SEED_BATCHES = [
  {
    id: 'seed_batch_guntur_vijayawada',
    routeName: 'Guntur ↔ Vijayawada Corridor',
    corridorKey: 'guntur_vijayawada',
    localityTown: 'Guntur',
    driverId: null,
    driverName: '',
    driverPhone: '',
    maxCapacityKg: 200,
    minThresholdKg: 200,
    totalPooledKg: 160, // 160 kg / 200 kg reached (80%)
    totalTripCost: 800,
    perKgCost: 5,
    farmerSplitPct: 50,
    orderIds: ['seed_order_s2_1', 'seed_order_s2_2'],
    stops: [
      {
        orderId: 'seed_order_s2_1',
        cropName: 'Onions',
        quantityKg: 100,
        pickup: 'Tadikonda Road, Guntur',
        drop: 'Benz Circle, Vijayawada',
        farmerName: 'Ramesh Babu',
        consumerName: 'Anitha Reddy',
      },
      {
        orderId: 'seed_order_s2_2',
        cropName: 'Bananas',
        quantityKg: 60,
        pickup: 'Nowluru Fields, Mangalagiri',
        drop: 'Patamata, Vijayawada',
        farmerName: 'Srinivas Rao',
        consumerName: 'Suresh Caterers',
      },
    ],
    status: 'Pooling',
  },
  {
    id: 'seed_batch_tenali_guntur_ready',
    routeName: 'Guntur ↔ Tenali Corridor',
    corridorKey: 'guntur_tenali',
    localityTown: 'Tenali',
    driverId: 'seed_driver_venkat',
    driverName: 'Venkateswara Rao',
    driverPhone: '+91 99890 22334',
    maxCapacityKg: 300,
    minThresholdKg: 200,
    totalPooledKg: 240, // Ready for Dispatch!
    totalTripCost: 1200,
    perKgCost: 5,
    farmerSplitPct: 50,
    orderIds: ['seed_order_s2_3', 'seed_order_s2_4'],
    stops: [
      {
        orderId: 'seed_order_s2_3',
        cropName: 'Onions',
        quantityKg: 140,
        pickup: 'Kollipara Village, Tenali',
        drop: 'Brodipet, Guntur',
        farmerName: 'Lakshmi Narayana',
        consumerName: 'Sri Sai Hostel',
      },
      {
        orderId: 'seed_order_s2_4',
        cropName: 'Sona Masoori Rice',
        quantityKg: 100,
        pickup: 'Kollipara Village, Tenali',
        drop: 'Arundelpet, Guntur',
        farmerName: 'Lakshmi Narayana',
        consumerName: 'Lakshmi Stores',
      },
    ],
    status: 'Ready for Dispatch',
  },
];

const SEED_ORDERS = [
  {
    id: 'seed_order_s1_1',
    listingId: 'seed_list_tomatoes',
    farmerId: 'seed_farmer_ramesh',
    farmerName: 'Ramesh Babu',
    farmerPhone: '+91 98480 11223',
    farmerLocation: { lat: 16.3067, lng: 80.4365, address: 'Tadikonda Road, Guntur', town: 'Guntur' },
    consumerId: 'seed_consumer_anitha',
    consumerName: 'Anitha Reddy',
    consumerPhone: '+91 94401 77889',
    consumerLocation: { lat: 16.3512, lng: 80.4890, address: 'Nallapadu, Guntur', town: 'Guntur' },
    cropName: 'Tomatoes',
    quantityKg: 20,
    pricePerKg: 24,
    cropTotal: 480,
    stage: 1,
    distanceKm: 7.5,
    batchId: null,
    perKgTransportCost: 0,
    farmerTransportShare: 0,
    consumerTransportShare: 0,
    farmerSplitPct: 0,
    status: 'Pending',
  },
  {
    id: 'seed_order_s2_1',
    listingId: 'seed_list_onions',
    farmerId: 'seed_farmer_ramesh',
    farmerName: 'Ramesh Babu',
    farmerPhone: '+91 98480 11223',
    farmerLocation: { lat: 16.3067, lng: 80.4365, address: 'Tadikonda Road, Guntur', town: 'Guntur' },
    consumerId: 'seed_consumer_anitha',
    consumerName: 'Anitha Reddy',
    consumerPhone: '+91 94401 77889',
    consumerLocation: { lat: 16.5062, lng: 80.6480, address: 'Benz Circle, Vijayawada', town: 'Vijayawada' },
    cropName: 'Onions',
    quantityKg: 100,
    pricePerKg: 28,
    cropTotal: 2800,
    stage: 2,
    distanceKm: 31.6,
    batchId: 'seed_batch_guntur_vijayawada',
    perKgTransportCost: 5,
    farmerTransportShare: 250,
    consumerTransportShare: 250,
    farmerSplitPct: 50,
    status: 'Pooling',
  },
  {
    id: 'seed_order_s2_2',
    listingId: 'seed_list_bananas',
    farmerId: 'seed_farmer_srinivas',
    farmerName: 'Srinivas Rao',
    farmerPhone: '+91 98480 55667',
    farmerLocation: { lat: 16.4307, lng: 80.5681, address: 'Nowluru Fields, Mangalagiri', town: 'Mangalagiri' },
    consumerId: 'seed_consumer_anitha',
    consumerName: 'Suresh Caterers',
    consumerPhone: '+91 94401 77889',
    consumerLocation: { lat: 16.4950, lng: 80.6600, address: 'Patamata, Vijayawada', town: 'Vijayawada' },
    cropName: 'Bananas',
    quantityKg: 60,
    pricePerKg: 36,
    cropTotal: 2160,
    stage: 2,
    distanceKm: 12.1,
    batchId: 'seed_batch_guntur_vijayawada',
    perKgTransportCost: 5,
    farmerTransportShare: 150,
    consumerTransportShare: 150,
    farmerSplitPct: 50,
    status: 'Pooling',
  },
  {
    id: 'seed_order_s2_3',
    listingId: 'seed_list_onions',
    farmerId: 'seed_farmer_lakshmi',
    farmerName: 'Lakshmi Narayana',
    farmerPhone: '+91 98480 33445',
    farmerLocation: { lat: 16.2428, lng: 80.6400, address: 'Kollipara Village, Tenali', town: 'Tenali' },
    consumerId: 'seed_consumer_anitha',
    consumerName: 'Sri Sai Hostel',
    consumerPhone: '+91 94401 77889',
    consumerLocation: { lat: 16.3067, lng: 80.4365, address: 'Brodipet, Guntur', town: 'Guntur' },
    cropName: 'Onions',
    quantityKg: 140,
    pricePerKg: 28,
    cropTotal: 3920,
    stage: 2,
    distanceKm: 22.9,
    batchId: 'seed_batch_tenali_guntur_ready',
    perKgTransportCost: 5,
    farmerTransportShare: 350,
    consumerTransportShare: 350,
    farmerSplitPct: 50,
    status: 'Ready for Dispatch',
  },
  {
    id: 'seed_order_s2_4',
    listingId: 'seed_list_rice',
    farmerId: 'seed_farmer_lakshmi',
    farmerName: 'Lakshmi Narayana',
    farmerPhone: '+91 98480 33445',
    farmerLocation: { lat: 16.2428, lng: 80.6400, address: 'Kollipara Village, Tenali', town: 'Tenali' },
    consumerId: 'seed_consumer_anitha',
    consumerName: 'Lakshmi Stores',
    consumerPhone: '+91 94401 77889',
    consumerLocation: { lat: 16.3010, lng: 80.4400, address: 'Arundelpet, Guntur', town: 'Guntur' },
    cropName: 'Sona Masoori Rice',
    quantityKg: 100,
    pricePerKg: 48,
    cropTotal: 4800,
    stage: 2,
    distanceKm: 22.3,
    batchId: 'seed_batch_tenali_guntur_ready',
    perKgTransportCost: 5,
    farmerTransportShare: 250,
    consumerTransportShare: 250,
    farmerSplitPct: 50,
    status: 'Ready for Dispatch',
  },
];

const SEED_BOOKINGS = [
  {
    id: 'seed_booking_1',
    mandiId: 'seed_mandi_vijayawada',
    mandiName: 'Vijayawada Gollapudi Mandi',
    mandiDistrict: 'NTR',
    farmerId: 'seed_farmer_ramesh',
    farmerName: 'Ramesh Babu',
    farmerPhone: '+91 98480 11223',
    cropName: 'Guntur Red Chilli',
    quantityKg: 800,
    estimatedPricePerQuintal: 19600,
    estimatedValue: 156800,
    slotDate: '2026-12-23',
    notes: 'Rerouted from oversupplied Guntur Yard for higher buyer ratio.',
    status: 'Confirmed',
  },
];

const SEED_FIXED_PRICES = [
  {
    cropKey: 'guntur_red_chilli',
    cropName: 'Guntur Red Chilli',
    fixedPricePerKg: 185,
    fixedPricePerQuintal: 18500,
    updatedBy: 'Kiran Kumar (APMC)',
  },
];

/**
 * Idempotently populate Firestore with realistic Andhra Pradesh sample data
 * across users, listings, mandis, transport_batches, orders, mandi_bookings, and fixed_crop_prices.
 */
export async function seedSampleData() {
  if (!db) {
    throw new Error('Firebase is not configured. Check your .env file.');
  }

  const wb = writeBatch(db);

  for (const fp of SEED_FIXED_PRICES) {
    wb.set(
      doc(db, 'fixed_crop_prices', fp.cropKey),
      { ...fp, updatedAt: serverTimestamp() },
      { merge: true }
    );
  }

  for (const user of SEED_USERS) {
    wb.set(
      doc(db, 'users', user.uid),
      { ...user, createdAt: serverTimestamp(), updatedAt: serverTimestamp() },
      { merge: true }
    );
  }

  for (const listing of SEED_LISTINGS) {
    wb.set(
      doc(db, 'listings', listing.id),
      { ...listing, createdAt: serverTimestamp(), updatedAt: serverTimestamp() },
      { merge: true }
    );
  }

  for (const mandi of SEED_MANDIS) {
    wb.set(
      doc(db, 'mandis', mandi.id),
      { ...mandi, updatedAt: serverTimestamp() },
      { merge: true }
    );
  }

  for (const batch of SEED_BATCHES) {
    wb.set(
      doc(db, 'transport_batches', batch.id),
      { ...batch, createdAt: serverTimestamp(), updatedAt: serverTimestamp() },
      { merge: true }
    );
  }

  for (const order of SEED_ORDERS) {
    wb.set(
      doc(db, 'orders', order.id),
      { ...order, createdAt: serverTimestamp(), updatedAt: serverTimestamp() },
      { merge: true }
    );
  }

  for (const booking of SEED_BOOKINGS) {
    wb.set(
      doc(db, 'mandi_bookings', booking.id),
      { ...booking, createdAt: serverTimestamp(), updatedAt: serverTimestamp() },
      { merge: true }
    );
  }

  await wb.commit();

  return {
    users: SEED_USERS.length,
    listings: SEED_LISTINGS.length,
    mandis: SEED_MANDIS.length,
    batches: SEED_BATCHES.length,
    orders: SEED_ORDERS.length,
    bookings: SEED_BOOKINGS.length,
  };
}
