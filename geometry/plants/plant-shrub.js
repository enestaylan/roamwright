/**
 * Shrubs grown from the root: stems that fork into boughs, boughs into twigs, and on the twigs leaves in their order, spines, buds
 * and flowers, over a crown with gaps in it, dead wood among the living and litter or blown sand at the foot. A kind is a row of
 * numbers (`geometry/plants/shrub-kinds.js`), so a world adds its own. Far off the same crown stands in fewer, larger leaves on its
 * boughs. Drawn by `rendering/plants/plant-material.js`. Worker-safe.
 *
 * ```js
 * const bush = shrubGeometry(SHRUBS.thorn, { seed: 7 });
 * const far = shrubGeometry(SHRUBS.thorn, { seed: 7, far: true });
 * ```
 *
 * @level whole
 * @need a thorn bush, a hedge or a bramble
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, clamp, lerp } from '../../math/numbers/scalar.js';
import { cross, mixed, moved, unit } from '../../math/numbers/vectors.js';
import { growCords } from './shrub-cords.js';
import {
  DARK_MASS_PART,
  DRIFT_LIGHT,
  DRIFT_PART,
  MASS_PART,
  SPRAY_APART,
  createPlantShape,
  direction,
  limberOf,
  linear,
} from './plant-parts.js';

const WAY = {
  // where the ends of the boughs stand: over a dome, over a box's top and sides, or on top of a sheaf of whips
  dome(k, n, rng) {
    const tilt = Math.acos(1 - 1.02 * ((k + 0.5) / n)),
      heading = k * 2.399 + rng() * 0.3;
    return [Math.sin(tilt) * Math.sin(heading), Math.max(0.04, Math.cos(tilt)), Math.sin(tilt) * Math.cos(heading)];
  },
  box(k, n, rng) {
    const over = rng(),
      along = ((k * 0.618) % 1) * 2 - 1,
      side = k % 2 ? 1 : -1;
    // a third on its top, the others down its two faces
    return over < 0.34
      ? [along, lerp(0.86, 1, rng()), (rng() * 2 - 1) * 0.8]
      : [along, lerp(0.06, 0.92, rng()), side * lerp(0.82, 1, rng())];
  },
  whips(k, n, rng) {
    const out = Math.sqrt((k + 0.5) / n),
      heading = k * 2.399 + rng() * 0.3;
    return [Math.sin(heading) * out, lerp(1, 0.72, out * out) * lerp(0.78, 1, rng()), Math.cos(heading) * out];
  },
};

/**
 * A crown's own outline: it bulges where a stem had light and falls back between two, so that no bush is a dome.
 * @param {object} spec
 * @param {number} seed
 * @returns {(heading: number) => number} How far out it stands at a heading, beside its middle size. A length of hedge has none.
 */
function lobesOf({ build, ragged, shorn }, seed) {
  if (build === 'box') return () => 1;
  const own = mulberry32(seed + 2),
    [first, second, third] = [own() * TAU, own() * TAU, own() * TAU],
    deep = ragged * (1 - shorn);
  return heading =>
    1 + deep * (0.52 * Math.sin(2 * heading + first) + 0.4 * Math.sin(3 * heading + second) + 0.24 * Math.sin(5 * heading + third));
}

/**
 * The plan both versions of a shrub are grown on: its stems, and its boughs with the ends their twigs spring from.
 * @param {object} spec
 * @param {() => number} rng
 * @param {(heading: number) => number} lobe - {@link lobesOf}.
 */
function planOf(spec, rng, lobe) {
  const [wide, tall, deep] = spec.crown,
    box = spec.build === 'box',
    // the stems: a hedge's in a row, others' out of one root
    stems = Array.from({ length: spec.stems }, (_, k) => {
      const heading = k * 2.399 + rng() * 0.5,
        foot = box
          ? [((k + 0.5) / spec.stems - 0.5) * 2 * wide * 0.92, 0, (rng() - 0.5) * 0.16]
          : [Math.sin(heading) * spec.girth * 2, 0, Math.cos(heading) * spec.girth * 2],
        out = box ? 0.18 : spec.build === 'whips' ? 0.2 : lerp(0.22, 0.5, rng()),
        head = [foot[0] + Math.sin(heading) * wide * out, tall * lerp(0.34, 0.52, rng()), foot[2] + Math.cos(heading) * deep * out],
        knee = mixed(foot, head, 0.5);
      knee[0] += (rng() - 0.5) * wide * 0.12;
      knee[2] += (rng() - 0.5) * deep * 0.12;
      return { foot, knee, head };
    }),
    boughs = Array.from({ length: spec.boughs }, (_, k) => {
      const way = WAY[spec.build](k, spec.boughs, rng),
        // an uneven outline: some shoots stand out of the crown and others leave a hollow; one in three fills it from within
        reach = (1 - spec.ragged * lerp(-0.35, 1, rng())) * (box || k % 3 ? 1 : lerp(0.5, 0.8, rng())) * lobe(Math.atan2(way[0], way[2])),
        end = [way[0] * wide * reach, tall * (spec.lift + way[1] * (1 - spec.lift) * reach), way[2] * deep * reach],
        // it springs from the stem that stands nearest its end
        stem = stems.reduce((best, one) =>
          Math.hypot(one.head[0] - end[0], one.head[2] - end[2]) < Math.hypot(best.head[0] - end[0], best.head[2] - end[2]) ? one : best,
        ),
        high = clamp(end[1] / tall, 0, 1),
        t = lerp(0.12, 1, high) * lerp(0.75, 1, rng()),
        from = t < 0.5 ? mixed(stem.foot, stem.knee, t * 2) : mixed(stem.knee, stem.head, t * 2 - 1),
        outward = unit([way[0], Math.max(way[1], 0.15) + 0.25, way[2]]),
        // the twigs begin a twig's length short of the crown's edge
        long = Math.hypot(end[0] - from[0], end[1] - from[1], end[2] - from[2]),
        fork = mixed(from, end, clamp(1 - (spec.twig * 0.75) / (long || 1), 0.25, 0.9));
      return { from, fork, end, outward, high, dead: rng() < spec.dead, shade: lerp(0.4, 0.96, high) * (0.55 + 0.45 * Math.min(1, reach)) };
    });
  return { stems, boughs };
}

const WHIPPY = 0.7, // how stiff a sheaf of whips is beside boughs that fork and hold each other up
  CORD_INSIDE = 0.8, // how far out the shaded inside of a crown of cords lies beside its coat
  SPRAY_LOOSE = 0.2; // of its breadth, how far a spray of leaves swings by itself
const CORD_SPRAY = 0.02; // metres of a leaf the shader draws on the far sprays of a shrub of cords: a few of its shoots' ends together

/**
 * @param {object} spec - One of `SHRUBS` (`geometry/plants/shrub-kinds.js`), or a world's own.
 * @param {object} [options]
 * @param {number} [options.seed=5] - The same seed grows the same shrub, near and far.
 * @param {boolean} [options.far=false] - The far version: a twentieth of the triangles over the same crown.
 * @param {boolean} [options.distant=false] - For where it is a few pixels high: a third of the far version, of the same outline and tone.
 * @returns {import('three').BufferGeometry} In the layout of `geometry/plants/plant-parts.js`, its root at the origin.
 */
export function shrubGeometry(spec, { seed = 5, distant = false, far = distant } = {}) {
  const rng = mulberry32(seed),
    shape = createPlantShape({ sway: limberOf(spec.crown[1], spec.girth, spec.build === 'whips' ? WHIPPY : 1) }),
    lobe = lobesOf(spec, seed),
    { stems, boughs } = planOf(spec, rng, lobe),
    [wide, tall, deep] = spec.crown,
    greens = spec.greens.map(linear),
    [oldWood, youngWood] = spec.wood.map(linear),
    bleached = youngWood.map(v => Math.min(1, v * 1.5)),
    greenAt = () => greens[(rng() * greens.length) | 0].map(v => v * lerp(0.86, 1.14, rng()));
  for (const { foot, knee, head } of stems) {
    const under = [foot[0], -0.06, foot[2]], // its foot is in the ground, so that a slope never shows it
      wood = { sides: 3, colour: oldWood, endColour: youngWood, light: 0.15, endLight: 0.4 };
    // a sheaf of whips hides its stems but for their feet
    if (far && spec.build === 'whips')
      shape.stalk([under, knee], [spec.girth * 0.8, spec.girth * 0.3], { colours: [oldWood, greens[0]], tint: 0, light: [0.1, 0.4] });
    else if (far) shape.stalk([under, head], [spec.girth, spec.girth * 0.6], { colour: oldWood, tint: 0, light: [0.1, 0.4] });
    else {
      shape.tube(under, knee, spec.girth, spec.girth * 0.75, wood);
      shape.tube(knee, head, spec.girth * 0.75, spec.girth * 0.4, { ...wood, light: 0.4, endLight: 0.6 });
    }
  }
  const broader = distant ? 1.6 : 1, // what is left of its sprays covers what they all did
    leafLong = spec.cords && far ? CORD_SPRAY : (spec.cluster ?? spec.leaf[0]) * (far ? 1.3 : 1); // of the leaves the shader draws
  // Far off fewer sprays and shoots stand out from the crown's inside, so that inside is fuller: it is what keeps the outline
  const core = far && !spec.cords ? Math.max(spec.core, Math.min(0.88, spec.core * (distant ? 1.42 : 1.26))) : spec.core,
    skin = spec.cords ? CORD_INSIDE : 1;
  let sprays = 0;
  boughs.forEach((bough, k) => {
    if (spec.cords) return; // its branches are the crown itself
    if (!distant || k % 3 === 1) (far ? farBough : nearBough)(bough);
  });

  const box = spec.build === 'box';
  if (spec.core) inside();
  // the sprays that close the crown over its inside, far off fewer and broader
  if (spec.core)
    for (let k = 0, n = Math.round(spec.sprays * (distant ? 0.17 : far ? 0.44 : 1)); k < n; k++) {
      const share = rng(),
        size = Math.min(wide ** 0.5, tall * 1.8) * lerp(0.13, 0.24, rng()) * (far ? 1.4 * broader : 1) * (1 - 0.5 * spec.shorn),
        [at, outward] = onCore(
          // a hedge's sprays are on its two long sides and top, and one in eight on its ends
          box ? Math.atan(rng() * 2 - 1) + (k % 2) * Math.PI + (k % 16 < 2 ? Math.PI / 2 : 0) : rng() * TAU,
          box ? rng() : Math.sqrt(rng()) * 0.96,
          far ? 1 + 0.16 * share : 1.05 + 0.5 * share * (1 - 0.86 * spec.shorn),
        );
      spray(at, outward, size, 0.16 + 0.3 * share + 0.5 * (at[1] / tall));
    }
  if (spec.cords) growCords(spec, { seed, far, distant, shape, rng, greens, wood: youngWood, onCore, spray });
  // Small sprays within an open crown: no more is seen of them than that it is not empty.
  for (let k = 0, n = spec.core ? 0 : Math.round(spec.heart * (distant ? 0.08 : far ? 0.25 : 1)); k < n; k++) {
    const share = rng() * 0.62, // how far out it lies, and so how much light it has
      [at, outward] = onCore(rng() * TAU, Math.sqrt(rng()), 1 + share);
    spray(at, outward, leafLong * lerp(2, 3.4, rng()) * broader, 0.1 + 0.42 * share + 0.28 * (at[1] / tall));
  }
  if (!far) {
    for (let k = 0; k < (spec.litter ?? 0); k++) {
      const heading = rng() * TAU,
        out = lerp(0.2, 1.05, rng()),
        size = Math.max(spec.leaf[0], 0.03) * lerp(0.8, 1.3, rng());
      shape.leaf({
        at: [Math.sin(heading) * out * wide, 0.006, Math.cos(heading) * out * deep],
        way: direction(rng() * TAU, 1.5),
        length: size,
        width: size * 0.3,
        colour: linear(0x7d6443).map(v => v * lerp(0.7, 1.2, rng())),
        tint: 0,
        light: 0.4,
        slack: 0,
      });
    }
  }
  if (spec.drift !== undefined && !distant) drift(linear(spec.drift));
  return shape.geometry(tall);

  // A point of the crown's dark inside and the way it faces: by its heading, by how far down from the top (0) to the foot (1) it
  // lies, and by a share of the core's own reach.
  function onCore(heading, down, share) {
    const reach = (core || 0.4) * share,
      sx = Math.sin(heading),
      sz = Math.cos(heading);
    if (box) {
      // a length of hedge is square, runs its whole length, and is as broad at its foot as at its top
      const square = 1 / Math.max(Math.abs(sx), Math.abs(sz)),
        out = Math.min(1, down * 2.5),
        up = Math.min(1, (1 - down) / 0.6);
      return [
        [sx * square * wide * (0.72 + 0.16 * share), tall * up * reach, sz * square * out * deep * reach],
        unit([sx * out * 0.3, 1 - out * 0.8, sz * out]),
      ];
    }
    const own = lobe(heading),
      // its top is no smoother than its sides, and yet one at its middle
      up = Math.cos(down * Math.PI * 0.5) * (1 + (own - 1) * Math.min(1, down * 1.6)),
      // a dome's sides fall steeply, and draw in a little at the ground
      out = own * Math.sin(Math.min(1, down * 1.35) * Math.PI * 0.5) * (1 - (0.24 * Math.max(0, down - 0.7)) / 0.3);
    return [
      [sx * out * wide * reach, tall * (0.02 + 0.98 * up * Math.min(1, reach * 1.15)), sz * out * deep * reach],
      unit([sx * out, up * 0.8 + 0.1, sz * out]),
    ];
  }
  // The crown's shaded inside: a crumpled skin on which the shader draws leaves in the dark, a corner of its own on every facet.
  function inside() {
    const own = mulberry32(seed + 1),
      facet = (distant ? 0.85 : far ? 0.42 : 0.24) * Math.min(1, wide),
      round = clamp(Math.round((box ? 4 * (wide + deep) : TAU * wide * core) / facet), 7, 40),
      rows = clamp(Math.round((tall * core * 1.4) / facet), 3, 7),
      hull = Array.from({ length: rows + 1 }, (_, j) =>
        Array.from({ length: round }, (_, k) => {
          const turn = (k + (j % 2) * 0.5 + (own() - 0.5) * 0.5) / round,
            // a box's long sides take their share of the facets
            heading = box ? Math.PI * Math.floor(turn * 2) + Math.atan(((turn * 2) % 1) * 2.3 - 1.15) : turn * TAU,
            [point] = onCore(heading, clamp((j + (j && j < rows ? own() - 0.5 : 0) * 0.6) / rows, 0, 1), skin * lerp(0.84, 1.16, own()));
          if (j === rows) point[1] = -0.04;
          return point;
        }),
      ),
      at = (j, k) => hull[j][k % round],
      face = (first, second, third) => {
        const along = unit(second.map((v, i) => v - first[i])),
          side = third.map((v, i) => v - first[i]),
          run = side.reduce((sum, v, i) => sum + v * along[i], 0),
          up = Math.hypot(...side.map((v, i) => v - along[i] * run)),
          from = own() * 90,
          lie = [
            [0, 0],
            [Math.hypot(...second.map((v, i) => v - first[i])), 0],
            [run, up],
          ],
          colour = greens[0].map(v => v * lerp(0.72, 0.9, own()));
        shape.triangle(
          ...[first, second, third].map((p, i) =>
            shape.vertex(p, unit([p[0] / wide, 0.25 + p[1] / tall, p[2] / deep]), colour, {
              tint: spec.tint,
              part: DARK_MASS_PART,
              off: [from + lie[i][0] / leafLong, lie[i][1] / leafLong],
              light: (distant ? 0.2 : 0.06) + (distant ? 0.42 : 0.3) * clamp(p[1] / tall, 0, 1), // distant, fewer sprays lie over it
            }),
          ),
        );
      };
    for (let j = 0; j < rows; j++)
      for (let k = 0; k < round; k++) {
        if (j) face(at(j, k), at(j + 1, k), at(j, k + 1));
        face(at(j, k + 1), at(j + 1, k), at(j + 1, k + 1));
      }
  }
  // A spray `size` metres in radius about `at`, facing about `outward`: one flat patch, on which the shader draws its leaves. A plume is
  // drawn out along its way and lies over those below it, as the boughs of what spreads do.
  function spray(at, outward, size, light, flower = null, plume = null) {
    const radius = clamp(Math.round(size / leafLong), 2, SPRAY_APART / 2 - 2),
      half = radius * leafLong,
      face = unit(outward.map((v, i) => v + (plume && i === 1 ? 0.7 : 0) + (rng() - 0.5) * (far ? 0.4 : 1.1) * (1 - 0.8 * spec.shorn))),
      turn = rng() * TAU,
      across = unit(
        plume
          ? cross(plume.way, face)
          : [face[2] * Math.cos(turn) + face[1] * Math.sin(turn), -face[0] * Math.sin(turn), -face[0] * Math.cos(turn) + 1e-3],
      ),
      over = cross(face, across),
      long = plume?.long ?? 1,
      // its leaves fill the round within the patch: that round rests on the ground at the lowest
      middle = [at[0], Math.max(at[1], Math.hypot(across[1], over[1]) * half * 0.9), at[2]],
      number = (sprays++ % 97) + 1,
      own = greenAt(),
      colour = flower ?? own.map((v, i) => lerp(v, greens[0][i], 0.45)), // neighbours differ, and yet are of one bush
      corner = [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(([x, y]) => {
        const p = middle.map((v, i) => v + (across[i] * x + over[i] * y * long) * half);
        return shape.vertex(p, unit([outward[0] + across[0] * x * 0.3, outward[1] + 0.25, outward[2] + across[2] * x * 0.3]), colour, {
          tint: flower ? 0 : spec.tint,
          part: MASS_PART,
          off: [x * radius + number * SPRAY_APART, y * radius + radius * SPRAY_APART],
          light: clamp(light + over[1] * y * 0.12, 0.05, 0.98),
          loose: SPRAY_LOOSE * half,
        });
      });
    shape.triangle(corner[0], corner[1], corner[2]);
    shape.triangle(corner[0], corner[2], corner[3]);
  }
  // A bough and the spray of twigs at its end, each with its leaves by turns to either side (or in pairs), its spines and flowers.
  function nearBough({ from, fork, end, outward, dead, shade }) {
    const part = shape.newPart(),
      sag = mixed(from, fork, 0.55);
    sag[1] += spec.twig * (spec.build === 'whips' ? 0.02 : 0.12);
    const wood = dead ? bleached : youngWood;
    shape.stalk([from, sag, fork], [spec.girth * 0.42, spec.girth * 0.32, spec.girth * 0.24], {
      colour: wood,
      tint: 0,
      part,
      light: [0.3, shade],
    });
    for (let s = 0; s < spec.spray; s++) {
      const aim = s
          ? unit([
              end[0] - fork[0] + (rng() - 0.5) * spec.twig,
              end[1] - fork[1] + (rng() - 0.3) * spec.twig * 0.9,
              end[2] - fork[2] + (rng() - 0.5) * spec.twig,
            ])
          : unit([end[0] - fork[0], end[1] - fork[1], end[2] - fork[2]]),
        long = spec.twig * lerp(0.7, 1.15, rng()),
        side = unit([aim[2], (rng() - 0.5) * 0.6, -aim[0]]),
        joints = spec.zigzag ? 3 : 2,
        points = [fork];
      for (let k = 1; k <= joints; k++) {
        const last = points[k - 1],
          turn = spec.zigzag * (k % 2 ? 1 : -1),
          way = unit([0, 1, 2].map(i => aim[i] + side[i] * turn + (i === 1 ? -0.12 * spec.droop * k : 0)));
        points.push(moved(last, way, long / joints));
      }
      const thick = spec.girth * 0.2;
      shape.stalk(
        points,
        points.map((_, k) => thick * (1 - (0.65 * k) / joints)),
        {
          colour: dead ? bleached : spec.build === 'whips' ? greens[0] : youngWood,
          tint: 0,
          part,
          light: [shade * 0.8, Math.min(0.98, shade + 0.1)],
        },
      );
      const along = t => {
        const at = clamp(t, 0, 0.999) * joints,
          k = Math.floor(at);
        return mixed(points[k], points[k + 1], at - k);
      };
      if (spec.spines)
        for (let k = 1; k <= joints; k++) {
          const way = unit([0, 1, 2].map(i => side[i] * (k % 2 ? 1 : -1) + aim[i] * 0.7 + (rng() - 0.5) * 0.5));
          shape.stalk([points[k], moved(points[k], way, spec.spines * lerp(0.7, 1.5, rng()))], [thick * 0.55, 0], {
            colour: bleached,
            tint: 0,
            part,
            light: 0.95,
          });
        }
      if (!dead) twigLeaves(along, aim, side, outward, shade);
      if (spec.bloom && !dead && rng() < spec.bloom.share) flowers(points[joints], along, outward);
    }
  }
  function twigLeaves(along, aim, side, outward, shade) {
    const [length, width] = spec.leaf,
      over = unit([aim[1] * side[2] - aim[2] * side[1], aim[2] * side[0] - aim[0] * side[2], aim[0] * side[1] - aim[1] * side[0]]);
    for (let k = 0; k < spec.leaves; k++) {
      const t = 0.12 + (0.88 * (k + 0.5)) / spec.leaves,
        angle = spec.order === 2 ? (k % 2) * Math.PI + (k >> 1) * (Math.PI / 2) : k * 2.4,
        away = [0, 1, 2].map(i => side[i] * Math.cos(angle) + over[i] * Math.sin(angle)),
        way = unit([0, 1, 2].map(i => away[i] + aim[i] * 0.55 + outward[i] * 0.35)),
        size = lerp(1.05, 0.72, t) * lerp(0.8, 1.2, rng());
      shape.leaf({
        at: along(t),
        way,
        up: outward,
        length: length * size,
        width: width * size,
        droop: spec.droop,
        fold: spec.fold,
        lengths: spec.lengths,
        colour: greenAt(),
        tint: spec.tint,
        light: Math.min(0.98, shade * lerp(0.8, 1.05, t)),
        outward,
        soft: 0.62,
      });
    }
  }
  function flowers(at, along, outward) {
    const { petals, length, width } = spec.bloom,
      colour = linear(spec.bloom.colour);
    for (let k = 0; k < 3; k++)
      shape.floret({
        at: k ? along(1 - k * 0.2) : at,
        up: unit([outward[0] + (rng() - 0.5), outward[1] + rng() * 0.5, outward[2] + (rng() - 0.5)]),
        petals,
        length,
        width,
        cup: 0.4,
        colour,
        light: 0.96,
      });
  }
  // Far off each bough bears its leaves as one spray, or, where they are few and small, as one leaf that covers as much.
  function farBough({ from, fork, end, outward, dead, shade }) {
    const part = shape.newPart();
    if (dead || rng() < 0.3 || spec.build === 'whips' || spec.zigzag > 0)
      shape.stalk([from, end], [spec.girth * 0.34, spec.girth * 0.12], {
        colour: dead ? bleached : spec.build === 'whips' ? greens[0] : youngWood,
        tint: 0,
        part,
        light: [0.3, shade],
      });
    if (spec.bloom && !dead && rng() < spec.bloom.share) {
      const size = 2 * spec.bloom.length; // a twig's few flowers together
      shape.leaf({
        at: end,
        way: unit([outward[0] * 0.4, 1, outward[2] * 0.4]),
        length: size,
        width: size * 0.3,
        colour: linear(spec.bloom.colour),
        tint: 0,
        light: 0.95,
      });
    }
    if (dead || spec.build === 'whips') return; // what leaves a whip has are too small to show
    if (spec.core && rng() < 0.45) return;
    if (!spec.sparse)
      return spray(
        mixed(fork, end, rng()),
        outward,
        (spec.core ? 0.95 : 0.62) * spec.twig ** 0.5 * lerp(0.2, 0.34, rng()) * broader,
        shade,
      );
    const way = unit([outward[0] + (rng() - 0.5), outward[1] + rng() * 0.5, outward[2] + (rng() - 0.5)]),
      length = broader * Math.sqrt((spec.spray * spec.leaves * spec.leaf[0] * spec.leaf[1] * 1.5) / 0.4);
    shape.leaf({
      at: moved(end, way, -length * 0.4),
      way,
      up: outward,
      length,
      width: length * 0.4,
      colour: greenAt(),
      tint: spec.tint,
      light: shade,
      outward,
      soft: 0.75,
    });
  }
  // Sand blown up against the foot: a low tongue that tapers downwind, which the material turns to the world's wind and
  // frays into grains toward its rim, so that it has no line about it.
  function drift(colour) {
    const round = 10,
      put = (a, share, y) => {
        const lee = Math.cos(a) > 0,
          x = Math.cos(a) * (lee ? wide * 1.1 : wide * 0.5) * share + wide * 0.1,
          z = Math.sin(a) * wide * (lee ? 0.42 + 0.2 * Math.sin(a) ** 2 : 0.55) * share;
        // the shader frays it into grains toward its rim, by its place in metres and by its light, which says how far out it is
        return shape.vertex([x, y, z], unit([x * 0.1, 1, z * 0.14]), colour, {
          tint: 0.4,
          part: DRIFT_PART,
          off: [x, z],
          light: DRIFT_LIGHT[0] + (DRIFT_LIGHT[1] - DRIFT_LIGHT[0]) * share,
        });
      },
      crest = put(0, 0, tall * 0.08),
      [slope, rim] = [
        [0.5, tall * 0.055],
        [1, 0.022],
      ].map(([share, y]) => Array.from({ length: round }, (_, k) => put((k / round) * TAU, share, y)));
    for (let k = 0; k < round; k++) {
      const next = (k + 1) % round;
      shape.triangle(crest, slope[next], slope[k]);
      shape.triangle(slope[k], slope[next], rim[next]);
      shape.triangle(slope[k], rim[next], rim[k]);
    }
  }
}
