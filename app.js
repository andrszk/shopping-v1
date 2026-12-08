// Simple shopping list — persisted in localStorage (best fit: persistent,
// synchronous, ~5MB, no backend needed). Duplicate names are kept as
// separate rows per user choice.

const STORAGE_KEY = "shopping-list-v1";

const form = document.getElementById("add-form");
const nameInput = document.getElementById("item-name");
const qtyInput = document.getElementById("item-qty");
const listEl = document.getElementById("list");
const emptyStateEl = document.getElementById("empty-state");
const counterEl = document.getElementById("counter");
const clearBoughtBtn = document.getElementById("clear-bought");
const clearAllBtn = document.getElementById("clear-all");

let items = load();

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    // Sanitize in case of corrupt/hand-edited data.
    return parsed.filter(
      (it) =>
        it &&
        typeof it.id === "string" &&
        typeof it.name === "string" &&
        Number.isFinite(it.qty)
    );
  } catch {
    return [];
  }
}

function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
}

function makeId() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function parseQty(value) {
  const n = parseInt(value, 10);
  if (!Number.isFinite(n)) return 1;
  return Math.min(99, Math.max(1, n));
}

// Display: unchecked first (by creation order), checked last.
function sortedItems() {
  return [...items].sort((a, b) => {
    if (a.checked !== b.checked) return a.checked ? 1 : -1;
    return a.createdAt - b.createdAt;
  });
}

function render() {
  listEl.innerHTML = "";

  for (const item of sortedItems()) {
    listEl.appendChild(renderItem(item));
  }

  const total = items.length;
  const bought = items.filter((it) => it.checked).length;
  counterEl.textContent = `${bought} of ${total} bought`;
  emptyStateEl.style.display = total === 0 ? "block" : "none";
  clearBoughtBtn.disabled = bought === 0;
  clearAllBtn.disabled = total === 0;
}

function renderItem(item) {
  const li = document.createElement("li");
  li.className = "item" + (item.checked ? " checked" : "");
  li.dataset.id = item.id;

  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.className = "item-toggle";
  checkbox.checked = !!item.checked;
  checkbox.setAttribute("aria-label", `Mark ${item.name} as bought`);
  checkbox.addEventListener("change", () => toggleItem(item.id));

  const main = document.createElement("div");
  main.className = "item-main";
  main.title = "Click to edit";
  main.addEventListener("click", () => startEdit(li, item));

  // textContent = XSS-safe (no innerHTML with user data anywhere).
  const nameSpan = document.createElement("span");
  nameSpan.className = "item-name";
  nameSpan.textContent = item.name;

  const qtySpan = document.createElement("span");
  qtySpan.className = "item-qty";
  qtySpan.textContent = `× ${item.qty}`;

  main.append(nameSpan, qtySpan);

  const actions = document.createElement("div");
  actions.className = "item-actions";

  const editBtn = document.createElement("button");
  editBtn.type = "button";
  editBtn.className = "icon-btn";
  editBtn.textContent = "Edit";
  editBtn.setAttribute("aria-label", `Edit ${item.name}`);
  editBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    startEdit(li, item);
  });

  const delBtn = document.createElement("button");
  delBtn.type = "button";
  delBtn.className = "icon-btn";
  delBtn.textContent = "✕";
  delBtn.setAttribute("aria-label", `Delete ${item.name}`);
  delBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    deleteItem(item.id);
  });

  actions.append(editBtn, delBtn);
  li.append(checkbox, main, actions);
  return li;
}

function startEdit(li, item) {
  // Avoid opening two editors.
  if (li.querySelector(".edit-form")) return;

  li.innerHTML = "";

  const editForm = document.createElement("form");
  editForm.className = "edit-form";

  const nameEdit = document.createElement("input");
  nameEdit.type = "text";
  nameEdit.value = item.name;
  nameEdit.maxLength = 100;
  nameEdit.setAttribute("aria-label", "Item name");

  const qtyEdit = document.createElement("input");
  qtyEdit.type = "number";
  qtyEdit.min = "1";
  qtyEdit.max = "99";
  qtyEdit.value = String(item.qty);
  qtyEdit.setAttribute("aria-label", "Quantity");

  const saveBtn = document.createElement("button");
  saveBtn.type = "submit";
  saveBtn.textContent = "Save";

  const cancelBtn = document.createElement("button");
  cancelBtn.type = "button";
  cancelBtn.className = "icon-btn";
  cancelBtn.textContent = "Cancel";
  cancelBtn.addEventListener("click", render);

  editForm.append(nameEdit, qtyEdit, saveBtn, cancelBtn);
  li.appendChild(editForm);
  nameEdit.focus();
  nameEdit.select();

  editForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const newName = nameEdit.value.trim();
    if (!newName) {
      nameEdit.focus();
      return;
    }
    item.name = newName;
    item.qty = parseQty(qtyEdit.value);
    save();
    render();
  });

  nameEdit.addEventListener("keydown", (e) => {
    if (e.key === "Escape") render();
  });
}

function toggleItem(id) {
  const item = items.find((it) => it.id === id);
  if (!item) return;
  item.checked = !item.checked;
  save();
  render();
}

function deleteItem(id) {
  items = items.filter((it) => it.id !== id);
  save();
  render();
}

form.addEventListener("submit", (e) => {
  e.preventDefault();
  const name = nameInput.value.trim();
  if (!name) {
    nameInput.focus();
    return;
  }
  // Duplicates allowed as separate rows — always push a new entry.
  items.push({
    id: makeId(),
    name,
    qty: parseQty(qtyInput.value),
    checked: false,
    createdAt: Date.now(),
  });
  save();
  render();
  form.reset();
  qtyInput.value = "1";
  nameInput.focus();
});

clearBoughtBtn.addEventListener("click", () => {
  if (!items.some((it) => it.checked)) return;
  if (!confirm("Remove all bought items?")) return;
  items = items.filter((it) => !it.checked);
  save();
  render();
});

clearAllBtn.addEventListener("click", () => {
  if (items.length === 0) return;
  if (!confirm("Remove everything from the list?")) return;
  items = [];
  save();
  render();
});

render();
