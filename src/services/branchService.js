import { db } from '../db/db';

export const DEFAULT_BRANCH_NAMES = ['Cabang Pusat', 'Cabang 2'];
export const DEFAULT_BRANCH_NAME = DEFAULT_BRANCH_NAMES[0];
export const ACTIVE_BRANCH_KEY = 'bengkel-pos-active-branch';

export function resolveOperationalBranchName(selectedBranch, branches = []) {
  if (selectedBranch && selectedBranch !== 'all' && branches.some((branch) => branch.name === selectedBranch)) {
    return selectedBranch;
  }
  return branches[0]?.name || DEFAULT_BRANCH_NAME;
}

export async function initializeLocalBranches() {
  return db.transaction('rw', db.items, db.transactions, db.purchases, db.branches, db.branchStocks, async () => {
    for (const name of DEFAULT_BRANCH_NAMES) {
      if (!(await db.branches.where('name').equals(name).first())) await db.branches.add({ name });
    }
    const branches = await db.branches.toArray();
    const primaryBranch = branches.find((branch) => branch.name === DEFAULT_BRANCH_NAME) || branches[0];
    const spareparts = await db.items.where('type').equals('sparepart').toArray();
    for (const item of spareparts) {
      const currentStocks = await db.branchStocks.where('itemId').equals(item.id).toArray();
      for (const branch of branches) {
        const existing = currentStocks.find((row) => row.branchName === branch.name);
        if (existing) continue;
        const stock = currentStocks.length === 0 && branch.id === primaryBranch.id
          ? Number(item.stock) || 0
          : 0;
        await db.branchStocks.put({ branchName: branch.name, itemId: item.id, stock });
      }
    }
    for (const transaction of await db.transactions.toArray()) {
      if (!transaction.branchName) await db.transactions.update(transaction.id, { branchName: primaryBranch.name });
    }
    for (const purchase of await db.purchases.toArray()) {
      if (!purchase.branchName) await db.purchases.update(purchase.id, { branchName: primaryBranch.name });
    }
    return branches;
  });
}
