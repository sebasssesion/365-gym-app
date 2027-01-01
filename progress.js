/* ========== PROGRESSIVE OVERLOAD SUGGESTIONS ==========
   Editor format: Exercise / sets / reps / weight step (optional)
   reps can be fixed (10) or a range (8-12). Load this file AFTER app.js. */

// Default weight step in kg, picked from the exercise name. First match wins.
const STEPS = [
  [/dumbbell|lateral|curl|fly|split squat|single leg|lunge/i, 2.5],
  [/cable|machine|pull ?down|push ?down|face pull|leg (press|extension)/i, 2.5],
  [/barbell|squat|deadlift|rdl|bench|overhead press/i, 5],
];
const OTHER_STEP = 2.5;
const DELOAD = 0.1; // drop about 10% after two missed sessions

function stepFor(name) {
  for (const line of prog(pid).body.split("\n")) {
    const p = line.split("|").map((x) => x.trim());
    if (p[0] === name && parseFloat(p[3]) > 0) return parseFloat(p[3]);
  }
  return (STEPS.find(([re]) => re.test(name)) || [0, OTHER_STEP])[1];
}

// Ticked sets from finished workouts before the selected day, newest first
function pastSets(name) {
  return Object.values(S.logs)
    .filter((l) => l.done && l.date < date)
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((l) =>
      Array.from({ length: 20 }, (_, i) => l.sets[name + "#" + i])
        .filter((s) => s && s.d)
        .map((s) => ({ w: +s.w || 0, r: parseInt(s.r) || 0 })),
    )
    .filter((sets) => sets.length);
}

function suggest(e, past) {
  const m = String(e.reps).match(/^(\d+)(?:\s*-\s*(\d+))?$/);
  if (!m) return null; // distance or time: show last session only
  const lo = +m[1], hi = +(m[2] || m[1]), step = stepFor(e.n);
  const top = (sets) => Math.max(...sets.map((s) => s.w));
  const hit = (sets, n) => sets.length >= e.sets && sets.every((s) => s.r >= n);
  const [last, before] = past, w = top(last);
  const all = (r) => Array(e.sets).fill(r);

  if (hit(last, hi)) {
    if (w) return { w: w + step, reps: all(lo) };
    return { w: 0, reps: all(Math.min(...last.map((s) => s.r)) + 1) }; // bodyweight
  }
  if (hit(last, lo))
    return { w, reps: all(0).map((_, i) => Math.min(hi, (last[i]?.r ?? lo) + 1)) };
  if (w && before && top(before) === w && !hit(before, lo)) {
    const drop = Math.max(step, Math.round((w * DELOAD) / step) * step);
    return { w: Math.max(step, w - drop), reps: all(lo) };
  }
  return { w, reps: all(lo) };
}

const kg = (w) => (w ? +w.toFixed(2) + " kg" : "Bodyweight");
const list = (a) => (a.every((x) => x === a[0]) ? a[0] : a.join(", "));

function showSuggestions() {
  if (view !== "workout") return;
  const exercises = parse(prog(pid).body).flatMap((s) => s.ex);
  document.querySelectorAll(".ex").forEach((box) => {
    const name = box.querySelector(".name").dataset.v;
    const e = exercises.find((x) => x.n === name);
    const past = pastSets(name);
    if (!e || !past.length || box.querySelector(".prog")) return;
    const next = suggest(e, past), last = past[0];
    const note = document.createElement("div");
    note.className = "prog";
    note.style.cssText = "padding-left:26px;font-size:13px;color:#9a99a0";
    note.textContent = `Last: ${kg(Math.max(...last.map((s) => s.w)))} × ${last.map((s) => s.r).join(", ")}`;
    if (next) {
      const today = document.createElement("div");
      today.style.color = "#fff";
      today.textContent = `Today: ${kg(next.w)} × ${list(next.reps)}`;
      note.append(today);
    }
    box.querySelector("strong").after(note);
    if (next)
      box.querySelectorAll(".set").forEach((row, i) => {
        const [w, r] = row.querySelectorAll("input");
        w.placeholder = next.w || "kg";
        r.placeholder = next.reps[i];
      });
  });
}

// Ticking an empty set fills in the greyed-out suggestion
document.addEventListener(
  "click",
  (ev) => {
    const tick = ev.target.closest('[data-a="tick"]');
    if (!tick || tick.classList.contains("on")) return;
    tick.parentNode.querySelectorAll("input").forEach((input) => {
      if (!input.value && !isNaN(parseFloat(input.placeholder)))
        input.value = input.placeholder;
    });
  },
  true,
);

new MutationObserver(showSuggestions).observe(document.querySelector("#app"), {
  childList: true,
});
showSuggestions();
