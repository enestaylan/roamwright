/**
 * A stream of shapes that pours over the ground for a while and is gone: shadows before an army, blown husks, a run of rats. Each
 * shape sets out a little after the first, skims the ground at its own pace, swaying, and shrinks away at the end of its way. All
 * are one instanced draw.
 *
 * ```js
 * const step = createGroundStream({ geometry, material, parent: scene, ground: groundAt, random: mulberry32(3), x: 20, z: -50, width: 40, count: 30, start: 10, end: 40 });
 * step(seconds); // each frame
 * ```
 *
 * @level part
 * @need shadows, rats or husks that pour over the ground and are gone
 * @module
 */

import * as THREE from 'three';
import { TRS } from '../../geometry/builder/primitives.js';
import { sstep } from '../../math/numbers/scalar.js';

const LAG = 3.9, // seconds the last of them sets out after the first, most of them soon
  FRONT = [0.56, 0.19], // seconds the front's waves are early or late, and how close they come, radians a metre
  SWAY = 1.8, // metres they swing to either side, and radians a second
  BOB = 0.17, // metres they rise and fall
  GROWN = 0.7, // seconds until one is at its full size
  SHRINK = 11, // metres before the end of its way over which one shrinks to nothing
  STRETCH = [1.04, 0.23], // how long each is drawn out along its way, and how much that beats
  TURN = 0.28; // radians they turn as they sway

const unlit = opacity =>
  new THREE.MeshBasicMaterial({
    ...{ vertexColors: true, side: THREE.DoubleSide },
    ...(opacity < 1 && { transparent: true, opacity, depthWrite: false }),
  });

/**
 * Lays a stream in a group. It runs along +z and is hidden until its time comes.
 *
 * @param {object} options
 * @param {THREE.BufferGeometry} options.geometry The shape that runs, its front toward +z.
 * @param {THREE.Material} [options.material] Its vertex colours, unlit, unless told.
 * @param {number} [options.opacity=1] Of that: less for glass-thin shapes.
 * @param {THREE.Object3D} options.parent The group it is put in, with no turn or shift of its own.
 * @param {(x: number, z: number) => number} options.ground The ground's height, metres.
 * @param {() => number} options.random Gives the next number from 0 to 1 (`mulberry32`).
 * @param {number} options.x The middle of the line they set out from, metres.
 * @param {number} options.z
 * @param {number} options.width How long that line is, metres.
 * @param {number} options.count How many run.
 * @param {number} options.start The second it begins, by the clock given to what is returned.
 * @param {number} options.end The second it is gone.
 * @param {number} [options.way=122] How far each runs, metres.
 * @param {[number, number]} [options.speed] The slowest, metres a second, and how much faster the fastest is.
 * @param {[number, number]} [options.size] The smallest, and how much larger the largest is.
 * @param {number} [options.lift=0.29] Metres they are carried over the ground.
 * @returns {(t: number) => void} Steps the stream to the second `t`. It allocates nothing.
 */
export function createGroundStream({
  geometry,
  opacity = 1,
  material = unlit(opacity),
  parent,
  ground,
  random,
  x,
  z,
  width,
  count,
  start,
  end,
  way = 122,
  speed = [8.7, 3.2],
  size = [0.68, 0.62],
  lift = 0.29,
}) {
  const stream = new THREE.InstancedMesh(geometry, material, count),
    runners = [];
  for (let i = 0; i < count; i++) {
    const across = width * (random() - 0.5);
    runners.push({
      x: x + across,
      delay: LAG * random() ** 2 + FRONT[0] * Math.sin(across * FRONT[1]),
      speed: speed[0] + speed[1] * random(),
      phase: random() * 6.28,
      size: size[0] + size[1] * random(),
    });
  }
  stream.visible = false;
  stream.frustumCulled = false; // it runs far from where its geometry's own bounds lie
  stream.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  parent.add(stream);
  return t => {
    stream.visible = t > start && t < end;
    if (!stream.visible) return;
    let shown = 0;
    for (let i = 0; i < count; i++) {
      const runner = runners[i],
        age = t - start - runner.delay,
        gone = age * runner.speed;
      if (age <= 0 || gone > way) continue;
      const sway = age * SWAY + runner.phase,
        u = runner.x + SWAY * Math.sin(sway),
        v = z + gone,
        scale = runner.size * sstep(0, GROWN, age) * (1 - sstep(way - SHRINK, way, gone)),
        y = ground(u, v) + lift + BOB * Math.sin(2 * sway);
      stream.setMatrixAt(
        shown++,
        TRS(u, y, v, scale, scale, scale * (STRETCH[0] + STRETCH[1] * Math.sin(sway * 3)), TURN * Math.cos(sway)),
      );
    }
    stream.count = shown;
    stream.instanceMatrix.needsUpdate = true;
  };
}
