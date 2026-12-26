/**
 * What a hull carries fixed to her decks and sides, each a part: the coaming over a hatch, a deckhouse, a capstan or a windlass, the tiller and its
 * binnacle, a galley's steering oars, anchors catted at the bow, and her oars. What hangs, floats or is stowed is in ship-stores.js.
 *
 * ```js
 * import { Matrix4 } from 'three';
 * import { GeometryBuilder } from 'roamwright';
 * import { anchor, anchors, capstan } from 'roamwright/geometry/ships/ship-fittings.js';
 * import { hull } from 'roamwright/geometry/ships/ship-hull.js';
 *
 * const quay = new GeometryBuilder();
 * const ship = hull(quay, { long: 12, wide: 4 });
 * capstan(quay, { at: ship.deck.at, fits: ship.deck, ahead: 2 });
 * anchors(quay, { at: ship.stem.at, fits: ship.stem });
 * anchor(quay, { at: new Matrix4().makeTranslation(8, 3, 0), size: 1.6 }); // one by itself
 * ```
 *
 * @level part
 * @need to fit out a ship of my own: a hatch, a deckhouse, a capstan, a tiller, anchors, oars
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { clamp } from '../../math/numbers/scalar.js';
import { definePart, inFrame, needed } from '../builder/assemble.js';
import { C, TRS, defaultUnitShapes, stick } from '../builder/primitives.js';
import { IRON } from './ship-hull.js';
import { createShipOars } from './ship-oars.js';
import { HEMP, sparOf } from './ship-sails.js';
import { sweepTimber } from './ship-timber.js';
import { aboard, shipUnder } from './ship-vessel.js';

const { restingOars } = createShipOars();

// A part of a hull's near shape alone: `put` writes it into her builders. `on` says where it stands.
const fitting = (name, takes, on, put) =>
  definePart(name, { ...takes, wood: [null] }, (into, own) => {
    const vessel = shipUnder(own, on);
    if (!vessel.far) aboard(into, vessel, parts => put(parts, vessel, own, C(own.wood ?? vessel.hull)));
    return {};
  });
const shaded = wood => k => dim(wood, k),
  onDeck = what => `${what} stands on the "deck" of a hull`;

/** The coaming round a hatch and the grating over it, on the `hatch` of a `deck`, which says how large it is; one that stands open has no grating. */
export const hatchway = fitting('hatchway', {}, 'a hatchway stands on the "hatch" of a deck', (parts, vessel, { fits }, wood) =>
  hatchInto(
    parts,
    vessel,
    needed(fits, 'long', 'a hatchway stands on the "hatch" of a deck').z,
    [fits.wide / 2, fits.long / 2, fits.open],
    shaded(wood),
  ),
);

/** A deckhouse out to a gangway's breadth of her sides: `along` is where its front and its back stand, metres ahead of her middle; `roof` its colour. */
export const deckhouse = fitting(
  'deckhouse',
  { along: [[-2.2, -5.2]], high: [1.5, 0.8, 6, 'm'], roof: [null] },
  onDeck('a deckhouse'),
  (parts, vessel, { along: [front, back], high, roof }, wood) =>
    houseInto(parts, vessel, [-front, -back, high], wood, C(roof ?? vessel.deckTone)),
);

/** A capstan with its bars shipped, `ahead` of her middle: abaft her forecastle, where nothing is said. */
export const capstan = fitting('capstan', { ahead: [null] }, onDeck('a capstan'), (parts, vessel, { ahead }, wood) =>
  capstanInto(parts, vessel, ahead === null ? (vessel.fore?.[0] ?? -vessel.lines.L * 0.5) + 2.2 : -ahead, shaded(wood)),
);

/** A windlass across the deck, `ahead` of her middle, with the anchor's cable wound on it: at the bow, where nothing is said. */
export const windlass = fitting('windlass', { ahead: [null] }, onDeck('a windlass'), (parts, vessel, { ahead }, wood) =>
  windlassInto(parts, vessel, ahead === null ? -vessel.lines.L * 0.66 : -ahead, shaded(wood)),
);

/** The tiller of a ship's rudder, and before the helmsman a `binnacle` with its lamp. */
export const tiller = fitting(
  'tiller',
  { binnacle: [false] },
  'a tiller stands on the "stern" of a hull',
  (parts, vessel, { binnacle }, wood) => tillerInto(parts, vessel, binnacle, dim(wood, 1.1)),
);

/** A steering oar on each quarter with a bar between their tillers, as ships were steered before the sternpost rudder. */
export const steeringOars = fitting('steeringOars', {}, 'steering oars stand on the "stern" of a hull', (parts, vessel, own, wood) =>
  steeringInto(parts, vessel, dim(wood, 1.1)),
);

/** An anchor by itself, hanging from its ring, `size` metres long, its stock across: on a quay, a cable, a gate. */
export const anchor = definePart('anchor', { size: [1.2, 0.1, 6, 'm'], wood: [null] }, (into, { at, bone, size, wood }) => {
  inFrame(into, { at, bone }, () => anchorInto(into, [0, 0, 0], size, 0, wood === null ? sparOf({}) : C(wood)));
  return {};
});

/** Her anchors, one catted at each bow, and the hole its cable runs out by. Their `size` follows her length, where nothing is said. */
export const anchors = fitting(
  'anchors',
  { size: [null, 0.1, 6, 'm'] },
  'anchors hang at the "stem" of a hull',
  (parts, vessel, { size, wood }) => catted(parts, vessel, size, wood === null ? sparOf(vessel) : C(wood)),
);

/**
 * Her oars, `count` a side in each of `banks` (the heights of their ports over the water), the first `ahead` of her middle and the rest `gap` metres apart abaft
 * it; `reach` is how far an oar goes inboard and outboard of its port, where it is a boat's: she has thole pins on her side where a galley has ports. They lie with their blades on the water; `laid`, a pair lies along the thwarts of a boat, and the
 * thole pins wait for them. `moving` leaves them out, to be drawn apart and pull (rendering/ships/ship-meshes.js).
 */
export const oars = fitting(
  'oars',
  { banks: [[0.6]], count: [1, 1, 60], ahead: [null], gap: [1.2, 0, 10, 'm'], reach: [null], laid: [false], moving: [false] },
  'oars work over the "sides" of a hull',
  (parts, vessel, own) => {
    if (own.laid) return laidInto(parts, vessel, own.ahead === null ? undefined : -own.ahead, own.moving);
    return sweepsInto(parts, vessel, oarNumbers(own), own.moving, own.wood === null ? dim(C(vessel.deckTone), 0.85) : C(own.wood));
  },
);

/**
 * The oars of a ship as the rowing (ship-oars.js) reads them.
 *
 * @param {object} own What the part was told, or is told in a recipe.
 * @param {number[]} own.banks The heights of their ports over the water, metres.
 * @param {number} own.count How many a side in each.
 * @param {number | null} own.ahead Where the first is, metres ahead of her middle.
 * @param {number} own.gap Metres from one to the next.
 * @param {number[] | null} own.reach Metres an oar goes inboard and outboard.
 * @returns {{ banks: number[], n: number, z: number, gap: number, reach?: number[] }} Metres; the first oar's place with the bow to -z.
 */
export const oarNumbers = ({ banks, count, ahead, gap, reach }) => ({ banks, n: count, z: -(ahead ?? 0), gap, ...(reach && { reach }) });

// The main hatch: a coaming round it, a grating of battens over the dark of the hold (an open hatch has none: what is below
// is built by whoever goes down into it).
function hatchInto({ deck }, vessel, hz, [halfWide, halfLong, open], oak) {
  const y = vessel.lines.deck(hz);
  for (const s of [-1, 1]) {
    deck.box(s * halfWide, y, hz, 0.14, 0.3, halfLong * 2 + 0.14, oak(0.6));
    deck.box(0, y, hz + s * halfLong, halfWide * 2, 0.3, 0.14, oak(0.6));
  }
  if (open) return;
  for (let x = -halfWide + 0.14; x < halfWide; x += 0.2) deck.box(x, y + 0.22, hz, 0.07, 0.06, halfLong * 2, oak(0.95));
  for (let z = -halfLong + 0.14; z < halfLong; z += 0.2) deck.box(0, y + 0.2, hz + z, halfWide * 2, 0.05, 0.07, oak(0.85));
  deck.box(0, y - 0.5, hz, halfWide * 2, 0.02, halfLong * 2, [0.012, 0.011, 0.01]);
}

// A deckhouse aft: walls of upright boards, a door forward with its sill, a shuttered window a side, a cambered roof.
function houseInto({ deck }, { lines, hash }, [z0, z1, height], wood, roof) {
  const y = lines.deck((z0 + z1) / 2),
    halfWide = lines.inner(z1, y) - 0.25,
    tone = dim(wood, 1.08),
    middleZ = (z0 + z1) / 2;
  for (const s of [-1, 1])
    for (let z = z0; z < z1 - 0.01; z += 0.2)
      deck.box(s * halfWide, y, z + 0.1, 0.07, height, 0.19, dim(tone, 0.85 + 0.25 * hash(Math.round(z * 9), s, 222)));
  for (let x = -halfWide; x < halfWide - 0.01; x += 0.2) {
    const door = Math.abs(x + 0.1) < 0.35;
    deck.box(x + 0.1, y, z0, 0.19, height, 0.07, door ? dim(tone, 0.5) : dim(tone, 0.85 + 0.25 * hash(Math.round(x * 9), 7, 223)));
    deck.box(x + 0.1, y, z1, 0.19, height, 0.07, dim(tone, 0.82 + 0.25 * hash(Math.round(x * 9), 8, 224)));
  }
  deck.box(0, y + height - 0.05, z0 - 0.04, 0.82, 0.07, 0.08, dim(tone, 0.5)); // the lintel
  deck.add(defaultUnitShapes().cyl6, IRON, TRS(0.22, y + height * 0.5, z0 - 0.05, 0.05, 0.05, 0.05));
  for (const s of [-1, 1]) {
    deck.box(s * (halfWide + 0.04), y + height * 0.5, middleZ, 0.03, 0.36, 0.5, [0.04, 0.04, 0.045]);
    deck.box(s * (halfWide + 0.05), y + height * 0.5 - 0.04, middleZ, 0.04, 0.44, 0.06, dim(tone, 0.55));
  }
  for (let k = -3; k <= 3; k++) {
    const x = (k / 3) * (halfWide + 0.1);
    deck.box(
      x,
      y + height + 0.06 * (1 - (k / 3) ** 2),
      middleZ,
      (halfWide + 0.1) / 3 + 0.04,
      0.06,
      z1 - z0 + 0.25,
      dim(roof, 0.7 + 0.12 * hash(k, 4, 225)),
    );
  }
}

// A capstan: a drum on its spindle, its bars shipped, before the mainmast.
function capstanInto(parts, { lines }, z, oak) {
  const y = lines.deck(z),
    { cyl16 } = defaultUnitShapes();
  parts.deck.add(cyl16, oak(0.7), TRS(0, y, z, 0.9, 0.5, 0.9));
  parts.deck.add(cyl16, oak(0.85), TRS(0, y + 0.5, z, 0.62, 0.55, 0.62));
  for (let k = 0; k < 6; k++)
    stick(parts.deck, [0, y + 0.85, z], [Math.cos(k * 1.047) * 1.5, y + 0.9, z + Math.sin(k * 1.047) * 1.5], 0.035, oak(1));
}

// A windlass at the bow: a barrel across the deck between two bitts, the anchor's cable wound on it.
function windlassInto(parts, { lines }, z, oak) {
  const y = lines.deck(z),
    w = lines.inner(z, y + 0.4) - 0.1,
    { box, cyl } = defaultUnitShapes();
  for (const s of [-1, 1]) parts.deck.box(s * w, y, z, 0.16, 0.75, 0.22, oak(0.6));
  parts.deck.add(cyl, oak(0.8), TRS(-w, y + 0.45, z, 0.3, w * 2, 0.3, 0, 0, -Math.PI / 2));
  parts.rig.add(cyl, HEMP, TRS(-0.3, y + 0.45, z, 0.36, 0.6, 0.36, 0, 0, -Math.PI / 2));
  for (let k = 0; k < 4; k++) parts.iron.add(box, IRON, TRS(-w * 0.6 + k * w * 0.4, y + 0.45, z, 0.05, 0.32, 0.05, 0, (k * Math.PI) / 4));
}

// The tiller from the rudder head: over the transom in a boat, under the quarterdeck's rail in a ship; a binnacle before it.
function tillerInto(parts, vessel, binnacle, oak) {
  const { lines, open } = vessel,
    { L: halfLength } = lines,
    head = lines.frame(halfLength, 1, lines.top(halfLength) + 0.15),
    y = open ? lines.top(halfLength) + 0.1 : lines.deck(halfLength - 1) + 0.95,
    reach = clamp(halfLength * 0.35, 1.1, 3.4);
  const [, , foot] = lines.frame(halfLength, lines.uAt(halfLength, y - 0.6)); // inside her stern, which leans in as it goes down
  const thick = clamp(halfLength * 0.022, 0.09, 0.24);
  parts.deck.box(0, y - 0.6, open ? head[2] - 0.15 : foot - 0.2, thick, 0.75, thick, dim(oak, 0.6)); // the rudder head
  stick(parts.deck, [0, y + 0.05, head[2] - 0.1], [0, y + 0.18, head[2] - 0.1 - reach], 0.05 + halfLength * 0.003, oak);
  if (!binnacle) return;
  const by = lines.deck(halfLength - 4.6);
  parts.deck.box(0, by, halfLength - 4.6, 0.5, 1.05, 0.4, dim(oak, 0.65));
  parts.deck.add(defaultUnitShapes().sph, [0.5, 0.36, 0.12], TRS(0, by + 1.05, halfLength - 4.6, 0.22, 0.2, 0.22));
}

// A steering oar on each quarter, hung against her side with its blade deep aft, its tiller run inboard to a bar across the
// quarterdeck, as galleys were steered before the sternpost rudder.
function steeringInto(parts, { lines }, oak) {
  const { L } = lines,
    aft = L - 3,
    high = lines.top(aft) + 0.3;
  for (const side of [-1, 1]) {
    const [x] = lines.frame(aft, 1),
      head = [side * (x + 0.25), high, aft],
      foot = [side * (lines.half(L * 0.95) + 0.35), -1.5, L - 0.8],
      reach = Math.hypot(head[0] - foot[0], head[1] - foot[1], head[2] - foot[2]),
      along = metres => foot.map((from, axis) => from + ((head[axis] - from) * metres) / reach);
    stick(parts.deck, head, foot, 0.13, oak);
    // the blade, in line with its loom and wholly under water, its shoulders cut in to the loom
    sweepTimber(parts.deck, [along(1.15), along(0.8), along(-0.5)], {
      breadth: 0.08,
      depth: share => (share === 0 ? 0.18 : 0.62),
      colour: dim(oak, 0.85),
    });
    stick(parts.deck, [side * (x + 0.25), high, aft], [side * 0.9, high - 0.15, aft - 0.6], 0.07, dim(oak, 1.1)); // its tiller
  }
  parts.deck.box(0, high - 0.2, aft - 0.6, 1.9, 0.08, 0.1, dim(oak, 1.1)); // the bar that joins them
}

// An anchor: its shank, the stock across it near the ring, two arms curving up to their flukes.
function anchorInto(builder, at, size, yaw, wood) {
  const { box, cyl6 } = defaultUnitShapes(),
    [x, y, z] = at,
    c = Math.cos(yaw),
    s = Math.sin(yaw),
    p = (u, v, w) => [x + u * c + w * s, y + v, z - u * s + w * c];
  stick(builder, p(0, 0, 0), p(0, -size, 0), 0.07 * size, IRON);
  stick(builder, p(-0.5 * size, -0.12 * size, 0), p(0.5 * size, -0.12 * size, 0), 0.08 * size, dim(wood, 0.7), box); // the stock
  for (const side of [-1, 1]) {
    stick(builder, p(0, -size, 0), p(0, -size * 0.8, side * size * 0.32), 0.06 * size, IRON);
    stick(builder, p(0, -size * 0.8, side * size * 0.32), p(0, -size * 0.55, side * size * 0.4), 0.06 * size, IRON);
    builder.add(box, IRON, TRS(...p(0, -size * 0.66, side * size * 0.39), 0.04 * size, 0.22 * size, 0.16 * size, yaw));
  }
  builder.add(cyl6, IRON, TRS(...p(0, 0.02, 0), 0.12 * size, 0.04 * size, 0.12 * size, 0, Math.PI / 2));
}

// Her anchors: one catted at each bow on its cathead, the cable from the hawse hole.
function catted(parts, vessel, given, wood) {
  const { lines } = vessel,
    { box, cyl16 } = defaultUnitShapes(),
    { L: halfLength } = lines,
    z = -halfLength * 0.82,
    size = given ?? clamp(halfLength * 0.13, 0.5, 2.1);
  for (const side of [-1, 1]) {
    const [x, y] = lines.frame(z, 1),
      out = side * (x + 0.25);
    stick(
      parts.deck,
      [side * (x - 0.6), y + 0.05, z],
      [side * (x + 0.45), y + 0.15, z - 0.2],
      0.08 * Math.min(1, size),
      dim(C(vessel.hull), 0.6),
      box,
    );
    anchorInto(parts.iron, [out, y - 0.1, z - 0.1], size, Math.PI / 2, wood);
    if (side > 0) {
      const [hx, hy] = lines.frame(-halfLength * 0.9, lines.uAt(-halfLength * 0.9, lines.deck(-halfLength * 0.9) - 0.3));
      parts.iron.add(cyl16, [0.03, 0.03, 0.03], TRS(hx + 0.01, hy, -halfLength * 0.9, 0.22, 0.03, 0.22, 0, 0, Math.PI / 2)); // the hawse hole
    }
  }
}

// An open boat's oars laid along the thwarts (unless `moving`: she is being rowed), and the thole pins they pull against.
function laidInto(parts, { lines, waist, rail }, thole, moving) {
  const { L } = lines,
    y = waist + rail * 0.55 + 0.06,
    ash = [0.42, 0.33, 0.22];
  for (const s of [-1, 1]) {
    if (!moving) {
      stick(parts.deck, [s * 0.22, y, -L * 0.72], [s * 0.28, y + 0.05, L * 0.66], 0.045, ash);
      parts.deck.box(s * 0.28, y + 0.04, L * 0.72, 0.15, 0.02, 0.55, ash);
    }
    for (const z of [-0.1 * L, thole ?? 0.3 * L]) {
      const [x, ty] = lines.frame(z, 1);
      parts.deck.add(defaultUnitShapes().cyl6, dim(ash, 0.7), TRS(s * (x - 0.03), ty, z, 0.035, 0.18, 0.035));
    }
  }
}

// A galley's oar ports, a dark square in her side for every oar of every bank, or a boat's thole pins (`reach`); and, unless `moving` (a ship whose oars are
// drawn as instances that pull, ship-oars.js), the oars themselves lying with their blades on the water.
function sweepsInto(parts, vessel, oars, moving, colour) {
  const { lines } = vessel,
    { banks, n, z: z0, gap, reach } = oars;
  banks.forEach((y, bank) => {
    for (let i = 0; i < n; i++) {
      const z = z0 + i * gap + bank * gap * 0.5,
        [x, py, pz] = lines.frame(z, lines.uAt(z, y));
      for (const s of [-1, 1])
        if (reach)
          parts.deck.add(defaultUnitShapes().cyl6, dim(colour, 0.7), TRS(s * (x - 0.03), py - 0.04, pz + 0.05, 0.035, 0.18, 0.035));
        else parts.iron.add(defaultUnitShapes().box, [0.02, 0.018, 0.016], TRS(s * (x + 0.01), py - 0.14, pz, 0.06, 0.28, 0.24));
    }
  });
  if (!moving) restingOars(parts.deck, { ...vessel, oars }, lines, colour);
}
