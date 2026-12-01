# Bengkel POS & Stock Opname

Aplikasi POS dan Stock Opname untuk bengkel motor. Aplikasi otomatis memilih Dexie.js (lokal/offline) atau Supabase (cloud) berdasarkan konfigurasi dan koneksi server.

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

## Deploy ke GitHub Pages

Workflow GitHub Actions otomatis membangun dan menerbitkan aplikasi saat ada push ke branch `main`. Di pengaturan repository, buka **Settings → Pages** dan ubah **Build and deployment → Source** menjadi **GitHub Actions**. Setelah workflow selesai, aplikasi tersedia di https://dzikrikhairizal02.github.io/bengkel-POS/.

Build Actions memakai base path repository `/bengkel-POS/`; build lokal tetap memakai `/`.

## Fitur

- **Dashboard**: ringkasan omzet hari ini, jumlah servis, nilai stok, daftar stok menipis, dan grafik pendapatan responsif 7 hari terakhir
- **Kasir & Invoice**: buat antrean servis atau transaksi lunas, lanjutkan tiket aktif, catat keluhan dan kilometer, lihat riwayat plat, serta cetak/kirim nota WhatsApp
- **Inventori & Stock Opname**: CRUD barang/jasa, pengaturan komisi jasa, pencocokan stok fisik, dan cetak berita acara opname
- **Komisi Mekanik**: laporan Owner atas nilai jasa dan komisi dari transaksi lunas
- **Fitur Paket**: pilih paket simulasi Basic, Pro, atau Enterprise di halaman Login; pilihan aktif disimpan di IndexedDB kecuali paket dikunci dengan `VITE_LOCKED_PLAN`
- **Inspeksi Motor 12 Titik (Pro/Enterprise)**: catatan kondisi komponen disimpan bersama transaksi dan dicetak pada invoice
- **Tutup Shift & Kas (Pro/Enterprise)**: rekonsiliasi tunai/non-tunai, modal awal, petty cash, selisih kas, dan riwayat lokal
- **Pembelian / Restok (Pro/Enterprise, Owner)**: catat pembelian tunai/tempo, stok dan harga modal otomatis diperbarui, serta pelunasan hutang supplier
- **Booking Servis Online (Enterprise)**: formulir publik `#/booking`, inbox booking di Kasir, dan penerimaan booking menjadi antrean kerja
- **Multi-Cabang (Enterprise, Owner)**: pilih cabang untuk operasional, lihat ringkasan semua cabang pada Dashboard, dan transfer stok antar gudang dengan riwayat
- **Pengaturan**: profil bengkel, export/import JSON, dan reset katalog ke mode klien baru
- **Login dua lapis**: username/password untuk masuk, lalu PIN enam digit untuk membuka layar kunci otomatis
- **Keamanan Akun Saya**: atur kunci otomatis 1/3/5 menit, password, dan PIN untuk Owner maupun Kasir

Saat database lokal baru kosong, aplikasi mengisi 30 sparepart berkode `SPR-001`–`SPR-030`, 8 jasa berkode `JSA-001`–`JSA-008`, 8 transaksi contoh, 2 faktur pembelian, 2 booking contoh, serta cabang `Cabang Pusat` dan `Cabang 2`. Seed memakai kode unik dan aman dipanggil berulang; data IndexedDB yang memiliki SKU ganda dibersihkan otomatis sambil memperbarui referensi transaksi, pembelian, dan stock opname. Katalog Kasir menyediakan filter kategori dan pagination 24 item per halaman. Reset Mode Klien Baru memulihkan katalog standar dan profil bengkel, menghapus transaksi, faktur, booking, transfer, dan stok cabang; seed transaksi demo tidak dibuat kembali.

## Teknologi

React (Vite), Tailwind CSS, Lucide Icons, Dexie.js (IndexedDB), Supabase, React Router (HashRouter)

## Backend Supabase

1. Salin `.env.example` menjadi `.env.local`, lalu isi `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY` dari pengaturan project Supabase. Untuk mengunci paket pada build produksi, isi `VITE_LOCKED_PLAN` dengan `BASIC`, `PRO`, atau `ENTERPRISE`; switcher simulasi akan disembunyikan.
2. Jalankan `supabase/schema.sql` melalui Supabase SQL Editor.
3. Buat akun melalui Supabase Authentication. Trigger schema membuat profil awal dengan role `kasir`; untuk menetapkan akun pemilik, ubah role profil tersebut menjadi `owner` di SQL Editor. Kasir tambahan perlu memiliki `owner_id` yang sama dengan profil Owner bengkel.
4. Jalankan ulang Vite setelah mengubah variabel `.env.local`.

Mode Cloud Server dipilih otomatis saat `VITE_SUPABASE_URL` terisi dan browser berstatus online; selain itu aplikasi memakai Mode Lokal. Pada login cloud, masukkan email akun Supabase. Data lokal dan cloud disimpan terpisah; data lokal dicadangkan di IndexedDB ketika aplikasi beralih sementara ke cloud. Import/reset data hanya tersedia dalam mode lokal.

Mode Lokal menyimpan akun dan data di browser, sehingga perlindungan sesi lokal bukan batas keamanan terhadap orang yang menguasai perangkat atau DevTools. Untuk penggunaan multi-user atau data sensitif, gunakan Mode Cloud dengan RLS Supabase dan amankan perangkat yang menjalankan aplikasi.

Di Kasir, tiket yang disimpan ke antrean tidak mengurangi stok. Stok diperiksa dan dikurangi dari cabang aktif saat tiket dilunasi; transaksi antrean tidak dihitung sebagai omzet atau komisi. KM servis berikutnya dihitung 2.000 km dari KM saat ini. Terapkan ulang `supabase/schema.sql` untuk menambahkan dukungan tabel/RPC paket sebelumnya, booking publik, cabang, stok cabang, dan transfer stok. Untuk booking publik Cloud, database harus memiliki tepat satu profil Owner bengkel agar permintaan tanpa login memiliki tujuan tenant yang jelas. Pengaturan paket demo dan riwayat tutup shift disimpan lokal di IndexedDB perangkat, termasuk saat aplikasi berjalan dengan cache mode Cloud.

Tombol Isi Demo mengisi username dan password ke formulir; pengguna tetap menekan tombol Masuk. Data kredensial lokal disimpan sebagai hash SHA-256 di IndexedDB.
