<?php
declare(strict_types=1);

require_once __DIR__ . '/../../includes/functions.php';

$id = strtoupper(trim((string) ($_GET['id'] ?? '')));
try {
    $statement = db()->prepare('SELECT * FROM buku WHERE id_buku = ?');
    $statement->execute([$id]);
    $book = $statement->fetch();
} catch (PDOException $error) {
    set_flash('danger', database_error($error));
    redirect('/buku/index.php');
}
if (!$book) {
    set_flash('danger', 'Buku tidak ditemukan.');
    redirect('/buku/index.php');
}

$errors = [];
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    require_csrf();
    $submitted = book_input($_POST);
    $submitted['id_buku'] = $id;
    $errors = validate_book($submitted, true);
    if (!$errors) {
        try {
            $statement = db()->prepare(
                'UPDATE buku
                 SET judul = :judul, pengarang = :pengarang, penerbit = :penerbit,
                     tahun_terbit = :tahun, stok = :stok
                 WHERE id_buku = :id_buku'
            );
            $statement->execute([
                'judul' => $submitted['judul'],
                'pengarang' => $submitted['pengarang'],
                'penerbit' => $submitted['penerbit'] ?: null,
                'tahun' => $submitted['tahun_terbit'] === '' ? null : (int) $submitted['tahun_terbit'],
                'stok' => (int) $submitted['stok'],
                'id_buku' => $id,
            ]);
            set_flash('success', 'Data buku berhasil diperbarui.');
            redirect('/buku/index.php');
        } catch (PDOException $error) {
            $errors[] = database_error($error);
        }
    }
    $book = array_merge($book, $submitted);
}

$editing = true;
require __DIR__ . '/_form.php';
