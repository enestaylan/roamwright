/**
 * All the textures a page paints as it starts, made by its workers in one go: the world's own fills, the skins' grain and lines, and the plants' leaves and
 * barks. Each is empty until its pixels come, and the first frame waits for those asked for by then.
 *
 * ```js
 * const paints = { stone: () => new Uint8Array(256 * 256 * 4).fill(180) }, // the world's own fills by name
 *   textures = createWorldTextures({ workers: pool, definitions: { stone: { size: 256 } }, fillPixels: name => paints[name]() }),
 *   stone = textures.filledTexture('stone'); // as the materials are made
 * textures.fillTextures(); // the workers begin
 * await textures.texturesFilled(); // before the first frame
 * ```
 *
 * The workers do three jobs for it: `'texture fill'` takes a fill's name, `'skin texture'` is `skinPixels` and `'plant texture'` is `plantPixels`.
 *
 * @level world
 * @need a page's textures painted by its workers while it starts
 * @module
 */
import { readDevice } from '../../runtime/device/device.js';
import { createTextureFills } from '../gpu/texture-fills.js';
import { paintPersonTexturesBy, personTexturesPainted } from '../materials/person-textures.js';
import { askForPlantTextures, plantTexturesPainted } from '../materials/plant-textures.js';

const COST = 8; // ordinary jobs a plant's texture or a skin's is worth: 100 to 150 milliseconds on a worker

/**
 * @param {object} options
 * @param {{ pooled: () => boolean, run: Function }} options.workers The page's pool (`createPool`). Without workers in it the page paints everything itself.
 * @param {Record<string, { size: number, depth?: number, cost?: number }>} options.definitions The world's own textures by name, as `createTextureFills` takes them.
 * @param {(name: string) => Uint8Array} options.fillPixels Paints one of them here.
 * @param {() => boolean} [options.isFine] Whether plants wear their fine textures: on every device but one that asks for performance, unless given.
 * @returns {{ filledTexture: Function, filledLater: Function, fillTextures: () => void, texturesFilled: () => Promise<unknown> }} `filledTexture(name, options)`
 *   is a texture the first frame waits for and `filledLater(name, options)` one that is only needed later; `fillTextures()` sends what was asked for so far to the
 *   workers, and all that follows at once; `texturesFilled()` is kept when everything asked for so far has its pixels.
 */
export function createWorldTextures({ workers, definitions, fillPixels, isFine = () => readDevice().aim !== 'performance' }) {
  const { pooled, run } = workers,
    paint = (job, cost) => what => run(job, what, [], null, cost),
    fills = createTextureFills({
      ...{ definitions, fillPixels, available: pooled },
      request: (name, cost) => run('texture fill', name, [], null, cost),
    });
  // The skins' are asked for with the first material that wears them, and go to the workers with the others.
  let sendSkins;
  const skinsSent = new Promise(resolve => (sendSkins = resolve));
  if (pooled()) paintPersonTexturesBy(what => skinsSent.then(() => paint('skin texture', COST)(what)));
  function askForLiving() {
    sendSkins();
    askForPlantTextures(pooled() ? paint('plant texture', COST) : null, { fine: isFine() });
  }
  return {
    filledTexture: fills.filledTexture,
    filledLater: fills.filledLater,
    fillTextures() {
      fills.fillTextures();
      askForLiving();
    },
    texturesFilled() {
      askForLiving();
      return Promise.all([fills.texturesFilled(), personTexturesPainted(), plantTexturesPainted()]);
    },
  };
}
