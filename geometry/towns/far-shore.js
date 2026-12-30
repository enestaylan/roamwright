/**
 * What stands far off round a town of today or of old: a shore or a ridge of roofs over each other, domed halls with half domes and slender
 * towers, round or square towers that end as they like, long rows of arches, and a wall with its towers along a line. A great hall that the eye rests on is
 * `greatDomedHall` (great-domed-hall.js). Each thing is one plain row that says where it is,
 * by a place on the map or by a bearing and a distance, and how large; what it needs of faces is what is seen of it from half a
 * kilometre and more. Its windows are alight by night. For `createCityMaterial`. Worker-safe.
 *
 * ```js
 * import { buildFarShore } from 'roamwright/geometry/towns/far-shore.js';
 * import { cityMesh } from 'roamwright/rendering/towns/city-mesh.js';
 * import { cityUniforms, createCityMaterial } from 'roamwright/rendering/towns/city-material.js';
 *
 * const things = [
 *   // a hall with a dome, two half domes, a court before it and four slender towers
 *   { kind: 'domes', x: -870, z: 1040, size: 60, height: 53, halves: 2, court: true, spires: [76, 76, 56, 56] },
 *   // a small one with a single tower beside it, by its bearing (0 north, 90 east) and how far off it is
 *   { kind: 'domes', bearing: 190, distance: 940, size: 18, height: 15, spires: [31] },
 *   { kind: 'tower', bearing: 215, distance: 1600, width: 11, height: 85, cap: 'dome', tiers: 3 }, // an old one of stone
 *   { kind: 'tower', bearing: 350, distance: 6000, width: 42, height: 230, isGlass: true, tiers: 2, cap: 'mast' }, // a high one of glass
 *   { kind: 'arches', x: -1596, z: 1052, length: 900, height: 27, turn: 0.6 },
 *   { kind: 'roofs', outline: [[-600, 860], [100, 960], [400, 1900], [-1400, 1900]], heights: [9, 17], every: 15 },
 *   { kind: 'roofs', outline: [[-600, 200], [0, 260], [0, 700]], heights: [5, 9], every: 13, tiled: 1, walls: [0x6f5d4b, 0x84493a], tiles: [0x9a5f48] }, // of timber
 *   { kind: 'wall', line: [[-600, 850], [100, 950], [400, 1200]], height: 10, every: 50 }, // along the water
 *   { kind: 'cells', x: -930, z: 990, width: 40, deep: 34 }, // a school round its court, a small dome over each room
 * ];
 * const mesh = cityMesh(buildFarShore({ things, seed: 7 }), createCityMaterial(cityUniforms()));
 * ```
 *
 * @level place
 * @need a far shore or skyline of roofs, domes and towers
 * @module
 */

import { createNoise } from '../../math/numbers/noise.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { clamp } from '../../math/numbers/scalar.js';
import { insidePolygon } from '../../math/plane/polygon.js';
import { CityFaces, SIDE, SURFACE } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';
import { bowl, farCells, farWall, frameOf, LEAD, STONE } from './far-shore-parts.js';

const UPRIGHT = SIDE.all - SIDE.top - SIDE.bottom;
const GOLD = 0xc9a24a;
const DARK = [0.035, 0.036, 0.04];
const LAMPLIGHT = [
  [1, 0.72, 0.4],
  [1, 0.82, 0.58],
  [0.86, 0.9, 1],
];
const WALLS = [0xd8cdb8, 0xc8b89a, 0xcfc8ba, 0xb8a68c, 0xd9c6a8, 0xb9b4a8, 0xc6a78c, 0xe0dacb];
const TILES = [0x9c5f48, 0x8d5442, 0xa56b52, 0x7f4f40, 0x94705c];
const QUARTER = 75; // metres over which one quarter of a town of roofs goes over into the next
const GREYS = [0x8f8b84, 0x9c978d, 0x7f7c77];

/**
 * One thing far off. `x` and `z` say where its middle stands, or `bearing` (degrees, 0 north, 90 east) and `distance` (metres) from where
 * they are counted (`from`); each kind has its own measures.
 * @typedef {object} FarThing
 * @property {'domes' | 'tower' | 'arches' | 'roofs' | 'wall' | 'cells'} kind What it is.
 * @property {number} [x] Metres. @property {number} [z] Metres. @property {number} [bearing] Degrees. @property {number} [distance] Metres.
 * @property {number} [y] The height of its foot; that of the ground there if not given.
 * @property {number} [turn] Which way its front looks, radians: 0 to +z.
 * @property {number} [size] `domes`: the side of the hall, metres. @property {number} [height] Metres, to the top of its dome, walls or arches.
 * @property {number} [halves] `domes`: how many half domes lean against the great one, 0 to 4, the front and the back first.
 * @property {boolean} [court] `domes`: whether a court with an arcade lies before it.
 * @property {number[]} [spires] `domes`: the heights of its slender towers, metres: at the front corners, the back ones, the court's.
 * @property {number} [stone] Its walls, sRGB. @property {number} [roof] Its roof, sRGB.
 * @property {number} [width] `tower`: how broad it is at its foot, metres.
 * @property {number} [tiers] `tower`: in how many steps it rises, each a little less broad.
 * @property {'flat' | 'cone' | 'dome' | 'mast'} [cap] `tower`: how it ends.
 * @property {boolean} [isRound] `tower`: round, not square. @property {boolean} [isGlass] `tower`: of glass and steel.
 * @property {number} [length] `arches`: from end to end, metres. @property {number} [rows] `arches`: how many stand over one another.
 * @property {number[][]} [outline] `roofs`: where the houses stand, `[x, z]`.
 * @property {number[]} [heights] `roofs`: the least and the most of their walls, metres. @property {number} [every] `roofs` and `wall`: metres from one
 *   house or tower to the next.
 * @property {number[]} [walls] `roofs`: the colours of their walls, sRGB; those of a town of plaster if not given. @property {number[]} [tiles] `roofs`: of
 *   their tiles.
 * @property {number} [deep] `cells`: metres from front to back, `width` across: a school's, an inn's or a cloister's court with a small dome over each room.
 * @property {number[][]} [line] `wall`: where it runs, `[x, z]`. @property {number} [thick] `wall`: metres.
 * @property {number} [gardens] `roofs`: the share of the ground that lies open among them, in patches of some sixty metres; none if not given.
 * @property {number} [tiled] `roofs`: the share of them with a tiled roof; the others are flat.
 * @property {number} [uneven] `roofs`: how far one quarter of them differs from the next, 0 to 1: in height, in breadth, in the colours of its roofs and walls
 *   and in how close they stand; all alike if not given.
 * @property {{ share: number, heights: number[], walls?: number[], tiles?: number[] }} [tall] `roofs`: the houses that stand over the others, one here and
 *   one there: their share, 0 to 1, their heights in metres and their own colours.
 * @property {number} [windows] `roofs`: the share of their windows that is drawn: fewer do for what is farther.
 */

// Rows of narrow windows on the four walls of a box: dark by day, and some of them alight by night.
function windowRows(faces, [across, deep], [low, high], { every, rows, wide = 1.1, tall = 1.7, random, lit = 0.35, sides = 4, share = 1 }) {
  const { frame } = faces;
  for (let side = 0; side < sides; side++) {
    const [length, out] = side % 2 ? [deep, across / 2] : [across, deep / 2],
      angle = (side * Math.PI) / 2,
      [cos, sin] = [Math.cos(angle), Math.sin(angle)],
      count = Math.max(1, Math.floor((length - 1) / every));
    faces.place(
      {
        ...frame,
        ax: frame.ax * cos - frame.nx * sin,
        az: frame.az * cos - frame.nz * sin,
        nx: frame.nx * cos + frame.ax * sin,
        nz: frame.nz * cos + frame.az * sin,
      },
      faces.view,
    );
    for (let row = 0; row < rows; row++) {
      const v = low + ((high - low) * (row + 0.5)) / rows;
      for (let i = 0; i < count; i++) {
        const u = ((i + 0.5) / count - 0.5) * (length - 1);
        if (share < 1 && random() > share) continue;
        if (random() < lit) faces.use(SURFACE.lamp, LAMPLIGHT[Math.floor(random() * LAMPLIGHT.length)], 0.4 + random() * 0.4);
        else faces.use(SURFACE.metal, DARK, 0.1);
        faces.panel(u - wide / 2, v - tall / 2, u + wide / 2, v + tall / 2, out + 0.05);
      }
    }
  }
  faces.place(frame, faces.view);
}

// A slender round tower with balconies and a pointed cap.
function spire(faces, [u, out], height, stone, lead) {
  const radius = 0.62 + height * 0.021,
    rings = height > 60 ? [0.42, 0.56, 0.7] : height > 42 ? [0.5, 0.67] : [0.62],
    shaft = [
      [radius * 1.7, 0],
      [radius * 1.7, height * 0.13],
      [radius * 1.1, height * 0.19],
    ];
  rings.forEach((share, i) => {
    const thin = radius * (1.1 - (i + 1) * 0.09);
    shaft.push(
      [thin + radius * 0.09, height * share - radius * 1.4],
      [radius * 1.9, height * share],
      [radius * 1.9, height * share + 1.1],
      [thin, height * share + 1.12],
    );
  });
  const neck = shaft.at(-1)[0];
  shaft.push([neck, height * 0.82]);
  faces.use(SURFACE.concrete, stone, 0.35);
  faces.turned([u, 0, out], shaft, { sides: 10 });
  faces.use(SURFACE.metal, lead, 0.3);
  faces.turned(
    [u, 0, out],
    [
      [neck * 1.3, height * 0.82],
      [neck * 0.75, height * 0.9],
      [0.03, height],
    ],
    { sides: 10 },
  );
}

function domes(faces, thing, random) {
  const { size, height, halves = 2, court = false, spires = [] } = thing,
    stone = C(thing.stone ?? STONE),
    lead = C(thing.roof ?? LEAD),
    half = size / 2,
    dome = size * 0.235,
    rim = height - dome * 0.94, // where the great dome begins
    low = height * 0.3,
    mid = rim - height * 0.1,
    waist = size * 0.31;
  const block = (across, from, to, deep = across, middle = 0) => {
    faces.use(SURFACE.concrete, stone, 0.45);
    faces.slab([-across, across], [from, to], [middle - deep, middle + deep], UPRIGHT + SIDE.top);
  };
  block(half, -6, low);
  windowRows(faces, [size, size], [low * 0.15, low * 0.95], { every: size / 9, rows: 2, tall: low * 0.22, random, lit: 0.6 });
  block(waist, low, mid);
  windowRows(faces, [waist * 2, waist * 2], [low, mid], { every: size / 10, rows: 2, tall: (mid - low) * 0.24, random, lit: 0.6 });
  // the ring of windows the great dome stands on
  faces.use(SURFACE.concrete, stone, 0.4);
  faces.turned(
    [0, 0, 0],
    [
      [dome * 1.07, mid - 0.2],
      [dome * 1.07, rim],
    ],
    { sides: 24 },
  );
  faces.use(SURFACE.metal, DARK, 0.1);
  for (let i = 0; i < 24; i++)
    faces.turned(
      [0, 0, 0],
      [
        [dome * 1.08, mid + (rim - mid) * 0.35],
        [dome * 1.08, rim - 0.5],
      ],
      { sides: 96, arc: [(i + 0.33) / 24, (i + 0.67) / 24] },
    );
  faces.use(SURFACE.metal, lead, 0.35);
  faces.turned([0, 0, 0], [[dome * 1.12, rim - 0.25], ...bowl(dome * 1.04, rim)], { sides: 28 });
  // half domes, lower and leaning against it, and the lead over what is left between
  for (let i = 0; i < halves; i++) {
    const angle = [0, 0.5, 0.25, 0.75][i],
      [sin, cos] = [Math.sin(angle * Math.PI * 2), Math.cos(angle * Math.PI * 2)],
      foot = mid - dome * 0.98,
      middle = [sin * waist * 0.98, 0, cos * waist * 0.98];
    faces.use(SURFACE.concrete, stone, 0.4);
    faces.turned(
      middle,
      [
        [dome * 0.95, low],
        [dome * 0.95, foot],
      ],
      { sides: 24, arc: [angle - 0.25, angle + 0.25] },
    );
    faces.use(SURFACE.metal, lead, 0.4);
    faces.turned(middle, bowl(dome * 0.97, foot), { sides: 24, arc: [angle - 0.25, angle + 0.25] });
  }
  // little domes over the four corners, and a turret at each corner of the body
  for (const right of [-1, 1])
    for (const front of [-1, 1]) {
      const small = (half - waist) * 0.86;
      faces.use(SURFACE.metal, lead, 0.4);
      faces.turned([right * (half - small * 1.1), 0, front * (half - small * 1.1)], bowl(small, low + 0.1), { sides: 14 });
      faces.use(SURFACE.concrete, stone, 0.4);
      faces.turned(
        [right * waist * 0.93, 0, front * waist * 0.93],
        [
          [size * 0.035, low],
          [size * 0.035, rim - 0.4],
        ],
        { sides: 8 },
      );
      faces.use(SURFACE.metal, lead, 0.4);
      faces.turned([right * waist * 0.93, 0, front * waist * 0.93], bowl(size * 0.042, rim - 0.4, 1.2, 3), { sides: 8 });
    }
  if (court) {
    const deep = size * 0.4,
      middle = half + deep;
    block(half * 0.96, -6, low * 0.55, deep, middle);
    faces.use(SURFACE.metal, lead, 0.4);
    const count = 7,
      small = (half * 0.92) / count;
    for (let i = 0; i < count; i++)
      for (const [u, out] of [
        [((i + 0.5) / count - 0.5) * size * 0.94, half + deep * 2 - small],
        [half * 0.96 - small, half + (deep * 2 * (i + 0.5)) / count],
        [-half * 0.96 + small, half + (deep * 2 * (i + 0.5)) / count],
      ])
        faces.turned([u, 0, out], bowl(small * 0.86, low * 0.55, 0.8, 3), { sides: 8 });
  }
  faces.use(SURFACE.metal, C(GOLD), 0.1);
  faces.turned(
    [0, 0, 0],
    [
      [0.28, height * 0.985],
      [0.34, height + 1],
      [0.05, height + 3.4],
    ],
    { sides: 6 },
  );
  const reach = half + 1.5,
    far = court ? half + size * 0.8 : -reach,
    corners = [
      [reach, half],
      [-reach, half],
      [reach, court ? far : -half],
      [-reach, court ? far : -half],
      [reach, -half],
      [-reach, -half],
    ];
  spires.forEach((high, i) => corners[i] && spire(faces, corners[i], high, stone, lead));
}

function tower(faces, thing, random) {
  const { width, height, tiers = 1, cap = 'flat', isRound = false, isGlass = false } = thing,
    stone = C(thing.stone ?? (isGlass ? 0x7f929c : STONE)),
    roof = C(thing.roof ?? LEAD),
    body = (across, from, to) => {
      faces.use(isGlass ? SURFACE.metal : SURFACE.concrete, stone, isGlass ? 0.05 : 0.45);
      if (isRound)
        faces.turned(
          [0, 0, 0],
          [
            [across * 1.02, from],
            [across * 0.98, to],
          ],
          { sides: 18 },
        );
      faces.slab(
        [-across * (isRound ? 0.7 : 1), across * (isRound ? 0.7 : 1)],
        [from, to],
        [-across * (isRound ? 0.7 : 1), across * (isRound ? 0.7 : 1)],
        isRound ? SIDE.top : UPRIGHT + SIDE.top,
      );
      const storeys = Math.max(1, Math.round((to - Math.max(0, from)) / (isGlass ? 8 : 7)));
      if (!isRound)
        windowRows(faces, [across * 2, across * 2], [Math.max(0, from), to], {
          every: isGlass ? 5 : 4.5,
          rows: storeys,
          wide: isGlass ? 3.6 : 1.1,
          tall: isGlass ? 4.6 : 2,
          random,
          lit: 0.3,
        });
    };
  let across = width / 2,
    from = -5;
  for (let i = 0; i < tiers; i++) {
    const to = (height * (i + 1)) / tiers;
    body(across, from, to);
    from = to;
    if (i + 1 < tiers) across *= isGlass ? 0.8 : 0.84;
  }
  faces.use(SURFACE.metal, roof, 0.3);
  if (cap === 'dome') faces.turned([0, 0, 0], bowl(across * 1.05, height), { sides: 14 });
  else if (cap === 'cone')
    faces.turned(
      [0, 0, 0],
      [
        [across * 1.12, height],
        [0.05, height + across * 2.6],
      ],
      { sides: 18 },
    );
  else if (cap === 'mast') faces.drum([0, height, 0], height * 0.22, [width * 0.03, width * 0.008], { sides: 6 });
}

// A wall pierced by arches over one another, its foot following the ground.
function arches(faces, { length, height, rows = 2, stone = STONE }, heightOver) {
  const span = height * 0.34,
    count = Math.max(2, Math.round(length / span)),
    pitch = length / count,
    pier = pitch * 0.3,
    thick = height * 0.09,
    storey = height / rows;
  faces.use(SURFACE.stone, C(stone), 0.7);
  for (let i = 0; i < count; i++) {
    const u = -length / 2 + pitch * i,
      foot = heightOver(u + pitch / 2);
    faces.slab([u, u + pier], [foot - 4, height], [-thick, thick], UPRIGHT + SIDE.top);
    for (let row = 0; row < rows; row++) {
      const crown = height - storey * row,
        radius = (pitch - pier) / 2;
      if (crown - radius * 1.5 < foot + 2) continue;
      // the wall over an arch, its underside in four straight pieces
      for (let k = 0; k < 4; k++) {
        const at = share => [
            u + pier + radius * (1 - Math.cos(share * Math.PI)),
            crown - radius * 1.3 + radius * Math.sin(share * Math.PI),
          ],
          [from, to] = [at(k / 4), at((k + 1) / 4)];
        faces.face([
          [...from, thick],
          [...to, thick],
          [from[0], crown, thick],
          [to[0], crown, thick],
        ]);
        faces.face([
          [...to, -thick],
          [...from, -thick],
          [to[0], crown, -thick],
          [from[0], crown, -thick],
        ]);
        faces.shade = 0.5;
        faces.face([
          [...from, -thick],
          [...to, -thick],
          [...from, thick],
          [...to, thick],
        ]);
        faces.shade = 1;
      }
      faces.slab([u + pier, u + pitch], [crown - 0.05, crown], [-thick, thick], SIDE.top);
    }
  }
}

// A house as a box with a few windows and a roof.
function smallHouse(faces, { wide, deep, high, tiled, windows, walls, tiles, random }) {
  const wall = C(walls[Math.floor(random() * walls.length)]),
    [aside, ahead] = [wide / 2, deep / 2];
  faces.use(SURFACE.render, wall, 0.4 + random() * 0.4, Math.floor(random() * 255));
  faces.slab([-aside, aside], [-7, high], [-ahead, ahead], UPRIGHT);
  const rows = Math.max(1, Math.round(high / 3.3));
  windowRows(faces, [wide, deep], [0, high], { every: 3.1, rows, random, lit: 0.22, sides: 2, share: windows });
  if (random() >= tiled) {
    faces.use(SURFACE.felt, C(GREYS[Math.floor(random() * GREYS.length)]), 0.5);
    faces.slab([-aside, aside], [high - 0.5, high], [-ahead, ahead], SIDE.top);
    if (random() < 0.6) faces.slab([-1.6, 1.4], [high, high + 2.4], [-1.8, 1.2], UPRIGHT + SIDE.top);
    return;
  }
  // four slopes that meet in a ridge along the longer side
  const EAVES = 0.4,
    top = high + Math.min(aside, ahead) * 0.62,
    corner = ([right, front]) => [right * (aside + EAVES), high, front * (ahead + EAVES)],
    ridge = ([right, front]) => [right * Math.max(0, aside - ahead), top, front * Math.max(0, ahead - aside)],
    round = [
      [-1, 1],
      [1, 1],
      [1, -1],
      [-1, -1],
    ];
  faces.use(SURFACE.felt, C(tiles[Math.floor(random() * tiles.length)]), 0.6);
  round.forEach((from, i) => {
    const to = round[(i + 1) % 4];
    faces.face([corner(from), corner(to), ridge(from), ridge(to)]);
  });
}

function roofs(
  faces,
  { outline, heights = [8, 16], every = 15, tiled = 0.6, windows = 0.6, walls = WALLS, tiles = TILES, gardens = 0, uneven = 0, tall },
  { heightAt, random, taken },
) {
  const { vnoise } = createNoise(Math.floor(random() * 1e6)),
    // how a quarter differs from its neighbours, -1 to 1, by what is asked of it
    quarter = (x, z, what) => clamp((vnoise(x / QUARTER + what * 31, z / QUARTER - what * 17) - 0.5) * 3, -1, 1) * uneven,
    ofQuarter = (list, x, z, what) => [list[Math.floor(clamp((quarter(x, z, what) + 1) / 2, 0, 0.999) * list.length)]],
    isGarden = (x, z) => gardens > 0 && vnoise(x / 60, z / 60) * 0.7 + vnoise(x / 23, z / 23) * 0.3 < 0.2 + gardens * 0.6;
  const xs = outline.map(([x]) => x),
    zs = outline.map(([, z]) => z);
  for (let z0 = Math.min(...zs); z0 < Math.max(...zs); z0 += every)
    for (let x0 = Math.min(...xs); x0 < Math.max(...xs); x0 += every) {
      const [x, z] = [x0 + (0.2 + 0.6 * random()) * every, z0 + (0.2 + 0.6 * random()) * every],
        [wide, deep, share] = [every * (0.62 + 0.3 * random()), every * (0.6 + 0.3 * random()), random()];
      if (!insidePolygon(outline, x, z) || isGarden(x, z) || taken.some(([tx, tz, r]) => Math.hypot(x - tx, z - tz) < r)) continue;
      // it looks down its slope, as streets run along a hill and up it
      const [fallX, fallZ] = [heightAt(x - 12, z) - heightAt(x + 12, z), heightAt(x, z - 12) - heightAt(x, z + 12)],
        turn = Math.hypot(fallX, fallZ) > 0.6 ? Math.atan2(fallX, fallZ) : Math.floor(x / 130) + Math.floor(z / 130) * 0.7;
      faces.place(frameOf({ x, z, turn }, heightAt(x, z)), { gap: every * 0.8, rise: heights[1] * 0.4 });
      const isTall = tall && random() < tall.share,
        [least, most] = isTall ? tall.heights : heights,
        size = 1 + 0.22 * quarter(x, z, 1),
        house = {
          ...{
            wide: wide * size,
            deep: deep * size,
            high: (least + (most - least) * share * share) * (isTall ? 1 : 1 + 0.35 * quarter(x, z, 2)),
          },
          ...{ tiled, windows, walls, tiles, random },
        };
      if (isTall) Object.assign(house, { walls: tall.walls ?? walls, tiles: tall.tiles ?? tiles });
      else if (uneven) {
        if (random() < 0.4 * -quarter(x, z, 3)) continue; // houses stand far apart there
        if (random() < uneven) house.tiles = ofQuarter(tiles, x, z, 4);
        if (random() < uneven) house.walls = ofQuarter(walls, x, z, 5);
      }
      smallHouse(faces, house);
    }
}

/**
 * Builds the far things of a place as one list of faces.
 *
 * @param {object} o
 * @param {readonly FarThing[]} o.things What stands where. No house of `roofs` stands in the way of a hall.
 * @param {(x: number, z: number) => number} [o.heightAt] The ground's height, metres; 0 everywhere if not given.
 * @param {number[][]} [o.clear=[]] Places kept free of `roofs` for what else stands there, `[x, z, metres round it]`.
 * @param {{ x: number, z: number }} [o.from] From where bearings are counted; the origin if not given.
 * @param {number} [o.seed=0] The same seed builds the same.
 * @returns {ReturnType<CityFaces['parts']>} Its faces, for `cityMesh` with `createCityMaterial`.
 */
export function buildFarShore({ things, heightAt = () => 0, clear = [], from = { x: 0, z: 0 }, seed = 0 }) {
  const faces = new CityFaces(),
    placed = things.map(thing => {
      const at = placeOf(thing, from);
      return { ...thing, ...at };
    }),
    taken = [
      ...clear,
      ...placed.flatMap(
        ({ kind, x, z, size = 0, width = 0, deep = width }) =>
          ({ domes: [[x, z, size]], tower: [[x, z, width]], cells: [[x, z, Math.hypot(width, deep) / 2 + 2]] })[kind] ?? [],
      ),
    ];
  placed.forEach((thing, i) => {
    const random = mulberry32(seed + i * 101 + 7),
      { kind, x, z } = thing;
    if (kind === 'roofs') return roofs(faces, thing, { heightAt, random, taken });
    if (kind === 'wall') return farWall(faces, thing, { heightAt });
    const y = thing.y ?? heightAt(x, z),
      frame = frameOf(thing, y);
    faces.place(frame);
    if (kind === 'domes') domes(faces, thing, random);
    else if (kind === 'cells') farCells(faces, thing);
    else if (kind === 'tower') tower(faces, thing, random);
    else if (kind === 'arches') arches(faces, thing, u => heightAt(x + frame.ax * u, z + frame.az * u) - y);
    else throw new RangeError(`Unknown far thing "${kind}". Expected one of: domes, tower, arches, roofs, wall, cells`);
  });
  return faces.parts();
}

/**
 * Domes over the plan of a building as a map gives it: they stand on its middle and fill its narrower side.
 *
 * @param {number[][]} outline The corners of its plan in order, `[x, z]`, metres.
 * @param {Partial<FarThing> & { share?: number }} [form] What else is told of it; `share` (0.95) is its height as a share of its side.
 * @returns {FarThing}
 */
export function domesOver(outline, { share = 0.95, least = 9, ...form } = {}) {
  const [[x0, z0], [x1, z1]] = outline,
    [x, z] = [0, 1].map(axis => outline.reduce((sum, point) => sum + point[axis], 0) / outline.length),
    offSide = ([ax, az], [bx, bz]) => Math.abs((bx - ax) * (z - az) - (bz - az) * (x - ax)) / Math.hypot(bx - ax, bz - az),
    size = Math.max(least, 2 * Math.min(...outline.map((point, i) => offSide(point, outline[(i + 1) % outline.length]))));
  return { kind: 'domes', x, z, size, height: size * share, halves: 0, turn: Math.atan2(-(z1 - z0), x1 - x0), ...form };
}

/**
 * Where a far thing stands.
 *
 * @param {FarThing} thing By `x` and `z`, or by `bearing` and `distance`.
 * @param {{ x: number, z: number }} [from] From where the bearing is counted; the origin if not given.
 * @returns {{ x: number, z: number }} Metres; x to the east, z to the south.
 */
export function placeOf({ x = 0, z = 0, bearing, distance }, from = { x: 0, z: 0 }) {
  if (bearing === undefined) return { x, z };
  const angle = (bearing * Math.PI) / 180;
  return { x: from.x + Math.sin(angle) * distance, z: from.z - Math.cos(angle) * distance };
}
