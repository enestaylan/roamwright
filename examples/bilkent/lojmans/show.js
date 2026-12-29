/**
 * What the staff's quarter adds to the world as it is built: its courts with their fence, nets and masts, the glasshouse on its slope, the entrance of its school, and the shrubs under its trees.
 * @module
 */
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { NET_WEAVE } from 'roamwright/geometry/towns/play-court.js';
import { buildPlayYard } from 'roamwright/geometry/towns/play-yard.js';
import { buildIronFence, IRON_FENCES } from 'roamwright/geometry/towns/iron-fence.js';
import { createWireMesh } from 'roamwright/rendering/towns/wire-mesh.js';
import { createSheetGlass } from 'roamwright/rendering/towns/sheet-glass.js';
import { buildCourts } from './courts.js';
import { PLAYGROUND, PLAY_CLEAR } from './playground.js';
import { buildSchool } from './school.js';
import { SLOPE_SHEDS, buildSlope } from './slope.js';
import { LOWER_RAIL } from './street-things.js';
import { quarterPlants } from './wood.js';

/** Outlines beside the map's houses in which nothing grows. */
export const BARE = [...SLOPE_SHEDS, ...PLAY_CLEAR];

/**
 * @param {object} world What `createWorld` hands to `build`.
 * @param {{ faces: object, uniforms: object, isSoft: Function, roads: object[], houses: number[][][], things: object[] }} place Where its faces go, the lamps' light, and what `quarterPlants` asks.
 * @returns {{ trees: object[], low: object[], solids: object[], glows: object[] }} Its trees and its shrubs for `plantCampus`, what bars the way, and the light of its masts.
 */
export function showQuarter(world, { faces, uniforms, ...place }) {
  const { worldGroup: group, land } = world,
    { trees, shrubs } = quarterPlants(place),
    { panels, nets, solids, glows } = buildCourts(faces, land.groundAt),
    slope = buildSlope(faces, land.groundAt),
    school = buildSchool(faces, land.groundAt),
    play = buildPlayYard(faces, PLAYGROUND, land),
    rail = buildIronFence(faces, { ...IRON_FENCES.tube, ...LOWER_RAIL, heightAt: land.groundAt }),
    random = mulberry32(911);
  group.add(
    createWireMesh([...panels, ...slope.panels, ...school.panels, ...play.panels], { uniforms }),
    createSheetGlass(slope.panes, { uniforms }),
  );
  group.add(createWireMesh(nets, { ...NET_WEAVE, uniforms }));
  return {
    trees,
    low: [...shrubs, ...slope.beds.map(([x, z]) => ({ x, z, size: 0.4 + 0.5 * random() }))].map(({ x, z, size }) => ({
      ...{ x, z, size, kind: 'underwood', turn: random() * 6.28 },
    })),
    solids: [...solids, ...slope.solids, ...school.solids, ...play.solids, ...rail.solids],
    glows,
  };
}
