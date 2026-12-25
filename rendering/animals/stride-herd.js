/**
 * Hundreds of one beast in a few draws, each as fine as its distance asks: a figure is baked standing and at the moments of its stride in every one of its skins, and each of the
 * herd is an instance of one of them (rendering/animals/frame-beasts.js).
 *
 * ```js
 * import * as THREE from 'three';
 * import { saurianAtOnce } from 'roamwright/geometry/animals/saurian-body.js';
 * import { SAURIAN_MANNERS, THEROPOD } from 'roamwright/geometry/animals/saurian-builds.js';
 * import { saurianMoment } from 'roamwright/motion/animals/saurian-pose.js';
 * import { creatureMaterial } from 'roamwright/rendering/animals/creature-material.js';
 * import { createSaurianFigure } from 'roamwright/rendering/animals/saurian-figure.js';
 * import { createStrideHerd } from 'roamwright/rendering/animals/stride-herd.js';
 *
 * const herd = createStrideHerd({
 *   skins: async () => [2, 1].map(level => saurianAtOnce(THEROPOD, { level })), // from the finest to the lightest
 *   figureOf: (far, near) =>
 *     createSaurianFigure({ build: THEROPOD, manner: SAURIAN_MANNERS.theropod, prepared: [far, near], material: creatureMaterial(true) }),
 *   momentOf: ({ rig }, phase, moving) => saurianMoment(rig, phase, moving),
 *   stride: 3.1,
 *   from: [0, 12],
 *   camera,
 *   warmShaders: () => Promise.resolve(),
 *   material: () => creatureMaterial(true),
 * });
 * await herd.ready();
 * const herdOf800 = herd.make(new THREE.Group(), 800); // rendering/animals/frame-beasts.js says how each is put in its place
 * ```
 *
 * @level place
 * @need an army or a herd of great beasts, hundreds of them
 * @module
 */
import * as THREE from 'three';
import { bakeStrideFrames } from '../bodies/posed-skin.js';
import { createFrameBeasts, packFrames } from './frame-beasts.js';

const noBreath = async () => {};

/**
 * Tells of a herd; nothing is made until it is readied.
 *
 * @param {object} options
 * @param {() => Promise<object[]>} options.skins Makes its skins, from the finest to the lightest: an even number of them.
 * @param {(far: object, near: object) => object} options.figureOf Puts two skins on a skeleton: `mesh` the finer and `lo` the other, on one `group`.
 * @param {(figure: object, phase: number, moving: boolean) => void} options.momentOf Sets a figure's bones as it stands, or at `phase` of its stride.
 * @param {number} options.stride Metres one full stride carries it.
 * @param {number[]} options.from Metres from which each skin is worn, as many as there are skins.
 * @param {() => number} [options.most] How many wear the finest at once; the rest wear the next one. As many as are near if not given.
 * @param {number} [options.plain=65] Metres from which its hide is a plain one in its own colours: its scales are less than a pixel there.
 * @param {number} [options.moments=8] Moments baked round a stride.
 * @param {THREE.Camera} options.camera The eye.
 * @param {Function} options.warmShaders Readies the materials before they are first drawn.
 * @param {() => THREE.Material} options.material What those near are drawn in, a hide of a posed skin.
 * @param {string} [options.name='stride-herd'] What its meshes are called.
 * @returns {{ ready: (breathe?: () => Promise<void>) => Promise<void>, make: (group: THREE.Group, count: number) => Function }} `ready` bakes it, once, a step at a time, with
 *   `breathe` between them; `make` then puts `count` of them into a group and gives what moves each.
 */
export function createStrideHerd({ skins, figureOf, momentOf, stride, from, most, plain = 65, moments = 8, ...drawn }) {
  const { camera, warmShaders, material, name = 'stride-herd' } = drawn;
  let levels = null,
    baking = null,
    makeBeasts = null;

  async function bake(breathe) {
    const made = await skins(),
      frames = [];
    const figures = [];
    for (let i = 0; i < made.length; i += 2) {
      await breathe();
      figures.push(figureOf(made[i + 1], made[i]));
    }
    await breathe();
    for (const figure of figures)
      for (const mesh of [figure.mesh, figure.lo]) {
        const pose = (phase, moving) => momentOf(figure, phase, moving);
        frames.push(await packFrames(await bakeStrideFrames({ mesh, root: figure.group, pose, moments, breathe }), breathe));
      }
    const matte = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.FrontSide });
    levels = frames.map((baked, i) => ({
      ...{ ...baked, stride, from: from[i] },
      ...(i === 0 && most && { most }),
      ...(from[i] >= plain && { material: matte }),
    }));
  }

  return {
    ready: (breathe = noBreath) => (baking ??= bake(breathe)),
    make(group, count) {
      if (!levels) throw new Error(`${name}: wait for ready() before the herd is made`);
      makeBeasts ??= createFrameBeasts({ levels, camera, warmShaders, material, name });
      return makeBeasts(group, count);
    },
  };
}
