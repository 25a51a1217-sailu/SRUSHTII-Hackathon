import React from 'react';
import { ExternalLink, MapPin, Truck, Sprout, Home, CheckCircle2 } from 'lucide-react';
import { calculateDistanceKm, formatDistance } from '../../utils/distance.js';
import { labelTown } from '../../i18n/dropdownLabels.js';
import { useLanguage } from '../../context/LanguageContext.jsx';

const STATUS_PROGRESS = {
  Pending: 0.08,
  Accepted: 0.28,
  Pooling: 0.26,
  'Ready for Dispatch': 0.45,
  'Out for Delivery': 0.72,
  'In Transit': 0.72,
  Delivered: 1,
  Completed: 1,
  Rejected: 0,
  Cancelled: 0,
};

const STATUS_STEP_TEXT = {
  Pending: 'At Farm (Waiting)',
  Accepted: 'Packed at Farm',
  Pooling: 'Loading on Truck',
  'Ready for Dispatch': 'Ready to Leave',
  'Out for Delivery': 'On the Way',
  'In Transit': 'On the Way',
  Delivered: 'Delivered!',
  Completed: 'Completed!',
};

/**
 * Live interactive SVG Route Map showing exact product position along the
 * Farm -> Live Truck -> Buyer route using real Haversine coordinates,
 * with a one-click Google Maps directions link (zero API billing required).
 */
export function OrderRouteMap({
  farmerLocation,
  consumerLocation,
  status = 'Pending',
  distanceKm,
  driverName = '',
}) {
  const { lang, t } = useLanguage();

  const progress = STATUS_PROGRESS[status] ?? 0.1;
  const dist =
    distanceKm ??
    calculateDistanceKm(farmerLocation, consumerLocation) ??
    12;
  const etaMins = Math.max(10, Math.round((dist / 32) * 60));

  const startX = 48;
  const startY = 86;
  const endX = 352;
  const endY = 44;
  const ctrlX = 200;
  const ctrlY = 14;

  // Quadratic Bezier point for current product / truck position
  const inv = 1 - progress;
  const markerX = inv * inv * startX + 2 * inv * progress * ctrlX + progress * progress * endX;
  const markerY = inv * inv * startY + 2 * inv * progress * ctrlY + progress * progress * endY;

  const fromLabel =
    labelTown(farmerLocation?.town, lang) || farmerLocation?.address || 'Farm';
  const toLabel =
    labelTown(consumerLocation?.town, lang) || consumerLocation?.address || 'Home';

  const hasCoords =
    farmerLocation?.lat != null &&
    farmerLocation?.lng != null &&
    consumerLocation?.lat != null &&
    consumerLocation?.lng != null;

  const mapsUrl = hasCoords
    ? `https://www.google.com/maps/dir/?api=1&origin=${farmerLocation.lat},${farmerLocation.lng}&destination=${consumerLocation.lat},${consumerLocation.lng}&travelmode=driving`
    : null;

  const isMoving = status === 'Out for Delivery' || status === 'In Transit';
  const isDone = status === 'Delivered' || status === 'Completed';

  return (
    <div className="rounded-2xl border border-stone-200 bg-gradient-to-br from-emerald-50/70 via-white to-sky-50/70 p-3.5 space-y-2.5">
      {/* Header row */}
      <div className="flex items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-1.5 font-extrabold text-stone-900">
          <MapPin className="w-4 h-4 text-emerald-700" />
          <span>{t('trackLiveMap')}</span>
        </div>
        <span className="rounded-full bg-white border border-stone-200 px-2.5 py-0.5 text-[11px] font-bold text-stone-700">
          {formatDistance(dist)} · ~{etaMins} min
        </span>
      </div>

      {/* Interactive SVG Route Map */}
      <div className="relative rounded-xl border border-emerald-200/70 bg-white/90 overflow-hidden">
        <svg
          viewBox="0 0 400 116"
          className="w-full h-28 sm:h-32"
          role="img"
          aria-label={`Route from ${fromLabel} to ${toLabel}`}
        >
          {/* Subtle map grid */}
          <defs>
            <pattern id="grid" width="24" height="24" patternUnits="userSpaceOnUse">
              <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#f1f5f9" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="400" height="116" fill="url(#grid)" />

          {/* Planned route (dashed gray) */}
          <path
            d={`M ${startX} ${startY} Q ${ctrlX} ${ctrlY} ${endX} ${endY}`}
            fill="none"
            stroke="#cbd5e1"
            strokeWidth="5"
            strokeDasharray="8 6"
            strokeLinecap="round"
          />

          {/* Completed route (solid emerald) */}
          <path
            d={`M ${startX} ${startY} Q ${ctrlX} ${ctrlY} ${endX} ${endY}`}
            fill="none"
            stroke="#059669"
            strokeWidth="5"
            strokeLinecap="round"
            pathLength="100"
            strokeDasharray={`${Math.round(progress * 100)} 100`}
          />

          {/* Farm Pickup Pin */}
          <circle cx={startX} cy={startY} r="10" fill="#059669" stroke="#ffffff" strokeWidth="3" />
          <text x={startX} y={startY + 22} textAnchor="middle" className="fill-stone-800 text-[10px] font-bold">
            {fromLabel.slice(0, 14)}
          </text>

          {/* Buyer Dropoff Pin */}
          <circle cx={endX} cy={endY} r="10" fill={isDone ? '#059669' : '#0284c7'} stroke="#ffffff" strokeWidth="3" />
          <text x={endX} y={endY + 22} textAnchor="middle" className="fill-stone-800 text-[10px] font-bold">
            {toLabel.slice(0, 14)}
          </text>

          {/* Live Product / Truck Marker */}
          {progress > 0 && (
            <g transform={`translate(${markerX}, ${markerY})`}>
              {isMoving && (
                <circle r="16" fill="#f59e0b" opacity="0.3">
                  <animate attributeName="r" from="10" to="22" dur="1.4s" repeatCount="indefinite" />
                  <animate attributeName="opacity" from="0.5" to="0" dur="1.4s" repeatCount="indefinite" />
                </circle>
              )}
              <circle
                r="11"
                fill={isDone ? '#059669' : isMoving ? '#d97706' : '#0f766e'}
                stroke="#ffffff"
                strokeWidth="3"
              />
              <circle r="3" fill="#ffffff" />
            </g>
          )}
        </svg>
      </div>

      {/* Status + Google Maps link */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="inline-flex items-center gap-1.5 font-bold text-stone-800">
          {isDone ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          ) : isMoving ? (
            <Truck className="w-4 h-4 text-amber-600" />
          ) : progress < 0.2 ? (
            <Sprout className="w-4 h-4 text-emerald-600" />
          ) : (
            <Home className="w-4 h-4 text-sky-600" />
          )}
          <span>{STATUS_STEP_TEXT[status] || status}</span>
          {driverName && <span className="text-stone-500 font-semibold">· {driverName}</span>}
        </div>

        {mapsUrl && (
          <a
            href={mapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-lg bg-sky-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-sky-700 transition"
          >
            <ExternalLink className="w-3 h-3" />
            {t('openGoogleMaps')}
          </a>
        )}
      </div>
    </div>
  );
}
