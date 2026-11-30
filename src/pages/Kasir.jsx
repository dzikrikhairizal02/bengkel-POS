import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Search, Plus, Minus, Trash2, Printer, X, ShoppingCart } from 'lucide-react';
import { db } from '../db/db';
import { formatCurrency, todayStr, newId } from '../utils/format';

export default function Kasir() {
  const items = useLiveQuery(() => db.items.toArray(), []) || [];
  const settings = useLiveQuery(() => db.settings.get(1), []);
  const [query, setQuery] = useState('');
  const [cart, setCart] = useState([]);
  const [customerName, setCustomerName] = useState('');
  const [plateNumber, setPlateNumber] = useState('');
  const [showInvoice, setShowInvoice] = useState(false);
  const [lastTx, setLastTx] = useState(null);
  const [saving, setSaving] = useState(false);

  const filtered = items.filter((i) => i.name.toLowerCase().includes(query.toLowerCase()));
  const total = cart.reduce((s, l) => s + l.subtotal, 0);

  function addToCart(item) {
    setCart((prev) => {
      const existing = prev.find((l) => l.itemId === item.id);
      if (existing) {
        if (item.type === 'sparepart' && existing.qty + 1 > item.stock) return prev;
        return prev.map((l) => (l.itemId === item.id ? { ...l, qty: l.qty + 1, subtotal: (l.qty + 1) * l.price } : l));
      }
      if (item.type === 'sparepart' && item.stock <= 0) return prev;
      return [...prev, { itemId: item.id, name: item.name, type: item.type, price: item.price, qty: 1, subtotal: item.price }];
    });
  }

  function changeQty(itemId, delta) {
    setCart((prev) =>
      prev.map((l) => {
        if (l.itemId !== itemId) return l;
        const stockItem = items.find((i) => i.id === itemId);
        let qty = l.qty + delta;
        if (stockItem?.type === 'sparepart' && qty > stockItem.stock) qty = l.qty;
        if (qty < 1) qty = 1;
        return { ...l, qty, subtotal: qty * l.price };
      }),
    );
  }

  function removeLine(itemId) {
    setCart((prev) => prev.filter((l) => l.itemId !== itemId));
  }

  async function handleSimpan() {
    if (cart.length === 0 || saving) return;
    setSaving(true);
    try {
      const date = todayStr();
      const tx = {
        code: newId('INV'),
        date,
        createdAt: new Date().toISOString(),
        customerName: customerName.trim() || '-',
        plateNumber: plateNumber.trim().toUpperCase() || '-',
        items: cart,
        total,
      };
      const id = await db.transactions.add(tx);
      for (const line of cart) {
        if (line.type === 'sparepart') {
          const item = await db.items.get(line.itemId);
          await db.items.update(line.itemId, { stock: Math.max(0, (item?.stock || 0) - line.qty) });
        }
      }
      setLastTx({ ...tx, id });
      setShowInvoice(true);
      setCart([]);
      setCustomerName('');
      setPlateNumber('');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6" data-testid="kasir-page">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Kasir & Invoice</h1>
        <p className="text-sm text-slate-500 mt-1">Buat transaksi penjualan sparepart & jasa servis</p>
      </div>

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
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 max-h-[480px] overflow-y-auto pr-1">
            {filtered.map((item) => (
              <button
                key={item.id}
                data-testid={`item-pick-${item.id}`}
                onClick={() => addToCart(item)}
                disabled={item.type === 'sparepart' && item.stock <= 0}
                className="text-left bg-white border border-slate-200 rounded-xl p-3 hover:border-amber-400 hover:shadow-sm transition-all disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <span className={`text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full ${item.type === 'sparepart' ? 'bg-sky-50 text-sky-600' : 'bg-emerald-50 text-emerald-600'}`}>
                  {item.type === 'sparepart' ? 'Sparepart' : 'Jasa'}
                </span>
                <p className="text-sm font-semibold text-slate-800 mt-2 line-clamp-2">{item.name}</p>
                <p className="text-sm text-amber-600 font-bold mt-1">{formatCurrency(item.price)}</p>
                {item.type === 'sparepart' && <p className="text-xs text-slate-400 mt-0.5">Stok: {item.stock}</p>}
              </button>
            ))}
            {filtered.length === 0 && <p className="text-sm text-slate-400 col-span-full py-8 text-center">Barang tidak ditemukan</p>}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col h-fit shadow-sm">
          <div className="flex items-center gap-2 mb-4">
            <ShoppingCart size={18} className="text-amber-500" />
            <h2 className="font-semibold text-slate-900">Keranjang</h2>
          </div>
          <div className="space-y-2 mb-4">
            <input data-testid="customer-name-input" value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="Nama pelanggan" className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400" />
            <input data-testid="plate-number-input" value={plateNumber} onChange={(e) => setPlateNumber(e.target.value)} placeholder="Plat motor (cth: B 1234 ABC)" className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400" />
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
          <button
            data-testid="kasir-simpan-btn"
            onClick={handleSimpan}
            disabled={cart.length === 0 || saving}
            className="mt-4 w-full bg-amber-500 hover:bg-amber-600 disabled:opacity-40 disabled:cursor-not-allowed text-white font-semibold py-2.5 rounded-xl transition-colors"
          >
            {saving ? 'Menyimpan...' : 'Simpan & Cetak Invoice'}
          </button>
        </div>
      </div>

      {showInvoice && lastTx && (
        <InvoiceModal tx={lastTx} settings={settings} onClose={() => setShowInvoice(false)} />
      )}
    </div>
  );
}

function InvoiceModal({ tx, settings, onClose }) {
  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 no-print">
      <div className="bg-white rounded-2xl max-w-sm w-full max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 no-print">
          <h3 className="font-semibold text-slate-900">Pratinjau Invoice</h3>
          <button data-testid="invoice-close-btn" onClick={onClose} className="text-slate-400"><X size={20} /></button>
        </div>
        <div id="invoice-print-area" className="p-5 font-mono text-xs text-slate-800">
          <div className="text-center mb-3">
            <p className="font-bold text-sm">{settings?.name || 'Bengkel Motor'}</p>
            <p>{settings?.address}</p>
            <p>{settings?.phone}</p>
          </div>
          <div className="border-t border-dashed border-slate-400 my-2" />
          <p>No: {tx.code}</p>
          <p>Tanggal: {new Date(tx.createdAt).toLocaleString('id-ID')}</p>
          <p>Pelanggan: {tx.customerName}</p>
          <p>Plat: {tx.plateNumber}</p>
          <div className="border-t border-dashed border-slate-400 my-2" />
          {tx.items.map((l, idx) => (
            <div key={idx} className="mb-1">
              <p>{l.name}</p>
              <div className="flex justify-between"><span>{l.qty} x {formatCurrency(l.price)}</span><span>{formatCurrency(l.subtotal)}</span></div>
            </div>
          ))}
          <div className="border-t border-dashed border-slate-400 my-2" />
          <div className="flex justify-between font-bold text-sm"><span>TOTAL</span><span>{formatCurrency(tx.total)}</span></div>
          <div className="border-t border-dashed border-slate-400 my-2" />
          <p className="text-center">{settings?.footerNote}</p>
        </div>
        <div className="px-5 pb-5 no-print">
          <button data-testid="invoice-print-btn" onClick={() => window.print()} className="w-full flex items-center justify-center gap-2 bg-slate-900 text-white py-2.5 rounded-xl font-semibold">
            <Printer size={16} /> Cetak Invoice
          </button>
        </div>
      </div>
    </div>
  );
}
