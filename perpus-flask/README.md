## Perpus Flask

Versi server-side rendering pada studi kasus perpustakaan. Jalankan dari root
repository setelah menyiapkan `.env` dan database:

```powershell
uv sync --project perpus-flask
uv run --project perpus-flask python perpus-flask/app.py
```

Server berjalan pada `0.0.0.0:5000`. Variabel koneksi MariaDB (`DB_HOST`,
`DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`) dibaca dari environment.