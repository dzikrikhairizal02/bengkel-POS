import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Search, Plus, Minus, Trash2, Printer, X, ShoppingCart, ClipboardList, Wrench, CheckCircle2, CalendarDays } from 'lucide-react';
import { db } from '../db/db';
import { formatCurrency, todayStr, newId } from '../utils/format';
import { acceptBooking, completeWorkOrder, saveTransaction, updatePendingWorkOrder } from '../services/dataService';
import { hasPlanFeature } from '../config/planFeatures';
import { DEFAULT_BRANCH_NAME } from '../services/branchService';

const vehicleComponents = [
  'Kampas Rem Depan',
  'Kampas Rem Belakang',
  'Ban Depan',
  'Ban Belakang',
  'Oli Mesin',
  'Oli Gardan / Rantai',
  'V-Belt / Gear Set',
  'Aki / Kelistrikan',
  'Busi',
  'Filter Udara',
  'Lampu-lampu',
  'Sokbreker',
];

const inspectionStatuses = [
  { value: 'Aman', selectedClassName: 'border-emerald-600 bg-emerald-600 text-white' },
  { value: 'Perhatian', selectedClassName: 'border-amber-500 bg-amber-500 text-white' },
  { value: 'Wajib Ganti', selectedClassName: 'border-rose-600 bg-rose-600 text-white' },
];

function inspectionStatusLabel(status) {
  return status === 'Perlu Perhatian' ? 'Perhatian' : status;
}

function emptyInspection() {
  return vehicleComponents.map((component) => ({ component, status: '', note: '' }));
}

export default function Kasir({ activePlan, branchName = DEFAULT_BRANCH_NAME }) {
  const items = useLiveQuery(() => db.items.toArray(), []) || [];
  const branchStocks = useLiveQuery(() => db.branchStocks.toArray(), []) || [];
  const transactions = useLiveQuery(() => db.transactions.toArray(), []) || [];
  const bookings = useLiveQuery(() => db.bookings.orderBy('createdAt').reverse().toArray(), []) || [];
  const settings = useLiveQuery(() => db.settings.get(1), []);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [page, setPage] = useState(1);
  const [cart, setCart] = useState([]);
  const [customerName, setCustomerName] = useState('');
  const [plateNumber, setPlateNumber] = useState('');
  const [mechanicName, setMechanicName] = useState('');
  const [complaint, setComplaint] = useState('');
  const [currentKm, setCurrentKm] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [vehicleInspection, setVehicleInspection] = useState(emptyInspection);
  const [inspectionOpen, setInspectionOpen] = useState(false);
  const [editingWorkOrderId, setEditingWorkOrderId] = useState(null);
  const [activeView, setActiveView] = useState('form');
  const [showInvoice, setShowInvoice] = useState(false);
  const [lastTx, setLastTx] = useState(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [acceptingBookingId, setAcceptingBookingId] = useState(null);
  const [bookingError, setBookingError] = useState('');
  const bookingFeature = hasPlanFeature(activePlan, 'onlineBooking');

  function getBranchStock(item) {
    return branchStocks.find((row) => row.branchName === branchName && row.itemId === item.id)?.stock
      ?? (branchName === DEFAULT_BRANCH_NAME ? item.stock : 0);
  }

  const pageSize = 24;
  const filtered = useMemo(() => {
    const search = query.trim().toLowerCase();
    return items.filter((item) => {
      const matchesQuery = !search
        || item.name.toLowerCase().includes(search)
        || (item.sku || '').toLowerCase().includes(search);
      const matchesCategory = category === 'all'
        || (category === 'sparepart' && item.type === 'sparepart')
        || (category === 'jasa' && item.type === 'jasa')
        || (category === 'available' && item.type === 'sparepart' && getBranchStock(item) > 0);
      return matchesQuery && matchesCategory;
    });
  }, [items, branchStocks, branchName, query, category]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const pageItems = filtered.slice((page - 1) * pageSize, page * pageSize);
  const total = cart.reduce((s, l) => s + l.subtotal, 0);
  const inspectionSummary = vehicleInspection.reduce((counts, check) => {
    const status = inspectionStatusLabel(check.status);
    if (status === 'Aman') counts.safe += 1;
    if (status === 'Perhatian') counts.attention += 1;
    if (status === 'Wajib Ganti') counts.replace += 1;
    return counts;
  }, { safe: 0, attention: 0, replace: 0 });
  const hasInspectionResults = Object.values(inspectionSummary).some(Boolean);
  const activeOrders = useMemo(
    () => transactions.filter((transaction) => transaction.status === 'pending'
      && (transaction.branchName || DEFAULT_BRANCH_NAME) === branchName)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    [transactions, branchName],
  );
  const normalizedPlate = plateNumber.replace(/\s+/g, '').toUpperCase();
  const lastVisit = useMemo(() => transactions
    .filter((transaction) => (transaction.status || 'paid') === 'paid'
      && transaction.plateNumber?.replace(/\s+/g, '').toUpperCase() === normalizedPlate)
    .sort((a, b) => new Date(b.createdAt || b.date).getTime() - new Date(a.createdAt || a.date).getTime())[0], [transactions, normalizedPlate]);
  const nextServiceKm = currentKm !== '' && Number.isFinite(Number(currentKm))
    ? Number(currentKm) + 2000
    : null;

  useEffect(() => setPage(1), [query, category]);
  useEffect(() => {
    if (page > pageCount) setPage(pageCount);
  }, [page, pageCount]);
  useEffect(() => {
    if (!inspectionOpen) return undefined;
    function closeOnEscape(event) {
      if (event.key === 'Escape') setInspectionOpen(false);
    }
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [inspectionOpen]);

  function addToCart(item) {
    setCart((prev) => {
      const existing = prev.find((l) => l.itemId === item.id);
      if (existing) {
        if (item.type === 'sparepart' && existing.qty + 1 > getBranchStock(item)) return prev;
        return prev.map((l) => (l.itemId === item.id ? { ...l, qty: l.qty + 1, subtotal: (l.qty + 1) * l.price } : l));
      }
      if (item.type === 'sparepart' && getBranchStock(item) <= 0) return prev;
      return [...prev, {
        itemId: item.id,
        name: item.name,
        type: item.type,
        price: item.price,
        commissionPercent: item.type === 'jasa' ? item.commissionPercent ?? 50 : null,
        qty: 1,
        subtotal: item.price,
      }];
    });
  }

  function changeQty(itemId, delta) {
    setCart((prev) =>
      prev.map((l) => {
        if (l.itemId !== itemId) return l;
        const stockItem = items.find((i) => i.id === itemId);
        let qty = l.qty + delta;
        if (stockItem?.type === 'sparepart' && qty > getBranchStock(stockItem)) qty = l.qty;
        if (qty < 1) qty = 1;
        return { ...l, qty, subtotal: qty * l.price };
      }),
    );
  }

  function removeLine(itemId) {
    setCart((prev) => prev.filter((l) => l.itemId !== itemId));
  }

  function clearTicket() {
    setCart([]);
    setCustomerName('');
    setPlateNumber('');
    setMechanicName('');
    setComplaint('');
    setCurrentKm('');
    setPaymentMethod('cash');
    setVehicleInspection(emptyInspection());
    setInspectionOpen(false);
    setEditingWorkOrderId(null);
  }

  function openWorkOrder(order) {
    setEditingWorkOrderId(order.id);
    setCustomerName(order.customerName === '-' ? '' : order.customerName || '');
    setPlateNumber(order.plateNumber === '-' ? '' : order.plateNumber || '');
    setMechanicName(order.mechanicName === '-' ? '' : order.mechanicName || '');
    setComplaint(order.complaint || '');
    setCurrentKm(order.currentKm ?? '');
    setPaymentMethod(order.paymentMethod || 'cash');
    setVehicleInspection(vehicleComponents.map((component) => {
      const savedCheck = order.vehicleInspection?.find((check) => check.component === component);
      return savedCheck
        ? { ...savedCheck, status: inspectionStatusLabel(savedCheck.status) }
        : { component, status: '', note: '' };
    }));
    setInspectionOpen(false);
    setCart(order.items || []);
    setActiveView('form');
  }

  async function handleAcceptBooking(booking) {
    setBookingError('');
    setAcceptingBookingId(booking.id);
    try {
      await acceptBooking(booking.id, branchName);
      setActiveView('queue');
    } catch (error) {
      setBookingError(error.message);
    } finally {
      setAcceptingBookingId(null);
    }
  }

  async function handleSimpan(status) {
    if (saving) return;
    if (currentKm !== '' && (!Number.isInteger(Number(currentKm)) || Number(currentKm) < 0)) {
      setSaveError('KM saat ini harus berupa bilangan bulat nol atau lebih.');
      return;
    }
    if (status === 'paid' && cart.length === 0) {
      setSaveError('Tambahkan minimal satu item sebelum melunasi transaksi.');
      return;
    }
    if (status === 'pending' && cart.length === 0 && !plateNumber.trim() && !customerName.trim() && !complaint.trim()) {
      setSaveError('Isi plat nomor, nama pelanggan, atau keluhan untuk membuat antrean servis.');
      return;
    }
    setSaving(true);
    try {
      const date = todayStr();
      const editingTransaction = transactions.find((transaction) => transaction.id === editingWorkOrderId);
      const tx = {
        code: editingWorkOrderId
          ? transactions.find((transaction) => transaction.id === editingWorkOrderId)?.code || newId('WO')
          : newId(status === 'pending' ? 'WO' : 'INV'),
        date,
        createdAt: editingWorkOrderId
          ? transactions.find((transaction) => transaction.id === editingWorkOrderId)?.createdAt || new Date().toISOString()
          : new Date().toISOString(),
        customerName: customerName.trim() || '-',
        customerWhatsapp: editingTransaction?.customerWhatsapp || '',
        plateNumber: plateNumber.trim().toUpperCase() || '-',
        bikeType: editingTransaction?.bikeType || '',
        branchName: editingTransaction?.branchName || branchName,
        bookingId: editingTransaction?.bookingId || null,
        mechanicName: mechanicName.trim() || '-',
        complaint: complaint.trim(),
        currentKm: currentKm === '' ? null : Number(currentKm),
        nextServiceKm,
        paymentMethod,
        vehicleInspection: hasPlanFeature(activePlan, 'vehicleInspection')
          ? vehicleInspection
          : editingWorkOrderId
            ? editingTransaction?.vehicleInspection || []
            : [],
        items: cart,
        total,
      };
      let id;
      if (status === 'pending') {
        id = editingWorkOrderId
          ? await updatePendingWorkOrder(editingWorkOrderId, tx)
          : await saveTransaction(tx, 'pending');
        clearTicket();
        setActiveView('queue');
      } else {
        id = editingWorkOrderId
          ? await completeWorkOrder(editingWorkOrderId, tx)
          : await saveTransaction(tx, 'paid');
        setLastTx({ ...tx, id, status: 'paid' });
        setShowInvoice(true);
        clearTicket();
      }
      setSaveError('');
    } catch (error) {
      setSaveError(error.message);
    } finally {
      setSaving(false);
    }
  }

  function startNewTicket() {
    clearTicket();
    setSaveError('');
    setActiveView('form');
  }

  function sendInvoiceToWhatsApp(tx) {
    const lines = [
      `Nota servis ${tx.code}`,
      `Pelanggan: ${tx.customerName}`,
      `Plat nomor: ${tx.plateNumber}`,
      tx.complaint ? `Keluhan: ${tx.complaint}` : '',
      ...tx.items.map((line) => `- ${line.name} x${line.qty}: ${formatCurrency(line.subtotal)}`),
      `Total: ${formatCurrency(tx.total)}`,
      tx.nextServiceKm ? `Servis berikutnya: ${Number(tx.nextServiceKm).toLocaleString('id-ID')} km` : '',
    ].filter(Boolean);
    window.open(`https://wa.me/?text=${encodeURIComponent(lines.join('\n'))}`, '_blank', 'noopener,noreferrer');
  }

  return (
    <div className="space-y-6" data-testid="kasir-page">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Kasir & Invoice</h1>
        <p className="text-sm text-slate-500 mt-1">Kelola antrean servis, penjualan sparepart, dan invoice</p>
      </div>
      {saveError && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{saveError}</p>}

      <div className="flex flex-wrap gap-2 border-b border-slate-200">
        <button
          type="button"
          data-testid="kasir-new-ticket-tab"
          onClick={startNewTicket}
          className={`flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold ${activeView === 'form' ? 'border-amber-500 text-amber-700' : 'border-transparent text-slate-500'}`}
        >
          <Wrench size={16} /> {editingWorkOrderId ? 'Edit Tiket Servis' : 'Tiket Baru'}
        </button>
        <button
          type="button"
          data-testid="kasir-queue-tab"
          onClick={() => setActiveView('queue')}
          className={`flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold ${activeView === 'queue' ? 'border-amber-500 text-amber-700' : 'border-transparent text-slate-500'}`}
        >
          <ClipboardList size={16} /> Antrean Servis Aktif
          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-800">{activeOrders.length}</span>
        </button>
        {bookingFeature && (
          <button
            type="button"
            data-testid="kasir-booking-tab"
            onClick={() => setActiveView('booking')}
            className={`flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold ${activeView === 'booking' ? 'border-amber-500 text-amber-700' : 'border-transparent text-slate-500'}`}
          >
            <CalendarDays size={16} /> Booking Online
            <span className="rounded-full bg-sky-100 px-2 py-0.5 text-xs text-sky-800">{bookings.filter((booking) => ['NEW', 'PENDING'].includes(booking.status)).length}</span>
          </button>
        )}
      </div>

      {activeView === 'booking' && bookingFeature ? (
        <section className="space-y-3" data-testid="online-bookings">
          {bookingError && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{bookingError}</p>}
          {bookings.filter((booking) => ['NEW', 'PENDING'].includes(booking.status)).length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-12 text-center text-sm text-slate-500">Belum ada booking baru.</div>
          ) : bookings.filter((booking) => ['NEW', 'PENDING'].includes(booking.status)).map((booking) => (
            <article key={booking.id} data-testid={`online-booking-${booking.id}`} className="rounded-2xl border border-sky-200 bg-white p-4 shadow-sm">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-bold uppercase text-sky-800">Booking Baru</span>
                    <span className="text-xs text-slate-500">{booking.date} · {booking.time}</span>
                  </div>
                  <h2 className="mt-2 font-semibold text-slate-900">{booking.customerName} · {booking.plateNumber}</h2>
                  <p className="mt-1 text-sm text-slate-600">{booking.bikeType} · WhatsApp {booking.whatsapp}</p>
                  <p className="mt-2 text-sm text-slate-700">{booking.complaint}</p>
                </div>
                <button
                  type="button"
                  disabled={acceptingBookingId === booking.id}
                  onClick={() => handleAcceptBooking(booking)}
                  className="shrink-0 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-white hover:bg-amber-600 disabled:opacity-60"
                >
                  {acceptingBookingId === booking.id ? 'Memproses...' : 'Terima ke Antrean Servis (Work Order)'}
                </button>
              </div>
            </article>
          ))}
        </section>
      ) : activeView === 'queue' ? (
        <section className="space-y-3" data-testid="active-work-orders">
          {activeOrders.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-12 text-center text-sm text-slate-500">
              Tidak ada antrean servis aktif.
            </div>
          ) : activeOrders.map((order) => (
            <article key={order.id} data-testid={`work-order-${order.id}`} className="flex flex-col gap-4 rounded-2xl border border-amber-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-semibold text-slate-500">{order.code}</span>
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-800">Dikerjakan</span>
                </div>
                <h2 className="mt-1 truncate font-semibold text-slate-900">
                  {order.plateNumber !== '-' ? order.plateNumber : 'Tanpa plat'} · {order.customerName}
                </h2>
                <p className="mt-1 truncate text-sm text-slate-600">{order.complaint || 'Tidak ada catatan keluhan'}</p>
                <p className="mt-1 text-xs text-slate-400">
                  Mekanik: {order.mechanicName || '-'} · {order.currentKm != null ? `${Number(order.currentKm).toLocaleString('id-ID')} km · ` : ''}{order.items?.length || 0} item · {formatCurrency(order.total)}
                </p>
              </div>
              <button
                type="button"
                data-testid={`open-work-order-${order.id}`}
                onClick={() => openWorkOrder(order)}
                className="flex shrink-0 items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-white hover:bg-amber-600"
              >
                <Wrench size={16} /> Buka & Lanjutkan
              </button>
            </article>
          ))}
        </section>
      ) : (
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-4">
          <div className="relative">
            <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              data-testid="kasir-search-input"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari barang atau jasa..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
            />
          </div>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filter kategori item">
            {[
              ['all', 'Semua'],
              ['sparepart', 'Sparepart'],
              ['jasa', 'Jasa'],
              ['available', 'Stok Tersedia'],
            ].map(([value, label]) => (
              <button
                key={value}
                type="button"
                data-testid={`kasir-filter-${value}`}
                aria-pressed={category === value}
                onClick={() => setCategory(value)}
                className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  category === value
                    ? 'border-amber-500 bg-amber-500 text-white'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-amber-300'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Menampilkan {filtered.length ? (page - 1) * pageSize + 1 : 0}–{Math.min(page * pageSize, filtered.length)} dari {filtered.length} item</span>
            <span>{pageSize} item per halaman</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2 max-h-[540px] overflow-y-auto pr-1">
            {pageItems.map((item) => (
              <button
                key={item.id}
                data-testid={`item-pick-${item.id}`}
                onClick={() => addToCart(item)}
                disabled={item.type === 'sparepart' && getBranchStock(item) <= 0}
                className="min-w-0 rounded-lg border border-slate-200 bg-white p-2.5 text-left transition-colors hover:border-amber-400 hover:bg-amber-50/30 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-mono text-[10px] text-slate-400">{item.sku || 'Tanpa kode'}</span>
                  <span className={`shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-semibold uppercase ${item.type === 'sparepart' ? 'bg-sky-50 text-sky-600' : 'bg-emerald-50 text-emerald-600'}`}>
                    {item.type === 'sparepart' ? 'Sparepart' : 'Jasa'}
                  </span>
                </div>
                <p className="mt-1 truncate text-xs font-semibold text-slate-800" title={item.name}>{item.name}</p>
                <div className="mt-1.5 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-amber-700">{formatCurrency(item.price)}</span>
                  <span className={`text-[10px] ${item.type === 'jasa' ? 'text-slate-400' : getBranchStock(item) > 0 ? 'text-slate-500' : 'text-rose-600'}`}>
                    {item.type === 'sparepart' ? `Stok ${getBranchStock(item)}` : 'Non-stok'}
                  </span>
                </div>
              </button>
            ))}
            {filtered.length === 0 && <p className="col-span-full py-8 text-center text-sm text-slate-400">Barang tidak ditemukan</p>}
          </div>
          {pageCount > 1 && (
            <nav className="flex items-center justify-center gap-3" aria-label="Halaman katalog">
              <button
                type="button"
                data-testid="kasir-page-previous"
                disabled={page === 1}
                onClick={() => setPage((current) => Math.max(1, current - 1))}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 disabled:opacity-40"
              >
                Sebelumnya
              </button>
              <span className="text-xs text-slate-500">Halaman {page} / {pageCount}</span>
              <button
                type="button"
                data-testid="kasir-page-next"
                disabled={page === pageCount}
                onClick={() => setPage((current) => Math.min(pageCount, current + 1))}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 disabled:opacity-40"
              >
                Berikutnya
              </button>
            </nav>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col h-fit shadow-sm">
          <div className="flex items-center gap-2 mb-4">
            <ShoppingCart size={18} className="text-amber-500" />
            <h2 className="font-semibold text-slate-900">Keranjang</h2>
          </div>
          <div className="space-y-2 mb-4">
            <input data-testid="customer-name-input" value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="Nama pelanggan" className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400" />
            <input data-testid="plate-number-input" value={plateNumber} onChange={(e) => setPlateNumber(e.target.value.toUpperCase())} placeholder="Plat motor (cth: B 1234 ABC)" className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400" />
            {normalizedPlate.length >= 3 && (
              lastVisit ? (
                <div data-testid="vehicle-service-history" className="rounded-lg border border-sky-100 bg-sky-50 px-3 py-2 text-xs text-sky-900">
                  <p className="font-semibold">Riwayat servis terakhir · {new Date(lastVisit.createdAt || lastVisit.date).toLocaleDateString('id-ID')}</p>
                  <p className="mt-0.5">KM {lastVisit.currentKm != null ? Number(lastVisit.currentKm).toLocaleString('id-ID') : '-'} · {lastVisit.complaint || lastVisit.items?.map((line) => line.name).join(', ') || 'Tanpa catatan'}</p>
                </div>
              ) : (
                <p data-testid="vehicle-service-history-empty" className="px-1 text-xs text-slate-400">Belum ada riwayat servis untuk plat ini.</p>
              )
            )}
            <input data-testid="mechanic-name-input" value={mechanicName} onChange={(e) => setMechanicName(e.target.value)} placeholder="Nama mekanik" className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400" />
            <textarea
              data-testid="service-complaint-input"
              value={complaint}
              onChange={(e) => setComplaint(e.target.value)}
              placeholder="Keluhan / Catatan Servis"
              rows={2}
              className="w-full resize-y rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
            />
            <div>
              <label htmlFor="current-km" className="mb-1 block text-xs font-medium text-slate-600">KM Saat Ini</label>
              <input
                id="current-km"
                data-testid="current-km-input"
                type="number"
                min="0"
                step="1"
                value={currentKm}
                onChange={(e) => setCurrentKm(e.target.value)}
                placeholder="Contoh: 24500"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
              />
              {nextServiceKm != null && <p data-testid="next-service-km" className="mt-1 text-xs text-emerald-700">Estimasi servis berikutnya: <strong>{nextServiceKm.toLocaleString('id-ID')} km</strong></p>}
            </div>
            {hasPlanFeature(activePlan, 'vehicleInspection') && (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2">
                <p data-testid="vehicle-inspection-summary" className="min-w-0 truncate text-[11px] text-sky-800">
                  {hasInspectionResults
                    ? `Inspeksi: ${inspectionSummary.safe} Aman, ${inspectionSummary.attention} Perhatian, ${inspectionSummary.replace} Wajib Ganti`
                    : 'Inspeksi 12 titik belum dilakukan'}
                </p>
                <button
                  type="button"
                  data-testid="vehicle-inspection-toggle"
                  onClick={() => setInspectionOpen(true)}
                  className="shrink-0 rounded-lg border border-sky-200 bg-white px-3 py-1.5 text-xs font-semibold text-sky-800 hover:bg-sky-100"
                >
                  {hasInspectionResults ? 'Edit' : 'Cek Kondisi Motor'}
                </button>
              </div>
            )}
          </div>
          <div className="flex-1 space-y-3 max-h-64 overflow-y-auto">
            {cart.length === 0 && <p className="text-sm text-slate-400 text-center py-8">Belum ada item dipilih</p>}
            {cart.map((l) => (
              <div key={l.itemId} data-testid={`cart-line-${l.itemId}`} className="flex items-center justify-between gap-2 text-sm">
                <div className="min-w-0">
                  <p className="font-medium text-slate-800 truncate">{l.name}</p>
                  <p className="text-xs text-slate-400">{formatCurrency(l.price)} x {l.qty}</p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button data-testid={`cart-dec-${l.itemId}`} onClick={() => changeQty(l.itemId, -1)} className="h-6 w-6 flex items-center justify-center rounded-md bg-slate-100 text-slate-600"><Minus size={12} /></button>
                  <span className="w-5 text-center">{l.qty}</span>
                  <button data-testid={`cart-inc-${l.itemId}`} onClick={() => changeQty(l.itemId, 1)} className="h-6 w-6 flex items-center justify-center rounded-md bg-slate-100 text-slate-600"><Plus size={12} /></button>
                  <button data-testid={`cart-remove-${l.itemId}`} onClick={() => removeLine(l.itemId)} className="h-6 w-6 flex items-center justify-center rounded-md bg-rose-50 text-rose-500 ml-1"><Trash2 size={12} /></button>
                </div>
              </div>
            ))}
          </div>
          <div className="border-t border-slate-200 mt-4 pt-4 flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">Total</span>
            <span data-testid="kasir-total" className="text-lg font-bold text-slate-900">{formatCurrency(total)}</span>
          </div>
          <div className="mt-3">
            <label htmlFor="payment-method" className="mb-1 block text-xs font-medium text-slate-600">Metode Pembayaran</label>
            <select
              id="payment-method"
              data-testid="payment-method-select"
              value={paymentMethod}
              onChange={(event) => setPaymentMethod(event.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
            >
              <option value="cash">Tunai</option>
              <option value="non-cash">Non-tunai</option>
            </select>
          </div>
          <button
            data-testid="save-work-order-btn"
            onClick={() => handleSimpan('pending')}
            disabled={saving}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-amber-300 bg-amber-50 py-2.5 font-semibold text-amber-800 transition-colors hover:bg-amber-100 disabled:opacity-40"
          >
            <ClipboardList size={17} /> {saving ? 'Menyimpan...' : editingWorkOrderId ? 'Perbarui Antrean (Dikerjakan)' : 'Simpan ke Antrean (Dikerjakan)'}
          </button>
          <button
            data-testid="pay-complete-work-order-btn"
            onClick={() => handleSimpan('paid')}
            disabled={cart.length === 0 || saving}
            className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-2.5 font-semibold text-white transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <CheckCircle2 size={17} /> {saving ? 'Memproses...' : 'Bayar & Cetak Invoice (Lunas)'}
          </button>
        </div>
      </div>
      )}

      {inspectionOpen && hasPlanFeature(activePlan, 'vehicleInspection') && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/60 p-3 sm:p-6"
          onClick={(event) => {
            if (event.target === event.currentTarget) setInspectionOpen(false);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="vehicle-inspection-title"
            data-testid="vehicle-inspection-modal"
            className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
          >
            <header className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4 sm:px-6">
              <div>
                <h2 id="vehicle-inspection-title" className="text-lg font-bold text-slate-900">Cek Kondisi Motor</h2>
                <p className="mt-1 text-sm text-slate-500">Periksa 12 titik, lalu pilih kondisi masing-masing komponen.</p>
              </div>
              <button
                type="button"
                data-testid="vehicle-inspection-close"
                aria-label="Tutup pemeriksaan"
                onClick={() => setInspectionOpen(false)}
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X size={20} />
              </button>
            </header>
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-3 sm:px-6">
              <p className="text-sm font-medium text-slate-700">Pemeriksaan 12 titik</p>
              <button
                type="button"
                data-testid="inspection-set-all-safe"
                onClick={() => setVehicleInspection((current) => current.map((check) => ({
                  ...check,
                  status: 'Aman',
                  note: '',
                })))}
                className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
              >
                Set Semua Aman
              </button>
            </div>
            <div className="grid grid-cols-1 gap-3 overflow-y-auto p-4 sm:grid-cols-2 sm:p-5">
              {vehicleInspection.map((check, index) => (
                <article key={check.component} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                  <h3 className="mb-2 text-sm font-semibold text-slate-800">{check.component}</h3>
                  <div className="flex flex-wrap gap-1.5">
                    {inspectionStatuses.map((status) => {
                      const selected = inspectionStatusLabel(check.status) === status.value;
                      const colorClasses = status.value === 'Aman'
                        ? selected ? status.selectedClassName : 'border-emerald-200 bg-white text-emerald-800 hover:bg-emerald-50'
                        : status.value === 'Perhatian'
                          ? selected ? status.selectedClassName : 'border-amber-200 bg-white text-amber-800 hover:bg-amber-50'
                          : selected ? status.selectedClassName : 'border-rose-200 bg-white text-rose-800 hover:bg-rose-50';
                      return (
                        <button
                          key={status.value}
                          type="button"
                          data-testid={`inspection-status-${index}-${status.value.toLowerCase().replaceAll(' ', '-')}`}
                          aria-pressed={selected}
                          onClick={() => setVehicleInspection((current) => current.map((entry, entryIndex) => (
                            entryIndex === index
                              ? { ...entry, status: status.value, note: status.value === 'Aman' ? '' : entry.note }
                              : entry
                          )))}
                          className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${colorClasses}`}
                        >
                          {status.value}
                        </button>
                      );
                    })}
                  </div>
                  {check.status && (
                    <input
                      aria-label={`Catatan ${check.component}`}
                      data-testid={`inspection-note-${index}`}
                      value={check.note}
                      onChange={(event) => setVehicleInspection((current) => current.map((entry, entryIndex) => (
                        entryIndex === index ? { ...entry, note: event.target.value } : entry
                      )))}
                      placeholder="Catatan singkat (opsional)"
                      className="mt-2 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs"
                    />
                  )}
                </article>
              ))}
            </div>
            <footer className="border-t border-slate-200 px-5 py-4 sm:px-6">
              <button
                type="button"
                data-testid="inspection-save-btn"
                onClick={() => setInspectionOpen(false)}
                className="w-full rounded-xl bg-sky-700 px-4 py-3 text-sm font-semibold text-white hover:bg-sky-800"
              >
                Simpan Hasil Cek
              </button>
            </footer>
          </section>
        </div>
      )}

      {showInvoice && lastTx && (
        <InvoiceModal
          tx={lastTx}
          settings={settings}
          onClose={() => setShowInvoice(false)}
          onSendWhatsApp={() => sendInvoiceToWhatsApp(lastTx)}
        />
      )}
    </div>
  );
}

function InvoiceModal({ tx, settings, onClose, onSendWhatsApp }) {
  const [paperSize, setPaperSize] = useState('thermal');

  return (
    <div className={`invoice-modal invoice-modal-${paperSize} fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 no-print`}>
      <div className={`bg-white rounded-2xl w-full max-h-[90vh] overflow-y-auto ${paperSize === 'a5' ? 'max-w-[158mm]' : 'max-w-sm'}`}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 no-print">
          <div className="flex items-center gap-3">
            <h3 className="font-semibold text-slate-900">Pratinjau Invoice</h3>
            <select
              data-testid="invoice-paper-size"
              aria-label="Ukuran kertas invoice"
              value={paperSize}
              onChange={(e) => setPaperSize(e.target.value)}
              className="rounded-lg border border-slate-200 px-2 py-1.5 text-xs"
            >
              <option value="thermal">Struk Thermal 80mm</option>
              <option value="a5">Nota A5</option>
            </select>
          </div>
          <button data-testid="invoice-close-btn" onClick={onClose} className="text-slate-400"><X size={20} /></button>
        </div>
        <div id="invoice-print-area" className={`invoice-paper invoice-paper-${paperSize} p-5 font-mono text-xs text-slate-800`}>
          <div className="text-center mb-3">
            {settings?.logo && <img src={settings.logo} alt="" className="mx-auto mb-2 max-h-14 max-w-24 object-contain" />}
            <p className="font-bold text-sm">{settings?.name || 'Bengkel Motor'}</p>
            {settings?.address && <p>{settings.address}</p>}
            {settings?.phone && <p>{settings.phone}</p>}
          </div>
          <div className="border-t border-dashed border-slate-400 my-2" />
          <p>No: {tx.code}</p>
          <p>Tanggal: {new Date(tx.createdAt).toLocaleString('id-ID')}</p>
          <p>Pelanggan: {tx.customerName}</p>
          <p>Plat: {tx.plateNumber}</p>
          <p>Mekanik: {tx.mechanicName || '-'}</p>
          {tx.complaint && <p>Keluhan: {tx.complaint}</p>}
          {tx.currentKm != null && <p>KM saat ini: {Number(tx.currentKm).toLocaleString('id-ID')} km</p>}
          {tx.vehicleInspection?.some((check) => check.status) && (
            <>
              <div className="border-t border-dashed border-slate-400 my-2" />
              <p className="mb-1 font-bold">CEK KONDISI MOTOR</p>
              {tx.vehicleInspection.filter((check) => check.status).map((check) => (
                <p key={check.component}>
                  {check.component}: {inspectionStatusLabel(check.status)}{check.note ? ` — ${check.note}` : ''}
                </p>
              ))}
            </>
          )}
          <div className="border-t border-dashed border-slate-400 my-2" />
          {tx.items.map((l, idx) => (
            <div key={idx} className="mb-1">
              <p>{l.name}</p>
              <div className="flex justify-between"><span>{l.qty} x {formatCurrency(l.price)}</span><span>{formatCurrency(l.subtotal)}</span></div>
            </div>
          ))}
          <div className="border-t border-dashed border-slate-400 my-2" />
          <div className="flex justify-between font-bold text-sm"><span>TOTAL</span><span>{formatCurrency(tx.total)}</span></div>
          {tx.nextServiceKm != null && (
            <p className="mt-2 text-center font-semibold">
              Servis berikutnya: {Number(tx.nextServiceKm).toLocaleString('id-ID')} km
            </p>
          )}
          <div className="border-t border-dashed border-slate-400 my-2" />
          {settings?.footerNote && <p className="text-center">{settings.footerNote}</p>}
        </div>
        <div className="px-5 pb-5 no-print">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <button data-testid="invoice-whatsapp-btn" onClick={onSendWhatsApp} className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-2.5 font-semibold text-white hover:bg-emerald-700">
              Kirim ke WhatsApp
            </button>
            <button data-testid="invoice-print-btn" onClick={() => window.print()} className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 py-2.5 font-semibold text-white">
              <Printer size={16} /> Cetak Invoice
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
