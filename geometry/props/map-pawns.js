/**
 * The carved pieces that stand for armies on a commander's map table: a foot regiment, a body of horse with a horse's head and neck, and a commander, each
 * turned and carved on a moulded plinth.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
 * import { carvedPawn } from 'roamwright/geometry/props/map-pawns.js';
 *
 * const pieces = new GeometryBuilder();
 * carvedPawn(pieces, { origin: [0, 0.8, 0], kind: 'cavalry', height: 0.165, color: [0.24, 0.07, 0.05], yaw: 0.2 });
 * ```
 *
 * @level part
 * @need carved pieces for armies on a map, or pawns of a game of war
 * @module
 */
import { revolveProfile, vesselHandle } from '../shapes/lathed-vessel.js';

/**
 * One piece.
 *
 * @param {object} builder What it is built into: a geometry builder.
 * @param {object} piece
 * @param {number[]} piece.origin Its foot on the table, `[x, y, z]`, metres.
 * @param {'infantry' | 'cavalry' | 'command'} piece.kind A body of foot, a body of horse, or a commander.
 * @param {number} piece.height Metres.
 * @param {number[]} piece.color Linear RGB.
 * @param {number} [piece.yaw=0] Its turn, radians.
 */
export function carvedPawn(builder, { origin, kind, height, color, yaw = 0 }) {
  const foot = height * 0.34,
    dark = [color[0] * 0.72, color[1] * 0.72, color[2] * 0.72];
  if (kind === 'command') {
    revolveProfile(
      builder,
      [
        [0, 0],
        [foot * 1.05, 0],
        [foot * 1.08, height * 0.12],
        [foot * 0.78, height * 0.22],
        [foot * 0.48, height * 0.62],
        [foot * 0.72, height * 0.74],
        [foot * 0.56, height * 0.86],
        [foot * 0.82, height * 0.96],
        [0, height],
      ],
      { origin, yaw, segments: 12, color: ring => (ring < 0.25 ? dark : color) },
    );
    return;
  }
  if (kind === 'cavalry') {
    revolveProfile(
      builder,
      [
        [0, 0],
        [foot, 0],
        [foot * 1.02, height * 0.14],
        [foot * 0.72, height * 0.26],
        [foot * 0.52, height * 0.52],
        [0, height * 0.58],
      ],
      { origin, yaw, segments: 10, color: dark },
    );
    // Curved neck and horse-head crest rising from the turned pedestal.
    vesselHandle(builder, origin, {
      yaw,
      spine: [
        [-foot * 0.12, height * 0.48],
        [-foot * 0.24, height * 0.76],
        [foot * 0.08, height * 0.94],
        [foot * 0.42, height * 0.82],
      ],
      tubeRadius: foot * 0.32,
      color,
      sides: 6,
    });
    return;
  }
  // Infantry cohort piece: moulded octagonal plinth + tapered shield-wall body.
  revolveProfile(
    builder,
    [
      [0, 0],
      [foot * 0.98, 0],
      [foot, height * 0.15],
      [foot * 0.74, height * 0.25],
      [foot * 0.64, height * 0.72],
      [foot * 0.76, height * 0.84],
      [foot * 0.42, height * 0.96],
      [0, height],
    ],
    { origin, yaw, segments: 8, staves: true, color: ring => (ring < 0.24 ? dark : color) },
  );
}
