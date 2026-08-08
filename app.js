/* ---------------------------------------------------------------
   Sideline — kids sports schedule tracker

   No build step, no dependencies. State lives in localStorage under
   a single key so the whole thing can be exported as one JSON blob.
   --------------------------------------------------------------- */

(function () {
  'use strict';

  const STORAGE_KEY = 'sideline.v1';
  const VIEW_KEY = 'sideline.view';
  const DAY_MS = 86400000;

  const KID_COLORS = [
    '#2563eb', '#db2777', '#059669', '#d97706',
    '#7c3aed', '#0891b2', '#dc2626', '#65a30d'
  ];

  const TYPE_LABELS = {
    game: 'Game',
    practice: 'Practice',
    tournament: 'Tournament',
    other: 'Event'
  };

  /* --- State ---------------------------------------------------- */

  /** @type {{kids: Array, events: Array}} */
  let state = { kids: [], events: [] };

  const filters = {
    kidId: 'all',
    type: 'all',
    range: 'upcoming',
    search: ''
  };

  /** 'list' or 'week'. */
  let view = 'list';

  /** Sunday that starts the week shown in week view. */
  let weekStart = startOfWeek(new Date());

  /** id of the event currently open in the dialog, or null when adding. */
  let editingEventId = null;

  /* --- Persistence ---------------------------------------------- */

  function load() {
    let parsed = null;
    try {
      parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    } catch (err) {
      console.warn('Saved schedule was unreadable, starting fresh.', err);
    }

    if (parsed && Array.isArray(parsed.kids) && Array.isArray(parsed.events)) {
      state = { kids: parsed.kids, events: parsed.events };
    } else {
      state = seedData();
      save();
    }
  }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      console.error('Could not save schedule.', err);
    }
  }

  /** Sample data so a first-time visitor sees a populated schedule. */
  function seedData() {
    const kids = [
      { id: uid(), name: 'Avery', color: KID_COLORS[0] },
      { id: uid(), name: 'Jordan', color: KID_COLORS[1] }
    ];

    const events = [
      {
        id: uid(), kidId: kids[0].id, sport: 'Soccer', type: 'game',
        opponent: 'vs. Riverside Rockets', location: 'Field 3, Memorial Park',
        start: offsetDay(2, '09:30'), duration: 90,
        notes: 'Arrive 30 min early, white jersey.'
      },
      {
        id: uid(), kidId: kids[0].id, sport: 'Soccer', type: 'practice',
        opponent: '', location: 'Memorial Park',
        start: offsetDay(4, '17:00'), duration: 60, notes: ''
      },
      {
        id: uid(), kidId: kids[1].id, sport: 'Basketball', type: 'game',
        opponent: 'vs. Northside Hawks', location: 'Central Rec Center',
        start: offsetDay(2, '14:00'), duration: 75, notes: ''
      },
      {
        id: uid(), kidId: kids[1].id, sport: 'Basketball', type: 'tournament',
        opponent: 'Spring Classic', location: 'Fieldhouse, 400 Main St',
        start: offsetDay(9, '08:00'), duration: 480, notes: 'All-day, pack lunch.'
      }
    ];

    return { kids, events };
  }

  /** ISO-ish local datetime `days` from today at `time` (HH:mm). */
  function offsetDay(days, time) {
    const d = new Date();
    d.setDate(d.getDate() + days);
    return `${toDateInput(d)}T${time}`;
  }

  /* --- Helpers -------------------------------------------------- */

  function uid() {
    return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  }

  function $(selector) {
    return document.querySelector(selector);
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, (ch) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[ch]));
  }

  /** `YYYY-MM-DD` for a Date, in local time (not UTC like toISOString). */
  function toDateInput(date) {
    const pad = (n) => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  }

  function parseStart(event) {
    const date = new Date(event.start);
    return isNaN(date.getTime()) ? null : date;
  }

  function endOf(event) {
    const start = parseStart(event);
    if (!start) return null;
    return new Date(start.getTime() + (Number(event.duration) || 0) * 60000);
  }

  function startOfToday() {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }

  /** Midnight on the Sunday of the week containing `date`. */
  function startOfWeek(date) {
    const d = new Date(date);
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - d.getDay());
    return d;
  }

  function addDays(date, days) {
    const d = new Date(date);
    d.setDate(d.getDate() + days);
    return d;
  }

  function formatTime(date) {
    return date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  }

  function formatDayHeading(date) {
    return date.toLocaleDateString(undefined, {
      weekday: 'long', month: 'long', day: 'numeric'
    });
  }

  function formatDuration(minutes) {
    const mins = Number(minutes) || 0;
    if (mins <= 0) return '';
    if (mins < 60) return `${mins} min`;
    const hours = Math.floor(mins / 60);
    const rest = mins % 60;
    return rest ? `${hours}h ${rest}m` : `${hours}h`;
  }

  /** "Today" / "Tomorrow" / "in 4 days" / "3 days ago". */
  function relativeDay(date) {
    // Compare calendar days, not elapsed hours: an event at 6pm tomorrow is
    // 1 day away, not 1.75.
    const day = new Date(date);
    day.setHours(0, 0, 0, 0);
    const days = Math.round((day - startOfToday()) / 86400000);
    if (days === 0) return 'Today';
    if (days === 1) return 'Tomorrow';
    if (days === -1) return 'Yesterday';
    return days > 0 ? `in ${days} days` : `${Math.abs(days)} days ago`;
  }

  function kidById(id) {
    return state.kids.find((kid) => kid.id === id) || null;
  }

  function nextKidColor() {
    return KID_COLORS[state.kids.length % KID_COLORS.length];
  }

  /* --- Filtering & grouping ------------------------------------- */

  /**
   * Kid / type / search filters — everything except the time range, which
   * list view takes from the "When" select and week view takes from the
   * week being shown.
   */
  function matchesFilters(event) {
    if (!parseStart(event)) return false;
    if (filters.kidId !== 'all' && event.kidId !== filters.kidId) return false;
    if (filters.type !== 'all' && event.type !== filters.type) return false;

    const search = filters.search.trim().toLowerCase();
    if (!search) return true;

    const kid = kidById(event.kidId);
    const haystack = [
      kid && kid.name, event.sport, event.opponent,
      event.location, event.notes, TYPE_LABELS[event.type]
    ].filter(Boolean).join(' ').toLowerCase();
    return haystack.includes(search);
  }

  function visibleEvents() {
    const now = new Date();
    const weekOut = new Date(startOfToday().getTime() + 7 * DAY_MS);

    return state.events
      .filter((event) => {
        if (!matchesFilters(event)) return false;

        const start = parseStart(event);
        const end = endOf(event) || start;
        if (filters.range === 'upcoming' && end < now) return false;
        if (filters.range === 'week' && (end < now || start >= weekOut)) return false;
        if (filters.range === 'past' && end >= now) return false;

        return true;
      })
      .sort((a, b) => {
        const diff = parseStart(a) - parseStart(b);
        return filters.range === 'past' ? -diff : diff;
      });
  }

  /** Events inside `[from, to)`, sorted by start time. */
  function eventsBetween(from, to) {
    return state.events
      .filter((event) => {
        if (!matchesFilters(event)) return false;
        const start = parseStart(event);
        return start >= from && start < to;
      })
      .sort((a, b) => parseStart(a) - parseStart(b));
  }

  /** Group a sorted event list into `[{ dateKey, date, events }]`. */
  function groupByDay(events) {
    const groups = [];
    let current = null;

    events.forEach((event) => {
      const start = parseStart(event);
      const key = toDateInput(start);
      if (!current || current.dateKey !== key) {
        current = { dateKey: key, date: start, events: [] };
        groups.push(current);
      }
      current.events.push(event);
    });

    return groups;
  }

  /* --- Rendering ------------------------------------------------ */

  function render() {
    renderKidOptions();
    renderStats();
    renderSchedule();
  }

  function renderKidOptions() {
    const filterKid = $('#filter-kid');
    const eventKid = $('#event-kid');

    const options = state.kids
      .map((kid) => `<option value="${escapeHtml(kid.id)}">${escapeHtml(kid.name)}</option>`)
      .join('');

    filterKid.innerHTML = `<option value="all">All kids</option>${options}`;
    filterKid.value = state.kids.some((k) => k.id === filters.kidId) ? filters.kidId : 'all';
    filters.kidId = filterKid.value;

    eventKid.innerHTML = options || '<option value="">Add a kid first</option>';
  }

  function renderStats() {
    const now = new Date();
    const weekOut = new Date(startOfToday().getTime() + 7 * 86400000);

    const upcoming = state.events.filter((e) => {
      const end = endOf(e);
      return end && end >= now;
    });
    const thisWeek = upcoming.filter((e) => parseStart(e) < weekOut);
    const next = upcoming
      .slice()
      .sort((a, b) => parseStart(a) - parseStart(b))[0];

    const nextLabel = next
      ? `${relativeDay(parseStart(next))}, ${formatTime(parseStart(next))}`
      : '—';

    $('#stats').innerHTML = [
      stat(String(thisWeek.length), 'Next 7 days'),
      stat(String(upcoming.length), 'Upcoming total'),
      stat(String(state.kids.length), state.kids.length === 1 ? 'Kid' : 'Kids'),
      stat(nextLabel, 'Next up')
    ].join('');
  }

  function stat(value, label) {
    return `<div class="stat">
      <div class="stat__value">${escapeHtml(value)}</div>
      <div class="stat__label">${escapeHtml(label)}</div>
    </div>`;
  }

  function renderSchedule() {
    if (view === 'week') renderWeek();
    else renderList();
  }

  function renderList() {
    const container = $('#schedule');
    const events = visibleEvents();
    const emptyState = $('#empty-state');

    if (!events.length) {
      container.innerHTML = '';
      emptyState.hidden = false;
      emptyState.textContent = state.events.length
        ? 'No events match these filters.'
        : 'Nothing on the schedule yet. Add an event to get started.';
      return;
    }

    emptyState.hidden = true;
    container.innerHTML = groupByDay(events).map(renderDay).join('');
  }

  function renderDay(group) {
    const isToday = group.dateKey === toDateInput(new Date());
    return `<section class="day">
      <div class="day__heading">
        <h3 class="day__title">${escapeHtml(formatDayHeading(group.date))}</h3>
        ${isToday ? '<span class="day__badge">Today</span>' : ''}
        <span class="day__relative">${escapeHtml(relativeDay(group.date))}</span>
      </div>
      ${group.events.map(renderEvent).join('')}
    </section>`;
  }

  function renderEvent(event) {
    const start = parseStart(event);
    const end = endOf(event);
    const kid = kidById(event.kidId);
    const color = kid ? kid.color : 'var(--accent)';
    const isPast = end && end < new Date();

    const title = [event.sport, event.opponent].filter(Boolean).join(' — ');
    const meta = [TYPE_LABELS[event.type] || 'Event', event.location].filter(Boolean).join(' · ');

    return `<button type="button" class="event${isPast ? ' event--past' : ''}"
      style="--kid-color: ${escapeHtml(color)}"
      data-event-id="${escapeHtml(event.id)}">
      <span class="event__time">
        ${escapeHtml(formatTime(start))}
        <span class="event__duration">${escapeHtml(formatDuration(event.duration))}</span>
      </span>
      <span>
        <span class="event__title">${escapeHtml(title || 'Event')}</span>
        <span class="event__meta"><br>${escapeHtml(meta)}</span>
        ${event.notes ? `<span class="event__notes"><br>${escapeHtml(event.notes)}</span>` : ''}
      </span>
      <span class="chip"><span class="chip__dot"></span>${escapeHtml(kid ? kid.name : 'Unassigned')}</span>
    </button>`;
  }

  /* --- Week view ------------------------------------------------ */

  function renderWeek() {
    const weekEnd = addDays(weekStart, 7);
    const events = eventsBetween(weekStart, weekEnd);
    const todayKey = toDateInput(new Date());

    // One bucket per day so empty days still render a column.
    const byDay = new Map();
    for (let i = 0; i < 7; i += 1) byDay.set(toDateInput(addDays(weekStart, i)), []);
    events.forEach((event) => byDay.get(toDateInput(parseStart(event))).push(event));

    $('#empty-state').hidden = true;
    $('#week-label').textContent = weekRangeLabel(weekStart, addDays(weekStart, 6));

    $('#schedule').innerHTML = `<div class="week">${
      Array.from(byDay.entries()).map(([key, dayEvents]) => {
        const date = new Date(`${key}T00:00`);
        const isToday = key === todayKey;
        const isPast = date < startOfToday();

        return `<section class="week__day${isToday ? ' week__day--today' : ''}${isPast ? ' week__day--past' : ''}">
          <div class="week__day-head">
            <span class="week__dow">${escapeHtml(date.toLocaleDateString(undefined, { weekday: 'short' }))}</span>
            <span class="week__date">${date.getDate()}</span>
          </div>
          ${dayEvents.length
            ? dayEvents.map(renderWeekEvent).join('')
            : '<p class="week__empty">—</p>'}
        </section>`;
      }).join('')
    }</div>`;
  }

  function renderWeekEvent(event) {
    const start = parseStart(event);
    const end = endOf(event);
    const kid = kidById(event.kidId);
    const color = kid ? kid.color : 'var(--accent)';
    const isPast = end && end < new Date();

    const meta = [kid && kid.name, TYPE_LABELS[event.type]].filter(Boolean).join(' · ');

    return `<button type="button" class="week-event${isPast ? ' week-event--past' : ''}"
      style="--kid-color: ${escapeHtml(color)}"
      data-event-id="${escapeHtml(event.id)}"
      title="${escapeHtml([formatTime(start), event.sport, event.opponent, event.location].filter(Boolean).join(' · '))}">
      <span class="week-event__time">${escapeHtml(formatTime(start))}</span>
      <span class="week-event__title">${escapeHtml(event.sport || 'Event')}</span>
      <span class="week-event__meta">${escapeHtml(meta)}</span>
    </button>`;
  }

  /** "Aug 9 – 15, 2026", or "Aug 30 – Sep 5, 2026" across a month boundary. */
  function weekRangeLabel(from, to) {
    const sameMonth = from.getMonth() === to.getMonth();
    const left = from.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    const right = to.toLocaleDateString(undefined, sameMonth
      ? { day: 'numeric' }
      : { month: 'short', day: 'numeric' });
    return `${left} – ${right}, ${to.getFullYear()}`;
  }

  function setView(next) {
    view = next === 'week' ? 'week' : 'list';
    try {
      localStorage.setItem(VIEW_KEY, view);
    } catch (err) {
      /* view preference is nice-to-have; ignore storage failures */
    }

    const isWeek = view === 'week';
    $('#view-week-btn').classList.toggle('is-active', isWeek);
    $('#view-week-btn').setAttribute('aria-pressed', String(isWeek));
    $('#view-list-btn').classList.toggle('is-active', !isWeek);
    $('#view-list-btn').setAttribute('aria-pressed', String(!isWeek));

    // The week itself is the date range, so the "When" filter is inert here.
    $('#week-nav').hidden = !isWeek;
    $('#filter-range').disabled = isWeek;
    $('#filter-range-note').hidden = !isWeek;

    renderSchedule();
  }

  function shiftWeek(weeks) {
    weekStart = addDays(weekStart, weeks * 7);
    renderWeek();
  }

  function renderKidList() {
    const list = $('#kid-list');

    if (!state.kids.length) {
      list.innerHTML = '<li class="kid-list__count">No kids yet — add one below.</li>';
      return;
    }

    list.innerHTML = state.kids.map((kid) => {
      const count = state.events.filter((e) => e.kidId === kid.id).length;
      return `<li style="--kid-color: ${escapeHtml(kid.color)}">
        <span class="chip__dot"></span>
        <span class="kid-list__name">${escapeHtml(kid.name)}</span>
        <span class="kid-list__count">${count} event${count === 1 ? '' : 's'}</span>
        <button type="button" class="btn btn--icon btn--danger-ghost"
          data-remove-kid="${escapeHtml(kid.id)}"
          aria-label="Remove ${escapeHtml(kid.name)}">Remove</button>
      </li>`;
    }).join('');
  }

  /* --- Event dialog --------------------------------------------- */

  function openEventDialog(eventId) {
    if (!state.kids.length) {
      openKidsDialog();
      showError('#kid-form-error', 'Add a kid before creating events.');
      return;
    }

    editingEventId = eventId || null;
    const event = eventId ? state.events.find((e) => e.id === eventId) : null;

    $('#event-dialog-title').textContent = event ? 'Edit event' : 'Add event';
    $('#event-delete-btn').hidden = !event;
    hideError('#event-form-error');

    const start = event ? parseStart(event) : null;
    const defaultDate = start || defaultNewEventDate();

    $('#event-kid').value = event ? event.kidId : (filters.kidId !== 'all' ? filters.kidId : state.kids[0].id);
    $('#event-type').value = event ? event.type : 'game';
    $('#event-sport').value = event ? event.sport : '';
    $('#event-opponent').value = event ? (event.opponent || '') : '';
    $('#event-date').value = toDateInput(defaultDate);
    $('#event-time').value = start
      ? `${String(start.getHours()).padStart(2, '0')}:${String(start.getMinutes()).padStart(2, '0')}`
      : '17:00';
    $('#event-duration').value = event ? (event.duration ?? 60) : 60;
    $('#event-location').value = event ? (event.location || '') : '';
    $('#event-notes').value = event ? (event.notes || '') : '';

    $('#event-dialog').showModal();
  }

  /** Today, unless week view is parked on some other week. */
  function defaultNewEventDate() {
    if (view === 'week') {
      const today = startOfToday();
      if (today < weekStart || today >= addDays(weekStart, 7)) return weekStart;
    }
    return new Date();
  }

  function submitEventForm(submitEvent) {
    submitEvent.preventDefault();

    const kidId = $('#event-kid').value;
    const sport = $('#event-sport').value.trim();
    const date = $('#event-date').value;
    const time = $('#event-time').value;

    if (!kidId) return showError('#event-form-error', 'Pick a kid for this event.');
    if (!sport) return showError('#event-form-error', 'Sport is required.');
    if (!date || !time) return showError('#event-form-error', 'Date and start time are required.');

    const duration = Math.max(0, Number($('#event-duration').value) || 0);

    const payload = {
      kidId,
      sport,
      type: $('#event-type').value,
      opponent: $('#event-opponent').value.trim(),
      location: $('#event-location').value.trim(),
      notes: $('#event-notes').value.trim(),
      start: `${date}T${time}`,
      duration
    };

    const existing = editingEventId
      ? state.events.find((e) => e.id === editingEventId)
      : null;

    if (existing) {
      Object.assign(existing, payload);
    } else {
      state.events.push(Object.assign({ id: uid() }, payload));
    }

    save();
    render();
    $('#event-dialog').close();
  }

  function deleteCurrentEvent() {
    if (!editingEventId) return;
    const event = state.events.find((e) => e.id === editingEventId);
    const label = event ? `${event.sport} on ${formatDayHeading(parseStart(event))}` : 'this event';
    if (!confirm(`Delete ${label}?`)) return;

    state.events = state.events.filter((e) => e.id !== editingEventId);
    save();
    render();
    $('#event-dialog').close();
  }

  /* --- Kids dialog ---------------------------------------------- */

  function openKidsDialog() {
    hideError('#kid-form-error');
    renderKidList();
    $('#kids-dialog').showModal();
  }

  function addKid(submitEvent) {
    submitEvent.preventDefault();
    const input = $('#kid-name');
    const name = input.value.trim();

    if (!name) return showError('#kid-form-error', 'Give the kid a name.');
    if (state.kids.some((k) => k.name.toLowerCase() === name.toLowerCase())) {
      return showError('#kid-form-error', `${name} is already on the list.`);
    }

    state.kids.push({ id: uid(), name, color: nextKidColor() });
    input.value = '';
    hideError('#kid-form-error');
    save();
    renderKidList();
    render();
  }

  function removeKid(kidId) {
    const kid = kidById(kidId);
    if (!kid) return;

    const count = state.events.filter((e) => e.kidId === kidId).length;
    const warning = count
      ? `Remove ${kid.name} and their ${count} event${count === 1 ? '' : 's'}?`
      : `Remove ${kid.name}?`;
    if (!confirm(warning)) return;

    state.kids = state.kids.filter((k) => k.id !== kidId);
    state.events = state.events.filter((e) => e.kidId !== kidId);
    save();
    renderKidList();
    render();
  }

  /* --- Import / export ------------------------------------------ */

  function exportJson() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `sideline-${toDateInput(new Date())}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  function importJson(file) {
    const reader = new FileReader();

    reader.onload = () => {
      let parsed;
      try {
        parsed = JSON.parse(String(reader.result));
      } catch (err) {
        alert('That file is not valid JSON.');
        return;
      }

      if (!parsed || !Array.isArray(parsed.kids) || !Array.isArray(parsed.events)) {
        alert('That file does not look like a Sideline export.');
        return;
      }
      if (!confirm('Importing replaces the current schedule. Continue?')) return;

      state = { kids: parsed.kids, events: parsed.events };
      save();
      render();
    };

    reader.readAsText(file);
  }

  /* --- Error helpers -------------------------------------------- */

  function showError(selector, message) {
    const el = $(selector);
    el.textContent = message;
    el.hidden = false;
  }

  function hideError(selector) {
    const el = $(selector);
    el.textContent = '';
    el.hidden = true;
  }

  /* --- Wiring --------------------------------------------------- */

  function init() {
    load();

    let savedView = null;
    try {
      savedView = localStorage.getItem(VIEW_KEY);
    } catch (err) {
      /* ignore storage failures */
    }

    renderKidOptions();
    renderStats();
    setView(savedView === 'week' ? 'week' : 'list');

    $('#view-list-btn').addEventListener('click', () => setView('list'));
    $('#view-week-btn').addEventListener('click', () => setView('week'));
    $('#week-prev-btn').addEventListener('click', () => shiftWeek(-1));
    $('#week-next-btn').addEventListener('click', () => shiftWeek(1));
    $('#week-today-btn').addEventListener('click', () => {
      weekStart = startOfWeek(new Date());
      renderWeek();
    });

    $('#add-event-btn').addEventListener('click', () => openEventDialog(null));
    $('#manage-kids-btn').addEventListener('click', openKidsDialog);

    $('#event-form').addEventListener('submit', submitEventForm);
    $('#event-delete-btn').addEventListener('click', deleteCurrentEvent);
    $('#kid-form').addEventListener('submit', addKid);

    document.querySelectorAll('[data-close-dialog]').forEach((btn) => {
      btn.addEventListener('click', () => btn.closest('dialog').close());
    });

    $('#schedule').addEventListener('click', (e) => {
      const card = e.target.closest('[data-event-id]');
      if (card) openEventDialog(card.dataset.eventId);
    });

    $('#kid-list').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-remove-kid]');
      if (btn) removeKid(btn.dataset.removeKid);
    });

    $('#filter-kid').addEventListener('change', (e) => {
      filters.kidId = e.target.value;
      renderSchedule();
    });
    $('#filter-type').addEventListener('change', (e) => {
      filters.type = e.target.value;
      renderSchedule();
    });
    $('#filter-range').addEventListener('change', (e) => {
      filters.range = e.target.value;
      renderSchedule();
    });
    $('#filter-search').addEventListener('input', (e) => {
      filters.search = e.target.value;
      renderSchedule();
    });

    $('#reset-filters-btn').addEventListener('click', () => {
      filters.kidId = 'all';
      filters.type = 'all';
      filters.range = 'upcoming';
      filters.search = '';
      $('#filter-kid').value = 'all';
      $('#filter-type').value = 'all';
      $('#filter-range').value = 'upcoming';
      $('#filter-search').value = '';
      renderSchedule();
    });

    $('#export-btn').addEventListener('click', exportJson);
    $('#import-btn').addEventListener('click', () => $('#import-input').click());
    $('#import-input').addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (file) importJson(file);
      e.target.value = '';
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
