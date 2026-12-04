<?php
declare(strict_types=1);

require_once __DIR__ . '/../../includes/functions.php';

$book = book_input([]);
$errors = [];
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    require_csrf();
    $book = book_input($_POST);
    $errors = validate_book($book);
    if (!$errors) {
        try {
            $statement = db()->prepare(
                'INSERT INTO buku (id_buku, judul, pengarang, penerbit, tahun_terbit, stok)
                 VALUES (:id_buku, :judul, :pengarang, :penerbit, :tahun, :stok)'
            );
            $statement->execute([
                'id_buku' => $book['id_buku'],
                'judul' => $book['judul'],
                'pengarang' => $book['pengarang'],
                'penerbit' => $book['penerbit'] ?: null,
                'tahun' => $book['tahun_terbit'] === '' ? null : (int) $book['tahun_terbit'],
                'stok' => (int) $book['stok'],
            ]);
            set_flash('success', 'Buku berhasil ditambahkan.');
            redirect('/buku/index.php');
        } catch (PDOException $error) {
            $errors[] = database_error($error);
        }
    }
}

$editing = false;
require __DIR__ . '/_form.php';
