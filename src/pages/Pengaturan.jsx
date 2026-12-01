import { useState, useEffect, useRef } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Upload, Download, FileJson, Save, RotateCcw } from 'lucide-react';
import { db } from '../db/db';
import { exportAllData, importAllData, resetForNewClient, saveSettings } from '../services/dataService';
import { hasPlanFeature } from '../config/planFeatures';

export default function Pengaturan({ activePlan }) {
  const settings = useLiveQuery(() => db.settings.get(1), []);
  const [form, setForm] = useState(null);
  const [actionError, setActionError] = useState('');
  const [bookingLinkCopied, setBookingLinkCopied] = useState(false);
  const fileRef = useRef(null);
  const importRef = useRef(null);

  useEffect(() => {
    if (settings) setForm(settings);
  }, [settings]);

  if (!form) return null;

  function handleLogoChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setForm((prev) => ({ ...prev, logo: reader.result }));
    reader.readAsDataURL(file);
  }

  async function handleSave(e) {
    e.preventDefault();
    try {
      setActionError('');
      await saveSettings(form);
    } catch (error) {
      setActionError(error.message);
    }
  }

  async function handleCopyBookingLink() {
    try {
      const bookingUrl = `${window.location.origin}${window.location.pathname}#/booking`;
      await navigator.clipboard.writeText(bookingUrl);
      setBookingLinkCopied(true);
    } catch (error) {
      setActionError(`Link booking gagal disalin: ${error.message}`);
    }
  }

  async function handleExport() {
    try {
      const data = await exportAllData();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `bengkel-pos-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      setActionError(`Export data gagal: ${error.message}`);
    }
  }

  function handleImportClick() {
    importRef.current?.click();
  }

  async function handleImportFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      setActionError('File JSON tidak valid.');
      e.target.value = '';
      return;
    }
    if (window.confirm('Import akan mengganti seluruh data saat ini. Lanjutkan?')) {
      try {
        await importAllData(data);
        window.location.reload();
      } catch (error) {
        setActionError(`Import data gagal: ${error.message}`);
      }
    }
    e.target.value = '';
  }

  async function handleReset() {
    const confirmed = window.confirm(
      'Reset data untuk klien baru? Katalog akan dipulihkan ke data standar, semua transaksi dihapus, dan transaksi demo tidak dibuat kembali.',
    );
    if (!confirmed) return;

    try {
      await resetForNewClient();
      window.location.reload();
    } catch (error) {
      setActionError(`Reset data gagal: ${error.message}`);
    }
  }

  return (
    <div className="space-y-6" data-testid="pengaturan-page">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Pengaturan</h1>
        <p className="text-sm text-slate-500 mt-1">Profil bengkel dan manajemen data</p>
      </div>
      {actionError && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{actionError}</p>}

      <form onSubmit={handleSave} className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 max-w-xl shadow-sm">
        <h2 className="font-semibold text-slate-900">Profil Bengkel</h2>
        <div className="flex items-center gap-4">
          <div onClick={() => fileRef.current?.click()} className="h-16 w-16 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center overflow-hidden cursor-pointer shrink-0">
            {form.logo ? <img src={form.logo} alt="logo" className="h-full w-full object-cover" /> : <Upload size={18} className="text-slate-400" />}
          </div>
          <input ref={fileRef} type="file" accept="image/*" data-testid="logo-input" onChange={handleLogoChange} className="hidden" />
          <button type="button" onClick={() => fileRef.current?.click()} className="text-sm font-medium text-amber-600" data-testid="logo-upload-btn">Ubah Logo</button>
        </div>
        <input data-testid="settings-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Nama Bengkel" className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm" />
        <textarea data-testid="settings-address" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder="Alamat" rows={2} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm" />
        <input data-testid="settings-phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="No. Telepon" className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm" />
        <input data-testid="settings-footer" value={form.footerNote} onChange={(e) => setForm({ ...form, footerNote: e.target.value })} placeholder="Catatan Footer Invoice" className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm" />
        <button data-testid="settings-save-btn" type="submit" className="flex items-center gap-2 bg-amber-500 hover:bg-amber-600 text-white font-semibold px-4 py-2.5 rounded-xl"><Save size={16} /> Simpan Profil</button>
      </form>

      {hasPlanFeature(activePlan, 'onlineBooking') && (
        <section data-testid="booking-link-card" className="max-w-xl space-y-3 rounded-2xl border border-sky-200 bg-white p-6 shadow-sm">
          <div>
            <h2 className="font-semibold text-slate-900">Booking Servis Online</h2>
            <p className="mt-1 text-sm text-slate-500">Bagikan halaman booking publik kepada pelanggan.</p>
          </div>
          <code className="block break-all rounded-lg bg-slate-50 p-3 text-xs text-slate-600">{`${window.location.origin}${window.location.pathname}#/booking`}</code>
          <button type="button" onClick={handleCopyBookingLink} className="rounded-xl bg-sky-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-sky-800">
            {bookingLinkCopied ? 'Link tersalin' : 'Salin Link Booking'}
          </button>
        </section>
      )}

      <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 max-w-xl shadow-sm">
        <h2 className="font-semibold text-slate-900">Backup & Restore Data</h2>
        <p className="text-sm text-slate-500">Export seluruh data menjadi file JSON atau import dari file backup sebelumnya.</p>
        <div className="flex gap-3">
          <button data-testid="export-json-btn" onClick={handleExport} className="flex items-center gap-2 bg-slate-900 text-white font-semibold px-4 py-2.5 rounded-xl"><Download size={16} /> Export JSON</button>
          <button data-testid="import-json-btn" onClick={handleImportClick} className="flex items-center gap-2 bg-white border border-slate-200 text-slate-700 font-semibold px-4 py-2.5 rounded-xl"><FileJson size={16} /> Import JSON</button>
          <input ref={importRef} type="file" accept="application/json" onChange={handleImportFile} className="hidden" />
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-rose-200 p-6 space-y-3 max-w-xl shadow-sm">
        <h2 className="font-semibold text-slate-900">Mode Klien Baru</h2>
        <p className="text-sm text-slate-500">
          Pulihkan katalog standar, hapus seluruh transaksi, dan kembalikan profil bengkel ke pengaturan awal.
        </p>
        <button
          data-testid="reset-client-data-btn"
          type="button"
          onClick={handleReset}
          className="flex items-center gap-2 bg-rose-600 hover:bg-rose-700 text-white font-semibold px-4 py-2.5 rounded-xl"
        >
          <RotateCcw size={16} /> Reset Data Bersih (Mode Klien Baru)
        </button>
      </div>
    </div>
  );
}
