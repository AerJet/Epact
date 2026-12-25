/* ==========================================================================
   EPACT — MONOCHROME NOTION & EVERNOTE-BOARD WORKSPACE ENGINE
   ========================================================================== */

(function () {
  'use strict';

  const STORAGE_KEY = 'epact_v2_state';
  const THEME_KEY = 'epact_v2_theme';
  const SCRATCHPAD_KEY = 'epact_v2_scratchpad';
  const SIDEBAR_KEY = 'epact_v2_sidebar_collapsed';

  const todayISO = () => new Date().toISOString().slice(0, 10);

  const defaultState = {
    userName: 'Aerjet',
    energy: 'steady',
    showAllTasks: false,
    calmFocus: false,
    xp: 25,
    intentByDate: {},
    tasks: [
      {
        id: 't-welcome-1',
        text: 'Take three slow breaths before opening your inbox',
        energy: 'low',
        done: false,
        date: todayISO(),
        completedDate: null
      },
      {
        id: 't-welcome-2',
        text: 'Draft the outline for your main priority today',
        energy: 'steady',
        done: false,
        date: todayISO(),
        completedDate: null
      },
      {
        id: 't-welcome-3',
        text: 'Deep focus block: 25 minutes with zero notifications',
        energy: 'deep',
        done: false,
        date: todayISO(),
        completedDate: null
      }
    ],
    calendarStamps: {},
    stickyNotes: [
      { id: 'sn-1', text: 'Gentle walk outside', date: null },
      { id: 'sn-2', text: 'Read 10 pages', date: null },
      { id: 'sn-3', text: 'Rest & recharge', date: null }
    ],
    journals: {},
    notes: [
      {
        id: 'n-1',
        title: 'Scratchpad & Ideas',
        tldr: '#ideas #daily',
        content: 'Write freely on this full-bleed board.\n\nUse #tags to organize thoughts, or highlight any line and click "Selection → Task ↗" in the top bar.',
        updatedAt: Date.now()
      }
    ],
    activeNoteId: 'n-1'
  };

  let state = loadState();
  let activeView = 'today';
  let calendarCursor = new Date();
  let selectedStamp = null;
  let selectedStickyId = null;
  let breathInterval = null;

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return structuredClone(defaultState);
      return Object.assign(structuredClone(defaultState), JSON.parse(raw));
    } catch (e) {
      return structuredClone(defaultState);
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {}
  }

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  function showToast(msg) {
    const toast = $('#toast');
    if (!toast) return;
    toast.textContent = msg;
    toast.hidden = false;
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => { toast.hidden = true; }, 2800);
  }

  /* ========================================================================
     1. COLLAPSIBLE SIDEBAR & THEME
     ======================================================================== */
  function initSidebar() {
    const shell = $('#workspace-shell');
    const toggle = $('#sidebar-toggle');
    if (!shell || !toggle) return;

    const apply = (collapsed) => {
      shell.classList.toggle('is-collapsed', collapsed);
      document.body.classList.toggle('sidebar-collapsed', collapsed);
      document.body.classList.toggle('is-rail-collapsed', collapsed);
      toggle.setAttribute('aria-expanded', String(!collapsed));
      localStorage.setItem(SIDEBAR_KEY, collapsed ? '1' : '0');
    };

    apply(localStorage.getItem(SIDEBAR_KEY) === '1');
    toggle.addEventListener('click', () => {
      apply(!shell.classList.contains('is-collapsed'));
    });
  }

  function initTheme() {
    const btn = $('#theme-toggle');
    const label = $('#theme-label');

    const sync = () => {
      const dark = document.documentElement.getAttribute('data-theme') === 'dark';
      if (label) label.textContent = dark ? 'Light' : 'Dark';
    };

    sync();
    btn?.addEventListener('click', () => {
      const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      localStorage.setItem(THEME_KEY, next);
      sync();
    });
  }

  function renderProfile() {
    const label = $('#user-label');
    const avatar = $('#user-avatar');
    const heading = $('#today-heading');
    const name = state.userName || 'Friend';
    if (label) label.textContent = name;
    if (avatar) avatar.textContent = name.charAt(0).toUpperCase();
    if (heading) heading.innerHTML = `Welcome back, ${name} <span class="green-emoji">🌿</span>`;
  }

  function initProfile() {
    renderProfile();
    $('#profile-button')?.addEventListener('click', () => {
      const next = prompt('How should Epact address you?', state.userName || 'Aerjet');
      if (next && next.trim()) {
        state.userName = next.trim().slice(0, 32);
        saveState();
        renderProfile();
      }
    });
  }

  /* ========================================================================
     2. VIEW NAVIGATION
     ======================================================================== */
  function switchView(viewName) {
    activeView = viewName;
    document.body.classList.toggle('is-notes-board', viewName === 'notes');

    $$('.app-tab').forEach((tab) => {
      const match = tab.dataset.view === viewName;
      tab.classList.toggle('is-active', match);
      if (match) tab.setAttribute('aria-current', 'page');
      else tab.removeAttribute('aria-current');
    });

    $$('[data-view-panel]').forEach((panel) => {
      const match = panel.dataset.viewPanel === viewName;
      panel.hidden = !match;
      panel.classList.toggle('is-active', match);
    });

    if (viewName === 'calendar') renderCalendar();
    if (viewName === 'journal') renderJournal();
    if (viewName === 'notes') renderNotes();
  }

  /* ========================================================================
     3. ENERGY MODES & SANCTUARY
     ======================================================================== */
  const SPARK_CONTENT = {
    low: {
      nudge: 'Protect your energy. One tiny win is plenty.',
      quote: 'Rest is productive when your battery is low.',
      badge: '🪫 Low battery',
      prompts: [
        'What can I gently let go of today?',
        'One tiny thing that would feel good to finish:',
        'How can I be kind to my body right now?'
      ]
    },
    steady: {
      nudge: 'Make room for what matters at a comfortable pace.',
      quote: 'A small win is still a win.',
      badge: '⚡ Steady flow',
      prompts: [
        'What gave me quiet momentum today?',
        'One thing I noticed or appreciated:',
        'What is enough for today?'
      ]
    },
    deep: {
      nudge: 'Channel your clarity into unhurried deep work.',
      quote: 'Depth comes from presence, not rush.',
      badge: '🚀 Deep focus',
      prompts: [
        'What problem or creation absorbed my focus today?',
        'What insight do I want to carry forward?',
        'How will I decompress after deep work?'
      ]
    }
  };

  function setEnergy(mode) {
    if (!SPARK_CONTENT[mode]) return;
    state.energy = mode;
    document.body.setAttribute('data-energy-aura', mode);

    $$('.battery-option').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.energy === mode);
    });

    const select = $('#energy-select');
    if (select) select.value = mode;

    const info = SPARK_CONTENT[mode];
    if ($('#spark-nudge')) $('#spark-nudge').textContent = info.nudge;
    if ($('#daily-quote')) $('#daily-quote').textContent = info.quote;

    saveState();
    renderTasks();
    if (activeView === 'journal') renderJournal();
  }

  function renderGarden() {
    const stages = [
      { min: 0, icon: '🌱', name: 'New sprout' },
      { min: 40, icon: '🌿', name: 'Young fern' },
      { min: 90, icon: '🪴', name: 'Thriving plant' },
      { min: 150, icon: '🌳', name: 'Sanctuary tree' }
    ];
    let current = stages[0];
    for (const s of stages) {
      if (state.xp >= s.min) current = s;
    }

    if ($('#garden-visual')) $('#garden-visual').textContent = current.icon;
    if ($('#garden-name')) $('#garden-name').textContent = current.name;
    if ($('#xp-label')) $('#xp-label').textContent = `${state.xp} XP`;
    const pct = Math.min(100, Math.round((state.xp % 150) / 1.5) || (state.xp >= 150 ? 100 : 0));
    if ($('#xp-bar')) $('#xp-bar').style.width = `${pct}%`;
  }

  function addXP(amount) {
    state.xp = (state.xp || 0) + amount;
    saveState();
    renderGarden();
  }

  /* ========================================================================
     4. TODAY VIEW & FLAT TASKS
     ======================================================================== */
  function initTodayHeader() {
    const dateEl = $('#today-date');
    if (dateEl) {
      dateEl.textContent = new Date().toLocaleDateString(undefined, {
        weekday: 'long',
        month: 'long',
        day: 'numeric'
      });
    }

    const intentInput = $('#intent-input');
    if (intentInput) {
      intentInput.value = state.intentByDate[todayISO()] || '';
      intentInput.addEventListener('input', () => {
        state.intentByDate[todayISO()] = intentInput.value;
        saveState();
      });
    }
  }

  const energyWeight = (e) => (e === 'low' ? 1 : e === 'steady' ? 2 : 3);

  function renderTasks() {
    const list = $('#task-list');
    const empty = $('#empty-tasks');
    const badge = $('#all-tasks-badge');
    const archiveBtn = $('#archive-done-button');
    const progressEl = $('#progress-indicator');
    const summaryEl = $('#task-summary');
    const callout = $('#focus-callout');

    if (!list) return;

    const todayTasks = state.tasks.filter((t) => !t.archived);
    if (badge) badge.textContent = String(todayTasks.length);

    const maxWeight = energyWeight(state.energy);
    let visible = state.showAllTasks
      ? todayTasks
      : todayTasks.filter((t) => energyWeight(t.energy) <= maxWeight || t.done);

    if (state.calmFocus) {
      visible = visible.filter((t) => !t.done).slice(0, 3);
      if (callout) {
        callout.hidden = false;
        $('#callout-text').textContent = 'Calm Focus — showing up to 3 priorities.';
        $('#callout-meta').textContent = 'Press C to exit';
      }
    } else if (callout) {
      callout.hidden = true;
    }

    const doneCount = todayTasks.filter((t) => t.done).length;
    if (archiveBtn) archiveBtn.hidden = doneCount === 0;

    if (progressEl && summaryEl) {
      progressEl.textContent = doneCount === 0
        ? '🌱 A gentle beginning'
        : `🌿 ${doneCount} ${doneCount === 1 ? 'win' : 'wins'} today`;
      summaryEl.textContent = doneCount === 0 ? 'Your list, at your pace' : 'Every step counts';
    }

    list.innerHTML = '';
    if (empty) empty.hidden = visible.length > 0;

    const badges = { low: '🪫 Low', steady: '⚡ Steady', deep: '🚀 Deep' };

    visible.forEach((task) => {
      const row = document.createElement('div');
      row.className = 'task-item';
      if (task.done) row.style.opacity = '0.5';

      const left = document.createElement('label');
      left.style.display = 'flex';
      left.style.alignItems = 'center';
      left.style.gap = '0.75rem';
      left.style.flex = '1';
      left.style.cursor = 'pointer';

      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = task.done;
      cb.style.width = '17px';
      cb.style.height = '17px';
      cb.style.accentColor = 'var(--green, #16a34a)';
      cb.addEventListener('change', () => {
        task.done = cb.checked;
        task.completedDate = task.done ? todayISO() : null;
        if (task.done) {
          addXP(15);
          showToast('Completed (+15 XP)');
        }
        saveState();
        renderTasks();
      });

      const title = document.createElement('span');
      title.textContent = task.text;
      if (task.done) title.style.textDecoration = 'line-through';
      left.append(cb, title);

      const right = document.createElement('div');
      right.style.display = 'flex';
      right.style.alignItems = 'center';
      right.style.gap = '0.5rem';

      const tag = document.createElement('span');
      tag.textContent = badges[task.energy] || '⚡ Steady';
      tag.style.fontSize = '0.76rem';
      tag.style.opacity = '0.7';

      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'icon-btn text-button';
      del.textContent = '×';
      del.setAttribute('aria-label', 'Delete task');
      del.addEventListener('click', () => {
        state.tasks = state.tasks.filter((t) => t.id !== task.id);
        saveState();
        renderTasks();
      });

      right.append(tag, del);
      row.append(left, right);
      list.appendChild(row);
    });
  }

  function addTask(text, energy = state.energy) {
    const clean = text.trim();
    if (!clean) return;
    state.tasks.unshift({
      id: `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      text: clean,
      energy,
      done: false,
      date: todayISO(),
      completedDate: null
    });
    saveState();
    renderTasks();
  }

  function initTasks() {
    $('#task-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const input = $('#task-input');
      if (!input) return;
      addTask(input.value, $('#energy-select')?.value || state.energy);
      input.value = '';
    });

    $('#show-all-tasks')?.addEventListener('click', () => {
      state.showAllTasks = !state.showAllTasks;
      $('#show-all-tasks').firstElementChild.textContent = state.showAllTasks ? 'Filter by energy' : 'Show all tasks';
      saveState();
      renderTasks();
    });

    $('#archive-done-button')?.addEventListener('click', () => {
      state.tasks.forEach((t) => { if (t.done) t.archived = true; });
      saveState();
      renderTasks();
      showToast('Archived completed tasks');
    });
  }

  /* ========================================================================
     5. CALENDAR
     ======================================================================== */
  function renderCalendar() {
    const grid = $('#calendar-grid');
    const monthLabel = $('#calendar-month-label');
    const looseList = $('#loose-note-list');
    if (!grid || !monthLabel) return;

    const year = calendarCursor.getFullYear();
    const month = calendarCursor.getMonth();
    monthLabel.textContent = calendarCursor.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });

    if (looseList) {
      looseList.innerHTML = '';
      state.stickyNotes.filter((n) => !n.date).forEach((note) => {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'btn-outline btn-xs secondary-button';
        chip.textContent = note.text;
        if (selectedStickyId === note.id) chip.style.borderColor = '#16a34a';
        chip.addEventListener('click', () => {
          selectedStickyId = selectedStickyId === note.id ? null : note.id;
          selectedStamp = null;
          renderCalendar();
        });
        looseList.appendChild(chip);
      });
    }

    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    grid.innerHTML = '';

    for (let i = 0; i < firstDay; i++) {
      const blank = document.createElement('div');
      blank.style.opacity = '0.4';
      grid.appendChild(blank);
    }

    const stamps = { done: '🌿 DONE', flow: '✨ FLOW', rest: '🕊 REST' };

    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const cell = document.createElement('div');
      cell.style.cursor = 'pointer';
      cell.style.display = 'flex';
      cell.style.flexDirection = 'column';
      cell.style.justifyContent = 'space-between';

      if (iso === todayISO()) {
        cell.style.boxShadow = 'inset 0 0 0 2px #16a34a';
      }

      const num = document.createElement('strong');
      num.textContent = String(d);
      num.style.fontSize = '0.82rem';
      cell.appendChild(num);

      if (state.calendarStamps[iso] && stamps[state.calendarStamps[iso]]) {
        const badge = document.createElement('span');
        badge.textContent = stamps[state.calendarStamps[iso]];
        badge.style.fontSize = '0.72rem';
        badge.style.fontWeight = '700';
        badge.style.color = '#16a34a';
        cell.appendChild(badge);
      }

      state.stickyNotes.filter((n) => n.date === iso).forEach((n) => {
        const tag = document.createElement('div');
        tag.textContent = n.text;
        tag.style.fontSize = '0.72rem';
        tag.style.padding = '0.15rem 0.35rem';
        tag.style.opacity = '0.85';
        cell.appendChild(tag);
      });

      cell.addEventListener('click', () => {
        if (selectedStickyId) {
          const sn = state.stickyNotes.find((n) => n.id === selectedStickyId);
          if (sn) sn.date = iso;
          selectedStickyId = null;
          saveState();
          renderCalendar();
          return;
        }
        if (selectedStamp) {
          state.calendarStamps[iso] = state.calendarStamps[iso] === selectedStamp ? null : selectedStamp;
          saveState();
          renderCalendar();
        } else if (state.calendarStamps[iso]) {
          delete state.calendarStamps[iso];
          saveState();
          renderCalendar();
        }
      });

      grid.appendChild(cell);
    }
  }

  function initCalendar() {
    $('#calendar-prev')?.addEventListener('click', () => {
      calendarCursor = new Date(calendarCursor.getFullYear(), calendarCursor.getMonth() - 1, 1);
      renderCalendar();
    });
    $('#calendar-next')?.addEventListener('click', () => {
      calendarCursor = new Date(calendarCursor.getFullYear(), calendarCursor.getMonth() + 1, 1);
      renderCalendar();
    });
    $('#calendar-current')?.addEventListener('click', () => {
      calendarCursor = new Date();
      renderCalendar();
    });
    $$('.stamp-picker button').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedStamp = selectedStamp === btn.dataset.stamp ? null : btn.dataset.stamp;
        selectedStickyId = null;
        $$('.stamp-picker button').forEach((b) => {
          b.style.borderColor = b.dataset.stamp === selectedStamp ? '#16a34a' : '';
        });
      });
    });
  }

  /* ========================================================================
     6. JOURNAL
     ======================================================================== */
  function renderJournal() {
    const dateInput = $('#journal-date');
    const entry = $('#journal-entry');
    const promptsBox = $('#journal-prompts');
    const badgeEl = $('#journal-energy-badge');
    const logEl = $('#journal-completed-log');

    if (!dateInput || !entry) return;
    if (!dateInput.value) dateInput.value = todayISO();
    const dateKey = dateInput.value;

    const info = SPARK_CONTENT[state.energy] || SPARK_CONTENT.steady;
    if (badgeEl) badgeEl.textContent = info.badge;

    if (promptsBox) {
      promptsBox.innerHTML = '';
      info.prompts.forEach((p) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'btn-outline btn-xs secondary-button';
        b.textContent = `+ ${p}`;
        b.addEventListener('click', () => {
          entry.value = `${entry.value ? entry.value + '\n\n' : ''}${p}\n`;
          entry.focus();
        });
        promptsBox.appendChild(b);
      });
    }

    entry.value = state.journals[dateKey] || '';

    if (logEl) {
      const completed = state.tasks.filter((t) => t.completedDate === dateKey);
      logEl.innerHTML = completed.length
        ? completed.map((t) => `<div><span>🌿 ${t.text}</span></div>`).join('')
        : '<p class="meta-muted">No completed tasks recorded on this date.</p>';
    }
  }

  function initJournal() {
    $('#journal-date')?.addEventListener('change', renderJournal);
    $('#journal-save')?.addEventListener('click', () => {
      const key = $('#journal-date')?.value || todayISO();
      state.journals[key] = $('#journal-entry')?.value || '';
      saveState();
      addXP(10);
      if ($('#journal-save-status')) $('#journal-save-status').textContent = 'Saved just now';
      showToast('Saved reflection (+10 XP)');
    });
  }

  /* ========================================================================
     7. FULL-BOARD EVERNOTE NOTES (NO CARDS)
     ======================================================================== */
  function renderSimpleMarkdown(md) {
    return md
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/^### (.*)$/gm, '<h4>$1</h4>')
      .replace(/^## (.*)$/gm, '<h3>$1</h3>')
      .replace(/^# (.*)$/gm, '<h2>$1</h2>')
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
      .replace(/(#\w+)/g, '<span style="color:#16a34a;font-weight:600;">$1</span>')
      .replace(/\n/g, '<br>');
  }

  function renderNotes() {
    const dropdown = $('#notes-dropdown');
    const list = $('#notes-list');
    const filter = ($('#note-tag-filter')?.value || '').trim().toLowerCase();
    const countEl = $('#notes-count');
    const titleInput = $('#note-title');
    const tldrInput = $('#note-tldr');
    const contentInput = $('#note-content');
    const preview = $('#note-preview');

    const filtered = state.notes.filter((n) => {
      if (!filter) return true;
      return `${n.title} ${n.tldr} ${n.content}`.toLowerCase().includes(filter);
    });

    if (countEl) countEl.textContent = `${filtered.length} ${filtered.length === 1 ? 'note' : 'notes'}`;

    const pool = filtered.length ? filtered : state.notes;

    if (dropdown) {
      dropdown.innerHTML = '';
      pool.forEach((note) => {
        const opt = document.createElement('option');
        opt.value = note.id;
        opt.textContent = note.title || 'Untitled note';
        if (note.id === state.activeNoteId) opt.selected = true;
        dropdown.appendChild(opt);
      });
    }

    if (list) {
      list.innerHTML = '';
      pool.forEach((note) => {
        const item = document.createElement('button');
        item.type = 'button';
        item.className = `note-list-item${note.id === state.activeNoteId ? ' is-active' : ''}`;
        item.innerHTML = `<strong>${note.title || 'Untitled note'}</strong><small>${note.tldr || note.content.slice(0, 50) || 'Blank page'}</small>`;
        item.addEventListener('click', () => {
          state.activeNoteId = note.id;
          renderNotes();
        });
        list.appendChild(item);
      });
    }

    const active = pool.find((n) => n.id === state.activeNoteId) || pool[0];
    if (active && titleInput && tldrInput && contentInput && preview) {
      state.activeNoteId = active.id;
      titleInput.value = active.title;
      tldrInput.value = active.tldr;
      contentInput.value = active.content;
      preview.innerHTML = renderSimpleMarkdown(active.content || '_Empty board_');
    }
  }

  function initNotes() {
    const syncActive = () => {
      const active = state.notes.find((n) => n.id === state.activeNoteId);
      if (!active) return;
      active.title = $('#note-title')?.value || '';
      active.tldr = $('#note-tldr')?.value || '';
      active.content = $('#note-content')?.value || '';
      active.updatedAt = Date.now();
      if ($('#note-preview')) $('#note-preview').innerHTML = renderSimpleMarkdown(active.content || '_Empty board_');
      if ($('#note-save-status')) $('#note-save-status').textContent = 'Saved locally';
      saveState();
    };

    $('#notes-dropdown')?.addEventListener('change', (e) => {
      state.activeNoteId = e.target.value;
      renderNotes();
    });

    $('#note-title')?.addEventListener('input', () => {
      syncActive();
      const opt = $(`#notes-dropdown option[value="${state.activeNoteId}"]`);
      if (opt) opt.textContent = $('#note-title')?.value || 'Untitled note';
    });
    $('#note-tldr')?.addEventListener('input', syncActive);
    $('#note-content')?.addEventListener('input', syncActive);
    $('#note-tag-filter')?.addEventListener('input', renderNotes);

    $('#new-note-button')?.addEventListener('click', () => {
      const id = `n-${Date.now()}`;
      state.notes.unshift({
        id,
        title: 'Untitled note',
        tldr: '',
        content: '',
        updatedAt: Date.now()
      });
      state.activeNoteId = id;
      saveState();
      renderNotes();
      $('#note-title')?.focus();
    });

    $('#delete-note-button')?.addEventListener('click', () => {
      if (state.notes.length <= 1) {
        showToast('Keep at least one note.');
        return;
      }
      state.notes = state.notes.filter((n) => n.id !== state.activeNoteId);
      state.activeNoteId = state.notes[0].id;
      saveState();
      renderNotes();
      showToast('Note deleted');
    });

    $('#highlight-to-task')?.addEventListener('click', () => {
      const area = $('#note-content');
      if (!area) return;
      const selected = area.value.slice(area.selectionStart, area.selectionEnd).trim();
      if (!selected) {
        showToast('Highlight text in the board first.');
        return;
      }
      addTask(selected, state.energy);
      showToast('Added selection to Tasks');
    });
  }

  /* ========================================================================
     8. RITUALS, AUDIO, SCRATCHPAD, TIMER & COMMAND PALETTE
     ======================================================================== */
  function toggleCalmFocus() {
    state.calmFocus = !state.calmFocus;
    $('#calm-focus-button')?.setAttribute('aria-pressed', String(state.calmFocus));
    saveState();
    renderTasks();
  }

  function openWindDown(open) {
    const modal = $('#winddown-modal');
    const phase = $('#breath-phase');
    if (!modal) return;
    modal.hidden = !open;
    clearInterval(breathInterval);
    if (open && phase) {
      let inhale = true;
      phase.textContent = 'Breathe in';
      breathInterval = setInterval(() => {
        inhale = !inhale;
        phase.textContent = inhale ? 'Breathe in' : 'Breathe out';
      }, 4000);
    }
  }

  const BOOST_QUOTES = [
    'You do not have to finish everything to be worthy of rest.',
    'Lower the bar until you can step over it effortlessly.',
    'Progress at 20% battery is still real progress.'
  ];

  function triggerBoost() {
    const slip = $('#boost-slip');
    const quote = $('#boost-quote');
    if (!slip || !quote) return;
    quote.textContent = BOOST_QUOTES[Math.floor(Math.random() * BOOST_QUOTES.length)];
    slip.hidden = false;
  }

  let audioCtx = null;
  let noiseNode = null;
  let gainNode = null;
  let isPlaying = false;

  function toggleAudio() {
    const playBtn = $('#radio-play');
    const status = $('#radio-status');
    const vol = Number($('#radio-volume')?.value || 35) / 100;

    if (isPlaying) {
      noiseNode?.disconnect();
      isPlaying = false;
      if (playBtn) playBtn.textContent = 'Play';
      if (status) status.textContent = 'Paused';
      return;
    }

    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    if (!audioCtx) audioCtx = new AudioContext();
    if (audioCtx.state === 'suspended') audioCtx.resume();

    const bufferSize = 2 * audioCtx.sampleRate;
    const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.02 * white) / 1.02;
      lastOut = data[i];
      data[i] *= 2.5;
    }

    noiseNode = audioCtx.createBufferSource();
    noiseNode.buffer = buffer;
    noiseNode.loop = true;

    gainNode = audioCtx.createGain();
    gainNode.gain.value = vol * 0.25;

    noiseNode.connect(gainNode);
    gainNode.connect(audioCtx.destination);
    noiseNode.start();

    isPlaying = true;
    if (playBtn) playBtn.textContent = 'Pause';
    if (status) status.textContent = 'Playing brown noise';
  }

  function initRituals() {
    $('#calm-focus-button')?.addEventListener('click', toggleCalmFocus);
    $('#winddown-button')?.addEventListener('click', () => openWindDown(true));
    $('#winddown-close')?.addEventListener('click', () => openWindDown(false));
    $('#winddown-done')?.addEventListener('click', () => openWindDown(false));
    $('#winddown-rollover')?.addEventListener('click', () => {
      openWindDown(false);
      showToast('Unfinished tasks moved to tomorrow');
    });

    $('#boost-button')?.addEventListener('click', triggerBoost);
    $('#boost-close')?.addEventListener('click', () => { $('#boost-slip').hidden = true; });
    $('#boost-speak')?.addEventListener('click', () => {
      const text = $('#boost-quote')?.textContent;
      if (text && 'speechSynthesis' in window) {
        window.speechSynthesis.speak(new SpeechSynthesisUtterance(text));
      }
    });

    const dock = $('#radio-dock');
    const toggleBtn = $('#radio-toggle');
    const setRadioOpen = (open) => {
      if (!dock) return;
      dock.setAttribute('aria-hidden', String(!open));
      toggleBtn?.setAttribute('aria-expanded', String(open));
    };

    toggleBtn?.addEventListener('click', () => setRadioOpen(dock?.getAttribute('aria-hidden') !== 'false'));
    $('#radio-close')?.addEventListener('click', () => setRadioOpen(false));
    $('#radio-play')?.addEventListener('click', toggleAudio);
    $('#radio-volume')?.addEventListener('input', (e) => {
      if (gainNode) gainNode.gain.value = (Number(e.target.value) / 100) * 0.25;
    });
  }

  function initScratchpad() {
    const drawer = $('#scratchpad-drawer');
    const toggle = $('#scratchpad-toggle');
    const close = $('#scratchpad-close');
    const area = $('#scratchpad-textarea');
    const clear = $('#scratchpad-clear');
    const status = $('#scratchpad-status');

    if (!drawer || !toggle || !area) return;
    area.value = localStorage.getItem(SCRATCHPAD_KEY) || '';

    const setOpen = (open) => {
      drawer.classList.toggle('is-open', open);
      drawer.setAttribute('aria-hidden', String(!open));
      if (open) setTimeout(() => area.focus(), 140);
    };

    toggle.addEventListener('click', () => setOpen(!drawer.classList.contains('is-open')));
    close?.addEventListener('click', () => setOpen(false));
    area.addEventListener('input', () => {
      localStorage.setItem(SCRATCHPAD_KEY, area.value);
      if (status) status.textContent = 'Saved';
    });
    clear?.addEventListener('click', () => {
      area.value = '';
      localStorage.removeItem(SCRATCHPAD_KEY);
      if (status) status.textContent = 'Cleared';
    });
  }

  function initDriftTimer() {
    const durations = [15, 25, 45];
    let idx = 1;
    let timerId = null;
    let remaining = 0;
    const btn = $('#focus-timer-toggle');
    const label = $('#focus-timer-label');
    const cycle = $('#focus-timer-cycle');

    if (!btn || !label || !cycle) return;

    const render = () => {
      label.textContent = timerId ? `~${Math.ceil(remaining / 60)}m` : `${durations[idx]}m`;
      btn.classList.toggle('is-running', Boolean(timerId));
    };

    cycle.addEventListener('click', () => {
      clearInterval(timerId);
      timerId = null;
      idx = (idx + 1) % durations.length;
      render();
    });

    btn.addEventListener('click', () => {
      if (timerId) {
        clearInterval(timerId);
        timerId = null;
        render();
        return;
      }
      remaining = durations[idx] * 60;
      render();
      timerId = setInterval(() => {
        remaining -= 1;
        if (remaining <= 0) {
          clearInterval(timerId);
          timerId = null;
          label.textContent = 'Done';
          btn.classList.remove('is-running');
          addXP(20);
          showToast('Focus block complete (+20 XP)');
          setTimeout(render, 3000);
        } else {
          render();
        }
      }, 1000);
    });
  }

  function initCommandPalette() {
    const overlay = $('#cmd-palette');
    const input = $('#cmd-input');
    const list = $('#cmd-list');
    if (!overlay || !input || !list) return;

    const commands = [
      { label: 'Toggle Sidebar', run: () => $('#sidebar-toggle')?.click() },
      { label: 'Go to Today', run: () => switchView('today') },
      { label: 'Go to Calendar', run: () => switchView('calendar') },
      { label: 'Go to Journal', run: () => switchView('journal') },
      { label: 'Go to Notes Board', run: () => switchView('notes') },
      { label: 'Energy: Low battery', run: () => setEnergy('low') },
      { label: 'Energy: Steady flow', run: () => setEnergy('steady') },
      { label: 'Energy: Deep focus', run: () => setEnergy('deep') },
      { label: 'Toggle Calm Focus', run: toggleCalmFocus },
      { label: 'Open Wind-Down', run: () => openWindDown(true) },
      { label: 'Toggle Scratchpad', run: () => $('#scratchpad-toggle')?.click() },
      { label: 'Toggle Dark / Light theme', run: () => $('#theme-toggle')?.click() }
    ];

    const renderCmds = (q = '') => {
      const term = q.trim().toLowerCase();
      list.innerHTML = '';
      commands
        .filter((c) => c.label.toLowerCase().includes(term))
        .forEach((cmd) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.textContent = cmd.label;
          btn.style.display = 'block';
          btn.style.width = '100%';
          btn.style.textAlign = 'left';
          btn.style.padding = '0.55rem 0.8rem';
          btn.style.border = '0';
          btn.style.background = 'transparent';
          btn.style.color = 'inherit';
          btn.style.cursor = 'pointer';
          btn.addEventListener('mouseenter', () => { btn.style.background = 'rgba(128,128,128,0.12)'; });
          btn.addEventListener('mouseleave', () => { btn.style.background = 'transparent'; });
          btn.addEventListener('click', () => {
            overlay.hidden = true;
            cmd.run();
          });
          list.appendChild(btn);
        });
    };

    const openPalette = () => {
      overlay.hidden = false;
      input.value = '';
      renderCmds('');
      setTimeout(() => input.focus(), 30);
    };

    $('#cmd-trigger')?.addEventListener('click', openPalette);
    overlay.addEventListener('click', (e) => { if (e.target === overlay) overlay.hidden = true; });
    input.addEventListener('input', () => renderCmds(input.value));

    document.addEventListener('keydown', (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === '\\') {
        e.preventDefault();
        $('#sidebar-toggle')?.click();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        overlay.hidden ? openPalette() : (overlay.hidden = true);
        return;
      }
      if (e.key === 'Escape') {
        overlay.hidden = true;
        openWindDown(false);
        return;
      }
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      const key = e.key.toLowerCase();
      if (key === 'n') { e.preventDefault(); switchView('today'); $('#task-input')?.focus(); }
      if (key === 'c') toggleCalmFocus();
      if (key === '1') setEnergy('low');
      if (key === '2') setEnergy('steady');
      if (key === '3') setEnergy('deep');
      if (key === 'w') openWindDown(true);
      if (key === 'q') triggerBoost();
      if (key === 'm') $('#radio-toggle')?.click();
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    initSidebar();
    initTheme();
    initProfile();
    initTodayHeader();
    initTasks();
    initCalendar();
    initJournal();
    initNotes();
    initRituals();
    initScratchpad();
    initDriftTimer();
    initCommandPalette();

    $$('.app-tab').forEach((tab) => {
      tab.addEventListener('click', () => switchView(tab.dataset.view));
    });

    $$('.battery-option').forEach((btn) => {
      btn.addEventListener('click', () => setEnergy(btn.dataset.energy));
    });

    setEnergy(state.energy);
    renderGarden();
    if (state.calmFocus) $('#calm-focus-button')?.setAttribute('aria-pressed', 'true');
    renderTasks();
  });
}());
