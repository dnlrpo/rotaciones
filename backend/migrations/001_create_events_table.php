<?php

return [
    'version' => 1,
    'name' => 'create_events_table',
    'up' => function (PDO $pdo): void {
        $pdo->exec("
            CREATE TABLE IF NOT EXISTS events (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                tables INTEGER NOT NULL,
                seats_per_table INTEGER NOT NULL,
                participants INTEGER NOT NULL,
                rounds INTEGER NOT NULL,
                participant_names TEXT,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )
        ");
    },
    'down' => function (PDO $pdo): void {
        $pdo->exec("DROP TABLE IF EXISTS events");
    },
];
