/**
 * The parts of a stand that a club, a firm or a town sets up for a day in a square: a folding table under a cloth that falls to the ground, what lies on it, a tent on four legs, a banner that rolls
 * out of its case, a flag shaped like a feather, a cloth tied between two poles, a notice on its post, a folding chair, a loudspeaker on a tripod. Kinds of `buildFitting`; `buildClubStand`
 * (club-stand.js) makes a whole stand of them. Worker-safe.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { buildFitting } from 'roamwright/geometry/towns/street-fittings.js';
 * import { layTableCloth } from 'roamwright/geometry/towns/stand-parts.js';
 *
 * const faces = new CityFaces(),
 *   at = { y: 0, z: 0, ax: 1, az: 0, pick: 0.4 };
 * buildFitting(faces, { ...at, kind: 'marketTent', x: 0, size: [3, 3] });
 * buildFitting(faces, { ...at, kind: 'rollUp', x: 3, print: { ground: 0x17406e, words: [{ text: 'CONCERT', at: 0.8, high: 0.1, colour: 0xffffff }] } });
 * buildFitting(faces, { ...at, kind: 'polesBanner', x: 8, long: 5, print: { ground: 0xf2f1ec, words: [{ text: 'SPRING FAIR', at: 0.3, high: 0.4 }] } });
 * layTableCloth(faces, { long: 2, deep: 0.8, high: 0.76, colour: 0x7c2f28 }); // a cloth alone, over a table of your own
 * ```
 *
 * @level part
 * @need a gazebo, a roll-up banner, a feather flag, a banner between two poles, a table under a cloth with leaflets, a notice on a post
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { standTurned } from '../builder/city-frame.js';
import { loftFaces } from '../builder/city-loft.js';
import { layRing, layRound } from '../builder/city-round.js';
import { layPlate, roundedRim } from '../builder/city-soft.js';
import { SIDE, SURFACE } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';
import { layPrint } from './printed-face.js';

// sRGB, of what the parts here are made of beside the colour each is given
const TINTS = {
  legs: 0x8b8f91, // of a table
  text: 0x4b5a72, // on a leaflet
  clipboard: 0x8a6a44,
  list: 0xf6f5ef,
  lines: 0x7d8794,
  pen: 0x1c3f8a,
  cup: 0x2f3a44,
  pens: [0x1c3f8a, 0xb3262b, 0x202224, 0x2f7d4a],
  waterBag: 0x2b2d30,
  flagPole: 0xd5d7d6,
  footing: 0x8c8a84,
  cords: 0xd9d6cb,
  tripod: 0x35383b,
  grille: 0x2c2f31,
  cones: 0x15171a, // of a loudspeaker
};
const STEEL = 0xb4b7b8,
  DARK = 0x222426,
  PLASTIC = 0xe6e4dc,
  SHEETS = [0xf4f2ea, 0xe9d9a0, 0xb9d3e3, 0xe7b9b0, 0xcfe0bd, 0xf4f2ea]; // of leaflets

const chanceOf = (pick = 0, salt = 1) => mulberry32(Math.floor(pick * 9973) * 7 + salt);
const pipe = (faces, from, to, thick, thin = thick, sides = 8) => {
  const way = to.map((n, i) => n - from[i]);
  layRound(faces, from, way, [[thick, 0], [thin, Math.hypot(...way)]], sides); // prettier-ignore
};

/**
 * Lays a cloth over a table: level on top, falling to near the ground all round in folds that open towards its hem and gather at the corners.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces Its frame set: the table's front looks out of it.
 * @param {object} o
 * @param {number} o.long @param {number} o.deep @param {number} o.high The table's, metres.
 * @param {number} [o.colour=0x1f3f7a] sRGB. @param {number} [o.drop=0.68] How far it falls at its front and sides, metres; at the back, where one sits, a third of that.
 * @param {import('./printed-face.js').Print | null} [o.print=null] What is on its front.
 * @param {number} [o.pick=0] Its chance.
 */
export function layTableCloth(faces, { long, deep, high, colour = 0x1f3f7a, drop = 0.68, print = null, pick = 0 }) {
  const random = chanceOf(pick, 5),
    [half, back] = [long / 2 + 0.012, deep / 2 + 0.012],
    rim = roundedRim(half, back, 0.05),
    // the straight sides are cut into pieces a hand wide, so that they can fold
    line = rim.flatMap((from, i) => {
      const to = rim[(i + 1) % rim.length],
        far = Math.hypot(to[0] - from[0], to[1] - from[1]),
        many = Math.max(1, Math.round(far / 0.09));
      return Array.from({ length: many }, (_, k) => from.map((n, axis) => n + ((to[axis] - n) * k) / many));
    }),
    ownFold = line.map(() => random()),
    ROWS = [0, 0.015, 0.09, 0.4, 0.75, 1],
    isCorner = ([u, out]) => Math.max(0, 1 - Math.hypot(half - Math.abs(u), back - Math.abs(out)) / 0.22),
    at = (i, row) => {
      const k = (i + line.length) % line.length,
        [u, out, nu, no] = line[k],
        falls = drop * (no < -0.7 ? 0.34 : 1) * ROWS[row],
        // the print's own stretch of the front hangs flat, or its letters would be lost in the folds
        calm = print && no > 0.9 && Math.abs(u) < half * 0.86 ? 0.12 : 1,
        opens = ROWS[row] ** 1.3 * (0.012 + 0.03 * Math.sin(k * 1.9 + ownFold[k] * 1.4) * calm + 0.075 * isCorner([u, out])),
        edge = row ? 0.008 : 0;
      return [u + nu * (opens + edge), high + 0.004 - falls - (row ? 0.006 : 0), out + no * (opens + edge)];
    },
    look = (i, row) => {
      const [a, b] = [at(i - 1, row), at(i + 1, row)],
        [c, d] = [at(i, Math.max(0, row - 1)), at(i, Math.min(ROWS.length - 1, row + 1))],
        [p, q] = [b.map((n, k) => n - a[k]), c.map((n, k) => n - d[k])];
      return [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
    };
  faces.use(SURFACE.cloth, C(colour), 0.12);
  faces.face([[-half, high + 0.004, back], [half, high + 0.004, back], [-half, high + 0.004, -back], [half, high + 0.004, -back]]); // prettier-ignore
  for (let i = 0; i < line.length; i++)
    for (let row = 0; row + 1 < ROWS.length; row++) {
      const corners = [[i, row + 1], [i + 1, row + 1], [i, row], [i + 1, row]]; // prettier-ignore
      faces.face(corners.map(([k, r]) => at(k, r)), null, corners.map(([k, r]) => look(k, r))); // prettier-ignore
    }
  if (!print) return;
  const [wide, tall] = [long * 0.8, drop * 0.86],
    foot = high - drop * 0.95;
  layPrint(faces, { ground: colour, ...print }, { wide, high: tall, cloth: true, wear: 0.12, at: (x, y) => [x, foot + y, back + 0.028 + 0.012 * (1 - y / tall)] }); // prettier-ignore
}

/** Two pairs of crossed steel legs under a table. */
function layLegs(faces, { long, deep, high }) {
  faces.use(SURFACE.metal, C(TINTS.legs), 0.4);
  for (const u of [-long * 0.36, long * 0.36]) {
    for (const out of [-deep * 0.38, deep * 0.38]) pipe(faces, [u, 0, out], [u, high - 0.04, out], 0.0125, 0.0125, 7);
    pipe(faces, [u, 0.02, -deep * 0.38], [u, 0.02, deep * 0.38], 0.0125, 0.0125, 7);
    pipe(faces, [u, high * 0.55, 0], [u * 0.45, high - 0.05, 0], 0.008, 0.008, 6);
  }
}

/**
 * Lays leaflets on a table: a few heaps, some fanned out, one or two loose ones, pens in a cup, a list on a clipboard to sign.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces Its frame set.
 * @param {object} o
 * @param {number} o.long @param {number} o.deep How much of the table they have, metres. @param {number} o.up The height of its top.
 * @param {number} [o.heaps=4] @param {number[]} [o.colours] Of the paper, sRGB. @param {number} [o.pick=0] Its chance.
 */
export function layLeaflets(faces, { long, deep, up, heaps = 4, colours = SHEETS, pick = 0 }) {
  const random = chanceOf(pick, 9),
    paper = (u, out, turn, v, colour, [wide, tall]) =>
      standTurned(faces, { u, v, out, turn }, () => {
        faces.use(SURFACE.paint, C(colour), 0.08);
        faces.slab([-wide / 2, wide / 2], [0, 0.0022], [-tall / 2, tall / 2], SIDE.all - SIDE.bottom);
        faces.use(SURFACE.paint, C(TINTS.text), 0.05);
        faces.face([[-wide * 0.36, 0.0036, -tall * 0.2], [wide * 0.36, 0.0036, -tall * 0.2], [-wide * 0.36, 0.0036, -tall * 0.38], [wide * 0.36, 0.0036, -tall * 0.38]]); // prettier-ignore
      });
  for (let i = 0; i < heaps; i++) {
    const u = ((i + 0.5) / (heaps + 1) - 0.5) * long * 0.94 + (random() - 0.5) * 0.05,
      out = (random() - 0.4) * deep * 0.34,
      turn = (random() - 0.5) * 0.4,
      colour = colours[i % colours.length],
      size = random() < 0.6 ? [0.105, 0.21] : [0.15, 0.21];
    if (random() < 0.45)
      for (let k = 0; k < 5; k++) paper(u + (k - 2) * 0.036, out, turn + (k - 2) * 0.1, up + 0.003 + k * 0.0025, colour, size); // prettier-ignore
    else {
      const thick = 0.012 + 0.03 * random();
      standTurned(faces, { u, out, turn }, () => {
        faces.use(SURFACE.paint, C(colour), 0.12);
        faces.slab([-size[0] / 2, size[0] / 2], [up, up + thick], [-size[1] / 2, size[1] / 2], SIDE.all - SIDE.bottom);
      });
      paper(u + 0.004, out - 0.003, turn + 0.05, up + thick + 0.001, colour, size);
    }
  }
  // the list one signs, with a pen on it, and a cup of more
  standTurned(faces, { u: long * 0.38, v: up, out: deep * 0.08, turn: 0.14 }, () => {
    faces.use(SURFACE.wood, C(TINTS.clipboard), 0.3);
    faces.slab([-0.12, 0.12], [0.001, 0.006], [-0.17, 0.17], SIDE.all - SIDE.bottom);
    layPrintFlat(faces, { ground: TINTS.list, lines: [{ from: 0.06, to: 0.94, count: 13, colour: TINTS.lines, x: [0.06, 0.94] }] }, [0.21, 0.297], 0.009);
    faces.use(SURFACE.steel, C(STEEL), 0.2);
    faces.slab([-0.05, 0.05], [0.006, 0.02], [-0.165, -0.14], SIDE.all - SIDE.bottom);
    faces.use(SURFACE.paint, C(TINTS.pen), 0.1);
    pipe(faces, [0.03, 0.019, 0.02], [0.07, 0.019, 0.14], 0.0045, 0.003, 6);
  }); // prettier-ignore
  const cup = [-long * 0.42, up, -deep * 0.24];
  faces.use(SURFACE.paint, C(TINTS.cup), 0.1);
  faces.turned(cup, [[0.032, 0], [0.036, 0.095], [0.032, 0.095], [0.029, 0.01]], { sides: 12 }); // prettier-ignore
  for (let i = 0; i < 4; i++) {
    faces.use(SURFACE.paint, C(TINTS.pens[i]), 0.1);
    const angle = i * 1.7;
    pipe(
      faces,
      [cup[0], up + 0.01, cup[2]],
      [cup[0] + Math.cos(angle) * 0.034, up + 0.145, cup[2] + Math.sin(angle) * 0.034],
      0.004,
      0.004,
      5,
    );
  }
}

// A print that lies level, its head to the back.
const layPrintFlat = (faces, print, [wide, tall], up) => layPrint(faces, print, { wide, high: tall, at: (x, y) => [x, up, tall / 2 - y] });

/** Their makers by name, each told `faces`, its frame set, and the row it was asked for by. */
export const STAND_PARTS = Object.freeze({
  /**
   * A folding table, `size` `[long, deep]` and `high`, metres; under a cloth of `cloth` (sRGB; `null` for a bare one) with `print` on its front that falls `drop`, and `heaps` of leaflets on it, on
   * paper of `papers`.
   */
  fairTable(faces, { size: [long, deep] = [1.6, 0.7], high = 0.74, cloth = 0x1f3f7a, print = null, drop = 0.68, heaps = 4, papers, pick }) {
    layLegs(faces, { long, deep, high });
    faces.use(SURFACE.paint, C(PLASTIC), 0.25);
    faces.slab([-long / 2, long / 2], [high - 0.035, high], [-deep / 2, deep / 2], SIDE.all);
    if (cloth !== null) layTableCloth(faces, { long, deep, high, colour: cloth, drop, print, pick });
    if (heaps) layLeaflets(faces, { long, deep, up: high + 0.005, heaps, colours: papers, pick });
  },
  /**
   * A tent on four legs, `size` `[long, deep]`: its cloth hangs a little between the ribs, `high` metres at the eaves and `rise` more at its top, with a `hem` all round; `colour` of the cloth and
   * `frame` of the tubes, sRGB. `rails` lays tubes along the ground between its legs, `walls` closes sides by name (`back`, `left`, `right`), `name` is written on the hem to the front in `ink`.
   */
  marketTent(faces, { size: [long, deep] = [3, 3], high = 2.12, rise = 0.72, hem = 0.26, colour = 0xe9e8e2, frame = 0xd9dad8, rails = false, walls = [], name = '', ink = 0x23324a, pick }) {
    const [half, back] = [long / 2, deep / 2],
      random = chanceOf(pick, 3),
      over = 0.05,
      legs = [[-1, 1], [1, 1], [1, -1], [-1, -1]], // prettier-ignore
      own = legs.map(() => random());
    faces.use(SURFACE.metal, C(frame), 0.35);
    legs.forEach(([su, so], i) => {
      const [u, out] = [su * (half - 0.03), so * (back - 0.03)],
        [nextU, nextOut] = [legs[(i + 1) % 4][0] * (half - 0.03), legs[(i + 1) % 4][1] * (back - 0.03)];
      faces.turned([u, 0, out], [[0.075, 0], [0.075, 0.008], [0.03, 0.014]], { sides: 10 }); // prettier-ignore
      pipe(faces, [u, 0.01, out], [u, high * 0.55, out], 0.024, 0.024, 9);
      pipe(faces, [u, high * 0.55, out], [u, high, out], 0.02, 0.02, 9);
      pipe(faces, [u, high - 0.02, out], [nextU, high - 0.02, nextOut], 0.013, 0.013, 6);
      // scissors under the eaves, two to a side
      for (const [from, to] of [[0, 0.5], [0.5, 1]]) {
        const on = (share, v) => [u + (nextU - u) * share, v, out + (nextOut - out) * share];
        pipe(faces, on(from, high - 0.04), on(to, high - 0.3), 0.009, 0.009, 5);
        pipe(faces, on(from, high - 0.3), on(to, high - 0.04), 0.009, 0.009, 5);
      }
      pipe(faces, [u, high, out], [0, high + rise - 0.03, 0], 0.012, 0.012, 6);
      if (rails) pipe(faces, [u, 0.03, out], [nextU, 0.03, nextOut], 0.02, 0.02, 8);
    });
    // four breadths of cloth from the top to the eaves, seen from above and, darker, from below
    const PIECES = 6,
      roof = (side, a, t) => {
        // `a` from -1 to 1 along the eaves, `t` 0 at the top and 1 at the eaves
        const [su, so, nu, no] = [[1, 0, 0, 1], [0, -1, 1, 0], [-1, 0, 0, -1], [0, 1, -1, 0]][side],
          [u, out] = [(su * a + nu) * t * (half + over), (so * a + no) * t * (back + over)],
          slack = (1 - Math.abs(a) ** 2.2) * Math.sin(Math.PI * Math.min(1, t * 1.02)) * (0.05 + 0.03 * own[side]);
        return [u, high + 0.02 + rise * (1 - t) ** 1.06 - slack - 0.035 * (1 - a * a) * t, out];
      };
    for (const isUnder of [false, true]) {
      faces.use(SURFACE.cloth, C(colour).map(n => n * (isUnder ? 0.72 : 1)), isUnder ? 0.1 : 0.3); // prettier-ignore
      for (let side = 0; side < 4; side++)
        for (let i = 0; i < PIECES; i++)
          for (let k = 0; k < PIECES; k++) {
            const [a0, a1] = [(i / PIECES) * 2 - 1, ((i + 1) / PIECES) * 2 - 1],
              [t0, t1] = [k / PIECES, (k + 1) / PIECES],
              lift = isUnder ? -0.006 : 0,
              put = (a, t) => roof(side, a, t).map((n, axis) => (axis === 1 ? n + lift : n)),
              corners = isUnder ? [put(a1, t1), put(a0, t1), put(a1, t0), put(a0, t0)] : [put(a0, t1), put(a1, t1), put(a0, t0), put(a1, t0)];
            faces.face(corners);
          }
      // its hem hangs from the eaves, waved a little at its foot
      for (let side = 0; hem && side < 4; side++)
        for (let i = 0; i < PIECES * 2; i++) {
          const at = (n, foot) => {
              const a = (n / (PIECES * 2)) * 2 - 1,
                [u, v, out] = roof(side, a, 1),
                far = 1 + (foot ? 0.006 + 0.005 * Math.sin(n * 2.4 + side) : 0) - (isUnder ? 0.002 : 0);
              return [u * far, foot ? v - hem + 0.012 * Math.sin(n * 1.7 + side * 2) : v + 0.003, out * far];
            },
            [a, b] = isUnder ? [i + 1, i] : [i, i + 1];
          faces.face([at(a, true), at(b, true), at(a, false), at(b, false)]);
        }
    }
    if (name)
      layPrint(faces, { ground: colour, words: [{ text: name, at: 0.2, high: hem * 0.52, colour: ink }] }, {
        ...{ wide: long * 0.8, high: hem * 0.8, cloth: true, wear: 0.25, pieces: [8, 1] },
        at: (x, y) => [x, high - 0.028 - 0.03 * (1 - (x / half) ** 2) - hem * 0.86 + y, (back + over) * 1.008 + 0.012],
      });
    for (const wall of walls) {
      const turn = { back: Math.PI, left: -Math.PI / 2, right: Math.PI / 2 }[wall];
      if (turn === undefined) throw new RangeError(`A tent has no wall "${wall}". It is one of back, left, right.`);
      const [wide, far] = wall === 'back' ? [long - 0.1, back - 0.02] : [deep - 0.1, half - 0.02];
      standTurned(faces, { turn }, () =>
        layPrint(faces, { ground: colour }, {
          ...{ wide, high: high - 0.05, cloth: true, wear: 0.3, back: colour, pieces: [18, 3] },
          at: (x, y) => [x, 0.04 + y, far + 0.022 * Math.sin(x * 9 + own[0] * 6) * (1 - 0.6 * (y / high))],
        }),
      );
    }
  },
  /** A banner that rolls up out of the case at its foot, `wide` and `high`, held by a pole behind it; `print` as `layPrint` takes it, `back` the colour of its other side. */
  rollUp(faces, { wide = 0.85, high = 2, print = {}, back = 0xdadbd8 }) {
    faces.use(SURFACE.steel, C(STEEL), 0.25);
    const ring = (u, share = 1) => ({ at: [u, 0.052], wide: 0.075 * share, high: 0.04 * share, square: 0.35 });
    loftFaces(faces, [ring(-wide / 2 - 0.02, 0.86), ring(-wide / 2 - 0.012), ring(wide / 2 + 0.012), ring(wide / 2 + 0.02, 0.86)], { sides: 12 });
    faces.use(SURFACE.paint, C(DARK), 0.3);
    for (const u of [-wide * 0.36, wide * 0.36]) faces.slab([u - 0.02, u + 0.02], [0, 0.014], [-0.17, 0.17], SIDE.all - SIDE.bottom);
    for (const s of [-1, 1]) faces.slab([s * (wide / 2 + 0.02) - 0.006, s * (wide / 2 + 0.02) + 0.006], [0.016, 0.09], [-0.072, 0.072], SIDE.all);
    const leans = 0.03,
      // pulled tight, its long edges curl a finger's breadth
      at = (x, y) => [x, 0.088 + y, 0.012 - (y / high) * leans - 0.016 * Math.abs(x / (wide / 2)) ** 3 * Math.sin((y / high) * Math.PI)];
    layPrint(faces, print, { wide, high: high - 0.1, at, pieces: [6, 5], back, wear: 0.1 });
    faces.use(SURFACE.steel, C(STEEL), 0.25);
    const top = high - 0.012;
    pipe(faces, [-wide / 2 - 0.004, top + 0.004, -leans + 0.01], [wide / 2 + 0.004, top + 0.004, -leans + 0.01], 0.013, 0.013, 8);
    pipe(faces, [0, 0.06, -0.03], [0, top, -leans - 0.012], 0.009, 0.007, 7);
  },
  /** A tall flag shaped like a feather, `high` metres, on a bent pole over a foot with a ring of water on it; `colour` and `second`, the band at its foot; `name` runs up it in `ink`. */
  featherFlag(faces, { high = 3.4, wide = 0.72, colour = 0xc8322b, second = 0xf2f1ec, name = '', ink = 0xffffff, pick }) {
    const random = chanceOf(pick, 6),
      turn = (random() - 0.5) * 0.5;
    faces.use(SURFACE.metal, C(DARK), 0.4);
    for (let i = 0; i < 4; i++) {
      const angle = (i * Math.PI) / 2 + 0.6;
      pipe(faces, [0, 0.03, 0], [Math.sin(angle) * 0.42, 0.012, Math.cos(angle) * 0.42], 0.012, 0.01, 6);
    }
    // a bag of water weighs it down
    faces.use(SURFACE.paint, C(TINTS.waterBag), 0.3);
    layRing(faces, [0, 0.055, 0], [0, 1, 0], { radius: 0.24, thick: 0.05, round: 22, sides: 8 });
    standTurned(faces, { turn }, () => {
      // the pole is straight to two thirds of its height and then bends over
      const bent = v => (v < high * 0.62 ? 0 : wide * ((v - high * 0.62) / (high * 0.38)) ** 2.4),
        line = [0, 0.3, 0.62, 0.72, 0.8, 0.87, 0.93, 0.97, 1].map(share => [bent(share * high), share * high, 0]);
      faces.use(SURFACE.metal, C(TINTS.flagPole), 0.2);
      line.slice(1).forEach((to, i) => pipe(faces, line[i], to, 0.014 - i * 0.001, 0.013 - i * 0.001, 7));
      const foot = 0.62,
        tall = high - foot - 0.02,
        sway = 0.06 + 0.07 * random(),
        // across it lies between the pole and its outer edge, which comes back to the pole at its foot
        at = (x, y) => {
          const v = foot + y,
            share = x / wide + 0.5,
            near = bent(v) + 0.012,
            far = Math.max(near + 0.01, wide * Math.min(1, 0.5 + (y / tall) * 2.4) + 0.02);
          return [near + (far - near) * share, v, sway * share * Math.sin(1.4 + y * 2.1 + share * 2.6)];
        };
      layPrint(faces, { ground: colour, bands: [{ from: 0, to: 0.13, colour: second }] }, { wide, high: tall, at, pieces: [6, 14], cloth: true, back: colour, wear: 0.15 });
      if (!name) return;
      // its letters stand on their side and are read with the head to the left
      const long = tall * 0.66;
      layPrint(faces, { ground: colour, words: [{ text: name, at: 0.26, high: wide * 0.4, colour: ink }] }, {
        ...{ wide: long, high: wide * 0.66, pieces: [12, 6], cloth: true, wear: 0.1 },
        at: (x, y) => at(wide * 0.36 - y, tall * 0.2 + x + long / 2).map((n, axis) => (axis === 2 ? n + 0.004 : n)),
      });
    });
  },
  /** A cloth tied by its eyelets between two poles, `long` and `high`, its foot `up` metres over the ground; `print` as `layPrint` takes it. `both` prints it on its other side as well; `posts` false where trees or walls hold it; `blown` how far the wind hollows it. */
  polesBanner(faces, { long = 4, high = 0.9, up = 2.4, print = {}, posts = true, post = 0x8d9092, blown = 0.14, back = 0xdcdbd4, both = false }) {
    const reach = long / 2 + 0.32;
    if (posts) {
      faces.use(SURFACE.concrete, C(TINTS.footing), 0.6);
      for (const s of [-1, 1]) faces.turned([s * reach, 0, 0], [[0.24, 0], [0.24, 0.16], [0.22, 0.2], [0.05, 0.22]], { sides: 18 }); // prettier-ignore
      faces.use(SURFACE.metal, C(post), 0.4);
      for (const s of [-1, 1]) {
        faces.turned([s * reach, 0.2, 0], [[0.034, 0], [0.032, up + high + 0.1], [0.02, up + high + 0.13], [0.001, up + high + 0.14]], { sides: 12 }); // prettier-ignore
      }
    }
    const sag = 0.045,
      at = (x, y) => {
        const share = x / (long / 2);
        return [x, up + y - sag * (1 - share * share), blown * (1 - share * share) * (0.35 + 0.65 * Math.sin((y / high) * Math.PI * 0.8 + 0.4)) + 0.012 * Math.sin(x * 5.1 + y * 2)];
      };
    layPrint(faces, print, { wide: long, high, at, pieces: [20, 5], cloth: true, back: both ? undefined : back, wear: 0.2 });
    // the same to whoever comes from behind
    if (both) {
      const behind = (x, y) => at(-x, y).map((n, axis) => (axis === 2 ? n - 0.004 : n));
      layPrint(faces, print, { wide: long, high, at: behind, pieces: [20, 5], cloth: true, wear: 0.2 });
    }
    faces.use(SURFACE.cloth, C(TINTS.cords), 0.4);
    for (const s of [-1, 1]) for (const y of [0.03, high / 2, high - 0.03]) pipe(faces, at(s * (long / 2 - 0.02), y), [s * reach, up + y + (y - high / 2) * 0.22, 0], 0.005, 0.005, 5);
  },
  /** A notice on a post, `high` metres to its middle, that stands on a plate and can be carried off: `size` `[wide, tall]` of its board, `print` on both sides, `post` its colour; `round` its foot is round, else square. */
  postNotice(faces, { high = 1.4, size: [wide, tall] = [0.36, 0.46], print = {}, post = 0x2b2d2f, round = false }) {
    faces.use(SURFACE.metal, C(post), 0.45);
    if (round) faces.turned([0, 0, 0], [[0.2, 0], [0.2, 0.012], [0.17, 0.028], [0.03, 0.036]], { sides: 22 }); // prettier-ignore
    else {
      faces.slab([-0.19, 0.19], [0, 0.016], [-0.19, 0.19], SIDE.all - SIDE.bottom);
      faces.turned([0, 0.016, 0], [[0.04, 0], [0.036, 0.03], [0.02, 0.05]], { sides: 12 }); // prettier-ignore
    }
    faces.turned([0, 0.02, 0], [[0.019, 0], [0.019, high + tall * 0.42]], { sides: 12 }); // prettier-ignore
    const foot = high - tall / 2;
    for (const turn of [0, Math.PI])
      standTurned(faces, { turn }, () => {
        faces.use(SURFACE.metal, C(post), 0.35);
        const rim = roundedRim(wide / 2 + 0.014, tall / 2 + 0.014, 0.022, 3);
        rim.forEach(([u, v], i) => {
          const [nu, nv] = rim[(i + 1) % rim.length];
          faces.face([[nu, high + nv, 0.021], [u, high + v, 0.021], [nu, high + nv, 0.034], [u, high + v, 0.034]]); // prettier-ignore
        });
        layPlate(faces, rim.map(([u, v]) => [u, high + v, 0.034]).reverse()); // prettier-ignore
        layPrint(faces, print, { wide, high: tall, at: (x, y) => [x, foot + y, 0.0365], wear: 0.25 });
      });
  },
  /** A folding chair of `colour` on steel legs, that faces out. */
  foldingSeat(faces, { colour = 0xe6e4dc, frame = 0x8b8f91 }) {
    faces.use(SURFACE.metal, C(frame), 0.4);
    for (const u of [-0.2, 0.2]) {
      pipe(faces, [u, 0.01, 0.2], [u, 0.84, -0.24], 0.011, 0.011, 7);
      pipe(faces, [u * 0.9, 0.01, -0.24], [u * 0.9, 0.44, 0.13], 0.011, 0.011, 7);
    }
    for (const [v, out] of [[0.06, 0.175], [0.06, -0.2]]) pipe(faces, [-0.19, v, out], [0.19, v, out], 0.009, 0.009, 6); // prettier-ignore
    faces.use(SURFACE.paint, C(colour), 0.25);
    // two sheets, each seen from both its sides: the seat, a little hollow from front to back, and the rest
    const sheet = (rows, [over, under]) =>
      rows.slice(1).forEach((to, i) => {
        const at = (u, [v, out], [up, fore]) => [u, v + up, out + fore],
          [a, b] = [rows[i], to];
        faces.face([at(-0.2, a, over), at(0.2, a, over), at(-0.2, b, over), at(0.2, b, over)]);
        faces.face([at(0.2, a, under), at(-0.2, a, under), at(0.2, b, under), at(-0.2, b, under)]);
      });
    sheet([[0.44, 0.2], [0.452, 0.12], [0.442, -0.06], [0.452, -0.17]], [[0.012, 0], [-0.006, 0]]); // prettier-ignore
    sheet([0.62, 0.84].map(v => [v, -0.252 + (0.84 - v) * 0.52]), [[0, 0.018], [0, 0.006]]); // prettier-ignore
  },
  /** A loudspeaker on a tripod, its middle `up` metres over the ground, that sounds outwards. */
  speaker(faces, { up = 1.55, wide = 0.34, colour = 0x1f2123 }) {
    const tall = wide * 1.65,
      deep = wide * 0.85;
    faces.use(SURFACE.metal, C(TINTS.tripod), 0.4);
    for (let i = 0; i < 3; i++) {
      const angle = (i / 3) * Math.PI * 2 + 0.5;
      pipe(faces, [0, 0.62, 0], [Math.sin(angle) * 0.48, 0.01, Math.cos(angle) * 0.48], 0.012, 0.012, 6);
    }
    pipe(faces, [0, 0.35, 0], [0, up - tall / 2, 0], 0.019, 0.017, 9);
    faces.use(SURFACE.paint, C(colour), 0.35);
    const ring = (v, share, out = 0) => ({ at: [0, v, out], wide: (deep / 2) * share, high: (wide / 2) * share, tilt: Math.PI / 2, square: 0.82 });
    loftFaces(faces, [ring(up - tall / 2, 0.05), ring(up - tall / 2, 0.95), ring(up - tall / 2 + 0.012, 1), ring(up + tall / 2 - 0.012, 1), ring(up + tall / 2, 0.95), ring(up + tall / 2, 0.05)], { sides: 16 });
    faces.use(SURFACE.felt, C(TINTS.grille), 0.4);
    faces.panel(-wide * 0.43, up - tall * 0.45, wide * 0.43, up + tall * 0.45, deep / 2 + 0.004);
    faces.use(SURFACE.metal, C(TINTS.cones), 0.2);
    for (const [v, r] of [[-0.18, 0.36], [0.26, 0.16]]) layRound(faces, [0, up + v * tall, deep / 2 + 0.005], [0, 0, 1], [[r * wide, 0], [r * wide * 0.96, 0.006], [r * wide * 0.3, 0.001], [0.001, 0.004]], 20); // prettier-ignore
  },
}); // prettier-ignore
