/**
 * The add-on of three.js that draws a picture's passes one after another, fetched while the visitor still chooses. A world whose add-on does
 * not come is drawn without its glow, and not left standing.
 *
 * ```js
 * import { EffectComposer, loadPostAddons, postAvailable } from 'roamwright/rendering/picture/post-addons.js';
 *
 * await loadPostAddons(() => import('three/addons/postprocessing/EffectComposer.js'));
 * const composer = postAvailable ? new EffectComposer(renderer) : null; // live names: read them once the promise is kept
 * ```
 *
 * @level world
 * @need the picture's passes, fetched beside the page and not before it
 * @module
 */

/** The class that draws the passes; undefined until `loadPostAddons` has fetched it. */
export let EffectComposer;
/** Whether it is there. */
export let postAvailable = false;

/**
 * Fetches it.
 *
 * @param {() => Promise<{ EffectComposer: Function }>} fetchPasses Imports the add-on: written in the page's own code, so that its build puts the
 *   file beside the page.
 * @returns {Promise<void>} Kept once it is there or has failed: it never throws.
 */
export async function loadPostAddons(fetchPasses) {
  try {
    ({ EffectComposer } = await fetchPasses());
    postAvailable = true;
  } catch (error) {
    console.warn('Post-processing addons could not be loaded; rendering without bloom.', error);
  }
}
