<?php

return [
    'version' => 2,
    'name' => 'create_rotation_schedules_table',
    'up' => function (PDO $pdo): void {
        $pdo->exec("
            CREATE TABLE IF NOT EXISTS rotation_schedules (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                event_id INTEGER NOT NULL,
                schedule_data TEXT NOT NULL,
                total_possible_pairs INTEGER NOT NULL,
                achieved_unique_pairs INTEGER NOT NULL,
                coverage_percent REAL NOT NULL,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE
            )
        ");
    },
    'down' => function (PDO $pdo): void {
        $pdo->exec("DROP TABLE IF EXISTS rotation_schedules");
    },
];
