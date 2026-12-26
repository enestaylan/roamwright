/**
 * The shell of a room: floors of boards or tiles, walls with their openings cut in them, wainscots and posts against them,
 * and ceilings of beams or plaster. Each builds into a room started with `startRoom` (room-frame.js), in its frame, and notes
 * what bars the way and what blocks the room's baked light.
 *
 * @level part
 * @module
 */

import { dim } from '../../math/numbers/color.js';
import { createHash } from '../../math/numbers/random.js';
import { C } from '../builder/primitives.js';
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
 * @returns {object} `boards`, `tiles`, `wallRun`, `wainscot`, `posts`, `beamedCeiling`, `plainCeiling` and `cofferedCeiling`.
 */
export function createRoomSurfaces({ hash = createHash() } = {}) {
  /**
   * Floor boards over a rectangle, their tops at y: running along x (or along z, `across`), each a few lengths butted end to
   * end, a little uneven in tone and height, worn paler where feet go.
   * @param {object} room - The room.
   * @param {number} x0 - The rectangle's west edge, metres in the room's frame; x1, z0, z1 its other edges.
   * @param {number} [y] - The boards' tops, metres.
   * @param {number} [tone] - The boards' sRGB hex.
   * @param {{ width?: number, across?: boolean, seed?: number, worn?: (x: number, z: number) => number, bed?: boolean }} [options] - A
   * board's width (0.24 m), boards along z, the hash's salt, how worn the floor is at a point (0 to 1), and a dark bed under the
   * boards: without it a joint seen along its length shows the void below as a white line.
   */
  function boards(room, x0, x1, z0, z1, y = 0, tone = BOARDS, options = {}) {
    const width = options.width ?? 0.24,
      [fromAlong, toAlong, fromAcross, toAcross] = options.across ? [z0, z1, x0, x1] : [x0, x1, z0, z1],
      wood = C(tone);
    if (options.bed) put(room.B.wood, room, (x0 + x1) / 2, y - 0.065, (z0 + z1) / 2, x1 - x0, 0.04, z1 - z0, dim(wood, 0.3));
    for (let j = 0, aside = fromAcross; aside < toAcross - 0.01; j++, aside += width) {
      const boardWidth = Math.min(width, toAcross - aside);
      let a = fromAlong + (j % 3) * -0.9;
      for (let i = 0; a < toAlong; i++) {
        const k = hash(i, j, options.seed ?? 4401),
          len = 1.6 + 1.4 * k,
          s = Math.max(a, fromAlong),
          e = Math.min(a + len, toAlong);
        if (e - s > 0.05) {
          const mid = (s + e) / 2,
            [x, z] = options.across ? [aside + boardWidth / 2, mid] : [mid, aside + boardWidth / 2],
            wear = options.worn ? options.worn(x, z) : 0,
            col = dim(wood, (0.72 + 0.3 * k) * (1 + 0.28 * wear)),
            [sx, sz] = options.across ? [boardWidth - 0.008, e - s - 0.008] : [e - s - 0.008, boardWidth - 0.008];
          put(room.B.wood, room, x, y - 0.06, z, sx, 0.06 - 0.006 * k, sz, col);
        }
        a += len;
      }
    }
  }

  /**
   * Square tiles or flags over a rectangle, their tops at y, each its own tone, set in a bed of grout under their joints.
   * @param {object} room - The room.
   * @param {object} builder - The builder they go into (polished stone, plain stone, plaster).
   * @param {number} size - A tile's side, metres (fitted to the rectangle).
   * @param {(i: number, j: number) => number|null} pattern - A tile's sRGB hex by its column and row, or null to leave it out.
   * @param {{ joint?: number, grout?: number, seed?: number }} [options] - The joints' width (0.006 m; 0 for none), the grout's hex,
   * the hash's salt.
   */
  function tiles(room, builder, x0, x1, z0, z1, y, size, pattern, options = {}) {
    const nx = Math.max(1, Math.round((x1 - x0) / size)),
      nz = Math.max(1, Math.round((z1 - z0) / size)),
      sx = (x1 - x0) / nx,
      sz = (z1 - z0) / nz,
      joint = options.joint ?? 0.006,
      grout = C(options.grout ?? GROUT);
    // the bed of grout the tiles are set in, under their joints (without it a joint seen along its length showed the void below
    // as a white line): a strip under each run of laid tiles down a column, so that a hole left in the tiling stays open
    const bed = (i, j0, j1) => {
      if (joint > 0 && j1 > j0)
        put(builder, room, x0 + (i + 0.5) * sx, y - 0.06, z0 + ((j0 + j1) / 2) * sz, sx, 0.05, (j1 - j0) * sz, grout);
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
        const k = hash(i, j, options.seed ?? 5101);
        put(
          builder,
          room,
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
   * A wall from a to b (`[x, z]` in the room's frame, along its inner face, the room on its right), `height` high, faced in plaster or
   * stone on a body `thick` deep, with its openings. Below `dado` it is the darker `low` tone; a skirting board runs along its
   * foot and, with `cornice`, a moulding along its head; both are broken at doorways. A window (an opening with a sill) is an
   * opening of the room's baked light. What cannot be walked through is the wall less its doorways.
   * @param {object} room - The room.
   * @param {number} height - Its height over its foot, metres.
   * @param {Array<{ at: number, w: number, h: number, sill: number, fill?: Function }>} [holes] - Its openings: the middle along
   * the wall, the width, the height, the foot (0 for a door), and what fills it (`fill(room, wall, hole, thickness)`, such as
   * `glazed` or `doorLeaf`). With `options.stacked`, openings above one another share a centre and width.
   * @param {object} [options] - `tone`, `low`, `trim` (sRGB hex), `dado`, `rail` (a rail along the dado), `cornice`, `skirt` (false for
   * none), `gb` (the builder: plaster unless given), `thick` (metres), `base` (its foot's height) and `solid` (false for a wall
   * over something walked under, such as a stair).
   * @returns {object} The wall's frame (`wallFrame`).
   */
  function wallRun(room, a, b, height, holes = [], options = {}) {
    const wall = wallFrame(a, b, options.base),
      builder = options.gb ?? room.B.plaster,
      t = options.thick ?? ROOM_WALL_THICKNESS,
      tone = C(options.tone ?? PLASTER),
      low = options.low ? C(options.low) : tone,
      dado = options.dado ?? 0,
      baseY = wall.y || 0,
      cuts = holes.map(q => [q.at - q.w / 2, q.at + q.w / 2]).sort((p, q) => p[0] - q[0]);
    room.wallSpans.push({ a, b, y0: baseY, y1: baseY + height });
    if (baseY + height > room.maxTopY) room.maxTopY = baseY + height;

    const piece = (s0, s1, y0, y1) => {
      if (s1 - s0 < 0.01 || y1 - y0 < 0.01) return;
      const mid = (s0 + s1) / 2;
      if (dado > y0 && dado < y1) {
        wallBox(builder, room, wall, mid, -t / 2, y0, s1 - s0, dado - y0, t, low);
        wallBox(builder, room, wall, mid, -t / 2, dado, s1 - s0, y1 - dado, t, tone);
      } else wallBox(builder, room, wall, mid, -t / 2, y0, s1 - s0, y1 - y0, t, y1 <= dado ? low : tone);
      // an inset core blocks light across a partition while leaving both its faces clear of shading themselves
      const [cx, cz] = onWall(wall, mid, -t / 2);
      occludeRoom(room, cx, baseY + y0, cz, s1 - s0, y1 - y0, t * 0.56, wall.ry);
    };
    let s = 0;
    for (const [c0, c1] of cuts) {
      piece(s, c0, 0, height);
      s = c1;
    }
    piece(s, wall.len, 0, height);
    for (const hole of holes) {
      // In a stack of windows the masonry below each sill starts at the head of the opening below it.
      let foot = 0,
        highest = true;
      if (options.stacked)
        for (const other of holes) {
          if (other.at !== hole.at || other.w !== hole.w || other === hole) continue;
          if (other.sill < hole.sill) foot = Math.max(foot, other.sill + other.h);
          else highest = false;
        }
      piece(hole.at - hole.w / 2, hole.at + hole.w / 2, foot, hole.sill);
      if (highest) piece(hole.at - hole.w / 2, hole.at + hole.w / 2, hole.sill + hole.h, height);
      if (hole.sill > 0.05) {
        const [wx, wz] = onWall(wall, hole.at, 0);
        room.windows.push({
          x: room.O.x + wx,
          y: baseY + hole.sill + hole.h * 0.5,
          z: room.O.z + wz,
          w: hole.w,
          h: hole.h,
          nx: wall.nx,
          ny: 0,
          nz: wall.nz,
          weight: 1,
        });
      }
      hole.fill?.(room, wall, hole, t);
    }
    // the skirting board and the cornice, broken at doorways
    const doors = holes.filter(q => q.sill < 0.05).map(q => [q.at - q.w / 2, q.at + q.w / 2]);
    let from = 0;
    const trimTo = to => {
      if (to - from > 0.05) {
        if (options.skirt !== false)
          wallBox(room.B.wood, room, wall, (from + to) / 2, SKIRT.d / 2, 0, to - from, SKIRT.h, SKIRT.d, dim(C(options.trim ?? TRIM), 0.9));
      }
    };
    for (const [d0, d1] of doors.sort((p, q) => p[0] - q[0])) {
      trimTo(d0);
      from = d1;
    }
    trimTo(wall.len);
    if (options.cornice) {
      wallBox(builder, room, wall, wall.len / 2, 0.05, height - 0.12, wall.len, 0.12, 0.1, dim(tone, 1.04));
      wallBox(builder, room, wall, wall.len / 2, 0.025, height - 0.22, wall.len, 0.1, 0.05, dim(tone, 0.98));
    }
    if (options.rail && dado)
      wallBox(room.B.wood, room, wall, wall.len / 2, 0.02, dado - 0.03, wall.len, 0.06, 0.04, C(options.trim ?? TRIM));
    // what cannot be walked through: the wall, less its doorways
    const edges = options.solid === false ? [] : [0, ...doors.flat(), wall.len];
    for (let i = 0; i < edges.length; i += 2) {
      const m = (edges[i] + edges[i + 1]) / 2,
        [x, z] = onWall(wall, m, -t / 2);
      if (edges[i + 1] - edges[i] > 0.05) bar(room, x, z, (edges[i + 1] - edges[i]) / 2, t / 2, wall.ry);
    }
    return wall;
  }

  /**
   * Boards up a wall's foot to `height`: a wainscot of upright boards with a capping rail, from `start` to `end` metres along the wall
   * (`wallFrame`), broken by the openings in `holes` that reach below `height`; `tone` its sRGB hex.
   */
  function wainscot(room, wall, start, end, height, holes = [], tone = WAINSCOT) {
    const wood = C(tone),
      width = 0.15;
    for (let i = 0, s = start; s < end - 0.02; i++, s += width) {
      const e = Math.min(s + width, end),
        mid = (s + e) / 2,
        cut = holes.find(q => q.sill < height && mid > q.at - q.w / 2 - 0.02 && mid < q.at + q.w / 2 + 0.02);
      if (cut) {
        if (cut.sill > 0.1)
          wallBox(room.B.wood, room, wall, mid, 0.012, 0, e - s - 0.006, cut.sill - 0.06, 0.022, dim(wood, 0.85 + 0.25 * hash(i, 9, 6601)));
        continue;
      }
      wallBox(room.B.wood, room, wall, mid, 0.012, 0, e - s - 0.006, height, 0.022, dim(wood, 0.85 + 0.25 * hash(i, 9, 6601)));
    }
    let from = start;
    for (const q of [...holes.filter(q => q.sill < height)].sort((p, q) => p.at - q.at)) {
      if (q.at - q.w / 2 > from)
        wallBox(room.B.wood, room, wall, (from + q.at - q.w / 2) / 2, 0.03, height, q.at - q.w / 2 - from, 0.05, 0.06, dim(wood, 1.15));
      from = Math.max(from, q.at + q.w / 2);
    }
    if (end > from) wallBox(room.B.wood, room, wall, (from + end) / 2, 0.03, height, end - from, 0.05, 0.06, dim(wood, 1.15));
  }

  /** Timber posts against a wall (`wallFrame`) at the places `at` along it, from the floor to h, carrying a wall plate along its head. */
  function posts(R, W, at, h, tone = POSTS) {
    const oak = C(tone);
    for (let i = 0; i < at.length; i++) wallBox(R.B.wood, R, W, at[i], 0.07, 0, 0.22, h, 0.14, dim(oak, 0.85 + 0.2 * hash(i, 4, 6602)));
    wallBox(R.B.wood, R, W, W.len / 2, 0.08, h - 0.22, W.len, 0.22, 0.16, dim(oak, 0.8));
  }

  /**
   * Beams across a rectangle with boards laid over them, the ceiling's underside at `height`: running along z (or along x, `alongX`)
   * every `every` metres (1.1), `depth` deep (0.24 m), in `tone` with `boards` over them (sRGB hex). Each beam blocks light.
   */
  function beamedCeiling(room, x0, x1, z0, z1, height, options = {}) {
    const depth = options.depth ?? 0.24,
      every = options.every ?? 1.1,
      oak = C(options.tone ?? BEAMS),
      alongX = !!options.alongX,
      [a0, a1, b0, b1] = alongX ? [z0, z1, x0, x1] : [x0, x1, z0, z1],
      n = Math.max(1, Math.round((a1 - a0) / every));
    if (height > room.maxTopY) room.maxTopY = height;
    for (let i = 0; i <= n; i++) {
      const a = a0 + 0.12 + (i / n) * (a1 - a0 - 0.24),
        k = hash(i, 3, 6501),
        [x, z, sx, sz] = alongX ? [(b0 + b1) / 2, a, b1 - b0, 0.2] : [a, (b0 + b1) / 2, 0.2, b1 - b0];
      put(room.B.wood, room, x, height - depth, z, sx, depth, sz, dim(oak, 0.75 + 0.2 * k));
      if (depth > 0.08) occludeRoom(room, x, height - depth + 0.01, z, sx * 0.96, depth - 0.02, sz * 0.9);
    }
    put(
      room.B.wood,
      room,
      (x0 + x1) / 2,
      height,
      (z0 + z1) / 2,
      x1 - x0 + 0.2,
      0.05,
      z1 - z0 + 0.2,
      dim(C(options.boards ?? CEILING_BOARDS), 0.6),
    );
  }

  /** A plastered ceiling over a rectangle at height h, `tone` its sRGB hex. */
  function plainCeiling(R, x0, x1, z0, z1, h, tone = CEILING_PLASTER) {
    const col = C(tone);
    if (h > R.maxTopY) R.maxTopY = h;
    put(R.B.plaster, R, (x0 + x1) / 2, h, (z0 + z1) / 2, x1 - x0 + 0.4, 0.08, z1 - z0 + 0.4, dim(col, 0.92));
  }

  /**
   * A plastered ceiling in shallow coffers over a rectangle, its field at `height`: ribs from side to side both ways.
   *
   * @param {object} room The room.
   * @param {number} x0 The rectangle's west edge, metres in the room's frame; x1, z0, z1 its other edges.
   * @param {number} height Its underside between the ribs.
   * @param {object} [options]
   * @param {number} [options.tone=0xd8ccb4] The field's sRGB hex.
   * @param {number} [options.rib=0xcfc4ac] The ribs'.
   * @param {number[]} [options.every=[2, 2.5]] Metres from rib to rib, along x and along z.
   * @param {number} [options.wide=0.18] How broad a rib is; `deep`, 0.16, how far it hangs.
   */
  function cofferedCeiling(
    room,
    x0,
    x1,
    z0,
    z1,
    height,
    { tone = CEILING_PLASTER, rib = 0xcfc4ac, every: [alongX, alongZ] = [2, 2.5], wide = 0.18, deep = 0.16 } = {},
  ) {
    const color = C(rib);
    plainCeiling(room, x0, x1, z0, z1, height, tone);
    for (let x = x0 + alongX; x < x1 - 0.5; x += alongX)
      put(room.B.plaster, room, x, height - deep, (z0 + z1) / 2, wide, deep, z1 - z0, color);
    for (let z = z0 + alongZ; z < z1 - 0.5; z += alongZ)
      put(room.B.plaster, room, (x0 + x1) / 2, height - deep, z, x1 - x0, deep, wide, color);
  }

  /**
   * Dry-laid irregular stone slab facing on a wall (`wallFrame`), from `start` to `end` along it and `y0` to `y1` high: thin
   * slabs set proud of the wall plane with subtle tilt and uneven course heights, leaving wall `holes` clear.
   *
   * @param {object} room - The room.
   * @param {object} wall - The wall frame (`wallFrame`).
   * @param {number} start - Start offset along the wall, metres.
   * @param {number} end - End offset along the wall, metres.
   * @param {number} y0 - Bottom height, metres.
   * @param {number} y1 - Top height, metres.
   * @param {Array<{ at: number, w: number, h: number, sill: number }>} [holes] - Wall openings to leave clear.
   * @param {object} [options] - `{ tone, seed, gb, rowMin, rowSpan, rowTail, slabMin, slabSpan, slabTail, gapMin, gapSpan, depth, joint, tilt, darkAt, darkShade, shadeMin, shadeSpan, salts }`.
   */
  function slabFacing(room, wall, start, end, y0, y1, holes = [], options = {}) {
    const stone = Array.isArray(options.tone) ? options.tone : C(options.tone ?? SLAB_STONE),
      builder = options.gb ?? room.B.stone,
      seed = options.seed ?? 1,
      rowMin = options.rowMin ?? 0.34,
      rowSpan = options.rowSpan ?? 0.5,
      rowTail = options.rowTail ?? 0.26,
      slabMin = options.slabMin ?? 0.42,
      slabSpan = options.slabSpan ?? 0.85,
      slabTail = options.slabTail ?? 0.3,
      gapMin = options.gapMin ?? 0.012,
      gapSpan = options.gapSpan ?? 0.03,
      deep = options.depth ?? 0.05,
      joint = options.joint ?? 0.014,
      tilt = options.tilt ?? 0.07,
      darkAt = options.darkAt ?? 0.93,
      darkShade = options.darkShade ?? 0.7,
      shadeMin = options.shadeMin ?? 0.84,
      shadeSpan = options.shadeSpan ?? 0.22,
      salts = options.salts ?? [9651, 9652, 9653, 9654, 9655];
    let y = y0;
    for (let row = 0; y < y1 - 0.04; row++) {
      let rowHeight = rowMin + rowSpan * hash(row, seed, salts[0]);
      if (y1 - y - rowHeight < rowTail) rowHeight = y1 - y;
      const top = y + rowHeight,
        cuts = holes
          .filter(q => q.sill < top && q.sill + q.h > y)
          .map(q => [q.at - q.w / 2 - 0.03, q.at + q.w / 2 + 0.03])
          .sort((p, q) => p[0] - q[0]),
        spans = [];
      let from = start;
      for (const [c0, c1] of cuts) {
        if (c0 > from) spans.push([from, Math.min(c0, end)]);
        from = Math.max(from, c1);
      }
      if (from < end) spans.push([from, end]);
      for (const [a, b] of spans) {
        let s = a;
        for (let k = 0; s < b - 0.04; k++) {
          let w = slabMin + slabSpan * hash(k + row * 37, seed, salts[1]);
          if (b - s - w < slabTail) w = b - s;
          const r = hash(k, row + seed * 3, salts[2]),
            gap = gapMin + gapSpan * hash(row, k + seed, salts[3]),
            tone = r > darkAt ? dim(stone, darkShade) : dim(stone, shadeMin + shadeSpan * hash(k + 5, row, salts[4]));
          wallBox(builder, room, wall, s + w / 2, gap + deep / 2, y, w - joint, rowHeight - joint, deep, tone, (r - 0.5) * tilt);
          s += w;
        }
      }
      y = top;
    }
  }

  /**
   * A dry-stone slab wall from `a` to `b`, `height` high: stone body (`wallRun`), irregular slab facing up to `faceTop`, and a dark
   * plinth broken at doorways. Returns the wall's frame (`wallFrame`).
   *
   * @param {object} room - The room.
   * @param {number[]} a - Start `[x, z]`.
   * @param {number[]} b - End `[x, z]`.
   * @param {number} height - Wall height, metres.
   * @param {Array<object>} [holes] - Openings as `wallRun` takes them.
   * @param {object} [options] - `{ tone, low, dado, faceFrom, faceTop, plinthHeight, plinthShade, seed, gb }`.
   * @returns {object} The wall's frame (`wallFrame`).
   */
  function slabWall(room, a, b, height, holes = [], options = {}) {
    const toneHex = options.tone ?? SLAB_STONE,
      lowHex = options.low ?? SLAB_STONE_LOW,
      builder = options.gb ?? room.B.stone,
      plinthH = options.plinthHeight ?? 0.32,
      faceFrom = options.faceFrom ?? plinthH,
      faceTop = options.faceTop ?? height,
      wall = wallRun(room, a, b, height, holes, { tone: toneHex, low: lowHex, dado: options.dado ?? 1.2, skirt: false, gb: builder }),
      plinth = dim(C(toneHex), options.plinthShade ?? 0.72);
    slabFacing(room, wall, 0, wall.len, faceFrom, faceTop, holes, { ...options, tone: toneHex, gb: builder });
    if (plinthH > 0) {
      let from = 0;
      for (const q of [...holes.filter(q => q.sill < 0.05), { at: wall.len + 1, w: 0 }].sort((p, r) => p.at - r.at)) {
        const to = Math.min(wall.len, q.at - q.w / 2);
        if (to - from > 0.1) wallBox(builder, room, wall, (from + to) / 2, 0.06, 0, to - from, plinthH, 0.12, plinth);
        from = q.at + q.w / 2;
      }
    }
    return wall;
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
   * A rectangular panel of decorative wall tiles from `x0` to `x1` at depth `z`, foot at `y0` and `height` high, coloured by
   * `pattern(i, j, nx, ny)` with subtle per-tile shade variation.
   *
   * @param {object} room - The room.
   * @param {object} builder - Surface builder (e.g. `room.B.polished`).
   * @param {number} x0 - West edge, metres.
   * @param {number} x1 - East edge, metres.
   * @param {number} z - Wall face Z, metres.
   * @param {number} y0 - Bottom height, metres.
   * @param {number} height - Panel height, metres.
   * @param {number} size - Tile size, metres.
   * @param {(i: number, j: number, nx: number, ny: number) => number|null} pattern - sRGB hex per tile (or null to skip).
   * @param {object} [options] - `{ joint, depth, seed, shadeMin, shadeSpan }`.
   */
  function wallTiles(room, builder, x0, x1, z, y0, height, size, pattern, options = {}) {
    const nx = Math.round((x1 - x0) / size),
      ny = Math.round(height / size),
      joint = options.joint ?? 0.008,
      depth = options.depth ?? 0.03,
      seed = options.seed ?? 8801,
      shadeMin = options.shadeMin ?? 0.88,
      shadeSpan = options.shadeSpan ?? 0.2;
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < ny; j++) {
        const hex = pattern(i, j, nx, ny);
        if (hex === null) continue;
        const k = hash(i, j, seed);
        put(
          builder,
          room,
          x0 + (i + 0.5) * size,
          y0 + j * size,
          z,
          size - joint,
          size - joint,
          depth,
          dim(C(hex), shadeMin + shadeSpan * k),
        );
      }
  }

  return {
    boards,
    tiles,
    wallRun,
    wainscot,
    posts,
    beamedCeiling,
    plainCeiling,
    cofferedCeiling,
    slabFacing,
    slabWall,
    wallLedge,
    wallTiles,
  };
}
