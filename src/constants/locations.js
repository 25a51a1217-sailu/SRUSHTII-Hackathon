// Preset Andhra Pradesh districts, towns & major agricultural hubs with coordinates
export const AP_TOWNS = [
  // Coastal & North Andhra
  { name: 'Srikakulam', district: 'Srikakulam', lat: 18.2949, lng: 83.8938 },
  { name: 'Vizianagaram', district: 'Vizianagaram', lat: 18.1067, lng: 83.3956 },
  { name: 'Parvathipuram', district: 'Parvathipuram Manyam', lat: 18.7833, lng: 83.4281 },
  { name: 'Paderu', district: 'Alluri Sitharama Raju', lat: 18.0819, lng: 82.6606 },
  { name: 'Visakhapatnam', district: 'Visakhapatnam', lat: 17.6868, lng: 83.2185 },
  { name: 'Anakapalli', district: 'Anakapalli', lat: 17.6913, lng: 83.0039 },
  { name: 'Kakinada', district: 'Kakinada', lat: 16.9891, lng: 82.2475 },
  { name: 'Rajahmundry', district: 'East Godavari', lat: 17.0005, lng: 81.8040 },
  { name: 'Amalapuram', district: 'Konaseema', lat: 16.5775, lng: 82.0031 },
  { name: 'Eluru', district: 'Eluru', lat: 16.7107, lng: 81.0952 },
  { name: 'Bhimavaram', district: 'West Godavari', lat: 16.5449, lng: 81.5212 },
  // Central AP (Krishna - Guntur - Palnadu)
  { name: 'Vijayawada', district: 'NTR', lat: 16.5062, lng: 80.6480 },
  { name: 'Machilipatnam', district: 'Krishna', lat: 16.1875, lng: 81.1389 },
  { name: 'Guntur', district: 'Guntur', lat: 16.3067, lng: 80.4365 },
  { name: 'Tenali', district: 'Guntur', lat: 16.2428, lng: 80.6400 },
  { name: 'Mangalagiri', district: 'Guntur', lat: 16.4307, lng: 80.5681 },
  { name: 'Amaravati', district: 'Guntur', lat: 16.5131, lng: 80.5165 },
  { name: 'Narasaraopet', district: 'Palnadu', lat: 16.2347, lng: 80.0490 },
  { name: 'Bapatla', district: 'Bapatla', lat: 15.9044, lng: 80.4675 },
  { name: 'Ongole', district: 'Prakasam', lat: 15.5057, lng: 80.0499 },
  { name: 'Nellore', district: 'SPSR Nellore', lat: 14.4426, lng: 79.9865 },
  // Rayalaseema
  { name: 'Tirupati', district: 'Tirupati', lat: 13.6288, lng: 79.4192 },
  { name: 'Chittoor', district: 'Chittoor', lat: 13.2172, lng: 79.1003 },
  { name: 'Rayachoti', district: 'Annamayya', lat: 14.0574, lng: 78.7510 },
  { name: 'Kadapa', district: 'YSR Kadapa', lat: 14.4673, lng: 78.8242 },
  { name: 'Nandyal', district: 'Nandyal', lat: 15.4777, lng: 78.4836 },
  { name: 'Kurnool', district: 'Kurnool', lat: 15.8281, lng: 78.0373 },
  { name: 'Anantapur', district: 'Anantapur', lat: 14.6819, lng: 77.6006 },
  { name: 'Puttaparthi', district: 'Sri Sathya Sai', lat: 14.1652, lng: 77.8117 },
];

export const COMMON_CROPS = [
  'Tomatoes',
  'Guntur Red Chilli',
  'Onions',
  'Sona Masoori Rice',
  'Turmeric',
  'Brinjal',
  'Okra (Bhindi)',
  'Potatoes',
  'Mangoes (Banganapalli)',
  'Bananas',
  'Green Chilli',
  'Cotton',
  'Groundnut',
  'Maize',
  'Cabbage',
];

export const ROLE_META = {
  farmer: {
    key: 'farmer',
    label: 'Farmer',
    shortLabel: 'Farmer',
    badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  },
  consumer: {
    key: 'consumer',
    label: 'Consumer',
    shortLabel: 'Consumer',
    badgeClass: 'bg-sky-100 text-sky-800 border-sky-200',
  },
  driver: {
    key: 'driver',
    label: 'Local Driver',
    shortLabel: 'Driver',
    badgeClass: 'bg-amber-100 text-amber-800 border-amber-200',
  },
  mandi_admin: {
    key: 'mandi_admin',
    label: 'Mandi Admin',
    shortLabel: 'Admin',
    badgeClass: 'bg-purple-100 text-purple-800 border-purple-200',
  },
};

export const STAGE_META = {
  1: {
    stage: 1,
    name: 'Direct Farmer Delivery',
    shortName: 'Stage 1 · Direct',
    criteria: '≤ 30 kg · < 30 km',
    color: 'emerald',
    badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    panelClass: 'bg-emerald-50 border-emerald-200 text-emerald-900',
  },
  2: {
    stage: 2,
    name: 'Pooled Local Transport',
    shortName: 'Stage 2 · Pooled',
    criteria: '31–100 kg · 30–100 km',
    color: 'amber',
    badgeClass: 'bg-amber-100 text-amber-800 border-amber-200',
    panelClass: 'bg-amber-50 border-amber-200 text-amber-900',
  },
  3: {
    stage: 3,
    name: 'Smart Nearby Mandi',
    shortName: 'Stage 3 · Mandi',
    criteria: '> 100 kg (1 qtl) · > 100 km',
    color: 'indigo',
    badgeClass: 'bg-indigo-100 text-indigo-800 border-indigo-200',
    panelClass: 'bg-indigo-50 border-indigo-200 text-indigo-900',
  },
};

export const STAGE1_STATUS_FLOW = ['Pending', 'Accepted', 'Out for Delivery', 'Delivered'];
export const STAGE2_BATCH_STATUS_FLOW = ['Pooling', 'Ready for Dispatch', 'In Transit', 'Completed'];
export const BOOKING_STATUS_FLOW = ['Requested', 'Confirmed', 'Completed'];

export const DEFAULT_BATCH_THRESHOLD_KG = 200;
export const DEFAULT_FARMER_SPLIT_PCT = 50;
