/**
 * What fills an opening in a room's wall (`wallRun`'s holes): a window of leaded panes in a timber frame, and a door of oak
 * planks shut in its frame or standing open into the room. Each is given as a hole's `fill` and built into the room's frame.
 * @module
 */

import { dim } from '../math/color.js';
import { createHash } from '../math/random.js';
import { C, createUnitShapes } from './primitives.js';
import { sampleSurface } from './sampled-surface.js';
import { onWall, put, shape, wallBox } from './room-frame.js';

const CAME = 0.018, // metres: the lead between two panes
  IRON = [0.05, 0.045, 0.04], // wrought iron: bars, strap hinges, a ring handle
  LEAD = [0.07, 0.07, 0.075],
  FRAME = 0x4a3524, // a window frame's timber
  CROWN_GLASS = 0xf2ecd8, // old glass, a little yellow
  OAK_DOOR = 0x4f3a26,
  THRESHOLD = 0x7c7266;

// Old glass takes mineral colour in winding tide marks. The slight bow in each pane breaks its reflection at the lead.
function patinatedPane(R, W, along, bottom, depth, width, height, tone, stains, phase) {
  const point = (u, v) => {
    const bow = 0.008 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v);
    const [x, z] = onWall(W, along + u * width, depth + bow);
    return [R.O.x + x, W.y + bottom + v * height, R.O.z + z];
  };
  const colour = (u, v) => {
    const x = along + u * width,
      y = bottom + v * height;
    const run = Math.sin(1.8 * x + 0.9 * y) + 0.52 * Math.sin(4.3 * x - 2.1 * y + phase);
    const film = (0.5 + 0.5 * Math.sin(3.6 * y + 3.2 * run + phase)) * (stains.length - 1);
    const i = Math.floor(film),
      a = stains[i],
      b = stains[Math.min(i + 1, stains.length - 1)];
    const mix = 0.26 + 0.53 * (0.5 + 0.5 * Math.sin(run + 1.9 * y + phase));
    return tone.map((c, k) => c + (a[k] + (b[k] - a[k]) * (film - i) - c) * mix);
  };
  sampleSurface(R.B.glass, 4, 5, point, colour, { blend: true, flip: true });
}

/**
 * Makes the fills of a room's openings.
 * @param {object} [options]
 * @param {object} [options.shapes] - The unit shapes (`createUnitShapes`): a door's ring handle is a cylinder.
 * @param {(i: number, j: number, salt: number) => number} [options.hash] - A hash in [0, 1), which gives each pane and plank its tone.
 * @returns {{ glazed: Function, doorLeaf: Function }}
 */
export function createRoomOpenings({ shapes: U = createUnitShapes(), hash = createHash() } = {}) {
  /**
   * A window: a timber frame set in the wall's depth, leaded panes of crown glass in it, a wide sill on the room's side. Its panes
   * go into the room's `glass` builder (lit by the sky beyond, as the room's glass material has it).
   * @param {object} [o] - `frame` and `tint` (sRGB hex), `panes` ([across, down]; from the opening's size if not given),
   * and optional `patina` (sRGB mineral colours for gently bowed panes of mottled glass).
   * `bars` (iron bars outside the glass), `shutters` (inner shutters folded back against the reveal).
   * @returns {Function} The hole's fill: (room, wall frame, hole, wall thickness).
   */
  function glazed(o = {}) {
    const stains = o.patina?.map(hex => C(hex));
    return (R, W, q, t) => {
      const frame = C(o.frame ?? FRAME),
        depth = -t * 0.45, // the frame stands a little back from the room's face
        across = o.panes?.[0] ?? Math.max(2, Math.round(q.w / 0.16)),
        down = o.panes?.[1] ?? Math.max(3, Math.round(q.h / 0.2)),
        y0 = q.sill,
        fw = 0.07;
      // the frame, a mullion and a transom
      for (const side of [-1, 1]) wallBox(R.B.wood, R, W, q.at + side * (q.w / 2 - fw / 2), depth, y0, fw, q.h, 0.1, frame);
      wallBox(R.B.wood, R, W, q.at, depth, y0, q.w, fw, 0.1, frame);
      wallBox(R.B.wood, R, W, q.at, depth, y0 + q.h - fw, q.w, fw, 0.1, frame);
      if (q.w > 0.75) wallBox(R.B.wood, R, W, q.at, depth, y0, fw, q.h, 0.1, frame);
      if (q.h > 1.2) wallBox(R.B.wood, R, W, q.at, depth, y0 + q.h * 0.62, q.w, fw * 0.8, 0.1, frame);
      // the panes, each its own tone (old glass is never even), and the lead between them
      const gw = q.w - 2 * fw,
        gh = q.h - 2 * fw,
        pw = gw / across,
        ph = gh / down,
        tint = C(o.tint ?? CROWN_GLASS);
      for (let i = 0; i < across; i++)
        for (let j = 0; j < down; j++) {
          const k = hash(i + Math.round(q.at * 10), j, 6301);
          if (stains?.length) {
            patinatedPane(R, W, q.at - gw / 2 + i * pw, y0 + fw + j * ph, depth - 0.01, pw, ph, dim(tint, 0.8 + 0.2 * k), stains, 1.7 * k);
            continue;
          }
          wallBox(
            R.B.glass,
            R,
            W,
            q.at - gw / 2 + (i + 0.5) * pw,
            depth - 0.01,
            y0 + fw + j * ph,
            pw,
            ph,
            0.006,
            dim(tint, 0.78 + 0.3 * k),
          );
        }
      for (let i = 1; i < across; i++) wallBox(R.B.metal, R, W, q.at - gw / 2 + i * pw, depth - 0.008, y0 + fw, CAME, gh, 0.012, LEAD);
      for (let j = 1; j < down; j++) wallBox(R.B.metal, R, W, q.at, depth - 0.008, y0 + fw + j * ph - CAME / 2, gw, CAME, 0.012, LEAD);
      if (o.bars)
        for (let i = 1; i < 4; i++) wallBox(R.B.metal, R, W, q.at - q.w / 2 + (i * q.w) / 4, -t * 0.8, y0, 0.025, q.h, 0.025, IRON);
      // the sill on the room's side
      wallBox(R.B.wood, R, W, q.at, -t * 0.2 + 0.04, y0 - 0.05, q.w + 0.16, 0.05, t * 0.5 + 0.08, dim(frame, 1.15));
      if (o.shutters)
        for (const side of [-1, 1]) {
          // inner shutters folded back against the reveal's sides
          const s = q.at + side * (q.w / 2 + 0.02);
          const [x, z] = onWall(W, s, -t * 0.22);
          put(R.B.wood, R, x, y0 + 0.02, z, 0.035, q.h - 0.04, t * 0.42, dim(frame, 0.9), W.ry);
        }
    };
  }

  /**
   * A door: an oak leaf of planks on ledges with iron strap hinges and a ring handle, in its frame over a worn threshold, shut
   * or standing open into the room, turned on the hinge at its left edge as seen from the room. A door standing open at the
   * floor is also an opening the sky's light comes in by, feebler than a window.
   * @param {{ tone?: number, open?: number }} [o] - The oak's sRGB hex, and how far the leaf stands open (radians, 0 shut).
   * @returns {Function} The hole's fill: (room, wall frame, hole, wall thickness).
   */
  function doorLeaf(o = {}) {
    return (R, W, q, t) => {
      const wood = C(o.tone ?? OAK_DOOR),
        frame = dim(wood, 0.8),
        fw = 0.09,
        open = o.open ?? 0,
        w = q.w - 2 * fw,
        h = q.h - fw;
      if (open > 0.35 && (W.y || 0) < 0.2) {
        const [dx, dz] = onWall(W, q.at, 0);
        R.windows.push({
          x: R.O.x + dx,
          y: (W.y || 0) + h * 0.5,
          z: R.O.z + dz,
          w,
          h,
          nx: W.nx,
          ny: 0,
          nz: W.nz,
          weight: Math.min(0.85, open * 0.45),
        });
      }
      for (const side of [-1, 1]) wallBox(R.B.wood, R, W, q.at + side * (q.w / 2 - fw / 2), -0.02, 0, fw, q.h, t * 0.5, frame);
      wallBox(R.B.wood, R, W, q.at, -0.02, q.h - fw, q.w, fw, t * 0.5, frame);
      wallBox(R.B.stone, R, W, q.at, -t / 2, -0.03, q.w, 0.035, t, dim(C(THRESHOLD), 0.9)); // the threshold, worn
      const hingeS = q.at - w / 2,
        [hx, hz] = onWall(W, hingeS, 0.04),
        ux = W.ux * Math.cos(open) + W.nx * Math.sin(open),
        uz = W.uz * Math.cos(open) + W.nz * Math.sin(open),
        ry = -Math.atan2(uz, ux),
        planks = Math.max(4, Math.round(w / 0.17));
      for (let i = 0; i < planks; i++) {
        const s = ((i + 0.5) / planks) * w,
          k = hash(i, Math.round(q.at * 10), 6401);
        put(R.B.wood, R, hx + ux * s, W.y + 0.01, hz + uz * s, w / planks - 0.006, h - 0.02, 0.05, dim(wood, 0.82 + 0.25 * k), ry);
      }
      for (const y of [0.25, h - 0.4])
        put(R.B.wood, R, hx + ux * (w / 2) - uz * 0.04, W.y + y, hz + uz * (w / 2) + ux * 0.04, w - 0.08, 0.13, 0.035, dim(wood, 0.75), ry);
      for (const y of [0.3, h - 0.35])
        put(R.B.metal, R, hx + ux * 0.25 + uz * 0.03, W.y + y, hz + uz * 0.25 - ux * 0.03, 0.5, 0.045, 0.012, IRON, ry);
      // the ring handle and its plate
      const rs = w - 0.12;
      put(R.B.metal, R, hx + ux * rs + uz * 0.035, W.y + 1.0, hz + uz * rs - ux * 0.035, 0.09, 0.14, 0.01, IRON, ry);
      shape(R.B.metal, R, U.cyl, IRON, hx + ux * rs + uz * 0.05, W.y + 0.95, hz + uz * rs - ux * 0.05, 0.1, 0.015, 0.1, ry, Math.PI / 2);
    };
  }

  return { glazed, doorLeaf };
}
