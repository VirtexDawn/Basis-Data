<?php
declare(strict_types=1);

function db(): PDO
{
    static $connection;
    if ($connection instanceof PDO) {
        return $connection;
    }

    $host = getenv('DB_HOST') ?: 'host.docker.internal';
    $port = getenv('DB_PORT') ?: '3306';
    $name = getenv('DB_NAME') ?: 'db_perpustakaan';
    $user = getenv('DB_USER') ?: 'root';
    $password = getenv('DB_PASSWORD') ?: '';
    $dsn = "mysql:host={$host};port={$port};dbname={$name};charset=utf8mb4";

    try {
        $connection = new PDO($dsn, $user, $password, pdo_options());
    } catch (PDOException $error) {
        if ((int) ($error->errorInfo[1] ?? 0) !== 1049) {
            throw $error;
        }
        initialize_missing_database($host, $port, $name, $user, $password);
        $connection = new PDO($dsn, $user, $password, pdo_options());
    }

    return $connection;
}

function pdo_options(): array
{
    return [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ];
}

function initialize_missing_database(
    string $host,
    string $port,
    string $name,
    string $user,
    string $password
): void {
    if (!preg_match('/^[A-Za-z0-9_]+$/', $name)) {
        throw new RuntimeException('DB_NAME hanya boleh berisi huruf, angka, dan underscore.');
    }

    $connection = new PDO(
        "mysql:host={$host};port={$port};charset=utf8mb4",
        $user,
        $password,
        pdo_options()
    );
    try {
        $lock = $connection->prepare("SELECT GET_LOCK('basis_data_schema_bootstrap', 30)");
        $lock->execute();
        if ((int) $lock->fetchColumn() !== 1) {
            throw new RuntimeException('Tidak berhasil memperoleh lock untuk inisialisasi database.');
        }

        $connection->exec(
            "CREATE DATABASE IF NOT EXISTS `{$name}`
             CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
        );
        $schemaPath = dirname(__DIR__, 2) . '/database/db_perpustakaan.sql';
        $schema = file_get_contents($schemaPath);
        if ($schema === false) {
            throw new RuntimeException("File skema database tidak ditemukan: {$schemaPath}");
        }
        $connection->exec("USE `{$name}`");

        foreach (explode(';', $schema) as $statement) {
            $statement = trim($statement);
            if (
                $statement === ''
                || preg_match('/^CREATE\s+DATABASE\b/i', $statement)
                || preg_match('/^USE\b/i', $statement)
            ) {
                continue;
            }
            $connection->exec($statement);
        }
    } catch (Throwable $error) {
        throw new PDOException(
            "Database '{$name}' belum ada dan gagal dibuat otomatis. Jalankan database/db_perpustakaan.sql melalui Adminer; user DB perlu izin CREATE DATABASE.",
            0,
            $error
        );
    } finally {
        try {
            $connection->query("SELECT RELEASE_LOCK('basis_data_schema_bootstrap')");
        } finally {
            $connection = null;
        }
    }
}
