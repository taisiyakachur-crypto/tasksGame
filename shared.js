/* shared.js — спільні утиліти для index.html та play.html */

/* ---------- PRNG / детермінована генерація ---------- */

function hashString(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seededShuffle(arr, rng) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function randomSeed(len) {
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
  let out = "";
  const arr = new Uint32Array(len);
  crypto.getRandomValues(arr);
  for (let i = 0; i < len; i++) {
    out += chars[arr[i] % chars.length];
  }
  return out;
}

/* ---------- Пул завдань ---------- */

function filterPool(allTasks, places, difficulties) {
  const allowedPlaces = new Set([...places, "any"]);
  const allowedDiffs = new Set(difficulties);
  return allTasks.filter(
    (t) => allowedPlaces.has(t.place) && allowedDiffs.has(t.difficulty)
  );
}

function tasksForPlayer(config, name, allTasks) {
  let pool = filterPool(allTasks, config.p, config.d);

  const others = config.n.filter((n) => n !== name);
  if (others.length < 1) {
    pool = pool.filter((t) => !t.needsName);
  }

  const rng = mulberry32(hashString(config.s + "::" + name));
  const shuffled = seededShuffle(pool, rng);
  const selected = shuffled.slice(0, config.c);

  return selected.map((t) => {
    if (t.needsName && others.length > 0) {
      const otherName = others[Math.floor(rng() * others.length)];
      return { ...t, text: t.text.replace(/\{ім'я\}/g, otherName) };
    }
    return t;
  });
}

/* ---------- Кодування конфігу в URL ---------- */

function encodeConfig(config) {
  return LZString.compressToEncodedURIComponent(JSON.stringify(config));
}

function decodeConfig(encoded) {
  try {
    const json = LZString.decompressFromEncodedURIComponent(encoded);
    if (!json) return null;
    const config = JSON.parse(json);
    if (
      !config ||
      typeof config !== "object" ||
      !Array.isArray(config.n) ||
      !Array.isArray(config.p) ||
      !Array.isArray(config.d) ||
      typeof config.c !== "number" ||
      typeof config.s !== "string"
    ) {
      return null;
    }
    return config;
  } catch {
    return null;
  }
}

function getGameId(config) {
  return config.s;
}

/* ---------- Завантаження бази завдань ---------- */

async function loadTasksDb() {
  const res = await fetch("tasks.json");
  if (!res.ok) throw new Error("Не вдалося завантажити tasks.json");
  return res.json();
}
