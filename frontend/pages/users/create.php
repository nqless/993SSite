<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <title>Добавить пользователя</title>
    <link rel="stylesheet" href="/frontend/css/style.css">
</head>
<body class="landing-body" style="padding: 40px;">
    <h1>Добавить пользователя</h1>

    <?php if (!empty($errors)): ?>
        <div style="color: #ff6b6b; margin-bottom: 15px;">
            <?php foreach ($errors as $error): ?>
                <p><?= e($error) ?></p>
            <?php endforeach; ?>
        </div>
    <?php endif; ?>

    <form method="POST" action="users.php?action=create" class="auth-form" style="max-width:400px;">
        <div class="form-group">
            <label>Имя:</label>
            <input type="text" name="full_name" value="<?= e($fullName) ?>" required>
        </div>
        <div class="form-group">
            <label>Email:</label>
            <input type="email" name="email" value="<?= e($email) ?>" required>
        </div>
        <button type="submit" class="btn-primary-glow">Сохранить</button>
    </form>

    <p style="margin-top:20px;"><a href="users.php">← Назад к списку</a></p>
</body>
</html>
