/**
 * A floor or a flat roof that opens along a fissure and goes down into what is under it: it sags, and the pieces nearest the fissure fall first.
 *
 * ```js
 * import * as THREE from 'three';
 * import { mulberry32 } from 'roamwright/math/numbers/random.js';
 * import { createBreakingFloor } from 'roamwright/rendering/props/breaking-floor.js';
 *
 * const { group, update } = createBreakingFloor({
 *   x: [-2, 2],
 *   z: [-3, 3],
 *   drop: 2.4,
 *   material: new THREE.MeshStandardMaterial({ vertexColors: true }),
 *   random: mulberry32(8),
 *   piece: (builder, wide, deep) => builder.box(0, -0.2, 0, wide, 0.2, deep, [0.4, 0.34, 0.28]),
 * });
 * scene.add(group);
 * update(seconds); // from when it begins to give way
 * ```
 *
 * @level part
 * @need a roof, a floor or a bridge that gives way under someone
 * @module
 */
import { Group } from 'three';
import { GeometryBuilder } from '../../geometry/builder/builder.js';
import { sstep } from '../../math/numbers/scalar.js';

const GRAVITY = 9.8;

/**
 * Makes one, whole and level at y 0 until its time is run.
 *
 * @param {object} floor
 * @param {[number, number]} floor.x - From one side to the other, metres.
 * @param {[number, number]} floor.z
 * @param {number} [floor.across=6] - Pieces along x.
 * @param {number} [floor.along=8] - Pieces along z.
 * @param {(builder: GeometryBuilder, wide: number, deep: number) => void} floor.piece - Builds one about its own middle, its top at y 0.
 * @param {import('three').Material} floor.material
 * @param {(z: number) => number} [floor.fissure] - Where the fissure runs: its x at `z`; down the middle, winding a little, unless given.
 * @param {number} floor.drop - Metres they fall before they lie.
 * @param {number} [floor.sag=0.05] - Metres it sinks before it breaks.
 * @param {() => number} floor.random - Numbers from 0 to 1.
 * @returns {{ group: Group, update: (seconds: number) => void }} The floor, and what puts its pieces where they are so long after it began to go.
 */
export function createBreakingFloor({
  x: [left, right],
  z: [back, front],
  across = 6,
  along = 8,
  piece: build,
  material,
  fissure = z => (left + right) / 2 + 0.35 * Math.sin(z * 2.3),
  drop,
  sag = 0.05,
  random,
}) {
  const group = new Group(),
    wide = (right - left) / across,
    deep = (front - back) / along,
    pieces = [];
  for (let i = 0; i < across; i++)
    for (let j = 0; j < along; j++) {
      const builder = new GeometryBuilder(),
        part = new Group(),
        x = left + (i + 0.5) * wide,
        z = back + (j + 0.5) * deep;
      build(builder, wide * 1.02, deep * 1.02); // each a little into the next, so that no light comes between them while they hold
      builder.mesh(material, part, true);
      group.add(part);
      const start = 0.25 + Math.abs(x - fissure(z)) * 0.75 + random() * 0.25;
      pieces.push({ part, x, z, start, turn: (random() - 0.5) * 1.2, tip: (random() - 0.5) * 0.96 });
    }
  return {
    group,
    update(seconds) {
      for (const { part, x, z, start, turn, tip } of pieces) {
        const fell = Math.min(drop, (GRAVITY / 2) * Math.max(0, seconds - start) ** 2),
          share = fell / drop;
        part.position.set(x, -sag * sstep(0, start, seconds) - fell, z);
        part.rotation.set(turn * share, 0, tip * share);
      }
    },
  };
}
