<!doctype html>
<html lang="id">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title><?= e($title) ?> · Perpustakaan</title>
    <link rel="stylesheet" href="/assets/css/style.css">
</head>
<body>
<header class="site-header">
    <div class="container nav-wrap">
        <a class="brand" href="/buku/index.php">Perpustakaan<span>Data</span></a>
        <nav aria-label="Navigasi utama">
            <a href="/buku/index.php" class="<?= str_contains($_SERVER['REQUEST_URI'], '/buku/') ? 'active' : '' ?>">Buku</a>
            <a href="/peminjaman/index.php" class="<?= str_contains($_SERVER['REQUEST_URI'], '/peminjaman/') ? 'active' : '' ?>">Peminjaman</a>
        </nav>
    </div>
</header>
<main class="container page">
    <div class="page-heading">
        <div>
            <p class="eyebrow">SISTEM INFORMASI PERPUSTAKAAN · PHP NATIVE</p>
            <h1><?= e($title) ?></h1>
        </div>
    </div>
    <?php foreach ($flashes as $flash): ?>
        <div class="alert alert-<?= e($flash['type']) ?>" role="status"><?= e($flash['message']) ?></div>
    <?php endforeach; ?>
