/**
 * Dressed stone quay heads and low waterfront parapets. Builders use port-local x along the quay and +z out to sea.
 * Walkable stone surfaces use the port frame to place them in the world.
 *
 * ```js
 * const { quayParapet } = createQuayMasonry();
 * const deck = quayParapet(into, mulberry32(4), { world: (u, v) => [u, -v], yaw: 0 }, { at: [0, 1.6], length: 14, width: 1.2, base: 2, height: 0.7, stone: 0xab9c85 });
 * ```
 *
 * @level place
 * @need a stone head that stands out from a quay, or a parapet along it
 * @module
 */

import { dim } from '../../math/numbers/color.js';
import { HARBOUR_WATERFRONT, mooringRing } from './harbour-front.js';
import { C, defaultUnitShapes, TRS } from '../builder/primitives.js';
import { buildAshlarWall } from './ruins-masonry.js';
import { sampleSurface } from '../shapes/sampled-surface.js';

// A parapet's iron spike: the side of its square bar, the bar's length out of the stone and how far it is driven in, in
// metres, and its rise above level, radians.
const SPIKE_BAR = 0.07,
  SPIKE_LENGTH = 0.6,
  SPIKE_DRIVEN = 0.06,
  SPIKE_CLEAR = 0.6, // how far along the wall a spike keeps from a bollard before it
  SPIKE_RISE = 0.44;

/** Walkable rectangle at the centre of a paved surface in port coordinates (u along shore, v inland). */
function stoneDeck(frame, u, v, hx, hz, y) {
  const [x, z] = frame.world(u, v);
  return { surface: 'stone', x, z, hx, hz, c: Math.cos(frame.yaw), s: Math.sin(frame.yaw), y };
}

/**
 * Bind a projecting quay and parapet to a port's geometry. Ports with a straight frontage can load the apron kit alone.
 *
 * @param {{color?: Function, shapes?: object, transform?: Function, ring?: object, ringColor?: number[], bollardStep?: number}}
 *   [options] Unit shapes, transforms, colour sampler and mooring fittings shared with the port.
 * @returns {{ quayHead: Function, quayParapet: Function }} What builds the head of a quay, and its parapet.
 */
export function createQuayMasonry({
  color = C,
  shapes = defaultUnitShapes(),
  transform = TRS,
  ring = mooringRing(),
  ringColor = HARBOUR_WATERFRONT.ringColor,
  bollardStep = HARBOUR_WATERFRONT.bollardStep,
} = {}) {
  /**
   * Project a paved stem out from the quay to a crosshead, with two open berthing pockets behind the head.
   * `at` is the centre of the root [along, inland] in metres, at the outer face of the existing quay;
   * `reach` runs from the root to the back of the head. All widths and depths are full dimensions.
   * Returns the two landings and the treads of their water stair as world floors.
   * @param {object} builder - Geometry builder carrying the port transform.
   * @param {Function} rng - Seeded random source.
   * @param {object} frame - Port world transform.
   * @param {{at: [number,number], reach: number, stemWidth: number, headWidth: number, headDepth: number, top: number, foot?: number, stone: number, faceStone?: number, sea?: number, fenderReach?: number}} spec - Deck and face colours, elevations and projection of the outer face of the timber fenders from the berthing edge in metres.
   */
  function quayHead(
    builder,
    rng,
    frame,
    { at: [u, v], reach, stemWidth, headWidth, headDepth, top, foot = -4, stone, faceStone = stone, sea = 0, fenderReach = 0 },
  ) {
    const root = -v;
    const shoulder = root + reach;
    const front = shoulder + headDepth;
    const tideTone = (y, dry) => (y < sea + 0.14 ? color(0x55573e, 0.14, rng) : dim(dry, y < sea + 0.57 ? 0.54 : 0.94));
    function platform(start, width, depth) {
      const left = u - width / 2;
      const end = start + depth;
      const centre = start + depth / 2;
      // The core is visible only in the mortar joints. Keep the outer faces separate so the short ends
      // have staggered blocks too. The lower courses carry a continuous damp line, broken by weeds.
      builder.box(u, foot, centre, width - 0.18, top - 0.026 - foot, depth - 0.18, dim(color(faceStone), 0.49));
      // The bedding supports even a joint at the very edge of the coping.
      builder.box(u, top - 0.068, centre, width, 0.032, depth, dim(color(faceStone), 0.67));
      function face(x, z, length, alongX, outward) {
        const sill = top - 0.29;
        const bottom = Math.max(foot, Math.min(sea - 0.5, sill - 0.5));
        const rows = Math.max(1, Math.round((sill - bottom) / 0.43));
        const rise = (sill - bottom) / rows;
        for (let row = 0; row <= rows; row++) {
          const cap = row === rows;
          const y = bottom + rise * row;
          const pitch = length / Math.max(1, Math.round(length / (cap ? 1.9 : 2.35)));
          for (let i = row % 2 ? -0.5 : 0; i * pitch < length - 0.01; i++) {
            const a = Math.max(0, i * pitch),
              b = Math.min(length, (i + 1) * pitch);
            const span = b - a - 0.025,
              mid = (a + b) / 2;
            const thick = cap ? 0.49 : 0.34 + rng() * 0.045;
            const tone = cap ? dim(color(faceStone, 0.08, rng), 1.12) : tideTone(y + rise / 2, color(faceStone, 0.12, rng));
            const cx = x + (alongX ? mid : 0),
              cz = z + (alongX ? 0 : mid);
            builder.box(cx, y, cz, alongX ? span : thick, cap ? 0.235 : rise - 0.023, alongX ? thick : span, tone);
            if (cap) {
              const wear = 0.025 + rng() * 0.03;
              builder.box(cx, y + 0.235, cz, (alongX ? span : thick) - wear, 0.042, (alongX ? thick : span) - wear, tone);
            }
            // An uneven olive fringe clings to individual stones immediately above the wash.
            if (!cap && y <= sea + 0.18 && y + rise > sea + 0.18 && rng() < 0.78) {
              const offset = outward * (thick / 2 + 0.012);
              const fringe = 0.08 + rng() * 0.1;
              sampleSurface(
                builder,
                4,
                1,
                (s, h) => {
                  const along = (s - 0.5) * span * 0.91;
                  return [
                    cx + (alongX ? along : offset),
                    sea - 0.12 + h * (0.19 + fringe * Math.sin(s * 8 + i) ** 2),
                    cz + (alongX ? offset : along),
                  ];
                },
                color(0x565837, 0.13, rng),
                { flip: alongX ? outward > 0 : outward < 0 },
              );
            }
          }
        }
      }
      // Butt the short faces between the two long ones. The coping corners stay within the walkable footprint.
      face(left, start + 0.245, width, true, -1);
      face(left, end - 0.245, width, true, 1);
      face(left + 0.245, start + 0.49, depth - 0.98, false, -1);
      face(left + width - 0.245, start + 0.49, depth - 0.98, false, 1);
      // Only the wearing surface of each flag is exposed. Lay long staggered courses inside the darker coping.
      const rows = Math.max(1, Math.round((depth - 0.98) / 1.12));
      const rowDepth = (depth - 0.98) / rows;
      const paved = width - 0.98;
      const pitch = paved / Math.max(1, Math.round(paved / 2.35));
      for (let row = 0; row < rows; row++) {
        for (let i = row % 2 ? -0.5 : 0; i * pitch < paved - 0.01; i++) {
          const a = Math.max(0, i * pitch),
            b = Math.min(paved, (i + 1) * pitch);
          const tone = dim(color(stone, 0.07, rng), 0.83 + rng() * 0.15);
          sampleSurface(
            builder,
            1,
            1,
            (sx, sz) => [left + 0.5 + a + (b - a - 0.023) * sx, top, start + 0.5 + rowDepth * row + (rowDepth - 0.023) * sz],
            tone,
          );
        }
      }
      return stoneDeck(frame, u, -centre, width / 2, depth / 2, top);
    }
    const floors = [platform(root, stemWidth, reach), platform(shoulder, headWidth, headDepth)];
    // A stair at the end of the head leaves both berthing faces clear. The lowest tread stays under the water.
    const steps = Math.max(1, Math.ceil((top - sea) / 0.19) + 1);
    const stairZ = shoulder + headDepth / 2,
      stairWidth = Math.min(2.4, headDepth / 2);
    for (let i = 0; i < steps; i++) {
      const x = u - headWidth / 2 - (i + 0.5) * 0.44,
        y = top - (i + 1) * 0.19;
      builder.box(x, foot, stairZ, 0.44, y - foot, stairWidth, tideTone(y, color(faceStone, 0.08, rng)));
      floors.push(stoneDeck(frame, x, -stairZ, 0.22, stairWidth / 2, y));
    }
    const count = Math.floor(headWidth / bollardStep);
    for (let i = 0; i < count; i++) {
      const x = u - headWidth / 2 + (i + 0.5) * (headWidth / count);
      builder.add(ring, ringColor, transform(x + 0.85, top - 0.59, front));
      const lip = front - 0.82;
      builder.add(shapes.taper, dim(ringColor, 1.5), transform(x, top, lip, 0.64, 0.64, 0.64));
      builder.add(shapes.cyl6, ringColor, transform(x, top + 0.62, lip, 0.54, 0.12, 0.54));
      if (fenderReach > 0) {
        // Two timber knees tie a freestanding rubbing pile back to the quay. Its worn seaward face sets the berth.
        const diameter = Math.min(0.52, fenderReach);
        const z = front + fenderReach - diameter / 2;
        for (const y of [sea - 0.1, top - 0.5]) builder.box(x, y, (front + z) / 2, 0.36, 0.28, z - front, color(0x564633));
        builder.add(shapes.cyl6, color(0x65513a, 0.09, rng), transform(x, foot, z, diameter, top + 0.12 - foot, diameter));
        builder.add(shapes.cyl6, ringColor, transform(x, top - 0.22, z, diameter + 0.02, 0.1, diameter + 0.02));
      }
    }
    return floors;
  }

  /**
   * A low wall along the waterfront with a continuous, walkable coping. Give each side of a landing its own run.
   * Optional iron spikes jut from the sea face below the coping, which stays clear to walk and sit on.
   * @param {object} builder - Stone and ironwork geometry builder.
   * @param {Function} rng - Seeded random source.
   * @param {object} frame - Port world transform.
   * @param {{at: [number,number], length: number, width: number, base: number, height: number, stone: number, spikeStep?: number, keepClear?: number[]}} spec - The centre [along, inland], full coping dimensions, base elevation, total height and spike spacing in metres (zero for plain stone), and where along the quay something stands before the sea face (a bollard), so that no spike is driven there.
   */
  function quayParapet(builder, rng, frame, { at: [u, v], length, width, base, height, stone, spikeStep = 0, keepClear = [] }) {
    const z = -v;
    const left = u - length / 2;
    const top = base + height;
    const cap = Math.min(0.16, height / 3);
    buildAshlarWall(builder, rng, {
      x0: left,
      x1: left + length,
      z0: z,
      z1: z,
      y: base,
      height: height - cap,
      thickness: width - 0.12,
      course: (height - cap) / Math.max(1, Math.round((height - cap) / 0.32)),
      colorHex: stone,
      color,
    });
    const blocks = Math.max(1, Math.round(length / 1.6));
    const pitch = length / blocks;
    for (let i = 0; i < blocks; i++) {
      builder.box(left + (i + 0.5) * pitch, top - cap, z, pitch - 0.012, cap, width, color(stone, 0.055, rng));
    }
    const spikes = spikeStep > 0 ? Math.floor(length / spikeStep) : 0;
    // Each spike is driven into the sea face below the coping through an iron strap plate. It juts out to sea, rising
    // a little, and its point stays at about coping height, so anyone sitting on the coping is clear of it.
    // The masonry's face under the coping, which overhangs it a little.
    const face = z + (width - 0.12) / 2,
      root = top - cap - Math.min(0.16, (height - cap) * 0.3),
      tilt = Math.PI / 2 - SPIKE_RISE,
      [rise, out] = [Math.cos(tilt), Math.sin(tilt)];
    for (let i = 0; i < spikes; i++) {
      const x = u + (i + 0.5 - spikes / 2) * spikeStep;
      if (keepClear.some(c => Math.abs(c - x) < SPIKE_CLEAR)) continue;
      builder.box(x, root - 0.15, face + 0.012, 0.17, 0.3, 0.025, dim(ringColor, 1.4));
      // The bar starts inside the stone, as if it were driven in.
      builder.box(
        x,
        root - SPIKE_DRIVEN * rise,
        face - SPIKE_DRIVEN * out,
        SPIKE_BAR,
        SPIKE_LENGTH + SPIKE_DRIVEN,
        SPIKE_BAR,
        ringColor,
        0,
        tilt,
      );
      const tip = SPIKE_LENGTH - 0.01;
      builder.add(shapes.pyr, dim(ringColor, 1.35), transform(x, root + tip * rise, face + tip * out, 0.1, 0.2, 0.1, 0, tilt));
    }
    return stoneDeck(frame, u, v, length / 2, width / 2, top);
  }
  return { quayHead, quayParapet };
}
