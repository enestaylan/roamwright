/**
 * The add-ons of three.js that draw a picture's passes one after another (`three/addons/postprocessing/`), fetched while the visitor still
 * chooses. A world whose add-ons do not come is drawn without its glow, and not left standing.
 *
 * ```js
 * await loadPostAddons();
 * if (postAvailable) composer = new EffectComposer(renderer); // live names: read them once the promise is kept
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
 * Fetches them.
 *
 * @returns {Promise<void>} Kept once they are there or have failed: it never throws.
 */
export async function loadPostAddons() {
  try {
    ({ EffectComposer } = await import('three/addons/postprocessing/EffectComposer.js'));
    postAvailable = true;
  } catch (error) {
    console.warn('Post-processing addons could not be loaded; rendering without bloom.', error);
  }
}
