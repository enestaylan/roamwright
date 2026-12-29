/**
 * The land beyond the edge of a world's own map: hills, plains or mountains that go on from it to the horizon.
 *
 * ```js
 * const country = createFarTerrain({ centerX: 0, centerZ: 0, size: 1000, heightAt: groundAt, tint: () => [120, 110, 80] }, { kind: 'plain' });
 * const height = country.heightAt(1800, 300);
 * ```
 *
 * @level matter
 * @need hills or mountains beyond the edge of my map, to the horizon
 * @module
 */

import { createNoise } from '../../math/numbers/noise.js';
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { waterCut } from '../../math/land/water-cut.js';

const rgb = hex => [hex >> 16, (hex >> 8) & 255, hex & 255];

/**
 * Default landform measurements for {@link createFarTerrain}. Any individual parameter passed in
 * `options` overrides its kind's default, so worlds can combine a preset profile with local tuning.
 */
export const FAR_TERRAIN_KINDS = Object.freeze({
  plain: Object.freeze({ relief: 12, range: 26, scale: 520, ridgeWeight: 0.08, erosion: 0.42, terrace: 0 }),
  hills: Object.freeze({ relief: 46, range: 110, scale: 390, ridgeWeight: 0.28, erosion: 0.32, terrace: 0 }),
  mountains: Object.freeze({ relief: 92, range: 230, scale: 430, ridgeWeight: 0.62, erosion: 0.24, terrace: 0 }),
  desert: Object.freeze({ relief: 16, range: 44, scale: 460, ridgeWeight: 0.14, erosion: 0.36, terrace: 0.12 }),
  ice: Object.freeze({ relief: 64, range: 205, scale: 420, ridgeWeight: 0.44, erosion: 0.24, terrace: 0.16 }),
  marsh: Object.freeze({ relief: 4, range: 14, scale: 480, ridgeWeight: 0.04, erosion: 0.48, terrace: 0 }),
  crags: Object.freeze({ relief: 60, range: 165, scale: 380, ridgeWeight: 0.42, erosion: 0.26, terrace: 0.32 }),
});

/**
 * Continue a square's authored relief into a seeded landscape. Heights are in metres and colours
 * are sRGB bytes. All samples use local coordinates, so moving a set does not move its ridges.
 * The edge and the whole inner square keep both original functions. Octave amplitudes attenuate
 * against the outer skirt's growing cell spacing so distant ridges stay smooth and never alias
 * into needle-sharp triangles. This module needs no renderer.
 * @param {object} grid Square with centerX, centerZ, size, heightAt(x,z) and tint(x,z,height).
 * @param {object} [options] Landscape measurements, landform profile and palette.
 * @param {string} [options.kind='hills'] Landform preset: `'plain'`, `'hills'`, `'mountains'`, `'desert'`, `'ice'`, `'marsh'` or `'crags'`.
 * @param {number} [options.seed=1] Integer seed.
 * @param {number[]} [options.palette] Packed RGB colours for hollows, open ground and exposed crests.
 * @param {number} [options.relief] Local hill height in metres.
 * @param {number} [options.range] Height of distant ranges in metres.
 * @param {number} [options.scale] Typical hill spacing in metres.
 * @param {number} [options.bearing=0.4] Angle of the valley or dune axis from positive Z, in radians.
 * @param {number} [options.valley=0] Half-width of the valley bottom in metres. Zero leaves the hills uncut.
 * @param {number} [options.ridgeWeight] Share of eroded ridge structure vs smooth rolling swells (0..1).
 * @param {number} [options.erosion] Crest rounding and valley concavity factor (higher gives softer domes and wider basins).
 * @param {number} [options.terrace] Sedimentary or basalt bench stepping share (0..1).
 * @param {number} [options.rangeBearing] Optional azimuth (radians from positive Z toward positive X) where distant ranges rise.
 * @param {number} [options.rangeArc] Half-angle of the directional range sector in radians (default ~1.7 rad).
 * @param {number} [options.dunes=0] Windblown dune crest height in metres.
 * @param {number} [options.fracture=0] Depth of broken rock or glacial shelves in metres.
 * @param {number} [options.blend=155] Width of the transition from the original ground in metres.
 * @param {number} [options.setback=0] Extra clear ground before the transition starts, in metres.
 * @param {(x:number, z:number, height:number)=>number} [options.cover] Share of land at local coordinates, e.g. zero over water.
 * @param {object} [options.river] Optional far river channel carved into the skirt (`bearing`, `offset`, `width`, `meander`, `meanderWave`, `depth`, `start`, `color`, `bankColor`).
 * @param {object} [options.road] Optional distant track or campaign road (`bearing`, `offset`, `width`, `meander`, `start`, `color`).
 * @param {object} [options.urban] Optional urban apron (`mask(dx, dz)`, `color`, `flatten`) flattening relief and tinting ground beneath a city impostor ring.
 * @returns {{heightAt:Function,tint:Function}} Samplers for a skirt, map or point on the surface.
 */
export function createFarTerrain({ centerX, centerZ, size, heightAt, tint }, options = {}) {
  const profile = FAR_TERRAIN_KINDS[options.kind] ?? FAR_TERRAIN_KINDS.hills;
  const {
    seed = 1,
    palette = [0x526044, 0xaa995e, 0x857b70],
    relief = profile.relief,
    range = profile.range,
    scale = profile.scale,
    ridgeWeight = profile.ridgeWeight,
    erosion = profile.erosion,
    terrace = profile.terrace,
    bearing = 0.4,
    valley = 0,
    rangeBearing,
    rangeArc = 1.65,
    dunes = 0,
    fracture = 0,
    blend = 155,
    setback = 0,
    cover,
    river,
    road,
    urban,
  } = options;

  const { fbm, vnoise } = createNoise(seed);
  const [low, open, summit] = palette.map(rgb);
  const sin = Math.sin(bearing),
    cos = Math.cos(bearing),
    edge = size / 2 + setback;
  const hasDirRange = Number.isFinite(rangeBearing);
  const rSin = hasDirRange ? Math.sin(rangeBearing) : 0,
    rCos = hasDirRange ? Math.cos(rangeBearing) : 1;
  const arcOuter = Math.cos(clamp(rangeArc, 0.25, Math.PI)),
    arcInner = Math.cos(clamp(rangeArc * 0.35, 0.1, Math.PI * 0.85));

  const riverCfg = river
    ? {
        sin: Math.sin(river.bearing ?? 0),
        cos: Math.cos(river.bearing ?? 0),
        offset: river.offset ?? 320,
        width: river.width ?? 42,
        meander: river.meander ?? 130,
        meanderWave: river.meanderWave ?? 520,
        depth: river.depth ?? 3.5,
        start: river.start ?? edge + 30,
        color: rgb(river.color ?? 0x3f5b6b),
        bankColor: rgb(river.bankColor ?? 0x4b5c37),
      }
    : null;

  const roadCfg = road
    ? {
        sin: Math.sin(road.bearing ?? 0),
        cos: Math.cos(road.bearing ?? 0),
        offset: road.offset ?? 0,
        width: road.width ?? 14,
        meander: road.meander ?? 45,
        meanderWave: road.meanderWave ?? 680,
        start: road.start ?? edge + 10,
        color: rgb(road.color ?? 0xa59272),
      }
    : null;

  const urbanColor = urban?.color !== undefined ? rgb(urban.color) : null;
  const urbanFlatten = urban?.flatten ?? 0.88;

  // Approximate the outer skirt ring's triangle side length at radial distance `distance`
  // (matching geometry/land/terrain-extension.js relief targets) so fine octaves roll off before aliasing.
  function cellSpacing(distance) {
    const target = distance < 800 ? 76 : distance < 2400 ? 64 : 48;
    return (2 * Math.max(distance, edge)) / target;
  }

  function filteredFbm(x, z, octaves, s, baseWave, cell) {
    let sum = 0,
      weight = 0,
      amp = 0.5,
      wave = baseWave;
    for (let o = 0; o < octaves; o++) {
      const keep = sstep(cell * 1.35, cell * 3.2, wave);
      const w = amp * (o === 0 ? Math.max(0.35, keep) : keep);
      sum += w * vnoise(x, z, s + o * 17);
      weight += w;
      amp *= 0.5;
      wave *= 0.49;
      x = x * 2.03 + 11.7;
      z = z * 2.03 - 5.3;
    }
    return weight > 0 ? sum / weight : 0.5;
  }

  // Soft hyperbolic ridges with multifractal valley erosion: upper spurs carry finer drainage while
  // lower slopes widen into smooth concave basins, and sub-cell octaves fade out with distance.
  const normSoft = Math.hypot(1, Math.max(0.08, erosion));
  function erodedRidge(x, z, octaves, s, baseWave, cell) {
    let sum = 0,
      weight = 0,
      amp = 0.5,
      wave = baseWave,
      erode = 1;
    for (let o = 0; o < octaves; o++) {
      const keep = sstep(cell * 1.6, cell * 3.8, wave);
      const w = amp * (o === 0 ? Math.max(0.4, keep) : keep * erode);
      const d = vnoise(x, z, s + o * 31) * 2 - 1;
      const crest = clamp(1 - Math.hypot(d, Math.max(0.08, erosion)) / normSoft, 0, 1);
      // Broaden the shoulder without sharpening into a cusp.
      const shaped = crest * (0.45 + 0.55 * crest);
      sum += w * shaped;
      weight += w;
      erode = clamp(0.24 + 0.92 * shaped, 0.24, 1);
      amp *= 0.5;
      wave *= 0.48;
      x = x * 2.07 + 3.1;
      z = z * 2.07 + 8.9;
    }
    return weight > 0 ? sum / weight : 0;
  }

  function channelDist(cfg, dx, dz, seedOffset) {
    const u = dx * cfg.cos - dz * cfg.sin,
      v = dx * cfg.sin + dz * cfg.cos;
    const bend =
      cfg.meander * Math.sin(v / cfg.meanderWave) + cfg.meander * 0.45 * (vnoise(v / (cfg.meanderWave * 0.72), 1.3, seedOffset) - 0.5);
    return { dist: Math.abs(u - (cfg.offset + bend)), along: v };
  }

  // Round off the corners of the transition without changing any point on the shared boundary.
  function weight(dx, dz, base) {
    const d = Math.max(Math.abs(dx), Math.abs(dz)) - edge;
    if (d < 0.02) return 0;
    const shore = cover ? cover(dx, dz, base) : 1;
    if (shore <= 0) return 0;
    if (d >= blend * 1.45) return shore;
    return shore * sstep(0, blend * (0.55 + 0.9 * vnoise(dx / 98, dz / 98, 37)), d);
  }

  // A slope as its beds leave it, `at` in steps: a riser and a tread to each bed, and no two beds of one thickness.
  const treadAt = bed => bed + (vnoise(bed * 0.83, 5.7, seed + 71) - 0.5) * 0.9;
  function ledged(at) {
    let bed = Math.floor(at);
    if (at < treadAt(bed)) bed--;
    else if (at >= treadAt(bed + 1)) bed++;
    const from = treadAt(bed),
      thick = treadAt(bed + 1) - from;
    return from + thick * sstep(0.18, 0.82, (at - from) / thick);
  }

  // The country's great shape at a place, before water has cut it: its folds, its mountains and what the small forms ask of them.
  function shapeAt(x, z, cell) {
    const dx = x - centerX,
      dz = z - centerZ,
      distance = Math.hypot(dx, dz);
    const u = dx * cos - dz * sin,
      v = dx * sin + dz * cos;
    // Bend both the drainage and the beds. The long waves span many cells even at the coarsest LOD.
    const warp = filteredFbm(u / (scale * 1.2), v / (scale * 1.8), 3, 41, scale * 1.4, cell) - 0.5;
    const cross = u + scale * 0.62 * warp;
    const rangeU = cross / scale,
      rangeV = v / scale + 0.34 * warp;
    const hills = filteredFbm(rangeU * 1.12, rangeV * 0.82, 4, 63, scale * 0.9, cell);
    const ridge = erodedRidge(rangeU * 0.76, rangeV * 0.62, 4, 11, scale * 1.25, cell);
    const flank = valley ? sstep(valley * 0.45, valley * 2.1, Math.abs(cross)) : 1;
    // Keep open plains and gentle hills slightly positive so outer edges never sink below the horizon.
    const smoothRoll = lerp(hills, 0.35 * hills + 0.65 * ridge, ridgeWeight);
    const folds = relief * (flank * (0.14 + smoothRoll * 0.92) - (valley ? 0.06 : 0.24));
    const far = sstep(edge + 260, edge + 1650, distance);
    let dirMask = 1;
    if (hasDirRange) {
      const dirDot = (dx * rSin + dz * rCos) / Math.max(distance, 1);
      dirMask = sstep(arcOuter, arcInner, dirDot);
    }
    const rangeRidge = erodedRidge(rangeU * 0.44 + 0.14 * rangeV, rangeV * 0.38, 4, 109, scale * 2.3, cell);
    const rangeSwell = filteredFbm(rangeU * 0.38, rangeV * 0.34, 3, 151, scale * 2.6, cell);
    const rangeShape = lerp(rangeSwell * 0.85, rangeRidge * (0.45 + 0.55 * rangeSwell), Math.max(0.25, ridgeWeight));
    return { folds, mountains: range * far * dirMask * rangeShape, u, v, cross, hills, ridge, far };
  }

  // What water has cut into the slopes, metres: great gullies and small ones between them, each let go before its spurs are
  // narrower than the ground's cells, none on a plain or in sand, which drinks its rain.
  // Returns the depth and how steep the ground is with it, as rise for a metre.
  function gulliesAt(x, z, cell, whole) {
    if (dunes || relief + range < 62) return { cut: 0, steep: 0 };
    const span = Math.max(scale * 0.12, cell * 0.9), // the slope of the whole hill, not of each hump on it
      rise = (ax, az) => {
        const there = shapeAt(x + ax * span, z + az * span, cell);
        return (there.folds + there.mountains - whole) / span;
      },
      east = rise(1, 0),
      south = rise(0, 1),
      steep = Math.hypot(east, south);
    if (steep < 0.012) return { cut: 0, steep };
    const bites = sstep(0.012, 0.1, steep);
    let cut = 0,
      sides = 0,
      downX = -east,
      downZ = -south;
    for (const [apart, share, salt] of [
      [scale * 0.52, 0.058, 19],
      [scale * 0.22, 0.036, 23],
    ]) {
      const keep = sstep(cell * 2.6, cell * 5.2, apart);
      if (keep > 0) {
        const wave = waterCut(x, z, [downX, downZ], { apart, seed: seed + salt });
        cut += keep * share * apart * wave;
        sides += keep * share * 2 * Math.PI * Math.sqrt(Math.max(0, 1 - wave * wave)); // a wave's own slope
      }
      // the small ones run down into the great ones, slantwise
      const turned = 0.45 * Math.sign(cut || 1);
      [downX, downZ] = [downX - downZ * turned, downZ + downX * turned];
    }
    return { cut: cut * bites, steep: Math.hypot(steep, sides * bites) };
  }

  // How steep the ground was where its height was asked for last: its colour is asked for next.
  let lastX = NaN,
    lastZ = NaN,
    lastSteep = 0;

  function landHeight(x, z) {
    const base = heightAt(x, z),
      dx = x - centerX,
      dz = z - centerZ;
    const share = weight(dx, dz, base);
    if (!share) return base;
    const distance = Math.hypot(dx, dz);
    const cell = cellSpacing(distance);
    const { folds: rounded, mountains, u, v, cross, hills, ridge, far } = shapeAt(x, z, cell);
    const { cut, steep } = gulliesAt(x, z, cell, rounded + mountains);
    let folds = rounded + cut;
    [lastX, lastZ, lastSteep] = [x, z, steep];
    if (terrace > 0 && relief + range > 0) {
      const total = folds + mountains;
      const step = Math.max(14, (relief + range * 0.4) * 0.16);
      const stepped = ledged(total / step) * step;
      const delta = (stepped - total) * terrace * sstep(cell * 1.5, cell * 4, scale * 0.45);
      folds += delta;
    }
    let small = 0;
    if (dunes) {
      const duneWave = Math.max(115, scale * 0.32);
      const duneKeep = sstep(cell * 1.6, cell * 3.8, duneWave);
      if (duneKeep > 0) {
        const crest = cross / duneWave + 0.65 * filteredFbm(u / (duneWave * 1.7), v / (duneWave * 2.2), 3, 433, duneWave * 1.8, cell);
        const phase = crest - Math.floor(crest);
        small += dunes * duneKeep * (sstep(0, 0.72, phase) * sstep(1, 0.72, phase) - 0.3) * (0.38 + hills * 0.7);
      }
    }
    if (fracture) {
      const fracWave = Math.max(95, scale * 0.28);
      const fracKeep = sstep(cell * 1.8, cell * 4.2, fracWave);
      if (fracKeep > 0) {
        const split = erodedRidge(cross / fracWave, v / (fracWave * 1.6), 3, 137, fracWave, cell);
        small += fracture * fracKeep * (split - 0.36) * (0.45 + ridge * 0.65);
      }
    }
    let delta = folds + mountains + small * (1 - far * 0.85);
    if (urban?.mask) {
      const uMask = clamp(urban.mask(dx, dz), 0, 1);
      if (uMask > 0) delta *= 1 - uMask * urbanFlatten;
    }
    if (riverCfg && distance > riverCfg.start) {
      const { dist } = channelDist(riverCfg, dx, dz, 503);
      const fadeIn = sstep(riverCfg.start, riverCfg.start + 140, distance);
      const flood = sstep(riverCfg.width * 0.9, riverCfg.width * 5.2, dist);
      const cut = 1 - sstep(riverCfg.width * 0.42, riverCfg.width * 1.38, dist);
      delta = delta * lerp(1, flood, fadeIn) - riverCfg.depth * cut * fadeIn;
    }
    if (roadCfg && distance > roadCfg.start) {
      const { dist } = channelDist(roadCfg, dx, dz, 617);
      const fadeIn = sstep(roadCfg.start, roadCfg.start + 90, distance);
      const soften = sstep(roadCfg.width * 0.8, roadCfg.width * 3.2, dist);
      delta *= lerp(1, 0.35 + 0.65 * soften, fadeIn);
    }
    return base + share * delta;
  }

  function landTint(x, z, height) {
    const dx = x - centerX,
      dz = z - centerZ;
    const base = heightAt(x, z);
    const share = weight(dx, dz, base);
    if (!share) return tint(x, z, base);
    const distance = Math.hypot(dx, dz);
    const pocket = fbm((dx + dz * 0.36) / 172, (dz - dx * 0.36) / 127, 4, 213);
    const elevScale = Math.max(18, relief + range * 0.35);
    const coverMix = sstep(0.3, 0.7, pocket + (height - base) / (4.2 * elevScale + 40));
    const grain = vnoise(dx / 38, dz / 38, 67) - 0.5;
    // stone where the slope is too steep to keep its soil, and in part on the heights, whose wind and frost strip them
    if (x !== lastX || z !== lastZ) landHeight(x, z);
    const high = sstep(0.32, 1.05, (height - base) / (Math.max(24, relief * 1.15) + 12) + 0.38 * grain) * clamp(0.25 + ridgeWeight, 0, 1);
    const rock = Math.max(0.45 * high, sstep(0.24, 0.46, lastSteep + 0.22 * grain + 0.12 * high) * (dunes ? 0.25 : 1)); // a dune's lee is steep and is sand
    const tone = 0.91 + grain * 0.2 + 0.19 * pocket;
    const inside = share < 1 ? tint(x, z, base) : low;
    const color = [0, 0, 0];
    for (let i = 0; i < 3; i++) {
      let biome = lerp(lerp(low[i], open[i], coverMix), summit[i], rock) * tone;
      if (urbanColor && urban?.mask) {
        const uMask = clamp(urban.mask(dx, dz), 0, 1);
        if (uMask > 0) biome = lerp(biome, urbanColor[i] * (0.94 + 0.12 * grain), uMask);
      }
      color[i] = lerp(inside[i], biome, share);
    }
    if (roadCfg && distance > roadCfg.start) {
      const { dist } = channelDist(roadCfg, dx, dz, 617);
      const fadeIn = sstep(roadCfg.start, roadCfg.start + 90, distance);
      const roadMix = (1 - sstep(roadCfg.width * 0.45, roadCfg.width * 1.15, dist)) * fadeIn * share;
      if (roadMix > 0) {
        for (let i = 0; i < 3; i++) color[i] = lerp(color[i], roadCfg.color[i] * (0.95 + 0.1 * grain), roadMix * 0.85);
      }
    }
    if (riverCfg && distance > riverCfg.start) {
      const { dist } = channelDist(riverCfg, dx, dz, 503);
      const fadeIn = sstep(riverCfg.start, riverCfg.start + 140, distance);
      const bankMix = (1 - sstep(riverCfg.width * 0.85, riverCfg.width * 2.5, dist)) * fadeIn * share;
      const waterMix = (1 - sstep(riverCfg.width * 0.38, riverCfg.width * 0.95, dist)) * fadeIn * share;
      if (bankMix > 0) {
        for (let i = 0; i < 3; i++) color[i] = lerp(color[i], riverCfg.bankColor[i] * (0.94 + 0.12 * pocket), bankMix * 0.65);
      }
      if (waterMix > 0) {
        for (let i = 0; i < 3; i++) color[i] = lerp(color[i], riverCfg.color[i], waterMix * 0.94);
      }
    }
    return color;
  }

  return { heightAt: landHeight, tint: landTint };
}
