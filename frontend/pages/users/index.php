<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <title>Список пользователей</title>
    <link rel="stylesheet" href="/frontend/css/style.css">
</head>
<body class="landing-body" style="padding: 40px;">
    <h1>Список пользователей</h1>
    <p>
        <a href="users.php?action=create" class="btn-primary-glow" style="display:inline-block; padding:10px 20px; text-decoration:none;">
            + Добавить пользователя
        </a>
        <a href="/index.php" style="margin-left: 15px;">На главную</a>
    </p>

    <table border="1" cellpadding="10" cellspacing="0" style="width:100%; margin-top:20px; border-collapse:collapse;">
        <thead>
            <tr>
                <th>ID</th>
                <th>Имя</th>
                <th>Email</th>
                <th>Дата регистрации</th>
                <th>Действия</th>
            </tr>
        </thead>
        <tbody>
            <?php foreach ($users as $user): ?>
                <tr>
                    <td><?= (int)$user->id ?></td>
                    <td><?= e($user->fullName) ?></td>
                    <td><?= e($user->email) ?></td>
                    <td><?= e($user->createdAt) ?></td>
                    <td>
                        <a href="users.php?action=show&id=<?= (int)$user->id ?>">Карточка</a>
                    </td>
                </tr>
            <?php endforeach; ?>
        </tbody>
    </table>
</body>
</html>
