
/* =================================
   VIRAL TOP 40 — MAIN SCRIPT
================================= */

// Хранилище
const TRACKS_STORAGE_KEY = 'viral_top_40_tracks_v1';
const DRAFT_TRACKS_KEY = 'viral_top_40_draft_tracks_v1';
const DRAFT_URLS_KEY = 'viral_top_40_draft_urls_v1';

// Элементы страницы
const importScreen = document.getElementById('importScreen');
const chartScreen = document.getElementById('chartScreen');

const tracksInput = document.getElementById('tracksInput');
const urlsInput = document.getElementById('urlsInput');

const trackCounter = document.getElementById('trackCounter');
const loadChartBtn = document.getElementById('loadChartBtn');
const editChartBtn = document.getElementById('editChartBtn');
const resetChartBtn = document.getElementById('resetChartBtn');

const trackList = document.getElementById('trackList');
const chartCount = document.getElementById('chartCount');
const message = document.getElementById('message');

// Текущий загруженный чарт
let chartTracks = [];


// ================================
// СОХРАНЕНИЕ И ЗАГРУЗКА ЧЕРНОВИКА
// ================================

function saveDraft() {
    try {
        localStorage.setItem(DRAFT_TRACKS_KEY, tracksInput.value);
        localStorage.setItem(DRAFT_URLS_KEY, urlsInput.value);
    } catch (error) {
        console.error('Draft saving error:', error);
    }
}

function loadDraft() {
    tracksInput.value = localStorage.getItem(DRAFT_TRACKS_KEY) || '';
    urlsInput.value = localStorage.getItem(DRAFT_URLS_KEY) || '';

    updateTrackCounter();
}


// ================================
// СЧЁТЧИК ПЕСЕН
// ================================

function updateTrackCounter() {
    const tracks = tracksInput.value
        .split(/\r?\n/)
        .map(line => line.trim())
        .filter(line => line.length > 0);

    trackCounter.textContent = `${tracks.length} TRACKS`;
}


// ================================
// СООБЩЕНИЯ
// ================================

function showMessage(text, type = '') {
    message.textContent = text;
    message.className = `message ${type}`;
}


// ================================
// ПРОВЕРКА ССЫЛОК
// ================================

function isValidUrl(value) {
    try {
        const url = new URL(value);

        return (
            url.protocol === 'http:' ||
            url.protocol === 'https:'
        );
    } catch {
        return false;
    }
}


// ================================
// РАЗБОР НАЗВАНИЯ И АРТИСТОВ
// ================================

function parseTrackLine(line, lineNumber) {
    // Ищем последнее тире
    const separatorIndex = line.lastIndexOf('–');

    if (separatorIndex === -1) {
        throw new Error(
            `Строка ${lineNumber}: отсутствует тире между артистом и песней.`
        );
    }

    // Всё до тире — артисты
    const artistsText = line.slice(0, separatorIndex).trim();

    // Всё после тире — название песни
    const title = line.slice(separatorIndex + 1).trim();

    if (!artistsText || !title) {
        throw new Error(
            `Строка ${lineNumber}: не указан артист или название песни.`
        );
    }

    // Разделяем нескольких артистов по запятой
    const artists = artistsText
        .split(',')
        .map(artist => artist.trim())
        .filter(Boolean);

    if (artists.length === 0) {
        throw new Error(
            `Строка ${lineNumber}: не удалось определить артиста.`
        );
    }

    return {
        artists: artists,
        title: title
    };
}


// ================================
// СОЗДАНИЕ СПИСКА ПЕСЕН
// ================================

function prepareTracks() {
    const rawTracks = tracksInput.value
        .split(/\r?\n/)
        .map(line => line.trim())
        .filter(line => line.length > 0);

    const rawUrls = urlsInput.value.split(/\r?\n/);

    if (rawTracks.length === 0) {
        throw new Error('Вставь хотя бы одну песню.');
    }

    // Проверяем, нет ли лишних ссылок
    const extraUrls = rawUrls
        .slice(rawTracks.length)
        .filter(url => url.trim().length > 0);

    if (extraUrls.length > 0) {
        throw new Error('Ссылок больше, чем песен. Проверь списки.');
    }

    const tracks = rawTracks.map((line, index) => {
        const parsed = parseTrackLine(line, index + 1);

        const url = (rawUrls[index] || '').trim();

        if (url && !isValidUrl(url)) {
            throw new Error(
                `Некорректная ссылка в строке ${index + 1}.`
            );
        }

        return {
            id: index + 1,
            artists: parsed.artists,
            title: parsed.title,
            url: url,
            position: index + 1,
            change: null,
            weeks: null
        };
    });

    return tracks;
}


// ================================
// СОХРАНЕНИЕ ЧАРТА
// ================================

function saveChart(tracks) {
    localStorage.setItem(
        TRACKS_STORAGE_KEY,
        JSON.stringify(tracks)
    );
}

function loadSavedChart() {
    try {
        const saved = localStorage.getItem(TRACKS_STORAGE_KEY);

        if (!saved) {
            return [];
        }

        const parsed = JSON.parse(saved);

        return Array.isArray(parsed) ? parsed : [];

    } catch (error) {
        console.error('Chart loading error:', error);
        return [];
    }
}


// ================================
// СОЗДАНИЕ СТРОКИ ТАБЛИЦЫ
// ================================

function createTrackRow(track) {
    const row = document.createElement('div');
    row.className = 'track-row';

    // Позиция
    const position = document.createElement('span');
    position.className = 'position';
    position.textContent = String(track.position).padStart(2, '0');

    // Информация о песне
    const info = document.createElement('div');
    info.className = 'track-info';

    // Заглушка обложки
    const cover = document.createElement('div');
    cover.className = 'cover-placeholder';
    cover.textContent = String(track.position).padStart(2, '0');

    const description = document.createElement('div');
    description.className = 'track-description';

    // Название песни
    const title = document.createElement('div');
    title.className = 'track-title';

    if (track.url) {
        const link = document.createElement('a');
        link.href = track.url;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.textContent = track.title;

        title.appendChild(link);
    } else {
        title.textContent = track.title;
    }

    // Артисты
    const artist = document.createElement('div');
    artist.className = 'artist-name';
    artist.textContent = (track.artists || []).join(', ');

    description.append(title, artist);
    info.append(cover, description);

    // Изменение позиции
    const change = document.createElement('span');
    change.className = 'movement';
    change.textContent = '—';

    // Количество недель
    const weeks = document.createElement('span');
    weeks.className = 'weeks';
    weeks.textContent = '—';

    row.append(position, info, change, weeks);

    return row;
}


// ================================
// ОТОБРАЖЕНИЕ ТАБЛИЦЫ
// ================================

function renderChart() {
    trackList.replaceChildren();

    chartTracks.forEach(track => {
        trackList.appendChild(createTrackRow(track));
    });

    chartCount.textContent = `${chartTracks.length} TRACKS`;
}


// ================================
// ПЕРЕКЛЮЧЕНИЕ ЭКРАНОВ
// ================================

function showChartScreen() {
    importScreen.hidden = true;
    chartScreen.hidden = false;
}

function showImportScreen() {
    chartScreen.hidden = true;
    importScreen.hidden = false;
}


// ================================
// ЗАГРУЗКА ЧАРТА
// ================================

function loadChart() {
    try {
        const tracks = prepareTracks();

        saveChart(tracks);
        chartTracks = tracks;

        showMessage('');
        renderChart();
        showChartScreen();

    } catch (error) {
        showMessage(error.message, 'error');
    }
}


// ================================
// РЕДАКТИРОВАНИЕ
// ================================

function editChart() {
    showImportScreen();
}


// ================================
// ПОЛНЫЙ СБРОС
// ================================

function resetChart() {
    const confirmed = confirm(
        'Удалить загруженный чарт и очищенные поля ввода?'
    );

    if (!confirmed) {
        return;
    }

    localStorage.removeItem(TRACKS_STORAGE_KEY);
    localStorage.removeItem(DRAFT_TRACKS_KEY);
    localStorage.removeItem(DRAFT_URLS_KEY);

    chartTracks = [];

    tracksInput.value = '';
    urlsInput.value = '';

    updateTrackCounter();
    showMessage('');

    showImportScreen();
}


// ================================
// ОБРАБОТЧИКИ СОБЫТИЙ
// ================================

tracksInput.addEventListener('input', () => {
    saveDraft();
    updateTrackCounter();
});

urlsInput.addEventListener('input', saveDraft);

loadChartBtn.addEventListener('click', loadChart);
editChartBtn.addEventListener('click', editChart);
resetChartBtn.addEventListener('click', resetChart);


// ================================
// ЗАПУСК ПРИЛОЖЕНИЯ
// ================================

function initializeApp() {
    loadDraft();

    chartTracks = loadSavedChart();

    if (chartTracks.length > 0) {
        renderChart();
        showChartScreen();
    } else {
        showImportScreen();
    }
}

initializeApp();
