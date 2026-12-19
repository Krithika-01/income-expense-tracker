const STORAGE_KEY = "pennytrack-transactions";

const form = document.getElementById("transactionForm");
const descriptionInput = document.getElementById("description");
const amountInput = document.getElementById("amount");
const typeInput = document.getElementById("type");
const categoryInput = document.getElementById("category");
const dateInput = document.getElementById("date");
const formError = document.getElementById("formError");
const transactionList = document.getElementById("transactionList");
const filterType = document.getElementById("filterType");
const searchInput = document.getElementById("searchInput");

let transactions = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
let editingId = null;

const today = new Date();
const localDate = new Date(today.getTime() - today.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
dateInput.value = localDate;
document.getElementById("todayLabel").textContent = today.toLocaleDateString("en-IN", {
  day: "numeric", month: "short", year: "numeric"
});
document.getElementById("year").textContent = today.getFullYear();

function saveTransactions() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
}

function formatMoney(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency", currency: "INR", maximumFractionDigits: 2
  }).format(value);
}

function formatDate(dateString) {
  return new Date(`${dateString}T00:00:00`).toLocaleDateString("en-IN", {
    day: "numeric", month: "short", year: "numeric"
  });
}

function updateSummary() {
  const income = transactions
    .filter(item => item.type === "income")
    .reduce((total, item) => total + item.amount, 0);
  const expense = transactions
    .filter(item => item.type === "expense")
    .reduce((total, item) => total + item.amount, 0);

  document.getElementById("totalIncome").textContent = formatMoney(income);
  document.getElementById("totalExpense").textContent = formatMoney(expense);
  document.getElementById("balance").textContent = formatMoney(income - expense);
}

function renderTransactions() {
  const searchTerm = searchInput.value.trim().toLowerCase();
  const selectedType = filterType.value;

  const visibleTransactions = [...transactions]
    .filter(item => selectedType === "all" || item.type === selectedType)
    .filter(item => `${item.description} ${item.category}`.toLowerCase().includes(searchTerm))
    .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);

  document.getElementById("transactionCount").textContent =
    `${transactions.length} ${transactions.length === 1 ? "record" : "records"}`;

  if (visibleTransactions.length === 0) {
    const message = transactions.length === 0
      ? ["No transactions yet", "Add your first income or expense to get started."]
      : ["No matching transactions", "Try changing your filter or search."];
    transactionList.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">▤</div>
        <h3>${message[0]}</h3><p>${message[1]}</p>
      </div>`;
    return;
  }

  transactionList.innerHTML = visibleTransactions.map(item => `
    <article class="transaction-item ${item.type}">
      <div class="transaction-symbol">${item.type === "income" ? "↗" : "↘"}</div>
      <div class="transaction-info">
        <p class="transaction-name">${escapeHTML(item.description)}</p>
        <p class="transaction-meta">${escapeHTML(item.category)} · ${formatDate(item.date)}</p>
      </div>
      <div class="transaction-right">
        <p class="transaction-amount">${item.type === "income" ? "+" : "−"}${formatMoney(item.amount)}</p>
        <div class="item-actions">
          <button type="button" data-action="edit" data-id="${item.id}" aria-label="Edit ${escapeHTML(item.description)}">Edit</button>
          <button type="button" data-action="delete" data-id="${item.id}" aria-label="Delete ${escapeHTML(item.description)}">Delete</button>
        </div>
      </div>
    </article>`).join("");
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
  })[character]);
}

function refreshUI() {
  updateSummary();
  renderTransactions();
  saveTransactions();
}

function resetForm() {
  form.reset();
  dateInput.value = localDate;
  editingId = null;
  document.getElementById("formTitle").textContent = "New transaction";
  document.getElementById("submitButton").textContent = "＋ Add transaction";
  document.getElementById("cancelEdit").classList.add("hidden");
  formError.textContent = "";
}

form.addEventListener("submit", event => {
  event.preventDefault();

  const description = descriptionInput.value.trim();
  const amount = Number(amountInput.value);
  const type = typeInput.value;
  const category = categoryInput.value;
  const date = dateInput.value;

  if (!description || !amountInput.value || !category || !date) {
    formError.textContent = "Please fill in all fields.";
    return;
  }
  if (!Number.isFinite(amount) || amount <= 0) {
    formError.textContent = "Amount must be a number greater than zero.";
    amountInput.focus();
    return;
  }

  const transaction = {
    id: editingId || Date.now(),
    description,
    amount,
    type,
    category,
    date
  };

  if (editingId) {
    transactions = transactions.map(item => item.id === editingId ? transaction : item);
  } else {
    transactions.push(transaction);
  }

  resetForm();
  refreshUI();
});

transactionList.addEventListener("click", event => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;

  const id = Number(button.dataset.id);
  const action = button.dataset.action;
  const selected = transactions.find(item => item.id === id);
  if (!selected) return;

  if (action === "delete") {
    if (!confirm(`Delete "${selected.description}"?`)) return;
    transactions = transactions.filter(item => item.id !== id);
    if (editingId === id) resetForm();
    refreshUI();
  }

  if (action === "edit") {
    editingId = id;
    descriptionInput.value = selected.description;
    amountInput.value = selected.amount;
    typeInput.value = selected.type;
    categoryInput.value = selected.category;
    dateInput.value = selected.date;
    document.getElementById("formTitle").textContent = "Edit transaction";
    document.getElementById("submitButton").textContent = "Save changes";
    document.getElementById("cancelEdit").classList.remove("hidden");
    formError.textContent = "";
    descriptionInput.focus();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
});

document.getElementById("cancelEdit").addEventListener("click", resetForm);
filterType.addEventListener("change", renderTransactions);
searchInput.addEventListener("input", renderTransactions);

document.getElementById("clearButton").addEventListener("click", () => {
  if (transactions.length === 0) {
    alert("There are no transactions to clear.");
    return;
  }
  if (!confirm("Delete all transactions? This cannot be undone.")) return;
  transactions = [];
  resetForm();
  refreshUI();
});

document.getElementById("exportButton").addEventListener("click", () => {
  if (transactions.length === 0) {
    alert("Add a transaction before exporting.");
    return;
  }
  const rows = [
    ["Description", "Amount", "Type", "Category", "Date"],
    ...transactions.map(item => [item.description, item.amount, item.type, item.category, item.date])
  ];
  const csv = rows.map(row => row.map(value =>
    `"${String(value).replace(/"/g, '""')}"`
  ).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "pennytrack-transactions.csv";
  link.click();
  URL.revokeObjectURL(url);
});

document.getElementById("themeToggle").addEventListener("click", () => {
  document.body.classList.toggle("dark");
  const isDark = document.body.classList.contains("dark");
  document.querySelector("#themeToggle span").textContent = isDark ? "Light mode" : "Dark mode";
  document.querySelector("#themeToggle").firstChild.textContent = isDark ? "☀ " : "☾ ";
});

refreshUI();
