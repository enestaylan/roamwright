/**
 * What fills an opening in a room's wall (`wallRun`'s holes): a window of leaded panes in a timber frame, and a door of oak
 * planks, one leaf or a pair, shut in its frame or standing open into the room. Each is given as a hole's `fill` and built into the room's frame.
 *
 * @level part
 * @module
 */

import { dim } from '../../math/numbers/color.js';
import { createHash } from '../../math/numbers/random.js';
import { C, createUnitShapes } from '../builder/primitives.js';
import { sampleSurface } from '../shapes/sampled-surface.js';
import { onWall, put, shape, wallBox } from './room-frame.js';

const CAME = 0.018, // metres: the lead between two panes
  IRON = [0.05, 0.045, 0.04], // wrought iron: bars, strap hinges, a ring handle
  LEAD = [0.07, 0.07, 0.075],
  FRAME = 0x4a3524, // a window frame's timber
  CROWN_GLASS = 0xf2ecd8, // old glass, a little yellow
  OAK_DOOR = 0x4f3a26,
  THRESHOLD = 0x7c7266;

// Old glass takes mineral colour in winding tide marks. The slight bow in each pane breaks its reflection at the lead.
function patinatedPane(room, wall, along, bottom, depth, width, height, tone, stains, phase) {
  const point = (u, v) => {
    const bow = 0.008 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v);
    const [x, z] = onWall(wall, along + u * width, depth + bow);
    return [room.O.x + x, wall.y + bottom + v * height, room.O.z + z];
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
  sampleSurface(room.B.glass, 4, 5, point, colour, { blend: true, flip: true });
}

const SHUTTER_IRON = [0.06, 0.05, 0.045],
  SEAMS = 0.08; // how much of a window's light comes in round shut shutters

/**
 * Makes the fills of a room's openings.
 * @param {object} [options]
 * @param {object} [options.shapes] - The unit shapes (`createUnitShapes`): a door's ring handle is a cylinder.
 * @param {(i: number, j: number, salt: number) => number} [options.hash] - A hash in [0, 1), which gives each pane and plank its tone.
 * @returns {{ glazed: Function, doorLeaf: Function }}
 */
export function createRoomOpenings({ shapes = createUnitShapes(), hash = createHash() } = {}) {
  /**
   * A window: a timber frame set in the wall's depth, leaded panes of crown glass in it, a wide sill on the room's side. Its panes
   * go into the room's `glass` builder (lit by the sky beyond, as the room's glass material has it).
   * @param {object} [options] - `frame` and `tint` (sRGB hex), `panes` ([across, down]; from the opening's size if not given),
   * and optional `patina` (sRGB mineral colours for gently bowed panes of mottled glass).
   * `bars` (iron bars outside the glass), `shutters` (inner shutters folded back against the reveal; `'shut'`: closed over it with a bar
   * across, and only what comes through their seams lights the room).
   * @returns {Function} The hole's fill: (room, wall frame, hole, wall thickness).
   */
  function glazed(options = {}) {
    const stains = options.patina?.map(hex => C(hex));
    return (room, wall, hole, thick) => {
      const frame = C(options.frame ?? FRAME),
        depth = -thick * 0.45, // the frame stands a little back from the room's face
        across = options.panes?.[0] ?? Math.max(2, Math.round(hole.w / 0.16)),
        down = options.panes?.[1] ?? Math.max(3, Math.round(hole.h / 0.2)),
        sill = hole.sill,
        frameWidth = 0.07;
      // the frame, a mullion and a transom
      for (const side of [-1, 1])
        wallBox(room.B.wood, room, wall, hole.at + side * (hole.w / 2 - frameWidth / 2), depth, sill, frameWidth, hole.h, 0.1, frame);
      wallBox(room.B.wood, room, wall, hole.at, depth, sill, hole.w, frameWidth, 0.1, frame);
      wallBox(room.B.wood, room, wall, hole.at, depth, sill + hole.h - frameWidth, hole.w, frameWidth, 0.1, frame);
      if (hole.w > 0.75) wallBox(room.B.wood, room, wall, hole.at, depth, sill, frameWidth, hole.h, 0.1, frame);
      if (hole.h > 1.2) wallBox(room.B.wood, room, wall, hole.at, depth, sill + hole.h * 0.62, hole.w, frameWidth * 0.8, 0.1, frame);
      // the panes, each its own tone (old glass is never even), and the lead between them
      const glassWidth = hole.w - 2 * frameWidth,
        glassHeight = hole.h - 2 * frameWidth,
        paneWidth = glassWidth / across,
        paneHeight = glassHeight / down,
        tint = C(options.tint ?? CROWN_GLASS);
      for (let i = 0; i < across; i++)
        for (let j = 0; j < down; j++) {
          const chance = hash(i + Math.round(hole.at * 10), j, 6301);
          if (stains?.length) {
            patinatedPane(
              room,
              wall,
              hole.at - glassWidth / 2 + i * paneWidth,
              sill + frameWidth + j * paneHeight,
              depth - 0.01,
              paneWidth,
              paneHeight,
              dim(tint, 0.8 + 0.2 * chance),
              stains,
              1.7 * chance,
            );
            continue;
          }
          wallBox(
            room.B.glass,
            room,
            wall,
            hole.at - glassWidth / 2 + (i + 0.5) * paneWidth,
            depth - 0.01,
            sill + frameWidth + j * paneHeight,
            paneWidth,
            paneHeight,
            0.006,
            dim(tint, 0.78 + 0.3 * chance),
          );
        }
      for (let i = 1; i < across; i++)
        wallBox(
          room.B.metal,
          room,
          wall,
          hole.at - glassWidth / 2 + i * paneWidth,
          depth - 0.008,
          sill + frameWidth,
          CAME,
          glassHeight,
          0.012,
          LEAD,
        );
      for (let j = 1; j < down; j++)
        wallBox(
          room.B.metal,
          room,
          wall,
          hole.at,
          depth - 0.008,
          sill + frameWidth + j * paneHeight - CAME / 2,
          glassWidth,
          CAME,
          0.012,
          LEAD,
        );
      if (options.bars)
        for (let i = 1; i < 4; i++)
          wallBox(room.B.metal, room, wall, hole.at - hole.w / 2 + (i * hole.w) / 4, -thick * 0.8, sill, 0.025, hole.h, 0.025, IRON);
      // the sill on the room's side
      wallBox(
        room.B.wood,
        room,
        wall,
        hole.at,
        -thick * 0.2 + 0.04,
        sill - 0.05,
        hole.w + 0.16,
        0.05,
        thick * 0.5 + 0.08,
        dim(frame, 1.15),
      );
      if (options.shutters === 'shut') shutUp(room, wall, hole, frame);
      else if (options.shutters)
        for (const side of [-1, 1]) {
          // inner shutters folded back against the reveal's sides
          const folded = hole.at + side * (hole.w / 2 + 0.02);
          const [x, z] = onWall(wall, folded, -thick * 0.22);
          put(room.B.wood, room, x, sill + 0.02, z, 0.035, hole.h - 0.04, thick * 0.42, dim(frame, 0.9), wall.ry);
        }
    };
  }

  // Two leaves of planks shut over a window, proud of the wall's face, with an iron bar in its brackets across them.
  function shutUp(room, wall, hole, wood) {
    const { wood: timber, metal } = room.B,
      planks = Math.max(2, Math.round(hole.w / 2 / 0.14)),
      each = hole.w / 2 / planks,
      window = room.windows.at(-1);
    for (const side of [-1, 1]) {
      for (let i = 0; i < planks; i++) {
        const chance = hash(i, side + 1, 6302);
        wallBox(
          timber,
          room,
          wall,
          hole.at + side * (i + 0.5) * each,
          0.01,
          hole.sill,
          each - 0.005,
          hole.h,
          0.03,
          dim(wood, 0.8 + 0.2 * chance),
        );
      }
      for (const up of [0.16, 0.84])
        wallBox(
          timber,
          room,
          wall,
          hole.at + (side * hole.w) / 4,
          0.035,
          hole.sill + hole.h * up - 0.045,
          hole.w / 2 - 0.03,
          0.09,
          0.022,
          wood,
        );
      wallBox(metal, room, wall, hole.at + side * (hole.w / 2 + 0.03), 0.04, hole.sill + hole.h / 2 - 0.05, 0.03, 0.1, 0.09, SHUTTER_IRON);
    }
    wallBox(metal, room, wall, hole.at, 0.062, hole.sill + hole.h / 2 - 0.025, hole.w + 0.14, 0.05, 0.022, SHUTTER_IRON);
    if (window) window.weight = SEAMS;
  }

  // One leaf hung on a jamb: `along` is where its hinge is on the wall, `way` (1 or -1) the way it lies from there when shut. What it
  // adds to the room's builders is noted with its hinge on the room's `doors`, so that the leaf can be swung on its own.
  function hangLeaf(room, wall, { along, way, width, height, open, wood, salt, swings }) {
    const { wood: timber, metal } = room.B,
      [hx, hz] = onWall(wall, along, 0.04),
      sx = way * wall.ux,
      sz = way * wall.uz,
      ux = sx * Math.cos(open) + wall.nx * Math.sin(open),
      uz = sz * Math.cos(open) + wall.nz * Math.sin(open),
      // across the leaf: its ledges on one face, its iron on the other, the same way out whichever jamb it hangs on
      ax = -uz * way,
      az = ux * way,
      ry = -Math.atan2(uz, ux),
      planks = Math.max(4, Math.round(width / 0.17)),
      from = [timber.drawn, metal.drawn];
    for (let i = 0; i < planks; i++) {
      const across = ((i + 0.5) / planks) * width,
        chance = hash(i, salt, 6401);
      put(
        timber,
        room,
        hx + ux * across,
        wall.y + 0.01,
        hz + uz * across,
        width / planks - 0.006,
        height - 0.02,
        0.05,
        dim(wood, 0.82 + 0.25 * chance),
        ry,
      );
    }
    for (const y of [0.25, height - 0.4])
      put(
        timber,
        room,
        hx + ux * (width / 2) + ax * 0.04,
        wall.y + y,
        hz + uz * (width / 2) + az * 0.04,
        width - 0.08,
        0.13,
        0.035,
        dim(wood, 0.75),
        ry,
      );
    for (const y of [0.3, height - 0.35])
      put(metal, room, hx + ux * 0.25 - ax * 0.03, wall.y + y, hz + uz * 0.25 - az * 0.03, 0.5, 0.045, 0.012, IRON, ry);
    // the ring handle and its plate
    const handleAt = width - 0.12;
    put(metal, room, hx + ux * handleAt - ax * 0.035, wall.y + 1.0, hz + uz * handleAt - az * 0.035, 0.09, 0.14, 0.01, IRON, ry);
    shape(
      metal,
      room,
      shapes.cyl,
      IRON,
      hx + ux * handleAt - ax * 0.05,
      wall.y + 0.95,
      hz + uz * handleAt - az * 0.05,
      0.1,
      0.015,
      0.1,
      ry,
      Math.PI / 2,
    );
    room.doors.push({
      x: room.O.x + hx,
      y: wall.y,
      z: room.O.z + hz,
      ux: sx,
      uz: sz,
      nx: wall.nx,
      nz: wall.nz,
      width,
      height,
      rest: open,
      swings,
      parts: { wood: [from[0], timber.drawn], metal: [from[1], metal.drawn] },
    });
  }

  /**
   * A door: an oak leaf of planks on ledges with iron strap hinges and a ring handle, in its frame over a worn threshold, shut
   * or standing open into the room, turned on the hinge at its left edge as seen from the room. A door standing open at the
   * floor is also an opening the sky's light comes in by, feebler than a window. Each leaf is noted on the room's `doors`: it
   * opens for whoever walks through once the room is finished (`rendering/rooms/room-doors.js`).
   * @param {object} [options]
   * @param {number} [options.tone] - The oak's sRGB hex.
   * @param {number} [options.open] - How far it stands open (radians, 0 shut).
   * @param {number} [options.leaves] - 2 for a pair, each hung on its own jamb and meeting in the middle.
   * @param {'both' | 'in' | 'out'} [options.swings] - Which ways a leaf may be swung: away from whoever comes (`both`), only into the
   * room, or only out of it.
   * @returns {Function} The hole's fill: (room, wall frame, hole, wall thickness).
   */
  function doorLeaf(options = {}) {
    return (room, wall, hole, thick) => {
      const wood = C(options.tone ?? OAK_DOOR),
        frame = dim(wood, 0.8),
        frameWidth = 0.09,
        open = options.open ?? 0,
        pair = options.leaves === 2,
        width = hole.w - 2 * frameWidth,
        height = hole.h - frameWidth;
      if (open > 0.35 && (wall.y || 0) < 0.2) {
        const [dx, dz] = onWall(wall, hole.at, 0);
        room.windows.push({
          x: room.O.x + dx,
          y: (wall.y || 0) + height * 0.5,
          z: room.O.z + dz,
          w: width,
          h: height,
          nx: wall.nx,
          ny: 0,
          nz: wall.nz,
          weight: Math.min(0.85, open * 0.45),
        });
      }
      for (const side of [-1, 1])
        wallBox(room.B.wood, room, wall, hole.at + side * (hole.w / 2 - frameWidth / 2), -0.02, 0, frameWidth, hole.h, thick * 0.5, frame);
      wallBox(room.B.wood, room, wall, hole.at, -0.02, hole.h - frameWidth, hole.w, frameWidth, thick * 0.5, frame);
      wallBox(room.B.stone, room, wall, hole.at, -thick / 2, -0.03, hole.w, 0.035, thick, dim(C(THRESHOLD), 0.9)); // the threshold, worn
      const leaf = {
        width: pair ? width / 2 - 0.004 : width,
        height,
        open,
        wood,
        salt: Math.round(hole.at * 10),
        swings: options.swings ?? 'both',
      };
      hangLeaf(room, wall, { ...leaf, along: hole.at - width / 2, way: 1 });
      if (pair) hangLeaf(room, wall, { ...leaf, along: hole.at + width / 2, way: -1, salt: leaf.salt + 7 });
    };
  }

  return { glazed, doorLeaf };
}
