/**
 * The houses of a city a kilometre off and farther: each part of a house is four fronts of one face, a roof and what is largest on it, so that ten thousand
 * of them are one mesh. They have the same colours, set-backs and windows as `buildHouse` gives them near by. Worker-safe.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { buildPlainHouse } from 'roamwright/geometry/towns/city-plain.js';
 * import { planSkyline } from 'roamwright/geometry/towns/skyline.js';
 *
 * const walls = new CityFaces(), glass = new CityFaces({ panes: true });
 * for (const house of planSkyline({ seed: 2, reach: 900 })) buildPlainHouse(house, { walls, glass });
 * ```
 *
 * @level whole
 * @need a whole city on the horizon in one mesh
 * @module
 */
import { createHash } from '../../math/numbers/random.js';
import { convexParts } from '../../math/plane/polygon-cut.js';
import { insetPolygon, polygonArea, polygonCentre } from '../../math/plane/polygon.js';
import { SIDE, SURFACE, wallFrame, wearPart } from '../builder/city-surface.js';
import { houseLook } from './city-building.js';
import { slopesBetween } from './city-crowns.js';
import { addRoomGrid, frontLook } from './city-far-front.js';
import { buildHippedRoof } from './city-roof-hipped.js';
import { BEACONS } from './city-roof-plant.js';
import { LEVEL } from './city-window.js';
import { massesOf } from './tower-masses.js';

const OPEN = { gap: 60, rise: 0 };

// A flat roof over any outline.
function layRoof(walls, outline, y, height) {
  for (const piece of convexParts(outline)) layPiece(walls, piece, y, height);
}

function layPiece(walls, outline, y, height) {
  const { frame } = wallFrame(outline[0], outline[1], y),
    at = ([x, z]) => [(x - frame.x) * frame.ax + (z - frame.z) * frame.az, height, (x - frame.x) * frame.nx + (z - frame.z) * frame.nz];
  walls.place(frame, OPEN);
  for (let i = 1; i + 1 < outline.length; i += 2) {
    const last = Math.min(i + 2, outline.length - 1);
    walls.face([at(outline[0]), at(outline[i]), at(outline[last]), at(outline[i + 1])]);
  }
}

/**
 * Builds one house in its plainest form.
 *
 * @param {import('./city-building.js').HouseSpec} spec The house: of what describes one, its `footprint`, `height`, foot (`y`) and `sides` say what is built, and the rest how it looks.
 * @param {{ walls: import('../builder/city-surface.js').CityFaces, glass: import('../builder/city-surface.js').CityFaces }} faces What it is added to: what is solid,
 *   and the fronts.
 */
export function buildPlainHouse(spec, { walls, glass }) {
  const { footprint, height, y = 0, sides = footprint.map(() => 'street') } = spec,
    { style, dress } = houseLook(spec),
    work = { walls, dress },
    // the storeys of louvres are left out, so that few parts are left
    masses = style.masses && { ...style.masses, plant: undefined, corners: height > 120 ? style.masses.corners : 'square' },
    parts = masses
      ? massesOf({ footprint, sides, height }, masses, dress.seed)
      : [{ outline: footprint, roles: sides, foot: 0, top: height }];
  parts.forEach(({ outline, roles, foot, top }, tier) => {
    outline.forEach((from, side) => {
      const { frame, length } = wallFrame(from, outline[(side + 1) % outline.length], y);
      if (length < 0.6) return;
      if (roles[side] === 'party') {
        walls.place(frame, OPEN);
        wearPart(work, 'wall');
        walls.panel(0, foot, length, top);
        return;
      }
      glass.place(frame, spec.views?.[side % footprint.length] ?? OPEN);
      addRoomGrid(glass, [0, length], [foot, top], 0, frontLook(style, dress, side + tier * 8, [length, top - foot]));
    });
    const isHipped = dress.roofForm === 'hip' && tier === parts.length - 1;
    if (isHipped && buildHippedRoof({ ...work, style, level: LEVEL.far, chance: createHash(spec.seed ?? 0) }, { outline, roles, y, top }))
      return;
    wearPart(work, 'roof');
    layRoof(walls, outline, y, top);
  });
  const { outline, top } = parts.at(-1),
    centre = polygonCentre(outline),
    { frame } = wallFrame(outline[0], outline[1], y);
  if ((dress.roofForm === 'pyramid' || dress.roofForm === 'lantern') && height > 70) {
    const base = insetPolygon(outline, 1) ?? outline,
      high = Math.sqrt(Math.abs(polygonArea(outline))) * 0.6,
      drawn = share => base.map(([x, z]) => [centre[0] + (x - centre[0]) * share, centre[1] + (z - centre[1]) * share]);
    wearPart(work, dress.roofForm === 'pyramid' ? 'slate' : 'wall');
    slopesBetween(walls, [base, top], [drawn(0.12), top + high], y);
    walls.use(SURFACE.lamp, [1, 0.82, 0.55], 0.1, dress.seed);
    slopesBetween(walls, [drawn(1.02), top + 0.2], [drawn(1.01), top + Math.min(5, high * 0.2)], y);
    walls.place({ ...frame, x: centre[0], z: centre[1] }, OPEN);
    walls.use(SURFACE.metal, [0.5, 0.51, 0.5], 0.4, dress.seed);
    if (height > 160) walls.drum([0, top + high, 0], height * 0.09, [0.7, 0.15], { sides: 4, capped: false });
    return;
  }
  if (dress.roofForm === 'hip') return;
  // the house of the machines
  const half = Math.sqrt(Math.abs(polygonArea(outline))) * 0.17;
  if (half < 1.2) return;
  walls.place({ ...frame, x: centre[0], z: centre[1] }, OPEN);
  wearPart(work, 'trim');
  walls.slab([-half * 1.3, half * 1.3], [top, top + Math.min(8, half)], [-half, half], SIDE.all - SIDE.bottom);
  if (height < BEACONS) return;
  walls.use(SURFACE.lamp, [1, 0.05, 0.03], 0, dress.seed);
  walls.slab([-0.8, 0.8], [top + Math.min(8, half), top + Math.min(8, half) + 1.6], [-0.8, 0.8], SIDE.all - SIDE.bottom);
}
