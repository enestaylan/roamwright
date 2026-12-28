/**
 * Water that holds a night sky whatever sky is over it: stars and a faint cloud of light in an inky black, for the pool of a dream, a seer's bowl or
 * a well into another world. It is painted once and lit by nothing.
 *
 * ```js
 * import { Object3D } from 'three';
 * import { addStillPool } from 'roamwright/rendering/water/still-pool.js';
 * import { createStarWater } from 'roamwright/rendering/water/star-water.js';
 *
 * const court = new Object3D();
 * addStillPool(court, { y: 0.4, radius: 4.2, segments: 48, material: createStarWater() });
 * ```
 *
 * @level matter
 * @need a pool or a bowl that mirrors stars that are not there
 * @module
 */
import * as THREE from 'three';
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { canvasTexture } from '../gpu/textures.js';

const css = (hex, alpha) => `rgba(${hex >> 16}, ${(hex >> 8) & 255}, ${hex & 255}, ${alpha})`;

/**
 * Paints it.
 *
 * @param {object} [options]
 * @param {number} [options.stars=900] How many there are.
 * @param {number} [options.bright=0.07] The share of them that are large.
 * @param {number} [options.size=512] Pixels a side. A star is a pixel or two across: broad enough to be seen from a pool's rim.
 * @param {number} [options.night=0x020309] The black.
 * @param {number} [options.cloud=0x463c78] The cloud of light in it, and `thick` how plainly it shows, 0 to 1.
 * @param {number} [options.thick=0.35]
 * @param {[number, number]} [options.lies=[0.62, 0.4]] Where that lies, shares of the picture.
 * @param {number} [options.seed=1]
 * @returns {THREE.MeshBasicMaterial} Unlit, and no fog lies on it.
 */
export function createStarWater({
  stars = 900,
  bright = 0.07,
  size = 512,
  night = 0x020309,
  cloud = 0x463c78,
  thick = 0.35,
  lies = [0.62, 0.4],
  seed = 1,
} = {}) {
  const chance = mulberry32(seed),
    canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const pen = canvas.getContext('2d'),
    [x, y] = lies.map(share => share * size),
    glow = pen.createRadialGradient(x, y, 0, x, y, size / 2);
  glow.addColorStop(0, css(cloud, thick));
  glow.addColorStop(1, css(cloud, 0));
  for (const paint of [css(night, 1), glow]) {
    pen.fillStyle = paint;
    pen.fillRect(0, 0, size, size);
  }
  for (let i = 0; i < stars; i++) {
    const isBright = chance() < bright,
      radius = (isBright ? 1.6 + chance() : 0.7 + chance() * 0.6) * (size / 512);
    pen.fillStyle = `rgba(${210 + chance() * 45}, ${215 + chance() * 40}, 255, ${isBright ? 1 : 0.5 + chance() * 0.5})`;
    pen.beginPath();
    pen.arc(chance() * size, chance() * size, radius, 0, TAU);
    pen.fill();
  }
  return new THREE.MeshBasicMaterial({ map: canvasTexture(canvas, { clamp: true }), fog: false });
}
