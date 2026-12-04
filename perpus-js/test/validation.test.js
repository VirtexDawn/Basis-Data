import test from "node:test";
import assert from "node:assert/strict";
import { bookInput, validateBook } from "../src/routes/buku.js";
import { validDate } from "../src/routes/peminjaman.js";

test("book IDs must follow the Bxxx format on create", () => {
  const book = bookInput({
    id_buku: "b008",
    judul: "Pemrograman Web",
    pengarang: "Ahmad Fikri",
    stok: "5",
  });
  assert.equal(book.id_buku, "B008");
  assert.deepEqual(validateBook(book), []);
  assert.ok(validateBook({ ...book, id_buku: "X1" }).some((error) => error.includes("Bxxx")));
});

test("book updates do not validate or change the submitted ID", () => {
  const book = bookInput({
    id_buku: "B001",
    judul: "Judul",
    pengarang: "Penulis",
    stok: "0",
  });
  assert.deepEqual(validateBook(book, true), []);
});

test("book fields reject missing names, invalid years, and negative stock", () => {
  const errors = validateBook(
    bookInput({
      id_buku: "B009",
      judul: "",
      pengarang: "",
      tahun_terbit: "20xx",
      stok: "-1",
    }),
  );
  assert.equal(errors.length, 4);
});

test("loan dates must be real ISO calendar dates", () => {
  assert.equal(validDate("2026-11-20"), true);
  assert.equal(validDate("2026-02-30"), false);
  assert.equal(validDate("20-11-2026"), false);
});
