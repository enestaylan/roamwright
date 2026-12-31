/**
 * The closed bays that stand out of the fronts of houses of today over the street: one window wide or several, over all storeys or some,
 * on brackets or on a moulding, of stone or of boards, with panes to three sides; or shallow fields of another colour that stand on the ground
 * and run up the whole house, with a gable at their top. Worker-safe.
 *
 * @level part
 * @module
 */

import { SIDE, SURFACE } from '../builder/city-surface.js';
import { buildBalcony } from './city-balconies.js';
import { wallFoot } from './city-footing.js';
import { pierceWall, roomAt, standOut, useTrim } from './city-walling.js';
import { LEVEL, buildWindow } from './city-window.js';

/**
 * One bay of a front.
 * @typedef {object} FrontBay
 * @property {number} first The first column of windows it takes the place of.
 * @property {number} windows How many of them.
 * @property {number} from The storey it begins at, 0 the first over the ground.
 * @property {number} to The first storey over it.
 * @property {number} depth How far it stands out, metres.
 * @property {'brackets' | 'moulding' | 'ground'} foot What carries it.
 * @property {boolean} timber Whether it is of boards.
 * @property {{ surface: number, colour: number[] }} [stuff] What it is of, if of its own.
 * @property {boolean} [gable] Whether it ends in a gable over the eaves.
 */

/**
 * Where a front's bays stand.
 *
 * @param {import('./city-window.js').HouseWork} work The house: `style.bays` tells how its bays are, `dress` whether it has any (`has.oriels`).
 * @param {number} count How many windows wide the front is.
 * @param {number} storeys How many storeys it has over the ground.
 * @returns {FrontBay[]} From left to right; none for a house without `oriels`.
 */
export function placeBays({ style, dress }, count, storeys) {
  if (!dress.has.oriels || count < 2 || storeys < 1) return [];
  const {
      windows = [1],
      depth = 0.7,
      from = 0,
      short = 0,
      at = 'every',
      foot = 'moulding',
      timber = false,
      apart,
      gable = false,
    } = style.bays ?? {},
    // one that leaves a window free on either side, and stands in the middle if it can
    fitting = windows.filter(wide => wide <= Math.max(1, count - 2)),
    centred = fitting.filter(wide => (count - wide) % 2 === 0),
    choice = at === 'middle' && centred.length ? centred : fitting.length ? fitting : [1],
    wide = choice[dress.seed % choice.length],
    bay = first => ({
      first,
      windows: wide,
      from: Math.min(from, storeys - 1),
      to: Math.max(from + 1, storeys - short),
      depth,
      foot,
      timber,
      ...(dress.bay && { stuff: dress.bay }),
      ...(gable && { gable }),
    });
  if (at === 'middle') return [bay(Math.floor((count - wide) / 2))];
  if (at === 'ends') return count >= wide * 2 + 1 ? [bay(0), bay(count - wide)] : [bay(Math.floor((count - wide) / 2))];
  const every = apart ? wide + apart : count > 4 ? wide + 1 + (dress.seed % 2) : count,
    bays = [];
  // told how far apart, they stand as evenly from both ends as they can
  const spare = apart ? (count - wide) % every : 0;
  for (let first = apart ? Math.floor(spare / 2) : count > 2 ? 1 : 0; first + wide <= count; first += every) bays.push(bay(first));
  return bays;
}

// The stuff of a bay: its own, the house's trim, or boards in the colour of its window frames.
function useStuff(work, timber, stuff) {
  const { walls, dress } = work;
  if (stuff) walls.use(stuff.surface, stuff.colour, dress.wear, dress.seed);
  else if (timber) walls.use(SURFACE.wood, dress.frame.colour, dress.wear, dress.seed);
  else useTrim(work);
}

// What carries it: scrolled brackets under a slab, or a stepped moulding.
function carry(work, { foot, depth, windows }, [u0, u1], floor, pitch) {
  const { walls, level } = work;
  walls.slab([u0 - 0.06, u1 + 0.06], [floor - 0.22, floor], [0, depth + 0.06], SIDE.noBack);
  if (level !== LEVEL.near) return;
  if (foot === 'moulding') {
    walls.slab([u0 + 0.2, u1 - 0.2], [floor - 0.5, floor - 0.22], [0, depth * 0.6], SIDE.noBack);
    return;
  }
  const count = windows + 1;
  for (let i = 0; i < count; i++) {
    const u = u0 + 0.16 + ((u1 - u0 - 0.32) * i) / (count - 1 || 1),
      half = Math.min(0.11, pitch * 0.08);
    // a scroll as three steps, each less deep than the one over it
    for (const [low, high, out] of [
      [0.38, 0.22, 0.86],
      [0.5, 0.38, 0.52],
      [0.6, 0.5, 0.24],
    ])
      walls.slab([u - half, u + half], [floor - low, floor - high], [0, depth * out], SIDE.noBack);
  }
}

const FIELD = { foot: 1.2, rise: 0.42, over: 0.5, trim: 0.14 }; // metres under the ground where the street is not told; a gable's steepness; metres over the wall's top; the band along its rake

// A field: a shallow part of the front that runs from the ground over all storeys, its windows those of the house.
function buildField(work, wall, plan, { first, windows, depth, timber, stuff, gable, to }) {
  const { walls, glass, level, style, dress } = work,
    { floors, storey, bays } = plan,
    [u0, u1] = [Math.max(0.05, bays[first] + 0.12), Math.min(wall.length - 0.05, bays[first + windows] - 0.12)],
    broad = u1 - u0,
    top = to < floors.length - 1 ? floors[to] : wall.top + (gable ? FIELD.over : 0),
    parts = standOut(wall, u0, u1, depth),
    foot = floors[0] - style.ground + (wall.falls ? wallFoot(wall, [u0, u1]) : -FIELD.foot),
    pitch = broad / windows,
    high = storey * style.window.height,
    wide = Math.min(pitch - 0.5, pitch * dress.share);
  for (const side of ['left', 'right']) {
    walls.place(parts[side], wall.view);
    useStuff(work, timber, stuff);
    walls.panel(0, foot, depth, top);
  }
  walls.place(parts.front, wall.view);
  glass.place(parts.front, wall.view);
  for (let k = -1; k < to; k++) {
    const [v0, v1] = k < 0 ? [foot, floors[0]] : [floors[k], k + 1 === to ? top : floors[k + 1]],
      head = (k < 0 ? floors[0] : floors[k] + storey) - 0.38,
      holes = Array.from({ length: windows }, (_, i) => {
        const middle = pitch * (i + 0.5);
        return { u0: middle - wide / 2, u1: middle + wide / 2, v0: head - high, v1: head };
      });
    useStuff(work, timber, stuff);
    pierceWall(walls, [0, broad], [v0, v1], holes, 0.5);
    holes.forEach((hole, i) => {
      const room = { ...roomAt(work, wall, plan, Math.max(0, k), first + i), u: 0, width: broad };
      buildWindow(work, hole, room, { reveal: 0.08, over: style.walling?.over?.[0] ?? 'none', sill: level === LEVEL.near, pick: 0.5 });
    });
  }
  if (gable && to === floors.length - 1) {
    const peak = top + (broad / 2) * FIELD.rise,
      back = -(broad / 2) * 1.2;
    useStuff(work, timber, stuff);
    walls.face([[0, top, 0], [broad, top, 0], [broad / 2, peak, 0], [broad / 2, peak, 0]]); // prettier-ignore
    walls.use(dress.slate.surface, dress.slate.colour, dress.wear, dress.seed);
    const eave = 0.22,
      low = top - eave * FIELD.rise,
      ridge = peak + 0.03;
    for (const [from, till] of [
      [
        [-eave, back],
        [-eave, eave],
      ],
      [
        [broad + eave, eave],
        [broad + eave, back],
      ],
    ])
      // prettier-ignore
      walls.face([
        [from[0], low, from[1]],
        [till[0], low, till[1]],
        [broad / 2, ridge, from[1]],
        [broad / 2, ridge, till[1]],
      ]);
    if (level !== LEVEL.far) {
      useTrim(work);
      for (const [a, b] of [
        [-eave, broad / 2],
        [broad + eave, broad / 2],
      ])
        walls.bar([a, low - 0.06, eave - 0.04], [b, peak - 0.03, eave - 0.04], FIELD.trim / 2);
    }
  }
  walls.place(wall.frame, wall.view);
  glass.place(wall.frame, wall.view);
}

/**
 * Builds one bay.
 *
 * @param {import('./city-window.js').HouseWork} work The house: `walls` and `glass` take the bay's faces and panes.
 * @param {import('./city-facade.js').HouseWall} wall The front it stands out of.
 * @param {object} plan How the front is divided (`divideFront`): its windows, and the height of its `floors`.
 * @param {FrontBay} bay Where it stands and how it is ({@link placeBays}).
 */
export function buildBay(work, wall, plan, bay) {
  if (bay.foot === 'ground') return buildField(work, wall, plan, bay);
  const { walls, glass, level } = work,
    { floors, storey } = plan,
    { first, windows, from, to, depth, timber } = bay,
    broad = windows === 1 ? Math.min(plan.bay * 0.92, 2.7) : plan.bay * windows - 0.12,
    middle = (plan.bays[first] + plan.bays[first + windows]) / 2,
    [u0, u1] = [middle - broad / 2, middle + broad / 2],
    ends = to < floors.length - 1, // under the top, with an open floor on it
    top = floors[to] - (ends ? 0.16 : 0.25),
    parts = standOut(wall, u0, u1, depth);
  for (const [name, wide, panes] of [
    ['front', broad, windows],
    ['left', depth, 1],
    ['right', depth, 1],
  ]) {
    walls.place(parts[name], wall.view);
    glass.place(parts[name], wall.view);
    const margin = name === 'front' ? 0.22 : 0.16,
      pitch = (wide - margin * 2) / panes,
      post = panes > 1 ? 0.13 : 0;
    for (let k = from; k < to; k++) {
      const v1 = Math.min(top, floors[k] + storey),
        holes = Array.from({ length: panes }, (_, i) => ({
          u0: margin + pitch * i + (i ? post : 0),
          u1: margin + pitch * (i + 1) - (i + 1 < panes ? post : 0),
          v0: floors[k] + 0.75,
          v1: Math.min(top - 0.3, floors[k] + storey - 0.45),
        }));
      useStuff(work, timber);
      pierceWall(walls, [0, wide], [floors[k], v1], holes, 0.5);
      holes.forEach((hole, i) => {
        const room = { ...roomAt(work, wall, plan, k, first + i), u: 0, width: broad };
        buildWindow(work, hole, room, { reveal: 0.06, sill: level === LEVEL.near, pick: 0.9 });
      });
      if (panes === 1 || level !== LEVEL.near) continue;
      // a sunk panel under every window
      useStuff(work, timber);
      for (const hole of holes) walls.slab([hole.u0 + 0.05, hole.u1 - 0.05], [floors[k] + 0.16, floors[k] + 0.58], [0, 0.025], SIDE.noBack);
    }
  }
  walls.place(wall.frame, wall.view);
  glass.place(wall.frame, wall.view);
  useStuff(work, timber);
  carry(work, bay, [u0, u1], floors[from], plan.bay);
  if (!timber && windows > 1 && level !== LEVEL.far)
    for (let k = from + 1; k < to; k++)
      walls.slab([u0 - 0.05, u1 + 0.05], [floors[k] - 0.09, floors[k] + 0.05], [0, depth + 0.05], SIDE.noBack);
  walls.slab([u0 - 0.1, u1 + 0.1], [top, top + 0.18], [0, depth + 0.1], SIDE.noBack);
  if (ends) buildBalcony(work, [u0, u1], top + 0.18, { depth: depth - 0.04 });
}
