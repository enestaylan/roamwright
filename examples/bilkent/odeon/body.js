/**
 * The Odeon whole, as arrays that a worker makes and a page draws (`stand.js`).
 * @module
 */
import { netChair } from 'roamwright/geometry/props/net-chair.js';
import { SURFACE } from 'roamwright/geometry/builder/city-surface.js';
import { repainted, roofed } from 'roamwright/geometry/builder/roofed-faces.js';
import { dressOdeon, dressStage } from './dressing.js';
import { AT, CHAIR, HOUSE, TAN, rows } from './figures.js';
import { buildEnds } from './ends.js';
import { buildForecourt } from './forecourt.js';
import { buildBooths, buildFoyer, buildStage } from './house.js';
import { createMason } from './mason.js';
import { buildCloth, buildStays, buildSteel, glassNet } from './roof.js';
import { buildTowers } from './towers.js';
import { buildWings } from './wings.js';

const ROOFED = 0.42; // the share of the sky that is left under the stretched skin

// Whether a corner is of the rows' last wall and looks away from them, to the wood, or of its two ends, that look to the front
const isBehind = ([x, , z], [nx, , nz]) => {
  const far = Math.hypot(x, z);
  return (far > 45 && x * nx + z * nz > 0.7 * far) || (far > 41 && x > 2.5 && nx > 0.9);
};

// Whether a corner of the towers and the wings lies outside the round: what looks into it stands in the light of its cloth and of its pale rows, not in that of the open north sky.
const isOutside = ([x], [nx]) => x > HOUSE.screen.x + 0.1 || nx > 0.5;
const within = (faces, lay) =>
  repainted(faces, { surface: SURFACE.travertine, tint: TAN }, () => roofed(faces, ROOFED, lay, isOutside), (point, normal) => Math.abs(normal[1]) < 0.5 && !isOutside(point, normal)); // prettier-ignore

/**
 * All of it that is stone, steel and wood.
 *
 * @returns {{ faces: object, panes: object, slender: object, basins: object[], solids: object[], seats: Float32Array }} Its faces and panes in its own frame, and the steel too thin and high to throw a shade; its water, and what bears and bars a walker, in
 *   the campus's; `x, y, z, yaw` of each chair.
 */
export function odeonBody() {
  const mason = createMason(),
    theatre = rows(),
    under = () => {
      theatre.build(mason.faces);
      buildStage(mason);
      buildBooths(mason, theatre);
      dressStage(mason);
    };
  roofed(mason.faces, ROOFED, under, isBehind);
  mason.solids.push(...theatre.solids);
  within(mason.faces, () => buildTowers(mason));
  buildFoyer(mason);
  within(mason.faces, () => buildWings(mason));
  buildEnds(mason);
  const basins = buildForecourt(mason);
  dressOdeon(mason);
  buildSteel(mason);
  buildStays(mason);
  return {
    faces: mason.faces.parts(),
    panes: mason.panes.parts(),
    slender: mason.slender.parts(),
    basins,
    solids: mason.solids.map(({ points, y0, y1, floor }) => ({ points: points.map(([x, z]) => [x + AT.x, z + AT.z]), y0: y0 + AT.y, y1: y1 + AT.y, floor })), // prettier-ignore
    seats: Float32Array.from(theatre.seats.flatMap(({ x, y, z, yaw }) => [x, y, z, yaw])),
  };
}

/** What stirs and what shines. @returns {{ skin: object, sheets: object, net: object }} The stretched skin, the cloths under it and the net of glass, as arrays. */
export function odeonRoof() {
  const { skin, sheets } = buildCloth();
  return { skin: skin.parts(), sheets: sheets.parts(), net: glassNet() };
}

/** @returns {{ near: object, far: object }} The chair, whole and for the rows across the round. */
export const odeonChair = () => ({
  near: netChair({ wide: CHAIR.wide, colour: CHAIR.colour, sky: ROOFED }),
  far: netChair({ wide: CHAIR.wide, detail: 0 }),
});

/** @returns {Record<string, () => object>} The jobs of the campus's workers for it, by name. */
export const odeonJobs = () => ({ 'odeon body': () => odeonBody(), 'odeon roof': () => odeonRoof(), 'odeon chair': () => odeonChair() });
