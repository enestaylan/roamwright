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
 */
export function glowMesh(geometry, hex, boost, parent, shared = true) {
  const mesh = new THREE.Mesh(geometry, glowMaterial(hex, boost, null, false, shared));
  parent?.add(mesh);
  return mesh;
}

/** Return the shared additive material for a textured pool of light. Clone it before changing its appearance. */
export function lightPoolMaterial(hex, strength, map, fogFades) {
  return glowMaterial(hex, strength, map, fogFades, true);
}

const flatShapes = new Map();

/** A shared horizontal circle (radius, segments) or rectangle (width, depth) for static water and light fittings. */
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
