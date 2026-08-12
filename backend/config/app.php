<?php

return [
    'env' => getenv('APP_ENV') ?: 'development',
    'debug' => (getenv('APP_DEBUG') ?: 'true') === 'true',
    
    'db' => [
        'driver' => getenv('DB_DRIVER') ?: 'sqlite',
        'sqlite_path' => getenv('DB_SQLITE_PATH') ?: __DIR__ . '/../data/rotaciones.db',
        'mysql_host' => getenv('DB_MYSQL_HOST') ?: 'localhost',
        'mysql_port' => getenv('DB_MYSQL_PORT') ?: '3306',
        'mysql_dbname' => getenv('DB_MYSQL_DBNAME') ?: 'rotaciones',
        'mysql_user' => getenv('DB_MYSQL_USER') ?: 'root',
        'mysql_password' => getenv('DB_MYSQL_PASSWORD') ?: '',
    ],
];
