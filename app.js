/* ==========================================================================
   EPACT v2 — app.js
   Calm, energy-aware client-side workspace engine
   ========================================================================== */

(function () {
  'use strict';

  const STORAGE_KEY = 'epact_v2_workspace_state';
  const THEME_KEY = 'epact_v1_theme';

  const QUOTES = [
    'A small win is still a win.',
    'Match your effort to the battery you actually have.',
    'Unfinished tasks are not failures—just tomorrow’s options.',
    'Slow progress is still forward motion.',
    'Rest is part of the rhythm, not an interruption to it.'
  ];

  const SPARK_NUDGES = {
    low: 'Keep it gentle—tiny steps still count.',
    steady: 'Make room for what matters.',
    deep: 'Protect your focus and enjoy the flow.'
  };

  const BOOST_FORTUNES = [
    'Pick the smallest possible version of one task and stop as soon as it’s done.',
    'You do not have to clear the whole list today. One meaningful step is plenty.',
    'Drink a glass of water, drop your shoulders, and choose just one gentle thing.',
    'Your worth is not measured by overdue badges. Move at human speed.',
    'If your battery is at 20%, doing a 15% task is a complete victory.'
  ];

  const JOURNAL_PROMPTS = {
    low: [
      'What can I gently let go of today?',
      'What is one tiny comfort I can give myself right now?',
      'What did I survive or handle quietly today?'
    ],
    steady: [
      'What felt smooth or natural today?',
      'Which single task deserves my steady attention next?',
      'What am I grateful to have moved forward?'
    ],
    deep: [
      'What meaningful problem am I excited to sink into?',
      'What distraction can I mute for the next 45 minutes?',
      'What will make today feel deeply satisfying?'
    ]
  };

  const todayISO = () => new Date().toISOString().slice(0, 10);

  const defaultState = () => ({
    userName: 'Aerjet',
    energy: 'steady',
    showAllTasks: false,
    calmFocus: false,
    intent: '',
    xp: 20,
    chiptuneUnlocked: false,
    tasks: [
      { id: 't1', title: 'Tidy workspace & refill water bottle', energy: 'low', done: false, createdDate: todayISO() },
      { id: 't2', title: 'Review messages & reply to priority notes', energy: 'steady', done: false, createdDate: todayISO() },
      { id: 't3', title: 'Outline next feature milestone in quiet focus', energy: 'deep', done: false, createdDate: todayISO() }
    ],
    stickyNotes: [
      { id: 's1', text: 'Plan quiet weekend reset', date: null },
      { id: 's2', text: 'Read 10 pages before bed', date: todayISO() }
    ],
    stamps: {},
    journals: {},
    notes: [
      {
        id: 'n1',
        title: 'Welcome to Epact v2',
        tldr: 'Switch your battery mode on the left to filter tasks without guilt.',
        content: '# How Epact works\nWrite notes with **markdown**, tag them with #calm or #idea, and highlight any line to turn it into a task.'
      }
    ],
    activeNoteId: 'n1',
    playlists: []
  });

  let state = loadState();
  let calendarCursor = new Date();
  calendarCursor.setDate(1);
  let selectedStickyId = null;
  let activeStamp = 'done';

  // Web Audio Offline Soundscape Engine
  let audioCtx = null;
  let activeNodes = [];
  let chiptuneTimer = null;
  let isPlayingAudio = false;

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      return Object.assign(defaultState(), JSON.parse(raw));
    } catch {
      return defaultState();
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }

  function showToast(msg) {
    const toast = document.getElementById('toast');
    if (!toast) return;
    toast.textContent = msg;
    toast.hidden = false;
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => {
      toast.hidden = true;
    }, 2800);
  }

  function escapeHTML(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* ========================================================================
     Gentle Celebration Sparks (#spark-layer)
     ======================================================================== */
  function spawnSparks(originEl) {
    const layer = document.getElementById('spark-layer');
    if (!layer || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const rect = originEl
      ? originEl.getBoundingClientRect()
      : { left: window.innerWidth / 2, top: window.innerHeight / 2, width: 0, height: 0 };
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const glyphs = ['🌿', '✨', '🍃', '🫧'];

    for (let i = 0; i < 8; i++) {
      const spark = document.createElement('span');
      spark.textContent = glyphs[i % glyphs.length];
      spark.style.position = 'fixed';
      spark.style.left = `${cx}px`;
      spark.style.top = `${cy}px`;
      spark.style.pointerEvents = 'none';
      spark.style.fontSize = '0.95rem';
      spark.style.zIndex = '1500';
      spark.style.transition = 'transform 0.75s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.75s ease';
      layer.appendChild(spark);

      const angle = (Math.PI * 2 * i) / 8 + (Math.random() * 0.4 - 0.2);
      const dist = 36 + Math.random() * 34;
      const dx = Math.cos(angle) * dist;
      const dy = Math.sin(angle) * dist - 14;

      requestAnimationFrame(() => {
        spark.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) scale(0.75)`;
        spark.style.opacity = '0';
      });

      setTimeout(() => spark.remove(), 800);
    }
  }

  /* ========================================================================
     1. Header, Theme, Profile & View Switching
     ======================================================================== */
  function initThemeAndHeader() {
    const themeBtn = document.getElementById('theme-toggle');
    const themeLabel = document.getElementById('theme-label');

    const syncThemeUI = () => {
      const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
      if (themeLabel) themeLabel.textContent = isDark ? 'Light' : 'Dark';
      if (themeBtn) themeBtn.setAttribute('aria-pressed', String(isDark));
    };
    syncThemeUI();

    themeBtn?.addEventListener('click', () => {
      const current = document.documentElement.getAttribute('data-theme');
      const next = current === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      try { localStorage.setItem(THEME_KEY, next); } catch {}
      syncThemeUI();
    });

    document.querySelectorAll('.app-tab').forEach((tab) => {
      tab.addEventListener('click', () => switchView(tab.dataset.view));
    });

    document.getElementById('profile-button')?.addEventListener('click', () => {
      const nextName = prompt('What name would you like Epact to use?', state.userName);
      if (nextName && nextName.trim()) {
        state.userName = nextName.trim().slice(0, 28);
        saveState();
        renderProfile();
        showToast(`Welcome, ${state.userName} 🌿`);
      }
    });

    document.getElementById('logout-button')?.addEventListener('click', () => {
      showToast('Your workspace is saved locally on this device.');
    });

    // Secret click Easter egg on Digital Garden plant to unlock 8-bit chiptune
    let gardenClicks = 0;
    document.getElementById('garden-plant')?.addEventListener('click', () => {
      gardenClicks += 1;
      if (gardenClicks >= 5 && !state.chiptuneUnlocked) {
        state.chiptuneUnlocked = true;
        saveState();
        unlockChiptuneOption();
        showToast('🎮 Secret unlocked: 8-bit chiptune added to Lo-Fi Radio!');
      }
    });
  }

  function switchView(viewName) {
    document.querySelectorAll('.app-tab').forEach((tab) => {
      const active = tab.dataset.view === viewName;
      tab.classList.toggle('is-active', active);
      if (active) tab.setAttribute('aria-current', 'page');
      else tab.removeAttribute('aria-current');
    });

    document.querySelectorAll('.view').forEach((panel) => {
      const active = panel.dataset.viewPanel === viewName;
      panel.classList.toggle('is-active', active);
      panel.hidden = !active;
    });

    if (viewName === 'calendar') renderCalendar();
    if (viewName === 'journal') renderJournal();
    if (viewName === 'notes') renderNotes();
  }

  function renderProfile() {
    const label = document.getElementById('user-label');
    const avatar = document.getElementById('user-avatar');
    const heading = document.getElementById('today-heading');
    if (label) label.textContent = state.userName;
    if (avatar) avatar.textContent = (state.userName[0] || 'A').toUpperCase();
    if (heading) heading.textContent = `Welcome back, ${state.userName} 🌿`;
  }

  /* ========================================================================
     2. Battery Switcher, Digital Garden & Rail Actions
     ======================================================================== */
  function initRail() {
    document.querySelectorAll('.battery-option').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.energy = btn.dataset.energy;
        state.showAllTasks = false;
        document.body.setAttribute('data-energy-aura', state.energy);
        const nudgeEl = document.getElementById('spark-nudge');
        if (nudgeEl) nudgeEl.textContent = SPARK_NUDGES[state.energy] || SPARK_NUDGES.steady;
        saveState();
        renderRail();
        renderTasks();
        renderJournal();
      });
    });

    document.getElementById('show-all-tasks')?.addEventListener('click', () => {
      state.showAllTasks = !state.showAllTasks;
      saveState();
      renderRail();
      renderTasks();
    });

    document.getElementById('calm-focus-button')?.addEventListener('click', () => {
      state.calmFocus = !state.calmFocus;
      saveState();
      renderRail();
      renderTasks();
      showToast(state.calmFocus ? '🎯 Calm Focus on: showing up to 3 tasks' : 'Calm Focus off');
    });

    document.getElementById('winddown-button')?.addEventListener('click', () => {
      const doneCount = state.tasks.filter((t) => t.done).length;
      showToast(`🕊 Gentle Wind-Down: ${doneCount} completed today. Unfinished items roll forward softly.`);
    });

    const boostSlip = document.getElementById('boost-slip');
    const boostQuote = document.getElementById('boost-quote');
    document.getElementById('boost-button')?.addEventListener('click', () => {
      if (!boostSlip || !boostQuote) return;
      boostQuote.textContent = BOOST_FORTUNES[Math.floor(Math.random() * BOOST_FORTUNES.length)];
      boostSlip.hidden = false;
    });

    document.getElementById('boost-close')?.addEventListener('click', () => {
      if (boostSlip) boostSlip.hidden = true;
    });

    document.getElementById('boost-speak')?.addEventListener('click', () => {
      if ('speechSynthesis' in window && boostQuote) {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(boostQuote.textContent);
        utter.rate = 0.94;
        window.speechSynthesis.speak(utter);
      } else {
        showToast('Speech synthesis is unavailable in this browser.');
      }
    });
  }

  function renderRail() {
    document.querySelectorAll('.battery-option').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.energy === state.energy);
    });

    const showAllBtn = document.getElementById('show-all-tasks');
    if (showAllBtn) {
      const activeCount = state.tasks.filter((t) => !t.done).length;
      showAllBtn.innerHTML = `${state.showAllTasks ? 'Filter by battery' : 'Show all tasks'} <span aria-hidden="true">${activeCount}</span>`;
    }

    const calmBtn = document.getElementById('calm-focus-button');
    if (calmBtn) calmBtn.setAttribute('aria-pressed', String(state.calmFocus));

    const stages = [
      { min: 0, icon: '🌱', name: 'New sprout' },
      { min: 40, icon: '🌿', name: 'Leafy fern' },
      { min: 90, icon: '🪴', name: 'Thriving houseplant' },
      { min: 150, icon: '🌳', name: 'Calm oak' }
    ];
    const stage = [...stages].reverse().find((s) => state.xp >= s.min) || stages[0];
    const plantEl = document.getElementById('garden-plant');
    const nameEl = document.getElementById('garden-name');
    const xpLabel = document.getElementById('xp-label');
    const xpBar = document.getElementById('xp-bar');
    const xpTrack = document.querySelector('.xp-track');

    if (plantEl) plantEl.textContent = stage.icon;
    if (nameEl) nameEl.textContent = stage.name;
    if (xpLabel) xpLabel.textContent = `${state.xp} XP · growing gently`;
    if (xpBar) xpBar.style.width = `${Math.min(100, (state.xp / 150) * 100)}%`;
    if (xpTrack) xpTrack.setAttribute('aria-valuenow', String(Math.min(150, state.xp)));
  }

  /* ========================================================================
     3. Today View: Date, Daily Spark & Tasks
     ======================================================================== */
  function initToday() {
    const dateEl = document.getElementById('today-date');
    const now = new Date();
    if (dateEl) {
      dateEl.textContent = now.toLocaleDateString(undefined, {
        weekday: 'long',
        month: 'long',
        day: 'numeric'
      });
    }

    const hour = now.getHours();
    const owlMsg = document.getElementById('night-owl-message');
    if (owlMsg && (hour >= 22 || hour < 5)) {
      owlMsg.hidden = false;
      owlMsg.textContent = '🌙 Late hours detected—keep things light and rest when ready.';
    }

    const quoteEl = document.getElementById('daily-quote');
    if (quoteEl) {
      quoteEl.textContent = QUOTES[now.getDate() % QUOTES.length];
    }

    const nudgeEl = document.getElementById('spark-nudge');
    if (nudgeEl) {
      nudgeEl.textContent = SPARK_NUDGES[state.energy] || SPARK_NUDGES.steady;
    }

    const intentInput = document.getElementById('intent-input');
    if (intentInput) {
      intentInput.value = state.intent || '';
      intentInput.addEventListener('input', () => {
        state.intent = intentInput.value;
        saveState();
      });
    }

    const form = document.getElementById('task-form');
    const input = document.getElementById('task-input');
    const select = document.getElementById('energy-select');

    form?.addEventListener('submit', (e) => {
      e.preventDefault();
      const title = input.value.trim();
      if (!title) return;
      addTask(title, select.value);
      input.value = '';
    });

    document.getElementById('archive-done-button')?.addEventListener('click', () => {
      state.tasks = state.tasks.filter((t) => !t.done);
      saveState();
      renderTasks();
      renderRail();
      showToast('Completed tasks tucked away.');
    });
  }

  function addTask(title, energy = 'steady') {
    state.tasks.unshift({
      id: 't_' + Date.now(),
      title,
      energy,
      done: false,
      createdDate: todayISO()
    });
    saveState();
    renderTasks();
    renderRail();
  }

  function renderTasks() {
    const listEl = document.getElementById('task-list');
    const emptyEl = document.getElementById('empty-tasks');
    const archiveBtn = document.getElementById('archive-done-button');
    const callout = document.getElementById('focus-callout');
    const calloutText = document.getElementById('callout-text');
    const calloutMeta = document.getElementById('callout-meta');
    const progressInd = document.getElementById('progress-indicator');
    const taskSummary = document.getElementById('task-summary');

    if (!listEl) return;

    const energyRank = { low: 1, steady: 2, deep: 3 };
    const currentRank = energyRank[state.energy] || 2;

    let visible = state.tasks.filter((t) => {
      if (state.showAllTasks) return true;
      return (energyRank[t.energy] || 2) <= currentRank;
    });

    if (state.calmFocus) {
      visible = visible.filter((t) => !t.done).slice(0, 3);
    }

    const doneTotal = state.tasks.filter((t) => t.done).length;
    if (archiveBtn) archiveBtn.hidden = doneTotal === 0;

    if (progressInd) {
      progressInd.textContent = doneTotal === 0
        ? '🌱 A gentle beginning'
        : `🌿 ${doneTotal} small win${doneTotal === 1 ? '' : 's'} today`;
    }
    if (taskSummary) {
      taskSummary.textContent = `${visible.length} surfaced for ${state.energy} mode`;
    }

    if (callout && calloutText && calloutMeta) {
      if (state.calmFocus) {
        callout.hidden = false;
        calloutText.textContent = '🎯 Calm Focus active — only your top 3 matching tasks are shown.';
        calloutMeta.textContent = 'Press C to exit';
      } else if (!state.showAllTasks && visible.length < state.tasks.length) {
        callout.hidden = false;
        calloutText.textContent = `Filtered to fit your ${state.energy} battery.`;
        calloutMeta.textContent = `${state.tasks.length - visible.length} higher-energy hidden`;
      } else {
        callout.hidden = true;
      }
    }

    listEl.innerHTML = '';
    if (visible.length === 0) {
      if (emptyEl) emptyEl.hidden = false;
      return;
    }
    if (emptyEl) emptyEl.hidden = true;

    const labels = {
      low: '🪫 Low battery',
      steady: '⚡ Steady flow',
      deep: '🚀 Deep focus'
    };

    visible.forEach((task) => {
      const row = document.createElement('div');
      row.className = 'task-item' + (task.done ? ' is-done' : '');

      const check = document.createElement('button');
      check.type = 'button';
      check.className = 'task-check';
      check.setAttribute('aria-label', task.done ? 'Mark incomplete' : 'Complete task');
      check.textContent = task.done ? '✓' : '';
      check.addEventListener('click', () => {
        task.done = !task.done;
        if (task.done) {
          task.completedDate = todayISO();
          state.xp += 10;
          spawnSparks(check);
          showToast('🌿 +10 XP — gentle progress!');
        }
        saveState();
        renderTasks();
        renderRail();
      });

      const titleSpan = document.createElement('span');
      titleSpan.className = 'task-title';
      titleSpan.textContent = task.title;

      const tag = document.createElement('span');
      tag.className = `energy-pill-tag is-${task.energy}`;
      tag.textContent = labels[task.energy] || labels.steady;

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'icon-button';
      delBtn.setAttribute('aria-label', 'Remove task');
      delBtn.textContent = '×';
      delBtn.addEventListener('click', () => {
        state.tasks = state.tasks.filter((t) => t.id !== task.id);
        saveState();
        renderTasks();
        renderRail();
      });

      row.append(check, titleSpan, tag, delBtn);
      listEl.appendChild(row);
    });
  }

  /* ========================================================================
     4. Paper Calendar View
     ======================================================================== */
  function initCalendar() {
    document.getElementById('calendar-prev')?.addEventListener('click', () => {
      calendarCursor.setMonth(calendarCursor.getMonth() - 1);
      renderCalendar();
    });

    document.getElementById('calendar-next')?.addEventListener('click', () => {
      calendarCursor.setMonth(calendarCursor.getMonth() + 1);
      renderCalendar();
    });

    document.getElementById('calendar-current')?.addEventListener('click', () => {
      calendarCursor = new Date();
      calendarCursor.setDate(1);
      renderCalendar();
    });

    document.querySelectorAll('.stamp-picker button').forEach((btn) => {
      if (btn.dataset.stamp === activeStamp) btn.classList.add('is-active');
      btn.addEventListener('click', () => {
        activeStamp = btn.dataset.stamp;
        document.querySelectorAll('.stamp-picker button').forEach((b) => {
          b.classList.toggle('is-active', b === btn);
        });
      });
    });
  }

  function renderCalendar() {
    const monthLabel = document.getElementById('calendar-month-label');
    const grid = document.getElementById('calendar-grid');
    const looseList = document.getElementById('loose-note-list');
    if (!grid || !looseList) return;

    const year = calendarCursor.getFullYear();
    const month = calendarCursor.getMonth();

    if (monthLabel) {
      monthLabel.textContent = calendarCursor.toLocaleDateString(undefined, {
        month: 'long',
        year: 'numeric'
      });
    }

    looseList.innerHTML = '';
    state.stickyNotes
      .filter((n) => !n.date)
      .forEach((note) => {
        looseList.appendChild(createStickyEl(note));
      });

    const addStickyBtn = document.createElement('button');
    addStickyBtn.type = 'button';
    addStickyBtn.className = 'secondary-button';
    addStickyBtn.textContent = '+ Sticky note';
    addStickyBtn.addEventListener('click', () => {
      const txt = prompt('Write a short sticky note:');
      if (txt && txt.trim()) {
        state.stickyNotes.push({ id: 's_' + Date.now(), text: txt.trim().slice(0, 60), date: null });
        saveState();
        renderCalendar();
      }
    });
    looseList.appendChild(addStickyBtn);

    grid.innerHTML = '';
    ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].forEach((dow) => {
      const head = document.createElement('div');
      head.className = 'calendar-dow';
      head.textContent = dow;
      grid.appendChild(head);
    });

    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const todayStr = todayISO();

    for (let i = 0; i < firstDay; i++) {
      const empty = document.createElement('div');
      empty.className = 'calendar-cell is-empty';
      grid.appendChild(empty);
    }

    const stampIcons = { done: '🌿 DONE', flow: '✨ FLOW', rest: '🕊 REST' };

    for (let day = 1; day <= daysInMonth; day++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const cell = document.createElement('div');
      cell.className = 'calendar-cell' + (dateStr === todayStr ? ' is-today' : '');

      const top = document.createElement('div');
      top.className = 'calendar-cell-top';
      const num = document.createElement('span');
      num.textContent = String(day);
      top.appendChild(num);

      if (state.stamps[dateStr]) {
        const st = document.createElement('span');
        st.className = 'cell-stamp';
        st.textContent = stampIcons[state.stamps[dateStr]] || '';
        top.appendChild(st);
      }

      const notesWrap = document.createElement('div');
      notesWrap.className = 'cell-notes';
      state.stickyNotes
        .filter((n) => n.date === dateStr)
        .forEach((note) => notesWrap.appendChild(createStickyEl(note)));

      cell.append(top, notesWrap);

      cell.addEventListener('dragover', (e) => e.preventDefault());
      cell.addEventListener('drop', (e) => {
        e.preventDefault();
        const id = e.dataTransfer?.getData('text/plain') || selectedStickyId;
        moveSticky(id, dateStr);
      });

      cell.addEventListener('click', (e) => {
        if (e.target.closest('.sticky-note')) return;
        if (selectedStickyId) {
          moveSticky(selectedStickyId, dateStr);
          selectedStickyId = null;
        } else {
          state.stamps[dateStr] = state.stamps[dateStr] === activeStamp ? null : activeStamp;
          saveState();
          renderCalendar();
        }
      });

      grid.appendChild(cell);
    }
  }

  function createStickyEl(note) {
    const el = document.createElement('button');
    el.type = 'button';
    el.draggable = true;
    el.className = 'sticky-note' + (selectedStickyId === note.id ? ' is-selected' : '');
    el.textContent = note.text;
    el.addEventListener('dragstart', (e) => {
      e.dataTransfer?.setData('text/plain', note.id);
    });
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      selectedStickyId = selectedStickyId === note.id ? null : note.id;
      renderCalendar();
    });
    return el;
  }

  function moveSticky(id, targetDate) {
    const note = state.stickyNotes.find((n) => n.id === id);
    if (!note) return;
    note.date = targetDate;
    saveState();
    renderCalendar();
  }

  /* ========================================================================
     5. Journal View
     ======================================================================== */
  function initJournal() {
    const dateInput = document.getElementById('journal-date');
    const entryArea = document.getElementById('journal-entry');
    const saveBtn = document.getElementById('journal-save');
    const statusEl = document.getElementById('journal-save-status');

    if (dateInput) {
      dateInput.value = todayISO();
      dateInput.addEventListener('change', renderJournal);
    }

    const persistEntry = () => {
      if (!dateInput || !entryArea) return;
      state.journals[dateInput.value] = entryArea.value;
      saveState();
      if (statusEl) statusEl.textContent = 'Saved on this device ✓';
    };

    entryArea?.addEventListener('input', () => {
      if (statusEl) statusEl.textContent = 'Saving…';
      persistEntry();
    });

    saveBtn?.addEventListener('click', () => {
      persistEntry();
      showToast('Reflection saved gently 🌿');
    });
  }

  function renderJournal() {
    const dateInput = document.getElementById('journal-date');
    const promptTitle = document.getElementById('journal-prompt-title');
    const energyBadge = document.getElementById('journal-energy-badge');
    const promptsWrap = document.getElementById('journal-prompts');
    const entryArea = document.getElementById('journal-entry');
    const logWrap = document.getElementById('journal-completed-log');

    const selectedDate = (dateInput && dateInput.value) || todayISO();
    const titles = {
      low: ['Low battery prompts', '🪫 Low battery'],
      steady: ['Steady flow prompts', '⚡ Steady flow'],
      deep: ['Deep focus prompts', '🚀 Deep focus']
    };
    const [heading, badge] = titles[state.energy] || titles.steady;

    if (promptTitle) promptTitle.textContent = heading;
    if (energyBadge) energyBadge.textContent = badge;

    if (promptsWrap) {
      promptsWrap.innerHTML = '';
      (JOURNAL_PROMPTS[state.energy] || JOURNAL_PROMPTS.steady).forEach((p) => {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'prompt-chip';
        chip.textContent = p;
        chip.addEventListener('click', () => {
          if (!entryArea) return;
          entryArea.value += (entryArea.value ? '\n\n' : '') + p + '\n';
          entryArea.focus();
          state.journals[selectedDate] = entryArea.value;
          saveState();
        });
        promptsWrap.appendChild(chip);
      });
    }

    if (entryArea) {
      entryArea.value = state.journals[selectedDate] || '';
    }

    if (logWrap) {
      const doneOnDate = state.tasks.filter((t) => t.done && t.completedDate === selectedDate);
      logWrap.innerHTML = doneOnDate.length
        ? doneOnDate.map((t) => `<div class="completed-log-item">✓ ${escapeHTML(t.title)}</div>`).join('')
        : '<p class="rail-note">No tasks logged on this date yet—rest counts too.</p>';
    }
  }

  /* ========================================================================
     6. Index-Card Markdown Notes View
     ======================================================================== */
  function initNotes() {
    const titleInput = document.getElementById('note-title');
    const tldrInput = document.getElementById('note-tldr');
    const contentArea = document.getElementById('note-content');
    const tagFilter = document.getElementById('note-tag-filter');

    document.getElementById('new-note-button')?.addEventListener('click', () => {
      const newNote = {
        id: 'n_' + Date.now(),
        title: 'Untitled index card',
        tldr: '',
        content: ''
      };
      state.notes.unshift(newNote);
      state.activeNoteId = newNote.id;
      saveState();
      renderNotes();
    });

    const updateActiveNote = () => {
      const note = state.notes.find((n) => n.id === state.activeNoteId);
      if (!note) return;
      if (titleInput) note.title = titleInput.value;
      if (tldrInput) note.tldr = tldrInput.value;
      if (contentArea) note.content = contentArea.value;
      saveState();
      renderNotePreview(note.content);
      renderNotesList();
    };

    titleInput?.addEventListener('input', updateActiveNote);
    tldrInput?.addEventListener('input', updateActiveNote);
    contentArea?.addEventListener('input', updateActiveNote);
    tagFilter?.addEventListener('input', renderNotesList);

    document.getElementById('highlight-to-task')?.addEventListener('click', () => {
      if (!contentArea) return;
      const start = contentArea.selectionStart;
      const end = contentArea.selectionEnd;
      const selected = contentArea.value.slice(start, end).trim();
      if (!selected) {
        showToast('Highlight a phrase in your note first.');
        return;
      }
      addTask(selected.slice(0, 180), state.energy);
      showToast(`Added to Today (${state.energy}) ↗`);
    });

    document.getElementById('delete-note-button')?.addEventListener('click', () => {
      if (state.notes.length <= 1) {
        showToast('Keep at least one index card in your deck.');
        return;
      }
      state.notes = state.notes.filter((n) => n.id !== state.activeNoteId);
      state.activeNoteId = state.notes[0].id;
      saveState();
      renderNotes();
      showToast('Index card removed.');
    });
  }

  function renderNotes() {
    renderNotesList();
    const note = state.notes.find((n) => n.id === state.activeNoteId) || state.notes[0];
    if (!note) return;
    state.activeNoteId = note.id;

    const titleInput = document.getElementById('note-title');
    const tldrInput = document.getElementById('note-tldr');
    const contentArea = document.getElementById('note-content');

    if (titleInput) titleInput.value = note.title;
    if (tldrInput) tldrInput.value = note.tldr || '';
    if (contentArea) contentArea.value = note.content || '';
    renderNotePreview(note.content || '');
  }

  function renderNotesList() {
    const listWrap = document.getElementById('notes-list');
    const countEl = document.getElementById('notes-count');
    const filterVal = (document.getElementById('note-tag-filter')?.value || '').trim().toLowerCase();
    if (!listWrap) return;

    const filtered = state.notes.filter((n) => {
      if (!filterVal) return true;
      return `${n.title} ${n.tldr} ${n.content}`.toLowerCase().includes(filterVal);
    });

    if (countEl) countEl.textContent = `${filtered.length} card${filtered.length === 1 ? '' : 's'}`;

    listWrap.innerHTML = '';
    filtered.forEach((note) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'note-card-item' + (note.id === state.activeNoteId ? ' is-active' : '');
      btn.innerHTML = `<strong>${escapeHTML(note.title || 'Untitled')}</strong><small>${escapeHTML(note.tldr || 'No TL;DR yet')}</small>`;
      btn.addEventListener('click', () => {
        state.activeNoteId = note.id;
        renderNotes();
      });
      listWrap.appendChild(btn);
    });
  }

  function renderNotePreview(md) {
    const preview = document.getElementById('note-preview');
    if (!preview) return;
    const html = escapeHTML(md)
      .replace(/^### (.+)$/gm, '<h4>$1</h4>')
      .replace(/^## (.+)$/gm, '<h3>$1</h3>')
      .replace(/^# (.+)$/gm, '<h2>$1</h2>')
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.+?)\*/g, '<em>$1</em>')
      .replace(/(#[a-zA-Z0-9_-]+)/g, '<span class="energy-pill-tag is-steady">$1</span>')
      .replace(/\n/g, '<br>');
    preview.innerHTML = html || '<span class="rail-note">Nothing written yet…</span>';
  }

  /* ========================================================================
     7. Offline Lo-Fi Radio & Web Audio Soundscapes
     ======================================================================== */
  function unlockChiptuneOption() {
    const opt = document.getElementById('chiptune-option');
    if (opt) opt.hidden = false;
  }

  function initRadio() {
    if (state.chiptuneUnlocked) unlockChiptuneOption();

    const toggleBtn = document.getElementById('radio-toggle');
    const closeBtn = document.getElementById('radio-close');
    const dock = document.getElementById('radio-dock');
    const playBtn = document.getElementById('radio-play');
    const selectEl = document.getElementById('sound-select');
    const volEl = document.getElementById('radio-volume');
    const statusEl = document.getElementById('radio-status');

    const setDockOpen = (open) => {
      if (!dock || !toggleBtn) return;
      dock.setAttribute('aria-hidden', String(!open));
      toggleBtn.setAttribute('aria-expanded', String(open));
    };

    toggleBtn?.addEventListener('click', () => {
      const isClosed = dock?.getAttribute('aria-hidden') !== 'false';
      setDockOpen(isClosed);
    });

    closeBtn?.addEventListener('click', () => setDockOpen(false));

    const stopSound = () => {
      clearInterval(chiptuneTimer);
      chiptuneTimer = null;
      activeNodes.forEach((n) => {
        try { n.stop?.(); n.disconnect?.(); } catch {}
      });
      activeNodes = [];
      isPlayingAudio = false;
      if (playBtn) playBtn.textContent = 'Play';
      if (statusEl) statusEl.textContent = 'Paused. Ready whenever you want gentle background sound.';
    };

    const startSound = () => {
      stopSound();
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;
      if (!audioCtx) audioCtx = new AudioContextClass();
      if (audioCtx.state === 'suspended') audioCtx.resume();

      const gain = audioCtx.createGain();
      gain.gain.value = (Number(volEl?.value || 35) / 100) * 0.25;
      gain.connect(audioCtx.destination);
      activeNodes.push(gain);

      const mode = selectEl?.value || 'brown';
      if (mode === 'brown' || mode === 'rain') {
        const bufferSize = audioCtx.sampleRate * 2;
        const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
        const data = buffer.getChannelData(0);
        let lastOut = 0;
        for (let i = 0; i < bufferSize; i++) {
          const white = Math.random() * 2 - 1;
          if (mode === 'brown') {
            data[i] = (lastOut + 0.02 * white) / 1.02;
            lastOut = data[i];
            data[i] *= 3.2;
          } else {
            data[i] = white * 0.45;
          }
        }
        const noise = audioCtx.createBufferSource();
        noise.buffer = buffer;
        noise.loop = true;

        const filter = audioCtx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = mode === 'brown' ? 320 : 1200;

        noise.connect(filter);
        filter.connect(gain);
        noise.start();
        activeNodes.push(noise, filter);
      } else if (mode === 'chiptune') {
        const notes = [261.63, 329.63, 392.0, 493.88, 392.0, 329.63];
        let step = 0;
        const osc = audioCtx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.value = notes[0];
        osc.connect(gain);
        osc.start();
        activeNodes.push(osc);
        chiptuneTimer = setInterval(() => {
          step = (step + 1) % notes.length;
          osc.frequency.setValueAtTime(notes[step], audioCtx.currentTime);
        }, 420);
      } else {
        // Warm ambient chord pads
        [220, 277.18, 329.63].forEach((freq) => {
          const osc = audioCtx.createOscillator();
          osc.type = 'sine';
          osc.frequency.value = freq;
          osc.connect(gain);
          osc.start();
          activeNodes.push(osc);
        });
      }

      isPlayingAudio = true;
      if (playBtn) playBtn.textContent = 'Pause';
      if (statusEl) statusEl.textContent = `Playing offline ${mode} soundscape…`;
    };

    playBtn?.addEventListener('click', () => {
      if (isPlayingAudio) stopSound();
      else startSound();
    });

    selectEl?.addEventListener('change', () => {
      if (isPlayingAudio) startSound();
    });

    volEl?.addEventListener('input', () => {
      if (activeNodes[0] && activeNodes[0].gain) {
        activeNodes[0].gain.value = (Number(volEl.value) / 100) * 0.25;
      }
    });

    const savePlaylistBtn = document.getElementById('save-playlist');
    const urlInput = document.getElementById('playlist-url');
    const renderPlaylists = () => {
      const wrap = document.getElementById('playlist-list');
      if (!wrap) return;
      wrap.innerHTML = state.playlists
        .map((url, idx) => `<div style="display:flex;justify-content:space-between;align-items:center;"><a href="${escapeHTML(url)}" target="_blank" rel="noopener noreferrer">Saved playlist #${idx + 1}</a><button type="button" class="icon-button" data-del-pl="${idx}">×</button></div>`)
        .join('');
      wrap.querySelectorAll('[data-del-pl]').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.playlists.splice(Number(btn.dataset.delPl), 1);
          saveState();
          renderPlaylists();
        });
      });
    };
    renderPlaylists();

    savePlaylistBtn?.addEventListener('click', () => {
      const val = urlInput?.value.trim();
      if (!val) return;
      state.playlists.push(val);
      urlInput.value = '';
      saveState();
      renderPlaylists();
    });
  }

  /* ========================================================================
     8. Global Keyboard Shortcuts
     ======================================================================== */
  function initShortcuts() {
    window.addEventListener('keydown', (e) => {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const key = e.key.toLowerCase();
      if (key === 'n') {
        e.preventDefault();
        switchView('today');
        document.getElementById('task-input')?.focus();
      } else if (key === 'c') {
        document.getElementById('calm-focus-button')?.click();
      } else if (key === '1') {
        document.querySelector('.battery-option[data-energy="low"]')?.click();
      } else if (key === '2') {
        document.querySelector('.battery-option[data-energy="steady"]')?.click();
      } else if (key === '3') {
        document.querySelector('.battery-option[data-energy="deep"]')?.click();
      } else if (key === '4') {
        document.getElementById('show-all-tasks')?.click();
      } else if (key === 'p') {
        switchView('calendar');
      } else if (key === 'd') {
        document.getElementById('theme-toggle')?.click();
      } else if (key === 'q') {
        document.getElementById('boost-button')?.click();
      } else if (key === 'm') {
        document.getElementById('radio-toggle')?.click();
      }
    });
  }

  /* ========================================================================
     Boot Application
     ======================================================================== */
  document.addEventListener('DOMContentLoaded', () => {
    document.body.setAttribute('data-energy-aura', state.energy);
    initThemeAndHeader();
    initRail();
    initToday();
    initCalendar();
    initJournal();
    initNotes();
    initRadio();
    initShortcuts();

    renderProfile();
    renderRail();
    renderTasks();
  });
})();
