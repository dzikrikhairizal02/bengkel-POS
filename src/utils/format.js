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

export function dateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function todayStr() {
  return dateKey(new Date());
}

export function newId(prefix = 'TRX') {
  return `${prefix}-${Date.now().toString().slice(-8)}`;
}
