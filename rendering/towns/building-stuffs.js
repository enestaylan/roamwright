/**
 * What a town of any time before concrete is built of, as materials ready to wear: cut stone, rubble, plaster, boards, roof tiles, sheets of lead,
 * canvas, window panes with rooms behind them. Each has its texture and its relief, damp at its foot, runs of rain, moss where it stays wet, tiles
 * laid anew here and there; it darkens in the rain and lights its windows at night. They are the materials of a house kit's kinds, and serve as
 * well for a wall, a tower or a boat put together from parts.
 *
 * ```js
 * import { createBuildingStuffs } from 'roamwright/rendering/towns/building-stuffs.js';
 *
 * const stuffs = createBuildingStuffs({ seed: 7, age: 0.8 }), // an old, damp town
 *   { stone, rubble, roof } = stuffs.materials;
 * await stuffs.ready; // its textures are painted
 * stuffs.update(12, 1); // each frame: the seconds gone by, and how dark it is
 * ```
 *
 * `createWorld` builds its houses of them (`stuffs`) and lets its sky say how wet and how dark it is.
 *
 * @level part
 * @need walls, roofs, woodwork and windows of an old town that look weathered and not like cardboard
 * @module
 */
import * as THREE from 'three';
import { litShare } from '../../math/light/lit-share.js';
import { buildingTextureFills } from '../../math/textures/building-textures.js';
import { fillPixels } from '../../math/textures/surface-textures.js';
import { createHouseKitMaterials } from './house-kit-meshes.js';
import { createTextureFills } from '../gpu/texture-fills.js';
import { createClothMaterial } from '../materials/cloth-material.js';
import { createFacadeGlassMaterial } from '../materials/facade-glass-material.js';
import { createSurfaceMaterialFactory, defaultSurfaceUniforms } from '../materials/surface-material.js';

const CLEAR_SKY = [0.3, 0.38, 0.48]; // what the panes mirror until a sky says so, linear
const MOSS = 0.6; // how thick it grows on the oldest stone

/**
 * How each stuff lies on its walls: `tex` is its tile, `scale` how many of it to a metre, `gain` how bright, `bump` how deep its relief, `fine` a grain
 * for who stands near, `grain` the tile that grain is of where it is not its own, `tag` that it knows how high over the street it is, for the damp and the dust, `mossy` that moss grows on it.
 */
export const STUFF_LOOKS = Object.freeze({
  wall: { kind: 'tri', tex: 'plaster', scale: 0.14, gain: 1.75, bump: 2.4, fine: 1, tag: true, wash: true, worn: 0.018 },
  stone: { kind: 'tri', tex: 'stone', scale: 0.34, gain: 1.9, bump: 3.6, fine: 1.2, grain: 'plaster', tag: true, mossy: true, worn: 0.018 },
  rubble: { kind: 'tri', tex: 'rubble', scale: 0.4, gain: 1.85, bump: 3, fine: 1.1, grain: 'plaster', tag: true, mossy: true, worn: 0.028 },
  brick: { kind: 'tri', tex: 'brick', scale: 0.78, gain: 2.3, bump: 2.6, tag: true, worn: 0.008 },
  wood: { kind: 'tri', tex: 'wood', scale: 0.3, gain: 2, bump: 3.6, fine: 1.3, tag: true, worn: 0.009 },
  roof: { kind: 'tile', tex: 'roof', scale: 0.3, gain: 3.3, bump: 7 },
  metal: { kind: 'tri', tex: 'plaster', scale: 0.09, gain: 1.5, bump: 1.6, rough: 0.58, metal: 0.35, worn: 0.004 },
  timber: { kind: 'tri', tex: 'timber', planked: true, gain: 0.95, bump: 4, worn: 0.007 },
});

/**
 * @param {object} [options]
 * @param {number} [options.seed=0] Another seed, other stones in the walls.
 * @param {number} [options.age=0.5] 0, a town just built, to 1, one long weathered in a damp air: the moss on its stone.
 * @param {Record<string, object>} [options.looks] Over {@link STUFF_LOOKS}, by the stuff's name: `{ rubble: { scale: 0.22 } }` for larger stones,
 *   `{ rubble: { tex: 'limed rubble' } }` for walls whose joints are full of pale lime (the tiles: `buildingTextureFills`).
 * @param {string} [options.dust='vec3(0.5, 0.47, 0.42)'] The dust of its streets on the feet of its walls, linear, as GLSL.
 * @param {number} [options.lamplight=0xffffff] What colours the light of all windows, sRGB hex: white leaves it, amber for a town that burns oil and tallow.
 * @param {object | null} [options.wind=null] The world's wind (`createWind`): its cloth then moves.
 * @param {object} [options.surface] More for `createSurfaceMaterialFactory`: a world's own cloud shadows, lamps ...
 * @param {{ pooled: () => boolean, run: Function } | null} [options.workers=null] A pool that knows the job `'building texture'` (`createWorldWorkers`).
 * @returns {{ materials: Record<string, import('three').Material>, uniforms: Record<string, { value: unknown }>, ready: Promise<unknown>,
 *   surfaceMaterial: Function, texture: (name: string) => import('three').Texture, update: (elapsed: number, darkness?: number, hour?: number) => void }}
 *   `materials` by the house kit's kinds; `uniforms`, which a sky sets (`createWorldSky({ surfaces })`); `surfaceMaterial`, for one more of the same
 *   family, with `texture(name)` for its tile; `ready` once all are painted; `update`, once a frame, with how dark it is, 0 to 1, and the
 *   hour, 0 to 24, by which the lamps in the windows go out.
 */
export function createBuildingStuffs({
  seed = 0,
  age = 0.5,
  looks = {},
  dust = 'vec3(0.5, 0.47, 0.42)',
  lamplight = 0xffffff,
  wind = null,
  surface = {},
  workers = null,
} = {}) {
  for (const name of Object.keys(looks))
    if (!Object.hasOwn(STUFF_LOOKS, name))
      throw new TypeError(`createBuildingStuffs: there is no stuff "${name}", only: ${Object.keys(STUFF_LOOKS).join(', ')}`);
  const uniforms = {
      ...defaultSurfaceUniforms(),
      uSky: { value: new THREE.Color(...CLEAR_SKY) },
      uLitShare: { value: 1 },
      uLampTint: { value: new THREE.Color(lamplight) },
      ...surface.uniforms,
    },
    definitions = buildingTextureFills({ seed }),
    { filledTexture, texturesFilled } = createTextureFills({
      definitions,
      fillPixels: name => fillPixels(definitions[name]),
      request: workers && ((name, cost) => workers.run('building texture', { name, seed }, [], null, cost)),
      available: () => !!workers?.pooled(),
    }),
    textures = new Map(),
    { surfaceMaterial } = createSurfaceMaterialFactory({ wallDustTint: dust, shadowedTranslucency: false, ...surface, uniforms });
  function texture(name) {
    if (!textures.has(name)) textures.set(name, filledTexture(name, { data: name === 'timber' || name === 'crumple' }));
    return textures.get(name);
  }
  const materials = createHouseKitMaterials(); // for what has no look of its own: marks of weather, hides
  for (const [name, usual] of Object.entries(STUFF_LOOKS)) {
    const { tex, grain, mossy, ...look } = { ...usual, ...looks[name] };
    materials[name] = surfaceMaterial({
      vc: true,
      ...look,
      moss: look.moss ?? (mossy ? MOSS * age : 0),
      tex: texture(tex),
      grain: grain && texture(grain),
    });
    materials[name].name = 'stuff.' + name;
  }
  materials.trim = materials.wood;
  materials.cloth = createClothMaterial({
    weaveTexture: texture('weave'),
    crumpleTexture: texture('crumple'),
    uniforms,
    wind: wind?.uniforms ?? null,
    shadowedTranslucency: false,
  });
  materials.glass = createFacadeGlassMaterial({ uniforms });
  return {
    materials,
    uniforms,
    surfaceMaterial,
    texture,
    ready: texturesFilled(),
    update(elapsed, darkness = uniforms.uNight.value, hour) {
      uniforms.uTime.value = elapsed;
      uniforms.uNight.value = darkness;
      if (hour !== undefined) uniforms.uLitShare.value = litShare(darkness, hour / 24);
    },
  };
}
