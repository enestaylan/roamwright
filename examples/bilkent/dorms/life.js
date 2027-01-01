/**
 * Who is about by the dormitories: the doors they come out of, the ways over what is paved, those who sit on the lawns, at the canteen's tables and on the steps, whoever sweeps and rakes, and the cats.
 * @module
 */
import { readOuterDoors } from 'roamwright/geometry/premises/building-plan.js';
import { STREET_DOOR } from '../data/stepped-rooms.js';
import { worldOf } from './clear.js';
import { DORMITORIES } from './index.js';
import { KERB_WALK, PARK_WALKS, STREET } from './street.js';
import { WAYS_THERE } from './sports-ground.js';

// Out in the morning, back at noon and from five on; the last ones after midnight.
const HOME = [[0, 0.25], [1.5, 0.06], [6.5, 0.05], [7.6, 0.8], [8.6, 1], [10, 0.55], [12, 0.8], [13.6, 0.8], [15, 0.55], [17.4, 1], [20, 0.9], [23, 0.6], [24, 0.25]], // prettier-ignore
  EATING = [[7, 0.2], [8, 0.7], [10, 0.4], [12, 1], [13.6, 0.9], [15, 0.4], [17.5, 0.9], [19.6, 1], [22, 0.5], [23.4, 0]]; // prettier-ignore

/** Every door that is used, looking out of its house: rows as `entrances.js` has them. */
export const doorsHere = DORMITORIES.flatMap(plan =>
  readOuterDoors(plan)
    .doors.filter(({ name }) => name !== 'residence')
    .map(({ x, z, nx, nz, wall }) => {
      // The leaf hangs halfway through the wall. The outdoor walk ends at its outer face, clear of the cut for the cellar.
      const out = wall.thick / 2,
        [wx, wz, yaw] = worldOf(plan, [x + nx * out, z + nz * out, Math.atan2(nx, nz)]);
      return {
        x: wx,
        z: wz,
        yaw,
        busy: plan.name === 'Yurt Kantini' ? 3 : 2,
        hours: plan.name === 'Yurt Kantini' ? EATING : HOME,
        house: plan,
      };
    }),
).filter(({ house, z }) => !/^(69|70)|, /.test(house.name) && !(house.name === '82. Yurt' && z < 595)); // theirs at the back are for the cook and the caretaker, and the side bars of 75 and 76 have none of their own

const at = (name, ...places) => {
  const plan = DORMITORIES.find(each => each.name === name);
  return places.map(place => worldOf(plan, place).slice(0, 2).map(v => v.toFixed(1)).join(',')).join(' '); // prettier-ignore
};

// From the crossing round the taxi bay, between its kerb and the planters, then north past 81.
/** The narrow walk beside Çatı. */
export const CAFE_WALK = {
  width: 1.4,
  line: '-204.8,615 -201,614 -199,614 -197,614.25 -194,615.3 -189,616 -182,616.4 -180.5,614 -179.6,607 -179,599',
};

/** Ways the map does not have: from each door to the next way of the map, and along the parked cars. */
export const WAYS_HERE = [
  ...WAYS_THERE,
  { width: 2.4, line: `-66.5,520 -66.4,534 -67.2,557 -68,580 -68.6,602 -71.1,622.8` },
  { width: 2, line: '-77.1,518.6 -66.5,520' },
  ...PARK_WALKS.map(({ line, width }) => ({ width, line: at('72. Yurt', ...line) })),
  { width: KERB_WALK.width, line: at('73. Yurt', ...KERB_WALK.line) },
  ...STREET.slice(0,3).map(({ number, way, out }) => {
    const [x,z] = STREET_DOOR.at, parked = number === 72;
    return { width: parked ? 1.4 : 2.5, line: at(`${number}. Yurt`, [x,z-0.55],way.from,[x, parked ? out : out+1.5]) };
  }),
  // Both lines start and end together, well clear of the ends of the centre handrail.
  ...[10.25,12.55].map(x => ({ width: 1.45, line: at('74. Yurt', [11.4,-14.25],[x,-16.35],[x,-21.55],[11.4,-23.5]) })),
  { width: 2.5, line: at('74. Yurt', [11.4,-23.5],[11.4,-31.2]) },
  { width: 3, line: `${at('Yurt Kantini', [5.6, 3], [5.6, 9.6], [5.6, 14.6])} -31.4,516.3` },
  // Down the six stone steps, then along the outside of the forecourt and the east walk of the street.
  { width: 2.2, line: '-5.4,550.9 -8.8,553.2 -11.3,553.6 -12.4,550.2 -15.5,544 -16,537 -17,534 -19.8,528 -21.9,522 -22.2,515.2' },
  { width: 1.8, line: '-11.3,553.6 -11.5,562 -18.4,566.4 -19.7,572 -19.4,582.4 -18.8,590.8 -15.8,600' },
  // Approach each side of the centre handrail from the landing. The old line to Bilka went through the shop.
  ...['75. Yurt', '76. Yurt'].flatMap(name => {
    const { around: { flights: [stair], porches: [porch] } } = DORMITORIES.find(plan => plan.name === name),
      { from: [middle, bottom], to: [, top], width } = stair,
      sill = porch.outline[1][1];
    return [-1, 1].map(side => {
      const x = middle + side * width / 4;
      return { width: width / 2 - 0.3, line: at(name, [middle, sill - 0.5], [x, top + 1], [x, bottom - 0.65]) };
    });
  }),
  { width: 2.1, line: at('77. Yurt', [55.15, -8.3], [57.5, -8.3], [58.5, -6.7], [62.5, -6.7], [64.8, -11.2], [72.8, -11.2]) },
  { width: 2.4, line: `${at('77. Yurt', [4.2, -18], [4.2, -26.4])} -258.9,520.8` },
  { width: 3, line: `${at('78. Yurt', [5.6, 6.4], [10.4, 6.4])} -239.3,443.6` },
  CAFE_WALK,
  { width: 3, line: `${at('81. Yurt', [6, -2], [6, 3], [-1.6, 6])} -204.7,613.3` },
  { width: 3, line: `${at('Yurtlar Spor Salonu', [0, -1.1], [0, 4.8])}` },
  { width: 2, line: `${at('Kapalı Yüzme Havuzu', [-14, -46], [-19.1, -46])}` },
  { width: 3, line: `${at('81. - 82. Yurt', [57, -1.6], [57, 6])} -204.4,608.9` },
]; // prettier-ignore

/** The part of the campus they live in, a row of `PARTS` in `life/outdoors.js`. */
export const DORM_PART = {
  ...{ name: 'dormitories', within: [-330, 396, 60, 680], count: 125 },
  lawns: [
    { count: 9, area: '-160,384 -110,418 -84,436 -72,452 -78,484 -120,474 -150,470 -172,440' }, // the great lawn
    { count: 7, area: '-268,480 -230,476 -230,518 -258,518' }, // behind 77
    { count: 8, area: '-266,562 -214,558 -210,582 -264,586' }, // before 82
    { count: 4, area: '-172,632 -84,634 -80,650 -168,652' },
    { count: 3, area: '-176,556 -160,560 -142,576 -170,572' },
    { count: 6, area: '-160,606 -150,600 -148,612 -160,622' }, // about the sails
    { count: 4, area: '-143,602 -132,610 -131,618 -142,612' },
  ],
  rings:
    '-22,517 -17.6,527 -13.4,556.6 -66.4,541 -67.6,566 -68.4,590 -108,539.6 -107.6,474.4 -196,524 -234.5,449.5 -221.6,464 -203,609 -190.6,611 -72.8,518 -89,497.6 -118.6,540 -206.6,560 -255,519 -147,619 -149,626 -298,624',
};

/** Whoever sits at the tables out of doors. @type {import('roamwright/motion/towns/place-spots.js').Stay[]} */
export const tableStays = () =>
  DORMITORIES.flatMap(plan =>
    (plan.around?.things ?? []).filter(({ thing }) => thing === 'shellChair').map(({ places, y = 0 }) => ({
      spots: places.map(place => {
        const [x, z, yaw] = worldOf(plan, place);
        return { x, z, yaw, y: plan.y + y, table: 0.74 };
      }),
      ...{ rest: 'sit', at: { chat: 5, drink: 4, eat: 3, phone: 2, type: 1, read: 1 }, minutes: [6, 22], hours: EATING, busy: 6 },
    })),
  ); // prettier-ignore

const WORKING = [[7.4, 0], [7.5, 1], [16.9, 1], [17, 0]]; // prettier-ignore
/** A gardener on the lawn by 75, a sweeper before the canteen and one along the row. */
export const POSTS_HERE = [
  { at: { rake: 1 }, minutes: [0.5, 1.4], hours: WORKING, look: 'gardener', spots: [[-90.6, 588, 1.2], [-92.4, 590.4, 0.4], [-94, 588.6, 2.2]] },
  { at: { rake: 1 }, minutes: [0.5, 1.4], hours: WORKING, look: 'gardener', spots: [[-212, 575, 1.2], [-214, 572, 0.2], [-216, 576, 2.6]] },
  { at: { sweep: 1 }, minutes: [0.3, 0.9], hours: WORKING, look: 'sweeper', spots: [[-17.4, 514, 1.4], [-18.2, 516.8, 0.2], [-18.6, 519.8, 0]] },
  { at: { sweep: 1 }, minutes: [0.3, 0.9], hours: WORKING, look: 'sweeper', spots: [[-65.6, 546, 0.2], [-65.8, 550, 0], [-66, 554, 0.3]] },
]; // prettier-ignore

/** Cats, as every dormitory has them: by the canteen's tables, in the garden behind 73 and at the door of 78. */
export const CATS_HERE = [
  { kind: 'cat', coat: 0xe0a060, places: [{ x: -18.4, z: 519.4, yaw: 1.2, rest: 'sit', seconds: 70 }, { x: -20, z: 511, yaw: 2.4, rest: 'lie', seconds: 220 }] },
  { kind: 'cat', coat: 0x3a3836, places: [{ x: -62, z: 576.4, yaw: -1.4, rest: 'lie', seconds: 200 }, { x: -64.8, z: 574, yaw: 0.6, rest: 'sit', seconds: 80 }] },
  { kind: 'cat', coat: 0xb9b2a6, places: [{ x: -245.4, z: 451.4, yaw: 1.6, rest: 'sit', seconds: 90 }, { x: -243.8, z: 454, yaw: 0.4, rest: 'lie', seconds: 240 }] },
]; // prettier-ignore
