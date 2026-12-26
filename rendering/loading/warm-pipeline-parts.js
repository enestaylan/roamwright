/**
 * The parts of the pipeline warm-up (`warm-pipelines.js`) that need none of its state: which objects can be drawn and with
 * which linked programs, the keys a warm draw is known by, and what `drawNow` needs to draw hidden objects and their
 * shadows (showing a hidden path for one draw, one-pixel targets in each shadow map's formats, the shadow pass's material).
 *
 * @level part
 * @module
 */
import { vertexLayoutKey as vertexLayout } from '../gpu/pixel-draw.js';
import { setAsShadowPass, shadowDepthFor } from '../materials/shadow-depth.js';
import { createMatchingRenderTarget, describeRenderTargetFormat } from '../gpu/target-format.js';

/**
 * Returns the fallback draw range when a geometry's range was temporarily zeroed (e.g. during a zero-range buffer upload
 * staged by `handToCard`), `null` when its own draw range is already positive, or `false` when it has nothing to draw.
 */
export function warmDrawRange(geometry) {
  if (!geometry?.attributes?.position?.count) return false;
  if (geometry.drawRange.count > 0) return null;
  const saved = geometry.userData?.warmDrawRange;
  return saved && saved.count > 0 ? saved : false;
}

/**
 * Whether the card can be handed the object at all: a mesh, points, a line or a sprite with a material to show, positions
 * to draw and a range and a count that draw them. An `InstancedMesh` flagged `warmWhenEmpty` (e.g. a range-windowed mesh
 * from `createInstanceWindow` whose count is temporarily 0 at arrival) is also warmable while its parent subtree is visible.
 */
export function warmable(object) {
  if (!(object.isMesh || object.isPoints || object.isLine || object.isSprite)) return false;
  const material = object.material;
  if (!material || material.visible === false) return false;
  if (warmDrawRange(object.geometry) === false) return false;
  if (object.geometry?.isInstancedBufferGeometry) {
    if (object.geometry.instanceCount > 0) return true;
    return !!object.userData?.warmWhenEmpty;
  }
  if (!object.isInstancedMesh) return true;
  if (object.count > 0) return true;
  return !!object.userData?.warmWhenEmpty && (object.instanceMatrix?.count ?? 0) > 0;
}

/**
 * Traverses visible subtrees, additionally visiting direct `warmWhenEmpty` leaf meshes (such as range-windowed
 * `InstancedMesh`es currently at `count = 0, visible = false`) without descending into hidden groups or spaces.
 *
 * @param {THREE.Object3D} object The top of the branch.
 * @param {(object: THREE.Object3D) => void} visit Called with each.
 */
export function traverseWarmable(object, visit) {
  if (object.visible === false) {
    if (object.userData?.warmWhenEmpty) visit(object);
    return;
  }
  visit(object);
  const children = object.children;
  for (let i = 0; i < children.length; i++) traverseWarmable(children[i], visit);
}

/**
 * The programs a material draws with (Three keeps one per output colour space), or null while any of them is still linking:
 * a draw that reached a linking program would wait for its link.
 *
 * @param {THREE.WebGLRenderer} renderer The renderer.
 */
export function linkedPrograms(renderer, material) {
  const list = [];
  const materials = Array.isArray(material) ? material : [material];
  for (let i = 0; i < materials.length; i++) {
    const one = materials[i];
    if (one.visible === false) continue;
    const variants = renderer.properties.get(one).programs;
    if (!variants) return null;
    for (const program of variants.values()) {
      if (!program.isReady()) return null;
      list.push(program);
    }
  }
  return list.length ? list : null;
}

/**
 * The format key of the target `into` draws into (null: the screen).
 *
 * @param {THREE.WebGLRenderTarget | null} into The target.
 * @returns {string} Equal for targets that can share a pipeline.
 */
export function targetFormatKey(into) {
  return into ? describeRenderTargetFormat(into).key : 'screen';
}

/**
 * The target a warm draw goes into: `into` as given (null: the screen), or `fallback()` where it is undefined.
 *
 * @param {object | null | undefined} into
 * @param {() => object | null} fallback
 * @returns {object | null} The target.
 */
export function targetOrDefault(into, fallback) {
  return into === undefined ? fallback() : into;
}

/**
 * The ids of `programs`, joined: part of a warm draw's key.
 *
 * @param {{ id: number }[]} programs The programs.
 * @returns {string} The numbers, with commas between.
 */
export function programIds(programs) {
  let ids = '';
  for (let i = 0; i < programs.length; i++) ids += (i ? ',' : '') + programs[i].id;
  return ids;
}

/**
 * Shows `object` and each hidden ancestor below `top`, keeping them in `shown` to be hidden again.
 *
 * @param {THREE.Object3D} object The object to show.
 * @param {THREE.Object3D} top The ancestor where the walk stops (not itself shown).
 * @param {THREE.Object3D[]} shown Filled from index 0 with the objects shown.
 * @returns {number} How many were shown.
 */
export function showHiddenPath(object, top, shown) {
  let count = 0;
  for (let parent = object; parent && parent !== top; parent = parent.parent) {
    if (parent.visible !== false) continue;
    parent.visible = true;
    shown[count++] = parent;
  }
  return count;
}

/**
 * One 1x1 target in the attachment formats of each kind of shadow map the casting lights draw into (a point light's cube
 * faces have the formats of a plane), made on first need: a shadow drawn into it builds the pipeline the light's shadow
 * pass will use, and nothing of a live map is written.
 *
 * @param {THREE.WebGLRenderer} renderer The renderer whose shadow maps are matched.
 * @returns {{ passes(lights: THREE.Light[]): { key: string, into: THREE.WebGLRenderTarget, point: boolean, light: THREE.Light }[], dispose(): void }}
 *   `passes` gives one entry per kind of map among `lights` (lights whose map is not made yet are passed over); `dispose`
 *   frees the targets.
 */
export function createShadowPixelTargets(renderer) {
  const targets = new Map();
  function passes(lights) {
    const list = [];
    if (!renderer.shadowMap?.enabled) return list;
    for (let i = 0; i < lights.length; i++) {
      const light = lights[i];
      const map = light.castShadow ? light.shadow?.map : null;
      if (!map) continue;
      const format = describeRenderTargetFormat(map);
      const point = !!light.isPointLight;
      const key = 'shadow:' + format.key + (point ? ':point' : '');
      if (list.some(pass => pass.key === key)) continue;
      let into = targets.get(format.key);
      if (!into) {
        into = createMatchingRenderTarget(1, 1, format);
        targets.set(format.key, into);
      }
      list.push({ key, into, point, light });
    }
    return list;
  }
  function dispose() {
    for (const into of targets.values()) into.dispose();
    targets.clear();
  }
  return { passes, dispose };
}

/**
 * The material the shadow pass draws `object` with, set as that pass sets it, or null where the pass would take Three's own
 * shared one (out of reach here; plain casters draw with it every shadow pass, so its pipelines are built early anyway).
 *
 * @param {THREE.WebGLRenderer} renderer The renderer whose shadow pass is matched.
 * @param {THREE.Object3D} object The caster.
 * @param {boolean} point Whether the light is a point light (its cube faces draw with the distance material).
 * @returns {THREE.Material|null} The shadow material, set for `object`'s own material.
 */
function shadowPassMaterial(renderer, object, point) {
  const own = object.material;
  if (Array.isArray(own)) return null;
  const shadow = (point ? object.customDistanceMaterial : object.customDepthMaterial) ?? shadowDepthFor(renderer, object, point);
  return shadow ? setAsShadowPass(renderer, shadow, own) : null;
}

/**
 * Sets the light a point light's distance material draws for on its properties, as the shadow pass does before it draws (the
 * material reads the light's position and shadow camera range, and throws with none).
 *
 * @param {THREE.WebGLRenderer} renderer The renderer whose material properties are set.
 * @param {THREE.Material} material The shadow material.
 * @param {THREE.Light} [light] The light it is drawn for.
 * @returns {THREE.Material} `material`.
 */
export function lendLight(renderer, material, light) {
  if (material.isMeshDistanceMaterial && light) renderer.properties.get(material).light = light;
  return material;
}

/**
 * Offers `drawNow` one draw per (target formats, programs, vertex layout) of the objects under `roots` the view shows, hidden
 * or not, and, for those that cast, one per shadow pass of `passes`. Objects still linking a program are passed over.
 *
 * @param {THREE.WebGLRenderer} renderer The renderer whose programs are read.
 * @param {Iterable<THREE.Object3D>} roots The objects (and all below them) to offer.
 * @param {object} options
 * @param {THREE.Camera} options.view The view they are drawn from (its layers pick what is offered).
 * @param {(scene: THREE.Scene) => string} options.formatsOf The format key of the target a scene's objects draw into.
 * @param {{ key: string, into: THREE.WebGLRenderTarget, point: boolean, light: THREE.Light }[]} options.passes The shadow passes, as
 *   `createShadowPixelTargets` gives them.
 * @param {(object: THREE.Object3D) => THREE.Scene|null} options.sceneOf The scene a root is drawn in, or null to skip it.
 * @param {(key: string, item: object) => void} options.offer Takes each draw's key and item.
 */
export function offerHiddenDraws(renderer, roots, { view, formatsOf, passes, sceneOf, offer }) {
  for (const root of roots) {
    const rootScene = sceneOf(root);
    if (!rootScene) continue;
    const formats = formatsOf(rootScene);
    root.traverse(object => {
      if (!warmable(object) || !object.layers.test(view.layers)) return;
      const programs = linkedPrograms(renderer, object.material);
      if (!programs) return;
      const layout = vertexLayout(object.geometry, object);
      offer(formats + '|' + programIds(programs) + '|' + layout, { object, view, rootScene, programs, hidden: true });
      if (!object.castShadow) return;
      for (let i = 0; i < passes.length; i++) {
        const material = shadowPassMaterial(renderer, object, passes[i].point);
        const shadowPrograms = material && linkedPrograms(renderer, material);
        if (!shadowPrograms) continue;
        // the side the pass sets picks the program among the shared material's variants, so it is part of the key
        offer(passes[i].key + '|' + programIds(shadowPrograms) + '|' + layout + '|' + material.side, {
          object,
          view,
          rootScene,
          programs: shadowPrograms,
          hidden: true,
          material,
          into: passes[i].into,
          light: passes[i].light,
        });
      }
    });
  }
}
