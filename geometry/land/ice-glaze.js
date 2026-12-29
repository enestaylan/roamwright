/**
 * Ice over rough stone. `iceGlaze` freezes what stood in the hollows of an uneven floor: one level sheet through which the knobs
 * of the rock stand up, broken into plates that have settled a little against one another, their broken edges white. `iceRuns`
 * freezes what ran down a wall: tongues of ice, narrow where the water came out and thick where it gathered, spreading at the
 * foot. Both write into a geometry builder with the colours `createIceMaterial` reads (`[white skin, dirt, stain]`). Pure
 * geometry, worker-safe.
 *
 * ```js
 * iceGlaze(into, { minX: 0, maxX: 8, minZ: 0, maxZ: 8, ground: (x, z) => Math.sin(x) * Math.cos(z) * 0.2, level: 0, seed: 4 });
 * ```
 *
 * @level part
 * @need frozen puddles between the stones of a floor, or ice that ran down a wall
 * @module
 */
import { createNoise } from '../../math/numbers/noise.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { clamp, sstep } from '../../math/numbers/scalar.js';
import { sampleRockSheet } from '../shapes/creased-sheet.js';

/** Default shape of the ice in a floor's hollows. Metres; `tilt` in radians. */
export const ICE_GLAZE = Object.freeze({
  plate: 0.62, // across a plate
  gap: 0.011, // half the way between two plates
  tilt: 0.022, // the most a plate has settled out of level
  drop: 0.016, // and how far it may have sunk
  edge: 0.045, // how far in from its edge a plate is broken white
  white: 0.95, // how white the break is
  frost: [0.1, 0.35], // how white a plate's face is, from the clearest to the whitest
  under: 0.02, // ice this far below the rock everywhere is left out
});

// Cuts a convex polygon by the line halfway to another plate's middle, keeping the side this middle is on.
function cut(polygon, ax, az, bx, bz, gap) {
  const nx = bx - ax,
    nz = bz - az,
    length = Math.hypot(nx, nz) || 1,
    limit = ((bx * bx + bz * bz - ax * ax - az * az) / 2 - gap * length) / length,
    side = p => (p[0] * nx + p[1] * nz) / length - limit,
    out = [];
  for (let i = 0; i < polygon.length; i++) {
    const p = polygon[i],
      q = polygon[(i + 1) % polygon.length],
      sp = side(p),
      sq = side(q);
    if (sp <= 0) out.push(p);
    if (sp < 0 !== sq < 0) {
      const t = sp / (sp - sq);
      out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
    }
  }
  return out;
}

/**
 * Freezes the hollows of a floor.
 * @param {object} builder - A geometry builder with `raw(x, y, z, nx, ny, nz, r, g, b)`.
 * @param {object} floor
 * @param {number} floor.minX - The stretch of floor to glaze, metres.
 * @param {number} floor.maxX
 * @param {number} floor.minZ
 * @param {number} floor.maxZ
 * @param {(x: number, z: number) => number} floor.ground - The rock's height.
 * @param {number | ((x: number, z: number) => number)} floor.level - The height the water stood at when it froze.
 * @param {(x: number, z: number) => number} [floor.dirt] - How much dirt lies in the ice (0 to 1).
 * @param {number} [floor.seed=1]
 * @param {Partial<typeof ICE_GLAZE>} [shape]
 * @returns {number} How many plates were laid.
 */
export function iceGlaze(builder, { minX, maxX, minZ, maxZ, ground, level, dirt = () => 0.15, seed = 1 }, shape = {}) {
  const settings = { ...ICE_GLAZE, ...shape },
    random = mulberry32(seed),
    nx = Math.max(1, Math.round((maxX - minX) / settings.plate)),
    nz = Math.max(1, Math.round((maxZ - minZ) / settings.plate)),
    dx = (maxX - minX) / nx,
    dz = (maxZ - minZ) / nz,
    at = typeof level === 'function' ? level : () => level,
    middles = [];
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) middles.push([minX + (i + 0.12 + 0.76 * random()) * dx, minZ + (j + 0.12 + 0.76 * random()) * dz]);
  let laid = 0;
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const [cx, cz] = middles[j * nx + i],
        settle = random() * settings.drop,
        tiltX = (random() * 2 - 1) * settings.tilt,
        tiltZ = (random() * 2 - 1) * settings.tilt,
        frost = settings.frost[0] + (settings.frost[1] - settings.frost[0]) * random();
      let plate = [
        [Math.max(minX, cx - 2 * dx), Math.max(minZ, cz - 2 * dz)],
        [Math.max(minX, cx - 2 * dx), Math.min(maxZ, cz + 2 * dz)],
        [Math.min(maxX, cx + 2 * dx), Math.min(maxZ, cz + 2 * dz)],
        [Math.min(maxX, cx + 2 * dx), Math.max(minZ, cz - 2 * dz)],
      ];
      for (let b = Math.max(0, j - 2); b <= Math.min(nz - 1, j + 2); b++)
        for (let a = Math.max(0, i - 2); a <= Math.min(nx - 1, i + 2); a++)
          if (a !== i || b !== j) plate = cut(plate, cx, cz, ...middles[b * nx + a], settings.gap);
      if (plate.length < 3) continue;
      const y = (x, z) => at(x, z) - settle + (x - cx) * tiltX + (z - cz) * tiltZ,
        inner = plate.map(([x, z]) => {
          const far = Math.hypot(x - cx, z - cz),
            k = Math.max(0.3, 1 - settings.edge / Math.max(far, 1e-3));
          return [cx + (x - cx) * k, cz + (z - cz) * k];
        });
      if (y(cx, cz) < ground(cx, cz) - settings.under && plate.every(([x, z]) => y(x, z) < ground(x, z) - settings.under)) continue;
      laid++;
      const put = ([x, z], white, lower = 0) => builder.raw(x, y(x, z) - lower, z, -tiltX, 1, -tiltZ, white, dirt(x, z), 0),
        middle = [cx, cz];
      for (let k = 0; k < plate.length; k++) {
        const next = (k + 1) % plate.length;
        put(middle, frost);
        put(inner[k], frost);
        put(inner[next], frost);
        // the edge falls away into the crack, white where it broke
        put(inner[k], frost);
        put(plate[k], settings.white, 0.012);
        put(plate[next], settings.white, 0.012);
        put(inner[k], frost);
        put(plate[next], settings.white, 0.012);
        put(inner[next], frost);
      }
    }
  return laid;
}

/**
 * Freezes tongues of ice on a wall. A run is told by its foot; the wall's face is `wall(along, height)`, how far it stands out of
 * its own plane there, and `place` puts a point of that plane in the world.
 * @param {object} builder - A geometry builder with `raw(x, y, z, nx, ny, nz, r, g, b)`.
 * @param {object} wall
 * @param {{ along: number, top: number, width: number, thick: number }[]} wall.runs - Each run: metres along the wall, how high
 *   it starts, how wide it is at its widest and how far it stands off the rock.
 * @param {(along: number, height: number) => number} wall.face - Metres the rock stands out of the wall's plane.
 * @param {(along: number, height: number, out: number) => number[]} wall.place - A point in the world, [x, y, z].
 * @param {boolean} [wall.inside=false] - Set when `place` turns the wall over (its triangles would face into the rock).
 * @param {number} [wall.seed=1]
 */
export function iceRuns(builder, { runs, face, place, inside = false, seed = 1 }) {
  const { fbm } = createNoise(seed);
  runs.forEach(({ along, top, width, thick }, i) => {
    // it leans one way and back once on its way down, no more
    const wander = h => 0.35 * Math.min(width, 0.6) * (fbm((h / top) * 1.3 + i * 9.1, i * 3.7, 2, 0) - 0.5) * 2,
      // broader as it comes down, and out over the floor at its foot
      wide = h => width * (0.66 + 0.34 * sstep(1, 0.25, h / top)) * (1 + 0.4 * sstep(0.35, 0, h)),
      // it sprang from a seam, no two threads of it at one height
      spring = u => top * (0.55 + 0.45 * Math.sqrt(Math.max(0, 1 - (2 * u - 1) ** 2))) * (0.72 + 0.5 * fbm(u * 3.1 + i * 5.3, 2.7, 2, 0)),
      ribs = (u, h) => 0.72 + 0.28 * Math.cos(u * Math.PI * 5 + 3 * fbm(h * 0.4, i * 2.3 + u, 2, 0));
    sampleRockSheet(
      builder,
      10,
      Math.max(6, Math.round(top * 5)),
      (u, v) => {
        const h = v * spring(u),
          across = (u - 0.5) * wide(h),
          round = Math.sqrt(Math.max(0, 1 - (2 * u - 1) ** 2)),
          a = along + wander(h) + across,
          bulge = thick * round * (0.4 + 0.6 * sstep(1, 0.2, v)) * sstep(1, 0.8, v) * (1 + 1.1 * sstep(0.3, 0, h)) * ribs(u, h);
        return place(a, h, face(a, h) - 0.03 * (1 - round) + bulge);
      },
      (u, v) => [clamp(0.25 + 0.35 * fbm(u * 3 + i, v * top * 1.3, 2, 0) + 0.5 * sstep(0.12, 0, v), 0, 1), 0.12, 0],
      { inside, crease: 0.2 },
    );
  });
}
