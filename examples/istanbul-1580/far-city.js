/** The old city over the water as it is seen from the hill: its great mosques, its houses over one another up to them, the palace and the harbour's wall. */
import { buildFarCity } from 'roamwright/geometry/towns/far-city.js';
import { landAt, OUT_ON_THE_HORN, shoreAt } from './ground.js';
import { OLD_CITY, seed } from './place.js';

// Of timber gone grey and brown, painted here and there, on stone: as the houses of the near hill.
const HOUSES = {
  walls: [0x5e4f41, 0x6f5d4b, 0x7f7263, 0x84493a, 0x8f7f69, 0xb9a98c, 0xa39885, 0xcdbd9d, 0xd8cbb0],
  tiles: [0x8a5743, 0xa8694b, 0x9f6d53, 0x8c7462, 0xb58a69, 0x776557, 0x9a7a62, 0x6f6a5e],
  uneven: 0.9,
  tall: { share: 0.06, heights: [9.5, 14], walls: [0xc9bda4, 0xb5a78c, 0x9c9080], tiles: [0x777f84, 0x9c5f48, 0x86705c] }, // of stone, the greatest under lead
};

const { halls, domes, things, open } = OLD_CITY;
const lesser = domes.map(([x, z, size, height, tower], i) => ({
  ...{ kind: 'domes', x, z, size, height, turn: halls[0].turn },
  ...{ halves: i % 3 ? 0 : 2, spires: tower ? [tower] : [] },
}));

/**
 * Builds it, a worker's work or the page's.
 *
 * @returns {{ halls: object[], shore: object }} The halls' arrays by the kind of what they are made of, for `kitMeshes`; and the rest, for `cityMesh`.
 */
export const farCityParts = () =>
  buildFarCity({
    ...{ halls, things: [...lesser, ...things], houses: HOUSES, clear: open, seed },
    ...{ shoreAt, out: OUT_ON_THE_HORN },
    heightAt: (x, z) => (shoreAt(x, z) > 30 ? landAt(x, z) : Math.max(0.4, landAt(x, z))), // the quarters by the water stand dry
  });

/** The work by its name, for a worker that loads this when it is first asked. */
export const jobs = { 'far city': farCityParts };
