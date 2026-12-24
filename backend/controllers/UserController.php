<?php

require_once __DIR__ . '/../../models/UserRepository.php';
require_once __DIR__ . '/../auth/session.php';

// Общий helper e() для безопасного вывода (пункт 5 задания).
// Определяется в session.php, здесь оставлена защита для случая,
// когда контроллер подключают в обход стартового файла.
if (!function_exists('e')) {
    function e(?string $value): string
    {
        return htmlspecialchars((string)$value, ENT_QUOTES, 'UTF-8');
    }
}

class UserController
{
    private UserRepository $repository;

    public function __construct()
    {
        $this->repository = new UserRepository();
    }

    // Пункт 2: Список всех пользователей
    public function index(): void
    {
        $users = $this->repository->findAll();
        require __DIR__ . '/../../frontend/pages/users/index.php';
    }

    // Пункт 3: Карточка пользователя (?id=...) + HTTP 404
    public function show(): void
    {
        $id = filter_input(INPUT_GET, 'id', FILTER_VALIDATE_INT);

        if (!$id) {
            http_response_code(404);
            echo '<h1>404 — Пользователь не найден</h1>';
            return;
        }

        $user = $this->repository->findById($id);

        if (!$user) {
            http_response_code(404);
            echo '<h1>404 — Пользователь не найден</h1>';
            return;
        }

        require __DIR__ . '/../../frontend/pages/users/show.php';
    }

    // Пункт 4: Форма добавления (POST) + валидация + редирект
    public function create(): void
    {
        $errors = [];
        $fullName = '';
        $email = '';

        if ($_SERVER['REQUEST_METHOD'] === 'POST') {
            $fullName = trim($_POST['full_name'] ?? '');
            $email = trim($_POST['email'] ?? '');

            if ($fullName === '') {
                $errors[] = 'Имя не может быть пустым.';
            }
            if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
                $errors[] = 'Введите корректный email.';
            }

            if (empty($errors)) {
                try {
                    $this->repository->create($fullName, $email);
                    header('Location: users.php');
                    exit;
                } catch (PDOException $ex) {
                    $errors[] = 'Пользователь с таким email уже существует.';
                }
            }
        }

        require __DIR__ . '/../../frontend/pages/users/create.php';
    }
}
