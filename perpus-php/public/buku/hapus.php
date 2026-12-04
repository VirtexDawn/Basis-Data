<?php
declare(strict_types=1);

require_once __DIR__ . '/../../includes/functions.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    exit('Metode tidak diizinkan.');
}
require_csrf();

$id = strtoupper(trim((string) ($_POST['id_buku'] ?? '')));
try {
    $statement = db()->prepare('DELETE FROM buku WHERE id_buku = ?');
    $statement->execute([$id]);
    set_flash($statement->rowCount() ? 'success' : 'danger', $statement->rowCount() ? 'Buku berhasil dihapus.' : 'Buku tidak ditemukan.');
} catch (PDOException $error) {
    set_flash('danger', database_error($error));
}
redirect('/buku/index.php');
