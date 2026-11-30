import { useLiveQuery } from 'dexie-react-hooks';
import { DollarSign, Wrench, Boxes, AlertTriangle } from 'lucide-react';
import { db } from '../db/db';
import { formatCurrency, todayStr } from '../utils/format';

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

export default function Dashboard() {
  const items = useLiveQuery(() => db.items.toArray(), []) || [];
  const transactions = useLiveQuery(() => db.transactions.toArray(), []) || [];

  const today = todayStr();
  const todaysTx = transactions.filter((t) => t.date === today);
  const omzetHariIni = todaysTx.reduce((sum, t) => sum + t.total, 0);
  const jumlahServis = todaysTx.length;
  const totalNilaiStok = items
    .filter((i) => i.type === 'sparepart')
    .reduce((sum, i) => sum + (i.stock || 0) * (i.cost || 0), 0);
  const stokMenipis = items.filter(
    (i) => i.type === 'sparepart' && i.minStock != null && i.stock <= i.minStock,
  ).length;

  const last7 = Array.from({ length: 7 }).map((_, idx) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - idx));
    const key = d.toISOString().slice(0, 10);
    const total = transactions.filter((t) => t.date === key).reduce((s, t) => s + t.total, 0);
    return { label: d.toLocaleDateString('id-ID', { weekday: 'short' }), total, isToday: key === today };
  });
  const maxTotal = Math.max(...last7.map((d) => d.total), 1);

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
        <SummaryCard testId="card-menipis" icon={AlertTriangle} label="Stok Menipis" value={stokMenipis} accent="bg-rose-500" />
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm" data-testid="revenue-chart">
        <h2 className="font-semibold text-slate-900 mb-6">Omzet 7 Hari Terakhir</h2>
        <div className="flex items-end justify-between gap-3 h-48">
          {last7.map((d, idx) => (
            <div key={idx} className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
              <span className="text-[11px] text-slate-400">{d.total > 0 ? formatCurrency(d.total) : ''}</span>
              <div
                title={formatCurrency(d.total)}
                className={`w-full rounded-t-lg transition-all ${d.isToday ? 'bg-amber-500' : 'bg-slate-200'}`}
                style={{ height: `${Math.max((d.total / maxTotal) * 100, 4)}%` }}
              />
              <span className={`text-xs font-medium ${d.isToday ? 'text-amber-600' : 'text-slate-500'}`}>{d.label}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
