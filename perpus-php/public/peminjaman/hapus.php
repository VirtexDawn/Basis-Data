<?php
declare(strict_types=1);

require_once __DIR__ . '/../../includes/functions.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    exit('Metode tidak diizinkan.');
}
require_csrf();

$id = filter_input(INPUT_POST, 'id_pinjam', FILTER_VALIDATE_INT);
if (!$id || $id < 1) {
    set_flash('danger', 'ID transaksi tidak valid.');
    redirect('/peminjaman/index.php');
}
try {
    in_transaction(db(), static function (PDO $pdo) use ($id): void {
        $statement = $pdo->prepare('SELECT id_buku, status FROM peminjaman WHERE id_pinjam = ? FOR UPDATE');
        $statement->execute([$id]);
        $loan = $statement->fetch();
        if (!$loan) {
            throw new DomainException('Transaksi tidak ditemukan.');
        }
        if ($loan['status'] === 'dipinjam') {
            $statement = $pdo->prepare('UPDATE buku SET stok = stok + 1 WHERE id_buku = ?');
            $statement->execute([$loan['id_buku']]);
        }
        $statement = $pdo->prepare('DELETE FROM peminjaman WHERE id_pinjam = ?');
        $statement->execute([$id]);
    });
    set_flash('success', 'Transaksi berhasil dihapus.');
} catch (DomainException $error) {
    set_flash('danger', $error->getMessage());
} catch (PDOException $error) {
    set_flash('danger', database_error($error));
}
redirect('/peminjaman/index.php');
