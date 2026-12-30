/**
 * The bowl that hangs over an open stage and throws the sound back to the rows: rings of boards one under the other, stepping down and back to the stage's opening, with lamps let into
 * them, battens, and a broad band round its rim. Worker-safe.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { acousticCanopy } from 'roamwright/geometry/towns/acoustic-canopy.js';
 *
 * const faces = new CityFaces();
 * acousticCanopy(faces, { at: [0, 9, 0], radius: 6 }); // its back is towards +x
 * ```
 *
 * @level part
 * @need a sound shell, a canopy of wood over a stage or a bandstand, a ceiling in stepped rings with lamps
 * @module
 */
import { SURFACE, wallFrame } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';

/** What a canopy is that does not say; metres. */
export const ACOUSTIC_CANOPY = Object.freeze({
  /** The middle of its upper rim. */
  at: Object.freeze([0, 9, 0]),
  radius: 8.7,
  /** How high its rim's band is, and how much farther in the band's foot stands. */
  band: 1.5,
  lean: 0.55,
  /** Its rings from the rim in, how far the last one lies under the band, and its radius as a share of the first's. */
  rings: 4,
  drop: 3.4,
  inner: 0.42,
  /** How far the innermost ring's middle lies behind the rim's: the bowl opens forward. */
  back: 4.2,
  /** Metres it rises towards its open side for each metre along: it leans back over the stage. */
  tilt: 0,
  /** The height of the step from one ring to the next. */
  step: 0.24,
  /** The breadth of a board, and the lamps to a ring's metre. */
  board: 0.55,
  lamps: 0.42,
  battens: 0.36,
  /** What its rings are laid with: `boards` of sawn wood, or smooth `sheets` with a thin seam between two. */
  laid: 'boards',
  wood: 0xc79a58,
  rim: 0xb99a68,
  seams: 0x5c4426,
  glow: 0xffe2ae,
  /** The ring a lamp sits in. */
  lampRing: 0x1b1a19,
  top: 0x6d6a63,
  sides: 72,
});

const BOARD = 0.13, // metres the wood of a town's faces has to a board
  SHEET = 0.9, // and its panels to a sheet
  FLAT = Object.freeze({ x: 0, y: 0, z: 0, ax: 1, az: 0, nx: 0, nz: 1 });

/**
 * Builds it; its open side looks towards -x.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces
 * @param {Partial<typeof ACOUSTIC_CANOPY>} [options] Changes to {@link ACOUSTIC_CANOPY}.
 * @returns {{ rings: { x: number, y: number, z: number, radius: number }[], lamps: number[][] }} The edge of each ring from the rim's foot in, and `[x, y, z]` of each lamp.
 */
export function acousticCanopy(faces, options = {}) {
  const told = { ...ACOUSTIC_CANOPY, ...options },
    [cx, top, cz] = told.at,
    foot = top - told.band,
    first = told.radius - told.lean,
    edges = Array.from({ length: told.rings + 1 }, (_, i) => {
      const share = i / told.rings;
      return { x: cx + told.back * share, z: cz, y: foot - told.drop * share ** 0.9, radius: first * (1 - (1 - told.inner) * share) };
    }),
    isSheets = told.laid === 'sheets',
    skin = isSheets ? SURFACE.panel : SURFACE.wood,
    seam = isSheets ? SHEET : BOARD,
    laid = (across, along) => (isSheets ? [along, across] : [across, along]),
    leant = ([x, y, z]) => [x, y - (x - cx) * told.tilt, z],
    on = ({ x, y, z, radius }, turn, up = 0) => leant([x + Math.cos(turn) * radius, y + up, z + Math.sin(turn) * radius]),
    lamps = [];
  faces.place(wallFrame([0, 0], [1, 0], 0).frame);
  // a ring's sheet between two edges, seen from under it or from without; `u` counts boards
  function sheet(low, high, looks, { upLow = 0, upHigh = 0, run = [0, 1] } = {}) {
    for (let i = 0; i < told.sides; i++) {
      const [a, b] = [i, i + 1].map(k => (k / told.sides) * Math.PI * 2),
        u = angle => ((angle * told.radius) / told.board) * seam;
      faces.face(
        [on(low, b, upLow), on(low, a, upLow), on(high, b, upHigh), on(high, a, upHigh)],
        [laid(u(b), run[0]), laid(u(a), run[0]), laid(u(b), run[1]), laid(u(a), run[1])],
        [b, a, b, a].map(looks),
      );
    }
  }
  const outward = tilt => angle => [Math.cos(angle), tilt, Math.sin(angle)];
  faces.use(SURFACE.render, C(told.rim), 0.25, 21); // smooth and painted
  sheet(edges[0], { x: cx, y: top, z: cz, radius: told.radius }, outward(-told.lean / told.band), { run: [0, told.band] });
  faces.use(SURFACE.metal, C(told.top), 0.5, 3);
  sheet({ x: cx, y: top, z: cz, radius: told.radius }, { x: cx, y: top + 0.12, z: cz, radius: 0.01 }, () => [0, 1, 0]);
  for (let i = 0; i < told.rings; i++) {
    const [outer, inner] = [edges[i], edges[i + 1]],
      slope = (outer.y - inner.y) / Math.max(0.1, outer.radius - inner.radius);
    // the boards; the way they look goes down, and in towards the middle where they rise outward
    faces.use(skin, C(told.wood), 0.22, 30 + i * 9);
    const raised = { ...inner, y: inner.y + told.step };
    sheet(raised, outer, angle => [Math.cos(angle) * slope * 0.5, -1, Math.sin(angle) * slope * 0.5], {
      run: [0, outer.radius - inner.radius],
    });
    faces.use(isSheets ? SURFACE.render : SURFACE.wood, C(told.seams).map((value, k) => (value + C(told.wood)[k]) / 2), 0.3, 40); // prettier-ignore
    sheet(inner, raised, outward(0), { run: [0, told.step] });
    // what is let into the ring and what stands on it
    const middle = { x: (outer.x + inner.x) / 2, z: cz, radius: (outer.radius + inner.radius) / 2 },
      count = Math.max(6, Math.round(middle.radius * Math.PI * 2 * told.lamps)),
      heightAt = share => outer.y + (raised.y - outer.y) * share;
    for (let k = 0; k < count; k++) {
      const angle = ((k + (i % 2) / 2) / count) * Math.PI * 2;
      lamp(on({ ...middle, y: heightAt(0.5) }, angle));
      if (k % 2 && i < told.rings) batten(outer, raised, ((k + 0.5 + (i % 2) / 2) / count) * Math.PI * 2);
    }
  }
  // the ceiling within the last ring
  const last = edges.at(-1);
  faces.use(skin, C(told.wood), 0.2, 77);
  disc(last, last.y, last.radius);
  for (let row = -2; row <= 2; row++)
    for (let k = -2; k <= 2; k++) {
      const [x, z] = [row * last.radius * 0.33, k * last.radius * 0.33];
      if (Math.hypot(x, z) < last.radius * 0.85) lamp(leant([last.x + x, last.y, last.z + z]));
    }
  faces.place(FLAT);
  return { rings: edges, lamps };

  // a level sheet seen from below
  function disc({ x, z }, y, radius, parts = 48) {
    for (let i = 0; i < parts; i++) {
      const [a, b] = [i, i + 1].map(k => (k / parts) * Math.PI * 2),
        [p, q] = [a, b].map(angle => leant([x + Math.cos(angle) * radius, y, z + Math.sin(angle) * radius])),
        middle = leant([x, y, z]),
        scale = seam / told.board;
      faces.face([middle, p, middle, q], [middle, p, middle, q].map(([, , pz], n) => laid(pz * scale, [x, p[0], x, q[0]][n])), Array(4).fill([0, -1, 0])); // prettier-ignore
    }
  }
  // a lamp's place is on the boards already: what is told of it is not leant again
  function lamp([x, given, z]) {
    const y = given + (x - cx) * told.tilt;
    lamps.push([x, given, z]);
    faces.use(SURFACE.metal, C(told.lampRing), 0.2, 5);
    ringDown(x, y - 0.035, z, 0.23, 0.14);
    faces.use(SURFACE.lamp, C(told.glow), 0.1, 5);
    disc({ x, z }, y - 0.03, 0.15, 12);
  }
  // a dark collar that stands a little out of the boards
  function ringDown(x, y, z, radius, inner) {
    const parts = 14;
    for (let i = 0; i < parts; i++) {
      const [a, b] = [i, i + 1].map(k => (k / parts) * Math.PI * 2),
        at = (angle, r, up = 0) => leant([x + Math.cos(angle) * r, y + up, z + Math.sin(angle) * r]);
      faces.face([at(a, inner), at(a, radius), at(b, inner), at(b, radius)], null, Array(4).fill([0, -1, 0])); // prettier-ignore
      faces.face([at(b, radius), at(a, radius), at(b, radius, 0.12), at(a, radius, 0.12)], null, [b, a, b, a].map(angle => [Math.cos(angle), 0, Math.sin(angle)])); // prettier-ignore
    }
  }
  function batten(outer, inner, angle) {
    const [a, b] = [on(outer, angle), on(inner, angle)],
      at = share => a.map((value, axis) => value + (b[axis] - value) * share - (axis === 1 ? 0.07 : 0));
    faces.use(SURFACE.wood, C(told.seams), 0.25, 12);
    faces.bar(at(0.5 - told.battens), at(0.5 + told.battens), 0.045);
  }
}
