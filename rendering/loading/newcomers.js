/**
 * Whatever joins a scene that is drawn already waits, unseen, until the card has linked what it is drawn with. A mesh with a new material that is
 * drawn at once has its program linked in the middle of that frame, in the first picture that shows it, a mirror's too: some tenths of a second, for
 * a large shader a whole one, in which the page stands still. Here it joins a few frames later instead, and no frame waits.
 *
 * ```js
 * const warmup = createShaderWarmup({ renderer, scene, camera }),
 *   newcomers = createNewcomers({
 *     root: scene,
 *     link: async those => {
 *       await Promise.all([warmup.compiledPaced(those, camera, scene), warmup.warmShadowPass(those)]);
 *     },
 *   });
 * scene.add(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial())); // from now on at any time
 * const ready = newcomers.whenLinked(scene); // a promise for what has joined so far, or null
 * newcomers.step(); // each frame, before anything is drawn
 * ```
 *
 * `createWorld` does so for every world, once its first picture is ready to be shown.
 *
 * @level part
 * @need what I add to a running world does not make it stutter
 * @module
 */
import { meshKind } from './shader-warmup.js';

const isDrawn = object => (object.isMesh || object.isPoints || object.isLine || object.isSprite) && !!object.material;
const materialsOf = ({ material }) => (Array.isArray(material) ? material : [material]);
const never = () => false;

/** Marks a mesh whose maker has had its programs linked already: it is drawn from the frame in which it is added. */
export const LINKED = 'linkedAhead';

/**
 * Watches a scene for what joins it.
 *
 * @param {object} o
 * @param {THREE.Object3D} o.root All that is drawn hangs under it. What is there now is taken as linked.
 * @param {(those: { roots: THREE.Object3D[], traverse: Function, traverseVisible: Function }) => Promise<unknown>} o.link Has the programs of some
 *   meshes linked, and is kept when they are. It is given one mesh for each new pair of a material and a way to draw it, together as a root that
 *   `createShaderWarmup` takes.
 * @param {number} [o.each=1] How many such pairs are shown for the first time in one frame: the card fits each to what it is drawn into as it first draws it.
 * @returns {{ step: () => void, whenLinked: (part: THREE.Object3D) => Promise<void> | null, waiting: () => number, dispose: () => void }} `step`, once a frame before the first picture is drawn: sends for what has
 *   joined since and lets in what is ready. `whenLinked(part)` waits for the meshes already under that part to be admitted, null if none wait.
 *   Keep stepping while waiting. `waiting`: how many meshes are not seen yet.
 */
export function createNewcomers({ root, link, each = 1 }) {
  const known = new WeakMap(), // material -> the kinds of mesh it has been linked for
    met = new WeakSet(),
    groups = new Map(), // a mesh of each new pair, by the pair's name -> all that wait for it
    ready = [];
  let arrived = [],
    isOver = false;

  const isKnown = (material, kind) => !!known.get(material)?.has(kind);
  function learn(material, kind) {
    if (!known.has(material)) known.set(material, new Set());
    known.get(material).add(kind);
  }

  function meet(object, take) {
    object.traverse(one => {
      if (met.has(one)) return;
      met.add(one);
      one.addEventListener('childadded', join);
      // one with nothing in it yet is drawn by nobody: as whatever fills it, it is met too late, and linked as it is first seen
      if (isDrawn(one) && one.geometry?.attributes?.position) take(one, meshKind(one));
    });
  }
  function join({ child }) {
    if (isOver) return;
    meet(child, (mesh, kind) => {
      const fresh = materialsOf(mesh).filter(material => !isKnown(material, kind));
      if (!fresh.length) return;
      if (mesh.userData[LINKED]) return fresh.forEach(material => learn(material, kind));
      // its layers are its owner's to change meanwhile: only the asking whether a camera sees them is taken over
      mesh.layers.test = never;
      const pair = materialsOf(mesh).map(({ uuid }) => uuid).join() + kind; // prettier-ignore
      if (groups.has(pair)) groups.get(pair).meshes.push(mesh);
      else {
        const group = { pair, kind, meshes: [mesh] };
        groups.set(pair, group);
        arrived.push(group);
      }
    });
  }

  function letIn({ pair, kind, meshes, admit }) {
    groups.delete(pair);
    for (const material of materialsOf(meshes[0])) learn(material, kind);
    for (const mesh of meshes) delete mesh.layers.test;
    admit?.();
  }

  meet(root, (mesh, kind) => materialsOf(mesh).forEach(material => learn(material, kind)));

  return {
    step() {
      for (let i = 0; i < each && ready.length; i++) letIn(ready.shift());
      if (!arrived.length) return;
      const sent = arrived,
        roots = sent.map(({ meshes }) => meshes[0]);
      arrived = [];
      const done = () => ready.push(...sent);
      // one that cannot be linked is shown all the same: the renderer then says what is wrong with it
      // (the lights among them are the scene's already, and would be counted twice)
      link({ roots, traverse: visit => roots.forEach(visit), traverseVisible() {} }).then(done, done);
    },
    whenLinked(part) {
      // A shared material may have been sent for a mesh in another part of the scene.
      const inside = mesh => {
        for (let node = mesh; node; node = node.parent) if (node === part) return true;
        return false;
      };
      const waits = [];
      for (const group of groups.values()) {
        if (!group.meshes.some(inside)) continue;
        group.ready ??= new Promise(resolve => (group.admit = resolve));
        waits.push(group.ready);
      }
      return waits.length ? Promise.all(waits).then(() => {}) : null;
    },
    waiting: () => [...groups.values()].reduce((sum, { meshes }) => sum + meshes.length, 0),
    dispose() {
      isOver = true;
      for (const group of [...groups.values()]) letIn(group);
      ready.length = arrived.length = 0;
    },
  };
}
