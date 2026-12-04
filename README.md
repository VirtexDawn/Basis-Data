# Sistem Informasi Perpustakaan

Porting materi **CRUD Studi Kasus 1: Sistem Informasi Perpustakaan** ke
environment lokal yang sudah ada. Tiga implementasi mengelola database MariaDB
yang sama:

| Implementasi | Arsitektur | URL lokal | PM2 |
|---|---|---|---|
| PHP Native | Server-rendered HTML | <http://localhost:8000> | `1-perpus-php` |
| Python Flask | Server-rendered HTML | <http://localhost:5000> | `2-perpus-flask` |
| Node.js + Express | REST API + frontend JavaScript | <http://localhost:3000> | `3-perpus-node` |

NGINX tidak dikelola project ini. Ketiga aplikasi bind ke `0.0.0.0` agar dapat
diakses oleh NGINX milik Anda. Untuk mencoba tampilan utama, buka Node.js di
<http://localhost:3000>.

## Versi environment

Versi berikut adalah daftar environment yang dicatat di README awal project:

| Komponen | Versi |
|---|---:|
| PHP | 8.5.8 |
| Node.js | v24.18.0 |
| Python | 3.13.15 |
| Python virtual environment | 3.13.15 |
| uv | 0.13.7 |
| pnpm | 11.29.0 |

**Catatan pnpm:** manifest root dan `perpus-js` saat ini mendeklarasikan
`packageManager: pnpm@12.26.0`; gunakan versi yang dipin manifest saat
menjalankan project. Daftar versi environment awal di atas dipertahankan
sebagaimana dicatat.

## Fitur

- **Buku:** daftar, pencarian judul/pengarang, tambah, edit, dan hapus. ID buku
  wajib berformat `Bxxx`; buku yang memiliki riwayat peminjaman tidak bisa
  dihapus.
- **Peminjaman:** daftar transaksi dengan JOIN anggota/buku, filter status,
  indikator keterlambatan setelah tujuh hari, catat peminjaman, kembalikan, dan
  hapus transaksi.
- Stok berkurang saat buku dipinjam dan bertambah saat dikembalikan atau saat
  transaksi aktif dihapus. Perubahan terkait dilakukan dalam transaksi
  InnoDB dengan penguncian baris.
- Input divalidasi di server dan query database menggunakan parameter.

## Prasyarat

- Docker Desktop berjalan dengan container MariaDB dan Adminer.
- Port MariaDB `3306` dipublikasikan ke host; Adminer tersedia di
  <http://localhost:8100>.
- PHP CLI dengan ekstensi `pdo_mysql`.
- Node.js dan pnpm.
- Python 3.13+ dan uv.
- Dependensi PM2 root dipasang dengan `pnpm install`.

## Konfigurasi MariaDB

1. Pastikan container MariaDB aktif.
2. Buat file `.env` dari template. Jangan menimpa `.env` yang sudah ada:

   ```powershell
   if (-not (Test-Path .env)) { Copy-Item .env.example .env }
   ```

3. Isi kredensial database yang berlaku:

   ```dotenv
   DB_HOST=127.0.0.1
   DB_PORT=3306
   DB_USER=root
   DB_PASSWORD=<password MariaDB>
   DB_NAME=db_perpustakaan
   ```

   PM2 menjalankan aplikasi langsung di Windows, sehingga koneksi host biasanya
   memakai `127.0.0.1:3306` melalui port Docker yang dipublikasikan. Adminer
   berjalan di dalam container; untuk koneksi Adminer ke MariaDB gunakan server
   `host.docker.internal` dan port `3306`. Kedua host tersebut berbeda karena
   konteks jaringannya berbeda.

   Jika konfigurasi jaringan Windows Anda memang menyediakan alias
   `host.docker.internal` bagi proses host, `DB_HOST` dapat memakai alias
   tersebut. Gunakan host yang berhasil di-resolve dari proses aplikasi.

4. **Database belum ada:** saat aplikasi pertama kali mengakses database,
   bootstrap akan mencoba membuat database, tabel, dan data contoh dari
   `database/db_perpustakaan.sql`. User MariaDB harus memiliki izin membuat
   database dan tabel.
5. Jika bootstrap otomatis tidak diizinkan, buka Adminer di
   <http://localhost:8100>, sambungkan ke server `host.docker.internal:3306`,
   pilih **Import**, lalu jalankan `database/db_perpustakaan.sql`. Alternatifnya,
   gunakan akun MariaDB yang memiliki hak yang diperlukan.

Skrip membuat tabel InnoDB dan data awal PDF. Pembuatan tabel memakai
`IF NOT EXISTS` dan penambahan data awal memakai `INSERT IGNORE`; skrip tidak
menghapus atau mengganti baris yang sudah ada. Perubahan stok selama transaksi
aplikasi tidak di-reset oleh bootstrap.

## Install dan jalankan

Dari direktori root repository:

```powershell
pnpm install
pnpm --dir perpus-js install --frozen-lockfile
uv sync --project perpus-flask
pnpm start
```

`pnpm start` menjalankan atau me-reload ketiga aplikasi menggunakan PM2, lalu
membuka `pm2 monit` di terminal. Monitor berjalan interaktif; tutup monitor
dengan `Ctrl+C` bila ingin kembali ke prompt. Proses aplikasi tetap berjalan di
PM2.

### Perintah PM2

```powershell
pnpm status      # status proses
pnpm logs        # log proses
pnpm restart     # restart/reload aplikasi sesuai ecosystem.config.cjs
pnpm stop        # hentikan semua aplikasi di PM2
pnpm exec pm2 monit
```

Jika hanya Node yang perlu di-restart:

```powershell
pnpm exec pm2 restart 3-perpus-node --update-env
```

PM2 menyuntikkan nilai `DB_*` dari `.env` root ke ketiga aplikasi. Node
dijalankan langsung melalui `server.js` agar PM2 di Windows tidak mencoba
menafsirkan file shim `pnpm.cmd` sebagai JavaScript.

### Menjalankan aplikasi satu per satu tanpa PM2

Untuk menjalankan langsung, siapkan variabel `DB_*` di environment terlebih
dahulu, lalu:

```powershell
# PHP, dari perpus-php
php -S 0.0.0.0:8000 -t public

# Flask, dari root repository
uv run --project perpus-flask python perpus-flask/app.py

# Node, dari root repository
pnpm --dir perpus-js start
```

## API Node.js

Node menyediakan frontend statis di port 3000 dan endpoint REST berikut:

| Metode | Endpoint | Keterangan |
|---|---|---|
| GET | `/api/buku?q=` | Daftar dan pencarian buku |
| GET | `/api/buku/:id` | Detail buku |
| POST | `/api/buku` | Tambah buku |
| PUT | `/api/buku/:id` | Ubah buku |
| DELETE | `/api/buku/:id` | Hapus buku |
| GET | `/api/anggota` | Daftar anggota untuk pilihan peminjaman |
| GET | `/api/peminjaman?status=` | Daftar transaksi; filter `dipinjam` atau `kembali` |
| POST | `/api/peminjaman` | Catat peminjaman |
| PATCH | `/api/peminjaman/:id/kembali` | Proses pengembalian |
| DELETE | `/api/peminjaman/:id` | Hapus transaksi |

## Validasi dan troubleshooting

### Halaman menampilkan error database

- Periksa status MariaDB dan port `3306`.
- Pastikan `DB_USER`, `DB_PASSWORD`, `DB_NAME` benar di `.env`.
- Karena PM2 berjalan di Windows, pastikan `DB_HOST` bisa di-resolve/dijangkau
  dari Windows. Pada port Docker `3306:3306`, biasanya gunakan `127.0.0.1`.
- Jika pesan menyebut database belum ada, pastikan user punya hak bootstrap
  atau impor `database/db_perpustakaan.sql` lewat Adminer.
- Pesan `ENOTFOUND host.docker.internal` berarti hostname tidak dikenal dari
  proses aplikasi di host. Gunakan alamat host yang dapat dijangkau dari
  Windows; alamat yang dipakai Adminer di dalam Docker tidak otomatis berlaku
  untuk proses PM2 di host.

### Status PM2 `stopped` atau `errored`

```powershell
pnpm status
pnpm exec pm2 logs 3-perpus-node --lines 50
pnpm exec pm2 describe 3-perpus-node
```

Periksa log paling baru. Log lama tetap tersimpan setelah proses direstart.
Status `online` menunjukkan proses berjalan; API Node dapat diuji dengan:

```powershell
curl.exe http://localhost:3000/api/buku
```

## Pengujian

Tes unit validasi Node:

```powershell
pnpm --dir perpus-js test
```

Pemeriksaan sintaks PHP:

```powershell
Get-ChildItem perpus-php -Recurse -Filter *.php |
  ForEach-Object { php -l $_.FullName }
```

Kompilasi dan pengecekan route Flask:

```powershell
uv run --project perpus-flask python -m compileall -q perpus-flask/src/perpus_flask perpus-flask/app.py
```
