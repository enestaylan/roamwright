/**
 * What every example page begins with: its canvas, its camera and the chance it is grown from.
 * @module
 */

import { createNoise, createRenderContext, createUnitShapes, mulberry32 } from 'roamwright';
import { createHash } from 'roamwright/math/numbers/random.js';

/**
 * Shared render context and seeded math helpers used by the showcase examples.
 *
 * @param {object} [options]
 * @param {number} [options.seed] What the page's world is grown from.
 * @param {number} [options.fov] How wide the camera sees, degrees from top to bottom.
 * @param {boolean} [options.antialias=true] Whether the page's own surface smooths edges: a page that draws its picture elsewhere and only
 *   lays it there leaves it out, for smoothing a picture's one rectangle costs time and changes nothing.
 * @returns {object} The canvas, renderer, camera and scene, and the chance, noise and hash made from it.
 */
export function initExample({ seed = 42, fov = 42, antialias = true } = {}) {
  const canvas = document.querySelector('canvas');
  const ctx = createRenderContext(canvas, { fov, antialias });
  markFirstPicture(canvas, ctx.renderer);
  const random = mulberry32(seed);
  const noise = createNoise(seed);
  const hash = createHash(seed);
  const shapes = createUnitShapes();
  return { canvas, ...ctx, seed, random, noise, hash, shapes };
}

// Says on the canvas when the page's first picture is in it (`data-drawn`), which is when a notice that the page loads can go. What is
// drawn beside the page before that, into a target of its own, does not count.
function markFirstPicture(canvas, renderer) {
  const { render } = renderer;
  renderer.render = (...given) => {
    render.apply(renderer, given);
    if (renderer.getRenderTarget()) return;
    renderer.render = render;
    canvas.dataset.drawn = '';
  };
}
