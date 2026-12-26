/**
 * Parts a farmed land into parcels, as people have parted it over a long time, and says what each is put to.
 *
 * ```js
 * const survey = createFieldSurvey({ noise: createNoise(7).vnoise, height: () => 15 });
 * ```
 *
 * @level part
 * @need farmland parted into fields, each put to its use, with its yards and tracks
 * @module
 */

import { ringContains, segmentDistance } from '../ground/path-field.js';
import { softenFieldCoverage, extendFieldBorders } from './field-map.js';
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { spacedCurve } from '../../math/plane/curve.js';
import { mulberry32 } from '../../math/numbers/random.js';

/** What a parcel is put to. The numbers are the field map's (times `kindStep` in its green channel), so the ground shader, the
 *  grass and the builders all read the same. */
export const FIELD_USE = Object.freeze({ plough: 0, grain: 1, grass: 2, fallow: 3, orchard: 4, yard: 5, shoots: 6 });

/**
 * The shape of a survey of farmland, in metres: the wander that bends every reading of a straight-chained plan (boundaries,
 * crop rows, hedges, walls and drains all curve together), the jitter of its corners, how the season's work is shared out
 * among parcels, the field map's encoding, and the noise seeds.
 */
export const FIELD_SURVEY = Object.freeze({
  /** A broad swing and a finer wobble on it, each over its span, and how far a parcel's drawing reaches past its outline. */
  bend: { broad: 6.5, broadSpan: 52, fine: 1.4, fineSpan: 17, reach: 8 },
  bendSeeds: [911, 912],
  /** Metres a survey corner may stand off its chain, along and across, and how far the rows slant with it. */
  chainJitter: 25,
  slant: 0.095,
  /** How far each corner of a parcel is pulled towards its middle: its chain corners, and the middle of each side. */
  corner: 0.045,
  cornerAcross: 0.055,
  side: 0.05,
  sideAcross: 0.06,
  sideJitter: [6, 5],
  /** Of the ploughed parcels, those already sown and showing green. */
  shootsShare: 0.4,
  /** How far the season's work has got in a parcel, as [share of such parcels, least, most of the parcel done]. */
  progress: {
    [FIELD_USE.plough]: [
      [0.5, 1, 1],
      [0.5, 0.3, 0.8],
    ],
    [FIELD_USE.shoots]: [[1, 1, 1]],
    [FIELD_USE.grain]: [
      [0.3, 0, 0],
      [0.4, 0.25, 0.8],
      [0.3, 1, 1],
    ],
    [FIELD_USE.grass]: [
      [0.62, 0, 0],
      [0.38, 0.4, 1],
    ],
  },
  /** The uses a surveyed parcel is drawn from, each as likely as its share of the list. */
  draw: [
    FIELD_USE.plough,
    FIELD_USE.grain,
    FIELD_USE.grass,
    FIELD_USE.fallow,
    FIELD_USE.grain,
    FIELD_USE.plough,
    FIELD_USE.grass,
    FIELD_USE.fallow,
    FIELD_USE.orchard,
    FIELD_USE.grass,
  ],
  /** The field map's step between uses, as a ground shader reads it (`field-surface.js`'s `kindStep`). */
  kindStep: 42,
  /** The field map: metres a byte of distance stands for, the byte where the season's work stops and the steps of it to a metre
   *  from that line, how far across the rows an edge must run to be a row end, and the bend map's step in texels. */
  lotMetres: 255 / 12.75,
  workLevel: 127.5,
  workMetres: 20,
  endEdge: 0.5,
  bendStep: 4,
  /** The raggedness of a parcel's edge and the noise on its work line: the span of each noise and its seed, and the metres. */
  ragged: { span: 2.7, seed: 915, metres: 0.8 },
  workNoise: { span: 6, seed: 916, metres: 1.6 },
  edgeLeast: 0.23,
  fieldSeeds: [3530, 3571],
});

/**
 * A survey of farmland: parcels laid out in rows from a few chained areas, each given a use and a stage of the season's work,
 * with farmyards, their tracks to the nearest road and the drains between parcels; and the field maps that the ground, the
 * grass and the builders read (a use, a coverage, how far the work has reached, and the distance to the parcel's edge). The
 * plan lives in a `fields` record the caller keeps between calls: `{ x, z, w, d, scale, parcels, yards, tracks, ditches, ditchD,
 * sites }` before the maps are laid out, then `width`, `height`, `data`, `lots`, `bend`... Pure arithmetic over the caller's
 * readers, for the page or a worker.
 *
 * @param {object} readers
 * @param {(x: number, z: number, seed: number) => number} readers.noise - Seeded value noise (`createNoise`).
 * @param {(x: number, z: number) => number} [readers.road] - Metres from a place to the nearest road (used when drawing maps).
 * @param {(x: number, z: number) => number} [readers.ditchRoad] - Metres from a place to the nearest road when planning drains (defaults to `road`).
 * @param {(x: number, z: number) => number} [readers.river] - Metres from a place to the nearest stream.
 * @param {(x: number, z: number) => number} [readers.height] - The terrain's height at a place, metres.
 * @param {(x: number, z: number) => boolean} [readers.clear] - Whether a place may be farmed at all: the caller keeps its towns,
 *  its waters and its landmarks out.
 * @param {(path: number[][], radius: number, distances: Float32Array) => void} [readers.stamp] - Writes the distance to a path's
 *  nearest point, up to `radius` metres, into a grid (one value to the ground's cell).
 * @param {Function} [readers.random] - A repeatable stream maker, called with a seed (`mulberry32`).
 * @param {Partial<typeof FIELD_SURVEY>} [readers.shape] - Changes to {@link FIELD_SURVEY}.
 * @returns {{ USE: typeof FIELD_USE, bend: Function, unbend: Function, plan: Function, boundary: Function, yardAt: Function,
 *   trackAt: Function, layOut: Function, draw: Function, maps: Function, lot: Function, points: Function, pixel: Function,
 *   cleared: Function }}
 */
export function createFieldSurvey({
  noise,
  road = () => Infinity,
  ditchRoad = road,
  river = () => Infinity,
  height = () => 10,
  clear = () => true,
  stamp = () => {},
  random = mulberry32,
  shape = {},
}) {
  const {
    bend: BEND,
    bendSeeds,
    chainJitter,
    slant,
    corner,
    cornerAcross,
    side,
    sideAcross,
    sideJitter,
    shootsShare,
    progress: PROGRESS,
    draw: USE_DRAW,
    lotMetres: LOT_METRES,
    workLevel: WORK_LEVEL,
    workMetres: WORK_METRES,
    endEdge: END_EDGE,
    bendStep: BEND_STEP,
    ragged,
    workNoise,
    edgeLeast,
    fieldSeeds,
    kindStep,
  } = { ...FIELD_SURVEY, ...shape };
  const _bent = [0, 0];

  // The survey is drawn with straight chains, but the land it was laid on is not: every reading of the plan first moves the
  // point by a slow wander, so boundaries, crop rows, hedges, walls and drains all curve together.
  const wander = (x, z, seed) =>
    (noise(x / BEND.broadSpan, z / BEND.broadSpan, seed) - 0.5) * 2 * BEND.broad +
    (noise(x / BEND.fineSpan, z / BEND.fineSpan, seed + 2) - 0.5) * 2 * BEND.fine;
  // The point of the plan that lies under a point of the land.
  function bend(x, z, out) {
    out[0] = x + wander(x, z, bendSeeds[0]);
    out[1] = z + wander(x, z, bendSeeds[1]);
    return out;
  }
  // The point of the land for a point of the plan: the bend undone, by a few fixed-point steps.
  function unbend(px, pz, out) {
    let x = px,
      z = pz;
    for (let step = 0; step < 4; step++) {
      bend(x, z, _bent);
      x += px - _bent[0];
      z += pz - _bent[1];
    }
    out[0] = x;
    out[1] = z;
    return out;
  }

  // Gives a parcel what the survey's outline does not say: its own tint, the stage of its work, and its extent along and across
  // its rows.
  function describeParcel(parcel, rng) {
    if (parcel.use === FIELD_USE.plough && rng() < shootsShare) parcel.use = FIELD_USE.shoots;
    parcel.tint = rng();
    parcel.progress = 0;
    let pick = rng();
    for (const [share, least, most] of PROGRESS[parcel.use] || []) {
      if (pick < share) {
        parcel.progress = lerp(least, most, rng());
        break;
      }
      pick -= share;
    }
    const c = Math.cos(parcel.angle),
      s = Math.sin(parcel.angle);
    parcel.axis = [c, s];
    parcel.along = [Infinity, -Infinity];
    parcel.across = [Infinity, -Infinity];
    for (const [x, z] of parcel.ring) {
      const u = x * c + z * s,
        v = z * c - x * s;
      parcel.along = [Math.min(parcel.along[0], u), Math.max(parcel.along[1], u)];
      parcel.across = [Math.min(parcel.across[0], v), Math.max(parcel.across[1], v)];
    }
  }
  // How many metres a point of the plan lies inside the part of its parcel the season's work has reached (negative: not reached).
  function workedDepth(parcel, px, pz) {
    if (parcel.progress <= 0) return -Infinity;
    if (parcel.progress >= 1) return Infinity;
    const v = pz * parcel.axis[0] - px * parcel.axis[1];
    return lerp(parcel.across[0], parcel.across[1], parcel.progress) - v;
  }

  // How far a place lies in a farmyard (0..1): a rectangle round each yard's middle, turned to face its way.
  function yardAt(fields, x, z) {
    let mask = 0;
    for (const { x: cx, z: cz, c, s } of fields.yards) {
      const dx = x - cx,
        dz = z - cz;
      if (Math.abs(dx) > 20 || Math.abs(dz) > 20) continue;
      mask = Math.max(mask, sstep(1.16, 0.91, Math.max(Math.abs(dx * c - dz * s) / 12.5, Math.abs(dx * s + dz * c) / 11.7)));
    }
    return mask;
  }
  // Metres from a place to the nearest farmyard's track, or `radius` where none is nearer.
  function trackAt(fields, x, z, radius) {
    let nearest = radius;
    for (const path of fields.tracks) {
      const a = path[0],
        b = path[path.length - 1];
      if (x < Math.min(a[0], b[0]) - 13 || x > Math.max(a[0], b[0]) + 13 || z < Math.min(a[1], b[1]) - 13 || z > Math.max(a[1], b[1]) + 13)
        continue;
      for (let i = 1; i < path.length; i++) {
        if (Math.abs(x - path[i][0]) > radius + 2 || Math.abs(z - path[i][1]) > radius + 2) continue;
        nearest = Math.min(nearest, segmentDistance(x, z, path[i - 1], path[i]));
      }
    }
    return nearest;
  }

  /**
   * Surveys the farmland into `fields`: a parcel to each cell of each area's chained grid, the farmyards and their tracks, and
   * the drains between parcels.
   *
   * @param {object} fields - The record to fill (its `parcels`, `yards`, `tracks`, `ditches`, `ditchD` and `sites`).
   * @param {object} farmland - `areas`: each `{ x, z, dx: number[], dz: number[], slant }`, the chain's corner, the lengths
   *   of its cells along and across in metres, and how far the rows slant; `yards`: each `{ x, z, angle, road, bend }`, the
   *   yard's middle and facing, the road its track joins and the point of the road it joins at; `roads`: by a yard's `road`,
   *   each `{ fine: number[][] }`, the road's line; and `seed`.
   * @param {number[][]} sites - The grounds the countryside's scenes are played on, which the plan keeps clear.
   * @param {number} [gridLength] - The cells of the ground's grid, for the drains' distances.
   */
  function plan(fields, farmland, sites, gridLength = 0) {
    fields.sites = sites;
    const rng = random(farmland.seed + fieldSeeds[0]),
      stageRng = random(farmland.seed + fieldSeeds[1]);
    for (const area of farmland.areas) {
      const rows = [];
      let zz = area.z;
      for (let j = 0; j <= area.dz.length; j++) {
        const row = [];
        let xx = area.x;
        for (let i = 0; i <= area.dx.length; i++) {
          row.push([
            xx + (zz - area.z) * area.slant + (rng() - 0.5) * chainJitter,
            zz + (rng() - 0.5) * chainJitter + (xx - area.x) * slant,
          ]);
          xx += area.dx[i] || 0;
        }
        rows.push(row);
        zz += area.dz[j] || 0;
      }
      for (let j = 0; j < area.dz.length; j++)
        for (let i = 0; i < area.dx.length; i++) {
          const corners = [rows[j][i], rows[j][i + 1], rows[j + 1][i + 1], rows[j + 1][i]];
          const center = corners.reduce((p, q) => [p[0] + q[0] / 4, p[1] + q[1] / 4], [0, 0]);
          const ring = [];
          for (let k = 0; k < 4; k++) {
            const a = corners[k],
              b = corners[(k + 1) % 4];
            ring.push([lerp(a[0], center[0], corner), lerp(a[1], center[1], cornerAcross)]);
            ring.push([
              lerp((a[0] + b[0]) / 2, center[0], side) + (rng() - 0.5) * sideJitter[0],
              lerp((a[1] + b[1]) / 2, center[1], sideAcross) + (rng() - 0.5) * sideJitter[1],
            ]);
          }
          const use = USE_DRAW[Math.floor(rng() * USE_DRAW.length)];
          const a = corners[0],
            b = corners[area.dx[i] > area.dz[j] * (0.85 + rng() * 0.4) ? 1 : 3];
          const angle = (Math.atan2(b[1] - a[1], b[0] - a[0]) + Math.PI * 2) % Math.PI;
          const edges = [0, 1, 2, 3].map(k => (k === 1 || k === 2 ? Math.floor(rng() * 9) : -1));
          fields.parcels.push({ ring, use, angle, edges, row: j, col: i });
        }
    }
    for (const parcel of fields.parcels) describeParcel(parcel, stageRng);
    for (const { x, z, angle, road: roadId, bend: bendAt } of farmland.yards) {
      const line = farmland.roads[roadId].fine;
      const end = line.reduce((a, b) =>
        Math.hypot(a[0] - bendAt[0], a[1] - bendAt[1]) < Math.hypot(b[0] - bendAt[0], b[1] - bendAt[1]) ? a : b,
      );
      const mouth = [x + Math.sin(angle) * 11.5, z + Math.cos(angle) * 11.5];
      fields.yards.push({ x, z, angle, c: Math.cos(angle), s: Math.sin(angle) });
      fields.tracks.push(spacedCurve([mouth, bendAt, end], 1.4));
    }
    // a drain down the far side of every other row of parcels, where nothing else stands in its way
    for (const parcel of fields.parcels)
      for (let e = 0; e < 4; e++) {
        if (parcel.edges[e] !== 0 || parcel.row % 2 === 0) continue;
        const line = boundary(parcel, e, 9);
        if (!line.every(p => clear(...p) && ditchRoad(...p) > 12 && yardAt(fields, ...p) < 0.01 && trackAt(fields, ...p, 6) > 5.5))
          continue;
        fields.ditches.push(spacedCurve(line, 2));
      }
    fields.ditchD = new Float32Array(gridLength).fill(99);
    for (const ditch of fields.ditches) stamp(ditch, 5, fields.ditchD);
  }

  /**
   * One side of a parcel as it lies on the land: points about `spacing` metres apart along the surveyed edge, each bent with the plan.
   */
  function boundary(parcel, edge, spacing) {
    const line = [];
    for (let half = 0; half < 2; half++) {
      const a = parcel.ring[edge * 2 + half],
        b = parcel.ring[(edge * 2 + half + 1) % 8];
      const steps = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / spacing));
      for (let i = half ? 1 : 0; i <= steps; i++) line.push(unbend(lerp(a[0], b[0], i / steps), lerp(a[1], b[1], i / steps), [0, 0]));
    }
    return line;
  }

  // Lays the maps out empty: their sizes follow from the farmland's own.
  function layOut(fields) {
    const width = (fields.width = Math.ceil(fields.w / fields.scale)),
      height = (fields.height = Math.ceil(fields.d / fields.scale));
    fields.data = new Uint8Array(width * height * 4);
    fields.lots = new Uint8Array(width * height * 4);
    fields.bendWidth = Math.ceil(width / BEND_STEP);
    fields.bendHeight = Math.ceil(height / BEND_STEP);
    fields.bend = new Uint8Array(fields.bendWidth * fields.bendHeight * 2);
    fields.bendRange = BEND.broad + BEND.fine;
  }
  // The maps `draw` fills, and nothing else.
  const maps = fields => [fields.data, fields.lots, fields.bend];

  /**
   * Draws the field maps: `fields.data` (the row angle, the use, the wheel ruts' strength and the coverage), `fields.lots` (the
   * parcel's tint, the distance to the nearest row end, how far inside the season's work the point lies, and the distance to the
   * nearest edge) and `fields.bend` (how far the plan lies from the land, for the shader to run its rows by), once `layOut` has
   * been called and after `plan`.
   */
  function draw(fields) {
    const { width, height: mapHeight, data: rgba, lots } = fields;
    const raster = (x0, z0, x1, z1, paint) => {
      const i0 = clamp(Math.floor((x0 - fields.x) / fields.scale), 0, width - 1),
        i1 = clamp(Math.ceil((x1 - fields.x) / fields.scale), 0, width - 1);
      const j0 = clamp(Math.floor((z0 - fields.z) / fields.scale), 0, mapHeight - 1),
        j1 = clamp(Math.ceil((z1 - fields.z) / fields.scale), 0, mapHeight - 1);
      for (let j = j0; j <= j1; j++)
        for (let i = i0; i <= i1; i++) paint(fields.x + (i + 0.5) * fields.scale, fields.z + (j + 0.5) * fields.scale, (j * width + i) * 4);
    };
    const planPoint = [0, 0];
    for (const parcel of fields.parcels) {
      const { ring, use, angle, tint } = parcel;
      const xs = ring.map(p => p[0]),
        zs = ring.map(p => p[1]);
      const ends = ring.map((a, i) => {
        const b = ring[(i + 1) % ring.length];
        return Math.abs(Math.cos(Math.atan2(b[1] - a[1], b[0] - a[0]) - angle)) < END_EDGE;
      });
      raster(
        Math.min(...xs) - BEND.reach,
        Math.min(...zs) - BEND.reach,
        Math.max(...xs) + BEND.reach,
        Math.max(...zs) + BEND.reach,
        (x, z, k) => {
          // the cheap test first (is the point in this parcel at all?), then the land's own say, then the distances
          const [px, pz] = bend(x, z, planPoint);
          if (!ringContains(ring, px, pz)) return;
          const roadHere = road(x, z);
          if (roadHere < 8 || river(x, z) < 12 || height(x, z) < 8.9 || !clear(x, z)) return;
          let edge = 12.75,
            end = 12.75;
          for (let i = 0; i < ring.length; i++) {
            const d = segmentDistance(px, pz, ring[i], ring[(i + 1) % ring.length]);
            edge = Math.min(edge, d);
            if (ends[i]) end = Math.min(end, d);
          }
          const raggedEdge = edge + (noise(x / ragged.span, z / ragged.span, ragged.seed) - 0.5) * ragged.metres;
          if (raggedEdge < edgeLeast) return;
          rgba[k] = Math.round((angle / Math.PI) * 255);
          rgba[k + 1] = kindStep * use;
          rgba[k + 3] = Math.round(sstep(0.09, 1.4, raggedEdge) * sstep(8, 11, roadHere) * 255);
          lots[k] = Math.round(tint * 255);
          lots[k + 1] = Math.round(end * LOT_METRES);
          const depth =
            workedDepth(parcel, px, pz) + (noise(x / workNoise.span, z / workNoise.span, workNoise.seed) - 0.5) * workNoise.metres;
          lots[k + 2] = clamp(Math.round(WORK_LEVEL + depth * WORK_METRES), 0, 255);
          lots[k + 3] = Math.round(edge * LOT_METRES);
        },
      );
    }
    softenFieldCoverage(rgba, width, mapHeight, { coverageChannel: 3 });
    extendFieldBorders(rgba, lots, width, mapHeight, { coverageChannel: 3, fieldChannels: [0, 1], attributeChannels: [0, 1, 2, 3] });
    for (const path of fields.tracks) {
      const xs = path.map(p => p[0]),
        zs = path.map(p => p[1]);
      raster(Math.min(...xs) - 4, Math.min(...zs) - 4, Math.max(...xs) + 4, Math.max(...zs) + 4, (x, z, k) => {
        if (!clear(x, z)) return;
        const d = trackAt(fields, x, z, 3.1);
        rgba[k + 2] = Math.round(sstep(2.5, 1.3, d) * (1 - sstep(0.38, 0.9, Math.abs(d - 0.77))) * 255);
        rgba[k + 3] *= sstep(1.3, 3.1, d);
      });
    }
    for (const { x, z } of fields.yards)
      raster(x - 20, z - 20, x + 20, z + 20, (px, pz, k) => {
        const mask = yardAt(fields, px, pz);
        if (mask < 0.02 || !clear(px, pz) || road(px, pz) < 7) return;
        rgba[k + 1] = kindStep * FIELD_USE.yard;
        rgba[k + 3] = Math.round(mask * 255);
      });
    const { bendWidth: bendW, bendHeight: bendH, bend: bendMap } = fields;
    for (let j = 0; j < bendH; j++)
      for (let i = 0; i < bendW; i++) {
        const x = fields.x + (i + 0.5) * BEND_STEP * fields.scale,
          z = fields.z + (j + 0.5) * BEND_STEP * fields.scale;
        bend(x, z, planPoint);
        bendMap[(j * bendW + i) * 2] = Math.round(((planPoint[0] - x) / fields.bendRange) * 127.5 + 127.5);
        bendMap[(j * bendW + i) * 2 + 1] = Math.round(((planPoint[1] - z) / fields.bendRange) * 127.5 + 127.5);
      }
  }

  // The index of the map's pixel at (x, z) in its arrays, or -1 off the map.
  function pixel(fields, x, z) {
    const i = Math.floor((x - fields.x) / fields.scale),
      j = Math.floor((z - fields.z) / fields.scale);
    return i >= 0 && i < fields.width && j >= 0 && j < fields.height ? (j * fields.width + i) * 4 : -1;
  }
  /**
   * What the field map says of a point of the land: [use, coverage 0..1, worked 0 or 1, metres to the parcel's edge], or null off
   * the map.
   */
  function lot(fields, x, z, out) {
    const k = pixel(fields, x, z);
    if (k < 0) return null;
    out[0] = Math.round(fields.data[k + 1] / kindStep);
    out[1] = fields.data[k + 3] / 255;
    out[2] = fields.lots[k + 2] > WORK_LEVEL ? 1 : 0;
    out[3] = fields.lots[k + 3] / LOT_METRES;
    return out;
  }
  /**
   * Visits points of one parcel on a grid laid along its rows (`alongStep` by `acrossStep` metres, each shaken by up to `shake`),
   * as they lie on the land: visit(x, z, lot), where lot is the map's reading there. Points the parcel does not cover are passed over.
   */
  function points(fields, parcel, alongStep, acrossStep, shake, rng, visit) {
    const [c, s] = parcel.axis,
      land = [0, 0],
      lotAt = [0, 0, 0, 0],
      angle = Math.round((parcel.angle / Math.PI) * 255);
    for (let v = parcel.across[0] + acrossStep * 0.5; v < parcel.across[1]; v += acrossStep)
      for (let u = parcel.along[0] + alongStep * 0.5; u < parcel.along[1]; u += alongStep) {
        const pu = u + (rng() - 0.5) * 2 * shake,
          pv = v + (rng() - 0.5) * 2 * shake;
        unbend(pu * c - pv * s, pu * s + pv * c, land);
        const k = pixel(fields, land[0], land[1]);
        if (k < 0 || fields.data[k] !== angle || !lot(fields, land[0], land[1], lotAt) || lotAt[0] !== parcel.use) continue;
        visit(land[0], land[1], lotAt);
      }
  }
  // Whether a place is farmed ground or a farmyard's track (covered by the field map or rutted by the track).
  const cleared = (fields, x, z) => {
    const k = pixel(fields, x, z);
    return k >= 0 && (fields.data[k + 3] > 30 || fields.data[k + 2] > 30);
  };

  return { USE: FIELD_USE, bend, unbend, plan, boundary, yardAt, trackAt, layOut, draw, maps, lot, points, pixel, cleared };
}
