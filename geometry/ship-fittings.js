/**
 * A vessel's fittings, what her deck carries (a spec's `gear`): a hatch with its coaming and grating, a deckhouse, a capstan
 * or a windlass, the tiller and binnacle, anchors catted at the bow, fenders over the side, oars and nets in an open boat,
 * casks, coils of line, her colours, her lanterns. Builders: parts.deck (timber), parts.rig (rope and cloth), parts.iron,
 * parts.glass (lit panes).
 * @module
 */
import { dim } from '../math/color.js';
import { createHash } from '../math/random.js';
import { clamp } from '../math/scalar.js';
import { C, TRS, createUnitShapes, stick } from './primitives.js';
import { IRON, TAR } from './ship-hull.js';
import { createShipOars } from './ship-oars.js';
import { HEMP, SPAR } from './ship-sails.js';

const FLAG = [0.37, 0.12, 0.16], // a deep red flag, unless the caller gives its own
  LANTERN = [1.0, 0.62, 0.28]; // a lantern's warm glass

/**
 * Makes the fittings builder.
 *
 * @param {object} [options]
 * @param {(x: number, y: number, salt: number) => number} [options.hash] - A seeded hash to [0, 1), as `createHash(seed)` makes.
 * @param {ReturnType<typeof createUnitShapes>} [options.shapes] - Unit shapes, as `createUnitShapes` makes.
 * @param {number[]} [options.flagColour] - Linear [r, g, b] of the flag a ship with `colours` in her gear flies at the main.
 * @param {number[]} [options.lanternColour] - Linear [r, g, b] of her lanterns' panes.
 * @returns {{ buildFittings: (parts: object, spec: object, lines: object, berth?: number, moving?: boolean) => void,
 *   lanterns: (parts: object, spec: object, lines: object, riding: boolean, far: boolean) => void }} buildFittings puts
 *   everything her gear lists on her deck (`berth`: the side, +1 or -1, or 2 for either, she lies against a quay, where her
 *   fenders hang; `moving`: her oars are left out, to be drawn apart); lanterns hangs her stern lantern and, `riding` (moored),
 *   her riding light into `parts.glass` (and `parts.ridingLight`'s builders where given).
 */
export function createShipFittings({ hash = createHash(), shapes = createUnitShapes(), flagColour = FLAG, lanternColour = LANTERN } = {}) {
  const { restingOars } = createShipOars({ shapes });

  // The main hatch: a coaming round it, a grating of battens over the dark of the hold (an open hatch has none: what is below
  // is built by whoever goes down into it).
  function hatch(parts, spec, lines) {
    const { deck } = parts,
      [hz, hw, hl, open] = spec.hatch,
      y = lines.deck(hz),
      oak = k => dim(C(spec.hull), k);
    for (const s of [-1, 1]) {
      deck.box(s * hw, y, hz, 0.14, 0.3, hl * 2 + 0.14, oak(0.6));
      deck.box(0, y, hz + s * hl, hw * 2, 0.3, 0.14, oak(0.6));
    }
    if (open) return;
    for (let x = -hw + 0.14; x < hw; x += 0.2) deck.box(x, y + 0.22, hz, 0.07, 0.06, hl * 2, oak(0.95));
    for (let z = -hl + 0.14; z < hl; z += 0.2) deck.box(0, y + 0.2, hz + z, hw * 2, 0.05, 0.07, oak(0.85));
    deck.box(0, y - 0.5, hz, hw * 2, 0.02, hl * 2, [0.012, 0.011, 0.01]);
  }

  // A deckhouse aft: walls of upright boards, a door forward with its sill, a shuttered window a side, a cambered roof.
  function cabin(parts, spec, lines) {
    const { deck } = parts,
      [z0, z1, h] = spec.cabin,
      y = lines.deck((z0 + z1) / 2),
      w = lines.inner(z1, y) - 0.25,
      tone = dim(C(spec.hull), 1.08),
      zm = (z0 + z1) / 2;
    for (const s of [-1, 1])
      for (let z = z0; z < z1 - 0.01; z += 0.2)
        deck.box(s * w, y, z + 0.1, 0.07, h, 0.19, dim(tone, 0.85 + 0.25 * hash(Math.round(z * 9), s, 222)));
    for (let x = -w; x < w - 0.01; x += 0.2) {
      const door = Math.abs(x + 0.1) < 0.35;
      deck.box(x + 0.1, y, z0, 0.19, h, 0.07, door ? dim(tone, 0.5) : dim(tone, 0.85 + 0.25 * hash(Math.round(x * 9), 7, 223)));
      deck.box(x + 0.1, y, z1, 0.19, h, 0.07, dim(tone, 0.82 + 0.25 * hash(Math.round(x * 9), 8, 224)));
    }
    deck.box(0, y + h - 0.05, z0 - 0.04, 0.82, 0.07, 0.08, dim(tone, 0.5)); // the lintel
    deck.add(shapes.cyl6, IRON, TRS(0.22, y + h * 0.5, z0 - 0.05, 0.05, 0.05, 0.05));
    for (const s of [-1, 1]) {
      deck.box(s * (w + 0.04), y + h * 0.5, zm, 0.03, 0.36, 0.5, [0.04, 0.04, 0.045]);
      deck.box(s * (w + 0.05), y + h * 0.5 - 0.04, zm, 0.04, 0.44, 0.06, dim(tone, 0.55));
    }
    for (let k = -3; k <= 3; k++) {
      const x = (k / 3) * (w + 0.1);
      deck.box(
        x,
        y + h + 0.06 * (1 - (k / 3) ** 2),
        zm,
        (w + 0.1) / 3 + 0.04,
        0.06,
        z1 - z0 + 0.25,
        dim(C(spec.deckTone), 0.7 + 0.12 * hash(k, 4, 225)),
      );
    }
  }

  // A capstan: a drum on its spindle, its bars shipped, before the mainmast.
  function capstan(parts, spec, lines) {
    const z = (spec.fore?.[0] ?? -lines.L * 0.5) + 2.2,
      y = lines.deck(z),
      oak = k => dim(C(spec.hull), k);
    parts.deck.add(shapes.cyl16, oak(0.7), TRS(0, y, z, 0.9, 0.5, 0.9));
    parts.deck.add(shapes.cyl16, oak(0.85), TRS(0, y + 0.5, z, 0.62, 0.55, 0.62));
    for (let k = 0; k < 6; k++)
      stick(parts.deck, [0, y + 0.85, z], [Math.cos(k * 1.047) * 1.5, y + 0.9, z + Math.sin(k * 1.047) * 1.5], 0.035, oak(1));
  }
  // A windlass at the bow: a barrel across the deck between two bitts, the anchor's cable wound on it.
  function windlass(parts, spec, lines) {
    const z = -lines.L * 0.66,
      y = lines.deck(z),
      w = lines.inner(z, y + 0.4) - 0.1,
      oak = k => dim(C(spec.hull), k);
    for (const s of [-1, 1]) parts.deck.box(s * w, y, z, 0.16, 0.75, 0.22, oak(0.6));
    parts.deck.add(shapes.cyl, oak(0.8), TRS(-w, y + 0.45, z, 0.3, w * 2, 0.3, 0, 0, -Math.PI / 2));
    parts.rig.add(shapes.cyl, HEMP, TRS(-0.3, y + 0.45, z, 0.36, 0.6, 0.36, 0, 0, -Math.PI / 2));
    for (let k = 0; k < 4; k++)
      parts.iron.add(shapes.box, IRON, TRS(-w * 0.6 + k * w * 0.4, y + 0.45, z, 0.05, 0.32, 0.05, 0, (k * Math.PI) / 4));
  }
  // The tiller from the rudder head: over the transom in a boat, under the quarterdeck's rail in a ship; a binnacle before it.
  function tiller(parts, spec, lines, binnacle) {
    const { L } = lines,
      oak = dim(C(spec.hull), 1.1),
      head = lines.frame(L, 1, lines.top(L) + 0.15),
      y = spec.open ? lines.top(L) + 0.1 : lines.deck(L - 1) + 0.95,
      reach = clamp(L * 0.35, 1.1, 3.4);
    parts.deck.box(0, y - 0.6, head[2] - 0.15, 0.24, 0.75, 0.24, dim(oak, 0.6)); // the rudder head
    stick(parts.deck, [0, y + 0.05, head[2] - 0.1], [0, y + 0.18, head[2] - 0.1 - reach], 0.05 + L * 0.003, oak);
    if (!binnacle) return;
    const by = lines.deck(L - 4.6);
    parts.deck.box(0, by, L - 4.6, 0.5, 1.05, 0.4, dim(oak, 0.65));
    parts.deck.add(shapes.sph, [0.5, 0.36, 0.12], TRS(0, by + 1.05, L - 4.6, 0.22, 0.2, 0.22));
  }

  // An anchor: its shank, the stock across it near the ring, two arms curving up to their flukes.
  function anchor(gb, at, size, yaw = 0) {
    const [x, y, z] = at,
      c = Math.cos(yaw),
      s = Math.sin(yaw),
      p = (u, v, w) => [x + u * c + w * s, y + v, z - u * s + w * c];
    stick(gb, p(0, 0, 0), p(0, -size, 0), 0.07 * size, IRON);
    stick(gb, p(-0.5 * size, -0.12 * size, 0), p(0.5 * size, -0.12 * size, 0), 0.08 * size, dim(C(SPAR), 0.7), shapes.box); // the stock
    for (const side of [-1, 1]) {
      stick(gb, p(0, -size, 0), p(0, -size * 0.8, side * size * 0.32), 0.06 * size, IRON);
      stick(gb, p(0, -size * 0.8, side * size * 0.32), p(0, -size * 0.55, side * size * 0.4), 0.06 * size, IRON);
      gb.add(shapes.box, IRON, TRS(...p(0, -size * 0.66, side * size * 0.39), 0.04 * size, 0.22 * size, 0.16 * size, yaw));
    }
    gb.add(shapes.cyl6, IRON, TRS(...p(0, 0.02, 0), 0.12 * size, 0.04 * size, 0.12 * size, 0, Math.PI / 2));
  }
  // Her anchors: one catted at each bow on its cathead, the cable from the hawse hole.
  function anchors(parts, spec, lines) {
    const { L } = lines,
      z = -L * 0.82,
      size = clamp(L * 0.13, 0.5, 2.1);
    for (const s of [-1, 1]) {
      const [x, y] = lines.frame(z, 1),
        out = s * (x + 0.25);
      stick(
        parts.deck,
        [s * (x - 0.6), y + 0.05, z],
        [s * (x + 0.45), y + 0.15, z - 0.2],
        0.08 * Math.min(1, size),
        dim(C(spec.hull), 0.6),
        shapes.box,
      );
      anchor(parts.iron, [out, y - 0.1, z - 0.1], size, Math.PI / 2);
      if (s > 0) {
        const [hx, hy] = lines.frame(-L * 0.9, lines.uAt(-L * 0.9, lines.deck(-L * 0.9) - 0.3));
        parts.iron.add(shapes.cyl16, [0.03, 0.03, 0.03], TRS(hx + 0.01, hy, -L * 0.9, 0.22, 0.03, 0.22, 0, 0, Math.PI / 2)); // the hawse hole
      }
    }
  }
  // Fenders hung over the side from the rail: old rope worked into fat bundles, on the side she lies against the quay.
  function fenders(parts, spec, lines, side) {
    const { L } = lines;
    for (const t of [-0.45, -0.1, 0.25, 0.55]) {
      const z = t * L,
        [x, y] = lines.frame(z, 1),
        h = 0.35 + 0.2 * hash(Math.round(t * 10), 3, 226);
      stick(parts.rig, [side * (x - 0.05), y, z], [side * (x + 0.08), y - h, z], 0.02, HEMP);
      parts.rig.add(shapes.sph, dim(HEMP, 0.75), TRS(side * (x + 0.12), y - h - 0.22, z, 0.24, 0.42, 0.24));
    }
  }
  // An open boat's oars laid along the thwarts (unless `moving`: she is being rowed), and the thole pins they pull against.
  function oars(parts, spec, lines, moving) {
    const { L } = lines,
      y = spec.waist + spec.rail * 0.55 + 0.06,
      ash = [0.42, 0.33, 0.22];
    for (const s of [-1, 1]) {
      if (!moving) {
        stick(parts.deck, [s * 0.22, y, -L * 0.72], [s * 0.28, y + 0.05, L * 0.66], 0.045, ash);
        parts.deck.box(s * 0.28, y + 0.04, L * 0.72, 0.15, 0.02, 0.55, ash);
      }
      for (const z of [-0.1 * L, spec.oars?.z ?? 0.3 * L]) {
        const [x, ty] = lines.frame(z, 1);
        parts.deck.add(shapes.cyl6, dim(ash, 0.7), TRS(s * (x - 0.03), ty, z, 0.035, 0.18, 0.035));
      }
    }
  }
  // A galley's oar ports, a dark square in her side for every oar of every bank; and, unless `moving` (a ship whose oars are
  // drawn as instances that pull, ship-oars.js), the oars themselves lying with their blades on the water.
  function sweeps(parts, spec, lines, moving) {
    const { banks, n, z: z0, gap } = spec.oars;
    banks.forEach((y, bank) => {
      for (let i = 0; i < n; i++) {
        const z = z0 + i * gap + bank * gap * 0.5,
          [x, py, pz] = lines.frame(z, lines.uAt(z, y));
        for (const s of [-1, 1]) parts.iron.add(shapes.box, [0.02, 0.018, 0.016], TRS(s * (x + 0.01), py - 0.14, pz, 0.06, 0.28, 0.24));
      }
    });
    if (!moving) restingOars(parts.deck, spec, lines);
  }
  // A steering oar on each quarter, hung against her side with its blade deep aft, its tiller run inboard to a bar across the
  // quarterdeck, as galleys were steered before the sternpost rudder.
  function steeringOars(parts, spec, lines) {
    const { L } = lines,
      oak = dim(C(spec.hull), 1.1),
      z = L - 3,
      y = lines.top(z) + 0.3;
    for (const s of [-1, 1]) {
      const [x] = lines.frame(z, 1),
        foot = [s * (lines.half(L * 0.95) + 0.35), -1.5, L - 0.8];
      stick(parts.deck, [s * (x + 0.25), y, z], foot, 0.13, oak);
      parts.deck.box(foot[0], foot[1] - 0.4, foot[2] + 0.1, 0.1, 1.9, 0.7, dim(oak, 0.85), 0, 0.12); // the blade
      stick(parts.deck, [s * (x + 0.25), y, z], [s * 0.9, y - 0.15, z - 0.6], 0.07, dim(oak, 1.1)); // its tiller
    }
    parts.deck.box(0, y - 0.2, z - 0.6, 1.9, 0.08, 0.1, dim(oak, 1.1)); // the bar that joins them
  }
  // A fishing boat's nets heaped in her stern sheets, cork floats along their head-rope, a basket for the catch.
  function nets(parts, spec, lines) {
    const { L } = lines,
      y = spec.waist + 0.05,
      net = [0.17, 0.16, 0.12];
    for (let k = 0; k < 5; k++) {
      const z = L * (0.35 + k * 0.07),
        w = lines.inner(z, y + 0.2) * 0.8;
      parts.rig.add(shapes.sph, dim(net, 0.85 + 0.2 * hash(k, 1, 227)), TRS((k % 2 ? 0.08 : -0.1) * w, y, z, w * 1.5, 0.3, 0.55));
    }
    for (let k = 0; k < 7; k++)
      parts.rig.add(shapes.sph, [0.52, 0.42, 0.26], TRS(-0.2 + (k % 3) * 0.2, y + 0.18, L * (0.38 + k * 0.045), 0.09, 0.07, 0.09));
    parts.deck.add(shapes.cyl, [0.36, 0.3, 0.18], TRS(0, y, -L * 0.15, 0.48, 0.32, 0.48));
  }
  // Casks lashed at the foot of the forecastle (or forward of the hatch), and coils of line on the deck.
  function stores(parts, spec, lines, gear) {
    const z0 = spec.fore?.[0] ?? (spec.hatch ? spec.hatch[0] - spec.hatch[2] - 0.6 : -lines.L * 0.4),
      y = lines.deck(z0 + 0.7),
      w = lines.inner(z0 + 0.7, y + 0.5),
      oak = dim(C(spec.hull), 0.9),
      r = clamp(lines.L * 0.025, 0.25, 0.42);
    if (gear.includes('casks'))
      for (const x of [-w + r + 0.15, -w + r * 3 + 0.2, w - r - 0.15]) {
        parts.deck.add(shapes.cyl16, oak, TRS(x, y, z0 + 0.7, r * 2, r * 2.4, r * 2));
        for (const h of [0.14, 0.5, 0.86]) parts.iron.add(shapes.cyl16, IRON, TRS(x, y + h * r * 2.4, z0 + 0.7, r * 2.06, 0.04, r * 2.06));
      }
    if (gear.includes('coils'))
      for (const [t, side] of [
        [0.1, 1],
        [-0.15, -1],
        [0.62, 1],
      ]) {
        const z = t * lines.L,
          x = side * (lines.inner(z, lines.deck(z)) - 0.55),
          cy = lines.deck(z);
        for (let k = 0; k < 4; k++) parts.rig.add(shapes.cyl16, HEMP, TRS(x, cy + k * 0.05, z, 0.7 - k * 0.07, 0.05, 0.7 - k * 0.07));
      }
  }
  // Her colours at the main: a flag of `flagColour` on its halyard at the masthead, stirring in the wind (smaller on a
  // small vessel's short mast).
  function colours(parts, spec, lines) {
    const m = spec.masts.find(x => x.nest) ?? spec.masts[0],
      top = lines.deck(m.z) + m.height,
      k = Math.min(1, m.height / 20),
      fly = 3.8 * k,
      rows = 3,
      cols = 8;
    for (let i = 0; i < cols; i++)
      for (let j = 0; j < rows; j++) {
        const at = (a, b) => [Math.sin(a * 5) * 0.12 * a, top - 0.2 - (b / rows) * 1.4 * k, m.z + 0.1 + a * fly];
        const a0 = i / cols,
          a1 = (i + 1) / cols,
          b0 = j,
          b1 = j + 1,
          col = j === 0 ? [0.37, 0.36, 0.34] : dim(flagColour, 0.9 + 0.15 * (i % 2));
        const p = [at(a0, b0), at(a1, b0), at(a1, b1), at(a0, b1)];
        for (const [a, b, c] of [
          [p[0], p[1], p[2]],
          [p[0], p[2], p[3]],
          [p[0], p[2], p[1]],
          [p[0], p[3], p[2]],
        ])
          for (const q of [a, b, c]) parts.rig.raw(q[0], q[1], q[2], 1, 0, 0, col[0], col[1], col[2]);
      }
    stick(parts.rig, [0, top + 0.2, m.z], [0, top - 1.7, m.z + 0.1], 0.012, TAR);
  }

  // A ship's lantern of height h standing at `at`: six panes of horn round the flame, an iron floor and hood and the ring it
  // hangs by. The panes are the kit's lit glass, dark by day and glowing at night (no light of its own); far, only they.
  function lantern(parts, at, h, far) {
    const [x, y, z] = at;
    parts.glass.add(shapes.cyl6, lanternColour, TRS(x, y, z, h * 0.62, h, h * 0.62));
    if (far) return;
    parts.iron.add(shapes.cyl6, IRON, TRS(x, y - 0.03, z, h * 0.78, 0.04, h * 0.78));
    parts.iron.add(shapes.cone6, IRON, TRS(x, y + h, z, h * 0.82, h * 0.42, h * 0.82));
    parts.iron.add(shapes.cyl6, IRON, TRS(x, y + h * 1.42, z, h * 0.16, h * 0.12, h * 0.16, 0, Math.PI / 2));
    for (let k = 0; k < 6; k++) {
      const a = (k + 0.5) * (Math.PI / 3);
      parts.iron.add(shapes.box, IRON, TRS(x + Math.cos(a) * h * 0.3, y, z + Math.sin(a) * h * 0.3, 0.014, h, 0.014, -a));
    }
  }
  // Her lanterns, where her gear has them: a stern lantern on an iron crane over the taffrail of a decked vessel and, while she
  // lies moored (`riding`), a riding light hung on its lanyard forward of her foremast. Into parts.glass, where one is given (the
  // riding light into parts.ridingLight's glass, iron and rig, where those are given).
  function lanterns(parts, spec, lines, riding, far) {
    if (!parts.glass || !(spec.gear ?? []).includes('lanterns')) return;
    const { L } = lines,
      size = clamp(L * 0.06, 0.3, 0.55); // a lantern's height, metres
    if (!spec.open) {
      const z = L - 0.25 - spec.rake[1] * L,
        y = lines.top(z),
        at = [0, y + 0.45 + size * 0.6, z + size * 0.7];
      lantern(parts, [at[0], at[1] - size * 1.6, at[2]], size, far);
      if (!far) {
        stick(parts.iron, [0, y - 0.25, z], [0, at[1] + 0.03, z], 0.035, IRON); // the crane's upright on the taffrail
        stick(parts.iron, [0, at[1], z], [0, at[1], at[2]], 0.03, IRON); // its arm out over the stern
        stick(parts.iron, [0, at[1], at[2]], [0, at[1] - size * 0.15, at[2]], 0.008, IRON); // the hook
      }
    }
    if (!riding || !spec.masts?.length) return;
    const m = spec.masts[0],
      deck = lines.deck(m.z),
      hang = deck + Math.min(2.4, m.height * 0.42),
      light = size * 0.9,
      at = [0, hang - light * 1.5 - 0.25, m.z - 0.3],
      into = parts.ridingLight ?? parts; // builders of its own, where it is taken in when she sails
    lantern(into, at, light, far);
    if (!far) stick(into.rig ?? into.iron, [0, hang, m.z - 0.08], [0, at[1] + light * 1.45, at[2]], 0.006, HEMP); // its lanyard to the mast
  }

  // Everything a spec's deck carries; `berth` (+1 or -1) is the side she lies against a quay, where her fenders hang; `moving`:
  // her oars are drawn apart, to pull.
  function buildFittings(parts, spec, lines, berth = 0, moving = false) {
    const gear = spec.gear ?? [];
    if (spec.hatch) hatch(parts, spec, lines);
    if (spec.cabin) cabin(parts, spec, lines);
    if (gear.includes('capstan')) capstan(parts, spec, lines);
    if (gear.includes('windlass')) windlass(parts, spec, lines);
    if (gear.includes('tiller')) tiller(parts, spec, lines, gear.includes('binnacle'));
    if (gear.includes('steering')) steeringOars(parts, spec, lines);
    if (gear.includes('anchors')) anchors(parts, spec, lines);
    if (gear.includes('fenders') && berth) for (const side of berth === 2 ? [1, -1] : [berth]) fenders(parts, spec, lines, side);
    if (gear.includes('oars')) oars(parts, spec, lines, moving);
    if (gear.includes('sweeps')) sweeps(parts, spec, lines, moving);
    if (gear.includes('nets')) nets(parts, spec, lines);
    stores(parts, spec, lines, gear);
    if (gear.includes('colours')) colours(parts, spec, lines);
  }

  return { buildFittings, lanterns };
}
