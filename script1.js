const STORAGE_KEY = "methuja_taskflow_pro_v1";
const THEME_KEY = "methuja_taskflow_theme";
const SOUND_KEY = "methuja_taskflow_sound";

// DOM Elements
const todoForm = document.getElementById("todoForm");
const todoInput = document.getElementById("todoInput");
const categoryInput = document.getElementById("categoryInput");
const priorityInput = document.getElementById("priorityInput");
const dueDateInput = document.getElementById("dueDateInput");

const searchInput = document.getElementById("searchInput");
const sortSelect = document.getElementById("sortSelect");
const categoryFilter = document.getElementById("categoryFilter");
const filterBtns = document.querySelectorAll(".filter-btn");

const todoList = document.getElementById("todoList");
const emptyState = document.getElementById("emptyState");
const taskCounter = document.getElementById("taskCounter");
const remainingLabel = document.getElementById("remainingLabel");
const progressBar = document.getElementById("progressBar");

const clearCompletedBtn = document.getElementById("clearCompletedBtn");
const exportBtn = document.getElementById("exportBtn");
const importInput = document.getElementById("importInput");

const themeSelect = document.getElementById("themeSelect");
const soundToggleBtn = document.getElementById("soundToggleBtn");

// Pomodoro Elements
const pomoTaskName = document.getElementById("pomoTaskName");
const pomoDisplay = document.getElementById("pomoDisplay");
const pomoStartBtn = document.getElementById("pomoStartBtn");
const pomoResetBtn = document.getElementById("pomoResetBtn");

// Edit Modal Elements
const editModal = document.getElementById("editModal");
const editForm = document.getElementById("editForm");
const editText = document.getElementById("editText");
const editCategory = document.getElementById("editCategory");
const editPriority = document.getElementById("editPriority");
const editDueDate = document.getElementById("editDueDate");
const cancelEditBtn = document.getElementById("cancelEditBtn");

// State
let todos = JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
let currentFilter = "all";
let currentCategory = "all";
let currentSort = "newest";
let searchQuery = "";
let editingId = null;

// Theme & Sound setup
let soundEnabled = localStorage.getItem(SOUND_KEY) !== "off";
soundToggleBtn.textContent = soundEnabled ? "🔊" : "🔇";

const savedTheme = localStorage.getItem(THEME_KEY) || "dark";
document.documentElement.setAttribute("data-theme", savedTheme);
themeSelect.value = savedTheme;

// Web Audio API Sound Effects
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
function playSound(freq, duration = 0.09, type = "sine", vol = 0.06) {
    if (!soundEnabled) return;
    if (audioCtx.state === "suspended") audioCtx.resume();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    gain.gain.setValueAtTime(vol, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + duration);
}

// Helpers
function saveTodos() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(todos));
}

function getTodayISO() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
}

function isOverdue(dueDate, completed) {
    return Boolean(dueDate && !completed && dueDate < getTodayISO());
}

function priorityRank(p) {
    if (p === "high") return 3;
    if (p === "medium") return 2;
    return 1;
}

function updateStats() {
    const total = todos.length;
    const done = todos.filter((t) => t.completed).length;
    const left = total - done;
    const percent = total === 0 ? 0 : Math.round((done / total) * 100);

    taskCounter.textContent = `${done} / ${total} done (${percent}%)`;
    remainingLabel.textContent = left === 1 ? "1 task left" : `${left} tasks left`;
    progressBar.style.width = `${percent}%`;
}

// Pomodoro Timer Logic (25 min)
let pomoSeconds = 25 * 60;
let pomoInterval = null;

function updatePomoDisplay() {
    const mins = String(Math.floor(pomoSeconds / 60)).padStart(2, "0");
    const secs = String(pomoSeconds % 60).padStart(2, "0");
    pomoDisplay.textContent = `${mins}:${secs}`;
}

function togglePomodoro() {
    if (pomoInterval) {
        clearInterval(pomoInterval);
        pomoInterval = null;
        pomoStartBtn.textContent = "Start";
        return;
    }

    pomoStartBtn.textContent = "Pause";
    pomoInterval = setInterval(() => {
        if (pomoSeconds > 0) {
            pomoSeconds--;
            updatePomoDisplay();
        } else {
            clearInterval(pomoInterval);
            pomoInterval = null;
            pomoStartBtn.textContent = "Start";
            playSound(880, 0.4, "triangle", 0.12);
            alert("Focus session complete! Take a 5-minute break.");
        }
    }, 1000);
}

function resetPomodoro() {
    clearInterval(pomoInterval);
    pomoInterval = null;
    pomoSeconds = 25 * 60;
    pomoStartBtn.textContent = "Start";
    updatePomoDisplay();
}

// Edit Modal
function openEditModal(item) {
    editingId = item.id;
    editText.value = item.text;
    editCategory.value = item.category || "General";
    editPriority.value = item.priority || "medium";
    editDueDate.value = item.dueDate || "";
    editModal.classList.remove("hidden");
}

function closeEditModal() {
    editingId = null;
    editModal.classList.add("hidden");
}

// Render Tasks
function renderTodos() {
    todoList.innerHTML = "";

    let list = todos.filter((item) => {
        const matchFilter =
            currentFilter === "active"
                ? !item.completed
                : currentFilter === "completed"
                    ? item.completed
                    : true;

        const matchCat = currentCategory === "all" || item.category === currentCategory;

        const q = searchQuery.toLowerCase();
        const matchSub = (item.subtasks || []).some((s) => s.text.toLowerCase().includes(q));
        const matchSearch = !q || item.text.toLowerCase().includes(q) || matchSub;

        return matchFilter && matchCat && matchSearch;
    });

    // Sorting
    list = [...list].sort((a, b) => {
        if (currentSort === "priority") {
            return priorityRank(b.priority) - priorityRank(a.priority);
        }
        if (currentSort === "due") {
            if (!a.dueDate && !b.dueDate) return 0;
            if (!a.dueDate) return 1;
            if (!b.dueDate) return -1;
            return a.dueDate.localeCompare(b.dueDate);
        }
        return b.id - a.id; // newest
    });

    emptyState.classList.toggle("hidden", list.length > 0);

    list.forEach((item) => {
        const priority = ["low", "medium", "high"].includes(item.priority) ? item.priority : "medium";
        const li = document.createElement("li");
        li.className = `todo-item priority-${priority} ${item.completed ? "completed" : ""}`;

        // Main Row
        const mainDiv = document.createElement("div");
        mainDiv.className = "todo-main";

        const leftDiv = document.createElement("div");
        leftDiv.className = "todo-left";

        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.checked = item.completed;
        checkbox.addEventListener("change", () => {
            item.completed = checkbox.checked;
            playSound(item.completed ? 660 : 380, 0.09, "triangle");
            saveTodos();
            renderTodos();
        });

        const bodyDiv = document.createElement("div");
        bodyDiv.className = "todo-body";

        const textSpan = document.createElement("span");
        textSpan.className = "todo-text";
        textSpan.textContent = item.text;

        const tagsDiv = document.createElement("div");
        tagsDiv.className = "todo-tags";

        const badge = document.createElement("span");
        badge.className = `badge badge-${priority}`;
        badge.textContent = priority;
        tagsDiv.appendChild(badge);

        const catBadge = document.createElement("span");
        catBadge.className = "cat-badge";
        catBadge.textContent = item.category || "General";
        tagsDiv.appendChild(catBadge);

        if (item.dueDate) {
            const dueSpan = document.createElement("span");
            const overdue = isOverdue(item.dueDate, item.completed);
            dueSpan.className = `due-text ${overdue ? "overdue" : ""}`;
            dueSpan.textContent = overdue ? `Overdue · ${item.dueDate}` : `Due · ${item.dueDate}`;
            tagsDiv.appendChild(dueSpan);
        }

        bodyDiv.appendChild(textSpan);
        bodyDiv.appendChild(tagsDiv);
        leftDiv.appendChild(checkbox);
        leftDiv.appendChild(bodyDiv);

        const actionsDiv = document.createElement("div");
        actionsDiv.className = "item-actions";

        const focusBtn = document.createElement("button");
        focusBtn.className = "icon-btn";
        focusBtn.type = "button";
        focusBtn.textContent = "⏱";
        focusBtn.title = "Focus on this task";
        focusBtn.addEventListener("click", () => {
            pomoTaskName.textContent = `Focusing: ${item.text}`;
            resetPomodoro();
            playSound(520, 0.08);
        });

        const editBtn = document.createElement("button");
        editBtn.className = "icon-btn";
        editBtn.type = "button";
        editBtn.textContent = "✎";
        editBtn.title = "Edit task";
        editBtn.addEventListener("click", () => openEditModal(item));

        const deleteBtn = document.createElement("button");
        deleteBtn.className = "icon-btn delete-btn";
        deleteBtn.type = "button";
        deleteBtn.textContent = "✕";
        deleteBtn.title = "Delete task";
        deleteBtn.addEventListener("click", () => {
            todos = todos.filter((t) => t.id !== item.id);
            playSound(240, 0.1, "sawtooth", 0.04);
            saveTodos();
            renderTodos();
        });

        actionsDiv.appendChild(focusBtn);
        actionsDiv.appendChild(editBtn);
        actionsDiv.appendChild(deleteBtn);

        mainDiv.appendChild(leftDiv);
        mainDiv.appendChild(actionsDiv);
        li.appendChild(mainDiv);

        // Subtasks Box
        const subBox = document.createElement("div");
        subBox.className = "subtasks-box";

        const subList = document.createElement("ul");
        subList.className = "subtask-list";

        (item.subtasks || []).forEach((sub) => {
            const sLi = document.createElement("li");
            sLi.className = `subtask-item ${sub.done ? "done" : ""}`;

            const sLeft = document.createElement("div");
            sLeft.className = "subtask-left";

            const sCheck = document.createElement("input");
            sCheck.type = "checkbox";
            sCheck.checked = sub.done;
            sCheck.addEventListener("change", () => {
                sub.done = sCheck.checked;
                playSound(sub.done ? 700 : 400, 0.06);
                saveTodos();
                renderTodos();
            });

            const sText = document.createElement("span");
            sText.textContent = sub.text;

            sLeft.appendChild(sCheck);
            sLeft.appendChild(sText);

            const sDel = document.createElement("button");
            sDel.className = "icon-btn delete-btn";
            sDel.type = "button";
            sDel.textContent = "×";
            sDel.addEventListener("click", () => {
                item.subtasks = item.subtasks.filter((x) => x.id !== sub.id);
                saveTodos();
                renderTodos();
            });

            sLi.appendChild(sLeft);
            sLi.appendChild(sDel);
            subList.appendChild(sLi);
        });

        const subForm = document.createElement("form");
        subForm.className = "subtask-form";
        const subInput = document.createElement("input");
        subInput.type = "text";
        subInput.placeholder = "+ Add subtask...";
        const subAddBtn = document.createElement("button");
        subAddBtn.type = "submit";
        subAddBtn.textContent = "Add";

        subForm.appendChild(subInput);
        subForm.appendChild(subAddBtn);
        subForm.addEventListener("submit", (e) => {
            e.preventDefault();
            const val = subInput.value.trim();
            if (!val) return;
            if (!item.subtasks) item.subtasks = [];
            item.subtasks.push({ id: Date.now(), text: val, done: false });
            playSound(560, 0.06);
            saveTodos();
            renderTodos();
        });

        subBox.appendChild(subList);
        subBox.appendChild(subForm);
        li.appendChild(subBox);

        todoList.appendChild(li);
    });

    updateStats();
}

// Event Listeners
todoForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const text = todoInput.value.trim();
    if (!text) return;

    todos.unshift({
        id: Date.now(),
        text,
        category: categoryInput.value,
        priority: priorityInput.value,
        dueDate: dueDateInput.value || "",
        completed: false,
        subtasks: []
    });

    todoInput.value = "";
    dueDateInput.value = "";
    priorityInput.value = "medium";
    playSound(520, 0.08, "triangle");
    saveTodos();
    renderTodos();
});

editForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const item = todos.find((t) => t.id === editingId);
    if (!item) return;

    const trimmed = editText.value.trim();
    if (!trimmed) return;

    item.text = trimmed;
    item.category = editCategory.value;
    item.priority = editPriority.value;
    item.dueDate = editDueDate.value || "";

    playSound(600, 0.08);
    saveTodos();
    closeEditModal();
    renderTodos();
});

cancelEditBtn.addEventListener("click", closeEditModal);
editModal.addEventListener("click", (e) => {
    if (e.target === editModal) closeEditModal();
});

searchInput.addEventListener("input", (e) => {
    searchQuery = e.target.value.trim();
    renderTodos();
});

sortSelect.addEventListener("change", (e) => {
    currentSort = e.target.value;
    renderTodos();
});

categoryFilter.addEventListener("change", (e) => {
    currentCategory = e.target.value;
    renderTodos();
});

filterBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
        filterBtns.forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        currentFilter = btn.dataset.filter;
        renderTodos();
    });
});

clearCompletedBtn.addEventListener("click", () => {
    todos = todos.filter((t) => !t.completed);
    saveTodos();
    renderTodos();
});

themeSelect.addEventListener("change", (e) => {
    const theme = e.target.value;
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem(THEME_KEY, theme);
});

soundToggleBtn.addEventListener("click", () => {
    soundEnabled = !soundEnabled;
    soundToggleBtn.textContent = soundEnabled ? "🔊" : "🔇";
    localStorage.setItem(SOUND_KEY, soundEnabled ? "on" : "off");
});

pomoStartBtn.addEventListener("click", togglePomodoro);
pomoResetBtn.addEventListener("click", resetPomodoro);

// Export JSON Backup
exportBtn.addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(todos, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `taskflow-backup-${getTodayISO()}.json`;
    a.click();
    URL.revokeObjectURL(url);
});

// Import JSON Backup
importInput.addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
        try {
            const parsed = JSON.parse(reader.result);
            if (!Array.isArray(parsed)) throw new Error("Invalid format");
            todos = parsed;
            saveTodos();
            renderTodos();
            playSound(720, 0.12);
        } catch {
            alert("Invalid backup file. Please choose a valid TaskFlow JSON file.");
        }
    };
    reader.readAsText(file);
    e.target.value = "";
});

// Initial Render
updatePomoDisplay();
renderTodos();