/**
 * Notebooks: a loose stack of five, each with a coil down one side and two
 * cells on its page. The one under the pointer slides out and those above it
 * lift to show its page. The slider is how far it slides.
 */
const {
  Cam, facing, fit, lerp, poly, prism, proj, ringAt, rings, rrect,
  tween, tset, tval, tdone, mk, place, pointer, put, register, disposer, solid,
} = HL;

const N = 5, W = 104, D = 74, TH = 9, GAP = 5, LIFT = 26, STAG = 40;
const SHIFT = [[0, 0], [5, -3], [-3, 2], [4, 3], [-2, -4]], HOLES = 9;

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  const C = Cam(45, 0.5, 1.5), topZ = N * (TH + GAP);
  fit(C, [[-4, -4, 0], [W + 40, -4, 0], [W + 40, D + 4, 0], [-4, D + 4, 0], [-4, -4, topZ + LIFT]], 200, 162);
  const P = proj(C), front = facing(C);
  let out = value, act = -1;

  const g = mk("g", {}, svg);
  const books = SHIFT.map(([x, y], i) => ({
    x, y, z: i * (TH + GAP), el: solid(g),
    cells: [0, 1].map(() => mk("path", { class: "nf lo" }, g)),
    coil: Array.from({ length: HOLES }, () => mk("circle", { r: 1.3, class: "dot m" }, g)),
    slide: tween(i === N - 1 ? 8 : 0), up: tween(0), key: "",
  }));

  function draw(b, slide, up) {
    const key = slide.toFixed(2) + "," + up.toFixed(2);
    if (key === b.key) return;
    b.key = key;
    const x = b.x + slide, y = b.y, z = b.z + up, top = z + TH;
    const [ring, inner] = rings(x, y, x + W, y + D, 5, 1.6);
    put(b.el, prism(P, front, ring, inner, z, top));
    // The coil runs along the far short side; the cells fill the page beside it.
    b.coil.forEach((el, k) => place(el, P(x + 7, y + lerp(8, D - 8, k / (HOLES - 1)), top)));
    b.cells[0].setAttribute("d", poly(ringAt(P, rrect(x + 17, y + 10, x + W - 10, y + 28, 3, 5), top)));
    b.cells[1].setAttribute("d", poly(ringAt(P, rrect(x + 17, y + 35, x + W - 10, y + D - 10, 3, 5), top)));
  }

  const B = register(stage, (_dt, now) => {
    let moving = false;
    for (const b of books) {
      draw(b, tval(b.slide, now), tval(b.up, now));
      if (!tdone(b.slide, now) || !tdone(b.up, now)) moving = true;
    }
    return moving;
  });
  bag.add(B.unregister);

  function pick(i) {
    const now = performance.now(), from = i < 0 ? Math.max(act, 0) : i, lit = i < 0 ? N - 1 : i;
    act = i;
    books.forEach((b, k) => {
      const wait = Math.abs(k - from) * STAG;
      tset(b.slide, i < 0 ? (k === N - 1 ? 8 : 0) : k === i ? out : 0, now, wait);
      tset(b.up, i >= 0 && k > i ? LIFT : 0, now, wait);
      b.el.sil.classList.toggle("hi", k === lit);
    });
    read.textContent = i < 0 ? "rest" : "book " + (N - i);
    B.wake();
  }

  // Bands along the resting near edges, which never move: the pointer's height over the stack's near corner.
  const zAt = ([x, y]) => {
    const u = P(1, 0, 0), v = P(0, 1, 0), o = P(0, 0, 0), up = P(0, 0, 1);
    const near = P(W, D, 0), side = x > near[0] ? (x - near[0]) / (o[0] - v[0]) : (near[0] - x) / (u[0] - o[0]);
    const edge = near[1] - side * (u[1] - o[1]);
    return (edge - y) / (o[1] - up[1]);
  };
  bag.add(pointer(stage, {
    move: (p) => { const i = Math.min(N - 1, Math.max(0, Math.floor(zAt(p) / (TH + GAP)))); if (i !== act) pick(i); },
    leave: () => pick(-1),
  }));
  bag.add(() => svg.replaceChildren());
  pick(-1);

  return { set: (v) => { out = v; if (act >= 0) pick(act); }, destroy: bag.dispose };
}

hairline({
  name: "notebooks",
  means: "A stack of five notebooks: the one you point at slides out, and those above it lift to show its page.",
  rules: [1, 2, 6, 8],
  range: [18, 34, 40],
  tour: [[185, 245], [185, 215], [185, 190], null],
  mount,
});
