/**
 * Probe: an ultrasonic probe on a cut-open block. The pointer slides the probe
 * along the top; its wavefronts spread down the cut face. A crack in the beam
 * takes the bright stroke and stops the sound, leaving a shadow below it. With
 * no crack in the beam, the bright is on the probe. The slider is the beam's
 * half angle, in degrees.
 */
const {
  Cam, clamp, facing, fit, open, prism, proj, rad, rings, spring, stepS,
  mk, pointer, put, register, disposer, solid,
} = HL;

const L = 168, D = 44, H = 56, REST = 97, REACH = [20, 148];
const CRACK = [[106, 40], [111, 34], [109, 28], [116, 20], [115, 13]];
const RADII = [9, 16, 23, 30, 37, 44, 51];

/** Whether the segment a-b crosses the segment c-d, on the cut face. */
function crosses(a, b, c, d) {
  const side = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  return side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
}

/** Whether the crack stops the sound on its way from the probe at x to the point q. */
const blocked = (x, q) => CRACK.some((c, i) => i > 0 && crosses([x, H], q, CRACK[i - 1], c));

/** The part of one wavefront that is inside the block and not in the crack's shadow, as runs of points. */
function front1(x, r, half) {
  const runs = [];
  let cur = null;
  for (let a = -half; a <= half + 0.01; a += half / 28) {
    const q = [x + r * Math.sin(rad(a)), H - r * Math.cos(rad(a))];
    if (q[0] < 5 || q[0] > L - 5 || q[1] < 4 || blocked(x, q)) { cur = null; continue; }
    if (!cur) runs.push((cur = []));
    cur.push(q);
  }
  return runs.filter((run) => run.length > 1);
}

/** Whether any of the crack is inside the beam of a probe at x. */
const hears = (x, half) => CRACK.some(([cx, cz]) => Math.abs(cx - x) < (H - cz) * Math.tan(rad(half)));

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  const C = Cam(45, 0.5, 1.8);
  fit(C, [[0, 0, H], [L, 0, 0], [0, D, 0], [L, D, 0], [REACH[0], 26, H + 30], [REACH[1], 26, H + 30]], 200, 164);
  const P = proj(C), front = facing(C);
  let half = value, over = false, drawn = NaN;

  const g = mk("g", {}, svg);
  const [ring, inner] = rings(0, 0, L, D, 5, 2);
  put(solid(g), prism(P, front, ring, inner, 0, H));

  // On the cut face, which is the block's near side: the wavefronts, then the crack over them.
  const face = (q) => P(q[0], D, q[1]);
  const waves = RADII.map((_, i) => mk("path", { class: i < 3 ? "nf" : "nf lo" }, g));
  const crack = mk("path", { d: open(CRACK.map(face)), class: "nf" }, g);
  const twin = mk("path", { d: open(CRACK.map(([x, z], i) => face([x + (i === 0 || i === CRACK.length - 1 ? 0 : 1.8), z]))), class: "nf" }, g);

  // The probe: a wide shoe, a narrower grip, and the collar its cable leaves by.
  const parts = [[16, 11, 41, 0, 10, 4], [9, 17, 35, 10, 25, 4], [3.4, 22.6, 29.4, 25, 30, 2.4]].map((p) => ({ p, el: solid(g) }));

  const sp = spring(REST, { eps: 0.03 });
  function draw() {
    const x = sp.x;
    if (x === drawn) return;
    drawn = x;
    for (const { p: [w, y0, y1, z0, z1, r], el } of parts) {
      const [a, b] = rings(x - w, y0, x + w, y1, r, 1.4);
      put(el, prism(P, front, a, b, H + z0, H + z1));
    }
    waves.forEach((el, i) => el.setAttribute("d", front1(x, RADII[i], half).map((run) => open(run.map(face))).join("")));
  }

  const B = register(stage, (dt) => { const m = stepS(sp, dt); draw(); return m; });
  bag.add(B.unregister);

  function answer() {
    const hit = hears(sp.t, half);
    for (const el of [crack, twin]) el.classList.toggle("hi", hit);
    parts[0].el.sil.classList.toggle("hi", !hit);
    read.textContent = over ? (hit ? "echo" : "clear") : "rest";
    B.wake();
  }

  // The near top edge never moves, so the pointer's x on it says where the probe goes.
  const e0 = P(0, D, H)[0], e1 = P(L, D, H)[0];
  bag.add(pointer(stage, {
    move: (p) => { over = true; sp.t = clamp(((p[0] - e0) / (e1 - e0)) * L, REACH[0], REACH[1]); answer(); },
    leave: () => { over = false; sp.t = REST; answer(); },
  }));
  bag.add(() => svg.replaceChildren());
  answer();

  return {
    set: (v) => { half = v; drawn = NaN; answer(); },
    destroy: bag.dispose,
  };
}

hairline({
  name: "probe",
  means: "An ultrasonic probe slides along a cut-open block, and a hidden crack lights up when the sound reaches it.",
  rules: [1, 3, 4, 10],
  range: [18, 32, 44],
  tour: [[110, 150], [215, 190], [270, 210], null],
  mount,
});
