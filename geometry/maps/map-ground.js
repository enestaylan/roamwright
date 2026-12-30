/**
 * The ground of a real place: its measured heights with its coast, rivers, lakes, streets and quays laid into them, each by the
 * maker the engine has for it (`createCoast` for the sea's shore and the lakes', `createLandWaters` for the rivers). A raster with a point every thirty metres knows nothing of a
 * river eight metres wide or a beach; the lines of the map do, and here the two are brought to agree.
 *
 * It is one function of a place, the same on a page and in a worker, and is best read through a baked sheet
 * ({@link geometry/maps/map-land!createMapLand createMapLand}).
 *
 * ```js
 * const heights = { x0: 0, z0: 0, spacing: 30, columns: 6, rows: 6, values: new Float32Array(36).fill(4) },
 *   { data } = mendMapData({ heights, streets: [{ line: [[10, 20], [130, 90]], width: 6 }] });
 * const ground = createMapGround({ data, noise: createNoise(3) });
 * ```
 *
 * @level place
 * @need the ground of a real place, with its coast, rivers, streets and quays cut into it
 * @module
 */

import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { spacedCurve } from '../../math/plane/curve.js';
import { course } from '../../math/plane/ways.js';
import { createCoast } from '../land/coastline.js';
import { createLandWaters } from '../land/land-waters.js';
import { RASTER_SHAPE, createRasterGround } from './map-heights.js';
import { climbToBridges, layMapStreets } from './map-streets.js';
import { nearestPathPoint, pathBox, pathSections } from '../ground/path-field.js';
import { outlineDistance, outlineEdges } from '../ground/shore-grid.js';

/** How a map's lines are laid into its heights, in metres unless said. */
export const MAP_GROUND_SHAPE = {
  /** The sea floor falls this many metres for each metre from the shore, */
  seaSlope: 0.07,
  /** to so deep, where the heights know nothing deeper. */
  seaDepth: 14,
  /** Metres inland over which the ground comes down from its measured height to a beach at the water, */
  beach: [6, 34],
  /** and how the beach itself rises, metres a metre, and to what height at the most. */
  beachRise: [0.09, 1.5],
  /** A river's water lies this far under the measured ground beside it. */
  riverUnder: 1.1,
  /** Past a river's edge, over how many metres its bank passes into the measured ground. */
  riverBank: 40,
  /** A lake's floor falls to its full depth over so many metres from its shore, and lower ground beside it is its bank for so many. */
  lakeShore: [14, 12],
  /** Higher ground comes down to a lake this many metres a metre at the most, and from no farther than so many metres. */
  lakeSide: [0.34, 70],
  /** Past a street's edge, over how many metres its level passes into the ground's. */
  streetVerge: 5,
  /** How steeply one goes down to a bridge through the valley's side, as rise over run. */
  streetDown: 0.22,
  /** The relief made up between the measured points, times its measure in `RASTER_SHAPE`: 0 leaves a paved town smooth. */
  relief: 1,
  /** How deep the water stands at a quay, */
  quayDepth: 3.2,
  /** and how far inland its top is level before the ground goes its own way, and has. */
  quayLevel: [16, 34],
};

// The middle one of the lengths of the outlines' sides that lie in the area: how closely the shore was surveyed.
function surveyStep(outlines, area) {
  const within = ([x, z]) => x >= area.x0 && x <= area.x0 + area.size && z >= area.z0 && z <= area.z0 + area.size,
    sides = [];
  for (const ring of outlines)
    ring.forEach((point, i) => {
      const next = ring[(i + 1) % ring.length];
      if (within(point) && within(next)) sides.push(Math.hypot(next[0] - point[0], next[1] - point[1]));
    });
  sides.sort((a, b) => a - b);
  return clamp(sides[sides.length >> 1] ?? 100, 4, 400);
}

// The square round an outline, so many metres past it on every side.
function squareAbout(outline, past) {
  const [xs, zs] = [0, 1].map(axis => outline.map(point => point[axis])),
    [west, north] = [Math.min(...xs), Math.min(...zs)],
    [wide, high] = [Math.max(...xs) - west, Math.max(...zs) - north],
    size = Math.max(wide, high) + 2 * past;
  return { x0: west + (wide - size) / 2, z0: north + (high - size) / 2, size };
}

const SPOT_REACH = 15; // metres over which the ground is drawn to a single height that does not say

// How much higher the ground lies than the grid has it, drawn from the single heights near a place: at each of them all it takes, between
// several the mean of theirs by nearness, and past the reach of the last nothing.
function drawToSpots(spots, plainAt) {
  const drawn = spots.map(({ x, z, height, reach = SPOT_REACH }) => ({ x, z, reach, more: height - plainAt(x, z) }));
  return (x, z) => {
    let weights = 0,
      sum = 0,
      nearest = 1;
    for (const spot of drawn) {
      const away = ((x - spot.x) ** 2 + (z - spot.z) ** 2) / (spot.reach * spot.reach);
      if (away >= 1) continue;
      const weight = (1 - away) ** 2 / (away + 0.02); // steep enough that each keeps its own height among the others
      sum += weight * spot.more;
      weights += weight;
      nearest = Math.min(nearest, away);
    }
    return weights ? (sum / weights) * sstep(1, 0, Math.sqrt(nearest)) : 0;
  };
}

const LAKE_POINTS = 5, // metres between the points of a lake's water
  UNDER_LAKE_BANK = 2.5; // metres it runs in under the bank, so that the shore seen is where ground and water meet

// A lake as the coast's maker shapes its shore: how far inside it a place lies, and the outline of its water.
function layLake(lake, { noise, seed, keeps }) {
  // an outline of a few points is rounded through them; a finely surveyed one is taken as it is
  const outline = lake.outline.length < FINE_SHORE ? course(lake.outline).pts : lake.outline,
    step = surveyStep([lake.outline], squareAbout(lake.outline, 1)),
    area = squareAbout(outline, step),
    shore = createCoast({
      noise,
      outlines: [outline],
      area,
      cells: clamp(Math.round((area.size / step) * 4), 48, 160),
      hard: 0.2, // a lake's small waves cut no cliffs
      keeps: keeps.filter(([x, z]) => x > area.x0 && x < area.x0 + area.size && z > area.z0 && z < area.z0 + area.size),
      seed: seed + Math.round(lake.outline[0][0]),
      shape: surveyedCoast(step),
    });
  const insideAt = shore.distanceAt,
    water = spacedCurve([...outline, outline[0]], LAKE_POINTS).slice(0, -1);
  for (const point of water)
    for (let turn = 0; turn < 4; turn++) {
      // down the slope of the distance to the line that lies so far under the bank
      const [x, z] = point,
        slopeX = (insideAt(x + 1, z) - insideAt(x - 1, z)) / 2,
        slopeZ = (insideAt(x, z + 1) - insideAt(x, z - 1)) / 2,
        steep = slopeX * slopeX + slopeZ * slopeZ,
        far = clamp((insideAt(x, z) + UNDER_LAKE_BANK) / Math.max(steep, 0.25), -step, step);
      point[0] -= slopeX * far;
      point[1] -= slopeZ * far;
    }
  return { ...lake, outline, water, area, insideAt };
}

// How wide a bed the land's waters are to cut for a river whose water is `width` metres across. They measure to the foot of the
// bank, which rises from the bed to 0.9 m over the water between seven tenths of the half width and 7 m past it, so the water
// lies wider than its bed: by where that rise passes its level.
function cutWidth(width, depth) {
  let [low, high] = [0, 1];
  for (let i = 0; i < 20; i++) {
    const middle = (low + high) / 2;
    if (sstep(0, 1, middle) < depth / (depth + 0.9)) low = middle;
    else high = middle;
  }
  return 2 * Math.max(0.8, (width / 2 - 7 * low) / (0.7 + 0.3 * low));
}
const FINE_SHORE = 60; // points round a lake from which on its corners are not rounded

/**
 * The coast maker's shape for a shore, of a sea or a lake, that was surveyed and not dreamt up: nothing moves farther than the survey left open, no
 * skerry or spit is added, and the bays and coves between two points are as small as the points are close.
 * @param {number} step - Metres between the points of the survey.
 * @returns {Partial<typeof import('../land/coastline.js').COAST_SHAPE>} Changes to `COAST_SHAPE`.
 */
export const surveyedCoast = step => ({
  wear: step * 0.2,
  headland: [1450, 0],
  bay: [step * 1.9, step * 0.03, step * 0.12],
  arc: [step * 2.6, step * 0.035],
  cove: [step * 0.7, step * 0.09],
  reach: [Math.max(60, step * 3), Math.max(150, step * 7)],
  neck: [0.3, step * 2],
  margin: step * 4,
  skerry: [430, 0, 22, 58],
  spit: [700, 0, 420, 34],
  berth: 6,
});

/**
 * The ground a map's heights cover.
 * @param {import('./map-heights.js').HeightRaster} heights - The heights, mended.
 * @returns {{ x0: number, z0: number, size: number, wide: number, high: number }} The square about them from its north-west corner, and their own two sides, metres.
 */
export function mapArea({ x0, z0, columns, rows, spacing }) {
  const [spacingX, spacingZ] = Array.isArray(spacing) ? spacing : [spacing, spacing],
    wide = (columns - 1) * spacingX,
    high = (rows - 1) * spacingZ;
  return { x0, z0, size: Math.max(wide, high), wide, high };
}

/**
 * Lay the lines of a map into its heights.
 * @param {object} options
 * @param {import('./map-features.js').MapData} options.data - The place, mended (`mendMapData`).
 * @param {{ vnoise: Function, fbm: Function }} options.noise - The world's noise (`createNoise`).
 * @param {number} [options.seed=0] - What is made up between the measured points: other values, other gullies and coves.
 * @param {number} [options.spacing=5] - Metres between the points of the sheet the ground will be baked to: a quay's wall is cut
 *   so far behind its face that no triangle of the sheet stands out of it.
 * @param {Partial<typeof MAP_GROUND_SHAPE>} [options.shape] - Changes to {@link MAP_GROUND_SHAPE}.
 * @returns {MapGround}
 */
export function createMapGround({ data, noise, seed = 0, spacing = 5, shape = {} }) {
  const form = { ...MAP_GROUND_SHAPE, ...shape },
    { heights, coast: outlines, rivers, lakes, streets, footprints, quays } = data,
    [spacingX, spacingZ] = heights.spacing,
    area = mapArea(heights),
    { wide, high } = area,
    raster = createRasterGround(heights, { noise, seed, shape: { relief: RASTER_SHAPE.relief * form.relief } }),
    spotsAt = drawToSpots(data.spots ?? [], raster.plainAt);
  const site = {
    wet: 0,
    silt: 0,
    mud: 0,
    chasm: 0,
    water: 0,
    toSea: 0,
    riverWater: -Infinity,
    shore: Infinity,
    street: 0,
    streetEdge: Infinity,
    quay: 0,
  };

  // ── The shore ──
  const lived = [...footprints.flatMap(({ outline }) => outline), ...streets.flatMap(({ line }) => spacedCurve(line, 20))];
  let coast = null;
  if (outlines.length) {
    const step = surveyStep(outlines, area),
      drawn = outlines.map(outlineEdges),
      drawnAt = (x, z) => drawn.reduce((most, edges) => Math.max(most, outlineDistance(edges, x, z)), -Infinity),
      byShore = ([x, z]) => Math.abs(drawnAt(x, z)) < step * 0.4 + 10,
      steepAt = (x, z) =>
        Math.hypot(raster.plainAt(x + 20, z) - raster.plainAt(x - 20, z), raster.plainAt(x, z + 20) - raster.plainAt(x, z - 20)) / 40;
    coast = createCoast({
      noise,
      outlines,
      area,
      cells: clamp(Math.round((area.size / step) * 3), 64, 320),
      hard: (x, z) => sstep(0.08, 0.5, steepAt(x, z)), // where the land comes down steeply its shore is rock
      // a quay is as it was built, and what people have built stays dry
      holds: quays.flatMap(({ line }) => spacedCurve(line, 15).map(([x, z]) => [x, z, 14, 45])),
      keeps: lived.filter(byShore),
      seed,
      shape: surveyedCoast(step),
    });
  }
  const quayPaths = quays.map(quay => ({
      line: quay.line,
      box: pathBox(quay.line),
      sections: pathSections(quay.line),
      height: quay.height,
    })),
    near = { d: 0, t: 0, side: 1 },
    lip = spacing * 1.3; // metres behind a quay's face at which the ground's own edge is cut
  // The measured ground with its shore: a beach, a cliff's foot or a quay, and the sea's floor.
  function shored(x, z) {
    const measured = raster.heightAt(x, z) + spotsAt(x, z);
    site.shore = Infinity;
    site.quay = 0;
    if (!coast) return measured;
    const inland = (site.shore = coast.distanceAt(x, z)),
      rise = Math.min(form.beachRise[1], inland * form.beachRise[0]),
      floor = Math.max(-form.seaDepth, inland * form.seaSlope); // the measured depths take over a little way out, so the water's edge has no step
    let level =
      inland > 0
        ? lerp(rise, Math.max(measured, rise), sstep(form.beach[0], lerp(form.beach[1], form.beach[0] + 5, coast.rockAt(x, z)), inland))
        : lerp(floor, Math.min(measured, floor), sstep(0, -form.beach[1], inland));
    if (inland > -60 && inland < form.quayLevel[1] + 4)
      for (const path of quayPaths) {
        if (!nearestPathPoint(path, x, z, form.quayLevel[1], near) || near.t <= 0 || near.t >= 1) continue;
        const behind = inland > 0 ? near.d : -near.d;
        site.quay = Math.max(site.quay, sstep(form.quayLevel[1], form.quayLevel[0], near.d));
        level =
          behind < lip ? Math.min(level, -form.quayDepth) : lerp(path.height, level, sstep(form.quayLevel[0], form.quayLevel[1], behind));
      }
    return level;
  }

  // ── Streets, rivers and lakes ──
  const laid = layMapStreets(streets, shored),
    graded = { share: 0, level: 0, edge: 0 },
    waters = createLandWaters({ vnoise: noise.vnoise, site });
  const basins = lakes.map(lake => layLake(lake, { noise, seed, keeps: lived }));
  // Metres inside a lake; less than 0 outside it, and -Infinity past where it shapes the ground.
  const insideLake = ({ area: about, insideAt }, x, z) => {
    const far = form.lakeSide[1];
    return x < about.x0 - far || z < about.z0 - far || x > about.x0 + about.size + far || z > about.z0 + about.size + far
      ? -Infinity
      : insideAt(x, z);
  };
  waters.layOut({ rivers: rivers.map(riverOf), lakes: [], sea: 0 });
  const channels = waters.channels.map((channel, i) => ({ ...channel, width: rivers[i].width }));
  const ramps = climbToBridges(laid.streets, channels);

  // A river of the map as the land's waters take it: its water under the ground beside it, never rising, and at its end the
  // level of what it runs into. Where it comes from or goes off the map it runs on past the edge.
  function riverOf(river, index) {
    const line = river.line.slice(),
      [first, second] = line,
      last = line[line.length - 1],
      before = line[line.length - 2];
    const onward = ([x, z], [fromX, fromZ], far) => {
      const length = Math.hypot(x - fromX, z - fromZ);
      return [x + ((x - fromX) / length) * far, z + ((z - fromZ) / length) * far];
    };
    const atEdge = ([x, z]) =>
      Math.min(x - area.x0, area.x0 + wide - x, z - area.z0, area.z0 + high - z) < 1.5 * Math.max(spacingX, spacingZ);
    if (atEdge(first)) line.unshift(onward(first, second, 110 + 10 * river.width));
    if (!river.into && atEdge(last)) line.push(onward(last, before, 950));
    const lake = river.into === 'lake' ? basins.find(basin => basin.insideAt(...last) > -1) : null,
      end = river.into === 'sea' ? 0 : lake ? lake.level : null,
      points = spacedCurve(line, 8),
      every = Math.max(1, Math.round(Math.min(spacingX, spacingZ) / 8)),
      marks = [];
    let water = Infinity;
    points.forEach(([x, z], i) => {
      const beside = Math.max(raster.plainAt(x, z) - form.riverUnder, end ?? -Infinity, coast ? 0 : -Infinity);
      water = Math.min(water, beside);
      if (i % every === 0 && i > 0 && i < points.length - 1) marks.push([i / (points.length - 1), water]);
    });
    const source = Math.max(raster.plainAt(...points[0]) - form.riverUnder, marks[0]?.[1] ?? water);
    return {
      id: `river-${index}`,
      pts: line,
      level: [source, end ?? water],
      marks,
      width: cutWidth(river.width, river.depth),
      depth: river.depth,
      valley: river.width / 2 + form.riverBank,
      own: [-1, 0], // it is as wide at its head as the map says
      into: lake ? `lake-${basins.indexOf(lake)}` : undefined,
      dies: !river.into,
      inletRise: lake ? 1 : undefined,
    };
  }
  function heightAt(x, z) {
    let level = shored(x, z);
    site.street = 0;
    site.streetEdge = Infinity;
    const onStreet = laid.levelAt(x, z, form.streetVerge, graded);
    if (onStreet) {
      site.streetEdge = graded.edge;
      if (site.shore > lip) {
        site.street = graded.share;
        level = lerp(level, graded.level, graded.share);
      }
    }
    level = waters.carve(x, z, level);
    if (onStreet)
      for (const { x: atX, z: atZ, deck, from, to, reach } of ramps) {
        // a river's valley is cut through every street, but not through the ramps that lead up to a bridge
        const out = Math.hypot(x - atX, z - atZ);
        if (out <= from || out >= reach) continue;
        const ramp = Math.min(graded.level, deck + Math.max(0, out - to) * form.streetDown);
        level = Math.max(level, lerp(level, ramp, graded.share * sstep(from, to, out)));
      }
    for (const basin of basins) {
      const [grade, far] = form.lakeSide,
        inside = insideLake(basin, x, z);
      if (inside < -far) continue;
      if (inside > 0) level = Math.min(level, basin.level - 0.1 - (basin.depth - 0.1) * sstep(0, form.lakeShore[0], inside));
      else {
        // the bank: never so low that the water would run out, and never steeper than its grade up to higher ground
        const least = basin.level + 0.05 - inside * 0.08,
          most = least - inside * grade * sstep(0, -12, inside);
        level =
          level > most
            ? lerp(most, level, sstep(-far * 0.6, -far, inside))
            : Math.max(level, lerp(least, level, sstep(0, -form.lakeShore[1], inside)));
      }
      if (inside > -1.5) site.water = basin.level;
      site.wet = Math.max(site.wet, sstep(-form.lakeShore[1], -2, inside));
    }
    return level;
  }
  return {
    heightAt,
    site,
    area,
    coast,
    shoreAt: coast ? coast.distanceAt : () => Infinity,
    channels,
    lakes: basins,
    streets: laid.streets,
    streetDistance: laid.distanceAt,
    lakeDistance: (x, z) => basins.reduce((least, basin) => Math.min(least, -insideLake(basin, x, z)), Infinity),
    riverDistance: (x, z) =>
      channels.reduce(
        (least, river) => (nearestPathPoint(river, x, z, 200 + river.width / 2, near) ? Math.min(least, near.d - river.width / 2) : least),
        Infinity,
      ),
  };
}

/**
 * @typedef {object} MapGround
 * @property {(x: number, z: number) => number} heightAt - The finished ground, metres over the sea; it fills `site` on the way.
 * @property {object} site - What the place last asked for is like: `shore` (metres inland, less than 0 at sea, Infinity with no sea),
 *   `street` (how far it is a street's ground, 0 to 1), `streetEdge` (metres to the nearest street's edge, if one is near), `quay`
 *   (how far it is a quay's level ground, 0 to 1), and what the waters write (`wet`, `water` the level of the water that lies there, …).
 * @property {{ x0: number, z0: number, size: number, wide: number, high: number }} area - The square about the place's heights, and their own two sides.
 * @property {object | null} coast - The shore (`createCoast`), or null without a sea.
 * @property {(x: number, z: number) => number} shoreAt - Metres inland of the shore; Infinity without a sea.
 * @property {object[]} channels - The rivers as cut (`createLandWaters`), for their water.
 * @property {object[]} lakes - The lakes, each with its `outline`, its `level`, `insideAt(x, z)`, how many metres inside its shore a place
 *   lies, and `water`, the outline of its surface, which runs a little in under the bank so that the shore seen is where ground and
 *   water meet.
 * @property {import('./map-streets.js').LaidStreet[]} streets - The streets as laid.
 * @property {(x: number, z: number) => number} streetDistance - Metres to the nearest street's edge; Infinity past 64 m.
 * @property {(x: number, z: number) => number} lakeDistance - Metres to the nearest lake's shore, less than 0 in it; Infinity where none is near.
 * @property {(x: number, z: number) => number} riverDistance - Metres to the nearest river's bank; Infinity past 200 m.
 */
