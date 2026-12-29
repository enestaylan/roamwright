/**
 * Where a town's street lamps and lit windows throw their light, baked into one canvas texture over the lamps: every lamp's soft disc
 * added together in its red, and the windows near the street, each a soft patch on the paving before it, brightest near the wall, in
 * its green (windows built in detail, laid as they are built) or its blue (far houses' windows likely to be lit, laid from the start).
 * The ground, the walls and the people read it through the uniforms it is bound to.
 *
 * ```js
 * const map = { value: null },
 *   rect = { value: new THREE.Vector4() }; // for the ground's shader to read
 * const lights = createLampLightMap({ map, rect, takeWindows: () => [] });
 * lights.bake([{ x: 0, z: 0 }, { x: 18, z: 2 }]);
 * ```
 *
 * @level place
 * @need pools of light on the street under its lamps and windows
 * @module
 */

import * as THREE from 'three';
import { falloffAt, pixelCanvas } from '../gpu/textures.js';

/** A lamp's brightness on the map from the lamp out to its reach: `[share of the reach, brightness]`. */
export const LAMP_FALLOFF = [
  [0, 0.85],
  [0.14, 0.5],
  [0.36, 0.17],
  [0.66, 0.04],
  [1, 0],
];
/** A window's light on its patch from the point near the wall where it is brightest out to the patch's rim. */
export const WINDOW_FALLOFF = [
  [0, 0.5],
  [0.45, 0.2],
  [1, 0],
];
const PATCH = 64, // pixels to a side of a lamp's or a window's patch
  PATCH_FOCUS = 0.325; // across a window's patch, where its light is brightest

// How far a point (dx, dy) from a focus lies towards the rim of the patch's circle (radius 0.5, its middle `off` across from the
// focus): 0 at the focus, 1 on the rim, as a canvas's gradient between a point and a circle reckons it.
function towardRim(dx, dy, off) {
  const len = Math.hypot(dx, dy);
  if (len === 0) return 0;
  const b = (dx / len) * off, // the way to the point, along the way from the circle's middle to the focus
    reach = -b + Math.sqrt(b * b - (off * off - 0.25)); // from the focus to the rim, that way
  return len / reach;
}

/**
 * A town's light map of lamps and lit windows.
 * @param {object} options
 * @param {{ value: any }} options.map - The uniform the map's texture is bound to.
 * @param {{ value: { set: Function } }} options.rect - The uniform of its frame: `(x0, z0, 1 / width, 1 / depth)` in metres.
 * @param {{ value: number }} [options.on] - A uniform set to 1 once the map is baked.
 * @param {() => number[][]} options.takeWindows - Takes the lit windows added since it was last asked (`[x, z, nx, nz, width]`: a window's
 * middle, the way it faces and its width, in metres), as a house kit's `takeLitWindows`.
 * @param {number} [options.size] - Pixels to a side of the map (768).
 * @param {number} [options.margin] - Metres the map reaches beyond the outermost lamps (26).
 * @param {number} [options.lampReach] - Metres a lamp's light reaches (13).
 * @param {number[][]} [options.lampFalloff] - A lamp's brightness out to its reach ({@link LAMP_FALLOFF}).
 * @param {number} [options.windowThrow] - Metres deep a window's light lies on the paving before it (4.6).
 * @param {number} [options.windowSpread] - Metres it spreads beyond the window to either side (0.9).
 * @param {number[][]} [options.windowFalloff] - A window's brightness out to its patch's rim ({@link WINDOW_FALLOFF}).
 * @param {number} [options.anisotropy] - Anisotropic filtering of the map (8): the street is seen at a grazing angle, where a map filtered
 * alike in both directions blurs its pools together into one glow across the paving.
 * @returns {object} `bake(lamps)`: the map over the lamps `{ x, z }` (its texture bound, the windows waiting laid); `castWindows(fresh)`:
 * lays the windows built since (none when not `fresh`: their light is there already); `castFarWindows(windows)`: lays far houses'
 * windows, waiting until the map is baked; `baked()`, whether it is.
 */
export function createLampLightMap({
  map,
  rect,
  on = { value: 0 },
  takeWindows,
  size = 768,
  margin = 26,
  lampReach = 13,
  lampFalloff = LAMP_FALLOFF,
  windowThrow = 4.6,
  windowSpread = 0.9,
  windowFalloff = WINDOW_FALLOFF,
  anisotropy = 8,
}) {
  const lightMap = { ctx: null, texture: null, x0: 0, z0: 0, kx: 1, kz: 1 };
  // One lamp's light on the map, in red, worked out once and laid at every lamp.
  let lampLight = null;
  function lampPatch() {
    lampLight ??= pixelCanvas(PATCH, PATCH, (u, v, out) => {
      out[1] = out[2] = 0;
      out[0] = 255;
      out[3] = 255 * falloffAt(lampFalloff, 2 * Math.hypot(u - 0.5, v - 0.5));
    });
    return lampLight;
  }
  // One window's light, a soft patch brightest near the wall, worked out once into a small canvas for each channel and laid by a
  // transform. Its falloff runs from a point near the wall (the patch's left, a third of the way in) out to the patch's rim.
  const windowPatches = {};
  function windowPatch(channel) {
    const lit = channel === 'green' ? 1 : 2;
    windowPatches[channel] ??= pixelCanvas(PATCH, PATCH, (u, v, out) => {
      out[0] = out[1] = out[2] = 0;
      out[lit] = 255;
      out[3] = 255 * falloffAt(windowFalloff, towardRim(u - PATCH_FOCUS, v - 0.5, PATCH_FOCUS - 0.5));
    });
    return windowPatches[channel];
  }
  function layWindows(windows, channel) {
    const context = lightMap.ctx,
      patch = windowPatch(channel);
    for (const [x, z, nx, nz, width] of windows) {
      context.save();
      context.translate(
        (x + nx * windowThrow * 0.42 - lightMap.x0) * lightMap.kx,
        (z + nz * windowThrow * 0.42 - lightMap.z0) * lightMap.kz,
      );
      context.scale(lightMap.kx, lightMap.kz);
      context.rotate(Math.atan2(nz, nx));
      context.scale(windowThrow / 2, width / 2 + windowSpread);
      context.drawImage(patch, -1, -1, 2, 2);
      context.restore();
    }
    lightMap.texture.needsUpdate = true;
  }
  function castWindows(fresh = true) {
    if (!lightMap.ctx) return; // before the map is made the windows wait in the kit's list
    const windows = takeWindows();
    if (!fresh || !windows.length) return;
    layWindows(windows, 'green');
  }
  const farPending = [];
  function castFarWindows(windows) {
    farPending.push(...windows);
    if (!lightMap.ctx || !farPending.length) return;
    layWindows(farPending, 'blue');
    farPending.length = 0;
  }
  // every lamp's light on the ground, baked once: soft discs added together in the red of a canvas that covers the lamps
  function bake(lamps) {
    let x0 = 1e9,
      x1 = -1e9,
      z0 = 1e9,
      z1 = -1e9;
    for (const lamp of lamps) {
      x0 = Math.min(x0, lamp.x);
      x1 = Math.max(x1, lamp.x);
      z0 = Math.min(z0, lamp.z);
      z1 = Math.max(z1, lamp.z);
    }
    x0 -= margin;
    x1 += margin;
    z0 -= margin;
    z1 += margin;
    const side = size,
      canvas = document.createElement('canvas');
    canvas.width = canvas.height = side;
    const context = canvas.getContext('2d'),
      kx = side / (x1 - x0),
      kz = side / (z1 - z0);
    context.fillStyle = '#000';
    context.fillRect(0, 0, side, side);
    context.globalCompositeOperation = 'lighter';
    const patch = lampPatch(),
      rx = lampReach * kx,
      rz = lampReach * kz;
    for (const l of lamps) context.drawImage(patch, (l.x - x0) * kx - rx, (l.z - z0) * kz - rz, 2 * rx, 2 * rz);
    const t = new THREE.CanvasTexture(canvas);
    t.flipY = false;
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    t.anisotropy = anisotropy;
    t.colorSpace = THREE.NoColorSpace;
    t.needsUpdate = true;
    map.value = t;
    rect.value.set(x0, z0, 1 / (x1 - x0), 1 / (z1 - z0));
    on.value = 1;
    Object.assign(lightMap, { ctx: context, texture: t, x0, z0, kx, kz });
    castWindows();
    castFarWindows([]);
  }
  return { bake, castWindows, castFarWindows, baked: () => !!lightMap.ctx };
}
