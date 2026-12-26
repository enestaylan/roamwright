/**
 * The buildings of a place made from map data (`openMapPlace`), stood a tile at a time: each tile is a settlement, one mesh
 * far off, plain houses nearer, and near the viewer its houses built in detail a block at a time. The nearest tiles are asked for first,
 * and each comes to stand over as many frames as it needs.
 *
 * ```js
 * const heights = { values: Array.from({ length: 256 }, (_, k) => 30 - 2.2 * Math.floor(k / 16)), columns: 16, rows: 16, x0: -300, z0: -300, spacing: 40 };
 * const footprints = [{ outline: [[0, 0], [9, 0], [9, 7], [0, 7]], height: 6 }];
 * const place = await openMapPlace({ data: { heights, footprints }, seed: 7 });
 * const town = standPlaceTown(place, { parent: scene, camera, stream: { PieceBatch: createPieceBatch({ renderer, camera }) } });
 * town.update(); // each frame
 * ```
 *
 * @level place
 * @need the houses of a place from its map, stood where the viewer goes
 * @module
 */

import * as THREE from 'three';
import { createHouseKit } from '../../geometry/towns/house-kit.js';
import { raiseMapBuildings } from '../../geometry/maps/map-buildings.js';
import { createOldHouses, standOldHouses } from '../../geometry/maps/map-old-houses.js';
import { createUnitShapes } from '../../geometry/builder/primitives.js';
import { distantRoofs } from '../../geometry/towns/town-quarter.js';
import { createFrameBudget } from '../../runtime/frames/frame-budget.js';
import { nextFrame } from '../../runtime/frames/frame-yield.js';
import { createHandOver } from '../../runtime/workers/hand-over.js';
import { overFrames } from '../../runtime/frames/in-steps.js';
import { createHouseKitMaterials } from './house-kit-meshes.js';
import { createPlainHouseMaterials } from './plain-houses.js';
import { createQuarterStream } from './settlement-quarter.js';
import { createSettlementSwitch } from './settlement-switch.js';
import { createTowns } from './settlement-town.js';

/** How far a place's houses are seen how, in metres. */
export const PLACE_TOWN_REACH = {
  /** From a tile's edge, how far its plain houses stand each by itself before one mesh takes their place, */
  plain: 700,
  /** and how far over the ground a block of houses is built in detail, doors and all, */
  near: 160,
  /** and in its larger parts, with so much more for every metre the viewer is up, and at the most; `bytes` is what all blocks may hold on the card. */
  far: { reach: 340, rise: 4, most: 700, bytes: 90e6 },
};

const PLAIN = ['walls', 'roofs', 'gables', 'distant'],
  FRAME_BYTES = 1.5e6; // sent to the card in one frame, where the page does not say

/**
 * Stand a place's buildings.
 * @param {import('../../geometry/maps/map-place.js').MapPlace} place - The place.
 * @param {object} options
 * @param {THREE.Object3D} options.parent - Where the meshes are added.
 * @param {THREE.Camera} options.camera - The viewer.
 * @param {object} options.stream - What the stream of detailed blocks needs of the page (`createQuarterStream`): `PieceBatch`, the renderer's
 *   batch class (`createPieceBatch`), always; a page that shares its frames with other work gives its own `budget`, `handOver` and `arriving`
 *   and begins and ends their frames itself; `pool` and `job` where workers build the blocks.
 * @param {Record<string, THREE.BufferGeometry>} [options.shapes] - The world's unit shapes (`createUnitShapes`).
 * @param {object} [options.houseKit] - The house kit, in the world's styles (`createHouseKit`).
 * @param {Record<string, THREE.Material>} [options.materials] - A material for each of the kit's kinds (`createHouseKitMaterials`).
 * @param {object} [options.makers] - The makers by name (`raiseMapBuildings`), each giving specs for the house kit; old houses
 *   (`createOldHouses`) if none are given.
 * @param {(building: import('../../geometry/maps/map-buildings.js').MapBuilding) => string | null} [options.makerOf] - Which of them builds a
 *   building, the first if not told; null for none, where a world stands one by hand.
 * @param {{ walls?: THREE.Material, roofs?: THREE.Material, gables?: THREE.Material, distant?: THREE.Material }} [options.plain] - The
 *   materials of the plain houses, and of the mesh that stands for a tile far off; `createPlainHouseMaterials`' if not given.
 * @param {Partial<typeof PLACE_TOWN_REACH>} [options.reach] - Changes to {@link PLACE_TOWN_REACH}.
 * @returns {{ update: () => void, ready: Promise<number> }} `update`, for each frame; `ready`, when every tile stands, with how many buildings.
 */
export function standPlaceTown(
  place,
  {
    parent,
    camera,
    stream,
    shapes = createUnitShapes(),
    houseKit = createHouseKit({ shapes }),
    materials = createHouseKitMaterials(),
    makers = { old: createOldHouses() },
    makerOf = () => Object.keys(makers)[0],
    plain = {},
    reach = {},
  },
) {
  const ownBudget = stream.budget ? null : createFrameBudget(),
    ownHandOver = stream.handOver ? null : createHandOver({ painted: nextFrame, frameShare: () => FRAME_BYTES });
  const far = { ...PLACE_TOWN_REACH, ...reach },
    { walls, roofs, gables, distant } = PLAIN.every(part => plain[part]) ? plain : { ...createPlainHouseMaterials(), ...plain },
    { Town } = createTowns({ shapes, farMaterial: () => distant, gableMaterial: () => gables }),
    { Quarter, updateQuarters } = createQuarterStream({
      houseKit,
      materials,
      camera,
      ground: place.heightAt,
      reach: { near: far.near, far: far.far },
      arriving: { value: 1 },
      budget: ownBudget,
      handOver: ownHandOver,
      ...stream,
    }),
    { update: updateSettlements, settlements } = createSettlementSwitch({ camera, ground: place.heightAt, rise: () => 1 }),
    { x, z } = camera.position,
    tiles = place.tiles.filter(tile => tile.houses).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z));

  // A tile in steps, none longer than a few milliseconds: its houses' parts, their plain meshes, and the one for far off.
  function* stand({ x: midX, z: midZ, r: radius }, buildings) {
    const town = new Town(walls, roofs),
      near = new THREE.Group(),
      raised = raiseMapBuildings({ buildings, place, makers, makerOf });
    near.visible = false;
    parent.add(near);
    yield;
    const quarter = new Quarter(town, near);
    yield;
    for (const made of raised.values()) for (const { made: specs } of made) standOldHouses(specs, { town, quarter, houseKit });
    yield;
    const roofsAfar = distantRoofs(town, { shapes });
    yield;
    town.build(parent);
    town.buildFar(parent, roofsAfar);
    near.visible = true;
    settlements.push({ x: midX, z: midZ, range: far.plain + radius, town, near: [near] });
  }
  async function standAll() {
    const counted = await Promise.all(
      tiles.map(async tile => {
        const buildings = await place.housesOf(tile.index);
        await overFrames(stand(tile, buildings));
        return buildings.length;
      }),
    );
    return counted.reduce((sum, count) => sum + count, 0);
  }
  return {
    ready: standAll(),
    update() {
      ownHandOver?.frameDrawn(); // the frame before this one
      ownBudget?.begin();
      updateSettlements();
      updateQuarters();
    },
  };
}
