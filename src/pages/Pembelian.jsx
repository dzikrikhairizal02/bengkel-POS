import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Plus, Trash2, ReceiptText, CheckCircle2 } from 'lucide-react';
import { db } from '../db/db';
import { savePurchase, settlePurchase } from '../services/dataService';
import { formatCurrency, todayStr } from '../utils/format';
import { DEFAULT_BRANCH_NAME } from '../services/branchService';

const inputClass = 'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm';

function emptyLine() {
  return { itemId: '', qty: '1', buyPrice: '' };
}

function formatPurchaseDate(value) {
  if (!value) return '-';
  return new Date(`${value}T00:00:00`).toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export default function Pembelian({ branchName = DEFAULT_BRANCH_NAME }) {
  const items = useLiveQuery(() => db.items.where('type').equals('sparepart').toArray(), []) || [];
  const purchases = useLiveQuery(() => db.purchases.orderBy('date').reverse().toArray(), []) || [];
  const [activeTab, setActiveTab] = useState('new');
  const [date, setDate] = useState(todayStr());
  const [supplierName, setSupplierName] = useState('');
  const [paymentType, setPaymentType] = useState('TUNAI');
  const [dueDate, setDueDate] = useState('');
  const [notes, setNotes] = useState('');
  const [lines, setLines] = useState([emptyLine()]);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [expandedPurchaseId, setExpandedPurchaseId] = useState(null);
  const [settlingId, setSettlingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const suppliers = useMemo(
    () => [...new Set(purchases.map((purchase) => purchase.supplierName).filter(Boolean))].sort(),
    [purchases],
  );
  const totalAmount = lines.reduce(
    (sum, line) => sum + (Number(line.qty) || 0) * (Number(line.buyPrice) || 0),
    0,
  );
  const filteredPurchases = purchases.filter((purchase) => (
    statusFilter === 'ALL' || purchase.status === statusFilter
  ));

  function updateLine(index, updates) {
    setLines((current) => current.map((line, lineIndex) => (
      lineIndex === index ? { ...line, ...updates } : line
    )));
  }

  function selectItem(index, itemId) {
    const item = items.find((entry) => String(entry.id) === itemId);
    updateLine(index, {
      itemId,
      buyPrice: item ? String(item.buyPrice ?? item.cost ?? '') : '',
    });
  }

  async function handleSave(event) {
    event.preventDefault();
    setError('');
    setSuccess('');
    setSaving(true);
    try {
      await savePurchase({
        date,
        supplierName,
        paymentType,
        dueDate: paymentType === 'TEMPO' ? dueDate : null,
        notes,
        branchName,
        items: lines.map((line) => ({
          itemId: Number(line.itemId),
          qty: Number(line.qty),
          buyPrice: Number(line.buyPrice),
        })),
      });
      setLines([emptyLine()]);
      setSupplierName('');
      setPaymentType('TUNAI');
      setDueDate('');
      setNotes('');
      setDate(todayStr());
      setSuccess('Faktur pembelian tersimpan dan stok berhasil diperbarui.');
      setActiveTab('history');
      setStatusFilter('ALL');
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleSettle(purchase) {
    setError('');
    setSuccess('');
    setSettlingId(purchase.id);
    try {
      await settlePurchase(purchase.id);
      setSuccess(`Tagihan ${purchase.poNumber} berhasil dilunasi.`);
    } catch (settleError) {
      setError(settleError.message);
    } finally {
      setSettlingId(null);
    }
  }

  return (
    <div className="space-y-6" data-testid="pembelian-page">
      <header>
        <h1 className="text-2xl font-bold text-slate-900">Pembelian / Restok</h1>
        <p className="mt-1 text-sm text-slate-500">Catat kulakan sparepart, pembaruan harga modal, dan tagihan tempo supplier.</p>
      </header>

      {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>}
      {success && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{success}</p>}

      <div className="flex flex-wrap gap-2 border-b border-slate-200">
        <button
          type="button"
          data-testid="purchase-new-tab"
          aria-pressed={activeTab === 'new'}
          onClick={() => setActiveTab('new')}
          className={`border-b-2 px-4 py-2.5 text-sm font-semibold ${activeTab === 'new' ? 'border-amber-500 text-amber-700' : 'border-transparent text-slate-500'}`}
        >
          Input Kulakan Baru
        </button>
        <button
          type="button"
          data-testid="purchase-history-tab"
          aria-pressed={activeTab === 'history'}
          onClick={() => setActiveTab('history')}
          className={`flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold ${activeTab === 'history' ? 'border-amber-500 text-amber-700' : 'border-transparent text-slate-500'}`}
        >
          <ReceiptText size={16} /> Riwayat Faktur & Hutang Tempo
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">{purchases.length}</span>
        </button>
      </div>

      {activeTab === 'new' ? (
        <form onSubmit={handleSave} className="max-w-4xl space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="purchase-date" className="mb-1.5 block text-xs font-medium text-slate-600">Tanggal Pembelian</label>
              <input id="purchase-date" data-testid="purchase-date" type="date" required value={date} onChange={(event) => setDate(event.target.value)} className={inputClass} />
            </div>
            <div>
              <label htmlFor="purchase-supplier" className="mb-1.5 block text-xs font-medium text-slate-600">Nama Supplier</label>
              <input
                id="purchase-supplier"
                data-testid="purchase-supplier"
                list="known-suppliers"
                required
                value={supplierName}
                onChange={(event) => setSupplierName(event.target.value)}
                placeholder="Pilih atau ketik nama supplier"
                className={inputClass}
              />
              <datalist id="known-suppliers">
                {['Astra Otoparts', 'Distributor Oli Jaya', ...suppliers].filter((value, index, list) => list.indexOf(value) === index).map((supplier) => (
                  <option key={supplier} value={supplier} />
                ))}
              </datalist>
            </div>
            <div>
              <label htmlFor="purchase-payment-type" className="mb-1.5 block text-xs font-medium text-slate-600">Metode Pembayaran</label>
              <select id="purchase-payment-type" data-testid="purchase-payment-type" value={paymentType} onChange={(event) => setPaymentType(event.target.value)} className={inputClass}>
                <option value="TUNAI">Tunai</option>
                <option value="TEMPO">Tempo</option>
              </select>
            </div>
            {paymentType === 'TEMPO' && (
              <div>
                <label htmlFor="purchase-due-date" className="mb-1.5 block text-xs font-medium text-slate-600">Tanggal Jatuh Tempo</label>
                <input id="purchase-due-date" data-testid="purchase-due-date" type="date" required value={dueDate} onChange={(event) => setDueDate(event.target.value)} className={inputClass} />
              </div>
            )}
          </div>

          <section className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-semibold text-slate-800">Rincian Sparepart</h2>
              <button
                type="button"
                data-testid="purchase-add-line"
                onClick={() => setLines((current) => [...current, emptyLine()])}
                className="flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Plus size={14} /> Tambah Barang
              </button>
            </div>
            {lines.map((line, index) => {
              const selectedIds = new Set(lines.filter((_, lineIndex) => lineIndex !== index).map((entry) => entry.itemId));
              const subtotal = (Number(line.qty) || 0) * (Number(line.buyPrice) || 0);
              return (
                <div key={index} data-testid={`purchase-line-${index}`} className="grid gap-2 rounded-xl border border-slate-200 p-3 sm:grid-cols-[minmax(0,1.8fr)_100px_minmax(130px,1fr)_auto] sm:items-end">
                  <div>
                    <label htmlFor={`purchase-item-${index}`} className="mb-1 block text-[11px] font-medium text-slate-500">Sparepart</label>
                    <select
                      id={`purchase-item-${index}`}
                      data-testid={`purchase-item-${index}`}
                      required
                      value={line.itemId}
                      onChange={(event) => selectItem(index, event.target.value)}
                      className={inputClass}
                    >
                      <option value="">Pilih sparepart</option>
                      {items.filter((item) => !selectedIds.has(String(item.id))).map((item) => (
                        <option key={item.id} value={item.id}>{item.name} · Stok {item.stock}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor={`purchase-qty-${index}`} className="mb-1 block text-[11px] font-medium text-slate-500">Qty Masuk</label>
                    <input id={`purchase-qty-${index}`} data-testid={`purchase-qty-${index}`} required type="number" min="1" step="1" value={line.qty} onChange={(event) => updateLine(index, { qty: event.target.value })} className={inputClass} />
                  </div>
                  <div>
                    <label htmlFor={`purchase-price-${index}`} className="mb-1 block text-[11px] font-medium text-slate-500">Harga Beli Satuan</label>
                    <input id={`purchase-price-${index}`} data-testid={`purchase-price-${index}`} required type="number" min="0" step="1" value={line.buyPrice} onChange={(event) => updateLine(index, { buyPrice: event.target.value })} placeholder="Rp" className={inputClass} />
                    <p className="mt-1 text-right text-[11px] text-slate-500">Subtotal {formatCurrency(subtotal)}</p>
                  </div>
                  <button
                    type="button"
                    aria-label={`Hapus sparepart baris ${index + 1}`}
                    data-testid={`purchase-remove-line-${index}`}
                    disabled={lines.length === 1}
                    onClick={() => setLines((current) => current.filter((_, lineIndex) => lineIndex !== index))}
                    className="flex h-10 items-center justify-center rounded-lg px-3 text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              );
            })}
          </section>

          <div>
            <label htmlFor="purchase-notes" className="mb-1.5 block text-xs font-medium text-slate-600">Catatan (opsional)</label>
            <textarea id="purchase-notes" data-testid="purchase-notes" value={notes} onChange={(event) => setNotes(event.target.value)} rows={2} placeholder="Nomor faktur supplier atau catatan lainnya" className={inputClass} />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
            <div>
              <p className="text-xs text-slate-500">Nomor PO dibuat otomatis saat disimpan.</p>
              <p className="mt-1 text-sm text-slate-600">Total Pembelian</p>
              <p data-testid="purchase-total" className="text-xl font-bold text-slate-900">{formatCurrency(totalAmount)}</p>
            </div>
            <button type="submit" data-testid="purchase-save-btn" disabled={saving} className="flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 font-semibold text-white hover:bg-amber-600 disabled:opacity-50">
              <CheckCircle2 size={17} /> {saving ? 'Menyimpan...' : 'Simpan Pembelian & Restok'}
            </button>
          </div>
        </form>
      ) : (
        <section className="space-y-4" data-testid="purchase-history">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-semibold text-slate-900">Faktur Pembelian</h2>
              <p className="mt-1 text-xs text-slate-500">Daftar pembelian dan hutang tempo supplier.</p>
            </div>
            <select aria-label="Filter status faktur" data-testid="purchase-status-filter" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm">
              <option value="ALL">Semua Status</option>
              <option value="LUNAS">Lunas</option>
              <option value="BELUM_LUNAS">Belum Lunas</option>
            </select>
          </div>

          {filteredPurchases.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">Belum ada faktur pada status ini.</div>
          ) : filteredPurchases.map((purchase) => {
            const overdue = purchase.status === 'BELUM_LUNAS' && purchase.dueDate && purchase.dueDate < todayStr();
            const expanded = expandedPurchaseId === purchase.id;
            return (
              <article key={purchase.id} data-testid={`purchase-record-${purchase.id}`} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-slate-500">{purchase.poNumber}</span>
                      <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${
                        purchase.status === 'LUNAS' ? 'bg-emerald-50 text-emerald-700' : overdue ? 'bg-rose-50 text-rose-700' : 'bg-amber-50 text-amber-800'
                      }`}>
                        {purchase.status === 'LUNAS' ? 'Lunas' : overdue ? 'Tempo · Jatuh Tempo Lewat' : 'Tempo / Belum Lunas'}
                      </span>
                    </div>
                    <h3 className="mt-1 truncate font-semibold text-slate-900">{purchase.supplierName}</h3>
                    <p className="mt-1 text-xs text-slate-500">
                      {formatPurchaseDate(purchase.date)} · {purchase.paymentType === 'TEMPO' ? `Jatuh tempo ${formatPurchaseDate(purchase.dueDate)}` : 'Tunai'}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                    <strong className="mr-2 text-sm text-slate-900">{formatCurrency(purchase.totalAmount)}</strong>
                    <button
                      type="button"
                      data-testid={`purchase-details-${purchase.id}`}
                      aria-expanded={expanded}
                      onClick={() => setExpandedPurchaseId(expanded ? null : purchase.id)}
                      className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      {expanded ? 'Tutup Detail' : 'Lihat Detail'}
                    </button>
                    {purchase.status === 'BELUM_LUNAS' && (
                      <button
                        type="button"
                        data-testid={`purchase-settle-${purchase.id}`}
                        disabled={settlingId === purchase.id}
                        onClick={() => handleSettle(purchase)}
                        className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                      >
                        {settlingId === purchase.id ? 'Memproses...' : 'Lunasi Tagihan'}
                      </button>
                    )}
                  </div>
                </div>
                {expanded && (
                  <div className="mt-4 border-t border-slate-100 pt-3">
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[480px] text-left text-xs">
                        <thead className="text-slate-400">
                          <tr>
                            <th className="py-2 font-medium">Sparepart</th>
                            <th className="py-2 text-right font-medium">Qty</th>
                            <th className="py-2 text-right font-medium">Harga Beli</th>
                            <th className="py-2 text-right font-medium">Subtotal</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {purchase.items.map((line, index) => (
                            <tr key={`${line.itemId}-${index}`}>
                              <td className="py-2 font-medium text-slate-700">{line.itemName}</td>
                              <td className="py-2 text-right text-slate-600">{line.qty}</td>
                              <td className="py-2 text-right text-slate-600">{formatCurrency(line.buyPrice)}</td>
                              <td className="py-2 text-right font-semibold text-slate-800">{formatCurrency(line.subtotal)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    {purchase.notes && <p className="mt-3 text-xs text-slate-500">Catatan: {purchase.notes}</p>}
                  </div>
                )}
              </article>
            );
          })}
        </section>
      )}
    </div>
  );
}
