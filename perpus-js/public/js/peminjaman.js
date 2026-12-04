import { api, escapeHtml, showMessage } from "./api.js";

const tableBody = document.getElementById("daftar-peminjaman");
const filter = document.getElementById("filter-status");
const form = document.getElementById("form-pinjam");

function today() {
  const date = new Date();
  const pad = (value) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

async function loadOptions() {
  const [members, books] = await Promise.all([api("/api/anggota"), api("/api/buku")]);
  form.elements.id_anggota.innerHTML =
    '<option value="">Pilih anggota</option>' +
    members.map((member) => `<option value="${escapeHtml(member.id_anggota)}">${escapeHtml(member.id_anggota)} · ${escapeHtml(member.nama)}</option>`).join("");
  form.elements.id_buku.innerHTML =
    '<option value="">Pilih buku</option>' +
    books.filter((book) => Number(book.stok) > 0)
      .map((book) => `<option value="${escapeHtml(book.id_buku)}">${escapeHtml(book.judul)} (stok ${escapeHtml(book.stok)})</option>`).join("");
}

function loanStatus(loan) {
  if (loan.status === "kembali") return '<span class="badge badge-green">Kembali</span>';
  if (Number(loan.hari_terlambat) > 0) {
    return `<span class="badge badge-red">Terlambat ${escapeHtml(loan.hari_terlambat)} hari</span>`;
  }
  return '<span class="badge badge-amber">Dipinjam</span>';
}

async function loadLoans() {
  const query = filter.value ? `?status=${encodeURIComponent(filter.value)}` : "";
  tableBody.innerHTML = '<tr><td class="empty" colspan="7">Memuat data...</td></tr>';
  try {
    const loans = await api(`/api/peminjaman${query}`);
    if (!loans.length) {
      tableBody.innerHTML = '<tr><td class="empty" colspan="7">Tidak ada transaksi untuk filter ini.</td></tr>';
      return;
    }
    tableBody.innerHTML = loans.map((loan) => `
      <tr>
        <td class="mono">#${escapeHtml(loan.id_pinjam)}</td>
        <td>${escapeHtml(loan.nama)}</td>
        <td class="book-title">${escapeHtml(loan.judul)}</td>
        <td>${escapeHtml(loan.tgl_pinjam)}</td>
        <td>${escapeHtml(loan.tgl_kembali || "—")}</td>
        <td>${loanStatus(loan)}</td>
        <td class="actions">
          ${loan.status === "dipinjam" ? `<button class="button button-small button-primary" data-return="${escapeHtml(loan.id_pinjam)}">Kembalikan</button>` : ""}
          <button class="button button-small button-danger" data-delete="${escapeHtml(loan.id_pinjam)}">Hapus</button>
        </td>
      </tr>`).join("");
  } catch (error) {
    tableBody.innerHTML = '<tr><td class="empty" colspan="7">Tidak dapat memuat transaksi.</td></tr>';
    showMessage(error.message, "danger");
  }
}

async function reloadData() {
  await Promise.all([loadOptions(), loadLoans()]);
}

form.elements.tgl_pinjam.value = today();
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const body = Object.fromEntries(new FormData(form));
  try {
    const result = await api("/api/peminjaman", { method: "POST", body });
    showMessage(result.message);
    form.reset();
    form.elements.tgl_pinjam.value = today();
    await reloadData();
  } catch (error) {
    showMessage(error.message, "danger");
  }
});

tableBody.addEventListener("click", async (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  try {
    if (button.dataset.return) {
      const result = await api(`/api/peminjaman/${button.dataset.return}/kembali`, { method: "PATCH" });
      showMessage(result.message);
    } else if (button.dataset.delete && window.confirm("Hapus transaksi ini?")) {
      const result = await api(`/api/peminjaman/${button.dataset.delete}`, { method: "DELETE" });
      showMessage(result.message);
    } else {
      return;
    }
    await reloadData();
  } catch (error) {
    showMessage(error.message, "danger");
  }
});

filter.addEventListener("change", () => {
  loadLoans();
});

reloadData().catch((error) => showMessage(error.message, "danger"));
