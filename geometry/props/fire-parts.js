/**
 * What burns out of doors is put together from: splayed legs, a chain to hang a pot by, coals, and the stave of a torch. A camp and a street have
 * braziers and cookfires, so a page's first load has it; lamps and lanterns are in `light-parts.js`. What burns gives back the joint `flame`.
 *
 * ```js
 * import { Matrix4 } from 'three';
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { coals } from 'roamwright/geometry/props/fire-parts.js';
 *
 * const kit = createHouseKit({ shapes: createUnitShapes() }).kitNew();
 * const { flame } = coals(kit, { at: new Matrix4(), wide: 0.9, heap: 0.09, count: 60 });
 * coals(kit, { at: new Matrix4(), wide: 0.9, heap: 0.12, count: 30, lit: false }); // some have burnt out
 * ```
 *
 * @level part
 * @need a bed of coals, the legs of a brazier, a pot's chain or a torch for a hearth of my own
 * @module
 */
import { Matrix4 } from 'three';
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, within } from './craft.js';
import { bentRod, turned } from './turned.js';
import { sidesFor } from '../meshes/round-sides.js';

const WIRE = 0.13, // how thick a link's wire is beside its length
  LINK = [12, 7, 6]; // points round a link, by how near it is

/** The iron of a lamp or a brazier, 0xrrggbb. */
export const IRON = 0x3e3a37;

/**
 * Goes round a middle at even angles: the rods of a stand, a lantern, a basket for a fire.
 *
 * @param {number} count How many.
 * @param {(sin: number, cos: number, i: number) => void} write Makes one, out along `[sin, cos]` in x and z.
 * @param {number} [turn=0] The first one's angle, radians.
 */
export const spokes = (count, write, turn = 0) => {
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * TAU + turn;
    write(Math.sin(angle), Math.cos(angle), i);
  }
};

/**
 * Legs set round that lean in to what stands on them: a brazier's three, a tripod over a fire. Joints: `top`, and `hung` under it, for the foot of a
 * pot.
 */
export const splayedLegs = definePart(
  'splayedLegs',
  {
    wide: [0.6, 0.02, 8, 'm'], // across their feet
    high: [0.8, 0.02, 6, 'm'],
    head: [0.4, 0.004, 6, 'm'], // across their heads
    thick: [0.03, 0.002, 0.4, 'm'],
    legs: [3, 2, 12],
    tie: [0.36, 0, 1], // how high up a ring ties them, 0 for none
    sinks: [0, 0, 2, 'm'], // how far a bowl that stands on them goes down between their heads
    hangs: [0.5, 0, 6, 'm'], // how far under their heads the foot of what hangs from them is
    of: ['iron'], // or 'wood'
    color: [IRON],
  },
  (into, own) => {
    const { wide, high, head, thick, legs, tie, sinks, hangs, of, color, detail } = own,
      out = share => (wide + (head - wide) * share) / 2,
      foot = (thick / 2) * Math.sin(Math.atan2(wide - head, high * 2)); // a leaning leg is cut level with the ground
    within(into, of, own, builder => {
      const shade = C(color);
      spokes(legs, (sin, cos) =>
        bentRod(
          builder,
          [
            [sin * out(0), foot, cos * out(0)],
            [sin * out(1), high, cos * out(1)],
          ],
          { thick, sides: detail ? 4 : 6, across: [cos, 0, -sin] },
          shade,
        ),
      );
      if (tie && detail < 2) {
        const y = high * tie,
          around = detail ? 8 : 18;
        bentRod(
          builder,
          Array.from({ length: around }, (_, i) => [Math.sin((i / around) * TAU) * out(tie), y, Math.cos((i / around) * TAU) * out(tie)]),
          { thick: thick * 0.7, across: [0, 1, 0], sides: detail ? 3 : 6, closed: true },
          shade,
        );
      }
    });
    return { top: standAt(own, [0, high - sinks, 0], head, head), hung: standAt(own, [0, high - hangs, 0]) };
  },
);

/**
 * A chain going up from its joint: links of round wire, each turned a quarter from the last and hanging in it. `long` metres of it, or up to
 * the ceiling, where that is told. Joint: `end`, its upper one.
 */
export const chain = definePart(
  'chain',
  {
    long: [0.5, 0, 60, 'm'],
    ceiling: [null, -1000, 10000, 'm'], // the height it hangs from, in the space its joint is told in
    link: [0.06, 0.005, 1, 'm'], // from one link to the next
    of: ['iron'],
    color: [IRON],
  },
  (into, own) => {
    const { at, ceiling, link, of, color, detail } = own,
      long = Math.max(0, ceiling === null ? own.long : ceiling - (at?.elements[13] ?? 0)),
      each = link / (1 - 2 * WIRE), // each hangs by its wire on the wire of the one above
      around = LINK[detail],
      ring = Array.from({ length: around }, (_, i) => {
        const angle = (i / around) * TAU,
          up = Math.cos(angle);
        return [Math.sin(angle) * (0.3 - WIRE / 2), 0.5 + up * (0.3 - WIRE / 2) + Math.sign(Math.round(up * 1e4)) * 0.2];
      });
    within(into, of, own, builder => {
      const shade = C(color);
      if (detail > 1) return void (long && bentRod(builder, [[0, 0, 0], [0, long, 0]], { thick: each * WIRE * 2, across: [1, 0, 0], sides: 3, sunk: true }, shade)); // prettier-ignore
      for (let k = 0; k * link < long; k++) {
        const turned90 = k % 2;
        bentRod(
          builder,
          ring.map(([side, up]) => [turned90 ? 0 : side * each, k * link + up * each, turned90 ? side * each : 0]),
          { thick: each * WIRE, across: turned90 ? [1, 0, 0] : [0, 0, 1], sides: detail ? 3 : 5, closed: true },
          shade,
        );
      }
    });
    return { end: standAt(own, [0, long, 0]) };
  },
);

/** Coals heaped in a bowl or a basket, glowing or cold. Joint: `flame`, over them; it knows the bed (`bed`) its tongues stand on. */
export const coals = definePart(
  'coals',
  {
    wide: [null, 0.02, 6, 'm'], // as wide as what they lie in, if not said
    heap: [0.08, 0, 1, 'm'], // how high they are heaped
    count: [9, 0, 200],
    level: [0, 0, 1], // how far up what they lie in they are, as a share of its depth
    over: [0.1, 0, 3, 'm'], // how far above them the middle of the flame is
    lit: [true],
    ember: [0xf3994e],
    ash: [0x3a302b],
  },
  (into, own) => {
    const { fits, heap, count, over, lit, ember, ash, seed, detail } = own,
      half = (own.wide ?? fits?.wide ?? 0.4) / 2,
      placed = { ...own, at: standAt(own, [0, own.level * (fits?.high ?? 0), 0]).at },
      chance = mulberry32(seed),
      size = Math.min(0.09, half * 0.42);
    // the bed they lie on
    within(
      into,
      'cloth',
      placed,
      builder =>
      turned(builder, [[half, 0, 0.7], [half * 0.72, heap * 0.6], [0, heap]], { sides: sidesFor(half, detail) }, C(ash)), // prettier-ignore
    );
    if (detail < 2)
      within(into, lit ? 'glow' : 'cloth', placed, builder => {
        const before = builder.M,
          lie = new Matrix4();
        for (let i = 0; i < count; i++) {
          // each a turn of the sunflower's angle on from the last, so that they lie apart
          const away = Math.sqrt((i + 0.5) / count) * half * 0.82,
            angle = i * 2.4 + chance() * 0.5,
            broad = size * (0.75 + 0.5 * chance()),
            tone = C(lit ? ember : ash).map(part => part * (lit ? 0.55 + 0.52 * chance() : 0.8 + 0.5 * chance()));
          lie
            .makeRotationY(chance() * TAU)
            .setPosition(Math.sin(angle) * away, heap * (1 - (away / half) ** 2) - broad * 0.18, Math.cos(angle) * away);
          builder.M = before ? before.clone().multiply(lie) : lie.clone();
          turned(builder, [[0, 0], [broad * 0.55, broad * 0.3], [broad * 0.38, broad * 0.6], [0, broad * 0.66]], { sides: detail ? 4 : 6, flat: 0.75 }, tone); // prettier-ignore
        }
        builder.M = before;
      });
    return { flame: { ...standAt(placed, [0, heap + over, 0]), bed: { wide: half * 2, heap, under: over } } };
  },
);

/** A stave with its head bound in rag and pitch, its foot at its joint, or `sunk` in the ring that holds it. Joints: `flame`, `grip`, where a hand holds it, and
 * `collar`, where its binding begins. */
export const torchStave = definePart(
  'torchStave',
  {
    long: [0.55, 0.05, 4, 'm'],
    thick: [0.036, 0.005, 0.3, 'm'],
    head: [0.075, 0.005, 0.8, 'm'], // the breadth of its bound head
    bound: [0.15, 0, 1, 'm'], // how much of it is bound
    over: [0.1, 0, 2, 'm'], // how far above its head the middle of the flame is
    sunk: [0, 0, 4, 'm'], // how much of it is below its joint
    wood: [0x5a3f28],
    pitch: [0x1c140f],
  },
  (into, own) => {
    const { long, thick, head, bound, over, sunk, wood, pitch, detail } = own,
      placed = { ...own, at: standAt(own, [0, -sunk, 0]).at },
      half = thick / 2,
      sides = sidesFor(head / 2, detail);
    within(
      into,
      'wood',
      placed,
      builder =>
      turned(builder, [[0, 0], [half * 0.86, 0], [half, long - bound * 0.6]], { sides: detail ? 5 : 8 }, C(wood)), // prettier-ignore
    );
    within(into, 'cloth', placed, builder =>
      turned(
        builder,
        [
          [half, long - bound],
          [head * 0.46, long - bound * 0.86],
          [head * 0.5, long - bound * 0.3, 0.8],
          [head * 0.36, long - bound * 0.06, 0.7],
          [0, long, 0.7],
        ],
        { sides },
        C(pitch),
      ),
    );
    return {
      flame: standAt(placed, [0, long + over, 0]),
      grip: standAt(placed, [0, long * 0.3, 0]),
      collar: standAt(placed, [0, long - bound, 0]),
    };
  },
);
