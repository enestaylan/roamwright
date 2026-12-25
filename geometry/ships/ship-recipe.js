/**
 * The recipe of parts behind a row of a ship's numbers, and the numbers behind a recipe. A ship is built from parts, as a cart is; but most ships are the
 * same parts in other measures, and a row of numbers (`SHIP_PRESETS`) can be sent to a worker, which a recipe cannot. What floats, moors, rows and mans a
 * ship asks for her numbers: they are read from a recipe here, so that it need tell nothing twice. Worker-safe.
 *
 * ```js
 * import { SHIP_PRESETS } from 'roamwright/geometry/ships/ship-presets.js';
 * import { numbersOf, shipRecipe } from 'roamwright/geometry/ships/ship-recipe.js';
 *
 * const cog = shipRecipe(SHIP_PRESETS.cog);
 * numbersOf({ recipe: { ...cog, hull: { ...cog.hull, wide: 5 } } }).beam; // 2.5, half her breadth
 * ```
 *
 * @level whole
 * @need to change one part of a ship there is, or to know a ship of parts by her measures
 * @module
 */
import { mastTop, bowsprit, fifeRail, mast, shrouds, stays, yard } from './ship-rig.js';
import { boatInside, bulwarks, castle, deck } from './ship-decks.js';
import { bitts, ladder, pinRails, pumps } from './ship-deck-gear.js';
import { anchors, capstan, deckhouse, hatchway, oarNumbers, oars, steeringOars, tiller, windlass } from './ship-fittings.js';
import { hull, hullNumbers, rudder } from './ship-hull.js';
import { lateenMast, lateenYard } from './ship-lateen.js';
import { casks, coils, fenders, flag, nets, ridingLight, sternLantern } from './ship-stores.js';

const WORKING = 6; // half the length, metres, from which a ship has pumps, ladders and pin rails

const said = row => Object.fromEntries(Object.entries(row).filter(([, value]) => value !== undefined && value !== null)),
  ahead = place => place && [-place[0], place[1]];

/**
 * The recipe of a ship from the row of her numbers. Her masts are counted from the bow: `mast1`, with `yards1`, `top1`, `shrouds1`, `fifeRail1` and `stays1`.
 *
 * ```js
 * const cog = shipRecipe(SHIP_PRESETS.cog);
 * defineKind('ship', 'broadCog', { recipe: { ...cog, hull: { ...cog.hull, wide: 5 }, flag: { part: flag, on: 'mast1.head' } } });
 * ```
 *
 * @param {object} numbers A row like those of `SHIP_PRESETS`: her measures, her `masts` and `hatch`, `open` for a boat with no deck, and in `gear` the names
 *   of what she carries.
 * @returns {Object<string, object>} The recipe, as `assemble` (geometry/builder/assemble.js) takes it.
 */
export function shipRecipe(numbers) {
  const { gear = [], masts = [], open, hatch } = numbers,
    has = name => gear.includes(name),
    row = (name, part, on, own) => ({ [name]: said({ part, on, ...own }) }),
    when = (asked, name, part, on, own) => (asked ? row(name, part, on, own) : {}),
    working = !open && !numbers.rags && numbers.L > WORKING,
    square = masts.map((each, i) => ({ ...each, i: i + 1 })).filter(({ rig }) => rig === 'square'),
    main = square.find(({ nest }) => nest) ?? square[1],
    flown = masts.findIndex(({ nest }) => nest);
  return {
    ...hullRow(numbers),
    ...when(!has('steering'), 'rudder', rudder, 'hull.stern'),
    ...(open
      ? row('inside', boatInside, 'hull.deck', { thwarts: (numbers.thwarts ?? []).map(share => -share * numbers.L) })
      : {
          ...row('deck', deck, 'hull.deck', { hatch: hatch && [-hatch[0], hatch[1] * 2, hatch[2] * 2, !!hatch[3]] }),
          ...when(numbers.fore?.[1], 'forecastle', castle, 'hull.fore', { doors: doorsOf(numbers.fore) }),
          ...when(numbers.aft?.[1], 'aftercastle', castle, 'hull.aft', { doors: doorsOf(numbers.aft) }),
          ...row('bulwarks', bulwarks, 'hull.rail'),
        }),
    ...Object.assign({}, ...masts.map(mastRows)),
    ...Object.assign(
      {},
      ...square.map(({ i }) =>
        row(`stays${i}`, stays, `mast${i}.head`, {
          joins: i > 1 ? `mast${i - 1}.foot` : undefined,
          forestay: has('bowsprit') ? false : undefined,
        }),
      ),
    ),
    ...when(has('bowsprit') && masts.length, 'bowsprit', bowsprit, 'hull.stem', { joins: 'mast1.head' }),
    ...when(hatch && !open, 'hatch', hatchway, 'deck.hatch'),
    ...when(numbers.cabin, 'deckhouse', deckhouse, 'hull.deck', {
      along: numbers.cabin && ahead(numbers.cabin).with(1, -numbers.cabin[1]),
      high: numbers.cabin?.[2],
    }),
    ...when(has('capstan'), 'capstan', capstan, 'hull.deck'),
    ...when(has('windlass'), 'windlass', windlass, 'hull.deck'),
    ...when(has('tiller'), 'tiller', tiller, 'hull.stern', { binnacle: has('binnacle') }),
    ...when(has('steering'), 'steeringOars', steeringOars, 'hull.stern'),
    ...when(has('anchors'), 'anchors', anchors, 'hull.stem'),
    ...when(has('fenders'), 'fenders', fenders, 'hull.rail'),
    ...when(has('oars'), 'laidOars', oars, 'hull.sides', { ...oarsOf(numbers), laid: true }),
    ...when(has('sweeps'), 'oars', oars, 'hull.sides', oarsOf(numbers)),
    ...when(has('nets'), 'nets', nets, 'hull.deck'),
    ...when(has('casks'), 'casks', casks, 'hull.deck', {
      ahead: numbers.fore || !hatch ? undefined : -(hatch[0] - hatch[2] - 0.6),
      clear: numbers.fore && !numbers.fore[2] && numbers.L > WORKING ? 0.95 : 0, // clear of the ladder to port
    }),
    ...when(has('coils'), 'coils', coils, 'hull.deck'),
    ...when(has('colours') && masts.length, 'flag', flag, `mast${Math.max(0, flown) + 1}.head`),
    ...(working && {
      ...Object.assign({}, ...square.map(({ i }) => row(`pinRails${i}`, pinRails, `mast${i}.foot`))),
      // one ladder to each castle, as was the custom: to port up to the forecastle, to starboard up to the quarterdeck
      ...when(climbed(numbers.fore), 'foreLadder', ladder, 'hull.fore', { side: -1 }),
      ...when(climbed(numbers.aft), 'afterLadder', ladder, 'hull.aft', { side: 1 }),
      ...when(main, 'pumps', pumps, `mast${main?.i}.foot`),
      ...when(has('anchors') && !has('windlass'), 'bitts', bitts, 'hull.stem'),
    }),
    ...when(has('lanterns') && !open, 'sternLantern', sternLantern, 'hull.stern'),
    ...when(has('lanterns') && masts.length, 'ridingLight', ridingLight, 'mast1.foot'),
  };
}

const doorsOf = raised => raised?.[2]?.map(([aside, halfWide, ...rest]) => [aside, halfWide * 2, ...rest]),
  climbed = raised => raised && !raised[2] && raised[1] > 0.6,
  oarsOf = ({ oars: told }) => (told ? { banks: told.banks, count: told.n, ahead: -told.z, gap: told.gap, reach: told.reach } : {});

function hullRow(numbers) {
  const { outrigger, oars: rowed } = numbers;
  return {
    hull: said({
      part: hull,
      long: numbers.L * 2,
      wide: numbers.beam * 2,
      draught: numbers.draught,
      waist: numbers.waist,
      rail: numbers.rail ?? 1.05,
      open: numbers.open,
      sheer: numbers.sheer ?? [0, 0],
      rake: numbers.rake ?? [0, 0],
      overhang: numbers.overhang,
      tumble: numbers.tumble,
      tuck: numbers.tuck,
      stern: numbers.stern,
      fore: ahead(numbers.fore),
      aft: ahead(numbers.aft),
      drift: ahead(numbers.drift),
      planks: numbers.build,
      strakes: numbers.strakes,
      wales: numbers.wales,
      skids: numbers.skids?.map(z => -z),
      paint: numbers.paint,
      weather: numbers.weather,
      windows: numbers.windows,
      gallery: numbers.gallery,
      prow: numbers.prow,
      sternpost: numbers.sternpost,
      head: numbers.head,
      beak: numbers.beak,
      outrigger: outrigger && rowed && { reach: outrigger[0], high: outrigger[1], count: rowed.n, ahead: -rowed.z, gap: rowed.gap },
      weight: numbers.weight,
      wood: numbers.hull,
      boards: numbers.deckTone,
      spars: numbers.spar,
      canvas: numbers.sail,
      trim: numbers.trim,
    }),
  };
}

// One mast with all that hangs on it but its stays, which run to the next.
function mastRows(told, index) {
  const i = index + 1,
    on = joint => `mast${i}.${joint}`,
    shared = said({ sail: told.sail });
  if (told.rig === 'lateen')
    return {
      [`mast${i}`]: { part: lateenMast, on: 'hull.deck', ahead: -told.z, high: told.height, slung: told.yard },
      [`yard${i}`]: { part: lateenYard, on: on('yard'), ...shared },
      [`shrouds${i}`]: { part: shrouds, on: on('head') },
    };
  return {
    [`mast${i}`]: {
      part: mast,
      on: 'hull.deck',
      ahead: -told.z,
      high: told.height,
      yards: told.yards.map(([up, half, drop]) => [up, half * 2, drop]),
    },
    ...(told.yards.length && { [`yards${i}`]: { part: yard, on: on('yards'), ...shared } }),
    [`top${i}`]: { part: mastTop, on: on('head'), nest: !!told.nest },
    [`shrouds${i}`]: { part: shrouds, on: on('head') },
    [`fifeRail${i}`]: { part: fifeRail, on: on('foot') },
  };
}

const usual = ({ takes }, row) => ({ ...Object.fromEntries(Object.entries(takes).map(([word, [first]]) => [word, first])), ...row }),
  READ = new WeakMap();

/**
 * The numbers of a ship, as `SHIP_PRESETS` has them, whichever way she is told: her row itself where it holds them, or read from the hull, masts,
 * yards, hatch and oars of her recipe. The numbers of one row are worked out once.
 *
 * @param {object} row A ship's row: numbers, or `{ recipe }`.
 * @returns {object} Her numbers. `len` is her length.
 */
export function numbersOf(row) {
  if (!row.recipe) return row;
  if (!READ.has(row)) READ.set(row, readNumbers(row));
  return READ.get(row);
}

function readNumbers({ recipe, tones, ...more }) {
  const rows = Object.entries(recipe),
    all = part => rows.filter(([, row]) => row.part === part).map(([name, row]) => ({ name, ...usual(part, row) })),
    [body] = all(hull),
    [laid] = all(deck),
    [rowed] = all(oars),
    // what hangs on a mast by its name, for the colour of its sail and the nest on its top
    hung = (name, word) => rows.find(([, row]) => row.on?.split('.')[0] === name && row[word])?.[1][word];
  if (!body) throw new Error('A ship is built on a hull: give one of the parts of its recipe as `hull` (geometry/ships/ship-hull.js)');
  const steps = own =>
      said({ name: own.name, z: -own.ahead, height: own.high, sail: hung(own.name, 'sail'), nest: hung(own.name, 'nest') }),
    masts = [
      ...all(mast).map(own => ({ ...steps(own), rig: 'square', yards: own.yards.map(([up, wide, drop]) => [up, wide / 2, drop]) })),
      ...all(lateenMast).map(own => ({ ...steps(own), rig: 'lateen', yard: own.slung ?? [own.high * 1.47, 0.95, 0.8] })),
    ].sort((a, b) => a.z - b.z);
  return {
    ...hullNumbers({ ...body, ...tones }),
    len: body.long,
    masts,
    ...(laid?.hatch && { hatch: [-laid.hatch[0], laid.hatch[1] / 2, laid.hatch[2] / 2, laid.hatch[3]] }),
    ...(rowed && { oars: oarNumbers(rowed) }),
    ...more,
  };
}
