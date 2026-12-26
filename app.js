/* ==========================================================================
   EPACT — STUDY WORKSPACE ENGINE
   Goals · One Thing · Notes · Flashcards · Calendar · Weekly Check-Ins
   ========================================================================== */

(function () {
  'use strict';

  const STORAGE_KEY = 'epact_v3_state';

  const todayISO = () => new Date().toISOString().slice(0, 10);

  const defaultState = {
    userName: 'Aerjet',
    goals: [],
    onboarded: false,
    streak: 0,
    lastActiveDate: null,
    onethingByDate: {},
    tasks: [],
    notes: [],
    activeNoteId: null,
    flashcards: [],
    cardIndex: 0,
    events: [],
    checkins: {},
    weekStats: {}
  };

  let state = loadState();
  let activeView = 'today';
  let calendarCursor = new Date();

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

  function uid(prefix) {
    return prefix + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }

  /* ---------- Streak ---------- */

  function updateStreak() {
    const today = todayISO();
    if (state.lastActiveDate === today) return;
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yISO = yesterday.toISOString().slice(0, 10);
    if (state.lastActiveDate === yISO) {
      state.streak += 1;
    } else if (state.lastActiveDate !== today) {
      state.streak = 1;
    }
    state.lastActiveDate = today;
    saveState();
    renderStreak();
  }

  function renderStreak() {
    const badge = $('#streak-badge-top');
    if (badge) badge.textContent = '🔥 ' + state.streak + ' day streak';
  }

  /* ---------- Goals ---------- */

  function renderGoals() {
    const list = $('#goals-list');
    if (!list) return;
    if (!state.goals.length) {
      list.innerHTML = '<p style="font-size:0.82rem;color:var(--ink-faint);padding:0 0.5rem;">No goals yet. <button id="set-goals-link" class="btn-ghost btn-xs" type="button" style="padding:0;">Set goals →</button></p>';
      const link = $('#set-goals-link');
      if (link) link.addEventListener('click', openGoalsModal);
      return;
    }
    list.innerHTML = state.goals.map((g, i) =>
      '<div class="goal-item"><span class="goal-dot"></span><span class="goal-text">' + (i + 1) + '. ' + escapeHtml(g) + '</span></div>'
    ).join('');
  }

  function openGoalsModal() {
    const modal = $('#goals-modal');
    if (!modal) return;
    $('#goal-1').value = state.goals[0] || '';
    $('#goal-2').value = state.goals[1] || '';
    $('#goal-3').value = state.goals[2] || '';
    modal.hidden = false;
  }

  function closeGoalsModal() {
    $('#goals-modal').hidden = true;
  }

  function saveGoals() {
    const goals = [$('#goal-1').value.trim(), $('#goal-2').value.trim(), $('#goal-3').value.trim()].filter(Boolean);
    state.goals = goals;
    state.onboarded = goals.length > 0;
    saveState();
    renderGoals();
    closeGoalsModal();
    showToast(goals.length ? 'Goals saved! Your workspace is ready.' : 'Goals cleared.');
  }

  /* ---------- Today / One Thing / Tasks ---------- */

  function renderToday() {
    const dateEl = $('#today-date');
    if (dateEl) {
      dateEl.textContent = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
    }
    const hour = new Date().getHours();
    const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
    const heading = $('#today-heading');
    if (heading) heading.textContent = greeting + ', ' + state.userName;

    const onething = state.onethingByDate[todayISO()] || '';
    const input = $('#onething-input');
    if (input) input.value = onething;

    renderTasks();
  }

  function renderTasks() {
    const list = $('#task-list');
    const empty = $('#empty-tasks');
    if (!list) return;
    const today = todayISO();
    const tasks = state.tasks.filter(t => t.date === today);
    list.innerHTML = tasks.map(t =>
      '<div class="task-row' + (t.done ? ' done' : '') + '" data-id="' + t.id + '">' +
        '<span class="task-check' + (t.done ? ' checked' : '') + '">' + (t.done ? '✓' : '') + '</span>' +
        '<span class="task-text">' + escapeHtml(t.text) + '</span>' +
        '<span class="task-actions"><button class="icon-btn task-delete" type="button" aria-label="Delete task">×</button></span>' +
      '</div>'
    ).join('');
    if (empty) empty.hidden = tasks.length > 0;

    $$('.task-row', list).forEach(row => {
      row.addEventListener('click', (e) => {
        if (e.target.classList.contains('task-delete')) return;
        toggleTask(row.dataset.id);
      });
      const del = $('.task-delete', row);
      if (del) del.addEventListener('click', (e) => {
        e.stopPropagation();
        deleteTask(row.dataset.id);
      });
    });

    updateWeekStats();
  }

  function toggleTask(id) {
    const task = state.tasks.find(t => t.id === id);
    if (!task) return;
    task.done = !task.done;
    if (task.done) task.completedDate = todayISO();
    saveState();
    renderTasks();
    updateStreak();
  }

  function deleteTask(id) {
    state.tasks = state.tasks.filter(t => t.id !== id);
    saveState();
    renderTasks();
  }

  function addTask(text) {
    state.tasks.push({
      id: uid('t'),
      text: text,
      done: false,
      date: todayISO(),
      completedDate: null
    });
    saveState();
    renderTasks();
  }

  /* ---------- Notes ---------- */

  function renderNotes() {
    const list = $('#notes-list');
    if (!list) return;
    const search = ($('#note-search')?.value || '').toLowerCase();
    const notes = state.notes.filter(n =>
      !search || n.title.toLowerCase().includes(search) || n.content.toLowerCase().includes(search)
    );

    if (!notes.length) {
      list.innerHTML = '<p style="font-size:0.85rem;color:var(--ink-faint);padding:1rem;text-align:center;">No notes found. Click "+ New Note" to start.</p>';
      return;
    }

    list.innerHTML = notes.map(n =>
      '<div class="note-item' + (n.id === state.activeNoteId ? ' is-active' : '') + '" data-id="' + n.id + '">' +
        '<h4>' + escapeHtml(n.title || 'Untitled') + '</h4>' +
        '<p>' + escapeHtml(n.content.slice(0, 60)) + (n.content.length > 60 ? '…' : '') + '</p>' +
      '</div>'
    ).join('');

    $$('.note-item', list).forEach(item => {
      item.addEventListener('click', () => {
        state.activeNoteId = item.dataset.id;
        saveState();
        renderNotes();
        renderNoteEditor();
      });
    });

    if (!state.activeNoteId && notes.length) {
      state.activeNoteId = notes[0].id;
      saveState();
    }
    renderNoteEditor();
    updateWeekStats();
  }

  function renderNoteEditor() {
    const note = state.notes.find(n => n.id === state.activeNoteId);
    const titleEl = $('#note-title');
    const contentEl = $('#note-content');
    if (!titleEl || !contentEl) return;
    if (!note) {
      titleEl.value = '';
      contentEl.value = '';
      titleEl.disabled = true;
      contentEl.disabled = true;
      return;
    }
    titleEl.disabled = false;
    contentEl.disabled = false;
    titleEl.value = note.title;
    contentEl.value = note.content;
  }

  function createNote() {
    const note = {
      id: uid('n'),
      title: 'Untitled note',
      content: '',
      createdAt: Date.now(),
      updatedAt: Date.now()
    };
    state.notes.unshift(note);
    state.activeNoteId = note.id;
    saveState();
    renderNotes();
    $('#note-title')?.focus();
  }

  function deleteNote() {
    if (!state.activeNoteId) return;
    if (!confirm('Delete this note?')) return;
    state.notes = state.notes.filter(n => n.id !== state.activeNoteId);
    state.activeNoteId = state.notes[0]?.id || null;
    saveState();
    renderNotes();
    showToast('Note deleted');
  }

  function noteToFlashcard() {
    const note = state.notes.find(n => n.id === state.activeNoteId);
    if (!note || !note.content.trim()) {
      showToast('Write some note content first');
      return;
    }
    const lines = note.content.split('\n').filter(l => l.trim());
    if (!lines.length) return;
    const front = lines[0].replace(/^#\s*/, '').slice(0, 100);
    const back = lines.slice(1).join(' ').slice(0, 200) || front;
    state.flashcards.push({
      id: uid('c'),
      front: front,
      back: back,
      mastered: false,
      sourceNoteId: note.id
    });
    saveState();
    renderFlashcards();
    showToast('Created flashcard from note');
  }

  /* ---------- Flashcards ---------- */

  function renderFlashcards() {
    const total = $('#deck-total');
    const mastered = $('#deck-mastered');
    const due = $('#deck-due');
    if (total) total.textContent = state.flashcards.length;
    if (mastered) mastered.textContent = state.flashcards.filter(c => c.mastered).length;
    if (due) due.textContent = state.flashcards.filter(c => !c.mastered).length;

    renderCurrentCard();
  }

  function renderCurrentCard() {
    const card = state.flashcards[state.cardIndex];
    const el = $('#flashcard');
    const front = $('#card-front');
    const back = $('#card-back');
    const actions = $('#card-actions');
    if (!el || !front || !back) return;

    if (!card) {
      el.classList.remove('flipped');
      front.textContent = state.flashcards.length ? 'All cards reviewed! 🎉' : 'No cards yet. Create one from a note or add a new card.';
      back.textContent = '';
      if (actions) actions.hidden = true;
      return;
    }

    el.classList.remove('flipped');
    front.textContent = card.front;
    back.textContent = card.back;
    if (actions) actions.hidden = false;
  }

  function flipCard() {
    $('#flashcard')?.classList.toggle('flipped');
  }

  function gradeCard(good) {
    const card = state.flashcards[state.cardIndex];
    if (!card) return;
    if (good) {
      card.mastered = true;
    }
    state.cardIndex = (state.cardIndex + 1) % Math.max(state.flashcards.length, 1);
    if (state.cardIndex >= state.flashcards.length) state.cardIndex = 0;
    saveState();
    renderFlashcards();
    updateWeekStats();
    showToast(good ? 'Card mastered! ✓' : 'Card will come back sooner');
  }

  function openCardModal() {
    $('#card-modal').hidden = false;
    $('#card-front-input').value = '';
    $('#card-back-input').value = '';
    $('#card-front-input').focus();
  }

  function saveCard() {
    const front = $('#card-front-input').value.trim();
    const back = $('#card-back-input').value.trim();
    if (!front) { showToast('Front is required'); return; }
    state.flashcards.push({
      id: uid('c'),
      front: front,
      back: back || front,
      mastered: false
    });
    saveState();
    $('#card-modal').hidden = true;
    renderFlashcards();
    showToast('Flashcard created');
  }

  /* ---------- Calendar ---------- */

  function renderCalendar() {
    const grid = $('#calendar-grid');
    const label = $('#calendar-month-label');
    if (!grid || !label) return;

    const year = calendarCursor.getFullYear();
    const month = calendarCursor.getMonth();
    label.textContent = calendarCursor.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const today = todayISO();

    const headers = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    let html = headers.map(h => '<div class="cal-header">' + h + '</div>').join('');

    for (let i = 0; i < firstDay; i++) {
      html += '<div></div>';
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = year + '-' + String(month + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0');
      const isToday = dateStr === today;
      const events = state.events.filter(e => e.date === dateStr);
      html += '<div class="cal-day' + (isToday ? ' today' : '') + '">' +
        '<div class="cal-day-number">' + d + '</div>' +
        events.map(e => '<span class="cal-event' + (e.type === 'goal' ? ' green' : '') + '">' + escapeHtml(e.title) + '</span>').join('') +
      '</div>';
    }

    grid.innerHTML = html;
  }

  function openEventModal() {
    $('#event-modal').hidden = false;
    $('#event-title').value = '';
    $('#event-date').value = todayISO();
    $('#event-title').focus();
  }

  function saveEvent() {
    const title = $('#event-title').value.trim();
    const date = $('#event-date').value;
    if (!title || !date) { showToast('Title and date required'); return; }
    state.events.push({ id: uid('e'), title: title, date: date, type: 'goal' });
    saveState();
    $('#event-modal').hidden = true;
    renderCalendar();
    showToast('Event added');
  }

  /* ---------- Weekly Check-In ---------- */

  function renderCheckin() {
    const weekStart = getWeekStart();
    const stats = computeWeekStats(weekStart);

    const statTasks = $('#stat-tasks');
    const statCards = $('#stat-cards');
    const statNotes = $('#stat-notes');
    if (statTasks) statTasks.textContent = stats.tasks;
    if (statCards) statCards.textContent = stats.cards;
    if (statNotes) statNotes.textContent = stats.notes;

    const key = weekStart;
    const saved = state.checkins[key] || {};
    const win = $('#checkin-win');
    const challenge = $('#checkin-challenge');
    const next = $('#checkin-next');
    if (win) win.value = saved.win || '';
    if (challenge) challenge.value = saved.challenge || '';
    if (next) next.value = saved.next || '';

    const railTasks = $('#rail-tasks-count');
    const railCards = $('#rail-cards-count');
    const railNotes = $('#rail-notes-count');
    if (railTasks) railTasks.textContent = stats.tasks + ' tasks done';
    if (railCards) railCards.textContent = stats.cards + ' cards reviewed';
    if (railNotes) railNotes.textContent = stats.notes + ' notes written';
  }

  function getWeekStart() {
    const d = new Date();
    const day = d.getDay();
    d.setDate(d.getDate() - day);
    return d.toISOString().slice(0, 10);
  }

  function computeWeekStats(weekStart) {
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekEnd.getDate() + 6);
    const endISO = weekEnd.toISOString().slice(0, 10);

    const tasks = state.tasks.filter(t => t.done && t.completedDate && t.completedDate >= weekStart && t.completedDate <= endISO).length;
    const cards = state.flashcards.filter(c => c.mastered).length;
    const notes = state.notes.filter(n => {
      const d = new Date(n.createdAt).toISOString().slice(0, 10);
      return d >= weekStart && d <= endISO;
    }).length;

    return { tasks, cards, notes };
  }

  function updateWeekStats() {
    renderCheckin();
  }

  function saveCheckin() {
    const key = getWeekStart();
    state.checkins[key] = {
      win: $('#checkin-win').value.trim(),
      challenge: $('#checkin-challenge').value.trim(),
      next: $('#checkin-next').value.trim(),
      savedAt: Date.now()
    };
    saveState();
    const status = $('#checkin-status');
    if (status) status.textContent = 'Saved ✓';
    showToast('Weekly check-in saved');
  }

  /* ---------- View Switching ---------- */

  function switchView(view) {
    activeView = view;
    $$('.app-tab').forEach(tab => {
      tab.classList.toggle('is-active', tab.dataset.view === view);
    });
    $$('.view').forEach(panel => {
      const isActive = panel.dataset.viewPanel === view;
      panel.classList.toggle('is-active', isActive);
      panel.hidden = !isActive;
    });
    if (view === 'today') renderToday();
    if (view === 'notes') renderNotes();
    if (view === 'flashcards') renderFlashcards();
    if (view === 'calendar') renderCalendar();
    if (view === 'checkin') renderCheckin();
  }

  /* ---------- Utilities ---------- */

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  /* ---------- Event Bindings ---------- */

  function bindEvents() {
    // View tabs
    $$('.app-tab').forEach(tab => {
      tab.addEventListener('click', () => switchView(tab.dataset.view));
    });

    // Goals
    $('#edit-goals-btn')?.addEventListener('click', openGoalsModal);
    $('#goals-save')?.addEventListener('click', saveGoals);
    $('#goals-skip')?.addEventListener('click', closeGoalsModal);

    // One Thing
    $('#onething-input')?.addEventListener('change', (e) => {
      state.onethingByDate[todayISO()] = e.target.value;
      saveState();
      updateStreak();
      showToast('One Thing saved for today');
    });

    // Tasks
    $('#task-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const input = $('#task-input');
      const text = input.value.trim();
      if (text) {
        addTask(text);
        input.value = '';
      }
    });

    // Notes
    $('#new-note-button')?.addEventListener('click', createNote);
    $('#delete-note-button')?.addEventListener('click', deleteNote);
    $('#note-to-card')?.addEventListener('click', noteToFlashcard);
    $('#note-search')?.addEventListener('input', renderNotes);
    $('#note-title')?.addEventListener('input', (e) => {
      const note = state.notes.find(n => n.id === state.activeNoteId);
      if (note) { note.title = e.target.value; note.updatedAt = Date.now(); saveState(); renderNotes(); }
    });
    $('#note-content')?.addEventListener('input', (e) => {
      const note = state.notes.find(n => n.id === state.activeNoteId);
      if (note) { note.content = e.target.value; note.updatedAt = Date.now(); saveState(); }
      const status = $('#note-save-status');
      if (status) status.textContent = 'Saving…';
      clearTimeout(window._noteSaveTimer);
      window._noteSaveTimer = setTimeout(() => {
        if (status) status.textContent = 'Saved locally ✓';
      }, 600);
    });

    // Flashcards
    $('#flashcard')?.addEventListener('click', flipCard);
    $('#flashcard')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flipCard(); }
    });
    $('#card-again')?.addEventListener('click', () => gradeCard(false));
    $('#card-good')?.addEventListener('click', () => gradeCard(true));
    $('#new-card-button')?.addEventListener('click', openCardModal);
    $('#card-save')?.addEventListener('click', saveCard);
    $('#card-cancel')?.addEventListener('click', () => { $('#card-modal').hidden = true; });

    // Calendar
    $('#calendar-prev')?.addEventListener('click', () => {
      calendarCursor.setMonth(calendarCursor.getMonth() - 1);
      renderCalendar();
    });
    $('#calendar-next')?.addEventListener('click', () => {
      calendarCursor.setMonth(calendarCursor.getMonth() + 1);
      renderCalendar();
    });
    $('#calendar-current')?.addEventListener('click', () => {
      calendarCursor = new Date();
      renderCalendar();
    });
    $('#add-event-button')?.addEventListener('click', openEventModal);
    $('#event-save')?.addEventListener('click', saveEvent);
    $('#event-cancel')?.addEventListener('click', () => { $('#event-modal').hidden = true; });

    // Check-in
    $('#checkin-save')?.addEventListener('click', saveCheckin);
  }

  /* ---------- Init ---------- */

  function init() {
    bindEvents();
    renderGoals();
    renderStreak();
    renderToday();
    updateStreak();

    // Show onboarding on first visit
    if (!state.onboarded) {
      setTimeout(openGoalsModal, 400);
    }

    // Seed sample data on first run
    if (!state.notes.length && !state.onboarded) {
      state.notes.push({
        id: 'n-welcome',
        title: 'Welcome to epact 👋',
        content: 'This is your unlimited notes space.\n\n• Write freely — zero caps on notes or devices\n• Highlight text and click "➜ Flashcard" to create a card\n• Connect everything to your 3 Wildest Goals\n\nHappy studying!',
        createdAt: Date.now(),
        updatedAt: Date.now()
      });
      state.activeNoteId = 'n-welcome';
      state.flashcards.push({
        id: 'c-welcome',
        front: 'What are your 3 Wildest Goals?',
        back: 'The 3 goals you set during onboarding — epact keeps them at the center of your workspace.',
        mastered: false
      });
      saveState();
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
