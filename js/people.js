/**
 * People: nine pawns, one of them bright. The slider is what they are doing,
 * in eight formations, from listening in an arc to standing as a tree. Point
 * at anyone and they hop hello, and the hop passes from neighbour to neighbour.
 */
const {
  Cam, circ, facing, fit, prism, proj, rings, spring, stepS, tween, tset, tval, tdone,
  mk, place, pointer, put, register, disposer, solid,
} = HL;

const N = 9, SIZE = 150, HOP = 15, STEP = 5, TAU = Math.PI * 2;
/** Turns screen-like coordinates, right and up from the middle, into places on the floor. */
const at = (right, up) => [SIZE / 2 + (right - up) / Math.SQRT2, SIZE / 2 + (-right - up) / Math.SQRT2];
const ringOf = (n, r, a0, a1) => Array.from({ length: n }, (_, i) => { const a = a0 + ((a1 - a0) * i) / (n - 1); return at(r * Math.cos(a), r * Math.sin(a)); });

/** Where everyone stands. The first place in each is the bright one's. */
const POSES = [
  // listening: one in front of eight, who stand round in an arc
  [at(0, -44), ...ringOf(8, 58, -0.1 * Math.PI, 1.1 * Math.PI)],
  // close by: one in the middle, the others gathered round
  [at(0, 0), ...ringOf(9, 34, 0, TAU).slice(0, 8)],
  // a team: one ring, nobody in the middle
  ringOf(N + 1, 52, -TAU / 4, (TAU * 3) / 4).slice(0, N),
  // a way round: one line that winds past what is in front of it
  Array.from({ length: N }, (_, i) => at(68 - i * 17, 30 * Math.sin((i / (N - 1)) * TAU))),
  // explaining: one in front of two rows
  [at(0, -52), ...[6, 42].flatMap((up) => [-54, -18, 18, 54].map((right) => at(right, up)))],
  // between two groups
  [at(0, 0), ...[-1, 1].flatMap((s) => [at(s * 36, 0), at(s * 76, 0), at(s * 56, 21), at(s * 56, -21)])],
  // three places, three people in each
  [[-50, -26], [50, -26], [0, 48]].flatMap(([x, y]) => [at(x, y - 13), at(x - 17, y + 9), at(x + 17, y + 9)]),
  // a tree: the bright one is its trunk
  [at(0, -70), at(-57, -28), at(-19, -28), at(19, -28), at(57, -28), at(-31, 16), at(0, 16), at(31, 16), at(0, 62)],
];

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  const C = Cam(45, 0.5, 1.5);
  fit(C, [[0, 0, -5], [SIZE, 0, -5], [0, SIZE, -5], [SIZE, SIZE, -5], [0, 0, 26]], 200, 164);
  const P = proj(C), front = facing(C);
  let pose = Math.round(value), over = -1;

  const g = mk("g", {}, svg);
  put(solid(g), prism(P, front, ...rings(0, 0, SIZE, SIZE, 22, 2.4), -5, 0));

  const pawns = POSES[pose].map(([x, y], i) => {
    const el = mk("g", {}, g);
    const p = { x: spring(x, { k: 46, c: 13 }), y: spring(y, { k: 46, c: 13 }), hop: tween(0), hops: 0, el, foot: solid(el), body: solid(el), head: mk("ellipse", { rx: 7.2, ry: 7.2, class: i ? "sil" : "dot" }, el), key: "" };
    if (!i) for (const s of [p.foot, p.body]) s.sil.classList.add("hi");
    return p;
  });

  function draw(p, z) {
    const key = [p.x.x, p.y.x, z].map((v) => v.toFixed(2)).join();
    if (key === p.key) return false;
    p.key = key;
    const ring = (r) => circ(r, 28).map((q) => ({ ...q, u: q.u + p.x.x, v: q.v + p.y.x }));
    put(p.foot, prism(P, front, ring(7), ring(5.8), z, z + 3));
    put(p.body, prism(P, front, ring(3.6), ring(2.8), z + 3, z + 13));
    place(p.head, P(p.x.x, p.y.x, z + 18));
    return true;
  }

  const B = register(stage, (dt, now) => {
    let moving = false, moved = false;
    for (const p of pawns) {
      if (stepS(p.x, dt)) moving = true;
      if (stepS(p.y, dt)) moving = true;
      if (!tdone(p.hop, now)) moving = true;
      if (draw(p, HOP * Math.abs(Math.sin(Math.PI * tval(p.hop, now))))) moved = true;
    }
    // Whoever stands nearer is painted later.
    if (moved) [...pawns].sort((a, b) => a.x.x + a.y.x - b.x.x - b.y.x).forEach((p, i, all) => { if (i && all[i - 1].el.nextSibling !== p.el) all[i - 1].el.after(p.el); });
    return moving;
  });
  bag.add(B.unregister);

  /** Everyone hops once, from pawn `from` outwards. */
  function greet(from) {
    const now = performance.now(), places = POSES[pose];
    pawns.forEach((p, i) => tset(p.hop, ++p.hops, now, Math.hypot(places[i][0] - places[from][0], places[i][1] - places[from][1]) * STEP));
    B.wake();
  }

  bag.add(pointer(stage, {
    // The places people are walking to, not where they are now, so nobody slips away from the pointer.
    move: ([x, y]) => {
      let best = -1, far = 30;
      POSES[pose].forEach(([u, v], i) => { const [a, b] = P(u, v, 9), d = Math.hypot(a - x, b - y); if (d < far) { far = d; best = i; } });
      if (best === over) return;
      over = best;
      read.textContent = best < 0 ? "rest" : "hello";
      if (best >= 0) greet(best);
    },
    leave: () => { over = -1; read.textContent = "rest"; },
  }));
  bag.add(() => svg.replaceChildren());
  read.textContent = "rest";

  return {
    set: (v) => {
      const next = Math.round(v);
      if (next === pose) return;
      pose = next; over = -1;
      pawns.forEach((p, i) => { [p.x.t, p.y.t] = POSES[pose][i]; });
      B.wake();
    },
    destroy: bag.dispose,
  };
}

hairline({
  name: "people",
  means: "Nine small figures, one of them bright. Point at anyone and a hop of hello passes through the group.",
  rules: [1, 2, 4, 8],
  range: [0, 3, 7],
  tour: [[200, 215], [260, 150], [140, 150], null],
  mount,
});
