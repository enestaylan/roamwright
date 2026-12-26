/**
 * The old wounds of a great beast (limbed-body.js): welts of bare pale skin that stand a little out of the hide, some alone, some three side by side as claws
 * leave them. Each is a narrow strip laid on the body's own field, sunk at its edges, that moves with the skin under it.
 *
 * @level part
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { lerp } from '../../math/numbers/scalar.js';
import { unit } from '../../math/numbers/vectors.js';
import { blend, shade } from './hide-colours.js';
import { HIDE } from './hide-tags.js';
import { onSkin } from './on-skin.js';
import { sectionAt } from './saurian-landmarks.js';

const NEAR = 3,
  STEPS = 12,
  WELT = [0.19, 0.13, 0.12], // what skin that has healed without its colour goes towards
  RISE = [-0.45, 0.32, 0.4, 0.32, -0.45]; // how high it stands across its breadth, in half breadths

/**
 * Draws a build's `scars` into the skin, near bodies only: `{ count, long, wide, seed }`, how many wounds, how long the longest is and how broad (hip
 * heights), and which they are.
 *
 * @param {import('./hide-builder.js').HideBuilder} builder The skin they are drawn into, in metres.
 * @param {object} body `build`, `field`, `level`, the hide at a point (`skin`) and the bones it follows (`follows`), as `limbedWork` has them.
 */
function beastScars(builder, { build, field, level, skin, follows }) {
  const { scars, hip } = build;
  if (!scars || level < NEAR) return;
  const rng = mulberry32(scars.seed ?? 5),
    [from, to] = [build.trunk[1][1], build.trunk.at(-3)[1]],
    place = (z, around) => {
      const { row, back } = sectionAt(build.trunk, z),
        side = Math.sign(around) || 1,
        a = Math.abs(around),
        way = unit([Math.sin(a), back[0] * Math.cos(a), back[1] * Math.cos(a)]),
        at = onSkin(field, [0, row[0], row[1]], way, lerp(row[2], row[4], Math.abs(Math.sin(a))));
      return { at: [side * at[0], at[1], at[2]], way: [side * way[0], way[1], way[2]] };
    };
  for (let i = 0; i < scars.count; i++) {
    const claws = rng() < 0.4 ? 3 : 1,
      z = lerp(from, to, rng()),
      around = (rng() < 0.5 ? -1 : 1) * lerp(0.5, 1.45, rng()),
      heading = rng() * Math.PI,
      long = scars.long * lerp(0.35, 1, rng() ** 1.6),
      bow = (rng() - 0.5) * 0.7,
      pale = 0.35 + 0.4 * rng();
    for (let n = 0; n < claws; n++) {
      const gap = (n - (claws - 1) / 2) * 0.045,
        own = long * (n === 1 ? 1 : 0.72 + 0.2 * rng()),
        half = 0.5 * scars.wide * lerp(0.6, 1.1, rng()),
        line = Array.from({ length: STEPS + 1 }, (_, s) => {
          const u = s / STEPS - 0.5,
            turned = heading + bow * u,
            wander = 0.002 * Math.sin(s * 1.4 + i);
          return place(
            z + Math.cos(turned) * own * u - Math.sin(heading) * gap + wander,
            around + (Math.sin(turned) * own * u + Math.cos(heading) * gap) / 0.3,
          );
        }),
        rows = line.map(({ at, way }, s) => {
          const along = unit(line[Math.min(STEPS, s + 1)].at.map((v, c) => v - line[Math.max(0, s - 1)].at[c])),
            across = unit([
              way[1] * along[2] - way[2] * along[1],
              way[2] * along[0] - way[0] * along[2],
              way[0] * along[1] - way[1] * along[0],
            ]),
            t = s / STEPS,
            wide = half * Math.max(0.08, Math.sin(Math.PI * t) ** 0.6) * (1 + 0.22 * Math.sin(s * 3.1 + n));
          return RISE.map((up, c) => at.map((v, k) => (v + across[k] * wide * (c / 2 - 1) + way[k] * up * wide) * hip));
        }),
        kept = line.map(({ at, way }) => ({ colour: skin(at, way).color, bones: follows(at) }));
      builder.grid(rows, {
        color: (r, c) =>
          c === 0 || c === 4
            ? shade(kept[r].colour, 0.7)
            : shade(blend(shade(kept[r].colour, 1.5), WELT, 0.55 * pale), c === 2 ? 1.1 : 0.92),
        hide: () => [420, 0.25, HIDE.grains, 0.32],
        bones: r => kept[r].bones,
      });
    }
  }
}

export { beastScars };
