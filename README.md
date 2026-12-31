# SiKurikulum SMP2 — Versi Cloud (Google Sheets + GitHub Pages + APK Android)

Aplikasi administrasi Wakasek Kurikulum 1 Tahun Pelajaran untuk **SMP Negeri 2 Padarincang** yang kini terhubung dengan **Google Sheets sebagai Backend Cloud**, sehingga bisa dibuka dari mana saja (HP, laptop, browser, maupun APK Android) dengan data yang selalu terupdate secara otomatis!

## Struktur Paket
- `backend/Database_SiKurikulum_SMPN2_Padarincang.xlsx` — File database 13 sheet siap impor ke Google Sheets (sudah berisi seluruh data real SMPN 2 Padarincang).
- `backend/Code.gs` — Kode Google Apps Script untuk dipasang di **Extensions → Apps Script** pada Google Sheets.
- `www/` — Aplikasi web siap hosting di **GitHub Pages** & dibungkus menjadi **APK Android**.
- `www/config.js` — Tempat menempelkan URL Web App Google Sheets agar semua perangkat otomatis terhubung.
- `.github/workflows/deploy-pages.yml` — Workflow otomatis hosting website ke **GitHub Pages**.
- `.github/workflows/build-apk.yml` — Workflow otomatis build **APK Android** berikon logo SMPN 2 Padarincang.

---

## Panduan Pemasangan (3 Langkah Cepat)

### Langkah 1: Siapkan Database Google Sheets & Apps Script
1. Upload file `Database_SiKurikulum_SMPN2_Padarincang.xlsx` ke **Google Drive** Anda.
2. Klik dua kali file tersebut lalu pilih **Open with Google Sheets** → klik menu **File → Save as Google Sheets** (Simpan sebagai Google Spreadsheet).
3. Di Google Sheets tersebut, klik menu **Extensions (Ekstensi) → Apps Script**.
4. Hapus kode bawaan (`function myFunction()...`), lalu salin-tempel seluruh isi file `backend/Code.gs`, kemudian tekan **Save** (`Ctrl + S`).
5. Klik tombol **Deploy (Terapkan) → New deployment (Deployment baru)**.
6. Klik ikon gerigi di samping *Select type* → pilih **Web app (Aplikasi web)**:
   - **Execute as (Jalankan sebagai):** `Me` (Saya)
   - **Who has access (Yang memiliki akses):** `Anyone` (Siapa saja)
7. Klik **Deploy** → klik **Authorize access** → pilih akun Google Anda → klik *Advanced* → *Go to ... (unsafe)* → **Allow**.
8. **Salin Web App URL** yang muncul (berakhiran `/exec`).

### Langkah 2: Hubungkan URL ke Aplikasi
Buka file `www/config.js` lalu tempelkan URL Web App tadi di baris `webAppUrl`:
```js
window.SIKURIKULUM_CLOUD_CONFIG = {
  webAppUrl: "https://script.google.com/macros/s/PASTE_URL_ANDA_DI_SINI/exec",
  apiToken: "",
  autoSync: true
};
```
*(Anda juga bisa mengisi atau mengganti URL ini kapan saja langsung dari dalam aplikasi pada menu **⚙️ Pengaturan & Unduh**.)*

### Langkah 3: Hosting di GitHub Pages (+ Build APK Otomatis)
1. Upload seluruh isi folder paket ini (termasuk folder `.github/`, `www/`, `resources/`, `package.json`, `capacitor.config.json`) ke repositori GitHub Anda.
2. Untuk mengaktifkan **Website Online (GitHub Pages)**:
   - Buka tab **Settings** di repositori GitHub → pilih menu **Pages** di sebelah kiri.
   - Pada bagian **Build and deployment → Source**, ubah menjadi **GitHub Actions**.
   - Buka tab **Actions** → jalankan workflow **Deploy Web App ke GitHub Pages** (atau tunggu otomatis selesai saat push).
   - Link website Anda (`https://<username>.github.io/<nama-repo>/`) siap dibuka dari mana saja!
3. Untuk mengunduh **APK Android**:
   - Di tab **Actions**, klik workflow **Build Android APK - SiKurikulum SMP2** → unduh file `.apk` pada bagian **Artifacts**.
