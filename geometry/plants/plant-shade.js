/**
 * What grows in damp shade: ferns whose fronds stand in a shuttlecock about the root, bracken with one broad frond to a stem, moss in
 * cushions, and fungi in troops. A kind is a row of numbers (`geometry/plants/shade-kinds.js`). Drawn by `rendering/plants/plant-material.js`.
 * Worker-safe.
 *
 * ```js
 * const fern = shadeGeometry(SHADE_PLANTS.shieldFern);
 * ```
 *
 * @level whole
 * @need ferns, moss and mushrooms under trees
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, lerp } from '../../math/numbers/scalar.js';
import { moved, unit } from '../../math/numbers/vectors.js';
import { createPlantShape, eachPart, linear, varied } from './plant-parts.js';

// What each detail keeps of a plant, and how much broader what is left stands.
const KEPT = Object.freeze([
    Object.freeze({ fronds: 1, pairs: 1, broad: 1, leaflets: true }),
    Object.freeze({ fronds: 0.8, pairs: 0.5, broad: 1.9, leaflets: false }),
    Object.freeze({ fronds: 0.6, pairs: 0.26, broad: 3.3, leaflets: false }),
  ]),
  UNDER = -0.03;
const GROW = {
  // Fronds out of one crown, each rising and then arching over; its leaflets stand in pairs, the longest a third of the way up.
  fern(shape, spec, kept, rng) {
    const greens = spec.greens.map(linear),
      dead = linear(spec.dead),
      scale = linear(spec.stalk);
    eachPart(rng, spec.fronds, Math.max(3, spec.fronds * kept.fronds), (k, rng) => {
      const heading = (k / spec.fronds) * TAU + rng() * 0.7,
        old = rng() < spec.old,
        inner = k % 3 === 2, // the youngest stand upright in the middle
        long = lerp(spec.frond[0], spec.frond[1], rng()) * (inner ? 0.85 : 1),
        out = old ? 0.92 : inner ? 0.35 : lerp(0.55, 0.8, rng()),
        rise = Math.sqrt(1 - out * out * 0.8),
        dx = Math.sin(heading),
        dz = Math.cos(heading),
        point = t => {
          const reach = long * out * (t + 0.25 * t * t) * 0.8,
            y = UNDER + long * (old ? 0.16 * t * (1 - t) * 4 * 0.6 : rise * (1.5 * t - 0.62 * t * t) - out * 0.24 * t ** 3);
          return [dx * reach, Math.max(y, 0.01 + UNDER * (1 - t)), dz * reach];
        },
        part = shape.newPart(),
        colour = varied(old ? dead : greens[k % greens.length], rng),
        light = t => (old ? 0.3 : lerp(0.18, inner ? 0.98 : 0.92, t));
      shape.stalk([point(0), point(0.25), point(0.6), point(1)], [0.0028, 0.0022, 0.0014, 0.0004], {
        colours: [scale, scale, colour, colour],
        tint: 0.2,
        part,
        light: [0.1, 0.9],
      });
      const pairs = Math.max(4, Math.round(spec.pairs * kept.pairs));
      for (let j = 0; j < pairs; j++) {
        const t = lerp(spec.bare, 0.985, (j + 0.5) / pairs),
          at = point(t),
          next = point(Math.min(1, t + 0.03)),
          along = unit([next[0] - at[0], next[1] - at[1], next[2] - at[2]]),
          share = (t - spec.bare) / (1 - spec.bare),
          // widest a third up, then drawn out to a point
          reach = spec.leaflet * long * Math.min(1, 0.5 + share * 1.9) * (1 - share ** 1.7) ** 0.9 + 0.006,
          up = unit([-dx * along[1], Math.hypot(along[0], along[2]), -dz * along[1]]);
        for (const side of [-1, 1]) {
          const way = unit([
            dz * side + along[0] * 0.32,
            along[1] * 0.32 - (old ? 0 : 0.1) + 0.12 * (rng() - 0.5),
            -dx * side + along[2] * 0.32,
          ]);
          shape.leaf({
            at,
            way,
            up,
            length: reach * lerp(0.9, 1.08, rng()),
            width: Math.min(reach * 0.36, ((long * (1 - spec.bare)) / pairs) * 0.5) * (kept.broad > 1 ? 1.1 : 1),
            widest: 0.28,
            lengths: kept.leaflets && reach > 0.05 ? 2 : 1,
            droop: old ? 0.3 : 0.16,
            colour,
            tipColour: colour.map(v => v * 1.14),
            tint: 0.45,
            part,
            light: light(t),
            outward: up,
            soft: 0.4,
          });
        }
      }
    });
    // the young still coiled in the crown
    if (kept.leaflets)
      for (let k = 0; k < (spec.croziers ?? 0); k++) {
        const heading = rng() * TAU,
          high = spec.frond[0] * lerp(0.2, 0.42, rng()),
          at = [Math.sin(heading) * 0.03, UNDER, Math.cos(heading) * 0.03],
          curl = 0.018,
          points = [at, [at[0] * 1.6, high * 0.7, at[2] * 1.6]];
        for (let j = 0; j < 6; j++) {
          const a = j * 1.05,
            r = curl * (1 - j * 0.13);
          points.push([
            at[0] * 1.8 + Math.sin(heading) * Math.sin(a) * r,
            high + Math.cos(a) * r * 0.9,
            at[2] * 1.8 + Math.cos(heading) * Math.sin(a) * r,
          ]);
        }
        shape.stalk(points, [0.003, 0.0032, 0.0034, 0.0034, 0.0032, 0.003, 0.0026, 0], { colour: scale, tint: 0, light: [0.2, 0.7] });
      }
  },

  // Stems that stand each by itself, bent where the frond begins: it goes on rising, arches over and hangs its tip; branches in
  // pairs, each a feather of leaflets.
  bracken(shape, spec, kept, rng) {
    const greens = spec.greens.map(linear),
      dead = linear(spec.dead),
      stalk = linear(spec.stalk);
    eachPart(rng, spec.fronds, Math.max(1, spec.fronds * kept.fronds), (k, rng) => {
      const turn = k * 2.399 + rng(),
        out = k ? Math.sqrt(rng()) * spec.spread : 0,
        foot = [Math.sin(turn) * out, UNDER, Math.cos(turn) * out],
        high = lerp(spec.high[0], spec.high[1], rng()),
        old = rng() < spec.old,
        heading = rng() * TAU,
        dx = Math.sin(heading),
        dz = Math.cos(heading),
        blade = high * spec.blade * lerp(0.85, 1.1, rng()),
        colour = varied(old ? dead : greens[k % greens.length], rng),
        part = shape.newPart(),
        rise = old ? 0.25 : lerp(0.7, 1.15, rng()),
        top = [foot[0] + dx * high * 0.12, high * (old ? 0.42 : 0.52), foot[2] + dz * high * 0.12],
        axis = t => [
          top[0] + dx * blade * (0.62 * t + 0.2 * t * t),
          top[1] + blade * (rise * t - 0.72 * t * t),
          top[2] + dz * blade * (0.62 * t + 0.2 * t * t),
        ];
      shape.stalk(
        [foot, [foot[0] + dx * high * 0.02, high * 0.34, foot[2] + dz * high * 0.02], top, axis(0.5), axis(1)],
        [0.0042, 0.0036, 0.003, 0.0018, 0.0004],
        {
          colours: [stalk, stalk, colour, colour, colour],
          tint: 0.2,
          part,
          light: [0.1, 0.9],
        },
      );
      const pairs = kept.leaflets ? spec.pairs : Math.round(spec.pairs * (kept.broad > 2 ? 0.5 : 1.2));
      for (let j = 0; j < pairs; j++) {
        const t = j / pairs,
          at = axis(t),
          reach = blade * 0.66 * (1 - t) ** 0.8 * lerp(0.92, 1.06, rng());
        for (const side of [-1, 1]) {
          const way = unit([dz * side + dx * 0.42, lerp(0.12, -0.16, rng()) - (old ? 0.4 : 0), -dx * side + dz * 0.42]),
            branch = s => [at[0] + way[0] * reach * s, at[1] + way[1] * reach * s - reach * 0.3 * s * s, at[2] + way[2] * reach * s],
            light = lerp(0.72, 0.95, t);
          if (!kept.leaflets) {
            shape.leaf({
              at,
              way,
              length: reach,
              width: reach * (kept.broad > 2 ? 0.32 : 0.13),
              widest: 0.3,
              droop: 0.34,
              colour,
              tint: 0.45,
              part,
              light,
            });
            continue;
          }
          shape.stalk([at, branch(1)], [0.0011, 0.0003], { colour, tint: 0.3, part, light });
          const leaflets = Math.max(3, Math.round(spec.leaflets * (reach / (blade * 0.66)) ** 0.7));
          for (let i = 0; i < leaflets; i++) {
            const s = (i + 0.25) / leaflets,
              from = branch(s),
              long = reach * 0.31 * (1 - s) ** 0.7 + 0.016;
            for (const hand of [-1, 1])
              shape.leaf({
                at: from,
                way: unit([way[0] * 0.5 + dx * hand * 1, way[1] * 0.5 - 0.12, way[2] * 0.5 + dz * hand]),
                length: long,
                width: Math.min(long * 0.42, (reach / leaflets) * 0.56),
                widest: 0.16,
                droop: 0.14,
                colour: varied(colour, rng, 0.92, 1.1),
                tint: 0.45,
                part,
                light: light * lerp(0.92, 1, rng()),
              });
          }
        }
      }
    });
  },

  // Cushions run together into one mat with a ragged edge: each a low dome whose skin bristles, some with their capsules up on red threads.
  moss(shape, spec, kept, rng) {
    const greens = spec.greens.map(linear),
      thread = linear(spec.thread),
      rows = kept.leaflets ? 3 : 2,
      round = kept.leaflets ? 9 : 7;
    eachPart(rng, spec.cushions, spec.cushions * kept.fronds, (k, rng) => {
      const turn = k * 2.399 + rng(),
        out = Math.sqrt((k + rng()) / spec.cushions) * spec.spread,
        size = lerp(spec.size[0], spec.size[1], rng() ** 1.6) * (1 - 0.45 * (out / spec.spread)),
        high = size * lerp(0.28, 0.5, rng()),
        long = lerp(0.95, 1.5, rng()), // it is longer one way than the other
        at = [Math.sin(turn) * out, -0.006, Math.cos(turn) * out],
        colour = varied(greens[k % greens.length], rng, 0.92, 1.08),
        part = shape.newPart(),
        crown = shape.vertex([at[0], at[1] + high, at[2]], [0, 1, 0], colour, { tint: 0.3, part, light: 0.66 }),
        skin = (a, down) => {
          const r = size * Math.sin(down * Math.PI * 0.5) * lerp(0.9 - 0.25 * down, 1.1 + 0.15 * down, rng()),
            y = high * Math.cos(down * Math.PI * 0.5);
          return [at[0] + Math.sin(a) * r * long, at[1] + y, at[2] + Math.cos(a) * r];
        };
      let last = null;
      for (let j = 1; j <= rows; j++) {
        const down = j / rows,
          ring = Array.from({ length: round }, (_, i) => {
            const a = (i / round) * TAU;
            return shape.vertex(
              skin(a, down),
              unit([Math.sin(a) * down, 1.15 - down * 0.7, Math.cos(a) * down]),
              varied(colour, rng, 0.78, 1.16),
              {
                tint: 0.3,
                part,
                light: lerp(0.68, 0.24, down),
              },
            );
          });
        for (let i = 0; i < round; i++) {
          const next = (i + 1) % round;
          if (!last) shape.triangle(crown, ring[i], ring[next]);
          else {
            shape.triangle(last[i], ring[i], ring[next]);
            shape.triangle(last[i], ring[next], last[next]);
          }
        }
        last = ring;
      }
      if (!kept.leaflets) return;
      // the leafy tips that roughen it, thickest over the shoulder where they are seen against what lies behind
      for (let i = 0, m = Math.round(spec.tips * (size / spec.size[1]) ** 1.4); i < m; i++) {
        const a = i * 2.399 + rng(),
          down = Math.sqrt((i + 0.5) / m),
          from = skin(a, down * 0.98),
          way = unit([Math.sin(a) * (down + 0.2 * rng()), 1 - down * 0.55, Math.cos(a) * (down + 0.2 * rng())]);
        shape.leaf({
          at: moved(from, way, -0.002),
          way,
          up: [way[2], 0.2, -way[0]],
          length: lerp(0.007, 0.014, rng()),
          width: 0.0046,
          widest: 0.35,
          colour: varied(colour, rng, 0.8, 1.12),
          tint: 0.3,
          part,
          light: lerp(0.9, 0.42, down),
          outward: way,
          soft: 0.9,
        });
      }
      if (rng() < spec.fruiting)
        for (let i = 0; i < 9; i++) {
          const from = skin(rng() * TAU, rng() * 0.6),
            long = lerp(0.018, 0.04, rng()),
            tip = [from[0] + (rng() - 0.5) * 0.014, from[1] + long, from[2] + (rng() - 0.5) * 0.014];
          shape.stalk(
            [from, tip, [tip[0] + 0.003, tip[1] - 0.001, tip[2]], [tip[0] + 0.006, tip[1] - 0.004, tip[2]]],
            [0.0004, 0.0004, 0.0013, 0],
            {
              colour: thread,
              tint: 0,
              part,
              light: 0.9,
            },
          );
        }
    });
  },

  // A troop from one thread in the soil: buttons, open caps and old ones turned up at the rim, on stems bent to stand upright.
  fungi(shape, spec, kept, rng) {
    const caps = spec.caps.map(linear),
      stem = linear(spec.stem),
      gills = linear(spec.gills),
      round = [10, 7, 5][KEPT.indexOf(kept)],
      way = rng() * TAU; // they come up along a buried root
    eachPart(rng, spec.count, Math.max(2, spec.count * kept.fronds), (k, rng) => {
      const age = rng(),
        along = (rng() - 0.5) * 2 * spec.spread,
        off = (rng() - 0.5) * spec.spread * 0.5,
        at = [Math.sin(way) * along + Math.cos(way) * off, -0.012, Math.cos(way) * along - Math.sin(way) * off],
        radius = lerp(spec.cap[0], spec.cap[1], age) * lerp(0.85, 1.1, rng()) * kept.broad ** 0.35,
        high = lerp(spec.high[0], spec.high[1], age ** 0.7) * lerp(0.8, 1.15, rng()),
        lean = [(rng() - 0.5) * 0.5, (rng() - 0.5) * 0.5],
        top = [at[0] + lean[0] * high * 0.4, at[1] + high, at[2] + lean[1] * high * 0.4],
        up = unit([lean[0] * 0.4, 1, lean[1] * 0.4]),
        // from a button's bell to a plate, and at last a shallow cup
        dome = radius * lerp(0.95, 0.22, age),
        colour = varied(caps[k % caps.length], rng),
        part = shape.newPart(),
        ring = (share, y, hue, light, n) =>
          Array.from({ length: round }, (_, i) => {
            const a = (i / round) * TAU,
              r = radius * share * (share > 0.9 ? lerp(0.93, 1.05, rng()) : 1);
            return shape.vertex(
              [top[0] + Math.sin(a) * r, top[1] + y + up[0] * -Math.sin(a) * r * 0.4, top[2] + Math.cos(a) * r],
              unit([Math.sin(a) * n[0], n[1], Math.cos(a) * n[0]]),
              hue,
              { tint: 0, part, light },
            );
          }),
        join = (a, b) => {
          for (let i = 0; i < round; i++) {
            const next = (i + 1) % round;
            shape.triangle(a[i], b[i], b[next]);
            shape.triangle(a[i], b[next], a[next]);
          }
        },
        crown = shape.vertex(
          [top[0], top[1] + dome, top[2]],
          up,
          colour.map(v => v * 0.82),
          { tint: 0, part, light: 0.9 },
        ),
        shoulder = ring(0.62, dome * 0.8, colour, 0.88, [0.5, 1]),
        rim = ring(
          1,
          age > 0.85 ? dome * 0.55 : 0,
          colour.map(v => Math.min(1, v * 1.25)),
          0.74,
          [1, 0.5],
        ),
        under = ring(0.2, dome * 0.3, gills, 0.24, [0.2, -1]);
      for (let i = 0; i < round; i++) shape.triangle(crown, shoulder[i], shoulder[(i + 1) % round]);
      join(shoulder, rim);
      join(rim, under);
      const thick = radius * lerp(0.42, 0.16, age);
      shape.stalk(
        [at, [at[0] + lean[0] * high * 0.32, at[1] + high * 0.5, at[2] + lean[1] * high * 0.32], [top[0], top[1] + dome * 0.4, top[2]]],
        [thick * 1.35, thick, thick * 0.9],
        {
          colour: varied(stem, rng),
          tint: 0,
          part,
          light: [0.4, 0.62],
        },
      );
    });
  },
};

/**
 * One plant, or a patch of the small ones, its root at the origin.
 * @param {object} spec - One of `SHADE_PLANTS` (`geometry/plants/shade-kinds.js`), or a world's own.
 * @param {object} [options]
 * @param {number} [options.detail=0] - 0 close by, 2 far off.
 * @param {number} [options.seed=5] - The same seed grows the same plant.
 * @returns {import('three').BufferGeometry | null} In the layout of `geometry/plants/plant-parts.js`; null where a kind is too low to be
 *   made out so far off (`seenTo`).
 */
export function shadeGeometry(spec, { detail = 0, seed = 5 } = {}) {
  if (detail > spec.seenTo) return null;
  const shape = createPlantShape({ sway: spec.sway });
  GROW[spec.form](shape, spec, KEPT[detail], mulberry32(seed));
  return shape.geometry(spec.tall);
}
