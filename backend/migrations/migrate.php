<?php

require_once __DIR__ . '/../vendor/autoload.php';

use Rotaciones\Services\Database;

$pdo = Database::getConnection();

$pdo->exec("CREATE TABLE IF NOT EXISTS migrations (
    version INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    executed_at DATETIME DEFAULT CURRENT_TIMESTAMP
)");

$executed = $pdo->query("SELECT version FROM migrations ORDER BY version")
    ->fetchAll(PDO::FETCH_COLUMN);

$migrationFiles = glob(__DIR__ . '/*.php');
$migrationFiles = array_filter($migrationFiles, fn($f) => basename($f) !== 'migrate.php');
sort($migrationFiles);

foreach ($migrationFiles as $file) {
    $migration = require $file;
    if (!isset($migration['version'])) {
        continue;
    }

    if (in_array($migration['version'], $executed)) {
        echo "Skipping migration {$migration['version']}: {$migration['name']} (already executed)\n";
        continue;
    }

    echo "Running migration {$migration['version']}: {$migration['name']}...\n";
    $migration['up']($pdo);

    $stmt = $pdo->prepare("INSERT INTO migrations (version, name) VALUES (?, ?)");
    $stmt->execute([$migration['version'], $migration['name']]);
    echo "Done.\n";
}

echo "All migrations completed.\n";
