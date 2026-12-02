"use strict";

const storageKey = "simple-todo.tasks.v1";
const form = document.querySelector("#task-form");
const input = document.querySelector("#task-input");
const error = document.querySelector("#input-error");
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

const emptyMessages = {
  all: ["Задач пока нет", "Добавьте первую задачу выше."],
  active: ["Активных задач нет", "Здесь появятся новые и невыполненные задачи."],
  done: ["Выполненных задач пока нет", "Отметьте задачу галочкой, чтобы увидеть её здесь."],
};

let tasks = loadTasks();
let activeFilter = "all";

function loadTasks() {
  try {
    const saved = localStorage.getItem(storageKey);
    if (!saved) return [];

    const parsed = JSON.parse(saved);
    if (!Array.isArray(parsed)) return [];

    return parsed.filter((task) =>
      task && typeof task.id === "string" && typeof task.title === "string"
      && task.title.trim() && typeof task.done === "boolean"
    );
  } catch {
    showStorageError();
    return [];
  }
}

function showStorageError() {
  storageNote.classList.add("has-error");
  storageNote.textContent = "Хранилище недоступно. Изменения могут пропасть после обновления.";
}

function saveTasks() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(tasks));
    if (storageNote.classList.contains("has-error")) {
      storageNote.classList.remove("has-error");
      storageNote.textContent = "Задачи сохраняются в этом браузере.";
    }
  } catch {
    showStorageError();
  }
}

function render() {
  const visible = tasks.filter((task) => {
    if (activeFilter === "active") return !task.done;
    if (activeFilter === "done") return task.done;
    return true;
  });

  list.replaceChildren(...visible.map(createTaskRow));
  list.hidden = visible.length === 0;
  empty.hidden = visible.length > 0;
  [emptyTitle.textContent, emptyDescription.textContent] = emptyMessages[activeFilter];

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
  const row = document.createElement("li");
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

  row.append(label, remove);
  return row;
}

function focusTaskControl(index, selector) {
  const nextRow = list.children[Math.min(index, list.children.length - 1)];
  const target = nextRow?.querySelector(selector) ?? filters.find((button) =>
    button.dataset.filter === activeFilter
  );
  target.focus();
}

function clearInputError() {
  error.hidden = true;
  input.removeAttribute("aria-invalid");
}

input.addEventListener("input", clearInputError);

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const title = input.value.trim();
  if (!title) {
    error.hidden = false;
    input.setAttribute("aria-invalid", "true");
    input.focus();
    announcement.textContent = error.textContent;
    return;
  }

  const id = globalThis.crypto?.randomUUID?.() ?? (Date.now() + "-" + Math.random());
  tasks.unshift({ id, title, done: false });
  if (activeFilter === "done") activeFilter = "all";
  saveTasks();
  render();
  form.reset();
  clearInputError();
  input.focus();
  announcement.textContent = "Задача добавлена.";
});

for (const button of filters) {
  button.addEventListener("click", () => {
    activeFilter = button.dataset.filter;
    render();
  });
}

render();
