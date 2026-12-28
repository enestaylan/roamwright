/**
 * A town on a far shore, in two draws: blocks of a coarse grid for its roofs and walls, and a point of light to each lamp, a pixel or two wide
 * however far off it is, lit as the night comes. The rows are those `outlineTown` (geometry/towns/roof-cells.js) makes of a built town.
 *
 * ```js
 * import * as THREE from 'three';
 * import { createFarTown } from 'roamwright/rendering/towns/far-town.js';
 *
 * const night = { value: 1 },
 *   town = createFarTown({
 *     roofs: [[0, 0, 12, 0], [1, 0, 7, 1]],
 *     lamps: [[3, 14.5, 6]],
 *     colours: [[0.6, 0.5, 0.36], [0.4, 0.3, 0.2]],
 *     origin: { x: 900, z: -400 },
 *     ground: () => 4,
 *     material: new THREE.MeshLambertMaterial({ vertexColors: true }),
 *     night,
 *   });
 * new THREE.Scene().add(town.blocks, town.lights);
 * town.tick(); // once a frame
 * ```
 *
 * @level place
 * @need a town seen across a strait or a plain, by day and by night
 * @module
 */
import { AdditiveBlending, BufferGeometry, Float32BufferAttribute, Points, PointsMaterial } from 'three';
import { GeometryBuilder } from '../../geometry/builder/builder.js';

const ROOTED = 2, // metres a block goes into the ground, so that none hangs over a slope
  UNLIT = 0.02; // of the night: with less than this no lamp is drawn

/**
 * Raises its blocks: one mesh that casts no shadow.
 * @param {object} options As {@link createFarTown}'s.
 * @returns {import('three').Mesh}
 */
function farBlocks({ roofs, colours, origin, ground, material, cell }) {
  const blocks = new GeometryBuilder();
  for (const [i, j, height, colour] of roofs) {
    const x = origin.x + (i + 0.5) * cell,
      z = origin.z + (j + 0.5) * cell;
    blocks.box(x, ground(x, z) - ROOTED, z, cell, height + ROOTED, cell, colours[colour]);
  }
  return blocks.mesh(material, null, false);
}

/**
 * Raises its lamps: points of one size on the screen, added to what is behind them.
 * @param {object} options As {@link createFarTown}'s.
 * @returns {import('three').Points}
 */
function farLamps({ lamps, origin, ground, light, pixels }) {
  const positions = lamps.flatMap(([dx, dz, height]) => {
      const x = origin.x + dx,
        z = origin.z + dz;
      return [x, ground(x, z) + height, z];
    }),
    geometry = new BufferGeometry().setAttribute('position', new Float32BufferAttribute(positions, 3)),
    look = { color: light, size: pixels, sizeAttenuation: false, transparent: true, blending: AdditiveBlending, depthWrite: false };
  return new Points(geometry, new PointsMaterial(look));
}

/**
 * Makes one.
 *
 * @param {object} options
 * @param {number[][]} options.roofs Its blocks: [column, row, height in metres, colour's index].
 * @param {number[][]} [options.lamps=[]] Its lamps: [metres along x and along z from the town's middle, metres over the ground there].
 * @param {number[][]} options.colours The linear colours the blocks have.
 * @param {{ x: number, z: number }} options.origin The town's middle in the world, metres.
 * @param {(x: number, z: number) => number} options.ground The ground's height, metres.
 * @param {import('three').Material} options.material What the blocks are drawn with; it reads their colours.
 * @param {{ value: number }} options.night How much of the night has come, 0 to 1, read at each tick.
 * @param {number} [options.cell=14] The side of a block, metres, as the rows were told by.
 * @param {number} [options.light=0xffc88b] The lamps' colour, sRGB.
 * @param {number} [options.pixels=1.5] How many pixels wide a lamp is.
 * @returns {{ blocks: import('three').Mesh, lights: import('three').Points, tick: () => void }} To be added where the world is
 *   drawn; `tick` lights the lamps with the night, once a frame.
 */
export function createFarTown({ lamps = [], night, cell = 14, light = 0xffc88b, pixels = 1.5, ...town }) {
  const blocks = farBlocks({ ...town, cell }),
    lights = farLamps({ ...town, lamps, light, pixels });
  function tick() {
    lights.visible = night.value > UNLIT;
    lights.material.opacity = night.value;
  }
  return { blocks, lights, tick };
}
