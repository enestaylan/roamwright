/**
 * What is fixed along the walls of a room: the skirting at their foot, the line that ends a painted band, the battens that run along it one over another, and the casings round their doorways. Worker-safe.
 *
 * ```js
 * const faces = new CityFaces(),
 *   door = { u0: 2, u1: 3, v0: 0, v1: 2.1, kind: 'door' };
 * faces.place({ x: 0, y: 0, z: 0, ax: 1, az: 0, nx: 0, nz: 1 });
 * trimWall(faces, { across: [0, 6], foot: 0, holes: [door], skirting: { high: 0.1, colour: 0x5d5a55 }, casing: { wide: 0.09, colour: 0x6b4a30 } });
 * ```
 *
 * @level part
 * @need a skirting, a line along a painted wall, battens or grooves along the walls of a hall, a frame round a doorway
 * @module
 */
import { SIDE, SURFACE } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';
import { stuffOver } from '../builder/stuff-seeds.js';

/** How they are where they do not say, metres and sRGB: `out` is how far each stands from its wall. */
export const WALL_TRIM = Object.freeze({
  skirting: Object.freeze({ high: 0.1, out: 0.014, surface: 'paint', colour: 0x77746d, wear: 0.4 }),
  line: Object.freeze({ high: 0.04, out: 0.008, surface: 'paint', colour: 0x5f5c56, wear: 0.2 }),
  lines: Object.freeze({ from: 0.6, every: 0.6, many: 4, high: 0.03, out: 0.02, surface: 'paint', colour: 0xe4ddcc, wear: 0.1 }),
  casing: Object.freeze({ wide: 0.08, out: 0.022, surface: 'paint', colour: 0xd8d5cc, wear: 0.25 }),
});

const BESIDE = 0.06, // metres beside a doorway that its door's own frame takes, where it has no casing
  LEAST = 0.02, // metres: what is shorter is left out
  ENDS = SIDE.all - SIDE.bottom;

const rowOfLines = ({ from, every, many, ...line }) => Array.from({ length: many }, (_, i) => ({ ...line, at: from + i * every }));

// The stretches of a wall that no hole takes at this height, each hole wider by a casing.
function freeRuns([u0, u1], holes, [low, high], beside) {
  const runs = [];
  let left = u0;
  for (const hole of holes.filter(({ v0, v1 }) => v0 < high && v1 > low).sort((a, b) => a.u0 - b.u0)) {
    if (hole.u0 - beside(hole) - left > LEAST) runs.push([left, hole.u0 - beside(hole)]);
    left = Math.max(left, hole.u1 + beside(hole));
  }
  if (u1 - left > LEAST) runs.push([left, u1]);
  return runs;
}

/**
 * What runs along a wall, each with how high over the floor its lower edge is: the words of {@link trimWall}, with what they leave unsaid.
 *
 * @param {{ wall?: object, skirting?: object | true, line?: object, lines?: object }} told
 * @returns {{ at: number, high: number, out: number, surface: string, colour: number, wear: number }[]}
 */
export const trimsAlong = ({ wall, skirting, line, lines }) => [
  ...(skirting ? [{ ...stuffOver(stuffOver(WALL_TRIM.skirting, wall), skirting === true ? null : skirting), at: 0 }] : []),
  ...(line ? [{ ...WALL_TRIM.line, ...line }] : []),
  ...(lines ? rowOfLines(stuffOver(stuffOver(WALL_TRIM.lines, wall), lines)) : []),
];

/**
 * Builds them, the wall's frame being set.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces
 * @param {object} o
 * @param {number[]} o.across `[u0, u1]`, metres along the wall. @param {number} o.foot The height of the floor before it.
 * @param {{ u0: number, u1: number, v0: number, v1: number, kind?: string, goesUp?: boolean }[]} [o.holes=[]] Those of `kind: 'window'` have no casing, and one that `goesUp` none over it.
 * @param {number} [o.out=0] How far out of the frame the wall's face stands, metres.
 * @param {number} [o.step=Infinity] The longest piece of one, metres, for a light that is told by the corner.
 * @param {object} [o.wall] What the wall is of, `{ surface, colour, wear }`: a skirting that does not say otherwise is of the same.
 * @param {object | true} [o.skirting] Each as {@link WALL_TRIM}, with what is otherwise; none if not given.
 * @param {object} [o.line] With `at`, how high over the floor it runs.
 * @param {object} [o.lines] `{ from, every, many, high, out }`: so many lines one over another, the lowest `from` metres over the floor, of the wall's own stuff unless told.
 * @param {object} [o.casing]
 */
export function trimWall(faces, { across, foot, holes = [], out = 0, step = Infinity, wall, skirting, line, lines, casing }) {
  const frame = casing && { ...WALL_TRIM.casing, ...casing },
    beside = ({ kind }) => (kind === 'window' ? 0 : (frame?.wide ?? BESIDE)),
    stuff = ({ surface, colour, wear }) => faces.use(SURFACE[surface], C(colour), wear, 0),
    along = (told, low) => {
      stuff(told);
      for (const [from, to] of freeRuns(across, holes, [low, low + told.high], beside)) {
        const count = Number.isFinite(step) ? Math.max(1, Math.ceil((to - from) / step)) : 1;
        for (let i = 0; i < count; i++)
          faces.slab(
            [from + ((to - from) * i) / count, from + ((to - from) * (i + 1)) / count],
            [low, low + told.high],
            [out, out + told.out],
            ENDS,
          );
      }
    };
  for (const { at, ...told } of trimsAlong({ wall, skirting, line, lines })) along(told, foot + at);
  if (!frame) return;
  stuff(frame);
  const deep = [out, out + frame.out];
  for (const { u0, u1, v0, v1, kind, goesUp } of holes) {
    if (kind === 'window' || v0 > foot + LEAST || u1 <= across[0] || u0 >= across[1]) continue;
    // A jamb continuing through a floor needs no cap in the plane of that floor.
    const top = v1 + frame.wide,
      sides = goesUp ? ENDS - SIDE.top : ENDS;
    faces.slab([u0 - frame.wide, u0], [foot, v1], deep, sides);
    faces.slab([u1, u1 + frame.wide], [foot, v1], deep, sides);
    if (goesUp) continue; // through the storey over it
    faces.slab([u0 - frame.wide, u1 + frame.wide], [v1, top], deep, SIDE.all);
  }
}
