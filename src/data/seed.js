import { dateKey } from '../utils/format';

export const seedSparepart = [
  { type: 'sparepart', name: 'Oli AHM MPX2 0.8L', sku: 'SPR-001', price: 58000, cost: 42000, stock: 24, minStock: 5, unit: 'Botol' },
  { type: 'sparepart', name: 'Oli Yamalube Matic 0.8L', sku: 'SPR-002', price: 55000, cost: 40000, stock: 20, minStock: 5, unit: 'Botol' },
  { type: 'sparepart', name: 'Oli Shell Advance AX7 1L', sku: 'SPR-003', price: 92000, cost: 70000, stock: 12, minStock: 3, unit: 'Botol' },
  { type: 'sparepart', name: 'Oli Gardan AHM 120ml', sku: 'SPR-004', price: 18000, cost: 12000, stock: 18, minStock: 5, unit: 'Botol' },
  { type: 'sparepart', name: 'Kampas Rem Depan Vario/Beat', sku: 'SPR-005', price: 75000, cost: 50000, stock: 12, minStock: 4, unit: 'Set' },
  { type: 'sparepart', name: 'Kampas Rem Belakang Tromol', sku: 'SPR-006', price: 65000, cost: 43000, stock: 9, minStock: 4, unit: 'Set' },
  { type: 'sparepart', name: 'V-Belt Kit Beat FI', sku: 'SPR-007', price: 165000, cost: 120000, stock: 7, minStock: 3, unit: 'Set' },
  { type: 'sparepart', name: 'Roller Set Vario 125', sku: 'SPR-008', price: 65000, cost: 42000, stock: 10, minStock: 4, unit: 'Set' },
  { type: 'sparepart', name: 'Busi NGK CPR9EA', sku: 'SPR-009', price: 28000, cost: 17000, stock: 32, minStock: 8, unit: 'Pcs' },
  { type: 'sparepart', name: 'Busi Denso U22FS', sku: 'SPR-010', price: 25000, cost: 15000, stock: 26, minStock: 8, unit: 'Pcs' },
  { type: 'sparepart', name: 'Aki Yuasa YTZ5S', sku: 'SPR-011', price: 310000, cost: 245000, stock: 4, minStock: 2, unit: 'Pcs' },
  { type: 'sparepart', name: 'Ban Luar Tubeless 80/90-14', sku: 'SPR-012', price: 350000, cost: 260000, stock: 6, minStock: 3, unit: 'Pcs' },
  { type: 'sparepart', name: 'Ban Luar Tubeless 90/90-14', sku: 'SPR-013', price: 385000, cost: 290000, stock: 5, minStock: 2, unit: 'Pcs' },
  { type: 'sparepart', name: 'Ban Dalam 2.75-17', sku: 'SPR-014', price: 65000, cost: 42000, stock: 8, minStock: 3, unit: 'Pcs' },
  { type: 'sparepart', name: 'Bohlam Depan LED Osram', sku: 'SPR-015', price: 95000, cost: 68000, stock: 7, minStock: 3, unit: 'Pcs' },
  { type: 'sparepart', name: 'Laher/Bearing Roda 6301', sku: 'SPR-016', price: 38000, cost: 24000, stock: 16, minStock: 5, unit: 'Pcs' },
  { type: 'sparepart', name: 'Filter Udara Beat ESP', sku: 'SPR-017', price: 48000, cost: 30000, stock: 9, minStock: 4, unit: 'Pcs' },
  { type: 'sparepart', name: 'Gir Set Supra X 125', sku: 'SPR-018', price: 175000, cost: 130000, stock: 5, minStock: 2, unit: 'Set' },
  { type: 'sparepart', name: 'Rantai Keteng Supra X 125', sku: 'SPR-019', price: 85000, cost: 58000, stock: 6, minStock: 2, unit: 'Pcs' },
  { type: 'sparepart', name: 'Kampas Kopling Supra X 125', sku: 'SPR-020', price: 98000, cost: 70000, stock: 7, minStock: 3, unit: 'Set' },
  { type: 'sparepart', name: 'Kampas Ganda CVT Vario 125', sku: 'SPR-021', price: 185000, cost: 135000, stock: 3, minStock: 2, unit: 'Set' },
  { type: 'sparepart', name: 'Filter Oli Honda 15410-KYZ', sku: 'SPR-022', price: 32000, cost: 20000, stock: 12, minStock: 4, unit: 'Pcs' },
  { type: 'sparepart', name: 'Kabel Gas Honda Beat', sku: 'SPR-023', price: 42000, cost: 27000, stock: 6, minStock: 3, unit: 'Pcs' },
  { type: 'sparepart', name: 'Kabel Rem Belakang Beat', sku: 'SPR-024', price: 38000, cost: 24000, stock: 8, minStock: 3, unit: 'Pcs' },
  { type: 'sparepart', name: 'Kampas Rem Depan Yamaha Mio', sku: 'SPR-025', price: 72000, cost: 48000, stock: 8, minStock: 3, unit: 'Set' },
  { type: 'sparepart', name: 'Seal Shock Depan', sku: 'SPR-026', price: 45000, cost: 28000, stock: 8, minStock: 3, unit: 'Pasang' },
  { type: 'sparepart', name: 'Bearing Roda 6202', sku: 'SPR-027', price: 35000, cost: 22000, stock: 14, minStock: 5, unit: 'Pcs' },
  { type: 'sparepart', name: 'Kampas Rem Cakram Belakang', sku: 'SPR-028', price: 68000, cost: 44000, stock: 7, minStock: 3, unit: 'Set' },
  { type: 'sparepart', name: 'Sekring Blade 10A', sku: 'SPR-029', price: 8000, cost: 3000, stock: 20, minStock: 5, unit: 'Pcs' },
  { type: 'sparepart', name: 'Cairan Coolant Radiator 500ml', sku: 'SPR-030', price: 35000, cost: 22000, stock: 10, minStock: 3, unit: 'Botol' },
];

export const seedJasa = [
  { type: 'jasa', name: 'Servis Ringan Injeksi', sku: 'JSA-001', price: 85000, cost: 0, stock: null, minStock: null, unit: 'Layanan', commissionPercent: 50 },
  { type: 'jasa', name: 'Servis CVT Lengkap', sku: 'JSA-002', price: 85000, cost: 0, stock: null, minStock: null, unit: 'Layanan', commissionPercent: 50 },
  { type: 'jasa', name: 'Ganti Oli', sku: 'JSA-003', price: 20000, cost: 0, stock: null, minStock: null, unit: 'Layanan', commissionPercent: 50 },
  { type: 'jasa', name: 'Ganti Ban', sku: 'JSA-004', price: 50000, cost: 0, stock: null, minStock: null, unit: 'Layanan', commissionPercent: 50 },
  { type: 'jasa', name: 'Ganti Kampas Rem', sku: 'JSA-005', price: 30000, cost: 0, stock: null, minStock: null, unit: 'Layanan', commissionPercent: 50 },
  { type: 'jasa', name: 'Ganti Aki', sku: 'JSA-006', price: 25000, cost: 0, stock: null, minStock: null, unit: 'Layanan', commissionPercent: 50 },
  { type: 'jasa', name: 'Tune Up Besar', sku: 'JSA-007', price: 175000, cost: 0, stock: null, minStock: null, unit: 'Layanan', commissionPercent: 50 },
  { type: 'jasa', name: 'Tambal Ban Tubeless', sku: 'JSA-008', price: 25000, cost: 0, stock: null, minStock: null, unit: 'Layanan', commissionPercent: 50 },
];

const demoTransactions = [
  { daysAgo: 6, customerName: 'Andi Pratama', plateNumber: 'B 1842 KSF', mechanicName: 'Budi', items: [['SPR-001', 1], ['JSA-003', 1]] },
  { daysAgo: 5, customerName: 'Siti Rahma', plateNumber: 'B 2931 TZA', mechanicName: 'Rizal', items: [['SPR-009', 1], ['JSA-001', 1]] },
  { daysAgo: 4, customerName: 'Dedi Saputra', plateNumber: 'F 1284 MNO', mechanicName: 'Budi', items: [['SPR-007', 1], ['JSA-002', 1]] },
  { daysAgo: 3, customerName: 'Maya Putri', plateNumber: 'B 6721 UJK', mechanicName: 'Agus', items: [['SPR-005', 1], ['JSA-005', 1]] },
  { daysAgo: 2, customerName: 'Rudi Hartono', plateNumber: 'A 3918 QWE', mechanicName: 'Rizal', items: [['SPR-012', 1], ['JSA-001', 1]] },
  { daysAgo: 1, customerName: 'Fajar Nugraha', plateNumber: 'B 8472 LMP', mechanicName: 'Agus', items: [['SPR-011', 1], ['JSA-006', 1]] },
  { daysAgo: 0, customerName: 'Nina Amelia', plateNumber: 'B 5163 RST', mechanicName: 'Budi', items: [['SPR-002', 1], ['SPR-004', 1], ['JSA-003', 1]] },
  { daysAgo: 0, customerName: 'Yoga Firmansyah', plateNumber: 'D 2048 ABC', mechanicName: 'Rizal', items: [['SPR-008', 1], ['JSA-002', 1]] },
];

export function createSeedTransactions(items) {
  const itemsBySku = new Map(items.map((item) => [item.sku, item]));
  const today = new Date();

  return demoTransactions.map((transaction, index) => {
    const date = new Date(today);
    date.setDate(date.getDate() - transaction.daysAgo);
    const dateString = dateKey(date);
    const lines = transaction.items.map(([sku, qty]) => {
      const item = itemsBySku.get(sku);
      if (!item) throw new Error(`Seed item not found for SKU ${sku}`);
      return {
        itemId: item.id,
        name: item.name,
        type: item.type,
        price: item.price,
        qty,
        subtotal: item.price * qty,
      };
    });

    return {
      code: `DEMO-${dateString.replaceAll('-', '')}-${index + 1}`,
      status: 'paid',
      date: dateString,
      createdAt: new Date(`${dateString}T${String(9 + index).padStart(2, '0')}:30:00`).toISOString(),
      customerName: transaction.customerName,
      plateNumber: transaction.plateNumber,
      mechanicName: transaction.mechanicName,
      items: lines,
      total: lines.reduce((sum, line) => sum + line.subtotal, 0),
    };
  });
}

export function createSeedPurchases(items) {
  const itemsBySku = new Map(items.map((item) => [item.sku, item]));
  const date = new Date();
  const purchaseDate = dateKey(date);
  const nextDueDate = new Date(date);
  nextDueDate.setDate(nextDueDate.getDate() + 14);
  const monthPrefix = `PO-${purchaseDate.slice(0, 7).replace('-', '')}-`;
  const examples = [
    {
      sequence: 1,
      supplierName: 'Astra Otoparts',
      paymentType: 'TUNAI',
      status: 'LUNAS',
      dueDate: null,
      notes: 'Pembelian sparepart rutin.',
      lines: [['SPR-001', 12, 43000], ['SPR-005', 6, 51000]],
    },
    {
      sequence: 2,
      supplierName: 'Distributor Oli Jaya',
      paymentType: 'TEMPO',
      status: 'BELUM_LUNAS',
      dueDate: dateKey(nextDueDate),
      notes: 'Jatuh tempo 14 hari.',
      lines: [['SPR-002', 10, 41000], ['SPR-004', 12, 12500]],
    },
  ];

  return examples.map((example) => {
    const lines = example.lines.map(([sku, qty, buyPrice]) => {
      const item = itemsBySku.get(sku);
      if (!item) throw new Error(`Seed purchase item not found for SKU ${sku}`);
      return {
        itemId: item.id,
        itemName: item.name,
        qty,
        buyPrice,
        subtotal: qty * buyPrice,
      };
    });
    return {
      poNumber: `${monthPrefix}${String(example.sequence).padStart(3, '0')}`,
      date: purchaseDate,
      supplierName: example.supplierName,
      items: lines,
      totalAmount: lines.reduce((sum, line) => sum + line.subtotal, 0),
      paymentType: example.paymentType,
      dueDate: example.dueDate,
      status: example.status,
      notes: example.notes,
    };
  });
}

export function createSeedBookings() {
  const firstDate = new Date();
  firstDate.setDate(firstDate.getDate() + 1);
  const secondDate = new Date();
  secondDate.setDate(secondDate.getDate() + 2);
  const createdAt = new Date().toISOString();
  return [
    {
      customerName: 'Rina Amelia',
      whatsapp: '081234567801',
      plateNumber: 'B 1357 RIN',
      bikeType: 'Honda Beat',
      date: dateKey(firstDate),
      time: '09:00',
      complaint: 'Servis berkala dan cek rem.',
      status: 'NEW',
      createdAt,
    },
    {
      customerName: 'Fajar Prakoso',
      whatsapp: '081234567802',
      plateNumber: 'B 2468 FJP',
      bikeType: 'Yamaha NMAX',
      date: dateKey(secondDate),
      time: '13:30',
      complaint: 'Motor bergetar saat akselerasi.',
      status: 'NEW',
      createdAt,
    },
  ];
}
