import Dexie from 'dexie';
import { createSeedBookings, createSeedPurchases, createSeedTransactions, seedSparepart, seedJasa } from '../data/seed';

export const db = new Dexie('bengkelPosDb');

const stores = {
  items: '++id, type, name, sku',
  transactions: '++id, date',
  settings: 'id',
  opnames: '++id, createdAt',
  offlineItems: 'id, type, name, sku',
  offlineTransactions: 'id, date',
  offlineSettings: 'id',
  offlineOpnames: 'id, createdAt',
};

db.version(1).stores({
  items: '++id, type, name, sku',
  transactions: '++id, date',
  settings: 'id',
});
db.version(2).stores(stores);
db.version(3).stores({
  ...stores,
  authAccounts: 'id, username, role',
});
db.version(4).stores({
  ...stores,
  authAccounts: 'id, username, role',
  plans: 'id',
  shiftClosings: '++id, date, createdAt',
});
db.version(5).stores({
  ...stores,
  offlinePurchases: 'id, poNumber, date, status, dueDate',
  authAccounts: 'id, username, role',
  plans: 'id',
  shiftClosings: '++id, date, createdAt',
  purchases: '++id, poNumber, date, status, dueDate',
  offlinePurchases: 'id, poNumber, date, status, dueDate',
});
db.version(6).stores({
  ...stores,
  authAccounts: 'id, username, role',
  plans: 'id',
  shiftClosings: '++id, date, createdAt',
  purchases: '++id, poNumber, date, status, dueDate',
  offlinePurchases: 'id, poNumber, date, status, dueDate',
  bookings: '++id, date, status, createdAt',
  offlineBookings: 'id, date, status, createdAt',
  branches: '++id, name',
  offlineBranches: 'id, name',
  branchStocks: '[branchName+itemId], branchName, itemId',
  offlineBranchStocks: '[branchName+itemId], branchName, itemId',
  transfers: '++id, transferNumber, date, fromBranchName, toBranchName',
  offlineTransfers: 'id, transferNumber, date, fromBranchName, toBranchName',
});
db.version(7).stores({
  ...stores,
  authAccounts: 'id, username, role',
  plans: 'id',
  shiftClosings: '++id, date, createdAt',
  purchases: '++id, poNumber, date, status, dueDate',
  offlinePurchases: 'id, poNumber, date, status, dueDate',
  bookings: '++id, date, status, createdAt',
  offlineBookings: 'id, date, status, createdAt',
  branches: '++id, name',
  offlineBranches: 'id, name',
  branchStocks: '[branchName+itemId], branchName, itemId',
  offlineBranchStocks: '[branchName+itemId], branchName, itemId',
  transfers: '++id, transferNumber, date, fromBranchName, toBranchName',
  offlineTransfers: 'id, transferNumber, date, fromBranchName, toBranchName',
}).upgrade(async (transaction) => {
  await transaction.table('bookings').toCollection().modify((booking) => {
    if (booking.status === 'PENDING') booking.status = 'NEW';
  });
});

function defaultSettings(seedDemoTransactions = true) {
  return {
    id: 1,
    name: 'Bengkel Motor Jaya',
    address: 'Jl. Raya Merdeka No. 10, Jakarta',
    phone: '0812-3456-7890',
    logo: '',
    footerNote: 'Terima kasih atas kepercayaan Anda',
    seedDemoTransactions,
  };
}

async function removeDuplicateItems(itemTable, transactionTable, opnameTable, purchaseTable) {
  const items = await itemTable.toArray();
  const canonicalBySku = new Map();
  const duplicateIds = [];
  const replacementIds = new Map();
  for (const item of items) {
    const sku = item.sku?.trim().toLowerCase();
    if (!sku) continue;
    const canonical = canonicalBySku.get(sku);
    if (canonical) {
      duplicateIds.push(item.id);
      replacementIds.set(item.id, canonical.id);
    } else {
      canonicalBySku.set(sku, item);
    }
  }
  if (!duplicateIds.length) return;

  const transactions = await transactionTable.toArray();
  for (const transaction of transactions) {
    let changed = false;
    const lines = transaction.items?.map((line) => {
      const replacementId = replacementIds.get(line.itemId);
      if (replacementId === undefined) return line;
      changed = true;
      return { ...line, itemId: replacementId };
    });
    if (changed) await transactionTable.update(transaction.id, { items: lines });
  }
  if (opnameTable) {
    const opnames = await opnameTable.toArray();
    for (const opname of opnames) {
      const replacementId = replacementIds.get(opname.itemId);
      if (replacementId !== undefined) await opnameTable.update(opname.id, { itemId: replacementId });
    }
  }
  if (purchaseTable) {
    const purchases = await purchaseTable.toArray();
    for (const purchase of purchases) {
      let changed = false;
      const lines = purchase.items?.map((line) => {
        const replacementId = replacementIds.get(line.itemId);
        if (replacementId === undefined) return line;
        changed = true;
        return { ...line, itemId: replacementId };
      });
      if (changed) await purchaseTable.update(purchase.id, { items: lines });
    }
  }
  await itemTable.bulkDelete(duplicateIds);
}

async function performSeed() {
  await db.transaction('rw', db.items, db.transactions, db.settings, db.opnames, db.purchases, db.bookings, async () => {
    await removeDuplicateItems(db.items, db.transactions, db.opnames, db.purchases);
    const itemCount = await db.items.count();
    const transactionCount = await db.transactions.count();
    const isFreshDatabase = itemCount === 0 && transactionCount === 0;
    const existingSkus = new Set((await db.items.toArray()).map((item) => item.sku?.trim().toLowerCase()).filter(Boolean));
    const missingItems = [...seedSparepart, ...seedJasa].filter((item) => !existingSkus.has(item.sku.toLowerCase()));
    if (missingItems.length) {
      await db.items.bulkAdd(missingItems);
    }
    for (const item of await db.items.where('type').equals('jasa').toArray()) {
      if (item.commissionPercent === undefined || item.commissionPercent === null) {
        await db.items.update(item.id, { commissionPercent: 50 });
      }
    }
    let settings = await db.settings.get(1);
    if (!settings) {
      settings = defaultSettings();
      await db.settings.put(settings);
    }
    if (isFreshDatabase && settings.seedDemoTransactions !== false) {
      const items = await db.items.toArray();
      const demoTransactions = createSeedTransactions(items);
      for (const transaction of demoTransactions) {
        const existing = await db.transactions.filter((saved) => saved.code === transaction.code).first();
        if (!existing) await db.transactions.add(transaction);
      }
      if (await db.purchases.count() === 0) {
        const demoPurchases = createSeedPurchases(items);
        for (const purchase of demoPurchases) {
          for (const line of purchase.items) {
            const item = await db.items.get(line.itemId);
            await db.items.update(line.itemId, {
              stock: item.stock + line.qty,
              cost: line.buyPrice,
              buyPrice: line.buyPrice,
            });
          }
          await db.purchases.add(purchase);
        }
      }
      if (await db.bookings.count() === 0) {
        await db.bookings.bulkAdd(createSeedBookings());
      }
    }
  });
  await db.transaction('rw', db.offlineItems, db.offlineTransactions, db.offlineOpnames, db.offlinePurchases, async () => {
    await removeDuplicateItems(db.offlineItems, db.offlineTransactions, db.offlineOpnames, db.offlinePurchases);
  });
}

let seedPromise = null;
export async function seedDatabase() {
  if (!seedPromise) {
    seedPromise = performSeed().finally(() => {
      seedPromise = null;
    });
  }
  return seedPromise;
}

export async function resetForNewClient() {
  await db.transaction('rw', db.items, db.transactions, db.settings, db.opnames, db.shiftClosings, db.purchases, db.bookings, db.branchStocks, db.transfers, async () => {
    await db.items.clear();
    await db.transactions.clear();
    await db.settings.clear();
    await db.opnames.clear();
    await db.shiftClosings.clear();
    await db.purchases.clear();
    await db.bookings.clear();
    await db.branchStocks.clear();
    await db.transfers.clear();
    await db.items.bulkAdd([...seedSparepart, ...seedJasa]);
    await db.settings.put(defaultSettings(false));
  });
}
