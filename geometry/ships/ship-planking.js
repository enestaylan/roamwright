/**
 * A hull's planking: strakes that run fair from stem to sternpost and narrow toward her ends as her side does, laid flush (carvel)
 * or lapped (clinker); the straight-planked sides of her castles standing on that (her transom is ship-stern.js's); and the heavy timbers bent round her,
 * her wales, the moulding her castles stand on, her cap rail and the brackets where a castle's rail comes down to her waist. Bow to -z, the waterline at y 0, metres.
 *
 * @level part
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { minus, mixed } from '../../math/numbers/vectors.js';
import { C } from '../builder/primitives.js';
import { shipStations as stations } from './ship-lines.js';
import { createShipStern } from './ship-stern.js';
import { TIMBER_MARKS, board, markTimber, sweepTimber } from './ship-timber.js';

/** Linear colours of a ship's hull: the tar of her seams, wales and standing rigging. */
export const TAR = [0.05, 0.045, 0.04];
/** Timber greyed by sun and salt, where hands and ropes wear it pale. Linear. */
export const BLEACH = [0.4, 0.37, 0.32];
const WEED = [0.085, 0.1, 0.05], // the growth on her bottom
  SOAKED = 0.6, // what is left of dry timber's brightness while it is wet
  LAP = 0.028, // metres a lapped strake stands out over the one under it, on a boat 1 m in half beam or more
  WALE_TAR = 0.72, // how far toward tar her wales are
  CASTLE_BOARD = 0.27, // metres: the boards of a castle's side
  NEAR_STATIONS = 34, // the frames her shell is drawn through, bow to stern
  FAR_STATIONS = 12;

// How bright a linear colour is, the mean of its three.
const brightness = colour => (colour[0] + colour[1] + colour[2]) / 3;
/**
 * The colour of a heavy timber that is payed with tar: some way from her hull's own toward it, and never paler than a hull that is
 * blacker than tar.
 * @param {object} spec - The vessel.
 * @param {number} share - How far toward the tar, 0 to 1.
 * @returns {number[]} Linear.
 */
const tarred = (spec, share) => {
  const hull = C(spec.hull),
    payed = mixed(hull, TAR, share);
  return dim(payed, Math.min(1, (0.8 * brightness(hull)) / brightness(payed)));
};
const crossed = (a, b) => {
  const [x, y, z] = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    length = Math.hypot(x, y, z) || 1;
  return [x / length, y / length, z / length];
};

/**
 * Makes the planking builder.
 *
 * @param {object} options
 * @param {(x: number, y: number, salt: number) => number} options.hash - A seeded hash of whole numbers to [0, 1): it shades each strake.
 * @returns {{ planking: (builder: object, spec: object, lines: object) => Generator<void, void>, lining: Function, bentAlong: Function,
 *   wales: Function, capRail: Function }} planking, in steps (runtime/frames/in-steps.js), fills a timber builder with both sides of her and her transom; `spec.far` draws
 *   a band each for her paint, her wales and the planks between them. The others are documented below.
 */
export function createShipPlanking({ hash }) {
  const { stern } = createShipStern({ strakeTone, paintOf });
  // The colour of a strake at a height: weed under the water, dark from the wash above it, greyed by the weather the higher it
  // stands. `weather` (1 when not given) scales the greying: a wood black through, which sun and salt cannot pale, has little.
  function strakeTone(spec, strake, count, painted) {
    const weather = spec.weather ?? 1,
      wood = mixed(C(spec.hull), BLEACH, (0.1 + 0.22 * sstep(0, count, strake)) * weather),
      dry = dim(painted ? mixed(C(painted), BLEACH, 0.1) : wood, 0.9 + 0.14 * hash(strake, 7, 211)),
      grown = mixed(mixed(C(spec.hull), TAR, 0.5), WEED, 0.55);
    const growth = clamp(spec.draught * 0.18, 0.07, 0.45); // how far over the water the weed reaches where she rolls it wet
    return height => {
      if (height < growth * 0.3) return dim(grown, lerp(1, 0.75, sstep(0, -1.2, height)));
      return dim(mixed(grown, dry, sstep(growth * 0.3, growth, height)), lerp(SOAKED, 1, sstep(growth * 0.6, growth * 2.4, height)));
    };
  }

  // The colour a strake is painted, or none: `paint` holds the first and last painted strake counted from the rail, and the colour.
  function paintOf(spec, fromRail) {
    const [first, last, colour] = spec.paint ?? [0, -1, 0];
    return fromRail >= first && fromRail <= last ? colour : null;
  }

  // The mark of a strake; a band of a far hull stands for many of them, and is plain timber.
  const strakeMark = (spec, strake, side, painted) =>
    spec.far ? TIMBER_MARKS.along.z : TIMBER_MARKS.strake + 2 * (strake + (side > 0 ? 0 : 40)) + (painted ? TIMBER_MARKS.painted : 0);

  // One band of planks over a row of stations: `low(z)` and `high(z)` its edges' heights, `lap` how far its lower edge stands out.
  // Its faces turn smoothly along her and from strake to strake where they are laid flush. `inset` metres in from her side and
  // `inside` out, it is the same planks seen from within an open boat.
  function strakeBand(builder, lines, places, { low, high, lap = 0, smooth = true, mark, tone, side, inset = 0, inside = false }) {
    const point = (z, y, out) => {
        const at = lines.frame(z, lines.uAt(z, y));
        return [side * Math.max(0, at[0] + out - inset), at[1], at[2]];
      },
      outward = side > 0 !== inside,
      // the way her side faces at a point of it, measured over a hand's breadth each way
      normalAt = (z, y) => {
        const step = lines.L * 0.012,
          up = 0.06,
          run = minus(point(Math.min(lines.L, z + step), y, 0), point(Math.max(-lines.L, z - step), y, 0)),
          bottom = lines.keel(z) + 0.001,
          rise = minus(point(z, y + up, 0), point(z, Math.max(bottom, y - up), 0)),
          way = crossed(rise, run);
        return outward ? way : way.map(v => -v);
      },
      ring = places.map(z => {
        const [y0, y1] = [low(z), high(z)],
          foot = point(z, y0, lap),
          head = point(z, y1, 0);
        return {
          foot,
          head,
          under: point(z, y0, 0),
          ways: smooth ? [normalAt(z, y0), normalAt(z, y1)] : Array(2).fill(normalAt(z, (y0 + y1) / 2)),
        };
      }),
      was = builder.tv,
      put = (at, way, colour, v) => {
        markTimber(builder, mark >= TIMBER_MARKS.strake ? mark + v : mark);
        builder.raw(at[0], at[1], at[2], way[0], way[1], way[2], colour[0], colour[1], colour[2]);
      };
    for (let i = 0; i < ring.length - 1; i++) {
      const [near, far] = [ring[i], ring[i + 1]],
        corners = [
          [near.foot, near.ways[0], 0],
          [near.head, near.ways[1], 1],
          [far.head, far.ways[1], 1],
          [far.foot, far.ways[0], 0],
        ];
      for (const k of outward ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) {
        const [at, way, v] = corners[k];
        put(at, way, tone(at[1]), v);
      }
      if (lap > 0) {
        // the lower edge of a lapped strake, in its own shade
        const edge = side > 0 ? [near.under, near.foot, far.foot, far.under] : [far.under, far.foot, near.foot, near.under];
        board(builder, edge, dim(tone(near.foot[1]), 0.35));
      }
    }
    builder.tv = was;
  }

  // The share of the way round her side, from keel to sheer, at which a height lies amidships.
  const shareAmidships = (lines, height) => {
    const amidships = lines.strakes(0);
    let share = 0;
    while (share < 0.98 && amidships(share) < height) share += 0.01;
    return share;
  };
  // How deep a wale is, metres: a boat's timbers are as much lighter as she is narrower.
  const waleDepth = spec => 0.07 + 0.2 * Math.min(1, spec.beam / 4);

  // Both sides of a hull seen from afar: a band to each wale, to her paint and to the planks between, cut where those lie on the hull
  // seen near, so that nothing of hers changes its place or its colour as one comes to her.
  function farSides(builder, spec, lines) {
    const places = stations(lines, FAR_STATIONS),
      heights = new Map(places.map(z => [z, lines.strakes(z)])),
      { strakes } = spec,
      [first, last] = spec.paint ?? [0, -1],
      girdles = (spec.wales ?? []).map(height => [-0.5, 0.5].map(off => shareAmidships(lines, height + off * waleDepth(spec)))),
      cuts = [0, shareAmidships(lines, 0.02), 1, ...girdles.flat()];
    if (last >= first) cuts.push(1 - (last + 1) / strakes, 1 - first / strakes);
    cuts.sort((a, b) => a - b);
    for (let i = 1; i < cuts.length; i++) {
      const [low, high] = [cuts[i - 1], cuts[i]],
        middle = (low + high) / 2;
      if (high - low < 0.004) continue;
      const strake = Math.min(strakes - 1, Math.floor(middle * strakes)),
        girdled = girdles.some(([from, to]) => middle > from && middle < to),
        wale = tarred(spec, WALE_TAR);
      for (const side of [1, -1])
        strakeBand(builder, lines, places, {
          low: z => heights.get(z)(low),
          high: z => heights.get(z)(high),
          mark: TIMBER_MARKS.along.z,
          tone: girdled ? () => wale : strakeTone(spec, strake, strakes, paintOf(spec, strakes - 1 - strake)),
          side,
        });
    }
  }

  // Both sides from keel to sheer, every strake its share of the way round her frames.
  function* sides(builder, spec, lines) {
    if (spec.far) return farSides(builder, spec, lines);
    const places = stations(lines, NEAR_STATIONS),
      count = spec.strakes,
      heights = new Map(places.map(z => [z, lines.strakes(z)])),
      lap = spec.build === 'clinker' ? LAP * Math.min(1, spec.beam) : 0;
    for (const side of [1, -1])
      for (let strake = 0; strake < count; strake++) {
        const painted = paintOf(spec, count - 1 - strake);
        strakeBand(builder, lines, places, {
          low: z => heights.get(z)(strake / count),
          high: z => heights.get(z)((strake + 1) / count),
          lap: strake ? lap : 0,
          smooth: !lap,
          mark: strakeMark(spec, strake, side, painted),
          tone: strakeTone(spec, strake, count, painted),
          side,
        });
        if (strake % 4 === 3) yield;
      }
  }

  /**
   * The inside of an open boat: her planks seen from within, dry and unpainted.
   * @param {object} builder - The timber builder.
   * @param {object} spec - The vessel.
   * @param {object} lines - Her lines.
   */
  function lining(builder, spec, lines) {
    const places = stations(lines, NEAR_STATIONS),
      heights = new Map(places.map(z => [z, lines.strakes(z)])),
      wood = dim(C(spec.hull), 1.12);
    for (const side of [1, -1])
      for (let strake = 0; strake < spec.strakes; strake++) {
        const tone = dim(wood, 0.82 + 0.2 * hash(strake, 5, 220));
        strakeBand(builder, lines, places, {
          low: z => heights.get(z)(strake / spec.strakes),
          high: z => heights.get(z)((strake + 1) / spec.strakes),
          mark: TIMBER_MARKS.strake + TIMBER_MARKS.dry + 2 * strake,
          tone: () => tone,
          side,
          inset: 0.03,
          inside: true,
        });
      }
  }

  // The places of a raised deck's own stations: from its break to her end.
  const castlePlaces = (lines, count, forward) => {
    const edge = forward ? lines.fore[0] : lines.aft[0];
    return stations(lines, count).filter(z => (forward ? z <= edge - 0.001 : z >= edge + 0.001));
  };

  // The sides of her castles over the sheer: straight boards laid along it, and the end of that wall closed at the break.
  function castles(builder, spec, lines) {
    for (const forward of [true, false]) {
      const [edge, rise] = forward ? lines.fore : lines.aft;
      if (!(rise > 0.05) || !(Math.abs(edge) < lines.L * 0.98)) continue;
      const places = castlePlaces(lines, spec.far ? FAR_STATIONS : NEAR_STATIONS, forward),
        boards = Math.max(2, Math.round(rise / CASTLE_BOARD)),
        // from afar one sheet, and the board under the rail where that is painted
        edges = spec.far ? [0, ...(paintOf(spec, 0) ? [1 - 1 / boards] : []), 1] : Array.from({ length: boards + 1 }, (_, i) => i / boards),
        rows = edges.length - 1,
        height = (z, row) => lerp(lines.sheer(z), lines.top(z), edges[row]);
      for (const side of [1, -1])
        for (let row = 0; row < rows; row++) {
          const painted = row === rows - 1 ? paintOf(spec, 0) : null,
            strake = 20 + (forward ? 0 : 10) + row;
          strakeBand(builder, lines, places, {
            low: z => height(z, row),
            high: z => height(z, row + 1),
            mark: strakeMark(spec, strake, side, painted),
            tone: strakeTone(spec, spec.strakes, spec.strakes, painted),
            side,
          });
        }
    }
  }

  /**
   * A timber bent along both her sides, in one piece for each run of her where it does not step.
   * @param {object} builder - The timber builder.
   * @param {object} lines - Her lines.
   * @param {object} shape
   * @param {number} [shape.from] - The first z it reaches, metres; her stem where none is given.
   * @param {number} [shape.to] - The last; her stern where none is given.
   * @param {(z: number) => number[]} shape.place - The point of her starboard side it runs through at a station.
   * @param {number} shape.breadth - Metres athwart her.
   * @param {number} shape.depth - Metres up and down.
   * @param {number[]} shape.colour - Linear.
   */
  function bentAlong(builder, lines, { from = -lines.L, to = lines.L, place, breadth, depth, colour }) {
    const points = stations(lines, NEAR_STATIONS)
        .filter(z => z >= from && z <= to)
        .map(place),
      runs = [[]];
    for (const point of points) {
      const run = runs[runs.length - 1],
        before = run[run.length - 1];
      if (before && Math.abs(point[1] - before[1]) > 0.3 && Math.abs(point[2] - before[2]) < 0.05) runs.push([point]);
      else run.push(point);
    }
    for (const run of runs)
      if (run.length > 1)
        for (const side of [1, -1])
          sweepTimber(
            builder,
            run.map(([x, y, z]) => [side * x, y, z]),
            { breadth, depth, colour },
          );
  }

  /**
   * Her wales: the thick strakes that girdle her, each following the strake that lies at its height amidships, the darkest and
   * heaviest timbers of her side; the moulding her castles stand on; and her skids, the upright timbers amidships that keep what is
   * hoisted in off her planks.
   * @param {object} builder - The timber builder.
   * @param {object} spec - The vessel; `spec.wales` holds their heights over the water amidships, `spec.skids` where along her the
   *   skids stand.
   * @param {object} lines - Her lines.
   */
  function wales(builder, spec, lines) {
    const heft = Math.min(1, spec.beam / 4),
      depth = waleDepth(spec),
      out = 0.02 + 0.05 * heft,
      colour = tarred(spec, WALE_TAR),
      side = (z, y, off) => {
        const [x, , along] = lines.frame(z, lines.uAt(z, y));
        return [x + off, y, along];
      };
    for (const height of spec.wales ?? []) {
      const share = shareAmidships(lines, height);
      bentAlong(builder, lines, { place: z => side(z, lines.strakes(z)(share), out), breadth: 0.06 + 0.12 * heft, depth, colour });
    }
    if (lines.fore[1] > 0.3 || lines.aft[1] > 0.3)
      bentAlong(builder, lines, {
        place: z => side(z, lines.sheer(z) - 0.09, 0.03),
        breadth: 0.14,
        depth: 0.15,
        colour: tarred(spec, 0.45),
      });
    for (const z of spec.skids ?? [])
      for (const [low, high] of [[spec.wales?.[0] ?? 0.4, lines.top(z) - 0.12]])
        for (const hand of [1, -1])
          sweepTimber(
            builder,
            Array.from({ length: 7 }, (_, i) => side(z, lerp(low, high, i / 6), out + 0.02)).map(([x, y, along]) => [hand * x, y, along]),
            { breadth: 0.12, depth: 0.14, side: [1, 0, 0], colour: tarred(spec, 0.55) },
          );
  }

  /**
   * Her cap rail, worn pale by hands, and at each break of her decks the bracket that brings a castle's rail down to the waist's.
   * @param {object} builder - The timber builder.
   * @param {object} spec - The vessel.
   * @param {object} lines - Her lines.
   */
  function capRail(builder, spec, lines) {
    const heft = Math.min(1, lines.rail),
      worn = mixed(C(spec.hull), BLEACH, 0.35 * (spec.weather ?? 1)),
      place = z => {
        const [x, y, along] = lines.frame(z, 1);
        return [Math.max(0, x - 0.045), y + 0.02, along];
      };
    bentAlong(builder, lines, { place, breadth: 0.2 * heft, depth: 0.075 * heft, colour: worn });
    for (const [edge, rise, toWaist] of [
      [...lines.fore, 1],
      [...lines.aft, -1],
      [...lines.drift, -1],
    ].map(([edge, , way]) => [edge, lines.top(edge - way * 0.001) - lines.top(edge + way * 0.001), way])) {
      if (!(rise > 0.3) || !(Math.abs(edge) < lines.L * 0.95)) continue;
      const long = rise * 0.7,
        curve = Array.from({ length: 7 }, (_, i) => {
          const share = i / 6,
            z = edge + toWaist * long * share,
            [x] = lines.frame(z, 1);
          return [x - 0.045, lines.top(z + toWaist * 0.001) + rise * Math.pow(1 - share, 2.6) * 0.96, z];
        });
      for (const side of [1, -1]) {
        const bent = curve.map(([x, y, z]) => [side * x, y, z]);
        sweepTimber(builder, bent, { breadth: 0.09, depth: 0.09, colour: worn });
        // the boards under it, down to the waist's rail
        for (let i = 0; i < 6; i++) {
          const [a, b] = [bent[i], bent[i + 1]],
            foot = ([x, , z]) => [x, lines.top(z + toWaist * 0.001), z],
            face = [foot(a), a, b, foot(b)];
          for (const corners of [face, [...face].reverse()]) board(builder, corners, dim(worn, 0.8));
        }
      }
    }
  }

  function* planking(builder, spec, lines) {
    yield* sides(builder, spec, lines);
    yield;
    castles(builder, spec, lines);
    yield;
    if (!lines.pointed) stern(builder, spec, lines);
  }

  return { planking, lining, bentAlong, wales, capRail };
}
