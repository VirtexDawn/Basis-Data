<?php
declare(strict_types=1);

require_once __DIR__ . '/../../includes/functions.php';

$filter = (string) ($_GET['status'] ?? '');
$filter = in_array($filter, ['dipinjam', 'kembali'], true) ? $filter : '';
$loans = [];
$members = [];
$books = [];
$loadError = null;
try {
    $pdo = db();
    $sql = "SELECT p.id_pinjam, p.id_buku, a.nama, b.judul, p.tgl_pinjam, p.tgl_kembali,
                   p.status,
                   CASE WHEN p.status = 'dipinjam'
                        THEN GREATEST(DATEDIFF(CURDATE(), p.tgl_pinjam) - 7, 0)
                        ELSE 0 END AS hari_terlambat
            FROM peminjaman p
            INNER JOIN anggota a ON a.id_anggota = p.id_anggota
            INNER JOIN buku b ON b.id_buku = p.id_buku";
    if ($filter !== '') {
        $sql .= ' WHERE p.status = :status';
    }
    $sql .= ' ORDER BY p.tgl_pinjam DESC, p.id_pinjam DESC';
    $statement = $pdo->prepare($sql);
    $statement->execute($filter === '' ? [] : ['status' => $filter]);
    $loans = $statement->fetchAll();
    $members = $pdo->query('SELECT id_anggota, nama FROM anggota ORDER BY id_anggota')->fetchAll();
    $books = $pdo->query('SELECT id_buku, judul, stok FROM buku WHERE stok > 0 ORDER BY id_buku')->fetchAll();
} catch (PDOException $error) {
    $loadError = database_error($error);
}

$title = 'Data Peminjaman';
page_header($title);
?>
<?php if ($loadError !== null): ?><div class="alert alert-danger"><?= e($loadError) ?></div><?php else: ?>
<section class="form-card compact-card">
    <h2>Catat Peminjaman Baru</h2>
    <?php if (!$members || !$books): ?><p class="muted">Pastikan tersedia anggota dan buku dengan stok sebelum mencatat peminjaman.</p><?php endif; ?>
    <form method="post" action="/peminjaman/tambah.php">
        <input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>">
        <div class="form-grid form-grid-loan">
            <label>Anggota
                <select name="id_anggota" required>
                    <option value="">Pilih anggota</option>
                    <?php foreach ($members as $member): ?><option value="<?= e($member['id_anggota']) ?>"><?= e($member['id_anggota']) ?> · <?= e($member['nama']) ?></option><?php endforeach; ?>
                </select>
            </label>
            <label>Buku
                <select name="id_buku" required>
                    <option value="">Pilih buku</option>
                    <?php foreach ($books as $book): ?><option value="<?= e($book['id_buku']) ?>"><?= e($book['judul']) ?> (stok <?= e($book['stok']) ?>)</option><?php endforeach; ?>
                </select>
            </label>
            <label>Tanggal Pinjam
                <input type="date" name="tgl_pinjam" value="<?= e(date('Y-m-d')) ?>" required>
            </label>
            <div class="align-end"><button class="button button-primary" type="submit" <?= (!$members || !$books) ? 'disabled' : '' ?>>Pinjam Buku</button></div>
        </div>
    </form>
</section>
<section class="section-heading">
    <h2>Riwayat Transaksi</h2>
    <form method="get" class="filter-form">
        <label for="status">Status</label>
        <select id="status" name="status" onchange="this.form.submit()">
            <option value="">Semua</option>
            <option value="dipinjam" <?= $filter === 'dipinjam' ? 'selected' : '' ?>>Dipinjam</option>
            <option value="kembali" <?= $filter === 'kembali' ? 'selected' : '' ?>>Kembali</option>
        </select>
    </form>
</section>
<div class="table-wrap">
    <table>
        <thead><tr><th>ID</th><th>Anggota</th><th>Judul Buku</th><th>Tgl Pinjam</th><th>Tgl Kembali</th><th>Status</th><th>Aksi</th></tr></thead>
        <tbody>
        <?php if (!$loans): ?><tr><td colspan="7" class="empty">Tidak ada transaksi untuk filter ini.</td></tr><?php endif; ?>
        <?php foreach ($loans as $loan): ?>
            <tr>
                <td class="mono">#<?= e($loan['id_pinjam']) ?></td>
                <td><?= e($loan['nama']) ?></td>
                <td class="book-title"><?= e($loan['judul']) ?></td>
                <td><?= e($loan['tgl_pinjam']) ?></td>
                <td><?= e($loan['tgl_kembali'] ?: '—') ?></td>
                <td>
                    <?php if ($loan['status'] === 'kembali'): ?><span class="badge badge-green">Kembali</span>
                    <?php elseif ((int) $loan['hari_terlambat'] > 0): ?><span class="badge badge-red">Terlambat <?= e($loan['hari_terlambat']) ?> hari</span>
                    <?php else: ?><span class="badge badge-amber">Dipinjam</span><?php endif; ?>
                </td>
                <td class="actions">
                    <?php if ($loan['status'] === 'dipinjam'): ?>
                        <form method="post" action="/peminjaman/kembalikan.php">
                            <input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>">
                            <input type="hidden" name="id_pinjam" value="<?= e($loan['id_pinjam']) ?>">
                            <button class="button button-small button-primary" type="submit">Kembalikan</button>
                        </form>
                    <?php endif; ?>
                    <form method="post" action="/peminjaman/hapus.php" onsubmit="return confirm('Hapus transaksi ini?')">
                        <input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>">
                        <input type="hidden" name="id_pinjam" value="<?= e($loan['id_pinjam']) ?>">
                        <button class="button button-small button-danger" type="submit">Hapus</button>
                    </form>
                </td>
            </tr>
        <?php endforeach; ?>
        </tbody>
    </table>
</div>
<?php endif; ?>
<?php page_footer(); ?>
