// A lime-rendered garden wall in the house kit. The broken render and the exposed stone tile the
// same face: only the thickness of the missing plaster separates the two surfaces.
import { ShapeUtils, Vector2 } from 'three';
import { dim } from '../math/color.js';

const FACE = 0.3, // half the wall thickness in metres
  BED = FACE - 0.018; // a lime coat and its rough base coat

/** Builds a garden wall along local x, with its weathered street face toward +z. */
export function gardenBoundary(kit, { length, height, drop, plaster, stone, rng }) {
  const left = -length / 2,
    right = length / 2,
    foot = -drop - 0.6;
  const weather = y => dim(plaster, 0.63 + 0.37 * Math.min(1, Math.max(0, (y + 0.05) / 1.05)));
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

  // Rain splash strips small islands of render near the foot. Higher losses are rarer and smaller.
  // All holes end inside their band, leaving intact plaster between them and down to the ground.
  function renderBand(bottom, top, low) {
    const rim = [new Vector2(left, bottom), new Vector2(right, bottom), new Vector2(right, top), new Vector2(left, top)];
    const chips = [];
    for (let x = left + 0.52 + rng(); x < right - 0.5; ) {
      const radius = low ? 0.14 + rng() * 0.33 : 0.055 + rng() * 0.1;
      const rise = radius * (0.4 + rng() * 0.52);
      const cy = low ? 0.05 + rng() * 0.6 : bottom + 0.24 + rng() * (top - bottom - 0.48);
      const outline = [];
      const points = 11 + Math.floor(rng() * 8);
      for (let i = 0; i < points; i++) {
        const angle = ((i + 0.42 * rng()) * 2 * Math.PI) / points;
        const rough = 0.65 + 0.35 * rng();
        outline.push(new Vector2(x + radius * rough * Math.cos(angle), cy + rise * rough * Math.sin(angle)));
      }
      chips.push(outline);
      // A broken coat has an ochre fracture edge down to the rubble. The inset stone keeps the
      // house kit's world-space texture coordinates across every opening.
      for (let i = 0; i < points; i++) {
        const a = outline[i],
          b = outline[(i + 1) % points];
        const inner = p => [x + (p.x - x) * 0.96, cy + (p.y - cy) * 0.96, BED];
        const ia = inner(a),
          ib = inner(b);
        const dx = b.x - a.x,
          dy = b.y - a.y;
        const nx = dy * (BED - FACE),
          ny = dx * (FACE - BED),
          nz = dx * (ia[1] - a.y) - dy * (ia[0] - a.x);
        const span = Math.hypot(nx, ny, nz);
        quad(kit.wall, [[a.x, a.y, FACE], [b.x, b.y, FACE], ib, ia], [nx / span, ny / span, nz / span], dim(plaster, 0.79));
        for (const point of [ia, ib, [x, cy, BED]]) kit.rubble.raw(...point, 0, 0, 1, ...stone);
      }
      x += low ? 0.95 + rng() * 2 : 2.4 + rng() * 4.2;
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
