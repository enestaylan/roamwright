/**
 * The warning before the gate, the straight arms on the road from Engineering to the lights and the swept arms on the east road. The first post of each run
 * puts one by the grey shrubs opposite the restaurant and one just north of the willow. Intervals away from them are estimates.
 * @module
 */
import { OPEN_SKY } from 'roamwright/geometry/builder/city-surface.js';
import { acrossRoad } from 'roamwright/geometry/ground/road-marks.js';
import { medianFittings, placeThings } from 'roamwright/geometry/towns/quarter-things.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { nearestOnLine } from 'roamwright/math/plane/along-line.js';
import { LIBRARY_DRIVE, ROUND_ROADS, roadSheet } from '../outskirts.js';
import { signalCrossings } from './junctions.js';

const carriageways = ROUND_ROADS.filter(road => road.isAvenue),
  { out, back, south, north } = Object.fromEntries(carriageways.map(road => [road.leg, road])),
  junctions = carriageways.filter(road => ![out, back, south, north].includes(road)),
  gate = [484, -1302],
  clear = (x, z) =>
    Math.hypot(x - gate[0], z - gate[1]) > 16 &&
    Math.hypot(x - south.line[0][0], z - south.line[0][1]) > 12 &&
    !roadSheet().isOnRoad(x, z) &&
    junctions.every(({ line, width }) => nearestOnLine(line, x, z).away > width / 2 + 3);

/**
 * @param {Function} heightAt The ground by the trees.
 * @returns {object} The warning on the verge, turned towards both lanes.
 */
export function gateWarning(heightAt) {
  const {
      x: u,
      z: v,
      aside: [dx, dz],
    } = nearestOnLine(back.line, 595.6, -1360.4),
    x = u + 8.4 * dx,
    z = v + 8.4 * dz,
    turn = Math.atan2(dz, dx) + 0.52;
  return {
    kind: 'humpSign',
    view: OPEN_SKY,
    x,
    z,
    y: heightAt(x, z),
    ax: Math.cos(turn),
    az: Math.sin(turn),
    wide: 0.7,
    name: 'HIZ KASİSİ',
    pick: 0.3,
  };
}

/**
 * @param {(x: number, z: number) => number} heightAt The ground at each foot.
 * @returns {object[]} The lamps of the two medians.
 */
export function avenueLamps(heightAt) {
  const straight = { kind: 'lamp', twin: true, view: OPEN_SKY, coat: 0xc2c4c6, up: 9.65, arm: 2.9, armRise: 0.5 },
    rows = [
      ...medianFittings(
        { ...out, line: LIBRARY_DRIVE.out },
        { ...back, line: LIBRARY_DRIVE.back },
        {
          from: 4,
          every: 31,
          isFree: clear,
          item: straight,
        },
      ),
      ...medianFittings(out, back, {
        from: 35,
        every: 33,
        inset: 1.4,
        isFree: clear,
        item: straight,
      }),
      ...medianFittings(south, north, {
        from: 39,
        every: 40.6,
        inset: 1.2,
        isFree: clear,
        item: { kind: 'lamp', twin: true, view: OPEN_SKY, coat: 0xd6d8d9, up: 10.5, arm: 2.6, bow: 0.65 },
      }),
    ];
  return placeThings(rows, { heightAt, random: mulberry32(157) }).items;
}

// The mast on the splitter by the shopping centre. The small board at the park gives the choice of two ways.
const ISLANDS = [
  { kind: 'lightMast', x: 745, z: -1443.3, up: 18, coat: 0xc0bdb6, heads: 6, ax: 1, az: 0 },
  { kind: 'islandSign', x: 735.3, z: -1410.1, ax: 0.44, az: 0.898, fork: true },
  { kind: 'islandSign', x: 748.2, z: -1437.7, ax: 0.85, az: -0.527 },
  { kind: 'islandSign', x: 762.1, z: -1433.6, ax: -0.45, az: -0.893 },
  { kind: 'islandSign', x: 1024, z: -1656, ax: 0.77, az: 0.638 },
  { kind: 'islandSign', x: 1050, z: -1690, ax: 0.8, az: -0.6 },
];
const HEAD = { kind: 'signal', coat: 0x4c7158, housing: 0xe38651, button: 0xf4bc4c, figures: true, up: 3.5, end: 0 };

/**
 * @param {Function} heightAt The finished pavement.
 * @returns {object[]} Posts for the two signal junctions. Heads look back at the stop line and across at the opposite end of the zebra.
 */
export function junctionPosts(heightAt) {
  const posts = ISLANDS.slice();
  for (const road of carriageways) {
    for (const crossing of signalCrossings(road)) {
      const {
        light,
        stop,
        bare,
        aside: [a, b],
      } = crossing;
      if (light == null) continue;
      const feet = acrossRoad(crossing, road.width + 1.1, bare ? 1.1 : road.arm === 'park out' ? -1.8 : stop ? 1.8 : -1.8);
      for (const [i, [x, z]] of feet.entries()) {
        const side = i ? 1 : -1;
        posts.push({ ...HEAD, leg: light, side, x, z, ax: -b * side, az: a * side, only: bare ? 'drive' : stop ? undefined : 'walk' });
      }
    }
  }
  return posts.map(post => ({ ...post, view: OPEN_SKY, pick: 0.5, y: heightAt(post.x, post.z) }));
}
