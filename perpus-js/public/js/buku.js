import { api, escapeHtml, showMessage } from "./api.js";

const tableBody = document.getElementById("daftar-buku");
const modal = document.getElementById("book-modal");
const form = document.getElementById("form-buku");
const searchForm = document.getElementById("form-cari");
let editingId = null;

async function loadBooks(query = "") {
  tableBody.innerHTML = '<tr><td class="empty" colspan="7">Memuat data...</td></tr>';
  try {
    const books = await api(`/api/buku?q=${encodeURIComponent(query)}`);
    if (!books.length) {
      tableBody.innerHTML = '<tr><td class="empty" colspan="7">Data buku tidak ditemukan.</td></tr>';
      return;
    }
    tableBody.innerHTML = books.map((book) => `
      <tr>
        <td class="mono">${escapeHtml(book.id_buku)}</td>
        <td class="book-title">${escapeHtml(book.judul)}</td>
        <td>${escapeHtml(book.pengarang)}</td>
        <td>${escapeHtml(book.penerbit || "—")}</td>
        <td>${escapeHtml(book.tahun_terbit || "—")}</td>
        <td><span class="stock ${Number(book.stok) === 0 ? "stock-empty" : ""}">${escapeHtml(book.stok)}</span></td>
        <td class="actions">
          <button class="button button-small button-muted" data-edit="${escapeHtml(book.id_buku)}">Edit</button>
          <button class="button button-small button-danger" data-delete="${escapeHtml(book.id_buku)}">Hapus</button>
        </td>
      </tr>`).join("");
  } catch (error) {
    tableBody.innerHTML = '<tr><td class="empty" colspan="7">Tidak dapat memuat data buku.</td></tr>';
    showMessage(error.message, "danger");
  }
}

function openModal(book = null) {
  editingId = book?.id_buku ?? null;
  form.reset();
  form.elements.id_buku.readOnly = Boolean(editingId);
  document.getElementById("judul-modal").textContent = editingId ? "Edit Buku" : "Tambah Buku";
  document.getElementById("pesan-modal").replaceChildren();
  if (book) {
    for (const field of ["id_buku", "judul", "pengarang", "penerbit", "tahun_terbit", "stok"]) {
      form.elements[field].value = book[field] ?? "";
    }
  } else {
    form.elements.stok.value = "0";
  }
  modal.showModal();
}

document.getElementById("btn-tambah").addEventListener("click", () => openModal());
document.getElementById("btn-tutup").addEventListener("click", () => modal.close());
document.getElementById("btn-batal").addEventListener("click", () => modal.close());
modal.addEventListener("click", (event) => {
  if (event.target === modal) modal.close();
});

tableBody.addEventListener("click", async (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  try {
    if (button.dataset.edit) {
      openModal(await api(`/api/buku/${encodeURIComponent(button.dataset.edit)}`));
    } else if (button.dataset.delete && window.confirm(`Hapus buku ${button.dataset.delete}?`)) {
      const result = await api(`/api/buku/${encodeURIComponent(button.dataset.delete)}`, { method: "DELETE" });
      showMessage(result.message);
      await loadBooks(document.getElementById("input-cari").value.trim());
    }
  } catch (error) {
    showMessage(error.message, "danger");
  }
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const body = Object.fromEntries(new FormData(form));
  try {
    const result = editingId
      ? await api(`/api/buku/${encodeURIComponent(editingId)}`, { method: "PUT", body })
      : await api("/api/buku", { method: "POST", body });
    modal.close();
    showMessage(result.message);
    await loadBooks(document.getElementById("input-cari").value.trim());
  } catch (error) {
    showMessage(error.message, "danger", "pesan-modal");
  }
});

searchForm.addEventListener("submit", (event) => {
  event.preventDefault();
  loadBooks(document.getElementById("input-cari").value.trim());
});

loadBooks();
