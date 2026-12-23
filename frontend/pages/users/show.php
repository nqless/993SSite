<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <title>Карточка пользователя</title>
    <link rel="stylesheet" href="/frontend/css/style.css">
</head>
<body class="landing-body" style="padding: 40px;">
    <h1>Карточка пользователя #<?= (int)$user->id ?></h1>
    <p><strong>Имя:</strong> <?= e($user->fullName) ?></p>
    <p><strong>Email:</strong> <?= e($user->email) ?></p>
    <p><strong>Создан:</strong> <?= e($user->createdAt) ?></p>
    <p><strong>Последний вход:</strong> <?= e($user->lastLoginAt ?? 'Никогда') ?></p>
    <p><a href="users.php">← Назад к списку</a></p>
</body>
</html>
