/**
 * A chandelier of rings, one over another, hung on rods that gather under the ceiling: with small globes, with candles, or with one line of light
 * round each ring.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { ringChandelier } from 'roamwright/geometry/props/ring-lights.js';
 *
 * const into = new GeometryBuilder(); // its joint is where it hangs
 * ringChandelier(into, { wide: 9, rings: 3, apart: 0.7, drop: 8 }); // under the dome of a great hall
 * ringChandelier(into, { wide: 5, rings: 3, narrows: -0.2, lights: 32 }); // the top ring is 5 m across and carries 32 lights
 * ringChandelier(into, { wide: 1.4, rings: 2, apart: 0.35, drop: 2.2, of: 'candles' }); // in a manor
 * ringChandelier(into, { wide: 1.8, rings: 1, drop: 1.6, of: 'strip', color: 0x2b2d2f }); // over a table of today
 * ```
 *
 * @level part
 * @need a large chandelier: rings of globes or candles, or hoops of light, under a high ceiling
 * @module
 */
import { TAU } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, standing, within } from './craft.js';
import { sidesFor } from '../meshes/round-sides.js';
import { bentRod, turned } from './turned.js';

const LIGHTS_APART = 0.55, // metres between two globes, when nobody says how many
  SPREAD = 2.6, // metres across that one flame lights by itself; a broader ring has several
  UNLIT_GLASS = 0xe8e6e0,
  WAX = 0xe9dfc8,
  // what stands on the ring, `[radius, height]` in metres
  HOLDER = [[0, -0.012], [0.026, -0.004], [0.03, 0.03], [0.016, 0.034], [0, 0.034]], // prettier-ignore
  GLOBE = [[0.012, 0.03], [0.04, 0.052], [0.052, 0.085], [0.04, 0.118], [0, 0.135]], // prettier-ignore
  STICK = [[0.011, 0.03], [0.011, 0.15], [0, 0.152]], // prettier-ignore
  FLAME = [[0, 0.155], [0.009, 0.172], [0.006, 0.192], [0, 0.212]], // prettier-ignore
  OF = ['bulbs', 'candles', 'strip'];

/** Joints: `flame`, one or, of a broad one, several round it; `rings`, the middle of each from the top down; `low`, its lowest point. */
export const ringChandelier = definePart(
  'ringChandelier',
  {
    wide: [2.4, 0.2, 40, 'm'], // the broadest ring, from one side to the other
    rings: [3, 1, 12],
    apart: [0.6, 0, 6, 'm'], // the height between two rings
    narrows: [0.28, -0.6, 0.9], // the share by which each ring is less broad than the one under it; under nought, broader
    lights: [null, 3, 400], // on the broadest ring; null, one to every half metre or so
    of: ['bulbs'], // 'candles', or 'strip' for one line of light
    thick: [0.035, 0.004, 0.4, 'm'], // of a ring's metal
    tall: [0.06, 0.004, 0.6, 'm'],
    drop: [3, 0.1, 60, 'm'], // from where it hangs to the lowest ring
    gather: [0.4, 0, 1], // how far down the drop its rods come together
    hangers: [6, 3, 24],
    rose: [0.16, 0.02, 2, 'm'], // the plate on the ceiling
    lit: [true],
    glass: [0xffdfae],
    color: [0x9b7a3c],
  },
  (into, own) => {
    const { wide, rings, apart, narrows, of, thick, tall, drop, gather, hangers, rose, lit, glass, color, detail } = own,
      lights = own.lights ?? Math.max(6, Math.round((wide * Math.PI) / LIGHTS_APART)),
      widest = narrows < 0 ? rings - 1 : 0,
      hoops = Array.from({ length: rings }, (_, i) => ({
        radius: (wide / 2) * (1 - narrows) ** (i - widest),
        y: -drop + i * apart,
      })).toReversed(),
      knot = -drop * gather,
      metal = C(color);
    if (!OF.includes(of)) throw new Error(`A chandelier's lights are ${OF.join(', ')}, not "${of}".`);
    if (hoops[0].y > knot)
      throw new Error(
        `The rings of a chandelier ${drop} m down reach up to where its rods gather: more \`drop\`, less \`apart\` or \`gather\`.`,
      );
    const placesOf = (radius, count, turn = 0) =>
        Array.from({ length: count }, (_, i) => [Math.sin((i / count + turn) * TAU) * radius, Math.cos((i / count + turn) * TAU) * radius]),
      countOf = radius => Math.max(3, Math.round((lights * radius) / (wide / 2))),
      onRing = (stuff, shape, tint, sides) =>
        within(into, stuff, own, builder => {
          for (const { radius, y } of hoops)
            for (const [x, z] of placesOf(radius, countOf(radius)))
              within(builder, stuff, { at: standing(x, y + tall / 2, z) }, one => turned(one, shape, { sides }, tint));
        });
    within(into, 'iron', own, builder => {
      const rod = (from, to, width) =>
        bentRod(
          builder,
          [from, to],
          { thick: width, across: Math.abs(to[0] - from[0]) > 0.01 ? [0, 0, 1] : [1, 0, 0], sides: detail ? 3 : 5, sunk: true },
          metal,
        );
      for (const { radius, y } of hoops) {
        const [out, inside, low, high] = [radius + thick / 2, radius - thick / 2, y - tall / 2, y + tall / 2];
        // a band on edge: out, over, in and back under
        turned(builder, [[inside, low], [out, low], [out, high], [inside, high], [inside, low]], { sides: Math.max(18, sidesFor(radius, detail)) }, metal); // prettier-ignore
      }
      turned(builder, [[0, -rose * 0.4], [rose * 0.3, -rose * 0.36], [rose, -rose * 0.06], [rose, 0]], { sides: detail ? 8 : 18 }, metal); // prettier-ignore
      rod([0, -rose * 0.3, 0], [0, knot, 0], thick * 0.6);
      turned(builder, [[0, knot - thick * 1.6], [thick * 1.5, knot - thick * 0.6], [thick * 1.5, knot + thick * 0.6], [0, knot + thick * 1.6]], { sides: detail ? 6 : 12 }, metal); // prettier-ignore
      let above = [placesOf(0, hangers), knot];
      for (const { radius, y } of hoops) {
        const here = placesOf(radius, hangers);
        here.forEach(([x, z], i) => rod([above[0][i][0], above[1], above[0][i][1]], [x, y, z], thick * 0.3));
        above = [here, y];
      }
    });
    if (of !== 'strip') onRing('iron', HOLDER, metal, detail ? 4 : 8);
    if (of === 'candles') onRing('cloth', STICK, C(WAX), detail ? 4 : 8);
    if (lit && of === 'strip')
      within(into, 'glow', own, builder => {
        for (const { radius, y } of hoops) {
          const [out, inside, under] = [radius + thick * 0.35, radius - thick * 0.35, y - tall / 2 - 0.004];
          turned(builder, [[inside, under], [out, under]], { sides: Math.max(18, sidesFor(radius, detail)) }, C(glass)); // prettier-ignore
        }
      });
    else if (of === 'bulbs') onRing(lit ? 'glow' : 'cloth', GLOBE, lit ? C(glass) : C(UNLIT_GLASS), detail ? 5 : 9);
    else if (lit) onRing('glow', FLAME, C(glass), detail ? 4 : 6);
    const { radius, y } = hoops.at(-1),
      many = wide > SPREAD ? Math.min(8, Math.max(3, Math.round((wide * Math.PI) / SPREAD / 1.5))) : 0,
      flames = many ? placesOf(radius * 0.8, many) : [[0, 0]];
    return {
      flame: flames.map(([x, z]) => standAt(own, [x, y + (of === 'strip' ? -tall : 0.1), z])),
      rings: hoops.map(hoop => standAt(own, [0, hoop.y, 0], hoop.radius * 2, hoop.radius * 2)),
      low: standAt(own, [0, -drop - tall / 2, 0]),
    };
  },
);
