/**
 * What grows in and beside water, each by its own habit: reed that carries its leaves up the culm under a drooping plume, reedmace
 * with sword leaves about a brown cob, rushes that are all round stems, sedge arching out of its stool, lilies lying on the
 * surface, and weed: living on the rocks between the tides, dead along the strand. A kind is a row of numbers
 * (`geometry/plants/marsh-kinds.js`). Drawn by `rendering/plants/plant-material.js`. Worker-safe.
 *
 * ```js
 * const reeds = marshGeometry(MARSH_PLANTS.reed, { seed: 4 });
 * ```
 *
 * @level whole
 * @need reeds at the edge of a pond
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, lerp } from '../../math/numbers/scalar.js';
import { moved, unit } from '../../math/numbers/vectors.js';
import { createPlantShape, direction, eachPart, linear, varied } from './plant-parts.js';

// How much of a plant each detail keeps, and how much broader what is left is drawn so that a bed keeps its cover.
const KEPT = Object.freeze([
  Object.freeze({ stems: 1, leaves: 1, broad: 1, bends: 4 }),
  Object.freeze({ stems: 0.7, leaves: 0.6, broad: 1.45, bends: 2 }),
  Object.freeze({ stems: 0.45, leaves: 0.4, broad: 2.3, bends: 1 }),
]);
const UNDER = -0.06; // metres its feet stand in the ground, so that no slope or ripple shows them

// A place within `spread` metres of the middle, and the way it lies from there.
function footOf(rng, spread) {
  const heading = rng() * TAU,
    out = Math.sqrt(rng()) * spread;
  return { heading, out, at: [Math.sin(heading) * out, UNDER, Math.cos(heading) * out] };
}

const GROW = {
  // A culm, leaves by turns up two sides of it which the wind has swung round to one, and a plume. Between them stand last
  // year's, bleached, leafless and some of them broken.
  culm(shape, spec, kept, rng) {
    const greens = spec.greens.map(linear),
      dead = linear(spec.dead),
      plume = spec.plumes.map(linear),
      lee = rng() * TAU;
    eachPart(rng, spec.stems, Math.max(3, spec.stems * kept.stems), (k, rng) => {
      const { at, heading } = footOf(rng, spec.spread),
        old = rng() < spec.old,
        broken = old && rng() < 0.4,
        high = lerp(spec.high[0], spec.high[1], rng() ** 0.8) * (broken ? lerp(0.3, 0.6, rng()) : 1),
        lean = high * spec.lean * lerp(0.1, 1, rng()),
        side = [Math.sin(heading) * 0.5 + Math.sin(lee) * 0.7, Math.cos(heading) * 0.5 + Math.cos(lee) * 0.7],
        point = t => [at[0] + side[0] * lean * t * t, UNDER + (high - UNDER) * t, at[2] + side[1] * lean * t * t],
        colour = old ? varied(dead, rng) : varied(greens[k % greens.length], rng),
        part = shape.newPart();
      shape.stalk(
        kept.bends > 1 ? [point(0), point(0.35), point(0.7), point(1)] : [point(0), point(1)],
        (kept.bends > 1 ? [1, 0.95, 0.75, 0.4] : [1, 0.5]).map(v => v * spec.girth * kept.broad ** 0.5),
        { colour: colour.map(v => v * 0.95), tint: 0.4, part, light: [0.08, 0.9] },
      );
      if (broken) {
        // it hangs by its fibres where it snapped
        const knee = point(1);
        shape.stalk(
          [knee, [knee[0] + side[0] * high * 0.35, knee[1] - high * lerp(0.1, 0.5, rng()), knee[2] + side[1] * high * 0.35]],
          [spec.girth * 0.7, spec.girth * 0.3],
          { colour, tint: 0.4, part, light: 0.6 },
        );
        return;
      }
      if (!old)
        for (let j = 0, n = Math.max(2, Math.round(spec.leaves * kept.leaves)); j < n; j++) {
          const t = lerp(0.16, 0.93, (j + rng() * 0.5) / n),
            // two ranks up the culm, each blade twisted at its sheath to stream downwind
            aim = lee + (j % 2 ? 1 : -1) * lerp(0.25, 1.15, rng()),
            long = lerp(spec.leaf[0], spec.leaf[1], Math.sin(Math.PI * lerp(0.25, 0.85, t))) * lerp(0.8, 1.15, rng());
          shape.blade({
            at: point(t),
            heading: aim,
            high: long * lerp(0.2, 0.62, t),
            out: long * lerp(0.86, 0.6, t),
            droop: kept.bends > 1 ? lerp(0.9, 0.15, t) : 0,
            width: spec.width * lerp(1.1, 0.7, t) * kept.broad,
            foot: 0.8,
            bends: kept.bends,
            colour: t < 0.26 ? varied(dead, rng) : varied(greens[(j + k) % greens.length], rng),
            tint: 0.5,
            part,
            light: [lerp(0.16, 0.8, t), lerp(0.3, 0.95, t)],
          });
        }
      if (rng() > spec.plumed) return;
      // the plume: branches that all hang to the lee, crowded with spikelets
      const top = point(1),
        long = lerp(spec.plume[0], spec.plume[1], rng()),
        hue = varied(old ? plume[1] : plume[0], rng),
        droopTo = [top[0] + Math.sin(lee) * long * 0.4, top[1] + long * 0.72, top[2] + Math.cos(lee) * long * 0.4],
        axis = t => [
          lerp(top[0], droopTo[0], t * t),
          lerp(top[1], droopTo[1], t) - long * 0.12 * t * t * t,
          lerp(top[2], droopTo[2], t * t),
        ];
      if (kept.bends < 3) {
        shape.stalk([axis(-0.05), axis(0.35), axis(1.05)], [0.001, long * 0.17, 0], { colour: hue, tint: 0.15, part, light: 0.92 });
        return;
      }
      for (let j = 0; j < 13; j++) {
        const t = j / 13,
          from = axis(t),
          aim = lee + (j % 2 ? 1 : -1) * lerp(0.2, 1.3, rng()),
          reach = long * lerp(0.42, 0.16, t) * lerp(0.8, 1.2, rng()),
          mid = [from[0] + Math.sin(aim) * reach * 0.34, from[1] + reach * 0.42, from[2] + Math.cos(aim) * reach * 0.34],
          end = [from[0] + Math.sin(aim) * reach * 0.75, from[1] + reach * lerp(0.1, 0.45, rng()), from[2] + Math.cos(aim) * reach * 0.75];
        shape.stalk([from, mid, end], [0.0007, 0.0052 * lerp(1.1, 0.7, t), 0], { colour: varied(hue, rng), tint: 0.1, part, light: 0.93 });
      }
      shape.stalk([axis(0), axis(0.6), axis(1.08)], [0.0012, 0.005, 0], { colour: hue, tint: 0.1, part, light: 0.9 });
    });
  },

  // Straps from one root, a half-turn of twist in each, and among them the flowering stem with its cob.
  strap(shape, spec, kept, rng) {
    const greens = spec.greens.map(linear),
      dead = linear(spec.dead),
      cob = linear(spec.cob.colour),
      crowns = Array.from({ length: spec.crowns }, () => footOf(rng, spec.spread));
    eachPart(rng, spec.leaves, spec.leaves * kept.leaves, (k, rng) => {
      const crown = crowns[k % crowns.length],
        rank = crown.heading + (k % (2 * crowns.length) < crowns.length ? 0 : Math.PI) + (rng() - 0.5) * 0.7,
        old = rng() < spec.old,
        high = lerp(spec.high[0], spec.high[1], rng() ** 0.7) * (old ? 0.7 : 1),
        bent = old || rng() < 0.22;
      shape.blade({
        at: [crown.at[0] + Math.sin(rank) * 0.025, UNDER, crown.at[2] + Math.cos(rank) * 0.025],
        heading: rank,
        high: bent ? high * 0.72 : high,
        out: high * (bent ? lerp(0.35, 0.6, rng()) : lerp(0.04, 0.2, rng())),
        droop: bent && kept.bends > 1 ? lerp(0.2, 0.7, rng()) : 0,
        width: spec.width * lerp(0.75, 1.1, rng()) * kept.broad,
        foot: 0.95,
        bends: kept.bends,
        colour: varied(old ? dead : greens[k % greens.length], rng),
        tipColour: old ? dead : varied(greens[k % greens.length], rng, 1, 1.25),
        tint: 0.45,
        light: [0.05, 0.92],
      });
    });
    eachPart(rng, spec.stems, Math.max(1, spec.stems * kept.stems), (k, rng) => {
      const crown = crowns[k % crowns.length],
        high = spec.high[1] * lerp(0.86, 1.06, rng()),
        lean = high * 0.06 * rng(),
        point = y => {
          const t = y / high;
          return [crown.at[0] + Math.sin(crown.heading) * lean * t, y, crown.at[2] + Math.cos(crown.heading) * lean * t];
        },
        long = spec.cob.long * lerp(0.75, 1.15, rng()),
        thick = spec.cob.thick * lerp(0.8, 1.1, rng()),
        from = high - long - spec.cob.spike,
        part = shape.newPart();
      shape.stalk([point(UNDER), point(from)], [spec.girth * 1.25, spec.girth], {
        colour: greens[0],
        tint: 0.4,
        part,
        light: [0.08, 0.85],
      });
      // rounded at both ends, some going to down on one side
      shape.stalk(
        kept.bends > 1
          ? [point(from), point(from + 0.006), point(from + long * 0.5), point(from + long - 0.006), point(from + long)]
          : [point(from), point(from + long * 0.5), point(from + long)],
        kept.bends > 1 ? [thick * 0.5, thick * 0.94, thick, thick * 0.94, thick * 0.45] : [thick, thick * 1.05, thick * 0.9],
        { colour: varied(cob, rng), tint: 0, part, light: 0.8 },
      );
      if (kept.bends > 1)
        shape.stalk([point(from + long), point(from + long + spec.cob.spike)], [thick * 0.3, thick * 0.12], {
          colour: dead,
          tint: 0,
          part,
          light: 0.9,
        });
    });
  },

  // Round pith-filled stems, each standing out from the stool like a quill, with its brown flowers in a knot on one side.
  rush(shape, spec, kept, rng) {
    const greens = spec.greens.map(linear),
      dead = linear(spec.dead),
      knot = linear(spec.knot);
    eachPart(rng, spec.stems, spec.stems * kept.stems, (k, rng) => {
      const { at, heading, out } = footOf(rng, spec.spread),
        old = rng() < spec.old,
        high = lerp(spec.high[0], spec.high[1], rng() ** 0.75) * (1 - 0.25 * (out / spec.spread)),
        lean = high * lerp(0.05, spec.lean, (out / spec.spread) * lerp(0.5, 1, rng())),
        aim = heading + (rng() - 0.5) * 0.8,
        point = t => [at[0] + Math.sin(aim) * lean * t ** 1.5, UNDER + (high - UNDER) * t, at[2] + Math.cos(aim) * lean * t ** 1.5],
        part = shape.newPart();
      shape.stalk(
        kept.bends > 1 ? [point(0), point(0.45), point(0.78), point(1)] : [point(0), point(1)],
        (kept.bends > 1 ? [1, 0.92, 0.7, 0] : [1, 0]).map(v => v * spec.girth * kept.broad),
        { colour: varied(old ? dead : greens[k % greens.length], rng), tint: 0.5, part, light: [0.04, 0.55 + 0.4 * (high / spec.high[1])] },
      );
      if (kept.bends < 2 || rng() > spec.flowering) return;
      const from = point(0.76);
      for (let j = 0, m = kept.bends > 2 ? 5 : 2; j < m; j++) {
        const way = direction(aim + (j - 2) * 0.5 + rng(), lerp(0.3, 1.3, rng())),
          reach = lerp(0.008, 0.026, rng());
        shape.stalk([from, moved(from, way, reach * 0.7), moved(from, way, reach * 1.3)], [0.0004, 0.0032 * kept.broad ** 0.6, 0], {
          colour: varied(knot, rng),
          tint: 0,
          part,
          light: 0.9,
        });
      }
    });
  },

  // Keeled leaves that arch out of a stool of their own dead, and stems with a few nodding spikes.
  sedge(shape, spec, kept, rng) {
    const greens = spec.greens.map(linear),
      dead = linear(spec.dead),
      ear = linear(spec.ear);
    eachPart(rng, spec.leaves, spec.leaves * kept.leaves, (k, rng) => {
      const { at, heading, out } = footOf(rng, spec.spread),
        old = k % 5 === 0,
        long = lerp(spec.high[0], spec.high[1], rng() ** 0.8),
        flat = old ? 0.85 : lerp(0.2, 0.75, (out / spec.spread) * lerp(0.5, 1, rng()) + 0.15);
      shape.blade({
        at,
        heading: heading + (rng() - 0.5) * 0.9,
        high: long * (1 - flat * 0.6),
        out: long * flat,
        droop: kept.bends > 1 ? flat * lerp(0.1, 0.5, rng()) : 0,
        width: spec.width * lerp(0.7, 1.15, rng()) * kept.broad,
        foot: 0.85,
        bends: kept.bends,
        colour: varied(old ? dead : greens[k % greens.length], rng),
        tipColour: varied(old ? dead : greens[k % greens.length], rng, 1.05, 1.3),
        tint: 0.55,
        light: old ? [0.04, 0.4] : [0.05, 0.92],
      });
    });
    eachPart(rng, spec.stems, spec.stems * kept.stems, (k, rng) => {
      const { at, heading } = footOf(rng, spec.spread * 0.7),
        high = spec.high[1] * lerp(0.7, 1.0, rng()),
        point = t => [
          at[0] + Math.sin(heading) * high * 0.45 * t * t,
          UNDER + high * (t - 0.12 * t ** 4),
          at[2] + Math.cos(heading) * high * 0.45 * t * t,
        ],
        part = shape.newPart();
      shape.stalk(
        kept.bends > 1 ? [point(0), point(0.55), point(1)] : [point(0), point(1)],
        kept.bends > 1 ? [0.0014, 0.0011, 0.0006] : [0.0016, 0.0008],
        {
          colour: greens[0],
          tint: 0.5,
          part,
          light: [0.1, 0.9],
        },
      );
      for (let j = 0, m = kept.bends > 1 ? 4 : 1; j < m; j++) {
        const from = point(1 - j * 0.11),
          long = lerp(0.018, 0.04, rng()),
          fall = [
            from[0] + Math.sin(heading) * long * 0.7,
            from[1] - long * lerp(0.2, 0.8, rng()),
            from[2] + Math.cos(heading) * long * 0.7,
          ];
        shape.stalk([from, [0, 1, 2].map(i => lerp(from[i], fall[i], 0.5)), fall], [0.0006, 0.0034 * kept.broad ** 0.6, 0.0006], {
          colour: varied(ear, rng),
          tint: 0,
          part,
          light: 0.9,
        });
      }
    });
  },

  // Pads floating about where they rise, cleft to the stalk, no two of an age; some lie over a neighbour with an edge lifted.
  lily(shape, spec, kept, rng) {
    const greens = spec.greens.map(linear),
      under = linear(spec.under),
      petal = linear(spec.petal),
      heart = linear(spec.heart),
      near = KEPT.indexOf(kept),
      sides = [14, 9, 6][near],
      pads = [];
    for (let k = 0, n = Math.round(spec.pads * (kept.bends > 1 ? 1 : 0.7)); k < n; k++) {
      const size = lerp(spec.pad[0], spec.pad[1], rng() ** 0.7),
        out = Math.sqrt((k + 0.5) / n) * spec.spread,
        turn = k * 2.399 + rng() * 0.7,
        at = [Math.sin(turn) * out, 0.004 + 0.003 * (k % 4), Math.cos(turn) * out],
        cleft = rng() * TAU,
        lifted = rng() < 0.2 ? lerp(0.15, 0.4, rng()) : 0.02,
        liftedTo = rng() * TAU,
        colour = varied(k % 6 === 5 ? under : greens[k % greens.length], rng),
        part = shape.newPart(),
        middle = shape.vertex(at, [0, 1, 0], colour, { tint: 0.2, part, light: 0.72 });
      pads.push({ at, size });
      let last = -1;
      for (let j = 0; j <= sides; j++) {
        const a = cleft + lerp(0.16, TAU - 0.16, j / sides),
          r = size * lerp(0.95, 1.04, rng()) * (j === 0 || j === sides ? 1.03 : 1),
          raised = Math.max(0, Math.cos(a - liftedTo)) ** 2 * lifted * size,
          rim = shape.vertex(
            [at[0] + Math.sin(a) * r, at[1] + 0.002 + raised, at[2] + Math.cos(a) * r],
            unit([-Math.sin(a) * raised * 4, 1, -Math.cos(a) * raised * 4]),
            raised > 0.02 ? under.map((v, i) => lerp(colour[i], v, 0.4)) : colour.map(v => v * 1.08),
            { tint: 0.2, part, light: 0.8 },
          );
        if (j) shape.triangle(middle, last, rim);
        last = rim;
      }
    }
    for (let k = 0, n = Math.round(spec.flowers * (kept.bends > 1 ? 1 : 0.7)); k < n; k++) {
      const by = pads[(k * 5 + 1) % pads.length],
        turn = k * 2.1 + rng(),
        at = [by.at[0] + Math.sin(turn) * by.size * 1.15, 0.012, by.at[2] + Math.cos(turn) * by.size * 1.15],
        size = spec.flower * lerp(0.8, 1.1, rng());
      for (let row = 0, rows = [3, 2, 1][near]; row < rows; row++)
        shape.floret({
          at: [at[0], at[1] + row * 0.004, at[2]],
          up: unit([(rng() - 0.5) * 0.3, 1, (rng() - 0.5) * 0.3]),
          petals: [9, 7, 6][near],
          length: size * (1 - row * 0.2),
          width: size * 0.24 * kept.broad ** 0.5,
          cup: 0.3 + row * 0.42,
          heart: row === rows - 1 ? size * 0.28 : 0,
          colour: petal.map(v => v * 0.9),
          tipColour: petal,
          heartColour: heart,
          turn: row * 0.4,
          widest: 0.55,
          lengths: kept.bends > 2 ? 2 : 1,
          light: 0.95,
        });
    }
  },

  // Straps that fork and fork again from one holdfast, lying as the ebb left them down the rock, with bladders in pairs; or on the
  // strand torn ribbons, long and curled, thrown up in a mat along the tide's own line (x).
  weed(shape, spec, kept, rng) {
    const hues = spec.greens.map(linear),
      tips = linear(spec.tip),
      round = kept.bends > 1 ? 2 : 1; // the pieces a length between two forks is bent in
    eachPart(rng, spec.stems, spec.stems * kept.stems, (k, rng) => {
      const start = footOf(rng, 1),
        part = shape.newPart(),
        colour = varied(hues[k % hues.length], rng, 0.7, 1.2),
        // a length of strap that wanders on from `from`; a pair of vertices at its foot is passed on, so that no joint gapes
        strap = (from, heading, long, width, left, light, foot) => {
          let at = from,
            aim = heading,
            pair = foot;
          for (let step = 0; step < round; step++) {
            aim += (rng() - 0.5) * spec.curl;
            const over = (spec.heap * 0.35 * rng() + 0.004) * (left > 0 ? 1 : 0.4),
              next = [at[0] + (Math.sin(aim) * long) / round, lerp(at[1], over, 0.6), at[2] + (Math.cos(aim) * long) / round],
              last = left <= 0 && step === round - 1,
              ruffle = 1 + (step ? 0.16 : -0.1),
              tilt = (rng() - 0.5) * 1.1, // no strap lies flat its whole length
              side = [Math.cos(aim), tilt * 0.35, -Math.sin(aim)],
              put = (p, w, tone) =>
                shape.vertex(
                  [0, 1, 2].map(i => p[i] + side[i] * w),
                  unit([side[0] * w * 30, 1, side[2] * w * 30]),
                  colour.map(v => v * tone),
                  {
                    tint: 0,
                    part,
                    light: light + 0.12 * step,
                  },
                );
            pair ??= [put(at, -width * 0.25, 0.7), put(at, width * 0.25, 0.7)];
            const reached = last ? [put(next, 0, 1.25)] : [put(next, -width * ruffle, 1), put(next, width * ruffle, 1.1)];
            shape.triangle(pair[0], reached[0], pair[1]);
            if (!last) shape.triangle(pair[1], reached[0], reached[1]);
            if (spec.bladders && kept.bends > 2 && step && rng() < spec.bladders)
              for (const s of [-1, 1]) {
                const from = [0, 1, 2].map(i => lerp(at[i], next[i], 0.5) + side[i] * width * 0.5 * s);
                shape.stalk([from, moved(from, [0, 1, 0], 0.0045), moved(from, [0, 1, 0], 0.008)], [0.0028, 0.0046, 0], {
                  colour: tips,
                  tint: 0,
                  part,
                  light: light + 0.15,
                });
              }
            pair = reached;
            at = next;
          }
          if (left <= 0) return;
          const forks = rng() < spec.forking ? [-1, 1] : [rng() < 0.5 ? -0.3 : 0.3];
          for (const s of forks)
            strap(at, aim + s * lerp(0.16, 0.42, rng()), long * lerp(0.75, 1, rng()), width * 0.9, left - 1, light + 0.09, pair);
        };
      strap(
        [start.at[0] * spec.spread, lerp(0.012, spec.heap, rng()), start.at[2] * spec.spread * spec.flat],
        spec.combed ? (rng() - 0.5) * 1.3 : (rng() < 0.5 ? 1 : -1) * (Math.PI / 2) + (rng() - 0.5) * 1.6,
        spec.leaf * lerp(0.7, 1.25, rng()),
        spec.width * kept.broad ** 0.9 * lerp(0.6, 1.15, rng()),
        kept.bends > 1 ? spec.lengths : Math.min(2, spec.lengths),
        lerp(0.22, 0.45, rng()),
      );
    });
    // the crumbs it breaks up into, which close the mat
    for (let k = 0, n = Math.round((spec.crumbs ?? 0) * kept.leaves); k < n; k++) {
      const { at } = footOf(rng, spec.spread * 1.1),
        long = lerp(0.01, 0.042, rng() ** 2) * kept.broad;
      shape.leaf({
        at: [at[0], 0.004 + spec.heap * 0.3 * rng(), at[2] * spec.flat],
        way: direction(rng() * TAU, lerp(1.2, 1.7, rng())),
        length: long,
        width: long * lerp(0.16, 0.5, rng()),
        colour: varied(hues[k % hues.length], rng, 0.7, 1.5),
        tint: 0,
        light: lerp(0.3, 0.7, rng()),
      });
    }
    // what else the tide leaves with it: sticks bleached grey, and shells
    for (let k = 0, n = Math.round((spec.sticks ?? 0) * kept.stems); k < n; k++) {
      const { at } = footOf(rng, spec.spread * 1.15),
        way = direction((k % 2 ? 1 : -1) * 1.57 + (rng() - 0.5), lerp(1.42, 1.56, rng())),
        long = lerp(0.12, 0.5, rng() ** 2),
        thick = lerp(0.003, 0.011, rng()) * (kept.bends > 1 ? 1 : 1.4),
        from = [at[0], thick + 0.006, at[2] * spec.flat];
      shape.tube(from, moved(from, way, long), thick, thick * 0.5, { colour: varied(linear(0x9a9184), rng), light: 0.55, endLight: 0.75 });
    }
    for (let k = 0, n = kept.bends > 2 ? (spec.shells ?? 0) : 0; k < n; k++) {
      const { at } = footOf(rng, spec.spread * 1.3);
      shape.leaf({
        at: [at[0], 0.006, at[2] * spec.flat],
        way: direction(rng() * TAU, 1.35),
        length: lerp(0.018, 0.045, rng()),
        width: lerp(0.008, 0.017, rng()),
        fold: -0.5,
        lengths: 2,
        widest: 0.65,
        colour: varied(linear(0xcfc4b2), rng),
        tint: 0,
        light: 0.8,
      });
    }
  },
};

/**
 * A clump of one kind, its feet about the origin: at the ground, or for a lily at the water's level.
 * @param {object} spec - One of `MARSH_PLANTS` (`geometry/plants/marsh-kinds.js`), or a world's own.
 * @param {object} [options]
 * @param {number} [options.detail=0] - 0 close by, 1 from some twenty metres on, 2 where it is a few pixels high.
 * @param {number} [options.seed=5] - The same seed grows the same clump, near and far.
 * @returns {import('three').BufferGeometry} In the layout of `geometry/plants/plant-parts.js`.
 */
export function marshGeometry(spec, { detail = 0, seed = 5 } = {}) {
  const shape = createPlantShape({ sway: spec.sway });
  GROW[spec.form](shape, spec, KEPT[detail], mulberry32(seed));
  return shape.geometry(spec.high?.[1]);
}
