/**
 * What the staff's quarter adds to the world as it is built: its courts with their fence, nets and masts, the glasshouse on its slope, and the entrance of its school. What grows there is told in `wood.js`.
 * @module
 */
import { NET_WEAVE } from 'roamwright/geometry/towns/play-court.js';
import { buildPlayYard } from 'roamwright/geometry/towns/play-yard.js';
import { buildIronFence, IRON_FENCES } from 'roamwright/geometry/towns/iron-fence.js';
import { buildLathWalk } from 'roamwright/geometry/towns/lath-walk.js';
import { createWireMesh } from 'roamwright/rendering/towns/wire-mesh.js';
import { createSheetGlass } from 'roamwright/rendering/towns/sheet-glass.js';
import { buildCourts } from './courts.js';
import { PLAYGROUND } from './playground.js';
import { buildSchool } from './school.js';
import { buildSlope } from './slope.js';
import { LATH_WALK, LOWER_RAIL } from './street-things.js';

/**
 * @param {object} world What `createWorld` hands to `build`.
 * @param {{ faces: object, uniforms: object }} into Where its faces go, and the lamps' light.
 * @returns {{ solids: object[], glows: object[], panels: object[] }} What bars the way, the light of its masts and the mesh shared with the avenue.
 */
export function showQuarter(world, { faces, uniforms }) {
  const { worldGroup: group, land } = world,
    { panels, nets, solids, glows } = buildCourts(faces, land.groundAt),
    slope = buildSlope(faces, land.groundAt),
    school = buildSchool(faces, land.groundAt),
    play = buildPlayYard(faces, PLAYGROUND, land),
    rail = buildIronFence(faces, { ...IRON_FENCES.tube, ...LOWER_RAIL, heightAt: land.groundAt }),
    laths = buildLathWalk(faces, { ...LATH_WALK, heightAt: land.groundAt });
  group.add(createSheetGlass(slope.panes, { uniforms }));
  group.add(createWireMesh(nets, { ...NET_WEAVE, uniforms }));
  return {
    panels: [...panels, ...slope.panels, ...school.panels, ...play.panels],
    solids: [...solids, ...slope.solids, ...school.solids, ...play.solids, ...rail.solids, ...laths.solids],
    glows,
  };
}
