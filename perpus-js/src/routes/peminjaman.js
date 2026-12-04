import { Router } from "express";
import { inTransaction, pool, sendDatabaseError } from "../db.js";

const router = Router();

class OperationError extends Error {
  constructor(message, status = 409) {
    super(message);
    this.status = status;
  }
}

export function validDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}

function sendOperationError(response, error) {
  if (error instanceof OperationError) {
    return response.status(error.status).json({ errors: [error.message] });
  }
  return sendDatabaseError(response, error);
}

router.get("/", async (request, response) => {
  const status = ["dipinjam", "kembali"].includes(request.query.status)
    ? request.query.status
    : "";
  let sql = `
    SELECT p.id_pinjam, p.id_buku, a.nama, b.judul, p.tgl_pinjam, p.tgl_kembali,
           p.status,
           CASE WHEN p.status = 'dipinjam'
                THEN GREATEST(DATEDIFF(CURDATE(), p.tgl_pinjam) - 7, 0)
                ELSE 0 END AS hari_terlambat
    FROM peminjaman p
    INNER JOIN anggota a ON a.id_anggota = p.id_anggota
    INNER JOIN buku b ON b.id_buku = p.id_buku
  `;
  const params = [];
  if (status) {
    sql += " WHERE p.status = ?";
    params.push(status);
  }
  sql += " ORDER BY p.tgl_pinjam DESC, p.id_pinjam DESC";
  try {
    const [rows] = await pool.execute(sql, params);
    response.json(rows);
  } catch (error) {
    sendDatabaseError(response, error);
  }
});

router.post("/", async (request, response) => {
  const memberId = String(request.body?.id_anggota ?? "").trim().toUpperCase();
  const bookId = String(request.body?.id_buku ?? "").trim().toUpperCase();
  const loanDate = String(request.body?.tgl_pinjam ?? "").trim();
  if (
    !/^A\d{3}$/.test(memberId) ||
    !/^B\d{3}$/.test(bookId) ||
    !validDate(loanDate)
  ) {
    return response.status(422).json({
      errors: ["Anggota, buku, dan tanggal pinjam wajib diisi dengan benar."],
    });
  }
  try {
    await inTransaction(async (connection) => {
      const [books] = await connection.execute(
        "SELECT stok FROM buku WHERE id_buku = ? FOR UPDATE",
        [bookId],
      );
      if (!books.length || books[0].stok < 1) {
        throw new OperationError("Stok buku habis atau buku tidak ditemukan.");
      }
      await connection.execute(
        `INSERT INTO peminjaman (id_anggota, id_buku, tgl_pinjam, status)
         VALUES (?, ?, ?, 'dipinjam')`,
        [memberId, bookId, loanDate],
      );
      await connection.execute("UPDATE buku SET stok = stok - 1 WHERE id_buku = ?", [
        bookId,
      ]);
    });
    response.status(201).json({ message: "Peminjaman berhasil dicatat." });
  } catch (error) {
    sendOperationError(response, error);
  }
});

router.patch("/:id/kembali", async (request, response) => {
  const id = Number(request.params.id);
  if (!Number.isSafeInteger(id) || id < 1) {
    return response.status(422).json({ errors: ["ID transaksi tidak valid."] });
  }
  try {
    await inTransaction(async (connection) => {
      const [loans] = await connection.execute(
        "SELECT id_buku, status FROM peminjaman WHERE id_pinjam = ? FOR UPDATE",
        [id],
      );
      if (!loans.length || loans[0].status !== "dipinjam") {
        throw new OperationError(
          "Transaksi tidak ditemukan atau sudah dikembalikan.",
        );
      }
      await connection.execute(
        "UPDATE peminjaman SET status = 'kembali', tgl_kembali = CURDATE() WHERE id_pinjam = ?",
        [id],
      );
      await connection.execute("UPDATE buku SET stok = stok + 1 WHERE id_buku = ?", [
        loans[0].id_buku,
      ]);
    });
    response.json({ message: "Buku berhasil dikembalikan." });
  } catch (error) {
    sendOperationError(response, error);
  }
});

router.delete("/:id", async (request, response) => {
  const id = Number(request.params.id);
  if (!Number.isSafeInteger(id) || id < 1) {
    return response.status(422).json({ errors: ["ID transaksi tidak valid."] });
  }
  try {
    await inTransaction(async (connection) => {
      const [loans] = await connection.execute(
        "SELECT id_buku, status FROM peminjaman WHERE id_pinjam = ? FOR UPDATE",
        [id],
      );
      if (!loans.length) {
        throw new OperationError("Transaksi tidak ditemukan.", 404);
      }
      if (loans[0].status === "dipinjam") {
        await connection.execute(
          "UPDATE buku SET stok = stok + 1 WHERE id_buku = ?",
          [loans[0].id_buku],
        );
      }
      await connection.execute("DELETE FROM peminjaman WHERE id_pinjam = ?", [id]);
    });
    response.json({ message: "Transaksi berhasil dihapus." });
  } catch (error) {
    sendOperationError(response, error);
  }
});

export default router;
