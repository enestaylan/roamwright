/**
 * Navigable canal networks set in a town frame: stone-lined channels cut below street level with weathered
 * embankments and projecting coping, iron mooring rings along the walls, masonry water stairs descending to
 * the waterline, stepped locks with mitre gates and balance beams, arched stone street bridges, elevated
 * high footbridges spanning between tower pairs, optional tiered viewing galleries along a reach, and
 * protruding older stonework stubs where a canal cut an older street grid. All water surfaces go into one
 * sheet ordered with the town's pool material by default.
 * Worker-safe: pure geometry builders with no DOM, WebGL or Three.js imports.
 * @module
 */

import { dim } from '../../math/numbers/color.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { clamp, lerp, TAU } from '../../math/numbers/scalar.js';
import { GB } from '../builder/builder.js';
import { CANAL_PLAN, canalHalfWidth } from './canal-plan.js';
import { canalCourse, canalEnd } from './canal-lining.js';
import { buildCanalGalleries, buildCanalHighBridge, buildCanalLock, buildCanalStreetBridge } from './canal-structures.js';
import { addRampDeck } from '../ground/ramp-deck.js';
import { C as defaultColor, stick, TRS } from '../builder/primitives.js';
import { createShipKit } from '../ships/ship-kit.js';
import { SHIP_PRESETS } from '../ships/ship-presets.js';

/** Default proportions (metres) and weathered muted sRGB hex tones for a town canal network. */
export const CANAL_NETWORK = Object.freeze({
  ...CANAL_PLAN,
  copingWidth: 1.36,
  copingHeight: 0.22,
  freeboard: 2.3,
  bedDepth: 1.7,
  footSink: 1.1,
  step: 10,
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

const RING_SEGMENTS = 8;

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
  return { u: seg.a[0] + seg.du * t, v: seg.a[1] + seg.dv * t, du: seg.du, dv: seg.dv, nu: -seg.dv, nv: seg.du, ang: seg.ang, s: clamped };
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
  const { segs } = polylineSegments(pts),
    runs = [];
  for (const seg of segs) {
    const cuts = new Set([0, seg.len]);
    for (const br of breaks) if (br > seg.s0 + 1e-4 && br < seg.s1 - 1e-4) cuts.add(br - seg.s0);
    const stops = [...cuts].sort((x, y) => x - y);
    for (let k = 0; k + 1 < stops.length; k++) {
      const from = stops[k],
        to = stops[k + 1],
        pieces = Math.max(1, Math.ceil((to - from) / step - 1e-9));
      for (let j = 0; j < pieces; j++) {
        const startAt = from + ((to - from) * j) / pieces,
          endAt = from + ((to - from) * (j + 1)) / pieces,
          a = [seg.a[0] + seg.du * startAt, seg.a[1] + seg.dv * startAt],
          b = [seg.a[0] + seg.du * endAt, seg.a[1] + seg.dv * endAt];
        runs.push({
          a,
          b,
          u: (a[0] + b[0]) / 2,
          v: (a[1] + b[1]) / 2,
          du: seg.du,
          dv: seg.dv,
          len: endAt - startAt,
          ang: seg.ang,
          s0: seg.s0 + startAt,
          s1: seg.s0 + endAt,
        });
      }
    }
  }
  return runs;
}

/**
 * Extracts exclusion corridors `{ pts, halfWidth }` for `town-plan.js` `keepCanals`.
 * @param {Array<{ pts: Array<[number, number]>, width?: number, wallWidth?: number, towpath?: number, margin?: number }>} canals
 * @returns {Array<{ pts: Array<[number, number]>, halfWidth: number }>}
 */
export function canalFootprints(canals) {
  return (canals ?? []).map(c => ({ pts: c.pts, halfWidth: canalHalfWidth(c) }));
}

function addMooringRing(iron, u, v, y, nx, nz, ang, ironCol) {
  const plate = 0.24,
    ringRadius = 0.16,
    bar = 0.024,
    ox = u + nx * 0.04,
    oz = -v - nz * 0.04;
  iron.box(ox, y - plate * 0.5, oz, plate, plate, 0.05, ironCol, ang);
  iron.box(ox + nx * 0.05, y - 0.03, oz - nz * 0.05, 0.07, 0.07, 0.1, ironCol, ang);
  const cy = y - ringRadius * 0.85,
    cx = ox + nx * 0.08,
    cz = oz - nz * 0.08,
    tx = Math.cos(ang),
    tz = -Math.sin(ang);
  for (let i = 0; i < RING_SEGMENTS; i++) {
    const a0 = (i / RING_SEGMENTS) * TAU,
      a1 = ((i + 1) / RING_SEGMENTS) * TAU;
    stick(
      iron,
      [cx + tx * Math.cos(a0) * ringRadius, cy + Math.sin(a0) * ringRadius, cz + tz * Math.cos(a0) * ringRadius],
      [cx + tx * Math.cos(a1) * ringRadius, cy + Math.sin(a1) * ringRadius, cz + tz * Math.cos(a1) * ringRadius],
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
  let ships;
  // Canal boats stow their rig ashore. A berth is on the centreline, on a straight reach clear
  // of stairs and bridges. Leave room for the projecting strakes, stem and steering oar.
  const boat = { ...SHIP_PRESETS.rowingBoat, masts: [], sail: null };
  function berthBoat({ wood, timber }, canal, berth, waterY, rng) {
    const { u, v, ang, s } = canalSampleAt(canal.pts, berth.s),
      reach = polylineSegments(canal.pts).segs.find(seg => seg.s0 < s && s < seg.s1);
    if (!reach) return;
    let room = Math.min(s - reach.s0, reach.s1 - s);
    for (const lock of canal.locks ?? []) {
      const half = (lock.length ?? CANAL_NETWORK.lockLength) / 2,
        // The mitre gates project upstream of each sill.
        inset = (canal.width ?? CANAL_NETWORK.width) * 0.5 * Math.tan(lock.gateAngle ?? 0.34);
      for (const sill of [lock.s - half, lock.s + half]) room = Math.min(room, s < sill ? sill - inset - s : s - sill);
    }
    const scale = Math.min(
      (berth.length ?? boat.len) / boat.len,
      ((canal.width ?? CANAL_NETWORK.width) * 0.32) / boat.beam,
      ((canal.bedDepth ?? CANAL_NETWORK.bedDepth) * 0.65) / boat.draught,
      room / (boat.L * 1.3),
    );
    if (scale <= 0) return;
    ships ??= createShipKit();
    const parent = wood.M,
      frame = TRS(u, waterY, -v, 1, 1, 1, ang + Math.PI / 2).clone();
    if (parent) frame.premultiply(parent);
    wood.M = timber.M = frame;
    try {
      ships.shipInBuilders({ timber, trim: wood, cloth: wood }, frame, rng, boat, boat.len * scale);
    } finally {
      wood.M = timber.M = parent;
    }
  }

  /**
   * Builds a navigable canal network into town `kit` (`kit.Y`, `kit.grey`, `kit.wood`, `kit.f`, `kit.sp.decks`,
   * `kit.solid`, `kit.orders`, and `kit.timber` for the planks of its boats, else among the wood). Water is emitted into a single sheet without shadows.
   *
   * @param {object} kit - Town kit (or compatible builder bundle).
   * @param {object} spec - Network specification.
   * @param {Array<object>} spec.canals - Canal reaches. Optional `boats: [{s, length?}]` on clear straight
   *   stretches put open boats at chainage s (metres), fitted to the channel and its local water level.
   *   A `towpath` adds that many metres of walkable masonry behind both walls. Close blind ends with
   *   `closedStart` or `closedEnd`. At junctions omit the wall, rings and towpath over `openings: [{s0,s1,side?}]`
   *   (chainages in metres, side +1 left or -1 right looking downstream, omit for both).
   * @param {number} [spec.streetY] - Height of the streets at the trench rim for a graded town.
   * @param {string} [spec.waterMaterial='pool'] - Order material key. Use the receiving river's material for open mouths.
   * @param {boolean} [spec.linedBed=true] - Omit the masonry floor where the terrain already supplies the channel bed.
   * @param {Array<object>} [spec.highBridges] - Network-level elevated bridges.
   * @param {number} [spec.seed=7] - Seed for stone/timber colour variation.
   * @returns {{ canals: object[], water: object, decks: object[], locks: object[], bridges: object[], highBridges: object[] }}
   */
  function buildCanalNetwork(kit, spec) {
    const rng = mulberry32(spec.seed ?? 7),
      stone = kit.grey,
      wood = kit.wood ?? kit.grey,
      iron = kit.iron ?? kit.wood ?? kit.grey,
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
      decks = kit.sp?.decks ?? [],
      addedDecks = [],
      lockSummaries = [],
      bridgeSummaries = [],
      highBridgeSummaries = [],
      canalSummaries = [];

    const recordDeck = (u, v, hx, hz, ang, y, surface = 'stone') => {
      if (!kit.f) return;
      const [x, z] = kit.f.world(u, v),
        turn = kit.f.yaw + ang,
        deck = { surface, x, z, hx, hz, c: Math.cos(turn), s: Math.sin(turn), y };
      decks.push(deck);
      addedDecks.push(deck);
    };
    const solid = (u, v, hu, hv, ang) => kit.solid?.(u, v, hu, hv, ang);
    const groundAt = (u, v) => spec.streetY ?? (kit.Y ? kit.Y(u, v) : 0);

    const ctx = {
      CANAL_NETWORK,
      canalSampleAt,
      stone,
      wood,
      iron,
      stoneCol,
      copingCol,
      wetCol,
      woodCol,
      roofCol,
      ironCol,
      groundAt,
      solid,
      recordDeck,
      decks,
      addedDecks,
      frame: kit.f,
    };

    const waterLevelAt = (baseWaterY, locks, s) => {
      let y = baseWaterY;
      for (const lk of locks) {
        const half = (lk.length ?? CANAL_NETWORK.lockLength) / 2;
        if (s > lk.s + half) y -= lk.drop ?? CANAL_NETWORK.lockDrop;
        else if (s >= lk.s - half) y -= (lk.drop ?? CANAL_NETWORK.lockDrop) * (lk.chamberShare ?? 0.5);
      }
      return y;
    };

    const buildWaterStairs = (canal, st, waterY) => {
      const canalWidth = canal.width ?? CANAL_NETWORK.width,
        side = st.side ?? 1,
        stairW = st.width ?? 1.4,
        sample = canalSampleAt(canal.pts, st.s),
        streetY = Math.max(groundAt(sample.u, sample.v), waterY + (canal.freeboard ?? CANAL_NETWORK.freeboard)),
        landingY = waterY + 0.24,
        drop = Math.max(0.6, streetY - landingY),
        steps = st.steps ?? Math.max(4, Math.round(drop / 0.22)),
        tread = 0.34,
        run = steps * tread,
        across = canalWidth / 2 - stairW / 2 - 0.04;
      for (let i = 0; i < steps; i++) {
        const stepTop = lerp(streetY, landingY, i / steps),
          along = -run * 0.5 + (i + 0.5) * tread,
          su = sample.u + sample.du * along + sample.nu * across * side,
          sv = sample.v + sample.dv * along + sample.nv * across * side;
        stone.box(su, waterY - 0.5, -sv, tread + 0.04, stepTop - (waterY - 0.5), stairW, dim(stoneCol, 0.92 + 0.08 * (i % 2)), sample.ang);
      }
      const landLen = 1.8,
        landingU = sample.u + sample.du * (run * 0.5 + landLen * 0.5) + sample.nu * across * side,
        landingV = sample.v + sample.dv * (run * 0.5 + landLen * 0.5) + sample.nv * across * side;
      stone.box(landingU, waterY - 0.6, -landingV, landLen, landingY - (waterY - 0.6), stairW + 0.12, dim(wetCol, 1.05), sample.ang);
      const ku = sample.u + sample.nu * (across - stairW * 0.5 + 0.12) * side,
        kv = sample.v + sample.nv * (across - stairW * 0.5 + 0.12) * side;
      stone.box(ku, landingY, -kv, run, 0.38, 0.22, copingCol, sample.ang);
      if (kit.f) {
        const u0 = sample.u - sample.du * (run * 0.5) + sample.nu * across * side,
          v0 = sample.v - sample.dv * (run * 0.5) + sample.nv * across * side,
          u1 = sample.u + sample.du * (run * 0.5) + sample.nu * across * side,
          v1 = sample.v + sample.dv * (run * 0.5) + sample.nv * across * side;
        addRampDeck(decks, kit.f.world, { u0, v0, u1, v1, y0: streetY, y1: landingY, width: stairW, endOverlap: 0.25 });
        addedDecks.push(decks[decks.length - 1]);
        recordDeck(landingU, landingV, landLen * 0.5, stairW * 0.5, sample.ang, landingY, 'stone');
      }
    };

    const buildOldStoneBulge = (canal, bulge, waterY) => {
      const canalWidth = canal.width ?? CANAL_NETWORK.width,
        side = bulge.side ?? 1,
        bulgeWidth = bulge.width ?? 2.4,
        protrude = bulge.protrude ?? 0.95,
        courses = Math.max(3, bulge.courses ?? 5),
        sample = canalSampleAt(canal.pts, bulge.s),
        streetY = Math.max(groundAt(sample.u, sample.v), waterY + (canal.freeboard ?? CANAL_NETWORK.freeboard)),
        footY = waterY - (canal.bedDepth ?? CANAL_NETWORK.bedDepth) * 0.7,
        courseH = (streetY - 0.18 - footY) / courses,
        skewAng = sample.ang + (bulge.skew ?? 0.22) * side;
      for (let c = 0; c < courses; c++) {
        const y0 = footY + c * courseH,
          reach = protrude * (0.72 + 0.35 * (1 - c / courses) + (rng() - 0.5) * 0.22),
          cw = bulgeWidth * (0.85 + (rng() - 0.5) * 0.22),
          across = canalWidth * 0.5 - reach * 0.45,
          bu = sample.u + sample.nu * across * side,
          bv = sample.v + sample.nv * across * side,
          tone = y0 < waterY + 0.35 ? dim(wetCol, 0.78 + rng() * 0.16) : dim(oldCol, 0.86 + rng() * 0.22);
        stone.box(bu, y0, -bv, cw, courseH + 0.03, reach, tone, skewAng);
      }
    };

    for (const canal of spec.canals ?? []) {
      const canalWidth = canal.width ?? CANAL_NETWORK.width,
        wallW = canal.wallWidth ?? CANAL_NETWORK.wallWidth,
        copingW = canal.copingWidth ?? Math.max(wallW + 0.2, CANAL_NETWORK.copingWidth),
        freeboard = canal.freeboard ?? CANAL_NETWORK.freeboard,
        bedD = canal.bedDepth ?? CANAL_NETWORK.bedDepth,
        ringStep = canal.ringStep ?? CANAL_NETWORK.ringStep,
        locks = [...(canal.locks ?? [])].sort((a, b) => a.s - b.s),
        towpath = canal.towpath ?? 0,
        gaps = canal.openings ?? [],
        breaks = [];
      for (const gap of gaps) breaks.push(gap.s0, gap.s1);
      for (const lk of locks) {
        const half = (lk.length ?? CANAL_NETWORK.lockLength) * 0.5;
        breaks.push(lk.s - half, lk.s + half);
      }
      const crossings = (canal.bridges ?? []).map(br => {
        const half = (br.width ?? CANAL_NETWORK.bridgeWidth) / 2 + 0.06; // clear the projecting parapet cap
        breaks.push(br.s - half, br.s + half);
        return { s: br.s, half };
      });
      for (const st of canal.stairs ?? []) breaks.push(st.s);

      const runs = canalReachRuns(canal.pts, { step: canal.step ?? CANAL_NETWORK.step, breaks }),
        firstPt = canal.pts[0] ?? [0, 0],
        baseWaterY = canal.waterY ?? groundAt(firstPt[0], firstPt[1]) - freeboard;

      const gateInset = s => {
        for (const lk of locks) {
          const half = (lk.length ?? CANAL_NETWORK.lockLength) * 0.5;
          if (Math.abs(Math.abs(s - lk.s) - half) < 1e-4) return canalWidth * 0.5 * Math.tan(lk.gateAngle ?? 0.34);
        }
        return 0;
      };
      let nextRing = ringStep * 0.5;
      for (let i = 0; i < runs.length; i++) {
        const run = runs[i],
          course = canalCourse(runs, i),
          midS = (run.s0 + run.s1) * 0.5,
          waterY = waterLevelAt(baseWaterY, locks, midS),
          bedY = waterY - bedD,
          footY = bedY - CANAL_NETWORK.footSink,
          streetY = Math.max(groundAt(run.a[0], run.a[1]), groundAt(run.b[0], run.b[1]), waterY + freeboard),
          wetTop = Math.min(streetY, waterY + 0.65);

        if (spec.linedBed !== false) course(stone, 0, canalWidth, footY, bedY, bedCol);
        course(water, 0, canalWidth, waterY, waterY, waterCol, gateInset(run.s0), gateInset(run.s1));
        if (!i && canal.closedStart) canalEnd(ctx, run, { side: -1, width: canalWidth, wall: wallW, towpath, footY, streetY });
        if (i === runs.length - 1 && canal.closedEnd)
          canalEnd(ctx, run, { side: 1, width: canalWidth, wall: wallW, towpath, footY, streetY });
        const open = side => gaps.some(g => (!g.side || g.side === side) && midS >= g.s0 && midS < g.s1);

        const inLock = locks.some(lk => Math.abs(midS - lk.s) < (lk.length ?? CANAL_NETWORK.lockLength) * 0.5 - 1e-3);
        const crossing = crossings.some(br => Math.abs(midS - br.s) < br.half);
        for (const side of [-1, 1]) {
          if (open(side)) continue;
          const across = ((canalWidth + wallW) * side) / 2;
          if (!inLock) {
            course(stone, across, wallW, footY, wetTop, dim(wetCol, 0.9 + rng() * 0.12));
            if (streetY > wetTop) course(stone, across, wallW, wetTop, streetY, dim(stoneCol, 0.92 + rng() * 0.12));
            if (!crossing) course(stone, across, copingW, streetY, streetY + CANAL_NETWORK.copingHeight, copingCol);
          }
          if (towpath) {
            const offset = (canalWidth / 2 + wallW + towpath / 2) * side;
            course(stone, offset, towpath, footY, streetY, dim(stoneCol, 0.94 + rng() * 0.09));
            recordDeck(run.u - run.dv * offset, run.v + run.du * offset, run.len / 2, towpath / 2, run.ang, streetY);
          }
        }
        if (!inLock && !crossing) solid(run.u, run.v, run.len * 0.5, canalWidth * 0.5, run.ang);

        if (ringStep > 0 && !inLock) {
          while (nextRing <= run.s1) {
            if (nextRing >= run.s0) {
              const t = nextRing - run.s0,
                ru = run.a[0] + run.du * t,
                rv = run.a[1] + run.dv * t,
                normalU = -run.dv,
                normalV = run.du,
                ringY = Math.min(streetY - 0.35, waterY + (canal.ringHeight ?? CANAL_NETWORK.ringHeight));
              for (const side of [-1, 1]) {
                if (open(side)) continue;
                addMooringRing(
                  iron,
                  ru + normalU * (canalWidth * 0.5) * side,
                  rv + normalV * (canalWidth * 0.5) * side,
                  ringY,
                  -normalU * side,
                  -normalV * side,
                  run.ang,
                  ironCol,
                );
              }
            }
            nextRing += ringStep;
          }
        }
      }

      let runningWaterY = baseWaterY;
      for (const lk of locks) {
        lockSummaries.push(buildCanalLock(ctx, canal, lk, runningWaterY));
        runningWaterY -= lk.drop ?? CANAL_NETWORK.lockDrop;
      }
      for (const boat of canal.boats ?? [])
        berthBoat(
          { wood, timber: kit.timber ?? wood },
          canal,
          boat,
          waterLevelAt(baseWaterY, locks, boat.s),
          mulberry32((spec.seed ?? 7) + boat.s),
        );
      for (const st of canal.stairs ?? []) buildWaterStairs(canal, st, waterLevelAt(baseWaterY, locks, st.s));
      for (const br of canal.bridges ?? [])
        bridgeSummaries.push(buildCanalStreetBridge(ctx, canal, br, waterLevelAt(baseWaterY, locks, br.s)));
      for (const hb of canal.highBridges ?? []) {
        const res = buildCanalHighBridge(ctx, hb, canal);
        if (res) highBridgeSummaries.push(res);
      }
      for (const gal of canal.galleries ?? []) {
        buildCanalGalleries(ctx, canal, gal, waterLevelAt(baseWaterY, locks, ((gal.s0 ?? 0) + (gal.s1 ?? 0)) * 0.5));
      }
      for (const bulge of canal.bulges ?? []) buildOldStoneBulge(canal, bulge, waterLevelAt(baseWaterY, locks, bulge.s));
      canalSummaries.push({ id: canal.id ?? null, runs, baseWaterY });
    }

    for (const hb of spec.highBridges ?? []) {
      const res = buildCanalHighBridge(ctx, hb, null);
      if (res) highBridgeSummaries.push(res);
    }

    if (kit.orders) kit.orders.push({ mesh: water, mat: spec.waterMaterial ?? 'pool', shadow: false });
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
