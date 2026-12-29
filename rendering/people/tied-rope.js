/**
 * A rope tying people together at the waist, one to the next: from each one's hips to the next one's, hanging slack between
 * them, and going with them as they move. One tube for the whole rope, its points worked out again each tick into the same
 * arrays ({@link geometry/shapes/sagging-tube! | geometry/shapes/sagging-tube}). A figure is read as the engine's actors are: its hips (`pelvis`) where it has
 * them, else its ground position (`x`, `z`, `group.position.y`) and `height`, and the way it faces (`yaw`). A rope held in the
 * hand (`hold: 'hand'`) runs from each figure's right hand (`handR`) instead, where it has one. A fixed point (a
 * `THREE.Vector3` in the world) may be tied in among the people: a line made fast to a rail, or running down into the water.
 *
 * ```js
 * const rope = createTiedRope({ most: 3 });
 * scene.add(rope);
 * rope.userData.tie([0, 2, 4].map(x => new THREE.Vector3(x, 0, 0))); // where each of them is; they may go on
 * rope.userData.tick(); // each frame
 * ```
 *
 * @level part
 * @need a rope from waist to waist of climbers or prisoners who walk in a row
 * @module
 */
import * as THREE from 'three';
import { createSaggingTube } from '../../geometry/shapes/sagging-tube.js';
import { FIGURE_HEIGHT } from '../../geometry/bodies/figure-bones.js';

/**
 * A hemp rope that ties a few people in a line: how many, how thick and how finely it is drawn, how far it hangs, its colour. Pass
 * changes to `createTiedRopes`.
 */
export const TIED_ROPE_DEFAULTS = Object.freeze({
  /** The most people one rope ties. */
  most: 6,
  /** Rings of the tube on each span between two people. */
  spanSegments: 16,
  /** Points round a ring. */
  radialSegments: 6,
  /** The rope's radius in metres. */
  radius: 0.009,
  /** The rope's length over the distance it spans. */
  slack: 1.22,
  /** Fixed metres per span for a mooring. Overrides slack and extraLength when set. */
  restLength: null,
  /** Metres of rope besides. */
  extraLength: 0.35,
  /** Metres up a figure of standard height where its waist is, where no hips are found (scaled by its `height`). */
  waist: 1.06,
  /** Metres before the hips a knot is tied. */
  knot: 0.12,
  /** Where a figure has the rope: 'hips' (tied about the waist) or 'hand' (held in the right hand). */
  hold: 'hips',
  /** The rope's linear colour [r, g, b]. */
  colour: Object.freeze([0.5, 0.42, 0.29]),
  /** The darker of the twist's two strands, as a share of the colour. */
  strandShade: 0.82,
  /** Roughness of its material. */
  roughness: 0.92,
});

/**
 * Makes a rope for up to `most` people: a group whose `userData.tie(people)` names them in order (empty places skipped, the
 * rest beyond `most` left out) and whose `userData.tick()` lays it between them. Fewer than two people tied, it lies as it was.
 * @param {object} [options] Any of {@link TIED_ROPE_DEFAULTS}.
 * @returns {THREE.Group} The rope; its one mesh casts shadows and is never culled (it is wherever its people are).
 */
export function createTiedRope(options = {}) {
  const { most, spanSegments, radialSegments, radius, slack, restLength, extraLength, waist, knot, hold, colour, strandShade, roughness } =
    {
      ...TIED_ROPE_DEFAULTS,
      ...options,
    };
  const ends = [];
  for (let i = 0; i < most; i++) ends.push(new THREE.Vector3());
  const updateTube = createSaggingTube({ spanSegments, radialSegments, radius, slack, restLength, extraLength });
  const rings = (most - 1) * spanSegments + 1,
    count = rings * radialSegments,
    positions = new Float32Array(count * 3),
    normals = new Float32Array(count * 3),
    colours = new Float32Array(count * 3),
    triangles = [];
  for (let ringIndex = 0; ringIndex < rings; ringIndex++)
    for (let k = 0; k < radialSegments; k++) {
      const shade = (ringIndex + k) % 2 ? strandShade : 1; // a twisted rope's two strands, by turns round and along it
      colours.set([colour[0] * shade, colour[1] * shade, colour[2] * shade], (ringIndex * radialSegments + k) * 3);
    }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness }));
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  const rope = new THREE.Group();
  rope.add(mesh);
  let tied = [];
  // The triangles of the rope's first `spans` spans.
  const lay = spans => {
    triangles.length = 0;
    for (let ringIndex = 0; ringIndex < spans * spanSegments; ringIndex++)
      for (let k = 0; k < radialSegments; k++) {
        const a = ringIndex * radialSegments + k,
          b = ringIndex * radialSegments + ((k + 1) % radialSegments);
        triangles.push(a, b, a + radialSegments, b, b + radialSegments, a + radialSegments);
      }
    geometry.setIndex(triangles);
  };
  rope.userData.tie = people => {
    tied = people.filter(Boolean).slice(0, most);
    lay(Math.max(0, tied.length - 1));
  };
  rope.userData.tick = () => {
    if (tied.length < 2) return;
    for (let i = 0; i < tied.length; i++) {
      const one = tied[i],
        at = ends[i];
      if (one.isVector3) {
        at.copy(one);
        continue;
      }
      if (hold === 'hand' && one.handR) {
        one.handR.getWorldPosition(at);
        continue;
      }
      if (one.pelvis) one.pelvis.getWorldPosition(at);
      else at.set(one.x, one.group.position.y + (waist * one.height) / FIGURE_HEIGHT, one.z);
      at.x += Math.sin(one.yaw) * knot;
      at.z += Math.cos(one.yaw) * knot;
    }
    updateTube(ends, tied.length, positions, normals);
    geometry.attributes.position.needsUpdate = true;
    geometry.attributes.normal.needsUpdate = true;
  };
  return rope;
}
