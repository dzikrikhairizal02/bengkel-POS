import { useLiveQuery } from 'dexie-react-hooks';
import { Link } from 'react-router-dom';
import { DollarSign, Wrench, Boxes, AlertTriangle, ReceiptText } from 'lucide-react';
import { db } from '../db/db';
import { dateKey, formatCurrency, todayStr } from '../utils/format';
import { hasPlanFeature } from '../config/planFeatures';
import { DEFAULT_BRANCH_NAME } from '../services/branchService';

function SummaryCard({ icon: Icon, label, value, accent, testId }) {
  return (
    <div data-testid={testId} className="bg-white rounded-2xl border border-slate-200 p-5 flex items-start gap-4 shadow-sm">
      <div className={`h-11 w-11 rounded-xl flex items-center justify-center ${accent}`}>
        <Icon size={20} className="text-white" />
      </div>
      <div className="min-w-0">
        <p className="text-sm text-slate-500">{label}</p>
        <p className="text-xl font-bold text-slate-900 mt-1 truncate">{value}</p>
      </div>
    </div>
  );
}

export default function Dashboard({ user, activePlan, branchName = 'all' }) {
  const items = useLiveQuery(() => db.items.toArray(), []) || [];
  const branchStocks = useLiveQuery(() => db.branchStocks.toArray(), []) || [];
  const transactions = useLiveQuery(() => db.transactions.toArray(), []) || [];
  const purchases = useLiveQuery(() => db.purchases.toArray(), []) || [];
  const multiBranchEnabled = hasPlanFeature(activePlan, 'multiBranch');
  const showAllBranches = !multiBranchEnabled || branchName === 'all';
  const scopedTransactions = showAllBranches ? transactions : transactions.filter((transaction) => (
    (transaction.branchName || DEFAULT_BRANCH_NAME) === branchName
  ));
  const paidTransactions = scopedTransactions.filter((transaction) => (transaction.status || 'paid') === 'paid');

  const today = todayStr();
  const scopedPurchases = showAllBranches ? purchases : purchases.filter((purchase) => (
    (purchase.branchName || DEFAULT_BRANCH_NAME) === branchName
  ));
  const unpaidPurchases = scopedPurchases.filter((purchase) => purchase.status === 'BELUM_LUNAS');
  const overduePurchases = unpaidPurchases.filter((purchase) => purchase.dueDate && purchase.dueDate < today);
  const todaysTx = paidTransactions.filter((t) => t.date === today);
  const omzetHariIni = todaysTx.reduce((sum, t) => sum + t.total, 0);
  const jumlahServis = todaysTx.length;
  const scopedItems = items.map((item) => ({
    ...item,
    stock: item.type !== 'sparepart' || showAllBranches
      ? item.stock
      : branchStocks.find((row) => row.branchName === branchName && row.itemId === item.id)?.stock
        ?? (branchName === DEFAULT_BRANCH_NAME ? item.stock : 0),
  }));
  const totalNilaiStok = scopedItems
    .filter((i) => i.type === 'sparepart')
    .reduce((sum, i) => sum + (i.stock || 0) * (i.cost || 0), 0);
  const stokMenipis = scopedItems.filter(
    (i) => i.type === 'sparepart' && i.minStock != null && i.stock <= i.minStock,
  ).sort((a, b) => a.stock - b.stock);
  const salesByDate = new Map();
  for (const transaction of paidTransactions) {
    salesByDate.set(transaction.date, (salesByDate.get(transaction.date) || 0) + transaction.total);
  }

  const last7 = Array.from({ length: 7 }).map((_, idx) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - idx));
    const key = dateKey(d);
    const total = salesByDate.get(key) || 0;
    return {
      label: d.toLocaleDateString('id-ID', { weekday: 'short' }),
      date: d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' }),
      total,
      isToday: key === today,
    };
  });
  const maxTotal = Math.max(...last7.map((d) => d.total), 1);
  const compactCurrency = new Intl.NumberFormat('id-ID', { notation: 'compact', maximumFractionDigits: 1 });

  return (
    <div className="space-y-6" data-testid="dashboard-page">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Dashboard</h1>
        <p className="text-sm text-slate-500 mt-1">Ringkasan operasional bengkel hari ini</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <SummaryCard testId="card-omzet" icon={DollarSign} label="Omzet Hari Ini" value={formatCurrency(omzetHariIni)} accent="bg-amber-500" />
        <SummaryCard testId="card-servis" icon={Wrench} label="Jumlah Servis" value={jumlahServis} accent="bg-sky-500" />
        <SummaryCard testId="card-stok" icon={Boxes} label="Total Nilai Stok" value={formatCurrency(totalNilaiStok)} accent="bg-emerald-500" />
        <SummaryCard testId="card-menipis" icon={AlertTriangle} label="Stok Menipis" value={stokMenipis.length} accent="bg-rose-500" />
      </div>

      {user?.role === 'owner' && hasPlanFeature(activePlan, 'supplierPO') && unpaidPurchases.length > 0 && (
        <Link
          to="/pembelian"
          data-testid="dashboard-unpaid-purchases"
          className={`flex items-center justify-between gap-4 rounded-2xl border px-4 py-3 ${
            overduePurchases.length ? 'border-rose-200 bg-rose-50 text-rose-800' : 'border-amber-200 bg-amber-50 text-amber-900'
          }`}
        >
          <span className="flex items-center gap-3">
            <ReceiptText size={20} />
            <span>
              <strong className="block text-sm">{unpaidPurchases.length} tagihan supplier belum lunas</strong>
              <span className="mt-0.5 block text-xs">
                {overduePurchases.length
                  ? `${overduePurchases.length} faktur telah melewati jatuh tempo.`
                  : 'Periksa tanggal jatuh tempo dan lunasi tagihan.'}
              </span>
            </span>
          </span>
          <span className="shrink-0 text-xs font-semibold">Lihat faktur →</span>
        </Link>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.6fr)_minmax(280px,1fr)] gap-6">
        <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm" data-testid="revenue-chart">
          <div className="flex items-start justify-between gap-4 mb-6">
            <div>
              <h2 className="font-semibold text-slate-900">Pendapatan 7 Hari Terakhir</h2>
              <p className="text-xs text-slate-500 mt-1">Ringkasan pendapatan harian</p>
            </div>
            <span className="text-xs font-medium text-amber-600">● Hari ini</span>
          </div>
          <div className="grid grid-cols-7 gap-2 sm:gap-4 h-52 items-end">
            {last7.map((day) => (
              <div key={day.date} className="h-full min-w-0 flex flex-col items-center justify-end gap-2">
                <span className="text-[10px] sm:text-xs font-medium text-slate-500 truncate max-w-full" title={formatCurrency(day.total)}>
                  {day.total > 0 ? `Rp${compactCurrency.format(day.total)}` : ''}
                </span>
                <div className="w-full h-36 flex items-end rounded-t-md bg-slate-50 overflow-hidden">
                  <div
                    role="img"
                    aria-label={`${day.date}: ${formatCurrency(day.total)}`}
                    title={`${day.date}: ${formatCurrency(day.total)}`}
                    className={`w-full rounded-t-md transition-all ${day.isToday ? 'bg-amber-500' : 'bg-sky-400'}`}
                    style={{ height: `${day.total ? Math.max((day.total / maxTotal) * 100, 4) : 2}%` }}
                  />
                </div>
                <span className={`text-[10px] sm:text-xs text-center leading-tight ${day.isToday ? 'font-semibold text-amber-600' : 'text-slate-500'}`}>
                  <span className="block">{day.label}</span>
                  <span className="block">{day.date}</span>
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm" data-testid="low-stock-list">
          <div className="flex items-start justify-between gap-3 mb-4">
            <div>
              <h2 className="font-semibold text-slate-900">Perlu Restok</h2>
              <p className="text-xs text-slate-500 mt-1">Stok sama dengan atau di bawah batas minimum</p>
            </div>
            <span className="rounded-full bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-600">{stokMenipis.length}</span>
          </div>
          {stokMenipis.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-400">Semua stok dalam kondisi aman.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {stokMenipis.slice(0, 6).map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1">
                  <span className="min-w-0 truncate text-sm font-medium text-slate-700" title={item.name}>{item.name}</span>
                  <span className="shrink-0 rounded-lg bg-rose-50 px-2 py-1 text-xs font-semibold text-rose-600">
                    {item.stock} / min {item.minStock} {item.unit}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
