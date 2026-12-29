/**
 * The ship kit: every vessel of a world built from a spec by the same hull, rig and fittings, near plank by plank or far as a
 * light hull of the same lines and colours. Plain geometry builders, so Web Workers and the page build the same arrays.
 *
 * ```js
 * const { shipParts } = createShipKit(),
 *   cog = oneOf('cog', mulberry32(4)); // her hull, deck and sail each a shade of their own
 * const near = shipParts(cog), // each stuff she is made of, as plain arrays
 *   far = shipParts(cog, { far: true });
 * ```
 *
 * @level whole
 * @need a ship or a boat, plank by plank from near and light from afar
 * @module
 */
import * as THREE from 'three';
import { sailTag } from '../cloth/cloth-tags.js';
import { indexParts } from '../meshes/index-parts.js';
import { GB } from '../builder/builder.js';
import { atOnce } from '../../runtime/frames/in-steps.js';
import { clothBuilder } from '../cloth/hung-cloth.js';
import { createHash } from '../../math/numbers/random.js';
import { TRS } from '../builder/primitives.js';
import { buildShipWork, shipKind } from './ship-kinds.js';
import { YARD_STOWED, lateenYardsApart } from './ship-lateen.js';
import { shipLines } from './ship-lines.js';
import { numbersOf } from './ship-recipe.js';
import { TimberBuilder } from './ship-timber.js';
import { HALF_TURN, NOWHERE } from './ship-vessel.js';

// ════════════════════════════════════════════════════════════════════════
//  A ship fills named builders: hull, deck and spar (timber), rig and iron (rope and ironwork), set and furl (her canvas spread
//  and stowed), glass (her lanterns' panes, lit at night; left out where none). Her frame: middle at the origin on the
//  waterline, bow to -z, starboard +x, metres.
// ════════════════════════════════════════════════════════════════════════
const _c = new THREE.Color(),
  _scale = new THREE.Matrix4();

// A hex colour a little lighter or darker, by the seeded random R.
function shade(hex, R, by = 0.08) {
  _c.setHex(hex).multiplyScalar(1 + (R() - 0.5) * 2 * by);
  return _c.getHex();
}

/**
 * One vessel of a kind: her hull, deck and sail each a shade of their own (three draws of R, in that order).
 *
 * @param {import('./ship-kinds.js').Ship} ship Which.
 * @param {() => number} R A seeded random in [0, 1).
 * @param {import('../../runtime/kinds/kinds.js').KindList} [list] The world's own list of kinds, where a page has more than one world.
 * @returns {import('./ship-kinds.js').Ship} A copy with those three shaded; one told by the name of her kind still is, and can be sent to a worker.
 */
const oneOf = (ship, R, list) => {
  const told = typeof ship === 'string' ? { kind: ship } : ship,
    row = shipKind(told, list),
    numbers = numbersOf(row),
    hull = shade(numbers.hull, R),
    deckTone = shade(numbers.deckTone, R),
    sail = numbers.sail && shade(numbers.sail, R, 0.05);
  return row.recipe ? { ...told, tones: { wood: hull, boards: deckTone, canvas: sail } } : { ...told, hull, deckTone, sail };
};

// The spec of a vessel that lies at rest: a lateen yard lowered along her, her square yards laid straight across.
const atRest = spec => ({ ...spec, lateenYard: YARD_STOWED, brace: spec.brace ?? (spec.rags ? undefined : 0) });

// What a builder holds, as the arrays its geometry is made of (as GB.build makes it), or null if nothing was put in it.
const partsOf = gb => (gb?.count ? gb.parts(!gb.wide) : null);

/**
 * Makes a ship kit: every ship of a world built of one chance, one flag and one glass.
 *
 * @param {object} [options]
 * @param {(x: number, y: number, salt: number) => number} [options.hash] - A seeded hash to [0, 1), as `createHash(seed)` makes:
 *   it shades every plank, cloth and coil.
 * @param {number | number[]} [options.flagColour] - The flag a ship flies, as hex or linear [r, g, b].
 * @param {number | number[]} [options.lanternColour] - Her lanterns' panes.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [options.kinds] - The world's own list of kinds, where a page has more than one world.
 * @returns {{ fillShip: Function, shipParts: Function, fleetShipParts: Function, shipInBuilders: Function, shipInBuildersWork: Function,
 *   lateenYardParts: Function, kinds: object | undefined }} The kit's builders (each documented below), each of which takes a ship by her name or her row
 *   (`Ship`, ship-kinds.js). `kinds` is the list it was given.
 */
export function createShipKit({ hash = createHash(), flagColour, lanternColour, kinds } = {}) {
  const rowOf = ship => shipKind(ship, kinds),
    numbers = ship => numbersOf(rowOf(ship));

  /**
   * Fills the parts with a ship, in her own frame: bow to -z, starboard +x.
   *
   * @param {object} parts - Geometry builders: hull, deck, spar, rig, iron, set, furl, and optionally setOther (her lateen sails
   *   set for a wind on her starboard side), glass and ridingLight (`{ glass, iron, rig? }`).
   * @param {import('./ship-kinds.js').Ship} ship - The vessel.
   * @param {object} [options]
   * @param {boolean} [options.far] - The light hull seen from afar.
   * @param {number} [options.berth] - The side she lies against a quay (+1 starboard, -1 port, 2 either), where fenders hang.
   * @param {boolean} [options.moving] - Her oars are left out, to be drawn apart and pull.
   * @param {boolean} [options.riding] - She lies moored, her riding light hung.
   * @param {{ name: string, height: number }} [options.splitMast] - The mast whose part over a break, so high over its deck, goes into `parts.split`.
   * @returns {object} The joints of her parts.
   */
  const fillShip = (parts, ship, options) => atOnce(fillShipWork(parts, ship, options));
  /** The same in steps (runtime/frames/in-steps.js). */
  function fillShipWork(parts, ship, { far = false, berth = 0, moving = false, riding = false, splitMast } = {}) {
    return buildShipWork(
      parts,
      rowOf(ship),
      {
        at: HALF_TURN,
        detail: far ? 2 : 0,
        hash,
        berth,
        moving,
        riding,
        flagColour,
        lanternColour,
        ...(splitMast && { [splitMast.name]: { breaks: splitMast.height } }),
      },
      kinds,
    );
  }

  /**
   * A ship of her own as arrays (`GB.parts`), for rendering/ships/ship-meshes.js to mesh.
   *
   * @param {import('./ship-kinds.js').Ship} ship - The vessel.
   * @param {object} [options]
   * @param {boolean} [options.far] - The light hull.
   * @param {boolean} [options.tacks] - Also her lateen sails set on the other side of the mast (`setOther`).
   * @param {boolean} [options.moving] - Her oars left out, to pull.
   * @param {boolean} [options.riding] - Her riding light hung, apart (`ride`).
   * @param {{index: number, height: number}} [options.splitMast] - Square mast index and break height in metres above its deck.
   * @returns {{ wood, rope, set, setOther, furl, glass, ride }} Each null where she has none; `ride` is `{ glass, iron }`.
   */
  function shipParts(ship, { far = false, tacks = false, moving = false, riding = false, splitMast } = {}) {
    const wood = new TimberBuilder(),
      rope = clothBuilder(),
      set = clothBuilder(),
      setOther = tacks ? clothBuilder() : null,
      furl = clothBuilder(),
      glass = new GB(),
      hanging = far ? null : [],
      broken = splitMast && numbers(ship).masts?.[splitMast.index],
      ride = riding ? { glass: new GB(), iron: clothBuilder() } : null, // the riding light: its pane, and its iron with its lanyard
      split =
        broken?.rig === 'square'
          ? {
              spar: new TimberBuilder(),
              rig: clothBuilder(),
              set: clothBuilder(),
              furl: clothBuilder(),
              stays: clothBuilder(),
            }
          : null;
    fillShip(
      { hull: wood, deck: wood, spar: wood, rig: rope, iron: rope, set, setOther, furl, glass, ridingLight: ride, hanging, split },
      ship,
      {
        far,
        moving,
        riding,
        splitMast: split && { name: broken.name ?? `mast${splitMast.index + 1}`, height: splitMast.height },
      },
    );
    const hangingParts = hanging?.length
      ? hanging
          .map(item => ({
            kind: item.kind,
            pivot: item.pivot,
            length: item.length,
            height: item.height,
            glass: partsOf(item.glass),
            iron: partsOf(item.iron),
            rig: partsOf(item.rig),
          }))
          .filter(item => item.glass || item.iron || item.rig)
      : null;
    return {
      wood: partsOf(wood),
      rope: partsOf(rope),
      set: partsOf(set),
      setOther: partsOf(setOther),
      furl: partsOf(furl),
      glass: partsOf(glass),
      hanging: hangingParts?.length ? hangingParts : null,
      ride: ride?.glass.count
        ? {
            glass: partsOf(ride.glass),
            iron: ride.iron.parts(!ride.iron.wide),
            pivot: ride.pivot ?? [0, 0, 0],
            length: ride.length ?? 0.9,
            height: ride.height ?? 2,
          }
        : null,
      ...(split && {
        mast: {
          pivot: split.pivot,
          wood: partsOf(split.spar),
          rope: partsOf(split.rig),
          set: partsOf(split.set),
          furl: partsOf(split.furl),
          stays: partsOf(split.stays),
        },
      }),
    };
  }

  /**
   * A vessel of a moored fleet, at a quay with fenders either side, her riding light hung and her sails furled, as indexed
   * arrays (`indexParts`) for instancing. With `underway` she instead carries sail, without fenders or riding light.
   *
   * @param {import('./ship-kinds.js').Ship} ship - The vessel.
   * @param {boolean} far - The light hull.
   * @returns {{ wood, rope, furl, set, glass }} Each null where she has none.
   */
  function fleetShipParts(ship, far) {
    const spec = rowOf(ship),
      wood = new TimberBuilder(),
      rope = clothBuilder(),
      canvas = clothBuilder(),
      sailing = spec.underway,
      spread = sailing && !spec.rags, // a ship in rags has no canvas but what hangs from her yards
      glass = new GB();
    fillShip(
      {
        hull: wood,
        deck: wood,
        spar: wood,
        rig: rope,
        iron: rope,
        set: spread ? canvas : NOWHERE,
        furl: spread ? NOWHERE : canvas,
        glass,
      },
      sailing ? spec : atRest(spec),
      {
        far,
        berth: sailing ? 0 : 2,
        riding: !sailing,
      },
    );
    const indexed = gb => (gb.count ? indexParts(gb.parts(!gb.wide)) : null);
    return {
      wood: indexed(wood),
      rope: indexed(rope),
      furl: spread ? null : indexed(canvas),
      set: spread ? indexed(canvas) : null,
      glass: indexed(glass),
    };
  }

  /**
   * A ship into a building kit's builders, placed by their shared frame matrix (as `createBuilderFrame` makes), scaled to `len`
   * metres, her bow to +z as a prop's front is. A kit's boat is at rest: furled, a lateen yard is lowered along her and her
   * riding light hung.
   *
   * @param {{ timber: object, trim: object, cloth: object, glass?: object }} builders - Timber, rope and iron, canvas, lit glass.
   * @param {THREE.Matrix4} frame - The matrix the builders place their parts by; restored before returning.
   * @param {() => number} R - A seeded random (three draws: oneOf).
   * @param {import('./ship-kinds.js').Ship} ship - The vessel.
   * @param {number} [len] - Her length, metres.
   * @param {object} [options]
   * @param {'set' | 'furled'} [options.sails] - Her canvas set or furled.
   * @param {number} [options.berth] - The side she lies against a quay (fillShip).
   */
  const shipInBuilders = (...ship) => atOnce(shipInBuildersWork(...ship));

  /**
   * The same in steps, for a page that must not be held while she is built: give it to a kit frame's `kitAtPaced`, which keeps her
   * place between two steps, for the frame is hers from the first to the last. It takes what shipInBuilders does.
   */
  function* shipInBuildersWork(builders, frame, random, ship, len = numbers(ship).len, { sails = 'furled', berth = 0 } = {}) {
    const saved = frame.clone(); // a ship is placed once as a block is built, not each frame
    frame.multiply(TRS(0, 0, 0, 1, 1, 1, Math.PI, 0, 0));
    const spec = rowOf(ship),
      k = len / numbersOf(spec).len;
    frame.multiply(_scale.makeScale(k, k, k));
    const { elements } = frame,
      turn = Math.atan2(-elements[8], elements[10]); // how far the frame turns her: her canvas is tagged by the ways of the mesh it joins
    yield* fillShipWork(
      {
        hull: builders.timber,
        deck: builders.timber,
        spar: builders.timber,
        rig: builders.trim,
        iron: builders.trim,
        set: sails === 'set' ? builders.cloth : NOWHERE,
        furl: sails === 'set' ? NOWHERE : builders.cloth,
        glass: builders.glass,
        sailTag: (give, way) => sailTag(give * k, way + turn),
      },
      oneOf(sails === 'set' ? spec : atRest(spec), random, kinds),
      { berth, riding: sails !== 'set' },
    );
    frame.copy(saved);
  }

  /**
   * The yards of a lateen boat apart from her hull, in both poses (`lateenYardsApart`, ship-lateen.js).
   *
   * @param {import('./ship-kinds.js').Ship} ship - The boat.
   * @param {boolean} [far] - The light shapes seen from afar.
   * @returns {{ hoisted: object, stowed: object }} Each `{ spar, rig, sail }`.
   */
  function lateenYardParts(ship, far = false) {
    const own = numbers(ship);
    return lateenYardsApart({ ...own, lines: shipLines(own), hash, far });
  }

  return { kinds, fillShip, shipParts, fleetShipParts, shipInBuilders, shipInBuildersWork, lateenYardParts };
}

export { oneOf };
