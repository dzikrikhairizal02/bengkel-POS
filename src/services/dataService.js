import { db, resetForNewClient as resetLocalData, seedDatabase } from '../db/db';
import { getEnvironmentMode } from '../utils/envDetector';
import { requireSupabase } from './supabaseClient';
import { DEFAULT_BRANCH_NAME, initializeLocalBranches } from './branchService';
import { newId } from '../utils/format';

let activeMode = null;
const ACTIVE_MODE_KEY = 'bengkel-pos-data-mode';

function throwIfError(result) {
  if (result.error) throw result.error;
  return result.data;
}

function itemFromCloud(row, localId) {
  return {
    ...(localId ? { id: localId } : {}),
    cloudId: row.id,
    type: row.type,
    name: row.name,
    sku: row.sku,
    price: Number(row.price),
    cost: Number(row.cost),
    buyPrice: Number(row.cost),
    stock: row.stock,
    minStock: row.min_stock,
    unit: row.unit,
    commissionPercent: Number(row.commission_percent ?? 50),
  };
}

function itemToCloud(item) {
  return {
    type: item.type,
    name: item.name,
    sku: item.sku,
    price: item.price,
    cost: item.buyPrice ?? item.cost,
    stock: item.stock,
    min_stock: item.minStock,
    unit: item.unit,
    commission_percent: item.commissionPercent ?? 50,
  };
}

function transactionFromCloud(row, lines, branchNamesByCloudId) {
  return {
    code: row.code,
    cloudId: row.id,
    date: row.date,
    createdAt: row.created_at,
    customerName: row.customer_name,
    customerWhatsapp: row.customer_whatsapp || '',
    plateNumber: row.plate_number,
    bikeType: row.vehicle_type || '',
    mechanicName: row.mechanic_name,
    complaint: row.complaint || '',
    currentKm: row.current_km,
    nextServiceKm: row.next_service_km,
    status: row.status || 'paid',
    items: lines,
    total: Number(row.total),
    paymentMethod: row.payment_method || 'cash',
    vehicleInspection: row.vehicle_inspection || [],
    bookingId: row.booking_id || null,
    branchName: branchNamesByCloudId.get(row.branch_id) || DEFAULT_BRANCH_NAME,
  };
}

function transactionPayload(transaction, lines = transaction.items, cloudBranchId = null) {
  return {
    code: transaction.code,
    date: transaction.date,
    customer_name: transaction.customerName,
    plate_number: transaction.plateNumber,
    mechanic_name: transaction.mechanicName,
    complaint: transaction.complaint || '',
    current_km: transaction.currentKm ?? null,
    next_service_km: transaction.nextServiceKm ?? null,
    items: lines,
    total: transaction.total,
    payment_method: transaction.paymentMethod || 'cash',
    vehicle_inspection: transaction.vehicleInspection || [],
    customer_whatsapp: transaction.customerWhatsapp || '',
    vehicle_type: transaction.bikeType || '',
    branch_id: cloudBranchId,
    booking_id: transaction.bookingId || null,
  };
}

function purchaseFromCloud(row, localIdsByCloudId, branchNamesByCloudId) {
  return {
    cloudId: row.id,
    poNumber: row.po_number,
    date: row.date,
    supplierName: row.supplier_name,
    items: (row.items || []).map((line) => ({
      ...line,
      itemId: localIdsByCloudId.get(line.itemId) ?? line.itemId,
    })),
    totalAmount: Number(row.total_amount),
    paymentType: row.payment_type,
    dueDate: row.due_date,
    status: row.status,
    notes: row.notes || '',
    branchName: branchNamesByCloudId.get(row.branch_id) || DEFAULT_BRANCH_NAME,
  };
}

function bookingFromCloud(row) {
  return {
    cloudId: row.id,
    customerName: row.customer_name,
    whatsapp: row.whatsapp,
    plateNumber: row.plate_number,
    bikeType: row.bike_type,
    date: row.date,
    time: row.arrival_time,
    complaint: row.complaint,
    status: row.status,
    createdAt: row.created_at,
    workOrderCloudId: row.work_order_id,
  };
}

function transferFromCloud(row, localIdsByCloudId, branchNamesByCloudId) {
  return {
    cloudId: row.id,
    transferNumber: row.transfer_number,
    date: row.date,
    itemId: localIdsByCloudId.get(row.item_id) ?? row.item_id,
    itemName: row.item_name,
    qty: row.qty,
    fromBranchName: branchNamesByCloudId.get(row.from_branch_id) || '',
    toBranchName: branchNamesByCloudId.get(row.to_branch_id) || '',
    notes: row.notes || '',
    createdAt: row.created_at,
  };
}

async function cloudBranchId(branchName = DEFAULT_BRANCH_NAME) {
  const branch = await db.branches.where('name').equals(branchName).first();
  if (!branch?.cloudId) throw new Error(`Cabang ${branchName} tidak ditemukan di server cloud.`);
  return branch.cloudId;
}

async function transactionLinesToCloud(lines) {
  return Promise.all(lines.map(async (line) => {
    const item = await db.items.get(line.itemId);
    if (!item?.cloudId) throw new Error(`Barang ${line.name} tidak ditemukan di server cloud.`);
    return { ...line, itemId: item.cloudId };
  }));
}

async function snapshotOfflineData() {
  await db.transaction('rw', db.items, db.transactions, db.settings, db.opnames, db.purchases, db.bookings, db.branches, db.branchStocks, db.transfers, db.offlineItems, db.offlineTransactions, db.offlineSettings, db.offlineOpnames, db.offlinePurchases, db.offlineBookings, db.offlineBranches, db.offlineBranchStocks, db.offlineTransfers, async () => {
    await db.offlineItems.clear();
    await db.offlineTransactions.clear();
    await db.offlineSettings.clear();
    await db.offlineOpnames.clear();
    await db.offlinePurchases.clear();
    await db.offlineBookings.clear();
    await db.offlineBranches.clear();
    await db.offlineBranchStocks.clear();
    await db.offlineTransfers.clear();
    const [items, transactions, settings, opnames, purchases, bookings, branches, branchStocks, transfers] = await Promise.all([
      db.items.toArray(),
      db.transactions.toArray(),
      db.settings.toArray(),
      db.opnames.toArray(),
      db.purchases.toArray(),
      db.bookings.toArray(),
      db.branches.toArray(),
      db.branchStocks.toArray(),
      db.transfers.toArray(),
    ]);
    await db.offlineItems.bulkPut(items);
    await db.offlineTransactions.bulkPut(transactions);
    await db.offlineSettings.bulkPut(settings);
    await db.offlineOpnames.bulkPut(opnames);
    await db.offlinePurchases.bulkPut(purchases);
    await db.offlineBookings.bulkPut(bookings);
    await db.offlineBranches.bulkPut(branches);
    await db.offlineBranchStocks.bulkPut(branchStocks);
    await db.offlineTransfers.bulkPut(transfers);
  });
}

async function restoreOfflineData() {
  await db.transaction('rw', db.items, db.transactions, db.settings, db.opnames, db.purchases, db.bookings, db.branches, db.branchStocks, db.transfers, db.offlineItems, db.offlineTransactions, db.offlineSettings, db.offlineOpnames, db.offlinePurchases, db.offlineBookings, db.offlineBranches, db.offlineBranchStocks, db.offlineTransfers, async () => {
    const [items, transactions, settings, opnames, purchases, bookings, branches, branchStocks, transfers] = await Promise.all([
      db.offlineItems.toArray(),
      db.offlineTransactions.toArray(),
      db.offlineSettings.toArray(),
      db.offlineOpnames.toArray(),
      db.offlinePurchases.toArray(),
      db.offlineBookings.toArray(),
      db.offlineBranches.toArray(),
      db.offlineBranchStocks.toArray(),
      db.offlineTransfers.toArray(),
    ]);
    await db.items.clear();
    await db.transactions.clear();
    await db.settings.clear();
    await db.opnames.clear();
    await db.purchases.clear();
    await db.bookings.clear();
    await db.branches.clear();
    await db.branchStocks.clear();
    await db.transfers.clear();
    if (items.length) await db.items.bulkPut(items);
    if (transactions.length) await db.transactions.bulkPut(transactions);
    if (settings.length) await db.settings.bulkPut(settings);
    if (opnames.length) await db.opnames.bulkPut(opnames);
    if (purchases.length) await db.purchases.bulkPut(purchases);
    if (bookings.length) await db.bookings.bulkPut(bookings);
    if (branches.length) await db.branches.bulkPut(branches);
    if (branchStocks.length) await db.branchStocks.bulkPut(branchStocks);
    if (transfers.length) await db.transfers.bulkPut(transfers);
  });
  await seedDatabase();
}

async function loadCloudCache() {
  const client = requireSupabase();
  const [cloudItems, cloudTransactions, settingsResult, cloudOpnames, cloudPurchases, cloudBranches, cloudBranchStocks, cloudBookings, cloudTransfers] = await Promise.all([
    client.from('items').select('*').order('name'),
    client.from('transactions').select('*').order('created_at', { ascending: false }),
    client.from('settings').select('*').maybeSingle(),
    client.from('opnames').select('*').order('created_at', { ascending: false }),
    client.from('purchases').select('*').order('date', { ascending: false }),
    client.from('branches').select('*').order('name'),
    client.from('branch_stocks').select('*'),
    client.from('bookings').select('*').order('created_at', { ascending: false }),
    client.from('stock_transfers').select('*').order('created_at', { ascending: false }),
  ]);
  const rows = throwIfError(cloudItems);
  const transactions = throwIfError(cloudTransactions);
  const settings = throwIfError(settingsResult);
  const opnames = throwIfError(cloudOpnames);
  const purchases = throwIfError(cloudPurchases);
  const branches = throwIfError(cloudBranches);
  const branchStocks = throwIfError(cloudBranchStocks);
  const bookings = throwIfError(cloudBookings);
  const transfers = throwIfError(cloudTransfers);

  await db.transaction('rw', db.items, db.transactions, db.settings, db.opnames, db.purchases, db.bookings, db.branches, db.branchStocks, db.transfers, async () => {
    await db.branches.clear();
    const branchNamesByCloudId = new Map();
    for (const row of branches) {
      const localId = await db.branches.add({ cloudId: row.id, name: row.name });
      branchNamesByCloudId.set(row.id, row.name);
      branchNamesByCloudId.set(localId, row.name);
    }

    await db.items.clear();
    const localIdsByCloudId = new Map();
    for (const row of rows) {
      const localId = await db.items.add(itemFromCloud(row));
      localIdsByCloudId.set(row.id, localId);
    }

    await db.transactions.clear();
    for (const row of transactions) {
      const lines = (row.items || []).map((line) => ({
        ...line,
        itemId: localIdsByCloudId.get(line.itemId) ?? line.itemId,
      }));
      await db.transactions.add(transactionFromCloud(row, lines, branchNamesByCloudId));
    }

    await db.settings.clear();
    await db.settings.put(settings ? {
      id: 1,
      name: settings.name,
      address: settings.address,
      phone: settings.phone,
      logo: settings.logo || '',
      footerNote: settings.footer_note || '',
    } : {
      id: 1,
      name: 'Bengkel Motor Jaya',
      address: 'Jl. Raya Merdeka No. 10, Jakarta',
      phone: '0812-3456-7890',
      logo: '',
      footerNote: 'Terima kasih atas kepercayaan Anda',
    });
    await db.opnames.clear();
    if (opnames.length) {
      await db.opnames.bulkAdd(opnames.map((row) => ({
        cloudId: row.id,
        itemCloudId: row.item_id,
        branchName: branchNamesByCloudId.get(row.branch_id) || DEFAULT_BRANCH_NAME,
        systemStock: row.system_stock,
        physicalStock: row.physical_stock,
        difference: row.difference,
        createdAt: row.created_at,
      })));
    }
    await db.purchases.clear();
    if (purchases.length) {
      await db.purchases.bulkAdd(purchases.map((row) => purchaseFromCloud(row, localIdsByCloudId, branchNamesByCloudId)));
    }
    await db.branchStocks.clear();
    if (branchStocks.length) {
      await db.branchStocks.bulkAdd(branchStocks.map((row) => ({
        branchName: branchNamesByCloudId.get(row.branch_id) || DEFAULT_BRANCH_NAME,
        itemId: localIdsByCloudId.get(row.item_id),
        stock: row.stock,
      })).filter((row) => row.itemId !== undefined));
    }
    await db.bookings.clear();
    if (bookings.length) await db.bookings.bulkAdd(bookings.map(bookingFromCloud));
    await db.transfers.clear();
    if (transfers.length) {
      await db.transfers.bulkAdd(transfers.map((row) => (
        transferFromCloud(row, localIdsByCloudId, branchNamesByCloudId)
      )));
    }
  });
}

export async function initializeData(mode = getEnvironmentMode()) {
  const previousMode = localStorage.getItem(ACTIVE_MODE_KEY);
  if (mode === 'LOCAL') {
    if (activeMode === 'ONLINE' || previousMode === 'ONLINE') await restoreOfflineData();
    else await seedDatabase();
    await initializeLocalBranches();
  } else {
    if (activeMode === 'LOCAL' || previousMode === 'LOCAL' || (!previousMode && await db.items.count() > 0)) {
      await snapshotOfflineData();
    }
    throwIfError(await requireSupabase().rpc('ensure_default_branches'));
    throwIfError(await requireSupabase().rpc('ensure_branch_stocks'));
    await loadCloudCache();
  }
  activeMode = mode;
  localStorage.setItem(ACTIVE_MODE_KEY, mode);
}

function validateBooking(booking) {
  if (!booking.customerName?.trim()) throw new Error('Nama pelanggan wajib diisi.');
  if (!booking.whatsapp?.trim()) throw new Error('Nomor WhatsApp wajib diisi.');
  if (!/^(?:08[1-9]\d{6,10}|(?:\+?62)8[1-9]\d{6,10})$/.test(booking.whatsapp.replace(/[\s()+.-]/g, ''))) {
    throw new Error('Nomor WhatsApp harus menggunakan nomor seluler Indonesia yang valid.');
  }
  if (!booking.plateNumber?.trim()) throw new Error('Plat nomor motor wajib diisi.');
  if (!/^[A-Z]{1,2}\s*\d{1,4}\s*[A-Z]{0,3}$/i.test(booking.plateNumber.trim())) {
    throw new Error('Format plat nomor tidak valid. Contoh: B 1234 XYZ.');
  }
  if (!booking.bikeType?.trim()) throw new Error('Tipe motor wajib diisi.');
  if (!booking.date || !booking.time) throw new Error('Tanggal dan jam kedatangan wajib diisi.');
  if (Number.isNaN(new Date(`${booking.date}T${booking.time}`).getTime())
    || booking.date < new Date().toISOString().slice(0, 10)) {
    throw new Error('Tanggal dan jam kedatangan tidak valid.');
  }
  if (!booking.complaint?.trim()) throw new Error('Keluhan servis wajib diisi.');
}

export async function savePublicBooking(booking) {
  validateBooking(booking);
  const record = {
    customerName: booking.customerName.trim(),
    whatsapp: booking.whatsapp.trim(),
    plateNumber: booking.plateNumber.trim().toUpperCase(),
    bikeType: booking.bikeType.trim(),
    date: booking.date,
    time: booking.time,
    complaint: booking.complaint.trim(),
    status: 'NEW',
    createdAt: new Date().toISOString(),
  };
  if (getEnvironmentMode() === 'LOCAL') return db.bookings.add(record);
  return throwIfError(await requireSupabase().rpc('create_public_booking', {
    payload: {
      customer_name: record.customerName,
      whatsapp: record.whatsapp,
      plate_number: record.plateNumber,
      bike_type: record.bikeType,
      date: record.date,
      arrival_time: record.time,
      complaint: record.complaint,
    },
  }));
}

export async function acceptBooking(id, branchName = DEFAULT_BRANCH_NAME) {
  const booking = await db.bookings.get(id);
  if (!booking || !['NEW', 'PENDING'].includes(booking.status)) throw new Error('Booking tidak ditemukan atau sudah diterima.');
  if (getEnvironmentMode() === 'LOCAL') {
    return db.transaction('rw', db.bookings, db.transactions, async () => {
      const current = await db.bookings.get(id);
      if (!current || !['NEW', 'PENDING'].includes(current.status)) throw new Error('Booking sudah diproses.');
      const workOrderId = await db.transactions.add({
        code: newId('WO'),
        date: current.date,
        createdAt: new Date().toISOString(),
        customerName: current.customerName,
        customerWhatsapp: current.whatsapp,
        plateNumber: current.plateNumber,
        bikeType: current.bikeType,
        mechanicName: '-',
        complaint: current.complaint,
        currentKm: null,
        nextServiceKm: null,
        paymentMethod: 'cash',
        vehicleInspection: [],
        items: [],
        total: 0,
        status: 'pending',
        branchName,
        bookingId: id,
      });
      await db.bookings.update(id, { status: 'ACCEPTED', workOrderId });
      return workOrderId;
    });
  }
  if (!booking.cloudId) throw new Error('Booking tidak tersimpan di server cloud.');
  const workOrderId = throwIfError(await requireSupabase().rpc('accept_online_booking', {
    booking_id: booking.cloudId,
    branch_id: await cloudBranchId(branchName),
  }));
  await loadCloudCache();
  const savedWorkOrder = await db.transactions.where('cloudId').equals(workOrderId).first();
  if (!savedWorkOrder) throw new Error('Booking diterima, tetapi antrean gagal dimuat ulang.');
  return savedWorkOrder.id;
}

export async function transferBranchStock({ itemId, qty, fromBranchName, toBranchName, notes = '' }) {
  if (!Number.isSafeInteger(Number(itemId)) || Number(itemId) <= 0) throw new Error('Sparepart transfer tidak valid.');
  if (!Number.isInteger(Number(qty)) || Number(qty) <= 0) throw new Error('Jumlah transfer harus bilangan bulat lebih dari nol.');
  if (!fromBranchName || !toBranchName || fromBranchName === toBranchName) {
    throw new Error('Cabang asal dan tujuan harus berbeda.');
  }
  const item = await db.items.get(Number(itemId));
  if (!item || item.type !== 'sparepart') throw new Error('Sparepart transfer tidak ditemukan.');
  if (getEnvironmentMode() === 'LOCAL') {
    return db.transaction('rw', db.items, db.branchStocks, db.transfers, async () => {
      const fromStock = await db.branchStocks.get([fromBranchName, item.id]);
      const toStock = await db.branchStocks.get([toBranchName, item.id]);
      const available = fromStock?.stock ?? (fromBranchName === DEFAULT_BRANCH_NAME ? Number(item.stock) || 0 : 0);
      if (available < Number(qty)) throw new Error(`Stok ${item.name} di ${fromBranchName} tidak mencukupi.`);
      const date = new Date().toISOString().slice(0, 10);
      const prefix = `TR-${date.replaceAll('-', '')}-`;
      const existing = await db.transfers.where('transferNumber').startsWith(prefix).toArray();
      const sequence = existing.reduce((max, row) => Math.max(max, Number(row.transferNumber.slice(prefix.length)) || 0), 0) + 1;
      const transferNumber = `${prefix}${String(sequence).padStart(3, '0')}`;
      await db.branchStocks.put({ branchName: fromBranchName, itemId: item.id, stock: available - Number(qty) });
      await db.branchStocks.put({
        branchName: toBranchName,
        itemId: item.id,
        stock: (toStock?.stock || 0) + Number(qty),
      });
      return db.transfers.add({
        transferNumber,
        date,
        itemId: item.id,
        itemName: item.name,
        qty: Number(qty),
        fromBranchName,
        toBranchName,
        notes: notes.trim(),
        createdAt: new Date().toISOString(),
      });
    });
  }
  if (!item.cloudId) throw new Error('Sparepart ini tidak tersimpan di server cloud.');
  const cloudId = throwIfError(await requireSupabase().rpc('transfer_stock_between_branches', {
    item_id: item.cloudId,
    quantity: Number(qty),
    from_branch_id: await cloudBranchId(fromBranchName),
    to_branch_id: await cloudBranchId(toBranchName),
    transfer_notes: notes.trim(),
  }));
  await loadCloudCache();
  const savedTransfer = await db.transfers.where('cloudId').equals(cloudId).first();
  if (!savedTransfer) throw new Error('Transfer tersimpan, tetapi riwayat gagal dimuat ulang.');
  return savedTransfer.id;
}

async function ensureLocalBranchStocks(itemId, selectedBranchName, selectedStock) {
  const branches = await db.branches.toArray();
  for (const branch of branches) {
    const existing = await db.branchStocks.get([branch.name, itemId]);
    await db.branchStocks.put({
      branchName: branch.name,
      itemId,
      stock: branch.name === selectedBranchName ? selectedStock : existing?.stock ?? 0,
    });
  }
  if (!branches.length) await db.branchStocks.put({ branchName: selectedBranchName, itemId, stock: selectedStock });
}

export async function saveItem(item, id = null, branchName = DEFAULT_BRANCH_NAME) {
  if (getEnvironmentMode() === 'LOCAL') {
    return db.transaction('rw', db.items, db.branchStocks, db.branches, async () => {
      const record = { ...item, buyPrice: item.type === 'sparepart' ? item.cost : item.buyPrice };
      if (item.type !== 'sparepart') {
        if (id) {
          await db.branchStocks.where('itemId').equals(id).delete();
          return db.items.update(id, record);
        }
        return db.items.add(record);
      }

      const nextBranchStock = Number(item.stock) || 0;
      if (id) {
        const existing = await db.items.get(id);
        if (!existing) throw new Error('Barang tidak ditemukan.');
        const branchStock = await db.branchStocks.get([branchName, id]);
        const previousBranchStock = branchStock?.stock ?? (branchName === DEFAULT_BRANCH_NAME ? Number(existing.stock) || 0 : 0);
        await db.items.update(id, {
          ...record,
          stock: (Number(existing.stock) || 0) + nextBranchStock - previousBranchStock,
        });
        await ensureLocalBranchStocks(id, branchName, nextBranchStock);
        return id;
      }
      const localId = await db.items.add(record);
      await ensureLocalBranchStocks(localId, branchName, nextBranchStock);
      return localId;
    });
  }
  const existing = id ? await db.items.get(id) : null;
  if (id && !existing?.cloudId) throw new Error('Barang ini tidak tersimpan di server cloud.');
  const cloudId = throwIfError(await requireSupabase().rpc('save_item_for_branch', {
    payload: itemToCloud(item),
    branch_id: await cloudBranchId(branchName),
    item_id: existing?.cloudId || null,
  }));
  await loadCloudCache();
  const saved = (await db.items.toArray()).find((entry) => entry.cloudId === cloudId);
  if (!saved) throw new Error('Barang tersimpan di cloud, tetapi cache lokal gagal diperbarui.');
  return saved.id;
}

function validatePurchase(purchase) {
  if (!purchase.supplierName?.trim()) throw new Error('Nama supplier wajib diisi.');
  if (!purchase.date || Number.isNaN(new Date(`${purchase.date}T00:00:00`).getTime())) {
    throw new Error('Tanggal pembelian tidak valid.');
  }
  if (!['TUNAI', 'TEMPO'].includes(purchase.paymentType)) throw new Error('Metode pembayaran tidak valid.');
  if (purchase.paymentType === 'TEMPO' && (!purchase.dueDate || Number.isNaN(new Date(`${purchase.dueDate}T00:00:00`).getTime()))) {
    throw new Error('Tanggal jatuh tempo wajib diisi untuk pembelian tempo.');
  }
  if (!Array.isArray(purchase.items) || purchase.items.length === 0) throw new Error('Tambahkan minimal satu sparepart.');
  for (const line of purchase.items) {
    if (!Number.isSafeInteger(Number(line.itemId)) || Number(line.itemId) <= 0) throw new Error('Sparepart pembelian tidak valid.');
    if (!Number.isInteger(Number(line.qty)) || Number(line.qty) <= 0) throw new Error('Jumlah barang harus bilangan bulat lebih dari nol.');
    if (!Number.isFinite(Number(line.buyPrice)) || Number(line.buyPrice) < 0) throw new Error('Harga beli harus berupa angka nol atau lebih.');
  }
}

export async function savePurchase(purchase) {
  validatePurchase(purchase);
  const paymentType = purchase.paymentType;
  const dueDate = paymentType === 'TEMPO' ? purchase.dueDate : null;
  const status = paymentType === 'TUNAI' ? 'LUNAS' : 'BELUM_LUNAS';
  const branchName = purchase.branchName || DEFAULT_BRANCH_NAME;

  if (getEnvironmentMode() === 'LOCAL') {
    return db.transaction('rw', db.items, db.purchases, db.branchStocks, async () => {
      const lines = [];
      let totalAmount = 0;
      for (const line of purchase.items) {
        const item = await db.items.get(Number(line.itemId));
        if (!item || item.type !== 'sparepart') throw new Error('Barang pembelian tidak ditemukan atau bukan sparepart.');
        const qty = Number(line.qty);
        const buyPrice = Number(line.buyPrice);
        const subtotal = qty * buyPrice;
        const branchStock = await db.branchStocks.get([branchName, item.id]);
        const currentBranchStock = branchStock?.stock ?? (branchName === DEFAULT_BRANCH_NAME ? Number(item.stock) || 0 : 0);
        lines.push({ itemId: item.id, itemName: item.name, qty, buyPrice, subtotal });
        totalAmount += subtotal;
        await db.items.update(item.id, {
          stock: Number(item.stock) + qty,
          cost: buyPrice,
          buyPrice,
        });
        await db.branchStocks.put({ branchName, itemId: item.id, stock: currentBranchStock + qty });
      }
      const monthPrefix = `PO-${purchase.date.slice(0, 7).replace('-', '')}-`;
      const matchingNumbers = await db.purchases.where('poNumber').startsWith(monthPrefix).toArray();
      const nextSequence = matchingNumbers.reduce((max, row) => {
        const sequence = Number(row.poNumber.slice(monthPrefix.length)) || 0;
        return Math.max(max, sequence);
      }, 0) + 1;
      const poNumber = `${monthPrefix}${String(nextSequence).padStart(3, '0')}`;
      const record = {
        poNumber,
        date: purchase.date,
        supplierName: purchase.supplierName.trim(),
        items: lines,
        totalAmount,
        paymentType,
        dueDate,
        status,
        notes: purchase.notes?.trim() || '',
        branchName,
      };
      return db.purchases.add(record);
    });
  }

  const lines = await Promise.all(purchase.items.map(async (line) => {
    const item = await db.items.get(Number(line.itemId));
    if (!item || item.type !== 'sparepart' || !item.cloudId) {
      throw new Error('Sparepart pembelian tidak tersimpan di server cloud.');
    }
    return {
      itemId: item.cloudId,
      itemName: item.name,
      qty: Number(line.qty),
      buyPrice: Number(line.buyPrice),
    };
  }));
  const cloudId = throwIfError(await requireSupabase().rpc('create_supplier_purchase', {
    payload: {
      date: purchase.date,
      supplier_name: purchase.supplierName.trim(),
      payment_type: paymentType,
      due_date: dueDate,
      notes: purchase.notes?.trim() || '',
      branch_id: await cloudBranchId(branchName),
      items: lines,
    },
  }));
  await loadCloudCache();
  const saved = (await db.purchases.toArray()).find((row) => row.cloudId === cloudId);
  if (!saved) throw new Error('Pembelian tersimpan di cloud, tetapi cache lokal gagal diperbarui.');
  return saved.id;
}

export async function settlePurchase(id) {
  const purchase = await db.purchases.get(id);
  if (!purchase || purchase.status !== 'BELUM_LUNAS') throw new Error('Tagihan tempo tidak ditemukan atau sudah lunas.');
  if (getEnvironmentMode() === 'LOCAL') {
    await db.purchases.update(id, { status: 'LUNAS' });
    return id;
  }
  if (!purchase.cloudId) throw new Error('Tagihan ini tidak tersimpan di server cloud.');
  throwIfError(await requireSupabase().rpc('settle_supplier_purchase', { purchase_id: purchase.cloudId }));
  await loadCloudCache();
  return id;
}

async function deductLocalBranchStock(itemId, lineName, qty, branchName) {
  const item = await db.items.get(itemId);
  if (!item || item.type !== 'sparepart') throw new Error(`Sparepart ${lineName} tidak ditemukan.`);
  const branchStock = await db.branchStocks.get([branchName, itemId]);
  const available = branchStock?.stock ?? (branchName === DEFAULT_BRANCH_NAME ? Number(item.stock) || 0 : 0);
  if (available < qty) throw new Error(`Stok ${lineName} di ${branchName} tidak mencukupi.`);
  await db.branchStocks.put({ branchName, itemId, stock: available - qty });
  await db.items.update(itemId, { stock: Number(item.stock) - qty });
}

export async function deleteItem(id) {
  if (getEnvironmentMode() === 'LOCAL') {
    return db.transaction('rw', db.items, db.branchStocks, async () => {
      await db.branchStocks.where('itemId').equals(id).delete();
      return db.items.delete(id);
    });
  }
  const item = await db.items.get(id);
  if (!item?.cloudId) throw new Error('Barang ini tidak tersimpan di server cloud.');
  throwIfError(await requireSupabase().from('items').delete().eq('id', item.cloudId));
  await db.items.delete(id);
}

export async function saveTransaction(transaction, status = 'paid') {
  if (!['pending', 'paid'].includes(status)) throw new Error('Status transaksi tidak valid.');
  const record = {
    ...transaction,
    status,
    branchName: transaction.branchName || DEFAULT_BRANCH_NAME,
  };
  if (getEnvironmentMode() === 'LOCAL') {
    return db.transaction('rw', db.items, db.branchStocks, db.transactions, async () => {
      if (status === 'paid') {
        for (const line of record.items) {
          if (line.type !== 'sparepart') continue;
          await deductLocalBranchStock(line.itemId, line.name, line.qty, record.branchName);
        }
      }
      return db.transactions.add(record);
    });
  }
  const client = requireSupabase();
  const lines = await transactionLinesToCloud(record.items);
  const branchId = await cloudBranchId(record.branchName);
  const cloudId = throwIfError(await client.rpc('create_pos_transaction', {
    payload: { ...transactionPayload(record, lines, branchId), status },
  }));
  await loadCloudCache();
  const saved = await db.transactions.where('cloudId').equals(cloudId).first();
  if (!saved) throw new Error('Transaksi tersimpan di cloud, tetapi cache lokal gagal diperbarui.');
  return saved.id;
}

export async function updatePendingWorkOrder(id, transaction) {
  if (getEnvironmentMode() === 'LOCAL') {
    return db.transaction('rw', db.transactions, async () => {
      const existing = await db.transactions.get(id);
      if (!existing || existing.status !== 'pending') throw new Error('Antrean servis tidak ditemukan atau sudah lunas.');
      await db.transactions.update(id, {
        ...transaction,
        id,
        branchName: transaction.branchName || existing.branchName || DEFAULT_BRANCH_NAME,
        status: 'pending',
      });
      return id;
    });
  }
  const existing = await db.transactions.get(id);
  if (!existing?.cloudId) throw new Error('Antrean servis tidak ditemukan di server.');
  const lines = await transactionLinesToCloud(transaction.items);
  const branchId = await cloudBranchId(transaction.branchName || existing.branchName || DEFAULT_BRANCH_NAME);
  const { error } = await requireSupabase().rpc('update_pending_work_order', {
    work_order_id: existing.cloudId,
    payload: transactionPayload(transaction, lines, branchId),
  });
  if (error) throw error;
  await loadCloudCache();
  const saved = await db.transactions.where('cloudId').equals(existing.cloudId).first();
  if (!saved) throw new Error('Antrean tersimpan, tetapi cache lokal gagal diperbarui.');
  return saved.id;
}

export async function completeWorkOrder(id, transaction) {
  if (getEnvironmentMode() === 'LOCAL') {
    return db.transaction('rw', db.items, db.branchStocks, db.transactions, async () => {
      const existing = await db.transactions.get(id);
      if (!existing || existing.status !== 'pending') throw new Error('Antrean servis tidak ditemukan atau sudah lunas.');
      const branchName = transaction.branchName || existing.branchName || DEFAULT_BRANCH_NAME;
      for (const line of transaction.items) {
        if (line.type !== 'sparepart') continue;
        await deductLocalBranchStock(line.itemId, line.name, line.qty, branchName);
      }
      await db.transactions.update(id, { ...transaction, id, branchName, status: 'paid' });
      return id;
    });
  }
  const existing = await db.transactions.get(id);
  if (!existing?.cloudId) throw new Error('Antrean servis tidak ditemukan di server.');
  const lines = await transactionLinesToCloud(transaction.items);
  const branchId = await cloudBranchId(transaction.branchName || existing.branchName || DEFAULT_BRANCH_NAME);
  const cloudId = throwIfError(await requireSupabase().rpc('complete_pos_work_order', {
    work_order_id: existing.cloudId,
    payload: transactionPayload(transaction, lines, branchId),
  }));
  await loadCloudCache();
  const saved = await db.transactions.where('cloudId').equals(cloudId).first();
  if (!saved) throw new Error('Transaksi lunas, tetapi cache lokal gagal diperbarui.');
  return saved.id;
}

export async function applyStockOpname(itemId, physicalStock, branchName = DEFAULT_BRANCH_NAME) {
  if (!Number.isInteger(physicalStock) || physicalStock < 0) {
    throw new Error('Stok fisik harus berupa bilangan bulat nol atau lebih.');
  }
  const item = await db.items.get(itemId);
  if (!item || item.type !== 'sparepart') throw new Error('Sparepart tidak ditemukan.');
  if (getEnvironmentMode() === 'LOCAL') {
    return db.transaction('rw', db.items, db.opnames, db.branchStocks, async () => {
      const branchStock = await db.branchStocks.get([branchName, itemId]);
      const systemStock = branchStock?.stock ?? (branchName === DEFAULT_BRANCH_NAME ? Number(item.stock) || 0 : 0);
      const opname = {
        itemId,
        itemName: item.name,
        branchName,
        systemStock,
        physicalStock: Number(physicalStock),
        difference: Number(physicalStock) - systemStock,
        createdAt: new Date().toISOString(),
      };
      await db.branchStocks.put({ branchName, itemId, stock: opname.physicalStock });
      await db.items.update(itemId, { stock: Number(item.stock) + opname.difference });
      return db.opnames.add(opname);
    });
  }
  if (!item.cloudId) throw new Error('Barang ini tidak tersimpan di server cloud.');
  const cachedBranchStock = await db.branchStocks.get([branchName, itemId]);
  const systemStock = cachedBranchStock?.stock
    ?? (branchName === DEFAULT_BRANCH_NAME ? Number(item.stock) || 0 : 0);
  const opname = {
    itemId,
    itemName: item.name,
    branchName,
    systemStock,
    physicalStock: Number(physicalStock),
    difference: Number(physicalStock) - systemStock,
    createdAt: new Date().toISOString(),
  };
  const cloudId = throwIfError(await requireSupabase().rpc('record_stock_opname_for_branch', {
    item_id: item.cloudId,
    physical_stock: opname.physicalStock,
    branch_id: await cloudBranchId(branchName),
  }));
  await loadCloudCache();
  return cloudId;
}

export async function saveSettings(settings) {
  if (getEnvironmentMode() === 'LOCAL') return db.settings.put(settings);
  const row = throwIfError(await requireSupabase().from('settings').upsert({
    name: settings.name,
    address: settings.address,
    phone: settings.phone,
    logo: settings.logo,
    footer_note: settings.footerNote,
  }).select().single());
  return db.settings.put({
    id: 1,
    name: row.name,
    address: row.address,
    phone: row.phone,
    logo: row.logo || '',
    footerNote: row.footer_note || '',
  });
}

export async function exportAllData() {
  const [items, transactions, settings, opnames, shiftClosings, purchases, bookings, branches, branchStocks, transfers] = await Promise.all([
    db.items.toArray(),
    db.transactions.toArray(),
    db.settings.toArray(),
    db.opnames.toArray(),
    db.shiftClosings.toArray(),
    db.purchases.toArray(),
    db.bookings.toArray(),
    db.branches.toArray(),
    db.branchStocks.toArray(),
    db.transfers.toArray(),
  ]);
  return {
    items, transactions, settings, opnames, shiftClosings, purchases,
    bookings, branches, branchStocks, transfers, exportedAt: new Date().toISOString(),
  };
}

const BACKUP_ARRAY_FIELDS = [
  'items',
  'transactions',
  'settings',
  'opnames',
  'shiftClosings',
  'purchases',
  'bookings',
  'branches',
  'branchStocks',
  'transfers',
];

const BACKUP_REQUIRED_FIELDS = {
  items: ['type', 'name', 'sku', 'price', 'cost'],
  transactions: ['code', 'date', 'items', 'total'],
  settings: ['id', 'name'],
  opnames: ['itemId', 'systemStock', 'physicalStock'],
  shiftClosings: ['date', 'openingCash', 'totalSales', 'physicalCash'],
  purchases: ['poNumber', 'date', 'items', 'totalAmount'],
  bookings: ['customerName', 'whatsapp', 'plateNumber', 'bikeType', 'date', 'time', 'complaint'],
  branches: ['name'],
  branchStocks: ['branchName', 'itemId', 'stock'],
  transfers: ['transferNumber', 'date', 'itemId', 'qty', 'fromBranchName', 'toBranchName'],
};

function validateBackupData(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error('Struktur backup tidak valid.');
  }
  for (const requiredField of ['items', 'transactions', 'settings']) {
    if (!Array.isArray(data[requiredField])) {
      throw new Error(`Struktur backup tidak valid: ${requiredField} harus berupa daftar.`);
    }
  }
  for (const field of BACKUP_ARRAY_FIELDS) {
    if (data[field] === undefined) continue;
    if (!Array.isArray(data[field])) {
      throw new Error(`Struktur backup tidak valid: ${field} harus berupa daftar.`);
    }
    if (data[field].some((record) => !record || typeof record !== 'object' || Array.isArray(record))) {
      throw new Error(`Struktur backup tidak valid: data ${field} harus berupa objek.`);
    }
    if (data[field].some((record) => BACKUP_REQUIRED_FIELDS[field].some((key) => !(key in record)))) {
      throw new Error(`Struktur backup tidak valid: data ${field} tidak lengkap.`);
    }
    if (field === 'items' && data.items.some((item) => !['sparepart', 'jasa'].includes(item.type)
      || typeof item.name !== 'string' || typeof item.sku !== 'string'
      || !Number.isFinite(item.price) || !Number.isFinite(item.cost))) {
      throw new Error('Struktur backup tidak valid: data item tidak sesuai.');
    }
    if (field === 'transactions' && data.transactions.some((transaction) => !Array.isArray(transaction.items)
      || !Number.isFinite(transaction.total) || typeof transaction.date !== 'string')) {
      throw new Error('Struktur backup tidak valid: data transaksi tidak sesuai.');
    }
    if (field === 'purchases' && data.purchases.some((purchase) => !Array.isArray(purchase.items)
      || !Number.isFinite(purchase.totalAmount) || typeof purchase.date !== 'string')) {
      throw new Error('Struktur backup tidak valid: data pembelian tidak sesuai.');
    }
    if (field === 'bookings' && data.bookings.some((booking) => typeof booking.customerName !== 'string'
      || typeof booking.whatsapp !== 'string' || typeof booking.date !== 'string')) {
      throw new Error('Struktur backup tidak valid: data booking tidak sesuai.');
    }
  }
}

export async function importAllData(data) {
  if (getEnvironmentMode() !== 'LOCAL') {
    throw new Error('Import JSON hanya tersedia pada Mode Lokal.');
  }
  validateBackupData(data);
  await db.transaction('rw', db.items, db.transactions, db.settings, db.opnames, db.shiftClosings, db.purchases, db.bookings, db.branches, db.branchStocks, db.transfers, async () => {
    await db.items.clear();
    await db.transactions.clear();
    await db.settings.clear();
    await db.opnames.clear();
    await db.shiftClosings.clear();
    await db.purchases.clear();
    await db.bookings.clear();
    await db.branches.clear();
    await db.branchStocks.clear();
    await db.transfers.clear();
    if (Array.isArray(data.items)) await db.items.bulkAdd(data.items);
    if (Array.isArray(data.transactions)) await db.transactions.bulkAdd(data.transactions);
    if (Array.isArray(data.settings)) await db.settings.bulkAdd(data.settings);
    if (Array.isArray(data.opnames)) await db.opnames.bulkAdd(data.opnames);
    if (Array.isArray(data.shiftClosings)) await db.shiftClosings.bulkAdd(data.shiftClosings);
    if (Array.isArray(data.purchases)) await db.purchases.bulkAdd(data.purchases);
    if (Array.isArray(data.bookings)) await db.bookings.bulkAdd(data.bookings);
    if (Array.isArray(data.branches)) await db.branches.bulkAdd(data.branches);
    if (Array.isArray(data.branchStocks)) await db.branchStocks.bulkAdd(data.branchStocks);
    if (Array.isArray(data.transfers)) await db.transfers.bulkAdd(data.transfers);
  });
}

export async function resetForNewClient() {
  if (getEnvironmentMode() !== 'LOCAL') {
    throw new Error('Reset data klien hanya tersedia pada Mode Lokal.');
  }
  await resetLocalData();
}
