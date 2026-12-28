/**
 * The faces of a large building's wall as it is seen from outside: the wall round its holes, the panes with their bars, panels, ledges, piers,
 * fins, fields of small pierced squares, sloping parapets of open galleries, its foot and its crown (`planFront` plans the holes). Worker-safe.
 *
 * ```js
 * const work = { walls: new CityFaces(), glass: new CityFaces(), seed: 3 };
 * buildFrontWall(work, { from: [0, 0], to: [24, 0], levels: [0, 3.6, 7.2], foot: -1, front, holes });
 * ```
 *
 * @level part
 * @need one wall of a large building, its windows with their bars, its piers and its crown
 * @module
 */
import { OPEN_SKY, ROOM, SIDE, SURFACE, wallFrame } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';
import { addPane } from '../towns/city-window.js';
import { FRONT_DEFAULTS } from './front-plan.js';

const FAR_ROOM = 3.2; // metres a painted room is broad at most
const paintedWith = (faces, { surface = 'render', colour, wear = 0.35 }, seed) => faces.use(SURFACE[surface], C(colour), wear, seed);
const hash = (a, b, c) => {
  const x = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
  return x - Math.floor(x);
};

/**
 * A stretch of wall round holes that may stand anywhere in it.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces Its frame and stuff set.
 * @param {number[]} across `[u0, u1]`.
 * @param {number[]} up `[v0, v1]`.
 * @param {{ u0: number, u1: number, v0: number, v1: number }[]} holes
 * @param {number} [out=0] How far out of the frame it stands.
 * @param {number} [drip=0] How dirty it is under each hole.
 */
export function wallRound(faces, [u0, u1], [v0, v1], holes, out = 0, drip = 0) {
  const within = holes.filter(hole => hole.u1 > u0 && hole.u0 < u1 && hole.v1 > v0 && hole.v0 < v1),
    cuts = [...new Set([v0, v1, ...within.flatMap(hole => [Math.max(v0, hole.v0), Math.min(v1, hole.v1)])])].sort((a, b) => a - b);
  for (let i = 0; i + 1 < cuts.length; i++) {
    const [low, high] = [cuts[i], cuts[i + 1]];
    if (high - low < 1e-3) continue;
    const row = within.filter(hole => hole.v0 < high - 1e-3 && hole.v1 > low + 1e-3).sort((a, b) => a.u0 - b.u0);
    let left = u0;
    for (const hole of row) {
      faces.panel(left, low, Math.min(hole.u0, u1), high, out);
      left = Math.max(left, hole.u1);
    }
    faces.panel(left, low, u1, high, out);
    if (!drip) continue;
    faces.drip = 0;
  }
}

/**
 * A pane with its bars in a hole, and the hole's own sides.
 *
 * @param {{ walls: import('../builder/city-surface.js').CityFaces, glass: import('../builder/city-surface.js').CityFaces }} work Their frames set.
 * @param {object} hole As `planFront` gives it.
 * @param {{ wall: object, seed: number, floor: number, high: number }} o The wall's stuff, the window's own number, and the floor and height of the room behind it.
 */
export function buildPane({ walls, glass }, hole, { wall, seed, floor, high }) {
  const { u0, u1, v0, v1, sunk = 0.18, panes = [2, 1], bar = 0.05, frame = 0x4a4642, room = 'office', hood } = hole,
    wide = Math.max(u1 - u0, FAR_ROOM);
  walls.shade = 0.62;
  paintedWith(walls, wall, seed);
  walls.recess([u0, u1], [v0, v1], [-sunk, 0]);
  walls.shade = 1;
  addPane(glass, [u0, u1], [v0, v1], -sunk, {
    ...{ kind: ROOM[room], u: (u0 + u1 - wide) / 2, v: floor, width: Math.min(25, wide), height: Math.max(2.4, Math.min(25, high)), seed },
    colour: C(0x8f8a80),
  });
  if (bar > 0) {
    paintedWith(walls, { surface: 'paint', colour: frame, wear: 0.2 }, seed);
    const deep = [-sunk - 0.03, -sunk + 0.04],
      half = bar / 2,
      post = (from, to) => walls.slab([from, to], [v0, v1], deep, SIDE.front + SIDE.left + SIDE.right),
      rail = (from, to) => walls.slab([u0, u1], [from, to], deep, SIDE.front + SIDE.top + SIDE.bottom);
    post(u0, u0 + bar);
    post(u1 - bar, u1);
    rail(v0, v0 + bar);
    rail(v1 - bar, v1);
    for (let i = 1; i < panes[0]; i++) post(u0 + ((u1 - u0) * i) / panes[0] - half, u0 + ((u1 - u0) * i) / panes[0] + half);
    for (let i = 1; i < panes[1]; i++) rail(v0 + ((v1 - v0) * i) / panes[1] - half, v0 + ((v1 - v0) * i) / panes[1] + half);
  }
  if (hood) {
    paintedWith(walls, { surface: 'concrete', colour: hood.colour ?? wall.colour, wear: 0.4 }, seed);
    walls.slab([u0 - 0.1, u1 + 0.1], [v1, v1 + (hood.high ?? 0.12)], [0, hood.out], SIDE.noBack);
  }
}

// Fields of small square holes, dark in their depth: they let in light through a wall.
function pierceField(faces, { u, v, across, up, hole, apart, wall, seed }) {
  const step = hole + apart;
  for (let i = 0; i < across; i++)
    for (let k = 0; k < up; k++) {
      const u0 = u - (across * step - apart) / 2 + i * step,
        v0 = v + k * step;
      faces.shade = 0.45;
      paintedWith(faces, wall, seed);
      faces.recess([u0, u0 + hole], [v0, v0 + hole], [-0.2, 0]);
      faces.shade = 0.3;
      paintedWith(faces, { surface: 'paint', colour: 0x23262a, wear: 0.1 }, seed);
      faces.panel(u0, v0, u0 + hole, v0 + hole, -0.2);
      faces.shade = 1;
    }
}

const fieldsOf = (pierced, length, levels, lowest) => {
  const { every = 4, across = 3, up = 3, hole = 0.28, apart = 0.16, sill = 1.1, storeys = null, at = null, margin = 1.2 } = pierced,
    count = Math.max(1, Math.floor((length - margin * 2) / every) + 1),
    places = at ?? Array.from({ length: count }, (_, i) => length / 2 + (i - (count - 1) / 2) * every),
    fields = [];
  for (let k = lowest; k + 1 < levels.length; k++) {
    if (storeys && !storeys.includes(k - lowest)) continue;
    for (const u of places) if (u > 0.8 && u < length - 0.8) fields.push({ u, v: levels[k] + sill, across, up, hole, apart });
  }
  return fields;
};
const holesOf = ({ u, v, across, up, hole, apart }) => {
  const step = hole + apart,
    list = [];
  for (let i = 0; i < across; i++)
    for (let k = 0; k < up; k++) {
      const u0 = u - (across * step - apart) / 2 + i * step;
      list.push({ u0, u1: u0 + hole, v0: v + k * step, v1: v + k * step + hole });
    }
  return list;
};

/**
 * Builds one wall.
 *
 * @param {{ walls: import('../builder/city-surface.js').CityFaces, glass: import('../builder/city-surface.js').CityFaces, seed?: number }} work What it is added to.
 * @param {object} o
 * @param {number[]} o.from `[x, z]`, its left end as seen from outside.
 * @param {number[]} o.to Its right end.
 * @param {number[]} o.levels The height of each floor in the world and, last, of the wall's top.
 * @param {number} o.foot How far down it goes.
 * @param {number} [o.lowest=0] How many of the storeys are cellars.
 * @param {object} o.front What the front says (`planFront`), and
 *   `base`: `{ high, surface, colour, out }`, its foot, counted from the first floor over the cellars;
 *   `bands`: `{ low, high, surface, colour, out, storeys }`, one along each floor, from `low` to `high` metres over it;
 *   `piers`: `{ every, width, out, surface, colour, from, to, ends }`, upright, from storey `from` to `to`; `fins` the same, thin;
 *   `pierced`: fields of small holes, `{ every, across, up, hole, apart, sill, storeys, at }`;
 *   `galleries`: `{ parapet, slope, deep, fins, storeys, blind }`, open storeys behind a sloping parapet;
 *   `crown`: `{ kind: 'parapet' | 'eave' | 'none', high, out, surface, colour }`.
 * @param {object[]} o.holes What `planFront` gave.
 * @param {number} [o.number=0] The wall's own, for its stains.
 */
export function buildFrontWall(work, { from, to, levels, foot, lowest = 0, front, holes, number = 0 }) {
  const { walls, glass, seed = 0 } = work,
    { frame, length } = wallFrame(from, to, 0),
    wall = { ...FRONT_DEFAULTS.wall, ...front.wall },
    own = (seed * 31 + number * 17) & 255,
    top = levels.at(-1),
    ground = levels[lowest];
  walls.place(frame, OPEN_SKY);
  glass.place(frame, OPEN_SKY);
  const galleries = front.galleries,
    openStoreys = galleries
      ? levels.slice(0, -1).map((_, k) => k >= lowest && (!galleries.storeys || galleries.storeys.includes(k - lowest)))
      : [];
  const fields = front.pierced ? [].concat(front.pierced).flatMap(each => fieldsOf(each, length, levels, lowest)) : [],
    clear = fields.filter(f => !holes.some(h => h.u0 < f.u + 1 && h.u1 > f.u - 1 && h.v0 < f.v + 1.2 && h.v1 > f.v)),
    all = [...holes, ...clear.flatMap(holesOf)];

  // the wall itself, storey by storey, so that each may have its own colour
  const rows = [foot, ...levels.slice(1)];
  rows.slice(1).forEach((high, k) => {
    if (openStoreys[k]) return;
    const here = { ...wall, ...(k >= lowest && front.storeys?.[k - lowest]?.wall) };
    paintedWith(walls, here, own);
    wallRound(walls, [0, length], [rows[k], high], all, 0, 0.3);
  });
  for (const field of clear) pierceField(walls, { ...field, wall, seed: own });
  for (const hole of holes) {
    const { storey } = hole,
      height = levels[storey + 1] - levels[storey],
      pick = Math.floor(hash(own, hole.u0, storey) * 255);
    if (hole.kind === 'door') continue; // its own maker hangs it
    if (openStoreys[storey]) continue;
    buildPane(work, hole, { wall, seed: pick, floor: levels[storey], high: Math.max(height, hole.v1 - levels[storey]) });
    for (const [panel, low, high] of [
      [hole.under, levels[storey] + 0.02, hole.v0],
      [hole.over, hole.v1, levels[storey] + height - 0.02],
    ]) {
      if (!panel) continue;
      paintedWith(walls, panel, own);
      walls.panel(hole.u0 - 0.02, low, hole.u1 + 0.02, high, panel.out ?? 0.02);
    }
  }

  // ── What stands out of it ──
  const upright = (piers, sides) => {
    if (!piers) return;
    const {
        every = 6,
        width = 0.5,
        out = 0.25,
        from: first = 0,
        to: last = Infinity,
        ends = true,
        surface = wall.surface,
        colour = wall.colour,
        wear,
      } = piers,
      count = Math.max(1, Math.round(length / every)),
      low = first === 0 ? foot : levels[lowest + first],
      high = last === Infinity ? top : levels[Math.min(levels.length - 1, lowest + last)];
    paintedWith(walls, { surface, colour, wear: wear ?? 0.4 }, own);
    for (let i = ends ? 0 : 1; i <= count - (ends ? 0 : 1); i++) {
      const u = Math.min(length - width / 2, Math.max(width / 2, (length * i) / count));
      if (holes.some(h => h.kind === 'door' && h.u0 < u + width / 2 && h.u1 > u - width / 2)) continue;
      walls.slab([u - width / 2, u + width / 2], [low, high], [0, out], sides);
    }
  };
  upright(front.piers, SIDE.noBack);
  upright(front.fins, SIDE.front + SIDE.left + SIDE.right + SIDE.top);
  for (const band of front.bands ? [].concat(front.bands) : []) {
    const { low = -0.3, high = 0, out = 0.06, storeys = null, surface = 'concrete', colour, wear } = band;
    paintedWith(walls, { surface, colour, wear }, own);
    for (let k = lowest; k < levels.length; k++) {
      if (storeys && !storeys.includes(k - lowest)) continue;
      const cut = holes.filter(h => h.v0 < levels[k] + high && h.v1 > levels[k] + low);
      let left = 0;
      for (const each of [...cut.sort((a, b) => a.u0 - b.u0), { u0: length, u1: length }]) {
        if (each.u0 - left > 0.05) walls.slab([left, each.u0], [levels[k] + low, Math.min(top, levels[k] + high)], [0, out], SIDE.noBack);
        left = each.u1;
      }
    }
  }
  if (galleries) buildGalleries(work, { galleries, levels, openStoreys, length, wall, own, number });
  if (front.base) {
    const { high = 0.8, out = 0.05, surface = 'stone', colour, wear = 0.5 } = front.base;
    paintedWith(walls, { surface, colour, wear }, own);
    wallRound(walls, [0, length], [foot, ground + high], holes, out);
    walls.face([
      [0, ground + high, out],
      [length, ground + high, out],
      [0, ground + high, 0],
      [length, ground + high, 0],
    ]);
  }
  const { kind = 'parapet', high = 0.9, out = 0.06, surface = wall.surface, colour = wall.colour, wear = 0.5 } = front.crown ?? {};
  if (kind === 'none') return;
  paintedWith(walls, { surface, colour, wear }, own);
  if (kind === 'eave') {
    walls.slab([-out, length + out], [top, top + high], [-0.5, out], SIDE.noBack);
    return;
  }
  walls.panel(0, top, length, top + high, 0);
  walls.face([
    [length, top, -0.25],
    [0, top, -0.25],
    [length, top + high, -0.25],
    [0, top + high, -0.25],
  ]);
  walls.slab([-out, length + out], [top + high, top + high + 0.08], [-0.25 - out, out], SIDE.all);
}

// Open storeys: a parapet that leans out as it rises, a dark band of glass behind the walk, and upright fins that part it.
function buildGalleries({ walls, glass }, { galleries, levels, openStoreys, length, wall, own }) {
  const {
    parapet = 1.5,
    slope = 0.35,
    deep = 1.6,
    fins = 3.5,
    blind = false,
    frame = 0x5a4334,
    ribs = 0.45,
    fin = wall.colour,
  } = galleries;
  levels.slice(0, -1).forEach((floor, k) => {
    if (!openStoreys[k]) return;
    const next = levels[k + 1],
      isLast = blind && !openStoreys[k + 1];
    paintedWith(walls, wall, own);
    walls.drip = 0.5;
    walls.face([
      [0, floor - 0.25, 0],
      [length, floor - 0.25, 0],
      [0, floor + parapet, slope],
      [length, floor + parapet, slope],
    ]);
    walls.drip = 0;
    walls.slab([0, length], [floor + parapet, floor + parapet + 0.06], [slope - 0.22, slope + 0.03], SIDE.noBack);
    // ribs that stand up its slope
    const count = Math.max(1, Math.round(length / ribs));
    walls.shade = 0.9;
    for (let i = 0; i < count; i++) {
      const u = (length * (i + 0.5)) / count;
      walls.face([
        [u - 0.05, floor - 0.25, 0.05],
        [u + 0.05, floor - 0.25, 0.05],
        [u - 0.05, floor + parapet, slope + 0.05],
        [u + 0.05, floor + parapet, slope + 0.05],
      ]);
    }
    walls.shade = 0.4;
    // the walk, its ceiling, and the glass at its back
    walls.face([
      [0, floor, slope],
      [length, floor, slope],
      [0, floor, -deep],
      [length, floor, -deep],
    ]);
    walls.face([
      [0, next - 0.25, -deep],
      [length, next - 0.25, -deep],
      [0, next - 0.25, slope],
      [length, next - 0.25, slope],
    ]);
    if (isLast) {
      walls.shade = 1;
      walls.panel(0, floor + parapet, length, next, 0);
    } else {
      glass.shade = 0.5;
      const parts = Math.max(1, Math.round(length / 1.4));
      for (let i = 0; i < parts; i++) {
        const [u0, u1] = [(length * i) / parts, (length * (i + 1)) / parts];
        addPane(glass, [u0 + 0.04, u1 - 0.04], [floor + 0.05, next - 0.3], -deep, {
          ...{ kind: ROOM.office, u: u0, v: floor, width: 3, height: next - floor, seed: (own + i * 7) & 255 },
          colour: C(0x7a8088),
        });
        paintedWith(walls, { surface: 'wood', colour: frame, wear: 0.3 }, own);
        walls.slab([u0 - 0.05, u0 + 0.05], [floor, next - 0.25], [-deep - 0.02, -deep + 0.07], SIDE.front + SIDE.left + SIDE.right);
      }
      walls.slab([0, length], [floor + 2.1, floor + 2.2], [-deep - 0.02, -deep + 0.07], SIDE.front + SIDE.top + SIDE.bottom);
      glass.shade = 1;
    }
    walls.shade = 0.75;
    if (fins) {
      const many = Math.max(1, Math.round(length / fins));
      paintedWith(walls, { ...wall, colour: fin }, own);
      for (let i = 0; i < many; i++) {
        const u = (length * i) / many;
        walls.slab([u - 0.12, u + 0.12], [floor, next - 0.25], [-deep, slope * 0.4], SIDE.noBack);
      }
    }
    walls.shade = 1;
  });
}
