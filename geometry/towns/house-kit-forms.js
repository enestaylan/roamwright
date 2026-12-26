/**
 * The forms of a house kit's buildings: the gabled house, the hipped and corniced bodies, the flat-roofed house, the round and square
 * towers, the low round house, the domed building and the ruin. Worker-safe.
 *
 * @level whole
 * @module
 */

import { dim } from '../../math/numbers/color.js';
import { C, TRS } from '../builder/primitives.js';
import { facePut, ROUND_TOWER, TOWN_HOUSE_METRICS } from './house-kit-frame.js';
import { createCharredForms } from './house-kit-charred.js';
import { HOUSES, buildHouse, placeWords } from './house-kinds.js';

const ROUND_SHARE = 0.45; // without a spec `r`, a round house's radius is this share of its footprint's shorter side

// What a body's options (kitBody's) are called as words of `boxWall`.
const wallWords = ({ n, plain, ...options }) => ({
  ...placeWords({ ...options, loadingBay: options.bay }).all,
  storeys: n || undefined,
  plain,
});

/**
 * A round tower's drum.
 * @param {object} s - The house's spec.
 * @returns {{ r: number, h: number, n: number }} Its radius and height in metres, and its storeys.
 */
const roundTower = s => {
  const h = s.h + ROUND_TOWER.lift;
  return { r: s.w * ROUND_TOWER.radius, h, n: Math.max(ROUND_TOWER.leastStoreys, Math.round(h / ROUND_TOWER.storey)) };
};
/**
 * The house kit's built-in forms, bound to its parts. Each is called as form(kit, house, spec, bodyOptions), where `house`
 * holds the house's values (its random stream `R`, its style `st`, its colours) and `spec` is the house's spec.
 * @param {object} o
 * @param {object} o.U - The unit shapes.
 * @param {Function} o.kitPush - The kit frame's push.
 * @param {Function} o.kitPop - The kit frame's pop.
 * @param {object} o.palette - The house palette.
 * @param {object} o.openings - The kit's openings (`createHouseKitOpenings`).
 * @param {Function} o.siteOf - Where the parts of a house are built: `siteOf(kit, house, options)` (house-site.js).
 * @returns {object} The forms by name: `gable` (the default: a body under a pitched roof, its ridge across the front unless
 * `turn`; a style's `yardClutter` stacks logs and a barrel by it), `hip` (a pyramid roof and two chimneys), `body` (a corniced
 * body, its roof left to the caller), `flat` (a parapet, and a roof room with washing unless the style's roof is `bareRoof`),
 * `round` (a round stone tower), `roundhouse` (a low round house: its spec's `r`, else a share of `w` and `d`, is the drum's radius, and `cap` what it stands under, `cone` or `dome`), `tower` (a square tower with a corbelled parapet), `dome` (a domed building) and `ruin` (broken walls,
 * fallen beams and rubble: genHouse builds it for any spec whose `ruin` is under 1). A form whose walls are a kitBody says how
 * it lays it: its `bodyOf(spec, bodyOptions)` gives the body's `w`, `d`, `h` (metres) and kitBody options `o`, which the house
 * kit's far dressing reads (house-kit.js's farDress). A round tower's is read through its `drumOf(spec)`: the drum's radius,
 * height and storeys (the round tower above).
 */
export function createHouseKitForms({ U: shapes, kitPush, kitPop, palette, openings, siteOf }) {
  const { black: BLACK } = palette,
    { kitBarrel } = openings,
    { charredGable, charredHip, kitRuin } = createCharredForms({ U: shapes, kitPush, kitPop, black: BLACK });
  // One of the kit's houses that are recipes (house-kinds.js), its parts drawing from the house's one stream.
  const assembled = (kit, house, name, spec, words, parts) =>
    buildHouse(siteOf(kit, house, { running: true }), HOUSES[name].recipe, { seed: spec.seed, parts }, { words });
  function kitRound(kit, house, spec) {
    const { r: radius, h: high, n: storeys } = roundTower(spec),
      words = { ground: { wide: radius * 2, high, storeys }, all: { rise: spec.rise, wall: dim(spec.col, 0.86) } };
    assembled(kit, house, 'round', spec, words);
  }
  kitRound.drumOf = roundTower;
  // A square tower: a plain body, a corbelled parapet, a pyramid roof and its finial. A spec's `skip` leaves out that share of
  // its windows on every face (a tower of few openings rather than rows of them).
  function kitTower(kit, house, spec) {
    const { w: wide, d: deep, h: high, o: options } = towerBody(spec),
      words = { ground: { wide, deep, high }, all: { ...wallWords(options), rise: spec.rise } };
    assembled(kit, house, 'tower', spec, words, spec.charred && { roof: null });
    if (spec.charred) charredHip(kit, spec, high, wide, deep);
  }

  // A square tower's body: four fifths of its footprint, three metres taller than the spec, plain, with few side windows.
  function towerBody(s) {
    const o = { plain: true, sideSkip: 0.15, skip: s.skip, n: s.n, party: s.party, found: s.found };
    const { towerShare, towerLift } = TOWN_HOUSE_METRICS;
    return { w: s.w * towerShare, d: s.d * towerShare, h: s.h + towerLift, o };
  }
  kitTower.bodyOf = towerBody;

  // A domed building: a plain body, a drum with windows, the dome and its finial. A style with a `dome` (BUILT_DOME's keys) builds it as a
  // built dome instead (house-kit-dome.js). Either way the dome is round, as wide as the shorter side allows and centred on the roof.
  function kitDomed(kit, house, spec) {
    const { w: wide, d: deep, h: high, rc: roof, domeStone, domeUnfinished } = spec,
      all = { ...wallWords(domedBody(spec).o), roof, laidStone: !!domeStone, unfinished: domeUnfinished };
    assembled(kit, house, 'dome', spec, { ground: { wide, deep, high }, all });
  }

  // A domed building's body: the spec's footprint and height, plain.
  function domedBody(s) {
    return { w: s.w, d: s.d, h: s.h, o: { plain: true, party: s.party, found: s.found } };
  }
  kitDomed.bodyOf = domedBody;
  // The body of a house whose walls are the spec's footprint and height, laid with the spec's own body options.
  const specBody = (s, opts) => ({ w: s.w, d: s.d, h: s.h, o: opts });

  // A body with a cornice, and for form hip (`roofed`) a pyramid roof with two chimneys.
  function kitHipped(kit, house, spec, options, roofed) {
    const { w: wide, d: deep, h: high, rise } = spec,
      words = { ground: { wide, deep, high }, all: { ...wallWords(options), rise, stacks: wide * 0.28 } },
      { walls } = assembled(kit, house, 'hip', spec, words, roofed && !spec.charred ? null : { roof: null, chimneys: null });
    if (roofed && spec.charred) charredHip(kit, spec, high + 0.24, walls.eaves.wide, walls.eaves.deep);
  }

  // A flat-roofed house: a parapet round the roof and, unless its style's roof is bare (a ruin's), a room on the roof, washing on a line and pots.
  function kitFlatRoofed(kit, house, spec, options) {
    const { w: wide, d: deep, h: high, rc: roof, col2: room } = spec;
    assembled(kit, house, 'flat', spec, { ground: { wide, deep, high }, all: { ...wallWords(options), roof, room } });
  }

  // A gabled house; one of a style with a cluttered yard (`yardClutter`) with logs stacked by its side, a barrel at the door and a stovepipe.
  function kitGabled(kit, house, spec, opts) {
    const { R: rand, st: style } = house;
    const { w: width, d: depth, h: height, rise, turn, chim } = spec,
      words = {
        ground: { wide: width, deep: depth, high: height },
        all: { ...wallWords(opts), rise, turn, chimney: chim && (spec.chimAt ?? true) },
      },
      { walls } = assembled(kit, house, 'gable', spec, words, spec.charred && { roof: null });
    if (spec.charred) return charredGable(kit, spec, height, walls.eaves.wide, walls.eaves.deep, kit[walls.eaves.ends]);
    if (style.yardClutter) {
      const put = facePut(2, width / 2, depth / 2);
      if (rand() < 0.6)
        for (let q = 0; q < 9; q++)
          put(
            kit.wood,
            shapes.cyl6,
            C(0x6a5540, 0.2, rand),
            -depth * 0.2 + (q % 3) * 0.3,
            0.02 + ((q / 3) | 0) * 0.26,
            0.5,
            0.28,
            0.9,
            0.28,
            0,
            Math.PI / 2,
          );
      if (rand() < 0.6) kitBarrel(kit, facePut(0, width / 2, depth / 2), width * 0.3, 0.5, 0.9, rand);
      if (!spec.chim) kit.cloth.add(shapes.cyl6, [0.03, 0.03, 0.03], TRS(width * 0.2, height, depth * 0.15, 0.16, spec.rise + 0.7, 0.16));
    }
  }

  // A low round house of one or two storeys under a cone or a dome.
  function kitRoundHouse(kit, house, spec) {
    const wide = (spec.r ?? Math.min(spec.w, spec.d) * ROUND_SHARE) * 2,
      storeys = Math.max(1, Math.round(spec.h / TOWN_HOUSE_METRICS.storey)),
      all = { found: spec.found || 0, rise: spec.rise, laidStone: !!spec.domeStone, unfinished: spec.domeUnfinished };
    assembled(kit, house, spec.cap === 'dome' ? 'roundDome' : 'roundCone', spec, { ground: { wide, high: spec.h, storeys }, all });
  }

  const kitHip = (kit, house, s, opts) => kitHipped(kit, house, s, opts, true),
    kitCorniced = (kit, house, s, opts) => kitHipped(kit, house, s, opts, false);
  for (const form of [kitGabled, kitHip, kitCorniced, kitFlatRoofed]) form.bodyOf = specBody;
  return {
    gable: kitGabled,
    hip: kitHip,
    body: kitCorniced,
    flat: kitFlatRoofed,
    round: kitRound,
    roundhouse: kitRoundHouse,
    tower: kitTower,
    dome: kitDomed,
    ruin: kitRuin,
  };
}
