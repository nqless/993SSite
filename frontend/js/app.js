function openModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.add('active');
}

function closeModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.remove('active');
}

function closeModalOnBg(event, id) {
    if (event.target.id === id) closeModal(id);
}

function demoEnter() {
    window.location.href = 'frontend/pages/dashboard.php?demo=1';
}

function switchTab(tabId, btn) {
    document.querySelectorAll('.tab-section').forEach(sec => sec.classList.remove('active'));
    document.querySelectorAll('.nav-item').forEach(item => item.classList.remove('active'));
    const target = document.getElementById(tabId);
    if (target) target.classList.add('active');
    if (btn) btn.classList.add('active');
    activeTabId = tabId;
    renderAllCharts();
    saveUiState();
}

const DEMO_TASKS = [
    { id: 1, title: 'Сверстать главную страницу', priority: 'High', status: 'In Progress', date: '2026-11-20', done: false },
    { id: 2, title: 'Создать базу данных taskflow', priority: 'High', status: 'Done', date: '2026-11-05', done: true },
    { id: 3, title: 'Исправить форму входа', priority: 'Medium', status: 'To Do', date: '2026-11-25', done: false },
    { id: 4, title: 'Подготовить рекламные баннеры', priority: 'Medium', status: 'Review', date: '2026-11-15', done: false },
    { id: 5, title: 'Составить медиаплан', priority: 'Low', status: 'To Do', date: '2026-12-01', done: false },
    { id: 6, title: 'Настроить адаптив для мобильных', priority: 'High', status: 'In Progress', date: '2026-11-20', done: false }
];

// ---------------------------------------------------------
// РАБОТА С СЕРВЕРОМ (backend/tasks/tasks.php)
// В обычном режиме задачи читаются из базы данных и сохраняются в неё.
// В демо-режиме (dashboard.php?demo=1, без входа) всё остаётся в браузере.
// ---------------------------------------------------------
const API_URL = '../../backend/tasks/tasks.php';
const SETTINGS_URL = '../../backend/tasks/settings.php';
const IS_DEMO = document.body.dataset.demo === '1';
let tasksData = [];

// Данные, которые сервер сразу вложил в страницу (задачи и личные настройки),
// чтобы после F5 ничего не мигало и не сбрасывалось.
function readInitialData() {
    const el = document.getElementById('initialData');
    if (!el) return null;
    try {
        const data = JSON.parse(el.textContent);
        return data && typeof data === 'object' ? data : null;
    } catch (_) { return null; }
}
const INITIAL_DATA = IS_DEMO ? null : readInitialData();
let activeTabId = 'tab-dashboard';

function escapeHtml(value) {
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

// Сегодняшняя дата по местному времени в формате ГГГГ-ММ-ДД
function localDateStr(d = new Date()) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

async function apiRequest(action, payload) {
    const options = { credentials: 'same-origin', headers: {} };
    if (payload !== undefined) {
        options.method = 'POST';
        options.headers['Content-Type'] = 'application/json';
        options.headers['X-CSRF-Token'] = document.body.dataset.csrf || '';
        options.body = JSON.stringify(payload);
    }
    const response = await fetch(`${API_URL}?action=${action}`, options);
    if (response.status === 401) {
        window.location.href = '../../index.php';
        throw new Error('Нужно войти заново');
    }
    let data = {};
    try { data = await response.json(); } catch (e) { /* пустой ответ */ }
    if (!response.ok) throw new Error(data.error || 'Ошибка сервера');
    return data;
}

async function settingsRequest(method = 'GET', payload) {
    const options = { method, credentials: 'same-origin', headers: {} };
    if (payload !== undefined) {
        options.headers['Content-Type'] = 'application/json';
        options.headers['X-CSRF-Token'] = document.body.dataset.csrf || '';
        options.body = JSON.stringify(payload);
    }
    const response = await fetch(SETTINGS_URL, options);
    if (response.status === 401) throw new Error('Требуется вход');
    let data = {};
    try { data = await response.json(); } catch (_) {}
    if (!response.ok) throw new Error(data.error || 'Ошибка сохранения настроек');
    return data;
}

async function saveSetting(key, value) {
    if (IS_DEMO) {
        localStorage.setItem('taskflow_' + key, JSON.stringify(value));
        return;
    }
    await settingsRequest('POST', { key, value });
}

function showTaskError(err) {
    alert('Не удалось выполнить действие: ' + err.message);
}

// Перерисовать всё, что зависит от списка задач
function refreshTaskViews() {
    renderTodoList();
    renderCalendar();
    renderUpcomingTasks();
    renderAllCharts();
}

// Создать задачу: в базе (обычный режим) или только в браузере (демо)
async function createTask(title, priority, date) {
    try {
        if (IS_DEMO) {
            tasksData.unshift({ id: Date.now(), title, priority, status: 'To Do', date, done: false });
            localStorage.setItem('taskflow_demo_tasks', JSON.stringify(tasksData));
        } else {
            const data = await apiRequest('create', { title, priority, date });
            tasksData.unshift(data.task);
        }
        refreshTaskViews();
        return true;
    } catch (err) {
        showTaskError(err);
        return false;
    }
}


let currentTodoFilter = 'all';

function setTodoFilter(filterType, btn) {
    currentTodoFilter = filterType;
    document.querySelectorAll('.filter-chip').forEach(chip => chip.classList.remove('active'));
    if (btn) btn.classList.add('active');
    renderTodoList();
    saveUiState();
}

function renderTodoList() {
    const list = document.getElementById('todoListContainer');
    if (!list) return;

    const filteredTasks = tasksData.filter(task => {
        if (currentTodoFilter === 'active') return !task.done;
        if (currentTodoFilter === 'done') return task.done;
        return true;
    });

    list.innerHTML = '';
    if (filteredTasks.length === 0) {
        list.innerHTML = '<li class="stat-label">В этой категории задач нет</li>';
        updateDashboardStats();
        return;
    }

    filteredTasks.forEach(task => {
        const li = document.createElement('li');
        li.className = 'todo-item';
        li.innerHTML = `
            <div class="todo-left">
                <input type="checkbox" ${task.done ? 'checked' : ''} onchange="toggleTask(${task.id})">
                <span class="todo-text ${task.done ? 'done' : ''}">${escapeHtml(task.title)}</span>
            </div>
            <div class="todo-right">
                <span class="todo-tag ${task.priority}">${task.priority}</span>
                <button type="button" class="btn-del-task" onclick="deleteTask(${task.id})">&times;</button>
            </div>
        `;
        list.appendChild(li);
    });

    updateDashboardStats();
}

async function toggleTask(id) {
    const task = tasksData.find(t => t.id === id);
    if (!task) return;
    try {
        if (IS_DEMO) {
            task.done = !task.done;
            task.status = task.done ? 'Done' : 'In Progress';
            localStorage.setItem('taskflow_demo_tasks', JSON.stringify(tasksData));
        } else {
            const data = await apiRequest('toggle', { id });
            Object.assign(task, data.task);
        }
    } catch (err) {
        showTaskError(err);
    }
    refreshTaskViews();
}

async function deleteTask(id) {
    try {
        if (!IS_DEMO) await apiRequest('delete', { id });
        tasksData = tasksData.filter(t => t.id !== id);
        if (IS_DEMO) localStorage.setItem('taskflow_demo_tasks', JSON.stringify(tasksData));
    } catch (err) {
        showTaskError(err);
    }
    refreshTaskViews();
}

async function addTodoTask(event) {
    event.preventDefault();
    const titleInput = document.getElementById('newTodoTitle');
    const prioritySelect = document.getElementById('newTodoPriority');
    const title = titleInput.value.trim();
    if (!title) return;

    const ok = await createTask(title, prioritySelect.value, localDateStr());
    if (ok) { titleInput.value = ''; clearDraft('tf_draft_todo'); }
}

function updateDashboardStats() {
    const total = tasksData.length;
    const done = tasksData.filter(t => t.done).length;
    const progress = total > 0 ? Math.round((done / total) * 100) : 0;

    const doneEl = document.getElementById('dashDoneCount');
    const progEl = document.getElementById('dashAvgProgress');
    const countEl = document.getElementById('todoCounter');
    const sideText = document.getElementById('sidebarProgressText');
    const sideBar = document.getElementById('sidebarProgressBar');
    const dashBar = document.getElementById('dashDoneBar');

    if (doneEl) doneEl.textContent = `${done} / ${total}`;
    if (progEl) progEl.textContent = `${progress}%`;
    if (countEl) countEl.textContent = `${total} задач`;
    if (sideText) sideText.textContent = `${progress}%`;
    if (sideBar) sideBar.style.width = `${progress}%`;
    if (dashBar) dashBar.style.width = `${progress}%`;
}
let currentCalDate = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
let selectedDateStr = localDateStr();

const monthNames = new Array(
    'Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь',
    'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'
);

function renderCalendar() {
    const grid = document.getElementById('calendarDaysGrid');
    const header = document.getElementById('calendarMonthYear');
    if (!grid || !header) return;

    const year = currentCalDate.getFullYear();
    const month = currentCalDate.getMonth();
    header.textContent = `${monthNames.at(month)} ${year}`;
    grid.innerHTML = '';

    const firstDayIndex = (new Date(year, month, 1).getDay() + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    for (let i = 0; i < firstDayIndex; i++) {
        const empty = document.createElement('div');
        empty.className = 'cal-day empty';
        grid.appendChild(empty);
    }

    for (let day = 1; day <= daysInMonth; day++) {
        const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        const hasTasks = tasksData.some(t => t.date === dateStr);
        const isToday = dateStr === localDateStr();

        const cell = document.createElement('div');
        cell.className = `cal-day ${dateStr === selectedDateStr ? 'selected' : ''} ${isToday ? 'today' : ''}`;
        cell.innerHTML = `<span>${day}</span>${hasTasks ? '<span class="cal-dot"></span>' : ''}`;
        cell.onclick = () => selectCalendarDay(dateStr);
        grid.appendChild(cell);
    }

    renderDayTasks();
}

function changeMonth(step) {
    currentCalDate.setMonth(currentCalDate.getMonth() + step);
    renderCalendar();
    saveUiState();
}

function goToToday() {
    const now = new Date();
    currentCalDate = new Date(now.getFullYear(), now.getMonth(), 1);
    selectedDateStr = localDateStr(now);
    renderCalendar();
    saveUiState();
}

function selectCalendarDay(dateStr) {
    selectedDateStr = dateStr;
    renderCalendar();
    saveUiState();
}

function renderDayTasks() {
    const titleEl = document.getElementById('selectedDateTitle');
    const listEl = document.getElementById('dayTasksList');
    if (!titleEl || !listEl) return;

    titleEl.textContent = `Дата: ${selectedDateStr}`;
    const dayTasks = tasksData.filter(t => t.date === selectedDateStr);
    listEl.innerHTML = '';

    if (dayTasks.length === 0) {
        listEl.innerHTML = '<li class="stat-label">На этот день задач пока нет</li>';
        return;
    }

    dayTasks.forEach(task => {
        const li = document.createElement('li');
        li.className = 'todo-item';
        li.innerHTML = `
            <div class="todo-left">
                <input type="checkbox" ${task.done ? 'checked' : ''} onchange="toggleTask(${task.id})">
                <span class="todo-text ${task.done ? 'done' : ''}">${escapeHtml(task.title)}</span>
            </div>
            <div class="todo-right">
                <span class="todo-tag ${task.priority}">${task.priority}</span>
                <button type="button" class="btn-del-task" onclick="deleteTask(${task.id})">&times;</button>
            </div>
        `;
        listEl.appendChild(li);
    });
}

async function addCalendarEvent(event) {
    event.preventDefault();
    const input = document.getElementById('calEventTitle');
    const prioSelect = document.getElementById('calEventPriority');
    const title = input.value.trim();
    if (!title) return;

    const ok = await createTask(title, prioSelect ? prioSelect.value : 'Medium', selectedDateStr);
    if (ok) { input.value = ''; clearDraft('tf_draft_cal'); }
}

const FOCUS_DURATION_MS = 25 * 60 * 1000;
let focusRemainingMs = FOCUS_DURATION_MS;
let focusEndAt = null;
let focusInterval = null;
let focusRunning = false;

function timerSnapshot() {
    const remaining = focusRunning && focusEndAt ? Math.max(0, focusEndAt - Date.now()) : focusRemainingMs;
    return { remainingMs: remaining, running: focusRunning && remaining > 0, endAt: focusEndAt || 0 };
}
async function persistFocusTimer() {
    try { await saveSetting('focus_timer', timerSnapshot()); }
    catch (err) { console.error('TaskFlow timer save failed:', err); }
}
function updateFocusDisplay() {
    const display = document.getElementById('focusTimerDisplay');
    if (!display) return;
    const remaining = focusRunning && focusEndAt ? Math.max(0, focusEndAt - Date.now()) : focusRemainingMs;
    const seconds = Math.ceil(remaining / 1000);
    display.textContent = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
    const btn = document.getElementById('focusStartBtn');
    if (btn) { btn.textContent = focusRunning ? 'Пауза' : 'Старт'; btn.classList.toggle('running', focusRunning); }
}
function stopFocusInterval() {
    if (focusInterval) clearInterval(focusInterval);
    focusInterval = null;
}
function startFocusInterval() {
    stopFocusInterval();
    focusInterval = setInterval(() => {
        updateFocusDisplay();
        if (focusEndAt && Date.now() >= focusEndAt) {
            stopFocusInterval(); focusRunning = false; focusRemainingMs = 0; focusEndAt = null;
            updateFocusDisplay(); persistFocusTimer();
            alert('Время фокусировки (25 минут) завершено!');
        }
    }, 250);
}
async function loadFocusTimer(saved) {
    if (saved && typeof saved === 'object' && Number.isFinite(Number(saved.remainingMs))) {
        focusRemainingMs = Math.max(0, Math.min(FOCUS_DURATION_MS, Number(saved.remainingMs)));
        focusRunning = saved.running === true && Number(saved.endAt) > 0;
        focusEndAt = focusRunning ? Number(saved.endAt) : null;
        if (focusRunning && focusEndAt <= Date.now()) {
            focusRunning = false; focusRemainingMs = 0; focusEndAt = null;
            persistFocusTimer(); // таймер дошёл до нуля, пока страница была закрыта
        } else if (focusRunning) {
            focusRemainingMs = Math.max(0, focusEndAt - Date.now()); startFocusInterval();
        }
    }
    updateFocusDisplay();
}
function toggleFocusTimer() {
    if (focusRunning) {
        focusRemainingMs = Math.max(0, focusEndAt - Date.now());
        focusRunning = false; focusEndAt = null; stopFocusInterval();
    } else {
        if (focusRemainingMs <= 0) focusRemainingMs = FOCUS_DURATION_MS;
        focusRunning = true; focusEndAt = Date.now() + focusRemainingMs; startFocusInterval();
    }
    updateFocusDisplay(); persistFocusTimer();
}
function resetFocusTimer() {
    stopFocusInterval(); focusRunning = false; focusRemainingMs = FOCUS_DURATION_MS; focusEndAt = null;
    updateFocusDisplay(); persistFocusTimer();
}
let visitsRangeMode = 'week';

function switchVisitsRange(mode, btn) {
    visitsRangeMode = mode;
    document.querySelectorAll('.chart-toggle').forEach(b => b.classList.remove('active'));
    if (btn) btn.classList.add('active');
    renderVisitsSvg();
    saveUiState();
}

function showChartTip(event, text) {
    const tip = document.getElementById('chartTooltip');
    if (!tip) return;
    tip.textContent = text;
    tip.style.left = event.clientX + 'px';
    tip.style.top = event.clientY + 'px';
    tip.classList.add('visible');
}

function hideChartTip() {
    const tip = document.getElementById('chartTooltip');
    if (tip) tip.classList.remove('visible');
}

function renderAllCharts() {
    renderVisitsSvg();
    renderStatusSvg();
    renderPrioritySvg();
    renderTrendSvg();
}

function renderVisitsSvg() {
    const box = document.getElementById('visitsChartContainer');
    if (!box) return;

    const isWeek = visitsRangeMode === 'week';
    const labels = isWeek ? new Array('Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс') : new Array('Нед 1', 'Нед 2', 'Нед 3', 'Нед 4', 'Нед 5', 'Нед 6', 'Нед 7');
    const values = isWeek ? new Array(1240, 1890, 1520, 2340, 2890, 2110, 3420) : new Array(6400, 8100, 7900, 10200, 11800, 13400, 14820);
    const coordsY = isWeek ? new Array(140, 105, 120, 75, 55, 85, 30) : new Array(145, 125, 130, 95, 70, 48, 25);
    const coordsX = new Array(40, 110, 180, 250, 320, 390, 460);

    let polyPts = '';
    let circlesHtml = '';
    let labelsHtml = '';

    for (let i = 0; i < coordsX.length; i++) {
        const x = coordsX.at(i);
        const y = coordsY.at(i);
        polyPts += `${x},${y} `;
        circlesHtml += `<circle class="svg-point" cx="${x}" cy="${y}" r="4.5" fill="#FFFFFF" onmousemove="showChartTip(event, '${labels.at(i)}: ${values.at(i)} визитов')" onmouseleave="hideChartTip()"/>`;
        labelsHtml += `<text x="${x - 10}" y="185" fill="#8E92A4" font-size="11">${labels.at(i)}</text>`;
    }

    box.innerHTML = `
        <svg viewBox="0 0 500 200" width="100%" height="100%">
            <defs><linearGradient id="visitGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.32"/><stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/></linearGradient></defs>
            <line x1="30" y1="40" x2="480" y2="40" stroke="rgba(255,255,255,0.06)"/>
            <line x1="30" y1="95" x2="480" y2="95" stroke="rgba(255,255,255,0.06)"/>
            <line x1="30" y1="150" x2="480" y2="150" stroke="rgba(255,255,255,0.06)"/>
            <polygon points="${polyPts} 460,165 40,165" fill="url(#visitGrad)"/>
            <polyline fill="none" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" points="${polyPts}"/>
            ${circlesHtml}${labelsHtml}
        </svg>
    `;
}

function renderStatusSvg() {
    const box = document.getElementById('statusChartContainer');
    if (!box) return;
    const total = tasksData.length || 1;
    const done = tasksData.filter(t => t.status === 'Done').length;
    const prog = tasksData.filter(t => t.status === 'In Progress').length;
    const rev = tasksData.filter(t => t.status === 'Review').length;
    const todo = tasksData.filter(t => t.status === 'To Do').length;

    const c = 2 * Math.PI * 62;
    const dLen = (done / total) * c;
    const pLen = (prog / total) * c;
    const rLen = (rev / total) * c;
    const tLen = (todo / total) * c;

    box.innerHTML = `
        <svg viewBox="0 0 320 200" width="100%" height="100%">
            <g transform="translate(100,100) rotate(-90)">
                <circle r="62" cx="0" cy="0" fill="none" stroke="#1B1D24" stroke-width="18"/>
                <circle class="svg-bar" r="62" cx="0" cy="0" fill="none" stroke="#FFFFFF" stroke-width="18" stroke-dasharray="${dLen} ${c}" onmousemove="showChartTip(event, 'Done: ${done} задач')" onmouseleave="hideChartTip()"/>
                <circle class="svg-bar" r="62" cx="0" cy="0" fill="none" stroke="#3B82F6" stroke-width="18" stroke-dasharray="${pLen} ${c}" stroke-dashoffset="${-dLen}" onmousemove="showChartTip(event, 'In Progress: ${prog} задач')" onmouseleave="hideChartTip()"/>
                <circle class="svg-bar" r="62" cx="0" cy="0" fill="none" stroke="#8B5CF6" stroke-width="18" stroke-dasharray="${rLen} ${c}" stroke-dashoffset="${-(dLen + pLen)}" onmousemove="showChartTip(event, 'Review: ${rev} задач')" onmouseleave="hideChartTip()"/>
                <circle class="svg-bar" r="62" cx="0" cy="0" fill="none" stroke="#4B5563" stroke-width="18" stroke-dasharray="${tLen} ${c}" stroke-dashoffset="${-(dLen + pLen + rLen)}" onmousemove="showChartTip(event, 'To Do: ${todo} задач')" onmouseleave="hideChartTip()"/>
            </g>
            <text x="100" y="96" text-anchor="middle" fill="#FFFFFF" font-size="22" font-weight="700">${total}</text>
            <text x="100" y="114" text-anchor="middle" fill="#8E92A4" font-size="11">задач</text>
            <text x="195" y="65" fill="#FFFFFF" font-size="12">Done: ${done}</text>
            <text x="195" y="90" fill="#60A5FA" font-size="12">In Progress: ${prog}</text>
            <text x="195" y="115" fill="#A78BFA" font-size="12">Review: ${rev}</text>
            <text x="195" y="140" fill="#9CA3AF" font-size="12">To Do: ${todo}</text>
        </svg>
    `;
}

function renderPrioritySvg() {
    const box = document.getElementById('priorityChartContainer');
    if (!box) return;
    const low = tasksData.filter(t => t.priority === 'Low').length;
    const med = tasksData.filter(t => t.priority === 'Medium').length;
    const high = tasksData.filter(t => t.priority === 'High').length;
    const crit = tasksData.filter(t => t.priority === 'Critical').length;
    const maxVal = Math.max(low, med, high, crit, 1);

    const h1 = (low / maxVal) * 110 + 12;
    const h2 = (med / maxVal) * 110 + 12;
    const h3 = (high / maxVal) * 110 + 12;
    const h4 = (crit / maxVal) * 110 + 12;

    box.innerHTML = `
        <svg viewBox="0 0 360 200" width="100%" height="100%">
            <rect class="svg-bar" x="45" y="${155 - h1}" width="44" height="${h1}" rx="6" fill="#4B5563" onmousemove="showChartTip(event, 'Low: ${low} задач')" onmouseleave="hideChartTip()"/>
            <text x="67" y="${147 - h1}" text-anchor="middle" fill="#FFFFFF" font-size="12">${low}</text>
            <text x="67" y="178" text-anchor="middle" fill="#8E92A4" font-size="11">Low</text>
            <rect class="svg-bar" x="120" y="${155 - h2}" width="44" height="${h2}" rx="6" fill="#3B82F6" onmousemove="showChartTip(event, 'Medium: ${med} задач')" onmouseleave="hideChartTip()"/>
            <text x="142" y="${147 - h2}" text-anchor="middle" fill="#FFFFFF" font-size="12">${med}</text>
            <text x="142" y="178" text-anchor="middle" fill="#8E92A4" font-size="11">Medium</text>
            <rect class="svg-bar" x="195" y="${155 - h3}" width="44" height="${h3}" rx="6" fill="#8B5CF6" onmousemove="showChartTip(event, 'High: ${high} задач')" onmouseleave="hideChartTip()"/>
            <text x="217" y="${147 - h3}" text-anchor="middle" fill="#FFFFFF" font-size="12">${high}</text>
            <text x="217" y="178" text-anchor="middle" fill="#8E92A4" font-size="11">High</text>
            <rect class="svg-bar" x="270" y="${155 - h4}" width="44" height="${h4}" rx="6" fill="#FFFFFF" onmousemove="showChartTip(event, 'Critical: ${crit} задач')" onmouseleave="hideChartTip()"/>
            <text x="292" y="${147 - h4}" text-anchor="middle" fill="#FFFFFF" font-size="12">${crit}</text>
            <text x="292" y="178" text-anchor="middle" fill="#8E92A4" font-size="11">Critical</text>
        </svg>
    `;
}

function renderTrendSvg() {
    const box = document.getElementById('trendChartContainer');
    if (!box) return;
    const months = new Array('Июл', 'Авг', 'Сен', 'Окт', 'Ноя', 'Дек');
    const xs = new Array(60, 175, 290, 405, 520, 635);
    const y2026 = new Array(145, 120, 95, 80, 55, 30);
    const y2025 = new Array(155, 140, 130, 115, 100, 85);
    const v2026 = new Array(45, 62, 84, 98, 124, 156);
    const v2025 = new Array(30, 38, 44, 52, 61, 74);

    let pts26 = '', pts25 = '', dotsHtml = '', labelsHtml = '';
    for (let i = 0; i < xs.length; i++) {
        const x = xs.at(i);
        pts26 += `${x},${y2026.at(i)} `;
        pts25 += `${x},${y2025.at(i)} `;
        dotsHtml += `<circle class="svg-point" cx="${x}" cy="${y2026.at(i)}" r="4.5" fill="#FFFFFF" onmousemove="showChartTip(event, '${months.at(i)} 2026: ${v2026.at(i)} задач')" onmouseleave="hideChartTip()"/>`;
        dotsHtml += `<circle class="svg-point" cx="${x}" cy="${y2025.at(i)}" r="4" fill="#3B82F6" onmousemove="showChartTip(event, '${months.at(i)} 2025: ${v2025.at(i)} задач')" onmouseleave="hideChartTip()"/>`;
        labelsHtml += `<text x="${x - 12}" y="195" fill="#8E92A4" font-size="12">${months.at(i)}</text>`;
    }

    box.innerHTML = `
        <svg viewBox="0 0 700 220" width="100%" height="100%">
            <line x1="40" y1="40" x2="660" y2="40" stroke="rgba(255,255,255,0.06)"/>
            <line x1="40" y1="100" x2="660" y2="100" stroke="rgba(255,255,255,0.06)"/>
            <line x1="40" y1="160" x2="660" y2="160" stroke="rgba(255,255,255,0.06)"/>
            <polyline fill="none" stroke="#3B82F6" stroke-width="2.5" stroke-dasharray="5,5" points="${pts25}"/>
            <polyline fill="none" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round" points="${pts26}"/>
            ${dotsHtml}${labelsHtml}
            <text x="520" y="22" fill="#FFFFFF" font-size="12">— 2026 (Текущий год)</text>
            <text x="350" y="22" fill="#60A5FA" font-size="12">--- 2025 (Прошлый год)</text>
        </svg>
    `;
}

document.addEventListener('DOMContentLoaded', async () => {
    if (!document.getElementById('todoListContainer')) return; // это не страница дашборда
    if (IS_DEMO) {
        try {
            const saved = JSON.parse(localStorage.getItem('taskflow_demo_tasks') || 'null');
            tasksData = Array.isArray(saved) ? saved : DEMO_TASKS.map(t => ({ ...t }));
        } catch (_) {
            tasksData = DEMO_TASKS.map(t => ({ ...t }));
        }
    } else if (INITIAL_DATA && Array.isArray(INITIAL_DATA.tasks)) {
        tasksData = INITIAL_DATA.tasks;
    } else {
        try {
            const data = await apiRequest('list');
            tasksData = data.tasks;
        } catch (err) {
            const list = document.getElementById('todoListContainer');
            if (list) list.innerHTML = '<li class="stat-label">Не удалось загрузить задачи: ' + escapeHtml(err.message) + '</li>';
            return;
        }
    }
    refreshTaskViews();
});
// =========================================
// Персональные данные сохраняются на сервере отдельно для каждого пользователя.
// В демо-режиме используется localStorage только текущего браузера.
let noteSaveTimeout = null;
function saveQuickNote() {
    const area = document.getElementById('quickNotesArea');
    const status = document.getElementById('notesSavedStatus');
    if (!area) return;
    if (status) status.textContent = 'Сохранение…';
    clearTimeout(noteSaveTimeout);
    noteSaveTimeout = setTimeout(async () => {
        noteSaveTimeout = null;
        try {
            await saveSetting('quick_notes', area.value);
            if (status) status.textContent = 'Сохранено';
        } catch (err) {
            if (status) status.textContent = 'Ошибка сохранения';
            console.error('TaskFlow note save failed:', err);
        }
    }, 500);
}
async function loadPersonalSettings() {
    const area = document.getElementById('quickNotesArea');
    try {
        let settings;
        if (IS_DEMO) {
            settings = {};
            try { settings.quick_notes = JSON.parse(localStorage.getItem('taskflow_quick_notes') || '""'); } catch (_) {}
            try { settings.focus_timer = JSON.parse(localStorage.getItem('taskflow_focus_timer') || 'null'); } catch (_) {}
            try { settings.ui_state = JSON.parse(localStorage.getItem('taskflow_ui_state') || 'null'); } catch (_) {}
        } else if (INITIAL_DATA && INITIAL_DATA.settings && typeof INITIAL_DATA.settings === 'object') {
            settings = INITIAL_DATA.settings;
        } else {
            const response = await settingsRequest('GET');
            settings = response.settings || {};
        }
        if (area && typeof settings.quick_notes === 'string') area.value = settings.quick_notes;
        const status = document.getElementById('notesSavedStatus');
        if (status) status.textContent = 'Сохранено';
        await loadFocusTimer(settings.focus_timer);
        applyUiState(settings.ui_state);
    } catch (err) {
        console.error('TaskFlow settings load failed:', err);
        if (area) area.placeholder = 'Не удалось загрузить заметки. Проверьте подключение.';
        updateFocusDisplay();
    }
}
function renderUpcomingTasks() {
    const box = document.getElementById('upcomingTasksList');
    if (!box) return;
    const upcoming = tasksData.filter(t => !t.done);
    box.innerHTML = '';
    if (upcoming.length === 0) {
        box.innerHTML = '<li class="stat-label">Все задачи выполнены!</li>'; return;
    }
    upcoming.forEach(task => {
        const li = document.createElement('li');
        li.className = 'todo-item';
        li.innerHTML = `<span class="todo-text">${escapeHtml(task.title)}</span><span class="todo-tag ${task.priority}">${task.date}</span>`;
        box.appendChild(li);
    });
}
document.addEventListener('DOMContentLoaded', () => {
    if (!document.getElementById('todoListContainer')) { clearAllDrafts(); return; } // не страница дашборда
    bindDrafts();
    loadPersonalSettings();
    updateFocusDisplay();
});

// ---------------------------------------------------------
// Состояние интерфейса: вкладка, фильтр задач, месяц и день в календаре, период графика.
// Хранится на сервере (user_settings, ключ ui_state), поэтому после F5 всё остаётся как было.
// ---------------------------------------------------------
const TAB_IDS = ['tab-dashboard', 'tab-calendar', 'tab-charts'];
const TODO_FILTERS = ['all', 'active', 'done'];
const VISITS_MODES = ['week', 'month'];
let uiRestoring = false;
let uiSaveTimeout = null;

function currentUiState() {
    const m = currentCalDate;
    return {
        tab: activeTabId,
        filter: currentTodoFilter,
        visits: visitsRangeMode,
        calMonth: `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}`,
        calDate: selectedDateStr
    };
}

function saveUiState() {
    if (uiRestoring || !document.getElementById('todoListContainer')) return;
    clearTimeout(uiSaveTimeout);
    uiSaveTimeout = setTimeout(() => {
        uiSaveTimeout = null;
        saveSetting('ui_state', currentUiState()).catch(err => console.error('TaskFlow UI state save failed:', err));
    }, 400);
}

function applyUiState(state) {
    if (!state || typeof state !== 'object') return;
    uiRestoring = true; // пока восстанавливаем, ничего повторно не сохраняем
    try {
        if (TAB_IDS.includes(state.tab)) {
            switchTab(state.tab, document.querySelectorAll('.nav-item')[TAB_IDS.indexOf(state.tab)]);
        }
        if (TODO_FILTERS.includes(state.filter)) {
            setTodoFilter(state.filter, document.querySelectorAll('.filter-chip')[TODO_FILTERS.indexOf(state.filter)]);
        }
        if (VISITS_MODES.includes(state.visits)) {
            switchVisitsRange(state.visits, document.querySelectorAll('.chart-toggle')[VISITS_MODES.indexOf(state.visits)]);
        }
        const mm = /^(\d{4})-(\d{2})$/.exec(state.calMonth || '');
        if (mm && Number(mm[2]) >= 1 && Number(mm[2]) <= 12) {
            currentCalDate = new Date(Number(mm[1]), Number(mm[2]) - 1, 1);
        }
        if (/^\d{4}-\d{2}-\d{2}$/.test(state.calDate || '')) selectedDateStr = state.calDate;
        renderCalendar();
    } finally {
        uiRestoring = false;
    }
}

// ---------------------------------------------------------
// Не терять последние секунды работы: если страницу обновили или закрыли,
// пока сохранение ещё ждало своей очереди, отправляем его прямо при уходе со страницы.
// ---------------------------------------------------------
function keepaliveSave(key, value) {
    if (IS_DEMO) {
        try { localStorage.setItem('taskflow_' + key, JSON.stringify(value)); } catch (_) {}
        return;
    }
    try {
        fetch(SETTINGS_URL, {
            method: 'POST',
            credentials: 'same-origin',
            keepalive: true,
            headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': document.body.dataset.csrf || '' },
            body: JSON.stringify({ key, value })
        });
    } catch (_) { /* уходим со страницы, ответ уже не важен */ }
}

function flushPendingSaves() {
    if (uiSaveTimeout) {
        clearTimeout(uiSaveTimeout);
        uiSaveTimeout = null;
        keepaliveSave('ui_state', currentUiState());
    }
    if (noteSaveTimeout) {
        clearTimeout(noteSaveTimeout);
        noteSaveTimeout = null;
        const area = document.getElementById('quickNotesArea');
        if (area) keepaliveSave('quick_notes', area.value);
    }
}
window.addEventListener('pagehide', flushPendingSaves);
document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushPendingSaves();
});

// ---------------------------------------------------------
// Черновики: текст, который уже набран, но ещё не отправлен, не пропадает при F5
// (живёт в рамках вкладки браузера и стирается после отправки).
// ---------------------------------------------------------
const DRAFT_FIELDS = [
    ['newTodoTitle', 'tf_draft_todo'],
    ['newTodoPriority', 'tf_draft_todo_prio'],
    ['calEventTitle', 'tf_draft_cal'],
    ['calEventPriority', 'tf_draft_cal_prio']
];

function clearDraft(key) {
    try { sessionStorage.removeItem(key); } catch (_) {}
}

function clearAllDrafts() {
    DRAFT_FIELDS.forEach(([, key]) => clearDraft(key));
}

function bindDrafts() {
    DRAFT_FIELDS.forEach(([id, key]) => {
        const el = document.getElementById(id);
        if (!el) return;
        try {
            const saved = sessionStorage.getItem(key);
            const isSelect = el.options && el.options.length;
            if (saved !== null && (!isSelect || Array.from(el.options).some(o => o.value === saved))) el.value = saved;
        } catch (_) {}
        const save = () => { try { sessionStorage.setItem(key, el.value); } catch (_) {} };
        el.addEventListener('input', save);
        el.addEventListener('change', save);
    });
}
