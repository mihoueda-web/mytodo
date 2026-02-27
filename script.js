document.addEventListener('DOMContentLoaded', () => {
    // DOM Elements
    const taskInput = document.getElementById('task-input');
    const dateInput = document.getElementById('date-input');
    const addBtn = document.getElementById('add-btn');
    const todayList = document.getElementById('today-list');
    const upcomingList = document.getElementById('upcoming-list');
    const completedList = document.getElementById('completed-list');
    const currentDateEl = document.getElementById('current-date');
    const parentTaskSelect = document.getElementById('parent-task-select');

    // New Features Elements
    const priorityButtons = document.querySelectorAll('.priority-btn');
    let selectedPriority = 'none';
    const progressFill = document.getElementById('progress-fill');
    const progressText = document.getElementById('progress-text');
    const rabbitIcon = document.getElementById('rabbit-icon');
    const rabbitMessage = document.getElementById('rabbit-message');
    const completionPopup = document.getElementById('completion-popup');
    const closePopupBtn = document.getElementById('close-popup-btn');
    const memoInput = document.getElementById('memo-input');
    const pomoBtn = document.getElementById('pomo-btn');
    const pomoDisplay = document.getElementById('pomo-display');

    // Modal Elements
    const deleteModal = document.getElementById('delete-modal');
    const cancelDeleteBtn = document.getElementById('cancel-delete');
    const confirmDeleteBtn = document.getElementById('confirm-delete');
    let taskToDeleteId = null;

    // Drag & Drop Element
    const dropZone = document.getElementById('drop-zone');

    // Gantt Chart Elements
    const startDateInput = document.getElementById('start-date-input');
    // Gantt Chart Elements (Removed from HTML)
    // const listViewBtn = document.getElementById('list-view-btn');
    // const ganttViewBtn = document.getElementById('gantt-view-btn');
    // const ganttView = document.getElementById('gantt-view');
    // const ganttChartContainer = document.getElementById('gantt-chart-container');
    // const ganttLabel = document.getElementById('gantt-week-label');
    // const prevBtn = document.getElementById('prev-btn');
    // const nextBtn = document.getElementById('next-btn');
    // const weekViewBtn = document.getElementById('week-view-btn');
    // const monthViewBtn = document.getElementById('month-view-btn');
    // const filterTasksBtn = document.getElementById('filter-tasks-btn');
    // const filterModal = document.getElementById('filter-modal');
    // const filterTaskList = document.getElementById('filter-task-list');
    // const closeFilterBtn = document.getElementById('close-filter');
    // const fitViewBtn = document.getElementById('fit-view-btn');

    // Gantt State
    let currentWeekOffset = 0;
    let currentPeriodStart = new Date();
    let currentView = 'list';

    // Persistent Completion Flag
    const todayStr = new Date().toISOString().split('T')[0];
    let hasShownCompletionToday = false;
    try {
        hasShownCompletionToday = localStorage.getItem('lastCompletionShownDate') === todayStr;
    } catch (e) {
        console.warn("localStorage access failed:", e);
    }

    let isInitialLoad = true;
    let visibleGanttTaskIds = null;
    try {
        visibleGanttTaskIds = JSON.parse(localStorage.getItem('premiumGanttVisibleTasks')) || null;
    } catch (e) {
        console.warn("Failed to parse visibleGanttTaskIds:", e);
    }

    // Set today's date in header
    const today = new Date();
    const formatHeaderDate = (d) => {
        const m = d.getMonth() + 1;
        const day = d.getDate();
        const weekDays = ['日', '月', '火', '水', '木', '金', '土'];
        const w = weekDays[d.getDay()];
        return `${d.getFullYear()}年${m}/${day}(${w})`;
    };
    currentDateEl.textContent = formatHeaderDate(today);

    // Set default date inputs to today
    const now = new Date();
    startDateInput.valueAsDate = now;
    dateInput.valueAsDate = now;

    // Data Storage
    let tasks = JSON.parse(localStorage.getItem('premiumTodoTasks')) || [];

    // Migrate existing tasks to add startDate and parentId if missing
    tasks = tasks.map(task => {
        let updated = { ...task };
        if (!task.startDate) {
            updated.startDate = task.deadline; // Default: startDate = deadline
        }
        if (task.parentId === undefined) {
            updated.parentId = null; // Default: no parent
        }
        if (task.memo === undefined) {
            updated.memo = ''; // Default: empty memo
        }
        return updated;
    });

    const saveVisibleTasks = () => {
        localStorage.setItem('premiumGanttVisibleTasks', JSON.stringify(visibleGanttTaskIds));
    };

    // Initialize visible tasks if first time
    if (visibleGanttTaskIds === null) {
        visibleGanttTaskIds = tasks.map(t => t.id);
        saveVisibleTasks();
    }

    saveTasks(); // Save migrated data

    // Note: renderTasks and other initializations moved to the end
    isInitialLoad = false;

    // Event Listeners
    if (addBtn) addBtn.addEventListener('click', addTask);
    if (taskInput) {
        taskInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') addTask();
        });
    }

    // Drag & Drop Import Listeners
    if (dropZone) {
        dropZone.addEventListener('dragover', (e) => {
            e.preventDefault();
            dropZone.classList.add('dragover');
        });

        dropZone.addEventListener('dragleave', () => {
            dropZone.classList.remove('dragover');
        });

        dropZone.addEventListener('drop', handleFileDrop);
    }

    // View Toggle Listeners (Removed for now as buttons are not in HTML)
    // listViewBtn.addEventListener('click', () => switchView('list'));
    // ganttViewBtn.addEventListener('click', () => switchView('gantt'));

    // Rabbit Click Event
    if (rabbitIcon) rabbitIcon.addEventListener('click', showRabbitMessage);

    // Initial check: If already 100% on load, don't show popup later
    // but only after first render

    // Completion Popup Close Listener
    if (closePopupBtn) {
        closePopupBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            closeCompletionPopup();
        });
    }

    let pomoTimer = null;
    let pomoSeconds = 25 * 60;
    let isWorkSession = false;

    if (pomoBtn) {
        pomoBtn.addEventListener('click', () => {
            if (pomoTimer) {
                stopPomo();
            } else {
                startPomo();
            }
        });
    }

    function startPomo() {
        pomoTimer = setInterval(updatePomo, 1000);
        isWorkSession = true;
        pomoBtn.classList.add('active');
        pomoBtn.innerHTML = '<i class="fa-solid fa-pause"></i> 一時停止';

        // Rabbit Message: Focus!
        rabbitMessage.textContent = "今は集中！🐰✨";
        rabbitMessage.classList.add('show', 'pomo-active');
    }

    function stopPomo() {
        clearInterval(pomoTimer);
        pomoTimer = null;
        isWorkSession = false;
        pomoBtn.classList.remove('active');
        pomoBtn.innerHTML = '<i class="fa-solid fa-stopwatch"></i> 作業再開';

        // Remove focus message
        rabbitMessage.classList.remove('pomo-active');
        if (!messageTimeout) {
            rabbitMessage.classList.remove('show');
        }
    }

    function updatePomo() {
        pomoSeconds--;
        if (pomoSeconds <= 0) {
            clearInterval(pomoTimer);
            pomoTimer = null;
            isWorkSession = false;

            // Completion Praise
            rabbitMessage.textContent = "25分作業頑張ったね！🥕🌸";
            rabbitMessage.classList.add('show', 'pomo-active');

            alert('お疲れさま！25分経ったよ。ちょっと休憩しよう🐰🥕');

            pomoSeconds = 25 * 60;
            pomoBtn.classList.remove('active');
            pomoBtn.innerHTML = '<i class="fa-solid fa-stopwatch"></i> また始める';

            // Keep praise for 5 seconds
            setTimeout(() => {
                rabbitMessage.classList.remove('pomo-active');
                rabbitMessage.classList.remove('show');
            }, 5000);
        }
        const m = Math.floor(pomoSeconds / 60);
        const s = pomoSeconds % 60;
        pomoDisplay.textContent = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    }

    // Functions
    function handleFileDrop(e) {
        e.preventDefault();
        dropZone.classList.remove('dragover');

        const files = e.dataTransfer.files;
        if (files.length === 0) return;

        const file = files[0];
        if (!file.name.endsWith('.md') && !file.name.endsWith('.txt')) {
            alert('Obsidianのメモ（.mdファイル）をドロップしてください');
            return;
        }

        const reader = new FileReader();
        reader.onload = (event) => {
            const content = event.target.result;
            importTasksFromContent(content);
        };
        reader.readAsText(file);
    }

    function importTasksFromContent(content) {
        const lines = content.split('\n');
        let addedCount = 0;
        const todayStr = new Date().toISOString().split('T')[0]; // Default to today

        lines.forEach(line => {
            // Regex to match "- [ ] Task Name" (unchecked tasks only)
            // Supports: "- [ ]", "* [ ]"
            const match = line.match(/^[-*]\s\[\s\]\s+(.+)$/);

            if (match) {
                const taskText = match[1].trim();

                // Smart Duplicate Check
                // Check if a task with the same name already exists in pending tasks
                const exists = tasks.some(t => t.text === taskText && !t.completed);

                if (!exists) {
                    const newTask = {
                        id: Date.now() + Math.random(), // Ensure unique ID
                        text: taskText,
                        deadline: todayStr, // Default to today for imported tasks
                        completed: false,
                        createdAt: new Date().toISOString()
                    };
                    tasks.push(newTask);
                    addedCount++;
                }
            }
        });

        if (addedCount > 0) {
            saveTasks();
            renderTasks();
            alert(`${addedCount}件のタスクを読み込みました！`);
        } else {
            alert('新しい未完了タスクは見つかりませんでした。');
        }
    }

    // Priority Selection Logic
    priorityButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            priorityButtons.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            selectedPriority = btn.dataset.priority;
        });
    });

    function addTask() {
        const text = taskInput.value.trim();
        const startDate = startDateInput.value;
        const deadline = dateInput.value;

        if (text === '') {
            alert('タスクを入力してください');
            return;
        }

        if (!deadline) {
            alert('期限を選択してください');
            return;
        }

        const newTask = {
            id: Date.now(),
            text: text,
            startDate: startDate || deadline,
            deadline: deadline,
            priority: selectedPriority,
            completed: false,
            createdAt: new Date().toISOString(),
            memo: memoInput.value.trim()
        };

        tasks.push(newTask);
        saveTasks();
        renderTasks();

        // Reset input
        taskInput.value = '';
        memoInput.value = '';
        selectedPriority = 'none';
        priorityButtons.forEach(b => b.classList.remove('active'));
        priorityButtons[0].classList.add('active'); // Reset to ---
        taskInput.focus();
    }

    function toggleComplete(id) {
        tasks = tasks.map(task => {
            if (task.id === id) {
                const isCompleted = !task.completed;
                if (isCompleted) playSuccessSound();
                return { ...task, completed: isCompleted };
            }
            return task;
        });
        saveTasks();
        renderTasks();
    }

    function deleteTask(id) {
        taskToDeleteId = id;
        deleteModal.classList.remove('hidden');
    }

    // Modal Event Listeners
    cancelDeleteBtn.addEventListener('click', () => {
        deleteModal.classList.add('hidden');
        taskToDeleteId = null;
    });

    confirmDeleteBtn.addEventListener('click', () => {
        if (taskToDeleteId) {
            tasks = tasks.filter(task => task.id !== taskToDeleteId);
            saveTasks();
            renderTasks();
        }
        deleteModal.classList.add('hidden');
        taskToDeleteId = null;
    });

    function updateTaskDates(id, newStartDate, newDeadline) {
        if (!newDeadline) return;
        tasks = tasks.map(task => {
            if (task.id === id) {
                return { ...task, startDate: newStartDate || task.startDate, deadline: newDeadline };
            }
            return task;
        });
        saveTasks();
        renderTasks();
    }

    function updateMemo(id, newMemo) {
        tasks = tasks.map(task => {
            if (task.id === id) {
                return { ...task, memo: newMemo };
            }
            return task;
        });
        saveTasks();
        renderTasks();
    }

    function saveTasks() {
        localStorage.setItem('premiumTodoTasks', JSON.stringify(tasks));
    }

    function isTodayOrPast(dateString) {
        if (!dateString) return false;
        const d = new Date(dateString);
        d.setHours(0, 0, 0, 0);
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        return d <= today;
    }

    function isToday(dateString) {
        const d = new Date(dateString);
        const today = new Date();
        return d.getDate() === today.getDate() &&
            d.getMonth() === today.getMonth() &&
            d.getFullYear() === today.getFullYear();
    }

    function isOverdue(dateString) {
        const d = new Date(dateString);
        d.setHours(0, 0, 0, 0);
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        return d < today;
    }

    function renderTasks() {
        // Clear lists
        todayList.innerHTML = '';
        upcomingList.innerHTML = '';
        completedList.innerHTML = '';

        const sortedTasks = [...tasks].sort((a, b) => {
            return new Date(a.deadline) - new Date(b.deadline);
        });

        sortedTasks.forEach(task => {
            const taskEl = createTaskElement(task);

            if (task.completed) {
                completedList.appendChild(taskEl);
            } else {
                // Use startDate to determine if it belongs to "Today"
                if (isTodayOrPast(task.startDate)) {
                    todayList.appendChild(taskEl);
                } else {
                    upcomingList.appendChild(taskEl);
                }
            }
        });

        updateProgress(); // Update progress bar
    }

    function updateProgress() {
        // Progress calculation should align with visible tasks in "Today"
        const allRelevantTasks = tasks.filter(t => {
            if (t.completed) {
                // Completed today OR originally scheduled for today/past
                return isToday(t.createdAt) || isTodayOrPast(t.startDate);
            }
            return isTodayOrPast(t.startDate);
        });

        if (allRelevantTasks.length === 0) {
            progressFill.style.width = '0%';
            progressText.textContent = '0%';
            return;
        }

        const completedCount = allRelevantTasks.filter(t => t.completed).length;
        const percentage = Math.round((completedCount / allRelevantTasks.length) * 100);

        progressFill.style.width = `${percentage}%`;
        progressText.textContent = `${percentage}%`;

        // Update rabbit position
        rabbitIcon.style.left = `${percentage}%`;

        // Add bouncy class when moving
        rabbitIcon.classList.add('running');
        clearTimeout(rabbitIcon.runTimeout);
        rabbitIcon.runTimeout = setTimeout(() => {
            rabbitIcon.classList.remove('running');
        }, 500);

        if (percentage === 100 && completedCount > 0) {
            if (!hasShownCompletionToday) {
                if (!isInitialLoad) {
                    showCompletionPopup();
                    triggerConfetti();
                }
                hasShownCompletionToday = true;
                localStorage.setItem('lastCompletionShownDate', todayStr);
            }
        } else if (percentage < 100) {
            hasShownCompletionToday = false;
            localStorage.removeItem('lastCompletionShownDate');
        }

        // Rabbit Evolution
        rabbitIcon.classList.remove('rabbit-stage-1', 'rabbit-stage-2', 'rabbit-stage-3');
        if (percentage >= 100) {
            rabbitIcon.classList.add('rabbit-stage-3'); // King
        } else if (percentage >= 50) {
            rabbitIcon.classList.add('rabbit-stage-2'); // Student
        } else if (percentage > 0) {
            rabbitIcon.classList.add('rabbit-stage-1'); // Baby
        }
    }

    function showCompletionPopup() {
        completionPopup.classList.remove('hidden');
        playSuccessSound();
    }

    function closeCompletionPopup() {
        completionPopup.classList.add('hidden');
    }

    function createSparkle(x, y) {
        const sparkle = document.createElement('div');
        sparkle.className = 'sparkle';
        sparkle.innerHTML = '✨';
        sparkle.style.left = x + 'px';
        sparkle.style.top = y + 'px';
        sparkle.style.fontSize = (Math.random() * 10 + 10) + 'px';
        document.body.appendChild(sparkle);
        setTimeout(() => sparkle.remove(), 800);
    }

    function triggerConfetti() {
        const colors = ['#ffd700', '#ff6b6b', '#48dbfb', '#1dd1a1', '#a29bfe'];
        for (let i = 0; i < 50; i++) {
            const piece = document.createElement('div');
            piece.className = 'confetti-piece';
            piece.style.left = Math.random() * 100 + 'vw';
            piece.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)];
            piece.style.animationDelay = Math.random() * 2 + 's';
            piece.style.width = Math.random() * 8 + 5 + 'px';
            piece.style.height = piece.style.width;
            document.body.appendChild(piece);
            setTimeout(() => piece.remove(), 5000);
        }
    }


    function playSuccessSound() {
        // Simple 2-tone chime
        const ctx = new (window.AudioContext || window.webkitAudioContext)();
        const now = ctx.currentTime;

        // Note 1
        const osc1 = ctx.createOscillator();
        const gain1 = ctx.createGain();
        osc1.connect(gain1);
        gain1.connect(ctx.destination);
        osc1.frequency.value = 523.25; // C5
        gain1.gain.setValueAtTime(0.1, now);
        gain1.gain.exponentialRampToValueAtTime(0.01, now + 0.3);
        osc1.start(now);
        osc1.stop(now + 0.3);

        // Note 2
        const osc2 = ctx.createOscillator();
        const gain2 = ctx.createGain();
        osc2.connect(gain2);
        gain2.connect(ctx.destination);
        osc2.frequency.value = 1046.50; // C6
        gain2.gain.setValueAtTime(0.1, now + 0.15);
        gain2.gain.exponentialRampToValueAtTime(0.01, now + 0.5);
        osc2.start(now + 0.15);
        osc2.stop(now + 0.5);
    }

    // Rabbit Messages
    const RABBIT_MESSAGES = [
        "タスクに負けるな！",
        "あんたならできる！",
        "その調子！",
        "すごい集中力だね！",
        "千里の道も一歩から！",
        "君の背中、かっこいいよ！",
        "終わったら自分を褒めよう！",
        "今日も偉いぞ〜！",
        "目指せ早帰り！",
        "だらだらするな！働け！",
        "休憩は終わってから！",
        "進捗どうですか？🐰",
        "まだ終わらないの？",
        "ニンジンぶら下げて走れ！🥕",
        "ぴょんぴょん進もう！",
        "定時（18:30）までに終わらせるぞ！",
        "今の調子なら余裕でしょ？",
        "集中！集中！🐰✨",
        "終わらせて美味しいもの食べよう！",
        "ビールが待ってる！（かも）",
        "スイーツまであと少し！",
        "週末のために頑張ろう！"
    ];

    const COMPLETED_MESSAGES = [
        "もう終わったの！？すごい！✨",
        "お疲れさま！よく頑張ったね🐰🌸",
        "今日はもう完璧だね！",
        "あとはゆっくり休んでね🍵",
        "あんた、天才だね…！✨"
    ];

    let messageTimeout;

    function showRabbitMessage() {
        // If pomodoro is active, show the focus message instead of random ones
        if (isWorkSession) {
            rabbitMessage.textContent = "今は集中！🐰✨";
            rabbitMessage.classList.add('show', 'pomo-active');
            return;
        }

        // Find progress percentage
        const progressEl = document.getElementById('progress-text');
        const percentage = progressEl ? parseInt(progressEl.textContent) : 0;

        let messages = RABBIT_MESSAGES;
        if (percentage === 100) {
            messages = COMPLETED_MESSAGES;
        }

        const randomIndex = Math.floor(Math.random() * messages.length);
        rabbitMessage.textContent = messages[randomIndex];
        rabbitMessage.classList.add('show');

        // Reset timer if clicked again
        if (messageTimeout) clearTimeout(messageTimeout);

        messageTimeout = setTimeout(() => {
            rabbitMessage.classList.remove('show');
        }, 3000); // Hide after 3 seconds
    }

    // Countdown Logic (Target: 18:30)
    // Countdown Logic (Target: 18:30)
    function startCountdown() {
        const timerEl = document.getElementById('countdown-timer');
        if (!timerEl) {
            console.error("Timer element not found!");
            return;
        }

        function updateTimer() {
            try {
                const now = new Date();
                const target = new Date();
                target.setHours(18, 30, 0, 0);

                let diff = target - now;

                if (diff <= 0) {
                    timerEl.textContent = "お疲れさまでした！🍵";
                    return;
                }

                const hours = Math.floor(diff / (1000 * 60 * 60));
                const mins = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
                const secs = Math.floor((diff % (1000 * 60)) / 1000);

                timerEl.textContent = `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
            } catch (err) {
                console.error("Timer update error:", err);
            }
        }

        setInterval(updateTimer, 1000);
        updateTimer();
    }

    // Daily Recurring Task
    function checkAndAddDailyTask() {
        const todayStr = new Date().toISOString().split('T')[0];
        const taskName = "レポート更新";

        const exists = tasks.some(t => t.text === taskName && t.deadline === todayStr);

        if (!exists) {
            const newTask = {
                id: Date.now() + Math.random(),
                text: taskName,
                startDate: todayStr,
                deadline: todayStr,
                priority: 'high',
                completed: false,
                createdAt: new Date().toISOString(),
                memo: "毎日お疲れさま！"
            };
            tasks.push(newTask);
            saveTasks();
        }
    }

    // Moved to the end of DOMContentLoaded

    function createTaskElement(task) {
        const div = document.createElement('div');
        div.className = `task-item ${task.completed ? 'completed' : ''}`;

        const formatDate = (dateString) => {
            if (!dateString) return '--/--';
            const d = new Date(dateString);
            if (isNaN(d.getTime())) return '--/--';
            const m = d.getMonth() + 1;
            const day = d.getDate();
            const weekDays = ['日', '月', '火', '水', '木', '金', '土'];
            const w = weekDays[d.getDay()];
            return `${m}/${day}(${w})`;
        };

        const startDateStr = formatDate(task.startDate);
        const deadlineStr = formatDate(task.deadline);

        div.innerHTML = `
            <label class="checkbox-container">
                <input type="checkbox" class="checkbox-input" ${task.completed ? 'checked' : ''}>
                <div class="checkbox-visual">
                    <i class="fa-solid fa-check"></i>
                </div>
            </label>
            <div class="task-content">
                <div class="task-title">
                    ${isOverdue(task.deadline) && !task.completed ? '<span class="overdue-warning" title="期限切れ">⚠️ </span>' : ''}
                    ${escapeHtml(task.text)} 
                    ${task.priority === 'high' ? '<span class="priority-tag high">🔥 重要</span>' : ''}
                    ${task.priority === 'someday' ? '<span class="priority-tag someday">⭐ いつか</span>' : ''}
                </div>
                <div class="task-date ${isOverdue(task.deadline) && !task.completed ? 'overdue' : ''}">
                    <i class="fa-regular fa-clock"></i> 
                    <span class="date-text">${startDateStr} ～ ${deadlineStr}</span>
                    <button class="edit-date-btn" title="日付を変更"><i class="fa-solid fa-pen"></i></button>
                    <div class="edit-date-container" style="display:none;">
                        <input type="date" class="edit-start-date-input" value="${task.startDate}">
                        <span class="date-separator">～</span>
                        <input type="date" class="edit-deadline-input" value="${task.deadline}">
                    </div>
                </div>
                <div class="task-memo" title="クリックして編集">
                    ${task.memo ? '<i class="fa-solid fa-note-sticky"></i> ' + escapeHtml(task.memo) : '<span class="add-memo-hint">+ メモを追加</span>'}
                </div>
                <input type="text" class="edit-memo-input" style="display:none;" value="${escapeHtml(task.memo || '')}" placeholder="メモを入力...">
            </div>
            <button class="delete-btn" aria-label="削除">
                <i class="fa-solid fa-trash"></i>
            </button>
        `;

        // Event listeners for this item
        const checkbox = div.querySelector('.checkbox-input');
        checkbox.addEventListener('change', () => toggleComplete(task.id));

        const deleteBtn = div.querySelector('.delete-btn');
        deleteBtn.addEventListener('click', (e) => {
            e.stopPropagation(); // Prevent bubbling
            deleteTask(task.id);
        });

        // Edit Date Logic
        const editBtn = div.querySelector('.edit-date-btn');
        const editContainer = div.querySelector('.edit-date-container');
        const sInput = div.querySelector('.edit-start-date-input');
        const dInput = div.querySelector('.edit-deadline-input');
        const dText = div.querySelector('.date-text');

        editBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            editBtn.style.display = 'none';
            dText.style.display = 'none';
            editContainer.style.display = 'inline-flex';
            dInput.focus();
        });

        const handleDateChange = () => {
            updateTaskDates(task.id, sInput.value, dInput.value);
        };

        sInput.addEventListener('change', handleDateChange);
        dInput.addEventListener('change', handleDateChange);

        const hideInputs = () => {
            setTimeout(() => {
                if (document.activeElement !== sInput && document.activeElement !== dInput) {
                    if (sInput.value === task.startDate && dInput.value === task.deadline) {
                        editBtn.style.display = '';
                        dText.style.display = '';
                        editContainer.style.display = 'none';
                    }
                }
            }, 200);
        };

        sInput.addEventListener('blur', hideInputs);
        dInput.addEventListener('blur', hideInputs);

        // Edit Memo Logic
        const mEl = div.querySelector('.task-memo');
        const mInput = div.querySelector('.edit-memo-input');

        mEl.addEventListener('click', (e) => {
            e.stopPropagation();
            mEl.style.display = 'none';
            mInput.style.display = 'block';
            mInput.focus();
        });

        mInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                updateMemo(task.id, mInput.value.trim());
            }
        });

        mInput.addEventListener('blur', () => {
            setTimeout(() => {
                if (mInput.value.trim() === (task.memo || '')) {
                    mEl.style.display = 'block';
                    mInput.style.display = 'none';
                }
            }, 200);
        });

        return div;
    }

    function escapeHtml(unsafe) {
        return unsafe
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#039;");
    }

    // Final Initialization
    try {
        console.log("Final initialization starting...");
        renderTasks();
        startCountdown();
        checkAndAddDailyTask();
        console.log("Initialization complete!");
    } catch (e) {
        console.error("Critical error during initialization:", e);
    }
});
