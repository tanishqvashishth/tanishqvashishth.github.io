// Puts the line figures (js/camera.js, twin.js, probe.js, pot.js, notebooks.js, stairs.js, people.js) on the page.
// They are drawn on the Hairline engine, MIT, github.com/lucasmarkes/hairline.
(() => {
  const $ = (id) => document.getElementById(id), all = (q) => [...document.querySelectorAll(q)];
  const calm = () => HL.reducedMotion() || matchMedia("(prefers-reduced-motion: reduce)").matches;

  /** Mounts a figure in a stage. `say` hears its read-out. Returns ways to point at it and to play one lap. */
  function put(stage, figure, value, say) {
    HL.inject(document);
    stage.setAttribute("data-hairline", figure.name);
    stage.setAttribute("role", "img");
    stage.setAttribute("aria-label", figure.means);
    const svg = HL.mk("svg", { viewBox: "0 0 400 320", "aria-hidden": "true" }, stage);
    const made = figure.mount({ stage, svg, read: { set textContent(v) { say(v); } } }, value);
    let lap = null;
    const stop = () => { if (lap) { lap.stop(); lap = null; } };
    const send = (type, x, y) => {
      const r = stage.getBoundingClientRect();
      stage.dispatchEvent(new PointerEvent(type, { pointerType: "mouse", pointerId: 1, bubbles: type === "pointermove", clientX: r.left + (x / 400) * r.width, clientY: r.top + (y / 320) * r.height }));
    };
    stage.addEventListener("pointerdown", stop);
    return {
      stop, set: made.set,
      leave: () => send("pointerleave", 0, 0),
      point: (x, y) => { stop(); send("pointermove", x, y); },
      play() { stop(); if (calm()) return; let n = 0; lap = HL.tour(stage, figure.tour, () => { if (++n >= figure.tour.length) stop(); }); },
    };
  }
  const onSight = (el, run) => new IntersectionObserver((es, io) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); run(); } }, { threshold: 0.4 }).observe(el);

  // ---- the camera at the top
  function camera(figure) {
    const stage = $("camera"), out = $("camera-read"), slider = $("camera-x");
    // The five things from left to right, and where each stands on the figure's own 400 x 320 frame.
    const at = { drum: [121, 220], book: [165, 245], house: [217, 220], ball: [223, 258], tower: [281, 216] }, names = Object.keys(at);
    const fig = put(stage, figure, figure.range[1], (v) => {
      const name = v === "rest" ? "house" : v, t = "Found the " + name;
      slider.value = names.indexOf(name);
      if (out.textContent !== t) { out.textContent = t; slider.setAttribute("aria-valuetext", t); }
    });
    $("camera-ui").hidden = false;
    slider.addEventListener("input", () => fig.point(...at[names[slider.value]]));
    fig.play();
  }

  // ---- projects: one figure for each row, shown one at a time
  const made = {};
  function projects(figure) {
    const rows = all("[data-figure]"), stage = document.createElement("div");
    $("project-stage").append(stage);
    stage.className = "fig"; stage.hidden = true;
    made[figure.name] = put(stage, figure, figure.range[1], () => {});
    made[figure.name].stage = stage;
    if (Object.keys(made).length < rows.length) return;

    let now = null, seen = false;
    const show = (row) => {
      if (row === now) return;
      now = row;
      for (const r of rows) {
        const on = r === row, f = made[r.dataset.figure];
        r.classList.toggle("on", on);
        r.querySelector("button").setAttribute("aria-pressed", on);
        if (!on) f.stop();
        f.stage.hidden = !on;
      }
      if (seen) made[row.dataset.figure].play();
    };
    for (const row of rows) {
      const h = row.querySelector("h3"), b = document.createElement("button");
      b.type = "button"; b.append(...h.childNodes); h.append(b);
      b.addEventListener("click", () => { now = now === row ? null : now; show(row); });
      // A mouse resting on a row shows it; a finger taps the title.
      let wait = 0;
      row.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") wait = setTimeout(show, 90, row); });
      row.addEventListener("pointerleave", () => clearTimeout(wait));
    }
    $("project-stage").hidden = false;
    show(rows[0]);
    onSight($("project-stage"), () => { seen = true; made[now.dataset.figure].play(); });
  }

  // ---- background: a step for each row of the CV, and the places each skill was used
  function stairs(figure) {
    const rows = all("[data-step]"), stage = $("stairs"), chips = all("[data-used]"), out = $("skill-read");
    const light = (n) => rows.forEach((r) => r.classList.toggle("on", +r.dataset.step === n));
    const fig = put(stage, figure, figure.range[1], (v) => { const n = +v.replace("step ", ""); light(n || 6); });
    // The middle of each step's top on the figure's own 400 x 320 frame.
    const go = (n) => fig.point(134 + (n - 1) * 26.5, 160);
    const back = () => { const on = chips.find((c) => c.getAttribute("aria-pressed") === "true"); go(on ? +on.dataset.used : 6); };
    for (const row of rows) {
      row.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") go(+row.dataset.step); });
      row.addEventListener("click", () => go(+row.dataset.step));
    }
    $("cv").addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") back(); });
    for (const chip of chips) chip.addEventListener("click", () => {
      chips.forEach((c) => c.setAttribute("aria-pressed", c === chip));
      out.replaceChildren(chip.nextElementSibling.content.cloneNode(true));
      go(+chip.dataset.used);
    });
    $("stairs-stage").hidden = false; $("skills-ui").hidden = false;
    onSight(stage, fig.play);
  }

  // ---- working with people: a formation for each word, and a wave of hops for each language
  function people(figure) {
    const words = all('input[name="social"]'), stories = [...$("stories").children], tongues = all('input[name="lang"]'), said = [...$("said").children];
    // Where the bright one stands in each formation, on the figure's own 400 x 320 frame.
    const me = [[0, -44], [0, 0], [0, -52], [68, 0], [0, -52], [0, 0], [-50, -39], [0, -70]].map(([right, up]) => [200 + right * 1.5, 168 - up * 0.75]);
    const fig = put($("crowd"), figure, 0, () => {});
    let pose = 0;
    const only = (list, i) => list.forEach((el, k) => { el.hidden = k !== i; });
    const wave = () => { fig.leave(); fig.point(...me[pose]); fig.leave(); };
    words.forEach((w, i) => w.addEventListener("change", () => { fig.stop(); pose = i; fig.set(i); only(stories, i); }));

    // A sliding switch, after Astryx's SegmentedControl: tap, use the arrow keys, or drag the selection along.
    const track = $("lang").querySelector(".track"), thumb = track.querySelector(".thumb"), last = tongues.length - 1;
    const slide = (x) => { thumb.style.transform = `translateX(${x * 100}%)`; };
    const speak = (i) => { tongues[i].checked = true; slide(i); only(said, i); wave(); };
    tongues.forEach((t, i) => t.addEventListener("change", () => speak(i)));
    const where = (e) => { const r = track.getBoundingClientRect(); return Math.min(last, Math.max(0, ((e.clientX - r.left) / r.width) * (last + 1) - 0.5)); };
    let from = null, drag = false;
    track.addEventListener("pointerdown", (e) => { from = Math.round(where(e)) === tongues.findIndex((t) => t.checked) ? e.clientX : null; drag = false; });
    window.addEventListener("pointermove", (e) => { if (from === null) return; if (!drag && Math.abs(e.clientX - from) < 6) return; drag = true; track.classList.add("drag"); slide(where(e)); });
    const drop = (e) => { if (from !== null && drag) { track.classList.remove("drag"); if (e.type === "pointerup") speak(Math.round(where(e))); else slide(tongues.findIndex((t) => t.checked)); } from = null; };
    window.addEventListener("pointerup", drop); window.addEventListener("pointercancel", drop);

    only(stories, 0); only(said, 0);
    words[0].checked = tongues[0].checked = true;
    $("social").hidden = $("crowd-stage").hidden = false;
    onSight($("crowd-stage"), fig.play);
  }

  window.hairline = (figure) => (({ camera, stairs, people })[figure.name] || projects)(figure);
})();
