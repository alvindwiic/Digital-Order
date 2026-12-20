# Digital Order & Inventory Hub

Aplikasi back-office untuk toko produk digital (top-up game, voucher, template desain): mengelola katalog, memproses pesanan dari menunggu sampai selesai atau refund, menghitung laba bersih per transaksi secara langsung, dan mencatat setiap perubahan status di audit log. Dibuat dengan **React + TypeScript (strict)**; data v1 tersimpan di browser (localStorage) dengan seed data siap pakai.

**Demo:** tautan menyusul setelah deploy.

## Tampilan

|                                                                                    |                                                                                                               |
| ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| ![Halaman Pesanan dengan KPI, filter, dan tabel](docs/screenshots/01-pesanan.png)  | ![Detail pesanan dengan snapshot harga, balasan cepat, dan audit log](docs/screenshots/02-detail-pesanan.png) |
| **Pesanan**: KPI, filter, tabel, ekspor CSV/JSON                                   | **Detail pesanan**: snapshot harga, aksi status, balasan cepat, audit log                                     |
| ![Form buat pesanan dengan pratinjau margin](docs/screenshots/03-buat-pesanan.png) | ![Peringatan pesanan ganda](docs/screenshots/04-pesanan-ganda.png)                                            |
| **Buat pesanan**: pratinjau laba sebelum disimpan                                  | **Pesanan ganda**: peringatan, lalu Tetap buat tercatat di audit                                              |
| ![Katalog produk](docs/screenshots/05-katalog.png)                                 | ![Tambah produk dengan rekomendasi harga](docs/screenshots/06-tambah-produk-rekomendasi.png)                  |
| **Katalog**: laba per unit, stok menipis, arsip                                    | **Rekomendasi harga** dari target margin                                                                      |
| ![Simulasi harga massal](docs/screenshots/07-simulasi.png)                         |                                                                                                               |
| **Simulasi harga massal**: lihat produk mana yang menjadi rugi sebelum menerapkan  |                                                                                                               |

Di layar HP (di bawah 640 px) tabel berubah menjadi kartu:

|                                                          |                                                                       |                                                                |
| -------------------------------------------------------- | --------------------------------------------------------------------- | -------------------------------------------------------------- |
| ![Pesanan di HP](docs/screenshots/08-mobile-pesanan.png) | ![Kartu pesanan di HP](docs/screenshots/08b-mobile-kartu-pesanan.png) | ![Detail pesanan di HP](docs/screenshots/11-mobile-detail.png) |
| ![Katalog di HP](docs/screenshots/09-mobile-katalog.png) | ![Simulasi harga di HP](docs/screenshots/10-mobile-simulasi.png)      |                                                                |

## Fitur

- **Pesanan:** buat pesanan dengan pratinjau margin langsung; siklus status menunggu, diproses, selesai, dibatalkan, refund; refund penuh dan sebagian dengan validasi sisa nominal; peringatan pesanan ganda; pencarian, filter status, kategori, dan rentang waktu; ekspor CSV dan JSON.
- **Audit log:** setiap perubahan status tercatat (waktu, status asal dan tujuan, catatan) dan bersifat append-only.
- **Balasan cepat:** template pesan konfirmasi dan refund siap salin, dengan cadangan bila clipboard tidak tersedia.
- **Katalog:** tambah, edit, dan arsipkan produk; kalkulator margin; rekomendasi harga dari target margin; penambahan stok dengan catatan; peringatan stok menipis.
- **Simulasi harga massal:** ubah modal atau harga per kategori (persen atau nominal), lihat margin sebelum dan sesudah, terapkan, urungkan satu langkah.
- **KPI:** laba bersih, omzet bersih, rasio refund, pesanan berjalan, mengikuti filter aktif.

## Menjalankan

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # semua tes
npm run typecheck && npm run lint && npm run build
npm run preview    # cek versi produksi di http://localhost:4173
```

Tombol **Reset data demo** di pojok kanan atas mengembalikan 8 produk dan 40 pesanan contoh.

## Deploy (Vercel)

Proyek ini statis (hasil `npm run build` ada di `dist/`), jadi cukup dihubungkan ke Vercel:

1. Dorong proyek ke GitHub (sertakan `package-lock.json`).
2. Di vercel.com pilih **Add New, Project**, impor repositori ini. Preset Vite terdeteksi otomatis; tidak ada variabel lingkungan yang perlu diisi.
3. Klik **Deploy**. Setiap push ke `main` akan men-deploy ulang secara otomatis.

`vercel.json` mengatur cache panjang untuk berkas ber-hash dan header keamanan, termasuk Content-Security-Policy yang ketat (tanpa `unsafe-eval`; karena itu Zod dijalankan tanpa JIT).

## Pengujian dan kualitas

- **133 tes** (Vitest, Testing Library): logika domain, penyimpanan, service, dan alur layar yang benar-benar diklik (buat pesanan, refund, katalog, simulasi).
- **axe-core:** 0 pelanggaran pada 19 keadaan layar (termasuk dialog, pesan error, empty state, dan tampilan HP), diperiksa di browser sungguhan termasuk kontras warna.
- **Lighthouse** (build lokal, desktop dan HP, ketiga halaman): Accessibility **100**, Best Practices **100**, SEO **100**. Performance 82 sampai 100 tergantung halaman, diukur di mesin dengan CPU terbatas.
- Strict TypeScript (`strict`, `noUncheckedIndexedAccess`), lint tanpa peringatan, dan CI (GitHub Actions) yang menjalankan lint, typecheck, tes, dan build.

## Arsitektur

```
UI (src/ui)  →  state (src/state): service + konteks React
                     ├─→ domain (src/domain): aturan bisnis murni, tanpa React
                     └─→ data (src/data): repository → localStorage, divalidasi Zod
```

- `src/domain/`: margin, siklus pesanan, refund, stok, katalog, simulasi harga, KPI, filter. Fungsi murni: input sama, hasil sama.
- `src/data/`: skema Zod, penyimpanan dengan versi skema dan migrasi, repository, seed.
- `src/state/`: `hubService` merangkai domain dan repository; `HubProvider` menyajikannya ke komponen.
- `src/ui/`: halaman, dialog, dan komponen. Token desain Ledger Jade ada di `src/index.css`.

## Keputusan teknis

- **Uang integer, persen dalam basis point.** Semua rupiah berupa bilangan bulat dan persen disimpan sebagai bps (250 = 2,5%). Fee dibulatkan dengan aritmetika integer, jadi tidak ada galat floating point.
- **Status pesanan sebagai discriminated union.** Data khusus per status (bukti pemrosesan, alasan batal, riwayat refund) dipaksa oleh compiler.
- **Satu pintu perubahan.** Semua perubahan status lewat `applyAction`, yang mengembalikan state baru dan tidak memutasi input.
- **Penulisan atomik.** Satu aksi menulis pesanan, stok, dan audit dalam satu penulisan. Bila penyimpanan penuh, state lama tetap utuh.
- **Snapshot harga.** Harga, modal, dan fee disimpan di pesanan, jadi mengubah katalog atau menjalankan simulasi tidak mengubah laba pesanan lama.
- **Rekomendasi harga diverifikasi.** Rumus harga minimum dicek ulang terhadap pembulatan fee, karena rumus murni bisa meleset satu rupiah dari target margin.
- **Skema data berversi dengan migrasi.** Skema sekarang v2 (menambah log stok); data v1 dinaikkan otomatis. Data rusak disalin ke cadangan sebelum direset, bukan dibuang diam-diam.
- **Validasi di perbatasan.** Data dari localStorage bisa rusak atau diedit manual, jadi divalidasi dengan Zod, termasuk aturan antar-data (id unik, audit menunjuk pesanan yang ada).
- **Seed dibangkitkan lewat fungsi domain.** Data contoh dibuat dengan `createOrder` dan `applyAction`, bukan ditulis tangan, sehingga KPI dan audit pasti konsisten.
- **Repository sebagai batas.** UI tidak tahu data disimpan di mana. Mengganti localStorage dengan server cukup mengganti implementasi repository.
- **Satu tampilan dirender, bukan dua yang disembunyikan.** Tabel atau kartu dipilih lewat `matchMedia`, sehingga pembaca layar tidak membaca dua versi.
- **`<dialog>` bawaan browser** untuk dialog dan drawer: focus trap, tombol Esc, dan penonaktifan halaman belakang gratis.
- **Ekspor CSV aman.** Teks yang diawali `=`, `+`, `-`, atau `@` diberi apostrof untuk mencegah CSV injection; file memakai BOM agar Excel membaca huruf dengan benar.
- **Routing hash tanpa pustaka.** Jalan di hosting statis tanpa pengaturan tambahan; judul tab dan fokus ikut berpindah saat ganti halaman.

## Batasan v1

- Tanpa login dan hak akses, dan data hanya ada di browser pengguna.
- Satu pesanan berisi satu produk; satu mata uang (rupiah).
- Fee kanal bayar tidak dikembalikan saat refund.
- Undo simulasi harga hanya satu langkah dan hanya selama sesi.

## Rencana v2

- Ganti repository ke Supabase (Postgres, auth, row-level security) tanpa menulis ulang domain dan UI.
- Riwayat perubahan harga yang tersimpan, sehingga undo bertahan setelah halaman dimuat ulang.
- Pesanan dengan banyak item.

## Struktur folder

```
src/
  domain/   logika murni + tes
  data/     skema, penyimpanan, repository, seed + tes
  state/    service dan konteks React + tes
  ui/       halaman dan komponen + tes
docs/screenshots/   gambar untuk README
```
#   D i g i t a l - O r d e r  
 