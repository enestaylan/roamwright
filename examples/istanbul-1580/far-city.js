/** The old city over the water as it is seen from the hill: its great mosques, and its houses over one another up to them. */
import { Matrix4 } from 'three';
import { createHouseKit, createUnitShapes } from 'roamwright';
import { planCloseRows } from 'roamwright/geometry/towns/close-rows.js';
import { domedHall } from 'roamwright/geometry/towns/domed-hall.js';
import { oldTownHouse } from 'roamwright/geometry/towns/overhung-houses.js';
import { mulberry32, pickR } from 'roamwright/math/numbers/random.js';
import { createHouseKitMeshes } from 'roamwright/rendering/towns/house-kit-meshes.js';
import { shoreAt } from './ground.js';
import { OLD_CITY, seed } from './place.js';

const TOWARDS_MECCA = 0.55, // the way their doors look away from
  TIMBER = [0x6f5d4b, 0x7f7263, 0x84493a, 0x8f7f69, 0xb9a98c];

/**
 * @param {object} world What `createWorld` gives `build`.
 * @param {(x: number, z: number) => number} heightAt The ground there.
 */
export function raiseFarCity(world, heightAt) {
  const houses = createHouseKit({ shapes: createUnitShapes() }),
    kit = houses.kitNew(),
    site = houses.site({ ...kit, groundAt: heightAt }, { seed }),
    chance = mulberry32(seed + 9),
    stoodAt = (x, z, turn) => new Matrix4().makeRotationY(turn).setPosition(x, heightAt(x, z), z);
  for (const [x, z, wide, high, tower] of OLD_CITY.mosques)
    domedHall(site, {
      ...{ at: stoodAt(x, z, TOWARDS_MECCA), wide, high, tower, seed, towerSide: 'both', towerWide: 2.4 + wide / 30, balconies: [0.72, 1] },
      ...{ drumHigh: wide * 0.16, drumWindows: 24, courses: null, stuff: 'stone', wall: 0xc9c0b0, roof: 0x7b838a },
    });
  const lanes = OLD_CITY.rows.map(([x0, z0, x1, z1]) => ({
      width: 26,
      line: Array.from({ length: 24 }, (_, i) => [x0 + ((x1 - x0) * i) / 23, z0 + ((z1 - z0) * i) / 23 + 22 * Math.sin(i * 1.7)]),
    })),
    keepOff = OLD_CITY.mosques.map(([x, z, wide]) => ({ x, z, reach: wide * 1.2 }));
  for (const { x, z, wide, deep, turn } of planCloseRows({
    ...{ lanes, keepOff, seed, wide: [11, 19], deep: [10, 14], gap: [0, 9], empty: 0.18 },
    within: (px, pz) => shoreAt(px, pz) > 14,
  }))
    oldTownHouse(site, {
      ...{ at: stoodAt(x, z, turn), wide, deep, detail: 1, kind: 'overhung', seed: Math.floor(chance() * 1e6) },
      parts: { upper: { wall: pickR(chance, TIMBER), storeys: 1 + (chance() < 0.4) }, roof: { hipped: 1 } },
    });
  createHouseKitMeshes({ materials: world.stuffs.materials }).kitStatic(kit, world.worldGroup);
}
