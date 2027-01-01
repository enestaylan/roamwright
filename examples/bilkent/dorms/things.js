/**
 * What stands along the ways of the dormitories: benches, bins, stands with bicycles, boards, low walls and rails, and the lamps at the doors; those along the ways stand by the rule of all the campus's (`furnished.js`).
 * @module
 */
import { buildIronFence, IRON_FENCES } from 'roamwright/geometry/towns/iron-fence.js';
import { OCHRE, RAIL } from './street.js';
import { worldOf } from './clear.js';
import { DORMITORIES } from './index.js';

const BLACK = 0x26292b,
  GREEN = 0x1f5f4c;

const by = name => DORMITORIES.find(plan => plan.name === name);

/** Rows told in the frame of a house: what stands there, `[x, z, turn]`, its turn the way it faces. */
const AT_HOUSES = [
  // Four slatted benches face the parked cars. The back edge of the parking strip is the through walk.
  { house: '71. Yurt', kind: 'bench', at: [[17.9,-15.55,Math.PI],[20.4,-14.48,Math.PI]] },
  { house: '72. Yurt', kind: 'bench', at: [[1.42,-14.5,Math.PI],[5.55,-15.53,Math.PI]] },
  { house: '73. Yurt', kind: 'bench', at: [[15.15,-15.82,Math.PI],[16.4,-23.9,Math.PI],[5.45,-15.81,Math.PI]] },
  { house: '74. Yurt', kind: 'bench', at: [[15.28,-16.3,-Math.PI/2],[7.5,-16.25,Math.PI/2]] },
  { house: '71. Yurt', kind: 'postBin', at: [[14.84,-15.56,0]] },
  { house: '72. Yurt', kind: 'postBin', at: [[2.98,-14.48,0]] },
  { house: '73. Yurt', kind: 'postBin', at: [[14.68,-23.7,0]] },
  { house: '74. Yurt', kind: 'postBin', at: [[14.05,-14.32,0]] },
  { house: '71. Yurt', kind: 'bollard', form: 'capped', colour: GREEN, cap: 0xeeeae0, at: [[17.8,-17.28,0],[19.4,-17.28,0],[21,-17.28,0]] },
  { house: '72. Yurt', kind: 'bollard', form: 'capped', colour: GREEN, cap: 0xeeeae0, at: [[0.1,-17.28,0],[1.7,-17.28,0],[3.3,-17.28,0]] },
  { house: '61. Yurt', kind: 'bench', at: [[26.8, 1.6, Math.PI / 2], [26.6, -3.4, Math.PI / 2]] }, // by the gable, to the small square
  { house: '61. Yurt', kind: 'bicycles', at: [[24.4, 5.2, 0]] },
  { house: '73. Yurt', kind: 'bicycles', parked: 0.7, at: [[15.65,-19,Math.PI/2],[17.4,-19,Math.PI/2]] },
  { house: '74. Yurt', kind: 'bicycles', at: [[17.65,-22.45,Math.PI]] },
  { house: '73. Yurt', kind: 'noticeBoard', papers: 9, wide: 1.2, at: [[2.9,-15.6,Math.PI]] },
  { house: 'Yurt Kantini', kind: 'postBin', at: [[2.6, 8.4, 0], [15.2, 9.6, 0]] },
  { house: 'Yurt Kantini', kind: 'bicycles', at: [[24.6, 7.4, 0], [26.2, 7.2, 0], [27.8, 7, 0]] },
  { house: 'Yurt Kantini', kind: 'noticeBoard', papers: 12, at: [[29.6, 6.6, 0.2]] },
  { house: 'Yurt Kantini', kind: 'planter', balls: 3, colour: 0xc9bda2, at: [[0.8, 10.2, 0], [14.6, 11.4, 0]] },
  { house: '75. Yurt', kind: 'bench', at: [[12.6, -33.6, Math.PI], [8.8, -33.2, Math.PI], [42.6, -27, Math.PI / 2]] },
  { house: '75. Yurt', kind: 'postBin', at: [[15.6, -33.6, Math.PI]] },
  { house: '75. Yurt', kind: 'globe', colour: BLACK, up: 3.1, at: [[17, -35.4, 0], [40, -33.4, 0]] },
  { house: '75. Yurt', kind: 'bicycles', at: [[31, -14, 0], [32.6, -14, 0]] },
  { house: '76. Yurt', kind: 'bench', at: [[42.2, -32.4, -Math.PI / 2]] },
  { house: '76. Yurt', kind: 'globe', colour: BLACK, up: 3.1, at: [[19, -43.8, 0], [30, -43.9, 0], [42.8, -43.8, 0], [42.9, -31, 0]] },
  { house: '76. Yurt', kind: 'postBin', at: [[21.6, -43.6, 0], [42.4, -36, 0]] },
  { house: '76. Yurt', kind: 'bicycles', at: [[31, -13.8, 0], [32.6, -13.8, 0]] },
  { house: '77. Yurt', kind: 'bicycles', at: [[58, -26, Math.PI / 2], [58, -27.6, Math.PI / 2], [58, -29.2, Math.PI / 2]] },
  { house: '77. Yurt', kind: 'bollard', form: 'capped', colour: 0xe2dfd6, cap: 0xd9a81c, at: [[61.4, -17.2, 0], [61.6, -19, 0], [61.6, -25.6, 0], [61.4, -27.4, 0], [61.2, -29.2, 0]] },
  { house: '77. Yurt', kind: 'bench', at: [[60.6, -19.2, Math.PI / 2], [57.1, -4.85, Math.PI], [8.6, -23.4, Math.PI], [0, -23.6, Math.PI]] },
  { house: '77. Yurt', kind: 'postBin', at: [[64.6, -4.8, Math.PI / 2], [7, -23, Math.PI]] },
  { house: '78. Yurt', kind: 'globe', colour: BLACK, up: 3.1, at: [[8, 12.4, 0], [8, -1, 0], [18, -5.6, 0]] },
  { house: '78. Yurt', kind: 'bench', at: [[1.9, 13.6, Math.PI / 2], [1.9, -1, Math.PI / 2], [12.4, -6.6, 0], [17.4, -6.6, 0]] },
  { house: '78. Yurt', kind: 'planter', balls: 3, colour: 0xd7cabb, at: [[9, 9.8, 0], [12.8, 8.5, 0]] },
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
  // what is thrown away, by kinds: paper blue, glass green, the rest grey
  ...[['76. Yurt', -13.8], ['75. Yurt', -13.4]].flatMap(([house, z]) => [
    { house, kind: 'container', colour: 0x2f5b8c, at: [[28.4, z, 0]] },
    { house, kind: 'container', colour: 0x3b7a4b, at: [[26.8, z, 0]] },
    { house, kind: 'container', at: [[25.2, z, 0]] },
  ]),
  { house: '78. Yurt', kind: 'scooters', count: 3, forms: ['scooter'], at: [[8.4, -5.4, 0]] },
  { house: 'Yurt Kantini', kind: 'scooters', count: 2, forms: ['courier'], at: [[23.6, 9.7, 0]] },
  { house: '82. Yurt', kind: 'scooters', count: 1, forms: ['courier'], at: [[51.4, 3.2, 0]] },
  { house: '78. Yurt', kind: 'bowls', at: [[2.2, 11.6, 0]] },
  { house: 'Yurt Kantini', kind: 'bowls', at: [[17, 10.8, 0]] },
  { house: '76. Yurt', kind: 'bowls', at: [[23, -43.4, 0]] },
]; // prettier-ignore

/** Benches and bins along the stairs and on the lawns, `[x, z, the way they look]`. */
const LOOSE = [
  { kind: 'bench', at: [[-88, 495.4, 0], [-61.2, 443.8, 1.4], [-131, 489.4, 3], [-100, 548.6, 3], [-126, 544.6, 3], [-205, 495, -1.5], [-202.6, 510, 1.5], [-248, 494, -0.7], [-261.4, 512, 1.6], [-150, 631.6, 0], [-110, 627, 0]] },
  { kind: 'postBin', at: [[-84.6, 494.6, 0], [-78.2, 510.4, 0.3], [-128, 545.4, 3], [-203.2, 505, 1.5], [-245, 489.8, 0], [-146, 631.6, 0]] },
  { kind: 'noticeBoard', papers: 10, wide: 1.4, at: [[-79.6, 509.6, 1.2]] },
  { kind: 'hydrant', at: [[-72, 622.6, 0], [-178.9, 551.6, 0]] },
  { kind: 'cabinet', at: [[-205.6, 474, 1.5], [-27.9, 532.4, 1.4]] },
]; // prettier-ignore

/** Low walls with a rail on them, and rails alone, along the terraces and the edges of the slope, `[x, z]` in the frame of a house. */
const WALLED = { high: 1.35, post: 1.6, bar: 0.5, colour: GREEN, wall: { high: 0.55, thick: 0.3, stuff: ['stone', 0xb7a98c, 0.5] } },
  RAILED = { high: 0.95, post: 1.7, bar: 0.6, colour: GREEN };
// The retaining wall stops outside both cheeks of the steps down to the field.
const stairs76 = by('76. Yurt').around.flights[0],
  [centre76, edge76] = stairs76.to,
  half76 = stairs76.width / 2 + stairs76.cheeks.width;
const FENCES = [
  ...[8.76,14.04].map(x => ({ house: '71. Yurt', ...IRON_FENCES.tube, colour: OCHRE, line: [[x,-13.97],[x,-15.68]] })),
  { house: '73. Yurt', ...IRON_FENCES.tube, colour: RAIL, line: [[14,-18.1],[18.95,-18.1]] },
  ...[[6.68,8.64],[16.12,14.16]].map(([end,x]) => ({ house: '74. Yurt', ...IRON_FENCES.tube, colour: RAIL, line: [[end,-17.78],[x,-17.78],[x,-20.15]] })),
  { house: '76. Yurt', ...WALLED, line: [[20.6, edge76], [centre76 - half76, edge76]] },
  { house: '76. Yurt', ...WALLED, line: [[centre76 + half76, edge76], [43.6, edge76], [43.6, -30.4]] },
  { house: '75. Yurt', ...RAILED, line: [[18.2, -31.4], [18.2, -34.7], [21.4, -34.7]] },
  { house: '77. Yurt', ...RAILED, line: [[2.7, -21.4], [2.7, -17.8]] },
  { house: '77. Yurt', ...RAILED, colour: BLACK, line: [[62.2, -4], [62.2, 3.6], [70, 3.6]].slice(0, 2) },
  { house: 'Kapalı Yüzme Havuzu', ...RAILED, line: [[-13.8, -49.9], [-17.5, -49.9], [-17.5, -47.6], [-15.3, -47.6]] },
  { house: 'Kapalı Yüzme Havuzu', ...RAILED, line: [[-15.3, -44.4], [-17.5, -44.4], [-17.6, -14], [-13.8, -14]] },
  { house: 'Yurt Kantini', high: 0.62, post: 9, bar: 9, colour: 0x8f8a7c, wall: { high: 0.55, thick: 0.4, stuff: ['stone', 0xcabd9f, 0.4] }, line: [[-0.4, 1], [-0.4, 7.8]] },
]; // prettier-ignore

/** The wall of grey blocks that holds the great lawn behind the stop, `[x, z]` in the world. */
const HELD = { high: 0.95, post: 40, bar: 40, wall: { high: 0.9, thick: 0.45, stuff: ['stone', 0x9b9791, 0.5] }, line: [[-71.4, 436.6], [-76.4, 434.1], [-86.6, 428.5], [-97, 421.9], [-117, 407.4]] }; // prettier-ignore

const frame = turn => ({ ax: -Math.cos(turn), az: Math.sin(turn) });

/** Everything of this file that stands on a spot, in the world: `{ kind, x, z, turn, ... }`. */
export const STANDS_HERE = [
  ...AT_HOUSES.flatMap(({ house, at, ...words }) => at.map(place => ({ ...words, place: worldOf(by(house), place) }))),
  ...LOOSE.flatMap(({ at, ...words }) => at.map(place => ({ ...words, place }))),
].map(({ place: [x, z, turn], ...words }) => ({ ...words, x, z, turn }));

/** The benches, as `BENCHES` of `things.js` has them. */
export const BENCHES_HERE = STANDS_HERE.filter(({ kind }) => kind === 'bench').map(({ x, z, turn }) => ({ x, z, looks: turn }));

const KEPT = { container: 1, scooters: 1.4, planter: 2.1, noticeBoard: 0.9, bicycles: 1.4, globe: 0.4, wedgeBench: 2, bench: 1.1 };
/** What people walk round: `r` metres about each. */
export const ROUNDED_HERE = STANDS_HERE.map(({ kind, x, z }) => ({ x, z, r: KEPT[kind] ?? 0.5 }));

/**
 * Builds it all.
 * @param {import('roamwright/geometry/builder/city-surface.js').CityFaces} faces
 * @param {(x: number, z: number) => number} groundAt
 * @param {(row: object) => object} stand Sets a fitting on the slope and returns its position.
 * @returns {{ lamps: object[], solids: object[] }}
 */
export function buildDormThings(faces, groundAt, stand) {
  const lit = [],
    solids = [];
  let count = 0;
  for (const { turn, ...words } of STANDS_HERE) {
    const { x, y, z } = stand({ ...words, ...frame(turn), pick: (++count * 0.618) % 1 });
    if (words.kind === 'globe') lit.push({ kind: 'lantern', x, y, z, ax: 1, az: 0 });
  }
  for (const { house, line, ...form } of [...FENCES, HELD]) {
    const points = house ? line.map(point => worldOf(by(house), point).slice(0, 2)) : line;
    solids.push(...buildIronFence(faces, { ...form, line: points, heightAt: groundAt }).solids);
  }
  return { lamps: lit, solids };
}
