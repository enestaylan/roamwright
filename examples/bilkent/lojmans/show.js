/**
 * What the staff's quarter adds to the world as it is built: its courts with their fence, nets and masts, the glasshouse on its slope, and the shrubs under its trees.
 * @module
 */
import { Vector2, Vector3 } from 'three';
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { ANY_WORLD, putUnderLamps } from 'roamwright/rendering/light/lamp-light.js';
import { createPlantBeds } from 'roamwright/rendering/plants/plant-beds.js';
import { createSmallPlants } from 'roamwright/rendering/plants/plant-material.js';
import { NET_WEAVE } from 'roamwright/geometry/towns/play-court.js';
import { buildPlayYard } from 'roamwright/geometry/towns/play-yard.js';
import { buildFitting } from 'roamwright/geometry/towns/street-fittings.js';
import { buildIronFence, IRON_FENCES } from 'roamwright/geometry/towns/iron-fence.js';
import { onGround } from 'roamwright/geometry/towns/lane-fittings.js';
import { createWireMesh } from 'roamwright/rendering/towns/wire-mesh.js';
import { createSheetGlass } from 'roamwright/rendering/towns/sheet-glass.js';
import { buildCourts } from './courts.js';
import { PLAYGROUND, PLAY_CLEAR } from './playground.js';
import { SLOPE_SHEDS, buildSlope } from './slope.js';
import { LOWER_RAIL, STREET_THINGS } from './street-things.js';
import { quarterPlants } from './wood.js';

const GREENS = [
  [0.075, 0.115, 0.04],
  [0.1, 0.13, 0.05],
  [0.065, 0.095, 0.055],
  [0.13, 0.13, 0.06],
]; // linear

/** Outlines beside the map's houses in which nothing grows. */
export const BARE = [...SLOPE_SHEDS, ...PLAY_CLEAR];

/**
 * @param {object} world What `createWorld` hands to `build`.
 * @param {{ faces: object, uniforms: object, isSoft: Function, roads: object[], houses: number[][][] }} place Where its faces go, the lamps' light, and what `quarterPlants` asks.
 * @returns {{ trees: object[], solids: object[], glows: object[], lamps: object[] }} Its trees for `plantCampus`, what bars the way, the light of its masts and its street lamps.
 */
export function showQuarter(world, { faces, uniforms, ...place }) {
  const { worldGroup: group, land, seed } = world,
    { trees, shrubs } = quarterPlants(place),
    { panels, nets, solids, glows } = buildCourts(faces, land.groundAt),
    slope = buildSlope(faces, land.groundAt),
    play = buildPlayYard(faces, PLAYGROUND, land),
    things = onGround(STREET_THINGS, land.groundAt),
    rail = buildIronFence(faces, { ...IRON_FENCES.tube, ...LOWER_RAIL, heightAt: land.groundAt }),
    random = mulberry32(911),
    wind = { uTime: { value: 0 }, uWind: { value: new Vector3(1.2, 0, 0.4) }, uWindAxis: { value: new Vector2(0.95, 0.32) } },
    { shrubBatchMaterial: leafy } = createSmallPlants({ seed, ...wind }),
    beds = createPlantBeds({ material: batch => putUnderLamps(leafy(batch), uniforms, ANY_WORLD), seed });
  for (const thing of things) buildFitting(faces, thing);
  group.add(createWireMesh([...panels, ...slope.panels, ...play.panels], { uniforms }), createSheetGlass(slope.panes, { uniforms }));
  group.add(createWireMesh(nets, { ...NET_WEAVE, uniforms }));
  beds.standRows(group, [
    {
      names: ['bush', 'bush', 'bush'],
      rows: [...shrubs, ...slope.beds.map(([x, z]) => ({ x, z, size: 0.4 + 0.5 * random() }))].map(({ x, z, size }) => [
        x,
        land.bareAt(x, z),
        z,
        size,
        random() * 6.28,
        GREENS[Math.floor(random() * GREENS.length)],
      ]),
    },
  ]);
  return {
    trees,
    solids: [...solids, ...slope.solids, ...play.solids, ...rail.solids],
    glows,
    // a globe lights as a lantern does
    lamps: things
      .filter(({ kind }) => kind === 'lamp' || kind === 'globe')
      .map(thing => (thing.kind === 'globe' ? { ...thing, kind: 'lantern' } : thing)),
  };
}
