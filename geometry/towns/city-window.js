/**
 * One window of a house of today at three levels of detail: its hole in the wall, the pane that shows a room, the frame with its bars,
 * the sill and what stands over it. Worker-safe.
 *
 * ```js
 * const near = LEVEL.near; // one of three, each with fewer parts
 * ```
 *
 * @level part
 * @need a modern window that shows a room, with bars, a sill and an air cooler under it
 * @module
 */

import { SIDE, SURFACE, skyShare } from '../builder/city-surface.js';
import { BORDER, archRise, crownWindow, roundFrame, roundHead } from './city-window-head.js';

/** Levels of detail: `near` has every bar, `middle` depth without bars, `far` panes laid on a plain wall. */
export const LEVEL = Object.freeze({ near: 0, middle: 1, far: 2 });
/**
 * Which sides of a thing that stands out of a front are built.
 *
 * @param {number} level One of {@link LEVEL}.
 * @returns {number} One of `SIDE`: near to, all but its back; farther off its front alone.
 */
export const frontSides = level => (level === LEVEL.near ? SIDE.noBack : SIDE.front);

/** The largest room a pane can say it belongs to, metres each way: its size is stored in a byte. */
export const ROOM_MOST = 25.5;
/** Metres a sill lies higher than the foot of the hole it is in, so that the two are not in one plane. */
export const SILL_LIES = 0.012;
const FAR_LIFT = 0.03; // metres a far pane lies off its wall

/**
 * What the parts of one front share while it is built.
 * @typedef {object} HouseWork
 * @property {import('../builder/city-surface.js').CityFaces} walls Everything that is not glass.
 * @property {import('../builder/city-surface.js').CityFaces} glass The panes.
 * @property {object} dress The house's own colours (`dressHouse`, city-styles.js).
 * @property {import('./city-styles.js').CityStyle} style Its row.
 * @property {number} level One of {@link LEVEL}.
 * @property {(storey: number, bay: number, salt: number) => number} chance A number from 0 to 1 that belongs to a place on the front, so
 *   that every level of detail has the same window curtained.
 * @property {import('./city-shops.js').ShopDeals} [trades] What its shops sell; trades of its own if not given.
 * @property {readonly import('./shop-trades.js').ShopTrade[]} [painted] The trades whose words its painted wall signs show.
 * @property {(shape: object) => void} [stands] Told of each slope of its roof as a shape that stops a flyer, as `solidUnder` of motion/solids/sloped-solid.js takes it (city-solids.js gathers them).
 * @property {(height: number) => void} [endsAt] Told where the walls end under a flat roof, a height in the world.
 */

/**
 * Adds a pane with the room behind it.
 *
 * @param {import('../builder/city-surface.js').CityFaces} glass The panes, its frame set.
 * @param {number[]} across The pane's left and right, metres along the wall.
 * @param {number[]} up Its foot and top.
 * @param {number} out How far out of the wall it stands.
 * @param {{ kind: number, u: number, v: number, width: number, height: number, seed: number, colour: number[] }} room What it shows: a
 *   kind (`ROOM`), where its left wall and floor are in the front's metres, its size (up to {@link ROOM_MOST}), its own number
 *   (0 to 255) and the colour of its curtains or, on a curtain wall, of its solid panels, linear.
 */
export function addPane(glass, [u0, u1], [v0, v1], out, room) {
  const { nx, nz } = glass.frame,
    normal = [nx, 0, nz],
    start = glass.claim();
  glass.use(room.kind, room.colour, room.height / ROOM_MOST, room.seed);
  [
    [u0, v0],
    [u1, v0],
    [u0, v1],
    [u1, v1],
  ].forEach(([u, v], i) => {
    const seen = [room.width / ROOM_MOST, skyShare(glass.view, v) * glass.shade];
    glass.corner(start + i, glass.point(u, v, out), normal, [u - room.u, v - room.v], seen);
  });
}

// A frame's four sides and the bars across it, each a face that looks out with the edges that show.
function buildFrame(walls, opening, out, { kind, bars }) {
  const { u0, u1, v0, v1 } = opening,
    broad = kind === 'works' ? 0.05 : 0.065,
    deep = 0.05,
    front = [out - deep, out];
  walls.slab([u0, u0 + broad], [v0, v1], front, SIDE.front + SIDE.right);
  walls.slab([u1 - broad, u1], [v0, v1], front, SIDE.front + SIDE.left);
  walls.slab([u0 + broad, u1 - broad], [v1 - broad, v1], front, SIDE.front + SIDE.bottom);
  walls.slab([u0 + broad, u1 - broad], [v0, v0 + broad * 1.2], front, SIDE.front + SIDE.top);
  for (const [axis, share, half] of bars) {
    if (axis === 'u') {
      const u = u0 + (u1 - u0) * share;
      walls.slab([u - half, u + half], [v0 + broad, v1 - broad], front, SIDE.front + SIDE.left + SIDE.right);
    } else {
      const v = v0 + (v1 - v0) * share;
      walls.slab([u0 + broad, u1 - broad], [v - half, v + half], front, SIDE.front + SIDE.top + SIDE.bottom);
    }
  }
}

// The bars of each make of window, as [axis, share of the opening, half their breadth], for an opening of this shape.
function barsOf(kind, width, height, pick) {
  if (kind === 'sash') {
    const bars = [['v', 0.5, 0.032]];
    if (width > 1.5) bars.push(['u', 0.5, 0.05]);
    if (pick < 0.35) bars.push(['u', width > 1.5 ? 0.25 : 0.5, 0.014]);
    return bars;
  }
  if (kind === 'casement') {
    const bars = [['u', 0.5, 0.05]];
    if (width > 2) bars.push(['u', 0.25, 0.03], ['u', 0.75, 0.03]);
    if (height > 1.8) bars.push(['v', 0.76, 0.03]);
    return bars;
  }
  if (kind === 'works') {
    const across = Math.max(2, Math.round(width / 0.55)),
      up = Math.max(2, Math.round(height / 0.6)),
      bars = [];
    for (let i = 1; i < across; i++) bars.push(['u', i / across, i * 2 === across ? 0.035 : 0.015]);
    for (let i = 1; i < up; i++) bars.push(['v', i / up, 0.015]);
    return bars;
  }
  if (kind === 'tilt') return width > 1.3 ? [['u', pick < 0.5 ? 0.34 : 0.66, 0.045]] : [];
  return width > 2.6 ? [['u', 0.5, 0.03]] : [];
}

/**
 * Builds one window. The wall round its hole is not built here.
 *
 * @param {HouseWork} work What it is added to, the frame of the front set on both.
 * @param {{ u0: number, u1: number, v0: number, v1: number }} opening Its hole, metres along the front and up.
 * @param {{ kind: number, u: number, v: number, width: number, height: number, seed: number, colour: number[] }} room The room behind it
 *   ({@link addPane}).
 * @param {object} [options]
 * @param {number} [options.reveal] How deep it sits, metres; as its style has it if not given.
 * @param {boolean} [options.sill=true] Whether it has a sill.
 * @param {'lintel' | 'surround' | 'hood' | 'pediment' | 'none'} [options.over='none'] What is over it (`crownWindow`, city-window-head.js).
 * @param {number} [options.arch=0] How round its head is: 0 flat, 1 half a circle.
 * @param {number} [options.pick=0.5] 0 to 1: which division of its panes it has.
 */
export function buildWindow(
  work,
  opening,
  room,
  { reveal = work.style.window.reveal, sill = true, over = 'none', arch = 0, pick = 0.5 } = {},
) {
  const { walls, glass, dress, style, level } = work,
    { u0, u1, v0, v1 } = opening,
    { kind } = style.window,
    near = level === LEVEL.near,
    rise = arch && archRise(opening, arch);
  if (level === LEVEL.far) {
    addPane(glass, [u0, u1], [v0, v1], FAR_LIFT, room);
    if (!rise) return;
    walls.use(dress.wall.surface, dress.wall.colour, dress.wear, dress.seed);
    roundHead(walls, opening, rise, { near, out: FAR_LIFT + 0.01 });
    return;
  }
  const back = -reveal,
    { wall, trim, frame, wear, seed } = dress;
  walls.use(wall.surface, wall.colour, wear, seed);
  walls.shade = 0.7;
  if (reveal > 0.02) walls.recess([u0, u1], [v0, v1], [back - 0.05, 0]);
  if (rise) roundHead(walls, opening, rise, { near, back: back - 0.05 });
  walls.shade = 0.85;
  walls.use(frame.surface, frame.colour, wear * 0.7, seed);
  const bars = level === LEVEL.near ? barsOf(kind, u1 - u0, v1 - v0, pick) : barsOf(kind, u1 - u0, v1 - v0, pick).slice(0, 1);
  if (level === LEVEL.near) buildFrame(walls, opening, back, { kind, bars });
  else {
    const broad = 0.065;
    walls.panel(u0, v0, u0 + broad, v1, back);
    walls.panel(u1 - broad, v0, u1, v1, back);
    walls.panel(u0 + broad, v1 - broad, u1 - broad, v1, back);
    for (const [axis, share, half] of bars) {
      if (axis === 'u') walls.panel(u0 + (u1 - u0) * share - half, v0, u0 + (u1 - u0) * share + half, v1, back);
      else walls.panel(u0, v0 + (v1 - v0) * share - half, u1, v0 + (v1 - v0) * share + half, back);
    }
  }
  if (rise) roundFrame(walls, opening, rise, { near, out: back + 0.002, broad: 0.065 });
  glass.shade = 0.9;
  addPane(glass, [u0 + 0.03, u1 - 0.03], [v0 + 0.03, v1 - 0.03], back - 0.03, room);
  glass.shade = 1;
  walls.shade = 1;
  walls.use(trim.surface, trim.colour, wear, seed);
  if (sill) walls.slab([u0 - 0.09, u1 + 0.09], [v0 - 0.1, v0 + SILL_LIES], [back, 0.09], near ? SIDE.noBack : SIDE.front + SIDE.top);
  crownWindow(walls, opening, over, { near, rise });
}

const LEAF = { off: BORDER.out + 0.012, thick: 0.035, border: 0.055, gap: 0.03, slat: 0.075 }; // metres; `off` the wall: folded back they lie over the stone round the window

/**
 * The two leaves of a window's shutters, folded back against the wall beside it: each half as broad as the window, or as broad as there is room for.
 *
 * @param {HouseWork} work What it is added to; their colour is `dress.shutter`.
 * @param {{ u0: number, u1: number, v0: number, v1: number }} opening The window's hole.
 * @param {number} room How much wall is free on either side of it, metres.
 */
export function buildLeaves({ walls, dress, level }, { u0, u1, v0, v1 }, room) {
  const wide = Math.min((u1 - u0) / 2, room - LEAF.gap * 2);
  if (level === LEVEL.far || wide < 0.2) return;
  const near = level === LEVEL.near;
  walls.use(dress.shutter.surface, dress.shutter.colour, dress.wear * 0.8, dress.seed);
  for (const left of [u0 - LEAF.gap - wide, u1 + LEAF.gap]) {
    walls.slab([left, left + wide], [v0, v1], [LEAF.off, LEAF.off + LEAF.thick], near ? SIDE.noBack : SIDE.front);
    if (!near) continue;
    // slats that lean out at their foot, in two fields
    const [from, to, middle] = [left + LEAF.border, left + wide - LEAF.border, (v0 + v1) / 2],
      [back, front] = [LEAF.off + 0.002 + LEAF.thick, LEAF.off + 0.02 + LEAF.thick],
      fields = [
        [v0 + LEAF.border, middle - LEAF.border / 2],
        [middle + LEAF.border / 2, v1 - LEAF.border],
      ];
    for (const [low, high] of fields)
      for (let v = low; v + LEAF.slat <= high + 1e-6; v += LEAF.slat)
        walls.face([[from, v, front], [to, v, front], [from, v + LEAF.slat, back], [to, v + LEAF.slat, back]]); // prettier-ignore
  }
}

/**
 * A cooler that somebody has hung in the lower half of a window.
 *
 * @param {HouseWork} work What it is added to.
 * @param {{ u0: number, u1: number, v0: number }} opening The window's hole.
 */
export function buildCooler({ walls, dress, level }, { u0, u1, v0 }) {
  if (level === LEVEL.far) return;
  const middle = (u0 + u1) / 2;
  walls.use(SURFACE.metal, [0.52, 0.51, 0.47], Math.min(1, dress.wear + 0.2), dress.seed);
  walls.slab([middle - 0.32, middle + 0.32], [v0 + 0.02, v0 + 0.44], [-0.15, 0.3], SIDE.noBack);
  if (level !== LEVEL.near) return;
  walls.use(SURFACE.paint, [0.06, 0.06, 0.06], 0.6, dress.seed);
  for (let i = 0; i < 6; i++) walls.panel(middle - 0.28, v0 + 0.07 + i * 0.058, middle + 0.28, v0 + 0.1 + i * 0.058, 0.303);
}
