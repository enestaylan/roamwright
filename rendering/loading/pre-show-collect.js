/**
 * Pure sizing, texture discovery, and subtree inspection helpers for `pre-show.js`.
 *
 * ```js
 * const things = new THREE.Group().add(new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ map: texture })));
 * const textures = collectSubtreeTextures(things);
 * ```
 *
 * @level part
 * @need all the textures and shapes a part of the scene will send to the card
 * @module
 */

const MATERIAL_TEXTURE_SLOTS = (
  'map normalMap roughnessMap metalnessMap emissiveMap aoMap alphaMap bumpMap displacementMap lightMap envMap ' +
  'clearcoatMap clearcoatRoughnessMap clearcoatNormalMap sheenColorMap sheenRoughnessMap specularIntensityMap ' +
  'specularColorMap transmissionMap thicknessMap'
).split(' ');

/**
 * Coerce a single item, array, or nullish value into an array without copying existing arrays.
 *
 * @template T
 * @param {T | T[] | null | undefined} value
 * @returns {T[]}
 */
export function normalizeArray(value) {
  if (!value) return [];
  return Array.isArray(value) ? value : [value];
}

/**
 * Compute the CPU byte size currently held by a `BufferGeometry`'s attributes and index.
 *
 * @param {import('three').BufferGeometry | null | undefined} geometry Geometry to inspect.
 * @returns {number} Total byte length of live typed arrays attached to `geometry`.
 */
export function geometryByteSize(geometry) {
  if (!geometry?.attributes) return 0;
  let total = 0;
  const attributes = geometry.attributes;
  for (const name in attributes) {
    const attribute = attributes[name];
    const array = attribute?.array ?? attribute?.data?.array;
    if (array?.byteLength) total += array.byteLength;
  }
  const indexArray = geometry.index?.array;
  if (indexArray?.byteLength) total += indexArray.byteLength;
  return total;
}

/**
 * Estimate the GPU upload byte size of a Three.js texture, including mipmaps when enabled.
 *
 * @param {import('three').Texture | null | undefined} texture Texture to measure.
 * @returns {number} Estimated upload size in bytes, or `0` when dimensions are unknown.
 */
export function textureByteSize(texture) {
  const image = texture?.image;
  if (!image) return 0;
  let base = 0;
  if (image.data?.byteLength) {
    base = image.data.byteLength;
  } else if (image.width > 0 && image.height > 0) {
    base = image.width * image.height * (image.depth || 1) * 4;
  }
  return texture.generateMipmaps ? Math.round(base * 1.33) : base;
}

/**
 * Whether `texture` carries initialized pixel data ready to hand to `renderer.initTexture`.
 *
 * @param {import('three').Texture | null | undefined} texture
 * @returns {boolean}
 */
export function textureHasData(texture) {
  if (!texture || !texture.isTexture) return false;
  if (texture.isDataTexture || texture.isData3DTexture || texture.isDataArrayTexture) {
    return Boolean(texture.image?.data);
  }
  const image = texture.image;
  if (!image) return false;
  if (image.data?.byteLength) return true;
  return image.width > 0 && image.height > 0;
}

/**
 * Collect unique `THREE.Texture` instances referenced by a subtree's materials (standard slots and
 * shader uniforms) plus any explicit extra textures (such as `onBeforeCompile` custom samplers).
 *
 * @param {import('three').Object3D | import('three').Object3D[]} roots Subtree root or roots to scan.
 * @param {import('three').Texture[]} [extraTextures=[]] Additional textures not exposed as standard material fields.
 * @returns {import('three').Texture[]} Deduplicated textures in discovery order.
 */
export function collectSubtreeTextures(roots, extraTextures = []) {
  const seen = new Set();
  const list = [];
  const add = tex => {
    if (!tex || !tex.isTexture || seen.has(tex)) return;
    seen.add(tex);
    list.push(tex);
  };
  for (let i = 0; i < extraTextures.length; i++) add(extraTextures[i]);
  const rootList = normalizeArray(roots);
  for (let i = 0; i < rootList.length; i++) {
    rootList[i]?.traverse(object => {
      const materials = normalizeArray(object.material);
      for (let m = 0; m < materials.length; m++) {
        const material = materials[m];
        if (!material) continue;
        for (let s = 0; s < MATERIAL_TEXTURE_SLOTS.length; s++) {
          add(material[MATERIAL_TEXTURE_SLOTS[s]]);
        }
        if (material.uniforms) {
          for (const key in material.uniforms) {
            const value = material.uniforms[key]?.value;
            if (value?.isTexture) add(value);
          }
        }
      }
    });
  }
  return list;
}

/**
 * Stable cache key for a single material or material array.
 *
 * @param {import('three').Material | import('three').Material[] | null | undefined} material
 * @returns {string}
 */
export function materialKey(material) {
  if (Array.isArray(material)) return material.map(m => m?.uuid ?? '').join(',');
  return material?.uuid ?? '';
}

/**
 * Whether `object` is `ancestor` or a descendant of it in the scene graph.
 *
 * @param {import('three').Object3D | null | undefined} object
 * @param {import('three').Object3D | null | undefined} ancestor
 * @returns {boolean}
 */
export function isDescendantOf(object, ancestor) {
  for (let cur = object; cur; cur = cur.parent) {
    if (cur === ancestor) return true;
  }
  return false;
}

/**
 * Watches shapes that wait to be sent to the card, for one whose owner lets it go meanwhile. Had the picture drawn it before, its arrays are gone and its buffers too, and three.js
 * throws when it is to send it again.
 *
 * @param {import('three').Object3D | import('three').Object3D[]} roots Subtree root or roots.
 * @param {import('three').BufferGeometry[]} [extraGeometries=[]] Standalone geometries besides.
 * @returns {{ isGone: (geometry: import('three').BufferGeometry) => boolean, end: () => void }} `end` stops watching.
 */
export function watchWaiting(roots, extraGeometries = []) {
  const waiting = new Set(extraGeometries),
    gone = new WeakSet(),
    note = ({ target }) => gone.add(target);
  for (const root of normalizeArray(roots)) root?.traverse(({ geometry }) => geometry && waiting.add(geometry));
  for (const geometry of waiting) geometry?.addEventListener('dispose', note);
  return {
    isGone: geometry => gone.has(geometry),
    end() {
      for (const geometry of waiting) geometry?.removeEventListener('dispose', note);
    },
  };
}

/**
 * The geometries of a subtree (and extra standalone ones) not yet uploaded, each once, with the drawable that shows it,
 * whether that drawable is already in `scene` and whether the scene shows it now.
 *
 * @param {import('three').Object3D | import('three').Object3D[]} roots Subtree root or roots.
 * @param {import('three').BufferGeometry[]} extraGeometries Standalone geometries to upload with them.
 * @param {import('three').Material | null} fallbackMaterial Material for the standalone geometries.
 * @param {import('three').Object3D} scene The live scene.
 * @param {WeakSet<import('three').BufferGeometry>} uploaded Geometries already on the card.
 * @returns {Array<{ geometry: import('three').BufferGeometry, mesh: import('three').Object3D | null, attached: boolean, shown: boolean,
 *   material: import('three').Material | null }>}
 */
export function collectGeometryItems(roots, extraGeometries, fallbackMaterial, scene, uploaded) {
  const items = [];
  const seen = new Set();
  const rootList = normalizeArray(roots);
  for (let i = 0; i < rootList.length; i++) {
    rootList[i]?.traverse(object => {
      if (!(object.isMesh || object.isPoints || object.isLine)) return;
      const geometry = object.geometry;
      if (!geometry?.attributes?.position?.count || seen.has(geometry) || uploaded.has(geometry)) return;
      if (!object.material || object.material.visible === false) return;
      seen.add(geometry);
      items.push({
        geometry,
        mesh: object,
        attached: isDescendantOf(object, scene),
        shown: isShown(object, scene),
        material: object.material,
      });
    });
  }
  for (let i = 0; i < extraGeometries.length; i++) {
    const geometry = extraGeometries[i];
    if (!geometry?.attributes?.position?.count || seen.has(geometry) || uploaded.has(geometry)) continue;
    seen.add(geometry);
    items.push({ geometry, mesh: null, attached: false, shown: false, material: fallbackMaterial });
  }
  return items;
}

/**
 * Whether the live scene may draw `object` now: it is in `scene` and neither it nor any ancestor is hidden.
 *
 * @param {import('three').Object3D} object
 * @param {import('three').Object3D} scene
 * @returns {boolean}
 */
function isShown(object, scene) {
  for (let o = object; o; o = o.parent) {
    if (!o.visible) return false;
    if (o === scene) return true;
  }
  return false;
}
