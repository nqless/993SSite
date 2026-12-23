<?php

require_once __DIR__ . '/backend/controllers/UserController.php';

$controller = new UserController();
$action = $_GET['action'] ?? 'index';

match ($action) {
    'show'   => $controller->show(),
    'create' => $controller->create(),
    default  => $controller->index(),
};
