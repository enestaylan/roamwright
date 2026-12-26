/**
 * Two walls of light that break against each other: a spell raised over a road, a power let loose along a front, a reactor's leak. Each is a curtain
 * with an irregular crest, veined where it flickers and dark at its foot, and they run to and fro against one another, so that where they cross keeps
 * changing. One material, two draws, nothing allocated while they run.
 *
 * ```js
 * import { createEnergyBreakers } from 'roamwright/rendering/effects/energy-breakers.js';
 *
 * const breakers = createEnergyBreakers({ long: 80, high: 9, seed: 4 });
 * scene.add(breakers.group);
 * breakers.update(1 / 60, 0.5); // each frame: half as high as they can be
 * ```
 *
 * @level part
 * @need a wall of sorcery or energy that stands up across a road or before an army
 * @module
 */
import * as THREE from 'three';
import { mulberry32 } from '../../math/numbers/random.js';

const PIECE = 0.48, // metres from one column of corners to the next
  LEAN = 3, // metres the crest leans along the front
  FOLD = 2, // metres it hangs back
  RUN = 2.3, // metres each runs to and fro, and rises and falls
  HEAVE = 0.65,
  OPACITY = [0.79, 0.12]; // and how much it beats

/**
 * Its bands from the foot to the crest: how high as a share, linear red, green and blue, and for the torn ones over the crest how much higher they
 * may reach.
 *
 * @type {Array<[number, number, number, number, number?]>}
 */
export const BREAKER_BANDS = [
  [0, 0.05, 0.02, 0.01],
  [0.38, 0.28, 0.13, 0.06],
  [0.72, 0.41, 0.28, 0.17],
  [0.87, 0.02, 0.35, 0.44],
  [0.95, 0.22, 1.3, 0.69],
  [1.04, 0.01, 0.05, 0.04, 0.14],
  [1.18, 0, 0, 0, 0.21],
];

function curtain({ side, long, high, bands, chance }) {
  const places = [],
    colors = [],
    corners = [],
    columns = Math.round(long / PIECE);
  // the curtain and its veins share the same irregular crest
  for (let i = 0; i <= columns; i++) {
    const x = (i - columns / 2) * PIECE,
      curl = Math.sin(0.67 * x + side) + Math.cos(1.87 * x - side) * 0.42,
      crest = high * (1 + 0.1 * curl + chance() * 0.114),
      flicker = chance() ** 5,
      first = places.length / 3;
    for (const [share, red, green, blue, torn = 0] of bands) {
      const up = share + (torn && chance() * torn),
        vein = up > 0 && up < 1 ? flicker * up : 0;
      places.push(x + side * up * up * LEAN + curl * up, up * crest, curl * 0.75 - up ** 3 * FOLD);
      colors.push(red + vein, green + vein, blue + vein);
    }
    if (i === columns) break;
    const next = bands.length;
    for (let at = first; at < first + next - 1; at++) corners.push(at, at + next, at + 1, at + next, at + next + 1, at + 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(places, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return geometry.setIndex(corners);
}

/**
 * Builds the two of them, along x, facing +z.
 *
 * @param {object} [options]
 * @param {number} [options.long=138] How long the front is, metres.
 * @param {number} [options.high=14] How high the crest is when they stand full, metres.
 * @param {typeof BREAKER_BANDS} [options.bands] Their colours from the foot up.
 * @param {number} [options.pace=3.8] Radians a second of their run to and fro.
 * @param {number} [options.seed=1]
 * @returns {{ group: THREE.Group, material: THREE.MeshBasicMaterial, update: (dt: number, rise?: number) => void }} `update` moves them on by `dt`
 *   seconds; where the group itself is scaled to raise them, tell it that scale as `rise` and the front keeps its length.
 */
export function createEnergyBreakers({ long = 138, high = 14, bands = BREAKER_BANDS, pace = 3.8, seed = 1 } = {}) {
  const chance = mulberry32(seed),
    group = new THREE.Group(),
    material = new THREE.MeshBasicMaterial({
      ...{ vertexColors: true, side: THREE.DoubleSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false },
    }),
    walls = [-1, 1].map(side => new THREE.Mesh(curtain({ side, long, high, bands, chance }), material));
  group.add(...walls);
  let phase = 0;
  function update(dt, rise = 1) {
    phase += dt * pace;
    walls.forEach((wall, i) => {
      const side = i ? -1 : 1;
      wall.scale.x = 1 / rise;
      wall.position.set((side * RUN * Math.sin(phase)) / rise, side * HEAVE * Math.cos(phase), 0);
    });
    material.opacity = OPACITY[0] + OPACITY[1] * Math.sin(phase * 1.5);
  }
  return { group, material, update };
}
