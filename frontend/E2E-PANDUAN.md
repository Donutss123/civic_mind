# CivicMind - Paket Pengujian Otomatis (Playwright)

Paket ini menjalankan smoke test awal pada frontend React/Vite dan backend Express.
Skenario dalam paket ini **tidak membuat akun, tidak membuat laporan, dan tidak mengubah status data**.

## 1. Pasang Playwright

Buka PowerShell di folder `D:\civic_mind\frontend`:

```powershell
npm install -D @playwright/test
npx playwright install chromium
```

## 2. Salin file dari paket

Salin `playwright.config.ts` ke root folder `frontend`, lalu salin folder `tests` ke root folder `frontend`.

Struktur akhirnya:

```text
frontend/
  playwright.config.ts
  tests/
    smoke.spec.ts
  package.json
  src/
  ...
```

## 3. Tambahkan script npm

Di `frontend/package.json`, tambahkan script berikut ke bagian `scripts`:

```json
"test:e2e": "playwright test",
"test:e2e:report": "playwright show-report playwright-report"
```

Jangan menghapus script yang sudah ada (`dev`, `build`, `lint`, dan `preview`).

## 4. Jalankan pengujian

Dari folder `frontend`:

```powershell
npm run test:e2e
```

Konfigurasi akan memakai server yang sudah aktif pada alamat lokal atau menyalakan server jika belum aktif. Pastikan backend berjalan pada port 5000 dan Vite frontend pada port 5173. Konfigurasi backend saat ini mengizinkan origin `http://localhost:5173`, jadi jangan mengganti host frontend menjadi `127.0.0.1` saat membuka browser.

## 5. Buka laporan HTML

```powershell
npm run test:e2e:report
```

Laporan HTML juga disimpan di `frontend/playwright-report/`.

## Skenario yang dicakup

1. Backend health check merespons 200.
2. Beranda tampil dan tautan login/daftar tersedia.
3. Halaman login menampilkan field yang benar.
4. Halaman pendaftaran warga menampilkan field yang benar.
5. Dashboard warga/admin/petugas mengarahkan pengguna yang belum login ke login.
6. Kredensial login palsu ditolak dengan pesan yang sesuai.

## Batasan

Paket ini adalah smoke test awal, bukan pengujian menyeluruh alur warga-admin-petugas. Pengujian yang membuat laporan atau mengubah status memerlukan akun uji per role dan data uji yang disetujui. Jangan memasukkan kredensial akun asli ke source code atau commit Git.
