import { useState } from 'react';
import { KeyRound, LockKeyhole, Save } from 'lucide-react';
import { updateAccountSecurity } from '../services/authService';

export default function Keamanan({ user, mode, onUserUpdate }) {
  const [idleTimeoutMinutes, setIdleTimeoutMinutes] = useState(user.idleTimeoutMinutes || 3);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [saving, setSaving] = useState(false);

  async function save(event) {
    event.preventDefault();
    setError('');
    setSuccess('');
    setSaving(true);
    try {
      const updatedUser = await updateAccountSecurity(user, {
        currentPassword,
        newPassword,
        currentPin,
        newPin,
        idleTimeoutMinutes,
      }, mode);
      onUserUpdate(updatedUser);
      setCurrentPassword('');
      setNewPassword('');
      setCurrentPin('');
      setNewPin('');
      setSuccess('Pengaturan keamanan akun berhasil disimpan.');
    } catch (saveError) {
      setError(saveError.message || 'Pengaturan keamanan gagal disimpan.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-2xl space-y-6" data-testid="account-security-page">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Keamanan Akun Saya</h1>
        <p className="mt-1 text-sm text-slate-500">Atur keamanan untuk akun {user.name} ({user.role}).</p>
      </div>

      {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>}
      {success && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{success}</p>}

      <form onSubmit={save} className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <LockKeyhole size={19} className="text-amber-600" />
            <h2 className="font-semibold text-slate-900">Kunci Layar Otomatis</h2>
          </div>
          <label className="block text-sm font-medium text-slate-700">
            Kunci setelah tidak ada aktivitas
            <select
              data-testid="idle-timeout-select"
              value={idleTimeoutMinutes}
              onChange={(event) => setIdleTimeoutMinutes(Number(event.target.value))}
              className="mt-1.5 block w-full rounded-xl border border-slate-200 px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-amber-400"
            >
              <option value={1}>1 menit</option>
              <option value={3}>3 menit (Default)</option>
              <option value={5}>5 menit</option>
            </select>
          </label>
        </section>

        <section className="space-y-4 border-t border-slate-100 pt-5">
          <div className="flex items-center gap-2">
            <KeyRound size={19} className="text-amber-600" />
            <h2 className="font-semibold text-slate-900">Ganti Password</h2>
          </div>
          <p className="text-xs text-slate-500">Kosongkan jika password tidak ingin diubah.</p>
          <input
            data-testid="current-password-input"
            type="password"
            autoComplete="current-password"
            value={currentPassword}
            onChange={(event) => setCurrentPassword(event.target.value)}
            placeholder="Password saat ini"
            className="w-full rounded-xl border border-slate-200 px-3 py-2.5"
          />
          <input
            data-testid="new-password-input"
            type="password"
            autoComplete="new-password"
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
            placeholder="Password baru (minimal 8 karakter)"
            className="w-full rounded-xl border border-slate-200 px-3 py-2.5"
          />
        </section>

        <section className="space-y-4 border-t border-slate-100 pt-5">
          <div className="flex items-center gap-2">
            <LockKeyhole size={19} className="text-amber-600" />
            <h2 className="font-semibold text-slate-900">Ganti PIN 6-Digit</h2>
          </div>
          <p className="text-xs text-slate-500">Kosongkan PIN baru jika tidak ingin mengubahnya.</p>
          {user.pinConfigured && (
            <input
              data-testid="current-pin-input"
              type="password"
              inputMode="numeric"
              maxLength={6}
              value={currentPin}
              onChange={(event) => setCurrentPin(event.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="PIN saat ini"
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5"
            />
          )}
          <input
            data-testid="new-pin-input"
            type="password"
            inputMode="numeric"
            pattern="[0-9]{6}"
            maxLength={6}
            value={newPin}
            onChange={(event) => setNewPin(event.target.value.replace(/\D/g, '').slice(0, 6))}
            placeholder="PIN baru (6 digit)"
            className="w-full rounded-xl border border-slate-200 px-3 py-2.5"
          />
        </section>

        <button
          data-testid="security-save-btn"
          disabled={saving}
          className="flex items-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 font-semibold text-white hover:bg-amber-600 disabled:opacity-50"
        >
          <Save size={16} /> {saving ? 'Menyimpan...' : 'Simpan Keamanan Akun'}
        </button>
      </form>
    </div>
  );
}
