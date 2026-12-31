/**
 * Pot: a cooking pot with a lid. The higher the pointer, the higher the lid,
 * and the eight beads inside come up after it, one for each interview behind
 * the project. The slider is how high the lid can go.
 */
const {
  Cam, circ, clamp, facing, fit, lerp, poly, prism, proj, ringAt, rings, spring, stepS,
  mk, place, pointer, put, register, disposer, solid,
} = HL;

const R = 46, H = 44, REST = 0.42;
const BEADS = [[0, 0], [22, 6], [-20, 10], [6, -24], [-8, 24], [18, -16], [-22, -12], [16, 22]];

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  const C = Cam(45, 0.5, 1.7);
  fit(C, [[-R - 12, 0, 0], [R + 12, 0, 0], [0, -R - 12, 0], [0, R + 12, 0], [-R, 0, H + 74], [0, -R, H + 74]], 200, 168);
  const P = proj(C), front = facing(C);
  let high = value;

  const g = mk("g", {}, svg);
  // Handles stand on the screen's left and right: the one shape says pot more than any other.
  const handle = (s) => {
    const c = s * (R + 4) * Math.SQRT1_2;
    const [a, b] = rings(c - 9, -c - 9, c + 9, -c + 9, 5, 1.6);
    put(solid(g), prism(P, front, a, b, H - 15, H - 9));
  };
  handle(-1); handle(1);
  put(solid(g), prism(P, front, circ(R, 72), circ(R - 2, 72), 0, H));
  mk("path", { d: poly(ringAt(P, circ(R - 3.4, 72), H)), class: "nf" }, g);
  const beads = BEADS.map(([x, y], i) => ({ x, y, k: 0.2 + 0.62 * ((i * 5) % 8) / 7, el: mk("circle", { r: 4.2, class: "dot" }, g) }));
  const lid = solid(g), dome = solid(g), knob = solid(g);

  const sp = spring(REST, { eps: 0.002 });
  let drawn = NaN;
  const B = register(stage, (dt) => {
    const moving = stepS(sp, dt), up = sp.x * high;
    if (up !== drawn) {
      drawn = up;
      put(lid, prism(P, front, circ(R + 2, 72), circ(R, 72), H + up, H + up + 4));
      put(dome, prism(P, front, circ(R - 10, 60), circ(R - 13, 60), H + up + 4, H + up + 9));
      put(knob, prism(P, front, circ(8, 36), circ(6.6, 36), H + up + 9, H + up + 17));
      for (const b of beads) place(b.el, P(b.x * lerp(0.7, 1, sp.x), b.y * lerp(0.7, 1, sp.x), H + up * b.k));
    }
    return moving;
  });
  bag.add(B.unregister);

  const aim = (t, word) => { sp.t = t; read.textContent = word; B.wake(); };
  bag.add(pointer(stage, {
    move: ([, y]) => { const t = clamp((250 - y) / 170, 0, 1); aim(t, t < 0.15 ? "closed" : "open"); },
    leave: () => aim(REST, "rest"),
  }));
  bag.add(() => svg.replaceChildren());

  return { set: (v) => { high = v; B.wake(); }, destroy: bag.dispose };
}

hairline({
  name: "pot",
  means: "A cooking pot: raise the pointer and the lid lifts, with eight beads coming up, one for each interview.",
  rules: [1, 3, 5, 8],
  range: [36, 54, 64],
  tour: [[200, 240], [220, 90], [180, 150], null],
  mount,
});
