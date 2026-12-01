import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Plus, Pencil, Trash2, X, ClipboardCheck, Printer } from 'lucide-react';
import { db } from '../db/db';
import { applyStockOpname, deleteItem, saveItem } from '../services/dataService';
import { formatCurrency } from '../utils/format';
import { DEFAULT_BRANCH_NAME } from '../services/branchService';

const emptyForm = { type: 'sparepart', name: '', sku: '', price: '', cost: '', stock: '', minStock: '', unit: '', commissionPercent: 50 };

export default function Inventori({ branchName = DEFAULT_BRANCH_NAME }) {
  const [tab, setTab] = useState('barang');
  const items = useLiveQuery(() => db.items.toArray(), []) || [];
  const branchStocks = useLiveQuery(() => db.branchStocks.toArray(), []) || [];
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [physicalCounts, setPhysicalCounts] = useState({});
  const [actionError, setActionError] = useState('');
  const getBranchStock = (item) => branchStocks.find((row) => row.itemId === item.id && row.branchName === branchName)?.stock
    ?? (branchName === DEFAULT_BRANCH_NAME ? item.stock : 0);

  function openCreate() {
    setForm(emptyForm);
    setEditId(null);
    setShowForm(true);
  }

  function openEdit(item) {
    setForm({ ...item, stock: getBranchStock(item), commissionPercent: item.commissionPercent ?? 50 });
    setEditId(item.id);
    setShowForm(true);
  }

  async function handleDelete(id) {
    if (!window.confirm('Hapus item ini?')) return;
    try {
      setActionError('');
      await deleteItem(id);
    } catch (error) {
      setActionError(error.message);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const payload = {
      type: form.type,
      name: form.name.trim(),
      sku: form.sku.trim(),
      price: Number(form.price) || 0,
      cost: Number(form.cost) || 0,
      unit: form.unit.trim() || 'Pcs',
      stock: form.type === 'sparepart' ? Number(form.stock) || 0 : null,
      minStock: form.type === 'sparepart' ? Number(form.minStock) || 0 : null,
      commissionPercent: form.type === 'jasa' ? Number(form.commissionPercent ?? 50) : null,
    };
    if (payload.type === 'jasa' && (payload.commissionPercent < 0 || payload.commissionPercent > 100)) {
      setActionError('Komisi mekanik harus antara 0% dan 100%.');
      return;
    }
    try {
      setActionError('');
      await saveItem(payload, editId, branchName);
      setShowForm(false);
    } catch (error) {
      setActionError(error.message);
    }
  }

  const spareparts = items.filter((i) => i.type === 'sparepart');

  async function applyOpname(item) {
    const physical = physicalCounts[item.id];
    if (physical === undefined || physical === '') return;
    try {
      setActionError('');
      await applyStockOpname(item.id, Number(physical), branchName);
      setPhysicalCounts((prev) => ({ ...prev, [item.id]: '' }));
    } catch (error) {
      setActionError(error.message);
    }
  }

  return (
    <div className="space-y-6" data-testid="inventori-page">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Inventori & Stock Opname</h1>
          <p className="text-sm text-slate-500 mt-1">Kelola data barang, jasa, dan selisih stok fisik</p>
        </div>
        {actionError && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{actionError}</p>}
        {tab === 'barang' && (
          <button data-testid="add-item-btn" onClick={openCreate} className="flex items-center gap-2 bg-amber-500 hover:bg-amber-600 text-white font-semibold px-4 py-2.5 rounded-xl">
            <Plus size={16} /> Tambah
          </button>
        )}
        {tab === 'opname' && (
          <button
            data-testid="opname-print-btn"
            onClick={() => window.print()}
            className="no-print flex items-center gap-2 bg-slate-900 hover:bg-slate-800 text-white font-semibold px-4 py-2.5 rounded-xl"
          >
            <Printer size={16} /> Cetak Berita Acara Opname
          </button>
        )}
      </div>

      <div className="flex gap-2 border-b border-slate-200">
        <button data-testid="tab-barang" onClick={() => setTab('barang')} className={`px-4 py-2.5 text-sm font-semibold border-b-2 -mb-px ${tab === 'barang' ? 'border-amber-500 text-amber-600' : 'border-transparent text-slate-500'}`}>Daftar Barang & Jasa</button>
        <button data-testid="tab-opname" onClick={() => setTab('opname')} className={`px-4 py-2.5 text-sm font-semibold border-b-2 -mb-px ${tab === 'opname' ? 'border-amber-500 text-amber-600' : 'border-transparent text-slate-500'}`}>Stock Opname</button>
      </div>

      {tab === 'barang' ? (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto shadow-sm">
          <table className="w-full text-sm" data-testid="items-table">
            <thead>
              <tr className="text-left text-slate-500 border-b border-slate-200">
                <th className="px-4 py-3 font-medium">Nama</th>
                <th className="px-4 py-3 font-medium">Tipe</th>
                <th className="px-4 py-3 font-medium">SKU</th>
                <th className="px-4 py-3 font-medium">Harga Jual</th>
                <th className="px-4 py-3 font-medium">Komisi Jasa</th>
                <th className="px-4 py-3 font-medium">Stok</th>
                <th className="px-4 py-3 font-medium"></th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id} data-testid={`item-row-${item.id}`} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3 font-medium text-slate-800">{item.name}</td>
                  <td className="px-4 py-3">
                    <span className={`text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full ${item.type === 'sparepart' ? 'bg-sky-50 text-sky-600' : 'bg-emerald-50 text-emerald-600'}`}>{item.type}</span>
                  </td>
                  <td className="px-4 py-3 text-slate-500">{item.sku}</td>
                  <td className="px-4 py-3">{formatCurrency(item.price)}</td>
                  <td className="px-4 py-3">{item.type === 'jasa' ? `${item.commissionPercent ?? 50}%` : '-'}</td>
                  <td className="px-4 py-3">
                    {item.type === 'sparepart' ? (
                      <span className={getBranchStock(item) <= item.minStock ? 'text-rose-500 font-semibold' : ''}>{getBranchStock(item)} {item.unit}</span>
                    ) : '-'}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2 justify-end">
                      <button data-testid={`edit-item-${item.id}`} onClick={() => openEdit(item)} className="text-slate-400 hover:text-amber-600"><Pencil size={16} /></button>
                      <button data-testid={`delete-item-${item.id}`} onClick={() => handleDelete(item.id)} className="text-slate-400 hover:text-rose-500"><Trash2 size={16} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="opname-table-wrapper bg-white rounded-2xl border border-slate-200 overflow-x-auto shadow-sm">
          <div id="opname-print-area" className="p-5 sm:p-6">
            <div className="mb-6 text-center">
              <h2 className="text-xl font-bold text-slate-900">Berita Acara Stock Opname</h2>
              <p className="mt-1 text-sm text-slate-500">Tanggal cetak: {new Date().toLocaleString('id-ID')}</p>
            </div>
            <table className="w-full text-sm" data-testid="opname-table">
              <thead>
                <tr className="text-left text-slate-500 border-b border-slate-200">
                  <th className="px-4 py-3 font-medium">Nama Sparepart</th>
                  <th className="px-4 py-3 font-medium">Stok Sistem</th>
                  <th className="px-4 py-3 font-medium">Stok Fisik</th>
                  <th className="px-4 py-3 font-medium">Selisih</th>
                  <th className="no-print px-4 py-3 font-medium"></th>
                </tr>
              </thead>
              <tbody>
                {spareparts.map((item) => {
                  const physical = physicalCounts[item.id];
                  const branchStock = getBranchStock(item);
                  const selisih = physical !== undefined && physical !== '' ? Number(physical) - branchStock : null;
                  return (
                    <tr key={item.id} data-testid={`opname-row-${item.id}`} className="border-b border-slate-100 last:border-0">
                      <td className="px-4 py-3 font-medium text-slate-800">{item.name}</td>
                      <td className="px-4 py-3">{branchStock} {item.unit}</td>
                      <td className="px-4 py-3">
                        <input
                          data-testid={`opname-input-${item.id}`}
                          type="number"
                          value={physical ?? ''}
                          onChange={(e) => setPhysicalCounts((prev) => ({ ...prev, [item.id]: e.target.value }))}
                          className="w-24 px-2 py-1.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-400"
                        />
                      </td>
                      <td className={`px-4 py-3 font-semibold ${selisih > 0 ? 'text-emerald-600' : selisih < 0 ? 'text-rose-500' : 'text-slate-400'}`}>
                        {selisih === null ? '-' : selisih > 0 ? `+${selisih}` : selisih}
                      </td>
                      <td className="no-print px-4 py-3">
                        <button data-testid={`opname-apply-${item.id}`} onClick={() => applyOpname(item)} className="flex items-center gap-1 text-xs font-semibold text-amber-600 hover:text-amber-700">
                          <ClipboardCheck size={14} /> Terapkan
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <div className="mt-12 grid grid-cols-2 gap-12 text-center text-sm">
              <div><p>Petugas Stock Opname</p><div className="mx-auto mt-16 w-40 border-t border-slate-500" /><p>(____________________)</p></div>
              <div><p>Penanggung Jawab</p><div className="mx-auto mt-16 w-40 border-t border-slate-500" /><p>(____________________)</p></div>
            </div>
          </div>
        </div>
      )}

      {showForm && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleSubmit} className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-slate-900">{editId ? 'Edit Item' : 'Tambah Item'}</h3>
              <button type="button" data-testid="item-form-close-btn" onClick={() => setShowForm(false)} className="text-slate-400"><X size={20} /></button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <select data-testid="item-form-type" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className="col-span-2 px-3 py-2 border border-slate-200 rounded-lg text-sm">
                <option value="sparepart">Sparepart</option>
                <option value="jasa">Jasa</option>
              </select>
              <input data-testid="item-form-name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Nama" className="col-span-2 px-3 py-2 border border-slate-200 rounded-lg text-sm" />
              <input data-testid="item-form-sku" value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} placeholder="SKU" className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
              <input data-testid="item-form-unit" value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} placeholder="Satuan" className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
              <input data-testid="item-form-price" required type="number" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} placeholder="Harga Jual" className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
              <input data-testid="item-form-cost" type="number" value={form.cost} onChange={(e) => setForm({ ...form, cost: e.target.value })} placeholder="Harga Modal" className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
              {form.type === 'sparepart' && (
                <>
                  <input data-testid="item-form-stock" type="number" value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} placeholder="Stok" className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
                  <input data-testid="item-form-minstock" type="number" value={form.minStock} onChange={(e) => setForm({ ...form, minStock: e.target.value })} placeholder="Stok Minimal" className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
                </>
              )}
              {form.type === 'jasa' && (
                <label className="col-span-2 text-sm font-medium text-slate-700">
                  Komisi Mekanik (%)
                  <input
                    data-testid="item-form-commission"
                    required
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    value={form.commissionPercent ?? 50}
                    onChange={(e) => setForm({ ...form, commissionPercent: e.target.value })}
                    className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  />
                </label>
              )}
            </div>
            <button data-testid="item-form-submit" type="submit" className="w-full bg-amber-500 hover:bg-amber-600 text-white font-semibold py-2.5 rounded-xl">{editId ? 'Simpan Perubahan' : 'Tambah Item'}</button>
          </form>
        </div>
      )}
    </div>
  );
}
