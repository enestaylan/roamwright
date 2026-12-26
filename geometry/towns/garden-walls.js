/**
 * What stands round and in a walled garden of stone: its wall with a brick plinth, a coping and a pointed gate or a boarded wicket, and the
 * pillared pavilion that closes its long walk. Worker-safe.
 *
 * @level part
 * @module
 */

import { dim } from '../../math/numbers/color.js';

/** How high a garden's wall stands to the underside of its coping, metres. */
export const WALL_H = 3.4;
/** How wide its gate stands open, metres. */
export const GATE = 3.6;

/**
 * The walls and the pavilion of one town's gardens.
 *
 * @param {object} options
 * @param {object} options.shapes Unit shapes (`{ box, cyl6, cyl16, dome16, pyr, sph, taper }`).
 * @param {(hex: number) => number[]} options.color A colour as the builders take it.
 * @param {Function} options.transform A frame of position, size and turn (`TRS`).
 * @param {Function} options.archRing The house kit's ring of stones round an arch.
 * @param {Function} options.facePut The house kit's frame on a wall's face.
 * @param {{ brass: number, pavilionRoof?: 'dome' | 'pyramid' }} options.palette The colour of its finial, and which roof it has.
 * @returns {{ gardenWall: Function, pavilion: Function }} The two builders, which `createTownGarden` passes on.
 */
export function createGardenWalls({ shapes, color, transform, archRing, facePut, palette }) {
  function wallRun(kit, len, x, z, ry, drop, col, stone, brick, height) {
    kit.stone.box(x, -drop - 0.6, z, len, drop + 1, 0.75, brick, ry);
    kit.wall.box(x, 0.4, z, len, height - 0.4, 0.6, col, ry);
    kit.stone.box(x, height, z, len + 0.1, 0.18, 0.8, stone, ry);
  }

  function gardenWall(kit, width, depth, col, stone, brick, drop, postern = false, streetSide = 0, height = WALL_H) {
    const run = (len, x, z, ry) => wallRun(kit, len, x, z, ry, drop, col, stone, brick, height);
    const gate = postern ? 1.2 : GATE;
    const side = (width - gate) / 2;
    for (const s of [-1, 1]) {
      run(side, s * (gate / 2 + side / 2), depth / 2, 0);
      if (s !== streetSide) run(depth, s * (width / 2), 0, Math.PI / 2);
      if (!postern) kit.stone.box(s * (GATE / 2 + 0.5), -drop - 0.6, depth / 2, 1.1, drop + height + 3.5, 1, dim(col, 1.05));
    }
    run(width, 0, -depth / 2, 0);
    if (postern) {
      // A small working garden has a boarded wicket under a stone lintel.
      for (let i = 0; i < 5; i++)
        kit.wood.box(((i - 2) * gate) / 5, -0.15, depth / 2, gate / 5 - 0.012, 2.24, 0.12, dim(brick, 0.55 + (i % 3) * 0.07));
      kit.stone.box(0, 2.09, depth / 2, gate + 0.22, 0.24, 0.68, stone);
      kit.wall.box(0, 2.33, depth / 2, gate, height - 2.33, 0.6, col);
      kit.stone.box(0, height, depth / 2, gate, 0.18, 0.8, stone);
      return;
    }
    archRing(kit.stone, facePut(0, 0, depth / 2), stone, 0, height - 0.2, GATE / 2, 0, 0.3, 0.9, 0.3, shapes.box);
    kit.wall.box(0, height + 2, depth / 2, GATE + 0.6, 0.9, 0.9, col);
  }

  function pavilion(kit, rng, z, col, stone, dome, timber) {
    const width = 11;
    const depth = 6.5;
    const height = 4.2;
    kit.stone.box(0, -0.5, z, width + 1.4, 1.1, depth + 1.4, dim(stone, 0.92));
    for (let k = 0; k < 3; k++) kit.stone.box(0, -0.5, z + depth / 2 + 0.7 + 0.35 * (k + 0.5), 4, 0.6 - k * 0.2, 0.35, stone);
    for (let i = 0; i < 5; i++)
      for (const zz of [z + depth / 2 - 0.4, z - depth / 2 + 0.4]) {
        const x = -width / 2 + 0.5 + i * ((width - 1) / 4);
        kit.wood.add(shapes.cyl6, timber, transform(x, 0.6, zz, 0.32, height - 0.6, 0.32));
        kit.wood.add(shapes.taper, dim(timber, 1.2), transform(x, height - 0.55, zz, 0.75, 0.5, 0.75, 0, Math.PI));
      }
    kit.wood.box(0, height - 0.05, z, width + 0.4, 0.3, depth + 0.4, timber);
    kit.wall.box(0, height + 0.25, z, width + 0.6, 0.35, depth + 0.6, col);
    kit.wall.box(0, height + 0.6, z + depth / 2 + 0.15, width + 0.6, 0.6, 0.3, col);
    if (palette.pavilionRoof === 'pyramid') {
      // A pavilion of a wet land: a pyramid of tile over its eaves in the roof colour, a fired finial at the peak.
      kit.roof.add(shapes.pyr, dome, transform(0, height + 0.5, z, width + 2, 3.4, depth + 2));
      kit.stone.add(shapes.sph, dim(dome, 0.85), transform(0, height + 3.8, z, 0.35, 0.5, 0.35));
      return;
    }
    kit.stone.add(shapes.cyl16, col, transform(0, height + 0.6, z, 4.2, 1.4, 4.2));
    kit.roof.add(shapes.dome16, dome, transform(0, height + 1.95, z, 4.2, 3.6, 4.2));
    kit.stone.add(shapes.sph, color(palette.brass), transform(0, height + 3.7, z, 0.4, 0.6, 0.4));
  }

  return { gardenWall, pavilion };
}
