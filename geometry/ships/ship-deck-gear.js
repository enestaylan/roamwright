/**
 * The working gear of a decked ship, each a part: pin rails inside her bulwarks where her ropes come down, their spare line hung in coils; a ladder up to a
 * raised deck; the pumps by her mainmast and the bitts at her bow. All of it stands at her sides and about her masts: the middle of her deck is left clear to
 * walk and work on.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { bitts, ladder } from 'roamwright/geometry/ships/ship-deck-gear.js';
 * import { hull } from 'roamwright/geometry/ships/ship-hull.js';
 *
 * const quay = new GeometryBuilder();
 * const { aft, stem } = hull(quay, { long: 26, wide: 7, aft: [-7, 1.6] });
 * ladder(quay, { at: aft.at, fits: aft });
 * bitts(quay, { at: stem.at, fits: stem });
 * ```
 *
 * @level part
 * @need a deck that sailors can work: pin rails, ladders, pumps, bitts
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { lerp } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { IRON } from './ship-hull.js';
import { mastUnder } from './ship-rig.js';
import { coilHung, sweepRound } from './ship-ropes.js';
import { HEMP, sparOf } from './ship-sails.js';
import { sweepTimber } from './ship-timber.js';
import { aboard, shipUnder } from './ship-vessel.js';

const PIN_GAP = 0.3, // metres between the belaying pins of a rail
  RAIL_UNDER = 0.22, // how far a pin rail lies under the cap rail
  RUNG_GAP = 0.27, // metres between a ladder's rungs
  LADDER_LEAN = 0.42; // how far a ladder's foot stands out, as a share of its height

/** The rails of belaying pins inside her bulwarks, one a side abreast the `foot` of a mast, most pins with a coil hung on them. */
export const pinRails = definePart('pinRails', { wood: [null] }, (into, own) => {
  const { mast, vessel } = mastUnder(own, 'pin rails stand abreast the "foot" of a mast');
  if (vessel.far) return {};
  aboard(into, vessel, parts => {
    for (const side of [-1, 1]) pinRailInto(parts, vessel, mast, side, C(own.wood ?? vessel.hull));
  });
  return {};
});

/** A ladder up to a castle that has no gangway of its own, on the `fore` or `aft` of a hull, close in by her `side`: 1 starboard, -1 port. */
export const ladder = definePart('ladder', { side: [1, -1, 1], wood: [null] }, (into, own) => {
  const vessel = shipUnder(own, 'a ladder stands on the "fore" or the "aft" of a hull');
  if (!vessel.far && own.fits.edge !== undefined)
    aboard(into, vessel, parts => ladderInto(parts, vessel.lines, own.fits.edge, own.side, C(own.wood ?? vessel.hull)));
  return {};
});

/** A pair of pumps, one on either side of the `foot` of the mainmast. */
export const pumps = definePart('pumps', { wood: [null] }, (into, own) => {
  const { mast, vessel } = mastUnder(own, 'pumps stand by the "foot" of a mast');
  if (!vessel.far) aboard(into, vessel, parts => pumpsInto(parts, vessel.lines, mast, C(own.wood ?? vessel.hull)));
  return {};
});

/** The bitts abaft her `stem`, two stout posts with the anchor's cable round them. */
export const bitts = definePart('bitts', { wood: [null] }, (into, own) => {
  const vessel = shipUnder(own, 'bitts stand abaft the "stem" of a hull');
  if (!vessel.far) aboard(into, vessel, parts => bittsInto(parts, vessel.lines, C(own.wood ?? vessel.hull)));
  return {};
});

// A rail of belaying pins inside the bulwark abreast a mast, most of its pins with a coil hung on them.
function pinRailInto(parts, { lines, hash, spar }, mast, side, oak) {
  const from = mast.z - 0.7,
    to = mast.z + Math.max(1.6, mast.height * 0.1),
    count = Math.round((to - from) / PIN_GAP),
    place = share => {
      const z = lerp(from, to, share),
        y = lines.top(z) - RAIL_UNDER;
      return [side * (lines.inner(z, y) - 0.1), y, z];
    },
    ends = [lines.deck(from), lines.deck(to)];
  if (ends[0] !== ends[1] || Math.max(-from, to) > lines.L * 0.9) return; // no room for it along one deck
  sweepTimber(
    parts.deck,
    [0, 0.25, 0.5, 0.75, 1].map(share => place(share)),
    { breadth: 0.16, depth: 0.07, colour: dim(oak, 0.8) },
  );
  for (let k = 0; k < count; k++) {
    const [x, y, z] = place((k + 0.5) / count);
    sweepRound(
      parts.deck,
      [-0.16, 0.05, 0.19].map(up => [x, y + up, z]),
      (_, i) => (i ? 0.021 : 0.013),
      dim(sparOf({ spar }), 1.1),
      { sides: 5 },
    );
    if (hash(k, Math.round(mast.z * 7) + side, 241) < 0.7)
      coilHung(
        parts.rig,
        [x - side * 0.05, y + 0.1, z],
        0.4 + 0.2 * hash(k, side + 3, 242),
        dim(HEMP, 0.85 + 0.3 * hash(k, side, 243)),
        [0, 0, 1],
      );
  }
}

// A ladder from one deck up to the next, close in by the side, where no gangway goes through the bulkhead.
function ladderInto(parts, lines, edge, side, oak) {
  const [low, high] = [lines.deck(edge - 0.01), lines.deck(edge + 0.01)].sort((a, b) => a - b),
    rise = high - low,
    out = edge < 0 ? 1 : -1,
    x = side * (Math.min(lines.inner(edge, low + 0.2), lines.inner(edge, high)) - 0.55),
    at = share => [low + rise * share, edge + out * (0.1 + rise * LADDER_LEAN * (1 - share))];
  for (const post of [-0.24, 0.24]) {
    const [[y0, z0], [y1, z1]] = [at(0), at(1.06)];
    sweepTimber(
      parts.deck,
      [
        [x + post, y0, z0],
        [x + post, y1, z1],
      ],
      { breadth: 0.05, depth: 0.13, colour: dim(oak, 0.85) },
    );
  }
  const rungs = Math.max(2, Math.round(rise / RUNG_GAP));
  for (let k = 1; k < rungs; k++) {
    const [y, z] = at(k / rungs);
    parts.deck.box(x, y - 0.02, z, 0.44, 0.04, 0.16, dim(oak, 1.12));
  }
}

// A pair of pumps, one on either side of the mainmast: bored elm trunks bound with iron, each with its spout and its brake. They stand
// within the posts of the fife rail (ship-rig.js), so that they take no room from those who work and walk the deck.
function pumpsInto(parts, lines, mast, oak) {
  const z = mast.z - 0.12,
    y = lines.deck(z);
  if (lines.deck(mast.z) !== y) return;
  for (const side of [-1, 1]) {
    const x = side * 0.54,
      ring = up => [x, y + up, z];
    sweepRound(parts.deck, [ring(0), ring(0.86)], 0.12, dim(oak, 0.75), { sides: 8 });
    for (const up of [0.3, 0.78]) sweepRound(parts.iron, [ring(up - 0.025), ring(up + 0.025)], 0.127, IRON, { sides: 8, closed: 9 });
    sweepRound(parts.deck, [ring(0.55), [x, y + 0.48, z - 0.32]], 0.045, dim(oak, 0.6));
    parts.deck.box(x, y + 0.84, z + 0.08, 0.06, 0.3, 0.06, dim(oak, 0.9)); // the crutch its brake rocks on
    const brake = [
      [x, y + 1.0, z - 0.1],
      [x, y + 1.12, z + 0.08],
      [x, y + 1.05, z + 0.46],
    ];
    sweepRound(parts.deck, brake, 0.024, dim(oak, 1.1));
    sweepRound(parts.iron, [ring(0.8), [x, y + 1.0, z - 0.08]], 0.012, IRON, { sides: 4 }); // the rod down to its box
  }
}

// The bitts abaft the stem: two stout posts and a crosspiece, the cable's turns on them.
function bittsInto(parts, lines, oak) {
  const z = -lines.L * 0.74,
    y = lines.deck(z),
    apart = Math.min(0.3, lines.inner(z, y + 0.3) * 0.4);
  for (const side of [-1, 1]) parts.deck.box(side * apart, y, z, 0.2, 0.78, 0.2, dim(oak, 0.7));
  parts.deck.box(0, y + 0.42, z + 0.05, apart * 2 + 0.44, 0.16, 0.18, dim(oak, 0.75));
  for (let k = 0; k < 3; k++)
    sweepRound(
      parts.rig,
      Array.from({ length: 9 }, (_, i) => {
        const turn = (i / 8) * Math.PI * 2;
        return [apart + Math.cos(turn) * 0.15, y + 0.12 + k * 0.08, z + Math.sin(turn) * 0.15];
      }),
      0.035,
      dim(HEMP, 0.8),
      { sides: 5 },
    );
}
