import { Router } from "express";
import { pool, sendDatabaseError } from "../db.js";

const router = Router();

export function bookInput(body = {}) {
  return {
    id_buku: String(body.id_buku ?? "").trim().toUpperCase(),
    judul: String(body.judul ?? "").trim(),
    pengarang: String(body.pengarang ?? "").trim(),
    penerbit: String(body.penerbit ?? "").trim(),
    tahun_terbit: String(body.tahun_terbit ?? "").trim(),
    stok: String(body.stok ?? "0").trim(),
  };
}

export function validateBook(book, editing = false) {
  const errors = [];
  if (!editing && !/^B\d{3}$/.test(book.id_buku)) {
    errors.push("ID buku harus berformat Bxxx, contoh B008.");
  }
  if (!book.judul || book.judul.length > 100) {
    errors.push("Judul wajib diisi dan maksimal 100 karakter.");
  }
  if (!book.pengarang || book.pengarang.length > 50) {
    errors.push("Pengarang wajib diisi dan maksimal 50 karakter.");
  }
  if (book.penerbit.length > 50) {
    errors.push("Penerbit maksimal 50 karakter.");
  }
  if (book.tahun_terbit && !/^\d{1,4}$/.test(book.tahun_terbit)) {
    errors.push("Tahun terbit harus berupa angka.");
  }
  if (!/^\d+$/.test(book.stok)) {
    errors.push("Stok harus berupa bilangan bulat minimal 0.");
  }
  return errors;
}

router.get("/", async (request, response) => {
  const query = String(request.query.q ?? "").trim();
  try {
    const [rows] = await pool.execute(
      `SELECT id_buku, judul, pengarang, penerbit, tahun_terbit, stok
       FROM buku
       WHERE judul LIKE ? OR pengarang LIKE ?
       ORDER BY id_buku`,
      [`%${query}%`, `%${query}%`],
    );
    response.json(rows);
  } catch (error) {
    sendDatabaseError(response, error);
  }
});

router.get("/:id", async (request, response) => {
  try {
    const [rows] = await pool.execute("SELECT * FROM buku WHERE id_buku = ?", [
      request.params.id.toUpperCase(),
    ]);
    if (!rows.length) {
      return response.status(404).json({ errors: ["Buku tidak ditemukan."] });
    }
    response.json(rows[0]);
  } catch (error) {
    sendDatabaseError(response, error);
  }
});

router.post("/", async (request, response) => {
  const book = bookInput(request.body);
  const errors = validateBook(book);
  if (errors.length) {
    return response.status(422).json({ errors });
  }
  try {
    await pool.execute(
      `INSERT INTO buku (id_buku, judul, pengarang, penerbit, tahun_terbit, stok)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        book.id_buku,
        book.judul,
        book.pengarang,
        book.penerbit || null,
        book.tahun_terbit ? Number(book.tahun_terbit) : null,
        Number(book.stok),
      ],
    );
    response.status(201).json({ message: "Buku berhasil ditambahkan." });
  } catch (error) {
    sendDatabaseError(response, error);
  }
});

router.put("/:id", async (request, response) => {
  const book = bookInput({ ...request.body, id_buku: request.params.id });
  const errors = validateBook(book, true);
  if (errors.length) {
    return response.status(422).json({ errors });
  }
  try {
    const [result] = await pool.execute(
      `UPDATE buku
       SET judul = ?, pengarang = ?, penerbit = ?, tahun_terbit = ?, stok = ?
       WHERE id_buku = ?`,
      [
        book.judul,
        book.pengarang,
        book.penerbit || null,
        book.tahun_terbit ? Number(book.tahun_terbit) : null,
        Number(book.stok),
        request.params.id.toUpperCase(),
      ],
    );
    if (!result.affectedRows) {
      return response.status(404).json({ errors: ["Buku tidak ditemukan."] });
    }
    response.json({ message: "Data buku berhasil diperbarui." });
  } catch (error) {
    sendDatabaseError(response, error);
  }
});

router.delete("/:id", async (request, response) => {
  try {
    const [result] = await pool.execute("DELETE FROM buku WHERE id_buku = ?", [
      request.params.id.toUpperCase(),
    ]);
    if (!result.affectedRows) {
      return response.status(404).json({ errors: ["Buku tidak ditemukan."] });
    }
    response.json({ message: "Buku berhasil dihapus." });
  } catch (error) {
    sendDatabaseError(response, error);
  }
});

export default router;
