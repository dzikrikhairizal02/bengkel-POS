import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Plus, ClipboardCheck } from 'lucide-react';
import { db } from '../db/db';
import { formatCurrency, formatDateTime, todayStr } from '../utils/format';
import { DEFAULT_BRANCH_NAME } from '../services/branchService';

const moneyInputClass = 'w-full rounded-lg border border-slate-200 px-3 py-2 text-sm';

export default function TutupShift({ user, branchName = DEFAULT_BRANCH_NAME }) {
  const today = todayStr();
  const transactions = useLiveQuery(() => db.transactions.toArray(), []) || [];
  const history = useLiveQuery(
    async () => (await db.shiftClosings.orderBy('createdAt').reverse().toArray())
      .filter((entry) => (entry.branchName || DEFAULT_BRANCH_NAME) === branchName),
    [branchName],
  ) || [];
  const [openingCash, setOpeningCash] = useState('');
  const [physicalCash, setPhysicalCash] = useState('');
  const [expenses, setExpenses] = useState([]);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [saving, setSaving] = useState(false);

  const todaysSales = transactions.filter((transaction) => (
    (transaction.status || 'paid') === 'paid'
    && transaction.date === today
    && (transaction.branchName || DEFAULT_BRANCH_NAME) === branchName
  ));
  const cashSales = todaysSales
    .filter((transaction) => (transaction.paymentMethod || 'cash') === 'cash')
    .reduce((sum, transaction) => sum + Number(transaction.total || 0), 0);
  const nonCashSales = todaysSales
    .filter((transaction) => transaction.paymentMethod === 'non-cash')
    .reduce((sum, transaction) => sum + Number(transaction.total || 0), 0);
  const expenseTotal = expenses.reduce((sum, expense) => sum + (Number(expense.amount) || 0), 0);
  const expectedCash = (Number(openingCash) || 0) + cashSales - expenseTotal;
  const difference = physicalCash === '' ? null : Number(physicalCash) - expectedCash;

  function updateExpense(index, field, value) {
    setExpenses((current) => current.map((expense, expenseIndex) => (
      expenseIndex === index ? { ...expense, [field]: value } : expense
    )));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (openingCash === '' || !Number.isFinite(Number(openingCash)) || Number(openingCash) < 0) {
      setError('Modal awal laci wajib diisi dengan angka nol atau lebih.');
      return;
    }
    if (physicalCash === '' || !Number.isFinite(Number(physicalCash)) || Number(physicalCash) < 0) {
      setError('Jumlah uang fisik di laci wajib diisi dengan angka nol atau lebih.');
      return;
    }
    const enteredExpenses = expenses.filter((expense) => expense.description.trim() || expense.amount !== '');
    if (enteredExpenses.some((expense) => expense.amount === '')) {
      setError('Masukkan nominal untuk setiap pengeluaran yang dicatat.');
      return;
    }
    const savedExpenses = enteredExpenses.map((expense) => ({
      description: expense.description.trim(),
      amount: Number(expense.amount),
    }));
    if (savedExpenses.some((expense) => !expense.description || !Number.isFinite(expense.amount) || expense.amount < 0)) {
      setError('Setiap pengeluaran harus memiliki keterangan dan nominal yang valid.');
      return;
    }
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const savedAt = new Date().toISOString();
      const amountSpent = savedExpenses.reduce((sum, expense) => sum + expense.amount, 0);
      const expected = Number(openingCash) + cashSales - amountSpent;
      const counted = Number(physicalCash);
      const variance = counted - expected;
      const record = {
        date: today,
        createdAt: savedAt,
        cashierName: user.name || user.role,
        branchName,
        openingCash: Number(openingCash),
        cashSales,
        nonCashSales,
        totalSales: cashSales + nonCashSales,
        expenses: savedExpenses,
        expenseTotal: amountSpent,
        expectedCash: expected,
        physicalCash: counted,
        difference: variance,
        result: variance === 0 ? 'pas' : variance > 0 ? 'lebih' : 'kurang',
      };
      await db.shiftClosings.add(record);
      setOpeningCash('');
      setPhysicalCash('');
      setExpenses([]);
      setSuccess('Tutup shift berhasil disimpan.');
    } catch (saveError) {
      setError(`Tutup shift gagal disimpan: ${saveError.message}`);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6" data-testid="shift-closing-page">
      <header>
        <h1 className="text-2xl font-bold text-slate-900">Tutup Shift & Kas</h1>
        <p className="mt-1 text-sm text-slate-500">Rekonsiliasi kas laci cabang {branchName} dan catat pengeluaran operasional hari ini.</p>
      </header>
      {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>}
      {success && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{success}</p>}

      <div className="grid gap-4 sm:grid-cols-3">
        <SummaryCard label="Penjualan Tunai Hari Ini" value={formatCurrency(cashSales)} testId="shift-cash-sales" />
        <SummaryCard label="Penjualan Non-tunai Hari Ini" value={formatCurrency(nonCashSales)} testId="shift-noncash-sales" />
        <SummaryCard label="Total Penjualan Hari Ini" value={formatCurrency(cashSales + nonCashSales)} testId="shift-total-sales" />
      </div>

      <form onSubmit={handleSubmit} className="max-w-3xl space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div>
          <label htmlFor="shift-opening-cash" className="mb-1.5 block text-sm font-medium text-slate-700">Modal Awal Laci</label>
          <input
            id="shift-opening-cash"
            data-testid="shift-opening-cash"
            type="number"
            min="0"
            step="1"
            value={openingCash}
            onChange={(event) => setOpeningCash(event.target.value)}
            placeholder="Contoh: 200000"
            className={moneyInputClass}
          />
        </div>

        <section>
          <div className="mb-2 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-800">Pengeluaran Operasional Harian (Petty Cash)</h2>
              <p className="mt-0.5 text-xs text-slate-500">Contoh: bensin cuci, lem, atau makan mekanik.</p>
            </div>
            <button
              type="button"
              data-testid="shift-add-expense"
              onClick={() => setExpenses((current) => [...current, { description: '', amount: '' }])}
              className="flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Plus size={14} /> Tambah
            </button>
          </div>
          <div className="space-y-2">
            {expenses.map((expense, index) => (
              <div key={index} className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_180px]">
                <input
                  aria-label={`Keterangan pengeluaran ${index + 1}`}
                  data-testid={`shift-expense-description-${index}`}
                  value={expense.description}
                  onChange={(event) => updateExpense(index, 'description', event.target.value)}
                  placeholder="Keterangan pengeluaran"
                  className={moneyInputClass}
                />
                <input
                  aria-label={`Nominal pengeluaran ${index + 1}`}
                  data-testid={`shift-expense-amount-${index}`}
                  type="number"
                  min="0"
                  step="1"
                  value={expense.amount}
                  onChange={(event) => updateExpense(index, 'amount', event.target.value)}
                  placeholder="Nominal (Rp)"
                  className={moneyInputClass}
                />
              </div>
            ))}
            {expenses.length === 0 && <p className="rounded-lg bg-slate-50 px-3 py-3 text-xs text-slate-500">Belum ada pengeluaran yang dicatat.</p>}
          </div>
          <p className="mt-2 text-right text-sm font-semibold text-slate-700">Total pengeluaran: {formatCurrency(expenseTotal)}</p>
        </section>

        <section className="rounded-xl border border-slate-200 bg-slate-50 p-4">
          <label htmlFor="shift-physical-cash" className="mb-1.5 block text-sm font-medium text-slate-700">Jumlah Uang Fisik di Laci</label>
          <input
            id="shift-physical-cash"
            data-testid="shift-physical-cash"
            type="number"
            min="0"
            step="1"
            value={physicalCash}
            onChange={(event) => setPhysicalCash(event.target.value)}
            placeholder="Hitung dan masukkan uang fisik"
            className={moneyInputClass}
          />
          <div className="mt-3 space-y-1 text-sm">
            <p className="flex justify-between gap-3 text-slate-600"><span>Uang kas seharusnya</span><strong data-testid="shift-expected-cash">{formatCurrency(expectedCash)}</strong></p>
            <p className="flex justify-between gap-3 font-semibold text-slate-800">
              <span>Selisih {difference === null ? '' : difference === 0 ? '(Pas)' : difference > 0 ? '(Lebih)' : '(Kurang)'}</span>
              <strong data-testid="shift-difference" className={difference === null ? 'text-slate-500' : difference === 0 ? 'text-emerald-700' : difference > 0 ? 'text-sky-700' : 'text-rose-700'}>
                {difference === null ? 'Belum dihitung' : formatCurrency(Math.abs(difference))}
              </strong>
            </p>
          </div>
        </section>

        <button
          type="submit"
          data-testid="shift-save-btn"
          disabled={saving}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 font-semibold text-white hover:bg-amber-600 disabled:opacity-50 sm:w-auto"
        >
          <ClipboardCheck size={17} /> {saving ? 'Menyimpan...' : 'Simpan Tutup Shift'}
        </button>
      </form>

      <section className="space-y-3" data-testid="shift-closing-history">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Riwayat Tutup Shift</h2>
          <p className="text-sm text-slate-500">Riwayat tersimpan lokal di IndexedDB perangkat ini.</p>
        </div>
        {history.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">Belum ada riwayat tutup shift.</div>
        ) : (
          <div className="space-y-3">
            {history.map((entry) => (
              <article key={entry.id} data-testid={`shift-history-${entry.id}`} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="font-semibold text-slate-800">{new Date(`${entry.date}T00:00:00`).toLocaleDateString('id-ID')} · {entry.cashierName}</h3>
                    <p className="mt-0.5 text-xs text-slate-400">{formatDateTime(entry.createdAt)}</p>
                  </div>
                  <span className={`rounded-full px-2.5 py-1 text-xs font-bold uppercase ${
                    entry.result === 'pas' ? 'bg-emerald-50 text-emerald-700' : entry.result === 'lebih' ? 'bg-sky-50 text-sky-700' : 'bg-rose-50 text-rose-700'
                  }`}>
                    {entry.result} · {formatCurrency(Math.abs(entry.difference))}
                  </span>
                </div>
                <div className="mt-3 grid gap-2 text-xs text-slate-600 sm:grid-cols-3">
                  <p>Modal awal: <strong>{formatCurrency(entry.openingCash)}</strong></p>
                  <p>Tunai / non-tunai: <strong>{formatCurrency(entry.cashSales)} / {formatCurrency(entry.nonCashSales)}</strong></p>
                  <p>Uang fisik: <strong>{formatCurrency(entry.physicalCash)}</strong></p>
                </div>
                {entry.expenses?.length > 0 && (
                  <p className="mt-2 text-xs text-slate-500">
                    Pengeluaran: {entry.expenses.map((expense) => `${expense.description} (${formatCurrency(expense.amount)})`).join(', ')}
                  </p>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function SummaryCard({ label, value, testId }) {
  return (
    <div data-testid={testId} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <p className="text-sm text-slate-500">{label}</p>
      <p className="mt-1 text-xl font-bold text-slate-900">{value}</p>
    </div>
  );
}
