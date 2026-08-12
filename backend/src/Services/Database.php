<?php

namespace Rotaciones\Services;

use PDO;
use PDOException;

class Database
{
    private static ?PDO $instance = null;

    public static function getConnection(): PDO
    {
        if (self::$instance !== null) {
            return self::$instance;
        }

        $config = require __DIR__ . '/../../config/app.php';
        $db = $config['db'];

        try {
            if ($db['driver'] === 'sqlite') {
                $dir = dirname($db['sqlite_path']);
                if (!is_dir($dir)) {
                    mkdir($dir, 0755, true);
                }
                self::$instance = new PDO('sqlite:' . $db['sqlite_path']);
            } elseif ($db['driver'] === 'mysql') {
                $dsn = sprintf(
                    'mysql:host=%s;port=%s;dbname=%s;charset=utf8mb4',
                    $db['mysql_host'],
                    $db['mysql_port'],
                    $db['mysql_dbname']
                );
                self::$instance = new PDO($dsn, $db['mysql_user'], $db['mysql_password']);
            } else {
                throw new PDOException('Unsupported database driver: ' . $db['driver']);
            }

            self::$instance->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
            self::$instance->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
            self::$instance->setAttribute(PDO::ATTR_EMULATE_PREPARES, false);

            return self::$instance;
        } catch (PDOException $e) {
            throw new PDOException('Error de conexión a la base de datos: ' . $e->getMessage());
        }
    }

    public static function close(): void
    {
        self::$instance = null;
    }
}
