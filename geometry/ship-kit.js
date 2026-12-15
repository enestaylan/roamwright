/**
 * The ship kit: every vessel of a world built from a spec by the same hull, rig and fittings, near plank by plank or far as a
 * light hull of the same lines and colours. Plain geometry builders, so Web Workers and the page build the same arrays.
 * @module
 */
import * as THREE from 'three';
import { indexParts } from './index-parts.js';
import { GB } from './builder.js';
import { createHash } from '../math/random.js';
import { TRS, createUnitShapes } from './primitives.js';
import { createShipFittings } from './ship-fittings.js';
import { createShipHull } from './ship-hull.js';
import { shipLines } from './ship-lines.js';
import { createShipOars } from './ship-oars.js';
import { createShipRig, YARD_STOWED } from './ship-rig.js';

// ════════════════════════════════════════════════════════════════════════
//  A ship fills named builders: hull, deck and spar (timber), rig and iron (rope and ironwork), set and furl (her canvas spread
//  and stowed), glass (her lanterns' panes, lit at night; left out where none). Her frame: middle at the origin on the
//  waterline, bow to -z, starboard +x, metres.
// ════════════════════════════════════════════════════════════════════════
const _c = new THREE.Color(),
  _scale = new THREE.Matrix4();

/**
 * A builder that takes nothing: what a ship would draw into it is left out (her canvas the other way, say).
 * @type {{ add: () => object, box: () => object, raw: () => void }}
 */
const NOWHERE = {
  add() {
    return NOWHERE;
  },
  box() {
    return NOWHERE;
  },
  raw() {},
};

// A hex colour a little lighter or darker, by the seeded random R.
function shade(hex, R, by = 0.08) {
  _c.setHex(hex).multiplyScalar(1 + (R() - 0.5) * 2 * by);
  return _c.getHex();
}

/**
 * The spec as one vessel of her kind: her hull, deck and sail each a shade of their own (three draws of R, in that order).
 *
 * @param {object} spec - The vessel's spec.
 * @param {() => number} R - A seeded random in [0, 1).
 * @returns {object} A copy of the spec with `hull`, `deckTone` and `sail` shaded.
 */
const oneOf = (spec, R) => ({
  ...spec,
  hull: shade(spec.hull, R),
  deckTone: shade(spec.deckTone, R),
  sail: spec.sail && shade(spec.sail, R, 0.05),
});

// What a builder holds, as the arrays its geometry is made of (as GB.build makes it), or null if nothing was put in it.
const partsOf = gb => (gb?.count ? gb.parts(!gb.wide) : null);

/**
 * Makes a ship kit. A spec holds a vessel's lines (see `shipLines`), and:
 * `len` her length (metres, for scaling), `hull`, `deckTone` and `sail` (hex colours; `sail` null for none), `masts`
 * (`{ z, height, rig: 'square' | 'lateen', yards?, nest?, yard?: [length, sling share, angle], sail? }`, `sail` a mast's own
 * sail colour over the vessel's), `gear` (any of 'capstan',
 * 'windlass', 'tiller', 'binnacle', 'steering', 'anchors', 'fenders', 'oars', 'sweeps', 'nets', 'colours', 'lanterns',
 * 'bowsprit', 'casks', 'coils'), `oars` (see `oarPorts`), `hatch`, `cabin`, `open` (an open boat), `rags` (sails rotted on
 * their yards), `lateenYard` ('hoisted', 'stowed' or 'apart').
 *
 * @param {object} [options]
 * @param {(x: number, y: number, salt: number) => number} [options.hash] - A seeded hash to [0, 1), as `createHash(seed)` makes:
 *   it shades every plank, cloth and coil.
 * @param {ReturnType<typeof createUnitShapes>} [options.shapes] - Unit shapes, as `createUnitShapes` makes.
 * @param {number[]} [options.flagColour] - Linear [r, g, b] of the flag a ship with `colours` flies.
 * @param {number[]} [options.lanternColour] - Linear [r, g, b] of her lanterns' panes.
 * @returns {{ fillShip: Function, shipParts: Function, fleetShipParts: Function, shipInBuilders: Function,
 *   lateenYardParts: Function, loomInto: Function, shaftInto: Function }} The kit's builders (each documented below).
 */
export function createShipKit({ hash = createHash(), shapes = createUnitShapes(), flagColour, lanternColour } = {}) {
  const { buildHull } = createShipHull({ hash, shapes }),
    { buildRig, lateenYardParts } = createShipRig({ hash, shapes }),
    { buildFittings, lanterns } = createShipFittings({ hash, shapes, flagColour, lanternColour }),
    { loomInto, shaftInto } = createShipOars({ shapes });

  /**
   * Fills the parts with a ship of the spec.
   *
   * @param {object} parts - Geometry builders: hull, deck, spar, rig, iron, set, furl, and optionally setOther (her lateen sails
   *   set for a wind on her starboard side), glass and ridingLight (`{ glass, iron, rig? }`).
   * @param {object} spec - The vessel.
   * @param {object} [options]
   * @param {boolean} [options.far] - The light hull seen from afar.
   * @param {number} [options.berth] - The side she lies against a quay (+1 starboard, -1 port, 2 either), where fenders hang.
   * @param {boolean} [options.moving] - Her oars are left out, to be drawn apart and pull.
   * @param {boolean} [options.riding] - She lies moored, her riding light hung.
   * @returns {object} Her lines (shipLines).
   */
  function fillShip(parts, spec, { far = false, berth = 0, moving = false, riding = false } = {}) {
    const lines = shipLines(spec),
      s = far ? { ...spec, far: true } : spec;
    buildHull(parts, s, lines);
    buildRig(parts, s, lines, far, parts.split);
    if (!far) buildFittings(parts, s, lines, berth, moving);
    lanterns(parts, s, lines, riding, far);
    return lines;
  }

  /**
   * A ship of her own as arrays (`GB.parts`), for rendering/ship-meshes.js to mesh.
   *
   * @param {object} spec - The vessel.
   * @param {object} [options]
   * @param {boolean} [options.far] - The light hull.
   * @param {boolean} [options.tacks] - Also her lateen sails set on the other side of the mast (`setOther`).
   * @param {boolean} [options.moving] - Her oars left out, to pull.
   * @param {boolean} [options.riding] - Her riding light hung, apart (`ride`).
   * @param {{index: number, height: number}} [options.splitMast] - Square mast index and break height in metres above its deck.
   * @returns {{ wood, rope, set, setOther, furl, glass, ride }} Each null where she has none; `ride` is `{ glass, iron }`.
   */
  function shipParts(spec, { far = false, tacks = false, moving = false, riding = false, splitMast } = {}) {
    const wood = new GB(),
      rope = new GB(),
      set = new GB(),
      setOther = tacks ? new GB() : null,
      furl = new GB(),
      glass = new GB(),
      ride = riding ? { glass: new GB(), iron: new GB() } : null, // the riding light: its pane, and its iron with its lanyard
      split =
        splitMast && spec.masts?.[splitMast.index]?.rig === 'square'
          ? { ...splitMast, spar: new GB(), rig: new GB(), set: new GB(), furl: new GB(), stays: new GB() }
          : null;
    fillShip({ hull: wood, deck: wood, spar: wood, rig: rope, iron: rope, set, setOther, furl, glass, ridingLight: ride, split }, spec, {
      far,
      moving,
      riding,
    });
    return {
      wood: partsOf(wood),
      rope: partsOf(rope),
      set: partsOf(set),
      setOther: partsOf(setOther),
      furl: partsOf(furl),
      glass: partsOf(glass),
      ride: ride?.glass.count ? { glass: partsOf(ride.glass), iron: ride.iron.parts(!ride.iron.wide) } : null,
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
   * arrays (`indexParts`) for instancing. She is at rest, so a lateen yard is lowered along her.
   *
   * @param {object} spec - The vessel.
   * @param {boolean} far - The light hull.
   * @returns {{ wood, rope, furl, glass }} Each null where she has none.
   */
  function fleetShipParts(spec, far) {
    const wood = new GB(),
      rope = new GB(),
      furl = new GB(),
      glass = new GB();
    fillShip(
      { hull: wood, deck: wood, spar: wood, rig: rope, iron: rope, set: new GB(), furl, glass },
      { ...spec, lateenYard: YARD_STOWED },
      {
        far,
        berth: 2,
        riding: true,
      },
    );
    const indexed = gb => (gb.count ? indexParts(gb.parts(!gb.wide)) : null);
    return { wood: indexed(wood), rope: indexed(rope), furl: indexed(furl), glass: indexed(glass) };
  }

  /**
   * A ship into a building kit's builders, placed by their shared frame matrix (as `createBuilderFrame` makes), scaled to `len`
   * metres, her bow to +z as a prop's front is. A kit's boat is at rest: furled, a lateen yard is lowered along her and her
   * riding light hung.
   *
   * @param {{ wood: object, trim: object, cloth: object, glass?: object }} builders - Timber, rope and iron, canvas, lit glass.
   * @param {THREE.Matrix4} frame - The matrix the builders place their parts by; restored before returning.
   * @param {() => number} R - A seeded random (three draws: oneOf).
   * @param {object} spec - The vessel.
   * @param {number} [len] - Her length, metres.
   * @param {object} [options]
   * @param {'set' | 'furled'} [options.sails] - Her canvas set or furled.
   * @param {number} [options.berth] - The side she lies against a quay (fillShip).
   */
  function shipInBuilders(builders, frame, R, spec, len = spec.len, { sails = 'furled', berth = 0 } = {}) {
    const saved = frame.clone(); // a ship is placed once as a block is built, not each frame
    frame.multiply(TRS(0, 0, 0, 1, 1, 1, Math.PI, 0, 0));
    const k = len / spec.len;
    frame.multiply(_scale.makeScale(k, k, k));
    fillShip(
      {
        hull: builders.wood,
        deck: builders.wood,
        spar: builders.wood,
        rig: builders.trim,
        iron: builders.trim,
        set: sails === 'set' ? builders.cloth : NOWHERE,
        furl: sails === 'set' ? NOWHERE : builders.cloth,
        glass: builders.glass,
      },
      oneOf(sails === 'set' ? spec : { ...spec, lateenYard: YARD_STOWED }, R),
      { berth, riding: sails !== 'set' },
    );
    frame.copy(saved);
  }

  return { fillShip, shipParts, fleetShipParts, shipInBuilders, lateenYardParts, loomInto, shaftInto };
}

export { NOWHERE, oneOf };
