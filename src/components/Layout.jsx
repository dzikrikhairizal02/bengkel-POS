import { useEffect, useRef, useState } from 'react';
import { LockKeyhole, Menu } from 'lucide-react';
import Sidebar from './Sidebar';
import LockScreen from './LockScreen';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { hasPlanFeature } from '../config/planFeatures';

export default function Layout({
  children,
  user,
  mode,
  activePlan,
  selectedBranchName,
  onBranchChange,
  onLogout,
  onUserUpdate,
}) {
  const [open, setOpen] = useState(false);
  const [locked, setLocked] = useState(!user.pinConfigured);
  const idleTimer = useRef(null);
  const branches = useLiveQuery(() => db.branches.orderBy('name').toArray(), []) || [];
  const multiBranchEnabled = user.role === 'owner' && hasPlanFeature(activePlan, 'multiBranch');

  useEffect(() => {
    if (!user.pinConfigured) {
      setLocked(true);
      return undefined;
    }
    if (locked) return undefined;

    const lockAfterIdle = () => {
      window.clearTimeout(idleTimer.current);
      idleTimer.current = window.setTimeout(
        () => setLocked(true),
        (user.idleTimeoutMinutes || 3) * 60_000,
      );
    };
    const activityEvents = ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart'];
    activityEvents.forEach((event) => window.addEventListener(event, lockAfterIdle, { passive: true }));
    lockAfterIdle();
    return () => {
      window.clearTimeout(idleTimer.current);
      activityEvents.forEach((event) => window.removeEventListener(event, lockAfterIdle));
    };
  }, [locked, user.id, user.idleTimeoutMinutes, user.pinConfigured]);

  useEffect(() => {
    if (
      multiBranchEnabled
      && selectedBranchName !== 'all'
      && branches.length
      && !branches.some((branch) => branch.name === selectedBranchName)
    ) {
      onBranchChange(branches[0].name);
    }
  }, [branches, multiBranchEnabled, selectedBranchName, onBranchChange]);

  return (
    <div className="min-h-screen flex bg-slate-50">
      <Sidebar
        open={open}
        onClose={() => setOpen(false)}
        user={user}
        activePlan={activePlan}
        onLogout={onLogout}
        onLock={() => setLocked(true)}
      />
      <div className="flex-1 flex flex-col min-w-0">
        <header className="no-print flex items-center h-16 px-4 bg-white border-b border-slate-200">
          <button data-testid="sidebar-open-btn" onClick={() => setOpen(true)} className="text-slate-600 lg:hidden">
            <Menu size={22} />
          </button>
          <span className="ml-3 font-semibold text-slate-900">Bengkel POS</span>
          {multiBranchEnabled && (
            <label className="ml-auto flex items-center gap-2 text-sm text-slate-500">
              <span className="hidden sm:inline">Cabang</span>
              <select
                data-testid="branch-selector"
                value={selectedBranchName}
                onChange={(event) => onBranchChange(event.target.value)}
                className="max-w-40 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-sm font-medium text-slate-700"
              >
                <option value="all">Semua Cabang</option>
                {branches.map((branch) => <option key={branch.id} value={branch.name}>{branch.name}</option>)}
              </select>
            </label>
          )}
          <button
            data-testid="header-lock-btn"
            onClick={() => setLocked(true)}
            className={`${multiBranchEnabled ? 'ml-2' : 'ml-auto'} flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100`}
          >
            <LockKeyhole size={17} /> Kunci Layar
          </button>
        </header>
        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
      {locked && (
        <LockScreen
          user={user}
          mode={mode}
          onUnlock={() => setLocked(false)}
          onLogout={onLogout}
          onUserUpdate={onUserUpdate}
        />
      )}
    </div>
  );
}
