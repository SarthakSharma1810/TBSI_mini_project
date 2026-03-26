const STORAGE_KEY = "tbsi-events";
const HOURS_IN_DAY = 24;
const HOUR_HEIGHT = 50;

const form = document.getElementById("event-form");
const titleInput = document.getElementById("title");
const startInput = document.getElementById("start");
const endInput = document.getElementById("end");
const messageEl = document.getElementById("message");

const listViewEl = document.getElementById("list-view");
const calendarViewEl = document.getElementById("calendar-view");
const calendarGridEl = document.getElementById("calendar-grid");

const listViewBtn = document.getElementById("list-view-btn");
const calendarViewBtn = document.getElementById("calendar-view-btn");

let events = loadEvents();

initialize();

function initialize() {
  bindEventListeners();
  renderAll();
}

function bindEventListeners() {
  form.addEventListener("submit", handleAddEvent);
  listViewBtn.addEventListener("click", () => setView("list"));
  calendarViewBtn.addEventListener("click", () => setView("calendar"));
}

function handleAddEvent(event) {
  event.preventDefault();
  clearMessage();

  const title = titleInput.value.trim();
  const start = new Date(startInput.value);
  const end = new Date(endInput.value);

  if (!title || Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    showMessage("Please provide a title, start, and end time.");
    return;
  }

  if (end <= start) {
    showMessage("End time must be after start time.");
    return;
  }

  if (hasConflict(start, end)) {
    showMessage("Time conflict detected. This event overlaps with an existing event.");
    return;
  }

  const newEvent = {
    id: Date.now(),
    title,
    start: start.toISOString(),
    end: end.toISOString()
  };

  events.push(newEvent);
  saveEvents();
  form.reset();
  renderAll();
}

function hasConflict(newStart, newEnd) {
  return events.some((existingEvent) => {
    const existingStart = new Date(existingEvent.start);
    const existingEnd = new Date(existingEvent.end);
    return newStart < existingEnd && newEnd > existingStart;
  });
}

function deleteEvent(eventId) {
  events = events.filter((event) => event.id !== eventId);
  saveEvents();
  renderAll();
}

function renderAll() {
  events = getSortedEvents(events);
  renderListView();
  renderCalendarView();
}

function renderListView() {
  listViewEl.innerHTML = "";

  if (events.length === 0) {
    listViewEl.innerHTML = '<div class="empty-state">No events yet. Add one on the left.</div>';
    return;
  }

  const list = document.createElement("div");
  list.className = "event-list";

  events.forEach((event) => {
    const row = document.createElement("article");
    row.className = "event-item";

    const details = document.createElement("div");
    details.innerHTML = `
      <div class="event-title">${escapeHtml(event.title)}</div>
      <div class="event-time">${formatDateRange(event.start, event.end)}</div>
    `;

    const removeBtn = document.createElement("button");
    removeBtn.type = "button";
    removeBtn.className = "btn btn-delete";
    removeBtn.textContent = "Delete";
    removeBtn.addEventListener("click", () => deleteEvent(event.id));

    row.append(details, removeBtn);
    list.appendChild(row);
  });

  listViewEl.appendChild(list);
}

function renderCalendarView() {
  calendarGridEl.innerHTML = "";
  const dayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

  const corner = document.createElement("div");
  corner.className = "calendar-header corner-cell";
  corner.textContent = "Time";
  calendarGridEl.appendChild(corner);

  dayNames.forEach((name) => {
    const header = document.createElement("div");
    header.className = "calendar-header";
    header.textContent = name;
    calendarGridEl.appendChild(header);
  });

  const timeColumn = document.createElement("div");
  timeColumn.className = "time-column";

  for (let hour = 0; hour <= HOURS_IN_DAY; hour += 1) {
    const timeLabel = document.createElement("div");
    timeLabel.className = "time-label";
    timeLabel.style.top = `${hour * HOUR_HEIGHT}px`;
    timeLabel.textContent = `${String(hour % 24).padStart(2, "0")}:00`;
    timeColumn.appendChild(timeLabel);
  }

  calendarGridEl.appendChild(timeColumn);

  for (let dayIndex = 0; dayIndex < 7; dayIndex += 1) {
    const dayColumn = document.createElement("div");
    dayColumn.className = "day-column";

    const dayEvents = events.filter((event) => new Date(event.start).getDay() === dayIndex);
    dayEvents.forEach((event) => dayColumn.appendChild(createCalendarEventBlock(event)));

    calendarGridEl.appendChild(dayColumn);
  }
}

function createCalendarEventBlock(event) {
  const start = new Date(event.start);
  const end = new Date(event.end);

  const startMinutes = start.getHours() * 60 + start.getMinutes();
  const endMinutes = end.getHours() * 60 + end.getMinutes();

  const top = (startMinutes / 60) * HOUR_HEIGHT;
  const height = Math.max(((endMinutes - startMinutes) / 60) * HOUR_HEIGHT, 24);

  const block = document.createElement("div");
  block.className = "calendar-event";
  block.style.top = `${top}px`;
  block.style.height = `${height}px`;

  const title = document.createElement("strong");
  title.textContent = event.title;

  const time = document.createElement("span");
  time.textContent = `${formatTime(start)}–${formatTime(end)}`;

  block.append(title, time);
  return block;
}

function setView(viewName) {
  const isList = viewName === "list";
  listViewEl.classList.toggle("hidden", !isList);
  calendarViewEl.classList.toggle("hidden", isList);
  listViewBtn.classList.toggle("active", isList);
  calendarViewBtn.classList.toggle("active", !isList);
}

function loadEvents() {
  const raw = localStorage.getItem(STORAGE_KEY);

  if (!raw) {
    return [];
  }

  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed.filter(isValidEventShape);
  } catch (error) {
    return [];
  }
}

function saveEvents() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(events));
}

function isValidEventShape(event) {
  return (
    event &&
    typeof event.id === "number" &&
    typeof event.title === "string" &&
    typeof event.start === "string" &&
    typeof event.end === "string"
  );
}

function getSortedEvents(unsortedEvents) {
  return [...unsortedEvents].sort((a, b) => new Date(a.start) - new Date(b.start));
}

function formatDateRange(startISO, endISO) {
  const start = new Date(startISO);
  const end = new Date(endISO);
  const dateText = start.toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric"
  });

  return `${dateText}, ${formatTime(start)} → ${formatTime(end)}`;
}

function formatTime(date) {
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function escapeHtml(text) {
  const div = document.createElement("div");
  div.innerText = text;
  return div.innerHTML;
}

function showMessage(text) {
  messageEl.textContent = text;
}

function clearMessage() {
  messageEl.textContent = "";
}
