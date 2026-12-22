import React, { useEffect, useState } from 'react';
import { Sprout, AlertTriangle, Loader2 } from 'lucide-react';
import { isFirebaseConfigured, missingEnvKeys } from './firebase.js';
import { useAuth } from './context/AuthContext.jsx';
import { useToast } from './context/ToastContext.jsx';
import { subscribeToListings } from './services/listingService.js';
import {
  subscribeToConsumerOrders,
  subscribeToFarmerOrders,
  subscribeToOrders,
  subscribeToStage2Orders,
} from './services/orderService.js';
import { subscribeToTransportBatches } from './services/batchService.js';
import { subscribeToMandis } from './services/mandiService.js';
import {
  subscribeToBookings,
  subscribeToFarmerBookings,
} from './services/bookingService.js';
import { subscribeToUserNotifications } from './services/notificationService.js';
import { subscribeToFixedCropPrices } from './services/fixedPriceService.js';
import { subscribeToUsers } from './services/userService.js';
import { seedSampleData } from './utils/seedData.js';
import { Navbar } from './components/common/Navbar.jsx';
import { TrackingDispatchModal } from './components/common/TrackingDispatchModal.jsx';
import { VoiceAssistantButton } from './components/common/VoiceAssistantButton.jsx';
import { LandingAuthPage } from './pages/LandingAuthPage.jsx';
import { FarmerDashboard } from './pages/FarmerDashboard.jsx';
import { ConsumerMarketplace } from './pages/ConsumerMarketplace.jsx';
import { DriverDashboard } from './pages/DriverDashboard.jsx';
import { MandiDashboard } from './pages/MandiDashboard.jsx';

export default function App() {
  const { user, profile, loading, logout } = useAuth();
  const { showToast } = useToast();

  // Sub-tab history stack for the top-left ← Back arrow inside the user's OWN role page
  const [subTabHistory, setSubTabHistory] = useState([]);
  const [activeSubTab, setActiveSubTab] = useState(null);

  const [seeding, setSeeding] = useState(false);
  const [dispatchInfo, setDispatchInfo] = useState(null);
  const [voiceSearchQuery, setVoiceSearchQuery] = useState('');
  const [voiceOpenTrigger, setVoiceOpenTrigger] = useState(0);

  const [listings, setListings] = useState([]);
  const [orders, setOrders] = useState([]);
  const [batches, setBatches] = useState([]);
  const [mandis, setMandis] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [fixedPrices, setFixedPrices] = useState([]);
  const [allUsers, setAllUsers] = useState([]);

  const navigateSubTab = (nextTab) => {
    if (!nextTab || nextTab === activeSubTab) return;
    if (activeSubTab) {
      setSubTabHistory((prev) => [...prev, activeSubTab]);
    }
    setActiveSubTab(nextTab);
  };

  const goBack = () => {
    setSubTabHistory((prev) => {
      if (prev.length === 0) return prev;
      const copy = [...prev];
      const previous = copy.pop();
      setActiveSubTab(previous);
      return copy;
    });
  };

  // Initialize each role's default home sub-tab strictly upon login
  useEffect(() => {
    if (!user || !profile?.role) {
      setSubTabHistory([]);
      setActiveSubTab(null);
      return;
    }
    const defaults = {
      farmer: 'crops',
      consumer: 'browse',
      driver: 'trips',
      mandi_admin: 'connector',
    };
    setActiveSubTab(defaults[profile.role] || 'browse');
    setSubTabHistory([]);
  }, [user?.uid, profile?.role]);

  // Real-time role-scoped Firestore subscriptions
  useEffect(() => {
    if (!isFirebaseConfigured || !user || !profile?.role) return () => {};

    const role = profile.role;
    const unsubs = [
      subscribeToListings(setListings),
      subscribeToMandis(setMandis),
      subscribeToTransportBatches(setBatches),
      subscribeToUserNotifications(user.uid, setNotifications),
      subscribeToFixedCropPrices(setFixedPrices),
      subscribeToUsers(setAllUsers),
    ];

    if (role === 'mandi_admin') {
      unsubs.push(subscribeToOrders(setOrders));
      unsubs.push(subscribeToBookings(setBookings));
    } else if (role === 'driver') {
      unsubs.push(subscribeToStage2Orders(setOrders));
    } else if (role === 'farmer') {
      unsubs.push(subscribeToFarmerOrders(user.uid, setOrders));
      unsubs.push(subscribeToFarmerBookings(user.uid, setBookings));
    } else {
      unsubs.push(subscribeToConsumerOrders(user.uid, setOrders));
    }

    return () => unsubs.forEach((fn) => fn && fn());
  }, [user, profile?.role]);

  const handleSeedData = async () => {
    setSeeding(true);
    try {
      const counts = await seedSampleData();
      showToast(
        `Seeded ${counts.listings} crops, ${counts.mandis} mandis & ${counts.batches} batches!`,
        'success'
      );
    } catch (err) {
      showToast(
        err.code === 'permission-denied'
          ? 'Sign in as Mandi Admin to seed data.'
          : err.message || 'Seed failed.',
        'error'
      );
    } finally {
      setSeeding(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    setListings([]);
    setOrders([]);
    setBatches([]);
    setMandis([]);
    setBookings([]);
    setNotifications([]);
    setFixedPrices([]);
    setAllUsers([]);
    setDispatchInfo(null);
    setSubTabHistory([]);
    setActiveSubTab(null);
  };

  if (!isFirebaseConfigured) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-earth-50 p-4">
        <div className="card max-w-md w-full p-6 space-y-3 border-amber-200">
          <AlertTriangle className="w-8 h-8 text-amber-600" />
          <h1 className="text-lg font-extrabold">Missing Firebase .env</h1>
          <ul className="text-xs font-mono text-rose-700 space-y-1">
            {missingEnvKeys.map((k) => <li key={k}>{k}</li>)}
          </ul>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-earth-50">
        <div className="w-12 h-12 rounded-2xl bg-emerald-700 text-white flex items-center justify-center">
          <Sprout className="w-6 h-6" />
        </div>
        <Loader2 className="w-5 h-5 animate-spin text-emerald-700" />
      </div>
    );
  }

  if (!user) {
    return <LandingAuthPage />;
  }

  const effectiveProfile = profile || {
    uid: user.uid,
    name: user.displayName || user.email?.split('@')[0] || 'User',
    email: user.email || '',
    phone: '',
    role: 'consumer',
    location: { lat: 16.3067, lng: 80.4365, address: 'Guntur, Guntur', town: 'Guntur' },
  };

  const role = effectiveProfile.role;

  return (
    <div className="min-h-screen bg-earth-50 flex flex-col pb-16">
      <Navbar
        profile={effectiveProfile}
        onBack={goBack}
        canGoBack={subTabHistory.length > 0}
        onLogout={handleLogout}
        onSeedData={handleSeedData}
        seeding={seeding}
        onOpenVoice={() => setVoiceOpenTrigger((n) => n + 1)}
        notifications={notifications}
      />

      {/* Strict Role-Based Access: ONLY the logged-in user's own dashboard renders */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 sm:px-6 lg:px-8 py-5">
        {role === 'farmer' && (
          <FarmerDashboard
            profile={effectiveProfile}
            listings={listings}
            orders={orders}
            batches={batches}
            mandis={mandis}
            bookings={bookings}
            fixedPrices={fixedPrices}
            activeSubTab={activeSubTab || 'crops'}
            onChangeSubTab={navigateSubTab}
            onShowDispatch={setDispatchInfo}
          />
        )}

        {role === 'consumer' && (
          <ConsumerMarketplace
            profile={effectiveProfile}
            listings={listings}
            orders={orders}
            batches={batches}
            voiceSearchQuery={voiceSearchQuery}
            onConsumeVoiceSearch={() => setVoiceSearchQuery('')}
            activeSubTab={activeSubTab || 'browse'}
            onChangeSubTab={navigateSubTab}
            onShowDispatch={setDispatchInfo}
          />
        )}

        {role === 'driver' && (
          <DriverDashboard
            profile={effectiveProfile}
            batches={batches}
            orders={orders}
            drivers={allUsers.filter((u) => u.role === 'driver')}
            activeSubTab={activeSubTab || 'trips'}
            onChangeSubTab={navigateSubTab}
            onShowDispatch={setDispatchInfo}
          />
        )}

        {role === 'mandi_admin' && (
          <MandiDashboard
            profile={effectiveProfile}
            mandis={mandis}
            bookings={bookings}
            fixedPrices={fixedPrices}
            activeSubTab={activeSubTab || 'connector'}
            onChangeSubTab={navigateSubTab}
            onShowDispatch={setDispatchInfo}
          />
        )}
      </main>

      <TrackingDispatchModal
        dispatchInfo={dispatchInfo}
        onClose={() => setDispatchInfo(null)}
      />

      <VoiceAssistantButton
        allowedRole={role}
        onBack={goBack}
        onSearchCrop={(cropText) => setVoiceSearchQuery(cropText)}
        externalOpenTrigger={voiceOpenTrigger}
      />
    </div>
  );
}
