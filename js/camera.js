/**
 * Camera: a camera on a mast looks down on five different things. The one
 * nearest the pointer is found: dashed sight lines run from the lens to a
 * frame drawn round it. The slider is the room the frame leaves.
 */
const {
  Cam, circ, facing, fit, hull, open, poly, prism, proj, ringAt, rings, rrect, run, seg,
  tween, tset, tval, tdone, mk, pointer, put, register, disposer, solid,
} = HL;

const W = 150, D = 120, T = 5, REST = 2, EYE = [34, 26, 104];
/** From left to right across the screen: x and y are middles, w and d the footprint, h the height. */
const THINGS = [
  { name: "drum", x: 34, y: 98, w: 26, d: 26, h: 20 },
  { name: "book", x: 72, y: 92, w: 34, d: 24, h: 6 },
  { name: "house", x: 82, y: 50, w: 30, d: 26, h: 20 },
  { name: "ball", x: 124, y: 86, w: 22, d: 22, h: 22 },
  { name: "tower", x: 126, y: 30, w: 18, d: 18, h: 46 },
];

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  const C = Cam(45, 0.5, 1.42);
  fit(C, [[0, 0, 0], [W, 0, 0], [0, D, 0], [W, D, 0], [0, 0, EYE[2] + 20], [20, 12, EYE[2] + 20]], 200, 164);
  const P = proj(C), front = facing(C);
  let room = value, act = -1;

  const g = mk("g", {}, svg);
  const box = (x, y, w, d, z0, z1, r = 3) => put(solid(g), prism(P, front, ...rings(x - w / 2, y - d / 2, x + w / 2, y + d / 2, r, 1.4), z0, z1));
  const [floor, crease] = rings(0, 0, W, D, 9, 2);
  put(solid(g), prism(P, front, floor, crease, 0, T));

  // The mast and camera stand at the far corner, behind everything they look at.
  box(14, 12, 18, 18, T, T + 4);
  box(14, 12, 6, 6, T + 4, EYE[2] + 2, 2);
  const lens = (r) => circ(r, 36).map((q) => ({ ...q, u: q.u + EYE[0], v: q.v + EYE[1] }));
  const rays = [0, 1, 2, 3].map(() => mk("path", { class: "dash nf" }, g));
  const frame = mk("path", { class: "nf hi" }, g);
  put(solid(g), prism(P, front, lens(8), lens(6.6), EYE[2] - 8, EYE[2]));
  box(26, 20, 44, 24, EYE[2], EYE[2] + 18, 4);

  // The things, back to front.
  const outline = {};
  for (const o of [...THINGS].sort((a, b) => a.x + a.y - b.x - b.y)) {
    const { x, y, w, d, h } = o, ring = (r) => circ(r, 40).map((q) => ({ ...q, u: q.u + x, v: q.v + y }));
    let s = solid(g);
    if (o.name === "ball") {
      const [cx, cy] = P(x, y, T + h / 2), r = (h / 2) * 1.42;
      s.sil.setAttribute("d", poly(Array.from({ length: 48 }, (_, i) => [cx + r * Math.cos((i * Math.PI) / 24), cy + r * Math.sin((i * Math.PI) / 24)])));
      s.cr.setAttribute("d", open(Array.from({ length: 25 }, (_, i) => [cx + r * Math.cos((i * Math.PI) / 24), cy + r * 0.42 * Math.sin((i * Math.PI) / 24)])));
    } else if (o.name === "drum") {
      put(s, prism(P, front, ring(w / 2), ring(w / 2 - 1.6), T, T + h));
    } else if (o.name === "house") {
      // Walls and a ridged roof in one outline: the ridge runs along x.
      const base = rrect(x - w / 2, y - d / 2, x + w / 2, y + d / 2, 2, 4), a = P(x - w / 2 + 2, y, T + h + 13), b = P(x + w / 2 - 2, y, T + h + 13);
      s.sil.setAttribute("d", poly(hull([...ringAt(P, base, T), ...ringAt(P, base, T + h), a, b])));
      const eave = ringAt(P, run(rrect(x - w / 2 + 1.5, y - d / 2 + 1.5, x + w / 2 - 1.5, y + d / 2 - 1.5, 2, 4), front), T + h);
      s.cr.setAttribute("d", open(eave) + seg(b, P(x + w / 2 - 1.5, y + d / 2 - 1.5, T + h)));
    } else {
      put(s, prism(P, front, ...rings(x - w / 2, y - d / 2, x + w / 2, y + d / 2, 3, 1.4), T, T + h));
    }
    outline[o.name] = s;
  }

  const r = THINGS[REST], at = [r.x, r.y, r.w, r.d].map((v) => tween(v));
  let dirty = true;
  function draw([cx, cy, w, d]) {
    const x = w / 2 + room, y = d / 2 + room;
    frame.setAttribute("d", poly(ringAt(P, rrect(cx - x, cy - y, cx + x, cy + y, 4, 5), T)));
    [[-x, -y], [x, -y], [-x, y], [x, y]].forEach(([u, v], i) => rays[i].setAttribute("d", seg(P(EYE[0], EYE[1], EYE[2] - 8), P(cx + u * 0.94, cy + v * 0.94, T))));
  }
  const B = register(stage, (_dt, now) => {
    const moving = at.some((t) => !tdone(t, now));
    if (moving || dirty) draw(at.map((t) => tval(t, now)));
    dirty = moving;
    return moving;
  });
  bag.add(B.unregister);

  function pick(i) {
    if (i === act) return;
    act = i;
    const t = THINGS[i < 0 ? REST : i], now = performance.now();
    [t.x, t.y, t.w, t.d].forEach((v, k) => tset(at[k], v, now, 0));
    for (const o of THINGS) outline[o.name].sil.classList.toggle("hi", o === t);
    read.textContent = i < 0 ? "rest" : t.name;
    dirty = true;
    B.wake();
  }
  outline[r.name].sil.classList.add("hi");
  read.textContent = "rest";

  // Nothing pointed at ever moves, so the nearest middle on the screen is the thing meant.
  const mids = THINGS.map((o) => P(o.x, o.y, T + o.h / 2));
  bag.add(pointer(stage, {
    move: ([x, y]) => pick(mids.reduce((b, m, i) => (Math.hypot(m[0] - x, m[1] - y) < Math.hypot(mids[b][0] - x, mids[b][1] - y) ? i : b), 0)),
    leave: () => pick(-1),
  }));
  bag.add(() => svg.replaceChildren());

  return { set: (v) => { room = v; dirty = true; B.wake(); }, destroy: bag.dispose };
}

hairline({
  name: "camera",
  means: "A camera looks down on five different things and frames the one you point at.",
  rules: [1, 4, 6, 8],
  range: [3, 6, 9],
  tour: [[125, 215], [205, 255], [290, 150], null],
  mount,
});
