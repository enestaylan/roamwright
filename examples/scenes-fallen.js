/**
 * People who lie or kneel for good, for the scenes page: figures fixed in one attitude, with no bones to move.
 * @module
 */

import * as THREE from 'three';
import { FIGURE_ATTITUDES, GeometryBuilder, createBloodPool, geometryOf, placePosedFigures, posedFigureGeometry } from 'roamwright';

// The fallen of an earlier fight at the back of the scenes page's courtyard, figures fixed in their attitudes and drawn as plain
// instanced geometry with no bones to move: two soldiers thrown down on their backs, a comrade on one knee beside the first,
// and a stone monument of a man with one arm raised, on a plinth, facing them.
const STONE_TONE = [0.55, 0.52, 0.48],
  PLINTH_COLOR = [0.58, 0.55, 0.49],
  MONUMENT = { x: 0.9, z: -6.2, width: 1.2, height: 0.5 },
  BACK = 0.13; // metres from a man's back to the middle of his body, where one lying on his back is placed

/**
 * Adds them to `parent`: people's bodies from the page's figure builder and assembler, in its figures' material and palettes.
 *
 * @param {object} options
 * @param {Function} options.groundAt The ground's height.
 * @param {Function} options.buildBody Builds a person's body.
 * @param {Function} options.assembleFigure Puts it on bones.
 * @param {number} options.seed Which people.
 * @param {number[]} options.tunics The colours of their clothes.
 * @param {number[]} options.cloaks And of their cloaks.
 * @param {Function} options.pick Chooses one of a list.
 */
export function addFallen({ parent, groundAt, buildBody, assembleFigure, material, seed, tunics, cloaks, pick }) {
  const stone = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
  const posed = (look, attitude, options = {}) => {
    const body = level => {
      const built = buildBody(look, seed + 5, level);
      return { ...built, geo: geometryOf(built.parts) };
    };
    return posedFigureGeometry(assembleFigure(look, 'human', body(1), options.fine ? body(0) : null), attitude, options);
  };
  // on his back (a pitch of a quarter turn back), a limb thrown back lying flat on the ground; and upright, his lowest point on
  // the floor
  const lying = (x, z, yaw) => [x, groundAt(x, z) + BACK, z, yaw, -Math.PI / 2],
    upright = (geometry, x, z, yaw, floor = groundAt(x, z)) => [x, floor - geometry.boundingBox.min.y, z, yaw, 0];
  const soldier = (c1, cloak) => ({
      h: 1.0,
      w: 1.0,
      skin: 0xb98d6c,
      hair: 0x2f2318,
      hairStyle: 'short',
      garb: 'leather',
      c1,
      c2: 0x2b2520,
      cloak,
    }),
    first = posed(soldier(tunics[(pick + 3) % tunics.length], cloaks[(pick + 3) % cloaks.length]), FIGURE_ATTITUDES.sprawled),
    second = posed(soldier(tunics[pick % tunics.length], 0), FIGURE_ATTITUDES.reaching),
    comrade = posed(
      { h: 1.02, w: 1.0, skin: 0xc9a382, hair: 0x3b2c1e, hairStyle: 'long', garb: 'armour', c1: 0x4a4a48, c2: 0x2b2520, beard: 1 },
      FIGURE_ATTITUDES.praying,
    ),
    monument = posed(
      { h: 1.05, w: 1.0, skin: 0x9a8a78, hair: 0x5a5048, hairStyle: 'long', garb: 'robe', c1: 0x6a5a4a, c2: 0x3a3228 },
      FIGURE_ATTITUDES.reaching,
      { tone: STONE_TONE, fine: true },
    );
  // the first lies with his head toward the duel; his comrade kneels at his side, facing his chest
  placePosedFigures(parent, first, material, [lying(-1.4, -7.0, 3.64)]);
  placePosedFigures(parent, second, material, [lying(0.8, -9.0, 2.4)]);
  placePosedFigures(parent, comrade, material, [upright(comrade, -2.1, -6.0, 2.07)]);
  const { bloodPool } = createBloodPool();
  for (const [bx, bz, sx, sz, rough] of [
    [-1.4, -7.0, 0.68, 0.56, 0.14],
    [0.8, -9.0, 0.52, 0.44, 0.58],
  ]) {
    const pool = bloodPool(rough);
    pool.position.set(bx, groundAt(bx, bz) + 0.015, bz);
    pool.scale.set(sx, 1, sz);
    parent.add(pool);
  }
  const floor = groundAt(MONUMENT.x, MONUMENT.z),
    plinth = new GeometryBuilder();
  plinth.box(MONUMENT.x, floor, MONUMENT.z, MONUMENT.width, MONUMENT.height, MONUMENT.width, PLINTH_COLOR);
  plinth.mesh(stone, parent, true);
  placePosedFigures(parent, monument, stone, [upright(monument, MONUMENT.x, MONUMENT.z, Math.PI, floor + MONUMENT.height)]);
}
