import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { ArrowLeftRight, PackageCheck } from 'lucide-react';
import { db } from '../db/db';
import { transferBranchStock } from '../services/dataService';
import { DEFAULT_BRANCH_NAME } from '../services/branchService';

const inputClass = 'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm';

export default function TransferStok({ branchName = DEFAULT_BRANCH_NAME }) {
  const branches = useLiveQuery(() => db.branches.orderBy('name').toArray(), []) || [];
  const items = useLiveQuery(() => db.items.where('type').equals('sparepart').toArray(), []) || [];
  const stocks = useLiveQuery(() => db.branchStocks.toArray(), []) || [];
  const transfers = useLiveQuery(() => db.transfers.orderBy('date').reverse().toArray(), []) || [];
  const [itemId, setItemId] = useState('');
  const [qty, setQty] = useState('1');
  const [fromBranchName, setFromBranchName] = useState(branchName);
  const [toBranchName, setToBranchName] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  useEffect(() => {
    if (branchName !== 'all') setFromBranchName(branchName);
  }, [branchName]);

  const selectedItem = items.find((item) => String(item.id) === itemId);
  const available = selectedItem
    ? stocks.find((row) => row.itemId === selectedItem.id && row.branchName === fromBranchName)?.stock
      ?? (fromBranchName === DEFAULT_BRANCH_NAME ? selectedItem.stock : 0)
    : 0;

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setSuccess('');
    setSaving(true);
    try {
      await transferBranchStock({ itemId: Number(itemId), qty: Number(qty), fromBranchName, toBranchName, notes });
      setSuccess(`Transfer ${selectedItem?.name || 'stok'} berhasil dicatat.`);
      setQty('1');
      setNotes('');
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6" data-testid="transfer-stok-page">
      <header>
        <h1 className="text-2xl font-bold text-slate-900">Transfer Stok Cabang</h1>
        <p className="mt-1 text-sm text-slate-500">Pindahkan sparepart antar gudang dan simpan riwayat surat jalan.</p>
      </header>
      {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>}
      {success && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{success}</p>}
      <form onSubmit={handleSubmit} className="max-w-3xl space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-1.5 text-sm font-medium text-slate-700">
            <span>Cabang asal</span>
            <select required value={fromBranchName} onChange={(event) => setFromBranchName(event.target.value)} className={inputClass}>
              {branches.map((branch) => <option key={branch.id} value={branch.name}>{branch.name}</option>)}
            </select>
          </label>
          <label className="space-y-1.5 text-sm font-medium text-slate-700">
            <span>Cabang tujuan</span>
            <select required value={toBranchName} onChange={(event) => setToBranchName(event.target.value)} className={inputClass}>
              <option value="">Pilih cabang tujuan</option>
              {branches.filter((branch) => branch.name !== fromBranchName).map((branch) => <option key={branch.id} value={branch.name}>{branch.name}</option>)}
            </select>
          </label>
        </div>
        <label className="block space-y-1.5 text-sm font-medium text-slate-700">
          <span>Sparepart</span>
          <select required value={itemId} onChange={(event) => setItemId(event.target.value)} className={inputClass}>
            <option value="">Pilih sparepart</option>
            {items.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-1.5 text-sm font-medium text-slate-700">
            <span>Jumlah transfer</span>
            <input required min="1" max={available} type="number" step="1" value={qty} onChange={(event) => setQty(event.target.value)} className={inputClass} />
          </label>
          <div className="flex items-end pb-2 text-sm text-slate-500">Stok tersedia: <strong className="ml-1 text-slate-800">{available}</strong></div>
        </div>
        <label className="block space-y-1.5 text-sm font-medium text-slate-700">
          <span>Catatan (opsional)</span>
          <input value={notes} onChange={(event) => setNotes(event.target.value)} className={inputClass} />
        </label>
        <button disabled={saving || !branches.length} type="submit" className="flex items-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-white hover:bg-amber-600 disabled:opacity-60">
          <ArrowLeftRight size={16} /> {saving ? 'Menyimpan...' : 'Simpan Transfer'}
        </button>
      </form>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center gap-2 border-b border-slate-200 px-5 py-4">
          <PackageCheck size={18} className="text-amber-600" />
          <h2 className="font-semibold text-slate-900">Riwayat Surat Jalan Transfer</h2>
        </div>
        {transfers.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-500">Belum ada transfer stok.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr><th className="px-4 py-3">Nomor / Tanggal</th><th className="px-4 py-3">Sparepart</th><th className="px-4 py-3">Asal → Tujuan</th><th className="px-4 py-3 text-right">Qty</th><th className="px-4 py-3">Catatan</th></tr>
              </thead>
              <tbody>
                {transfers.map((transfer) => (
                  <tr key={transfer.id} className="border-t border-slate-100">
                    <td className="px-4 py-3"><strong className="block font-mono text-xs">{transfer.transferNumber}</strong><span className="text-xs text-slate-500">{transfer.date}</span></td>
                    <td className="px-4 py-3 font-medium text-slate-800">{transfer.itemName}</td>
                    <td className="px-4 py-3 text-slate-600">{transfer.fromBranchName} → {transfer.toBranchName}</td>
                    <td className="px-4 py-3 text-right font-semibold">{transfer.qty}</td>
                    <td className="px-4 py-3 text-slate-500">{transfer.notes || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
