<?php
$editing = $editing ?? false;
$title = $editing ? 'Edit Buku' : 'Tambah Buku';
page_header($title);
?>
<section class="form-card">
    <?php if (!empty($errors)): ?>
        <div class="alert alert-danger">
            <ul><?php foreach ($errors as $error): ?><li><?= e($error) ?></li><?php endforeach; ?></ul>
        </div>
    <?php endif; ?>
    <form method="post" action="<?= $editing ? '/buku/edit.php?id=' . rawurlencode($book['id_buku']) : '/buku/tambah.php' ?>">
        <input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>">
        <div class="form-grid">
            <label>ID Buku
                <input name="id_buku" value="<?= e($book['id_buku']) ?>" maxlength="4" placeholder="B008" required <?= $editing ? 'readonly' : '' ?>>
                <?php if (!$editing): ?><small>Format Bxxx, contoh B008.</small><?php endif; ?>
            </label>
            <label>Judul
                <input name="judul" value="<?= e($book['judul']) ?>" maxlength="100" required>
            </label>
            <label>Pengarang
                <input name="pengarang" value="<?= e($book['pengarang']) ?>" maxlength="50" required>
            </label>
            <label>Penerbit
                <input name="penerbit" value="<?= e($book['penerbit']) ?>" maxlength="50">
            </label>
            <label>Tahun Terbit
                <input type="number" name="tahun_terbit" value="<?= e($book['tahun_terbit']) ?>" min="0" max="9999">
            </label>
            <label>Stok
                <input type="number" name="stok" value="<?= e($book['stok']) ?>" min="0" required>
            </label>
        </div>
        <div class="form-actions">
            <button class="button button-primary" type="submit">Simpan</button>
            <a class="button button-muted" href="/buku/index.php">Batal</a>
        </div>
    </form>
</section>
<?php page_footer(); ?>
