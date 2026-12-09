/**
 * The shell of a room: floors of boards or tiles, walls with their openings cut in them, wainscots and posts against them,
 * and ceilings of beams or plaster. Each builds into a room started with `startRoom` (room-frame.js), in its frame, and notes
 * what bars the way and what blocks the room's baked light.
 * @module
 */

import { dim } from '../math/color.js';
import { createHash } from '../math/random.js';
import { C } from './primitives.js';
import { bar, occludeRoom, onWall, put, wallBox, wallFrame } from './room-frame.js';

/** Metres: an outer wall's thickness behind its face, unless a wall says otherwise. */
export const ROOM_WALL_THICKNESS = 0.6;
const SKIRT = { h: 0.18, d: 0.03 }, // the skirting board's height and how far it stands proud of the wall, metres
  GROUT = 0x6e665a, // the grey-brown of the mortar between a floor's tiles
  PLASTER = 0xcab79a, // a wall's limewash unless the wall names its own tone
  SLAB_STONE = 0x6a6b65, // weathered dry-laid stone slabs
  SLAB_STONE_LOW = 0x5c5d58,
  TRIM = 0x3e2c1c, // the dark oak of a skirting board and a dado rail
  BOARDS = 0x5e4630, // a floor's boards
  WAINSCOT = 0x4e3a28,
  POSTS = 0x3a2a1c,
  BEAMS = 0x3e2c1c,
  CEILING_BOARDS = 0x5a4330,
  CEILING_PLASTER = 0xd8ccb4;

/**
 * Makes the builders of a room's shell.
 * @param {object} [options]
 * @param {(i: number, j: number, salt: number) => number} [options.hash] - A hash in [0, 1) of two whole numbers and a salt, which
 * gives each board, tile, panel and beam its own tone (the world's seeded hash keeps its rooms as they were).
 * @returns {object} `boards`, `tiles`, `wallRun`, `wainscot`, `posts`, `beamedCeiling` and `plainCeiling`.
 */
export function createRoomSurfaces({ hash = createHash() } = {}) {
  /**
   * Floor boards over a rectangle, their tops at y: running along x (or along z, `across`), each a few lengths butted end to
   * end, a little uneven in tone and height, worn paler where feet go.
   * @param {object} R - The room.
   * @param {number} x0 - The rectangle's west edge, metres in the room's frame; x1, z0, z1 its other edges.
   * @param {number} [y] - The boards' tops, metres.
   * @param {number} [tone] - The boards' sRGB hex.
   * @param {{ width?: number, across?: boolean, seed?: number, worn?: (x: number, z: number) => number }} [o] - A board's width
   * (0.24 m), boards along z, the hash's salt, and how worn the floor is at a point (0 to 1).
   */
  function boards(R, x0, x1, z0, z1, y = 0, tone = BOARDS, o = {}) {
    const width = o.width ?? 0.24,
      [a0, a1, b0, b1] = o.across ? [z0, z1, x0, x1] : [x0, x1, z0, z1],
      wood = C(tone);
    for (let j = 0, b = b0; b < b1 - 0.01; j++, b += width) {
      const w = Math.min(width, b1 - b);
      let a = a0 + (j % 3) * -0.9;
      for (let i = 0; a < a1; i++) {
        const k = hash(i, j, o.seed ?? 4401),
          len = 1.6 + 1.4 * k,
          s = Math.max(a, a0),
          e = Math.min(a + len, a1);
        if (e - s > 0.05) {
          const mid = (s + e) / 2,
            [x, z] = o.across ? [b + w / 2, mid] : [mid, b + w / 2],
            wear = o.worn ? o.worn(x, z) : 0,
            col = dim(wood, (0.72 + 0.3 * k) * (1 + 0.28 * wear)),
            [sx, sz] = o.across ? [w - 0.008, e - s - 0.008] : [e - s - 0.008, w - 0.008];
          put(R.B.wood, R, x, y - 0.06, z, sx, 0.06 - 0.006 * k, sz, col);
        }
        a += len;
      }
    }
  }

  /**
   * Square tiles or flags over a rectangle, their tops at y, each its own tone, set in a bed of grout under their joints.
   * @param {object} R - The room.
   * @param {object} gb - The builder they go into (polished stone, plain stone, plaster).
   * @param {number} size - A tile's side, metres (fitted to the rectangle).
   * @param {(i: number, j: number) => number|null} pattern - A tile's sRGB hex by its column and row, or null to leave it out.
   * @param {{ joint?: number, grout?: number, seed?: number }} [o] - The joints' width (0.006 m; 0 for none), the grout's hex,
   * the hash's salt.
   */
  function tiles(R, gb, x0, x1, z0, z1, y, size, pattern, o = {}) {
    const nx = Math.max(1, Math.round((x1 - x0) / size)),
      nz = Math.max(1, Math.round((z1 - z0) / size)),
      sx = (x1 - x0) / nx,
      sz = (z1 - z0) / nz,
      joint = o.joint ?? 0.006,
      grout = C(o.grout ?? GROUT);
    // the bed of grout the tiles are set in, under their joints (without it a joint seen along its length showed the void below
    // as a white line): a strip under each run of laid tiles down a column, so that a hole left in the tiling stays open
    const bed = (i, j0, j1) => {
      if (joint > 0 && j1 > j0) put(gb, R, x0 + (i + 0.5) * sx, y - 0.06, z0 + ((j0 + j1) / 2) * sz, sx, 0.05, (j1 - j0) * sz, grout);
    };
    for (let i = 0; i < nx; i++) {
      let run = 0;
      for (let j = 0; j < nz; j++) {
        const hex = pattern(i, j);
        if (hex === null) {
          bed(i, run, j);
          run = j + 1;
          continue;
        }
        const k = hash(i, j, o.seed ?? 5101);
        put(
          gb,
          R,
          x0 + (i + 0.5) * sx,
          y - 0.05,
          z0 + (j + 0.5) * sz,
          sx - joint,
          0.05 - 0.003 * k,
          sz - joint,
          dim(C(hex), 0.9 + 0.18 * k),
        );
      }
      bed(i, run, nz);
    }
  }

  /**
   * A wall from a to b (`[x, z]` in the room's frame, along its inner face, the room on its right), h high, faced in plaster or
   * stone on a body `thick` deep, with its openings. Below `dado` it is the darker `low` tone; a skirting board runs along its
   * foot and, with `cornice`, a moulding along its head; both are broken at doorways. A window (an opening with a sill) is an
   * opening of the room's baked light. What cannot be walked through is the wall less its doorways.
   * @param {object} R - The room.
   * @param {number} h - Its height over its foot, metres.
   * @param {Array<{ at: number, w: number, h: number, sill: number, fill?: Function }>} [holes] - Its openings: the middle along
   * the wall, the width, the height, the foot (0 for a door), and what fills it (`fill(R, W, hole, thickness)`, such as
   * `glazed` or `doorLeaf`).
   * @param {object} [o] - `tone`, `low`, `trim` (sRGB hex), `dado`, `rail` (a rail along the dado), `cornice`, `skirt` (false for
   * none), `gb` (the builder: plaster unless given), `thick` (metres), `base` (its foot's height) and `solid` (false for a wall
   * over something walked under, such as a stair).
   * @returns {object} The wall's frame (`wallFrame`).
   */
  function wallRun(R, a, b, h, holes = [], o = {}) {
    const W = wallFrame(a, b, o.base),
      gb = o.gb ?? R.B.plaster,
      t = o.thick ?? ROOM_WALL_THICKNESS,
      tone = C(o.tone ?? PLASTER),
      low = o.low ? C(o.low) : tone,
      dado = o.dado ?? 0,
      baseY = W.y || 0,
      cuts = holes.map(q => [q.at - q.w / 2, q.at + q.w / 2]).sort((p, q) => p[0] - q[0]);
    R.wallSpans.push({ a, b, y0: baseY, y1: baseY + h });
    if (baseY + h > R.maxTopY) R.maxTopY = baseY + h;

    const piece = (s0, s1, y0, y1) => {
      if (s1 - s0 < 0.01 || y1 - y0 < 0.01) return;
      const mid = (s0 + s1) / 2;
      if (dado > y0 && dado < y1) {
        wallBox(gb, R, W, mid, -t / 2, y0, s1 - s0, dado - y0, t, low);
        wallBox(gb, R, W, mid, -t / 2, dado, s1 - s0, y1 - dado, t, tone);
      } else wallBox(gb, R, W, mid, -t / 2, y0, s1 - s0, y1 - y0, t, y1 <= dado ? low : tone);
      // an inset core blocks light across a partition while leaving both its faces clear of shading themselves
      const [cx, cz] = onWall(W, mid, -t / 2);
      occludeRoom(R, cx, baseY + y0, cz, s1 - s0, y1 - y0, t * 0.56, W.ry);
    };
    let s = 0;
    for (const [c0, c1] of cuts) {
      piece(s, c0, 0, h);
      s = c1;
    }
    piece(s, W.len, 0, h);
    for (const q of holes) {
      piece(q.at - q.w / 2, q.at + q.w / 2, 0, q.sill); // under a window
      piece(q.at - q.w / 2, q.at + q.w / 2, q.sill + q.h, h); // over the opening
      if (q.sill > 0.05) {
        const [wx, wz] = onWall(W, q.at, 0);
        R.windows.push({
          x: R.O.x + wx,
          y: baseY + q.sill + q.h * 0.5,
          z: R.O.z + wz,
          w: q.w,
          h: q.h,
          nx: W.nx,
          ny: 0,
          nz: W.nz,
          weight: 1,
        });
      }
      q.fill?.(R, W, q, t);
    }
    // the skirting board and the cornice, broken at doorways
    const doors = holes.filter(q => q.sill < 0.05).map(q => [q.at - q.w / 2, q.at + q.w / 2]);
    let from = 0;
    const trimTo = to => {
      if (to - from > 0.05) {
        if (o.skirt !== false)
          wallBox(R.B.wood, R, W, (from + to) / 2, SKIRT.d / 2, 0, to - from, SKIRT.h, SKIRT.d, dim(C(o.trim ?? TRIM), 0.9));
      }
    };
    for (const [d0, d1] of doors.sort((p, q) => p[0] - q[0])) {
      trimTo(d0);
      from = d1;
    }
    trimTo(W.len);
    if (o.cornice) {
      wallBox(gb, R, W, W.len / 2, 0.05, h - 0.12, W.len, 0.12, 0.1, dim(tone, 1.04));
      wallBox(gb, R, W, W.len / 2, 0.025, h - 0.22, W.len, 0.1, 0.05, dim(tone, 0.98));
    }
    if (o.rail && dado) wallBox(R.B.wood, R, W, W.len / 2, 0.02, dado - 0.03, W.len, 0.06, 0.04, C(o.trim ?? TRIM));
    // what cannot be walked through: the wall, less its doorways
    const edges = o.solid === false ? [] : [0, ...doors.flat(), W.len];
    for (let i = 0; i < edges.length; i += 2) {
      const m = (edges[i] + edges[i + 1]) / 2,
        [x, z] = onWall(W, m, -t / 2);
      if (edges[i + 1] - edges[i] > 0.05) bar(R, x, z, (edges[i + 1] - edges[i]) / 2, t / 2, W.ry);
    }
    return W;
  }

  /**
   * Boards up a wall's foot to height h: a wainscot of upright boards with a capping rail, from s0 to s1 metres along the wall
   * (`wallFrame`), broken by the openings in `holes` that reach below h; `tone` its sRGB hex.
   */
  function wainscot(R, W, s0, s1, h, holes = [], tone = WAINSCOT) {
    const wood = C(tone),
      width = 0.15;
    for (let i = 0, s = s0; s < s1 - 0.02; i++, s += width) {
      const e = Math.min(s + width, s1),
        mid = (s + e) / 2,
        cut = holes.find(q => q.sill < h && mid > q.at - q.w / 2 - 0.02 && mid < q.at + q.w / 2 + 0.02);
      if (cut) {
        if (cut.sill > 0.1)
          wallBox(R.B.wood, R, W, mid, 0.012, 0, e - s - 0.006, cut.sill - 0.06, 0.022, dim(wood, 0.85 + 0.25 * hash(i, 9, 6601)));
        continue;
      }
      wallBox(R.B.wood, R, W, mid, 0.012, 0, e - s - 0.006, h, 0.022, dim(wood, 0.85 + 0.25 * hash(i, 9, 6601)));
    }
    let from = s0;
    for (const q of [...holes.filter(q => q.sill < h)].sort((p, q) => p.at - q.at)) {
      if (q.at - q.w / 2 > from)
        wallBox(R.B.wood, R, W, (from + q.at - q.w / 2) / 2, 0.03, h, q.at - q.w / 2 - from, 0.05, 0.06, dim(wood, 1.15));
      from = Math.max(from, q.at + q.w / 2);
    }
    if (s1 > from) wallBox(R.B.wood, R, W, (from + s1) / 2, 0.03, h, s1 - from, 0.05, 0.06, dim(wood, 1.15));
  }

  /** Timber posts against a wall (`wallFrame`) at the places `at` along it, from the floor to h, carrying a wall plate along its head. */
  function posts(R, W, at, h, tone = POSTS) {
    const oak = C(tone);
    for (let i = 0; i < at.length; i++) wallBox(R.B.wood, R, W, at[i], 0.07, 0, 0.22, h, 0.14, dim(oak, 0.85 + 0.2 * hash(i, 4, 6602)));
    wallBox(R.B.wood, R, W, W.len / 2, 0.08, h - 0.22, W.len, 0.22, 0.16, dim(oak, 0.8));
  }

  /**
   * Beams across a rectangle with boards laid over them, the ceiling's underside at h: running along z (or along x, `alongX`)
   * every `every` metres (1.1), `depth` deep (0.24 m), in `tone` with `boards` over them (sRGB hex). Each beam blocks light.
   */
  function beamedCeiling(R, x0, x1, z0, z1, h, o = {}) {
    const depth = o.depth ?? 0.24,
      every = o.every ?? 1.1,
      oak = C(o.tone ?? BEAMS),
      alongX = !!o.alongX,
      [a0, a1, b0, b1] = alongX ? [z0, z1, x0, x1] : [x0, x1, z0, z1],
      n = Math.max(1, Math.round((a1 - a0) / every));
    if (h > R.maxTopY) R.maxTopY = h;
    for (let i = 0; i <= n; i++) {
      const a = a0 + 0.12 + (i / n) * (a1 - a0 - 0.24),
        k = hash(i, 3, 6501),
        [x, z, sx, sz] = alongX ? [(b0 + b1) / 2, a, b1 - b0, 0.2] : [a, (b0 + b1) / 2, 0.2, b1 - b0];
      put(R.B.wood, R, x, h - depth, z, sx, depth, sz, dim(oak, 0.75 + 0.2 * k));
      if (depth > 0.08) occludeRoom(R, x, h - depth + 0.01, z, sx * 0.96, depth - 0.02, sz * 0.9);
    }
    put(R.B.wood, R, (x0 + x1) / 2, h, (z0 + z1) / 2, x1 - x0 + 0.2, 0.05, z1 - z0 + 0.2, dim(C(o.boards ?? CEILING_BOARDS), 0.6));
  }

  /** A plastered ceiling over a rectangle at height h, `tone` its sRGB hex. */
  function plainCeiling(R, x0, x1, z0, z1, h, tone = CEILING_PLASTER) {
    const col = C(tone);
    if (h > R.maxTopY) R.maxTopY = h;
    put(R.B.plaster, R, (x0 + x1) / 2, h, (z0 + z1) / 2, x1 - x0 + 0.4, 0.08, z1 - z0 + 0.4, dim(col, 0.92));
  }

  /**
   * Dry-laid irregular stone slab facing on a wall (`wallFrame`), from `s0` to `s1` along it and `y0` to `y1` high: thin
   * slabs set proud of the wall plane with subtle tilt and uneven course heights, leaving wall `holes` clear.
   *
   * @param {object} R - The room.
   * @param {object} W - The wall frame (`wallFrame`).
   * @param {number} s0 - Start offset along the wall, metres.
   * @param {number} s1 - End offset along the wall, metres.
   * @param {number} y0 - Bottom height, metres.
   * @param {number} y1 - Top height, metres.
   * @param {Array<{ at: number, w: number, h: number, sill: number }>} [holes] - Wall openings to leave clear.
   * @param {object} [o] - `{ tone, seed, gb, rowMin, rowSpan, rowTail, slabMin, slabSpan, slabTail, gapMin, gapSpan, depth, joint, tilt, darkAt, darkShade, shadeMin, shadeSpan, salts }`.
   */
  function slabFacing(R, W, s0, s1, y0, y1, holes = [], o = {}) {
    const stone = Array.isArray(o.tone) ? o.tone : C(o.tone ?? SLAB_STONE),
      gb = o.gb ?? R.B.stone,
      seed = o.seed ?? 1,
      rowMin = o.rowMin ?? 0.34,
      rowSpan = o.rowSpan ?? 0.5,
      rowTail = o.rowTail ?? 0.26,
      slabMin = o.slabMin ?? 0.42,
      slabSpan = o.slabSpan ?? 0.85,
      slabTail = o.slabTail ?? 0.3,
      gapMin = o.gapMin ?? 0.012,
      gapSpan = o.gapSpan ?? 0.03,
      deep = o.depth ?? 0.05,
      joint = o.joint ?? 0.014,
      tilt = o.tilt ?? 0.07,
      darkAt = o.darkAt ?? 0.93,
      darkShade = o.darkShade ?? 0.7,
      shadeMin = o.shadeMin ?? 0.84,
      shadeSpan = o.shadeSpan ?? 0.22,
      salts = o.salts ?? [9651, 9652, 9653, 9654, 9655];
    let y = y0;
    for (let row = 0; y < y1 - 0.04; row++) {
      let h = rowMin + rowSpan * hash(row, seed, salts[0]);
      if (y1 - y - h < rowTail) h = y1 - y;
      const top = y + h,
        cuts = holes
          .filter(q => q.sill < top && q.sill + q.h > y)
          .map(q => [q.at - q.w / 2 - 0.03, q.at + q.w / 2 + 0.03])
          .sort((p, q) => p[0] - q[0]),
        spans = [];
      let from = s0;
      for (const [c0, c1] of cuts) {
        if (c0 > from) spans.push([from, Math.min(c0, s1)]);
        from = Math.max(from, c1);
      }
      if (from < s1) spans.push([from, s1]);
      for (const [a, b] of spans) {
        let s = a;
        for (let k = 0; s < b - 0.04; k++) {
          let w = slabMin + slabSpan * hash(k + row * 37, seed, salts[1]);
          if (b - s - w < slabTail) w = b - s;
          const r = hash(k, row + seed * 3, salts[2]),
            gap = gapMin + gapSpan * hash(row, k + seed, salts[3]),
            tone = r > darkAt ? dim(stone, darkShade) : dim(stone, shadeMin + shadeSpan * hash(k + 5, row, salts[4]));
          wallBox(gb, R, W, s + w / 2, gap + deep / 2, y, w - joint, h - joint, deep, tone, (r - 0.5) * tilt);
          s += w;
        }
      }
      y = top;
    }
  }

  /**
   * A dry-stone slab wall from `a` to `b`, `h` high: stone body (`wallRun`), irregular slab facing up to `faceTop`, and a dark
   * plinth broken at doorways. Returns the wall's frame (`wallFrame`).
   *
   * @param {object} R - The room.
   * @param {number[]} a - Start `[x, z]`.
   * @param {number[]} b - End `[x, z]`.
   * @param {number} h - Wall height, metres.
   * @param {Array<object>} [holes] - Openings as `wallRun` takes them.
   * @param {object} [o] - `{ tone, low, dado, faceFrom, faceTop, plinthHeight, plinthShade, seed, gb }`.
   * @returns {object} The wall's frame (`wallFrame`).
   */
  function slabWall(R, a, b, h, holes = [], o = {}) {
    const toneHex = o.tone ?? SLAB_STONE,
      lowHex = o.low ?? SLAB_STONE_LOW,
      gb = o.gb ?? R.B.stone,
      plinthH = o.plinthHeight ?? 0.32,
      faceFrom = o.faceFrom ?? plinthH,
      faceTop = o.faceTop ?? h,
      W = wallRun(R, a, b, h, holes, { tone: toneHex, low: lowHex, dado: o.dado ?? 1.2, skirt: false, gb }),
      plinth = dim(C(toneHex), o.plinthShade ?? 0.72);
    slabFacing(R, W, 0, W.len, faceFrom, faceTop, holes, { ...o, tone: toneHex, gb });
    if (plinthH > 0) {
      let from = 0;
      for (const q of [...holes.filter(q => q.sill < 0.05), { at: W.len + 1, w: 0 }].sort((p, r) => p.at - r.at)) {
        const to = Math.min(W.len, q.at - q.w / 2);
        if (to - from > 0.1) wallBox(gb, R, W, (from + to) / 2, 0.06, 0, to - from, plinthH, 0.12, plinth);
        from = q.at + q.w / 2;
      }
    }
    return W;
  }

  /**
   * A projecting stone wall ledge from `s0` to `s1` at height `y`, with an angled upper lip and chamfered underside.
   *
   * @param {object} R - The room.
   * @param {object} W - The wall frame (`wallFrame`).
   * @param {number} s0 - Start offset along wall, metres.
   * @param {number} s1 - End offset along wall, metres.
   * @param {number} y - Ledge height, metres.
   * @param {number|number[]} [tone=0x6a6b65] - Stone colour (sRGB hex or linear RGB).
   * @param {object} [o] - `{ gb }`.
   */
  function wallLedge(R, W, s0, s1, y, tone = SLAB_STONE, o = {}) {
    const col = Array.isArray(tone) ? tone : C(tone),
      gb = o.gb ?? R.B.stone;
    wallBox(gb, R, W, (s0 + s1) / 2, 0.16, y, s1 - s0, 0.13, 0.3, dim(col, 1.04), -0.12);
    wallBox(gb, R, W, (s0 + s1) / 2, 0.08, y - 0.2, s1 - s0 - 0.06, 0.22, 0.18, dim(col, 0.78), 0.35);
  }

  /**
   * A rectangular panel of decorative wall tiles from `x0` to `x1` at depth `z`, foot at `y0` and `h` high, coloured by
   * `pattern(i, j, nx, ny)` with subtle per-tile shade variation.
   *
   * @param {object} R - The room.
   * @param {object} gb - Surface builder (e.g. `R.B.polished`).
   * @param {number} x0 - West edge, metres.
   * @param {number} x1 - East edge, metres.
   * @param {number} z - Wall face Z, metres.
   * @param {number} y0 - Bottom height, metres.
   * @param {number} h - Panel height, metres.
   * @param {number} size - Tile size, metres.
   * @param {(i: number, j: number, nx: number, ny: number) => number|null} pattern - sRGB hex per tile (or null to skip).
   * @param {object} [o] - `{ joint, depth, seed, shadeMin, shadeSpan }`.
   */
  function wallTiles(R, gb, x0, x1, z, y0, h, size, pattern, o = {}) {
    const nx = Math.round((x1 - x0) / size),
      ny = Math.round(h / size),
      joint = o.joint ?? 0.008,
      depth = o.depth ?? 0.03,
      seed = o.seed ?? 8801,
      shadeMin = o.shadeMin ?? 0.88,
      shadeSpan = o.shadeSpan ?? 0.2;
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < ny; j++) {
        const hex = pattern(i, j, nx, ny);
        if (hex === null) continue;
        const k = hash(i, j, seed);
        put(gb, R, x0 + (i + 0.5) * size, y0 + j * size, z, size - joint, size - joint, depth, dim(C(hex), shadeMin + shadeSpan * k));
      }
  }

  return { boards, tiles, wallRun, wainscot, posts, beamedCeiling, plainCeiling, slabFacing, slabWall, wallLedge, wallTiles };
}
