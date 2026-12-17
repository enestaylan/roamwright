import * as THREE from 'three';
import { GB } from 'roamwright/geometry/builder.js';
import { strewArms } from 'roamwright/geometry/prop-battlefield.js';
import { C, TRS } from 'roamwright/geometry/primitives.js';
import {
  BONE_TONES,
  ashBoneMound,
  beastSkull,
  charredBoneScatter,
  createRemains,
  emberBoneHeap,
  femur,
  longBone,
  ribRack,
  severedHead,
  skull,
  strewFallen,
} from 'roamwright/geometry/remains.js';
import { mulberry32 } from 'roamwright/math/random.js';
import { dim } from 'roamwright/math/color.js';
import { TAU } from 'roamwright/math/scalar.js';
import { remainsMeshes } from 'roamwright/rendering/remains.js';
import { createWatchingEyes } from 'roamwright/rendering/watching-eyes.js';

// The aftermath before a camp's back gate (x = -52, z = 64): the dead of a skirmish strewn thickest where the lines met, the
// carcasses of their beasts picked to rib and skull, a pyre's heap of bones and skulls, and a ditch where the bones of a
// besieger's feasting were thrown. Every bone is an instance (remains.js): some three thousand pieces in a handful of draws.
// On the pyre's near side the victors' trophies, a plank of severed heads, braided and open-eyed; their irises are turned
// to the view (watching-eyes.js), as a scene would turn them each frame to whoever passes.
export const AFTERMATH = Object.freeze({ x: -52, z: 64, rx: 26, rz: 13, dead: 72, ditch: 1400 });

const CLOTH = [0x5a4c3c, 0x4e4438, 0x6a3a30, 0x3e3a34, 0x55534d];

/**
 * Builds the aftermath and gives its camera view.
 * @param {{ worldGroup: THREE.Group, groundAt: (x: number, z: number) => number, shapes: object, props: object, rng: () => number, material: THREE.Material }} options
 * @returns {Promise<{ view: { eye: number[], target: number[] } }>}
 */
export async function buildAftermath({ worldGroup, groundAt, shapes, props, rng, material }) {
  const { x, z, rx, rz } = AFTERMATH,
    bodies = new GB(),
    bones = createRemains(),
    socket = C(BONE_TONES.socket),
    toneOf = () => C(rng() < 0.6 ? BONE_TONES.gnawed : BONE_TONES.calcined, 0.08, rng);
  // the dead of the skirmish, and their beasts as carcasses the crows have picked: a rack of ribs and the skull beside it
  await strewFallen({
    count: AFTERMATH.dead,
    random: rng,
    x,
    z,
    rx,
    rz,
    body: (i, px, pz) =>
      props.propFallen(bodies, px, groundAt(px, pz), pz, rng() * TAU, C(CLOTH[(rng() * CLOTH.length) | 0], 0.12, rng), rng),
    beast(i, px, pz) {
      const yaw = rng() * TAU,
        y = groundAt(px, pz),
        tone = toneOf();
      ribRack(bones, shapes, px, y, pz, yaw, tone, { ribs: 9, spacing: 0.15, length: 0.62, radius: 0.028, lift: 0.08, curl: 1.05 });
      const sx = px + Math.sin(yaw) * 1.3,
        sz = pz + Math.cos(yaw) * 1.3;
      beastSkull(bones, shapes, sx, groundAt(sx, sz), sz, 1, yaw, tone, socket);
    },
  });
  // javelins stuck where they came down, thrown from the camp behind, and shields dropped among the dead
  strewArms(bodies, shapes, rng, groundAt, { x, z, rx, rz }, 90, 34, { thrown: [0, 1] });
  // a pyre's heap: femurs and skulls piled in a low mound of ash, scorched dark
  const pyre = { x: x - 15, z: z + 3, r: 3.2 };
  bodies.add(shapes.dome, C(0x3b3531), TRS(pyre.x, groundAt(pyre.x, pyre.z) - 0.12, pyre.z, pyre.r * 2.4, 0.55, pyre.r * 2.2));
  for (let i = 0; i < 260; i++) {
    const a = rng() * TAU,
      d = Math.sqrt(rng()) * pyre.r,
      px = pyre.x + Math.cos(a) * d,
      pz = pyre.z + Math.sin(a) * d,
      y = groundAt(px, pz) + 0.7 * (1 - d / pyre.r) ** 1.3 + rng() * 0.1,
      tone = dim(toneOf(), 0.55 + rng() * 0.3),
      turn = rng() * TAU;
    if (i % 6 === 0) skull(bones, shapes, px, y, pz, 0.24 + rng() * 0.06, turn, tone, socket);
    else femur(bones, shapes, [px, y, pz], [px + Math.cos(turn) * 0.45, y + 0.06, pz + Math.sin(turn) * 0.45], 0.022, tone);
  }
  // the trophies: a plank of severed heads before the pyre, their eyes on the view (own stream, the rest's draws unchanged)
  const headRng = mulberry32(4521),
    plank = { x: x - 10.5, z: z - 1.5 },
    py = groundAt(plank.x, plank.z),
    eyes = [];
  bodies.add(shapes.box, C(0x4a3c30), TRS(plank.x, py + 0.45, plank.z, 2.6, 0.08, 0.5, 0.2));
  for (const leg of [-1.1, 1.1])
    bodies.add(shapes.box, C(0x3e3228), TRS(plank.x + Math.cos(0.2) * leg, py + 0.2, plank.z - Math.sin(0.2) * leg, 0.1, 0.45, 0.4, 0.2));
  for (let i = 0; i < 6; i++) {
    const along = (i - 2.5) * 0.42;
    eyes.push(
      ...severedHead(
        bodies,
        shapes,
        {
          x: plank.x + Math.cos(0.2) * along,
          y: py + 0.49,
          z: plank.z - Math.sin(0.2) * along,
          yaw: 2.18 + (headRng() - 0.5) * 0.5,
          scale: 1,
        },
        { random: headRng, braids: i % 3 !== 2 },
      ),
    );
  }
  const irises = createWatchingEyes(eyes);
  worldGroup.add(irises);
  // a ditch along the camp's back where the bones of the feasting were thrown: split long bones, thickest along its line
  for (let i = 0; i < AFTERMATH.ditch; i++) {
    const px = x - 34 + rng() * 68,
      pz = z + rz + 5 + (rng() - 0.5) * 3 * rng(),
      y = groundAt(px, pz) + 0.03,
      tone = rng() < 0.12 ? C(BONE_TONES.raw, 0.1, rng) : toneOf();
    if (rng() < 0.06) bones.add(shapes.sph, tone, TRS(px, y + 0.08, pz, 0.11, 0.12, 0.14, rng() * TAU));
    else longBone(bones, shapes, px, y, pz, 0.05, 0.36 + rng() * 0.18, rng() * TAU, 0, Math.PI / 2 - 0.1 * rng(), tone);
  }
  // a charred ash mound, a smouldering ember bone heap and a street char scatter in the foreground of the aftermath
  const moundRng = mulberry32(731);
  ashBoneMound(bodies, shapes, moundRng, { x: x - 6, z: z - 2, radius: 2.1, heightAt: groundAt });
  emberBoneHeap(bodies, shapes, moundRng, { x: x - 1, y: groundAt(x - 1, z + 2), z: z + 2, size: 1.3 });
  charredBoneScatter(bodies, shapes, moundRng, { x: x + 1, z: z - 5, heightAt: groundAt });
  bodies.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0 }), worldGroup);
  remainsMeshes(bones, { parent: worldGroup, material, origin: { x, z } });
  irises.userData.look(new THREE.Vector3(x + 9, 3.4, z - 15).sub(worldGroup.position));
  return { view: { eye: [x + 9, 3.4, z - 15], target: [x - 9, 0.4, z + 5] } };
}
