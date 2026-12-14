/**
 * Towering vertical log palisade for villages and timber forts ({@link buildLogPalisade}), with an
 * optional deep roofed gate-tunnel passage and automatic village-perimeter layout helper
 * ({@link planVillagePalisade}) composable with `village-layout.js`. Worker-safe.
 * @module
 */

import { dim } from '../math/color.js';
import { mulberry32 } from '../math/random.js';
import { clamp, lerp, TAU } from '../math/scalar.js';
import { C, TRS, defaultUnitShapes } from './primitives.js';

// Projects each gate onto its nearest palisade leg, returning snapped coordinates, tangent and outward normal.
function snapPalisadeGates(wall, gates) {
  return gates.map(gate => {
    let best = null;
    for (let i = 0; i < wall.length - 1; i++) {
      const [ax, az] = wall[i],
        [bx, bz] = wall[i + 1],
        length = Math.hypot(bx - ax, bz - az) || 1,
        ux = (bx - ax) / length,
        uz = (bz - az) / length,
        t = Math.max(0, Math.min(length, (gate.x - ax) * ux + (gate.z - az) * uz)),
        d = Math.hypot(ax + ux * t - gate.x, az + uz * t - gate.z);
      if (!best || d < best.d) best = { d, leg: i, t, x: ax + ux * t, z: az + uz * t, ux, uz, nx: uz, nz: -ux };
    }
    return { ...gate, ...best };
  });
}

/** Default log palisade proportions (metres) and weathered timber sRGB hex tones. */
export const PALISADE_DEFAULTS = Object.freeze({
  height: 5.4,
  heightSpread: 0.75,
  postRadius: 0.21,
  postGap: 0.4,
  sink: 0.9,
  pointed: true,
  railHeights: Object.freeze([1.4, 3.6]),
  gateWidth: 4.4,
  gateHeight: 3.8,
  tunnelLength: 5.2,
  walkway: false,
  logColor: 0x524234,
  railColor: 0x46382b,
  boughColor: 0x362c24,
  jitter: 0.14,
});

/**
 * Plans a closed polygon palisade ring around a village layout (such as `layVillage` or `layHamlet`
 * from `village-layout.js`), clearing all listed houses by `margin` and placing a gate opening
 * wherever the village road/way exits the enclosure.
 *
 * @param {object} options
 * @param {[number, number]} [options.center=[0, 0]] - Village centre `[x, z]` in metres.
 * @param {number} [options.radius=34] - Minimum enclosure radius in metres.
 * @param {Array<{ x: number, z: number, r?: number, w?: number, d?: number }>} [options.homes=[]] - Houses to enclose.
 * @param {number} [options.margin=9] - Clearance beyond the furthest house footprint, metres.
 * @param {number} [options.sides=14] - Polygon vertex count around the enclosure.
 * @param {number[]} [options.gateAngles=[0]] - Outward azimuth angles (radians, `0` = `+z`, `PI/2` = `+x`) where roads exit.
 * @param {number} [options.gateWidth=PALISADE_DEFAULTS.gateWidth] - Clear gate opening width in metres.
 * @param {boolean} [options.gateTunnel=true] - Whether planned gates use a deep roofed log tunnel.
 * @param {number} [options.seed=17] - Seed for organic perimeter wobble.
 * @returns {{ points: Array<[number, number]>, gates: Array<object>, radius: number }}
 */
export function planVillagePalisade({
  center = [0, 0],
  radius = 34,
  homes = [],
  margin = 9,
  sides = 14,
  gateAngles = [0],
  gateWidth = PALISADE_DEFAULTS.gateWidth,
  gateTunnel = true,
  seed = 17,
} = {}) {
  const rng = mulberry32(seed),
    [cx, cz] = center;
  let rNeed = radius;
  for (const h of homes) {
    const hr = h.r ?? Math.hypot(h.w ?? 8, h.d ?? 8) * 0.5;
    rNeed = Math.max(rNeed, Math.hypot(h.x - cx, h.z - cz) + hr + margin);
  }
  const n = Math.max(6, sides),
    points = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU,
      wobble = rNeed * (0.95 + rng() * 0.1);
    points.push([cx + Math.sin(a) * wobble, cz + Math.cos(a) * wobble]);
  }
  // Close the ring by repeating the first vertex
  points.push([points[0][0], points[0][1]]);

  const gates = gateAngles.map(ang => ({
    x: cx + Math.sin(ang) * rNeed,
    z: cz + Math.cos(ang) * rNeed,
    width: gateWidth,
    tunnel: gateTunnel,
  }));
  return { points, gates, radius: rNeed };
}

// Builds a single deep roofed log gate-tunnel passage centred on a snapped wall gate frame.
function addGateTunnel(builder, g, groundAt, opts, rng, shapes) {
  const gw = g.width ?? opts.gateWidth,
    gh = g.height ?? opts.gateHeight,
    tLen = g.tunnelLength ?? opts.tunnelLength,
    wallH = opts.height,
    rPost = opts.postRadius * 1.25,
    gy = groundAt(g.x, g.z),
    // Gate tangent along wall is (ux, uz); outward normal across wall is (nx, nz)
    wallAng = Math.atan2(-g.uz, g.ux),
    boughCol = C(opts.boughColor, 0.1, rng),
    logCol = () => C(opts.logColor, opts.jitter, rng),
    postsPerSide = Math.max(4, Math.round(tLen / (rPost * 2.1))),
    roofLogs = Math.max(5, Math.round(tLen / 0.46));

  // Flanking double-row tunnel jamb posts running inward & outward from the palisade line
  for (const side of [-1, 1]) {
    for (let i = 0; i <= postsPerSide; i++) {
      const across = lerp(-tLen * 0.5, tLen * 0.5, i / postsPerSide),
        px = g.x + g.ux * (gw * 0.5 + rPost * 0.9) * side + g.nx * across,
        pz = g.z + g.uz * (gw * 0.5 + rPost * 0.9) * side + g.nz * across,
        py = groundAt(px, pz),
        // Taller flanking portal boles at the tunnel mouth and exit
        endBoost = i === 0 || i === postsPerSide ? 1.15 : 0.4,
        ph = Math.max(gh + 0.6, wallH + endBoost) + opts.sink;
      builder.add(shapes.cyl6, logCol(), TRS(px, py - opts.sink, pz, rPost * 2, ph, rPost * 2));
      if (opts.pointed) {
        builder.add(shapes.cone16 ?? shapes.taper, dim(logCol(), 1.04), TRS(px, py + ph - opts.sink, pz, rPost * 2, 0.55, rPost * 2));
      }
    }
    // Longitudinal lintel header beam along the top of each tunnel cheek
    const hx = g.x + g.ux * (gw * 0.5 + rPost * 0.9) * side,
      hz = g.z + g.uz * (gw * 0.5 + rPost * 0.9) * side;
    builder.box(hx, gy + gh - 0.1, hz, 0.38, 0.34, tLen + 0.6, dim(logCol(), 0.9), wallAng);
  }

  // Tightly laid overhead roof logs forming a shadowed tunnel passage
  const span = gw + rPost * 3.8;
  for (let i = 0; i < roofLogs; i++) {
    const across = lerp(-tLen * 0.48, tLen * 0.48, i / Math.max(1, roofLogs - 1)),
      rx = g.x + g.nx * across,
      rz = g.z + g.nz * across,
      ry = gy + gh + 0.22;
    builder.box(rx, ry, rz, span, 0.34, 0.36, dim(boughCol, 0.88 + rng() * 0.2), wallAng);
  }
  // Upper defensive breastwork logs spanning the top of the gatehouse roof
  for (const face of [-1, 1]) {
    const fx = g.x + g.nx * (tLen * 0.46) * face,
      fz = g.z + g.nz * (tLen * 0.46) * face;
    builder.box(fx, gy + gh + 0.55, fz, span + 0.2, 0.95, 0.32, dim(logCol(), 0.92), wallAng);
  }

  // Open timber gate leaves swung back against the inner tunnel walls
  const leafW = Math.min(gw * 0.46, tLen * 0.45);
  for (const side of [-1, 1]) {
    const lx = g.x + g.ux * (gw * 0.5 - 0.14) * side - g.nx * (tLen * 0.18),
      lz = g.z + g.uz * (gw * 0.5 - 0.14) * side - g.nz * (tLen * 0.18);
    builder.box(lx, gy + 0.05, lz, 0.16, gh - 0.25, leafW, dim(logCol(), 0.78), wallAng);
  }

  return {
    x: g.x,
    z: g.z,
    y: gy,
    width: gw,
    length: tLen,
    ang: wallAng,
    deck: {
      surface: 'wood',
      x: g.x,
      z: g.z,
      hx: gw * 0.5,
      hz: tLen * 0.5 + 0.4,
      c: Math.cos(wallAng),
      s: Math.sin(wallAng),
      y: gy + 0.04,
    },
  };
}

/**
 * Appends a towering vertical log palisade along `points` into `builder`, seated on `groundAt(x, z)`.
 * Breaks cleanly at any `gates`, building either open palisade portals or deep roofed gate-tunnels,
 * and returns gate summaries, walkable decks and solid wall collider descriptors.
 *
 * @param {object} builder - Geometry builder (`GB`) receiving the timber logs and rails.
 * @param {object} options
 * @param {Array<[number, number]>} options.points - Ordered world `[x, z]` vertices (repeat first point to close a ring).
 * @param {Array<{ x: number, z: number, width?: number, height?: number, tunnel?: boolean, tunnelLength?: number }>} [options.gates=[]] - Gate openings along the palisade.
 * @param {(x: number, z: number) => number} [options.groundAt] - Terrain height sampler `(x, z) => y` in metres.
 * @param {number} [options.height=PALISADE_DEFAULTS.height] - Nominal post height above ground in metres.
 * @param {number} [options.heightSpread=PALISADE_DEFAULTS.heightSpread] - Random post height variation in metres.
 * @param {number} [options.postRadius=PALISADE_DEFAULTS.postRadius] - Log radius in metres.
 * @param {number} [options.postGap=PALISADE_DEFAULTS.postGap] - Centre-to-centre log spacing in metres.
 * @param {number} [options.sink=PALISADE_DEFAULTS.sink] - Buried footing depth below ground in metres.
 * @param {boolean} [options.pointed=true] - Hewn conical tips on palisade logs.
 * @param {boolean} [options.walkway=false] - Add an inner timber wall-walk gallery behind the palisade.
 * @param {number} [options.logColor=PALISADE_DEFAULTS.logColor] - Base weathered log sRGB hex.
 * @param {number} [options.railColor=PALISADE_DEFAULTS.railColor] - Cross-rail timber sRGB hex.
 * @param {number} [options.boughColor=PALISADE_DEFAULTS.boughColor] - Gate-tunnel overhead log sRGB hex.
 * @param {number} [options.seed=19] - Deterministic PRNG seed.
 * @param {object} [options.shapes] - Unit shapes (`defaultUnitShapes()`).
 * @returns {{ postCount: number, gates: object[], decks: object[], solids: object[] }}
 */
export function buildLogPalisade(builder, options) {
  const opts = { ...PALISADE_DEFAULTS, ...options },
    points = opts.points ?? [],
    groundAt = opts.groundAt ?? (() => 0),
    rng = mulberry32(opts.seed ?? 19),
    shapes = opts.shapes ?? defaultUnitShapes(),
    railCol = C(opts.railColor, 0.08, rng),
    snappedGates = points.length >= 2 ? snapPalisadeGates(points, opts.gates ?? []) : [],
    gateOut = [],
    decks = [],
    solids = [];

  let postCount = 0;

  for (let leg = 0; leg + 1 < points.length; leg++) {
    const [ax, az] = points[leg],
      [bx, bz] = points[leg + 1],
      len = Math.hypot(bx - ax, bz - az);
    if (len < 0.2) continue;
    const ux = (bx - ax) / len,
      uz = (bz - az) / len,
      nx = uz,
      nz = -ux,
      ang = Math.atan2(-uz, ux),
      legGates = snappedGates.filter(g => g.leg === leg).sort((p, q) => p.t - q.t);

    // Split the leg into solid runs clear of any gate openings
    const spans = [];
    let cursor = 0;
    for (const g of legGates) {
      const half = (g.width ?? opts.gateWidth) * 0.5 + (g.tunnel !== false ? opts.postRadius * 1.4 : 0.3),
        s0 = clamp(g.t - half, 0, len),
        s1 = clamp(g.t + half, 0, len);
      if (s0 > cursor + 0.35) spans.push([cursor, s0]);
      cursor = Math.max(cursor, s1);
    }
    if (len > cursor + 0.35) spans.push([cursor, len]);

    for (const [s0, s1] of spans) {
      const spanLen = s1 - s0,
        steps = Math.max(1, Math.round(spanLen / opts.postGap)),
        actualStep = spanLen / steps;
      for (let i = 0; i <= steps; i++) {
        const t = s0 + i * actualStep,
          px = ax + ux * t + (rng() - 0.5) * 0.03,
          pz = az + uz * t + (rng() - 0.5) * 0.03,
          py = groundAt(px, pz),
          r = opts.postRadius * (0.86 + rng() * 0.28),
          h = opts.height + (rng() - 0.5) * opts.heightSpread,
          col = C(opts.logColor, opts.jitter, rng),
          leanX = (rng() - 0.5) * 0.035,
          leanZ = (rng() - 0.5) * 0.035;
        builder.add(shapes.cyl6, col, TRS(px, py - opts.sink, pz, r * 2, h + opts.sink, r * 2, 0, leanX, leanZ));
        if (opts.pointed) {
          builder.add(
            shapes.cone16 ?? shapes.taper,
            dim(col, 1.06),
            TRS(px, py + h, pz, r * 2, 0.48 + rng() * 0.16, r * 2, 0, leanX, leanZ),
          );
        }
        postCount++;
      }

      // Horizontal cross-braces lashed to the inner face (-nx, -nz) of each continuous run
      const midT = (s0 + s1) * 0.5,
        mx = ax + ux * midT - nx * (opts.postRadius + 0.08),
        mz = az + uz * midT - nz * (opts.postRadius + 0.08),
        my = groundAt(mx, mz);
      for (const ry of opts.railHeights) {
        if (ry < opts.height - 0.5) {
          builder.box(mx, my + ry, mz, spanLen, 0.18, 0.16, railCol, ang);
        }
      }

      // Optional inner timber wall-walk gallery behind the palisade
      if (opts.walkway && spanLen > 2.2) {
        const walkY = my + opts.height - 1.45,
          wx = ax + ux * midT - nx * (opts.postRadius + 0.78),
          wz = az + uz * midT - nz * (opts.postRadius + 0.78);
        builder.box(wx, walkY, wz, spanLen, 0.16, 1.25, dim(railCol, 1.05), ang);
        const props = Math.max(2, Math.round(spanLen / 3.4));
        for (let p = 0; p < props; p++) {
          const pt = lerp(s0 + 0.6, s1 - 0.6, props === 1 ? 0.5 : p / (props - 1)),
            bx2 = ax + ux * pt - nx * (opts.postRadius + 1.2),
            bz2 = az + uz * pt - nz * (opts.postRadius + 1.2),
            by2 = groundAt(bx2, bz2);
          builder.add(shapes.cyl6, railCol, TRS(bx2, by2 - 0.4, bz2, 0.2, walkY - by2 + 0.45, 0.2));
        }
        decks.push({ surface: 'wood', x: wx, z: wz, hx: spanLen * 0.5, hz: 0.62, c: Math.cos(ang), s: Math.sin(ang), y: walkY + 0.16 });
      }

      solids.push({ x: ax + ux * midT, z: az + uz * midT, hx: spanLen * 0.5, hz: opts.postRadius * 1.4, ang });
    }
  }

  // Build gates (deep roofed log tunnels or tall open palisade portals)
  for (const g of snappedGates) {
    if (g.tunnel !== false) {
      const built = addGateTunnel(builder, g, groundAt, opts, rng, shapes);
      gateOut.push(built);
      decks.push(built.deck);
    } else {
      const gw = g.width ?? opts.gateWidth,
        gh = g.height ?? opts.gateHeight,
        gy = groundAt(g.x, g.z),
        wallAng = Math.atan2(-g.uz, g.ux),
        col = C(opts.logColor, 0.08, rng);
      for (const side of [-1, 1]) {
        const px = g.x + g.ux * (gw * 0.5 + 0.28) * side,
          pz = g.z + g.uz * (gw * 0.5 + 0.28) * side;
        builder.add(shapes.cyl6, col, TRS(px, groundAt(px, pz) - opts.sink, pz, 0.56, opts.height + 1.2 + opts.sink, 0.56));
      }
      builder.box(g.x, gy + gh, g.z, gw + 0.9, 0.36, 0.42, dim(col, 0.9), wallAng);
      gateOut.push({ x: g.x, z: g.z, y: gy, width: gw, length: 0.6, ang: wallAng });
    }
  }

  return { postCount, gates: gateOut, decks, solids };
}
