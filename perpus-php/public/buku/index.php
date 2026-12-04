<?php
declare(strict_types=1);

require_once __DIR__ . '/../../includes/functions.php';

$query = trim((string) ($_GET['q'] ?? ''));
$books = [];
$loadError = null;
try {
    $pdo = db();
    $statement = $pdo->prepare(
        'SELECT id_buku, judul, pengarang, penerbit, tahun_terbit, stok
         FROM buku
         WHERE judul LIKE :title_query OR pengarang LIKE :author_query
         ORDER BY id_buku'
    );
    $statement->execute([
        'title_query' => "%{$query}%",
        'author_query' => "%{$query}%",
    ]);
    $books = $statement->fetchAll();
} catch (PDOException $error) {
    $loadError = database_error($error);
}

$title = 'Daftar Buku';
page_header($title);
?>
<section class="toolbar">
    <form class="search-form" method="get">
        <label class="sr-only" for="q">Cari judul atau pengarang</label>
        <input id="q" name="q" value="<?= e($query) ?>" placeholder="Cari judul atau pengarang">
        <button class="button button-muted" type="submit">Cari</button>
    </form>
    <a class="button button-primary" href="/buku/tambah.php">+ Tambah Buku</a>
</section>
<?php if ($loadError !== null): ?>
    <div class="alert alert-danger"><?= e($loadError) ?></div>
<?php else: ?>
    <div class="table-wrap">
        <table>
            <thead><tr><th>ID</th><th>Judul</th><th>Pengarang</th><th>Penerbit</th><th>Tahun</th><th>Stok</th><th>Aksi</th></tr></thead>
            <tbody>
            <?php if (!$books): ?>
                <tr><td class="empty" colspan="7">Data buku tidak ditemukan.</td></tr>
            <?php endif; ?>
            <?php foreach ($books as $book): ?>
                <tr>
                    <td class="mono"><?= e($book['id_buku']) ?></td>
                    <td class="book-title"><?= e($book['judul']) ?></td>
                    <td><?= e($book['pengarang']) ?></td>
                    <td><?= e($book['penerbit'] ?: '—') ?></td>
                    <td><?= e($book['tahun_terbit'] ?: '—') ?></td>
                    <td><span class="stock <?= (int) $book['stok'] === 0 ? 'stock-empty' : '' ?>"><?= e($book['stok']) ?></span></td>
                    <td class="actions">
                        <a class="button button-small button-muted" href="/buku/edit.php?id=<?= e($book['id_buku']) ?>">Edit</a>
                        <form method="post" action="/buku/hapus.php" onsubmit="return confirm('Hapus buku ini?')">
                            <input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>">
                            <input type="hidden" name="id_buku" value="<?= e($book['id_buku']) ?>">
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
