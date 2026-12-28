/**
 * Bedded rock of any shape (a crag, a harbour's cleft, the foot of a sea wall) drawn as the land's own cliffs are: each corner is given its bed by its
 * height, in beds of every thickness that dip, wander a little along the rock and have slipped at faults, some hard and some split in thin
 * laminae, and how far it stands out of the water at its foot, where it is wet and dark.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
 * import { createNoise } from 'roamwright/math/numbers/noise.js';
 * import { createStrataRock } from 'roamwright/rendering/land/strata-rock.js';
 *
 * const palette = {
 *     ...{ dark: [0.12, 0.08, 0.06], light: [0.42, 0.32, 0.22], iron: [0.3, 0.12, 0.06], shale: [0.1, 0.09, 0.09] },
 *     ...{ dust: [0.45, 0.36, 0.25], lichen: [0.2, 0.2, 0.12], crust: [0.5, 0.45, 0.38], snow: [0.85, 0.88, 0.92] },
 *   },
 *   crag = new GeometryBuilder(),
 *   rockMesh = createStrataRock({ noise: createNoise(4).vnoise, texture, palette });
 * crag.box(0, 6, 0, 20, 14, 12, [0.4, 0.4, 0.4]);
 * scene.add(rockMesh(crag.parts(), { water: 0.5 }));
 * ```
 *
 * @level part
 * @need a crag or a harbour's rock in the same beds as the land's cliffs
 * @module
 */
import { BufferAttribute, Mesh } from 'three';
import { createBedProfile } from '../../geometry/land/strata-beds.js';
import { geometryOf } from '../../geometry/meshes/geometry-view.js';
import { clamp } from '../../math/numbers/scalar.js';
import { createStrataMaterial } from './strata-material.js';

/** How the beds lie and weather: metres, unless told otherwise. */
export const STRATA_ROCK = Object.freeze({
  /** The heights the rock may stand between, and the thinnest and thickest of the bands seen from far off. */
  heights: Object.freeze([-60, 180]),
  bands: Object.freeze([9, 22]),
  /** How far a bed rises and falls along the rock, and over how much of it: the waves to a metre. */
  wander: 2.4,
  waves: 0.02,
  /** How much the beds rise to a metre along x and along z. */
  dip: Object.freeze([0.05, -0.03]),
  /** The faults that part them: how far apart, the way across them as a unit vector along x and z, and how far they have slipped at the most. */
  faults: Object.freeze({ apart: 46, across: Object.freeze([0.8, 0.6]), slip: 2.6 }),
  /** The bedding height the material reads, to a metre of rock. */
  bedding: 0.45,
  /** A bed's tone toward the darker greys, the least and how much more; and how hard one is that is not split in laminae, 0 to 1. */
  tone: Object.freeze([0.08, 0.46]),
  massive: 0.6,
  /** How deep the weathered hollows are, the least and how much more, and their waves to a metre along the rock and up it. */
  hollows: Object.freeze([0.18, 0.3]),
  hollowWaves: Object.freeze([0.09, 0.3]),
  /** Over how many metres above the water it dries, and how dry the rock under it is taken to be, 0 to 1. */
  dries: 4,
  wettest: 0.3,
});
const SEEDS = { wander: 523, hollows: 526, faults: 527 }; // of the noise, one to each thing it is asked for

const shadeOf = (palette, shade) => Object.fromEntries(Object.entries(palette).map(([name, tone]) => [name, tone.map(v => v * shade)]));

/**
 * Makes what draws such rock.
 *
 * @param {object} world
 * @param {(x: number, y: number, seed: number) => number} world.noise Smooth value noise, 0 to 1 (`createNoise(seed).vnoise`).
 * @param {number} [world.seed=0] Of the beds.
 * @param {import('three').Texture} world.texture Its stone's grain.
 * @param {Record<string, number[]>} world.palette As `createStrataMaterial`'s.
 * @param {Partial<typeof STRATA_ROCK>} [world.shape] Changes to {@link STRATA_ROCK}.
 * @returns {(parts: object, at: { water: number, shade?: number }) => import('three').Mesh} Makes the mesh of a builder's parts: `water` is the level
 *   at its foot, metres; `shade`, the share of the palette's lightness it takes (1), a material to each.
 */
export function createStrataRock({ noise, seed = 0, texture, palette, shape = {} }) {
  const own = { ...STRATA_ROCK, ...shape },
    { dip, faults, bedding, tone, hollows, hollowWaves } = own,
    materials = new Map();
  let profile = null; // laid out for the first rock

  const profileOf = () => (profile ??= createBedProfile({ seed, bedRange: own.heights, bandThickness: own.bands }));

  function materialOf(shade) {
    if (!materials.has(shade)) {
      const column = { ...profileOf().column(), range: own.heights.map(height => height * bedding) }; // for a face too far off for its corners to show its beds
      materials.set(shade, createStrataMaterial({ texture, palette: shadeOf(palette, shade), beds: { column } }));
    }
    return materials.get(shade);
  }

  // The height of (x, y, z) among the beds: dipping, wandering along the rock and slipped at its faults.
  function bedHeight(x, y, z) {
    const slip = noise(Math.floor((x * faults.across[0] + z * faults.across[1]) / faults.apart), 0.5, SEEDS.faults) - 0.5;
    return (
      y + dip[0] * x + dip[1] * z + (noise(x * own.waves, z * own.waves, SEEDS.wander) - 0.5) * 2 * own.wander + slip * 2 * faults.slip
    );
  }

  return (parts, { water, shade = 1 }) => {
    const { material, depth } = materialOf(shade),
      { bedAt, bedProfile } = profileOf(),
      geometry = geometryOf(parts),
      { position } = geometry.attributes,
      { count } = position,
      rock = new Float32Array(count * 4),
      beds = new Float32Array(count);
    for (let k = 0; k < count; k++) {
      const [x, y, z] = [position.getX(k), position.getY(k), position.getZ(k)],
        height = bedHeight(x, y, z),
        bed = bedAt(height);
      rock[k * 4] = tone[0] + tone[1] * bedProfile.tint[bed];
      rock[k * 4 + 1] = bedProfile.hard[bed] > own.massive ? 1 : 0;
      rock[k * 4 + 2] = hollows[0] + hollows[1] * noise(x * hollowWaves[0], y * hollowWaves[1] + z * hollowWaves[0], SEEDS.hollows);
      rock[k * 4 + 3] = clamp((y - water) / own.dries, own.wettest, 1);
      beds[k] = height * bedding;
    }
    geometry.setAttribute('aRock', new BufferAttribute(rock, 4));
    geometry.setAttribute('aYY', new BufferAttribute(beds, 1));
    const mesh = new Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.customDepthMaterial = depth;
    mesh.name = 'bedded rock';
    return mesh;
  };
}
