/**
 * Succulents grown from the root: joints of cactus each springing from the rim of another, rosettes of thick toothed leaves in
 * their spiral with a flower mast, ribbed branches that curve up from a short trunk, and mats of small ribbed globes. A kind is a
 * row of numbers (`geometry/plants/succulent-kinds.js`), so a world adds its own. All are solid, with an edge and a shaded furrow close by;
 * far off the same plant stands in fewer and flatter pieces. In the layout of `geometry/plants/plant-parts.js`, so that they are drawn
 * with the shrubs they grow among, in one draw. Worker-safe.
 *
 * @level whole
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, clamp, lerp } from '../../math/numbers/scalar.js';
import { cross, mixed, moved, unit } from '../../math/numbers/vectors.js';
import { createPlantShape, direction } from './plant-parts.js';
import { TURN, LOT, pieceOf, greenOf, thorn, sword, mast, ribbed } from './succulent-parts.js';

const SWAY = 0.03, // of a blade of grass's: they hardly stir
  ROOT = 0.05, // metres their feet go into the ground, so that a slope never shows them
  // what each version of a plant keeps: `pieces` of its joints, leaves, branches or globes, how much broader the rest are drawn to
  // cover as much, the points round a joint, and the steps along a leaf or a branch
  NEAR = Object.freeze({ pieces: 1, broad: 1, round: 11, steps: 5, fine: true }),
  FAR = Object.freeze({ pieces: 0.62, broad: 1.25, round: 6, steps: 2, fine: false }),
  DISTANT = Object.freeze({ pieces: 0.32, broad: 1.7, round: 4, steps: 1, fine: false });

/**
 * @param {object} spec - One of `SUCCULENTS` (`geometry/plants/succulent-kinds.js`), or a world's own.
 * @param {object} [options]
 * @param {number} [options.seed=5] - The same seed grows the same plant, near and far.
 * @param {boolean} [options.far=false] - The far version: a tenth of the triangles or less.
 * @param {boolean} [options.distant=false] - For where it is a few pixels high.
 * @returns {import('three').BufferGeometry} In the layout of `geometry/plants/plant-parts.js`, its root at the origin.
 */
export function succulentGeometry(spec, { seed = 5, distant = false, far = distant } = {}) {
  const shape = createPlantShape({ sway: SWAY }),
    plant = { shape, spec, seed, rng: mulberry32(seed), kept: distant ? DISTANT : far ? FAR : NEAR };
  FORMS[spec.form](plant);
  return shape.geometry(spec.crown[1]);
}

const FORMS = { pads: growPads, rosette: growRosette, columns: growColumns, globes: growGlobes };

// ── joints ──
// The pads' plan is one for all versions: which springs from which, where, how large and how turned.
function planPads({ spec, rng }) {
  const [length, half] = spec.pad,
    plan = [],
    foot = (heading, out) => ({
      at: [Math.sin(heading) * out, -ROOT, Math.cos(heading) * out],
      way: direction(heading, lerp(0.1, 0.5, rng())),
      heading: heading + lerp(-0.9, 0.9, rng()),
      rise: 0,
      size: lerp(1.05, 1.25, rng()),
    });
  let next = Array.from({ length: 4 }, (_, k) => foot(k * 1.7 + rng(), 0.05 + 0.16 * rng()));
  while (next.length && plan.length < spec.pads) {
    const grown = [];
    for (const { at, way, heading, rise, size } of next) {
      if (plan.length >= spec.pads) break;
      // it faces across its own way, turned from the joint it stands on
      const face = unit(cross(way, unit(cross([Math.cos(heading), 0, -Math.sin(heading)], way)))),
        side = unit(cross(face, way)),
        long = length * size,
        wide = half * size * lerp(0.88, 1.12, rng()),
        pad = { at, way, face, side, long, wide, rise, last: true };
      plan.push(pad);
      if (rise + 1 >= spec.rise) continue;
      const young = rise ? 1 + Math.floor(rng() * 2.4) : 2 + Math.floor(rng() * 2);
      for (let k = 0; k < young; k++) {
        // from the upper rim, each its own place on it, and away from the joint's middle but always somewhat up
        const over = ((k + 0.5) / young - 0.5) * 2 * 1.05 + (rng() - 0.5) * 0.4,
          point = rimPoint(pad, Math.PI + over, 0.96),
          out = unit([0, 1, 2].map(i => side[i] * Math.sin(-over) * 0.95 + way[i] * Math.cos(over) + (i === 1 ? 0.42 : 0)));
        if (point[1] < 0.06) continue;
        pad.last = false;
        grown.push({ at: point, way: out, heading: heading + lerp(-1, 1, rng()), rise: rise + 1, size: size * lerp(0.78, 0.97, rng()) });
      }
    }
    next = grown.sort((a, b) => a.at[1] - b.at[1]);
  }
  return plan;
}
// Where on a joint a point lies: round its rim by `angle` (0 at its foot, half a turn at its top), `out` of the way to it.
function rimPoint({ at, way, side, long, wide }, angle, out = 1) {
  const up = 0.5 - 0.5 * Math.cos(angle) * out,
    // broadest above its middle, and narrow at the foot
    across = Math.sin(angle) * out * wide * (0.72 + 0.5 * up);
  return [0, 1, 2].map(i => at[i] + way[i] * long * up + side[i] * across);
}
function growPads(plant) {
  const { shape, spec, kept } = plant,
    plan = planPads(plant),
    thick = spec.pad[2],
    own = mulberry32(97); // of each joint what only the near version shows
  plan.forEach((pad, k) => {
    const age = 1 - pad.rise / (spec.rise - 1),
      colour = greenOf(plant, age),
      high = clamp((pad.at[1] + pad.long * 0.5) / spec.crown[1], 0, 1);
    // the oldest joints are half wood
    if (!pad.rise) for (let i = 0; i < 3; i++) colour[i] = lerp(colour[i], spec.old[i], 0.45);
    if ((k * LOT) % 1 > kept.pieces + 0.2) return; // the far versions leave some out
    const drawn = kept.fine ? pad : { ...pad, wide: pad.wide * Math.sqrt(kept.broad) },
      part = shape.newPart(),
      light = lerp(0.34, 0.82, high),
      put = (p, n, shone) => shape.vertex(p, unit(n), colour, { tint: spec.tint, part, light: shone }),
      { face, side, way } = pad,
      swell = thick * (pad.rise ? 1 : 1.5),
      round = kept.round,
      rim = Array.from({ length: round }, (_, j) => {
        const a = (j / round) * TAU;
        return put(
          rimPoint(drawn, a),
          [0, 1, 2].map(i => side[i] * Math.sin(a) - way[i] * Math.cos(a)),
          light + 0.12,
        );
      });
    if (!kept.fine) {
      const middle = put(
        moved(rimPoint(drawn, 0, 0), face, swell),
        [0, 1, 2].map(i => face[i] + (i === 1 ? 0.35 : 0)),
        light,
      );
      for (let j = 0; j < round; j++) shape.triangle(middle, rim[j], rim[(j + 1) % round]);
      return;
    }
    for (const turned of [1, -1]) {
      const inner = Array.from({ length: round }, (_, j) => {
          const a = (j / round) * TAU;
          return put(
            moved(rimPoint(pad, a, 0.72), face, turned * swell * 0.8),
            [0, 1, 2].map(i => face[i] * turned + (side[i] * Math.sin(a) - way[i] * Math.cos(a)) * 0.45),
            light + (own() - 0.5) * 0.06,
          );
        }),
        middle = put(
          moved(rimPoint(pad, 0, 0), face, turned * swell),
          face.map(v => v * turned),
          light - 0.03,
        );
      for (let j = 0; j < round; j++) {
        const next = (j + 1) % round;
        shape.triangle(middle, inner[j], inner[next]);
        shape.triangle(inner[j], rim[j], rim[next]);
        shape.triangle(inner[j], rim[next], inner[next]);
      }
      // its cushions of spines, in slanting rows
      if (spec.spines)
        for (let row = 1; row < 7; row++)
          for (let col = -2; col <= 2; col++) {
            const up = row / 7,
              over = (col + (row % 2) * 0.5) / 3,
              reach = Math.hypot((up - 0.5) * 2, over);
            if (reach > 0.93) continue;
            const across = over * pad.wide * (0.72 + 0.5 * up),
              root = moved(
                [0, 1, 2].map(i => pad.at[i] + way[i] * pad.long * up + side[i] * across),
                face,
                turned * swell * (1 - 0.55 * reach * reach),
              );
            thorn(
              plant,
              root,
              unit([0, 1, 2].map(i => face[i] * turned + side[i] * (own() - 0.5) * 1.2 + way[i] * (own() - 0.5) * 1.2)),
              spec.spines * lerp(0.5, 1.3, own()),
              0.0014,
            );
          }
    }
    if (!pad.last) return;
    // fruit and flowers sit along the upper rim of the last joints
    for (let k = 0; k < 6; k++) {
      const a = Math.PI + (k - 2.5) * 0.34 + (own() - 0.5) * 0.12,
        lot = own(),
        at = rimPoint(pad, a, 0.97),
        out = unit([0, 1, 2].map(i => side[i] * Math.sin(a) - way[i] * Math.cos(a)));
      if (lot > spec.fruit.share + spec.bloom.share) continue;
      const ripe = lot < spec.fruit.share;
      // a fruit, or the green one that bears a flower
      shape.stalk([at, moved(at, out, 0.02), moved(at, out, 0.045), moved(at, out, 0.056)], [0.009, 0.017, 0.016, 0.009], {
        colour: ripe ? spec.fruit.colour.map(v => v * lerp(0.75, 1.2, own())) : colour,
        tint: 0,
        light: 0.85,
      });
      if (!ripe)
        shape.floret({
          at: moved(at, out, 0.054),
          up: out,
          petals: 8,
          length: 0.035,
          width: 0.012,
          cup: 0.7,
          heart: 0.009,
          colour: spec.bloom.colour,
          heartColour: spec.bloom.colour.map(v => v * 0.8),
        });
    }
  });
}

// ── rosettes ──
function growRosette(plant) {
  const { spec, kept } = plant,
    count = spec.leaves,
    [length, half, thick] = spec.leaf;
  for (let k = 0; k < count; k++) {
    // the innermost are the youngest, still upright and folded about the heart
    if ((k * LOT) % 1 > kept.pieces) continue;
    const own = pieceOf(plant, k),
      { rng } = own,
      age = (k + 0.5) / count,
      heading = k * TURN + (rng() - 0.5) * 0.12,
      tilt = lerp(0.08, spec.spread, age ** 0.8) + (rng() - 0.5) * 0.08,
      long = length * lerp(0.62, 1, Math.sin(Math.min(1, age * 1.25) * Math.PI * 0.5)) * lerp(0.92, 1.06, rng()),
      colour = greenOf(own, age);
    sword(own, { heading, tilt, long, wide: half * kept.broad, thick, colour, age });
  }
  if (kept.fine)
    for (let k = 0; k < spec.dead; k++) {
      const own = pieceOf(plant, count + k),
        { rng } = own;
      sword(own, {
        heading: rng() * TAU,
        tilt: 1.5,
        long: length * lerp(0.6, 0.85, rng()),
        wide: half * 0.7,
        thick: thick * 0.25,
        colour: spec.old.map(v => v * lerp(0.75, 1.15, rng())),
        age: 1,
        dry: true,
      });
    }
  if (spec.mast) mast(pieceOf(plant, -1));
}

function growColumns(plant) {
  const { shape, spec, kept } = plant,
    [wide, tall] = spec.crown,
    trunk = spec.trunk;
  // the trunk: old, corky and round
  shape.tube([0, -ROOT, 0], [0, trunk, 0], spec.girth * 1.7, spec.girth * 1.35, {
    sides: kept.fine ? 8 : 4,
    colour: spec.old,
    endColour: mixed(spec.old, spec.greens.at(-1), 0.5),
    light: 0.25,
    endLight: 0.55,
  });
  const inner = 0.42; // of its reach: the branches of the upper whorl stand up within the lower ones
  for (let k = 0; k < spec.stems; k++) {
    if ((k * LOT) % 1 > kept.pieces) continue;
    const own = pieceOf(plant, k),
      { rng } = own,
      share = (k + 0.5) / spec.stems,
      heading = k * TURN + (rng() - 0.5) * 0.3,
      outer = share > 0.45,
      out = wide * (outer ? lerp(0.62, 0.95, rng()) : inner * Math.sqrt(share / 0.45) * lerp(0.7, 1, rng())),
      from = trunk * (outer ? lerp(0.45, 0.85, rng()) : 0.95),
      top = tall * (outer ? lerp(0.72, 0.9, rng()) : lerp(0.88, 1.05, rng())),
      girth = spec.girth * lerp(0.85, 1.1, rng()) * kept.broad ** 0.5,
      steps = kept.fine ? spec.joints * 2 + 2 : kept.steps + 1,
      colour = greenOf(own, rng());
    const at = t => {
        const over = 1 - (1 - Math.min(1, t * 2.4)) ** 2, // it leaves the trunk sideways and soon turns up
          sweep = out * over;
        return [
          Math.sin(heading) * sweep,
          from + (top - from) * lerp(t * 0.35, 1, t ** 1.15) * (0.25 + 0.75 * t),
          Math.cos(heading) * sweep,
        ];
      },
      path = Array.from({ length: steps + 1 }, (_, j) => at(j / steps));
    ribbed(own, {
      path,
      // waisted where a season's growth stopped
      radii: path.map((_, j) => girth * (kept.fine && j % 2 === 0 ? 0.76 : 1.06) * (j ? 1 - 0.18 * (j / steps) : 0.55)),
      colour,
      colours: path.map((_, j) => mixed(mixed(spec.old, colour, 0.4), colour, Math.min(1, (j / steps) * 2.5))),
      light: path.map(p => lerp(0.4, 0.92, clamp(p[1] / tall, 0, 1))),
      spineRows: 1,
    });
  }
}
function growGlobes(plant) {
  const { shape, spec, kept } = plant,
    [wide] = spec.crown;
  for (let k = 0; k < spec.globes; k++) {
    if (k > spec.globes * kept.pieces) break;
    const own = pieceOf(plant, k),
      { rng } = own,
      share = Math.sqrt(k / spec.globes),
      heading = k * TURN + rng() * 0.4,
      girth = spec.girth * lerp(1, 0.5, share) * lerp(0.85, 1.12, rng()),
      out = (wide - girth) * share,
      high = girth * spec.tall * lerp(0.9, 1.2, rng()),
      at = [Math.sin(heading) * out, 0, Math.cos(heading) * out],
      colour = greenOf(own, rng()),
      flower = rng(),
      broad = girth * kept.broad ** 0.5,
      steps = kept.fine ? 6 : 2,
      path = [[at[0], -high * 0.35, at[2]]],
      radii = [broad * 0.8],
      light = [0.12];
    for (let j = 1; j <= steps; j++) {
      const a = (j / steps) * Math.PI * 0.5; // from its broadest, at the ground, to its sunken crown
      path.push([at[0], j === steps ? high * 0.95 : high * Math.sin(a), at[2]]);
      radii.push(j === steps ? 0 : broad * Math.cos(a) ** 0.8);
      light.push(lerp(0.42, 0.9, j / steps));
    }
    ribbed(own, {
      path,
      radii,
      colour,
      colours: path.map((_, j) => mixed(spec.old, colour, Math.min(1, 0.45 + j * 0.3))),
      light,
      spineRows: 1,
    });
    if (!kept.fine || flower > spec.bloom.share) continue;
    for (let j = 0; j < 2; j++)
      shape.floret({
        at: [at[0] + (rng() - 0.5) * girth * 0.6, high * 0.96, at[2] + (rng() - 0.5) * girth * 0.6],
        up: unit([(rng() - 0.5) * 0.6, 1, (rng() - 0.5) * 0.6]),
        petals: 9,
        length: 0.024,
        width: 0.0055,
        cup: 0.6,
        heart: 0.005,
        colour: spec.bloom.colour,
        heartColour: spec.spineColour,
      });
  }
}
