<?php

final class Task
{
    /** @var PDO|null */
    private static $pdo = null;

    public const PRIORITIES = ['low', 'medium', 'high'];
    public const STATUSES   = ['todo', 'in_progress', 'done'];

    public const PRIORITY_TO_DB = ['Low' => 'low', 'Medium' => 'medium', 'High' => 'high'];
    public const PRIORITY_TO_JS = ['low' => 'Low', 'medium' => 'Medium', 'high' => 'High'];
    public const STATUS_TO_JS   = ['todo' => 'To Do', 'in_progress' => 'In Progress', 'done' => 'Done'];

    private const COLUMNS = 'id, user_id, title, priority, status, due_date, created_at, completed_at';

    public static function init(): void
    {
        require_once __DIR__ . '/../backend/database.php';
        self::$pdo = db();
    }

    private static function pdo(): PDO
    {
        if (!self::$pdo instanceof PDO) {
            self::init();
        }
        return self::$pdo;
    }

    public static function findById(int $id, ?int $userId = null): ?array
    {
        $sql = 'SELECT ' . self::COLUMNS . ' FROM tasks WHERE id = ?';
        $params = [$id];

        if ($userId !== null) {
            $sql .= ' AND user_id = ?';
            $params[] = $userId;
        }

        $stmt = self::pdo()->prepare($sql . ' LIMIT 1');
        $stmt->execute($params);
        $row = $stmt->fetch();

        return $row ?: null;
    }

    public static function findByUser(int $userId): array
    {
        $stmt = self::pdo()->prepare(
            'SELECT ' . self::COLUMNS . ' FROM tasks WHERE user_id = ? ORDER BY due_date DESC, id DESC'
        );
        $stmt->execute([$userId]);

        return $stmt->fetchAll();
    }

    public static function create(int $userId, string $title, string $priority, string $dueDate): int
    {
        $title = trim($title);
        self::assertTitle($title);
        self::assertPriority($priority);
        self::assertDate($dueDate);

        $stmt = self::pdo()->prepare(
            'INSERT INTO tasks (user_id, title, priority, due_date) VALUES (?, ?, ?, ?)'
        );
        $stmt->execute([$userId, $title, $priority, $dueDate]);

        return (int) self::pdo()->lastInsertId();
    }

    public static function update(
        int $id,
        ?int $userId = null,
        ?string $title = null,
        ?string $priority = null,
        ?string $dueDate = null
    ): bool {
        $set = [];
        $params = [];

        if ($title !== null) {
            $title = trim($title);
            self::assertTitle($title);
            $set[] = 'title = ?';
            $params[] = $title;
        }

        if ($priority !== null) {
            self::assertPriority($priority);
            $set[] = 'priority = ?';
            $params[] = $priority;
        }

        if ($dueDate !== null) {
            self::assertDate($dueDate);
            $set[] = 'due_date = ?';
            $params[] = $dueDate;
        }

        if (!$set) {
            return false;
        }

        $params[] = $id;
        $sql = 'UPDATE tasks SET ' . implode(', ', $set) . ' WHERE id = ?';

        if ($userId !== null) {
            $sql .= ' AND user_id = ?';
            $params[] = $userId;
        }

        $stmt = self::pdo()->prepare($sql);

        return $stmt->execute($params);
    }

    public static function setStatus(int $id, int $userId, string $status): bool
    {
        self::assertStatus($status);

        $stmt = self::pdo()->prepare(
            "UPDATE tasks SET status = ?, completed_at = IF(? = 'done', NOW(), NULL) WHERE id = ? AND user_id = ?"
        );

        return $stmt->execute([$status, $status, $id, $userId]);
    }

    public static function toggleStatus(int $id, int $userId): ?array
    {
        $task = self::findById($id, $userId);
        if (!$task) {
            return null;
        }

        self::setStatus($id, $userId, $task['status'] === 'done' ? 'in_progress' : 'done');

        return self::findById($id, $userId);
    }

    public static function delete(int $id, ?int $userId = null): bool
    {
        $sql = 'DELETE FROM tasks WHERE id = ?';
        $params = [$id];

        if ($userId !== null) {
            $sql .= ' AND user_id = ?';
            $params[] = $userId;
        }

        $stmt = self::pdo()->prepare($sql);
        $stmt->execute($params);

        return $stmt->rowCount() > 0;
    }

    public static function deleteAllForUser(int $userId): int
    {
        $stmt = self::pdo()->prepare('DELETE FROM tasks WHERE user_id = ?');
        $stmt->execute([$userId]);

        return $stmt->rowCount();
    }

    public static function getTitle(int $id, ?int $userId = null): ?string
    {
        $row = self::findById($id, $userId);
        return $row ? $row['title'] : null;
    }

    public static function getPriority(int $id, ?int $userId = null): ?string
    {
        $row = self::findById($id, $userId);
        return $row ? $row['priority'] : null;
    }

    public static function getStatus(int $id, ?int $userId = null): ?string
    {
        $row = self::findById($id, $userId);
        return $row ? $row['status'] : null;
    }

    public static function getDueDate(int $id, ?int $userId = null): ?string
    {
        $row = self::findById($id, $userId);
        return $row ? $row['due_date'] : null;
    }

    public static function getCreatedAt(int $id, ?int $userId = null): ?string
    {
        $row = self::findById($id, $userId);
        return $row ? $row['created_at'] : null;
    }

    public static function getCompletedAt(int $id, ?int $userId = null): ?string
    {
        $row = self::findById($id, $userId);
        return $row ? $row['completed_at'] : null;
    }

    public static function isDone(int $id, ?int $userId = null): bool
    {
        return self::getStatus($id, $userId) === 'done';
    }

    public static function toJs(array $row): array
    {
        return [
            'id'       => (int) $row['id'],
            'title'    => $row['title'],
            'priority' => self::PRIORITY_TO_JS[$row['priority']] ?? $row['priority'],
            'status'   => self::STATUS_TO_JS[$row['status']] ?? $row['status'],
            'date'     => $row['due_date'],
            'done'     => $row['status'] === 'done',
        ];
    }

    public static function toJsList(array $rows): array
    {
        return array_map([self::class, 'toJs'], $rows);
    }

    public static function isValidPriority(string $priority): bool
    {
        return in_array($priority, self::PRIORITIES, true);
    }

    public static function isValidStatus(string $status): bool
    {
        return in_array($status, self::STATUSES, true);
    }

    public static function isValidDate(string $date): bool
    {
        $d = DateTime::createFromFormat('Y-m-d', $date);

        return $d !== false && $d->format('Y-m-d') === $date;
    }

    private static function assertTitle(string $title): void
    {
        $len = mb_strlen($title);

        if ($len < 1 || $len > 200) {
            throw new InvalidArgumentException('Название задачи: от 1 до 200 символов');
        }
    }

    private static function assertPriority(string $priority): void
    {
        if (!self::isValidPriority($priority)) {
            throw new InvalidArgumentException('Неверный приоритет: ' . $priority);
        }
    }

    private static function assertStatus(string $status): void
    {
        if (!self::isValidStatus($status)) {
            throw new InvalidArgumentException('Неверный статус: ' . $status);
        }
    }

    private static function assertDate(string $date): void
    {
        if (!self::isValidDate($date)) {
            throw new InvalidArgumentException('Неверная дата: ' . $date);
        }
    }

    public static function getTableSchema(): string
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
