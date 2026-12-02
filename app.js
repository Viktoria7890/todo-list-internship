"use strict";

const storageKey = "simple-todo.tasks.v1";
const groupsKey = "simple-todo.groups.v1";
const form = document.querySelector("#task-form");
const input = document.querySelector("#task-input");
const groupInput = document.querySelector("#task-group");
const groupFilters = document.querySelector("#group-filters");
const groupForm = document.querySelector("#group-form");
const groupNameInput = document.querySelector("#group-name");
const groupError = document.querySelector("#group-error");
const newGroupButton = document.querySelector("#new-group");
const priorityInput = document.querySelector("#task-priority");
const dateInput = document.querySelector("#task-date");
const timeInput = document.querySelector("#task-time");
const error = document.querySelector("#input-error");
const taskTable = document.querySelector("#task-table");
const list = document.querySelector("#task-list");
const empty = document.querySelector("#empty");
const emptyTitle = document.querySelector("#empty-title");
const emptyDescription = document.querySelector("#empty-description");
const announcement = document.querySelector("#announcement");
const filters = [...document.querySelectorAll("[data-filter]")];
const progress = document.querySelector("#progress");
const percent = document.querySelector("#percent");
const total = document.querySelector("#total");
const remaining = document.querySelector("#remaining");
const storageNote = document.querySelector("#storage-note");
const calendarDays = document.querySelector("#calendar-days");
const viewButtons = [...document.querySelectorAll("[data-calendar-view]")];
const periodLabel = document.querySelector("#period-label");
const previousPeriod = document.querySelector("#previous-period");
const nextPeriod = document.querySelector("#next-period");
const agendaTitle = document.querySelector("#agenda-title");
const agendaEmpty = document.querySelector("#agenda-empty");
const agendaList = document.querySelector("#agenda-list");
const upcomingPeriod = document.querySelector("#upcoming-period");
const upcomingEmpty = document.querySelector("#upcoming-empty");
const upcomingList = document.querySelector("#upcoming-list");

const defaultGroups = new Map([["home", "Дом"], ["study", "Учёба"], ["work", "Работа"]]);
const priorityLabels = { none: "Без приоритета", low: "Низкий", high: "Высокий" };
const fullDayFormat = new Intl.DateTimeFormat("ru-RU", {
  weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC",
});
const shortDayFormat = new Intl.DateTimeFormat("ru-RU", {
  weekday: "short", day: "numeric", month: "short", timeZone: "UTC",
});
const shortDayWithYear = new Intl.DateTimeFormat("ru-RU", {
  weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
});
const weekFormat = new Intl.DateTimeFormat("ru-RU", {
  day: "numeric", month: "long", year: "numeric", timeZone: "UTC",
});
const monthFormat = new Intl.DateTimeFormat("ru-RU", {
  month: "long", year: "numeric", timeZone: "UTC",
});

const emptyMessages = {
  all: ["Задач пока нет", "Добавьте первую задачу выше."],
  active: ["Активных задач нет", "Здесь появятся новые и невыполненные задачи."],
  done: ["Выполненных задач пока нет", "Отметьте задачу галочкой, чтобы увидеть её здесь."],
};

const storageErrors = new Set();
const groups = loadGroups();
let tasks = loadTasks();
let activeGroup = "all";
let activeFilter = "all";
let calendarView = "week";
let selectedDate = today();

function civilDate(year, month, day) {
  const date = new Date(0);
  date.setUTCFullYear(year, month, day);
  return date;
}

function today() {
  const now = new Date();
  return civilDate(now.getFullYear(), now.getMonth(), now.getDate());
}

// Use UTC for calendar arithmetic so every date is a civil day, independent of DST.
function dateKey(date) {
  const year = String(date.getUTCFullYear()).padStart(4, "0");
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return [year, month, day].join("-");
}

function parseDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split("-").map(Number);
  const date = civilDate(year, month - 1, day);
  return year > 0 && dateKey(date) === value ? date : null;
}

function validTime(value) {
  return typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

function shiftDays(date, amount) {
  return civilDate(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() + amount);
}

function mondayOf(date) {
  return shiftDays(date, -((date.getUTCDay() + 6) % 7));
}

function shiftPeriod(date, direction) {
  if (calendarView === "week") return shiftDays(date, 7 * direction);
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + direction;
  const lastDay = civilDate(year, month + 1, 0).getUTCDate();
  return civilDate(year, month, Math.min(date.getUTCDate(), lastDay));
}

function displayDate(text) {
  return text[0].toLocaleUpperCase("ru-RU") + text.slice(1);
}

function loadGroups() {
  const savedGroups = new Map(defaultGroups);
  try {
    const saved = JSON.parse(localStorage.getItem(groupsKey));
    if (!Array.isArray(saved)) return savedGroups;
    for (const pair of saved) {
      if (!Array.isArray(pair)) continue;
      const [id, name] = pair;
      if (typeof id === "string" && id && id !== "all" && !savedGroups.has(id)
          && typeof name === "string" && name.trim() && name.length <= 32) {
        savedGroups.set(id, name);
      }
    }
  } catch {
    showStorageError(groupsKey);
  }
  return savedGroups;
}

function loadTasks() {
  try {
    const saved = localStorage.getItem(storageKey);
    if (!saved) return [];

    const parsed = JSON.parse(saved);
    if (!Array.isArray(parsed)) return [];

    return parsed.filter((task) =>
      task && typeof task.id === "string" && typeof task.title === "string"
      && task.title.trim() && typeof task.done === "boolean"
    ).map(({ id, title, done, priority, date, time, group }) => {
      const savedDate = parseDate(date) ? date : "";
      return {
        id, title, done,
        group: groups.has(group) ? group : "",
        priority: Object.hasOwn(priorityLabels, priority) ? priority : "none",
        date: savedDate,
        time: savedDate && validTime(time) ? time : "",
      };
    });
  } catch {
    showStorageError(storageKey);
    return [];
  }
}

function showStorageError(key) {
  storageErrors.add(key);
  storageNote.classList.add("has-error");
  storageNote.textContent = "Хранилище недоступно. Изменения могут пропасть после обновления.";
}

function saveItems(key, items) {
  try {
    localStorage.setItem(key, JSON.stringify(items));
    storageErrors.delete(key);
    if (!storageErrors.size && storageNote.classList.contains("has-error")) {
      storageNote.classList.remove("has-error");
      storageNote.textContent = "Задачи сохраняются в этом браузере.";
    }
  } catch {
    showStorageError(key);
  }
}

function saveTasks() {
  saveItems(storageKey, tasks);
}

function populateGroups(select, value) {
  select.replaceChildren(new Option("Без группы", ""));
  for (const [id, name] of groups) select.add(new Option(name, id));
  select.value = value;
}

function renderGroupFilters() {
  const filters = [["all", "Все задачи"], ["", "Без группы"], ...groups];
  groupFilters.replaceChildren(...filters.map(([id, name]) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "group-filter";
    button.dataset.group = id;
    button.textContent = name;
    button.addEventListener("click", () => selectGroup(id));
    return button;
  }));
}

function selectGroup(id) {
  activeGroup = id;
  activeFilter = "all";
  groupInput.value = id === "all" ? "" : id;
  renderTasks();
}

function clearGroupError() {
  groupError.hidden = true;
  groupNameInput.removeAttribute("aria-invalid");
}

function closeGroupForm() {
  groupForm.hidden = true;
  newGroupButton.setAttribute("aria-expanded", "false");
  groupForm.reset();
  clearGroupError();
}

function createId() {
  return globalThis.crypto?.randomUUID?.() ?? (Date.now() + "-" + Math.random());
}

newGroupButton.addEventListener("click", () => {
  if (!groupForm.hidden) {
    closeGroupForm();
    return;
  }
  groupForm.hidden = false;
  newGroupButton.setAttribute("aria-expanded", "true");
  groupNameInput.focus();
});

document.querySelector("#cancel-group").addEventListener("click", () => {
  closeGroupForm();
  newGroupButton.focus();
});

groupNameInput.addEventListener("input", clearGroupError);
groupForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const name = groupNameInput.value.trim().replace(/\s+/g, " ").normalize("NFC");
  const names = ["Все задачи", "Без группы", ...groups.values()];
  const duplicate = names.some((label) => label.toLocaleLowerCase("ru-RU") === name.toLocaleLowerCase("ru-RU"));
  if (!name || name.length > 32 || duplicate) {
    groupError.textContent = duplicate ? "Группа с таким названием уже есть." : "Введите название от 1 до 32 символов.";
    groupError.hidden = false;
    groupNameInput.setAttribute("aria-invalid", "true");
    groupNameInput.focus();
    return;
  }

  const id = createId();
  groups.set(id, name);
  saveItems(groupsKey, [...groups].filter(([key]) => !defaultGroups.has(key)));
  closeGroupForm();
  populateGroups(groupInput, id);
  renderGroupFilters();
  selectGroup(id);
  currentGroupButton().focus();
  announcement.textContent = "Группа создана.";
});

function currentGroupButton() {
  return [...groupFilters.children].find((button) => button.dataset.group === activeGroup);
}

function renderTasks() {
  const visible = tasks.filter((task) => {
    if (activeGroup !== "all" && task.group !== activeGroup) return false;
    if (activeFilter === "active") return !task.done;
    if (activeFilter === "done") return task.done;
    return true;
  });

  list.replaceChildren(...visible.map(createTaskRow));
  taskTable.hidden = visible.length === 0;
  empty.hidden = visible.length > 0;
  [emptyTitle.textContent, emptyDescription.textContent] = emptyMessages[activeFilter];
  if (activeGroup !== "all" && activeFilter === "all") {
    emptyTitle.textContent = activeGroup ? "В этой группе пока нет задач" : "Задач без группы пока нет";
  }

  for (const button of groupFilters.children) {
    button.setAttribute("aria-pressed", String(button.dataset.group === activeGroup));
  }
  for (const button of filters) {
    button.setAttribute("aria-pressed", String(button.dataset.filter === activeFilter));
  }

  const done = tasks.filter((task) => task.done).length;
  const percentage = tasks.length ? Math.round((done / tasks.length) * 100) : 0;
  progress.value = percentage;
  percent.textContent = percentage + "%";
  total.textContent = tasks.length;
  remaining.textContent = tasks.length - done;
}

function createTaskRow(task, index) {
  const row = document.createElement("tr");
  row.className = "task";

  const label = document.createElement("label");
  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.checked = task.done;
  checkbox.addEventListener("change", () => {
    task.done = checkbox.checked;
    saveTasks();
    render();
    focusTaskControl(index, "input");
    announcement.textContent = task.done ? "Задача выполнена." : "Задача снова активна.";
  });

  const title = document.createElement("span");
  title.textContent = task.title;
  label.append(checkbox, title);
  const group = document.createElement("select");
  group.className = "task-group";
  group.setAttribute("aria-label", "Группа задачи «" + task.title + "»");
  populateGroups(group, task.group);
  group.addEventListener("change", () => {
    task.group = group.value;
    saveTasks();
    render();
    focusTaskControl(index, "select", currentGroupButton());
    announcement.textContent = "Группа задачи обновлена.";
  });
  row.insertCell().append(label, group);
  row.insertCell().append(createPriorityBadge(task.priority));

  const deadline = row.insertCell();
  deadline.className = "deadline";
  if (task.date) {
    const time = document.createElement("time");
    time.dateTime = task.time ? task.date + "T" + task.time : task.date;
    const date = parseDate(task.date);
    const format = date.getUTCFullYear() === new Date().getFullYear() ? shortDayFormat : shortDayWithYear;
    time.textContent = displayDate(format.format(date));
    if (task.time) {
      const hours = document.createElement("span");
      hours.textContent = task.time;
      time.append(hours);
    }
    deadline.append(time);
  } else {
    deadline.textContent = "Без срока";
  }

  const remove = document.createElement("button");
  remove.type = "button";
  remove.className = "remove";
  remove.textContent = "×";
  remove.setAttribute("aria-label", "Удалить задачу «" + task.title + "»");
  remove.addEventListener("click", () => {
    tasks = tasks.filter((item) => item.id !== task.id);
    saveTasks();
    render();
    focusTaskControl(index, "button");
    announcement.textContent = "Задача удалена.";
  });

  row.insertCell().append(remove);
  return row;
}

function createPriorityBadge(priority) {
  const badge = document.createElement("span");
  badge.className = "priority priority-" + priority;
  badge.textContent = priorityLabels[priority];
  return badge;
}

function focusTaskControl(index, selector, fallback) {
  const nextRow = list.children[Math.min(index, list.children.length - 1)];
  const target = nextRow?.querySelector(selector) ?? fallback ?? filters.find((button) =>
    button.dataset.filter === activeFilter
  );
  target.focus();
}

function clearInputError() {
  error.hidden = true;
  for (const field of [input, dateInput, timeInput]) field.removeAttribute("aria-invalid");
}

function showInputError(field, message) {
  clearInputError();
  error.textContent = message;
  error.hidden = false;
  field.setAttribute("aria-invalid", "true");
  field.focus();
  announcement.textContent = message;
}

for (const field of [input, dateInput, timeInput]) {
  field.addEventListener("input", clearInputError);
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const title = input.value.trim();
  if (!title) {
    showInputError(input, "Введите название задачи.");
    return;
  }
  const date = parseDate(dateInput.value);
  if (dateInput.validity.badInput || (dateInput.value && !date)) {
    showInputError(dateInput, "Введите корректную дату.");
    return;
  }
  if (timeInput.validity.badInput) {
    showInputError(timeInput, "Введите корректное время.");
    return;
  }
  if (timeInput.value && !date) {
    showInputError(dateInput, "Укажите дату для выбранного времени.");
    return;
  }

  const group = groupInput.value;
  tasks.unshift({
    id: createId(), title, group, done: false,
    priority: priorityInput.value,
    date: dateInput.value,
    time: timeInput.value,
  });
  if (date) selectedDate = date;
  if (activeGroup !== "all") activeGroup = group;
  if (activeFilter === "done") activeFilter = "all";
  saveTasks();
  render();
  form.reset();
  groupInput.value = activeGroup === "all" ? "" : activeGroup;
  clearInputError();
  input.focus();
  announcement.textContent = "Задача добавлена.";
});

for (const button of filters) {
  button.addEventListener("click", () => {
    activeFilter = button.dataset.filter;
    renderTasks();
  });
}

function createCalendarDay(date, dayTasks, todayKey, selectedKey) {
  const key = dateKey(date);
  const cell = document.createElement("button");
  cell.type = "button";
  cell.className = "calendar-day";
  cell.dataset.date = key;
  cell.disabled = !parseDate(key);
  cell.setAttribute("aria-pressed", String(key === selectedKey));
  const label = fullDayFormat.format(date);
  cell.setAttribute("aria-label", dayTasks.length ? label + ", задач: " + dayTasks.length : label);
  if (key === todayKey) cell.setAttribute("aria-current", "date");
  if (calendarView === "month" && date.getUTCMonth() !== selectedDate.getUTCMonth()) {
    cell.classList.add("outside-month");
  }

  const number = document.createElement("span");
  number.className = "day-number";
  number.textContent = date.getUTCDate();
  cell.append(number);
  if (dayTasks.length) {
    const count = document.createElement("span");
    count.className = "day-count";
    count.textContent = dayTasks.length;
    if (dayTasks.some((task) => task.priority === "high" && !task.done)) count.classList.add("urgent");
    cell.append(count);
  }

  const limit = calendarView === "week" ? 3 : 1;
  for (const task of dayTasks.slice(0, limit)) {
    const entry = document.createElement("span");
    entry.className = "calendar-entry priority-" + task.priority;
    if (task.done) entry.classList.add("is-done");
    entry.textContent = task.time ? task.time + " " + task.title : task.title;
    cell.append(entry);
  }
  if (dayTasks.length > limit) {
    const more = document.createElement("span");
    more.className = "calendar-entry more";
    more.textContent = "+" + (dayTasks.length - limit);
    cell.append(more);
  }
  cell.addEventListener("click", () => {
    selectedDate = date;
    renderCalendar();
    calendarDays.querySelector('[data-date="' + key + '"]')?.focus();
  });
  return cell;
}

function createAgendaRow(task, dayLabel) {
  const row = document.createElement("li");
  const time = document.createElement("time");
  time.className = "agenda-time";
  time.dateTime = task.time ? task.date + "T" + task.time : task.date;
  time.textContent = task.time || "Без времени";
  if (dayLabel) {
    const day = document.createElement("span");
    day.textContent = dayLabel;
    time.prepend(day);
  }

  const details = document.createElement("div");
  const title = document.createElement("span");
  title.className = "agenda-task";
  title.textContent = task.title;
  if (task.done) {
    title.classList.add("is-done");
    const status = document.createElement("span");
    status.className = "sr-only";
    status.textContent = " (выполнено)";
    title.append(status);
  }
  details.append(title);
  if (task.group) {
    const group = document.createElement("span");
    group.className = "agenda-group";
    group.textContent = groups.get(task.group);
    details.append(group);
  }

  row.append(time, details, createPriorityBadge(task.priority));
  return row;
}

function renderAgenda(dayTasks) {
  agendaTitle.textContent = displayDate(fullDayFormat.format(selectedDate));
  agendaEmpty.hidden = dayTasks.length > 0;
  agendaList.hidden = dayTasks.length === 0;
  agendaList.replaceChildren(...dayTasks.map((task) => createAgendaRow(task)));
}

function renderUpcoming(byDay, currentDate) {
  const sunday = shiftDays(mondayOf(currentDate), 6);
  upcomingPeriod.textContent = displayDate(weekFormat.formatRange(currentDate, sunday));
  const rows = [];
  for (let date = currentDate; date <= sunday; date = shiftDays(date, 1)) {
    const entries = byDay.get(dateKey(date)) ?? [];
    const label = displayDate(shortDayFormat.format(date));
    for (const task of entries) {
      if (!task.done) rows.push(createAgendaRow(task, label));
    }
  }
  upcomingEmpty.hidden = rows.length > 0;
  upcomingList.hidden = rows.length === 0;
  upcomingList.replaceChildren(...rows);
}

function renderCalendar() {
  const week = calendarView === "week";
  const firstOfMonth = civilDate(selectedDate.getUTCFullYear(), selectedDate.getUTCMonth(), 1);
  const first = mondayOf(week ? selectedDate : firstOfMonth);
  const lastOfMonth = civilDate(selectedDate.getUTCFullYear(), selectedDate.getUTCMonth() + 1, 0);
  const last = shiftDays(week ? first : mondayOf(lastOfMonth), 6);
  periodLabel.textContent = week
    ? displayDate(weekFormat.formatRange(first, last))
    : displayDate(monthFormat.format(firstOfMonth));
  previousPeriod.setAttribute("aria-label", week ? "Предыдущая неделя" : "Предыдущий месяц");
  nextPeriod.setAttribute("aria-label", week ? "Следующая неделя" : "Следующий месяц");
  previousPeriod.disabled = !parseDate(dateKey(shiftPeriod(selectedDate, -1)));
  nextPeriod.disabled = !parseDate(dateKey(shiftPeriod(selectedDate, 1)));
  for (const button of viewButtons) {
    button.setAttribute("aria-pressed", String(button.dataset.calendarView === calendarView));
  }

  const byDay = new Map();
  for (const task of tasks) {
    if (!task.date) continue;
    if (!byDay.has(task.date)) byDay.set(task.date, []);
    byDay.get(task.date).push(task);
  }
  for (const entries of byDay.values()) {
    entries.sort((a, b) => (a.time || "24:00").localeCompare(b.time || "24:00"));
  }

  const currentDate = today();
  const todayKey = dateKey(currentDate);
  const selectedKey = dateKey(selectedDate);
  const cells = [];
  for (let date = first; date <= last; date = shiftDays(date, 1)) {
    cells.push(createCalendarDay(date, byDay.get(dateKey(date)) ?? [], todayKey, selectedKey));
  }
  calendarDays.dataset.view = calendarView;
  calendarDays.replaceChildren(...cells);
  renderAgenda(byDay.get(selectedKey) ?? []);
  renderUpcoming(byDay, currentDate);
}

for (const button of viewButtons) {
  button.addEventListener("click", () => {
    calendarView = button.dataset.calendarView;
    renderCalendar();
  });
}

for (const [button, direction] of [[previousPeriod, -1], [nextPeriod, 1]]) {
  button.addEventListener("click", () => {
    selectedDate = shiftPeriod(selectedDate, direction);
    renderCalendar();
  });
}

document.querySelector("#calendar-today").addEventListener("click", () => {
  selectedDate = today();
  renderCalendar();
});

document.querySelector("#add-on-day").addEventListener("click", () => {
  dateInput.value = dateKey(selectedDate);
  clearInputError();
  input.focus();
});

function render() {
  renderTasks();
  renderCalendar();
}

populateGroups(groupInput, "");
renderGroupFilters();
render();
