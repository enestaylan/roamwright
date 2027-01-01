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
import { OPEN_SKY, SIDE, SURFACE, wallFrame } from '../builder/city-surface.js';
import { stuffOver, stuffSeed } from '../builder/stuff-seeds.js';
import { C } from '../builder/primitives.js';
import { buildFrontBalconies } from './front-balconies.js';
import { buildLoggia } from './front-loggias.js';
import { buildLights, infillsOf, revealSides } from './front-lights.js';
import { isInnerCorner, layMitred, neighbourOf } from './front-corners.js';
import { FRONT_DEFAULTS, crownOver } from './front-plan.js';
import { buildRelief } from './front-relief.js';
import { wallRound } from './wall-round.js';

const PARAPET = { high: 0.9, thick: 0.25, cap: 0.08 }, // metres
  STREAKED = [0.2, 0.8], // how dirty a new wall is under its sills and its coping, and how much more an old one
  IN_SHADE = 0.62; // the share of the sky that the sides of a hole see

const SLIT = 0.006,
  HAND_RAIL = 0.04, // metres that of a railing before a window is high
  OVER_DOOR = 0.08, // metres a pier begins over a door
  PROUD = 0.02, // metres an eave goes on past a wall that has none
  NEAR = 0.02, // metres at which two are at one place
  LIFTED = 0.005, // metres over the wall's own foot at which what stands before it ends, so that it is over the ceiling of the room below, not in it
  EAVE_BACK = 0.5; // metres an eave goes in over the wall

// Matching sheets keep their joints in line across the wall and its trim. Tiles encode their size instead.
const paintedWith = (faces, { surface = 'render', colour = 0xcfc8ba, wear = 0.35, seed, tile, slab }, own, wall) => {
  const aligned = surface === wall?.surface ? wall.seed : undefined;
  faces.use(
    SURFACE[surface],
    C(colour),
    wear,
    stuffSeed({ surface, tile, slab: slab ?? (surface === wall?.surface ? wall.slab : undefined) }, seed ?? aligned ?? own),
  );
};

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
 * @param {boolean} closed Whether the painted pane always stays.
 * @param {object[]} [infills=[]] What goes on from it in the plane of its glass (`infillsOf`).
 */
function buildWindow(faces, hole, wall, seed, closed, infills = []) {
  const { u0, u1, v0, v1, sunk = 0.18, panes = [2, 1], lights, bar = 0.05, frame = 0x4a4642, hood, ledge, surround, guard, blade } = hole,
    reveal = revealSides(hole, infills),
    { shade } = faces;
  faces.shade = shade * IN_SHADE;
  paintedWith(faces, hole.lining ?? wall, seed);
  faces.recess([u0, u1], [v0, v1], [-sunk, 0], ledge ? reveal & ~SIDE.bottom : reveal); // the ledge is its floor
  faces.shade = shade;
  if (bar > 0) {
    paintedWith(faces, { surface: 'paint', colour: frame, wear: 0.2 }, seed);
    const deep = [-sunk - 0.03, -sunk + 0.04],
      half = bar / 2,
      // With a permanent pane the back is buried. Keep the outer edges where a frame projects past the masonry.
      sides = closed ? SIDE.front : SIDE.front + SIDE.back,
      recessed = closed && deep[1] <= 0,
      post = (from, to, omit = 0) => faces.slab([from, to], [v0, v1], deep, sides + SIDE.left + SIDE.right - omit),
      rail = (from, to, omit = 0) => faces.slab([u0, u1], [from, to], deep, sides + SIDE.top + SIDE.bottom - omit);
    post(u0, u0 + bar, recessed ? SIDE.left : 0);
    post(u1 - bar, u1, recessed ? SIDE.right : 0);
    rail(v0, v0 + bar, recessed ? SIDE.bottom : 0);
    rail(v1 - bar, v1, recessed ? SIDE.top : 0);
    if (lights) buildLights(faces, lights, hole, { bar, deep, sunk });
    for (let i = 1; !lights && i < panes[0]; i++) post(u0 + ((u1 - u0) * i) / panes[0] - half, u0 + ((u1 - u0) * i) / panes[0] + half);
    for (let i = 1; !lights && i < panes[1]; i++) rail(v0 + ((v1 - v0) * i) / panes[1] - half, v0 + ((v1 - v0) * i) / panes[1] + half);
  }
  if (blade) {
    const { at, thick = 0.05, out = 0.15, upright = false, colour = frame } = blade,
      [from, to] = upright ? (hole.whole ?? [u0, u1]) : [v0, v1],
      centre = from + (to - from) * at,
      left = upright ? u0 : v0,
      right = upright ? u1 : v1,
      span = [Math.max(left, centre - thick / 2), Math.min(right, centre + thick / 2)];
    // Where a wall divides the pane, keep the fin in its original place across the whole window.
    if (span[1] > span[0]) {
      paintedWith(faces, { surface: 'metal', colour, wear: 0.2 }, seed);
      // The recess closes its ends up to the wall face. Only the projecting tips need caps.
      const across = upright ? span : [u0, u1],
        up = upright ? [v0, v1] : span,
        ends = upright ? SIDE.bottom + SIDE.top : SIDE.left + SIDE.right;
      faces.slab(across, up, [-sunk, out], (closed ? SIDE.noBack : SIDE.all) - ends);
      if (out > 0) faces.slab(across, up, [0, out], ends);
    }
  }
  if (guard) {
    const { bars, thick = 0.022, out = 0.07, upright = false, colour = frame, high } = guard,
      top = high ? Math.min(v1, v0 + high) : v1,
      [from, to] = upright ? [u0 + bar, u1 - bar] : [v0 + bar, top - bar],
      deep = [out - sunk - thick / 2, out - sunk + thick / 2];
    paintedWith(faces, { surface: 'paint', colour, wear: 0.2 }, seed);
    for (let i = 1; i <= bars; i++) {
      const at = from + ((to - from) * i) / (bars + 1),
        across = [at - thick / 2, at + thick / 2];
      if (upright) faces.slab(across, [v0, top], deep, SIDE.front + SIDE.back + SIDE.left + SIDE.right);
      else faces.slab([u0, u1], across, deep, SIDE.front + SIDE.back + SIDE.top + SIDE.bottom);
    }
    // what ends before the head of the window has a hand rail
    if (high) faces.slab([u0, u1], [top - HAND_RAIL, top], [deep[0] - 0.01, deep[1] + 0.01], SIDE.all);
  }
  if (ledge) {
    const { out = 0.08, high = 0.06, colour = 0xb7b1a5 } = ledge;
    paintedWith(faces, { surface: 'concrete', colour, wear: 0.5 }, seed);
    // its top over what of the wall ends at the same height beside it
    faces.slab([u0 - 0.05, u1 + 0.05], [v0 - high, v0 + 2 * LIFTED], [-sunk + (bar > 0 ? 0.04 : 0), out], SIDE.noBack);
  }
  if (hood) {
    paintedWith(faces, { surface: 'concrete', colour: hood.colour ?? wall.colour, wear: 0.4 }, seed);
    faces.slab([u0 - 0.1, u1 + 0.1], [v1, v1 + (hood.high ?? 0.12)], [0, hood.out ?? 0.3], SIDE.noBack);
  }
  if (surround) {
    const { wide = 0.16, out = 0.1, colour = frame, surface = 'render', wear = 0.2 } = surround,
      deep = [-LIFTED, out];
    paintedWith(faces, { surface, colour, wear }, seed);
    for (const high of [
      [v0 - wide, v0],
      [v1, v1 + wide],
    ])
      faces.slab([u0 - wide, u1 + wide], high, deep, SIDE.noBack);
    // the jambs stand between the two, which close them above and below
    for (const across of [
      [u0 - wide, u0],
      [u1, u1 + wide],
    ])
      faces.slab(across, [v0, v1], deep, SIDE.front + SIDE.left + SIDE.right);
  }
}

/**
 * Builds one front.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces
 * @param {object} front Of `readBuilding`: its line `from` `to` (outside to its right), its `levels`, how many of its storeys are cellars (`lowest`), its `holes`,
 *   what each of its storeys has for a wall (`own`), the stretches of its top that are `bare` (`{ from, to }` metres, the whole of it if not said), its `number`, and `words`: what `planFront` takes, and
 *   `base`: `{ high, surface, colour, out }`, its foot, counted from the first floor over the cellars;
 *   `bands`: `{ low, high, surface, colour, out, storeys, under, tip, fall }`, one along each floor, from `low` to `high` metres over it, and along `under` of the cellars where the land falls away from them;
 *   with `fall` its top slopes down that many metres to the outer edge. With `back` it stands off the wall, a parapet that many metres before it; `pieces: { slant, gap }` breaks it at each pier, its ends cut back by `slant` metres; `past` lets the one along
 *   the wall's top rise over it. `tip` splays the front edge past free ends by that many metres.
 *   On a tiled finish, `tile` is the side of a square in metres (default 0.1).
 *   `piers`: `{ every, at, width, out, surface, colour, from, to, ends, past, finishes, over }`, upright, from storey `from` to `to` and `past` metres more, at every so many metres or at these. Set `over` to begin above doors instead of skipping them.
 *   Overrides in `finishes` count from zero on the left, including skipped piers. `fins` are the same, thin.
 *   `louvres`: `{ every, low, high, deep, thick, out, surface, colour }`, level blades across the whole front, before its windows too, from `low` metres over the first floor to `high`;
 *   `reliefs`: bands in low relief on solid wall, each as for `buildRelief`. `slant` on a pier cuts both edges back that many metres at its nose.
 *   `lean`: radians, how far it leans outward as it rises (`leaning-fronts.js`);
 *   `entrance`: a barred door with a glazed frame, its `panes`, `bar` and `frame` as for a window;
 *   `balconies`: `FrontBalconies` (`front-balconies.js`); `loggias`: `FrontLoggias` (`front-loggias.js`);
 *   `crown`: `{ kind: 'parapet' | 'eave' | 'none', high, out, surface, colour, overRoof }`; `overRoof`: under a pitched roof too the parapet goes up, and the roof ends behind it, with no eave there.
 * @param {object} o
 * @param {number} o.foot How far down it goes, metres.
 * @param {number} [o.pierTop] Where its piers and fins end at the highest, metres: the underside of an eave over them. The wall's top unless given.
 * @param {object[]} [o.fronts] All of the building's, so that what runs along them goes round their corners in one.
 * @param {boolean} [o.closed=false] Leave out frame faces hidden by permanent painted panes and the sides of their recesses.
 * @param {boolean} [o.crowned=true] Whether it has its crown: a wall under a pitched roof has none, unless its parapet says `overRoof`.
 * @param {import('../builder/city-surface.js').CityFaces} [o.painted] Where the panes go of balconies that are glazed in, its frame set by this.
 */
export function buildFront(faces, front, { foot, closed = false, crowned = true, pierTop = Infinity, fronts = [], painted = null }) {
  const { from, to, levels, lowest = 0, holes, words, number = 0 } = front,
    { frame, length } = wallFrame(from, to, 0),
    wall = stuffOver(FRONT_DEFAULTS.wall, words.wall),
    own = (number * 17 + 5) & 255,
    top = levels.at(-1),
    ground = levels[lowest] ?? levels[0];
  faces.place(frame, OPEN_SKY);
  // the wall itself, storey by storey, so that each may have its own colour
  const { free = [{ from: 0, to: length }], bare = [{ from: 0, to: length }] } = front,
    isFree = free.length === 1 && free[0].to - free[0].from > length - NEAR,
    crown = crownOf(front),
    eave = crowned && crown.kind === 'eave' && bare.length === 1 && bare[0].to - bare[0].from > length - NEAR ? crown.out : 0,
    rows = [isFree ? foot : levels[0], ...levels.slice(1)],
    infills = infillsOf(holes, levels),
    openings = infills.length ? [...holes, ...infills] : holes;
  rows.slice(1).forEach((high, k) => {
    const stuff = stuffOver(wall, front.own?.[k].wall);
    paintedWith(faces, stuff, own);
    wallRound(faces, {
      across: [0, length],
      up: [rows[k], high],
      floor: levels[k],
      holes: openings,
      eave: high === top ? eave : 0,
      drip: STREAKED[0] + STREAKED[1] * (stuff.wear ?? 0.35),
    });
    // under its lowest floor only where it stands on no other wall, which goes up to there
    if (!k && !isFree) for (const { from: left, to: right } of free) wallRound(faces, { across: [left, right], up: [foot, levels[0]] });
  });
  for (const hole of holes) {
    // A closed house has only the painted lobby behind its door. Frame it where that pane stands.
    if (hole.door?.barred && words.entrance) {
      buildWindow(faces, { ...words.entrance, ...hole, sunk: words.thick }, wall, own, closed);
      continue;
    }
    if (hole.kind === 'loggia') {
      const stuff = stuffOver(wall, front.own?.[hole.storey]?.wall);
      buildLoggia(faces, hole, stuff, own, inner => buildWindow(faces, inner, stuff, own, closed));
      continue;
    }
    if (hole.kind !== 'window') {
      if (hole.door?.kind === 'open') continue; // the room behind goes on through the whole of it (`buildCell`)
      faces.shade = IN_SHADE;
      paintedWith(faces, wall, own);
      faces.recess([hole.u0, hole.u1], [hole.v0, hole.v1], [-words.thick / 2, 0]);
      faces.shade = 1;
      continue;
    }
    buildWindow(faces, hole, wall, own, closed, infills);
    if (hole.slits) buildSlits(faces, hole, { holes, length, floor: levels[hole.storey], seed: own });
    for (const [panel, low, high] of [
      [hole.under?.sunk ? null : hole.under, levels[hole.storey] + 0.02, hole.v0],
      [hole.over, hole.v1, levels[hole.storey + 1] - 0.02],
    ]) {
      if (!panel) continue;
      paintedWith(faces, panel, own);
      faces.panel(hole.u0 - 0.02, low, hole.u1 + 0.02, high, panel.out ?? 0.02);
    }
  }
  for (const { u0, u1, v0, v1, deep, front: face, stuff, sides } of infills) {
    faces.shade = IN_SHADE;
    paintedWith(faces, wall, own);
    faces.recess([u0, u1], [v0, v1], [-deep, 0], sides);
    faces.shade = 1;
    paintedWith(faces, stuff, own);
    faces.panel(u0, v0, u1, v1, face);
  }
  const met = neighbourOf(front, fronts, front.storeys?.at(-1), false),
    isInner = Boolean(met?.at) && isInnerCorner(met.at),
    // `off` metres from the wall's two ends: what runs along it ends there, in the plane of the last one's side
    uprights = (piers, off = 0) => {
      if (!piers) return [];
      const { every = 6, at, out = 0.25, from: first = 0, to: last = Infinity, ends = true, past = 0, over = false } = piers,
        width = Math.min(length, piers.width ?? 0.5),
        count = Math.max(1, Math.round(length / every)),
        low = first === 0 ? null : levels[Math.min(levels.length - 1, lowest + first)],
        high = Math.min(pierTop, last === Infinity ? top : levels[Math.min(levels.length - 1, lowest + last)]) + past,
        places = at ?? Array.from({ length: count + 1 }, (_, i) => (length * i) / count).slice(ends ? 0 : 1, ends ? undefined : -1);
      return places
        .map(u => Math.min(length - width / 2 - off, Math.max(width / 2 + off, u)))
        .map((u, i) => ({ index: at || ends ? i : i + 1, u0: u - width / 2, u1: u + width / 2, v0: low, v1: high, out }))
        .map(pier => {
          const isOn = !free.some(part => part.from < pier.u1 - NEAR && part.to > pier.u0 + NEAR),
            // in an inner corner the one of two is a hair lower than the other, whose top lies over its own
            less = pier.u0 < NEAR && isInner ? LIFTED : 0;
          // The base returning round the corner already has its underside at foot + LIFTED.
          const v0 = (low ?? (isOn ? levels[0] : foot + 2 * LIFTED)) + less,
            v1 = high - less * 2,
            doors = holes.filter(hole => hole.kind === 'door' && hole.u0 < pier.u1 && hole.u1 > pier.u0 && hole.v0 < v1 && hole.v1 > v0);
          if (doors.length && !over) return null;
          return { ...pier, v0: Math.max(v0, ...doors.map(door => door.v1 + OVER_DOOR)), v1 };
        })
        .filter(pier => pier && pier.v1 - pier.v0 > NEAR);
    },
    layUprights = (list, told, sides) => {
      if (!list.length) return;
      const finish = stuffOver({ surface: wall.surface, colour: wall.colour, tile: wall.tile, wear: 0.4 }, told);
      for (const { index, u0, u1, v0, v1, out } of list) {
        const change = told.finishes?.[index];
        paintedWith(faces, change ? stuffOver(finish, change) : finish, own, wall);
        const slant = change?.slant ?? told.slant;
        if (slant) layMitred(faces, { across: [u0, u1], up: [v0, v1], deep: [0, out], ends: [{ slant }, { slant }], sides });
        else faces.slab([u0, u1], [v0, v1], [0, out], sides);
      }
    },
    piers = uprights(words.piers),
    // what stands before the wall at these heights at least as far as this: what runs along it ends there
    before = (low, high, out) => piers.filter(pier => pier.out >= out && pier.v0 <= low + 2 * LIFTED && pier.v1 >= high - 2 * LIFTED),
    // every upright that rises between these heights, a little broader: what runs along the wall is parted there
    between = (low, high, gap = 0.01) =>
      piers.filter(pier => pier.v0 < high && pier.v1 > low).map(({ u0, u1 }) => ({ u0: u0 - gap, u1: u1 + gap, isPier: true })),
    // a piece of what runs along the wall, round the corner in one with the wall that meets it there; `alike` finds what that one has
    run = ([u0, u1], up, out, storey, alike, { back = 0, tip = 0, fall = 0, slants = [], sides = back ? SIDE.all : SIDE.noBack } = {}) =>
      layMitred(faces, {
        ...{ across: [u0, u1], up, deep: [back, out], sides, fall },
        tips: tip ? [u0 < NEAR ? tip : 0, u1 > length - NEAR ? tip : 0] : undefined,
        ends: [u0 < NEAR, u1 > length - NEAR].map((isThere, i) => {
          if (slants[i]) return { slant: slants[i] };
          const met = isThere && neighbourOf(front, fronts, storey, i === 1),
            its = met && met.at && alike(met.front);
          return its ? { at: met.at, deep: [its.back ?? 0, its.out] } : null;
        }),
      });
  for (const relief of words.reliefs ?? []) buildRelief(faces, relief);
  layUprights(piers, words.piers, SIDE.noBack);
  layUprights(
    uprights(words.fins && { width: 0.12, every: 1.5, ...words.fins }, LIFTED),
    words.fins,
    SIDE.front + SIDE.left + SIDE.right + SIDE.top,
  );
  const base = words.base && ground < top ? { high: 0.8, out: 0.05, surface: 'stone', wear: 0.5, ...words.base } : null,
    rim = base ? ground + base.high : -Infinity,
    // what stands on the wall has the band round its own foot
    stoodOn = bare.length ? [{ from: 0, to: bare[0].from }, ...bare.map(({ to: end }, i) => ({ from: end, to: bare[i + 1]?.from ?? length }))] : [{ from: 0, to: length }]; // prettier-ignore
  for (const band of bandsOf(words)) {
    const { low, high, out, back, pieces, past, tip } = band;
    paintedWith(faces, { surface: 'concrete', ...band }, own, wall);
    for (let k = 0; k < levels.length; k++) {
      if (!isBanded(band, k, lowest)) continue;
      const v1 = past ? levels[k] + high : Math.min(top, levels[k] + high),
        v0 = base && base.out >= out && levels[k] + low < rim ? Math.max(rim, foot) : levels[k] + low;
      if (v1 - v0 < NEAR) continue;
      const isTop = k === levels.length - 1,
        cut = [
          ...(back ? [] : holes.filter(hole => hole.v0 < v1 && hole.v1 > v0)),
          ...(pieces ? between(v0, v1, pieces.gap) : before(v0, v1, out)),
          ...(isTop ? stoodOn.map(part => ({ u0: part.from, u1: part.to })) : []),
        ].sort((a, b) => a.u0 - b.u0),
        storey = front.storeys?.[Math.min(k, levels.length - 2)],
        alike = other => {
          const at = other.levels.findIndex(level => Math.abs(level - levels[k]) < NEAR);
          return at >= 0 && bandsOf(other.words).find(each => isBanded(each, at, other.lowest) && each.low === low && each.high === high);
        };
      let left = 0,
        begins = 0; // how much its left end is cut back, as where it follows on a pier
      const slantAt = ({ isPier }) => (isPier && pieces.slant) || 0;
      for (const each of [...cut, { u0: length, u1: length }]) {
        if (each.u0 - left > 0.05)
          run([left, each.u0], [v0, v1], out, storey, alike, { back, tip, fall: band.fall, slants: [begins, slantAt(each)] });
        if (each.u1 > left) [left, begins] = [each.u1, slantAt(each)];
      }
    }
  }
  if (words.louvres) {
    const { every = 0.6, low = 0.4, high = top - ground, deep = 0.22, thick = 0.05, out = 0.1, surface = 'metal', colour = 0x2b2f32, wear = 0.2 } = words.louvres; // prettier-ignore
    paintedWith(faces, { surface, colour, wear }, own);
    for (let v = ground + low; v + thick <= Math.min(top, ground + high); v += every)
      faces.slab([0.02, length - 0.02], [v, v + thick], [out, out + deep], SIDE.all);
  }
  if (base) {
    const { high, out } = base,
      low = foot + LIFTED,
      // The foot stops beside the lowest doors. Higher doors can have windows below their sills.
      cut = [...holes, ...before(low, rim, out)]
        .filter(hole => hole.v0 < rim && hole.v1 > low)
        .map(({ u0, u1, v0, v1, kind }) => ({
          u0: Math.max(0, u0),
          u1: Math.min(length, u1),
          // under a door higher up it ends a hair below the sill, where the paving before it lies
          v0: kind === 'window' ? Math.max(v0, low) : v0 <= levels[0] ? low : Math.max(v0 - LIFTED, low),
          v1: Math.min(v1, rim),
        }))
        .sort((a, b) => a.v0 - b.v0),
      edges = [...new Set([0, length, ...cut.flatMap(({ u0, u1 }) => [u0, u1])])].sort((a, b) => a - b),
      alike = other => {
        const { high: itsHigh = 0.8, out: itsOut = 0.05 } = other.words.base ?? { high: NaN };
        return itsHigh === high && other.storeys[0] === front.storeys[0] && { out: itsOut };
      },
      put = (u0, u1, v0, v1) => {
        if (u1 - u0 < 0.001 || v1 - v0 < 0.001) return;
        const sides = SIDE.front | SIDE.top | SIDE.bottom | (u0 === 0 ? SIDE.left : 0) | (u1 === length ? SIDE.right : 0);
        run([u0, u1], [v0, v1], out, front.storeys?.[lowest], alike, { sides });
      };
    paintedWith(faces, base, own, wall);
    // A cellar door may span several windows above it. Split at every jamb and cut each strip at all its openings.
    for (let i = 1; i < edges.length; i++) {
      const [left, right] = [edges[i - 1], edges[i]];
      let begins = low;
      for (const hole of cut) {
        if (hole.u1 <= left || hole.u0 >= right) continue;
        put(left, right, begins, hole.v0);
        begins = Math.max(begins, hole.v1);
      }
      put(left, right, begins, rim);
    }
    // Close the jambs only where the cut exposes stone. Two adjacent strips share no hidden faces.
    for (const { u0, u1, v0, v1 } of cut) {
      const up = [v0, v1];
      if (u0 > 0) faces.slab([0, u0], up, [0, out], SIDE.right);
      if (u1 < length) faces.slab([u1, length], up, [0, out], SIDE.left);
    }
  }
  if (words.balconies) {
    painted?.place(frame, OPEN_SKY);
    buildFrontBalconies(faces, painted, front, wall);
  }
  if (crowned) for (const stretch of stretchesOf(front)) buildCrown(faces, front, stretch, { top, wall, own, fronts });
}

const stretchesOf = ({ bare, length }) => bare ?? [{ from: 0, to: length }];

const bandsOf = ({ bands }) =>
  (bands ? [].concat(bands) : []).map(band => ({ low: -0.3, high: 0, out: 0.06, storeys: null, under: 0, back: 0, ...band }));

// Whether a band runs along the floor of a level.
const isBanded = ({ storeys, under }, level, lowest) => level >= lowest - under && (!storeys || storeys.includes(level - lowest));

/**
 * How far a continuous band brings the mounting face of a wall fitting forward.
 * A hole cuts through the whole height of the band, even where the fitting would clear the hole itself.
 *
 * @param {object} front As for `buildFront`.
 * @param {object} front.words The finish of the wall, including any bands.
 * @param {number[]} front.levels Heights of the floors and roof in metres.
 * @param {number} [front.lowest=0] Number of cellar levels below the ground floor.
 * @param {object[]} front.holes Openings in the face, including windows and doors.
 * @param {object} place The fitting's bounds as from `wallServiceRoom('alarm', [2, 3.5])`.
 * @param {number} place.u0 Metres along the wall to its first edge.
 * @param {number} place.u1 Metres along the wall to its last edge.
 * @param {number} place.v0 Metres above the ground floor to its foot.
 * @param {number} place.v1 Metres above the ground floor to its head.
 * @returns {number} Metres out from the wall, zero where no band backs the whole fitting.
 */
export function bandBehind({ words, levels, lowest = 0, holes }, { u0, u1, v0, v1 }) {
  if (!words.bands) return 0;
  let depth = 0;
  for (const band of bandsOf(words)) {
    if (band.out <= depth || band.pieces) continue;
    for (let k = 0; k < levels.length; k++) {
      if (!isBanded(band, k, lowest)) continue;
      const low = levels[k] + band.low,
        high = levels[k] + band.high;
      if (v0 < low || v1 > high) continue;
      if (!band.back && holes.some(h => h.u1 > u0 && h.u0 < u1 && h.v1 > low && h.v0 < high)) continue;
      depth = band.out;
      break;
    }
  }
  return depth;
}

const crownOf = front => ({ kind: 'parapet', high: PARAPET.high, out: 0.06, ...crownOver(front) });

// The top of a wall, along one stretch of it that nothing stands on.
function buildCrown(faces, front, { from, to, stops = [] }, { top, wall, own, fronts }) {
  const {
      kind,
      high,
      out,
      surface = wall.surface,
      colour = wall.colour,
      wear = 0.5,
      tile = surface === wall.surface ? wall.tile : undefined,
      seed,
    } = crownOf(front),
    { thick, cap } = PARAPET,
    { length } = front,
    isEave = kind === 'eave';
  if (kind === 'none') return;
  // what each end of it meets: the wall of a higher house, a crown like it round the corner, one that goes on in line, another kind, or nothing
  const ends = [from < NEAR, to > length - NEAR].map((isThere, i) => {
      if (stops[i]) return { past: 0 };
      const met = isThere && neighbourOf(front, fronts, front.storeys?.at(-1), i === 1);
      if (!met || Math.abs(met.front.levels.at(-1) - top) > NEAR) return { past: out };
      const its = crownOf(met.front),
        isOn = i
          ? stretchesOf(met.front).some(part => part.from < NEAR)
          : stretchesOf(met.front).some(part => part.to > met.front.length - NEAR);
      if (!isOn || its.kind !== kind || its.high !== high) return { past: met.at ? Math.min(out, PROUD) : 0 };
      return met.at ? { past: 0, at: met.at, out: its.out } : { past: 0 };
    }),
    run = (up, [back, before], sides, isCap) =>
      layMitred(faces, {
        ...{ across: [from - (isCap ? ends[0].past : 0), to + (isCap ? ends[1].past : 0)], up, deep: [back(out), before(out)], sides },
        ends: ends.map(end => (end.at ? { at: end.at, deep: [back(end.out), before(end.out)] } : null)),
      });
  paintedWith(faces, { surface, colour, wear, tile, seed }, own, wall);
  if (isEave) {
    run([top, top + high], [() => -EAVE_BACK, wide => wide], SIDE.all, true);
    return;
  }
  faces.drip = STREAKED[0] + STREAKED[1] * wear;
  run([top, top + high], [() => -thick, () => 0], SIDE.front + SIDE.back, false);
  faces.drip = 0;
  run([top + high, top + high + cap], [wide => -thick - wide, wide => wide], SIDE.all, true);
}
