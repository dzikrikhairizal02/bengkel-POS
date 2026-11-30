export function formatCurrency(value) {
  const num = Number(value) || 0;
  return 'Rp' + num.toLocaleString('id-ID');
}

export function formatDate(dateStr) {
  const d = new Date(dateStr);
  return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function formatDateTime(dateStr) {
  const d = new Date(dateStr);
  return d.toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
}

export function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

export function newId(prefix = 'TRX') {
  return `${prefix}-${Date.now().toString().slice(-8)}`;
}
