/**
 * Textures from pixels a function works out or a canvas draws, and how they reach the graphics card without holding a frame.
 *
 * ```js
 * const checks = pixelTexture(64, (u, v, out) => out.fill((Math.floor(u * 8) + Math.floor(v * 8)) % 2 ? 230 : 60));
 * ```
 *
 * @level matter
 * @need a texture from a few lines of arithmetic
 * @module
 */

import { letGo } from '../../math/numbers/array-room.js';
import * as THREE from 'three';
import { atOnce } from '../../runtime/frames/in-steps.js';

/**
 * Create a canvas of the requested width and height. samplePixel(u, v, out) writes RGBA bytes at each pixel centre. A light's texture is
 * made this way, never by a canvas's own gradient: WebKit (an iPhone's engine) dithers a gradient a little in each channel
 * apart, which a night's exposure turns into red and green specks over a lantern's pool or a window's patch of light.
 */
const pixelCanvas = (width, height, samplePixel) => atOnce(pixelCanvasWork(width, height, samplePixel));

const ROWS_A_STEP = 8;
// The same in steps (runtime/frames/in-steps.js).
function* pixelCanvasWork(width, height, samplePixel) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d'),
    imageData = context.createImageData(width, height),
    pixels = imageData.data,
    out = [0, 0, 0, 255];
  for (let y = 0, pixelOffset = 0; y < height; y++) {
    if (y && y % ROWS_A_STEP === 0) yield;
    for (let x = 0; x < width; x++, pixelOffset += 4) {
      out[3] = 255;
      samplePixel((x + 0.5) / width, (y + 0.5) / height, out);
      pixels[pixelOffset] = out[0];
      pixels[pixelOffset + 1] = out[1];
      pixels[pixelOffset + 2] = out[2];
      pixels[pixelOffset + 3] = out[3];
    }
  }
  context.putImageData(imageData, 0, 0);
  return canvas;
}
/**
 * A square texture built by pixelCanvas, with options.draw(context, size) drawing over it.
 *
 * @param {number} size Pixels along a side.
 * @param {(u: number, v: number, out: number[]) => void} samplePixel Writes one pixel's bytes, `u` and `v` from 0 to 1.
 * @param {object} [options] As {@link canvasTexture}'s, and `draw`.
 * @returns {THREE.CanvasTexture} The texture.
 */
function pixelTexture(size, samplePixel, options = {}) {
  return atOnce(pixelTextureWork(size, samplePixel, options));
}
/**
 * As {@link pixelTexture}, in steps (runtime/frames/in-steps.js), for a texture made while the page draws.
 *
 * @param {number} size Pixels along a side.
 * @param {(u: number, v: number, out: number[]) => void} samplePixel Writes one pixel's bytes, `u` and `v` from 0 to 1.
 * @param {object} [options] As {@link pixelTexture}'s.
 * @returns {Generator<void, THREE.CanvasTexture>} The texture's work.
 */
function* pixelTextureWork(size, samplePixel, options = {}) {
  const canvas = yield* pixelCanvasWork(size, size, samplePixel);
  if (options.draw) options.draw(canvas.getContext('2d'), size);
  return canvasTexture(canvas, options);
}
/**
 * The value at t of a falloff given by stops [[t, value], ...] in rising t, straight between them and held beyond the ends, as a
 * canvas gradient's stops are.
 *
 * @param {number[][]} stops The stops.
 * @param {number} t Where, in the stops' own measure.
 * @returns {number} The value.
 */
function falloffAt(stops, t) {
  if (t <= stops[0][0]) return stops[0][1];
  for (let i = 1; i < stops.length; i++) {
    const [t1, v1] = stops[i];
    if (t <= t1) {
      const [t0, v0] = stops[i - 1];
      return v0 + ((v1 - v0) * (t - t0)) / (t1 - t0);
    }
  }
  return stops[stops.length - 1][1];
}
/**
 * A texture from a canvas: repeating unless clamped, in sRGB unless it holds data.
 *
 * @param {HTMLCanvasElement} canvas The canvas.
 * @param {{ clamp?: boolean, data?: boolean, aniso?: number }} [options] `aniso`: how sharp it stays at a slant (4).
 * @returns {THREE.CanvasTexture} The texture.
 */
function canvasTexture(canvas, options = {}) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = options.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  texture.colorSpace = options.data ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  texture.anisotropy = options.aniso || 4;
  return texture;
}
/**
 * A texture painted with a canvas's brush: a card, a coin, a sign.
 *
 * @param {number} width Pixels.
 * @param {number} height Pixels.
 * @param {(context: CanvasRenderingContext2D) => void} paint Paints it, from the upper left corner.
 * @param {object} [options] As {@link canvasTexture}'s.
 * @returns {THREE.CanvasTexture} The texture.
 */
function paintedTexture(width, height, paint, options = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext('2d'));
  return canvasTexture(canvas, options);
}
/**
 * A map of numbers that is written once need not stay in memory once it is on the graphics card: its array is let go there. Regenerate
 * the texture after a graphics context loss when using this option.
 *
 * @param {THREE.Texture} texture The texture.
 * @param {object} [o]
 * @param {boolean} [o.isOwn=false] Whether nobody else holds its array: its memory is then given back at once.
 * @returns {THREE.Texture} The same.
 */
function onCardOnly(texture, { isOwn = false } = {}) {
  texture.onUpdate = () => {
    if (isOwn) letGo(texture.image.data);
    texture.image.data = null;
    // A hand-built mip chain keeps its own pixel arrays, including another reference to level zero.
    for (const mip of texture.mipmaps) if (ArrayBuffer.isView(mip.data)) mip.data = null;
    texture.onUpdate = null;
  };
  return texture;
}

/**
 * Creates a banded RGBA `DataTexture` uploader for `renderer`, of floats or of bytes. Each band of contiguous texel rows
 * `[y, y + bandRows)` goes up in a single `texSubImage2D` call through Three.js's cached `WebGLState`
 * instead of one call per row, while allocating immutable GPU storage on the first upload via `initTexture`.
 * A texture that asks for its smaller sizes gets them with its last band. Falls back to `renderer.initTexture(texture)` when called without row bounds.
 *
 * @param {THREE.WebGLRenderer} renderer
 * @returns {((texture: THREE.DataTexture, y?: number, bandRows?: number) => void) & { bandUpload: true }}
 */
function createTextureBandUploader(renderer) {
  const upload = (texture, y, bandRows) => {
    if (y === undefined || bandRows === undefined) {
      renderer.initTexture(texture);
      return;
    }
    const props = renderer.properties.get(texture);
    if (!props.__webglTexture) {
      // Allocate the full immutable storage at `texture.image.height` while uploading only the first row synchronously.
      const rowFloats = texture.image.width * 4;
      texture.clearUpdateRanges();
      texture.addUpdateRange(y * rowFloats, rowFloats);
      texture.needsUpdate = true;
      renderer.initTexture(texture);
      if (bandRows <= 1) return;
      y += 1;
      bandRows -= 1;
    }
    const webglTexture = props.__webglTexture;
    if (!webglTexture || bandRows <= 0) return;
    const gl = renderer.getContext(),
      state = renderer.state,
      { width, height, data } = texture.image,
      rowFloats = width * 4;
    state.bindTexture(gl.TEXTURE_2D, webglTexture);
    state.pixelStorei(gl.UNPACK_ROW_LENGTH, 0);
    state.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0);
    state.pixelStorei(gl.UNPACK_SKIP_ROWS, 0);
    state.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    state.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    state.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    state.texSubImage2D(
      gl.TEXTURE_2D,
      0,
      0,
      y,
      width,
      bandRows,
      gl.RGBA,
      data instanceof Float32Array ? gl.FLOAT : gl.UNSIGNED_BYTE,
      data.subarray(y * rowFloats, (y + bandRows) * rowFloats),
    );
    if (texture.generateMipmaps && y + bandRows >= height) gl.generateMipmap(gl.TEXTURE_2D);
    texture.clearUpdateRanges();
  };
  upload.bandUpload = true;
  return upload;
}

export { canvasTexture, createTextureBandUploader, falloffAt, onCardOnly, paintedTexture, pixelCanvas, pixelTexture, pixelTextureWork };
