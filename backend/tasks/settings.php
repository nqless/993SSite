<?php
// Персональные настройки: заметки и состояние таймера хранятся на сервере отдельно для каждого аккаунта.
require_once __DIR__ . '/../database.php';
require_once __DIR__ . '/../auth/session.php';

$userId = require_login_api();
$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'GET') {
    try {
        $stmt = db()->prepare('SELECT setting_key, setting_value FROM user_settings WHERE user_id = ?');
        $stmt->execute([$userId]);
        $settings = [];
        foreach ($stmt->fetchAll() as $row) {
            $decoded = json_decode($row['setting_value'], true);
            $settings[$row['setting_key']] = json_last_error() === JSON_ERROR_NONE ? $decoded : $row['setting_value'];
        }
        json_out(['settings' => $settings]);
    } catch (PDOException $e) {
        error_log('TaskFlow settings read error: ' . $e->getMessage());
        json_out(['error' => 'Не удалось загрузить настройки'], 500);
    }
}

if ($method !== 'POST') {
    header('Allow: GET, POST');
    json_out(['error' => 'Метод не поддерживается'], 405);
}
if (!check_csrf($_SERVER['HTTP_X_CSRF_TOKEN'] ?? null)) {
    json_out(['error' => 'Неверный CSRF-токен'], 403);
}
$input = json_decode(file_get_contents('php://input'), true);
if (!is_array($input)) json_out(['error' => 'Ожидался JSON'], 400);

$key = $input['key'] ?? '';
$value = $input['value'] ?? null;
$allowed = ['quick_notes', 'focus_timer', 'ui_state'];
if (!in_array($key, $allowed, true)) json_out(['error' => 'Неизвестная настройка'], 422);
if ($key === 'quick_notes' && (!is_string($value) || mb_strlen($value) > 20000)) {
    json_out(['error' => 'Заметка должна содержать не более 20000 символов'], 422);
}
if ($key === 'focus_timer') {
    if (!is_array($value)
        || !isset($value['remainingMs'], $value['running'], $value['endAt'])
        || !is_numeric($value['remainingMs'])
        || !is_bool($value['running'])
        || !is_numeric($value['endAt'])
        || $value['remainingMs'] < 0
        || $value['remainingMs'] > 86400000
        || $value['endAt'] < 0) {
        json_out(['error' => 'Некорректное состояние таймера'], 422);
    }
}
if ($key === 'ui_state') {
    // Состояние интерфейса: вкладка, фильтр, месяц и день календаря, период графика.
    $ok = is_array($value)
        && (!isset($value['tab']) || in_array($value['tab'], ['tab-dashboard', 'tab-calendar', 'tab-charts'], true))
        && (!isset($value['filter']) || in_array($value['filter'], ['all', 'active', 'done'], true))
        && (!isset($value['visits']) || in_array($value['visits'], ['week', 'month'], true))
        && (!isset($value['calMonth']) || (is_string($value['calMonth']) && preg_match('/\A\d{4}-\d{2}\z/', $value['calMonth']) === 1))
        && (!isset($value['calDate']) || (is_string($value['calDate']) && preg_match('/\A\d{4}-\d{2}-\d{2}\z/', $value['calDate']) === 1));
    if (!$ok) json_out(['error' => 'Некорректное состояние интерфейса'], 422);
    $value = array_intersect_key($value, array_flip(['tab', 'filter', 'visits', 'calMonth', 'calDate']));
}
try {
    $json = json_encode($value, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
    $stmt = db()->prepare(
        'INSERT INTO user_settings (user_id, setting_key, setting_value) VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)'
    );
    $stmt->execute([$userId, $key, $json]);
    json_out(['ok' => true]);
} catch (Throwable $e) {
    error_log('TaskFlow settings save error: ' . $e->getMessage());
    json_out(['error' => 'Не удалось сохранить настройку'], 500);
}
