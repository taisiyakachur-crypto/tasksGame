/* create.js — логіка сторінки створення гри (index.html) */

(async function () {
  const MIN_PARTICIPANTS = 2;
  const MAX_PARTICIPANTS = 30;

  let db;
  try {
    db = await loadTasksDb();
  } catch (e) {
    document.querySelector(".container").innerHTML =
      '<div class="error-screen"><span class="emoji">⚠️</span><h2>Не вдалося завантажити базу завдань</h2><p>Перевір, що файл tasks.json є поруч із сайтом.</p></div>';
    return;
  }

  const placesList = Object.keys(db.places).filter((k) => k !== "any");
  const difficultiesList = Object.keys(db.difficulties);

  const participantsListEl = document.getElementById("participantsList");
  const addParticipantBtn = document.getElementById("addParticipantBtn");
  const participantsErrorEl = document.getElementById("participantsError");
  const placesGrid = document.getElementById("placesGrid");
  const difficultyGrid = document.getElementById("difficultyGrid");
  const difficultyErrorEl = document.getElementById("difficultyError");
  const tasksPerPersonInput = document.getElementById("tasksPerPerson");
  const poolCounterEl = document.getElementById("poolCounter");
  const submitBtn = document.getElementById("submitBtn");
  const createForm = document.getElementById("createForm");
  const resultBlock = document.getElementById("resultBlock");
  const linkOutput = document.getElementById("linkOutput");
  const copyBtn = document.getElementById("copyBtn");
  const newGameBtn = document.getElementById("newGameBtn");
  const qrWrap = document.getElementById("qrWrap");

  const rulesBtn = document.getElementById("rulesBtn");
  const rulesModal = document.getElementById("rulesModal");
  const rulesCloseBtn = document.getElementById("rulesCloseBtn");

  let participantUid = 0;
  let participants = [
    { uid: participantUid++, value: "" },
    { uid: participantUid++, value: "" },
  ];

  /* ---------- Правила модалка ---------- */

  function openRules() {
    rulesModal.classList.add("open");
  }
  function closeRules() {
    rulesModal.classList.remove("open");
  }
  rulesBtn.addEventListener("click", openRules);
  rulesCloseBtn.addEventListener("click", closeRules);
  rulesModal.addEventListener("click", (e) => {
    if (e.target === rulesModal) closeRules();
  });

  /* ---------- Учасники ---------- */

  function renderParticipants() {
    participantsListEl.innerHTML = "";
    participants.forEach((p, idx) => {
      const row = document.createElement("div");
      row.className = "participant-row";
      row.dataset.uid = p.uid;

      const input = document.createElement("input");
      input.type = "text";
      input.placeholder = "Ім'я гравця";
      input.value = p.value;
      input.maxLength = 40;
      input.addEventListener("input", () => {
        p.value = input.value;
        validateAll();
      });

      const removeBtn = document.createElement("button");
      removeBtn.type = "button";
      removeBtn.className = "btn-icon";
      removeBtn.setAttribute("aria-label", "Видалити учасника");
      removeBtn.textContent = "×";
      removeBtn.disabled = participants.length <= MIN_PARTICIPANTS;
      removeBtn.addEventListener("click", () => {
        if (participants.length <= MIN_PARTICIPANTS) return;
        row.classList.add("leaving");
        setTimeout(() => {
          participants = participants.filter((x) => x.uid !== p.uid);
          renderParticipants();
          validateAll();
        }, 180);
      });

      row.appendChild(input);
      row.appendChild(removeBtn);
      participantsListEl.appendChild(row);
    });

    addParticipantBtn.disabled = participants.length >= MAX_PARTICIPANTS;
  }

  addParticipantBtn.addEventListener("click", () => {
    if (participants.length >= MAX_PARTICIPANTS) return;
    participants.push({ uid: participantUid++, value: "" });
    renderParticipants();
    validateAll();
    const rows = participantsListEl.querySelectorAll(".participant-row");
    const lastRow = rows[rows.length - 1];
    if (lastRow) {
      lastRow.classList.add("entering");
      const input = lastRow.querySelector("input");
      if (input) input.focus();
    }
  });

  function validateParticipants() {
    const names = participants.map((p) => p.value.trim());
    if (names.some((n) => n === "")) {
      return "Заповніть усі імена або видаліть порожні поля";
    }
    const lower = names.map((n) => n.toLowerCase());
    const seen = new Set();
    for (const n of lower) {
      if (seen.has(n)) return "Імена мають бути унікальними";
      seen.add(n);
    }
    if (participants.length < MIN_PARTICIPANTS) {
      return `Потрібно щонайменше ${MIN_PARTICIPANTS} учасники`;
    }
    return null;
  }

  /* ---------- Місця ---------- */

  placesList.forEach((key) => {
    const label = document.createElement("label");
    label.className = "checkbox-pill";
    const input = document.createElement("input");
    input.type = "checkbox";
    input.value = key;
    input.addEventListener("change", () => {
      label.classList.toggle("checked", input.checked);
      validateAll();
    });
    const span = document.createElement("span");
    span.textContent = db.places[key];
    label.appendChild(input);
    label.appendChild(span);
    placesGrid.appendChild(label);
  });

  /* ---------- Складність ---------- */

  difficultiesList.forEach((key, idx) => {
    const label = document.createElement("label");
    label.className = "checkbox-pill checked";
    const input = document.createElement("input");
    input.type = "checkbox";
    input.value = key;
    input.checked = true;
    input.addEventListener("change", () => {
      label.classList.toggle("checked", input.checked);
      validateAll();
    });
    const span = document.createElement("span");
    span.textContent = db.difficulties[key];
    label.appendChild(input);
    label.appendChild(span);
    difficultyGrid.appendChild(label);
  });

  function getSelectedPlaces() {
    return Array.from(placesGrid.querySelectorAll("input:checked")).map((i) => i.value);
  }
  function getSelectedDifficulties() {
    return Array.from(difficultyGrid.querySelectorAll("input:checked")).map((i) => i.value);
  }

  /* ---------- Валідація і лічильник пулу ---------- */

  function validateAll() {
    const places = getSelectedPlaces();
    const diffs = getSelectedDifficulties();
    const perPerson = parseInt(tasksPerPersonInput.value, 10) || 0;

    const pool = filterPool(db.tasks, places, diffs);

    let poolError = "";
    if (pool.length === 0) {
      poolError = "Оберіть більше місць чи рівнів";
    } else if (pool.length < perPerson) {
      poolError = "Завдань у пулі менше, ніж потрібно на одного гравця";
    }

    let poolWarning = "";
    if (!poolError && pool.length < perPerson * participants.length) {
      poolWarning = "Завдання можуть повторюватися між учасниками — це нормально";
    }

    let poolMsgHtml = `У пулі: <strong>${pool.length}</strong> завдань`;
    if (poolError) {
      poolMsgHtml += `<div class="alert alert-error">${poolError}</div>`;
    } else if (poolWarning) {
      poolMsgHtml += `<div class="alert alert-warning">${poolWarning}</div>`;
    }
    poolCounterEl.innerHTML = poolMsgHtml;

    const diffError = diffs.length === 0 ? "Оберіть щонайменше один рівень складності" : "";
    difficultyErrorEl.textContent = diffError;

    const participantsError = validateParticipants();
    participantsErrorEl.textContent = participantsError || "";

    const perPersonValid = perPerson >= 3 && perPerson <= 30;

    const isValid =
      !poolError && !diffError && !participantsError && perPersonValid;

    submitBtn.disabled = !isValid;
    return isValid;
  }

  tasksPerPersonInput.addEventListener("input", validateAll);

  renderParticipants();
  validateAll();

  /* ---------- Створення гри ---------- */

  createForm.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!validateAll()) return;

    const config = {
      v: 1,
      s: randomSeed(8),
      n: participants.map((p) => p.value.trim()),
      p: getSelectedPlaces(),
      d: getSelectedDifficulties(),
      c: parseInt(tasksPerPersonInput.value, 10),
    };

    const encoded = encodeConfig(config);
    const link = `${location.origin}${location.pathname.replace(/index\.html$/, "")}play.html#${encoded}`;

    linkOutput.value = link;
    createForm.classList.add("hidden");
    resultBlock.classList.remove("hidden");

    qrWrap.innerHTML = "";
    if (window.QRCode) {
      new QRCode(qrWrap, { text: link, width: 180, height: 180 });
    }
  });

  copyBtn.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(linkOutput.value);
    } catch {
      linkOutput.select();
      document.execCommand("copy");
    }
    const original = copyBtn.textContent;
    copyBtn.textContent = "Скопійовано ✓";
    copyBtn.classList.add("btn-success");
    setTimeout(() => {
      copyBtn.textContent = original;
      copyBtn.classList.remove("btn-success");
    }, 2000);
  });

  newGameBtn.addEventListener("click", () => {
    participantUid = 0;
    participants = [
      { uid: participantUid++, value: "" },
      { uid: participantUid++, value: "" },
    ];
    renderParticipants();

    placesGrid.querySelectorAll("input").forEach((i) => {
      i.checked = false;
      i.closest(".checkbox-pill").classList.remove("checked");
    });
    difficultyGrid.querySelectorAll("input").forEach((i) => {
      i.checked = true;
      i.closest(".checkbox-pill").classList.add("checked");
    });
    tasksPerPersonInput.value = 5;

    validateAll();
    resultBlock.classList.add("hidden");
    createForm.classList.remove("hidden");
  });
})();
