/**
 * The bones of a great beast that went on two legs like a bird, stood up again as it walked: thigh, shin and long foot, toes with their talons,
 * the hips, a spine with its ribs and a tail that goes where there is room for it. For a hall of learning, a hunter's gate, a dragon's grave.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { standingBones } from 'roamwright/geometry/props/standing-bones.js';
 *
 * const into = new GeometryBuilder();
 * // 5 m to its hips; `holds` are places a frame or a rope can hold it by
 * const { holds, neck } = standingBones(into, { hip: 5, high: 9, tail: [[0, 5.4, -3], [1, 7, -3.4], [-1, 9, -3.2]] });
 * ```
 *
 * @level part
 * @need the skeleton of a great beast or a dragon, standing
 * @module
 */
import { CatmullRomCurve3, Vector3 } from 'three';
import { dim } from '../../math/numbers/color.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { lerp } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { C, TRS, plainUnitShapes } from '../builder/primitives.js';
import { standAt, within } from './craft.js';
import { limb } from './limb.js';
import { boneBetween } from './skeleton-parts.js';

const { sph } = plainUnitShapes(),
  HOLDS = { spine: 0.45, tail: 0.18 }; // where a rope takes hold of either, a share of its way

/** The skeleton, looking to +z, its feet on the ground. Joints: `neck`, where its spine ends; `holds`: its two thighs, its hips, spine and tail. */
export const standingBones = definePart(
  'standingBones',
  {
    hip: [2, 0.05, 40, 'm'], // how high its hips are
    high: [3.6, 0.1, 80, 'm'], // and the last of its spine
    wide: [null, 0.02, 20, 'm'], // between its legs; a quarter of the way up to its hips, if not said
    leans: [0, -40, 40, 'm'], // how far its spine goes to the side on its way up
    ahead: [0.3, -40, 40, 'm'], // and to the front
    toes: [3, 1, 6],
    vertebrae: [18, 3, 60],
    ribs: [10, 0, 40], // pairs
    broad: [null, 0.02, 40, 'm'], // its ribs at their widest, across; a third of its hips' height, if not said
    tail: [[]], // the places it goes by, `[x, y, z]` metres; none, and it goes straight out behind
    links: [34, 0, 200], // how many bones are in it, 0 for no tail
    thick: [1, 0.2, 4], // how stout its bones are beside the usual
    bones: [0xcabd9f],
    mottled: [0.1, 0, 1],
  },
  (into, own) => {
    const { hip, high, leans, ahead, toes, vertebrae, ribs, tail, links, thick, bones, mottled, detail, seed } = own,
      wide = own.wide ?? hip * 0.24,
      broad = own.broad ?? hip * 0.31,
      chance = mulberry32(seed),
      tone = () => dim(C(bones), 1 + (chance() - 0.5) * 2 * mottled),
      stout = hip * 0.062 * thick,
      crown = [0, hip * 1.06, 0], // where the spine rises from the hips
      spine = share => [lerp(0, leans, share), lerp(crown[1], high, share), lerp(0, ahead, share)],
      curve = new CatmullRomCurve3(
        [[0, hip * 1.03, -hip * 0.1], ...(tail.length ? tail : [[0, hip * 0.9, -hip * 0.7], [0, hip * 0.55, -hip * 1.4]])].map(p => new Vector3(...p)), // prettier-ignore
      ),
      tailAt = share => curve.getPointAt(Math.min(1, share)).toArray(),
      thighs = [];
    within(into, 'clay', own, builder => {
      const bone = (from, to, girth, more) =>
          boneBetween(builder, from, to, { thick: girth, bones, detail, seed: 1 + Math.floor(chance() * 1e6), at: undefined, ...more }),
        small = { detail: Math.min(2, detail + 2) };
      for (const side of [-1, 1]) {
        const x = (side * wide) / 2,
          at = (over, up, front) => [x + side * over * hip, up * hip, front * hip],
          knee = at(0.01, 0.62, 0.15),
          ankle = at(0.02, 0.27, -0.08),
          ball = at(0.024, 0.045, 0.01);
        bone([x, hip, 0], knee, stout, { bends: 0.03 });
        bone(knee, ankle, stout * 0.8, { bends: 0.02 });
        bone([x + side * stout, knee[1] - stout, knee[2] - stout * 0.4], [ankle[0] + side * stout * 0.6, ankle[1] + stout, ankle[2]], stout * 0.35, small); // prettier-ignore
        bone(ankle, ball, stout * 0.62);
        for (let i = 0; i < toes; i++) {
          const a = toes > 1 ? lerp(-0.55, 0.55, i / (toes - 1)) : 0,
            step = (reach, up) => [ball[0] + Math.sin(a) * reach * hip, up * hip, ball[2] + Math.cos(a) * reach * hip];
          bone(ball, step(0.09, 0.032), stout * 0.42, small);
          bone(step(0.09, 0.032), step(0.17, 0.026), stout * 0.36, small);
          // the talon arches up from the last joint and down to its point
          limb(builder, [step(0.165, 0.028), step(0.2, 0.034), step(0.225, 0.022), step(0.24, 0)], { thick: stout * 0.42, chance, sides: 5 }, dim(tone(), 0.78)); // prettier-ignore
        }
        thighs.push([lerp(x, knee[0], 0.5), hip * 0.8, knee[2] / 2]);
        // the blade of the hip, and the two bones that go down and back from its joint
        builder.add(sph, tone(), TRS(x * 0.72, hip * 1.07, -0.02 * hip, hip * 0.045, hip * 0.15, hip * 0.36, 0, 0, side * -0.12));
        limb(builder, [[x * 0.8, hip * 0.98, -0.04 * hip], [x * 0.35, hip * 0.86, -0.13 * hip], [x * 0.1, hip * 0.79, -0.2 * hip]], { thick: stout * 0.62, tip: 0.5, chance, sides: 6 }, tone()); // prettier-ignore
        limb(builder, [[x * 0.8, hip * 0.98, 0.04 * hip], [x * 0.4, hip * 0.84, 0.11 * hip], [x * 0.06, hip * 0.72, 0.17 * hip]], { thick: stout * 0.7, tip: 0.6, chance, sides: 6 }, tone()); // prettier-ignore
      }
      // the boot the pubic bones end in
      builder.add(sph, tone(), TRS(0, hip * 0.71, hip * 0.17, hip * 0.05, hip * 0.05, hip * 0.15));
      for (let k = 0; k < vertebrae; k++) {
        const share = k / vertebrae,
          from = spine(share),
          to = spine((k + 0.92) / vertebrae),
          girth = stout * lerp(1.05, 0.7, share),
          middle = from.map((value, i) => (value + to[i]) / 2),
          // the crest on its back
          back = [middle[0], middle[1] + girth * 0.4, middle[2] - girth * (1.9 - share * 0.8)];
        bone(from, to, girth, { knobs: 1.35, ...small });
        limb(builder, [middle, back], { thick: girth * 0.55, tip: 0.7, chance, sides: 4 }, tone());
      }
      for (let k = 0; k < ribs; k++) {
        const share = lerp(0.16, 0.95, k / Math.max(1, ribs - 1)),
          [x, y, z] = spine(share),
          full = Math.sin(Math.PI * lerp(0.12, 0.9, k / Math.max(1, ribs - 1))) ** 0.7,
          over = (broad / 2) * lerp(0.55, 1, full),
          reach = broad * 1.15 * lerp(0.5, 1, full);
        for (const side of [-1, 1])
          limb(
            builder,
            [
              [x, y, z],
              [x + side * over * 0.75, y + 0.01 * hip, z - 0.02 * hip],
              [x + side * over, y - reach * 0.18, z + reach * 0.32],
              [x + side * over * 0.86, y - reach * 0.45, z + reach * 0.66],
              [x + side * over * 0.4, y - reach * 0.72, z + reach * 0.86],
            ],
            { thick: stout * 0.34, tip: 0.55, chance, sides: detail ? 4 : 5 },
            tone(),
          );
      }
      for (let k = 0; k < links; k++) {
        const share = k / links,
          from = tailAt(share),
          to = tailAt((k + 0.94) / links),
          girth = stout * lerp(1, 0.22, share);
        bone(from, to, girth, { knobs: 1.5, ...small });
        if (share < 0.6) limb(builder, [from, [from[0], from[1] + girth * 1.5, from[2] - girth * 0.4]], { thick: girth * 0.5, tip: 0.6, chance, sides: 4 }, tone()); // prettier-ignore
      }
    });
    return {
      neck: standAt(own, spine(1)),
      holds: [...thighs, crown, spine(HOLDS.spine), ...(links ? [tailAt(HOLDS.tail)] : [])].map(spot => standAt(own, spot)),
    };
  },
);
