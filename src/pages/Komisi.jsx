import { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Coins } from 'lucide-react';
import { db } from '../db/db';
import { formatCurrency } from '../utils/format';

export default function Komisi() {
  const transactions = useLiveQuery(() => db.transactions.toArray(), []) || [];
  const items = useLiveQuery(() => db.items.toArray(), []) || [];
  const report = useMemo(() => {
    const itemsById = new Map(items.map((item) => [item.id, item]));
    const totalsByMechanic = new Map();
    for (const transaction of transactions) {
      if ((transaction.status || 'paid') !== 'paid') continue;
      const mechanic = transaction.mechanicName?.trim() || 'Belum ditentukan';
      for (const line of transaction.items || []) {
        if (line.type !== 'jasa') continue;
        const subtotal = Number(line.subtotal ?? line.price * line.qty) || 0;
        const commissionPercent = Number(
          line.commissionPercent ?? itemsById.get(line.itemId)?.commissionPercent ?? 50,
        );
        const total = totalsByMechanic.get(mechanic) || { mechanic, services: 0, serviceRevenue: 0, commission: 0 };
        total.services += Number(line.qty) || 0;
        total.serviceRevenue += subtotal;
        total.commission += subtotal * commissionPercent / 100;
        totalsByMechanic.set(mechanic, total);
      }
    }
    return [...totalsByMechanic.values()].sort((a, b) => b.commission - a.commission);
  }, [items, transactions]);
  const grandTotal = report.reduce((sum, mechanic) => sum + mechanic.commission, 0);

  return (
    <div className="space-y-6" data-testid="mechanic-commission-page">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Laporan Komisi Mekanik</h1>
        <p className="mt-1 text-sm text-slate-500">Rekap jasa pada transaksi yang sudah lunas.</p>
      </div>

      <section className="flex items-center gap-4 rounded-2xl border border-amber-200 bg-white p-5 shadow-sm">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-500 text-white">
          <Coins size={21} />
        </div>
        <div>
          <p className="text-sm text-slate-500">Total komisi mekanik</p>
          <p data-testid="commission-total" className="mt-1 text-xl font-bold text-slate-900">{formatCurrency(grandTotal)}</p>
        </div>
      </section>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-sm" data-testid="commission-table">
          <thead>
            <tr className="border-b border-slate-200 text-left text-slate-500">
              <th className="px-4 py-3 font-medium">Nama Mekanik</th>
              <th className="px-4 py-3 text-right font-medium">Jasa Dikerjakan</th>
              <th className="px-4 py-3 text-right font-medium">Total Nilai Jasa</th>
              <th className="px-4 py-3 text-right font-medium">Komisi</th>
            </tr>
          </thead>
          <tbody>
            {report.map((mechanic) => (
              <tr key={mechanic.mechanic} data-testid="commission-row" className="border-b border-slate-100 last:border-0">
                <td className="px-4 py-3 font-medium text-slate-800">{mechanic.mechanic}</td>
                <td className="px-4 py-3 text-right">{mechanic.services}</td>
                <td className="px-4 py-3 text-right">{formatCurrency(mechanic.serviceRevenue)}</td>
                <td className="px-4 py-3 text-right font-semibold text-emerald-700">{formatCurrency(mechanic.commission)}</td>
              </tr>
            ))}
            {report.length === 0 && (
              <tr>
                <td colSpan="4" className="px-4 py-10 text-center text-slate-400">Belum ada komisi dari transaksi lunas.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
