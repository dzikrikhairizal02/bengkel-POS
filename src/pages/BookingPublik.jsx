import { useState } from 'react';
import { Bike, CheckCircle2 } from 'lucide-react';
import { savePublicBooking } from '../services/dataService';

const initialForm = {
  customerName: '',
  whatsapp: '',
  plateNumber: '',
  bikeType: '',
  date: '',
  time: '',
  complaint: '',
};
const inputClass = 'w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-100';
const BOOKING_LIMIT_KEY = 'bengkel-pos-public-booking-attempts';
const BOOKING_LIMIT = 2;
const BOOKING_WINDOW_MS = 15 * 60_000;

function readRecentBookingAttempts() {
  const raw = localStorage.getItem(BOOKING_LIMIT_KEY);
  if (!raw) return [];
  let timestamps;
  try {
    timestamps = JSON.parse(raw);
  } catch {
    throw new Error('Data pembatasan booking rusak. Hapus data situs lalu coba kembali.');
  }
  if (!Array.isArray(timestamps) || timestamps.some((timestamp) => !Number.isFinite(timestamp))) {
    throw new Error('Data pembatasan booking tidak valid. Hapus data situs lalu coba kembali.');
  }
  return timestamps.filter((timestamp) => Date.now() - timestamp < BOOKING_WINDOW_MS);
}

function validateBookingForm(form) {
  const normalizedWhatsapp = form.whatsapp.replace(/[\s()+.-]/g, '');
  if (!/^(?:0|\+?62)8[1-9]\d{6,10}$/.test(normalizedWhatsapp)) {
    throw new Error('Nomor WhatsApp harus menggunakan nomor seluler Indonesia yang valid.');
  }
  if (!/^[A-Z]{1,2}\s*\d{1,4}\s*[A-Z]{0,3}$/i.test(form.plateNumber.trim())) {
    throw new Error('Format plat nomor tidak valid. Contoh: B 1234 XYZ.');
  }
}

export default function BookingPublik({ mode }) {
  const [form, setForm] = useState(initialForm);
  const [website, setWebsite] = useState('');
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    if (website) {
      setSaved(true);
      setForm(initialForm);
      setWebsite('');
      return;
    }
    setSaving(true);
    try {
      validateBookingForm(form);
      const recentAttempts = readRecentBookingAttempts();
      if (recentAttempts.length >= BOOKING_LIMIT) {
        const secondsRemaining = Math.ceil((BOOKING_WINDOW_MS - (Date.now() - recentAttempts[0])) / 1000);
        throw new Error(`Batas booking tercapai. Coba lagi dalam ${Math.ceil(secondsRemaining / 60)} menit.`);
      }
      const attemptTimestamp = Date.now();
      localStorage.setItem(BOOKING_LIMIT_KEY, JSON.stringify([...recentAttempts, attemptTimestamp]));
      await savePublicBooking(form);
      setSaved(true);
      setForm(initialForm);
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 sm:py-12" data-testid="public-booking-page">
      <section className="mx-auto max-w-xl overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <header className="bg-slate-900 px-6 py-7 text-white sm:px-8">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-500"><Bike size={22} /></span>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-amber-300">Booking servis online</p>
              <h1 className="mt-1 text-xl font-bold">Jadwalkan Servis Motor</h1>
            </div>
          </div>
          <p className="mt-4 text-sm leading-6 text-slate-300">Isi data motor dan waktu kedatangan yang Anda inginkan. Bengkel akan meninjau permintaan Anda.</p>
        </header>
        <form onSubmit={handleSubmit} className="space-y-4 p-5 sm:p-8">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -left-[10000px] top-auto h-px w-px overflow-hidden"
          >
            <label htmlFor="booking-website">Website</label>
            <input
              id="booking-website"
              name="website"
              type="text"
              autoComplete="off"
              tabIndex={-1}
              value={website}
              onChange={(event) => setWebsite(event.target.value)}
            />
          </div>
          {saved && (
            <p role="status" className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
              <CheckCircle2 size={18} className="mt-0.5 shrink-0" /> Booking terkirim. Silakan hubungi bengkel melalui WhatsApp jika perlu mengubah jadwal.
            </p>
          )}
          {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700" htmlFor="booking-name">Nama pelanggan</label>
            <input id="booking-name" required value={form.customerName} onChange={(event) => update('customerName', event.target.value)} className={inputClass} autoComplete="name" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700" htmlFor="booking-whatsapp">No. WhatsApp</label>
              <input id="booking-whatsapp" required type="tel" value={form.whatsapp} onChange={(event) => update('whatsapp', event.target.value)} className={inputClass} autoComplete="tel" placeholder="08xx atau +628xx" />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700" htmlFor="booking-plate">Plat nomor motor</label>
              <input id="booking-plate" required value={form.plateNumber} onChange={(event) => update('plateNumber', event.target.value.toUpperCase())} className={inputClass} />
            </div>
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700" htmlFor="booking-bike">Tipe motor</label>
            <input id="booking-bike" required value={form.bikeType} onChange={(event) => update('bikeType', event.target.value)} className={inputClass} placeholder="Contoh: Honda Beat 2022" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700" htmlFor="booking-date">Tanggal kedatangan</label>
              <input id="booking-date" required type="date" min={new Date().toISOString().slice(0, 10)} value={form.date} onChange={(event) => update('date', event.target.value)} className={inputClass} />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700" htmlFor="booking-time">Jam kedatangan</label>
              <input id="booking-time" required type="time" value={form.time} onChange={(event) => update('time', event.target.value)} className={inputClass} />
            </div>
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700" htmlFor="booking-complaint">Keluhan servis</label>
            <textarea id="booking-complaint" required rows={3} value={form.complaint} onChange={(event) => update('complaint', event.target.value)} className={inputClass} placeholder="Jelaskan keluhan atau servis yang dibutuhkan" />
          </div>
          <button disabled={saving} type="submit" className="w-full rounded-xl bg-amber-500 px-4 py-3 text-sm font-semibold text-white hover:bg-amber-600 disabled:opacity-60">
            {saving ? 'Mengirim...' : 'Kirim Booking'}
          </button>
          <p className="text-center text-xs text-slate-400">Mode data: {mode === 'ONLINE' ? 'Cloud' : 'Lokal'}</p>
        </form>
      </section>
    </main>
  );
}
