/**
 * Sends the card what a world holds and nobody has looked at yet, a little in each frame and the nearest first. The renderer sends a mesh in the
 * frame that first shows it: whoever turns round, or flies over a hill, then waits for all that comes into view at once, and until then the page
 * holds every array of it. Sent ahead, it is there when it is seen, and its arrays are let go.
 *
 * ```js
 * const ahead = createSentAhead({ renderer, scene, camera, root: scene });
 * ahead.start(); // once the first picture stands; what joins the scene later is found by itself
 * ahead.dispose(); // when the scene is let go: until then it looks for new meshes every little while
 * ```
 *
 * `createWorld` does so for every world.
 *
 * @level part
 * @need no jolt when one turns round or flies on, and no second copy of what the card has
 * @module
 */
import { attributeStore, isKeptOnPage } from '../../geometry/meshes/geometry-view.js';
import { createPreShow } from './pre-show.js';
import { watchWaiting } from './pre-show-collect.js';

const AT_ONCE = 48, // meshes chosen together, before it is asked again what is nearest
  EACH = 6, // of them to a frame, as far as its bytes go
  LOOKS = 1500, // milliseconds between two looks for what has joined, once all is sent
  WAITED_FOR = 4e6; // bytes to a frame of what somebody waits to show: a hall's furniture, a hundred megabytes of it, is there in half a second

// Whether some of a mesh's arrays are only held until the card has them.
function isHeld({ attributes, index }) {
  for (const attribute of index ? [...Object.values(attributes), index] : Object.values(attributes)) {
    if (attribute.isGLBufferAttribute) continue;
    const { store, array } = attributeStore(attribute);
    if (array?.length && Object.hasOwn(store, 'onUploadCallback') && !isKeptOnPage(store)) return true;
  }
  return false;
}

/**
 * @param {object} o
 * @param {THREE.WebGLRenderer} o.renderer
 * @param {THREE.Scene} o.scene
 * @param {THREE.Camera} o.camera The visitor's: what is nearest to it goes first.
 * @param {THREE.Object3D} [o.root=scene] Of what hangs under it all is sent.
 * @param {number} [o.bytesPerFrame=1.5e6] The most that goes to the card in a frame, but for a larger shape that may be seen meanwhile, which goes whole; one
 *   that is hidden goes in pieces.
 * @param {() => boolean} [o.mayGo] Whether there is room for it now: asked before each few meshes, so that nothing is sent while frames are late.
 * @param {(what: () => void, ms: number) => unknown} [o.later=setTimeout]
 * @returns {{ start: () => void, left: () => number, send: (meshes: THREE.Mesh[]) => Promise<void>, dispose: () => void }} `left`: how many meshes it still found to send when it last
 *   looked; `send` sends these before all others, one call after another: whoever has just made them shows them once it is kept, so that no frame has them to send whole.
 */
export function createSentAhead({ renderer, scene, camera, root = scene, bytesPerFrame = 1.5e6, mayGo = () => true, later = setTimeout }) {
  const preShow = createPreShow({ renderer, scene, camera, maxBytesPerFrame: bytesPerFrame, maxMeshesPerFrame: EACH }),
    stop = new AbortController(),
    asked = createPreShow({ renderer, scene, camera, maxBytesPerFrame: WAITED_FOR, maxMeshesPerFrame: EACH }),
    tried = new WeakSet(); // shapes that were sent once: one the card did not take is left to the renderer
  let before = Promise.resolve(), // what was sent for whoever waits
    isOver = false,
    hasBegun = false,
    left = 0;

  function awayFrom({ geometry, matrixWorld }) {
    const { x, y, z } = camera.position,
      { elements: m } = matrixWorld,
      { center: c, radius } = geometry.boundingSphere ?? { center: { x: 0, y: 0, z: 0 }, radius: 0 };
    return (
      Math.hypot(
        m[0] * c.x + m[4] * c.y + m[8] * c.z + m[12] - x,
        m[1] * c.x + m[5] * c.y + m[9] * c.z + m[13] - y,
        m[2] * c.x + m[6] * c.y + m[10] * c.z + m[14] - z,
      ) - radius
    );
  }
  function nearest() {
    const found = new Map();
    root.traverse(one => {
      if (one.isMesh && one.material && !found.has(one.geometry) && !tried.has(one.geometry) && isHeld(one.geometry))
        found.set(one.geometry, { mesh: one, away: awayFrom(one) });
    });
    left = found.size;
    return [...found.values()].sort((a, b) => a.away - b.away).slice(0, AT_ONCE);
  }
  async function go() {
    if (isOver) return;
    const next = mayGo() ? nearest() : [];
    for (const { mesh } of next) tried.add(mesh.geometry);
    // (what it is drawn with is linked by who brings it, `createNewcomers`; as meshes of the scene, for one that may come into view meanwhile must go whole)
    if (next.length)
      await preShow
        .prepare(
          next.map(({ mesh }) => mesh),
          { warmPipelines: false, signal: stop.signal },
        )
        .catch(error => {
          if (!isOver) console.warn(`sent ahead: ${error.message}`);
        });
    if (!isOver) later(go, next.length ? 0 : LOOKS);
  }
  return {
    start() {
      if (hasBegun) return;
      hasBegun = true;
      void go();
    },
    left: () => left,
    send(meshes) {
      for (const { geometry } of meshes) tried.add(geometry);
      const waiting = watchWaiting(meshes), // for their turn may be some frames away
        sent = before
          .then(() => {
            const here = meshes.filter(({ geometry }) => !waiting.isGone(geometry));
            waiting.end();
            return !isOver && asked.prepare(here, { warmPipelines: false, signal: stop.signal });
          })
          .then(
            () => {},
            () => {}, // the frame that shows them sends them
          );
      before = sent;
      return sent;
    },
    dispose() {
      isOver = true;
      stop.abort();
      preShow.dispose();
      asked.dispose();
    },
  };
}
