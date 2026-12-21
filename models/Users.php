<?php

/**
 * User model - ORM layer for users table
 * Uses the existing PDO connection from backend/database.php
 */

final class User
{
    /** @var PDO */
    private static $pdo = null;

    /** @var int|null */
    private static ?int $cachedId = null;

    /** @var string|null */
    private static ?string $cachedEmail = null;

    /** @var string|null */
    private static ?string $cachedFullName = null;

    /** @var string|null */
    private static ?string $cachedPasswordHash = null;

    /** @var string|null */
    private static ?string $cachedCreatedAt = null;

    /** @var string|null */
    private static ?string $cachedLastLoginAt = null;

    public static function init(): void
    {
        require __DIR__ . '/../backend/database.php';
        self::$pdo = db();
    }

    public static function findByEmail(string $email): ?array
    {
        $stmt = self::$pdo->prepare(
            'SELECT id, email, full_name, password_hash, created_at, last_login_at FROM users WHERE email = ? LIMIT 1'
        );
        $stmt->execute([$email]);
        return $stmt->fetch();
    }

    public static function findById(int $id): ?array
    {
        $stmt = self::$pdo->prepare(
            'SELECT id, email, full_name, password_hash, created_at, last_login_at FROM users WHERE id = ? LIMIT 1'
        );
        $stmt->execute([$id]);
        return $stmt->fetch();
    }

    public static function create(string $email, string $fullName, string $passwordHash): int
    {
        $stmt = self::$pdo->prepare(
            'INSERT INTO users (email, full_name, password_hash) VALUES (?, ?, ?)'
        );
        $stmt->execute([$email, $fullName, $passwordHash]);
        return (int) self::$pdo->lastInsertId();
    }

    public static function update(int $id, string $fullName = null, string $passwordHash = null): bool
    {
        $sql = 'UPDATE users SET full_name = ?, password_hash = ? WHERE id = ?';
        $params = [$fullName, $passwordHash, $id];

        if ($fullName === null && $passwordHash === null) {
            return false;
        }

        $stmt = self::$pdo->prepare($sql);
        return $stmt->execute($params);
    }

    public static function delete(int $id): bool
    {
        $stmt = self::$pdo->prepare('DELETE FROM users WHERE id = ?');
        $stmt->execute([$id]);
        return $stmt->rowCount() > 0;
    }

    public static function incrementFails(int $id): void
    {
        $stmt = self::$pdo->prepare(
            'UPDATE users SET fails = (fails + 1) WHERE id = ?'
        );
        $stmt->execute([$id]);
    }

    public static function setLockUntil(int $id, int $lockUntil): void
    {
        $stmt = self::$pdo->prepare(
            'UPDATE users SET lock_until = ? WHERE id = ?'
        );
        $stmt->execute([$lockUntil, $id]);
    }

    public static function clearFails(int $id): void
    {
        $stmt = self::$pdo->prepare(
            'UPDATE users SET fails = 0, lock_until = 0 WHERE id = ?'
        );
        $stmt->execute([$id]);
    }

    public static function needsRehash(string $hash): bool
    {
        return password_needs_rehash($hash, PASSWORD_DEFAULT);
    }

    public static function rehashPassword(int $id, string $password): bool
    {
        $newHash = password_hash($password, PASSWORD_DEFAULT);
        $stmt = self::$pdo->prepare(
            'UPDATE users SET password_hash = ? WHERE id = ?'
        );
        return $stmt->execute([$newHash, $id]);
    }

    public static function setLastLogin(int $id): bool
    {
        $stmt = self::$pdo->prepare(
            'UPDATE users SET last_login_at = NOW() WHERE id = ?'
        );
        return $stmt->execute([$id]);
    }

    public static function getFullName(int $id): ?string
    {
        $row = self::findById($id);
        return $row ? ($row['full_name'] ?? null) : null;
    }

    public static function getEmail(int $id): ?string
    {
        $row = self::findById($id);
        return $row ? ($row['email'] ?? null) : null;
    }

    public static function getId(int $id): ?int
    {
        $row = self::findById($id);
        return $row ? (int) $row['id'] : null;
    }

    public static function getCreatedAt(int $id): ?string
    {
        $row = self::findById($id);
        return $row ? ($row['created_at'] ?? null) : null;
    }

    public static function getLastLoginAt(int $id): ?string
    {
        $row = self::findById($id);
        return $row ? ($row['last_login_at'] ?? null) : null;
    }

    public static function getTableSchema(): string
    {
        return '
CREATE TABLE IF NOT EXISTS users (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    email VARCHAR(190) NOT NULL,
    full_name VARCHAR(120) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    last_login_at DATETIME NULL DEFAULT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
';
    }

    public static function getTasksSchema(): string
    {
        return '
CREATE TABLE IF NOT EXISTS tasks (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    user_id BIGINT UNSIGNED NOT NULL,
    title VARCHAR(200) NOT NULL,
    priority ENUM("low", "medium", "high") NOT NULL DEFAULT "medium",
    status ENUM("todo", "in_progress", "done") NOT NULL DEFAULT "todo",
    due_date DATE NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    completed_at DATETIME NULL DEFAULT NULL,
    PRIMARY KEY (id),
    KEY idx_tasks_user_date (user_id, due_date),
    CONSTRAINT fk_tasks_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
';
    }
}