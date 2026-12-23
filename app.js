(function () {
  'use strict';

  var ENERGY = {
    low: {
      label: 'Low battery',
      icon: '🪫',
      quotes: [
        'You do not have to earn rest. One tiny thing is enough.',
        'Let the smallest step count today.',
        'Your battery is information, not a verdict.'
      ],
      prompts: [
        'What is one thing that would make today a little kinder?',
        'Which task can be smaller, slower, or shared?',
        'What would feeling 5% better look like?'
      ]
    },
    steady: {
      label: 'Steady flow',
      icon: '⚡',
      quotes: [
        'A steady pace is still progress.',
        'You can move gently and still go somewhere.',
        'Make space for one clear next step.'
      ],
      prompts: [
        'What feels most natural to move through today?',
        'Where could a little more ease help?',
        'What are you ready to let go of?'
      ]
    },
    deep: {
      label: 'Deep focus',
      icon: '🚀',
      quotes: [
        'Protect the meaningful work, not the busy work.',
        'Depth begins with permission to begin slowly.',
        'You can give this one thing your full attention.'
      ],
      prompts: [
        'What meaningful thing deserves your attention?',
        'What would make a deep work session feel supported?',
        'What can wait without becoming a problem?'
      ]
    }
  };

  var TASK_KEY = 'epact_v1_tasks';
  var USER_KEY = 'epact_v1_user';
  var THEME_KEY = 'epact_v1_theme';
  var ENERGY_KEY = 'epact_v2_energy';
  var XP_KEY = 'epact_v2_xp';
  var UNLOCKS_KEY = 'epact_v2_unlocks';
  var NOTES_KEY = 'epact_v2_notes';
  var JOURNAL_KEY = 'epact_v2_journal';
  var STAMPS_KEY = 'epact_v2_stamps';
  var PLAYLISTS_KEY = 'epact_v2_playlists';
  var INTENT_KEY = 'epact_v2_intent';
  var CALM_KEY = 'epact_v2_calm';
  var STAMP_LABELS = { done: '🌿 DONE', flow: '✨ FLOW', rest: '🕊 REST' };
  var reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function byId(id) {
    return document.getElementById(id);
  }

  function all(selector, scope) {
    return Array.prototype.slice.call((scope || document).querySelectorAll(selector));
  }

  function readJson(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch (error) {
      return fallback;
    }
  }

  function readText(key, fallback) {
    try {
      var value = localStorage.getItem(key);
      return value === null ? fallback : value;
    } catch (error) {
      return fallback;
    }
  }

  function writeJson(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (error) {}
  }

  function writeText(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch (error) {}
  }

  function pad(number) {
    return String(number).padStart(2, '0');
  }

  function keyFromDate(date) {
    return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate());
  }

  function dateFromKey(key) {
    var parts = String(key || '').split('-').map(Number);
    if (parts.length !== 3 || parts.some(function (part) { return !Number.isFinite(part); })) return new Date();
    return new Date(parts[0], parts[1] - 1, parts[2], 12, 0, 0, 0);
  }

  function validKey(key) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(key || ''))) return false;
    return keyFromDate(dateFromKey(key)) === key;
  }

  function todayKey() {
    return keyFromDate(new Date());
  }

  function shiftKey(key, amount) {
    var date = dateFromKey(key);
    date.setDate(date.getDate() + amount);
    return keyFromDate(date);
  }

  function makeId(prefix) {
    return (prefix || 'item') + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (character) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character];
    });
  }

  function normalizeEnergy(energy) {
    return ENERGY[energy] ? energy : 'steady';
  }

  function normalizeTaskDate(value) {
    if (validKey(value)) return value;
    if (typeof value === 'string' && value) {
      var parsed = new Date(value);
      if (!Number.isNaN(parsed.getTime())) return keyFromDate(parsed);
    }
    return '';
  }

  function normalizeTask(task, index) {
    if (typeof task === 'string') task = { text: task };
    task = task && typeof task === 'object' ? task : {};
    var completed = Boolean(task.completed);
    var createdAt = task.createdAt || new Date().toISOString();
    return Object.assign({}, task, {
      id: task.id || makeId('task-' + index),
      text: String(task.text || task.title || ''),
      energy: normalizeEnergy(task.energy),
      completed: completed,
      completedAt: completed ? (task.completedAt || createdAt) : null,
      date: normalizeTaskDate(task.date),
      createdAt: createdAt,
      archived: Boolean(task.archived)
    });
  }

  function normalizeNote(note, index) {
    note = note && typeof note === 'object' ? note : {};
    return {
      id: note.id || makeId('note-' + index),
      title: String(note.title || 'Untitled index card'),
      content: String(note.content || ''),
      tldr: String(note.tldr || ''),
      createdAt: note.createdAt || new Date().toISOString(),
      updatedAt: note.updatedAt || note.createdAt || new Date().toISOString()
    };
  }

  var storedTasks = readJson(TASK_KEY, []);
  var storedNotes = readJson(NOTES_KEY, []);
  var storedUnlocks = readJson(UNLOCKS_KEY, {}) || {};
  var storedJournal = readJson(JOURNAL_KEY, {});
  var storedStamps = readJson(STAMPS_KEY, {});
  var storedPlaylists = readJson(PLAYLISTS_KEY, []);
  var initialTasks = Array.isArray(storedTasks) ? storedTasks.map(normalizeTask) : [];
  var initialXp = Number(readJson(XP_KEY, initialTasks.filter(function (task) { return task.completed; }).length * 10));

  var state = {
    tasks: initialTasks,
    notes: Array.isArray(storedNotes) ? storedNotes.map(normalizeNote) : [],
    energy: normalizeEnergy(readText(ENERGY_KEY, 'steady')),
    filter: 'all',
    calmFocus: readText(CALM_KEY, 'false') === 'true',
    view: 'today',
    calendarCursor: new Date(new Date().getFullYear(), new Date().getMonth(), 1, 12),
    selectedTaskId: null,
    activeStamp: null,
    journalDate: todayKey(),
    journal: storedJournal && typeof storedJournal === 'object' && !Array.isArray(storedJournal) ? storedJournal : {},
    stamps: storedStamps && typeof storedStamps === 'object' && !Array.isArray(storedStamps) ? storedStamps : {},
    xp: Number.isFinite(initialXp) && initialXp >= 0 ? initialXp : 0,
    unlocks: {
      cosmic: Boolean(storedUnlocks.cosmic),
      konami: Boolean(storedUnlocks.konami),
      starlight: Boolean(storedUnlocks.starlight)
    },
    playlists: Array.isArray(storedPlaylists) ? storedPlaylists.filter(function (item) { return typeof item === 'string' || (item && item.url); }) : [],
    activeNoteId: null,
    boostClicks: 0,
    deepClicks: 0,
    callout: '',
    toastTimer: null,
    currentBoost: ''
  };

  var audioContext = null;
  var audioMaster = null;
  var audioNodes = [];
  var audioPlaying = false;
  var audioType = 'brown';
  var audioVolume = 0.35;
  var konamiPosition = 0;
  var konamiCode = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];

  function userName() {
    return readText(USER_KEY, 'Aerjet') || 'Aerjet';
  }

  function saveTasks() {
    writeJson(TASK_KEY, state.tasks);
  }

  function saveNotes() {
    writeJson(NOTES_KEY, state.notes);
  }

  function saveUnlocks() {
    writeJson(UNLOCKS_KEY, state.unlocks);
  }

  function addXp(amount) {
    if (!Number.isFinite(amount) || amount <= 0) return;
    state.xp += amount;
    writeJson(XP_KEY, state.xp);
    renderGarden();
  }

  function showToast(message) {
    var toast = byId('toast');
    if (!toast) return;
    window.clearTimeout(state.toastTimer);
    toast.textContent = message;
    toast.hidden = false;
    state.toastTimer = window.setTimeout(function () { toast.hidden = true; }, 3400);
  }

  function formatLongDate(key) {
    return dateFromKey(key).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
  }

  function formatShortDate(key) {
    return dateFromKey(key).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  }

  function completedKey(task) {
    if (task.completedAt) {
      var date = new Date(task.completedAt);
      if (!Number.isNaN(date.getTime())) return keyFromDate(date);
    }
    return task.date || '';
  }

  function renderProfile() {
    var name = userName();
    byId('user-label').textContent = name;
    byId('user-avatar').textContent = (name.trim().charAt(0) || 'A').toUpperCase();
    byId('today-heading').textContent = 'Welcome back, ' + name + ' 🌿';
    var hour = new Date().getHours();
    var nightOwl = hour >= 1 && hour < 4;
    var nightMessage = byId('night-owl-message');
    nightMessage.hidden = !nightOwl;
    if (nightOwl) {
      byId('today-heading').textContent = 'Night owl, ' + name + ' 🌙';
      nightMessage.textContent = 'The night is quiet. When you are ready, try Low battery mode for a gentler start.';
    }
  }

  function renderTheme() {
    var dark = document.documentElement.getAttribute('data-theme') === 'dark';
    byId('theme-label').textContent = dark ? 'Light' : 'Dark';
    byId('theme-toggle').setAttribute('aria-pressed', String(dark));
  }

  function toggleTheme() {
    var dark = document.documentElement.getAttribute('data-theme') === 'dark';
    document.documentElement.setAttribute('data-theme', dark ? 'light' : 'dark');
    writeText(THEME_KEY, dark ? 'light' : 'dark');
    renderTheme();
  }

  function showView(view) {
    if (!['today', 'calendar', 'journal', 'notes'].includes(view)) return;
    state.view = view;
    all('[data-view-panel]').forEach(function (panel) {
      var active = panel.getAttribute('data-view-panel') === view;
      panel.hidden = !active;
      panel.classList.toggle('is-active', active);
    });
    all('[data-view]').forEach(function (tab) {
      var active = tab.getAttribute('data-view') === view;
      tab.classList.toggle('is-active', active);
      if (active) tab.setAttribute('aria-current', 'page');
      else tab.removeAttribute('aria-current');
    });
    if (view === 'calendar') renderCalendar();
    if (view === 'journal') renderJournal();
    if (view === 'notes') renderNotes();
  }

  function setEnergy(energy, fromUser) {
    energy = normalizeEnergy(energy);
    if (fromUser && energy !== 'deep') state.deepClicks = 0;
    state.energy = energy;
    if (fromUser) state.filter = energy;
    writeText(ENERGY_KEY, energy);
    byId('energy-select').value = energy;
    all('.battery-option').forEach(function (button) {
      button.classList.toggle('is-active', button.getAttribute('data-energy') === energy);
    });
    if (fromUser && energy === 'deep' && !state.unlocks.cosmic) {
      state.deepClicks += 1;
      if (state.deepClicks >= 7) unlockCosmic();
    }
    if (audioPlaying) startAudio(audioType);
    renderTasks();
    if (state.view === 'journal') renderJournal();
    updateRadioStatus();
  }

  function visibleTasks() {
    var today = todayKey();
    var visible = state.tasks.filter(function (task) {
      if (task.archived) return false;
      if (state.filter !== 'all' && task.energy !== state.filter) return false;
      if (task.completed) return completedKey(task) === today;
      return !task.date || task.date <= today;
    });
    visible.sort(function (a, b) {
      return Number(a.completed) - Number(b.completed) || String(a.createdAt).localeCompare(String(b.createdAt));
    });
    return visible;
  }

  function taskRow(task) {
    var energy = ENERGY[task.energy];
    var dateLabel = task.date ? ' · ' + formatShortDate(task.date) : '';
    return '<article class="task-row' + (task.completed ? ' is-done' : '') + '" data-task-id="' + escapeHtml(task.id) + '">' +
      '<button class="task-check" type="button" data-task-check="' + escapeHtml(task.id) + '" aria-label="' + (task.completed ? 'Mark incomplete' : 'Mark complete') + '">' + (task.completed ? '✓' : '') + '</button>' +
      '<div class="task-copy"><span class="task-title">' + escapeHtml(task.text) + '</span><span class="task-meta"><span class="energy-tag ' + task.energy + '">' + energy.icon + ' ' + energy.label + '</span><span>' + escapeHtml(dateLabel.replace(' · ', '')) + '</span></span></div>' +
      '<button class="task-delete" type="button" data-task-delete="' + escapeHtml(task.id) + '" aria-label="Delete task">×</button></article>';
  }

  function renderTasks() {
    var allVisible = visibleTasks();
    var visible = state.calmFocus ? allVisible.slice(0, 3) : allVisible;
    var completedToday = state.tasks.filter(function (task) { return task.completed && !task.archived && completedKey(task) === todayKey(); }).length;
    var open = allVisible.filter(function (task) { return !task.completed; }).length;
    byId('task-list').innerHTML = visible.map(taskRow).join('');
    byId('empty-tasks').hidden = visible.length > 0;
    byId('task-summary').textContent = open + ' open · ' + completedToday + ' completed gently';
    byId('archive-done-button').hidden = !state.tasks.some(function (task) { return task.completed && !task.archived; });
    byId('calm-focus-button').setAttribute('aria-pressed', String(state.calmFocus));
    var callout = byId('focus-callout');
    if (state.callout || state.calmFocus) {
      callout.hidden = false;
      byId('callout-text').textContent = state.callout || '🎯 Calm Focus — showing only 3 realistic tasks.';
      byId('callout-meta').textContent = state.callout ? 'Zero guilt' : Math.max(0, allVisible.length - 3) + ' tucked away';
    } else {
      callout.hidden = true;
    }
    renderGarden();
  }

  function renderGarden() {
    var plant = byId('garden-plant');
    var name = byId('garden-name');
    var progress = byId('progress-indicator');
    if (state.unlocks.starlight || state.unlocks.cosmic) {
      plant.textContent = '🌌';
      name.textContent = 'Starlight Sprout';
      progress.textContent = '🌌 Cosmic flow';
    } else if (state.xp >= 300) {
      plant.textContent = '🌳';
      name.textContent = 'Flourishing tree';
      progress.textContent = '🌳 A flourishing garden';
    } else if (state.xp >= 150) {
      plant.textContent = '🌿';
      name.textContent = 'Leafy companion';
      progress.textContent = '🌿 Finding your rhythm';
    } else if (state.xp >= 50) {
      plant.textContent = '🪴';
      name.textContent = 'Potted sprout';
      progress.textContent = '🪴 Growing at your pace';
    } else {
      plant.textContent = '🌱';
      name.textContent = 'New sprout';
      progress.textContent = state.xp > 0 ? '🌱 A gentle beginning' : '🌱 A gentle beginning';
    }
    byId('xp-label').textContent = state.xp + ' XP · growing gently';
    byId('xp-bar').style.width = Math.min(100, state.xp / 3) + '%';
    byId('xp-bar').parentElement.setAttribute('aria-valuenow', String(Math.min(state.xp, 300)));
    byId('xp-bar').parentElement.setAttribute('aria-valuemax', '300');
  }

  function spawnSparks(energy, event) {
    if (reducedMotion) return;
    var layer = byId('spark-layer');
    var icons = { low: ['🌿'], steady: ['🌿', '✨', '⚡'], deep: ['✨', '⚡', '🚀', '🌟'] };
    var count = energy === 'low' ? 2 : energy === 'deep' ? 7 : 4;
    var x = event && event.clientX ? event.clientX : window.innerWidth / 2;
    var y = event && event.clientY ? event.clientY : window.innerHeight / 2;
    for (var index = 0; index < count; index += 1) {
      let spark = document.createElement('span');
      spark.className = 'emoji-spark';
      spark.textContent = icons[energy][index % icons[energy].length];
      spark.style.left = x + 'px';
      spark.style.top = y + 'px';
      layer.appendChild(spark);
      var direction = index % 2 === 0 ? 1 : -1;
      var distance = 35 + index * 9;
      if (spark.animate) {
        var animation = spark.animate([
          { transform: 'translate(-50%, -50%) scale(.7) rotate(0deg)', opacity: 1 },
          { transform: 'translate(calc(-50% + ' + (direction * distance) + 'px), calc(-50% - ' + (distance + 35) + 'px)) scale(1.15) rotate(' + (direction * 35) + 'deg)', opacity: 0 }
        ], { duration: energy === 'low' ? 1100 : 850, easing: 'cubic-bezier(.2,.7,.3,1)' });
        animation.onfinish = function () { spark.remove(); };
        window.setTimeout((function (element) { return function () { if (element.parentNode) element.remove(); }; }(spark)), 1300);
      } else {
        window.setTimeout(function () { spark.remove(); }, 900);
      }
    }
  }

  function toggleTask(id, event) {
    var task = state.tasks.find(function (item) { return item.id === id; });
    if (!task) return;
    task.completed = !task.completed;
    task.completedAt = task.completed ? new Date().toISOString() : null;
    if (task.completed) {
      var bonus = task.energy === 'low' ? 20 : 10;
      addXp(bonus);
      spawnSparks(task.energy, event);
      showToast(task.energy === 'low' ? 'A low-battery win · +20 XP' : 'Done at your pace · +10 XP');
    }
    state.callout = '';
    saveTasks();
    renderTasks();
    if (state.view === 'calendar') renderCalendar();
    if (state.view === 'journal') renderJournal();
  }

  function deleteTask(id) {
    state.tasks = state.tasks.filter(function (task) { return task.id !== id; });
    if (state.selectedTaskId === id) state.selectedTaskId = null;
    saveTasks();
    renderTasks();
    if (state.view === 'calendar') renderCalendar();
    showToast('Task removed from this device.');
  }

  function addTask(text, energy, sourceNoteId) {
    text = String(text || '').trim();
    if (!text) return null;
    var task = normalizeTask({
      id: makeId('task'),
      text: text,
      energy: normalizeEnergy(energy || state.energy),
      completed: false,
      date: '',
      createdAt: new Date().toISOString(),
      sourceNoteId: sourceNoteId || null
    });
    state.tasks.push(task);
    state.filter = 'all';
    state.callout = '';
    state.boostClicks = 0;
    saveTasks();
    renderTasks();
    if (state.view === 'calendar') renderCalendar();
    return task;
  }

  function calmFocusToggle() {
    state.calmFocus = !state.calmFocus;
    state.callout = '';
    writeText(CALM_KEY, String(state.calmFocus));
    renderTasks();
  }

  function windDown() {
    var today = todayKey();
    var rolled = state.tasks.filter(function (task) {
      return !task.completed && !task.archived && (!task.date || task.date <= today);
    });
    if (!rolled.length) {
      showToast('Nothing needs rolling. Enjoy the quiet. 🕊');
      return;
    }
    rolled.forEach(function (task) {
      task.rolledFrom = task.date || today;
      task.date = shiftKey(today, 1);
    });
    state.callout = 'Rolled ' + rolled.length + ' unfinished task' + (rolled.length === 1 ? '' : 's') + ' forward gently.';
    addXp(15);
    saveTasks();
    renderTasks();
    if (state.view === 'calendar') renderCalendar();
    showToast('A fresh page for tomorrow. +15 XP');
  }

  function archiveCompleted() {
    state.tasks.forEach(function (task) {
      if (task.completed) task.archived = true;
    });
    saveTasks();
    renderTasks();
    showToast('Completed tasks tucked into your archive.');
  }

  function stickyNote(task, compact) {
    return '<article class="sticky-note energy-' + task.energy + (task.completed ? ' is-done' : '') + (state.selectedTaskId === task.id ? ' is-selected' : '') + '" draggable="true" data-sticky-id="' + escapeHtml(task.id) + '">' +
      '<button class="sticky-check" type="button" data-sticky-check="' + escapeHtml(task.id) + '" aria-label="' + (task.completed ? 'Mark incomplete' : 'Mark complete') + '">' + (task.completed ? '✓' : '') + '</button>' +
      '<strong>' + escapeHtml(task.text) + '</strong><small>' + ENERGY[task.energy].icon + ' ' + ENERGY[task.energy].label + (compact ? '' : ' · drag to a day') + '</small></article>';
  }

  function calendarDays() {
    var year = state.calendarCursor.getFullYear();
    var month = state.calendarCursor.getMonth();
    var first = new Date(year, month, 1, 12);
    var offset = (first.getDay() + 6) % 7;
    var start = new Date(year, month, 1 - offset, 12);
    var days = [];
    for (var index = 0; index < 42; index += 1) {
      var date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + index, 12);
      days.push(date);
    }
    return days;
  }

  function renderCalendar() {
    var days = calendarDays();
    var monthLabel = state.calendarCursor.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
    byId('calendar-month-label').textContent = monthLabel;
    var loose = state.tasks.filter(function (task) { return !task.archived && !task.date; });
    byId('loose-note-list').innerHTML = loose.length ? loose.map(function (task) { return stickyNote(task, false); }).join('') : '<span class="rail-note">Add a task in Today and it will appear here as a sticky note.</span>';
    byId('calendar-grid').innerHTML = days.map(function (date) {
      var key = keyFromDate(date);
      var outside = date.getMonth() !== state.calendarCursor.getMonth();
      var stamps = Array.isArray(state.stamps[key]) ? state.stamps[key] : [];
      var dayTasks = state.tasks.filter(function (task) { return !task.archived && task.date === key; });
      return '<div class="calendar-day' + (outside ? ' is-outside' : '') + (key === todayKey() ? ' is-today' : '') + (state.activeStamp ? ' is-stamp-target' : '') + '" data-calendar-date="' + key + '" role="button" tabindex="0" aria-label="' + escapeHtml(formatLongDate(key)) + '">' +
        '<span class="day-number">' + date.getDate() + '</span><div class="day-stamps">' + stamps.map(function (stamp) { return STAMP_LABELS[stamp] ? '<span class="day-stamp ' + stamp + '">' + STAMP_LABELS[stamp] + '</span>' : ''; }).join('') + '</div>' +
        dayTasks.map(function (task) { return stickyNote(task, true); }).join('') + '</div>';
    }).join('');
    byId('calendar-selection-label').textContent = state.activeStamp ? 'Tap a day to place the ' + state.activeStamp + ' stamp.' : state.selectedTaskId ? 'Sticky note selected. Tap a day to move it.' : 'Tap a sticky note, then tap a day to move it.';
  }

  function turnCalendar(amount) {
    state.calendarCursor = new Date(state.calendarCursor.getFullYear(), state.calendarCursor.getMonth() + amount, 1, 12);
    renderCalendar();
    var grid = byId('calendar-grid');
    grid.classList.remove('page-turn');
    void grid.offsetWidth;
    grid.classList.add('page-turn');
  }

  function selectSticky(id) {
    state.selectedTaskId = state.selectedTaskId === id ? null : id;
    state.activeStamp = null;
    all('.stamp-picker button').forEach(function (button) { button.classList.remove('is-active'); });
    renderCalendar();
  }

  function moveSticky(id, date) {
    var task = state.tasks.find(function (item) { return item.id === id; });
    if (!task) return;
    task.date = validKey(date) ? date : '';
    state.selectedTaskId = null;
    saveTasks();
    renderCalendar();
    renderTasks();
    showToast(task.date ? 'Sticky note moved to ' + formatShortDate(task.date) + '.' : 'Sticky note returned to loose notes.');
  }

  function toggleStamp(date, stamp) {
    if (!STAMP_LABELS[stamp] || !validKey(date)) return;
    var stamps = Array.isArray(state.stamps[date]) ? state.stamps[date].slice() : [];
    var position = stamps.indexOf(stamp);
    if (position >= 0) stamps.splice(position, 1);
    else stamps.push(stamp);
    state.stamps[date] = stamps;
    writeJson(STAMPS_KEY, state.stamps);
    state.activeStamp = null;
    all('.stamp-picker button').forEach(function (button) { button.classList.remove('is-active'); });
    renderCalendar();
    showToast('Stamp ' + (position >= 0 ? 'lifted' : 'pressed') + ' into the paper.');
  }

  function journalEntry() {
    var entry = state.journal[state.journalDate];
    if (!entry || typeof entry !== 'object') entry = { text: '', energy: state.energy };
    return entry;
  }

  function renderJournal() {
    var energy = ENERGY[state.energy];
    var entry = journalEntry();
    byId('journal-date').value = state.journalDate;
    byId('journal-prompt-title').textContent = energy.label + ' prompts';
    byId('journal-energy-badge').textContent = energy.icon + ' ' + energy.label;
    byId('journal-prompts').innerHTML = energy.prompts.map(function (prompt) { return '<button class="journal-prompt" type="button" data-journal-prompt="' + escapeHtml(prompt) + '">' + escapeHtml(prompt) + '</button>'; }).join('');
    byId('journal-entry').value = typeof entry.text === 'string' ? entry.text : '';
    byId('journal-save-status').textContent = entry.updatedAt ? 'Saved on this device' : 'A blank page, at your pace';
    var completed = state.tasks.filter(function (task) { return task.completed && completedKey(task) === state.journalDate; });
    byId('journal-completed-log').innerHTML = completed.length ? completed.map(function (task) { return '<div class="completed-log-item"><span>✓</span><span>' + escapeHtml(task.text) + '</span><span class="energy-tag ' + task.energy + '">' + ENERGY[task.energy].icon + ' ' + ENERGY[task.energy].label + '</span></div>'; }).join('') : '<p class="rail-note">No completions logged on this date. That is okay, too.</p>';
  }

  function saveJournal(showMessage) {
    var text = byId('journal-entry').value;
    state.journal[state.journalDate] = { text: text, energy: state.energy, updatedAt: new Date().toISOString() };
    writeJson(JOURNAL_KEY, state.journal);
    byId('journal-save-status').textContent = 'Saved just now';
    if (showMessage) showToast('Reflection saved on this device. 🌿');
  }

  function noteTags(note) {
    var matches = (note.title + ' ' + note.content + ' ' + note.tldr).match(/#[A-Za-z0-9_/-]+/g) || [];
    return matches.map(function (tag) { return tag.toLowerCase(); }).filter(function (tag, index, list) { return list.indexOf(tag) === index; });
  }

  function activeNote() {
    return state.notes.find(function (note) { return note.id === state.activeNoteId; }) || null;
  }

  function inlineMarkdown(text) {
    return text.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/__([^_]+)__/g, '<strong>$1</strong>').replace(/\*([^*]+)\*/g, '<em>$1</em>').replace(/`([^`]+)`/g, '<code>$1</code>');
  }

  function markdownToHtml(markdown) {
    if (!markdown.trim()) return '<p class="rail-note">Your preview will appear here.</p>';
    var lines = escapeHtml(markdown).split('\n');
    var html = [];
    var listOpen = false;
    lines.forEach(function (line) {
      var heading = line.match(/^(#{1,3})\s+(.+)$/);
      var listItem = line.match(/^[-*]\s+(.+)$/);
      if (listItem) {
        if (!listOpen) { html.push('<ul>'); listOpen = true; }
        html.push('<li>' + inlineMarkdown(listItem[1]) + '</li>');
        return;
      }
      if (listOpen) { html.push('</ul>'); listOpen = false; }
      if (heading) html.push('<h' + heading[1].length + '>' + inlineMarkdown(heading[2]) + '</h' + heading[1].length + '>');
      else if (line.trim()) html.push('<p>' + inlineMarkdown(line) + '</p>');
    });
    if (listOpen) html.push('</ul>');
    return html.join('');
  }

  function renderNotesList() {
    var filter = byId('note-tag-filter').value.trim().toLowerCase().replace(/^#/, '');
    var notes = state.notes.filter(function (note) {
      if (!filter) return true;
      return noteTags(note).some(function (tag) { return tag.slice(1) === filter; }) || (note.title + ' ' + note.content).toLowerCase().includes(filter);
    });
    byId('notes-count').textContent = notes.length + ' card' + (notes.length === 1 ? '' : 's');
    byId('notes-list').innerHTML = notes.length ? notes.map(function (note) {
      var tags = noteTags(note);
      return '<button class="note-card' + (note.id === state.activeNoteId ? ' is-active' : '') + '" type="button" data-note-id="' + escapeHtml(note.id) + '"><strong>' + escapeHtml(note.title) + '</strong>' + (note.tldr ? '<span class="note-tldr"><b>Low-Battery TL;DR</b>' + escapeHtml(note.tldr) + '</span>' : '') + '<span>' + escapeHtml(note.content || 'A blank index card') + '</span><small class="note-card-tags">' + escapeHtml(tags.join(' ')) + '</small><small>' + escapeHtml(formatShortDate(keyFromDate(new Date(note.updatedAt)))) + '</small></button>';
    }).join('') : '<p class="rail-note">No cards match that tag yet.</p>';
  }

  function renderNoteEditor() {
    var note = activeNote();
    byId('note-title').value = note ? note.title : '';
    byId('note-tldr').value = note ? note.tldr : '';
    byId('note-content').value = note ? note.content : '';
    byId('note-preview').innerHTML = markdownToHtml(note ? note.content : '');
    byId('note-save-status').textContent = note ? 'Saved locally' : 'Create a card to begin';
    byId('delete-note-button').disabled = !note;
    byId('highlight-to-task').disabled = !note;
  }

  function renderNotes() {
    if (!activeNote() && state.notes.length) state.activeNoteId = state.notes[0].id;
    renderNotesList();
    renderNoteEditor();
  }

  function updateActiveNote() {
    var note = activeNote();
    if (!note) return;
    note.title = byId('note-title').value || 'Untitled index card';
    note.tldr = byId('note-tldr').value;
    note.content = byId('note-content').value;
    note.updatedAt = new Date().toISOString();
    saveNotes();
    byId('note-preview').innerHTML = markdownToHtml(note.content);
    byId('note-save-status').textContent = 'Saved just now';
    renderNotesList();
  }

  function newNote() {
    var note = normalizeNote({ id: makeId('note'), title: 'Untitled index card', content: '', tldr: '' });
    state.notes.unshift(note);
    state.activeNoteId = note.id;
    saveNotes();
    renderNotes();
    byId('note-title').focus();
    byId('note-title').select();
  }

  function deleteNote() {
    var note = activeNote();
    if (!note) return;
    state.notes = state.notes.filter(function (item) { return item.id !== note.id; });
    state.activeNoteId = state.notes.length ? state.notes[0].id : null;
    saveNotes();
    renderNotes();
    showToast('Index card deleted.');
  }

  function highlightToTask() {
    var note = activeNote();
    var input = byId('note-content');
    if (!note || input.selectionStart === input.selectionEnd) {
      showToast('Highlight some text in the Markdown editor first.');
      return;
    }
    var selected = input.value.slice(input.selectionStart, input.selectionEnd).trim();
    if (!selected) return;
    addTask(selected, state.energy, note.id);
    showToast('Highlighted text added as a ' + ENERGY[state.energy].label + ' task. ↗');
  }

  function safePlaylistUrl(value) {
    try {
      var url = new URL(value);
      var host = url.hostname.toLowerCase();
      if (!['http:', 'https:'].includes(url.protocol)) return null;
      if (host === 'youtube.com' || host.endsWith('.youtube.com') || host === 'youtu.be' || host === 'spotify.com' || host.endsWith('.spotify.com')) return url.href;
    } catch (error) {}
    return null;
  }

  function renderPlaylists() {
    byId('playlist-list').innerHTML = state.playlists.length ? state.playlists.map(function (item, index) {
      var url = typeof item === 'string' ? item : item.url;
      var safe = safePlaylistUrl(url);
      if (!safe) return '';
      return '<a href="' + escapeHtml(safe) + '" target="_blank" rel="noopener noreferrer" data-playlist-index="' + index + '">' + escapeHtml(url) + '</a>';
    }).join('') : '<span class="rail-note">No saved links yet.</span>';
  }

  function savePlaylist() {
    var input = byId('playlist-url');
    var safe = safePlaylistUrl(input.value.trim());
    if (!safe) {
      showToast('Paste a valid YouTube or Spotify playlist link.');
      return;
    }
    state.playlists.push({ id: makeId('playlist'), url: safe, createdAt: new Date().toISOString() });
    writeJson(PLAYLISTS_KEY, state.playlists);
    input.value = '';
    renderPlaylists();
    showToast('Playlist link saved in this browser.');
  }

  function updateRadioStatus() {
    var status = byId('radio-status');
    if (!status) return;
    status.textContent = audioPlaying ? 'Playing ' + byId('sound-select').value + ' · tuned to ' + ENERGY[state.energy].label + '.' : 'Built-in sounds work offline and follow your battery mode.';
  }

  function ensureAudio() {
    var AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) {
      showToast('Web Audio is not available in this browser.');
      return null;
    }
    if (!audioContext) audioContext = new AudioContextClass();
    return audioContext;
  }

  function stopAudio() {
    audioNodes.forEach(function (node) {
      try { if (node.stop) node.stop(); } catch (error) {}
      try { if (node.disconnect) node.disconnect(); } catch (error) {}
    });
    audioNodes = [];
    if (audioMaster) {
      try { audioMaster.disconnect(); } catch (error) {}
      audioMaster = null;
    }
    audioPlaying = false;
    byId('radio-play').textContent = 'Play';
    updateRadioStatus();
  }

  function audioGain(value) {
    var gain = audioContext.createGain();
    gain.gain.value = value;
    return gain;
  }

  function noiseBuffer(kind) {
    var length = audioContext.sampleRate * 3;
    var buffer = audioContext.createBuffer(1, length, audioContext.sampleRate);
    var data = buffer.getChannelData(0);
    var last = 0;
    for (var index = 0; index < length; index += 1) {
      var white = Math.random() * 2 - 1;
      if (kind === 'brown') {
        last = (last + 0.02 * white) / 1.02;
        data[index] = last * 3.2;
      } else {
        data[index] = white * 0.45;
      }
    }
    return buffer;
  }

  function buildNoise(kind) {
    var source = audioContext.createBufferSource();
    source.buffer = noiseBuffer(kind);
    source.loop = true;
    var filter = audioContext.createBiquadFilter();
    var gain = audioGain(kind === 'brown' ? 0.16 : 0.09);
    if (kind === 'brown') {
      filter.type = 'lowpass';
      filter.frequency.value = state.energy === 'low' ? 500 : state.energy === 'deep' ? 900 : 700;
    } else {
      filter.type = 'bandpass';
      filter.frequency.value = 1800;
      filter.Q.value = 0.4;
    }
    source.connect(filter);
    filter.connect(gain);
    gain.connect(audioMaster);
    source.start();
    audioNodes.push(source, filter, gain);
  }

  function buildPads() {
    var frequencies = state.energy === 'low' ? [110, 146.83] : state.energy === 'deep' ? [130.81, 164.81, 196] : [130.81, 164.81];
    frequencies.forEach(function (frequency, index) {
      var oscillator = audioContext.createOscillator();
      var gain = audioGain(0.025 / (index + 1));
      oscillator.type = 'sine';
      oscillator.frequency.value = frequency;
      oscillator.connect(gain);
      gain.connect(audioMaster);
      oscillator.start();
      audioNodes.push(oscillator, gain);
    });
  }

  function buildChiptune() {
    var oscillator = audioContext.createOscillator();
    var gain = audioGain(0.035);
    var lfo = audioContext.createOscillator();
    var lfoGain = audioGain(0.018);
    oscillator.type = 'square';
    oscillator.frequency.value = state.energy === 'low' ? 220 : 440;
    lfo.type = 'square';
    lfo.frequency.value = 2;
    lfo.connect(lfoGain);
    lfoGain.connect(gain.gain);
    oscillator.connect(gain);
    gain.connect(audioMaster);
    oscillator.start();
    lfo.start();
    audioNodes.push(oscillator, gain, lfo, lfoGain);
  }

  function startAudio(type) {
    type = type || byId('sound-select').value;
    if (type === 'chiptune' && !state.unlocks.konami) type = 'brown';
    if (!ensureAudio()) return;
    stopAudio();
    audioType = type;
    byId('sound-select').value = type;
    var resume;
    try {
      resume = audioContext.resume ? audioContext.resume() : Promise.resolve();
    } catch (error) {
      showToast('Tap Play once more to start the audio.');
      return;
    }
    Promise.resolve(resume).then(function () {
      audioMaster = audioGain(audioVolume);
      audioMaster.connect(audioContext.destination);
      if (type === 'brown' || type === 'rain') buildNoise(type);
      else if (type === 'pads') buildPads();
      else buildChiptune();
      audioPlaying = true;
      byId('radio-play').textContent = 'Pause';
      updateRadioStatus();
    }).catch(function () { showToast('Tap Play once more to start the audio.'); });
  }

  function toggleRadioDock(force) {
    var dock = byId('radio-dock');
    var open = typeof force === 'boolean' ? force : !dock.classList.contains('is-open');
    dock.classList.toggle('is-open', open);
    dock.setAttribute('aria-hidden', String(!open));
    byId('radio-toggle').setAttribute('aria-expanded', String(open));
    if (open) renderPlaylists();
  }

  function restoreAudioVolume() {
    if (audioMaster && audioContext) audioMaster.gain.setTargetAtTime(audioVolume, audioContext.currentTime, 0.08);
  }

  function speakBoost(text) {
    if (!('speechSynthesis' in window) || typeof window.SpeechSynthesisUtterance === 'undefined') {
      showToast('Speech is not available here, but the boost is yours to read. 🌿');
      return;
    }
    window.speechSynthesis.cancel();
    var utterance = new window.SpeechSynthesisUtterance(text);
    utterance.rate = 0.92;
    utterance.pitch = 1;
    if (audioPlaying && audioMaster && audioContext) audioMaster.gain.setTargetAtTime(audioVolume * 0.25, audioContext.currentTime, 0.08);
    utterance.onend = restoreAudioVolume;
    utterance.onerror = restoreAudioVolume;
    window.speechSynthesis.speak(utterance);
  }

  function showBoost() {
    state.boostClicks += 1;
    var quote;
    if (state.boostClicks % 3 === 0) {
      quote = 'Permission to Nap 🛌 You have done enough for this moment. +10 XP, just because you asked.';
      addXp(10);
      state.boostClicks = 0;
    } else {
      var quotes = ENERGY[state.energy].quotes;
      quote = quotes[(state.boostClicks - 1) % quotes.length];
    }
    state.currentBoost = quote;
    byId('boost-quote').textContent = quote;
    byId('boost-slip').hidden = false;
    speakBoost(quote);
  }

  function unlockCosmic() {
    if (state.unlocks.cosmic) return;
    state.unlocks.cosmic = true;
    state.unlocks.starlight = true;
    document.body.classList.add('cosmic-mode');
    saveUnlocks();
    renderGarden();
    showToast('🌌 Cosmic Flow unlocked. A Starlight Sprout appears in your garden.');
  }

  function unlockKonami() {
    if (state.unlocks.konami) return;
    state.unlocks.konami = true;
    document.body.classList.add('pixel-theme');
    byId('chiptune-option').hidden = false;
    saveUnlocks();
    addXp(50);
    showToast('8-bit paper theme + chiptune channel unlocked · +50 XP');
  }

  function handleKonami(key) {
    var expected = konamiCode[konamiPosition];
    var normalized = key.length === 1 ? key.toLowerCase() : key;
    if (normalized === expected) konamiPosition += 1;
    else konamiPosition = normalized === konamiCode[0] ? 1 : 0;
    if (konamiPosition === konamiCode.length) {
      konamiPosition = 0;
      unlockKonami();
    }
  }

  function bindEvents() {
    all('[data-view]').forEach(function (tab) { tab.addEventListener('click', function () { showView(tab.getAttribute('data-view')); }); });
    all('.battery-option').forEach(function (button) { button.addEventListener('click', function () { setEnergy(button.getAttribute('data-energy'), true); }); });
    byId('show-all-tasks').addEventListener('click', function () { state.filter = 'all'; renderTasks(); });
    byId('theme-toggle').addEventListener('click', toggleTheme);
    byId('calm-focus-button').addEventListener('click', calmFocusToggle);
    byId('winddown-button').addEventListener('click', windDown);
    byId('archive-done-button').addEventListener('click', archiveCompleted);
    byId('boost-button').addEventListener('click', showBoost);
    byId('boost-close').addEventListener('click', function () { byId('boost-slip').hidden = true; });
    byId('boost-speak').addEventListener('click', function () { speakBoost(state.currentBoost); });
    byId('radio-toggle').addEventListener('click', function () { toggleRadioDock(); });
    byId('radio-close').addEventListener('click', function () { toggleRadioDock(false); });
    byId('radio-play').addEventListener('click', function () { if (audioPlaying) stopAudio(); else startAudio(); });
    byId('sound-select').addEventListener('change', function () { if (audioPlaying) startAudio(byId('sound-select').value); });
    byId('radio-volume').addEventListener('input', function (event) {
      audioVolume = Number(event.target.value) / 100;
      restoreAudioVolume();
    });
    byId('save-playlist').addEventListener('click', savePlaylist);
    byId('task-form').addEventListener('submit', function (event) {
      event.preventDefault();
      var input = byId('task-input');
      if (addTask(input.value, byId('energy-select').value)) {
        input.value = '';
        showToast('Task added without a timer. Take your time. 🌿');
      }
    });
    byId('task-input').addEventListener('keydown', function (event) { if (event.key === 'Escape') event.target.blur(); });
    byId('task-list').addEventListener('click', function (event) {
      var check = event.target.closest('[data-task-check]');
      var remove = event.target.closest('[data-task-delete]');
      if (check) toggleTask(check.getAttribute('data-task-check'), event);
      if (remove) deleteTask(remove.getAttribute('data-task-delete'));
    });
    byId('intent-input').value = readText(INTENT_KEY, '');
    byId('intent-input').addEventListener('input', function (event) { writeText(INTENT_KEY, event.target.value); });
    byId('profile-button').addEventListener('click', function () {
      var name = window.prompt('What should Epact call you?', userName());
      if (name && name.trim()) {
        writeText(USER_KEY, name.trim());
        renderProfile();
      }
    });
    byId('logout-button').addEventListener('click', function () { window.location.href = './index.html'; });
    byId('calendar-prev').addEventListener('click', function () { turnCalendar(-1); });
    byId('calendar-next').addEventListener('click', function () { turnCalendar(1); });
    byId('calendar-current').addEventListener('click', function () { state.calendarCursor = new Date(new Date().getFullYear(), new Date().getMonth(), 1, 12); renderCalendar(); });
    all('.stamp-picker button').forEach(function (button) {
      button.addEventListener('click', function () {
        var stamp = button.getAttribute('data-stamp');
        state.activeStamp = state.activeStamp === stamp ? null : stamp;
        state.selectedTaskId = null;
        all('.stamp-picker button').forEach(function (item) { item.classList.toggle('is-active', item === button && Boolean(state.activeStamp)); });
        renderCalendar();
      });
    });
    byId('calendar-grid').addEventListener('click', function (event) {
      var sticky = event.target.closest('[data-sticky-id]');
      var check = event.target.closest('[data-sticky-check]');
      var day = event.target.closest('[data-calendar-date]');
      if (check) { event.stopPropagation(); toggleTask(check.getAttribute('data-sticky-check'), event); return; }
      if (sticky) { event.stopPropagation(); selectSticky(sticky.getAttribute('data-sticky-id')); return; }
      if (day) {
        var date = day.getAttribute('data-calendar-date');
        if (state.activeStamp) toggleStamp(date, state.activeStamp);
        else if (state.selectedTaskId) moveSticky(state.selectedTaskId, date);
      }
    });
    byId('calendar-grid').addEventListener('keydown', function (event) {
      var day = event.target.closest('[data-calendar-date]');
      if (day && (event.key === 'Enter' || event.key === ' ')) {
        event.preventDefault();
        day.click();
      }
    });
    document.addEventListener('dragstart', function (event) {
      var sticky = event.target.closest('[data-sticky-id]');
      if (!sticky) return;
      state.selectedTaskId = sticky.getAttribute('data-sticky-id');
      if (event.dataTransfer) {
        event.dataTransfer.setData('text/plain', state.selectedTaskId);
        event.dataTransfer.effectAllowed = 'move';
      }
    });
    byId('calendar-grid').addEventListener('dragover', function (event) {
      if (event.target.closest('[data-calendar-date]')) event.preventDefault();
    });
    byId('calendar-grid').addEventListener('drop', function (event) {
      var day = event.target.closest('[data-calendar-date]');
      if (!day) return;
      event.preventDefault();
      var id = event.dataTransfer ? event.dataTransfer.getData('text/plain') : state.selectedTaskId;
      moveSticky(id || state.selectedTaskId, day.getAttribute('data-calendar-date'));
    });
    byId('loose-note-list').addEventListener('click', function (event) {
      var check = event.target.closest('[data-sticky-check]');
      var sticky = event.target.closest('[data-sticky-id]');
      if (check) { event.stopPropagation(); toggleTask(check.getAttribute('data-sticky-check'), event); }
      else if (sticky) selectSticky(sticky.getAttribute('data-sticky-id'));
    });
    byId('loose-note-list').addEventListener('dragover', function (event) { event.preventDefault(); });
    byId('loose-note-list').addEventListener('drop', function (event) {
      event.preventDefault();
      var id = event.dataTransfer ? event.dataTransfer.getData('text/plain') : state.selectedTaskId;
      moveSticky(id || state.selectedTaskId, '');
    });
    byId('journal-date').addEventListener('change', function (event) {
      if (byId('journal-entry').value) saveJournal(false);
      state.journalDate = validKey(event.target.value) ? event.target.value : todayKey();
      renderJournal();
    });
    byId('journal-prompts').addEventListener('click', function (event) {
      var prompt = event.target.closest('[data-journal-prompt]');
      if (!prompt) return;
      var input = byId('journal-entry');
      input.value += (input.value ? '\n\n' : '') + prompt.getAttribute('data-journal-prompt') + '\n';
      input.focus();
    });
    byId('journal-save').addEventListener('click', function () { saveJournal(true); });
    byId('journal-entry').addEventListener('input', function () { byId('journal-save-status').textContent = 'Unsaved changes'; });
    byId('new-note-button').addEventListener('click', newNote);
    byId('notes-list').addEventListener('click', function (event) {
      var card = event.target.closest('[data-note-id]');
      if (!card) return;
      state.activeNoteId = card.getAttribute('data-note-id');
      renderNotes();
    });
    byId('note-tag-filter').addEventListener('input', renderNotesList);
    ['note-title', 'note-tldr', 'note-content'].forEach(function (id) { byId(id).addEventListener('input', updateActiveNote); });
    byId('delete-note-button').addEventListener('click', deleteNote);
    byId('highlight-to-task').addEventListener('click', highlightToTask);
    document.addEventListener('keydown', function (event) {
      handleKonami(event.key);
      var target = event.target;
      var typing = target && (target.matches('input, textarea, select') || target.isContentEditable);
      if (typing || event.metaKey || event.ctrlKey || event.altKey) return;
      var key = event.key.toLowerCase();
      if (key === 'n') { event.preventDefault(); showView('today'); byId('task-input').focus(); }
      else if (key === 'c') { event.preventDefault(); calmFocusToggle(); }
      else if (key === '1') setEnergy('low', true);
      else if (key === '2') setEnergy('steady', true);
      else if (key === '3') setEnergy('deep', true);
      else if (key === '4') { state.filter = 'all'; renderTasks(); }
      else if (key === 'p') { event.preventDefault(); showView('calendar'); }
      else if (key === 'd') { event.preventDefault(); toggleTheme(); }
      else if (key === 'q') { event.preventDefault(); showBoost(); }
      else if (key === 'm') { event.preventDefault(); toggleRadioDock(); }
      else if (key === 'escape') { byId('boost-slip').hidden = true; toggleRadioDock(false); }
    });
  }

  function init() {
    document.body.classList.toggle('cosmic-mode', state.unlocks.cosmic);
    document.body.classList.toggle('pixel-theme', state.unlocks.konami);
    byId('chiptune-option').hidden = !state.unlocks.konami;
    byId('energy-select').value = state.energy;
    byId('radio-volume').value = String(Math.round(audioVolume * 100));
    renderProfile();
    renderTheme();
    renderTasks();
    renderCalendar();
    renderJournal();
    renderNotes();
    renderPlaylists();
    bindEvents();
  }

  init();
}());
