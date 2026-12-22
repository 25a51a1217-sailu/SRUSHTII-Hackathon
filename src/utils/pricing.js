import { calculateDistanceKm } from './distance.js';

/**
 * Format Indian Rupees (₹) with proper Indian digit grouping (e.g. ₹1,25,000.00).
 */
export function formatINR(amount, decimals = 2) {
  const num = Number(amount ?? 0);
  if (Number.isNaN(num)) return '₹0';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(num);
}

export function formatINRCompact(amount) {
  return formatINR(amount, 0);
}

export function kgToQuintals(kg) {
  return Number((Number(kg ?? 0) / 100).toFixed(2));
}

export function pricePerKgToQuintal(pricePerKg) {
  return Math.round(Number(pricePerKg ?? 0) * 100);
}

export function pricePerQuintalToKg(pricePerQuintal) {
  return Number((Number(pricePerQuintal ?? 0) / 100).toFixed(2));
}

/**
 * Estimate savings vs traditional middleman supply chain.
 * Consumers typically pay ~32% more in retail chains due to intermediary margins.
 */
export function calculateMiddlemanComparison(pricePerKg, quantityKg = 1) {
  const directUnit = Number(pricePerKg ?? 0);
  const middlemanRetailUnit = Math.round(directUnit * 1.32 * 100) / 100;
  const middlemanFarmGateUnit = Math.round(directUnit * 0.72 * 100) / 100;
  const qty = Number(quantityKg ?? 1);

  return {
    directUnit,
    middlemanRetailUnit,
    middlemanFarmGateUnit,
    consumerSavingsPerKg: Math.max(0, middlemanRetailUnit - directUnit),
    consumerSavingsTotal: Math.max(0, (middlemanRetailUnit - directUnit) * qty),
    farmerGainPerKg: Math.max(0, directUnit - middlemanFarmGateUnit),
    farmerGainTotal: Math.max(0, (directUnit - middlemanFarmGateUnit) * qty),
    savingsPercent: middlemanRetailUnit > 0 ? Math.round(((middlemanRetailUnit - directUnit) / middlemanRetailUnit) * 100) : 0,
  };
}

/**
 * Stage 2 Dynamic Per-Kg Transport Cost Splitting Formula:
 *   perKgTransportCost = totalTripCost / totalPooledKg
 *   orderTransportCost = orderWeightKg * perKgTransportCost
 *   farmerTransportShare = orderTransportCost * (farmerSplitPct / 100)
 *   consumerTransportShare = orderTransportCost * ((100 - farmerSplitPct) / 100)
 */
export function calculateBatchCostSplit({
  totalTripCost = 0,
  totalPooledKg = 0,
  orderWeightKg = 0,
  cropTotal = 0,
  farmerSplitPct = 50,
}) {
  const tripCost = Math.max(0, Number(totalTripCost || 0));
  const pooledKg = Math.max(0, Number(totalPooledKg || 0));
  const weightKg = Math.max(0, Number(orderWeightKg || 0));
  const splitPct = Math.min(100, Math.max(0, Number(farmerSplitPct ?? 50)));
  const consumerSplitPct = 100 - splitPct;

  const perKgTransportCost = pooledKg > 0 ? tripCost / pooledKg : 0;
  const orderTransportCost = weightKg * perKgTransportCost;
  const farmerTransportShare = orderTransportCost * (splitPct / 100);
  const consumerTransportShare = orderTransportCost * (consumerSplitPct / 100);
  const cropAmt = Number(cropTotal || 0);

  return {
    perKgTransportCost: round2(perKgTransportCost),
    orderTransportCost: round2(orderTransportCost),
    farmerTransportShare: round2(farmerTransportShare),
    consumerTransportShare: round2(consumerTransportShare),
    farmerSplitPct: splitPct,
    consumerSplitPct,
    consumerTotal: round2(cropAmt + consumerTransportShare),
    farmerNetPayout: round2(Math.max(0, cropAmt - farmerTransportShare)),
    driverTotalEarnings: round2(tripCost),
  };
}

function round2(n) {
  return Math.round(n * 100) / 100;
}

/**
 * Stage 3 Mandi Demand-Supply Ratio Engine:
 *   demandRatio = activeBuyersCount / Math.max(activeSellersCount, 1)
 */
export function computeMandiMetrics(mandi, referenceLocation = null, cropFilter = '') {
  const buyers = Math.max(0, Number(mandi?.activeBuyersCount ?? 0));
  const sellers = Math.max(0, Number(mandi?.activeSellersCount ?? 0));
  const demandRatio = buyers / Math.max(sellers, 1);

  const isOversupplied = sellers > buyers;
  const isHighDemand = buyers > sellers;
  const demandStatus = isHighDemand
    ? 'High Demand - Recommended'
    : isOversupplied
    ? 'Oversupplied'
    : 'Balanced';

  const distanceKm = referenceLocation
    ? calculateDistanceKm(referenceLocation, mandi?.location)
    : null;

  const crops = Array.isArray(mandi?.crops) ? mandi.crops : [];
  let matchedCrop = null;
  if (cropFilter) {
    matchedCrop = crops.find(
      (c) => c.name.toLowerCase().includes(cropFilter.toLowerCase())
    );
  }
  const avgModalPrice =
    matchedCrop?.modalPricePerQuintal ??
    (crops.length > 0
      ? Math.round(
          crops.reduce((sum, c) => sum + Number(c.modalPricePerQuintal || 0), 0) /
            crops.length
        )
      : 0);

  // Ranking score prioritizes higher demand ratio with gentle penalty for distance
  const distancePenalty = distanceKm !== null ? distanceKm / 120 : 0;
  const recommendationScore = demandRatio - distancePenalty;

  return {
    ...mandi,
    activeBuyersCount: buyers,
    activeSellersCount: sellers,
    demandRatio: round2(demandRatio),
    isOversupplied,
    isHighDemand,
    demandStatus,
    distanceKm,
    avgModalPrice,
    matchedCrop,
    recommendationScore: round2(recommendationScore),
  };
}

/**
 * Analyze all mandis relative to a farmer's location & selected default mandi.
 * Returns enriched list, nearest mandi, selected mandi, and ranked loss-reduction recommendations.
 */
export function analyzeMandis(mandis = [], farmerLocation = null, selectedMandiId = null, cropFilter = '') {
  const enriched = mandis
    .map((m) => computeMandiMetrics(m, farmerLocation, cropFilter))
    .sort((a, b) => {
      if (a.distanceKm !== null && b.distanceKm !== null) {
        return a.distanceKm - b.distanceKm;
      }
      return b.demandRatio - a.demandRatio;
    });

  const nearestMandi = enriched[0] || null;
  const selectedMandi =
    enriched.find((m) => m.id === selectedMandiId) || nearestMandi;

  const recommendations = enriched
    .filter((m) => m.isHighDemand && m.id !== selectedMandi?.id)
    .sort((a, b) => {
      if (b.demandRatio !== a.demandRatio) {
        return b.recommendationScore - a.recommendationScore;
      }
      return (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999);
    });

  const oversupplyWarning = Boolean(selectedMandi && selectedMandi.isOversupplied);

  return {
    enrichedMandis: enriched,
    nearestMandi,
    selectedMandi,
    recommendations,
    oversupplyWarning,
  };
}
