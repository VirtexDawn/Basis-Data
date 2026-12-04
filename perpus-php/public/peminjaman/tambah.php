<?php
declare(strict_types=1);

require_once __DIR__ . '/../../includes/functions.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    exit('Metode tidak diizinkan.');
}
require_csrf();

$memberId = strtoupper(trim((string) ($_POST['id_anggota'] ?? '')));
$bookId = strtoupper(trim((string) ($_POST['id_buku'] ?? '')));
$date = trim((string) ($_POST['tgl_pinjam'] ?? ''));
if (!preg_match('/^A\d{3}$/', $memberId) || !preg_match('/^B\d{3}$/', $bookId) || !valid_date($date)) {
    set_flash('danger', 'Anggota, buku, dan tanggal pinjam wajib diisi dengan benar.');
    redirect('/peminjaman/index.php');
}

try {
    in_transaction(db(), static function (PDO $pdo) use ($memberId, $bookId, $date): void {
        $statement = $pdo->prepare('SELECT stok FROM buku WHERE id_buku = ? FOR UPDATE');
        $statement->execute([$bookId]);
        $book = $statement->fetch();
        if (!$book || (int) $book['stok'] < 1) {
            throw new DomainException('Stok buku habis atau buku tidak ditemukan.');
        }
        $statement = $pdo->prepare(
            "INSERT INTO peminjaman (id_anggota, id_buku, tgl_pinjam, status)
             VALUES (?, ?, ?, 'dipinjam')"
        );
        $statement->execute([$memberId, $bookId, $date]);
        $statement = $pdo->prepare('UPDATE buku SET stok = stok - 1 WHERE id_buku = ?');
        $statement->execute([$bookId]);
    });
    set_flash('success', 'Peminjaman berhasil dicatat.');
} catch (DomainException $error) {
    set_flash('danger', $error->getMessage());
} catch (PDOException $error) {
    set_flash('danger', database_error($error));
}
redirect('/peminjaman/index.php');
