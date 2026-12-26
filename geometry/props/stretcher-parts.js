/**
 * What the sick and the hurt are carried on: two poles with the bars that hold them apart, and somebody who lies under a blanket, seen by the
 * shape of it: for a stretcher, a hospital's cots, a camp asleep. Risen at one end and drawn together there, the poles are a travois.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { sling } from 'roamwright/geometry/props/bed-parts.js';
 * import { carryingPoles, underBlanket } from 'roamwright/geometry/props/stretcher-parts.js';
 *
 * const into = new GeometryBuilder();
 * const { slung } = carryingPoles(into, { long: 2.4 });
 * sling(into, { at: slung.at, fits: slung });
 * const { neck } = underBlanket(into, { at: slung.at, cloth: 0x6d6654 }); // where a head goes, its face up
 * ```
 *
 * @level part
 * @need a stretcher, or somebody asleep or sick under a blanket
 * @module
 */
import { Matrix4 } from 'three';
import { mulberry32 } from '../../math/numbers/random.js';
import { sstep } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { clothSheet } from './cloth-sheet.js';
import { standAt, within } from './craft.js';
import { limb } from './limb.js';
import { bentRod } from './turned.js';

/** Two poles along z for a bearer at either end, `apart` from middle to middle, and a bar near each end. Joints: `slung`, where the cloth goes; `ends`. */
export const carryingPoles = definePart(
  'carryingPoles',
  {
    long: [2.5, 0.5, 12, 'm'],
    apart: [0.54, 0.1, 4, 'm'],
    thick: [0.044, 0.01, 0.3, 'm'],
    handles: [0.32, 0, 2, 'm'], // how much of each end is left for the hands
    up: [0.075, 0, 2, 'm'], // how high the poles' middle is
    rises: [0, 0, 4, 'm'], // how much higher their ends to +z are than those that drag on the ground: a travois
    narrows: [1, 0, 3, 'times'], // and how far apart they are there, beside the other end
    wood: [0x6b5137],
    cord: [0x8a7650], // the bars are lashed on with; false for none
  },
  (into, own) => {
    const { long, apart, thick, handles, up, rises, narrows, cord, detail, seed } = own,
      chance = mulberry32(seed),
      wood = C(own.wood),
      inner = long / 2 - handles,
      highAt = z => up + rises * (z / long + 0.5),
      halfAt = z => (apart / 2) * (1 + (narrows - 1) * (z / long + 0.5)),
      wander = () => (chance() - 0.5) * thick * 0.5;
    within(into, 'wood', own, builder => {
      const sides = detail ? 5 : 8;
      for (const side of [-1, 1]) {
        const at = z => [side * halfAt(z) + wander(), highAt(z) + wander(), z];
        limb(builder, [at(-long / 2), at(-long / 6), at(long / 6), at(long / 2)], { thick, tip: 0.85, sides, chance }, wood);
      }
      for (const end of [-1, 1]) {
        const z = end * inner,
          half = halfAt(z),
          y = highAt(z);
        limb(builder, [[-half - thick, y - thick * 0.8, z], [half + thick, y - thick * 0.8, z]], { thick: thick * 0.8, tip: 0.9, sides, chance }, wood); // prettier-ignore
        if (cord !== false && !detail)
          for (const side of [-1, 1])
            for (const lean of [-1, 1]) {
              const [x, r] = [side * half, thick * 0.72];
              bentRod(
                builder,
                [[x + lean * r, y + r * 0.4, z - r], [x, y + r, z], [x - lean * r, y + r * 0.4, z + r], [x, y - r * 2.1, z]], // prettier-ignore
                { thick: thick * 0.22, sides: 4, closed: true, twist: 0.3 },
                C(cord),
              );
            }
      }
    });
    const slung = standAt(own, [0, highAt(0), 0], halfAt(0) * 2, inner * 2);
    if (rises) slung.at.multiply(new Matrix4().makeRotationX(-Math.atan2(rises, long)));
    return { slung, ends: [-1, 1].map(end => standAt(own, [0, highAt((end * long) / 2), (end * long) / 2], halfAt((end * long) / 2) * 2)) };
  },
);

// The outline of somebody on their back, from the soles to the neck: `[share of the length, how high over what they lie on, how broad]`, in shares
// of the height of the person.
const LYING = [
  [0, 0.03, 0.05],
  [0.03, 0.135, 0.075],
  [0.09, 0.075, 0.08],
  [0.24, 0.07, 0.095],
  [0.36, 0.085, 0.11],
  [0.52, 0.1, 0.125],
  [0.62, 0.115, 0.145],
  [0.8, 0.135, 0.15],
  [0.92, 0.115, 0.155],
  [1, 0.05, 0.1],
];
const lyingAt = share => {
  let i = 1;
  while (i < LYING.length - 1 && LYING[i][0] < share) i++;
  const [a, b] = [LYING[i - 1], LYING[i]],
    t = sstep(a[0], b[0], share);
  return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
};

/**
 * Somebody on their back under a blanket, their head to -z and bare; the head is not part of it. Joint: `neck`, where a head stands on its neck with
 * its face up.
 */
export const underBlanket = definePart(
  'underBlanket',
  {
    tall: [1.72, 0.3, 4, 'm'], // the person
    stout: [1, 0.5, 2.5, 'times'],
    over: [0.07, 0, 0.6, 'm'], // how far the blanket goes on to either side
    folds: [0.5, 0, 2],
    cloth: [0x6d6654],
    hem: [null], // the colour of its turned edge at the neck; as the blanket, paler, if not said
  },
  (into, own) => {
    const { tall, stout, over, folds, detail, seed } = own,
      chance = mulberry32(seed),
      covered = tall * 0.83, // from the soles to the neck
      cloth = C(own.cloth),
      hem = own.hem === null ? cloth.map(value => value * 1.35) : C(own.hem),
      [first, second, third] = [chance() * 6, chance() * 6, chance() * 6],
      [columns, rows] = detail ? [10, 14] : [22, 34],
      steps = (count, from = 0) => Array.from({ length: count + 1 }, (_, i) => from + (1 - from) * (i / count));
    within(into, 'cloth', own, builder =>
      clothSheet(builder, {
        across: steps(columns),
        down: [0, 0.045, ...steps(rows - 1, 0.07)],
        // u from the right to the left, v from the neck to over the soles
        at: (u, v) => {
          const share = 1.02 - v * 1.05,
            [up, broad] = lyingAt(Math.max(0, share)),
            half = broad * tall * stout,
            wide = half + over,
            x = (1 - 2 * u) * wide,
            off = Math.abs(x) / half,
            legs = sstep(0.6, 0.45, share) * sstep(0.02, 0.1, share), // the blanket sinks between them
            arch = Math.sqrt(Math.max(0, 1 - off ** 2.6)),
            between = 1 - 0.34 * legs * Math.exp(-((x / (half * 0.24)) ** 2)),
            crease =
              Math.sin(share * 21 + off * 3 + first) * 0.5 +
              Math.sin(share * 9 - x * 14 + second) * 0.3 +
              Math.sin(x * 31 + share * 5 + third) * 0.2;
          return [
            x,
            Math.max(
              0.006,
              up * tall * stout * arch * between * (share < 0 ? 0.2 : 1) + 0.012 * folds * (crease + 0.6) * Math.min(1, arch + 0.35),
            ),
            (0.5 - share) * covered,
          ];
        },
        color: (u, v) => (v < 0.045 ? hem : cloth),
        tone: (u, v) => 0.94 + 0.08 * Math.sin(v * 26 + first) * Math.sin(u * 9 + second),
      }),
    );
    const upward = new Matrix4().makeRotationX(-Math.PI / 2), // crown to -z, face up
      neck = standAt(own, [0, 0.06 * tall * stout, -covered * 0.485]);
    return { neck: { ...neck, at: neck.at.clone().multiply(upward) } };
  },
);
