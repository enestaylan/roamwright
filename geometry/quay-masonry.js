/**
 * Dressed stone quay heads and low waterfront parapets. Builders use port-local x along the quay and +z out to sea.
 * Walkable stone surfaces use the port frame to place them in the world.
 * @module
 */

import { dim } from '../math/color.js';
import { buildAshlarWall, buildFlagstones } from './ruins-masonry.js';

/** Walkable rectangle at the centre of a paved surface in port coordinates (u along shore, v inland). */
export function stoneDeck(frame, u, v, hx, hz, y) {
  const [x, z] = frame.world(u, v);
  return { surface: 'stone', x, z, hx, hz, c: Math.cos(frame.yaw), s: Math.sin(frame.yaw), y };
}

/** Binds the harbour kit's stone colours, shared ironwork and geometry transforms to its waterfront masonry builders. */
export function createQuayMasonry({ color, shapes, transform, ringGeometry, ringColor, bollardStep }) {
  /**
   * Project a paved stem out from the quay to a crosshead, with two open berthing pockets behind the head.
   * `at` is the centre of the root [along, inland] in metres, at the outer face of the existing quay;
   * `reach` runs from the root to the back of the head. All widths and depths are full dimensions.
   * Returns the two stone floors in world space. The builder carries the port's transform.
   * @param {object} gb - Stone geometry builder.
   * @param {Function} rng - Seeded random source.
   * @param {object} frame - Port world transform.
   * @param {{at: [number,number], reach: number, stemWidth: number, headWidth: number, headDepth: number, top: number, foot?: number, stone: number}} spec - The top and foot are elevations in metres.
   */
  function quayHead(gb, rng, frame, { at: [u, v], reach, stemWidth, headWidth, headDepth, top, foot = -4, stone }) {
    const root = -v;
    const shoulder = root + reach;
    const front = shoulder + headDepth;
    function platform(start, width, depth) {
      const centre = start + depth / 2;
      const col = color(stone, 0.05, rng);
      // A recessed footing supports the sill and flags. The darker stone shows through their joints.
      gb.box(u, foot, centre, width - 0.16, top - 0.32 - foot, depth, dim(col, 0.78));
      gb.box(u, top - 0.32, centre, width, 0.31, depth, dim(col, 0.86));
      buildFlagstones(gb, { x0: u - width / 2, x1: u + width / 2, z0: start, z1: start + depth, size: 2, y: top, colorHex: stone, color });
      return stoneDeck(frame, u, -centre, width / 2, depth / 2, top);
    }
    const stem = platform(root, stemWidth, reach);
    const head = platform(shoulder, headWidth, headDepth);
    // Mooring rings sit against the exposed outer face, below the paving so the berthing edge stays clear.
    const ringCount = Math.floor(headWidth / bollardStep);
    for (let i = 0; i < ringCount; i++) {
      const x = u - headWidth / 2 + (i + 0.5) * (headWidth / ringCount);
      gb.add(ringGeometry(), ringColor, transform(x, top - 0.65, front + 0.012));
    }
    return [stem, head];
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
      const x = left + ((i + 0.5) * length) / spikes;
      const edge = z + width / 2 - 0.12;
      gb.add(shapes.cyl6, ringColor, transform(x, top, edge, 0.12, 0.22, 0.12));
      gb.add(shapes.cone, ringColor, transform(x, top + 0.22, edge, 0.12, 0.2, 0.12));
    }
    return stoneDeck(frame, u, v, length / 2, width / 2, top);
  }
  return { quayHead, quayParapet };
}
