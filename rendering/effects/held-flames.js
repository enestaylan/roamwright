/**
 * Flames on a thing that is carried, thrown or set down in a film: a torch in a hand, a burning spear, an arrow alight, a watch fire's coals.
 * Each tongue is a small shape that adds its light to what is behind it and licks from its own root, so it goes with whatever holds it; a fire
 * that stays where it burns has the world's particles instead (`fireOnCoals`, runtime/towns/effect-sites.js).
 *
 * ```js
 * import { createHeldFlames, tonguesOnCoals } from 'roamwright/rendering/effects/held-flames.js';
 *
 * const torch = createHeldFlames([{ x: 0, y: 0.36, z: 0, high: 0.32 }, { x: 0.03, y: 0.36, z: -0.02, high: 0.28 }]),
 *   watchFire = createHeldFlames(tonguesOnCoals({ y: 1, wide: 0.6 }));
 * scene.add(torch.group, watchFire.group);
 * torch.update(1 / 60);
 * ```
 *
 * @level part
 * @need fire on something that is carried, thrown or put down
 * @module
 */
import * as THREE from 'three';
import { TAU } from '../../math/numbers/scalar.js';

/**
 * A tongue a metre tall in rings from its foot up and down again inside: `[radius, height, colour]`. A drop drawn up to a point, black (which adds
 * no light) at its tip, with a white-hot heart in it.
 */
const TONGUE = [
    [0.012, 0, 0x8a3208],
    [0.055, 0.1, 0xb8480c],
    [0.07, 0.24, 0xa83c08],
    [0.052, 0.48, 0x6a2004],
    [0.024, 0.76, 0x260a01],
    [0.001, 1, 0x000000],
    [0.016, 0.52, 0x4a2204],
    [0.036, 0.26, 0xc88a34],
    [0.026, 0.09, 0xc8a058],
    [0.004, 0.01, 0x8a5018],
  ],
  SIDES = 12,
  THICK = 1.6, // how much brighter its middle is than its colours say, for what its rim gives up
  LICK = { by: 0.3, fast: 11, slow: 4.3 }; // how far a tongue leaps and falls, as a share of its height, and how fast, radians a second

let shared = null,
  colorless = null;
// One shape for every tongue: `grey`, as bright as the other and with no colour of its own.
function tongueShape(grey) {
  const shape = new THREE.CylinderGeometry(1, 1, 1, SIDES, TONGUE.length - 1, true),
    { position } = shape.attributes,
    colours = [],
    tone = new THREE.Color();
  for (let i = 0; i < position.count; i++) {
    const [radius, y, colour] = TONGUE[Math.floor(i / (SIDES + 1))]; // the cylinder's rings, one after another
    position.setXYZ(i, position.getX(i) * radius, y, position.getZ(i) * radius);
    tone.setHex(colour);
    if (grey) tone.setScalar(Math.max(tone.r, tone.g, tone.b));
    colours.push(...tone.toArray());
  }
  shape.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  shape.computeBoundingSphere();
  return shape;
}

function tongueGlow() {
  const glow = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  glow.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vOut, vEye;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvOut = normalMatrix * normal; vEye = mvPosition.xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vOut, vEye;')
      // a flame is thinnest at its rim, so it ends in nothing and not in an edge
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        { float deep = abs(dot(normalize(vOut), normalize(vEye))); diffuseColor.rgb *= ${THICK.toFixed(1)} * deep * deep; }`,
      );
  };
  glow.customProgramCacheKey = () => 'held-flame';
  return glow;
}

// What the tongues of a fire are drawn with, made with the first: one shape and one material, or a material to each where they have hues of their own.
function tongueLook(hues) {
  if (!hues) return (shared ??= { shape: tongueShape(false), glow: tongueGlow() });
  return { shape: (colorless ??= tongueShape(true)) };
}

/**
 * @typedef {object} Tongue
 * @property {number} x Where it is rooted, metres.
 * @property {number} y
 * @property {number} z
 * @property {number} high Its height as it burns quietly, metres.
 * @property {number} [wide=1] Its breadth, times that of a tongue a metre tall and fourteen centimetres through.
 * @property {number} [back=0] How far it streams backwards, away from +z, radians: on a thing that is thrown or run with.
 */

/**
 * Lights them.
 *
 * @param {Tongue[]} tongues
 * @param {object} [options]
 * @param {{ turns?: number, apart?: number, strong?: number, bright?: number }} [options.hues] A fire of no wood, whose tongues go through all the colours
 *   there are: `turns` rounds of them a second (0.12), each `apart` from the next (0.126 of a round), so `strong` (0.9) and `bright` (2.2).
 * @returns {{ group: THREE.Group, update: (dt: number) => void }} Their group, and what makes them lick: called each frame with the seconds since
 *   the last.
 */
export function createHeldFlames(tongues, { hues } = {}) {
  const { shape, glow } = tongueLook(hues),
    { turns = 0.12, apart = 0.126, strong = 0.9, bright = 2.2 } = hues ?? {},
    group = new THREE.Group(),
    lit = tongues.map(({ x, y, z, high, wide = 1, back = 0 }) => {
      const flame = new THREE.Mesh(shape, glow ?? tongueGlow());
      flame.position.set(x, y, z);
      flame.rotation.x = -back;
      flame.scale.set(wide, high, wide);
      group.add(flame);
      return { scale: flame.scale, high, color: flame.material.color };
    });
  let t = 0;
  function update(dt) {
    t += dt;
    for (let i = 0; i < lit.length; i++) {
      const { scale, high, color } = lit[i];
      scale.y = high * (1 + LICK.by * Math.sin(t * LICK.fast + i * 2.1) * Math.sin(t * LICK.slow + i));
      if (hues) color.setHSL((t * turns + i * apart) % 1, strong, 0.55).multiplyScalar(bright);
    }
  }
  update(0);
  return { group, update };
}

/**
 * The tongues of a small fire on a bed of coals, each seated on it: the tall ones in the middle, low ones licking round them.
 *
 * @param {object} bed
 * @param {number} bed.y - The top of the coals, metres.
 * @param {number} [bed.x=0] - Their middle.
 * @param {number} [bed.z=0]
 * @param {number} [bed.wide=0.6] - How wide they lie, metres.
 * @param {number} [bed.count=7]
 * @returns {Tongue[]} For `createHeldFlames`.
 */
export function tonguesOnCoals({ x = 0, y, z = 0, wide = 0.6, count = 7 }) {
  return Array.from({ length: count }, (_, i) => {
    const out = Math.sqrt(i / count) * 0.4, // of the bed's width; the first stands in the middle
      bearing = i * TAU * 0.382; // the golden angle, so that no two stand in a row
    return {
      x: x + Math.cos(bearing) * out * wide,
      y: y - out * out * wide * 0.4, // the heap falls away from its middle
      z: z + Math.sin(bearing) * out * wide,
      high: wide * (0.62 - out * 0.9),
      wide: wide * 1.5,
    };
  });
}
