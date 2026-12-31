// The results landscape: one real scan of network output, 60 x 70 cells, drawn as columns on a canvas.
// Height is the network's signal. The cutoff slider decides which columns count as crack.
(() => {
  const W = 60, D = 70, N = W * D, UNIT = 10000, RISE = 8.5;
  const $ = (id) => document.getElementById(id);
  const canvas = $("relief"), ctx = canvas.getContext("2d"), slider = $("cutoff"), reset = $("cutoff-reset");
  const picks = [...document.querySelectorAll('input[name="scan"]')];
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const fmt = new Intl.NumberFormat("en", { useGrouping: false });

  // ---- data
  const decode = (s) => {
    const raw = atob(s), out = new Float32Array(N);
    for (let i = 0; i < N; i++) out[i] = (raw.charCodeAt(2 * i) + 256 * raw.charCodeAt(2 * i + 1)) / UNIT;
    return out;
  };
  // A mark on a hit cell counts as found, a mark anywhere else is a false pixel.
  const scan = {}, zone = {};
  for (const k in SCANS) { scan[k] = decode(SCANS[k].z); zone[k] = new Uint8Array(N); for (const c of SCANS[k].hit) zone[k][c] = 1; }
  const points = (k) => k[0] === "p";

  // ---- colours, from the stylesheet's tokens
  const css = getComputedStyle(canvas), dot = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  const rgb = (name) => { dot.fillStyle = css.getPropertyValue(name).trim(); dot.fillRect(0, 0, 1, 1); return [...dot.getImageData(0, 0, 1, 1).data].slice(0, 3); };
  const mix = (a, b, t) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join()})`;
  const ink = rgb("--color-ink"), low = rgb("--color-dim-on-ink"), line = rgb("--color-line-on-ink"), paper = rgb("--color-paper"), pink = rgb("--color-accent-on-ink");
  const STEPS = 24, faces = (from, to) => Array.from({ length: STEPS + 1 }, (_, i) => { const t = i / STEPS; return [0, 0.35, 0.6].map((s) => mix(from.map((v, k) => v + (to[k] - v) * t), ink, s)); });
  const ground = faces(ink.map((v, i) => v + (low[i] - v) * 0.45), line), hit = [0, 0.3, 0.55].map((s) => mix(pink, ink, s)), stray = [0, 0.3, 0.55].map((s) => mix(paper, ink, s));
  const frame = mix(paper, ink, 0.25);

  // ---- state
  let key = "crack", from = new Float32Array(N), to = scan[key], h = new Float32Array(N), start = -1, shown = false;
  let turn = -0.62, turnTo = turn, cut = 1, cutTo = 1, raf = 0, last = 0, size = [0, 0];
  const factor = () => 2 ** ((slider.value - 50) / 50);
  const TIME = 700, SPREAD = 500, ease = (t) => 1 - (1 - t) ** 4;

  function draw() {
    const [cw, ch] = size, s = Math.min(cw / 92, ch / 68), K = 0.52, c = Math.cos(turn), n = Math.sin(turn);
    const ox = cw / 2, oy = ch * 0.63;
    const X = (x, y) => ox + ((x - W / 2) * c - (y - D / 2) * n) * s;
    const Y = (x, y, z) => oy + (((x - W / 2) * n + (y - D / 2) * c) * K - z * 0.86) * s;
    ctx.clearRect(0, 0, cw, ch);
    const quad = (color, p) => { ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(p[2], p[3]); ctx.lineTo(p[4], p[5]); ctx.lineTo(p[6], p[7]); ctx.closePath(); ctx.fill(); };
    const rim = [[0, 0], [W, 0], [W, D], [0, D]], z = cut * RISE;
    const depth = (p) => (p[0] - W / 2) * n + (p[1] - D / 2) * c;
    const edges = rim.map((p, i) => [p, rim[(i + 1) % 4]]).sort((a, b) => depth(a[0]) + depth(a[1]) - depth(b[0]) - depth(b[1]));
    // The cutoff, as a frame round the block: far edges first, near edges last, so the columns stand inside it.
    const rail = ([a, b]) => { ctx.strokeStyle = frame; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(X(...a), Y(...a, z)); ctx.lineTo(X(...b), Y(...b, z)); ctx.moveTo(X(...a), Y(...a, z)); ctx.lineTo(X(...a), Y(...a, 0)); ctx.moveTo(X(...b), Y(...b, z)); ctx.lineTo(X(...b), Y(...b, 0)); ctx.stroke(); };
    rail(edges[0]); rail(edges[1]);
    const BASE = -2.5;
    for (const [a, b] of edges.slice(2)) quad(ground[2][1], [X(...a), Y(...a, 0), X(...b), Y(...b, 0), X(...b), Y(...b, BASE), X(...a), Y(...a, BASE)]);
    const zoneNow = zone[key];
    const xs = n >= 0 ? 1 : -1, ys = c >= 0 ? 1 : -1;
    for (let i = 0; i < W; i++) {
      const x = xs > 0 ? i : W - 1 - i, fx = xs > 0 ? x + 1 : x;
      for (let j = 0; j < D; j++) {
        const y = ys > 0 ? j : D - 1 - j, k = x * D + y, v = h[k], top = v * RISE, fy = ys > 0 ? y + 1 : y;
        const col = v >= cut ? (zoneNow[k] ? hit : stray) : ground[Math.min(STEPS, Math.round((v / cut) * STEPS))];
        if (top > 0.25) {
          quad(col[1], [X(x, fy), Y(x, fy, top), X(x + 1, fy), Y(x + 1, fy, top), X(x + 1, fy), Y(x + 1, fy, 0), X(x, fy), Y(x, fy, 0)]);
          quad(col[2], [X(fx, y), Y(fx, y, top), X(fx, y + 1), Y(fx, y + 1, top), X(fx, y + 1), Y(fx, y + 1, 0), X(fx, y), Y(fx, y, 0)]);
        }
        quad(col[0], [X(x, y), Y(x, y, top), X(x + 1, y), Y(x + 1, y, top), X(x + 1, y + 1), Y(x + 1, y + 1, top), X(x, y + 1), Y(x, y + 1, top)]);
      }
    }
    rail(edges[2]); rail(edges[3]);
  }

  function tick(now) {
    raf = 0;
    const dt = Math.min(50, now - last || 16); last = now;
    let busy = false;
    if (start >= 0) {
      const t = now - start;
      for (let x = 0; x < W; x++) for (let y = 0; y < D; y++) {
        const k = x * D + y, wait = (Math.hypot(x - W / 2, y - D / 2) / 46) * SPREAD;
        h[k] = from[k] + (to[k] - from[k]) * ease(clamp((t - wait) / TIME, 0, 1));
      }
      if (t < TIME + SPREAD) busy = true; else { start = -1; h.set(to); }
    }
    const pull = calm.matches ? 1 : 1 - Math.exp(-dt / 90);
    if (Math.abs(turnTo - turn) > 0.001) { turn += (turnTo - turn) * pull; busy = true; } else turn = turnTo;
    if (Math.abs(cutTo - cut) > 0.001) { cut += (cutTo - cut) * pull; busy = true; } else cut = cutTo;
    draw();
    if (busy) wake();
  }
  function wake() { if (!raf && shown) raf = requestAnimationFrame(tick); }

  function count() {
    cutTo = factor();
    const v = scan[key], m = zone[key], i = +slider.value, pt = points(key);
    let hits = 0, wrong = 0;
    for (let k = 0; k < N; k++) if (v[k] >= cutTo) { if (m[k]) hits++; else wrong++; }
    $("scan-state").textContent = `${pt ? `${hits} of ${SCANS[key].hit.length} flaws found` : hits ? "Crack found" : "Crack missed"}, ${fmt.format(wrong)} false ${wrong === 1 ? "pixel" : "pixels"}`;
    $("all-missed").textContent = fmt.format(SCANS[key].missed[i]);
    $("all-false").textContent = fmt.format(SCANS[key].false[i]);
    $("of-missed").textContent = pt ? "of 291 flaws missed" : "of 576 cracks missed";
    $("of-false").textContent = pt ? "false pixels on all 128 maps" : "false pixels on all 768 scans";
    reset.disabled = i === 50;
    slider.setAttribute("aria-valuetext", `${Math.round(cutTo * 100)} percent of my setting`);
    wake();
  }
  function show(next) {
    key = next; from = h.slice(); to = scan[key];
    if (calm.matches) { h.set(to); start = -1; } else start = performance.now();
    count();
  }

  // ---- input
  picks.forEach((p) => p.addEventListener("change", () => { slider.value = 50; show(p.value); }));
  slider.addEventListener("input", count);
  reset.addEventListener("click", () => { slider.value = 50; count(); slider.focus(); });
  let grab = null;
  canvas.addEventListener("pointerdown", (e) => { grab = [e.clientX, turnTo]; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener("pointermove", (e) => { if (grab) { turnTo = grab[1] - (e.clientX - grab[0]) * 0.007; wake(); } });
  for (const t of ["pointerup", "pointercancel"]) canvas.addEventListener(t, () => { grab = null; });

  new ResizeObserver(() => {
    const r = canvas.getBoundingClientRect(), q = Math.min(2, devicePixelRatio || 1);
    if (!r.width) return;
    canvas.width = Math.round(r.width * q); canvas.height = Math.round(r.height * q); size = [r.width, r.height];
    ctx.setTransform(q, 0, 0, q, 0, 0); ctx.lineJoin = "round";
    draw();
  }).observe(canvas);
  // The scan rises out of the flat block the first time it comes into view.
  new IntersectionObserver((es, io) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); shown = true; show(key); } }, { threshold: 0.35 }).observe(canvas);
  picks.find((p) => p.value === key).checked = true; slider.value = 50;
  $("relief-ui").hidden = false; canvas.hidden = false;
  count();
})();
