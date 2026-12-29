/**
 * The warning before the gate, the straight arms on the road from Engineering to the lights and the swept arms on the east road. The first post of each run
 * puts one by the grey shrubs opposite the restaurant and one just north of the willow. Intervals away from them are estimates.
 * @module
 */
import { OPEN_SKY } from 'roamwright/geometry/builder/city-surface.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { medianFittings, placeThings } from 'roamwright/geometry/towns/quarter-things.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { nearestOnLine } from 'roamwright/math/plane/along-line.js';
import { AVENUE } from '../data/avenue.js';

const carriageways = AVENUE.map(road => ({ ...road, line: readMapLine(road.line) })),
  { out, back, south, north } = Object.fromEntries(carriageways.map(road => [road.leg, road])),
  junctions = carriageways.filter(road => ![out, back, south, north].includes(road)),
  gate = [484, -1302],
  clear = (x, z) =>
    Math.hypot(x - gate[0], z - gate[1]) > 16 &&
    Math.hypot(x - south.line[0][0], z - south.line[0][1]) > 12 &&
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
  const rows = [
    ...medianFittings(out, back, {
      from: 39,
      every: 40,
      inset: 1.4,
      isFree: clear,
      item: { kind: 'lamp', twin: true, view: OPEN_SKY, coat: 0xc2c4c6, up: 9.8, arm: 3.1 },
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
