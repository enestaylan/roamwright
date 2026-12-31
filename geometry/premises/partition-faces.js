/**
 * What parts two rooms and is looked through: a wall of glass between posts, with solid panels at its foot if it is told
 * some, and a row of framed windows in a plain wall. Each half is built by the room that looks at it.
 *
 * ```js
 * // offices behind oak frames: boards to the elbow, glass over them, a rail at the head of the door
 * const sides = { hall: { glass: { of: 'wood', colour: 0x8a4f2c, every: 0.8, rails: [2.1], panel: { high: 0.95 } } } };
 * // a study room with one framed window beside its door
 * const booth = { hall: { windows: { sill: 0.95, head: 2, wide: 1.1, frame: { colour: 0x7a3d22 } } } };
 * ```
 *
 * @level part
 * @module
 */
import { leftOf } from '../../math/plane/shared-edges.js';
import { SIDE, SURFACE } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';
import { wallRound } from './wall-round.js';

const BAR = 0.04, // metres a bar of a glass wall stands out of the panes, to each side
  PANEL = 0.022, // and a panel between them, so that the bars throw a line of shade on it
  FOOT = 0.1, // metres: the rail along the floor
  PROUD = 0.016; // metres the frame of a window in a wall stands before the plaster

/** The usual wall of glass between two rooms. `colour` is the building's own for its bars where none is told. */
export const GLASS_WALL = Object.freeze({ of: 'metal', wear: 0.15, every: 1.5, post: 0.05, rails: Object.freeze([]), panel: null });

const dress = (faces, { of, colour, wear = 0.2 }) => faces.use(SURFACE[of], C(colour), wear, 0);

/**
 * The half of a glass wall that looks into one room.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces Set on the wall, its panes at 0 and the room before it.
 * @param {object} o
 * @param {number[]} o.across Metres along it. @param {number[]} o.up And up.
 * @param {object[]} o.holes Of them its doors are kept free.
 * @param {object} [o.look] Words over `GLASS_WALL`: `rails` in metres over the foot, `panel: { high, of, colour }` boards up to there.
 * @param {number} o.colour The bars' own, where `look` says none.
 * @param {import('../builder/city-surface.js').CityFaces | null} o.panes Takes the glass; null in the second of its rooms.
 */
export function buildGlassWall(faces, { across: [u0, u1], up: [v0, v1], holes, look, colour, panes }) {
  const { every, post: thick, rails, panel, ...bars } = { ...GLASS_WALL, colour, ...look },
    doors = holes.filter(({ kind }) => kind === 'door').sort((a, b) => a.u0 - b.u0),
    count = Math.max(1, Math.round((u1 - u0) / every)),
    step = (u1 - u0) / count,
    barred = u => doors.find(door => u > door.u0 - 0.02 && u < door.u1 + 0.02),
    free = (low, high) => leftOf(u0, u1, doors.filter(door => door.v0 < high && door.v1 > low).map(door => ({ from: door.u0, to: door.u1 }))), // prettier-ignore
    glazed = v0 + (panel?.high ?? 0);
  dress(faces, bars);
  const post = (u, low) => faces.slab([u - thick / 2, u + thick / 2], [low, v1], [0, BAR], SIDE.front + SIDE.left + SIDE.right),
    rail = (low, high) => {
      for (const { from, to } of free(low, high))
        if (to - from > 0.01) faces.slab([from, to], [low, high], [0, BAR], SIDE.front + SIDE.top + SIDE.bottom);
    };
  for (let i = 0; i <= count; i++) {
    const u = Math.max(u0 + thick / 2, Math.min(u1 - thick / 2, u0 + step * i));
    post(u, barred(u)?.v1 ?? v0);
  }
  for (const door of doors) for (const u of [door.u0, door.u1]) post(u, v0);
  rail(v1 - thick, v1);
  rail(v0, v0 + FOOT);
  for (const at of [...rails, ...(panel ? [panel.high] : [])]) rail(v0 + at - thick / 2, v0 + at + thick / 2);
  for (const door of doors) faces.slab([door.u0, door.u1], [door.v1, door.v1 + thick], [0, BAR], SIDE.front + SIDE.top + SIDE.bottom);
  if (panel) {
    dress(faces, { ...bars, ...panel });
    for (const { from, to } of free(v0, glazed)) faces.slab([from, to], [v0 + FOOT, glazed], [0, PANEL], SIDE.front);
  }
  if (panes) wallRound(panes, { across: [u0, u1], up: [glazed, v1], holes: doors });
}

/**
 * The half of a window in an inner wall that looks into one room: its lining, its frame on the plaster and its bars.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces Set on the wall's middle, the room before it.
 * @param {object} hole Of `windowsBetween`, in metres along the wall and up.
 * @param {number} hole.u0 Its left side. @param {number} hole.u1 Its right side.
 * @param {number} hole.v0 Its foot. @param {number} hole.v1 Its head.
 * @param {number[]} hole.panes How many columns and rows of panes.
 * @param {object} hole.frame `{ of, colour, wear, wide, bar }`, `wide` and `bar` in metres.
 * @param {number} out Metres from the wall's middle to its face.
 * @param {import('../builder/city-surface.js').CityFaces | null} panes Takes the glass; null in the second of its rooms.
 */
export function buildInnerWindow(faces, { u0, u1, v0, v1, panes: [columns, rows], frame }, out, panes) {
  const { wide, bar } = frame,
    face = out + PROUD,
    bars = SIDE.front + SIDE.left + SIDE.right + SIDE.top + SIDE.bottom;
  dress(faces, frame);
  // the lining is the inside of the frame's own four boards, which reach back to the glass
  faces.slab([u0 - wide, u0], [v0 - wide, v1 + wide], [0, face], SIDE.front + SIDE.left + SIDE.right);
  faces.slab([u1, u1 + wide], [v0 - wide, v1 + wide], [0, face], SIDE.front + SIDE.left + SIDE.right);
  faces.slab([u0, u1], [v1, v1 + wide], [0, face], SIDE.front + SIDE.top + SIDE.bottom);
  faces.slab([u0, u1], [v0 - wide, v0], [0, face], SIDE.front + SIDE.top + SIDE.bottom);
  const cut = (from, to, many) => Array.from({ length: many - 1 }, (_, i) => from + ((to - from) * (i + 1)) / many);
  for (const u of cut(u0, u1, columns)) faces.slab([u - bar / 2, u + bar / 2], [v0, v1], [0, BAR / 2], bars);
  for (const v of cut(v0, v1, rows)) faces.slab([u0, u1], [v - bar / 2, v + bar / 2], [0, BAR / 2 - 0.004], bars);
  if (panes) wallRound(panes, { across: [u0, u1], up: [v0, v1], holes: [] });
}
