/**
 * What stands about a stage while it is made ready and when it is played on: cases on castors with metal edges, monitors that lie before a singer, a stand for the notes. Kinds of `buildFitting`,
 * beside its `speaker` and `coil`. Worker-safe.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { STAGE_THINGS } from 'roamwright/geometry/towns/stage-things.js';
 * import { buildFitting } from 'roamwright/geometry/towns/street-fittings.js';
 *
 * const faces = new CityFaces(),
 *   at = { y: 1, z: 0, ax: 1, az: 0, pick: 0.4 };
 * buildFitting(faces, { ...at, kind: 'flightCase', x: 0, size: [1.2, 0.6, 0.8] });
 * buildFitting(faces, { ...at, kind: 'stageMonitor', x: 2 });
 * buildFitting(faces, { ...at, kind: 'musicStand', x: 3, up: 0.95 });
 * console.log(Object.keys(STAGE_THINGS)); // all there are
 * ```
 *
 * @level part
 * @need a flight case, a stage monitor, a music stand, things for a concert, a stage that is being set up
 * @module
 */
import { layRound } from '../builder/city-round.js';
import { layPlate } from '../builder/city-soft.js';
import { SIDE, SURFACE } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';

const TINTS = { castor: 0x17191b, tyre: 0x2f5fa0, butterfly: 0x8f9598, paper: 0xf1eee4 }; // sRGB, of what no row tells

const pipe = (faces, from, to, thick, sides = 7) => {
  const way = to.map((value, i) => value - from[i]);
  layRound(faces, from, way, [[thick, 0], [thick, Math.hypot(...way)]], sides); // prettier-ignore
};

/** Their makers by name, each told `faces`, its frame set, and the row it was asked for by. */
export const STAGE_THINGS = Object.freeze({
  /** A case with metal edges on four castors: `size` `[wide, deep, high]` without them, `colour` of its boards, `edge` of its angles. */
  flightCase(faces, { size: [wide, deep, high] = [1.1, 0.6, 0.72], colour = 0x23262a, edge = 0xb7bbbd }) {
    const [half, out, foot] = [wide / 2, deep / 2, 0.15],
      top = foot + high,
      rim = 0.022,
      lid = top - Math.min(0.2, high * 0.3);
    faces.use(SURFACE.metal, C(TINTS.castor), 0.4);
    for (const u of [-half + 0.12, half - 0.12]) for (const o of [-out + 0.11, out - 0.11]) faces.slab([u - 0.03, u + 0.03], [0.1, foot], [o - 0.03, o + 0.03], SIDE.all); // prettier-ignore
    faces.use(SURFACE.paint, C(TINTS.tyre), 0.4);
    for (const u of [-half + 0.12, half - 0.12]) for (const o of [-out + 0.11, out - 0.11]) layRound(faces, [u - 0.018, 0.05, o], [1, 0, 0], [[0, 0], [0.05, 0], [0.05, 0.036], [0, 0.036]], 12); // prettier-ignore
    faces.use(SURFACE.paint, C(colour), 0.35);
    faces.slab([-half + 0.004, half - 0.004], [foot + 0.004, top - 0.004], [-out + 0.004, out - 0.004], SIDE.all);
    // the angles along its edges, and the pair of them where the lid closes
    faces.use(SURFACE.metal, C(edge), 0.3);
    for (const u of [-half, half - rim]) for (const o of [-out, out - rim]) faces.slab([u, u + rim], [foot, top], [o, o + rim], SIDE.all); // prettier-ignore
    for (const v of [foot, lid - rim, top - rim]) {
      for (const o of [-out, out - rim]) faces.slab([-half + rim, half - rim], [v, v + rim], [o, o + rim], SIDE.all);
      for (const u of [-half, half - rim]) faces.slab([u, u + rim], [v + 0.0005, v + rim - 0.0005], [-out + rim, out - rim], SIDE.all);
    }
    faces.use(SURFACE.metal, C(TINTS.butterfly), 0.3);
    for (const u of [-wide * 0.28, wide * 0.28]) faces.slab([u - 0.05, u + 0.05], [lid - 0.07, lid + 0.03], [out, out + 0.008]);
  },
  /** A loudspeaker that lies before whoever plays and sounds up at them, out of its frame. */
  stageMonitor(faces, { wide = 0.6, colour = 0x1b1d1f, grille = 0x2b2e31 }) {
    const [half, deep, high] = [wide / 2, wide * 0.72, wide * 0.55],
      // its side: flat below, steep behind, leaning back to the front
      side = [[deep / 2, 0], [deep / 2, high * 0.2], [-deep * 0.18, high], [-deep / 2, high * 0.86], [-deep / 2, 0]], // prettier-ignore
      at = (u, [out, v]) => [u, v, out];
    faces.use(SURFACE.paint, C(colour), 0.4);
    side.slice(1).forEach((to, i) => faces.face([at(-half, side[i]), at(half, side[i]), at(-half, to), at(half, to)]));
    layPlate(faces, side.map(point => at(half, point))); // prettier-ignore
    layPlate(faces, side.map(point => at(-half, point)).reverse()); // prettier-ignore
    faces.use(SURFACE.felt, C(grille), 0.3);
    const [a, b] = [side[1], side[2]],
      long = Math.hypot(b[0] - a[0], b[1] - a[1]),
      out = [(b[1] - a[1]) / long, (a[0] - b[0]) / long].map(value => value * 0.004),
      on = share => a.map((value, i) => value + (b[i] - value) * share + out[i]);
    faces.face([at(-half + 0.03, on(0.06)), at(half - 0.03, on(0.06)), at(-half + 0.03, on(0.94)), at(half - 0.03, on(0.94))]);
  },
  /** A stand for the notes, its desk `up` metres high at its foot and leaning back from who reads, who stands out of its frame; `sheets` of paper lie on it. */
  musicStand(faces, { up = 0.92, colour = 0x23262a, desk = colour, sheets = 2 }) {
    faces.use(SURFACE.metal, C(colour), 0.35);
    for (let i = 0; i < 3; i++) {
      const angle = (i / 3) * Math.PI * 2 + 0.3;
      pipe(faces, [0, 0.24, 0], [Math.sin(angle) * 0.27, 0.012, Math.cos(angle) * 0.27], 0.008);
    }
    pipe(faces, [0, 0.1, 0], [0, up + 0.12, -0.03], 0.011);
    const lean = 0.42,
      at = (u, along, off) => [u, up + along * Math.cos(lean) + off * Math.sin(lean), -along * Math.sin(lean) + off * Math.cos(lean)],
      board = (u0, u1, v0, v1, off, thick) => {
        faces.face([at(u0, v0, off), at(u1, v0, off), at(u0, v1, off), at(u1, v1, off)]);
        if (thick) faces.face([at(u1, v0, off - thick), at(u0, v0, off - thick), at(u1, v1, off - thick), at(u0, v1, off - thick)]);
      };
    faces.use(SURFACE.paint, C(desk), 0.3);
    board(-0.25, 0.25, 0, 0.34, 0, 0.006);
    faces.face([at(-0.25, 0, 0.05), at(0.25, 0, 0.05), at(-0.25, 0, 0), at(0.25, 0, 0)]);
    faces.face([at(-0.25, 0, 0), at(0.25, 0, 0), at(-0.25, 0, 0.05), at(0.25, 0, 0.05)]);
    faces.use(SURFACE.paint, C(TINTS.paper), 0.1);
    for (let i = 0; i < sheets; i++) {
      const u = (i - (sheets - 1) / 2) * 0.222;
      board(u - 0.108, u + 0.108, 0.006, 0.306, 0.003 + 0.0004 * i, 0);
    }
  },
});
