/**
 * All that is built of a real country round a place, in parts that several workers make at once: its relief, the picture of its ground, its quarters, its woods, the lamps along its roads and
 * the hills on its horizon. The workers share the description of the country. Only the woods need the positions of local trees from the page. Worker-safe.
 *
 * ```js
 * import { farCountryJobs } from 'roamwright/geometry/towns/far-country.js';
 * import { createNaturalCover } from 'roamwright/geometry/land/natural-cover.js';
 *
 * const jobs = farCountryJobs(() => ({
 *   hole: { x0: -600, z0: -600, x1: 600, z1: 600 },
 *   reach: 12000, colour: 0x988962, edgeCover: () => createNaturalCover({ country: 'steppe' }),
 *   horizon: { colour: 0x897660, clear: 0.44, scatter: [0.9, 0.85, 0.8] },
 *   heightAt: (x, z) => Math.sin(x / 900) * 40,
 *   covers: { wood: [[[900, 0], [2500, 200], [900, 2400]]] },
 *   houses: { boxes: [{ x: 900, z: -300, long: 24, deep: 14, turn: 0.4, storeys: 8, look: 'flats' }] },
 * }));
 * // in the worker's script they stand among its jobs: `attachWorker({ port: self, jobs: { ...worldJobs(), ...jobs } })`
 * jobs['far country']({ part: 'houses' }).copies; // one file with one house
 * jobs['far country']({ part: 'woods', trunks: new Float32Array([905, 18]), treeRoom: 2 }).files;
 * ```
 *
 * @level place
 * @need a real country round a place out to the horizon, built beside the page
 * @module
 */
import { heldWhileAsked } from '../../runtime/workers/held-while.js';
import { midwardSheet } from '../../math/land/drawn-in-picture.js';
import { planFarWoods } from '../plants/far-woods.js';
import { clearGround } from './clear-ground.js';
import { buildFarHouses } from './far-houses.js';
import { planFarTraffic } from './far-traffic.js';
import { landCoverPicture } from '../land/land-cover-picture.js';
import { ringLand, sightRelief } from '../land/ring-land.js';

const TIERS = [1050, 3200],
  SECTORS = 8,
  NEAR = 900, // metres within which the picture of the ground is about as fine as in its middle
  MEETS = 620, // metres over which this land's colour goes over into the finer land's
  DRAWN = 768; // dots of the picture by which the woods know the ground

/**
 * @typedef {object} FarCountry
 * @property {{ x0: number, z0: number, x1: number, z1: number }} hole Where the finer land lies, metres. @property {number} reach Metres from its middle to the end of the far land.
 * @property {(x: number, z: number) => number} heightAt
 * @property {number} [sightSize=128] Samples to a side of the relief used to check the visibility of distant landmarks.
 * @property {number} [colour] The finer land's base colour at the hole's edge, `0xrrggbb`.
 * @property {() => object} [edgeCover] With `colour`, make the adjoining cover as `createNaturalCover` gives it, only in workers painting the picture. Its fields cross the edge and fade to the base colour.
 * @property {Record<string, number[][][]>} [covers] @property {object[]} [roads] As `landCoverPicture` takes them; a road with `lamps`, metres from one to the next, is lit by them, and one with `cars`, so many on a kilometre, has traffic.
 * @property {object} [land] @property {object} [kinds] What lies between the outlines and how each kind looks, where it is not as `OPEN_LAND` and `LAND_COVERS` say.
 * @property {Partial<Parameters<typeof buildFarHouses>[0]>} [houses] As `buildFarHouses` takes them. @property {(x: number, z: number) => boolean} [isFree] Whether a house, a lamp or a tree may stand there; none ever does in the hole.
 * @property {number[]} [tiers=TIERS] Distances at which one file of houses and trees ends and the next begins: within the first a tree is drawn more finely, and what lies past the last is given up first by a slow device.
 * @property {{ from: number, slopes: number[] }[]} [crests] The hills behind it all, the nearest first: metres to their line, and its height over the middle as a share of that, all round from the east by the south.
 * @property {{ colour?: number, clear?: number, scatter?: number[] }} [horizon] Ground colour of the ridges and how much of the first ridge shows
 *   through the haze (0 to 1, default 0.3). `scatter` scales the daylight scattered by the air across this country, red, green, blue (default all 1).
 * @property {number} [eye=0] The height for which these shares hold, metres. @property {object} [woods] More for `planFarWoods`, and `inside(x, z, kind)`: where in the hole such trees may stand all the same, on open land that one sees and never comes near. @property {number} [seed=0]
 */

/**
 * Names the files in which houses and trees are kept: a file is drawn or left out as a whole.
 *
 * @param {object} o
 * @param {FarCountry['hole']} o.hole @param {number[]} [o.tiers=TIERS] As a `FarCountry` has them.
 * @returns {(x: number, z: number) => string} The file of a place: its ring, the nearest 0, and its eighth of the round, from the east by the south: `0/3`.
 */
export function farFiles({ hole, tiers = TIERS }) {
  const [mx, mz] = [(hole.x0 + hole.x1) / 2, (hole.z0 + hole.z1) / 2];
  return (x, z) => {
    const sector = Math.floor(((Math.atan2(z - mz, x - mx) / (Math.PI * 2) + 1) % 1) * SECTORS),
      far = Math.hypot(x - mx, z - mz),
      tier = tiers.findIndex(end => far < end);
    return `${tier < 0 ? tiers.length : tier}/${sector}`;
  };
}

// The hills on the horizon, each line a wall whose top is the line.
function crestWalls({ hole, crests = [], eye = 0, horizon = {} }) {
  const [mx, mz] = [(hole.x0 + hole.x1) / 2, (hole.z0 + hole.z1) / 2],
    positions = [],
    behind = [],
    index = [];
  crests.forEach(({ from, slopes }, k) => {
    const first = positions.length / 3,
      count = slopes.length;
    slopes.forEach((slope, i) => {
      const a = (i / count) * Math.PI * 2,
        [x, z] = [mx + Math.cos(a) * from, mz + Math.sin(a) * from];
      positions.push(x, eye + slope * from, z, x, eye - 0.035 * from, z);
      behind.push(k, k);
      const [at, next] = [first + i * 2, first + ((i + 1) % count) * 2];
      index.push(at, next, at + 1, next, next + 1, at + 1);
    });
  });
  return { horizon, positions: Float32Array.from(positions), behind: Float32Array.from(behind), index: Uint16Array.from(index) };
}

// Lamps on both sides of the roads that have them.
function lampsAlong({ roads = [], heightAt, isFree }) {
  const at = [];
  for (const { lines, width, lamps } of roads)
    if (lamps)
      for (const line of lines) {
        let left = lamps / 2,
          side = 1;
        for (let i = 0; i + 1 < line.length; i++) {
          const [[ax, az], [bx, bz]] = [line[i], line[i + 1]],
            long = Math.hypot(bx - ax, bz - az) || 1;
          for (; left < long; left += lamps) {
            const [x, z] = [
              ax + ((bx - ax) * left - (bz - az) * side * width * 0.55) / long,
              az + ((bz - az) * left + (bx - ax) * side * width * 0.55) / long,
            ];
            side = -side;
            if (isFree(x, z)) at.push(x, heightAt(x, z) + 8, z);
          }
          left -= long;
        }
      }
  return Float32Array.from(at);
}

/**
 * @param {() => FarCountry} told Read in each worker that is asked for a part, and let go of some seconds after the last.
 * @returns {Record<string, (input: { part: string, size?: number, from?: number, to?: number, trunks?: Float32Array, treeRoom?: number }) => object>} The job `far country` for `attachWorker`. Its parts: `land`, the rows
 *   `from` to `to` of its `picture` of `size` dots, `houses`, `woods`, `lamps`, `traffic` and `crests`. For `woods`, `trunks` holds local x,z pairs and `treeRoom` the clearance in metres (default 2).
 */
export function farCountryJobs(told) {
  // what one part needs of another, or a stretch of the picture of the last: held while the parts are asked for, as nobody asks again once the land stands
  const kept = heldWhileAsked(() => ({ country: null, houses: null, picture: null }));
  // of whatever stands in the hole somebody else takes care
  function readOnce() {
    const given = told(),
      { hole, isFree = () => true } = given;
    return { ...given, isFree: (x, z) => (x < hole.x0 || x > hole.x1 || z < hole.z0 || z > hole.z1) && isFree(x, z) };
  }
  const read = () => (kept().country ??= readOnce()),
    builtHouses = () => {
      const { houses: of = {}, heightAt, isFree, seed = 0 } = read();
      return (kept().houses ??= buildFarHouses({ ...of, heightAt, isFree, seed, fileOf: farFiles(read()) }));
    },
    pictureOf = (size, stands = []) => {
      const { reach, hole, heightAt, covers, roads, colour, edgeCover, land, kinds, seed = 0 } = read(),
        middle = [(hole.x0 + hole.x1) / 2, (hole.z0 + hole.z1) / 2],
        meets = colour === undefined ? undefined : { colour, hole, edgeCover, over: MEETS };
      const all = kept();
      if (all.picture?.size !== size || all.picture.stands !== stands.length)
        all.picture = { size, stands: stands.length, ...landCoverPicture({ sheet: midwardSheet({ size, reach: reach * 1.01, near: NEAR, middle }), heightAt, covers, kinds, land, roads, stands, meets, seed }) }; // prettier-ignore
      return all.picture;
    },
    parts = {
      land() {
        const { hole, reach, heightAt, sightSize } = read(),
          relief = sightRelief({ hole, reach, heightAt, size: sightSize, near: NEAR });
        return {
          ...ringLand({ hole, reach, heightAt }),
          relief,
          sheet: [NEAR, Math.log(1 + (reach * 1.01) / NEAR), ...relief.sheet.middle],
        };
      },
      picture: ({ size, from, to }) => ({ dots: pictureOf(size, builtHouses().stands).paint(from, to) }),
      houses() {
        const { copies, walls, stands } = builtHouses();
        kept().houses = { stands }; // the rest leaves this worker
        return { copies, walls };
      },
      woods({ trunks, treeRoom = 2 }) {
        const { heightAt, hole, reach, woods: { inside = () => false, keep, ...woods } = {}, isFree, seed = 0 } = read(),
          isWithin = (x, z) => x >= hole.x0 && x <= hole.x1 && z >= hole.z0 && z <= hole.z1,
          { kindAt } = pictureOf(DRAWN),
          middle = [(hole.x0 + hole.x1) / 2, (hole.z0 + hole.z1) / 2],
          // a viewer comes to the edge of the hole
          from = Math.min(hole.x1 - hole.x0, hole.z1 - hole.z0) / 2;
        const clear =
          trunks?.length &&
          clearGround({
            points: Array.from({ length: trunks.length / 2 }, (_, i) => ({ x: trunks[2 * i], z: trunks[2 * i + 1] })),
            pointRoom: treeRoom,
          });
        return {
          files: planFarWoods({
            kindAt,
            heightAt,
            from,
            near: from,
            to: Math.min(reach, 8000),
            middle,
            isFree: (x, z, kind) => (isWithin(x, z) ? inside(x, z, kind) : isFree(x, z)),
            fileOf: farFiles(read()),
            seed,
            ...woods,
            keep: clear ? (x, z) => clear(x, z) && (!keep || keep(x, z)) : keep,
          }),
        };
      },
      lamps: () => ({ positions: lampsAlong(read()) }),
      traffic() {
        const { roads = [], heightAt, hole, seed } = read();
        return planFarTraffic({ roads, heightAt, hole, seed });
      },
      crests: () => crestWalls(read()),
    };
  return { 'far country': input => parts[input.part](input) };
}
