// Practice projects: three small views on one canvas, each drawn from a notebook's real test predictions.
(() => {
  const $ = (id) => document.getElementById(id), all = (q) => [...document.querySelectorAll(q)];
  const canvas = $("practice-view"), ctx = canvas.getContext("2d"), calm = matchMedia("(prefers-reduced-motion: reduce)");
  const { wine, cancer, house } = PRACTICE;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = (t) => 1 - (1 - t) ** 4;
  const css = getComputedStyle(canvas), token = (n) => css.getPropertyValue(n).trim();
  const dot = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  const rgb = (n) => { dot.fillStyle = token(n); dot.fillRect(0, 0, 1, 1); return [...dot.getImageData(0, 0, 1, 1).data].slice(0, 3); };
  const mix = (a, b, t) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join()})`;
  const INK = token("--color-ink"), PAPER = token("--color-paper"), PINK = token("--color-accent"), DIM = token("--color-muted"), LAND = ["--color-paper-2", "--color-paper-3", "--color-sheet"].map(token);
  let size = [0, 0], scene = "wine", raf = 0, last = 0, shown = false, mouse = null;
  const font = (w = 400) => { ctx.font = `${w} ${size[0] < 480 ? 14 : 16}px ${token("--font-body")}`; };
  const disc = (x, y, r, fill, line) => { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (line) { ctx.strokeStyle = line; ctx.lineWidth = 1.5; ctx.stroke(); } };
  const say = (id, text) => { if ($(id).textContent !== text) $(id).textContent = text; };

  // ---- wine: 178 dots that walk from one map to the next
  const Wine = (() => {
    const n = wine.type.length, test = new Set(wine.test), names = { lda: "LDA", pca: "PCA", kpca: "Kernel PCA" }, fits = {};
    for (const k in wine.maps) {
      const v = wine.maps[k].xy, xs = v.filter((_, i) => i % 2 === 0), ys = v.filter((_, i) => i % 2);
      fits[k] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    }
    const spot = (k, i) => { const [a, b, c, d] = fits[k], v = wine.maps[k].xy; return [0.07 + (0.86 * (v[2 * i] - a)) / (b - a), 0.93 - (0.86 * (v[2 * i + 1] - c)) / (d - c)]; };
    const back = (k, x, y) => { const [a, b, c, d] = fits[k]; return [a + ((x - 0.07) / 0.86) * (b - a), c + ((0.93 - y) / 0.86) * (d - c)]; };
    const score = (k, x, y) => { const [p, q] = back(k, x, y); return wine.maps[k].w.map((w) => w[0] * p + w[1] * q + w[2]); };
    const type = (k, x, y) => { const s = score(k, x, y); return s.indexOf(Math.max(...s)); };
    // A type's land is the square, cut by the straight line between it and each other type.
    const land = (k, t) => [0, 1, 2].filter((o) => o !== t).reduce((p, o) => {
      const f = ([x, y]) => { const s = score(k, x, y); return s[t] - s[o]; };
      return p.flatMap((a, i) => { const b = p[(i + 1) % p.length], fa = f(a), fb = f(b), r = fa >= 0 ? [a] : []; if (fa >= 0 !== fb >= 0) r.push([a[0] + ((b[0] - a[0]) * fa) / (fa - fb), a[1] + ((b[1] - a[1]) * fa) / (fa - fb)]); return r; });
    }, [[0, 0], [1, 0], [1, 1], [0, 1]]);
    const LINK = $("wine-link").dataset.base;
    let key = "lda", at = Array.from({ length: n }, () => [0.5, 0.5]), from = at, start = 0;
    const lands = {}; for (const k in names) lands[k] = [0, 1, 2].map((t) => land(k, t));
    function rest() {
      const { right } = wine.maps[key];
      say("wine-state", `${names[key]}: ${right} of 36 test wines right`);
    }
    return {
      enter() { from = at.map((p) => p.slice()); start = performance.now(); rest(); },
      pick(k) { key = k; const a = $("wine-link"); a.href = LINK.replace("*", a.dataset[k]); a.textContent = `Open the ${names[k]} notebook`; this.enter(); },
      draw(now) {
        const [cw, ch] = size, t = calm.matches ? 9999 : now - start, over = mouse && [mouse[0] / cw, mouse[1] / ch];
        const inside = over && over[0] >= 0 && over[0] <= 1 && over[1] >= 0 && over[1] <= 1, under = inside ? type(key, ...over) : -1;
        lands[key].forEach((p, i) => { ctx.fillStyle = LAND[i]; ctx.beginPath(); p.forEach(([x, y]) => ctx.lineTo(x * cw, y * ch)); ctx.closePath(); ctx.fill(); if (i === under) { ctx.save(); ctx.clip(); ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.stroke(); ctx.restore(); } });
        const r = clamp(cw / 130, 3.6, 6.5), wrong = new Set(wine.maps[key].wrong);
        let near = -1, best = 16;
        for (let i = 0; i < n; i++) {
          const e = ease(clamp((t - i * 2) / 800, 0, 1)), to = spot(key, i);
          at[i] = [from[i][0] + (to[0] - from[i][0]) * e, from[i][1] + (to[1] - from[i][1]) * e];
          const x = at[i][0] * cw, y = at[i][1] * ch, k = wine.type[i];
          disc(x, y, r, [PINK, INK, PAPER][k - 1], k === 3 ? INK : null);
          if (wrong.has(i)) disc(x, y, r * 2.4, null, PINK);
          if (inside) { const d = Math.hypot(x - mouse[0], y - mouse[1]); if (d < best) { best = d; near = i; } }
        }
        if (near >= 0) { disc(at[near][0] * cw, at[near][1] * ch, r + 4, null, INK); say("wine-state", `Type ${wine.type[near]} wine, ${wine.alcohol[near].toFixed(1)}% alcohol${wrong.has(near) ? ", placed wrongly" : test.has(near) ? ", placed correctly" : ", used for training"}`); }
        else if (inside) say("wine-state", `A wine here would be type ${under + 1}`); else rest();
        return t < 800 + n * 2;
      },
    };
  })();

  // ---- breast cancer: 114 dots by score, and one line that decides
  const Cancer = (() => {
    const s = cancer.models.svm.score, bad = cancer.malignant, top = 1.06 * Math.max(...s.map(Math.abs)), slide = $("cancer-cut"), reset = $("cancer-reset");
    const X = s.map((v) => 0.5 + v / (2 * top)), order = X.map((_, i) => i).sort((a, b) => X[a] - X[b]);
    // Each dot keeps its true score and takes the first row, counted from the middle, where it touches no other.
    const stack = (gap) => { const rows = {}, level = []; for (const i of order) { let k = 0; while (X[i] - (rows[bad[i] + ":" + k] ?? -1) < gap) k++; rows[bad[i] + ":" + k] = X[i]; level[i] = k; } return level; };
    let fit = null;
    function layout(cw, ch) { let r = Math.min(8, cw / 60), level; do { r -= 0.25; level = stack((2 * r + 1.5) / cw); } while (r > 2 && (Math.max(...level) + 1) * (2 * r + 1.5) > ch / 2 - 34); return { key: cw + ":" + ch, r, level }; }
    let start = 0, line = 0.5;
    const cut = () => slide.value / 100;
    function count() {
      const c = cut(); let missed = 0, alarms = 0;
      X.forEach((x, i) => { if (bad[i] && x < c) missed++; if (!bad[i] && x >= c) alarms++; });
      say("cancer-missed", String(missed)); say("cancer-alarms", String(alarms));
      reset.disabled = +slide.value === 50;
      slide.setAttribute("aria-valuetext", `${missed} cancers missed, ${alarms} false alarms`);
      wake();
    }
    const set = (v) => { slide.value = v; count(); };
    slide.addEventListener("input", count); reset.addEventListener("click", () => { set(50); slide.focus(); });
    return {
      set, enter() { start = performance.now(); count(); },
      draw(now, dt) {
        const [cw, ch] = size, t = calm.matches ? 9999 : now - start, mid = ch * 0.5;
        if (!fit || fit.key !== cw + ":" + ch) fit = layout(cw, ch);
        const { r, level } = fit;
        const to = cut(); line = calm.matches || Math.abs(to - line) < 0.001 ? to : line + (to - line) * (1 - Math.exp(-dt / 60));
        const x = line * cw;
        ctx.fillStyle = LAND[1]; ctx.fillRect(x, 0, cw - x, ch);
        ctx.fillStyle = INK; ctx.fillRect(0, mid - 0.5, cw, 1);
        order.forEach((i, k) => {
          const e = ease(clamp((t - k * 5) / 600, 0, 1));
          const wrong = bad[i] ? X[i] < to : X[i] >= to;
          const px = X[i] * cw, py = mid + (bad[i] ? -1 : 1) * ((level[i] + 0.5) * (2 * r + 1.5) + 3) * e;
          ctx.globalAlpha = e;
          disc(px, py, r, bad[i] ? PINK : wrong ? INK : PAPER, bad[i] ? null : INK);
          if (wrong) disc(px, py, r + 3, null, bad[i] ? PINK : INK);
          ctx.globalAlpha = 1;
        });
        ctx.fillStyle = INK; ctx.fillRect(x - 1, 0, 2, ch); ctx.fillRect(x - 6, mid - 14, 12, 28);
        font(); ctx.fillStyle = INK; ctx.textBaseline = "top"; ctx.textAlign = "left"; ctx.fillText("Cancer", 10, 10); ctx.textBaseline = "bottom"; ctx.fillText("Benign", 10, ch - 10);
        ctx.textBaseline = "top"; ctx.textAlign = "right"; if (cw - x > 130) ctx.fillText("Model says cancer", cw - 10, 10);
        return t < 600 + X.length * 5 || line !== to;
      },
    };
  })();

  // ---- house prices: columns on the map of California, as tall as the price
  const House = (() => {
    const cells = house.cells, W = 82, D = 78, RISE = 0.034, low = rgb("--color-muted"), hot = rgb("--color-accent"), ink = rgb("--color-ink");
    const CITY = { la: ["Los Angeles", 34.05, -118.24], sf: ["San Francisco", 37.77, -122.42], sd: ["San Diego", 32.72, -117.16], sac: ["Sacramento", 38.58, -121.49], sj: ["San Jose", 37.34, -121.89], fr: ["Fresno", 36.74, -119.78], ba: ["Bakersfield", 35.37, -119.02], sb: ["Santa Barbara", 34.42, -119.7], re: ["Redding", 40.59, -122.39], ri: ["Riverside", 33.95, -117.4], mo: ["Monterey", 36.6, -121.89], eu: ["Eureka", 40.8, -124.16] };
    const place = (c) => [(c[2] - house.lon) / house.step, (c[1] - house.lat) / house.step];
    const money = (v) => `$${new Intl.NumberFormat("en").format(Math.round(v) * 1000)}`;
    const RAMP = Array.from({ length: 21 }, (_, i) => { const c = low.map((v, k) => v + (hot[k] - v) * (i / 20)); return [0, 0.25, 0.5].map((s) => mix(c, ink, s)); });
    let mode = 2, h = cells.map(() => 0), from = h, start = 0, turn = -0.3, turnTo = -0.3, city = "", spots = [];
    const near = (k) => { const [a, b] = place(CITY[k]); return cells.filter((c) => Math.hypot(c[0] + 0.5 - a, c[1] + 0.5 - b) < 1.6); };
    const tell = (name, list) => { const n = list.reduce((s, c) => s + c[5], 0), avg = (j) => list.reduce((s, c) => s + c[j] * c[5], 0) / n; say("house-state", `${name}: really ${money(avg(2))}, model says ${money(avg(3))}`); };
    const rest = () => { if (city) tell(CITY[city][0], near(city)); else say("house-state", ["", "", "Real prices", "Predicted prices", "How far off the model was"][mode]); };
    return {
      enter() { from = h.slice(); start = performance.now(); rest(); },
      pick(m) { mode = m; this.enter(); },
      find(k) { city = city === k ? "" : k; all("[data-city]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.city === city)); rest(); wake(); },
      drag(dx) { turnTo += dx * 0.008; },
      draw(now, dt) {
        const [cw, ch] = size, t = calm.matches ? 9999 : now - start, s = Math.min(cw / 98, ch / 70), K = 0.62;
        turn = calm.matches || Math.abs(turnTo - turn) < 0.001 ? turnTo : turn + (turnTo - turn) * (1 - Math.exp(-dt / 90));
        const c = Math.cos(turn), n = Math.sin(turn), P = (x, y, z) => { const u = x - W / 2, v = D / 2 - y; return [cw / 2 + (u * c - v * n) * s, ch * 0.56 + ((u * n + v * c) * K - z) * s]; };
        const quad = (f, ...p) => { ctx.fillStyle = f; ctx.beginPath(); p.forEach((q) => ctx.lineTo(...q)); ctx.closePath(); ctx.fill(); };
        quad(LAND[0], P(0, 0, 0), P(W, 0, 0), P(W, D, 0), P(0, D, 0));
        const marked = new Set(city ? near(city) : []);
        const xs = n >= 0 ? 1 : 0, ys = c >= 0 ? 0 : 1, depth = (q) => (q[0] - W / 2) * n - (q[1] - D / 2) * c;
        const sorted = cells.map((q, i) => i).sort((a, b) => depth(cells[a]) - depth(cells[b]));
        let hit = -1, best = 15; spots = [];
        for (const i of sorted) {
          const q = cells[i], e = ease(clamp((t - q[1] * 8) / 700, 0, 1)); h[i] = from[i] + (q[mode] - from[i]) * e;
          spots[i] = P(q[0] + 0.5, q[1] + 0.5, h[i] * RISE);
          if (mouse) { const d = Math.hypot(spots[i][0] - mouse[0], spots[i][1] - mouse[1]); if (d < best) { best = d; hit = i; } }
        }
        for (const i of sorted) {
          const q = cells[i], x = q[0], y = q[1], z = h[i] * RISE, col = i === hit || marked.has(q) ? [INK, INK, INK] : RAMP[clamp(Math.round((h[i] / (mode === 4 ? 150 : 400)) * 20), 0, 20)], X = x + xs, Y = y + ys;
          quad(col[1], P(x, Y, z), P(x + 1, Y, z), P(x + 1, Y, 0), P(x, Y, 0));
          quad(col[2], P(X, y, z), P(X, y + 1, z), P(X, y + 1, 0), P(X, y, 0));
          quad(col[0], P(x, y, z), P(x + 1, y, z), P(x + 1, y + 1, z), P(x, y + 1, z));
        }
        if (city) { const [a, b] = place(CITY[city]), top = P(a, b, 24), foot = P(a, b, 0); ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(...foot); ctx.lineTo(...top); ctx.stroke(); font(500); ctx.fillStyle = INK; ctx.textBaseline = "bottom"; const w = ctx.measureText(CITY[city][0]).width / 2; ctx.textAlign = "center"; ctx.fillText(CITY[city][0], clamp(top[0], w + 4, cw - w - 4), top[1] - 4); }
        if (hit >= 0) { const q = cells[hit]; let name = "This area", d = 4; for (const k in CITY) { const [a, b] = place(CITY[k]), e = Math.hypot(a - q[0] - 0.5, b - q[1] - 0.5); if (e < d) { d = e; name = `Near ${CITY[k][0]}`; } } tell(name, [q]); } else rest();
        return t < 700 + D * 8 || turn !== turnTo;
      },
    };
  })();

  // ---- one loop, asleep when nothing moves
  const scenes = { wine: Wine, cancer: Cancer, house: House };
  function tick(now) { raf = 0; const dt = Math.min(50, now - last || 16); last = now; ctx.clearRect(0, 0, ...size); if (scenes[scene].draw(now, dt)) wake(); }
  function wake() { if (!raf && shown && size[0]) raf = requestAnimationFrame(tick); }
  const about = { wine: "Map of 178 wines, grouped by type.", cancer: "114 test samples in order of the model’s score, with a line that decides which are called cancer.", house: "3D map of California. Taller columns are higher house prices." };
  function show(next) {
    scene = next; mouse = null; canvas.dataset.scene = next; canvas.setAttribute("aria-label", about[next]);
    all("[data-practice]").forEach((p) => { p.hidden = p.dataset.practice !== next; });
    scenes[next].enter(); wake();
  }

  // ---- input
  all('input[name="practice"]').forEach((p) => p.addEventListener("change", () => show(p.value)));
  all('input[name="wine"]').forEach((p) => p.addEventListener("change", () => { mouse = null; Wine.pick(p.value); wake(); }));
  all('input[name="house"]').forEach((p) => p.addEventListener("change", () => { mouse = null; House.pick(+p.value); wake(); }));
  all("[data-city]").forEach((b) => b.addEventListener("click", () => { mouse = null; House.find(b.dataset.city); }));
  const point = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  let grab = null;
  canvas.addEventListener("pointerdown", (e) => { grab = e.clientX; canvas.setPointerCapture(e.pointerId); mouse = point(e); if (scene === "cancer") Cancer.set(Math.round((mouse[0] / size[0]) * 100)); wake(); });
  canvas.addEventListener("pointermove", (e) => {
    mouse = point(e);
    if (grab !== null && scene === "cancer") Cancer.set(Math.round((mouse[0] / size[0]) * 100));
    if (grab !== null && scene === "house") { House.drag(grab - e.clientX); grab = e.clientX; mouse = null; }
    wake();
  });
  for (const t of ["pointerup", "pointercancel"]) canvas.addEventListener(t, () => { grab = null; });
  // A tapped answer stays; a mouse that leaves takes its answer with it.
  canvas.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") { mouse = null; wake(); } });

  new ResizeObserver(() => {
    const r = canvas.getBoundingClientRect(), q = Math.min(2, devicePixelRatio || 1);
    if (!r.width) return;
    canvas.width = Math.round(r.width * q); canvas.height = Math.round(r.height * q); size = [r.width, r.height];
    ctx.setTransform(q, 0, 0, q, 0, 0); wake();
  }).observe(canvas);
  new IntersectionObserver((es, io) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); shown = true; scenes[scene].enter(); wake(); } }, { threshold: 0.3 }).observe(canvas);
  for (const [n, v] of [["practice", "wine"], ["wine", "lda"], ["house", "2"]]) document.querySelector(`input[name="${n}"][value="${v}"]`).checked = true;
  $("cancer-cut").value = 50;
  canvas.hidden = false; all(".practice [data-js]").forEach((e) => { e.hidden = false; });
  show("wine");
})();
