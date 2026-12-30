/**
 * Windows in a wall at which one is served from within: tickets before a theatre, a stadium, a station or a museum, change at a kiosk. Each has a frame, a stone shelf with a hollow to pass money
 * under the glass, a round of holes to speak through, a shutter that is up, half down or shut, and a board over them all with a name. A kind of `buildFitting`; its back is at the frame's origin,
 * so that it stands on a wall and needs no opening in it. Worker-safe.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { buildFitting } from 'roamwright/geometry/towns/street-fittings.js';
 * import { ticketWindowPlan } from 'roamwright/geometry/towns/ticket-windows.js';
 *
 * const faces = new CityFaces(),
 *   windows = { open: [1, 0.4, 0], wide: 0.9, between: 0.3 };
 * buildFitting(faces, { kind: 'ticketWindow', x: 0, y: 0, z: 0, ax: 1, az: 0, pick: 0.4, name: 'TICKETS', ...windows });
 * const [first] = ticketWindowPlan(windows).at; // centre of the open window relative to the row
 * ```
 *
 * @level part
 * @need a ticket window, a box office, a counter in a wall, a hatch one is served at
 * @module
 */
import { layRound } from '../builder/city-round.js';
import { softBox } from '../builder/city-soft.js';
import { SIDE, SURFACE } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';
import { layPrint } from './printed-face.js';

/** What a row of ticket windows is that does not say: metres, colours sRGB, `glow` linear light. */
export const TICKET_WINDOW = Object.freeze({
  open: Object.freeze([1, 1]), // one number to a window, from the left: how far its shutter is up, 0 shut to 1
  wide: 0.86, // of one window's glass
  high: 0.82,
  sill: 1.04, // of the shelf over the ground
  between: 0.34, // from one window's glass to the next
  name: '', // over them; no board without one
  numbers: true, // whether each has its number over it
  frame: 0x6f767a,
  shelf: 0xb9ab95,
  shutter: 0xb4b9bb,
  board: 0x2b3338,
  ink: 0xf2efe6,
  behind: 0x3a3f40, // the room behind the glass
  glow: Object.freeze([1, 0.86, 0.62]), // and its lamp
});

const RAIL = 0.055, // the frame's breadth
  DEEP = 0.12, // how far it stands out of the wall
  SLAT = 0.075, // of a shutter
  BOARD = 0.34;

/**
 * @param {Partial<typeof TICKET_WINDOW>} [o] Each entry of `open` gives one shutter's opening from 0 (closed) to 1 (fully raised).
 *   `wide` is the width of each pane and `between` is the gap from one pane to the next, both in metres.
 * @returns {{ wide: number, at: number[] }} The overall width including frames and the offset of each window centre from the middle of the row, in metres.
 */
export function ticketWindowPlan({ open = TICKET_WINDOW.open, wide = TICKET_WINDOW.wide, between = TICKET_WINDOW.between } = {}) {
  const step = wide + between;
  return { wide: open.length * step - between + 2 * RAIL, at: open.map((_, i) => (i - (open.length - 1) / 2) * step) };
}

// One window, its glass from `u0` to `u1` and from `v0` to `v1`.
function layWindow(faces, { u0, u1, v0, v1, up, look, number }) {
  const { frame, shelf, shutter, behind, glow, board, ink } = look,
    middle = (u0 + u1) / 2,
    foot = v1 - (v1 - v0) * (1 - up); // of the shutter
  faces.use(SURFACE.paint, C(frame), 0.3);
  for (const [a, b] of [[u0 - RAIL, u0], [u1, u1 + RAIL]]) faces.slab([a, b], [v0 - RAIL, v1 + RAIL], [0, DEEP]); // prettier-ignore
  for (const [a, b] of [[v0 - RAIL, v0], [v1, v1 + RAIL]]) faces.slab([u0, u1], [a, b], [0, DEEP]); // prettier-ignore
  if (up > 0) {
    // the room behind, its lamp under its ceiling, and the glass's lower rail with the hollow under it
    faces.use(SURFACE.paint, C(behind), 0.2);
    faces.panel(u0, v0, u1, v1, 0.012);
    const lamp = Math.min(foot, v1 - 0.05);
    if (lamp > v1 - 0.12) {
      faces.use(SURFACE.lamp, glow, 0);
      faces.panel(u0 + 0.12, v1 - 0.12, u1 - 0.12, lamp, 0.016);
    }
    faces.use(SURFACE.steel, C(shutter), 0.3);
    for (const [a, b] of [[u0, middle - 0.16], [middle + 0.16, u1]]) faces.slab([a, b], [v0, v0 + 0.035], [0.012, 0.06]); // prettier-ignore
    // a round plate with its holes to speak through
    if (foot > v0 + 0.5) {
      layRound(faces, [middle, v0 + 0.4, 0.03], [0, 0, 1], [[0.075, 0], [0.075, 0.008], [0.068, 0.012], [0, 0.012]], 20); // prettier-ignore
      faces.use(SURFACE.metal, C(behind), 0.2);
      for (let i = 0; i < 7; i++) {
        const [turn, r] = [(i / 6) * Math.PI * 2, i === 6 ? 0 : 0.042];
        layRound(faces, [middle + Math.cos(turn) * r, v0 + 0.4 + Math.sin(turn) * r, 0.0425], [0, 0, 1], [[0.009, 0], [0, 0.0005]], 7); // prettier-ignore
      }
    }
  }
  faces.use(SURFACE.metal, C(shutter), 0.4);
  const slats = Math.round((v1 - foot) / SLAT);
  for (let i = 0; i < slats; i++) {
    const v = v1 - (i + 1) * SLAT;
    faces.slab([u0, u1], [Math.max(v, foot), v + SLAT - 0.012], [0.05, 0.075], SIDE.all);
    faces.slab([u0, u1], [v + SLAT - 0.012, v + SLAT], [0.05, 0.064]);
  }
  faces.use(SURFACE.stone, C(shelf), 0.35);
  softBox(faces, {
    wide: u1 - u0 + 0.2,
    deep: 0.34,
    from: v0 - RAIL - 0.055,
    to: v0 - RAIL,
    u: middle,
    out: 0.17,
    round: 0.03,
    under: true,
  });
  if (number) {
    const at = (x, y) => [middle + x, v1 + RAIL + 0.03 + y, DEEP + 0.004];
    layPrint(faces, { ground: board, words: [{ text: String(number), at: 0.2, high: 0.1, colour: ink }] }, { wide: 0.2, high: 0.17, at });
    faces.use(SURFACE.paint, C(board), 0.3);
    faces.slab([middle - 0.1, middle + 0.1], [v1 + RAIL + 0.03, v1 + RAIL + 0.2], [0, DEEP]);
  }
}

/** Their maker, told `faces`, its frame set at the foot of the wall, and the row it was asked for by. */
export const TICKET_WINDOWS = Object.freeze({
  /** A row of windows at which tickets are sold: `open`, a number to each window, how far its shutter is up; the rest as {@link TICKET_WINDOW} says. */
  ticketWindow(faces, row) {
    const look = { ...TICKET_WINDOW, ...row },
      { wide, high, sill, name, numbers, open, board, ink } = look,
      plan = ticketWindowPlan(look),
      v1 = sill + high;
    plan.at.forEach((u, i) =>
      layWindow(faces, { ...{ u0: u - wide / 2, u1: u + wide / 2, v0: sill, v1, look }, up: open[i], number: numbers && i + 1 }),
    );
    if (!name) return;
    const foot = v1 + RAIL + (numbers ? 0.26 : 0.1);
    faces.use(SURFACE.paint, C(board), 0.3);
    faces.slab([-plan.wide / 2, plan.wide / 2], [foot, foot + BOARD], [0, 0.07], SIDE.all);
    const at = (x, y) => [x, foot + y, 0.073];
    layPrint(
      faces,
      { ground: board, words: [{ text: name, at: 0.28, high: BOARD * 0.44, colour: ink }] },
      { wide: plan.wide - 0.04, high: BOARD, at },
    );
  },
});
