# KisanDirect — Farm-to-Consumer & Smart Mandi Platform

KisanDirect is a full-stack agricultural trade platform built with **React (Vite)**, **Tailwind CSS**, **Lucide Icons**, and **Firebase v10+ (Auth + Cloud Firestore)**. It eliminates middlemen by automatically routing every crop trade into 3 distinct modules based on **Haversine distance (km)** and **order quantity (kg / quintals)**.

---

## Automatic 3-Stage Trade Routing

| Module | Routing Criteria | How It Works |
| --- | --- | --- |
| **Stage 1: Direct Farmer Delivery** | Distance `< 30 km` **AND** `≤ 50 kg` | Zero middleman & ₹0 transport fee. Consumer orders directly; farmer steps order `Pending → Accepted → Out for Delivery → Delivered`. Phone/village unlocks on accept. |
| **Stage 2: Pooled Local Transport** | `30–100 km` **OR** `51–500 kg` (within 100 km) | Orders auto-pool into a corridor batch (`transport_batches`). Minimum dispatch threshold defaults to `200 kg`. Driver sets `Total Trip Cost (₹)` → `perKgCost = totalTripCost ÷ totalPooledKg`, split transparently (default `50/50`, configurable) between farmer & consumer. |
| **Stage 3: Smart Nearby Mandi** | `> 500 kg` bulk **OR** `> 100 km` | Live demand-supply ratio engine (`activeBuyersCount ÷ max(activeSellersCount, 1)`). If a farmer's nearest/selected mandi is oversupplied (`sellers > buyers`), warns immediately and recommends high-demand nearby mandis ranked by ratio & distance. Supports bulk slot booking & live Mandi Admin updates. |

---

## Project Structure

```text
SRUSHTII-Hackathon/
├── index.html
├── package.json
├── vite.config.js
├── tailwind.config.js
├── postcss.config.js
├── .env.example
├── .env                     # Local Firebase keys (gitignored)
├── firestore.rules          # Role-based Firestore security rules
├── README.md
└── src/
    ├── main.jsx
    ├── index.css
    ├── firebase.js          # Reads VITE_FIREBASE_* env vars
    ├── App.jsx              # Role-based routing & live Firestore listeners
    ├── constants/
    │   └── locations.js     # Preset AP towns, crops, role/stage metadata
    ├── context/
    │   ├── AuthContext.jsx
    │   └── ToastContext.jsx
    ├── utils/
    │   ├── distance.js      # Haversine formula, stage router, corridor keys
    │   ├── pricing.js       # INR formatting, Stage 2 split math, Stage 3 demand engine
    │   └── seedData.js      # Idempotent sample data seeder (Andhra Pradesh)
    ├── services/
    │   ├── firestoreUtils.js
    │   ├── userService.js
    │   ├── listingService.js
    │   ├── orderService.js
    │   ├── batchService.js
    │   ├── mandiService.js
    │   └── bookingService.js
    ├── components/common/
    │   ├── Navbar.jsx
    │   ├── StageBadge.jsx
    │   ├── StatusBadge.jsx
    │   ├── StatCard.jsx
    │   ├── LocationPicker.jsx
    │   ├── Modal.jsx
    │   └── EmptyState.jsx
    └── pages/
        ├── LandingAuthPage.jsx
        ├── FarmerDashboard.jsx
        ├── ConsumerMarketplace.jsx
        ├── DriverDashboard.jsx
        └── MandiDashboard.jsx
```

---

## Step-by-Step Setup

### 1. Install Node.js (if not already installed)
Make sure Node.js 18+ LTS is installed:
```powershell
winget install OpenJS.NodeJS.LTS
```
Restart your terminal and verify:
```powershell
node -v
npm -v
```

### 2. Install Dependencies
```powershell
npm install
```

### 3. Configure Firebase
1. Go to the [Firebase Console](https://console.firebase.google.com/) and select your project (`srushtii-hackathon` or create a new one).
2. Enable **Authentication → Sign-in method → Email/Password**.
3. Create **Cloud Firestore Database** in production or test mode.
4. Ensure your `.env` file has all 6 keys (already pre-populated locally from the repo's earlier `js/firebase.js` setup; use `.env.example` as a template on a fresh clone):
   ```env
   VITE_FIREBASE_API_KEY=...
   VITE_FIREBASE_AUTH_DOMAIN=...
   VITE_FIREBASE_PROJECT_ID=...
   VITE_FIREBASE_STORAGE_BUCKET=...
   VITE_FIREBASE_MESSAGING_SENDER_ID=...
   VITE_FIREBASE_APP_ID=...
   ```
5. Deploy the role-based security rules from `firestore.rules` (via Firebase Console → Firestore → Rules, or Firebase CLI):
   ```powershell
   npm install -g firebase-tools
   firebase login
   firebase deploy --only firestore:rules
   ```

### 4. Run the App Locally
```powershell
npm run dev
```
Open `http://localhost:5173`.

### 5. Populate Sample Data (Seed Button)
1. Register an account with the **Mandi Admin** role (`mandi_admin`) — required by `firestore.rules` to seed `mandis` and sample demo records.
2. Click the amber **Seed Data** button in the top navbar.
3. This idempotently populates:
   - 6 sample Andhra Pradesh users (`farmer`, `consumer`, `driver`, `mandi_admin`)
   - 6 crop listings across Stage 1 (≤ 50 kg), Stage 2 (51–500 kg), and Stage 3 (> 500 kg)
   - 6 APMC mandis (2 Oversupplied, 3 High Demand, 1 Balanced) with live modal prices in ₹/quintal
   - 2 Stage 2 transport batches:
     - `Guntur ↔ Vijayawada Corridor`: **160 kg / 200 kg** (`Pooling` — 80% full)
     - `Guntur ↔ Tenali Corridor`: **240 kg / 200 kg** (`Ready for Dispatch` — ₹1,200 trip cost, ₹5.00/kg)
   - Sample Stage 1 direct order, Stage 2 pooled orders, and Stage 3 mandi slot booking.

### 6. Production Build
```powershell
npm run build
npm run preview
```

---

## Firestore Collections Schema

1. `users` — `{ uid, name, email, phone, role, location: { lat, lng, address, town } }`
2. `listings` — `{ id, farmerId, farmerName, farmerPhone, cropName, pricePerKg, availableKg, minOrderKg, stage, eligibleStages, location, status, createdAt }`
3. `orders` — `{ id, listingId, farmerId, consumerId, cropName, quantityKg, pricePerKg, cropTotal, stage, distanceKm, batchId, perKgTransportCost, farmerTransportShare, consumerTransportShare, farmerSplitPct, status, createdAt }`
4. `transport_batches` — `{ id, routeName, corridorKey, driverId, driverName, minThresholdKg, totalPooledKg, totalTripCost, perKgCost, farmerSplitPct, orderIds[], stops[], status, createdAt }`
5. `mandis` — `{ id, name, district, location: { lat, lng }, activeBuyersCount, activeSellersCount, crops: [{ name, modalPricePerQuintal }], updatedAt }`
6. `mandi_bookings` — `{ id, mandiId, mandiName, farmerId, farmerName, cropName, quantityKg, estimatedPricePerQuintal, estimatedValue, slotDate, status, createdAt }`
