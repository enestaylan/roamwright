/**
 * An ear as a thin shell of skin standing on its base: a rounded triangle open towards a direction (a cat's, a fox's, a wolf's, a
 * jackal's), a folded ear whose upper blade bends forward over a smooth crease (a terrier's, a pariah dog's), or a rounded leaf (a
 * bear's, a hanging drop ear). Its inner face is a shallow cup, deepest near the base; its back is the cup's outside; the rim and the
 * tip thin to nothing, so the shell closes on itself and only its base, buried in the head, stays open. The tip leans towards the
 * front or back, and the blade leans outwards, each by a share of its height.
 *
 * @level part
 * @module
 */

/**
 * An ear as `earShell` takes it, in the lengths of the head it stands on.
 * @typedef {object} EarShell
 * @property {number[]} base The middle of its root, on the head.
 * @property {number[]} up A unit direction along the ear.
 * @property {number[]} across A unit direction across it (front × up, so the three are right-handed).
 * @property {number[]} front A unit direction its opening faces.
 * @property {number} height
 * @property {number} width At the root.
 * @property {number} cup How deep the cup is at its centre, as a share of the width.
 * @property {number} lean How far the tip leans towards the front, as a share of the height (negative: back).
 * @property {number} tilt How far the blade leans towards `across`, as a share of the height.
 * @property {number} thick The shell's thickness at the middle of its root.
 * @property {number} [point=1] 1 a triangle broadest at its root, 0 a leaf rounded at its root.
 * @property {number} [tip] Tip roundness in [0, 1] when `point` is set (0 sharp pointed triangle, ~0.38 cat default, 0.72 wolf rounded tip, 0.85 broad rounded lobe).
 * @property {number} [fold=1] Share of height at which the upper blade begins to fold forward (1: no fold).
 * @property {number} [bend=0] Forward fold angle in radians past `fold` (0: straight upright; ~1.1 semi-erect; ~2.1 folded forward).
 * @property {number} [crease] Share of its height over which it bends there.
 * @property {number} [root=1] How wide it is at the very root, as a share of `width`: an ear narrows into the head.
 * @property {number} [ease=1] More than 1 draws the rows closer towards the tip, for a round one.
 * @property {number} [fur=0] Inner ear furring in [0, 1] (0: bare/cat inner blend; higher fills the cup with soft inner fur).
 * @property {number} [slope=0] How far the root's outer end (across its -1 side) sits lower than its inner end, as a share of the
 *   width, as a root does over the corner of a skull.
 * @property {number[]} inner The colour at the bottom of the cup, linear [r, g, b].
 * @property {number[]} outer The colour of the back, the rim and the tip.
 * @property {number} tag The tag of the skin.
 * @property {number} [innerTag] That of the inner face, where it is haired otherwise than the back.
 * @property {number} bone The bone every point follows.
 * @property {number} rows The grid's rows, root to tip.
 * @property {number} cols The grid's columns.
 */

/**
 * The inner face of an ear as a surface: a point of it is `t` along the ear, 0 at the root to 1 at the tip, and `s` across it, -1 to 1.
 *
 * @param {EarShell} options
 * @returns {{ rowAt: (i: number) => number, at: (t: number, aside: number, out: number[]) => number[], normal: (t: number, aside: number, out: number[]) => number[] }}
 *   Where each row of its grid is along it, a point of it, and the way it faces there.
 */
function earSurface(options) {
  const { base, up, across, front, height, width, cup, lean, tilt, rows } = options,
    point = options.point ?? 1,
    slope = options.slope ?? 0,
    fold = options.fold ?? 1,
    bend = options.bend ?? 0,
    tipExp = options.tip === undefined ? 0.78 : 1.02 - 0.64 * options.tip,
    folded = fold < 1 && bend > 0,
    crease = folded ? (options.crease ?? Math.min(0.24, Math.max(0.08, (1 - fold) * 0.48))) : 0,
    half = width / 2,
    // the blade's half-width at a share t of its height: a triangle's sides convex toward a pointed or rounded apex, or a leaf's round
    root = options.root ?? 1,
    ease = options.ease ?? 1,
    rowAt = i => 1 - (1 - i / rows) ** ease,
    wideAt = t =>
      (point ? half * (1 - t) ** tipExp : half * (0.8 + 0.2 * Math.sin(Math.PI * t)) * (1 - t ** 3) ** tipExp) *
      (t < 0.3 ? 1 - (1 - root) * (1 - t / 0.3) ** 2 : 1),
    // a point of the inner face, in the ear's frame: along the ear, across it, and forward along its opening
    frame = (t, aside) => {
      const widthShare = wideAt(t) / half;
      if (!folded) {
        return [
          height * t + slope * half * aside * (1 - t), // the root's outer end (aside = -1: across points inward) sits lower
          wideAt(t) * aside + tilt * height * t,
          -cup * width * (1 - aside * aside) * widthShare * (1 - 0.5 * t) + lean * height * t * t,
        ];
      }
      // Smooth arc-length-preserving circular crease from t = fold over `crease`, then a straight upper flap at angle `bend`.
      let along, fwd, angle;
      if (t <= fold) {
        angle = 0;
        along = height * t;
        fwd = lean * height * t * t;
      } else {
        const dt = t - fold,
          baseFwd = lean * height * fold * fold,
          radius = (crease * height) / bend;
        if (dt <= crease) {
          angle = (bend * dt) / crease;
          along = height * fold + radius * Math.sin(angle);
          fwd = baseFwd + radius * (1 - Math.cos(angle));
        } else {
          angle = bend;
          const rem = (dt - crease) * height;
          along = height * fold + radius * Math.sin(bend) + rem * Math.cos(bend);
          fwd = baseFwd + radius * (1 - Math.cos(bend)) + rem * Math.sin(bend);
        }
      }
      // Push the cup perpendicular to the bent spine so the outer face stays convex over the crease with no self-intersection.
      const depth = cup * width * (1 - aside * aside) * widthShare * (1 - 0.5 * t);
      return [
        along + slope * half * aside * (1 - t) + depth * Math.sin(angle),
        wideAt(t) * aside + tilt * height * Math.min(t, fold),
        fwd - depth * Math.cos(angle),
      ];
    },
    world = (f, out) => {
      out[0] = base[0] + up[0] * f[0] + across[0] * f[1] + front[0] * f[2];
      out[1] = base[1] + up[1] * f[0] + across[1] * f[1] + front[1] * f[2];
      out[2] = base[2] + up[2] * f[0] + across[2] * f[1] + front[2] * f[2];
      return out;
    },
    // the inner face's normal at a point, from its slope both ways. The ear's frame (up, across, front) is right-handed when
    // across = front × up, so along × across faces the opening, and the cross product stands in the world as in the frame
    normal = (t, s, out) => {
      const e = 1e-3,
        // the slope across the blade is taken below the tip, where the blade still has width: at the tip itself every column
        // is one point, and the difference of two samples in one point is nothing. At the rim the slope is one-sided.
        wide = Math.min(t, 1 - e),
        a = frame(Math.min(1, t + e), s),
        b = frame(Math.max(0, t - e), s),
        c = frame(wide, Math.min(1, s + e)),
        d = frame(wide, Math.max(-1, s - e)),
        du = [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
        dv = [c[0] - d[0], c[1] - d[1], c[2] - d[2]],
        nx = du[1] * dv[2] - du[2] * dv[1],
        ny = du[2] * dv[0] - du[0] * dv[2],
        nz = du[0] * dv[1] - du[1] * dv[0],
        l = Math.hypot(nx, ny, nz) || 1;
      // the frame's axes are the ear's own; the normal turns with them
      out[0] = (up[0] * nx + across[0] * ny + front[0] * nz) / l;
      out[1] = (up[1] * nx + across[1] * ny + front[1] * nz) / l;
      out[2] = (up[2] * nx + across[2] * ny + front[2] * nz) / l;
      return out;
    };
  return { rowAt, at: (t, s, out) => world(frame(t, s), out), normal };
}

/**
 * Lays an ear on a head: nothing but vertex colours and one bone, so a worker can build it.
 * @param {import('../builder/builder.js').GB} builder The builder, which keeps tags.
 * @param {EarShell} options
 */
function earShell(builder, options) {
  const { thick, inner, outer, tag, bone, rows, cols } = options,
    fur = options.fur ?? 0,
    { rowAt, at, normal } = earSurface(options),
    // the shell's thickness at a point: nothing at the rim and the tip
    skin = (t, s) => thick * Math.sqrt(Math.max(0, 1 - s * s)) * (1 - t) ** 0.7,
    point = [0, 0, 0],
    facing = [0, 0, 0],
    put = (p, n, c) => builder.raw(p[0], p[1], p[2], n[0], n[1], n[2], c[0], c[1], c[2], bone, bone, 1),
    // the colour of the inner face: the cup's colour at the bottom of its middle, the coat's towards the rim and the tip;
    // furred ears keep the paler inner fur broad across the cup with a soft dark hollow right at the root canal
    innerAt = (t, aside) => {
      if (fur > 0) {
        // The root is buried in the skull. Carry its shadow into the visible cup,
        // leaving pale guard hair along both sides and a narrow rim of outer coat.
        const edge = Math.min(1, Math.abs(aside) ** 4 + t ** 4);
        const hollow = 1 - (0.45 + 0.2 * fur) * (1 - Math.min(1, t ** 2 * 1.6)) * (1 - aside * aside) ** 3;
        return [
          (inner[0] + (outer[0] - inner[0]) * edge) * hollow,
          (inner[1] + (outer[1] - inner[1]) * edge) * hollow,
          (inner[2] + (outer[2] - inner[2]) * edge) * hollow,
        ];
      }
      const k = Math.min(1, 0.25 + 0.75 * Math.abs(aside) ** 1.5 + 0.6 * t);
      return [inner[0] + (outer[0] - inner[0]) * k, inner[1] + (outer[1] - inner[1]) * k, inner[2] + (outer[2] - inner[2]) * k];
    };
  // the two faces: the inner one wound to face the opening, the back the other way; they share the rim and the tip
  for (const side of [1, -1]) {
    const colour = side > 0 ? innerAt : () => outer,
      // the back lies behind the inner face by the shell's thickness
      back = side > 0 ? 0 : 1,
      // along the ear then across it faces the opening: so the inner face is wound, and the back the other way round
      order = side > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
    builder.tv = side > 0 ? (options.innerTag ?? tag) : tag;
    for (let i = 0; i < rows; i++)
      for (let j = 0; j < cols; j++) {
        const t0 = rowAt(i),
          t1 = rowAt(i + 1),
          left = -1 + (2 * j) / cols,
          right = -1 + (2 * (j + 1)) / cols,
          // a point of this face at (t, s), with the inner face's normal there
          corner = [
            [t0, left],
            [t1, left],
            [t1, right],
            [t0, right],
          ].map(([t, s]) => {
            const n = normal(t, s, facing),
              k = skin(t, s) * back;
            // the back stands off along the world-space normal, so a folded or tilted ear keeps one skin thickness
            const p = at(t, s, point);
            p[0] -= n[0] * k;
            p[1] -= n[1] * k;
            p[2] -= n[2] * k;
            return [p.slice(), side > 0 ? n.slice() : n.map(v => -v)];
          });
        for (const k of order)
          put(
            corner[k][0],
            corner[k][1],
            colour(
              ...[
                [t0, left],
                [t1, left],
                [t1, right],
                [t0, right],
              ][k],
            ),
          );
      }
  }
}

export { earShell, earSurface };
