/* play.js — логіка сторінки учасника (play.html) */

(async function () {
  const app = document.getElementById("app");

  const hash = location.hash.startsWith("#") ? location.hash.slice(1) : location.hash;
  const config = hash ? decodeConfig(hash) : null;

  if (!config) {
    renderErrorScreen();
    return;
  }

  let db;
  try {
    db = await loadTasksDb();
  } catch (e) {
    renderErrorScreen();
    return;
  }

  const gameId = getGameId(config);
  const KEY_NAME = `stg::${gameId}::name`;
  const KEY_TAKEN = `stg::${gameId}::taken`;
  const KEY_DONE = `stg::${gameId}::done`;

  function getTaken() {
    try {
      const raw = localStorage.getItem(KEY_TAKEN);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch {
      return [];
    }
  }
  function setTaken(arr) {
    localStorage.setItem(KEY_TAKEN, JSON.stringify(arr));
  }
  function getDone() {
    try {
      const raw = localStorage.getItem(KEY_DONE);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch {
      return [];
    }
  }
  function setDone(arr) {
    localStorage.setItem(KEY_DONE, JSON.stringify(arr));
  }

  function renderErrorScreen() {
    app.innerHTML = `
      <div class="error-screen">
        <span class="emoji">🎭</span>
        <h2>Посилання пошкоджене або застаріле</h2>
        <p>Попроси організатора надіслати посилання ще раз</p>
      </div>
    `;
  }

  function renderNameScreen() {
    const taken = new Set(getTaken());
    app.innerHTML = `
      <div class="page-header" style="margin-bottom:8px;">
        <div class="header-text">
          <h1 class="gradient-text">Обери своє ім'я</h1>
        </div>
      </div>
      <div class="name-grid" id="nameGrid"></div>
    `;
    const nameGrid = document.getElementById("nameGrid");
    config.n.forEach((name) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "name-btn";
      const isTaken = taken.has(name);
      if (isTaken) {
        btn.disabled = true;
        btn.innerHTML = `<span>${escapeHtml(name)}</span><span class="taken-note">вже обране</span>`;
      } else {
        btn.textContent = name;
        btn.addEventListener("click", () => {
          localStorage.setItem(KEY_NAME, name);
          const t = getTaken();
          if (!t.includes(name)) {
            t.push(name);
            setTaken(t);
          }
          renderTasksScreen(name);
        });
      }
      nameGrid.appendChild(btn);
    });
  }

  function escapeHtml(s) {
    const div = document.createElement("div");
    div.textContent = s;
    return div.innerHTML;
  }

  function renderTasksScreen(name) {
    const tasks = tasksForPlayer(config, name, db.tasks);
    const done = new Set(getDone());

    app.innerHTML = `
      <div class="player-header">
        <h1 class="gradient-text">Ти — ${escapeHtml(name)}</h1>
        <p class="subtitle">Виконуй непомітно 🎭</p>
      </div>
      <h2>Твої завдання (${tasks.length})</h2>
      <div class="task-list" id="taskList"></div>
      <div class="reset-link-wrap">
        <button type="button" class="link-btn" id="resetNameBtn">Це не я — обрати інше ім'я</button>
      </div>
    `;

    const taskList = document.getElementById("taskList");

    if (tasks.length === 0) {
      taskList.innerHTML = `
        <div class="empty-state">
          <span class="emoji">🤷</span>
          <p class="muted">Для цих фільтрів не знайшлося завдань.</p>
        </div>
      `;
    } else {
      tasks.forEach((t, idx) => {
        const card = document.createElement("div");
        card.className = "task-card";
        if (done.has(t.id)) card.classList.add("done");
        card.style.animationDelay = `${idx * 30}ms`;

        const diffLabel = db.difficulties[t.difficulty] || t.difficulty;
        const placeLabel = db.places[t.place] || t.place;

        card.innerHTML = `
          <div class="task-top">
            <span class="task-number">${idx + 1}</span>
            <div class="task-body">
              <p class="task-text">${escapeHtml(t.text)}</p>
              <div class="task-chips">
                <span class="chip chip-${t.difficulty}">${escapeHtml(diffLabel)}</span>
                <span class="chip chip-place">${escapeHtml(placeLabel)}</span>
              </div>
            </div>
            <input type="checkbox" class="task-done-checkbox" ${done.has(t.id) ? "checked" : ""} aria-label="Виконано" />
          </div>
        `;

        const checkbox = card.querySelector(".task-done-checkbox");
        checkbox.addEventListener("change", () => {
          const d = getDone();
          const i = d.indexOf(t.id);
          if (checkbox.checked) {
            if (i === -1) d.push(t.id);
            card.classList.add("done");
          } else {
            if (i !== -1) d.splice(i, 1);
            card.classList.remove("done");
          }
          setDone(d);
        });

        taskList.appendChild(card);
      });
    }

    document.getElementById("resetNameBtn").addEventListener("click", () => {
      if (confirm("Точно скинути ім'я?")) {
        localStorage.removeItem(KEY_NAME);
        localStorage.removeItem(KEY_DONE);
        renderNameScreen();
      }
    });
  }

  const savedName = localStorage.getItem(KEY_NAME);
  if (savedName && config.n.includes(savedName)) {
    renderTasksScreen(savedName);
  } else {
    renderNameScreen();
  }
})();
