/**
 * The wood the staff's houses stand in, from the avenue to the hill beyond the great car park: pines planted in rows, ash, maple and self-sown trees between the houses, the dense bank over the car
 * park, young pines on the dry slope, and what grows and lies under them. Each part is an outline drawn by eye, with what mixes there and how close it stands.
 * @module
 */
import { standWoodsAmong } from 'roamwright/geometry/towns/wood-among-houses.js';
import { plantWays } from 'roamwright/geometry/plants/planted-ways.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { placesAlong } from 'roamwright/math/plane/along-line.js';
import { insidePolygon } from 'roamwright/math/plane/polygon.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { ASH_VERGES, PINE_FLOOR } from '../data/northern-verges.js';
import { BOUGHS } from '../data/planting.js';
import { PLAYGROUND } from './playground.js';
import { LOT_ISLANDS, SLOPE_BEDS } from './slope.js';

const read = readMapLine,
  PINES = { blackPine: 1 },
  CEDARS = { greenCedar: 8, cedar: 1, blackPine: 1 },
  // planted by the houses and what has sown itself since
  GARDEN = { ash: 4, maple: 3.5, blackPine: 3.4, lime: 1.5, cedar: 1.2, redPlum: 0.8, blueSpruce: 0.7, plane: 0.7, juniper: 0.8 },
  BANK = { blackPine: 5, ash: 4, maple: 1.5, cedar: 1.5 },
  BROAD = { ash: 5, maple: 3, blackPine: 2, cedar: 0.6 };

// the last before the hall's entrance
const GLADES = ['136,-610 190,-610 190,-602 136,-602', '136,-578 145,-578 145,-567 136,-567', '151,-578 190,-578 190,-567 151,-567', ...ASH_VERGES.map(({ line }) => line), '158,-496 184,-497 180,-482 172,-481', '35,-630 96,-630 96,-621 40,-621', '40,-651 98,-651 98,-655 84,-668 72,-673 58,-677 44,-673 40,-664', '196,-797 221,-797 224,-770 214,-765', '224,-799 243,-770 236,-764 222,-771', '162,-749 176,-749 176,-735 162,-735', '249.5,-931 266,-921 261,-911 244,-921'].map(read); // prettier-ignore

/** The whole quarter, in which the ground is dry grass and bare earth. */
export const QUARTER = read('-26,-676 -10,-740 45,-838 108,-912 128,-950 292,-950 296,-860 292,-780 236,-762 219,-735 216,-700 226,-672 280,-668 276,-600 271,-535 277,-505 268,-450 262,-452 215,-470 206,-440 186,-424 120,-446 88,-490 60,-498 8,-440 -9,-440 -20,-520 -30,-600'); // prettier-ignore

/** Each part of the wood, as `standWoods` takes it, with how its ground lies as `cover` (`createNaturalCover`). */
export const PARTS = [
  {
    ...{ name: 'the triangle of pines', points: read('10,-436 66,-484 73,-480 77,-456 84,-418 84,-393 66,-394 40,-401 22,-409'), kinds: PINES }, // prettier-ignore
    ...{ apart: 4.6, rows: 1.2, size: [0.78, 1.08] },
    cover: 'needles',
  },
  {
    ...{ name: 'the rows north of the second street', points: read('106,-906 124,-934 136,-955 205,-948 186,-884 172,-866 132,-846 112,-842 92,-868 95,-890'), kinds: { blackPine: 9, cedar: 1 } }, // prettier-ignore
    ...{ apart: 4.3, rows: 0.5, size: [0.7, 1.05], holes: [read('108,-862 128,-862 140,-848 112,-846')] },
    cover: 'needles',
  },
  {
    ...{ name: 'the rows over the odeon', points: read('240,-932 258,-908 284,-912 283,-852 252,-842 244,-868'), kinds: { blackPine: 1 } }, // prettier-ignore
    ...{ apart: 4.8, rows: 1.45, size: [0.7, 1] },
    cover: 'needles',
  },
  {
    ...{ name: 'the odeon’s north bank', points: read('246,-846 292,-856 292,-782 272,-768 238,-770 236,-806'), kinds: { blackPine: 3, ash: 2, maple: 1 } }, // prettier-ignore
    ...{ apart: 5.6, size: [0.4, 0.85], kept: 0.72 },
    cover: 'dry',
  },
  {
    ...{ name: 'the green strip under the long car park', points: read('292,-905 314,-930 322,-925 312,-850 300,-842 292,-790 284,-790 293,-850'), kinds: { ash: 4, maple: 2 } }, // prettier-ignore
    ...{ apart: 4.6, size: [0.45, 0.8] },
    cover: 'green',
  },
  {
    ...{ name: 'the bank over the great car park', points: read('234,-672 281,-660 277,-600 272,-530 262,-513 250,-510 247,-468 228,-466 229,-486 230,-560 246,-578 249,-620'), kinds: BANK }, // prettier-ignore
    ...{ apart: 4.5, size: [0.62, 1.12] },
    cover: 'litter',
  },
  {
    ...{ name: 'behind the odeon', points: read('217,-700 221,-672 246,-664 232,-648 219,-660 212,-690'), kinds: BROAD, apart: 4.6, size: [0.5, 0.85] }, // prettier-ignore
    cover: 'litter',
  },
  {
    ...{ name: 'the bank of the avenue', points: read('-26,-676 -30,-640 -36,-618 -30,-575 -22,-530 -20,-505 -12,-446 6,-444 62,-498 24,-514 14,-536 10,-562 -14,-572 -20,-592 -2,-625 -14,-660'), kinds: BROAD }, // prettier-ignore
    ...{ apart: 4.7, size: [0.62, 1.1] },
    cover: 'litter',
  },
  {
    ...{ name: 'the upper bank of the avenue', points: read('-22,-690 -12,-742 28,-808 56,-845 92,-866 116,-842 104,-800 84,-782 78,-760 48,-745 20,-735 6,-700'), kinds: BROAD }, // prettier-ignore
    ...{
      apart: 4.8,
      size: [0.5, 1],
      kept: 0.9,
      holes: [read('52,-838 74,-826 70,-812 50,-818'), read('80,-862 104,-858 100,-840 82,-846')],
    },
    cover: 'litter',
  },
  {
    ...{ name: 'the grove below the slope', points: read('278,-468 286,-476 300,-468 316,-474 316,-446 300,-443 280,-448'), kinds: { ash: 4, blackPine: 3, maple: 2 } }, // prettier-ignore
    ...{ apart: 4.4, size: [0.8, 1.2] },
    cover: 'litter',
  },
  { name: 'between the road and the great car park', points: read('279,-524 291,-522 292,-478 280,-476'), kinds: { cedar: 3, ash: 2, juniper: 2, maple: 1, redPlum: 0.4 }, apart: 4.6, size: [0.6, 0.95], cover: 'litter' }, // prettier-ignore
  { name: 'by the long red roof', points: read('264,-512 277,-512 274,-452 266,-452'), kinds: { cedar: 3, juniper: 1.5, redPlum: 1, ash: 1 }, apart: 4.8, size: [0.55, 0.9], cover: 'litter' }, // prettier-ignore
  // cedars set by a line along the car parks, and what of them stands out on the dry hill
  { name: 'the cedars along the car park', points: read('314,-616 322,-700 334,-700 330,-620 322,-560 318,-520 314,-520 312,-560'), kinds: { greenCedar: 6, cedar: 1, blackPine: 1 }, apart: 4.2, size: [0.8, 1.1], cover: 'needles' }, // prettier-ignore
  { name: 'below them', points: read('309,-515 318,-515 320,-480 316,-470 308,-482'), kinds: BANK, apart: 4.4, size: [0.7, 1.05], cover: 'litter' }, // prettier-ignore
  { name: 'rows on the hill', points: read('326,-664 366,-654 366,-640 330,-638'), kinds: CEDARS, apart: 4.6, rows: 0.35, size: [0.55, 0.85], cover: 'dry' }, // prettier-ignore
  { name: 'rows on the hill', points: read('324,-612 344,-598 362,-592 358,-582 324,-590'), kinds: CEDARS, apart: 4.6, rows: 0.4, size: [0.55, 0.9], cover: 'dry' }, // prettier-ignore
  { name: 'rows on the hill', points: read('320,-580 345,-572 343,-562 322,-564'), kinds: CEDARS, apart: 4.6, rows: 0.4, size: [0.55, 0.9], cover: 'dry' }, // prettier-ignore
  { name: 'above the works road', points: read('343,-556 372,-572 384,-590 392,-590 380,-548 366,-520 352,-500 346,-478 338,-478 344,-520'), kinds: { greenCedar: 3, ash: 2 }, apart: 5.4, size: [0.45, 0.85], kept: 0.7, cover: 'dry' }, // prettier-ignore
  { name: 'along the works road', points: read('386,-672 394,-672 392,-598 384,-598'), kinds: { ash: 3, blackPine: 2 }, apart: 4.6, size: [0.5, 0.8], cover: 'dry' }, // prettier-ignore
  { name: 'here and there on the hill', points: read('318,-668 386,-668 384,-590 340,-480 320,-470'), kinds: { greenCedar: 4, ash: 1 }, apart: 9, size: [0.3, 0.75], kept: 0.42, cover: 'dry' }, // prettier-ignore
  // the south: over the works road, and the plantation on its far side
  { name: 'under the lower car park', points: read('310,-446 330,-462 344,-452 336,-420 318,-388 300,-366 314,-392 318,-420'), kinds: BROAD, apart: 4.8, size: [0.5, 0.95], cover: 'litter' }, // prettier-ignore
  { name: 'between the two roads', points: read('348,-446 358,-436 360,-404 344,-362 322,-350 306,-352 334,-392'), kinds: { blackPine: 3, ash: 3, redPlum: 0.5 }, apart: 5, size: [0.4, 0.85], cover: 'dry' }, // prettier-ignore
  { name: 'the plantation', points: read('364,-470 384,-500 400,-540 408,-520 414,-460 414,-330 372,-340 366,-372 382,-400 383,-424'), kinds: CEDARS, apart: 4.6, rows: 1.75, size: [0.42, 0.74], cover: 'dry' }, // prettier-ignore
  { name: 'by the market’s bank', points: read('206,-462 218,-458 212,-436 222,-412 224,-368 236,-352 240,-376 228,-420 236,-440 214,-452 203,-430'), kinds: { ash: 4, maple: 2, blackPine: 2 }, apart: 4.4, size: [0.55, 0.95], cover: 'green' }, // prettier-ignore
  { name: 'the orchard over the glasshouse', points: read('222,-452 258,-440 254,-402 262,-400 262,-384 236,-398 226,-420'), kinds: { ash: 3, maple: 3, redPlum: 1, blackPine: 1 }, apart: 4.7, rows: 0.9, size: [0.26, 0.5], kept: 0.85, cover: 'dry' }, // prettier-ignore
  { name: 'by the road to the odeon', points: read('283,-656 298,-656 297,-625 280,-626'), kinds: { greenCedar: 2, ash: 1, redPlum: 1 }, apart: 8, size: [0.5, 0.8], kept: 0.7, cover: 'green' }, // prettier-ignore
  { name: 'on its other side', points: read('306,-656 320,-660 318,-624 307,-624'), kinds: { greenCedar: 3, ash: 1 }, apart: 5, size: [0.6, 0.95], cover: 'green' }, // prettier-ignore
  // and between the houses, wherever none of these stand
  { name: 'the gardens', points: QUARTER, holes: GLADES, kinds: GARDEN, apart: 5.3, size: [0.46, 1.02], kept: 0.86 },
];

/** @param {number} x @param {number} z @returns {boolean} Whether what grows there is told here. */
export const isOfQuarter = (x, z) => PARTS.some(({ points }) => insidePolygon(points, x, z));

const SHRUBS = { kinds: { bush: 1 }, size: [0.5, 1.25] };
const UNDER = [
  ...PARTS.filter(({ cover }) => cover === 'litter' || cover === 'green').map(({ points }) => ({ ...SHRUBS, points, apart: 2.7, kept: 0.5 })), // prettier-ignore
  { ...SHRUBS, points: QUARTER, holes: [...GLADES, read(PINE_FLOOR.line)], apart: 3.2, kept: 0.42 },
  { ...SHRUBS, points: read('318,-668 386,-668 384,-590 340,-480 320,-470'), apart: 4.4, kept: 0.3, size: [0.3, 0.8] },
];

/**
 * Between the black rails and the houses of stone, half a storey below the street, a closed green screen has grown by itself: young trees whose crowns meet, no two as high, and shrubs
 * and ivy under them up to the rail (lojmans/56, 58, 63). Each line runs a little behind the rail, the houses on its right.
 */
export const SCREENS = [
  read('144,-558.2 198,-558'),
  read('211.7,-534.9 213.4,-542.4 213.2,-549.9 212.3,-554.8'),
  read('212.9,-556 212.9,-561.2 217.5,-562.6 228,-565'), // round the north corner of 45., where there is no rail (lojmans/58)
  read('206.5,-511.5 206.6,-521.4 207.9,-525.4'),
];
const SELF_SOWN = ['ash', 'maple', 'ash', 'locust', 'ash'],
  BELOW = ['ivyBank', 'thicket', 'lilac', 'underwood', 'thicket'];

// `every` metres one along the screens, `back` from the rail in turn, where nothing is built or paved within `clear` metres.
function alongScreens({ every, back, clear, kinds, size: [least, most] }, { isSoft, houses }, random) {
  const isFree = (x, z) => isSoft(x, z) && !houses.some(points => insidePolygon(points, x, z)),
    round = [[clear, 0], [-clear, 0], [0, clear], [0, -clear]]; // prettier-ignore
  return SCREENS.flatMap(line => placesAlong(line, every)).flatMap(({ x, z, yaw }, i) => {
    const off = back[i % back.length] + 0.5 * (random() - 0.5),
      way = 0.6 * every * (random() - 0.5),
      [px, pz] = [x + Math.cos(yaw) * off + Math.sin(yaw) * way, z - Math.sin(yaw) * off + Math.cos(yaw) * way],
      size = least + (most - least) * random();
    return round.every(([dx, dz]) => isFree(px + dx, pz + dz)) ? [{ kind: kinds[i % kinds.length], x: px, z: pz, size }] : [];
  });
}

const HEDGE = { side: 1, loose: 0.03, isHedge: true },
  OVERGROWN = { ...HEDGE, kinds: ['wildHedge'], every: 2.7, needs: 1.1 },
  WILD = { side: 1, loose: 0.38, needs: 1, kinds: ['lilac', 'thicket', 'lilac', 'underwood'] };
/** What stands behind the pavements of the quarter's streets: each row right of its line, which is the middle of the street or the kerb of the car park. */
export const BEHIND_KERBS = [
  // the old hedge before 24. and the houses after it, higher than a man and long uncut (lojmans/27, 28, 29)
  { line: '116.1,-746.2 121.7,-757 124.6,-768.8 122.4,-781', plants: [{ ...OVERGROWN, back: 5.3, size: [1.35, 1.75] }, { ...WILD, every: 2.4, back: 6.9, deep: 1, chance: 0.7, size: [0.9, 1.35] }] },
  // junipers down to the pavement on its other side (lojmans/30)
  { line: '122.4,-781 124.6,-768.8 123.6,-763.5', plants: [{ kinds: ['spreadingJuniper'], side: 1, every: 1.5, back: 5, deep: 2.2, apart: 1.7, loose: 0.35, needs: 0.9, size: [1.05, 1.5] }] },
  // the clipped one under the pines of the playground (lojmans/20, 22, 23)
  { line: '77,-703.6 75.7,-702.2 65,-693.7 61,-687.3', plants: [{ ...HEDGE, kinds: ['privet'], every: 1.9, back: 5.4, needs: 0.8, size: [1.1, 1.3] }] },
  // and on round the bend below 39. (lojmans/20)
  { line: '57.4,-688 55.4,-685 52.6,-682.4 48,-680.2 43,-678.8', plants: [{ ...HEDGE, kinds: ['privet'], every: 1.9, back: 1, needs: 0.8, size: [1.1, 1.3] }] },
  // over the northern edge of the side car park, and beside the laths at its southern one (lojmans/31, 32, 33)
  { line: '191,-801.6 156,-801.6', plants: [{ ...WILD, every: 1.75, back: 2, deep: 1.6, apart: 1.5, size: [1, 1.6] }] },
  { line: '163.5,-786.6 175,-786.6', plants: [{ ...OVERGROWN, back: 1.4, size: [1.2, 1.5] }] },
].map(({ line, plants }) => ({ line: read(line), width: 0, plants })); // prettier-ignore

/**
 * All that grows here.
 * @param {object} place `roads`, `houses` and `isSoft`, as `standWoodsAmong` takes them.
 * @returns {{ trees: object[], low: object[] }} Each plant has `kind, x, z, size`, the low ones a `turn` too.
 */
export function quarterPlants(place) {
  const { trees, shrubs } = standWoodsAmong({
    ...place,
    trees: PARTS.map(({ cover: _, ...row }) => row),
    shrubs: UNDER,
    boughs: BOUGHS,
    seed: 29,
  });
  // on the sand of the children's park no shrub grows, though the ground is as soft
  const isSand = ({ x, z }) => PLAYGROUND.floors.some(({ points }) => insidePolygon(points, x, z));
  const random = mulberry32(911),
    underGlass = SLOPE_BEDS.map(([x, z]) => ({ x, z, size: 0.4 + 0.5 * random() })),
    screen = [
      { every: 0.95, back: [0, 0.2], kinds: BELOW.slice(0, 2), clear: 0.3, size: [0.5, 0.85] },
      { every: 1.1, back: [1.3, 1.9], kinds: BELOW, clear: 0.4, size: [0.6, 1.15] },
    ].flatMap(row => alongScreens(row, place, random)),
    isFree = (x, z) => [[0, 0], [0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]].every(([dx, dz]) => place.isSoft(x + dx, z + dz)) && !place.houses.some(points => insidePolygon(points, x, z)), // prettier-ignore
    kerbs = plantWays({ ways: BEHIND_KERBS, isFree, clear: trees.map(({ x, z }) => ({ x, z, r: 0.45 })), seed: 53 }),
    isByKerb = ({ x, z }) => kerbs.some(one => Math.hypot(one.x - x, one.z - z) < 1.5),
    loose = [...shrubs.filter(shrub => !isSand(shrub) && !isByKerb(shrub)), ...underGlass].map(shrub => ({ ...shrub, kind: 'underwood' })),
    low = [...loose, ...screen];
  return {
    trees: [
      ...trees,
      ...alongScreens({ every: 1.5, back: [0.4, 1.4], kinds: SELF_SOWN, clear: 0.5, size: [0.3, 0.72] }, place, random),
      ...LOT_ISLANDS.flatMap(island => island.trees),
    ],
    low: [...low.map(({ kind, x, z, size }) => ({ x, z, size, kind, turn: random() * 6.28 })), ...kerbs],
  };
}
