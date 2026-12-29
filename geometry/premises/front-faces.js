/**
 * The faces of a large building's wall as it is seen from outside: the wall round its holes, the bars of its windows, panels, ledges, piers, fins,
 * its foot and its crown (`planFront` plans the holes). Behind the holes is nothing: a room's own walls (`buildCell`) meet them from within, and the
 * panes are told by where they stand, for whoever draws them painted or clear. Worker-safe.
 *
 * ```js
 * const front = { from: [0, 0], to: [24, 0], levels: [0, 3.6, 7.2], words: { windows: { every: 3 } } },
 *   faces = new CityFaces();
 * front.holes = planFront(front.words, { length: 24, levels: front.levels });
 * buildFront(faces, front, { foot: -1 });
 * ```
 *
 * @level part
 * @need one wall of a large building, its windows with their bars, its piers and its crown
 * @module
 */
import { OPEN_SKY, SIDE, SURFACE, stuffSeed, wallFrame } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';
import { FRONT_DEFAULTS } from './front-plan.js';
import { wallRound } from './wall-round.js';

const PARAPET = { high: 0.9, thick: 0.25, cap: 0.08 }, // metres
  STREAKED = [0.2, 0.8], // how dirty a new wall is under its sills and its coping, and how much more an old one
  IN_SHADE = 0.62; // the share of the sky that the sides of a hole see

const STAINED = 0.004, // metres before the wall
  SLIT = 0.006;
const paintedWith = (faces, { surface = 'render', colour = 0xcfc8ba, wear = 0.35, slab }, seed) =>
  faces.use(SURFACE[surface], C(colour), wear, stuffSeed({ surface, slab }, seed));

// The blind strips beside a window, where nothing else is.
function buildSlits(faces, hole, { holes, length, floor, seed }) {
  const { at, width = 0.18, sill, head, colour = 0x3a3d3f, wear = 0.3 } = hole.slits,
    middle = (hole.u0 + hole.u1) / 2,
    [v0, v1] = [sill === undefined ? hole.v0 : floor + sill, head === undefined ? hole.v1 : floor + head];
  paintedWith(faces, { surface: 'paint', colour, wear }, seed);
  for (const off of at) {
    const [u0, u1] = [middle + off - width / 2, middle + off + width / 2];
    if (u0 < 0.15 || u1 > length - 0.15) continue;
    if (holes.some(other => other.u0 < u1 + 0.08 && other.u1 > u0 - 0.08 && other.v0 < v1 && other.v1 > v0)) continue;
    faces.panel(u0, v0, u1, v1, SLIT);
  }
}

/**
 * The bars of a window and the sides of its hole, out to the face of the wall.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces Its frame set.
 * @param {object} hole As `planFront` gives it.
 * @param {object} wall The wall's stuff.
 * @param {number} seed
 * @param {number} floor The height of the floor it stands over, metres: no stain runs further down.
 */
function buildWindow(faces, hole, wall, seed, floor) {
  const { u0, u1, v0, v1, sunk = 0.18, panes = [2, 1], bar = 0.05, frame = 0x4a4642, hood, ledge, stain = 0, under } = hole;
  faces.shade = IN_SHADE;
  paintedWith(faces, wall, seed);
  faces.recess([u0, u1], [v0, v1], [-sunk, 0]);
  faces.shade = 1;
  if (bar > 0) {
    paintedWith(faces, { surface: 'paint', colour: frame, wear: 0.2 }, seed);
    const deep = [-sunk - 0.03, -sunk + 0.04],
      half = bar / 2,
      sides = SIDE.front + SIDE.back,
      post = (from, to) => faces.slab([from, to], [v0, v1], deep, sides + SIDE.left + SIDE.right),
      rail = (from, to) => faces.slab([u0, u1], [from, to], deep, sides + SIDE.top + SIDE.bottom);
    post(u0, u0 + bar);
    post(u1 - bar, u1);
    rail(v0, v0 + bar);
    rail(v1 - bar, v1);
    for (let i = 1; i < panes[0]; i++) post(u0 + ((u1 - u0) * i) / panes[0] - half, u0 + ((u1 - u0) * i) / panes[0] + half);
    for (let i = 1; i < panes[1]; i++) rail(v0 + ((v1 - v0) * i) / panes[1] - half, v0 + ((v1 - v0) * i) / panes[1] + half);
  }
  // what the rain has washed off the sill: darker at its two ends, where it runs over
  if (stain && !under) {
    paintedWith(faces, { ...wall, wear: Math.min(1, (wall.wear ?? 0.35) + 0.25) }, seed);
    const own = (Math.sin(u0 * 12.9 + v0 * 78.2 + seed) * 43758.5) % 1,
      dark = stain * (0.45 + 0.55 * Math.abs(own));
    faces.drip = dark;
    faces.panel(u0 - 0.06, Math.max(floor + 0.02, v0 - 2.2 * dark), u1 + 0.06, v0, STAINED);
    faces.drip = 0;
  }
  if (ledge) {
    const { out = 0.08, high = 0.06, colour = 0xb7b1a5 } = ledge;
    paintedWith(faces, { surface: 'concrete', colour, wear: 0.5 }, seed);
    faces.slab([u0 - 0.05, u1 + 0.05], [v0 - high, v0], [-sunk + 0.04, out], SIDE.noBack);
  }
  if (hood) {
    paintedWith(faces, { surface: 'concrete', colour: hood.colour ?? wall.colour, wear: 0.4 }, seed);
    faces.slab([u0 - 0.1, u1 + 0.1], [v1, v1 + (hood.high ?? 0.12)], [0, hood.out ?? 0.3], SIDE.noBack);
  }
}

/**
 * Builds one front.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces
 * @param {object} front Of `readBuilding`: its line `from` `to` (outside to its right), its `levels`, how many of its storeys are cellars (`lowest`), its `holes`,
 *   what each of its storeys has for a wall (`own`), the stretches of its top that are `bare` (`{ from, to }` metres, the whole of it if not said), its `number`, and `words`: what `planFront` takes, and
 *   `base`: `{ high, surface, colour, out }`, its foot, counted from the first floor over the cellars;
 *   `bands`: `{ low, high, surface, colour, out, storeys, under }`, one along each floor, from `low` to `high` metres over it, and along `under` of the cellars where the land falls away from them;
 *   `piers`: `{ every, width, out, surface, colour, from, to, ends, over }`, upright, from storey `from` to `to`, none where a door is, or with `over` from the top of the door up; `fins` the same, thin;
 *   `louvres`: `{ every, low, high, deep, thick, out, surface, colour }`, level blades across the whole front, before its windows too, from `low` metres over the first floor to `high`;
 *   `lean`: radians, how far it leans outward as it rises (`leaning-fronts.js`);
 *   `crown`: `{ kind: 'parapet' | 'eave' | 'none', high, out, surface, colour }`.
 * @param {object} o
 * @param {number} o.foot How far down it goes, metres.
 * @param {number} [o.pierTop] Where its piers and fins end at the highest, metres: the underside of an eave over them. The wall's top unless given.
 * @param {boolean} [o.crowned=true] Whether it has its crown: a wall under a pitched roof has none.
 */
export function buildFront(faces, front, { foot, crowned = true, pierTop = Infinity }) {
  const { from, to, levels, lowest = 0, holes, words, number = 0, bare } = front,
    { frame, length } = wallFrame(from, to, 0),
    wall = { ...FRONT_DEFAULTS.wall, ...words.wall },
    own = (number * 17 + 5) & 255,
    top = levels.at(-1),
    ground = levels[lowest] ?? levels[0];
  faces.place(frame, OPEN_SKY);
  // the wall itself, storey by storey, so that each may have its own colour
  const rows = [foot, ...levels.slice(1)];
  rows.slice(1).forEach((high, k) => {
    const stuff = { ...wall, ...front.own?.[k].wall };
    paintedWith(faces, stuff, own);
    wallRound(faces, { across: [0, length], up: [rows[k], high], holes, drip: STREAKED[0] + STREAKED[1] * (stuff.wear ?? 0.35) });
  });
  for (const hole of holes) {
    if (hole.kind !== 'window') {
      faces.shade = IN_SHADE;
      paintedWith(faces, wall, own);
      faces.recess([hole.u0, hole.u1], [hole.v0, hole.v1], [-words.thick / 2, 0]);
      faces.shade = 1;
      continue;
    }
    buildWindow(faces, hole, wall, own, levels[hole.storey]);
    if (hole.slits) buildSlits(faces, hole, { holes, length, floor: levels[hole.storey], seed: own });
    for (const [panel, low, high] of [
      [hole.under, levels[hole.storey] + 0.02, hole.v0],
      [hole.over, hole.v1, levels[hole.storey + 1] - 0.02],
    ]) {
      if (!panel) continue;
      paintedWith(faces, panel, own);
      faces.panel(hole.u0 - 0.02, low, hole.u1 + 0.02, high, panel.out ?? 0.02);
    }
  }
  const upright = (piers, sides) => {
    if (!piers) return;
    const { every = 6, width = 0.5, out = 0.25, from: first = 0, to: last = Infinity, ends = true, over = false, surface = wall.surface, colour = wall.colour, wear = 0.4 } = piers, // prettier-ignore
      count = Math.max(1, Math.round(length / every)),
      low = first === 0 ? foot : levels[Math.min(levels.length - 1, lowest + first)],
      high = Math.min(pierTop, last === Infinity ? top : levels[Math.min(levels.length - 1, lowest + last)]);
    paintedWith(faces, { surface, colour, wear }, own);
    for (let i = ends ? 0 : 1; i <= count - (ends ? 0 : 1); i++) {
      const u = Math.min(length - width / 2, Math.max(width / 2, (length * i) / count));
      const doors = holes.filter(
        ({ kind, u0, u1, v0, v1 }) => kind === 'door' && u0 < u + width / 2 && u1 > u - width / 2 && v0 < high && v1 > low,
      );
      if (doors.length && !over) continue;
      faces.slab([u - width / 2, u + width / 2], [Math.max(low, ...doors.map(({ v1 }) => v1 + 0.08)), high], [0, out], sides);
    }
  };
  upright(words.piers, SIDE.noBack);
  upright(words.fins && { width: 0.12, every: 1.5, ...words.fins }, SIDE.front + SIDE.left + SIDE.right + SIDE.top);
  for (const band of words.bands ? [].concat(words.bands) : []) {
    const { low = -0.3, high = 0, out = 0.06, storeys = null, under = 0, surface = 'concrete', colour, wear } = band;
    paintedWith(faces, { surface, colour, wear }, own);
    for (let k = Math.max(0, lowest - under); k < levels.length; k++) {
      if (storeys && !storeys.includes(k - lowest)) continue;
      const cut = holes.filter(hole => hole.v0 < levels[k] + high && hole.v1 > levels[k] + low).sort((a, b) => a.u0 - b.u0);
      let left = 0;
      for (const each of [...cut, { u0: length, u1: length }]) {
        if (each.u0 - left > 0.05) faces.slab([left, each.u0], [levels[k] + low, Math.min(top, levels[k] + high)], [0, out], SIDE.noBack);
        left = each.u1;
      }
    }
  }
  if (words.louvres) {
    const { every = 0.6, low = 0.4, high = top - ground, deep = 0.22, thick = 0.05, out = 0.1, surface = 'metal', colour = 0x2b2f32, wear = 0.2 } = words.louvres; // prettier-ignore
    paintedWith(faces, { surface, colour, wear }, own);
    for (let v = ground + low; v + thick <= Math.min(top, ground + high); v += every)
      faces.slab([0.02, length - 0.02], [v, v + thick], [out, out + deep], SIDE.all);
  }
  if (words.base && ground < top) {
    const { high = 0.8, out = 0.05, surface = 'stone', colour, wear = 0.5 } = words.base,
      rim = ground + high,
      cut = holes.filter(hole => hole.v0 < rim).sort((a, b) => a.u0 - b.u0),
      put = (u0, u1, v0, v1) => u1 - u0 > 0.05 && v1 - v0 > 0.03 && faces.slab([u0, u1], [v0, v1], [0, out], SIDE.noBack);
    paintedWith(faces, { surface, colour, wear }, own);
    let left = 0;
    for (const { u0 } of [...cut, { u0: length }]) {
      if (u0 < left) continue;
      put(left, u0, foot, rim);
      // round a cellar's windows, one over another on one axis
      const same = cut.filter(hole => Math.abs(hole.u0 - u0) < 0.05).sort((a, b) => a.v0 - b.v0);
      left = Math.max(u0, ...same.map(hole => hole.u1));
      let low = same[0]?.kind === 'window' ? foot : Infinity;
      for (const hole of same) {
        put(u0, left, low, hole.v0);
        low = hole.v1;
      }
      put(u0, left, low, rim);
    }
  }
  if (crowned) for (const stretch of bare ?? [{ from: 0, to: length }]) buildCrown(faces, stretch, { top, wall, own, crown: words.crown });
}

function buildCrown(faces, { from, to }, { top, wall, own, crown }) {
  const {
      kind = 'parapet',
      high = PARAPET.high,
      out = 0.06,
      surface = wall.surface,
      colour = wall.colour,
      wear = 0.5,
      slab = wall.slab,
    } = crown ?? {},
    { thick, cap } = PARAPET;
  if (kind === 'none') return;
  paintedWith(faces, { surface, colour, wear, slab }, own);
  if (kind === 'eave') {
    faces.slab([from - out, to + out], [top, top + high], [-0.5, out], SIDE.all);
    return;
  }
  faces.drip = STREAKED[0] + STREAKED[1] * wear;
  faces.panel(from, top, to, top + high, 0);
  faces.drip = 0;
  faces.face([[to, top, -thick], [from, top, -thick], [to, top + high, -thick], [from, top + high, -thick]]); // prettier-ignore
  faces.slab([from - out, to + out], [top + high, top + high + cap], [-thick - out, out], SIDE.all);
}
