/**
 * What stands along the ways of the dormitories: globe lamps, benches, bins, stands with bicycles, boards, low walls and rails.
 * @module
 */
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { buildFitting } from 'roamwright/geometry/towns/street-fittings.js';
import { buildIronFence } from 'roamwright/geometry/towns/iron-fence.js';
import { PATHS } from '../data/map.js';
import { ROUND_ROADS } from '../outskirts.js';
import { SLOPE, isClear, worldOf } from './clear.js';
import { DORMITORIES } from './index.js';

const BLACK = 0x26292b,
  SLIM = 0x4c5357,
  GREEN = 0x1f5f4c,
  NEW = [-330, 556, -178, 700]; // about 81 and 82 the lamps are the slim ones of 2019

const isIn = ([x0, z0, x1, z1], [x, z]) => x > x0 && x < x1 && z > z0 && z < z1;

// Places along a line, by turns to its left and its right.
function* beside(line, { every, off, first = every / 2 }) {
  let next = first,
    gone = 0,
    side = 1;
  for (let i = 0; i + 1 < line.length; i++) {
    const [[ax, az], [bx, bz]] = [line[i], line[i + 1]],
      long = Math.hypot(bx - ax, bz - az),
      [ux, uz] = [(bx - ax) / (long || 1), (bz - az) / (long || 1)];
    for (; next < gone + long; next += every, side = -side) {
      const u = next - gone;
      yield { x: ax + ux * u - uz * off * side, z: az + uz * u + ux * off * side, ax: ux, az: uz };
    }
    gone += long;
  }
}

let lamps = null;
/** @returns {object[]} The lamps along the roads and ways, as fittings but for their height: two globes by a road, one by a way. */
export const lampsHere = () => (lamps ??= standLamps());
function standLamps() {
  const all = [],
    add = (lines, own) => {
      for (const { line, width } of lines)
        for (const place of beside(line, { every: own.every, off: width / 2 + own.off })) {
          const { x, z } = place;
          if (!isIn(SLOPE, [x, z]) || !isClear(x, z, { house: 1.4, road: 0.5, way: 0.25 }) || all.some(lamp => Math.hypot(lamp.x - x, lamp.z - z) < own.every * 0.55)) continue;
          all.push({ kind: 'globe', ...own.form, ...place, ...(isIn(NEW, [x, z]) && { colour: SLIM, globes: 1, up: own.form.up + 0.5 }) });
        }
    }; // prettier-ignore
  add(ROUND_ROADS.filter(({ isLane }) => !isLane), { every: 27, off: 1, form: { globes: 2, colour: BLACK, up: 4.3 } }); // prettier-ignore
  add(PATHS.map(({ line, width }) => ({ line: readMapLine(line), width })), { every: 19, off: 0.6, form: { globes: 1, colour: BLACK, up: 3.1 } }); // prettier-ignore
  return all;
}

const by = name => DORMITORIES.find(plan => plan.name === name),
  row = [71, 72, 73, 74].map(number => `${number}. Yurt`);

/** Rows told in the frame of a house: what stands there, `[x, z, turn]`, its turn the way it faces. */
const AT_HOUSES = [
  ...row.flatMap(house => [
    { house, kind: 'bench', at: [[8.9, 6.6, Math.PI / 2], [13.9, 6.6, -Math.PI / 2], [4.4, 8.6, 0]] }, // on the landing, across from one another
    { house, kind: 'postBin', at: [[7.4, 8.4, 0]] },
  ]),
  { house: '72. Yurt', kind: 'bicycles', at: [[17.6, 9.4, 0], [19.2, 9.4, 0]] },
  { house: '74. Yurt', kind: 'bicycles', at: [[17.6, 9.2, 0]] },
  { house: '73. Yurt', kind: 'noticeBoard', papers: 9, wide: 1.2, at: [[16.4, 8.2, 0]] },
  { house: 'Yurt Kantini', kind: 'postBin', at: [[2.6, 8.4, 0], [15.2, 9.6, 0]] },
  { house: 'Yurt Kantini', kind: 'bicycles', at: [[24.6, 7.4, 0], [26.2, 7.2, 0], [27.8, 7, 0]] },
  { house: 'Yurt Kantini', kind: 'noticeBoard', papers: 12, at: [[29.6, 6.6, 0.2]] },
  { house: 'Yurt Kantini', kind: 'planter', balls: 3, colour: 0xc9bda2, at: [[0.8, 10.2, 0], [14.6, 11.4, 0]] },
  { house: '75. Yurt', kind: 'bench', at: [[12.6, -33.6, Math.PI], [8.8, -33.2, Math.PI], [42.6, -27, Math.PI / 2]] },
  { house: '75. Yurt', kind: 'postBin', at: [[15.6, -33.6, Math.PI]] },
  { house: '75. Yurt', kind: 'globe', colour: BLACK, up: 3.1, at: [[17, -35.4, 0], [40, -33.4, 0]] },
  { house: '75. Yurt', kind: 'bicycles', at: [[31, -13.4, 0], [32.6, -13.4, 0]] },
  { house: '76. Yurt', kind: 'globe', colour: BLACK, up: 3.1, at: [[19, -43.8, 0], [30, -43.9, 0], [42.8, -43.8, 0], [42.9, -31, 0]] },
  { house: '76. Yurt', kind: 'postBin', at: [[21.6, -43.6, 0], [42.4, -36, 0]] },
  { house: '76. Yurt', kind: 'bicycles', at: [[31, -13.8, 0], [32.6, -13.8, 0]] },
  { house: '77. Yurt', kind: 'bicycles', at: [[58, -26, Math.PI / 2], [58, -27.6, Math.PI / 2], [58, -29.2, Math.PI / 2]] },
  { house: '77. Yurt', kind: 'bollard', colour: 0xe2dfd6, cap: 0xd9a81c, at: [[61.4, -17.2, 0], [61.6, -19, 0], [61.6, -25.6, 0], [61.4, -27.4, 0], [61.2, -29.2, 0]] },
  { house: '77. Yurt', kind: 'bench', at: [[60.4, -14.6, Math.PI / 2], [66.4, -4.6, Math.PI / 2], [8.6, -23.4, Math.PI], [0, -23.6, Math.PI]] },
  { house: '77. Yurt', kind: 'postBin', at: [[64.6, -4.8, Math.PI / 2], [7, -23, Math.PI]] },
  { house: '78. Yurt', kind: 'globe', colour: BLACK, up: 3.1, at: [[8, 12.4, 0], [8, -1, 0], [18, -5.6, 0]] },
  { house: '78. Yurt', kind: 'bench', at: [[1.9, 13.6, Math.PI / 2], [1.9, -1, Math.PI / 2], [12.4, -6.6, 0], [17.4, -6.6, 0]] },
  { house: '78. Yurt', kind: 'noticeBoard', papers: 11, at: [[7.6, 11.2, Math.PI / 2]] },
  { house: '78. Yurt', kind: 'postBin', at: [[4.4, 12.4, Math.PI / 2], [10, -6.8, 0]] },
  { house: '78. Yurt', kind: 'bicycles', at: [[4.6, -5.4, 0], [6.2, -5.4, 0]] },
  { house: '77. Yurt', kind: 'bicycles', at: [[66, -11.6, 0], [67.6, -11.6, 0]] },
  { house: '75. Yurt', kind: 'bicycles', at: [[29.4, -37, 0], [31, -37, 0]] },
  { house: 'Yurtlar Spor Salonu', kind: 'bicycles', at: [[-12.4, 2, 0], [-14, 2, 0], [-15.6, 2, 0]] },
  { house: 'Yurtlar Spor Salonu', kind: 'postBin', at: [[7.6, 2.4, 0]] },
  { house: '82. Yurt', kind: 'bicycles', at: [[46, 3.2, 0], [47.6, 3.2, 0], [49.2, 3.2, 0]] },
  { house: '82. Yurt', kind: 'postBin', at: [[52, 5.4, 0]] },
  { house: '82. Yurt', kind: 'wedgeBench', long: 9, paint: 0xf0efeb, at: [[36, -27, Math.PI], [20, -29, Math.PI]] },
  { house: '81. Yurt', kind: 'wedgeBench', long: 10, paint: 0xf0efeb, at: [[6, 26, 0]] },
  { house: '81. Yurt', kind: 'postBin', at: [[20.9, 4.2, 0]] },
]; // prettier-ignore

/** Benches and bins along the stairs and on the lawns, `[x, z, the way they look]`. */
const LOOSE = [
  { kind: 'bench', at: [[-88, 495.4, 0], [-98, 493.4, 0], [-61, 446, 1.4], [-131, 489.4, 3], [-100, 548.6, 3], [-126, 544.6, 3], [-205, 495, -1.5], [-202.6, 510, 1.5], [-248, 494, -0.7], [-261.4, 512, 1.6], [-150, 631.6, 0], [-110, 627, 0]] },
  { kind: 'postBin', at: [[-84.6, 494.6, 0], [-75.6, 511, 1.5], [-128, 545.4, 3], [-203.2, 505, 1.5], [-245, 489.8, 0], [-146, 631.6, 0]] },
  { kind: 'noticeBoard', papers: 10, wide: 1.4, at: [[-79.6, 509.6, 1.2]] },
  { kind: 'hydrant', at: [[-72, 622.6, 0], [-178.9, 551.6, 0]] },
  { kind: 'cabinet', at: [[-181.8, 541.8, 1.5], [-28.6, 536, 1.4]] },
]; // prettier-ignore

/** Low walls with a rail on them, and rails alone, along the terraces and the edges of the slope, `[x, z]` in the frame of a house. */
const WALLED = { high: 1.35, post: 1.6, bar: 0.5, colour: GREEN, wall: { high: 0.55, thick: 0.3, stuff: ['stone', 0xb7a98c, 0.5] } },
  RAILED = { high: 0.95, post: 1.7, bar: 0.6, colour: GREEN };
const FENCES = [
  { house: '76. Yurt', ...WALLED, line: [[20.6, -44.7], [43.6, -44.7], [43.6, -30.4]] }, // the canteen's terrace over the lawn
  { house: '75. Yurt', ...RAILED, line: [[18.2, -31.4], [18.2, -34.7], [21.4, -34.7]] },
  { house: '77. Yurt', ...RAILED, line: [[2.7, -21.4], [2.7, -17.8]] },
  { house: '77. Yurt', ...RAILED, colour: BLACK, line: [[62.2, -4], [62.2, 3.6], [70, 3.6]].slice(0, 2) },
  { house: 'Kapalı Yüzme Havuzu', ...RAILED, line: [[-17.6, -43.6], [-17.6, -14], [-13.8, -14]] },
  { house: 'Yurt Kantini', high: 0.62, post: 9, bar: 9, colour: 0x8f8a7c, wall: { high: 0.55, thick: 0.4, stuff: ['stone', 0xcabd9f, 0.4] }, line: [[-0.4, 1], [-0.4, 7.8]] },
]; // prettier-ignore

/** The wall of grey blocks that holds the great lawn behind the stop, `[x, z]` in the world. */
const HELD = { high: 0.95, post: 40, bar: 40, wall: { high: 0.9, thick: 0.45, stuff: ['stone', 0x9b9791, 0.5] }, line: [[-71.4, 436.6], [-76.4, 434.1], [-86.6, 428.5], [-97, 421.9], [-117, 407.4]] }; // prettier-ignore

const frame = turn => ({ ax: -Math.cos(turn), az: Math.sin(turn) });

/** Everything of this file but the lamps that stands on a spot, in the world: `{ kind, x, z, turn, ... }`. */
export const STANDS_HERE = [
  ...AT_HOUSES.flatMap(({ house, at, ...words }) => at.map(place => ({ ...words, place: worldOf(by(house), place) }))),
  ...LOOSE.flatMap(({ at, ...words }) => at.map(place => ({ ...words, place }))),
].map(({ place: [x, z, turn], ...words }) => ({ ...words, x, z, turn }));

/** The benches, as `BENCHES` of `things.js` has them. */
export const BENCHES_HERE = STANDS_HERE.filter(({ kind }) => kind === 'bench').map(({ x, z, turn }) => ({ x, z, looks: turn }));

const KEPT = { planter: 1.4, noticeBoard: 0.9, bicycles: 1.4, globe: 0.4, wedgeBench: 2, bench: 1.1 };
/** What people walk round: `r` metres about each. */
export const ROUNDED_HERE = [...STANDS_HERE, ...lampsHere()].map(({ kind, x, z }) => ({ x, z, r: KEPT[kind] ?? 0.5 }));

/**
 * Builds it all.
 * @param {import('roamwright/geometry/builder/city-surface.js').CityFaces} faces
 * @param {(x: number, z: number) => number} groundAt
 * @returns {{ lamps: object[], solids: object[] }}
 */
export function buildDormThings(faces, groundAt) {
  const lit = [],
    solids = [];
  let count = 0;
  const stand = ({ x, z, ...words }) => {
    const y = groundAt(x, z);
    buildFitting(faces, { ...words, x, y, z, pick: (++count * 0.618) % 1 });
    if (words.kind === 'globe') lit.push({ kind: 'lantern', x, y, z, ax: 1, az: 0 });
  };
  for (const lamp of lampsHere()) stand(lamp);
  for (const { turn, ...words } of STANDS_HERE) stand({ ...words, ...frame(turn) });
  for (const { house, line, ...form } of [...FENCES, HELD]) {
    const points = house ? line.map(point => worldOf(by(house), point).slice(0, 2)) : line;
    solids.push(...buildIronFence(faces, { ...form, line: points, heightAt: groundAt }).solids);
  }
  return { lamps: lit, solids };
}
