<?php
// Обработчик регистрации, входа и выхода.
require_once __DIR__ . '/../database.php';
require_once __DIR__ . '/session.php';

start_session();

const HOME = '../../index.php';
const DASHBOARD = '../../frontend/pages/dashboard.php';
const MAX_FAILS = 5;
const LOCK_SECS = 300;

function auth_back(string $modal, string $error): void
{
    $_SESSION['flash'] = ['modal' => $modal, 'error' => $error];
    header('Location: ' . HOME);
    exit;
}

function auth_login(array $user): void
{
    session_regenerate_id(true);
    $_SESSION['user_id'] = (int) $user['id'];
    $_SESSION['full_name'] = $user['full_name'] ?: $user['email'];
    header('Location: ' . DASHBOARD);
    exit;
}

$action = $_POST['action'] ?? $_GET['action'] ?? '';

if ($action === 'logout') {
    $_SESSION = [];
    if (ini_get('session.use_cookies')) {
        $params = session_get_cookie_params();
        setcookie(session_name(), '', time() - 42000, $params['path'], $params['domain'], $params['secure'], $params['httponly']);
    }
    session_destroy();
    header('Location: ' . HOME);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Location: ' . HOME);
    exit;
}

try {
    if ($action === 'login') {
        $email = mb_strtolower(trim($_POST['email'] ?? ''));
        $password = $_POST['password'] ?? '';

        if (($_SESSION['lock_until'] ?? 0) > time()) {
            auth_back('modalSignIn', 'Слишком много попыток. Подождите несколько минут.');
        }
        if (!filter_var($email, FILTER_VALIDATE_EMAIL) || $password === '') {
            auth_back('modalSignIn', 'Введите корректный e-mail и пароль.');
        }

        $stmt = db()->prepare('SELECT id, email, full_name, password_hash FROM users WHERE email = ? LIMIT 1');
        $stmt->execute([$email]);
        $user = $stmt->fetch();
        $hash = $user['password_hash'] ?? password_hash('dummy-password', PASSWORD_DEFAULT);

        if (!$user || !password_verify($password, $hash)) {
            $_SESSION['fails'] = ($_SESSION['fails'] ?? 0) + 1;
            if ($_SESSION['fails'] >= MAX_FAILS) {
                $_SESSION['lock_until'] = time() + LOCK_SECS;
                $_SESSION['fails'] = 0;
            }
            auth_back('modalSignIn', 'Неверный e-mail или пароль.');
        }

        if (password_needs_rehash($user['password_hash'], PASSWORD_DEFAULT)) {
            db()->prepare('UPDATE users SET password_hash = ? WHERE id = ?')
                ->execute([password_hash($password, PASSWORD_DEFAULT), $user['id']]);
        }
        db()->prepare('UPDATE users SET last_login_at = NOW() WHERE id = ?')->execute([$user['id']]);
        unset($_SESSION['fails'], $_SESSION['lock_until']);
        auth_login($user);
    }

    if ($action === 'register') {
            $fullName = $_POST['full_name'] ?? '';
            $email = mb_strtolower(trim($_POST['email'] ?? ''));
            $password = $_POST['password'] ?? '';
        if (!preg_match('/\A[A-Za-z0-9_-]{3,30}\z/', $fullName)) {
             auth_back('modalSignUp','Логин должен содержать от 3 до 30 символов: только английские буквы, цифры, _ и - без пробелов.');
        }
        if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 190) {
            auth_back('modalSignUp', 'Введите корректный e-mail.');
        }
        if (strlen($password) < 8) {
            auth_back('modalSignUp', 'Пароль должен содержать минимум 8 символов.');
        }

        $stmt = db()->prepare('INSERT INTO users (email, full_name, password_hash) VALUES (?, ?, ?)');
        try {
            $stmt->execute([$email, $fullName, password_hash($password, PASSWORD_DEFAULT)]);
        } catch (PDOException $e) {
            if ($e->getCode() === '23000') {
                auth_back('modalSignUp', 'Аккаунт с таким e-mail уже существует.');
            }
            throw $e;
        }

        auth_login(['id' => db()->lastInsertId(), 'email' => $email, 'full_name' => $fullName]);
    }
} catch (PDOException $e) {
    error_log('TaskFlow authentication error: ' . $e->getMessage());
    auth_back($action === 'register' ? 'modalSignUp' : 'modalSignIn', 'Не удалось подключиться к базе данных. Проверьте настройки подключения.');
}

header('Location: ' . HOME);
exit;
