/**
 * Stairs: six steps, one for each place in the CV, the oldest at the foot. A
 * small pawn climbs or comes down to the step under the pointer, one hop for
 * each step between. At rest it stands on the newest. The slider is how high
 * it hops.
 */
const {
  Cam, circ, clamp, facing, fit, lerp, prism, proj, rings, spring, stepS,
  mk, place, pointer, put, register, disposer, solid,
} = HL;

const N = 6, W = 66, RUN = 25, RISE = 14, REST = N - 1;
const top = (i) => (i + 1) * RISE, yOf = (i) => (N - 1 - i + 0.5) * RUN;

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  const C = Cam(45, 0.5, 1.5);
  fit(C, [[0, 0, 0], [W, 0, 0], [0, N * RUN, 0], [W, N * RUN, 0], [0, 0, top(REST) + 34], [W, 0, top(REST) + 34]], 200, 164);
  const P = proj(C), front = facing(C);
  let hop = value;

  const g = mk("g", {}, svg), steps = [];
  for (let i = REST; i >= 0; i--) {
    const y = yOf(i) - RUN / 2, [ring, inner] = rings(0, y, W, y + RUN, 3, 1.6);
    const el = solid(g);
    put(el, prism(P, front, ring, inner, 0, top(i)));
    steps[i] = el;
  }
  // The pawn: a foot, a body and a round head. Every nearer step is lower, so it is always in front.
  const foot = solid(g), body = solid(g), head = mk("circle", { r: 9.5, class: "dot" }, g);

  const sp = spring(REST, { k: 60, c: 16, eps: 0.004 });
  let drawn = NaN;
  function draw() {
    if (sp.x === drawn) return;
    drawn = sp.x;
    const p = clamp(sp.x, 0, REST), i = Math.min(REST - 1, Math.floor(p)), t = p - i;
    const y = lerp(yOf(i), yOf(i + 1), t), z = lerp(top(i), top(i + 1), t) + 4 * t * (1 - t) * hop;
    const at = (r) => circ(r, 36).map((q) => ({ ...q, u: q.u + W / 2, v: q.v + y }));
    put(foot, prism(P, front, at(9), at(7.8), z, z + 4));
    put(body, prism(P, front, at(4.6), at(3.8), z + 4, z + 17));
    place(head, P(W / 2, y, z + 23));
  }
  const B = register(stage, (dt) => { const m = stepS(sp, dt); draw(); return m; });
  bag.add(B.unregister);

  function pick(i) {
    const to = i < 0 ? REST : i;
    sp.t = to;
    steps.forEach((s, k) => s.sil.classList.toggle("hi", k === to));
    read.textContent = i < 0 ? "rest" : "step " + (i + 1);
    B.wake();
  }

  // The steps never move: the pointer takes the one whose top is nearest across the screen.
  const x0 = P(W / 2, yOf(0), 0)[0], x1 = P(W / 2, yOf(1), 0)[0];
  bag.add(pointer(stage, {
    move: ([x]) => pick(clamp(Math.round((x - x0) / (x1 - x0)), 0, REST)),
    leave: () => pick(-1),
  }));
  bag.add(() => svg.replaceChildren());
  pick(-1);

  return { set: (v) => { hop = v; }, destroy: bag.dispose };
}

hairline({
  name: "stairs",
  means: "Six steps, one for each place in my CV: the small figure climbs to the step you point at.",
  rules: [1, 5, 8, 9],
  range: [4, 12, 18],
  tour: [[135, 200], [190, 170], [245, 140], null],
  mount,
});
