import { useEffect, useState } from 'react';
import { LockKeyhole, LogOut, Wrench } from 'lucide-react';
import { getAuthCooldownRemaining, updateAccountSecurity, verifyPin } from '../services/authService';

export default function LockScreen({ user, mode, onUnlock, onLogout, onUserUpdate }) {
  const [pin, setPin] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState('');
  const [remaining, setRemaining] = useState(0);
  const [loading, setLoading] = useState(false);
  const needsPinSetup = !user.pinConfigured;

  useEffect(() => {
    const updateCooldown = () => setRemaining(getAuthCooldownRemaining(user.id, mode, 'pin'));
    updateCooldown();
    const timer = window.setInterval(updateCooldown, 1000);
    return () => window.clearInterval(timer);
  }, [user.id, mode]);

  async function submit(event) {
    event.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (needsPinSetup) {
        if (pin !== confirmation) throw new Error('Konfirmasi PIN tidak sama.');
        const updatedUser = await updateAccountSecurity(user, {
          newPin: pin,
          idleTimeoutMinutes: user.idleTimeoutMinutes || 3,
        }, mode);
        onUserUpdate(updatedUser);
      } else {
        await verifyPin(user, pin, mode);
      }
      onUnlock();
    } catch (submitError) {
      setError(submitError.message || 'Tidak dapat memverifikasi PIN.');
      setRemaining(getAuthCooldownRemaining(user.id, mode, 'pin'));
      setPin('');
      setConfirmation('');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/75 p-4" role="dialog" aria-modal="true" aria-labelledby="lock-title">
      <section className="w-full max-w-sm rounded-2xl bg-white p-7 shadow-2xl">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-amber-500 text-white">
          {needsPinSetup ? <Wrench size={23} /> : <LockKeyhole size={23} />}
        </div>
        <h1 id="lock-title" className="text-center text-xl font-bold text-slate-900">
          {needsPinSetup ? 'Atur PIN Akun' : 'Layar Terkunci'}
        </h1>
        <p className="mt-1 text-center text-sm text-slate-500">
          {needsPinSetup ? 'Buat PIN 6-digit untuk mengunci dan membuka sesi ini.' : `Masukkan PIN untuk melanjutkan, ${user.name}.`}
        </p>

        <form onSubmit={submit} className="mt-6 space-y-4">
          <label className="block text-sm font-medium text-slate-700">
            {needsPinSetup ? 'PIN Baru' : 'PIN 6-Digit'}
            <input
              autoFocus
              data-testid="lock-pin-input"
              required
              inputMode="numeric"
              pattern="[0-9]{6}"
              maxLength={6}
              value={pin}
              onChange={(event) => setPin(event.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="••••••"
              className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-3 text-center text-lg tracking-[0.4em] focus:outline-none focus:ring-2 focus:ring-amber-400"
            />
          </label>
          {needsPinSetup && (
            <label className="block text-sm font-medium text-slate-700">
              Konfirmasi PIN
              <input
                required
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                value={confirmation}
                onChange={(event) => setConfirmation(event.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="••••••"
                className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-3 text-center text-lg tracking-[0.4em] focus:outline-none focus:ring-2 focus:ring-amber-400"
              />
            </label>
          )}
          {remaining > 0 && <p role="status" className="text-sm text-amber-700">Coba lagi dalam {remaining} detik.</p>}
          {error && <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
          <button
            data-testid="lock-submit-btn"
            disabled={loading || remaining > 0}
            className="w-full rounded-xl bg-amber-500 py-3 font-semibold text-white hover:bg-amber-600 disabled:opacity-50"
          >
            {loading ? 'Memeriksa...' : needsPinSetup ? 'Simpan PIN dan Lanjutkan' : 'Buka Kunci'}
          </button>
        </form>

        <button
          type="button"
          data-testid="full-logout-btn"
          onClick={onLogout}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"
        >
          <LogOut size={16} /> Logout Penuh
        </button>
      </section>
    </div>
  );
}
