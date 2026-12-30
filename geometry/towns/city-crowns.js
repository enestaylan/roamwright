/**
 * How the towers of a city end where they do not end flat: a pointed roof of copper or slate, one long slope, or a lantern of steps with a mast that is lit by
 * night. `buildRoof` (city-roof.js) takes them by the name in a style's `roof`. Worker-safe.
 *
 * @level part
 * @module
 */
import { cleanOutline, convexParts } from '../../math/plane/polygon-cut.js';
import { insetPolygon, polygonCentre } from '../../math/plane/polygon.js';
import { planeThrough } from '../../math/plane/slopes.js';
import { SIDE, SURFACE, wallFrame, wearPart } from '../builder/city-surface.js';
import { LEVEL } from './city-window.js';

const OPEN = { gap: 60, rise: 0 },
  WALK = 1.1, // metres left free behind the wall round a pointed roof
  GLOW = [1, 0.82, 0.55],
  MAST = [0.5, 0.51, 0.5];

const sidesOf = (outline, y) => outline.map((from, i) => wallFrame(from, outline[(i + 1) % outline.length], y));

// A point of the ground plan at a height, in a wall's frame.
const inFrame = (frame, [x, z], v) => [
  (x - frame.x) * frame.ax + (z - frame.z) * frame.az,
  v,
  (x - frame.x) * frame.nx + (z - frame.z) * frame.nz,
];

/**
 * Slopes from an outline up to a smaller one of as many corners.
 *
 * @param {import('../builder/city-surface.js').CityFaces} walls What they are added to, its material set.
 * @param {[number[][], number]} from The outline below (`low`), `[x, z]` points, and its height (`foot`), metres.
 * @param {[number[][], number]} to The one above (`high`), of as many points, and its height (`top`), metres.
 * @param {number} y The height of the house's foot in the world.
 */
export function slopesBetween(walls, [low, foot], [high, top], y) {
  sidesOf(low, y).forEach(({ frame }, i) => {
    const next = (i + 1) % low.length;
    walls.place(frame, OPEN);
    walls.face([
      inFrame(frame, low[i], foot),
      inFrame(frame, low[next], foot),
      inFrame(frame, high[i], top),
      inFrame(frame, high[next], top),
    ]);
  });
}

/**
 * Tells whoever gathers a house's shapes (`work.stands`) of slopes from an outline up to a smaller one: what lies under each of them, and under the smaller one.
 *
 * @param {import('./city-window.js').HouseWork} work The house.
 * @param {[number[][], number]} from The outline below, `[x, z]` points, and its height in the world, metres.
 * @param {[number[][], number]} to The one above, of as many points, and its height.
 */
export function standSlopes({ stands }, [low, foot], [high, top]) {
  if (!stands) return;
  low.forEach(([x, z], i) => {
    const next = (i + 1) % low.length,
      slope = planeThrough([x, foot, z], [low[next][0], foot, low[next][1]], [high[i][0], top, high[i][1]]);
    if (slope) stands({ points: [low[i], low[next], high[next], high[i]], y0: foot - 0.1, y1: top, slopes: [slope] });
  });
  for (const points of convexParts(cleanOutline(high))) stands({ points, y0: foot - 0.1, y1: top });
}

const drawnIn = (outline, share) => {
  const [cx, cz] = polygonCentre(outline);
  return outline.map(([x, z]) => [cx + (x - cx) * share, cz + (z - cz) * share]);
};
const breadth = outline => {
  const [cx, cz] = polygonCentre(outline);
  return outline.reduce((sum, [x, z]) => sum + Math.hypot(x - cx, z - cz), 0) / outline.length;
};

// A mast in pieces, each thinner than the one below, with a red light at its end.
function mast(work, centre, foot, high, frame) {
  const { walls, dress, level } = work,
    sides = level === LEVEL.far ? 5 : 10;
  walls.place({ ...frame, x: centre[0], z: centre[1] }, OPEN);
  walls.use(SURFACE.metal, MAST, 0.4, dress.seed);
  const pieces = [0.55, 0.36, 0.2, 0.09];
  pieces.forEach((radius, i) => walls.drum([0, foot + (high * i) / 4, 0], high / 4, [radius, radius * 0.8], { sides, capped: i === 3 }));
  walls.use(SURFACE.lamp, [1, 0.05, 0.03], 0, dress.seed);
  walls.slab([-0.3, 0.3], [foot + high, foot + high + 0.6], [-0.3, 0.3], SIDE.all);
}

/**
 * A pointed roof behind the wall's edge, its tip cut off, on some with a mast.
 *
 * @param {import('./city-window.js').HouseWork} work The house: what is solid goes to its `walls` in the colours of its `dress`, and its `chance` says how steep it is and whether it has a mast.
 * @param {import('./city-roof.js').RoofPlan} plan Its topmost part, the `top` of whose walls the roof begins at, which has a flat roof already.
 */
export function pyramidRoof(work, { outline, y, top }) {
  const { walls, dress, chance } = work,
    base = insetPolygon(outline, WALK);
  if (!base) return;
  const foot = top - 0.3,
    high = breadth(base) * (0.9 + 0.7 * chance(0, 1, 101)),
    // the lower half steeper than the upper one, or the other way about
    waist = drawnIn(base, 0.52),
    tip = drawnIn(base, 0.09),
    middle = foot + high * (0.42 + 0.14 * chance(0, 2, 101));
  wearPart(work, 'slate');
  standSlopes(work, [base, y + foot], [waist, y + middle]);
  standSlopes(work, [waist, y + middle], [tip, y + foot + high]);
  slopesBetween(walls, [base, foot], [waist, middle], y);
  slopesBetween(walls, [waist, middle], [tip, foot + high], y);
  const { frame } = sidesOf(outline, y)[0],
    centre = polygonCentre(outline);
  if (chance(0, 3, 101) < 0.6) mast(work, centre, foot + high - 0.4, 5 + 14 * chance(0, 4, 101), frame);
  // the light at the foot of the slopes, which shines up them by night
  walls.use(SURFACE.lamp, GLOW, 0.1, dress.seed);
  slopesBetween(walls, [drawnIn(base, 1.012), foot + 0.1], [drawnIn(base, 1.004), foot + 1.6], y);
}

/**
 * One slope from the foot of a side up to the other, its cheeks as the walls below.
 *
 * @param {import('./city-window.js').HouseWork} work The house: what is solid goes to its `walls` in the colours of its `dress`.
 * @param {import('./city-roof.js').RoofPlan} plan Its topmost part, the `top` of whose walls the roof begins at.
 */
export function wedgeRoof(work, { outline, y, top }) {
  const { walls, dress } = work,
    sides = sidesOf(outline, y),
    { frame } = sides[0],
    deep = outline.map(point => -inFrame(frame, point, 0)[2]),
    most = Math.max(...deep),
    high = Math.min(most * 0.8, 34),
    heights = deep.map(d => top + (high * Math.max(0, d)) / most);
  outline.forEach((point, i) => {
    const next = (i + 1) % outline.length,
      own = sides[i].frame;
    if (Math.max(heights[i], heights[next]) - top < 0.1) return;
    walls.place(own, OPEN);
    wearPart(work, 'wall');
    walls.face([
      inFrame(own, point, top),
      inFrame(own, outline[next], top),
      inFrame(own, point, heights[i]),
      inFrame(own, outline[next], heights[next]),
    ]);
  });
  const slope = planeThrough(...[0, 1, 2].map(i => [outline[i][0], y + heights[i] + 0.02, outline[i][1]]));
  if (slope)
    for (const points of convexParts(cleanOutline(outline)))
      work.stands?.({ points, y0: y + top - 0.1, y1: y + Math.max(...heights) + 0.02, slopes: [slope] });
  walls.place(frame, OPEN);
  walls.use(
    SURFACE.metal,
    dress.trim.colour.map(n => 0.3 + n * 0.5),
    0.35,
    dress.seed,
  );
  const at = i => inFrame(frame, outline[i], heights[i] + 0.02);
  for (let i = 1; i + 1 < outline.length; i += 2) {
    const last = Math.min(i + 2, outline.length - 1);
    walls.face([at(0), at(i), at(last), at(i + 1)]);
  }
}

/**
 * Steps of masonry with tall slits that glow by night, the last with a mast.
 *
 * @param {import('./city-window.js').HouseWork} work The house: what is solid goes to its `walls` in the colours of its `dress`, and its `chance` says how many steps there are and whether the last has a mast.
 * @param {import('./city-roof.js').RoofPlan} plan Its topmost part, the `top` of whose walls the roof begins at, which has a flat roof already.
 */
export function lanternRoof(work, { outline, y, top }) {
  const { walls, dress, chance, level } = work,
    { frame } = sidesOf(outline, y)[0],
    centre = polygonCentre(outline),
    steps = 2 + Math.floor(chance(0, 1, 102) * 3),
    rise = Math.min(9, breadth(outline) * (0.3 + 0.2 * chance(0, 2, 102)));
  let foot = top - 0.5;
  for (let i = 0; i < steps; i++) {
    const part = drawnIn(outline, 0.66 * 0.68 ** i),
      high = rise * (i === steps - 1 ? 1.5 : 1),
      slits = i === steps - 1 ? 2 : 4;
    for (const { frame: own, length } of sidesOf(part, y)) {
      if (length < 0.4) continue;
      walls.place(own, OPEN);
      wearPart(work, 'wall');
      walls.panel(0, foot, length, foot + high);
      wearPart(work, 'trim');
      walls.slab([0, length], [foot + high - 0.35, foot + high], [0, 0.18], level === LEVEL.far ? SIDE.front : SIDE.noBack);
      if (length < 2.2) continue;
      walls.use(SURFACE.lamp, GLOW, 0.05, dress.seed);
      for (let k = 0; k < slits; k++) {
        const u = (length * (k + 0.5)) / slits,
          half = Math.min(0.5, length / slits / 5);
        walls.panel(u - half, foot + high * 0.16, u + half, foot + high * 0.82, 0.03);
      }
    }
    if (work.stands) for (const points of convexParts(cleanOutline(part))) work.stands({ points, y0: y + foot - 0.1, y1: y + foot + high });
    wearPart(work, 'roof');
    slopesBetween(walls, [part, foot + high], [drawnIn(part, 0.02), foot + high + 0.05], y);
    foot += high;
  }
  if (chance(0, 3, 102) < 0.75) mast(work, centre, foot, 6 + rise * (1 + 2.4 * chance(0, 4, 102)), frame);
}
