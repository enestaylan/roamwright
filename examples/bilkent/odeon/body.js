/**
 * The Odeon whole, as arrays that a worker makes and a page draws (`stand.js`).
 * @module
 */
import { netChair } from 'roamwright/geometry/props/net-chair.js';
import { AT, rows } from './figures.js';
import { buildForecourt } from './forecourt.js';
import { buildBooths, buildFoyer, buildStage, buildTowers, buildWings } from './house.js';
import { createMason } from './mason.js';
import { buildCloth, buildStays, buildSteel, glassNet } from './roof.js';

/** All of it that is stone, steel and wood, its panes, what bears and bars a walker, its water and where each chair stands. */
export function odeonBody() {
  const mason = createMason(),
    theatre = rows();
  theatre.build(mason.faces);
  mason.solids.push(...theatre.solids);
  buildStage(mason);
  buildTowers(mason);
  buildFoyer(mason);
  buildWings(mason);
  buildBooths(mason, theatre);
  const basins = buildForecourt(mason);
  buildSteel(mason);
  buildStays(mason);
  return {
    faces: mason.faces.parts(),
    panes: mason.panes.parts(),
    basins,
    solids: mason.solids.map(({ points, y0, y1, floor }) => ({ points: points.map(([x, z]) => [x + AT.x, z + AT.z]), y0: y0 + AT.y, y1: y1 + AT.y, floor })), // prettier-ignore
    seats: Float32Array.from(theatre.seats.flatMap(({ x, y, z, yaw }) => [x, y, z, yaw])),
  };
}

/** What stirs and what shines: the skin, the cloths under it and the net of glass. */
export function odeonRoof() {
  const { skin, sheets } = buildCloth();
  return { skin: skin.parts(), sheets: sheets.parts(), net: glassNet() };
}

/** The chair, whole and for the rows across the round. */
export const odeonChair = () => ({ near: netChair({ wide: 0.55 }), far: netChair({ wide: 0.55, detail: 0 }) });

/** The jobs of the campus's workers for it. */
export const odeonJobs = () => ({ 'odeon body': () => odeonBody(), 'odeon roof': () => odeonRoof(), 'odeon chair': () => odeonChair() });
