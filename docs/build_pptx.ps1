# Builds docs/TaskFlow_Presentation.pptx (OpenXML, no external deps).
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem

$outFile = Join-Path $PSScriptRoot 'TaskFlow_Presentation.pptx'
if (Test-Path $outFile) { Remove-Item -Force $outFile }

$bg      = '0E1117'
$panel   = '161B26'
$accent  = '5B8CFF'
$accent2 = '9B6BFF'
$text    = 'EDF1FA'
$muted   = 'A7B1C6'

function E([string]$s) {
    if ($null -eq $s) { return '' }
    $s -replace '&', '&amp;' -replace '<', '&lt;' -replace '>', '&gt;'
}
function Solid([string]$hex) { "<a:solidFill><a:srgbClr val=`"$hex`"/></a:solidFill>" }
function RPr([int]$size, [string]$color, [bool]$bold) {
    $b = if ($bold) { '1' } else { '0' }
    "<a:rPr lang=`"ru-RU`" sz=`"$($size * 100)`" b=`"$b`" dirty=`"0`">" + (Solid $color) + "<a:latin typeface=`"+mn-lt`"/><a:cs typeface=`"+mn-lt`"/></a:rPr>"
}
function Para([string]$txt, [int]$size, [string]$color, [bool]$bold, [int]$align, [int]$spaceAfter) {
    $algn = switch ($align) { 1 { 'ctr' } 2 { 'r' } default { 'l' } }
    "<a:p><a:pPr algn=`"$algn`"><a:spcAft><a:spcPts val=`"$($spaceAfter * 100)`"/></a:spcAft><a:lnSpc><a:spcPct val=`"100000`"/></a:lnSpc></a:pPr>" +
    "<a:r>" + (RPr $size $color $bold) + "<a:t>" + (E $txt) + "</a:t></a:r></a:p>"
}
function NoLine() { "<a:ln><a:noFill/></a:ln>" }
function Line([string]$c) { "<a:ln w=`"12700`">" + (Solid $c) + "</a:ln>" }
function Rect([int]$id, [int]$x, [int]$y, [int]$w, [int]$h, [string]$fill, [string]$line = '') {
    $ln = if ($line -ne '') { Line $line } else { NoLine }
    "<p:sp><p:nvSpPr><p:cNvPr id=`"$id`" name=`"Rect$id`"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr>" +
    "<p:spPr><a:xfrm><a:off x=`"$x`" y=`"$y`"/><a:ext cx=`"$w`" cy=`"$h`"/></a:xfrm><a:prstGeom prst=`"rect`"><a:avLst/></a:prstGeom>" +
    (Solid $fill) + $ln + "</p:spPr></p:sp>"
}
function RRect([int]$id, [int]$x, [int]$y, [int]$w, [int]$h, [string]$fill, [string]$line = '') {
    $ln = if ($line -ne '') { Line $line } else { NoLine }
    "<p:sp><p:nvSpPr><p:cNvPr id=`"$id`" name=`"Card$id`"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr>" +
    "<p:spPr><a:xfrm><a:off x=`"$x`" y=`"$y`"/><a:ext cx=`"$w`" cy=`"$h`"/></a:xfrm>" +
    "<a:prstGeom prst=`"roundRect`"><a:avLst><a:gd name=`"adj`" fmla=`"val 8000`"/></a:avLst></a:prstGeom>" +
    (Solid $fill) + $ln + "</p:spPr></p:sp>"
}
function Txt([int]$id, [int]$x, [int]$y, [int]$w, [int]$h, [string[]]$paras, [int]$anchor = 1) {
    $anc = switch ($anchor) { 2 { 'ctr' } 3 { 'b' } default { 't' } }
    "<p:sp><p:nvSpPr><p:cNvPr id=`"$id`" name=`"Shape$id`"/><p:cNvSpPr txBox=`"1`"/><p:nvPr/></p:nvSpPr>" +
    "<p:spPr><a:xfrm><a:off x=`"$x`" y=`"$y`"/><a:ext cx=`"$w`" cy=`"$h`"/></a:xfrm><a:prstGeom prst=`"rect`"><a:avLst/></a:prstGeom><a:noFill/><a:ln><a:noFill/></a:ln></p:spPr>" +
    "<p:txBody><a:bodyPr wrap=`"square`" lIns=`"0`" tIns=`"0`" rIns=`"0`" bIns=`"0`" anchor=`"$anc`"/><a:lstStyle/>" +
    ($paras -join '') + "</p:txBody></p:sp>"
}

$script:shapes = New-Object System.Collections.ArrayList
function AddS([string]$xml) { [void]$script:shapes.Add($xml) }
function P([string]$t, [int]$size = 18, [string]$color = $text, [bool]$bold = $false, [int]$align = 0, [int]$sa = 8) {
    Para $t $size $color $bold $align $sa
}
function Bullets([string[]]$items, [int]$size = 15) {
    $out = @()
    foreach ($i in $items) { $out += (Para "•  $i" $size $text $false 0 10) }
    , $out
}

function New-Slide([string]$title, [string]$kicker, [string]$footerNum, [scriptblock]$body) {
    $script:shapes.Clear()
    AddS (Rect 1 0 0 12192000 6858000 $bg)
    AddS (Rect 2 0 0 12192000 95250 $accent)
    if ($title -ne '') {
        AddS (Txt 3 838200 457200 8300000 400000 (,$(P $kicker 12 $accent2 $true 0 4)))
        AddS (Txt 4 838200 800100 10500000 700000 (,$(P $title 36 $text $true 0 0)))
    }
    & $body
    AddS (Txt 900 838200 6248400 3000000 320000 (,$(P "Task Flow  •  Лабораторная работа № 7  •  $footerNum" 11 $muted $false 0 0)))
    $shapesXml = $script:shapes -join ''
    "<p:sld xmlns:a=`"http://schemas.openxmlformats.org/drawingml/2006/main`" xmlns:r=`"http://schemas.openxmlformats.org/officeDocument/2006/relationships`" xmlns:p=`"http://schemas.openxmlformats.org/presentationml/2006/main`"><p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id=`"0`" name=`"`"/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x=`"0`" y=`"0`"/><a:ext cx=`"0`" cy=`"0`"/><a:chOff x=`"0`" y=`"0`"/><a:chExt cx=`"0`" cy=`"0`"/></a:xfrm></p:grpSpPr>$shapesXml</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>"
}

$slides = New-Object System.Collections.ArrayList

# 1 — title
[void]$slides.Add((New-Slide '' '' '01/11' {
    AddS (RRect 10 1676400 1828800 8839200 3200400 $panel $accent)
    AddS (Txt 11 2133600 2011680 7924800 520000 (,$(P 'TASK FLOW' 13 $accent2 $true 0 10)))
    AddS (Txt 12 2133600 2468880 7924800 1100000 (,((P 'Система управления задачами' 40 $text $true 0 6), (P 'на PHP: MVC, ORM и командная интеграция' 20 $muted $false 0 0))))
    AddS (Txt 13 2133600 3749040 7924800 800000 (,((P 'Лабораторная работа № 7' 16 $text $true 0 6), (P 'Продолжение проекта из лабораторной работы № 5' 13 $muted $false 0 0))))
    AddS (Rect 14 2133600 4236720 1371600 38100 $accent2)
    AddS (Txt 15 2133600 4415040 7924800 700000 (,((P 'github.com/nqless/993SSite' 15 $accent $true 0 6), (P 'Москва, 2026' 13 $muted $false 0 0))))
}))

# 2 — task
[void]$slides.Add((New-Slide 'Задача и цель работы' 'ПОСТАНОВКА' '02/11' {
    AddS (RRect 10 838200 1828800 4937760 3200400 $panel $accent)
    AddS (Txt 11 1143000 2103120 4328160 2700000 (,((P 'Проблема' 15 $accent2 $true 0 12)) + (Bullets @('Сайт работает на процедурной логике: SQL размазан по страницам', 'Нет единого слоя данных и модели предметной области', 'Сложно разделять работу между участниками') 15)))
    AddS (RRect 12 6451600 1828800 4937760 3200400 $panel $accent2)
    AddS (Txt 13 6759040 2103120 4328160 2700000 (,((P 'Цель' 15 $accent2 $true 0 12)) + (Bullets @('Перевести сайт на MVC с ORM-репозиториями', 'Одно PDO-подключение на всё приложение', 'Ни одной SQL-конструкции вне репозиториев', 'Организовать работу команды через GitHub') 15)))
    AddS (Txt 14 838200 5212080 10515600 900000 (,$(P 'Ожидаемый результат: список пользователей, карточка и добавление записи работают через объекты User, SQL находится только в UserRepository.' 14 $muted $false 0 0)))
}))

# 3 — stack
[void]$slides.Add((New-Slide 'Технологический стек' 'ОКРУЖЕНИЕ' '03/11' {
    $cards = @(
        @('OSPanel 6.x', 'Nginx + PHP-8.0, локальный домен проекта'),
        @('PHP 8.0', 'PDO, pdo_mysql, mbstring, sessions'),
        @('MySQL 8.0', 'БД taskflow, таблицы users и tasks'),
        @('Frontend', 'HTML, CSS, нативный JS, SVG-графики'),
        @('Git / GitHub', 'Ветки, Pull Request, Issues'),
        @('phpMyAdmin', 'Проверка схемы и тестовых данных')
    )
    $i = 0
    foreach ($c in $cards) {
        $col = $i % 3
        $row = [int][math]::Floor($i / 3)
        $x = 838200 + $col * 3556000
        $y = 2011680 + $row * 1828800
        AddS (RRect (10 + $i * 2) $x $y 3200400 1463040 $panel $accent)
        AddS (Txt (11 + $i * 2) ($x + 228600) ($y + 228600) 2743200 950000 (,((P $c[0] 19 $text $true 0 8), (P $c[1] 13 $muted $false 0 0))))
        $i++
    }
}))

# 4 — architecture
[void]$slides.Add((New-Slide 'Архитектура MVC' 'АРХИТЕКТУРА' '04/11' {
    $boxes = @(
        @('Браузер', 'HTTP-запрос'),
        @('users.php', 'роутер по action'),
        @('UserController', 'валидация, 404'),
        @('UserRepository', 'SQL и PDO'),
        @('MySQL taskflow', 'users, tasks'),
        @('Views users/*.php', 'HTML и helper e()')
    )
    $coords = @(@(0, 0), @(1, 0), @(2, 0), @(3, 0), @(3, 1), @(2, 1))
    $i = 0
    foreach ($b in $boxes) {
        $c = $coords[$i]
        $x = 838200 + $c[0] * 2743200
        $y = 2057400 + $c[1] * 1828800
        if ($i -eq 3) { $fill = '1E2A47'; $ln = $accent2 } else { $fill = $panel; $ln = $accent }
        AddS (RRect (10 + $i * 2) $x $y 2468880 1188720 $fill $ln)
        AddS (Txt (11 + $i * 2) ($x + 182880) ($y + 182880) 2103120 750000 (,((P $b[0] 17 $text $true 0 6), (P $b[1] 12 $muted $false 0 0))))
        $i++
    }
    AddS (Txt 40 838200 5303520 10515600 900000 (,$(P 'SQL-запросы существуют только внутри UserRepository и ORM-классов. Контроллер, представления и роутер о схеме БД не знают.' 14 $muted $false 0 0)))
}))

# 5 — controller code
[void]$slides.Add((New-Slide 'MVC на практике: UserController' 'КОД' '05/11' {
    AddS (RRect 10 838200 1874520 5212080 3657600 $panel $accent)
    $code = @(
        '$id = filter_input(INPUT_GET, ''id'', FILTER_VALIDATE_INT);',
        '',
        'if (!$id) {',
        '    http_response_code(404);',
        '    echo ''404 — Пользователь не найден'';',
        '    return;',
        '}',
        '',
        '$user = $this->repository->findById($id);',
        '',
        'if (!$user) {',
        '    http_response_code(404);',
        '    return;',
        '}',
        '',
        'require ''.../users/show.php'';'
    )
    $paras = @()
    foreach ($l in $code) {
        $color = $text
        if ($l -match 'repository') { $color = $accent }
        if ($l -match 'http_response_code') { $color = $accent2 }
        $paras += (Para ($l -replace ' ', "$([char]0x00A0)") 12 $color $false 0 0)
    }
    AddS (Txt 11 1066800 2103120 4800600 3200000 $paras)
    AddS (Txt 12 6324600 1874520 5029200 3657600 (,((P 'Что делает контроллер' 15 $accent2 $true 0 12)) + (Bullets @('Читает параметр из GET и валидирует тип', 'Вызывает метод репозитория, а не PDO', 'Возвращает 404 для несуществующей записи', 'Передаёт в View готовый объект UserModel', 'Не содержит ни одной SQL-конструкции') 14)))
}))

# 6 — data
[void]$slides.Add((New-Slide 'Модель данных' 'БАЗА ДАННЫХ' '06/11' {
    AddS (RRect 10 838200 1874520 5303520 2011680 $panel $accent)
    AddS (Txt 11 1066800 2057400 4937760 1600000 (,((P 'users' 18 $accent $true 0 10)) + (Bullets @('id — PK, AUTO_INCREMENT', 'email — UNIQUE, логин входа', 'full_name — отображаемое имя', 'password_hash — password_hash()', 'created_at, last_login_at') 13)))
    AddS (RRect 12 6248400 1874520 5303520 2011680 $panel $accent2)
    AddS (Txt 13 6477000 2057400 4937760 1600000 (,((P 'tasks' 18 $accent2 $true 0 10)) + (Bullets @('id — PK, user_id — FK', 'title — до 200 символов', 'priority: low / medium / high', 'status: todo / in_progress / done', 'due_date, completed_at') 13)))
    AddS (Txt 14 838200 4206240 10515600 1200000 (,$(P 'Связь один-ко-многим: tasks.user_id → users.id, ON DELETE CASCADE. Схема создаётся из database/schema.sql, пароли хранятся только в виде хеша.' 14 $muted $false 0 0)))
}))

# 7 — security
[void]$slides.Add((New-Slide 'Безопасность' 'ЗАЩИТА' '07/11' {
    $items = @(
        @('Хеширование паролей', 'password_hash() и password_verify(), повторное хеширование при необходимости'),
        @('Подготовленные запросы', 'Все параметры через плейсхолдеры PDO, эмуляция prepare выключена'),
        @('CSRF-токен', 'X-CSRF-Token проверяется для каждого POST в API задач'),
        @('Экранирование вывода', 'helper e() на базе htmlspecialchars с ENT_QUOTES'),
        @('Защита от перебора', '5 неверных попыток — блокировка входа на 5 минут'),
        @('Сессия', 'httponly, samesite=Lax, новый id после входа')
    )
    $i = 0
    foreach ($it in $items) {
        $y = 1965960 + $i * 731520
        AddS (RRect (10 + $i * 2) 838200 $y 10515600 658368 $panel $accent)
        AddS (Txt (11 + $i * 2) 1097280 ($y + 100584) 1965960 457200 (,$(P $it[0] 15 $text $true 0 0)))
        AddS (Txt (11 + $i * 2) 3200400 ($y + 137160) 7406640 380000 (,$(P $it[1] 13 $muted $false 0 0)))
        $i++
    }
}))

# 8 — features
[void]$slides.Add((New-Slide 'Функциональность сайта' 'ДЕМОНСТРАЦИЯ' '08/11' {
    $cols = @(
        @('Лендинг и авторизация', @('Формы sign in и sign up в модальных окнах', 'Валидация полей на клиенте и сервере', 'Сообщения об ошибках через flash-сессию')),
        @('Рабочий кабинет', @('Dashboard: статистика и спринт', 'Todo-список с приоритетами', 'Calendar: задачи по дням', 'Charts: SVG-аналитика')),
        @('Раздел пользователей', @('Список через UserRepository::findAll()', 'Карточка с обработкой 404', 'POST-форма добавления', 'Демо-режим без БД'))
    )
    $i = 0
    foreach ($c in $cols) {
        $x = 838200 + $i * 3556000
        AddS (RRect (10 + $i * 2) $x 1874520 3200400 3474720 $panel $accent)
        AddS (Txt (11 + $i * 2) ($x + 228600) 2103120 2743200 3100000 (,((P $c[0] 17 $accent $true 0 14)) + (Bullets $c[1] 13)))
        $i++
    }
}))

# 9 — git
[void]$slides.Add((New-Slide 'Команда и рабочий процесс' 'GIT' '09/11' {
    AddS (RRect 10 838200 1874520 5212080 3291840 $panel $accent)
    AddS (Txt 11 1066800 2103120 4800600 2900000 (,((P 'Роли' 15 $accent2 $true 0 12)) + (Bullets @('Backend: ORM-интеграция и MVC', 'Технический автор: README и презентация', 'QA и GitHub: окружение, тесты, ветки', 'Интегратор: ревью, merge, релиз') 14)))
    AddS (RRect 12 6324600 1874520 5029200 3291840 $panel $accent2)
    AddS (Txt 13 6553200 2103120 4572000 2900000 (,((P 'Ветвление' 15 $accent2 $true 0 12)) + (Bullets @('main — итоговый результат', 'develop — интеграционная ветка', 'feature/, docs/, qa/ — рабочие ветки', 'Pull Request, ревью, merge в develop', 'develop в main после проверки') 14)))
    AddS (Txt 14 838200 5394960 10515600 800000 (,$(P 'У каждой задачи один ответственный, понятный результат и срок; у каждого участника — осмысленный коммит.' 13 $muted $false 0 0)))
}))

# 10 — checks
[void]$slides.Add((New-Slide 'Результаты проверки' 'ТЕСТИРОВАНИЕ' '10/11' {
    $rows = @(
        @('Главная', 'Список задач из БД', 'OK'),
        @('Карточка', 'id, имя, e-mail', 'OK'),
        @('Несуществующий id', 'HTTP 404', 'OK'),
        @('Добавление', 'POST и редирект', 'OK'),
        @('Валидация', 'пустое имя или e-mail', 'OK'),
        @('Безопасный вывод', 'HTML не исполняется', 'OK'),
        @('Архитектура', 'SQL только в Repository', 'OK'),
        @('GitHub', 'ветки и PR слиты', 'OK')
    )
    AddS (Rect 10 838200 1874520 10515600 548640 $accent)
    AddS (Txt 11 991000 1965960 2514600 380000 (,$(P 'Проверка' 14 $bg $true 0 0)))
    AddS (Txt 12 3657600 1965960 5943600 380000 (,$(P 'Ожидаемый результат' 14 $bg $true 0 0)))
    AddS (Txt 13 9906000 1965960 1100000 380000 (,$(P 'Статус' 14 $bg $true 0 0)))
    $i = 0
    foreach ($r in $rows) {
        $y = 2423160 + $i * 457200
        if ($i % 2 -eq 0) { $fill = $panel } else { $fill = $bg }
        AddS (Rect (20 + $i * 3) 838200 $y 10515600 457200 $fill)
        AddS (Txt (21 + $i * 3) 991000 ($y + 100584) 2514600 300000 (,$(P $r[0] 13 $text $true 0 0)))
        AddS (Txt (22 + $i * 3) 3657600 ($y + 100584) 5943600 300000 (,$(P $r[1] 13 $muted $false 0 0)))
        AddS (Txt (23 + $i * 3) 9906000 ($y + 100584) 1100000 300000 (,$(P $r[2] 13 $accent $true 0 0)))
        $i++
    }
}))

# 11 — summary
[void]$slides.Add((New-Slide 'Итоги и развитие' 'ЗАКЛЮЧЕНИЕ' '11/11' {
    AddS (RRect 10 838200 1874520 5212080 3291840 $panel $accent)
    AddS (Txt 11 1066800 2103120 4800600 2900000 (,((P 'Сделано' 15 $accent2 $true 0 12)) + (Bullets @('Сайт переведён на MVC', 'ORM-сущность и репозиторий в работе', 'Единое PDO-подключение', 'Готовы README и презентация') 14)))
    AddS (RRect 12 6324600 1874520 5029200 3291840 $panel $accent2)
    AddS (Txt 13 6553200 2103120 4572000 2900000 (,((P 'Дальше' 15 $accent2 $true 0 12)) + (Bullets @('Полный CRUD и пагинация', 'CSRF для формы добавления', 'GitHub Actions: php -l на PR', 'Защита ветки main и тег v1.0-lab7') 14)))
    AddS (Txt 14 838200 5394960 10515600 800000 (,$(P 'Репозиторий: github.com/nqless/993SSite — ветка main, сайт запускается в OSPanel по README' 13 $accent $true 0 0)))
}))

# ---- package ----
$tmp = Join-Path $env:TEMP ("taskflow_pptx_" + [guid]::NewGuid().ToString('N'))
foreach ($d in @('_rels', 'ppt', 'ppt/_rels', 'ppt/slides', 'ppt/slides/_rels', 'ppt/slideLayouts', 'ppt/slideLayouts/_rels', 'ppt/slideMasters', 'ppt/slideMasters/_rels', 'ppt/theme', 'docProps')) {
    New-Item -ItemType Directory -Force (Join-Path $tmp $d) | Out-Null
}
function W([string]$path, [string]$content) {
    [System.IO.File]::WriteAllText((Join-Path $tmp $path), $content, (New-Object System.Text.UTF8Encoding($false)))
}

$contentTypes = @'
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>
<Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/>
<Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/>
<Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>
<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>
<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>
</Types>
'@
W '[Content_Types].xml' $contentTypes

W '_rels/.rels' @'
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/>
<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>
<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>
</Relationships>
'@

$n = $slides.Count
$sldIds = ''
for ($i = 1; $i -le $n; $i++) { $sldIds += "<p:sldId id=`"$(255 + $i)`" r:id=`"rId$($i + 2)`"/>" }
W 'ppt/presentation.xml' @"
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:presentation xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" saveSubsetFonts="1">
<p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst>
<p:sldIdLst>$sldIds</p:sldIdLst>
<p:sldSz cx="12192000" cy="6858000" type="screen16x9"/>
<p:notesSz cx="6858000" cy="9144000"/>
</p:presentation>
"@

$presRels = @"
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="slideMasters/slideMaster1.xml"/>
<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="theme/theme1.xml"/>
"@
for ($i = 1; $i -le $n; $i++) {
    $presRels += "<Relationship Id=`"rId$($i + 2)`" Type=`"http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide`" Target=`"slides/slide$i.xml`"/>`r`n"
}
$presRels += "</Relationships>"
W 'ppt/_rels/presentation.xml.rels' $presRels

$ct = (Get-Content -Raw -LiteralPath (Join-Path $tmp '[Content_Types].xml')).Trim()
$i = 1
foreach ($s in $slides) {
    W "ppt/slides/slide$i.xml" $s
    W "ppt/slides/_rels/slide$i.xml.rels" @'
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
</Relationships>
'@
    $ct = $ct -replace '</Types>', "<Override PartName=`"/ppt/slides/slide$i.xml`" ContentType=`"application/vnd.openxmlformats-officedocument.presentationml.slide+xml`"/></Types>"
    $i++
}
W '[Content_Types].xml' $ct

W 'ppt/slideMasters/slideMaster1.xml' @'
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldMaster xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
<p:cSld><p:spTree>
<p:nvGrpSpPr><p:cNvPr id="0" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
<p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>
</p:spTree></p:cSld>
<p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>
<p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst>
</p:sldMaster>
'@
W 'ppt/slideMasters/_rels/slideMaster1.xml.rels' @'
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="../theme/theme1.xml"/>
</Relationships>
'@

W 'ppt/slideLayouts/slideLayout1.xml' @'
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldLayout xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" type="blank" preserve="1">
<p:cSld name="Blank"><p:spTree>
<p:nvGrpSpPr><p:cNvPr id="0" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
<p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>
</p:spTree></p:cSld>
<p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>
</p:sldLayout>
'@
W 'ppt/slideLayouts/_rels/slideLayout1.xml.rels' @'
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="../slideMasters/slideMaster1.xml"/>
</Relationships>
'@

W 'ppt/theme/theme1.xml' @'
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="TaskFlow">
<a:themeElements>
<a:clrScheme name="TaskFlow">
<a:dk1><a:srgbClr val="0E1117"/></a:dk1>
<a:lt1><a:srgbClr val="EDF1FA"/></a:lt1>
<a:dk2><a:srgbClr val="161B26"/></a:dk2>
<a:lt2><a:srgbClr val="A7B1C6"/></a:lt2>
<a:accent1><a:srgbClr val="5B8CFF"/></a:accent1>
<a:accent2><a:srgbClr val="9B6BFF"/></a:accent2>
<a:accent3><a:srgbClr val="4ADE80"/></a:accent3>
<a:accent4><a:srgbClr val="FBBF24"/></a:accent4>
<a:accent5><a:srgbClr val="F87171"/></a:accent5>
<a:accent6><a:srgbClr val="38BDF8"/></a:accent6>
<a:hlink><a:srgbClr val="5B8CFF"/></a:hlink>
<a:folHlink><a:srgbClr val="9B6BFF"/></a:folHlink>
</a:clrScheme>
<a:fontScheme name="TaskFlow">
<a:majorFont><a:latin typeface="Segoe UI Semibold"/><a:ea typeface=""/><a:cs typeface=""/></a:majorFont>
<a:minorFont><a:latin typeface="Segoe UI"/><a:ea typeface=""/><a:cs typeface=""/></a:minorFont>
</a:fontScheme>
<a:fmtScheme name="TaskFlow">
<a:fillStyleLst><a:solidFill><a:schemeClr val="accent1"/></a:solidFill><a:solidFill><a:schemeClr val="accent2"/></a:solidFill><a:solidFill><a:schemeClr val="accent3"/></a:solidFill></a:fillStyleLst>
<a:lnStyleLst><a:ln w="9525"><a:solidFill><a:schemeClr val="accent1"/></a:solidFill></a:ln><a:ln w="19050"><a:solidFill><a:schemeClr val="accent2"/></a:solidFill></a:ln><a:ln w="28575"><a:solidFill><a:schemeClr val="accent3"/></a:solidFill></a:ln></a:lnStyleLst>
<a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst>
<a:bgFillStyleLst><a:solidFill><a:schemeClr val="dk1"/></a:solidFill><a:solidFill><a:schemeClr val="dk2"/></a:solidFill><a:solidFill><a:schemeClr val="lt1"/></a:solidFill></a:bgFillStyleLst>
</a:fmtScheme>
</a:themeElements>
</a:theme>
'@

W 'docProps/core.xml' @'
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
<dc:title>Task Flow — система управления задачами</dc:title>
<dc:subject>Лабораторная работа № 7: интеграция ORM-классов в MVC-сайт на PHP</dc:subject>
<dc:creator>Task Flow team</dc:creator>
<dcterms:created xsi:type="dcterms:W3CDTF">2026-12-24T00:00:00Z</dcterms:created>
</cp:coreProperties>
'@

W 'docProps/app.xml' @"
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties" xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes">
<Application>TaskFlow build script</Application><Slides>$n</Slides><Company>GBPOU KBT</Company>
</Properties>
"@

$zipFs = [System.IO.File]::Open($outFile, [System.IO.FileMode]::Create)
$archive = New-Object System.IO.Compression.ZipArchive($zipFs, [System.IO.Compression.ZipArchiveMode]::Create)
foreach ($src in (Get-ChildItem -LiteralPath $tmp -Recurse -File)) {
    $rel = $src.FullName.Substring($tmp.Length + 1).Replace('\', '/')
    $entry = $archive.CreateEntry($rel, [System.IO.Compression.CompressionLevel]::Optimal)
    $es = $entry.Open()
    $bytes = [System.IO.File]::ReadAllBytes($src.FullName)
    $es.Write($bytes, 0, $bytes.Length)
    $es.Close()
}
$archive.Dispose()
$zipFs.Close()
Remove-Item -Recurse -Force $tmp

$len = (Get-Item $outFile).Length
Write-Output "OK: $outFile ($n slides, $len bytes)"

$zip = [System.IO.Compression.ZipFile]::OpenRead($outFile)
$bad = @()
$entries = @()
foreach ($e in $zip.Entries) {
    $entries += $e.FullName
    if ($e.FullName -like '*.xml' -or $e.FullName -like '*.rels') {
        $sr = New-Object System.IO.StreamReader($e.Open())
        $txt = $sr.ReadToEnd()
        $sr.Close()
        try { [xml]$txt | Out-Null } catch { $bad += $e.FullName }
    }
}
$zip.Dispose()
if ($bad.Count) { Write-Output "INVALID XML: $($bad -join ', ')" } else { Write-Output 'XML parts valid' }
Write-Output ("entries: " + $entries.Count)
