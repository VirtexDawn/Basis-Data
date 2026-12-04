# Sistem Informasi Perpustakaan

Implementasi studi kasus CRUD pada PDF untuk PHP Native, Python (Flask), dan
JavaScript (Node.js + Express). Ketiga aplikasi memakai database dan aturan bisnis
yang sama; PHP dan Flask merender HTML di server, sedangkan Express menyajikan
REST API dan frontend JavaScript.

## Database MariaDB

1. Pastikan container MariaDB berjalan dan port `3306` dipublikasikan.
2. Salin `.env.example` menjadi `.env`, lalu isi `DB_USER` dan `DB_PASSWORD`
   sesuai kredensial container MariaDB Anda. Default host mengikuti Docker Desktop:
   `host.docker.internal:3306`.
3. Jalankan `database/db_perpustakaan.sql` sekali melalui Adminer di
   `http://localhost:8100` (Server `host.docker.internal`, port `3306`) atau
   MariaDB CLI. Jika database tujuan belum ada, aplikasi akan mencoba membuat
   database, tabel, dan data contoh PDF secara otomatis. User DB harus memiliki
   hak `CREATE DATABASE` dan hak membuat tabel. Bootstrap menggunakan
   `CREATE ... IF NOT EXISTS` dan `INSERT IGNORE`, jadi tidak menghapus atau
   mengganti data yang sudah ada.

Jika proses bootstrap otomatis gagal karena hak akses, jalankan skrip tersebut
melalui Adminer sebagai user yang memiliki hak membuat database. Aplikasi akan
tetap hidup dan menampilkan pesan ini sebagai petunjuk di halaman/log.

Jika proses PM2 di Windows tidak dapat me-resolve `host.docker.internal`, gunakan
`DB_HOST=127.0.0.1` karena port container MariaDB dipublikasikan sebagai `3306:3306`.

## Prasyarat

- PHP dengan ekstensi `pdo_mysql`
- Python 3.13+ dan `uv`
- Node.js dan `pnpm`
- PM2 tersedia pada project root (`pnpm install`)

## Menjalankan semua versi dengan PM2

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
# Isi DB_USER/DB_PASSWORD di .env sebelum menjalankan
pnpm install
pnpm --dir perpus-js install --frozen-lockfile
uv sync --project perpus-flask
pnpm start
pnpm status
```

Port lokal:

| Aplikasi | URL | Port |
|---|---|---:|
| PHP Native | http://localhost:8000 | 8000 |
| Flask | http://localhost:5000 | 5000 |
| Node.js + Express | http://localhost:3000 | 3000 |

Ketiga server bind ke `0.0.0.0` agar dapat dijangkau dari container NGINX
melalui `host.docker.internal`. NGINX tidak dikonfigurasi atau dijalankan oleh
project ini; silakan arahkan reverse proxy Anda ke port aplikasi yang dipilih.

```powershell
pnpm logs
pnpm restart
pnpm stop
```

### Menjalankan satu aplikasi

PM2 mengisi konfigurasi bersama dari `.env`. Untuk menjalankan aplikasi langsung
di luar PM2, set variabel `DB_*` di environment terlebih dahulu.

- PHP: `php -S 0.0.0.0:8000 -t public` dari `perpus-php`
- Flask: `uv run python app.py` dari `perpus-flask`
- Node.js: `pnpm start` dari `perpus-js`

## Fitur

- CRUD buku, pencarian judul/pengarang, validasi ID `Bxxx`, dan penolakan hapus
  buku yang memiliki riwayat peminjaman.
- Daftar peminjaman dengan JOIN anggota/buku, filter status, indikator telat
  setelah 7 hari, pencatatan pinjam, pengembalian, dan hapus transaksi.
- Peminjaman, pengembalian, dan penghapusan transaksi memakai transaksi InnoDB
  dan penguncian baris agar stok konsisten saat permintaan bersamaan.
- Query terparameterisasi dan validasi server-side pada ketiga implementasi.