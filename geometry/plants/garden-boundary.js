/**
 * A lime-rendered garden wall in the house kit. The broken render and the exposed stone tile the same face: only the thickness of the
 * missing plaster separates the two surfaces.
 *
 * ```js
 * gardenBoundary(kit, { length: 6, height: 2.2, drop: 0.4, plaster: [0.7, 0.66, 0.55], stone: [0.35, 0.3, 0.24], rng: mulberry32(3) });
 * ```
 *
 * @level place
 * @need a garden wall whose plaster has fallen off in places
 * @module
 */

import { ShapeUtils, Vector2 } from 'three';
import { dim } from '../../math/numbers/color.js';

const FACE = 0.3, // half the wall thickness in metres
  BED = FACE - 0.018; // a lime coat and its rough base coat

/**
 * Builds a garden wall along local x, with its weathered street face toward +z.
 *
 * @param {{ wall: import('../builder/builder.js').GB }} kit The builders of the house it belongs to.
 * @param {object} o
 * @param {number} o.length Metres along x.
 * @param {number} o.height Metres high.
 * @param {number} o.drop How far its foot goes into the ground.
 * @param {number[]} o.plaster Linear colour.
 * @param {number[]} o.stone The linear colour under it.
 * @param {() => number} o.rng A number from 0 to 1.
 */
export function gardenBoundary(kit, { length, height, drop, plaster, stone, rng }) {
  const left = -length / 2,
    right = length / 2,
    foot = -drop - 0.6;
  const weather = y => dim(plaster, 0.75 + 0.25 * Math.min(1, Math.max(0, (y + 0.25) / 1.2)));
  function quad(builder, corners, normal, tone) {
    for (const i of [0, 1, 2, 0, 2, 3]) builder.raw(...corners[i], ...normal, ...tone);
  }
  quad(
    kit.wall,
    [
      [right, foot, -FACE],
      [left, foot, -FACE],
      [left, height, -FACE],
      [right, height, -FACE],
    ],
    [0, 0, -1],
    plaster,
  );
  for (const side of [-1, 1]) {
    const x = side * right,
      z = side * FACE;
    quad(
      kit.wall,
      [
        [x, foot, z],
        [x, foot, -z],
        [x, height, -z],
        [x, height, z],
      ],
      [side, 0, 0],
      plaster,
    );
  }

  // Spalls follow the bedding near the ground. Separate upper and lower fracture lines keep
  // the outlines simple even where a long flake narrows into a tongue of broken lime.
  function spall(start, width, base, rise, fall) {
    const lower = [],
      upper = [];
    const steps = Math.max(4, Math.ceil(width / 0.15)),
      tilt = (rng() - 0.5) * rise;
    let lowerDepth = 0.55,
      upperDepth = 0.65;
    for (let i = 0; i <= steps; i++) {
      const end = i === 0 || i === steps,
        t = (i + (end ? 0 : 0.55 * (rng() - 0.5))) / steps,
        x = start + t * width,
        centre = base + tilt * (t - 0.5),
        spread = end ? 0 : Math.min(1, 4 * t, 3 * (1 - t));
      // Adjacent chips follow a common fracture instead of cutting a fresh notch at every point.
      lowerDepth = 0.72 * lowerDepth + 0.28 * rng();
      lower.push(new Vector2(x, centre - fall * spread * lowerDepth));
      if (!end) {
        upperDepth = 0.72 * upperDepth + 0.28 * rng();
        upper.push(new Vector2(x, centre + rise * spread * upperDepth));
      }
    }
    return lower.concat(upper.reverse());
  }

  // The broken return exposes the gritty base coat. It takes the stone bed’s roughness and silt.
  const edgeTone = dim(stone, 0.65);
  function exposedStone(outline) {
    for (const triangle of ShapeUtils.triangulateShape(outline, [])) {
      for (const i of triangle) kit.stone.raw(outline[i].x, outline[i].y, BED, 0, 0, 1, ...stone);
    }
    for (let i = 0; i < outline.length; i++) {
      const a = outline[i],
        b = outline[(i + 1) % outline.length];
      const dx = b.x - a.x,
        dy = b.y - a.y,
        span = Math.hypot(dx, dy);
      quad(
        kit.stone,
        [
          [a.x, a.y, FACE],
          [b.x, b.y, FACE],
          [b.x, b.y, BED],
          [a.x, a.y, BED],
        ],
        [-dy / span, dx / span, 0],
        edgeTone,
      );
    }
  }

  function renderBand(bottom, top, low) {
    const rim = [new Vector2(left, bottom), new Vector2(right, bottom), new Vector2(right, top), new Vector2(left, top)];
    const chips = [];
    let x = left + (low ? 0.1 + rng() * 0.65 : 1.5 + rng() * 4);
    while (x < right - 0.35) {
      const width = Math.min(right - x - 0.09, low ? 0.42 + 2.75 * rng() ** 1.4 : 0.2 + rng() * 0.68);
      const base = low ? -0.24 + rng() * 0.39 : bottom + (0.24 + 0.5 * rng()) * (top - bottom);
      const rise = low ? 0.17 + 0.53 * rng() : 0.06 + 0.1 * rng();
      const fall = low ? Math.min(base - bottom - 0.2, 0.18 + rng() * 0.77) : 0.04 + 0.06 * rng();
      const outline = spall(x, width, base, rise, fall);
      exposedStone(outline);
      chips.push(outline);
      x += width + (low ? 0.15 + 2.8 * rng() ** 2 : 4.5 + 6 * rng());
    }
    const vertices = rim.concat(...chips);
    for (const triangle of ShapeUtils.triangulateShape(rim, chips)) {
      for (const i of triangle) {
        const p = vertices[i];
        kit.wall.raw(p.x, p.y, FACE, 0, 0, 1, ...weather(p.y));
      }
    }
  }
  renderBand(foot, 1.12, true);
  renderBand(1.12, height, false);

  // A continuous mortar bed closes the top between the individual coping stones.
  kit.stone.box(0, height - 0.04, 0, length, 0.06, 0.61, dim(stone, 0.79));
  const bays = Math.ceil(length / 0.8),
    width = length / bays;
  for (let i = 0; i < bays; i++)
    kit.stone.box(left + width * (i + 0.5), height, 0, width - 0.012, 0.15, 0.75, dim(stone, 0.9 + 0.1 * rng()));
}
