/**
 * Twin: one scene as two pictures, colour above and infrared below. The three
 * things in it stand in the same places on both. The one nearest the pointer
 * is framed on both plates at once, with guides joining the two frames. The
 * slider is the gap between the plates.
 */
const {
  Cam, facing, fit, poly, prism, proj, ringAt, rings, rrect, circ, seg,
  tween, tset, tval, tdone, mk, pointer, put, register, disposer, solid,
} = HL;

const W = 118, D = 88, T = 4, PAD = 6;
const THINGS = [
  { x: 28, y: 26, w: 26, d: 16, h: 10 },
  { x: 86, y: 34, w: 12, d: 12, h: 20 },
  { x: 58, y: 66, w: 18, d: 18, h: 7, round: true },
];
const NAMES = ["left", "tall", "round"], REST = 1;

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  const C = Cam(45, 0.5, 1.5);
  fit(C, [[0, 0, 0], [W, 0, 0], [0, D, 0], [W, D, 0], [0, 0, 94], [W, 0, 94], [0, D, 94]], 200, 162);
  const P = proj(C), front = facing(C);
  let gap = value, act = -1;

  const g = mk("g", {}, svg), plates = [];
  for (const top of [false, true]) {
    if (top) plates.guides = [0, 1, 2, 3].map(() => mk("path", { class: "dash nf" }, g));
    const plate = solid(g), box = mk("path", { class: "nf hi" }, g);
    const things = THINGS.map((o) => ({ o, el: solid(g) }));
    plates.push({ plate, box, things });
  }

  function draw(cx, cy, w, d) {
    const frame = rrect(cx - w / 2 - PAD, cy - d / 2 - PAD, cx + w / 2 + PAD, cy + d / 2 + PAD, 4, 5);
    plates.forEach(({ plate, box, things }, i) => {
      const z = i * gap;
      const [ring, inner] = rings(0, 0, W, D, 9, 2);
      put(plate, prism(P, front, ring, inner, z, z + T));
      box.setAttribute("d", poly(ringAt(P, frame, z + T)));
      for (const { o, el } of things) {
        const at = (r) => circ(r, 28).map((q) => ({ ...q, u: q.u + o.x, v: q.v + o.y }));
        const [a, b] = o.round ? [at(o.w / 2), at(o.w / 2 - 1.4)] : rings(o.x - o.w / 2, o.y - o.d / 2, o.x + o.w / 2, o.y + o.d / 2, 3, 1.2);
        put(el, prism(P, front, a, b, z + T, z + T + o.h));
      }
    });
    const x = w / 2 + PAD - 1, y = d / 2 + PAD - 1;
    [[-x, -y], [x, -y], [-x, y], [x, y]].forEach(([u, v], i) => plates.guides[i].setAttribute("d", seg(P(cx + u, cy + v, T), P(cx + u, cy + v, gap))));
  }

  const o = THINGS[REST], at = [o.x, o.y, o.w, o.d].map((v) => tween(v));
  let dirty = true;
  const B = register(stage, (_dt, now) => {
    const moving = at.some((t) => !tdone(t, now));
    if (moving || dirty) draw(...at.map((t) => tval(t, now)));
    dirty = moving;
    return moving;
  });
  bag.add(B.unregister);

  function pick(i) {
    if (i === act) return;
    act = i;
    const t = THINGS[i < 0 ? REST : i], now = performance.now();
    [t.x, t.y, t.w, t.d].forEach((v, k) => tset(at[k], v, now, 0));
    read.textContent = i < 0 ? "rest" : NAMES[i];
    dirty = true;
    B.wake();
  }

  // Nearest thing on either plate, by where it stands: neither plate ever moves.
  bag.add(pointer(stage, {
    move: ([px, py]) => {
      let best = 0, far = Infinity;
      THINGS.forEach((t, i) => [0, gap].forEach((z) => {
        const [x, y] = P(t.x, t.y, z + T + t.h / 2), d = Math.hypot(px - x, py - y);
        if (d < far) { far = d; best = i; }
      }));
      pick(best);
    },
    leave: () => pick(-1),
  }));
  bag.add(() => svg.replaceChildren());

  return { set: (v) => { gap = v; dirty = true; B.wake(); }, destroy: bag.dispose };
}

hairline({
  name: "twin",
  means: "One scene as a colour and an infrared picture: the thing you point at is framed in both.",
  rules: [1, 4, 6, 8],
  range: [64, 78, 90],
  tour: [[150, 90], [205, 130], [245, 95], null],
  mount,
});
