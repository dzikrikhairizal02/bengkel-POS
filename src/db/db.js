import Dexie from 'dexie';
import { seedSparepart, seedJasa } from '../data/seed';

export const db = new Dexie('bengkelPosDb');

db.version(1).stores({
  items: '++id, type, name, sku',
  transactions: '++id, date',
  settings: 'id',
});

export async function seedDatabase() {
  const itemCount = await db.items.count();
  if (itemCount === 0) {
    await db.items.bulkAdd([...seedSparepart, ...seedJasa]);
  }
  const settings = await db.settings.get(1);
  if (!settings) {
    await db.settings.put({
      id: 1,
      name: 'Bengkel Motor Jaya',
      address: 'Jl. Raya Merdeka No. 10, Jakarta',
      phone: '0812-3456-7890',
      logo: '',
      footerNote: 'Terima kasih atas kepercayaan Anda',
    });
  }
}

export async function exportAllData() {
  const [items, transactions, settings] = await Promise.all([
    db.items.toArray(),
    db.transactions.toArray(),
    db.settings.toArray(),
  ]);
  return { items, transactions, settings, exportedAt: new Date().toISOString() };
}

export async function importAllData(data) {
  await db.transaction('rw', db.items, db.transactions, db.settings, async () => {
    await db.items.clear();
    await db.transactions.clear();
    await db.settings.clear();
    if (Array.isArray(data.items)) await db.items.bulkAdd(data.items);
    if (Array.isArray(data.transactions)) await db.transactions.bulkAdd(data.transactions);
    if (Array.isArray(data.settings)) await db.settings.bulkAdd(data.settings);
  });
}
