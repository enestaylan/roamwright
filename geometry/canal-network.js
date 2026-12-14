/**
 * Navigable canal networks set in a town frame: stone-lined channels cut below street level with weathered
 * embankments and projecting coping, iron mooring rings along the walls, masonry water stairs descending to
 * the waterline, stepped locks with mitre gates and balance beams, arched stone street bridges, elevated
 * high footbridges spanning between tower pairs, optional tiered viewing galleries along a reach, and
 * protruding older stonework stubs where a canal cut an older street grid. All water surfaces go into one
 * still-water builder ordered as `{ mesh, mat: 'pool', shadow: false }` (no new material or program).
 * Worker-safe: pure geometry builders with no DOM, WebGL or Three.js imports.
 * @module
 */

import { dim } from '../math/color.js';
import { mulberry32 } from '../math/random.js';
import { clamp, lerp, TAU } from '../math/scalar.js';
import { GB } from './builder.js';
import { addRampDeck } from './fort-parts.js';
import { C as defaultColor, stick } from './primitives.js';

/** Default proportions (metres) and weathered muted sRGB hex tones for a town canal network. */
export const CANAL_NETWORK = Object.freeze({
  width: 9,
  wallWidth: 1.15,
  copingWidth: 1.36,
  copingHeight: 0.22,
  freeboard: 2.3,
  bedDepth: 1.7,
  footSink: 1.1,
  step: 10,
  margin: 1.5,
  ringStep: 8,
  ringHeight: 0.85,
  bridgeWidth: 6.2,
  bridgeArchRise: 1.5,
  bridgeParapet: 1.05,
  highBridgeHeight: 11,
  highBridgeWidth: 3.2,
  highBridgeParapet: 1.08,
  highBridgeTowerWidth: 4.4,
  lockLength: 16,
  lockDrop: 1.8,
  galleryTiers: 2,
  galleryDepth: 2.8,
  galleryTierHeight: 3.2,
  stoneColor: 0x9b9282,
  copingColor: 0xb0a794,
  wetColor: 0x525747,
  oldStoneColor: 0x7e7668,
  woodColor: 0x5c4834,
  roofColor: 0x625042,
  ironColor: 0x242528,
  waterColor: 0x2b565a,
});

const LAP = 0.24; // slight run overlap in metres so bends show no seam
const RING_SEGMENTS = 8; // octagonal forged iron ring

/**
 * Computes cumulative lengths along a canal polyline.
 * @param {Array<[number, number]>} pts - Polyline vertices `[u, v]` in metres.
 * @returns {{ total: number, segs: Array<{ a: [number, number], b: [number, number], len: number, du: number, dv: number, ang: number, s0: number, s1: number }> }}
 */
function polylineSegments(pts) {
  const segs = [];
  let total = 0;
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i],
      b = pts[i + 1],
      len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len < 1e-6) continue;
    const du = (b[0] - a[0]) / len,
      dv = (b[1] - a[1]) / len;
    segs.push({ a, b, len, du, dv, ang: Math.atan2(dv, du), s0: total, s1: total + len });
    total += len;
  }
  return { total, segs };
}

/**
 * Samples a canal polyline at chainage `s` (metres from the start), returning position, unit tangent,
 * left normal `(-dv, du)` and frame angle `atan2(dv, du)`.
 * @param {Array<[number, number]>} pts - Polyline vertices `[u, v]` in metres.
 * @param {number} s - Distance along the polyline in metres.
 * @returns {{ u: number, v: number, du: number, dv: number, nu: number, nv: number, ang: number, s: number }}
 */
export function canalSampleAt(pts, s) {
  const { total, segs } = polylineSegments(pts);
  if (!segs.length) {
    const [u = 0, v = 0] = pts[0] ?? [];
    return { u, v, du: 1, dv: 0, nu: 0, nv: 1, ang: 0, s: 0 };
  }
  const clamped = clamp(s, 0, total);
  let seg = segs[segs.length - 1];
  for (let i = 0; i < segs.length; i++) {
    if (clamped <= segs[i].s1 + 1e-9) {
      seg = segs[i];
      break;
    }
  }
  const t = clamp(clamped - seg.s0, 0, seg.len);
  return {
    u: seg.a[0] + seg.du * t,
    v: seg.a[1] + seg.dv * t,
    du: seg.du,
    dv: seg.dv,
    nu: -seg.dv,
    nv: seg.du,
    ang: seg.ang,
    s: clamped,
  };
}

/**
 * Splits a canal polyline into straight construction runs no longer than `step`, breaking cleanly at
 * every requested chainage (such as lock gates, bridges or stair recesses).
 * @param {Array<[number, number]>} pts - Polyline vertices `[u, v]` in metres.
 * @param {object} [options]
 * @param {number} [options.step=CANAL_NETWORK.step] - Maximum run length in metres.
 * @param {number[]} [options.breaks=[]] - Extra chainages in metres where runs must split.
 * @returns {Array<{ a: [number, number], b: [number, number], u: number, v: number, du: number, dv: number, len: number, ang: number, s0: number, s1: number }>}
 */
export function canalReachRuns(pts, { step = CANAL_NETWORK.step, breaks = [] } = {}) {
  const { segs } = polylineSegments(pts);
  const runs = [];
  for (const seg of segs) {
    const cuts = new Set([0, seg.len]);
    for (const br of breaks) if (br > seg.s0 + 1e-4 && br < seg.s1 - 1e-4) cuts.add(br - seg.s0);
    const stops = [...cuts].sort((x, y) => x - y);
    for (let k = 0; k + 1 < stops.length; k++) {
      const from = stops[k],
        to = stops[k + 1],
        pieces = Math.max(1, Math.ceil((to - from) / step - 1e-9));
      for (let j = 0; j < pieces; j++) {
        const d0 = from + ((to - from) * j) / pieces,
          d1 = from + ((to - from) * (j + 1)) / pieces,
          a = [seg.a[0] + seg.du * d0, seg.a[1] + seg.dv * d0],
          b = [seg.a[0] + seg.du * d1, seg.a[1] + seg.dv * d1];
        runs.push({
          a,
          b,
          u: (a[0] + b[0]) / 2,
          v: (a[1] + b[1]) / 2,
          du: seg.du,
          dv: seg.dv,
          len: d1 - d0,
          ang: seg.ang,
          s0: seg.s0 + d0,
          s1: seg.s0 + d1,
        });
      }
    }
  }
  return runs;
}

/**
 * Extracts exclusion corridors `{ pts, halfWidth }` for `town-plan.js` `keepCanals`.
 * @param {Array<{ pts: Array<[number, number]>, width?: number, wallWidth?: number, margin?: number }>} canals
 * @returns {Array<{ pts: Array<[number, number]>, halfWidth: number }>}
 */
export function canalFootprints(canals) {
  return (canals ?? []).map(c => ({
    pts: c.pts,
    halfWidth: (c.width ?? CANAL_NETWORK.width) / 2 + (c.wallWidth ?? CANAL_NETWORK.wallWidth) + (c.margin ?? CANAL_NETWORK.margin),
  }));
}

// Helper: pushes a level walkable deck in town coordinates into `decks`.
function pushFlatDeck(decks, frame, u, v, hx, hz, ang, y, surface = 'stone') {
  if (!decks || !frame) return;
  const [x, z] = frame.world(u, v),
    turn = frame.yaw + ang;
  decks.push({ surface, x, z, hx, hz, c: Math.cos(turn), s: Math.sin(turn), y });
}

// Helper: adds an iron mooring ring with a stone-set backing plate to `iron` builder on a canal wall face.
function addMooringRing(iron, u, v, y, nx, nz, ang, ironCol) {
  const plate = 0.24,
    r = 0.16,
    bar = 0.024,
    // outward face sits along (nx, -nz) in builder (x, z) space since town v maps to -z
    ox = u + nx * 0.04,
    oz = -v - nz * 0.04;
  iron.box(ox, y - plate * 0.5, oz, plate, plate, 0.05, ironCol, ang);
  iron.box(ox + nx * 0.05, y - 0.03, oz - nz * 0.05, 0.07, 0.07, 0.1, ironCol, ang);
  const cy = y - r * 0.85,
    cx = ox + nx * 0.08,
    cz = oz - nz * 0.08,
    tx = Math.cos(ang),
    tz = -Math.sin(ang);
  for (let i = 0; i < RING_SEGMENTS; i++) {
    const a0 = (i / RING_SEGMENTS) * TAU,
      a1 = ((i + 1) / RING_SEGMENTS) * TAU;
    stick(
      iron,
      [cx + tx * Math.cos(a0) * r, cy + Math.sin(a0) * r, cz + tz * Math.cos(a0) * r],
      [cx + tx * Math.cos(a1) * r, cy + Math.sin(a1) * r, cz + tz * Math.cos(a1) * r],
      bar,
      ironCol,
    );
  }
}

/**
 * Binds the canal network builder to a world's colours and geometry builder class.
 * @param {object} [options]
 * @param {(hex: number, jitter?: number, rng?: () => number) => number[]} [options.color] - sRGB hex to linear colour.
 * @param {new () => object} [options.Builder] - Geometry builder class for the water (`GB`).
 * @returns {{ buildCanalNetwork: Function, canalReachRuns: Function, canalSampleAt: Function }}
 */
export function createCanalNetwork({ color = defaultColor, Builder = GB } = {}) {
  /**
   * Builds a navigable canal network into town kit `K` (`K.Y`, `K.grey`, `K.wood`, `K.f`, `K.sp.decks`,
   * `K.solid`, `K.orders`). Water is emitted into a single builder ordered as `{ mesh, mat: 'pool', shadow: false }`.
   *
   * @param {object} K - Town kit (or compatible builder bundle).
   * @param {object} spec - Network specification.
   * @param {Array<object>} spec.canals - Canal reaches: `{ id?, pts, width?, wallWidth?, freeboard?, bedDepth?, waterY?, ringStep?, locks?, stairs?, bridges?, highBridges?, galleries?, bulges? }`.
   * @param {Array<object>} [spec.highBridges] - Network-level elevated bridges spanning `[u, v]` pairs or canal chainages.
   * @param {number} [spec.seed=7] - Seed for stone/timber colour variation.
   * @param {number} [spec.stoneColor] - Base wall stone sRGB hex.
   * @param {number} [spec.copingColor] - Coping slab sRGB hex.
   * @param {number} [spec.wetColor] - Waterline algae/damp stone sRGB hex.
   * @param {number} [spec.oldStoneColor] - Protruding older masonry sRGB hex.
   * @param {number} [spec.woodColor] - Timber lock gates, gallery decks and railings sRGB hex.
   * @param {number} [spec.roofColor] - Gallery eaves roof sRGB hex.
   * @param {number} [spec.ironColor] - Iron mooring rings and straps sRGB hex.
   * @param {number} [spec.waterColor] - Still-water vertex colour sRGB hex.
   * @returns {{ canals: object[], water: object, decks: object[], locks: object[], bridges: object[], highBridges: object[] }}
   */
  function buildCanalNetwork(K, spec) {
    const rng = mulberry32(spec.seed ?? 7),
      stone = K.grey,
      wood = K.wood ?? K.grey,
      iron = K.iron ?? K.wood ?? K.grey,
      water = new Builder();
    water.M = stone.M;

    const stoneCol = color(spec.stoneColor ?? CANAL_NETWORK.stoneColor),
      copingCol = color(spec.copingColor ?? CANAL_NETWORK.copingColor),
      wetCol = color(spec.wetColor ?? CANAL_NETWORK.wetColor),
      oldCol = color(spec.oldStoneColor ?? CANAL_NETWORK.oldStoneColor),
      woodCol = color(spec.woodColor ?? CANAL_NETWORK.woodColor),
      roofCol = color(spec.roofColor ?? CANAL_NETWORK.roofColor),
      ironCol = color(spec.ironColor ?? CANAL_NETWORK.ironColor),
      waterCol = color(spec.waterColor ?? CANAL_NETWORK.waterColor),
      bedCol = dim(wetCol, 0.58),
      decks = K.sp?.decks ?? [],
      addedDecks = [],
      lockSummaries = [],
      bridgeSummaries = [],
      highBridgeSummaries = [],
      canalSummaries = [];

    const recordDeck = (u, v, hx, hz, ang, y, surface = 'stone') => {
      const before = decks.length;
      pushFlatDeck(decks, K.f, u, v, hx, hz, ang, y, surface);
      if (decks.length > before) addedDecks.push(decks[decks.length - 1]);
    };

    const solid = (u, v, hu, hv, ang) => {
      if (K.solid) K.solid(u, v, hu, hv, ang);
    };

    const groundAt = (u, v) => (K.Y ? K.Y(u, v) : 0);

    // Evaluates water surface elevation at chainage s on a canal, stepping down across any locks.
    const waterLevelAt = (baseWaterY, locks, s) => {
      let y = baseWaterY;
      for (const lk of locks) {
        const half = (lk.length ?? CANAL_NETWORK.lockLength) / 2;
        if (s > lk.s + half) y -= lk.drop ?? CANAL_NETWORK.lockDrop;
        else if (s >= lk.s - half) y -= (lk.drop ?? CANAL_NETWORK.lockDrop) * (lk.chamberShare ?? 0.5);
      }
      return y;
    };

    // Builds one canal lock: heavy chamber cheeks, stepped sill, mitre gates with balance beams, and footwalks.
    const buildLock = (canal, lk, baseWaterY) => {
      const length = lk.length ?? CANAL_NETWORK.lockLength,
        drop = lk.drop ?? CANAL_NETWORK.lockDrop,
        w = canal.width ?? CANAL_NETWORK.width,
        wallW = (canal.wallWidth ?? CANAL_NETWORK.wallWidth) + 0.55,
        bedD = canal.bedDepth ?? CANAL_NETWORK.bedDepth,
        sample = canalSampleAt(canal.pts, lk.s),
        upperY = baseWaterY,
        lowerY = upperY - drop,
        streetY = Math.max(groundAt(sample.u, sample.v), upperY + (canal.freeboard ?? CANAL_NETWORK.freeboard)),
        bedLow = lowerY - bedD;

      // Stepped sill at the upper gate and chamber masonry cheeks
      const upU = sample.u - sample.du * (length * 0.5),
        upV = sample.v - sample.dv * (length * 0.5),
        loU = sample.u + sample.du * (length * 0.5),
        loV = sample.v + sample.dv * (length * 0.5);
      stone.box(upU, bedLow, -upV, 1.4, upperY - bedD * 0.45 - bedLow, w + 0.4, dim(wetCol, 0.8), sample.ang);

      for (const side of [-1, 1]) {
        const across = w / 2 + wallW / 2,
          wu = sample.u + sample.nu * across * side,
          wv = sample.v + sample.nv * across * side;
        stone.box(
          wu,
          bedLow - CANAL_NETWORK.footSink,
          -wv,
          length + 2.4,
          streetY - (bedLow - CANAL_NETWORK.footSink),
          wallW,
          dim(stoneCol, 0.92),
          sample.ang,
        );
        stone.box(wu, streetY, -wv, length + 2.6, CANAL_NETWORK.copingHeight, wallW + 0.2, copingCol, sample.ang);
        solid(wu, wv, length * 0.5 + 1.2, wallW * 0.5, sample.ang);
      }

      // Upper and lower mitre gate pairs + balance beams + narrow wooden footwalks across the lock
      const gateSpecs = [
        { u: upU, v: upV, waterTop: upperY, sillY: upperY - bedD * 0.45 },
        { u: loU, v: loV, waterTop: lowerY, sillY: bedLow },
      ];
      const mitreAngle = lk.gateAngle ?? 0.34,
        leafLen = (w * 0.5) / Math.cos(mitreAngle) + 0.08;
      for (const g of gateSpecs) {
        const gateH = streetY + 0.15 - g.sillY;
        for (const side of [-1, 1]) {
          // Hinge sits on the chamber wall face; leaf meets its mate at centreline pointing upstream
          const hu = g.u + sample.nu * (w * 0.5) * side,
            hv = g.v + sample.nv * (w * 0.5) * side,
            leafAng = sample.ang - side * (Math.PI / 2 + mitreAngle),
            lu = hu + Math.cos(leafAng) * (leafLen * 0.5),
            lv = hv + Math.sin(leafAng) * (leafLen * 0.5);
          wood.box(lu, g.sillY, -lv, leafLen, gateH, 0.28, dim(woodCol, 0.88), leafAng);
          // Iron hinge straps across each gate leaf
          for (const hFrac of [0.3, 0.62, 0.88]) {
            iron.box(lu, g.sillY + gateH * hFrac, -lv, leafLen * 0.94, 0.09, 0.32, ironCol, leafAng);
          }
          // Heavy weighted balance beam extending back over the masonry coping
          const beamLen = 3.2,
            bu = hu - Math.cos(leafAng) * (beamLen * 0.45),
            bv = hv - Math.sin(leafAng) * (beamLen * 0.45);
          wood.box(bu, streetY + 0.35, -bv, beamLen, 0.24, 0.24, dim(woodCol, 0.96), leafAng);
        }
        // Timber footwalk across the gate head
        wood.box(g.u, streetY + 0.08, -g.v, 1.15, 0.14, w + wallW * 1.4, dim(woodCol, 1.04), sample.ang);
        recordDeck(g.u, g.v, 0.58, w * 0.5 + wallW * 0.7, sample.ang, streetY + 0.22, 'wood');
      }
      lockSummaries.push({ s: lk.s, u: sample.u, v: sample.v, upperY, lowerY, length });
    };

    // Builds stone water stairs descending along one canal wall from coping to a waterline landing.
    const buildWaterStairs = (canal, st, waterY) => {
      const w = canal.width ?? CANAL_NETWORK.width,
        side = st.side ?? 1,
        stairW = st.width ?? 1.4,
        sample = canalSampleAt(canal.pts, st.s),
        streetY = Math.max(groundAt(sample.u, sample.v), waterY + (canal.freeboard ?? CANAL_NETWORK.freeboard)),
        landingY = waterY + 0.24,
        drop = Math.max(0.6, streetY - landingY),
        steps = st.steps ?? Math.max(4, Math.round(drop / 0.22)),
        tread = 0.34,
        run = steps * tread,
        across = w / 2 - stairW / 2 - 0.04;

      for (let i = 0; i < steps; i++) {
        const frac = i / steps,
          stepTop = lerp(streetY, landingY, frac),
          along = -run * 0.5 + (i + 0.5) * tread,
          su = sample.u + sample.du * along + sample.nu * across * side,
          sv = sample.v + sample.dv * along + sample.nv * across * side,
          col = dim(stoneCol, 0.92 + 0.08 * (i % 2));
        stone.box(su, waterY - 0.5, -sv, tread + 0.04, stepTop - (waterY - 0.5), stairW, col, sample.ang);
      }
      // Low mooring landing at the foot of the stairs
      const landLen = 1.8,
        lu = sample.u + sample.du * (run * 0.5 + landLen * 0.5) + sample.nu * across * side,
        lv = sample.v + sample.dv * (run * 0.5 + landLen * 0.5) + sample.nv * across * side;
      stone.box(lu, waterY - 0.6, -lv, landLen, landingY - (waterY - 0.6), stairW + 0.12, dim(wetCol, 1.05), sample.ang);
      // Low stone parapet kerb on the water side of the flight
      const ku = sample.u + sample.nu * (across - stairW * 0.5 + 0.12) * side,
        kv = sample.v + sample.nv * (across - stairW * 0.5 + 0.12) * side;
      stone.box(ku, landingY, -kv, run, 0.38, 0.22, copingCol, sample.ang);

      if (K.f) {
        const u0 = sample.u - sample.du * (run * 0.5) + sample.nu * across * side,
          v0 = sample.v - sample.dv * (run * 0.5) + sample.nv * across * side,
          u1 = sample.u + sample.du * (run * 0.5) + sample.nu * across * side,
          v1 = sample.v + sample.dv * (run * 0.5) + sample.nv * across * side;
        addRampDeck(decks, K.f.world, u0, v0, u1, v1, streetY, landingY, stairW, 0.25);
        addedDecks.push(decks[decks.length - 1]);
        recordDeck(lu, lv, landLen * 0.5, stairW * 0.5, sample.ang, landingY, 'stone');
      }
    };

    // Builds an arched stone street bridge spanning a canal at chainage `s`.
    const buildStreetBridge = (canal, br, waterY) => {
      const w = canal.width ?? CANAL_NETWORK.width,
        wallW = canal.wallWidth ?? CANAL_NETWORK.wallWidth,
        bw = br.width ?? CANAL_NETWORK.bridgeWidth,
        rise = br.archRise ?? CANAL_NETWORK.bridgeArchRise,
        parapetH = br.parapet ?? CANAL_NETWORK.bridgeParapet,
        sample = canalSampleAt(canal.pts, br.s),
        streetY = Math.max(groundAt(sample.u, sample.v), waterY + (canal.freeboard ?? CANAL_NETWORK.freeboard)),
        span = w + wallW * 1.6,
        crownY = streetY + rise * 0.65,
        // bridge crosses perpendicular to the canal tangent
        crossAng = sample.ang + Math.PI / 2,
        segs = 11,
        segLen = span / segs,
        footY = waterY - (canal.bedDepth ?? CANAL_NETWORK.bedDepth) - 0.6;

      // Seated masonry abutments on both banks
      for (const side of [-1, 1]) {
        const au = sample.u + sample.nu * (w * 0.5 + wallW * 0.65) * side,
          av = sample.v + sample.nv * (w * 0.5 + wallW * 0.65) * side;
        stone.box(au, footY, -av, wallW * 1.4, streetY - footY + 0.15, bw + 0.6, dim(stoneCol, 0.9), crossAng);
      }

      // Segmental arch vault + voussoir rings + crowned roadway slab + parapets
      for (let i = 0; i < segs; i++) {
        const f0 = (i + 0.5) / segs - 0.5, // [-0.5, 0.5]
          t = f0 * 2, // [-1, 1]
          archY = streetY - 0.45 + rise * (1 - t * t),
          roadY = lerp(streetY, crownY, 1 - t * t),
          su = sample.u + sample.nu * (f0 * span),
          sv = sample.v + sample.nv * (f0 * span),
          spandrelH = Math.max(0.45, roadY - archY);
        // Arch soffit + spandrel fill
        stone.box(su, archY, -sv, segLen + 0.08, spandrelH, bw, dim(stoneCol, 0.93 + 0.07 * (i % 2)), crossAng);
        // Projecting voussoir stones on both faces of the arch
        for (const face of [-1, 1]) {
          const fu = su + sample.du * (bw * 0.5 + 0.06) * face,
            fv = sv + sample.dv * (bw * 0.5 + 0.06) * face;
          stone.box(fu, archY - 0.08, -fv, segLen * 0.9, 0.36, 0.22, dim(copingCol, 0.94 + 0.08 * (i % 2)), crossAng);
          // Stone parapet wall + coping cap
          const pu = su + sample.du * (bw * 0.5 - 0.22) * face,
            pv = sv + sample.dv * (bw * 0.5 - 0.22) * face;
          stone.box(pu, roadY, -pv, segLen + 0.06, parapetH, 0.42, dim(stoneCol, 0.98), crossAng);
          stone.box(pu, roadY + parapetH, -pv, segLen + 0.1, 0.14, 0.54, copingCol, crossAng);
        }
      }
      // Parapet colliders + walkable ramps up to the bridge crown
      for (const face of [-1, 1]) {
        solid(sample.u + sample.du * (bw * 0.5 - 0.22) * face, sample.v + sample.dv * (bw * 0.5 - 0.22) * face, span * 0.5, 0.3, crossAng);
      }
      if (K.f) {
        const half = span * 0.5;
        addRampDeck(
          decks,
          K.f.world,
          sample.u - sample.nu * half,
          sample.v - sample.nv * half,
          sample.u,
          sample.v,
          streetY,
          crownY,
          bw - 0.9,
          0.35,
        );
        addedDecks.push(decks[decks.length - 1]);
        addRampDeck(
          decks,
          K.f.world,
          sample.u,
          sample.v,
          sample.u + sample.nu * half,
          sample.v + sample.nv * half,
          crownY,
          streetY,
          bw - 0.9,
          0.35,
        );
        addedDecks.push(decks[decks.length - 1]);
      }
      bridgeSummaries.push({ s: br.s, u: sample.u, v: sample.v, width: bw, span, crownY });
    };

    // Builds an elevated high footbridge spanning between a pair of towers (or piers) above a canal or street.
    const buildHighBridge = (hb, canal = null) => {
      let a = hb.a,
        b = hb.b;
      if ((!a || !b) && canal) {
        const sample = canalSampleAt(canal.pts, hb.s ?? 0),
          halfSpan = (hb.span ?? (canal.width ?? CANAL_NETWORK.width) + 6) * 0.5;
        a = [sample.u - sample.nu * halfSpan, sample.v - sample.nv * halfSpan];
        b = [sample.u + sample.nu * halfSpan, sample.v + sample.nv * halfSpan];
      }
      if (!a || !b) return;
      const du = b[0] - a[0],
        dv = b[1] - a[1],
        span = Math.hypot(du, dv);
      if (span < 2) return;
      const ux = du / span,
        uv = dv / span,
        nx = -uv,
        nv = ux,
        ang = Math.atan2(uv, ux),
        midU = (a[0] + b[0]) * 0.5,
        midV = (a[1] + b[1]) * 0.5,
        baseY = Math.max(groundAt(a[0], a[1]), groundAt(b[0], b[1])),
        deckY = baseY + (hb.height ?? CANAL_NETWORK.highBridgeHeight),
        bw = hb.width ?? CANAL_NETWORK.highBridgeWidth,
        parapetH = hb.parapet ?? CANAL_NETWORK.highBridgeParapet,
        archRise = hb.archRise ?? Math.min(2.6, span * 0.16),
        segs = Math.max(7, Math.round(span / 1.8)),
        segLen = span / segs;

      // Optional flanking stone towers at both ends (so standalone high bridges carry their own tower pair)
      if (hb.towers !== false) {
        const tw = hb.towers?.width ?? CANAL_NETWORK.highBridgeTowerWidth,
          th = hb.towers?.height ?? (hb.height ?? CANAL_NETWORK.highBridgeHeight) + 5.5;
        for (const end of [a, b]) {
          const ey = groundAt(end[0], end[1]);
          // Battered plinth, shaft, string courses, corbelled cornice and parapet crown
          stone.box(end[0], ey - 1.5, -end[1], tw + 0.5, 2.7, tw + 0.5, dim(stoneCol, 0.86), ang);
          stone.box(end[0], ey + 1.2, -end[1], tw, th - 1.2, tw, dim(stoneCol, 0.94), ang);
          for (const bandY of [deckY - 1.4, deckY + 3.4]) {
            if (bandY < ey + th - 0.6) stone.box(end[0], bandY, -end[1], tw + 0.34, 0.24, tw + 0.34, copingCol, ang);
          }
          stone.box(end[0], ey + th - 0.4, -end[1], tw + 0.55, 0.45, tw + 0.55, copingCol, ang);
          // Dark arched doorway openings into the high bridge
          stone.box(end[0], deckY + 0.05, -end[1], tw + 0.08, 2.4, Math.min(bw * 0.65, tw * 0.55), [0.04, 0.04, 0.045], ang);
          solid(end[0], end[1], tw * 0.5, tw * 0.5, ang);
        }
      }

      // Vaulted stone rib/arch soffit, corbels at the ends, roadway slab and pierced balustrades
      for (let i = 0; i < segs; i++) {
        const f0 = (i + 0.5) / segs - 0.5,
          t = f0 * 2,
          su = midU + ux * (f0 * span),
          sv = midV + uv * (f0 * span),
          soffitY = deckY - 0.45 - archRise * (t * t),
          spandrelH = Math.max(0.45, deckY - soffitY);
        stone.box(su, soffitY, -sv, segLen + 0.08, spandrelH, bw, dim(stoneCol, 0.95 + 0.05 * (i % 2)), ang);
        // Side parapets with pierced balustrade posts and coping rail
        for (const side of [-1, 1]) {
          const pu = su + nx * (bw * 0.5 - 0.16) * side,
            pv = sv + nv * (bw * 0.5 - 0.16) * side;
          stone.box(pu, deckY, -pv, segLen + 0.04, 0.32, 0.3, dim(stoneCol, 0.96), ang);
          stone.box(pu, deckY + 0.32, -pv, 0.22, parapetH - 0.44, 0.22, dim(copingCol, 0.94), ang);
          stone.box(pu, deckY + parapetH - 0.14, -pv, segLen + 0.06, 0.14, 0.36, copingCol, ang);
        }
      }
      recordDeck(midU, midV, span * 0.5, bw * 0.5 - 0.32, ang, deckY, 'stone');
      highBridgeSummaries.push({ a, b, deckY, width: bw, span });
    };

    // Builds tiered viewing galleries along a reach overlooking the canal.
    const buildTieredGalleries = (canal, gal, waterY) => {
      const w = canal.width ?? CANAL_NETWORK.width,
        wallW = canal.wallWidth ?? CANAL_NETWORK.wallWidth,
        side = gal.side ?? 1,
        tiers = Math.max(1, gal.tiers ?? CANAL_NETWORK.galleryTiers),
        depth = gal.depth ?? CANAL_NETWORK.galleryDepth,
        tierH = gal.tierHeight ?? CANAL_NETWORK.galleryTierHeight,
        s0 = gal.s0 ?? 0,
        s1 = gal.s1 ?? s0 + 24,
        span = Math.max(4, s1 - s0),
        bays = Math.max(2, Math.round(span / 4.2)),
        bayLen = span / bays;

      for (let i = 0; i < bays; i++) {
        const sMid = s0 + (i + 0.5) * bayLen,
          sample = canalSampleAt(canal.pts, sMid),
          streetY = Math.max(groundAt(sample.u, sample.v), waterY + (canal.freeboard ?? CANAL_NETWORK.freeboard)),
          baseAcross = w * 0.5 + wallW;

        for (let t = 0; t < tiers; t++) {
          // Each upper tier steps slightly back for clear sightlines down to the water
          const stepBack = t * 0.75,
            floorY = streetY + t * tierH,
            across = baseAcross + stepBack + depth * 0.5,
            gu = sample.u + sample.nu * across * side,
            gv = sample.v + sample.nv * across * side,
            frontAcross = baseAcross + stepBack + 0.18,
            fu = sample.u + sample.nu * frontAcross * side,
            fv = sample.v + sample.nv * frontAcross * side,
            backAcross = baseAcross + stepBack + depth - 0.25,
            bu = sample.u + sample.nu * backAcross * side,
            bv = sample.v + sample.nv * backAcross * side;

          // Floor deck & rear retaining wall
          if (t === 0) {
            stone.box(gu, floorY - 0.35, -gv, bayLen + 0.08, 0.35, depth, dim(stoneCol, 0.94), sample.ang);
          } else {
            wood.box(gu, floorY - 0.22, -gv, bayLen + 0.08, 0.22, depth + 0.3, dim(woodCol, 0.95), sample.ang);
            // Corbelled timber brackets supporting the overhanging tier
            for (const end of [-0.4, 0.4]) {
              const cu = fu + sample.du * (bayLen * end),
                cv = fv + sample.dv * (bayLen * end);
              wood.box(cu, floorY - 0.65, -cv, 0.24, 0.45, 0.6, dim(woodCol, 0.84), sample.ang);
            }
          }
          stone.box(bu, floorY, -bv, bayLen + 0.08, tierH, 0.48, dim(stoneCol, 0.9 + 0.04 * (t % 2)), sample.ang);

          // Front colonnade pillars / posts and viewing railing along the water edge
          const postU = fu - sample.du * (bayLen * 0.48),
            postV = fv - sample.dv * (bayLen * 0.48);
          if (t === 0) {
            stone.box(postU, floorY, -postV, 0.48, tierH, 0.48, copingCol, sample.ang);
          } else {
            wood.box(postU, floorY, -postV, 0.24, tierH, 0.24, woodCol, sample.ang);
          }
          // Balustrade railing + top rail
          wood.box(fu, floorY + 0.96, -fv, bayLen + 0.06, 0.1, 0.16, dim(woodCol, 1.05), sample.ang);
          for (let b = 0; b < 4; b++) {
            const bf = (b + 0.5) / 4 - 0.5;
            wood.box(fu + sample.du * (bf * bayLen), floorY, -fv - sample.dv * (bf * bayLen), 0.09, 0.96, 0.09, woodCol, sample.ang);
          }
          // Sloped roof eaves over the highest tier
          if (t === tiers - 1) {
            wood.box(gu, floorY + tierH - 0.05, -gv, bayLen + 0.2, 0.18, depth + 0.9, roofCol, sample.ang);
          }
          recordDeck(gu, gv, bayLen * 0.5, depth * 0.45, sample.ang, floorY, t === 0 ? 'stone' : 'wood');
        }
      }
    };

    // Builds protruding older stonework stubs where the canal cut straight through an older street/foundation wall.
    const buildOldStoneBulge = (canal, bulge, waterY) => {
      const w = canal.width ?? CANAL_NETWORK.width,
        side = bulge.side ?? 1,
        bw = bulge.width ?? 2.4,
        protrude = bulge.protrude ?? 0.95,
        courses = Math.max(3, bulge.courses ?? 5),
        sample = canalSampleAt(canal.pts, bulge.s),
        streetY = Math.max(groundAt(sample.u, sample.v), waterY + (canal.freeboard ?? CANAL_NETWORK.freeboard)),
        footY = waterY - (canal.bedDepth ?? CANAL_NETWORK.bedDepth) * 0.7,
        totalH = streetY - 0.18 - footY,
        courseH = totalH / courses,
        wallFace = w * 0.5,
        skewAng = sample.ang + (bulge.skew ?? 0.22) * side;

      for (let c = 0; c < courses; c++) {
        const y0 = footY + c * courseH,
          // Rough, stepped sawed-off stonework: slightly wider near the foundation and irregular per course
          reach = protrude * (0.72 + 0.35 * (1 - c / courses) + (rng() - 0.5) * 0.22),
          cw = bw * (0.85 + (rng() - 0.5) * 0.22),
          across = wallFace - reach * 0.45,
          bu = sample.u + sample.nu * across * side,
          bv = sample.v + sample.nv * across * side,
          tone = y0 < waterY + 0.35 ? dim(wetCol, 0.78 + rng() * 0.16) : dim(oldCol, 0.86 + rng() * 0.22);
        stone.box(bu, y0, -bv, cw, courseH + 0.03, reach, tone, skewAng);
      }
    };

    // Process each canal reach in the network
    for (const canal of spec.canals ?? []) {
      const w = canal.width ?? CANAL_NETWORK.width,
        wallW = canal.wallWidth ?? CANAL_NETWORK.wallWidth,
        copingW = canal.copingWidth ?? Math.max(wallW + 0.2, CANAL_NETWORK.copingWidth),
        freeboard = canal.freeboard ?? CANAL_NETWORK.freeboard,
        bedD = canal.bedDepth ?? CANAL_NETWORK.bedDepth,
        ringStep = canal.ringStep ?? CANAL_NETWORK.ringStep,
        locks = [...(canal.locks ?? [])].sort((a, b) => a.s - b.s),
        breaks = [];

      for (const lk of locks) {
        const half = (lk.length ?? CANAL_NETWORK.lockLength) * 0.5;
        breaks.push(lk.s - half, lk.s + half);
      }
      for (const br of canal.bridges ?? []) breaks.push(br.s);
      for (const st of canal.stairs ?? []) breaks.push(st.s);

      const runs = canalReachRuns(canal.pts, { step: canal.step ?? CANAL_NETWORK.step, breaks });
      const firstPt = canal.pts[0] ?? [0, 0];
      const baseWaterY = canal.waterY ?? groundAt(firstPt[0], firstPt[1]) - freeboard;

      let nextRing = ringStep * 0.5;
      for (const run of runs) {
        const midS = (run.s0 + run.s1) * 0.5,
          waterY = waterLevelAt(baseWaterY, locks, midS),
          bedY = waterY - bedD,
          footY = bedY - CANAL_NETWORK.footSink,
          streetY = Math.max(groundAt(run.a[0], run.a[1]), groundAt(run.b[0], run.b[1]), waterY + freeboard),
          len = run.len + LAP,
          wetTop = Math.min(streetY, waterY + 0.65);

        // Dark masonry canal bed & still water sheet
        stone.box(run.u, footY, -run.v, len, bedY - footY, w + wallW * 2, bedCol, run.ang);
        water.box(run.u, bedY, -run.v, len, waterY - bedY, w, waterCol, run.ang);

        // Skip standard lining inside lock chambers (lock builds heavier stepped chamber walls)
        const inLock = locks.some(lk => Math.abs(midS - lk.s) < (lk.length ?? CANAL_NETWORK.lockLength) * 0.5 - 1e-3);
        if (!inLock) {
          const across = w * 0.5 + wallW * 0.5,
            nu = -run.dv,
            nv = run.du;
          for (const side of [-1, 1]) {
            const wu = run.u + nu * across * side,
              wv = run.v + nv * across * side;
            // Damp lower courses up past the waterline
            stone.box(wu, footY, -wv, len, wetTop - footY, wallW + 0.08, dim(wetCol, 0.9 + rng() * 0.12), run.ang);
            // Dry weathered upper wall courses up to street height
            if (streetY > wetTop) {
              stone.box(wu, wetTop, -wv, len, streetY - wetTop, wallW, dim(stoneCol, 0.92 + rng() * 0.12), run.ang);
            }
            // Projecting dressed coping slab along the street lip
            stone.box(wu, streetY, -wv, len + 0.04, CANAL_NETWORK.copingHeight, copingW, copingCol, run.ang);
          }
          // Water channel collider so walkers do not step into the canal except on bridges/stairs
          solid(run.u, run.v, run.len * 0.5, w * 0.5, run.ang);
        }

        // Mooring rings set into both stone walls at regular intervals above the waterline
        if (ringStep > 0 && !inLock) {
          while (nextRing <= run.s1) {
            if (nextRing >= run.s0) {
              const t = nextRing - run.s0,
                ru = run.a[0] + run.du * t,
                rv = run.a[1] + run.dv * t,
                nu = -run.dv,
                nv = run.du,
                ringY = Math.min(streetY - 0.35, waterY + (canal.ringHeight ?? CANAL_NETWORK.ringHeight));
              for (const side of [-1, 1]) {
                const faceU = ru + nu * (w * 0.5) * side,
                  faceV = rv + nv * (w * 0.5) * side;
                addMooringRing(iron, faceU, faceV, ringY, -nu * side, -nv * side, run.ang, ironCol);
              }
            }
            nextRing += ringStep;
          }
        }
      }

      // Locks, water stairs, street bridges, canal-relative high bridges, galleries, and old-stonework bulges
      let runningWaterY = baseWaterY;
      for (const lk of locks) {
        buildLock(canal, lk, runningWaterY);
        runningWaterY -= lk.drop ?? CANAL_NETWORK.lockDrop;
      }
      for (const st of canal.stairs ?? []) buildWaterStairs(canal, st, waterLevelAt(baseWaterY, locks, st.s));
      for (const br of canal.bridges ?? []) buildStreetBridge(canal, br, waterLevelAt(baseWaterY, locks, br.s));
      for (const hb of canal.highBridges ?? []) buildHighBridge(hb, canal);
      for (const gal of canal.galleries ?? []) {
        buildTieredGalleries(canal, gal, waterLevelAt(baseWaterY, locks, ((gal.s0 ?? 0) + (gal.s1 ?? 0)) * 0.5));
      }
      for (const bulge of canal.bulges ?? []) buildOldStoneBulge(canal, bulge, waterLevelAt(baseWaterY, locks, bulge.s));

      canalSummaries.push({ id: canal.id ?? null, runs, baseWaterY });
    }

    for (const hb of spec.highBridges ?? []) buildHighBridge(hb, null);

    if (K.orders) K.orders.push({ mesh: water, mat: 'pool', shadow: false });
    return {
      canals: canalSummaries,
      water,
      decks: addedDecks,
      locks: lockSummaries,
      bridges: bridgeSummaries,
      highBridges: highBridgeSummaries,
    };
  }

  return { buildCanalNetwork, canalReachRuns, canalSampleAt };
}
