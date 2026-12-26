/**
 * What lies behind the glass of a car's lamps: projecting lenses in their rings, the strip that burns by day, the lamps for turning,
 * and at the rear the bars of light behind the red. Worker-safe.
 *
 * @level part
 * @module
 */

import { TAU } from '../../math/numbers/scalar.js';
import { round } from './vehicle-drawings.js';
import { VEHICLE_FACE } from './vehicle-mesh.js';
import { addTube } from './vehicle-parts.js';

const { beam, daylight, turn, tail, brake, reverse, bright, dark, bowl } = VEHICLE_FACE;

/**
 * Finds places on a body by the way round its corner and the height, as lamps are drawn.
 *
 * @param {ReturnType<typeof import('../meshes/cut-shell.js').createCutShell>} shell The body.
 * @param {'front' | 'rear'} end Which end.
 * @param {number} length The body's length, metres.
 * @returns {(far: number, y: number) => import('../meshes/cut-shell.js').ShellPoint} The place.
 */
function roundTheCorner(shell, end, length) {
  return (far, y) => {
    const miss = p => [round(p, end === 'rear' ? length : 0) - far, p.y - y],
      p = shell.find(end, miss);
    return Math.hypot(...miss(p)) < 2e-3 ? p : shell.find('side', miss);
  };
}

/**
 * Fills the housings of a car's lamps.
 *
 * @param {import('./vehicle-mesh.js').VehicleMesh} mesh What it is added to.
 * @param {object} o
 * @param {ReturnType<typeof import('../meshes/cut-shell.js').createCutShell>} o.shell The body.
 * @param {number} o.length Its length, metres.
 * @param {(p: object, half: number, sink?: number) => number[]} o.lay Where a place of the shell comes to lie, so deep under the skin.
 * @param {object} o.drawn The kind's numbers: `beams`, `[far round, height, radius]` of each projecting lens; `strips`, lines of
 *   `[far round, height]` for the daylight; `tails`, `brakes`, `turns` and `reverses` the same at the rear.
 */
export function addLamps(mesh, { shell, length, lay, drawn }) {
  const ahead = roundTheCorner(shell, 'front', length),
    behind = roundTheCorner(shell, 'rear', length),
    // the places of a line, close enough to follow the skin
    line = (find, points, half, sink) =>
      points.flatMap(([far, y], i) => {
        const next = points[i + 1];
        if (!next) return [lay(find(far, y), half, sink)];
        const n = Math.max(1, Math.round(Math.hypot(next[0] - far, next[1] - y) / 0.045));
        return Array.from({ length: n }, (_, k) => lay(find(far + ((next[0] - far) * k) / n, y + ((next[1] - y) * k) / n), half, sink));
      });
  for (const half of [1, -1]) {
    for (const [far, y, radius] of drawn.beams) {
      const at = lay(ahead(far, y), half, 0.05),
        ring = (size, off, n = 20) =>
          Array.from({ length: n + 1 }, (_, i) => [
            at[0] + Math.cos((i / n) * TAU) * size,
            at[1] + Math.sin((i / n) * TAU) * size,
            at[2] + off,
          ]);
      mesh.grid(
        [ring(radius * 1.32, -0.03), ring(radius * 1.32, 0.012), ring(radius * 1.22, 0.016), ring(radius * 1.02, -0.004)],
        i => (i ? bright : bowl),
        true,
        true,
      );
      mesh.grid(
        [ring(radius * 1.02, -0.004), ring(radius * 0.86, 0.008), ring(radius * 0.55, 0.017), ring(0, 0.022)],
        () => beam,
        true,
        true,
        (i, j) => [0, Math.cos((j / 20) * TAU) * [1, 0.86, 0.55, 0][i], Math.sin((j / 20) * TAU) * [1, 0.86, 0.55, 0][i]],
      );
    }
    for (const strip of drawn.strips) addTube(mesh, line(ahead, strip, half, 0.022), { thick: 0.0075, face: daylight, round: 6 });
    for (const [name, face] of [
      ['frontTurns', turn],
      ['tails', tail],
      ['brakes', brake],
      ['turns', turn],
      ['reverses', reverse],
    ])
      for (const strip of drawn[name] ?? [])
        addTube(mesh, line(name === 'frontTurns' ? ahead : behind, strip, half, 0.016), {
          thick: name === 'tails' ? 0.008 : 0.013,
          face,
          round: 6,
        });
    // a dark shelf parts the housing, as deep as the lenses
    if (drawn.shelf) addTube(mesh, line(ahead, drawn.shelf, half, 0.05), { thick: 0.01, face: dark, round: 4 });
  }
}
