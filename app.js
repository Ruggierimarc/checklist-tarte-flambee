import {
  STORAGE_KEY,
  calculateProgress,
  createEvent,
  duplicateEvent,
  itemMatches,
  makeId,
  sanitizeImportedEvent,
  serializeEvent,
  todayLocal,
} from "./app-core.js";

const state = {
  events: [],
  activeEventId: null,
  filter: "all",
  query: "",
  installPrompt: null,
};

const elements = {
  eventList: document.querySelector("#event-list"),
  checklist: document.querySelector("#checklist"),
  itemTemplate: document.querySelector("#item-template"),
  eventName: document.querySelector("#event-name"),
  eventDate: document.querySelector("#event-date"),
  eventLocation: document.querySelector("#event-location"),
  eventNotes: document.querySelector("#event-notes"),
  progressPercent: document.querySelector("#progress-percent"),
  progressBar: document.querySelector("#progress-bar"),
  progressTrack: document.querySelector(".progress-track"),
  progressDetail: document.querySelector("#progress-detail"),
  searchInput: document.querySelector("#search-input"),
  importFile: document.querySelector("#import-file"),
  eventDialog: document.querySelector("#event-dialog"),
  eventForm: document.querySelector("#event-form"),
  newEventName: document.querySelector("#new-event-name"),
  newEventDate: document.querySelector("#new-event-date"),
  toast: document.querySelector("#toast"),
  printTitle: document.querySelector("#print-title"),
  printMeta: document.querySelector("#print-meta"),
  installButton: document.querySelector("#install-button"),
};

function activeEvent() {
  return state.events.find((event) => event.id === state.activeEventId) ?? state.events[0];
}

function save() {
  const payload = { version: 2, activeEventId: state.activeEventId, events: state.events };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    showToast("Impossible d’enregistrer sur cet appareil.", true);
  }
}

function load() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (stored?.version === 2 && Array.isArray(stored.events) && stored.events.length) {
      state.events = stored.events.map(sanitizeImportedEvent);
      const previousIndex = stored.events.findIndex((event) => event.id === stored.activeEventId);
      state.activeEventId = state.events[Math.max(0, previousIndex)]?.id;
      return;
    }
  } catch {
    localStorage.removeItem(STORAGE_KEY);
  }
  const firstEvent = createEvent("Prochaine prestation");
  state.events = [firstEvent];
  state.activeEventId = firstEvent.id;
  save();
}

let toastTimer;
function showToast(message, isError = false) {
  clearTimeout(toastTimer);
  elements.toast.textContent = message;
  elements.toast.classList.toggle("error", isError);
  elements.toast.classList.add("visible");
  toastTimer = setTimeout(() => elements.toast.classList.remove("visible"), 2800);
}

function touchEvent(event) {
  event.updatedAt = new Date().toISOString();
  save();
}

function updateEventField(field, value) {
  const event = activeEvent();
  if (!event) return;
  event[field] = value;
  touchEvent(event);
  if (field === "name" || field === "date" || field === "location") {
    renderEventList();
    updatePrintHeader();
  }
}

function formatDate(date) {
  if (!date) return "Date à définir";
  const parsed = new Date(`${date}T12:00:00`);
  return Number.isNaN(parsed.getTime())
    ? "Date à définir"
    : new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric" }).format(parsed);
}

function renderEventList() {
  elements.eventList.replaceChildren();
  [...state.events]
    .sort((a, b) => (a.date || "9999").localeCompare(b.date || "9999"))
    .forEach((event) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "event-list-button";
      button.classList.toggle("active", event.id === state.activeEventId);
      button.setAttribute("aria-current", event.id === state.activeEventId ? "true" : "false");
      const name = document.createElement("strong");
      name.textContent = event.name || "Sans nom";
      const meta = document.createElement("span");
      meta.textContent = formatDate(event.date);
      button.append(name, meta);
      button.addEventListener("click", () => {
        state.activeEventId = event.id;
        state.query = "";
        state.filter = "all";
        elements.searchInput.value = "";
        save();
        render();
      });
      elements.eventList.append(button);
    });
}

function updateProgress() {
  const event = activeEvent();
  const progress = calculateProgress(event.items);
  elements.progressPercent.textContent = `${progress.percent} %`;
  elements.progressBar.style.width = `${progress.percent}%`;
  elements.progressTrack.setAttribute("aria-valuenow", String(progress.percent));
  elements.progressDetail.textContent = `${progress.loaded} sur ${progress.planned} article${progress.planned > 1 ? "s" : ""} chargé${progress.loaded > 1 ? "s" : ""}`;
}

function updatePrintHeader() {
  const event = activeEvent();
  elements.printTitle.textContent = event.name || "Checklist de chargement";
  elements.printMeta.textContent = [formatDate(event.date), event.location].filter(Boolean).join(" · ");
}

function updateItem(event, item, field, value, rerender = false) {
  item[field] = value;
  if (field === "planned" && !value) item.loaded = false;
  touchEvent(event);
  updateProgress();
  if (rerender) renderChecklist();
}

function makeItemCard(event, item) {
  const card = elements.itemTemplate.content.firstElementChild.cloneNode(true);
  card.dataset.itemId = item.id;
  card.classList.toggle("is-loaded", item.loaded);
  card.classList.toggle("not-planned", !item.planned);

  const loadedInput = card.querySelector(".loaded-input");
  const plannedInput = card.querySelector(".planned-input");
  const nameInput = card.querySelector(".item-name");
  const quantityInput = card.querySelector(".item-quantity");
  const assigneeInput = card.querySelector(".item-assignee");
  const noteInput = card.querySelector(".item-note");

  loadedInput.checked = item.loaded;
  loadedInput.disabled = !item.planned;
  plannedInput.checked = item.planned;
  nameInput.value = item.name;
  quantityInput.value = item.quantity;
  assigneeInput.value = item.assignee;
  noteInput.value = item.note;

  loadedInput.addEventListener("change", () => {
    updateItem(event, item, "loaded", loadedInput.checked);
    card.classList.toggle("is-loaded", item.loaded);
  });
  plannedInput.addEventListener("change", () => updateItem(event, item, "planned", plannedInput.checked, true));
  nameInput.addEventListener("change", () => updateItem(event, item, "name", nameInput.value.trim() || "Article"));
  quantityInput.addEventListener("change", () => updateItem(event, item, "quantity", quantityInput.value.trim() || "1"));
  assigneeInput.addEventListener("change", () => updateItem(event, item, "assignee", assigneeInput.value.trim()));
  noteInput.addEventListener("change", () => updateItem(event, item, "note", noteInput.value.trim()));
  card.querySelector(".delete-item-button").addEventListener("click", () => {
    if (!confirm(`Supprimer « ${item.name} » de cette liste ?`)) return;
    event.items = event.items.filter((candidate) => candidate.id !== item.id);
    touchEvent(event);
    renderChecklist();
    updateProgress();
    showToast("Article supprimé.");
  });
  return card;
}

function addItem(event, category) {
  const item = {
    id: makeId("item"),
    category,
    name: "Nouvel article",
    planned: true,
    loaded: false,
    quantity: "1",
    assignee: "",
    note: "",
  };
  const lastCategoryIndex = event.items.reduce((last, candidate, index) => candidate.category === category ? index : last, -1);
  event.items.splice(lastCategoryIndex + 1, 0, item);
  touchEvent(event);
  renderChecklist();
  updateProgress();
  requestAnimationFrame(() => {
    const input = elements.checklist.querySelector(`[data-item-id="${CSS.escape(item.id)}"] .item-name`);
    input?.focus();
    input?.select();
  });
}

function renderChecklist() {
  const event = activeEvent();
  elements.checklist.replaceChildren();
  const visibleItems = event.items.filter((item) => itemMatches(item, state.query, state.filter));
  const categories = [...new Set(event.items.map((item) => item.category))];

  categories.forEach((category) => {
    const categoryItems = visibleItems.filter((item) => item.category === category);
    if (categoryItems.length === 0) return;
    const section = document.createElement("section");
    section.className = "category-section";
    const heading = document.createElement("div");
    heading.className = "category-heading";
    const headingText = document.createElement("div");
    const title = document.createElement("h2");
    title.textContent = category;
    const count = document.createElement("span");
    const plannedCount = event.items.filter((item) => item.category === category && item.planned).length;
    count.textContent = `${plannedCount} prévu${plannedCount > 1 ? "s" : ""}`;
    headingText.append(title, count);
    const addButton = document.createElement("button");
    addButton.type = "button";
    addButton.className = "add-item-button no-print";
    addButton.textContent = "+ Ajouter";
    addButton.addEventListener("click", () => addItem(event, category));
    heading.append(headingText, addButton);
    const cards = document.createElement("div");
    cards.className = "item-list";
    categoryItems.forEach((item) => cards.append(makeItemCard(event, item)));
    section.append(heading, cards);
    elements.checklist.append(section);
  });

  if (visibleItems.length === 0) {
    const empty = document.createElement("div");
    empty.className = "empty-state no-print";
    empty.innerHTML = "<strong>Aucun article trouvé</strong><span>Modifiez la recherche ou le filtre.</span>";
    elements.checklist.append(empty);
  }
}

function renderFilterButtons() {
  document.querySelectorAll(".filter-button").forEach((button) => {
    const active = button.dataset.filter === state.filter;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
  });
}

function render() {
  const event = activeEvent();
  if (!event) return;
  elements.eventName.value = event.name;
  elements.eventDate.value = event.date;
  elements.eventLocation.value = event.location;
  elements.eventNotes.value = event.notes;
  renderEventList();
  renderFilterButtons();
  renderChecklist();
  updateProgress();
  updatePrintHeader();
}

function openEventDialog() {
  elements.newEventName.value = "";
  elements.newEventDate.value = todayLocal();
  elements.eventDialog.showModal();
  requestAnimationFrame(() => elements.newEventName.focus());
}

function downloadEvent() {
  const event = activeEvent();
  const blob = new Blob([serializeEvent(event)], { type: "application/json" });
  const link = document.createElement("a");
  const safeName = event.name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "").toLowerCase();
  link.href = URL.createObjectURL(blob);
  link.download = `checklist-${safeName || "prestation"}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  showToast("Checklist exportée.");
}

async function importEvent(file) {
  if (!file) return;
  try {
    if (file.size > 1_000_000) throw new Error("Le fichier est trop volumineux.");
    const parsed = JSON.parse(await file.text());
    const imported = sanitizeImportedEvent(parsed);
    imported.name = `${imported.name} — importée`.slice(0, 100);
    state.events.push(imported);
    state.activeEventId = imported.id;
    save();
    render();
    showToast("Checklist importée avec succès.");
  } catch (error) {
    showToast(error instanceof Error ? error.message : "Import impossible.", true);
  } finally {
    elements.importFile.value = "";
  }
}

function bindEvents() {
  elements.eventName.addEventListener("change", () => updateEventField("name", elements.eventName.value.trim() || "Sans nom"));
  elements.eventDate.addEventListener("change", () => updateEventField("date", elements.eventDate.value));
  elements.eventLocation.addEventListener("change", () => updateEventField("location", elements.eventLocation.value.trim()));
  elements.eventNotes.addEventListener("change", () => updateEventField("notes", elements.eventNotes.value.trim()));

  document.querySelector("#new-event-button").addEventListener("click", openEventDialog);
  document.querySelectorAll("[data-close-dialog]").forEach((button) => button.addEventListener("click", () => elements.eventDialog.close()));
  elements.eventForm.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!elements.eventForm.reportValidity()) return;
    const created = createEvent(elements.newEventName.value, elements.newEventDate.value);
    state.events.push(created);
    state.activeEventId = created.id;
    save();
    elements.eventDialog.close();
    render();
    showToast("Nouvelle prestation créée.");
  });

  document.querySelector("#duplicate-button").addEventListener("click", () => {
    const copy = duplicateEvent(activeEvent());
    state.events.push(copy);
    state.activeEventId = copy.id;
    save();
    render();
    showToast("Prestation dupliquée, cases remises à zéro.");
  });

  document.querySelector("#delete-event-button").addEventListener("click", () => {
    const event = activeEvent();
    if (!confirm(`Supprimer définitivement la prestation « ${event.name} » de cet appareil ?`)) return;
    state.events = state.events.filter((candidate) => candidate.id !== event.id);
    if (state.events.length === 0) state.events.push(createEvent("Prochaine prestation"));
    state.activeEventId = state.events[0].id;
    save();
    render();
    showToast("Prestation supprimée.");
  });

  document.querySelector("#export-button").addEventListener("click", downloadEvent);
  document.querySelector("#import-button").addEventListener("click", () => elements.importFile.click());
  elements.importFile.addEventListener("change", () => importEvent(elements.importFile.files?.[0]));
  document.querySelector("#print-button").addEventListener("click", () => window.print());

  elements.searchInput.addEventListener("input", () => {
    state.query = elements.searchInput.value;
    renderChecklist();
  });
  document.querySelector("#filter-buttons").addEventListener("click", (event) => {
    const button = event.target.closest("[data-filter]");
    if (!button) return;
    state.filter = button.dataset.filter;
    renderFilterButtons();
    renderChecklist();
  });

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    state.installPrompt = event;
    elements.installButton.classList.remove("hidden");
  });
  elements.installButton.addEventListener("click", async () => {
    if (!state.installPrompt) return;
    state.installPrompt.prompt();
    await state.installPrompt.userChoice;
    state.installPrompt = null;
    elements.installButton.classList.add("hidden");
  });
}

load();
bindEvents();
render();

if ("serviceWorker" in navigator && location.protocol !== "file:") {
  window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(() => {}));
}
