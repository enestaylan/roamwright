/**
 * Dressed stone quay heads and low waterfront parapets. Builders use port-local x along the quay and +z out to sea.
 * Walkable stone surfaces use the port frame to place them in the world.
 * @module
 */

import { dim } from '../math/color.js';
import { HARBOUR_WATERFRONT, mooringRing } from './harbour-kit.js';
import { C, defaultUnitShapes, TRS } from './primitives.js';
import { buildAshlarWall } from './ruins-masonry.js';
import { sampleSurface } from './sampled-surface.js';

/** Walkable rectangle at the centre of a paved surface in port coordinates (u along shore, v inland). */
function stoneDeck(frame, u, v, hx, hz, y) {
  const [x, z] = frame.world(u, v);
  return { surface: 'stone', x, z, hx, hz, c: Math.cos(frame.yaw), s: Math.sin(frame.yaw), y };
}

/**
 * Bind a projecting quay and parapet to a port's geometry. Ports with a straight frontage can load the apron kit alone.
 * @param {{color?: Function, shapes?: object, transform?: Function, ring?: object, ringColor?: number[], bollardStep?: number}} [options]
 * Unit shapes, transforms, colour sampler and mooring fittings shared with the port.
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
   * @param {object} gb - Geometry builder carrying the port transform.
   * @param {Function} rng - Seeded random source.
   * @param {object} frame - Port world transform.
   * @param {{at: [number,number], reach: number, stemWidth: number, headWidth: number, headDepth: number, top: number, foot?: number, stone: number, faceStone?: number, sea?: number, fenderReach?: number}} spec - Deck and face colours, elevations and projection of the outer face of the timber fenders from the berthing edge in metres.
   */
  function quayHead(
    gb,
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
      gb.box(u, foot, centre, width - 0.18, top - 0.026 - foot, depth - 0.18, dim(color(faceStone), 0.49));
      // The bedding supports even a joint at the very edge of the coping.
      gb.box(u, top - 0.068, centre, width, 0.032, depth, dim(color(faceStone), 0.67));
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
            gb.box(cx, y, cz, alongX ? span : thick, cap ? 0.235 : rise - 0.023, alongX ? thick : span, tone);
            if (cap) {
              const wear = 0.025 + rng() * 0.03;
              gb.box(cx, y + 0.235, cz, (alongX ? span : thick) - wear, 0.042, (alongX ? thick : span) - wear, tone);
            }
            // An uneven olive fringe clings to individual stones immediately above the wash.
            if (!cap && y <= sea + 0.18 && y + rise > sea + 0.18 && rng() < 0.78) {
              const offset = outward * (thick / 2 + 0.004);
              const fringe = 0.08 + rng() * 0.1;
              sampleSurface(
                gb,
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
            gb,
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
      gb.box(x, foot, stairZ, 0.44, y - foot, stairWidth, tideTone(y, color(faceStone, 0.08, rng)));
      floors.push(stoneDeck(frame, x, -stairZ, 0.22, stairWidth / 2, y));
    }
    const count = Math.floor(headWidth / bollardStep);
    for (let i = 0; i < count; i++) {
      const x = u - headWidth / 2 + (i + 0.5) * (headWidth / count);
      gb.add(ring, ringColor, transform(x + 0.85, top - 0.59, front));
      const lip = front - 0.82;
      gb.add(shapes.taper, dim(ringColor, 1.5), transform(x, top, lip, 0.64, 0.64, 0.64));
      gb.add(shapes.cyl6, ringColor, transform(x, top + 0.62, lip, 0.54, 0.12, 0.54));
      if (fenderReach > 0) {
        // Two timber knees tie a freestanding rubbing pile back to the quay. Its worn seaward face sets the berth.
        const diameter = Math.min(0.52, fenderReach);
        const z = front + fenderReach - diameter / 2;
        for (const y of [sea - 0.1, top - 0.5]) gb.box(x, y, (front + z) / 2, 0.36, 0.28, z - front, color(0x564633));
        gb.add(shapes.cyl6, color(0x65513a, 0.09, rng), transform(x, foot, z, diameter, top + 0.12 - foot, diameter));
        gb.add(shapes.cyl6, ringColor, transform(x, top - 0.22, z, diameter + 0.02, 0.1, diameter + 0.02));
      }
    }
    return floors;
  }

  /**
   * A low wall along the waterfront with a continuous, walkable coping. Give each side of a landing its own run.
   * Optional iron spikes stand on the waterward margin, leaving the landward side of the coping free.
   * @param {object} gb - Stone and ironwork geometry builder.
   * @param {Function} rng - Seeded random source.
   * @param {object} frame - Port world transform.
   * @param {{at: [number,number], length: number, width: number, base: number, height: number, stone: number, spikeStep?: number}} spec - Centre [along, inland], full coping dimensions, base elevation, total height and spike spacing in metres (zero for plain stone).
   */
  function quayParapet(gb, rng, frame, { at: [u, v], length, width, base, height, stone, spikeStep = 0 }) {
    const z = -v;
    const left = u - length / 2;
    const top = base + height;
    const cap = Math.min(0.16, height / 3);
    buildAshlarWall(gb, rng, {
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
      gb.box(left + (i + 0.5) * pitch, top - cap, z, pitch - 0.012, cap, width, color(stone, 0.055, rng));
    }
    const spikes = spikeStep > 0 ? Math.floor(length / spikeStep) : 0;
    for (let i = 0; i < spikes; i++) {
      const x = u + (i + 0.5 - spikes / 2) * spikeStep;
      // Iron dogs are strapped to the sea face: feet and clothing on the coping stay clear.
      const edge = z + width / 2 + 0.1;
      gb.box(x, top - 0.35, edge - 0.09, 0.3, 0.27, 0.25, dim(ringColor, 1.4));
      gb.box(x, top - 0.31, edge, 0.17, 1.04, 0.17, ringColor, Math.PI / 4);
      gb.add(shapes.pyr, dim(ringColor, 1.35), transform(x, top + 0.73, edge, 0.25, 0.34, 0.25, Math.PI / 4));
    }
    return stoneDeck(frame, u, v, length / 2, width / 2, top);
  }
  return { quayHead, quayParapet };
}
