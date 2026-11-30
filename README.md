# Bengkel POS & Stock Opname

Aplikasi POS dan Stock Opname untuk bengkel motor. Berjalan 100% di browser menggunakan IndexedDB (Dexie.js), tanpa backend eksternal.

## Menjalankan di VS Code

1. Install dependencies:
   ```
   yarn install
   ```
   (atau `npm install`)
2. Jalankan mode development:
   ```
   yarn dev
   ```
3. Buka http://localhost:3000 di browser

## Build untuk produksi

```
yarn build
yarn preview
```

## Fitur

- **Dashboard**: ringkasan omzet hari ini, jumlah servis, total nilai stok, stok menipis, dan grafik omzet 7 hari terakhir (bar CSS sederhana)
- **Kasir & Invoice**: pilih barang/jasa, input pelanggan & plat motor, potong stok sparepart otomatis, pratinjau & cetak invoice struk thermal
- **Inventori & Stock Opname**: CRUD barang/jasa, dan tab Stock Opname untuk mencocokkan stok fisik dengan stok sistem
- **Pengaturan**: profil bengkel (nama, alamat, logo), export/import seluruh data dalam format JSON

Saat database kosong, aplikasi otomatis mengisi 5 contoh sparepart dan 2 contoh jasa.

## Teknologi

React (Vite), Tailwind CSS, Lucide Icons, Dexie.js (IndexedDB), React Router (HashRouter)
