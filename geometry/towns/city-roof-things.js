/**
 * What stands on the flat roofs of a town of today: stair heads, lift houses, water tanks on legs, coolers, ducts, vents, roof lights,
 * aerials, dishes, sun panels and chimneys. Each is built round the origin of a frame on the roof. Worker-safe.
 *
 * ```js
 * import { CityFaces, SURFACE } from 'roamwright/geometry/builder/city-surface.js';
 * import { buildRoofThing } from 'roamwright/geometry/towns/city-roof-things.js';
 *
 * const [walls, glass] = [new CityFaces(), new CityFaces()], // both frames where it is to stand, at the height of the roof
 *   dress = { seed: 7, wear: 0.4, wall: { surface: SURFACE.render, colour: [0.6, 0.55, 0.47] } };
 * buildRoofThing({ walls, glass, dress, level: 0 }, 'liftHouse', 0.3);
 * ```
 *
 * @level part
 * @need the house of a lift, the head of the stairs, roof lights, aerials, coolers and sun panels on a flat roof
 * @module
 */

import { buildLiftHouse, buildStairHead } from './city-roof-houses.js';
import { ROOM, SIDE, SURFACE, wearPart } from '../builder/city-surface.js';
import { LEVEL, addPane } from './city-window.js';
import { mendedFelt, roofPots, roofSeats, sunBoiler, washingLine } from './roof-life.js';

const GREY = [0.36, 0.37, 0.37],
  PALE = [0.55, 0.55, 0.53],
  BLACK = [0.03, 0.03, 0.03],
  SILICON = [0.025, 0.035, 0.075],
  STAVES = [0.26, 0.17, 0.11],
  POT = [0.42, 0.2, 0.12];

function waterTank(work, pick, grown) {
  const { walls, dress, level } = work,
    legs = (2.2 + pick * 1.6) * grown,
    radius = (1.4 + pick * 0.45) * grown,
    high = 3 * grown,
    sides = level === LEVEL.far ? 8 : 16;
  walls.use(SURFACE.metal, [0.14, 0.12, 0.1], 0.9, dress.seed);
  const spread = radius * 0.72;
  for (const u of [-spread, spread]) for (const out of [-spread, spread]) walls.bar([u, 0, out], [u, legs, out], 0.075);
  if (level !== LEVEL.far) {
    for (const out of [-spread, spread]) {
      walls.bar([-spread, 0.3, out], [spread, legs - 0.2, out], 0.025);
      walls.bar([spread, 0.3, out], [-spread, legs - 0.2, out], 0.025);
      walls.bar([out, 0.3, -spread], [out, legs - 0.2, spread], 0.025);
    }
  }
  walls.slab([-radius, radius], [legs - 0.05, legs + 0.12], [-radius, radius], SIDE.all);
  walls.use(SURFACE.wood, STAVES, 0.8, dress.seed);
  walls.drum([0, legs + 0.12, 0], high, [radius, radius * 0.96], { sides, capped: false });
  if (level === LEVEL.near) {
    walls.use(SURFACE.metal, [0.12, 0.09, 0.07], 0.9, dress.seed);
    for (let i = 0; i < 6; i++)
      walls.drum([0, legs + 0.3 + i * (0.34 + i * 0.03), 0], 0.045, [radius + 0.015, radius + 0.015], { sides, capped: false });
    walls.bar([radius + 0.06, 0, 0], [radius + 0.06, legs + high, 0], 0.03);
  }
  walls.use(SURFACE.felt, [0.1, 0.095, 0.09], 0.6, dress.seed);
  walls.drum([0, legs + high + 0.12, 0], 0.95, [radius + 0.1, 0.05], { sides, capped: false });
}

function cooler(work, pick) {
  const { walls, dress, level } = work,
    [half, deep, high] = [0.75 + pick * 0.6, 0.55 + pick * 0.3, 0.95 + pick * 0.5];
  walls.use(SURFACE.metal, PALE, dress.wear * 0.9, dress.seed);
  if (level === LEVEL.far) return walls.slab([-half, half], [0, 0.18 + high], [-deep, deep], SIDE.all - SIDE.bottom);
  walls.slab([-half, half], [0.18, 0.18 + high], [-deep, deep], SIDE.all);
  walls.use(SURFACE.metal, GREY, 0.7, dress.seed);
  for (const u of [-half + 0.12, half - 0.24]) walls.slab([u, u + 0.12], [0, 0.18], [-deep, deep], SIDE.all - SIDE.top);
  if (level !== LEVEL.near) return;
  walls.use(SURFACE.paint, BLACK, 0.5, dress.seed);
  for (let i = 0; i < 7; i++)
    walls.panel(-half + 0.08, 0.3 + (i * (high - 0.2)) / 7, half - 0.08, 0.3 + ((i + 0.55) * (high - 0.2)) / 7, deep + 0.012);
  const fans = half > 1 ? [-half / 2, half / 2] : [0];
  for (const u of fans) {
    walls.use(SURFACE.metal, GREY, 0.6, dress.seed);
    walls.drum([u, 0.18 + high, 0], 0.13, [0.4, 0.4], { sides: 12, capped: false });
    walls.use(SURFACE.paint, BLACK, 0.4, dress.seed);
    walls.drum([u, 0.18 + high, 0], 0.06, [0.39, 0.39], { sides: 12 });
  }
}

function duct(work, pick) {
  const { walls, dress } = work,
    long = 3 + pick * 5,
    half = 0.24 + pick * 0.12;
  walls.use(SURFACE.metal, PALE, dress.wear * 0.8, dress.seed);
  if (work.level === LEVEL.far) return walls.slab([-long / 2, long / 2], [0.2, 0.35 + half * 2], [-half, half], SIDE.all - SIDE.bottom);
  walls.slab([-long / 2, long / 2], [0.35, 0.35 + half * 2], [-half, half], SIDE.all);
  walls.slab([long / 2, long / 2 + half * 2], [0, 0.35 + half * 2], [-half, half], SIDE.all);
  if (work.level !== LEVEL.near) return;
  walls.use(SURFACE.metal, GREY, 0.7, dress.seed);
  for (let u = -long / 2 + 0.6; u < long / 2; u += 1.2) {
    walls.slab([u, u + 0.05], [0.33, 0.37 + half * 2], [-half - 0.02, half + 0.02], SIDE.all);
    walls.slab([u - 0.03, u + 0.08], [0, 0.35], [-0.05, 0.05], SIDE.all);
  }
}

function vents(work, pick) {
  const { walls, dress, level } = work;
  if (level === LEVEL.far) return;
  walls.use(SURFACE.metal, GREY, 0.8, dress.seed);
  const count = 1 + Math.floor(pick * 3);
  for (let i = 0; i < count; i++) {
    const high = 0.5 + ((pick * 7 + i * 0.37) % 1) * 0.7;
    walls.drum([i * 0.55, 0, (i % 2) * 0.4], high, [0.07, 0.07], { sides: 8, capped: false });
    walls.drum([i * 0.55, high, (i % 2) * 0.4], 0.12, [0.15, 0.06], { sides: 8 });
  }
}

function roofLight(work, pick) {
  const { walls, glass, dress } = work,
    [half, deep] = [0.8 + pick * 0.9, 1.2 + pick * 1.4],
    room = { kind: ROOM.stair, u: -half, v: 0, width: half * 2, height: 2, seed: dress.seed, colour: PALE };
  walls.use(SURFACE.metal, GREY, dress.wear, dress.seed);
  walls.slab([-half, half], [0, 0.35], [-deep, deep], SIDE.all - SIDE.top - SIDE.bottom);
  glass.use(room.kind, room.colour, 0.1, room.seed);
  for (const side of [1, -1]) {
    const eave = half * side,
      low = [eave, 0.35, side > 0 ? deep : -deep],
      far = [eave, 0.35, side > 0 ? -deep : deep];
    glass.face([low, far, [0, 0.35 + half * 0.5, low[2]], [0, 0.35 + half * 0.5, far[2]]]);
  }
  walls.face([
    [-half, 0.35, deep],
    [half, 0.35, deep],
    [0, 0.35 + half * 0.5, deep],
    [0, 0.35 + half * 0.5, deep],
  ]);
  walls.face([
    [half, 0.35, -deep],
    [-half, 0.35, -deep],
    [0, 0.35 + half * 0.5, -deep],
    [0, 0.35 + half * 0.5, -deep],
  ]);
}

function aerial(work, pick) {
  const { walls, dress, level } = work;
  if (level === LEVEL.far) return;
  const high = 2.4 + pick * 2.6;
  walls.use(SURFACE.metal, GREY, 0.7, dress.seed);
  walls.bar([0, 0, 0], [0, high, 0], 0.025);
  if (pick < 0.65) {
    walls.bar([-0.7, high - 0.2, 0], [0.7, high - 0.2, 0], 0.014);
    for (let i = 0; i < 7; i++)
      walls.bar([-0.6 + i * 0.2, high - 0.2, -0.32 + i * 0.02], [-0.6 + i * 0.2, high - 0.2, 0.32 - i * 0.02], 0.008);
    return;
  }
  walls.use(SURFACE.metal, PALE, 0.5, dress.seed);
  walls.drum([0, 1.1, 0.1], 0.14, [0.12, 0.42], { sides: 12 });
}

// Rows of panels that lean to the sun, each panel in its pale frame; far off a row is one.
function sunPanels(work, pick) {
  const { walls, dress, level } = work,
    rows = pick < 0.4 ? 1 : 2,
    panels = level === LEVEL.near ? 4 : 1,
    wide = 4.2 / panels;
  for (let row = 0; row < rows; row++) {
    const out = (row - (rows - 1) / 2) * 1.75,
      // a face along the slope, `by` metres within the panel's edge and `up` over it
      leaning = (a, b, by, up) => {
        const at = share => [0.25 + 0.53 * share + up, out + 0.5 - 0.95 * share],
          [low, high] = [at(by), at(1 - by)];
        return [[a + by, ...low], [b - by, ...low], [a + by, ...high], [b - by, ...high]]; // prettier-ignore
      };
    for (let i = 0; i < panels; i++) {
      const [a, b] = [-2.1 + i * wide + 0.015, -2.1 + (i + 1) * wide - 0.015],
        frame = leaning(a, b, 0, 0);
      walls.use(SURFACE.metal, PALE, 0.4, dress.seed);
      walls.face(frame);
      walls.face([1, 0, 3, 2].map(k => frame[k]));
      walls.use(SURFACE.metal, SILICON, 0.1, dress.seed);
      walls.face(leaning(a, b, 0.035, 0.012));
    }
    if (level === LEVEL.near)
      for (const u of [-1.7, 0, 1.7]) {
        walls.use(SURFACE.metal, PALE, 0.4, dress.seed);
        walls.bar([u, 0, out - 0.4], [u, 0.72, out - 0.4], 0.02);
        walls.bar([u, 0, out + 0.45], [u, 0.26, out + 0.45], 0.02);
      }
  }
}

const THINGS = {
  stairHead: buildStairHead,
  liftHouse: buildLiftHouse,
  waterTank,
  cooler,
  duct,
  vents,
  roofLight,
  aerial,
  sunPanels,
  washing: washingLine,
  sunBoiler,
  seats: roofSeats,
  pots: roofPots,
  mended: mendedFelt,
};

/** The names of what {@link buildRoofThing} can make. */
export const ROOF_THINGS = Object.freeze(Object.keys(THINGS));

/**
 * Builds one thing on a roof.
 *
 * @param {import('./city-window.js').HouseWork} work The house; the frame of both its builders stands where the thing is to stand.
 * @param {string} name One of {@link ROOF_THINGS}.
 * @param {number} pick 0 to 1: how large it is and which of its forms.
 * @param {number} [grown=1] How much larger a water tank is than that of a house of six storeys.
 */
export function buildRoofThing(work, name, pick, grown = 1) {
  const build = THINGS[name];
  if (!build) throw new RangeError(`Unknown thing on a roof "${name}". Expected one of: ${ROOF_THINGS.join(', ')}`);
  build(work, pick, grown);
}

/**
 * Builds a chimney stack with its pots.
 *
 * @param {import('./city-window.js').HouseWork} work The house, its frame set.
 * @param {number[]} foot `[u, v, out]` of its middle, where it leaves the roof.
 * @param {number} high How far it rises, metres.
 * @param {number} pots How many pots stand on it.
 */
export function buildChimney(work, [u, v, out], high, pots) {
  const { walls, dress, level } = work,
    half = 0.34,
    deep = 0.22 + pots * 0.17;
  walls.use(SURFACE.brick, dress.wall.surface === SURFACE.brick ? dress.wall.colour : [0.27, 0.13, 0.09], 0.9, dress.seed);
  walls.slab([u - half, u + half], [v, v + high], [out - deep, out + deep], SIDE.all - SIDE.bottom);
  wearPart(work, 'trim', 0.8);
  walls.slab([u - half - 0.07, u + half + 0.07], [v + high - 0.12, v + high + 0.06], [out - deep - 0.07, out + deep + 0.07], SIDE.all);
  if (level === LEVEL.far) return;
  walls.use(SURFACE.paint, POT, 0.8, dress.seed);
  for (let i = 0; i < pots; i++) walls.drum([u, v + high + 0.06, out + (i - (pots - 1) / 2) * 0.34], 0.42, [0.12, 0.09], { sides: 8 });
}

/**
 * Adds a small window to a sloping roof's dormer: its box, its front, its own little roof.
 *
 * @param {import('./city-window.js').HouseWork} work The house, the frame of the front below set.
 * @param {number} middle Metres along the front.
 * @param {number} foot The height the slope begins at.
 * @param {{ kind: number, seed: number }} room What is seen in it; its place and size are set here.
 */
export function buildDormer(work, middle, foot, room) {
  const { walls, glass, level } = work,
    half = 0.62,
    [low, high] = [foot + 0.42, foot + 2.15],
    front = -0.3,
    back = -1.5;
  wearPart(work, 'slate');
  walls.slab([middle - half, middle + half], [low, high], [back, front], SIDE.left + SIDE.right);
  wearPart(work, 'trim', work.dress.wear * 0.6);
  walls.panel(middle - half, low, middle + half, high, front);
  addPane(glass, [middle - half + 0.16, middle + half - 0.16], [low + 0.2, high - 0.2], front + 0.02, {
    ...room,
    u: middle - 1.4,
    v: foot,
    width: 2.8,
    height: 2.5,
  });
  if (level !== LEVEL.far) {
    wearPart(work, 'frame');
    walls.slab([middle - 0.03, middle + 0.03], [low + 0.2, high - 0.2], [front, front + 0.05], SIDE.noBack);
    walls.slab([middle - half + 0.1, middle + half - 0.1], [low + 0.95, low + 1], [front, front + 0.045], SIDE.noBack);
  }
  wearPart(work, 'roof');
  walls.slab([middle - half - 0.14, middle + half + 0.14], [high, high + 0.1], [back - 0.3, front + 0.16], SIDE.all);
}
