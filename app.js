/* ========== HELPERS ========== */
const $ = (s) => document.querySelector(s),
  esc = (s) =>
    String(s ?? "").replace(
      /[&<>"]/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c],
    );
const DN = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/* ========== SAVED DATA (stored in the browser) ========== */
let S = DEF,
  canSave = true;
try {
  const v = localStorage.getItem("forge");
  if (v) S = JSON.parse(v);
} catch (e) {
  canSave = false;
}
let note = "";
const save = () => {
  if (!canSave) return;
  try {
    localStorage.setItem("forge", JSON.stringify(S));
  } catch (e) {
    note = "Storage is full or blocked. Latest change not saved.";
    alertBar();
  }
};
const alertBar = () => {
  const m = $("main");
  if (m && note) m.insertAdjacentHTML("afterbegin", `<p class="pad">${note}</p>`);
};

/* ========== DATES, TIMER TEXT, WEEK STREAK ========== */
const iso = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const monday = (d) => {
  d = new Date(d);
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
};
const add = (d, n) => {
  d = new Date(d);
  d.setDate(d.getDate() + n);
  return d;
};
const today = iso(new Date());
const shown = new Set();
let started = false;
let date = today,
  view = "home",
  tab = 0,
  pid = null,
  edit = null,
  photo = "",
  armed = false;
const prog = (id) => S.progs.find((p) => p.id === id);
const done = () => Object.values(S.logs).filter((l) => l.done);
const clock = (s) =>
  [s / 3600, (s / 60) % 60, s % 60]
    .map((n) => String(Math.floor(n)).padStart(2, "0"))
    .join(":");
function streak() {
  const w = new Set(done().map((l) => iso(monday(l.date + "T12:00"))));
  let d = monday(new Date()),
    n = 0;
  if (!w.has(iso(d))) d = add(d, -7);
  while (w.has(iso(d))) {
    n++;
    d = add(d, -7);
  }
  return n;
}
// "# Section", "Exercise | sets | reps", optional "@Mon" for a day-specific block

/* ========== READING THE EXERCISE TEXT ========== */
function parse(body) {
  const day = DN[(new Date(date + "T12:00").getDay() + 6) % 7].toLowerCase();
  let on = true,
    out = [];
  for (let l of body.split("\n")) {
    l = l.trim();
    if (!l) continue;
    if (l[0] === "@") {
      on = l.slice(1, 4).toLowerCase() === day;
      continue;
    }
    if (!on) continue;
    if (l[0] === "#") {
      out.push({ title: l.slice(1).trim(), ex: [] });
      continue;
    }
    const [n, s, r] = l.split("|").map((x) => x.trim());
    if (!out.length) out.push({ title: "Workout", ex: [] });
    out
      .at(-1)
      .ex.push({ n, sets: Math.min(Math.max(parseInt(s) || 3, 1), 20), reps: r || "10" });
  }
  return out;
}
const key = () => date + "/" + pid;
const lastSet = (name, i) => {
  const ls = Object.entries(S.logs)
    .filter(([k, l]) => k !== key() && l.done)
    .sort((a, b) => b[1].date.localeCompare(a[1].date));
  for (const [, l] of ls) {
    const s = l.sets[name + "#" + i];
    if (s?.w) return s.w;
  }
  return "";
};
const bg = (p, i) =>
  `background-image:linear-gradient(#0003,#000c),${p.img ? `url(${p.img})` : ["linear-gradient(160deg,#555,#111)", "linear-gradient(200deg,#4a4e57,#0d0d0d)", "linear-gradient(140deg,#57514a,#0d0d0d)"][i % 3]}`;

/* ========== TOP BAR AND CALENDAR ========== */
function header() {
  const m = monday(date + "T12:00");
  return `<header>
<div class="top">
<button class="logo" data-a="home">365</button>
<button class="round" data-a="me" aria-label="Your stats">
<svg width="22" height="22" fill="none" stroke="#fff" stroke-width="1.6">
<circle cx="11" cy="7" r="4.5"/>
<path d="M3 20c1-9 15-9 16 0"/>
</svg>
</button>
</div>
<div class="week">${DN.map((n, i) => {
    const d = add(m, i),
      k = iso(d);
    return `<button class="day ${started && k === date ? "on" : ""} ${started && k === today ? "today" : ""}" data-a="date" data-v="${k}">${n}<b>${String(d.getDate()).padStart(2, "0")}</b>
<i>
</i>
</button>`;
  }).join("")}</div>
</header>`;
}

/* ========== HOME SCREEN (programme photos) ========== */
function home() {
  return `<div class="slides">${S.slots
    .map((id, i) => {
      const p = prog(id);
      return `<section class="slide" style="${esc(bg(p, i))}">
<div class="brand">
<b>365</b>
</div>
<h1>${esc(p.name)}</h1>
<p>${esc(p.desc)}</p>
<button class="start" data-a="open" data-v="${i}">→&nbsp; Start now</button>
</section>`;
    })
    .join("")}</div>
<div class="dots">${[0, 1, 2]
    .map(
      (i) => `<i class="${i === tab ? "on" : ""}">
</i>`,
    )
    .join("")}</div>`;
}

/* ========== WORKOUT SCREEN (sets, reps, weights) ========== */
function workout() {
  const p = prog(pid),
    l = S.logs[key()] || { sets: {} },
    d = new Date(date + "T12:00"),
    mine = S.active?.key === key(),
    n = d.getDate(),
    th =
      n % 10 === 1 && n !== 11
        ? "st"
        : n % 10 === 2 && n !== 12
          ? "nd"
          : n % 10 === 3 && n !== 13
            ? "rd"
            : "th";
  return `<div class="pad">
<div class="head">
<button class="back" data-a="home" aria-label="Back">
<svg width="14" height="22" fill="none" stroke="#fff" stroke-width="2.2">
<path d="M11 2L2 11l9 9"/>
</svg>
</button>
<h1>${esc(p.name)}</h1>
<div>${DN[(d.getDay() + 6) % 7]} ${n}${th} | Week ${streak()} | <span class="timer" id="t">${clock(l.secs || 0)}</span>
</div>
</div>
${
  parse(p.body)
    .map(
      (s) =>
        `<h2>${esc(s.title)}</h2>${s.ex.length && s.ex.every((e) => e.sets === s.ex[0].sets) ? `<p class="rounds">Complete ${s.ex[0].sets} ${/warm|circuit/i.test(s.title) ? "round" : "set"}${s.ex[0].sets > 1 ? "s" : ""}</p>` : ""}${s.ex
          .map(
            (e) => `<div class="ex">
<button class="name" data-a="ex" data-v="${esc(e.n)}" aria-expanded="${shown.has(e.n)}">
<svg width="18" height="18" fill="none" stroke="#fff" stroke-width="1.5">
<circle cx="9" cy="9" r="8"/>
<path d="M7 5.5l5.5 3.5L7 12.5z" fill="#fff"/>
</svg>
<u>${esc(e.n)}</u>
</button>
<strong>- ${/warm/i.test(s.title) ? "" : e.sets + " x "}${esc(e.reps)} ${esc(e.n.toLowerCase())}</strong>${Array.from(
              { length: shown.has(e.n) ? e.sets : 0 },
              (_, i) => {
                const k = e.n + "#" + i,
                  v = l.sets[k] || {};
                return `<div class="set" data-k="${esc(k)}" data-t="${esc(e.reps)}">Set ${i + 1}<input inputmode="decimal" data-f="w" value="${esc(v.w)}" placeholder="${esc(lastSet(e.n, i) || "kg")}" aria-label="Weight in kg">
<input inputmode="numeric" data-f="r" value="${esc(v.r)}" placeholder="${/m$/.test(e.reps) ? "metres" : "reps"}" aria-label="Reps">
<button class="tick ${v.d ? "on" : ""}" data-a="tick" aria-label="Set done">✓</button>
</div>`;
              },
            ).join("")}</div>`,
          )
          .join("")}`,
    )
    .join("") || "<p>Nothing planned for this day. Add exercises in the editor.</p>"
}
${mine ? '<button class="btn" data-a="finish">Finish workout</button>' : `<button class="btn" data-a="go">${l.done ? "Resume timer" : "Start timer"}</button>`}</div>`;
}

/* ========== PROFILE STATS ========== */
function me() {
  const d = done(),
    secs = d.reduce((a, l) => a + l.secs, 0),
    kg = d.reduce((a, l) => a + (l.kg || 0), 0);
  return `<div class="pad">
<h1>Your training</h1>${[
    ["Hours in the gym", (secs / 3600).toFixed(1)],
    ["Total kg lifted", Math.round(kg).toLocaleString()],
    ["Workouts completed", d.length],
    ["Week streak", streak()],
  ]
    .map(
      (x) => `<div class="stat">${x[0]}<b>${x[1]}</b>
</div>`,
    )
    .join("")}</div>`;
}

/* ========== PROGRAMME EDITOR ========== */
function editor() {
  if (edit) {
    const p = prog(edit) || {
      name: "",
      desc: "",
      body: "# Warm up\nAir squats | 3 | 15",
    };
    return `<div class="pad">
<h1>${prog(edit) ? "Edit" : "New"} programme</h1>
<label>Title<input id="n" value="${esc(p.name)}">
</label>
<label>Description<textarea id="d" rows="3">${esc(p.desc)}</textarea>
</label>
<label>Photo<input id="ph" type="file" accept="image/*">
</label>
<label>Exercises. “# Name” starts a section, then “Exercise | sets | reps”. Add “@Mon” above sections meant for one day only.<textarea id="b" rows="12">${esc(p.body)}</textarea>
</label>
<button class="btn" data-a="keep">Save programme</button>
<button class="btn alt" data-a="cancel">Cancel</button>${prog(edit) && !S.slots.includes(edit) ? `<button class="btn alt" data-a="del">${armed ? "Tap again to delete" : "Delete programme"}</button>` : ""}</div>`;
  }
  return `<div class="pad">
<h1>Programmes</h1>
<h2>On your home screen</h2>${S.slots
    .map(
      (
        id,
        i,
      ) => `<label>Position ${i + 1}<select data-slot="${i}">${S.progs.map((p) => `<option value="${p.id}" ${p.id === id ? "selected" : ""}>${esc(p.name)}</option>`).join("")}</select>
</label>`,
    )
    .join(
      "",
    )}<h2>All programmes</h2>${S.progs.map((p) => `<button class="btn alt" data-a="edit" data-v="${p.id}">Edit ${esc(p.name)}</button>`).join("")}<button class="btn" data-a="edit" data-v="${"p" + Date.now()}">Create programme</button>
</div>`;
}

/* ========== DRAWING THE SCREEN AND BOTTOM BAR ========== */
function render() {
  const y = $("main")?.scrollTop || 0,
    same = render.v === view + edit;
  render.v = view + edit;
  $("#app").innerHTML =
    header() +
    `<main>${{ home, workout, me, editor }[view]()}</main>
<nav>${S.slots
      .map(
        (
          id,
          i,
        ) => `<button class="${started && (view === "home" || view === "workout") && tab === i ? "on" : ""}" data-a="tab" data-v="${i}">
<svg viewBox="0 0 32 32">
<path d="${["M18 3L7 18h8l-1 11 11-16h-8z", 'M10 14C7 6 10 3 16 3s9 3 6 11c3 2 4 5 4 8 0 3-1 5-3 7H9c-2-2-3-4-3-7 0-3 1-6 4-8zM12.5 12.5C11 8 12.5 6.5 16 6.5s5 1.5 3.5 6q-3.5-1-7 0z', 'M7 8h3q1 0 1 1v14q0 1-1 1H7q-1 0-1-1V9q0-1 1-1zM22 8h3q1 0 1 1v14q0 1-1 1h-3q-1 0-1-1V9q0-1 1-1zM6 11H4q-1 0-1 1v8q0 1 1 1h2M26 11h2q1 0 1 1v8q0 1-1 1h-2M11 14.5h10M11 17.5h10M3 16H1.5M29 16h1.5',,][i]}"/>
</svg>${esc(prog(id).name)}</button>`,
      )
      .join("")}<button class="${view === "editor" ? "on" : ""}" data-a="editor">
<svg viewBox="0 0 32 32">
<path d="M3 29l2.4-8.3L23.1 3 29 8.9 11.3 26.6zM19.6 6.5l5.9 5.9"/>
</svg>Editor</button>
</nav>`;
  if (same) $("main").scrollTop = y;
  const s = $(".slides");
  if (s) {
    s.scrollLeft = tab * s.clientWidth;
    s.onscroll = () => {
      tab = Math.round(s.scrollLeft / s.clientWidth);
      document
        .querySelectorAll(".dots i")
        .forEach((d, i) => (d.className = i === tab ? "on" : ""));
    };
  }
  alertBar();
}

/* ========== LOGGING AND TIMER ========== */
const log = () => S.logs[key()] || (S.logs[key()] = { date, sets: {}, secs: 0 });
function stop() {
  const a = S.active;
  if (!a) return;
  const l = S.logs[a.key];
  l.secs += Math.floor((Date.now() - a.at) / 1000);
  S.active = null;
}
function start() {
  if (S.active?.key === key()) return;
  if (S.active) {
    const old = S.logs[S.active.key];
    stop();
    total(old);
  }
  log();
  S.active = { key: key(), at: Date.now() };
}
function total(l) {
  l.kg = Object.values(l.sets).reduce(
    (a, s) => a + (s.d && !s.m ? (+s.w || 0) * (+s.r || 0) : 0),
    0,
  );
}

/* ========== BUTTON TAPS ========== */
document.onclick = (e) => {
  const b = e.target.closest("[data-a]");
  if (!b) return;
  const a = b.dataset.a,
    v = b.dataset.v;
  if (a !== "del") armed = false;
  if (a === "home" || a === "me" || a === "editor") {
    view = a;
    edit = null;
  }
  if (a === "date") {
    date = v;
    started = true;
  }
  if (a === "open") started = true;
  if (a === "ex") shown.has(v) ? shown.delete(v) : shown.add(v);
  if (a === "tab") {
    tab = +v;
    view = "home";
  }
  if (a === "open") {
    tab = +v;
    pid = S.slots[tab];
    view = "workout";
    if (date <= today && !S.logs[key()]?.done) start();
  }
  if (a === "go") start();
  if (a === "tick") {
    const row = b.parentNode,
      l = log(),
      s = l.sets[row.dataset.k] || (l.sets[row.dataset.k] = {}),
      [w, r] = row.querySelectorAll("input"),
      t = row.dataset.t;
    s.d = !s.d;
    s.m = /m$/.test(t);
    s.w = w.value || (isNaN(w.placeholder) ? "" : w.placeholder);
    s.r = r.value || String(parseInt(t) || "");
    total(l);
  }
  if (a === "finish") {
    stop();
    const l = log();
    l.done = true;
    total(l);
    view = "me";
  }
  if (a === "edit") {
    edit = v;
    photo = prog(v)?.img || "";
  }
  if (a === "cancel") edit = null;
  if (a === "keep") {
    const p = {
        id: edit,
        name: $("#n").value.trim() || "Untitled",
        desc: $("#d").value.trim(),
        body: $("#b").value.replace(/^(?!\s*[#@]).*$/gm, (line) =>
          line.replace(/\s*\/\s*/g, " | "),
        ),
        img: photo,
      },
      i = S.progs.findIndex((x) => x.id === edit);
    i < 0 ? S.progs.push(p) : (S.progs[i] = p);
    edit = null;
  }
  if (a === "del") {
    if (!armed) {
      armed = true;
      b.textContent = "Tap again to delete";
      return;
    }
    S.progs = S.progs.filter((p) => p.id !== edit);
    edit = null;
    armed = false;
  }
  save();
  render();
};

/* ========== TYPING AND PHOTO UPLOADS ========== */
document.oninput = (e) => {
  const f = e.target.dataset.f;
  if (!f) return;
  const row = e.target.parentNode,
    l = log(),
    k = row.dataset.k;
  (l.sets[k] || (l.sets[k] = {}))[f] = e.target.value.replace(",", ".");
  total(l);
  save();
};
document.onchange = (e) => {
  const t = e.target;
  if (t.dataset.slot) {
    S.slots[t.dataset.slot] = t.value;
    save();
    render();
  }
  if (t.id === "ph" && t.files[0]) {
    const im = new Image();
    im.onload = () => {
      const k = Math.min(1, 900 / Math.max(im.width, im.height)),
        c = document.createElement("canvas");
      c.width = im.width * k;
      c.height = im.height * k;
      c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
      photo = c.toDataURL("image/jpeg", 0.75);
      URL.revokeObjectURL(im.src);
    };
    im.src = URL.createObjectURL(t.files[0]);
  }
};
setInterval(() => {
  const t = $("#t");
  if (t && S.active?.key === key())
    t.textContent = clock(
      S.logs[key()].secs + Math.floor((Date.now() - S.active.at) / 1000),
    );
}, 500);
render();

// Refresh when the app is reopened on a new day
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && iso(new Date()) !== today) location.reload();
});