import { AP_TOWNS } from '../constants/locations.js';

const EARTH_RADIUS_KM = 6371;

function toRadians(deg) {
  return (deg * Math.PI) / 180;
}

/**
 * Compute exact great-circle distance in km between two { lat, lng } coordinates
 * using the Haversine formula.
 */
export function calculateDistanceKm(coordA, coordB) {
  if (
    !coordA ||
    !coordB ||
    typeof Number(coordA.lat) !== 'number' ||
    typeof Number(coordA.lng) !== 'number' ||
    typeof Number(coordB.lat) !== 'number' ||
    typeof Number(coordB.lng) !== 'number'
  ) {
    return null;
  }

  const lat1 = Number(coordA.lat);
  const lng1 = Number(coordA.lng);
  const lat2 = Number(coordB.lat);
  const lng2 = Number(coordB.lng);

  if (Number.isNaN(lat1) || Number.isNaN(lng1) || Number.isNaN(lat2) || Number.isNaN(lng2)) {
    return null;
  }

  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const distance = EARTH_RADIUS_KM * c;

  return Math.round(distance * 10) / 10;
}

export function formatDistance(km) {
  if (km === null || km === undefined || Number.isNaN(Number(km))) return '—';
  const val = Number(km);
  if (val < 1) return `${Math.round(val * 1000)} m`;
  return `${val.toFixed(1)} km`;
}

/**
 * Order Routing Logic (Consumer orders with distance + weight):
 * - Stage 1 (Direct Farmer Delivery): distance < 30 km AND quantity <= 50 kg
 * - Stage 2 (Pooled Local Transport): distance <= 100 km AND quantity <= 500 kg (not Stage 1)
 * - Stage 3 (Smart Nearby Mandi): quantity > 500 kg OR distance > 100 km
 */
export function classifyOrderStage(distanceKm, quantityKg) {
  const dist = Number(distanceKm ?? 0);
  const qty = Number(quantityKg ?? 0);

  if (qty > 500 || dist > 100) {
    return 3;
  }
  if (dist < 30 && qty <= 50) {
    return 1;
  }
  return 2;
}

const GRAIN_KEYWORDS = [
  'rice',
  'paddy',
  'wheat',
  'maize',
  'corn',
  'millet',
  'jowar',
  'bajra',
  'ragi',
  'barley',
  'sorghum',
  'grain',
];

export function isGrainCrop(category = '', cropName = '') {
  if (String(category).toLowerCase() === 'grains') return true;
  const lower = String(cropName).toLowerCase();
  return GRAIN_KEYWORDS.some((kw) => lower.includes(kw));
}

/**
 * Farmer Weight & Crop-Type Routing Rule:
 * - <= 30 kg: Stage 1 · Direct Farmer Delivery
 * - 31–100 kg: Stage 2 · Pooled Local Transport
 * - > 100 kg:
 *    - Vegetables: Stage 3 · Smart Nearby Mandi ("Go to the Mandi!")
 *    - Grain (101–500 kg): Stage 2 · Vehicle Transportation
 *    - Grain (> 500 kg): Stage 3 · Smart Nearby Mandi ("Go to the Mandi!")
 *    - Other non-grain (Fruits/Spices/etc.): Stage 2 · Transport Facility
 */
export function classifyCropWeightRoute({ weightKg, category = '', cropName = '' }) {
  const qty = Math.max(0, Number(weightKg ?? 0));
  const grain = isGrainCrop(category, cropName);
  const isVegetable =
    String(category).toLowerCase() === 'vegetables' ||
    ['tomato', 'onion', 'brinjal', 'okra', 'bhindi', 'potato', 'cabbage', 'chilli', 'chili'].some((k) =>
      String(cropName).toLowerCase().includes(k)
    );

  if (qty <= 30) {
    return {
      stage: 1,
      mode: 'direct',
      isGrain: grain,
      isVegetable,
      label: 'Direct Delivery',
      subLabel: '≤ 30 kg · ₹0 fee',
      goToMandi: false,
      message: '',
    };
  }

  if (qty <= 100) {
    return {
      stage: 2,
      mode: 'pooled_local',
      isGrain: grain,
      isVegetable,
      label: 'Local Truck',
      subLabel: '31–100 kg',
      goToMandi: false,
      message: '',
    };
  }

  // Vegetables over 100 kg automatically route to Mandi!
  if (isVegetable && !grain) {
    return {
      stage: 3,
      mode: 'mandi_required',
      isGrain: false,
      isVegetable: true,
      label: 'Go to Mandi',
      subLabel: 'Vegetables > 100 kg',
      goToMandi: true,
      message: 'Vegetables > 100 kg — Go to the Mandi!',
    };
  }

  if (grain) {
    if (qty > 500) {
      return {
        stage: 3,
        mode: 'mandi_required',
        isGrain: true,
        isVegetable: false,
        label: 'Go to Mandi',
        subLabel: 'Grain > 500 kg',
        goToMandi: true,
        message: 'Grain > 500 kg — Go to the Mandi!',
      };
    }
    return {
      stage: 2,
      mode: 'vehicle_transport',
      isGrain: true,
      isVegetable: false,
      label: 'Vehicle Transport',
      subLabel: 'Grain 101–500 kg',
      goToMandi: false,
      message: 'Grain > 100 kg uses vehicle transport.',
    };
  }

  return {
    stage: 2,
    mode: 'non_grain_transport',
    isGrain: false,
    isVegetable: false,
    label: 'Transport (> 100 kg)',
    subLabel: 'Non-grain > 100 kg',
    goToMandi: false,
    message: 'Transport available above 100 kg.',
  };
}

/**
 * Farmer Weight-Based Stage Classifier.
 */
export function classifyListingPrimaryStage(availableKg, category = '', cropName = '') {
  return classifyCropWeightRoute({ weightKg: availableKg, category, cropName }).stage;
}

/**
 * Compute all trade stages a listing can participate in based on availableKg & crop type.
 */
export function getEligibleListingStages(availableKg, category = '', cropName = '') {
  const route = classifyCropWeightRoute({ weightKg: availableKg, category, cropName });
  if (route.goToMandi) return [3];
  if (Number(availableKg ?? 0) > 100) return [1, 2, 3];
  if (Number(availableKg ?? 0) > 30) return [1, 2];
  return [1];
}

export function findNearestTownName(coord) {
  if (!coord || coord.lat == null || coord.lng == null) return 'Local Hub';
  let best = AP_TOWNS[0];
  let bestDist = Infinity;

  for (const town of AP_TOWNS) {
    const d = calculateDistanceKm(coord, town);
    if (d !== null && d < bestDist) {
      bestDist = d;
      best = town;
    }
  }
  return best?.name || 'Local Hub';
}

export function getCorridorInfo(farmerLocation, consumerLocation) {
  const fromTown =
    farmerLocation?.town ||
    extractTownLabel(farmerLocation?.address) ||
    findNearestTownName(farmerLocation);
  const toTown =
    consumerLocation?.town ||
    extractTownLabel(consumerLocation?.address) ||
    findNearestTownName(consumerLocation);

  const pair = [fromTown.trim(), toTown.trim()].sort((a, b) => a.localeCompare(b));
  const key = `${pair[0].toLowerCase().replace(/\s+/g, '-')}_${pair[1]
    .toLowerCase()
    .replace(/\s+/g, '-')}`;
  const routeName =
    pair[0] === pair[1] ? `${pair[0]} Local Corridor` : `${pair[0]} ↔ ${pair[1]} Corridor`;

  return { corridorKey: key, routeName };
}

function extractTownLabel(address) {
  if (!address || typeof address !== 'string') return '';
  const firstPart = address.split(',')[0].trim();
  const match = AP_TOWNS.find((t) =>
    address.toLowerCase().includes(t.name.toLowerCase())
  );
  return match ? match.name : firstPart;
}
