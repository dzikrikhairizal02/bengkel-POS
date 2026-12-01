import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { useEffect, useState } from 'react';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import Kasir from './pages/Kasir';
import Inventori from './pages/Inventori';
import Pengaturan from './pages/Pengaturan';
import Keamanan from './pages/Keamanan';
import Komisi from './pages/Komisi';
import Login from './pages/Login';
import TutupShift from './pages/TutupShift';
import Pembelian from './pages/Pembelian';
import BookingPublik from './pages/BookingPublik';
import TransferStok from './pages/TransferStok';
import { getCurrentUser, initializeLocalAccounts, logout } from './services/authService';
import { initializeData } from './services/dataService';
import { initializePlan, saveActivePlan } from './services/planService';
import { hasPlanFeature, LOCKED_PLAN } from './config/planFeatures';
import { initializeEnvironment, subscribeToEnvironment } from './utils/envDetector';
import { ACTIVE_BRANCH_KEY, DEFAULT_BRANCH_NAME } from './services/branchService';

export default function App() {
  const [ready, setReady] = useState(false);
  const [mode, setMode] = useState('LOCAL');
  const [activePlan, setActivePlan] = useState('PRO');
  const [user, setUser] = useState(null);
  const [selectedBranchName, setSelectedBranchName] = useState(
    () => localStorage.getItem(ACTIVE_BRANCH_KEY) || DEFAULT_BRANCH_NAME,
  );
  const [startupError, setStartupError] = useState('');

  useEffect(() => {
    let active = true;
    let unsubscribe = () => {};
    async function boot() {
      try {
        const detectedMode = await initializeEnvironment();
        if (!active) return;
        setMode(detectedMode);
        const selectedPlan = await initializePlan();
        if (!active) return;
        setActivePlan(selectedPlan);
        if (detectedMode === 'LOCAL') await initializeLocalAccounts();
        const currentUser = await getCurrentUser(detectedMode);
        if (detectedMode === 'LOCAL' || currentUser) await initializeData(detectedMode);
        if (!active) return;
        setUser(currentUser);
        setReady(true);
        unsubscribe = subscribeToEnvironment(async (nextMode) => {
          setMode(nextMode);
          setUser(null);
          setReady(false);
          setStartupError('');
          try {
            if (nextMode === 'LOCAL') await initializeLocalAccounts();
            const activeUser = await getCurrentUser(nextMode);
            if (nextMode === 'LOCAL' || activeUser) await initializeData(nextMode);
            if (active) {
              setUser(activeUser);
              setReady(true);
            }
          } catch (error) {
            if (active) {
              setStartupError(error.message);
              setReady(true);
            }
          }
        });
      } catch (error) {
        if (active) {
          setStartupError(error.message);
          setReady(true);
        }
      }
    }
    boot();
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  if (!ready) {
    return (
      <div className="h-screen flex items-center justify-center text-slate-400 text-sm">
        Memuat data bengkel...
      </div>
    );
  }

  if (startupError) {
    return <main className="min-h-screen flex items-center justify-center p-6 text-center text-rose-700" role="alert">{startupError}</main>;
  }

  if (window.location.hash.split('?')[0] === '#/booking') {
    return <HashRouter><BookingPublik mode={mode} /></HashRouter>;
  }

  async function handleLoginSuccess(authenticatedUser, selectedPlan) {
    const plan = LOCKED_PLAN || selectedPlan || activePlan;
    if (!LOCKED_PLAN) await saveActivePlan(plan);
    await initializeData(mode);
    setActivePlan(plan);
    setUser(authenticatedUser);
  }

  if (!user) return <Login mode={mode} activePlan={activePlan} onSuccess={handleLoginSuccess} />;

  async function handleLogout() {
    try {
      await logout(mode);
      setUser(null);
    } catch (error) {
      setStartupError(error.message);
    }
  }

  function handleUserUpdate(updatedUser) {
    setUser(updatedUser);
  }

  function handleBranchChange(branchName) {
    localStorage.setItem(ACTIVE_BRANCH_KEY, branchName);
    setSelectedBranchName(branchName);
  }
  const ownerBranchSelection = user.role === 'owner' && hasPlanFeature(activePlan, 'multiBranch')
    ? selectedBranchName
    : DEFAULT_BRANCH_NAME;
  const operationalBranchName = hasPlanFeature(activePlan, 'multiBranch')
    && ownerBranchSelection !== 'all'
    ? ownerBranchSelection
    : DEFAULT_BRANCH_NAME;

  return (
    <HashRouter>
      <Layout
        user={user}
        mode={mode}
        activePlan={activePlan}
        selectedBranchName={selectedBranchName}
        onBranchChange={handleBranchChange}
        onLogout={handleLogout}
        onUserUpdate={handleUserUpdate}
      >
        <Routes>
          <Route path="/" element={<Dashboard user={user} activePlan={activePlan} branchName={ownerBranchSelection} />} />
          <Route path="/kasir" element={<Kasir activePlan={activePlan} branchName={operationalBranchName} />} />
          <Route path="/inventori" element={user.role === 'owner' ? <Inventori activePlan={activePlan} branchName={operationalBranchName} /> : <Navigate to="/" replace />} />
          <Route path="/pengaturan" element={user.role === 'owner' ? <Pengaturan activePlan={activePlan} /> : <Navigate to="/" replace />} />
          <Route path="/laporan-komisi" element={user.role === 'owner' ? <Komisi /> : <Navigate to="/" replace />} />
          <Route path="/tutup-shift" element={hasPlanFeature(activePlan, 'shiftClosing') ? <TutupShift user={user} branchName={operationalBranchName} /> : <Navigate to="/" replace />} />
          <Route path="/pembelian" element={user.role === 'owner' && hasPlanFeature(activePlan, 'supplierPO') ? <Pembelian branchName={operationalBranchName} /> : <Navigate to="/" replace />} />
          <Route path="/transfer-stok" element={user.role === 'owner' && hasPlanFeature(activePlan, 'multiBranch') ? <TransferStok branchName={operationalBranchName} /> : <Navigate to="/" replace />} />
          <Route path="/keamanan" element={<Keamanan user={user} mode={mode} onUserUpdate={handleUserUpdate} />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Layout>
    </HashRouter>
  );
}
