import "./src/config.js";
import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import bukuRouter from "./src/routes/buku.js";
import anggotaRouter from "./src/routes/anggota.js";
import peminjamanRouter from "./src/routes/peminjaman.js";
import { initializeDatabaseIfMissing, pool } from "./src/db.js";

const directory = path.dirname(fileURLToPath(import.meta.url));
const app = express();

app.use(express.json({ limit: "64kb" }));
app.use(express.static(path.join(directory, "public")));
app.use("/api/buku", bukuRouter);
app.use("/api/anggota", anggotaRouter);
app.use("/api/peminjaman", peminjamanRouter);
app.use("/api", (_request, response) => {
  response.status(404).json({ errors: ["Endpoint tidak ditemukan."] });
});
app.use((error, _request, response, _next) => {
  if (error instanceof SyntaxError && "body" in error) {
    return response.status(400).json({ errors: ["JSON request tidak valid."] });
  }
  console.error("Express request failed:", error);
  response.status(500).json({ errors: ["Terjadi kesalahan pada server."] });
});

const port = Number(process.env.PORT || 3000);
const host = process.env.HOST || "0.0.0.0";
const server = app.listen(port, host);
server.on("listening", () => {
  console.log(`Perpus Node berjalan pada http://${host}:${port}`);
  initializeDatabaseIfMissing().catch((error) => {
    console.error("Inisialisasi database otomatis gagal:", error.message);
    console.error("Jalankan database/db_perpustakaan.sql melalui Adminer, lalu periksa izin user database.");
  });
});

function shutdown() {
  server.close(() => {
    pool.end().then(() => process.exit(0)).catch((error) => {
      console.error("Gagal menutup connection pool:", error);
      process.exit(1);
    });
  });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
