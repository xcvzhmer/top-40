/* =================================
   VIRAL TOP 40 — MAIN SCRIPT
================================= */

// Хранилище
const WEEKLY_CHARTS_KEY = 'viral_top_40_weekly_charts_v1';
const WEEKLY_DRAFTS_KEY = 'viral_top_40_weekly_drafts_v1';
const SELECTED_WEEK_KEY = 'viral_top_40_selected_week_v1';
const LEGACY_TRACKS_KEY = 'viral_top_40_tracks_v1';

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

// Элементы календаря
const weekDate = document.getElementById('weekDate');
const weekYear = document.getElementById('weekYear');
const currentWeekLabel = document.getElementById('currentWeekLabel');
const previousWeekBtn = document.getElementById('previousWeekBtn');
const nextWeekBtn = document.getElementById('nextWeekBtn');

// Текущий чарт
let chartTracks = [];

// Выбранная неделя
let selectedWeek = loadSelectedWeek();


// ================================
// КАЛЕНДАРЬ ISO
// ================================

function getISOWeekStart(date) {
    const result = new Date(
        date.getFullYear(),
        date.getMonth(),
        date.getDate()
    );

    const day = result.getDay();
    const difference = day === 0 ? -6 : 1 - day;

    result.setDate(result.getDate() + difference);
    result.setHours(12, 0, 0, 0);

    return result;
}

function getISOWeekInfo(date) {
    const monday = getISOWeekStart(date);
    const thursday = new Date(monday);

    thursday.setDate(monday.getDate() + 3);

    const year = thursday.getFullYear();

    const januaryFourth = new Date(year, 0, 4);
    const firstMonday = getISOWeekStart(januaryFourth);

    const week = Math.round(
        (monday - firstMonday) / (7 * 24 * 60 * 60 * 1000)
    ) + 1;

    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);

    return {
        monday,
        sunday,
        year,
        week
    };
}

function getWeekKey(date) {
    const monday = getISOWeekStart(date);

    const year = monday.getFullYear();
    const month = String(monday.getMonth() + 1).padStart(2, '0');
    const day = String(monday.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
}

function formatWeekDate(date) {
    const months = [
        'JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN',
        'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'
    ];

    return `${date.getDate()} ${months[date.getMonth()]}`;
}

function renderWeekNavigation() {
    const info = getISOWeekInfo(selectedWeek);

    weekDate.textContent =
        `${formatWeekDate(info.monday)} — ${formatWeekDate(info.sunday)}`;

    weekYear.textContent = info.year;

    document.getElementById('currentWeekInput').value =
    String(info.week).padStart(2, '0');
}

function loadSelectedWeek() {
    try {
        const saved = localStorage.getItem(SELECTED_WEEK_KEY);

        if (saved) {
            return getISOWeekStart(new Date(`${saved}T12:00:00`));
        }
    } catch (error) {
        console.error('Selected week loading error:', error);
    }

    return getISOWeekStart(new Date(2026, 11, 7));
}

function saveSelectedWeek() {
    localStorage.setItem(
        SELECTED_WEEK_KEY,
        getWeekKey(selectedWeek)
    );
}

function changeWeek(amount) {
    selectedWeek.setDate(selectedWeek.getDate() + amount * 7);

    saveSelectedWeek();
    renderWeekNavigation();

    chartTracks = loadWeekChart(selectedWeek);
    loadDraft();
    renderChart();

    if (chartTracks.length > 0) {
        showChartScreen();
    } else {
        showImportScreen();
    }
}

// ================================
// ПЕРЕХОД К НЕДЕЛЕ ПО НОМЕРУ
// ================================

// ================================
// ПЕРЕХОД К НЕДЕЛЕ ПО НОМЕРУ И ГОДУ
// ================================

function jumpToWeek(weekNumber, year) {
    const januaryFourth = new Date(year, 0, 4);
    const firstMonday = getISOWeekStart(januaryFourth);

    const lastWeek = getISOWeekInfo(
        new Date(year, 11, 28)
    ).week;

    if (
        !Number.isInteger(weekNumber) ||
        !Number.isInteger(year) ||
        year < 1900 ||
        year > 2100 ||
        weekNumber < 1 ||
        weekNumber > lastWeek
    ) {
        renderWeekNavigation();
        return;
    }

    const targetWeek = new Date(firstMonday);

    targetWeek.setDate(
        firstMonday.getDate() + (weekNumber - 1) * 7
    );

    selectedWeek.setTime(targetWeek.getTime());

    saveSelectedWeek();
    renderWeekNavigation();

    chartTracks = loadWeekChart(selectedWeek);
    loadDraft();
    renderChart();

    if (chartTracks.length > 0) {
        showChartScreen();
    } else {
        showImportScreen();
    }
}

// ================================
// ХРАНИЛИЩЕ НЕДЕЛЬНЫХ ЧАРТОВ
// ================================

function getAllWeeklyCharts() {
    try {
        const saved = localStorage.getItem(WEEKLY_CHARTS_KEY);

        if (!saved) {
            return {};
        }

        const parsed = JSON.parse(saved);

        return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
            ? parsed
            : {};

    } catch (error) {
        console.error('Weekly charts loading error:', error);
        return {};
    }
}

function saveAllWeeklyCharts(charts) {
    localStorage.setItem(
        WEEKLY_CHARTS_KEY,
        JSON.stringify(charts)
    );
}

function saveWeekChart(date, tracks) {
    const charts = getAllWeeklyCharts();
    const weekKey = getWeekKey(date);

    charts[weekKey] = tracks;

    saveAllWeeklyCharts(charts);
}

function loadWeekChart(date) {
    const charts = getAllWeeklyCharts();
    const weekKey = getWeekKey(date);

    return Array.isArray(charts[weekKey])
        ? charts[weekKey]
        : [];
}


// ================================
// ПЕРЕНОС СТАРОГО ЧАРТА
// ================================

function migrateLegacyChart() {
    const charts = getAllWeeklyCharts();

    // Если новое хранилище уже существует, ничего не переносим
    if (Object.keys(charts).length > 0) {
        return;
    }

    try {
        const legacyData = localStorage.getItem(LEGACY_TRACKS_KEY);

        if (!legacyData) {
            return;
        }

        const tracks = JSON.parse(legacyData);

        if (!Array.isArray(tracks) || tracks.length === 0) {
            return;
        }

        // Старый чарт относится к неделе 50 — 7–13 декабря 2026
        charts['2026-12-07'] = tracks;

        saveAllWeeklyCharts(charts);

        console.log('Legacy chart migrated to week 50.');
    } catch (error) {
        console.error('Legacy chart migration error:', error);
    }
}


// ================================
// СОХРАНЕНИЕ И ЗАГРУЗКА ЧЕРНОВИКОВ
// ================================

function getAllWeeklyDrafts() {
    try {
        const saved = localStorage.getItem(WEEKLY_DRAFTS_KEY);

        if (!saved) {
            return {};
        }

        const parsed = JSON.parse(saved);

        return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
            ? parsed
            : {};

    } catch (error) {
        console.error('Weekly drafts loading error:', error);
        return {};
    }
}

function saveDraft() {
    try {
        const drafts = getAllWeeklyDrafts();

        drafts[getWeekKey(selectedWeek)] = {
            tracks: tracksInput.value,
            urls: urlsInput.value
        };

        localStorage.setItem(
            WEEKLY_DRAFTS_KEY,
            JSON.stringify(drafts)
        );

    } catch (error) {
        console.error('Draft saving error:', error);
    }
}

function loadDraft() {
    const drafts = getAllWeeklyDrafts();
    const weekKey = getWeekKey(selectedWeek);
    const savedDraft = drafts[weekKey];

    if (savedDraft) {
        tracksInput.value = savedDraft.tracks || '';
        urlsInput.value = savedDraft.urls || '';

    } else {
        // Перенос старого общего черновика
        const oldTracks = localStorage.getItem(DRAFT_TRACKS_KEY);
        const oldUrls = localStorage.getItem(DRAFT_URLS_KEY);

        if (oldTracks !== null || oldUrls !== null) {
            tracksInput.value = oldTracks || '';
            urlsInput.value = oldUrls || '';

            saveDraft();

            localStorage.removeItem(DRAFT_TRACKS_KEY);
            localStorage.removeItem(DRAFT_URLS_KEY);

        } else {
            // Если черновика нет — заполняем редактор песнями чарта
            tracksInput.value = chartTracks
                .map(track => `${(track.artists || []).join(', ')} – ${track.title}`)
                .join('\n');

            urlsInput.value = chartTracks
                .map(track => track.url || '')
                .join('\n');
        }
    }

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
    const separatorIndex = line.lastIndexOf('–');

    if (separatorIndex === -1) {
        throw new Error(
            `Строка ${lineNumber}: отсутствует тире между артистом и песней.`
        );
    }

    const artistsText = line.slice(0, separatorIndex).trim();
    const title = line.slice(separatorIndex + 1).trim();

    if (!artistsText || !title) {
        throw new Error(
            `Строка ${lineNumber}: не указан артист или название песни.`
        );
    }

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
        artists,
        title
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

    const extraUrls = rawUrls
        .slice(rawTracks.length)
        .filter(url => url.trim().length > 0);

    if (extraUrls.length > 0) {
        throw new Error('Ссылок больше, чем песен. Проверь списки.');
    }

    return rawTracks.map((line, index) => {
        const parsed = parseTrackLine(line, index + 1);
        const url = (rawUrls[index] || '').trim();

        if (url && !isValidUrl(url)) {
            throw new Error(
                `Некорректная ссылка в строке ${index + 1}.`
            );
        }

        return {
    id: index + 1,
    songId: getOrCreateSong(parsed.artists, parsed.title).id,
    artists: parsed.artists,
    title: parsed.title,
    url,
    position: index + 1,
    change: null,
    weeks: null
};
    });
}

// ================================
// SPOTIFY / SOUNDCLOUD BUTTONS
// ================================

function getPlatformName(url) {
    if (url.includes('soundcloud.com')) return 'SoundCloud';
    if (url.includes('spotify.com')) return 'Spotify';
    return 'Unknown';
}

function createSpotifyButton(url, trackName = '') {
    const button = document.createElement('button');

    button.type = 'button';
    button.className = 'spotify-btn';
    button.tabIndex = -1;
    button.setAttribute('aria-disabled', 'true');

    const urls = url
        ? url.split(' / ').map(item => item.trim()).filter(Boolean)
        : [];

    // Нет ссылки
    if (urls.length === 0) {
        button.classList.add('disabled');
        button.textContent = 'S';
        button.title = 'Нет ссылки';
        return button;
    }

    // Две ссылки — одна буква поверх двухцветного фона
    if (urls.length > 1) {
        button.classList.add('split');
        button.textContent = 'S';
        button.title = 'Две ссылки';
        return button;
    }

    // Одна ссылка
    const platform = getPlatformName(urls[0]);

    if (platform === 'SoundCloud') {
        button.classList.add('soundcloud');
        button.textContent = 'SC';
        button.title = `${trackName} — SoundCloud`;
    } else {
        button.classList.add('spotify');
        button.textContent = 'S';
        button.title = `${trackName} — Spotify`;
    }

    return button;
}

// ================================
// СОЗДАНИЕ СТРОКИ ТАБЛИЦЫ
// ================================

function createTrackRow(track) {
    const stats = track.songId
        ? getSongStats(track.songId, getWeekKey(selectedWeek))
        : null;

    const row = document.createElement('div');
    row.className = 'track-row';

    // 1. PLACE
    const positionCell = document.createElement('div');
    positionCell.className = 'position-cell';

    const position = document.createElement('span');
    position.className = 'position';
    position.textContent = String(track.position).padStart(2, '0');

    positionCell.appendChild(position);
    // 2. SPOTIFY
const spotifyCell = document.createElement('div');
spotifyCell.className = 'spotify-cell';

const spotifyButton = createSpotifyButton(
    track.url,
    track.title
);

spotifyCell.appendChild(spotifyButton);

    // 3. COVER
    const coverCell = document.createElement('div');
    coverCell.className = 'cover-cell';

    const cover = document.createElement('div');
    cover.className = 'cover-placeholder';
    cover.textContent = String(track.position).padStart(2, '0');

    coverCell.appendChild(cover);
    coverCell.style.cursor = 'pointer';

coverCell.addEventListener('click', () => {
    openTrackModal(track);
});

    // 4. TRACK / ARTIST
    const trackCell = document.createElement('div');
    trackCell.className = 'track-cell';

    const description = document.createElement('div');
    description.className = 'track-description';

    const title = document.createElement('div');
title.className = 'track-title';
title.textContent = track.title;

const artist = document.createElement('div');
artist.className = 'artist-name';
artist.textContent = (track.artists || []).join(', ');

description.append(title, artist);
trackCell.appendChild(description);

trackCell.style.cursor = 'pointer';

trackCell.addEventListener('click', () => {
    openTrackModal(track);
});

    // 5. CHANGE
    const changeCell = document.createElement('div');
    changeCell.className = 'change-cell';

    const change = document.createElement('span');
    change.className = 'movement';

    if (!stats) {
        change.textContent = '—';
    } else if (stats.change === 'NEW') {
        change.textContent = 'NEW';
        change.style.color = '#64b5f6';
    } else if (stats.change === 'RE') {
        change.textContent = 'RE';
        change.style.color = '#ba68c8';
    } else if (stats.change > 0) {
        change.textContent = `▲ ${stats.change}`;
        change.style.color = '#8bc34a';
    } else if (stats.change < 0) {
        change.textContent = `▼ ${Math.abs(stats.change)}`;
        change.style.color = '#e57373';
    } else {
        change.textContent = '—';
    }

    changeCell.appendChild(change);

    // 6. WEEKS
    const weeksCell = document.createElement('div');
    weeksCell.className = 'weeks-cell';

    const weeks = document.createElement('span');
    weeks.className = 'weeks';
    weeks.textContent = stats ? stats.weeks : '—';

    weeksCell.appendChild(weeks);

    // Собираем строку
    row.append(
        positionCell,
        spotifyCell,
        coverCell,
        trackCell,
        changeCell,
        weeksCell
    );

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
// ЗАГРУЗКА ЧАРТА В ВЫБРАННУЮ НЕДЕЛЮ
// ================================

function loadChart() {
    try {
        const tracks = prepareTracks();

        saveWeekChart(selectedWeek, tracks);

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
// СБРОС ЧАРТА ТЕКУЩЕЙ НЕДЕЛИ
// ================================

function resetChart() {
    const weekInfo = getISOWeekInfo(selectedWeek);

const confirmed = confirm(
    `Удалить чарт только за ${weekInfo.week} неделю?`
);

    if (!confirmed) {
        return;
    }

    const weekKey = getWeekKey(selectedWeek);

    // Удаляем чарт выбранной недели
    const charts = getAllWeeklyCharts();
    delete charts[weekKey];
    saveAllWeeklyCharts(charts);

    // Удаляем черновик выбранной недели
    const drafts = getAllWeeklyDrafts();
    delete drafts[weekKey];

    localStorage.setItem(
        WEEKLY_DRAFTS_KEY,
        JSON.stringify(drafts)
    );

    // Очищаем текущие данные
    chartTracks = [];
    tracksInput.value = '';
    urlsInput.value = '';

    updateTrackCounter();
    renderChart();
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

// ВОССТАНАВЛИВАЕМ ПЕРЕКЛЮЧЕНИЕ НЕДЕЛЬ
previousWeekBtn.addEventListener('click', () => changeWeek(-1));
nextWeekBtn.addEventListener('click', () => changeWeek(1));

const currentWeekInput = document.getElementById('currentWeekInput');
weekYear.contentEditable = 'true';
weekYear.setAttribute('role', 'textbox');
weekYear.setAttribute('aria-label', 'Chart year');

currentWeekInput.addEventListener('keydown', event => {
    if (event.key === 'Enter') {
        event.preventDefault();

        jumpToWeek(
            Number(currentWeekInput.value),
            Number(weekYear.textContent.trim())
        );

        currentWeekInput.blur();
    }
});

weekYear.addEventListener('keydown', event => {
    if (event.key === 'Enter') {
        event.preventDefault();

        jumpToWeek(
            Number(currentWeekInput.value),
            Number(weekYear.textContent.trim())
        );

        weekYear.blur();
    }
});


// ================================
// ЗАПУСК ПРИЛОЖЕНИЯ
// ================================

function initializeApp() {
    migrateLegacyChart();

    renderWeekNavigation();

    chartTracks = loadWeekChart(selectedWeek);

    loadDraft();

    if (chartTracks.length > 0) {
        renderChart();
        showChartScreen();
    } else {
        renderChart();
        showImportScreen();
    }
}

// === SONG LIBRARY ===

const SONGS_KEY = 'viral_top_40_songs_v1';

// Генерация постоянного UUID для песни
function generateUUID() {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
        const r = Math.random() * 16 | 0;
        const v = c === 'x' ? r : (r & 0x3 | 0x8);

        return v.toString(16);
    });
}

// Приведение текста к единому виду для сравнения
function normalizeSongText(text) {
    return text
        .trim()
        .replace(/\s+/g, ' ')
        .toLowerCase();
}

// Получение всего каталога песен
function getAllSongs() {
    return JSON.parse(localStorage.getItem(SONGS_KEY) || '[]');
}

// Сохранение каталога песен
function saveAllSongs(songs) {
    localStorage.setItem(SONGS_KEY, JSON.stringify(songs));
}

// Поиск песни по названию и полному списку артистов
function findSong(artists, title) {
    const normalizedTitle = normalizeSongText(title);

    const normalizedArtists = artists.map(normalizeSongText);

    return getAllSongs().find(song => {
        const sameTitle =
            normalizeSongText(song.title) === normalizedTitle;

        const sameArtists =
            song.artists.length === normalizedArtists.length &&
            song.artists.every((artist, index) =>
                normalizeSongText(artist) === normalizedArtists[index]
            );

        return sameTitle && sameArtists;
    });
}

// Получение существующей песни или создание новой
function getOrCreateSong(artists, title) {
    const existingSong = findSong(artists, title);

    if (existingSong) {
        return existingSong;
    }

    const newSong = {
        id: generateUUID(),
        artists: [...artists],
        title: title
    };

    const songs = getAllSongs();

    songs.push(newSong);
    saveAllSongs(songs);

    return newSong;
}

// Добавление постоянных ID старым записям недельных чартов
function migrateWeeklyChartSongIds() {
    const charts = getAllWeeklyCharts();
    let hasChanges = false;

    Object.values(charts).forEach(weekTracks => {
        weekTracks.forEach(track => {
            if (track.songId) {
                return;
            }

            const song = getOrCreateSong(track.artists, track.title);

            track.songId = song.id;
            hasChanges = true;
        });
    });

    if (hasChanges) {
        saveAllWeeklyCharts(charts);
    }
}

// === SONG HISTORY & STATISTICS ===

// Получение всех появлений песни в недельных чартах
function getSongHistory(songId) {
    const charts = getAllWeeklyCharts();

    return Object.entries(charts)
        .flatMap(([week, tracks]) =>
            tracks
                .filter(track => track.songId === songId)
                .map(track => ({
                    week,
                    position: track.position
                }))
        )
        .sort((a, b) => a.week.localeCompare(b.week));
}


// ================================
// ALL-TIME PEAK — DIAGNOSTICS
// ================================

function debugTrackPeak(songId) {
    console.log(`\n===== TRACK PEAK ANALYSIS =====`);
    console.log(`Song ID: ${songId}`);

    if (!songId) {
        console.error('❌ Не передан songId');
        return;
    }

    const history = getSongHistory(songId);

    if (history.length === 0) {
        console.warn('❌ История песни не найдена');
        console.log('===============================\n');
        return;
    }

    console.log(`Найдено появлений: ${history.length}`);
    console.table(history);

    let bestPosition = Infinity;
    let bestWeek = null;

    history.forEach((entry, index) => {
        const position = Number(entry.position);

        if (!Number.isFinite(position) || position <= 0) {
            console.warn(
                `${entry.week}: некорректная позиция`,
                entry.position
            );
            return;
        }

        console.log(
            `${index + 1}. ${entry.week}: #${position}`
        );

        if (position < bestPosition) {
            bestPosition = position;
            bestWeek = entry.week;
        }
    });

    if (bestWeek === null) {
        console.warn('❌ Не удалось определить пик');
    } else {
        console.log('\n===== RESULT =====');
        console.log(`ALL-TIME PEAK: #${bestPosition}`);
        console.log(`Неделя достижения: ${bestWeek}`);
        console.log(`Всего появлений: ${history.length}`);
    }

    console.log('===============================\n');
}

// ================================
// ALL-TIME PEAK — MAIN FUNCTION
// ================================

function getTrackPeak(songId) {
    if (!songId) return null;

    const history = getSongHistory(songId);

    if (history.length === 0) return null;

    let bestPosition = Infinity;
    let bestWeek = null;

    history.forEach(entry => {
        const position = Number(entry.position);

        if (!Number.isFinite(position) || position <= 0) {
            return;
        }

        if (position <= bestPosition) {
            bestPosition = position;
            bestWeek = entry.week;
        }
    });

    if (bestWeek === null) return null;

    return {
        position: bestPosition,
        week: bestWeek
    };
}

// Расчёт статистики песни на конкретную неделю
function getSongStats(songId, currentWeek) {
    const history = getSongHistory(songId)
        .filter(entry => entry.week <= currentWeek);

    const currentEntry = history.find(
        entry => entry.week === currentWeek
    );

    if (!currentEntry) {
        return null;
    }

    const previousCharts = Object.keys(getAllWeeklyCharts())
        .filter(week => week < currentWeek)
        .sort();

    const previousWeek = previousCharts.at(-1);

    const previousEntry = history.find(
        entry => entry.week === previousWeek
    );

    let change;

    if (previousEntry) {
        change = previousEntry.position - currentEntry.position;
    } else if (history.length > 1) {
        change = 'RE';
    } else {
        change = 'NEW';
    }

    return {
        peak: Math.min(...history.map(entry => entry.position)),
        weeks: history.length,
        change
    };
}

// Формирование полной истории трека для WEEKLY LIST
function renderTrackHistoryList(songId, history) {
    const container = document.getElementById('modalHistoryList');

    if (!history || history.length === 0) {
        container.innerHTML =
            '<span class="track-history-empty">История появится здесь</span>';
        return;
    }

    const allWeeks = Object.keys(getAllWeeklyCharts()).sort();

    const firstWeek = history[0].week;
    const lastWeek = history[history.length - 1].week;

    const chartWeeks = allWeeks
        .filter(week => week >= firstWeek && week <= lastWeek)
        .reverse();

    const months = [
        'JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN',
        'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'
    ];

    function formatListDate(date) {
        return `${date.getDate()} ${months[date.getMonth()]}`;
    }

    container.innerHTML = chartWeeks.map(week => {
        const entry = history.find(item => item.week === week);

        const date = new Date(`${week}T12:00:00`);
        const weekInfo = getISOWeekInfo(date);

        const weekLabel =
            `WEEK ${String(weekInfo.week).padStart(2, '0')}`;

        const dateLabel =
            `${formatListDate(weekInfo.monday)} – ${formatListDate(weekInfo.sunday)}`;

        let positionLabel = 'XX';
        let positionClass = 'history-position-missing';

        if (entry) {
            const stats = getSongStats(songId, week);

            if (stats.change === 'NEW') {
                positionLabel = 'NEW';
                positionClass = 'history-position-new';
            } else if (stats.change === 'RE') {
                positionLabel = `RE #${entry.position}`;
                positionClass = 'history-position-return';
            } else {
                positionLabel = `#${entry.position}`;

                if (stats.change > 0) {
                    positionClass = 'history-position-up';
                } else if (stats.change < 0) {
                    positionClass = 'history-position-down';
                } else {
                    positionClass = 'history-position-neutral';
                }
            }
        }

        return `
            <div class="track-history-item">
                <span class="history-week">${weekLabel}</span>
                <span class="history-date">${dateLabel}</span>
                <span class="history-position ${positionClass}">
                    ${positionLabel}
                </span>
            </div>
        `;
    }).join('');
}

// Переключение GRAPH / WEEKLY LIST
function setTrackHistoryView(view) {
    const graphButton = document.getElementById('showHistoryGraph');
    const listButton = document.getElementById('showHistoryList');

    const graph = document.getElementById('modalHistory');
    const list = document.getElementById('modalHistoryList');

    graph.hidden = view !== 'graph';
    list.hidden = view !== 'list';

    graphButton.classList.toggle('active', view === 'graph');
    listButton.classList.toggle('active', view === 'list');

    graphButton.setAttribute('aria-pressed', view === 'graph');
    listButton.setAttribute('aria-pressed', view === 'list');
}

document.getElementById('showHistoryGraph').addEventListener(
    'click',
    () => setTrackHistoryView('graph')
);

document.getElementById('showHistoryList').addEventListener(
    'click',
    () => setTrackHistoryView('list')
);

// ==========================
// TRACK MODAL
// ==========================

const trackModal = document.getElementById('trackModal');
const closeTrackModal = document.getElementById('closeTrackModal');

function openTrackModal(track) {
    document.getElementById('modalTitle').textContent = track.title;

    document.getElementById('modalArtist').textContent =
        (track.artists || []).join(', ');

    const history = getSongHistory(track.songId);

    document.getElementById('modalWeeks').textContent =
        history.length;

    renderTrackHistory(history);
    renderTrackHistoryList(track.songId, history);

    // При открытии новой карточки всегда показываем график
    setTrackHistoryView('graph');

    const peak = getTrackPeak(track.songId);

    const modalPeak = document.getElementById('modalPeak');
    const modalPeakWeek = document.getElementById('modalPeakWeek');

    if (peak) {
        const weekInfo = getISOWeekInfo(
            new Date(`${peak.week}T12:00:00`)
        );

        modalPeak.textContent = `#${peak.position}`;

        modalPeakWeek.textContent =
            `WEEK ${String(weekInfo.week).padStart(2, '0')}`;

        modalPeakWeek.title =
            `${formatWeekDate(weekInfo.monday)} — ${formatWeekDate(weekInfo.sunday)}`;
    } else {
        modalPeak.textContent = '—';
        modalPeakWeek.textContent = '—';
        modalPeakWeek.title = '';
    }

    trackModal.hidden = false;
}

function hideTrackModal() {
    trackModal.hidden = true;
}

closeTrackModal.addEventListener('click', hideTrackModal);

// Закрытие по клику вне карточки
document.addEventListener('pointerdown', event => {
    if (
        !trackModal.hidden &&
        !trackModal.contains(event.target)
    ) {
        hideTrackModal();
    }
});

// Закрытие по Escape
document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !trackModal.hidden) {
        hideTrackModal();
    }
});

// Перетаскивание карточки
let isDraggingModal = false;
let dragOffsetX = 0;
let dragOffsetY = 0;

const modalContent = trackModal.querySelector('.track-modal-content');

modalContent.addEventListener('pointerdown', event => {
    if (event.target.closest('button, a')) return;

    isDraggingModal = true;

    const rect = trackModal.getBoundingClientRect();

    dragOffsetX = event.clientX - rect.left;
    dragOffsetY = event.clientY - rect.top;

    modalContent.setPointerCapture(event.pointerId);

    event.preventDefault();
});

modalContent.addEventListener('pointermove', event => {
    if (!isDraggingModal) return;

    const maxLeft = window.innerWidth - trackModal.offsetWidth;
    const maxTop = window.innerHeight - trackModal.offsetHeight;

    const left = Math.max(
        0,
        Math.min(event.clientX - dragOffsetX, maxLeft)
    );

    const top = Math.max(
        0,
        Math.min(event.clientY - dragOffsetY, maxTop)
    );

    trackModal.style.left = `${left}px`;
    trackModal.style.top = `${top}px`;
});

modalContent.addEventListener('pointerup', () => {
    isDraggingModal = false;
});

modalContent.addEventListener('pointercancel', () => {
    isDraggingModal = false;
});

// ================================
// WEEKLY HISTORY GRAPH
// ================================

function renderTrackHistory(history) {
    const container = document.getElementById('modalHistory');

    if (!history || history.length === 0) {
        container.innerHTML =
            '<span class="track-history-empty">История появится здесь</span>';
        return;
    }

    // Все реально опубликованные недели
const allWeeks = Object.keys(getAllWeeklyCharts()).sort();

const firstWeek = history[0].week;
const lastWeek = history[history.length - 1].week;

let chartWeeks = allWeeks.filter(week =>
    week >= firstWeek && week <= lastWeek
);

// Ограничиваем длинную историю последними 15 неделями
if (chartWeeks.length > 15) {
    chartWeeks = chartWeeks.slice(-15);
}

const historyMap = new Map(
    history.map(item => [item.week, item])
);

    const width = 320;
    const height = 125;

    const left = 30;
    const right = 312;
    const top = 8;
    const bottom = 117;

    function getX(index) {
        if (chartWeeks.length === 1) {
            return (left + right) / 2;
        }

        return left +
            (index / (chartWeeks.length - 1)) * (right - left);
    }

    function getY(position) {
        const value = Math.max(1, Math.min(40, position));

        return top + ((value - 1) / 39) * (bottom - top);
    }

    // Формируем зелёные и красные точки
    const points = chartWeeks.map((week, index) => {
        const entry = historyMap.get(week);
        const date = new Date(`${week}T12:00:00`);
        const weekInfo = getISOWeekInfo(date);

        if (entry) {
            return {
                x: getX(index),
                y: getY(entry.position),
                position: entry.position,
                week: weekInfo.week,
                date,
                type: 'active',
                tooltip:
                    `WEEK ${String(weekInfo.week).padStart(2, '0')} · ` +
                    `${formatWeekDate(weekInfo.monday)} — ` +
                    `${formatWeekDate(weekInfo.sunday)} · #${entry.position}`
            };
        }

        return {
            x: getX(index),
            y: null,
            position: null,
            week: weekInfo.week,
            date,
            type: 'missing',
            tooltip:
                `WEEK ${String(weekInfo.week).padStart(2, '0')} · Трека не было в чарте`
        };
    });

    // Красные точки ставим посередине между
    // соседними зелёными позициями
    points.forEach((point, index) => {
        if (point.type !== 'missing') return;

        let previous = index - 1;
        let next = index + 1;

        while (previous >= 0 && points[previous].type !== 'active') {
            previous--;
        }

        while (next < points.length && points[next].type !== 'active') {
            next++;
        }

        if (previous >= 0 && next < points.length) {
            const average =
                (points[previous].position + points[next].position) / 2;

            point.position = average;
            point.y = getY(average);
        }
    });

    // Горизонтальная сетка
    const gridPositions = [1, 10, 20, 30, 40];

    const grid = gridPositions.map(position => {
        const y = getY(position);

        return `
            <line
                x1="${left}"
                y1="${y}"
                x2="${right}"
                y2="${y}"
                stroke="#333333"
                stroke-width="1"
            />
            <text
                x="2"
                y="${y + 3}"
                fill="#999999"
                font-size="9"
            >#${position}</text>
        `;
    }).join('');

    // Соединяем только соседние зелёные точки
    const segments = [];
    let currentSegment = [];

    points.forEach(point => {
        if (point.type === 'missing') {
            if (currentSegment.length > 1) {
                segments.push(currentSegment);
            }

            currentSegment = [];
            return;
        }

        currentSegment.push(point);
    });

    if (currentSegment.length > 1) {
        segments.push(currentSegment);
    }

        const lines = segments.map(segment => {
        const path = segment.map((point, index) =>
            `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`
        ).join(' ');

        return `
            <path
                d="${path}"
                fill="none"
                stroke="#8bc34a"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
            />
        `;
    }).join('');

    // Невидимые зоны наведения для короткой истории
    const hoverAreas = chartWeeks.length < 15
        ? segments.map(segment =>
            segment.slice(0, -1).map((point, index) => {
                const next = segment[index + 1];

                const middleX = (point.x + next.x) / 2;
                const middleY = (point.y + next.y) / 2;

                return `
                    <path
                        d="M ${point.x} ${point.y} L ${middleX} ${middleY}"
                        fill="none"
                        stroke="transparent"
                        stroke-width="14"
                        stroke-linecap="round"
                        pointer-events="stroke"
                    >
                        <title>${point.tooltip}</title>
                    </path>
                    <path
                        d="M ${middleX} ${middleY} L ${next.x} ${next.y}"
                        fill="none"
                        stroke="transparent"
                        stroke-width="14"
                        stroke-linecap="round"
                        pointer-events="stroke"
                    >
                        <title>${next.tooltip}</title>
                    </path>
                `;
            }).join('')
        ).join('') +
        points
            .filter(point => point.y !== null)
            .map(point => `
                <circle
                    cx="${point.x}"
                    cy="${point.y}"
                    r="10"
                    fill="transparent"
                    pointer-events="all"
                >
                    <title>${point.tooltip}</title>
                </circle>
            `).join('')
        : '';

    // Зелёные реальные появления
    const activeDots = points
        .filter(point => point.type === 'active')
        .map(point => `
            <circle
                cx="${point.x}"
                cy="${point.y}"
                r="3"
                fill="#8bc34a"
                stroke="#121212"
                stroke-width="1"
            >
                <title>${point.tooltip}</title>
            </circle>
        `).join('');

    // Красные пропущенные недели
    const missingDots = points
        .filter(point => point.type === 'missing' && point.y !== null)
        .map(point => `
            <circle
                cx="${point.x}"
                cy="${point.y}"
                r="3.5"
                fill="#e05252"
                stroke="#121212"
                stroke-width="1"
            >
                <title>${point.tooltip}</title>
            </circle>
        `).join('');

    container.innerHTML = `
        <svg
            viewBox="0 0 ${width} ${height}"
            preserveAspectRatio="none"
            role="img"
            aria-label="История позиций трека"
        >
            ${grid}
            ${lines}
            ${hoverAreas}
            ${activeDots}
            ${missingDots}
        </svg>
    `;
}



initializeApp();