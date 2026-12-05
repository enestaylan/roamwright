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

  return { boards, tiles, wallRun, wainscot, posts, beamedCeiling, plainCeiling };
}
