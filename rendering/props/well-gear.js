/**
 * What moves at a well: the crank on its windlass, the bucket and the rope it hangs by, in step with whoever of a crowd turns the crank (`windlass`,
 * motion/crowds/crowd-pose.js). The well itself is a still thing (`propWell`, or the `well` of the things); this hangs its gear in it. All the wells of a
 * place share their shapes, and a well out of sight is neither drawn nor moved.
 *
 * ```js
 * import { Group, MeshStandardMaterial } from 'three';
 * import { createWellGear } from 'roamwright/rendering/props/well-gear.js';
 *
 * const square = new Group(),
 *   wells = createWellGear({ parent: square, material: new MeshStandardMaterial({ vertexColors: true }) });
 * wells.add({ x: 4, z: -2 });
 * wells.add({ x: 30, z: 11, phase: 5 }); // so far on in its turn: the `phase` of the one who turns it
 * wells.tick(12.5, { x: 0, z: 0 }); // each frame: the seconds gone by, and the place it is seen from
 * ```
 *
 * @level part
 * @need a well whose bucket goes up and down
 * @module
 */
import { GB, meshOf } from '../../geometry/builder/builder.js';
import { C } from '../../geometry/builder/primitives.js';
import { bentRod, turned } from '../../geometry/props/turned.js';
import { bail, staveBody } from '../../geometry/props/vessel-parts.js';
import { WELL_ARM, WELL_CRANK, windlass } from '../../motion/walking/body-poses.js';
import { isInReach } from '../../math/numbers/kept-in-reach.js';

const HAND = 0.24, // metres of the crank's grip
  SWAY = { pace: 1.7, far: 0.02, turn: 0.4 }, // how the bucket swings and spins on its rope: radians a second, metres, radians a second
  LEAST = 0.05; // metres of rope that always show

/** The size and the look of a well's gear. Metres, and colors as sRGB. */
export const WELL_GEAR = Object.freeze({
  crank: WELL_CRANK, // how high the windlass turns
  arm: WELL_ARM, // from its axle to the grip
  aside: -1.22, // where the crank's arm is, from the well's middle: outside the left post
  rope: Object.freeze([0.1, 0.1]), // where the rope leaves the coil: aside and ahead of the middle
  deep: 7, // from the ground down to the water
  up: 0.98, // the bucket's foot when it is wound up, just clear of the curb
  bucket: Object.freeze({ wide: 0.32, high: 0.32 }),
  bail: 0.1, // how far its handle stands over its rim
  thick: 0.024, // the rope
  iron: 0x2b2927,
  wood: 0x4c3828,
  hemp: 0x95896c,
  shown: 90, // how far off it is still drawn and moved
});

// The three shapes, each at its own origin: the crank with its arm up, the bucket on its foot, and a metre of rope upward.
function shapes({ arm, bucket, bail: rise, thick, iron, wood, hemp }) {
  const crank = new GB(),
    pail = new GB(),
    rope = new GB(),
    { rim } = staveBody(pail, { ...bucket, foot: 0.78, rim: 1, belly: 1, staves: 12, hoops: [0.14, 0.8], hoop: 0.026, thick: 0.014, head: false, wood, iron }); // prettier-ignore
  bail(pail, { fits: rim, at: rim.at, rise, thick: 0.014, color: iron });
  bentRod(crank, [[0.06, 0, 0], [0, 0, 0], [0, arm, 0], [-HAND, arm, 0]], { thick: 0.036, across: [0, 0, 1] }, C(iron)); // prettier-ignore
  bentRod(crank, [[-0.03, arm, 0], [-HAND + 0.01, arm, 0]], { thick: 0.052, across: [0, 0, 1], sides: 8 }, C(wood)); // prettier-ignore
  turned(rope, [[thick / 2, 0], [thick / 2, 1]], { sides: 6 }, C(hemp)); // prettier-ignore
  return { crank, rope, bucket: pail };
}

/**
 * Hangs the gear of any number of wells, and moves it.
 *
 * @param {object} o
 * @param {import('three').Object3D} o.parent What it is drawn in.
 * @param {import('three').Material} o.material One that takes the colors of the corners.
 * @param {typeof windlass} [o.turns=windlass] How the crank goes round: `(seconds, phase)` to its `angle` and how far `up` the bucket is, 0 to 1.
 * @param {object} [o.look] What is other than in `WELL_GEAR`.
 * @returns {{ add: (well: { x?: number, y?: number, z?: number, phase?: number }) => void, tick: (seconds: number, eye: { x: number, z: number }) => void, dispose: () => void }}
 *   `add` hangs a well's gear, its foot at `x`, `y`, `z`; `tick` moves what is near the eye, making nothing.
 */
export function createWellGear({ parent, material, turns = windlass, look = {} }) {
  const told = { ...WELL_GEAR, ...look },
    { crank, aside, rope: [ropeAside, ropeAhead], deep, up, bucket, bail: rise, shown } = told, // prettier-ignore
    from = -deep,
    knot = bucket.high + rise,
    wells = [];
  let made = null;
  const drawn = (kind, shadow) => {
    const mesh = made[kind].clone();
    mesh.castShadow = shadow;
    mesh.matrixAutoUpdate = true;
    parent.add(mesh);
    return mesh;
  };
  return {
    add({ x = 0, y = 0, z = 0, phase = 0 }) {
      made ??= Object.fromEntries(
        Object.entries(shapes(told)).map(([kind, into]) => [kind, meshOf(into.parts(!into.wide), material, null)]),
      );
      const well = { x, y, z, phase, crank: drawn('crank', true), rope: drawn('rope', false), bucket: drawn('bucket', true) };
      well.crank.position.set(x + aside, y + crank, z);
      wells.push(well);
    },
    tick(seconds, eye) {
      for (let i = 0; i < wells.length; i++) {
        const well = wells[i],
          near = isInReach(well.crank.visible, Math.hypot(well.x - eye.x, well.z - eye.z), shown);
        if (well.crank.visible !== near) well.crank.visible = well.rope.visible = well.bucket.visible = near;
        if (!near) continue;
        const { angle, up: share } = turns(seconds, well.phase),
          foot = from + (up - from) * share,
          sway = Math.sin(seconds * SWAY.pace + well.phase) * SWAY.far * share;
        well.crank.rotation.x = Math.PI / 2 - angle; // its grip where the hands of whoever turns it are
        well.bucket.position.set(well.x + ropeAside + sway, well.y + foot, well.z + ropeAhead);
        well.bucket.rotation.y = seconds * SWAY.turn + well.phase;
        well.rope.position.set(well.x + ropeAside + sway * 0.5, well.y + foot + knot, well.z + ropeAhead);
        well.rope.scale.y = Math.max(LEAST, crank - 0.1 - foot - knot);
      }
    },
    dispose() {
      for (const well of wells.splice(0)) parent.remove(well.crank, well.rope, well.bucket);
      for (const mesh of Object.values(made ?? {})) mesh.geometry.dispose();
      made = null;
    },
  };
}
