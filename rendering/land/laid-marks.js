/**
 * Marks laid on the ground or on a wall while a scene is shown: flat shapes one can see through (a shadow drawn by hand, a burn, the dark of an
 * opening), and lines that are drawn before one's eyes (a finger in the sand, a dagger on a wall, chalk on a floor).
 *
 * ```js
 * import { createDrawnLine, createLaidShapes } from 'roamwright/rendering/land/laid-marks.js';
 *
 * scene.add(createLaidShapes([[[0, 0], [0.4, -0.1], [0.5, 0.2], [0.1, 0.1]]], { color: 0x140e10, opacity: 0.55, up: 0.012 }));
 * const hull = [[-0.2, 0, 0], [0, 0, 0.1], [0.2, 0, 0]], mast = [[0, 0, 0.1], [0, 0, -0.2]];
 * const { mesh, drawStrokes } = createDrawnLine([hull, mast], { thick: 0.02, color: 0x77603f, ridge: { color: 0xd9c39a } });
 * scene.add(mesh);
 * drawStrokes(1.5); // the hull, and half of the mast
 * ```
 *
 * @level part
 * @need a drawn shadow, a burn, a dark opening, or a line drawn in the sand or on a wall while somebody watches
 * @module
 */
import { Color, DoubleSide, Mesh, MeshBasicMaterial } from 'three';
import { laidOutlines } from '../../geometry/shapes/laid-outlines.js';
import { drawnLine, finerStroke } from '../../geometry/shapes/drawn-line.js';

/**
 * Lays flat shapes as one mesh of its own material: change `mesh.material.opacity` or `.color` to let it come, glow and fade.
 *
 * @param {number[][][]} outlines As `laidOutlines` takes them.
 * @param {object} [options] `up`, `each` and `stands` as `laidOutlines` takes them, and:
 * @param {number} [options.color=0x140e10]
 * @param {number} [options.opacity=1]
 * @returns {Mesh} Seen from both sides, unlit; it hides nothing behind it and casts no shadow.
 */
export function createLaidShapes(outlines, { color = 0x140e10, opacity = 1, ...laid } = {}) {
  const material = new MeshBasicMaterial({ color, opacity, transparent: true, depthWrite: false, fog: false, side: DoubleSide });
  return new Mesh(laidOutlines(outlines, laid), material);
}

const linear = color => new Color(color).toArray();

/**
 * A line to be drawn stroke by stroke. Nothing of it is seen until it is told.
 *
 * @param {number[][][]} told The strokes, as `drawnLine` takes them; so are `thick`, `faces`, `ledge`, `over` and `ridge`, whose `color` is 0xrrggbb here.
 * @param {object} [options]
 * @param {number} [options.color=0x2a1c12]
 * @param {number} [options.step] The longest stretch that appears at once, metres; four times its breadth, if not said.
 * @param {import('three').Material} [options.material] What it is drawn with, its colours those of the corners; unlit, if not said.
 * @returns {{ mesh: Mesh, draw: (share: number) => void, drawStrokes: (many: number) => void }} `draw` shows a share of its whole length, from 0
 *   to 1; `drawStrokes` so many strokes, 2.5 for two and half the third.
 */
export function createDrawnLine(told, { color = 0x2a1c12, ridge, step, material, ...line } = {}) {
  const strokes = told.map(points => finerStroke(points, step ?? (line.thick ?? 0.02) * 4)),
    geometry = drawnLine(strokes, { ...line, color: linear(color), ridge: ridge && { ...ridge, color: linear(ridge.color) } }),
    mesh = new Mesh(geometry, material ?? new MeshBasicMaterial({ vertexColors: true, fog: false })),
    // how far along the line each stretch between two points ends, and how many corners there are to it
    stretches = strokes.flatMap((points, stroke) =>
      points.slice(1).map((point, i) => ({ stroke, long: Math.hypot(...point.map((v, k) => v - points[i][k])) })),
    ),
    each = geometry.index.count / stretches.length,
    whole = stretches.reduce((sum, { long }) => sum + long, 0),
    to = metres => {
      let drawn = 0;
      for (const { long } of stretches) {
        if (metres <= long) break;
        metres -= long;
        drawn++;
      }
      // a stretch is one straight ribbon: it is there once the hand is halfway along it
      if (drawn < stretches.length && metres > stretches[drawn].long / 2) drawn++;
      geometry.setDrawRange(0, drawn * each);
    },
    ends = strokes.map((_, stroke) => stretches.reduce((sum, stretch) => sum + (stretch.stroke <= stroke ? stretch.long : 0), 0));
  to(0);
  return {
    mesh,
    draw: share => to(Math.max(0, Math.min(1, share)) * whole),
    drawStrokes(many) {
      const at = Math.max(0, Math.min(strokes.length, many)),
        done = Math.floor(at),
        before = done ? ends[done - 1] : 0;
      to(done === strokes.length ? whole : before + (at - done) * (ends[done] - before));
    },
  };
}
