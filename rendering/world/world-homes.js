/**
 * The houses of a small world, drawn: planned homes (`planHomes`) built by the house kit of weathered stuffs (`createBuildingStuffs`), put together by where they stand so that those out
 * of sight are not drawn, with windows that light up at dusk, and the sails and vanes of those that have some turning in the wind.
 *
 * ```js
 * const homes = planHomes({ houses: 10, roads, ground });
 * const { light, update } = standHomes({ parent: worldGroup, homes });
 * light(0.8); // each frame, how dark it is: 0 by day, 1 at night
 * update(seconds, wind); // each frame, the seconds since the world began and its wind (`createWind`)
 * ```
 *
 * @level place
 * @module
 */
import * as THREE from 'three';
import { createHouseKit } from '../../geometry/towns/house-kit.js';
import { createUnitShapes } from '../../geometry/builder/primitives.js';
import { HOME_STYLES, planHomes } from '../../geometry/towns/home-rows.js';
import { createHouseMovers } from '../towns/house-movers.js';
import { createBuildingStuffs } from '../towns/building-stuffs.js';
import { createHouseKitMaterials, createHouseKitMeshes } from '../towns/house-kit-meshes.js';

const CELL = 90, // metres of a town drawn or left out together
  LAMPLIGHT = 0xffb25a; // what an oil lamp shines with

/**
 * @param {object} options
 * @param {THREE.Object3D} options.parent What the meshes join.
 * @param {object[]} options.homes Specs as `planHomes` gives them.
 * @param {Record<string, object>} [options.styles] Styles of the house kit by name, over and beside `HOME_STYLES`.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [options.kinds] The world's own list of kinds, where a page has more than one world.
 * @param {number} [options.lamplight] What the windows shine with at night, sRGB hex; lamps of oil and candles unless given.
 * @param {object | null} [options.stuffs] What they are built of (`createBuildingStuffs`); null, plain colours without any texture.
 * @param {Record<string, THREE.Material>} [options.materials] Materials by the kit's kinds, over those.
 * @returns {{ meshes: THREE.Mesh[], light: (darkness: number) => void, update: (seconds: number, wind?: object) => void }}
 */
export function standHomes({ parent, homes, styles = {}, kinds, lamplight, stuffs = createBuildingStuffs(), materials = {} }) {
  const kit = createHouseKit({ shapes: createUnitShapes(), styles: { ...HOME_STYLES, ...styles }, kinds, movingApart: true }),
    all = { ...(stuffs?.materials ?? createHouseKitMaterials()), ...materials },
    drawn = createHouseKitMeshes({ materials: all }),
    cells = new Map();
  if (lamplight !== undefined && stuffs) {
    const usual = new THREE.Color(LAMPLIGHT),
      { r, g, b } = new THREE.Color(lamplight);
    stuffs.uniforms.uLampTint.value.setRGB(r / usual.r, g / usual.g, b / usual.b);
  }
  for (const home of homes) {
    const cell = `${Math.floor(home.x / CELL)},${Math.floor(home.z / CELL)}`;
    if (!cells.has(cell)) cells.set(cell, []);
    cells.get(cell).push(home);
  }
  const { count, update } = createHouseMovers({ houseKit: kit, houses: homes, parent, meshes: drawn });
  return {
    meshes: [...cells.values()].flatMap(near => drawn.kitMeshes(kit.housesFromSpecs(near).kits, parent)),
    light(darkness) {
      if (stuffs) stuffs.uniforms.uNight.value = darkness;
    },
    update: count ? update : () => {},
  };
}

/**
 * Plans the houses along the roads and stands them there.
 *
 * @param {object} options More goes to `planHomes`: `houses`, `roads`, `ground`, `seed`, `waterLevel` ...
 * @param {THREE.Object3D} options.parent What the meshes join.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [options.kinds] The world's own list of kinds, where a page has more than one world.
 * @param {number} [options.lamplight] What the windows shine with at night, sRGB hex, as {@link standHomes} has it.
 * @param {object | null} [options.stuffs] What they are built of, as {@link standHomes} has it.
 * @param {Record<string, THREE.Material>} [options.materials] Materials by the kit's kinds, over those.
 * @param {Record<string, object>} [options.kit] Styles of the house kit by name, over and beside `HOME_STYLES`.
 * @returns {object} `homes`, what stands, and what `standHomes` gives.
 */
export function raiseHouses({ parent, houses, roads, ground, seed, waterLevel, kit, kinds, lamplight, stuffs, materials, ...more }) {
  const styles = kit && Object.keys(kit),
    homes = planHomes({ houses, roads, ground, seed, waterLevel, kinds, ...(styles && { styles }), ...more });
  return { homes, ...standHomes({ parent, homes, styles: kit, kinds, lamplight, stuffs, materials }) };
}
