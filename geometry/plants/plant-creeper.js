/**
 * What climbs and what hangs, each by its own habit: ivy that creeps up a wall by its rootlets, forking as it goes, its leaves laid
 * over one another like slates to face the light; a trailer that falls over an edge; what winds round a pole, always the same way; and
 * a vine on its stake, an old bent trunk with this year's canes. A kind is a row of numbers (`geometry/plants/creeper-kinds.js`). Drawn by
 * `rendering/plants/plant-material.js`. Worker-safe.
 *
 * ```js
 * const ivy = creeperGeometry(CREEPERS.ivy);
 * ```
 *
 * @level whole
 * @need ivy up a wall, or flowers that hang from a balcony
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, lerp } from '../../math/numbers/scalar.js';
import { moved, unit } from '../../math/numbers/vectors.js';
import { createPlantShape, linear } from './plant-parts.js';

// Of what grows close by, one leaf in `each` is kept at a detail, drawn so much `broad`er; `lobes`: whether a leaf has its points
const KEPT = Object.freeze([
    Object.freeze({ each: 1, broad: 1, lobes: true, stems: 1 }),
    Object.freeze({ each: 2.3, broad: 1.6, lobes: true, stems: 0.5 }),
    Object.freeze({ each: 5.5, broad: 2.7, lobes: false, stems: 0 }),
  ]),
  STEP = 0.052, // metres of a wall climber's stem between two leaves
  UNDER = -0.08; // metres its feet stand in the ground
const varied = (colour, rng, least = 0.82, most = 1.18) => {
  const v = lerp(least, most, rng());
  return colour.map(c => c * v);
};

// One leaf of the kind.
function leafOf(shape, spec, kept, rng, { at, way, up, size, light, part }) {
  const colour = varied(spec.leafColours[(rng() * spec.leafColours.length) | 0], rng),
    look = {
      at,
      way,
      up,
      length: spec.leaf[0] * size * kept.broad,
      width: spec.leaf[1] * size * kept.broad,
      colour,
      tipColour: colour.map(v => v * 1.12),
      tint: spec.tint ?? 0.35,
      light,
      part,
    };
  if (spec.notch && kept.lobes) shape.lobedLeaf({ ...look, notch: spec.notch, fold: 0.12 });
  else if (spec.leaflets && kept.each === 1) {
    const { width, length } = look,
      side = unit([way[2], 0, -way[0]]);
    for (const s of [-1, 0, 1])
      shape.leaf({
        ...look,
        at: moved(at, way, s ? 0 : length * 0.3),
        way: unit([0, 1, 2].map(i => way[i] * (s ? 0.5 : 1) + side[i] * s)),
        length: length * 0.72,
        width: width * 0.66,
        widest: 0.38,
      });
  } else shape.leaf({ ...look, widest: 0.36 });
}

// Keeps one in `each` of what it is asked about, evenly.
const oneIn = each => {
  let due = 0;
  return () => {
    due += 1;
    if (due < each) return false;
    due -= each;
    return true;
  };
};

// Leaves by turns up a strand wound round a pole of `radius` from `from` to `to` metres, against the sun as nearly all that twine do.
function wind(shape, spec, kept, rng, { x = 0, z = 0, radius, from, to, start, pitch, wood }) {
  const turnAt = y => start - ((y - from) / pitch) * TAU,
    on = (y, r) => [x + Math.sin(turnAt(y)) * r, y, z + Math.cos(turnAt(y)) * r],
    keep = oneIn(kept.each),
    part = shape.newPart();
  if (kept.stems) {
    const steps = Math.max(3, Math.round(((to - from) / pitch) * 7 * kept.stems)),
      points = Array.from({ length: steps + 1 }, (_, k) => on(lerp(from, to, k / steps), radius + 0.004));
    shape.stalk(
      points,
      points.map((_, k) => spec.girth * lerp(1, 0.4, k / steps)),
      { colour: wood, tint: 0.2, part, light: [0.2, 0.85] },
    );
  }
  const gap = pitch / spec.perTurn;
  for (let y = from + gap, k = 0; y < to; y += gap, k++) {
    if (!keep()) continue;
    const a = turnAt(y) + (k % 2 ? 0.5 : -0.5) + (rng() - 0.5) * 0.9,
      out = [Math.sin(a), 0, Math.cos(a)],
      stand = lerp(0.03, spec.reach, rng()),
      at = moved(on(y, radius + 0.004), unit([out[0], 0.35, out[2]]), stand);
    if (kept.each === 1) shape.stalk([on(y, radius + 0.004), at], [0.0009, 0.0006], { colour: spec.leafColours[0], part, light: 0.6 });
    leafOf(shape, spec, kept, rng, {
      at,
      way: unit([out[0], lerp(-0.75, -0.1, rng()), out[2]]),
      up: unit([out[0] * 0.6, 1, out[2] * 0.6]),
      size: lerp(0.7, 1.1, rng()) * lerp(1.1, 0.6, (y - from) / (to - from)),
      light: lerp(0.4, 0.96, (y / to) * 0.7 + rng() * 0.3),
      part,
    });
  }
  return on;
}

const GROW = {
  // Up a wall that is the plane z = 0, seen from +z.
  wall(shape, spec, kept, rng) {
    const wood = linear(spec.wood),
      [half, high] = spec.over,
      keep = oneIn(kept.each),
      crest = Array.from({ length: 7 }, () => lerp(0.55, 1, rng())), // how high it has got, by where along the wall
      topAt = x => {
        const t = ((x / half + 1) / 2) * 6,
          k = Math.min(5, Math.max(0, Math.floor(t)));
        return high * lerp(crest[k], crest[k + 1], t - k);
      },
      tips = Array.from({ length: spec.stems }, (_, k) => ({
        x: ((k + rng()) / spec.stems - 0.5) * 1.5 * half,
        y: UNDER,
        aim: (rng() - 0.5) * 0.7,
        girth: spec.girth,
        order: 0,
      }));
    let left = spec.leaves;
    while (tips.length && left > 0) {
      const tip = tips.shift(),
        part = shape.newPart(),
        run = [[tip.x, tip.y, 0.008]];
      let { x, y, aim } = tip,
        side = 1,
        end = null;
      for (let step = 0; step < (tip.order ? spec.shoot : 60) && left > 0; step++) {
        aim = (aim + (rng() - 0.5) * 0.55) * 0.94; // it wanders, and turns back up toward the light
        x += Math.sin(aim) * STEP;
        y += Math.cos(aim) * STEP;
        if (Math.abs(x) > half || y > topAt(x)) break;
        if (step % (kept.stems === 1 ? 2 : 5) === 1) run.push([x, y, 0.006 + 0.01 * rng()]);
        else end = [x, y, 0.01];
        if (tip.order < 2 && rng() < spec.forks)
          tips.push({ x, y, aim: aim + (rng() < 0.5 ? -1 : 1) * lerp(0.6, 1.4, rng()), girth: spec.girth * 0.55, order: tip.order + 1 });
        side = -side;
        left--;
        if (!keep()) continue;
        const stand = lerp(0.018, spec.reach, rng()), // the leaf-stalk lifts it clear of its neighbours
          at = [x + side * lerp(0.01, 0.045, rng()), y + 0.012, stand],
          deep = 1 - stand / spec.reach;
        if (y < 0.04) continue;
        // its stalk, a splinter that widens to the leaf
        if (kept.stems === 1 && stand > 0.03)
          shape.stalk([[x, y, 0.008], at], [0, 0.0011], { colour: spec.leafColours[0], part, light: 0.4 });
        leafOf(shape, spec, kept, rng, {
          at,
          way: unit([side * lerp(0.1, 0.9, rng()), -lerp(0.35, 1, rng()), lerp(0.12, 0.5, rng())]),
          up: unit([side * 0.15 * rng(), lerp(0.25, 0.8, rng()), 1]),
          size: lerp(0.62, 1.12, rng()) * (tip.order ? 0.88 : 1),
          light: lerp(0.95, 0.42, deep * 0.8) * lerp(0.8, 1, y / high),
          part,
        });
      }
      if (end && end[1] !== run.at(-1)[1]) run.push(end); // to its last leaf
      if (kept.stems && run.length > 1)
        shape.stalk(
          run,
          run.map((_, k) => tip.girth * lerp(1, 0.4, k / (run.length - 1))),
          { colour: wood, tint: 0, part, light: 0.35 },
        );
    }
  },

  // Over an edge along x at y = 0 and down: longest in the middle of its root, tapering to young tips.
  hang(shape, spec, kept, rng) {
    const wood = linear(spec.wood),
      [half, high] = spec.over,
      keep = oneIn(kept.each);
    for (let k = 0; k < spec.stems; k++) {
      const x = ((k + rng()) / spec.stems - 0.5) * 2 * half,
        long = high * lerp(0.28, 1, rng() ** 0.8) * (1 - 0.4 * Math.abs(x / half) ** 2),
        part = shape.newPart(),
        phase = rng() * TAU,
        swing = lerp(0.015, 0.05, rng()),
        out = lerp(0.05, 0.16, rng()),
        at = t => [
          x + Math.sin(phase + t * long * 5) * swing * t,
          0.02 + 0.05 * Math.sin(Math.min(1, t * 8) * Math.PI) - long * Math.max(0, t - 0.06),
          out * Math.min(1, t * 9) + 0.012 * Math.sin(phase + t * 9),
        ];
      if (kept.stems) {
        const steps = kept.stems === 1 ? 7 : 3,
          points = Array.from({ length: steps + 1 }, (_, i) => at((i / steps) ** 1.5));
        shape.stalk(
          points,
          points.map((_, i) => spec.girth * lerp(1, 0.4, i / steps)),
          { colour: wood, tint: 0.2, part, light: [0.5, 0.8] },
        );
      }
      for (let d = 0.02, side = 1; d < long; d += spec.gap) {
        side = -side;
        if (!keep()) continue;
        const t = d / long,
          a = side * 1.1 + (rng() - 0.5) * 1.4;
        leafOf(shape, spec, kept, rng, {
          at: at(t),
          way: unit([Math.sin(a), lerp(-0.9, -0.2, rng()), Math.cos(a) * 0.9 + 0.25]),
          up: unit([0, 0.7, 1]),
          size: lerp(1.1, 0.5, t) * lerp(0.8, 1.1, rng()),
          light: lerp(0.5, 0.95, rng()),
          part,
        });
      }
    }
  },

  // Wound up a pole of its own, or round a post that stands there already (`pole` null).
  twine(shape, spec, kept, rng) {
    const wood = linear(spec.wood),
      [, high] = spec.over,
      radius = spec.pole?.radius ?? spec.about;
    if (spec.pole)
      shape.tube([0, UNDER * 2, 0], [(rng() - 0.5) * 0.06, high * 1.08, (rng() - 0.5) * 0.06], radius, radius * 0.7, {
        sides: kept.each === 1 ? 5 : 3,
        colour: linear(spec.pole.colour),
        light: 0.4,
        endLight: 0.8,
      });
    const paths = Array.from({ length: spec.stems }, (_, k) =>
      wind(shape, spec, kept, rng, {
        radius,
        from: UNDER * 0.5,
        to: high * lerp(0.78, 1, rng()),
        start: (k / spec.stems) * TAU + rng(),
        pitch: spec.pitch * lerp(0.85, 1.2, rng()),
        wood,
      }),
    );
    if (spec.flower && kept.each < 5)
      for (let k = 0, n = Math.round(spec.flowers / Math.sqrt(kept.each)); k < n; k++) {
        const y = lerp(0.3, 0.92, (k + rng()) / n) * high,
          p = paths[k % paths.length](y, radius),
          out = unit([p[0] + 1e-4, 0.12, p[2]]);
        shape.floret({
          at: moved(p, out, spec.reach * 0.95),
          up: unit([out[0], 0.35, out[2]]),
          petals: 5,
          length: spec.flower.size * kept.broad ** 0.5,
          width: spec.flower.size * 0.42,
          cup: 0.7,
          colour: linear(spec.flower.throat),
          tipColour: linear(spec.flower.colour),
          turn: rng(),
          light: 0.95,
        });
      }
    if (spec.pods && kept.each < 5)
      for (let k = 0, n = Math.round(spec.pods.count / kept.each ** 0.6); k < n; k++) {
        const y = lerp(0.22, 0.85, (k + rng()) / n) * high,
          p = paths[k % paths.length](y, radius + 0.05),
          long = spec.pods.long * lerp(0.6, 1.1, rng());
        shape.stalk(
          [p, [p[0] * 1.15, p[1] - long * 0.5, p[2] * 1.15], [p[0] * 1.1, p[1] - long, p[2] * 1.1]],
          [0.0015, 0.0058 * kept.broad ** 0.5, 0.001],
          { colour: varied(linear(spec.pods.colour), rng), tint: 0.2, light: 0.7 },
        );
      }
  },

  // A vine: its trunk grown against a stake, canes from its head tied up and falling over, grapes under the leaf.
  stake(shape, spec, kept, rng) {
    const wood = linear(spec.wood),
      green = linear(spec.cane),
      [half, high] = spec.over,
      keep = oneIn(kept.each),
      head = [(rng() - 0.5) * 0.08, high * 0.36, (rng() - 0.5) * 0.08],
      bark = shape.newPart(),
      sides = kept.stems === 1 ? 5 : 3,
      knees = [[0.03, UNDER, 0], [0.075, high * 0.14, 0.03], [0.01, high * 0.28, -0.035], head];
    for (let k = 0; k < 3; k++)
      shape.tube(knees[k], knees[k + 1], spec.girth * lerp(1.25, 1, k / 3), spec.girth * lerp(1.1, 1.15, k / 3), {
        sides,
        colour: varied(wood, rng),
        part: bark,
        light: 0.4,
        endLight: 0.55,
      });
    shape.tube([0, UNDER * 3, 0.045], [0.02, high, 0.05], 0.017, 0.013, {
      sides: 3,
      colour: linear(spec.stake),
      light: 0.35,
      endLight: 0.8,
    });
    for (let k = 0; k < spec.stems; k++) {
      const a = k * 2.399 + rng(),
        long = high * lerp(0.62, 0.95, rng()),
        reach = half * lerp(0.35, 1, rng()),
        // up along the stake, then over by its own weight
        along = t => [
          head[0] + Math.sin(a) * reach * t ** 1.5,
          head[1] + long * (lerp(1.35, 0.95, k / spec.stems) * t - 0.9 * t * t),
          head[2] + Math.cos(a) * reach * t ** 1.5,
        ],
        part = shape.newPart();
      if (kept.stems)
        shape.stalk([along(0), along(0.3), along(0.62), along(1)], [0.0048, 0.004, 0.003, 0.0012], {
          colours: [wood, green, green, green],
          tint: 0.2,
          part,
          light: [0.5, 0.9],
        });
      for (let share = 0.05, side = 1; share < 1; share += spec.gap / long) {
        side = -side;
        if (!keep()) continue;
        const from = along(share),
          b = a + side * 1.35 + (rng() - 0.5) * 0.9,
          stalk = lerp(0.04, spec.reach, rng()),
          at = [from[0] + Math.sin(b) * stalk, from[1] + stalk * 0.35, from[2] + Math.cos(b) * stalk];
        if (kept.stems === 1) shape.stalk([from, at], [0, 0.0013], { colour: green, tint: 0.2, part, light: 0.6 });
        leafOf(shape, spec, kept, rng, {
          at,
          way: unit([Math.sin(b), lerp(-0.85, -0.05, rng()), Math.cos(b)]),
          up: [0, 1, 0],
          size: lerp(1.1, 0.5, share) * lerp(0.8, 1.1, rng()),
          light: lerp(0.45, 0.97, share * 0.5 + rng() * 0.5),
          part,
        });
      }
    }
    if (!spec.fruit || kept.each > 5) return;
    for (let k = 0; k < spec.fruit.bunches; k++) {
      const a = k * 2.399 + 0.8,
        r = half * lerp(0.12, 0.42, rng()),
        top = [head[0] + Math.sin(a) * r, head[1] + high * lerp(0.02, 0.22, rng()), head[2] + Math.cos(a) * r],
        long = spec.fruit.long * lerp(0.7, 1.15, rng()),
        berry = spec.fruit.berry * kept.broad,
        part = shape.newPart(),
        n = Math.round(spec.fruit.berries / kept.each ** 1.4);
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n,
          turn = i * 2.399,
          wide = spec.fruit.long * 0.32 * (1 - t) ** 0.6,
          at = [top[0] + Math.sin(turn) * wide, top[1] - long * t, top[2] + Math.cos(turn) * wide];
        shape.stalk([[at[0], at[1] + berry, at[2]], at, [at[0], at[1] - berry, at[2]]], [berry * 0.35, berry, berry * 0.35], {
          colour: varied(linear(spec.fruit.colours[i % spec.fruit.colours.length]), rng),
          tint: 0,
          part,
          light: lerp(0.75, 0.5, t),
        });
      }
    }
  },
};

/**
 * One creeper. Against a wall it is a piece of growth `over` [half its breadth, its height] metres on the plane z = 0, facing +z; one
 * that hangs falls from an edge at y = 0; the others stand on the ground about the origin.
 * @param {object} spec - One of `CREEPERS` (`geometry/plants/creeper-kinds.js`), or a world's own.
 * @param {object} [options]
 * @param {number} [options.detail=0] - 0 close by, 2 far off.
 * @param {number} [options.seed=5] - The same seed grows the same plant.
 * @returns {import('three').BufferGeometry} In the layout of `geometry/plants/plant-parts.js`.
 */
export function creeperGeometry(spec, { detail = 0, seed = 5 } = {}) {
  const shape = createPlantShape({ sway: spec.sway }),
    grown = { ...spec, leafColours: spec.greens.map(linear) };
  GROW[spec.form](shape, grown, KEPT[detail], mulberry32(seed));
  return shape.geometry(spec.over[1]);
}
