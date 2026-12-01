import { useEffect, useState } from 'react';
import { Eye, EyeOff, Wrench } from 'lucide-react';
import { getAuthCooldownRemaining, loginWithCredentials } from '../services/authService';
import { LOCKED_PLAN, PLAN_LEVELS } from '../config/planFeatures';

const demoAccounts = {
  owner: { username: 'owner', password: 'admin123' },
  kasir: { username: 'kasir', password: 'kasir123' },
};

const planDescriptions = {
  BASIC: 'Kasir & Stok',
  PRO: '+ Cek Motor, Tutup Shift & PO',
  ENTERPRISE: '+ Booking Online & Multi-Cabang',
};

export default function Login({ mode, activePlan, onSuccess }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [remaining, setRemaining] = useState(0);
  const [selectedPlan, setSelectedPlan] = useState(LOCKED_PLAN || activePlan || 'PRO');
  const isLocal = mode === 'LOCAL';

  useEffect(() => {
    const updateCooldown = () => setRemaining(getAuthCooldownRemaining(username, mode));
    updateCooldown();
    const timer = window.setInterval(updateCooldown, 1000);
    return () => window.clearInterval(timer);
  }, [username, mode]);

  async function submit(event) {
    event.preventDefault();
    setError('');
    setLoading(true);
    try {
      await onSuccess(await loginWithCredentials(username, password, mode), selectedPlan);
    } catch (loginError) {
      setError(loginError.message || 'Login gagal. Periksa kembali data Anda.');
      setRemaining(getAuthCooldownRemaining(username, mode));
    } finally {
      setLoading(false);
    }
  }

  function fillDemo(role) {
    setUsername(demoAccounts[role].username);
    setPassword(demoAccounts[role].password);
    setError('');
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
      <section className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-500 text-white">
            <Wrench size={22} />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Bengkel POS</h1>
            <p className="text-sm text-slate-500">Masuk untuk melanjutkan</p>
          </div>
        </div>

        <div className={`mb-6 rounded-full px-3 py-2 text-center text-sm font-semibold ${
          isLocal ? 'bg-amber-50 text-amber-700' : 'bg-sky-50 text-sky-700'
        }`} data-testid="login-mode">
          {isLocal ? 'Mode Lokal' : 'Mode Cloud Server'}
        </div>

        <form onSubmit={submit} className="space-y-4">
          <label className="block text-sm font-medium text-slate-700">
            Username / Email
            <input
              autoFocus
              data-testid="login-username-input"
              required
              autoComplete="username"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              placeholder={isLocal ? 'Username' : 'nama@email.com'}
              className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-amber-400"
            />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Password
            <span className="relative mt-1.5 block">
              <input
                data-testid="login-password-input"
                required
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Password"
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 pr-11 focus:outline-none focus:ring-2 focus:ring-amber-400"
              />
              <button
                type="button"
                data-testid="toggle-password-visibility"
                aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                onClick={() => setShowPassword((visible) => !visible)}
                className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-500"
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </span>
          </label>

          {remaining > 0 && (
            <p role="status" className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
              Login dijeda. Coba lagi dalam {remaining} detik.
            </p>
          )}
          {error && <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
          <button
            data-testid="login-submit-btn"
            disabled={loading || remaining > 0}
            className="w-full rounded-xl bg-amber-500 py-3 font-semibold text-white hover:bg-amber-600 disabled:opacity-50"
          >
            {loading ? 'Memeriksa...' : remaining ? `Coba lagi (${remaining} detik)` : 'Masuk'}
          </button>
        </form>

        {!LOCKED_PLAN && (
          <section className="mt-6 border-t border-slate-100 pt-5" aria-labelledby="login-plan-title">
            <h2 id="login-plan-title" className="mb-3 text-sm font-semibold text-slate-800">Pilih Paket Simulasi</h2>
            <div className="grid gap-2 sm:grid-cols-3">
              {PLAN_LEVELS.map((plan) => (
                <button
                  key={plan}
                  type="button"
                  data-testid={`login-plan-${plan.toLowerCase()}`}
                  aria-pressed={selectedPlan === plan}
                  onClick={() => setSelectedPlan(plan)}
                  className={`rounded-xl border p-3 text-left transition-colors ${
                    selectedPlan === plan
                      ? 'border-violet-500 bg-violet-50 ring-2 ring-violet-100'
                      : 'border-slate-200 bg-white hover:border-violet-300'
                  }`}
                >
                  <span className="block text-sm font-bold text-slate-900">{plan.charAt(0) + plan.slice(1).toLowerCase()}</span>
                  <span className="mt-1 block text-[11px] leading-4 text-slate-500">{planDescriptions[plan]}</span>
                </button>
              ))}
            </div>
          </section>
        )}

        {isLocal && (
          <div className="mt-5 border-t border-slate-100 pt-4">
            <p className="mb-2 text-center text-xs text-slate-500">Isi kredensial akun demo</p>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                data-testid="fill-demo-owner-btn"
                onClick={() => fillDemo('owner')}
                className="rounded-xl border border-slate-200 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Isi Demo Owner
              </button>
              <button
                type="button"
                data-testid="fill-demo-kasir-btn"
                onClick={() => fillDemo('kasir')}
                className="rounded-xl border border-slate-200 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Isi Demo Kasir
              </button>
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
