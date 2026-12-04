<?php
declare(strict_types=1);

require_once __DIR__ . '/../config/database.php';

if (session_status() !== PHP_SESSION_ACTIVE) {
    session_start();
}

function e(mixed $value): string
{
    return htmlspecialchars((string) ($value ?? ''), ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function redirect(string $location): never
{
    header("Location: {$location}", true, 303);
    exit;
}

function set_flash(string $type, string $message): void
{
    $_SESSION['flashes'][] = ['type' => $type, 'message' => $message];
}

function take_flashes(): array
{
    $flashes = $_SESSION['flashes'] ?? [];
    unset($_SESSION['flashes']);
    return $flashes;
}

function csrf_token(): string
{
    if (empty($_SESSION['csrf_token'])) {
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
    }
    return $_SESSION['csrf_token'];
}

function require_csrf(): void
{
    $submitted = $_POST['csrf_token'] ?? '';
    if (!is_string($submitted) || !hash_equals(csrf_token(), $submitted)) {
        http_response_code(400);
        exit('Permintaan tidak valid. Muat ulang halaman lalu coba lagi.');
    }
}

function book_input(array $source): array
{
    return [
        'id_buku' => strtoupper(trim((string) ($source['id_buku'] ?? ''))),
        'judul' => trim((string) ($source['judul'] ?? '')),
        'pengarang' => trim((string) ($source['pengarang'] ?? '')),
        'penerbit' => trim((string) ($source['penerbit'] ?? '')),
        'tahun_terbit' => trim((string) ($source['tahun_terbit'] ?? '')),
        'stok' => trim((string) ($source['stok'] ?? '0')),
    ];
}

function validate_book(array $book, bool $editing = false): array
{
    $errors = [];
    if (!$editing && !preg_match('/^B\d{3}$/', $book['id_buku'])) {
        $errors[] = 'ID buku harus berformat Bxxx, contoh B008.';
    }
    if ($book['judul'] === '' || mb_strlen($book['judul']) > 100) {
        $errors[] = 'Judul wajib diisi dan maksimal 100 karakter.';
    }
    if ($book['pengarang'] === '' || mb_strlen($book['pengarang']) > 50) {
        $errors[] = 'Pengarang wajib diisi dan maksimal 50 karakter.';
    }
    if (mb_strlen($book['penerbit']) > 50) {
        $errors[] = 'Penerbit maksimal 50 karakter.';
    }
    if ($book['tahun_terbit'] !== '' && !preg_match('/^\d{1,4}$/', $book['tahun_terbit'])) {
        $errors[] = 'Tahun terbit harus berupa angka.';
    }
    if (!preg_match('/^\d+$/', $book['stok'])) {
        $errors[] = 'Stok harus berupa bilangan bulat minimal 0.';
    }
    return $errors;
}

function valid_date(string $value): bool
{
    $date = DateTime::createFromFormat('!Y-m-d', $value);
    return $date !== false && $date->format('Y-m-d') === $value;
}

function database_error(PDOException $error): string
{
    error_log($error->__toString());
    $driverCode = (int) ($error->errorInfo[1] ?? 0);

    if (
        in_array($driverCode, [1044, 1049], true)
        || str_contains($error->getMessage(), 'gagal dibuat otomatis')
    ) {
        return "Database belum tersedia atau user DB tidak memiliki izin membuatnya. Jalankan database/db_perpustakaan.sql melalui Adminer.";
    }
    return match ($driverCode) {
        1062 => 'ID buku sudah digunakan.',
        1451 => 'Data tidak dapat dihapus karena masih memiliki riwayat peminjaman.',
        1452 => 'Anggota atau buku yang dipilih tidak ditemukan.',
        default => 'Tidak dapat menyimpan data. Periksa koneksi MariaDB dan konfigurasi .env.',
    };
}

function in_transaction(PDO $pdo, callable $work): mixed
{
    $pdo->beginTransaction();
    try {
        $result = $work($pdo);
        $pdo->commit();
        return $result;
    } catch (Throwable $error) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $error;
    }
}

function page_header(string $title): void
{
    $flashes = take_flashes();
    require __DIR__ . '/header.php';
}

function page_footer(): void
{
    require __DIR__ . '/footer.php';
}
