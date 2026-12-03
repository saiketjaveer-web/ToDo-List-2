(() => {
    "use strict";

    const STORAGE_KEY = "todo_tasks_v1";
    const LEGACY_STORAGE_KEY = "data";
    const THEME_KEY = "todo_theme_v1";

    const PRIORITY_WEIGHT = { high: 3, medium: 2, low: 1 };
    const PRIORITY_LABEL = { high: "High", medium: "Medium", low: "Low" };

    // DOM references
    const currentDateEl = document.getElementById("currentDate");
    const themeToggleBtn = document.getElementById("themeToggle");
    const importBtn = document.getElementById("importBtn");
    const importFileInput = document.getElementById("importFileInput");
    const exportBtn = document.getElementById("exportBtn");

    const taskCounterEl = document.getElementById("taskCounter");
    const clearAllBtn = document.getElementById("clearAllBtn");

    const taskForm = document.getElementById("taskForm");
    const taskTitleInput = document.getElementById("ib");
    const priorityInput = document.getElementById("priorityInput");
    const categoryInput = document.getElementById("categoryInput");
    const dueDateInput = document.getElementById("dueDateInput");
    const formErrorEl = document.getElementById("formError");

    const searchInput = document.getElementById("searchInput");
    const searchClearBtn = document.getElementById("searchClearBtn");
    const filterTabs = document.querySelectorAll(".filter-tab");
    const priorityFilterSelect = document.getElementById("priorityFilter");
    const categoryFilterSelect = document.getElementById("categoryFilter");
    const sortSelect = document.getElementById("sortSelect");

    const taskListEl = document.getElementById("lc");
    const emptyStateEl = document.getElementById("emptyState");
    const emptyTitleEl = document.getElementById("emptyTitle");
    const emptySubtitleEl = document.getElementById("emptySubtitle");
    const resetFiltersBtn = document.getElementById("resetFiltersBtn");

    const toastEl = document.getElementById("toast");
    const confirmModalEl = document.getElementById("confirmModal");
    const modalTitleEl = document.getElementById("modalTitle");
    const modalMessageEl = document.getElementById("modalMessage");
    const modalActionsEl = document.getElementById("modalActions");

    // Application state
    let tasks = [];
    let statusFilter = "all";
    let priorityFilter = "all";
    let categoryFilter = "all";
    let sortBy = "manual";
    let searchQuery = "";
    let editingId = null;
    let draggedId = null;
    let toastTimer = null;

    // ---------- Helpers ----------

    function generateId() {
        if (window.crypto && typeof window.crypto.randomUUID === "function") {
            return window.crypto.randomUUID();
        }
        return "task_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 8);
    }

    function getLocalDateString(date = new Date()) {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, "0");
        const day = String(date.getDate()).padStart(2, "0");
        return `${year}-${month}-${day}`;
    }

    function isValidDateString(str) {
        if (typeof str !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(str)) {
            return false;
        }
        const [y, m, d] = str.split("-").map(Number);
        const dt = new Date(y, m - 1, d);
        return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
    }

    function isOverdue(task) {
        if (!task.dueDate || task.completed) {
            return false;
        }
        return task.dueDate < getLocalDateString();
    }

    function formatDueDate(dateStr) {
        if (!isValidDateString(dateStr)) {
            return "";
        }
        const today = getLocalDateString();
        const tomorrowDate = new Date();
        tomorrowDate.setDate(tomorrowDate.getDate() + 1);
        const tomorrow = getLocalDateString(tomorrowDate);

        const yesterdayDate = new Date();
        yesterdayDate.setDate(yesterdayDate.getDate() - 1);
        const yesterday = getLocalDateString(yesterdayDate);

        if (dateStr === today) return "Today";
        if (dateStr === tomorrow) return "Tomorrow";
        if (dateStr === yesterday) return "Yesterday";

        const [y, m, d] = dateStr.split("-").map(Number);
        const dt = new Date(y, m - 1, d);
        const currentYear = new Date().getFullYear();
        return new Intl.DateTimeFormat(undefined, {
            month: "short",
            day: "numeric",
            year: y !== currentYear ? "numeric" : undefined
        }).format(dt);
    }

    function createSvgIcon(type) {
        const svgNS = "http://www.w3.org/2000/svg";
        const svg = document.createElementNS(svgNS, "svg");
        svg.setAttribute("viewBox", "0 0 24 24");
        svg.setAttribute("fill", "none");
        svg.setAttribute("stroke", "currentColor");
        svg.setAttribute("stroke-width", "2");
        svg.setAttribute("stroke-linecap", "round");
        svg.setAttribute("stroke-linejoin", "round");
        svg.setAttribute("aria-hidden", "true");

        const paths = {
            grip: [
                { tag: "circle", attrs: { cx: "9", cy: "6", r: "1" } },
                { tag: "circle", attrs: { cx: "9", cy: "12", r: "1" } },
                { tag: "circle", attrs: { cx: "9", cy: "18", r: "1" } },
                { tag: "circle", attrs: { cx: "15", cy: "6", r: "1" } },
                { tag: "circle", attrs: { cx: "15", cy: "12", r: "1" } },
                { tag: "circle", attrs: { cx: "15", cy: "18", r: "1" } }
            ],
            calendar: [
                { tag: "rect", attrs: { x: "3", y: "4", width: "18", height: "18", rx: "2" } },
                { tag: "line", attrs: { x1: "16", y1: "2", x2: "16", y2: "6" } },
                { tag: "line", attrs: { x1: "8", y1: "2", x2: "8", y2: "6" } },
                { tag: "line", attrs: { x1: "3", y1: "10", x2: "21", y2: "10" } }
            ],
            edit: [
                { tag: "path", attrs: { d: "M12 20h9" } },
                { tag: "path", attrs: { d: "M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4Z" } }
            ],
            trash: [
                { tag: "polyline", attrs: { points: "3 6 5 6 21 6" } },
                { tag: "path", attrs: { d: "M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" } }
            ]
        };

        const size = type === "calendar" ? "12" : "14";
        svg.setAttribute("width", size);
        svg.setAttribute("height", size);

        (paths[type] || []).forEach((spec) => {
            const el = document.createElementNS(svgNS, spec.tag);
            Object.entries(spec.attrs).forEach(([k, v]) => el.setAttribute(k, v));
            if (type === "grip") {
                el.setAttribute("fill", "currentColor");
            }
            svg.appendChild(el);
        });

        return svg;
    }

    function showToast(message, isError = false) {
        if (toastTimer) {
            clearTimeout(toastTimer);
        }
        toastEl.textContent = message;
        toastEl.classList.toggle("is-error", isError);
        toastEl.hidden = false;

        toastTimer = setTimeout(() => {
            toastEl.hidden = true;
            toastTimer = null;
        }, 3200);
    }

    function showFormError(message) {
        formErrorEl.textContent = message;
        formErrorEl.hidden = false;
    }

    function clearFormError() {
        formErrorEl.textContent = "";
        formErrorEl.hidden = true;
    }

    // ---------- Modal Dialog ----------

    function openConfirmModal({ title, message, buttons }) {
        modalTitleEl.textContent = title;
        modalMessageEl.textContent = message;
        modalActionsEl.innerHTML = "";

        buttons.forEach((btnConfig) => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = `btn btn-sm ${btnConfig.className || "btn-ghost"}`;
            btn.textContent = btnConfig.label;
            btn.addEventListener("click", () => {
                closeConfirmModal();
                if (typeof btnConfig.onClick === "function") {
                    btnConfig.onClick();
                }
            });
            modalActionsEl.appendChild(btn);
        });

        confirmModalEl.hidden = false;
        const primaryBtn = modalActionsEl.querySelector("button:last-child");
        if (primaryBtn) primaryBtn.focus();
    }

    function closeConfirmModal() {
        confirmModalEl.hidden = true;
        modalActionsEl.innerHTML = "";
    }

    confirmModalEl.addEventListener("click", (e) => {
        if (e.target === confirmModalEl) {
            closeConfirmModal();
        }
    });

    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && !confirmModalEl.hidden) {
            closeConfirmModal();
        }
    });

    // ---------- Persistence & Migration ----------

    function normalizeTask(raw) {
        if (!raw || typeof raw !== "object") return null;

        const rawTitle = typeof raw.title === "string"
            ? raw.title
            : (typeof raw.text === "string" ? raw.text : "");
        const title = rawTitle.trim().slice(0, 180);
        if (!title) return null;

        const priority = ["high", "medium", "low"].includes(raw.priority)
            ? raw.priority
            : "medium";

        const category = typeof raw.category === "string"
            ? raw.category.trim().slice(0, 24)
            : "";

        const dueDate = isValidDateString(raw.dueDate) ? raw.dueDate : "";

        return {
            id: typeof raw.id === "string" && raw.id.trim() ? raw.id.trim() : generateId(),
            title,
            completed: Boolean(raw.completed),
            priority,
            category,
            dueDate,
            createdAt: typeof raw.createdAt === "string" ? raw.createdAt : new Date().toISOString()
        };
    }

    function loadTasks() {
        try {
            const stored = localStorage.getItem(STORAGE_KEY);
            if (stored !== null) {
                const parsed = JSON.parse(stored);
                if (Array.isArray(parsed)) {
                    tasks = parsed.map(normalizeTask).filter(Boolean);
                    return;
                }
            }

            // Migrate legacy HTML storage if present
            const legacy = localStorage.getItem(LEGACY_STORAGE_KEY);
            if (legacy) {
                const doc = new DOMParser().parseFromString(`<ul>${legacy}</ul>`, "text/html");
                const items = Array.from(doc.querySelectorAll("li"));
                tasks = items
                    .map((li) => {
                        const firstNode = li.firstChild;
                        const text = firstNode ? firstNode.textContent.trim() : "";
                        return normalizeTask({
                            title: text,
                            completed: li.classList.contains("ck"),
                            priority: "medium"
                        });
                    })
                    .filter(Boolean);
                saveTasks();
            }
        } catch (err) {
            tasks = [];
            showToast("Could not load saved tasks.", true);
        }
    }

    function saveTasks() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
        } catch (err) {
            showToast("Unable to save tasks to local storage.", true);
        }
    }

    // ---------- Theme ----------

    function initTheme() {
        const current = document.documentElement.getAttribute("data-theme") || "light";
        updateThemeButton(current);
    }

    function updateThemeButton(theme) {
        const isDark = theme === "dark";
        themeToggleBtn.setAttribute("aria-label", isDark ? "Switch to light mode" : "Switch to dark mode");
        themeToggleBtn.setAttribute("title", isDark ? "Light mode" : "Dark mode");
    }

    function toggleTheme() {
        const current = document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
        const next = current === "dark" ? "light" : "dark";
        document.documentElement.setAttribute("data-theme", next);
        updateThemeButton(next);
        try {
            localStorage.setItem(THEME_KEY, next);
        } catch (err) {
            // Ignore storage errors for theme
        }
    }

    // ---------- Filtering, Sorting & Rendering ----------

    function updateCategoryFilterOptions() {
        const uniqueCategories = Array.from(
            new Set(tasks.map((t) => t.category).filter((c) => c.length > 0))
        ).sort((a, b) => a.localeCompare(b));

        const previous = categoryFilter;
        categoryFilterSelect.innerHTML = "";

        const allOpt = document.createElement("option");
        allOpt.value = "all";
        allOpt.textContent = "All Categories";
        categoryFilterSelect.appendChild(allOpt);

        uniqueCategories.forEach((cat) => {
            const opt = document.createElement("option");
            opt.value = cat;
            opt.textContent = cat;
            categoryFilterSelect.appendChild(opt);
        });

        if (previous !== "all" && uniqueCategories.includes(previous)) {
            categoryFilterSelect.value = previous;
        } else {
            categoryFilter = "all";
            categoryFilterSelect.value = "all";
        }
    }

    function getVisibleTasks() {
        const query = searchQuery.trim().toLowerCase();

        const filtered = tasks.filter((task) => {
            if (statusFilter === "pending" && task.completed) return false;
            if (statusFilter === "completed" && !task.completed) return false;

            if (priorityFilter !== "all" && task.priority !== priorityFilter) return false;
            if (categoryFilter !== "all" && task.category !== categoryFilter) return false;

            if (query) {
                const dueText = task.dueDate ? formatDueDate(task.dueDate).toLowerCase() : "";
                const overdueText = isOverdue(task) ? "overdue" : "";
                const haystack = [
                    task.title,
                    task.category,
                    task.priority,
                    dueText,
                    task.dueDate,
                    overdueText
                ].join(" ").toLowerCase();

                if (!haystack.includes(query)) return false;
            }

            return true;
        });

        if (sortBy === "manual") {
            return filtered;
        }

        return [...filtered].sort((a, b) => {
            if (sortBy === "priority-desc") {
                return PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority];
            }
            if (sortBy === "priority-asc") {
                return PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority];
            }
            if (sortBy === "due-asc") {
                if (!a.dueDate && !b.dueDate) return 0;
                if (!a.dueDate) return 1;
                if (!b.dueDate) return -1;
                return a.dueDate.localeCompare(b.dueDate);
            }
            if (sortBy === "category-asc") {
                if (!a.category && !b.category) return 0;
                if (!a.category) return 1;
                if (!b.category) return -1;
                return a.category.localeCompare(b.category);
            }
            return 0;
        });
    }

    function updateCounter() {
        const remaining = tasks.filter((t) => !t.completed).length;
        const label = remaining === 1 ? "task" : "tasks";
        taskCounterEl.textContent = `${remaining} ${label} remaining`;
        clearAllBtn.disabled = tasks.length === 0;
        exportBtn.disabled = tasks.length === 0;
    }

    function createTaskElement(task) {
        const li = document.createElement("li");
        const overdue = isOverdue(task);
        li.className = "task-item";
        if (task.completed) li.classList.add("is-completed");
        if (overdue) li.classList.add("is-overdue");
        li.dataset.id = task.id;

        const isEditing = editingId === task.id;
        li.draggable = !isEditing;

        // Drag handle
        const dragHandle = document.createElement("span");
        dragHandle.className = "drag-handle";
        dragHandle.title = "Drag to reorder";
        dragHandle.setAttribute("aria-hidden", "true");
        dragHandle.appendChild(createSvgIcon("grip"));
        li.appendChild(dragHandle);

        // Checkbox
        const checkboxWrap = document.createElement("span");
        checkboxWrap.className = "task-checkbox-wrap";
        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.className = "task-checkbox";
        checkbox.checked = task.completed;
        checkbox.setAttribute("aria-label", `Mark "${task.title}" as ${task.completed ? "pending" : "completed"}`);
        checkbox.addEventListener("change", () => toggleTask(task.id));
        checkboxWrap.appendChild(checkbox);
        li.appendChild(checkboxWrap);

        if (isEditing) {
            li.appendChild(createInlineEditForm(task));
            return li;
        }

        // Main task content
        const body = document.createElement("div");
        body.className = "task-body";

        const titleEl = document.createElement("span");
        titleEl.className = "task-title";
        titleEl.textContent = task.title;
        titleEl.addEventListener("click", () => toggleTask(task.id));
        body.appendChild(titleEl);

        const meta = document.createElement("div");
        meta.className = "task-meta";

        const prioBadge = document.createElement("span");
        prioBadge.className = `badge badge-priority-${task.priority}`;
        prioBadge.textContent = PRIORITY_LABEL[task.priority];
        meta.appendChild(prioBadge);

        if (task.category) {
            const catBadge = document.createElement("span");
            catBadge.className = "badge badge-category";
            catBadge.textContent = task.category;
            meta.appendChild(catBadge);
        }

        if (task.dueDate) {
            const dueBadge = document.createElement("span");
            dueBadge.className = "badge badge-due";
            if (overdue) dueBadge.classList.add("is-overdue");
            dueBadge.appendChild(createSvgIcon("calendar"));
            const dueText = document.createElement("span");
            dueText.textContent = overdue
                ? `Overdue · ${formatDueDate(task.dueDate)}`
                : formatDueDate(task.dueDate);
            dueBadge.appendChild(dueText);
            meta.appendChild(dueBadge);
        }

        body.appendChild(meta);
        li.appendChild(body);

        // Row actions
        const actions = document.createElement("div");
        actions.className = "task-actions";

        const editBtn = document.createElement("button");
        editBtn.type = "button";
        editBtn.className = "action-btn";
        editBtn.setAttribute("aria-label", `Edit "${task.title}"`);
        editBtn.title = "Edit task";
        editBtn.appendChild(createSvgIcon("edit"));
        editBtn.addEventListener("click", () => startEditing(task.id));

        const deleteBtn = document.createElement("button");
        deleteBtn.type = "button";
        deleteBtn.className = "action-btn action-btn-delete";
        deleteBtn.setAttribute("aria-label", `Delete "${task.title}"`);
        deleteBtn.title = "Delete task";
        deleteBtn.appendChild(createSvgIcon("trash"));
        deleteBtn.addEventListener("click", () => deleteTask(task.id));

        actions.appendChild(editBtn);
        actions.appendChild(deleteBtn);
        li.appendChild(actions);

        // Drag and Drop events
        attachDragEvents(li, task.id);

        return li;
    }

    function createInlineEditForm(task) {
        const form = document.createElement("form");
        form.className = "task-edit-form";

        const titleField = document.createElement("input");
        titleField.type = "text";
        titleField.className = "composer-input";
        titleField.value = task.title;
        titleField.maxLength = 180;
        titleField.setAttribute("aria-label", "Edit task title");

        const controls = document.createElement("div");
        controls.className = "edit-row-controls";

        const prioSelect = document.createElement("select");
        prioSelect.className = "control-select";
        prioSelect.setAttribute("aria-label", "Edit priority");
        ["high", "medium", "low"].forEach((val) => {
            const opt = document.createElement("option");
            opt.value = val;
            opt.textContent = PRIORITY_LABEL[val];
            if (task.priority === val) opt.selected = true;
            prioSelect.appendChild(opt);
        });

        const catInput = document.createElement("input");
        catInput.type = "text";
        catInput.className = "control-input";
        catInput.value = task.category;
        catInput.placeholder = "Category";
        catInput.maxLength = 24;
        catInput.setAttribute("list", "categorySuggestions");
        catInput.setAttribute("aria-label", "Edit category");

        const dateInput = document.createElement("input");
        dateInput.type = "date";
        dateInput.className = "control-input";
        dateInput.value = task.dueDate;
        dateInput.setAttribute("aria-label", "Edit due date");

        controls.appendChild(prioSelect);
        controls.appendChild(catInput);
        controls.appendChild(dateInput);

        const actions = document.createElement("div");
        actions.className = "edit-row-actions";

        const cancelBtn = document.createElement("button");
        cancelBtn.type = "button";
        cancelBtn.className = "btn btn-ghost btn-sm";
        cancelBtn.textContent = "Cancel";
        cancelBtn.addEventListener("click", () => cancelEditing());

        const saveBtn = document.createElement("button");
        saveBtn.type = "submit";
        saveBtn.className = "btn btn-primary btn-sm";
        saveBtn.textContent = "Save";

        actions.appendChild(cancelBtn);
        actions.appendChild(saveBtn);

        form.appendChild(titleField);
        form.appendChild(controls);
        form.appendChild(actions);

        form.addEventListener("submit", (e) => {
            e.preventDefault();
            const updatedTitle = titleField.value.trim();
            if (!updatedTitle) {
                showToast("Task title cannot be empty.", true);
                titleField.focus();
                return;
            }
            saveTaskEdit(task.id, {
                title: updatedTitle,
                priority: prioSelect.value,
                category: catInput.value.trim().slice(0, 24),
                dueDate: isValidDateString(dateInput.value) ? dateInput.value : ""
            });
        });

        form.addEventListener("keydown", (e) => {
            if (e.key === "Escape") {
                e.preventDefault();
                cancelEditing();
            }
        });

        requestAnimationFrame(() => {
            titleField.focus();
            titleField.setSelectionRange(titleField.value.length, titleField.value.length);
        });

        return form;
    }

    function render() {
        updateCategoryFilterOptions();
        updateCounter();

        const visibleTasks = getVisibleTasks();
        taskListEl.innerHTML = "";

        if (visibleTasks.length === 0) {
            taskListEl.hidden = true;
            emptyStateEl.hidden = false;

            const hasActiveFilters =
                statusFilter !== "all" ||
                priorityFilter !== "all" ||
                categoryFilter !== "all" ||
                searchQuery.trim().length > 0;

            if (tasks.length === 0) {
                emptyTitleEl.textContent = "No tasks yet";
                emptySubtitleEl.textContent = "Add your first task above to get organized.";
                resetFiltersBtn.hidden = true;
            } else if (hasActiveFilters) {
                emptyTitleEl.textContent = "No matching tasks";
                emptySubtitleEl.textContent = "Try adjusting your search query or filters.";
                resetFiltersBtn.hidden = false;
            }
            return;
        }

        taskListEl.hidden = false;
        emptyStateEl.hidden = true;

        const fragment = document.createDocumentFragment();
        visibleTasks.forEach((task) => {
            fragment.appendChild(createTaskElement(task));
        });
        taskListEl.appendChild(fragment);
    }

    // ---------- Task Actions ----------

    function addTask() {
        const title = taskTitleInput.value.trim();
        if (!title) {
            showFormError("Please enter a task title.");
            taskTitleInput.focus();
            return;
        }

        clearFormError();

        const newTask = normalizeTask({
            id: generateId(),
            title,
            completed: false,
            priority: priorityInput.value,
            category: categoryInput.value.trim(),
            dueDate: dueDateInput.value,
            createdAt: new Date().toISOString()
        });

        if (!newTask) return;

        tasks.push(newTask);
        saveTasks();

        taskTitleInput.value = "";
        categoryInput.value = "";
        dueDateInput.value = "";
        priorityInput.value = "medium";
        taskTitleInput.focus();

        render();
    }

    function toggleTask(id) {
        const target = tasks.find((t) => t.id === id);
        if (!target) return;
        target.completed = !target.completed;
        saveTasks();
        render();
    }

    function startEditing(id) {
        editingId = id;
        render();
    }

    function cancelEditing() {
        editingId = null;
        render();
    }

    function saveTaskEdit(id, updates) {
        const target = tasks.find((t) => t.id === id);
        if (!target) return;

        target.title = updates.title;
        target.priority = ["high", "medium", "low"].includes(updates.priority) ? updates.priority : "medium";
        target.category = updates.category;
        target.dueDate = updates.dueDate;

        editingId = null;
        saveTasks();
        render();
        showToast("Task updated.");
    }

    function deleteTask(id) {
        tasks = tasks.filter((t) => t.id !== id);
        if (editingId === id) editingId = null;
        saveTasks();
        render();
        showToast("Task deleted.");
    }

    function clearAllTasks() {
        if (tasks.length === 0) return;

        openConfirmModal({
            title: "Clear all tasks?",
            message: `This will permanently remove all ${tasks.length} ${tasks.length === 1 ? "task" : "tasks"} from your list.`,
            buttons: [
                { label: "Cancel", className: "btn-ghost" },
                {
                    label: "Clear All",
                    className: "btn-danger",
                    onClick: () => {
                        tasks = [];
                        editingId = null;
                        saveTasks();
                        render();
                        showToast("All tasks cleared.");
                    }
                }
            ]
        });
    }

    // ---------- Drag and Drop Reordering ----------

    function clearDragIndicators() {
        taskListEl.querySelectorAll(".task-item").forEach((item) => {
            item.classList.remove("is-dragging", "drop-before", "drop-after");
        });
    }

    function attachDragEvents(li, taskId) {
        li.addEventListener("dragstart", (e) => {
            if (editingId !== null) {
                e.preventDefault();
                return;
            }
            draggedId = taskId;
            li.classList.add("is-dragging");
            if (e.dataTransfer) {
                e.dataTransfer.effectAllowed = "move";
                e.dataTransfer.setData("text/plain", taskId);
            }
        });

        li.addEventListener("dragover", (e) => {
            if (!draggedId || draggedId === taskId) return;
            e.preventDefault();
            if (e.dataTransfer) {
                e.dataTransfer.dropEffect = "move";
            }

            const rect = li.getBoundingClientRect();
            const isBefore = e.clientY < rect.top + rect.height / 2;

            taskListEl.querySelectorAll(".drop-before, .drop-after").forEach((el) => {
                if (el !== li) {
                    el.classList.remove("drop-before", "drop-after");
                }
            });

            li.classList.toggle("drop-before", isBefore);
            li.classList.toggle("drop-after", !isBefore);
        });

        li.addEventListener("dragleave", (e) => {
            if (!li.contains(e.relatedTarget)) {
                li.classList.remove("drop-before", "drop-after");
            }
        });

        li.addEventListener("drop", (e) => {
            e.preventDefault();
            if (!draggedId || draggedId === taskId) {
                clearDragIndicators();
                return;
            }

            const rect = li.getBoundingClientRect();
            const insertBefore = e.clientY < rect.top + rect.height / 2;
            reorderTasks(draggedId, taskId, insertBefore);
            clearDragIndicators();
        });

        li.addEventListener("dragend", () => {
            draggedId = null;
            clearDragIndicators();
        });
    }

    function reorderTasks(sourceId, targetId, insertBefore) {
        // If user reorders while a sort preset is active, preserve the visible order into manual order first
        if (sortBy !== "manual") {
            const visible = getVisibleTasks();
            const visibleIds = new Set(visible.map((t) => t.id));
            const hiddenTasks = tasks.filter((t) => !visibleIds.has(t.id));
            tasks = [...visible, ...hiddenTasks];
            sortBy = "manual";
            sortSelect.value = "manual";
        }

        const fromIndex = tasks.findIndex((t) => t.id === sourceId);
        if (fromIndex === -1) return;

        const [movedTask] = tasks.splice(fromIndex, 1);
        const targetIndex = tasks.findIndex((t) => t.id === targetId);
        if (targetIndex === -1) {
            tasks.splice(fromIndex, 0, movedTask);
            return;
        }

        const insertIndex = insertBefore ? targetIndex : targetIndex + 1;
        tasks.splice(insertIndex, 0, movedTask);

        saveTasks();
        render();
    }

    // ---------- Import / Export JSON ----------

    function exportTasksToJson() {
        if (tasks.length === 0) {
            showToast("No tasks to export.", true);
            return;
        }

        const payload = {
            version: 1,
            exportedAt: new Date().toISOString(),
            tasks
        };

        const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `tasks-${getLocalDateString()}.json`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);

        showToast(`Exported ${tasks.length} ${tasks.length === 1 ? "task" : "tasks"}.`);
    }

    function parseAndValidateImport(rawText) {
        let parsed;
        try {
            parsed = JSON.parse(rawText);
        } catch (err) {
            return { error: "Invalid JSON file. Please select a valid tasks export." };
        }

        const rawList = Array.isArray(parsed)
            ? parsed
            : (parsed && typeof parsed === "object" && Array.isArray(parsed.tasks) ? parsed.tasks : null);

        if (!rawList) {
            return { error: "Unsupported format: expected an array of tasks or a { tasks: [...] } file." };
        }

        if (rawList.length === 0) {
            return { error: "The selected JSON file contains no tasks." };
        }

        const validated = [];
        const seenIds = new Set();

        for (let i = 0; i < rawList.length; i++) {
            const item = normalizeTask(rawList[i]);
            if (!item) {
                return { error: `Invalid task entry at index ${i}. Each task must have a non-empty title.` };
            }
            if (seenIds.has(item.id)) {
                item.id = generateId();
            }
            seenIds.add(item.id);
            validated.push(item);
        }

        return { tasks: validated };
    }

    function handleImportFile(file) {
        if (!file) return;

        const reader = new FileReader();
        reader.onload = () => {
            const result = parseAndValidateImport(String(reader.result || ""));
            if (result.error) {
                showToast(result.error, true);
                return;
            }

            const importedTasks = result.tasks;
            const countLabel = `${importedTasks.length} ${importedTasks.length === 1 ? "task" : "tasks"}`;

            if (tasks.length === 0) {
                tasks = importedTasks;
                saveTasks();
                render();
                showToast(`Imported ${countLabel}.`);
                return;
            }

            openConfirmModal({
                title: "Import tasks",
                message: `Found ${countLabel} in "${file.name}". You currently have ${tasks.length} ${tasks.length === 1 ? "task" : "tasks"}. Replace your existing list or merge them?`,
                buttons: [
                    { label: "Cancel", className: "btn-ghost" },
                    {
                        label: "Merge",
                        className: "btn-ghost",
                        onClick: () => {
                            const existingIds = new Set(tasks.map((t) => t.id));
                            const merged = importedTasks.map((t) =>
                                existingIds.has(t.id) ? { ...t, id: generateId() } : t
                            );
                            tasks = [...tasks, ...merged];
                            saveTasks();
                            render();
                            showToast(`Merged ${countLabel}.`);
                        }
                    },
                    {
                        label: "Replace All",
                        className: "btn-primary",
                        onClick: () => {
                            tasks = importedTasks;
                            editingId = null;
                            saveTasks();
                            render();
                            showToast(`Replaced list with ${countLabel}.`);
                        }
                    }
                ]
            });
        };

        reader.onerror = () => {
            showToast("Failed to read the selected file.", true);
        };

        reader.readAsText(file);
    }

    // ---------- Event Listeners ----------

    taskForm.addEventListener("submit", (e) => {
        e.preventDefault();
        addTask();
    });

    taskTitleInput.addEventListener("input", () => {
        if (!formErrorEl.hidden && taskTitleInput.value.trim()) {
            clearFormError();
        }
    });

    searchInput.addEventListener("input", () => {
        searchQuery = searchInput.value;
        searchClearBtn.hidden = searchQuery.length === 0;
        render();
    });

    searchClearBtn.addEventListener("click", () => {
        searchQuery = "";
        searchInput.value = "";
        searchClearBtn.hidden = true;
        searchInput.focus();
        render();
    });

    filterTabs.forEach((tab) => {
        tab.addEventListener("click", () => {
            statusFilter = tab.dataset.filter || "all";
            filterTabs.forEach((btn) => {
                const active = btn === tab;
                btn.classList.toggle("is-active", active);
                btn.setAttribute("aria-pressed", String(active));
            });
            render();
        });
    });

    priorityFilterSelect.addEventListener("change", () => {
        priorityFilter = priorityFilterSelect.value;
        render();
    });

    categoryFilterSelect.addEventListener("change", () => {
        categoryFilter = categoryFilterSelect.value;
        render();
    });

    sortSelect.addEventListener("change", () => {
        sortBy = sortSelect.value;
        render();
    });

    resetFiltersBtn.addEventListener("click", () => {
        statusFilter = "all";
        priorityFilter = "all";
        categoryFilter = "all";
        searchQuery = "";
        searchInput.value = "";
        searchClearBtn.hidden = true;
        priorityFilterSelect.value = "all";
        categoryFilterSelect.value = "all";
        filterTabs.forEach((btn) => {
            const active = btn.dataset.filter === "all";
            btn.classList.toggle("is-active", active);
            btn.setAttribute("aria-pressed", String(active));
        });
        render();
    });

    clearAllBtn.addEventListener("click", clearAllTasks);
    themeToggleBtn.addEventListener("click", toggleTheme);
    exportBtn.addEventListener("click", exportTasksToJson);

    importBtn.addEventListener("click", () => {
        importFileInput.click();
    });

    importFileInput.addEventListener("change", () => {
        const file = importFileInput.files && importFileInput.files[0];
        handleImportFile(file);
        importFileInput.value = "";
    });

    // ---------- Init ----------

    function init() {
        currentDateEl.textContent = new Intl.DateTimeFormat(undefined, {
            weekday: "short",
            month: "short",
            day: "numeric",
            year: "numeric"
        }).format(new Date());

        initTheme();
        loadTasks();
        render();
    }

    init();
})();
