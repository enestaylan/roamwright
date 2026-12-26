/**
 * Things that glow without lighting anything: window panes, lamp glass, pools of light on the ground. Equal ones share a material, so
 * many cost little.
 *
 * ```js
 * const pane = glowMesh(new THREE.PlaneGeometry(0.6, 0.9), 0xffb45e, 1.4, scene);
 * ```
 *
 * @level matter
 * @need a lit window or a lamp's glass, for next to nothing
 * @module
 */

import * as THREE from 'three';

const corePalette = new Map();
const poolPalettes = new WeakMap();
const tint = new THREE.Color();
const PALETTE_LIMIT = 64;

// Most places use only a handful of lights. A weak entry lets a discarded fitting go,
// and the limit bounds the keys even for worlds that generate colours continuously.
function glowMaterial(hex, boost, map, fogFades, shared) {
  tint.set(hex).multiplyScalar(boost);
  let palette, key;
  if (shared) {
    palette = corePalette;
    if (map) {
      palette = poolPalettes.get(map);
      if (!palette) poolPalettes.set(map, (palette = new Map()));
    }
    key = `${tint.r},${tint.g},${tint.b},${fogFades}`;
    const kept = palette.get(key)?.deref();
    if (kept) return kept;
  }
  const material = new THREE.MeshBasicMaterial({ color: tint });
  if (map) {
    material.map = map;
    material.blending = THREE.AdditiveBlending;
    material.depthWrite = false;
    material.transparent = true;
    if (fogFades) material.defines = { FOG_FADES: '' };
  }
  if (shared) {
    if (palette.size >= PALETTE_LIMIT && !palette.has(key)) palette.delete(palette.keys().next().value);
    palette.set(key, new WeakRef(material));
  }
  return material;
}

/**
 * Make an unlit mesh of the supplied shape, sRGB colour and linear brightness, optionally adding it to a group.
 * Equal colours share a material. Pass false for shared when the caller will change the material.
 *
 * @param {THREE.BufferGeometry} geometry The shape.
 * @param {number} hex Its colour (sRGB).
 * @param {number} boost How bright: 1 is the colour as it is, more is light.
 * @param {THREE.Object3D} [parent] What it is added to.
 */
export function glowMesh(geometry, hex, boost, parent, shared = true) {
  const mesh = new THREE.Mesh(geometry, glowMaterial(hex, boost, null, false, shared));
  parent?.add(mesh);
  return mesh;
}

/**
 * Return the shared additive material for a textured pool of light. Clone it before changing its appearance.
 *
 * @param {number} hex The light's colour (sRGB).
 * @param {number} strength How bright it is.
 * @param {THREE.Texture | null} map The pool's shape: bright in the middle, dark at its edge.
 * @param {boolean} fogFades Whether fog hides it, as it should out of doors.
 */
export function lightPoolMaterial(hex, strength, map, fogFades) {
  return glowMaterial(hex, strength, map, fogFades, true);
}

const flatShapes = new Map();

/**
 * A shared horizontal circle (radius, segments) or rectangle (width, depth) for static water and light fittings.
 *
 * @param {'circle' | 'rectangle'} shape The outline; anything but `'circle'` is a rectangle.
 * @param {number} width The circle's radius, or the rectangle's width, metres.
 * @param {number} detail The circle's pieces, or the rectangle's depth, metres.
 * @returns {THREE.BufferGeometry} The shape, lying flat. It is shared: do not change it.
 */
export function flatFittingGeometry(shape, width, detail) {
  const key = `${shape}:${width}:${detail}`;
  let geometry = flatShapes.get(key)?.deref();
  if (!geometry) {
    geometry = shape === 'circle' ? new THREE.CircleGeometry(width, detail) : new THREE.PlaneGeometry(width, detail);
    geometry.rotateX(-Math.PI / 2);
    if (flatShapes.size >= PALETTE_LIMIT && !flatShapes.has(key)) flatShapes.delete(flatShapes.keys().next().value);
    flatShapes.set(key, new WeakRef(geometry));
  }
  return geometry;
}
