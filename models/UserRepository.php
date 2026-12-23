<?php

require_once __DIR__ . '/../backend/database.php';

class UserModel
{
    public ?int $id;
    public string $email;
    public string $fullName;
    public ?string $createdAt;
    public ?string $lastLoginAt;

    public function __construct(
        ?int $id,
        string $email,
        string $fullName,
        ?string $createdAt = null,
        ?string $lastLoginAt = null
    ) {
        $this->id = $id;
        $this->email = $email;
        $this->fullName = $fullName;
        $this->createdAt = $createdAt;
        $this->lastLoginAt = $lastLoginAt;
    }

    // Маппинг строки из БД в объект
    public static function fromRow(array $row): self
    {
        return new self(
            isset($row['id']) ? (int)$row['id'] : null,
            (string)$row['email'],
            (string)$row['full_name'],
            $row['created_at'] ?? null,
            $row['last_login_at'] ?? null
        );
    }
}

class UserRepository
{
    private PDO $pdo;

    public function __construct()
    {
        $this->pdo = db();
    }

    /** @return UserModel[] */
    public function findAll(): array
    {
        $stmt = $this->pdo->query(
            'SELECT id, email, full_name, created_at, last_login_at FROM users ORDER BY id DESC'
        );
        $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);

        return array_map(fn(array $row) => UserModel::fromRow($row), $rows);
    }

    public function findById(int $id): ?UserModel
    {
        $stmt = $this->pdo->prepare(
            'SELECT id, email, full_name, created_at, last_login_at FROM users WHERE id = ? LIMIT 1'
        );
        $stmt->execute([$id]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);

        return $row ? UserModel::fromRow($row) : null;
    }

    public function create(string $fullName, string $email, string $password = '123456'): int
    {
        $hash = password_hash($password, PASSWORD_DEFAULT);
        $stmt = $this->pdo->prepare(
            'INSERT INTO users (email, full_name, password_hash) VALUES (?, ?, ?)'
        );
        $stmt->execute([$email, $fullName, $hash]);

        return (int)$this->pdo->lastInsertId();
    }
}
