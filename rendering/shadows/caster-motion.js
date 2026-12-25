/**
 * Tells whether anything that throws a shadow near a lamp has moved, so that the lamp's shadow is drawn again only when it has.
 *
 * ```js
 * const motionNear = createCasterMotion({ scene, elapsed: () => performance.now() / 1000 });
 * ```
 *
 * @level part
 * @need a lamp's shadow drawn again only when something near it has moved
 * @module
 */

/**
 * Coarse movement signatures for point-light shadow refresh. A skinned caster in range returns -1. Instances contribute their
 * nearby transforms and reuse cached sums.
 *
 * The casters are listed from the scene when a light asks and the list is older than `listInterval` seconds; until then the
 * list holds them, so a place let go calls `forget`, or its meshes stay held until a light next asks.
 *
 * @param {object} options
 * @param {THREE.Scene} options.scene - The scene whose visible shadow casters are listed.
 * @param {() => number} options.elapsed - Seconds since the page began.
 * @param {number} [options.listInterval=2] - Seconds a list of the casters stands before it is made again.
 * @param {number} [options.skinnedRadius=2] - Metres added to a light's reach for a skinned caster, which moves at its joints.
 * @returns {{ stirsOf: (x: number, y: number, z: number, reach: number) => number, forget: () => void }}
 */
export function createCasterMotion({ scene, elapsed, listInterval = 2, skinnedRadius = 2 }) {
  let listedAt = -Infinity;
  const skinned = [],
    instanced = [];

  function list(now) {
    listedAt = now;
    skinned.length = instanced.length = 0;
    scene.traverseVisible(object => {
      if (!object.castShadow) return;
      if (object.isSkinnedMesh) skinned.push(object);
      else if (object.isInstancedMesh) instanced.push(object);
    });
  }

  // A sum of where every instance within reach of (x, y, z) stands and how it is turned, or -1 when a figure stands there. A mesh
  // whose instances and own place are as they were keeps the share it had (most never change: a market's stalls, a grove).
  let atX = NaN,
    atY = NaN,
    atZ = NaN,
    lastReach = NaN;
  const cached = new WeakMap();
  function stirsOf(x, y, z, reach) {
    const now = elapsed();
    if (now - listedAt > listInterval) list(now);
    for (let i = 0; i < skinned.length; i++) {
      const object = skinned[i],
        e = object.matrixWorld.elements,
        r = reach + skinnedRadius;
      if (object.visible && (e[12] - x) ** 2 + (e[13] - y) ** 2 + (e[14] - z) ** 2 < r * r) return -1;
    }
    const moved = x !== atX || y !== atY || z !== atZ || reach !== lastReach;
    atX = x;
    atY = y;
    atZ = z;
    lastReach = reach;
    let sum = 0;
    for (let i = 0; i < instanced.length; i++) {
      const object = instanced[i];
      if (!object.visible || !object.count) continue;
      let sample = cached.get(object);
      if (!sample) {
        sample = { matrix: object.matrixWorld.clone(), version: -1, count: 0, sum: 0 };
        cached.set(object, sample);
      }
      const version = (object.instanceMatrix.data ?? object.instanceMatrix).version;
      if (moved || sample.version !== version || sample.count !== object.count || !sample.matrix.equals(object.matrixWorld)) {
        sample.version = version;
        sample.count = object.count;
        sample.matrix.copy(object.matrixWorld);
        sample.sum = shareOf(object, object.matrixWorld.elements, x, y, z, reach);
      }
      sum += sample.sum * (i + 1);
    }
    return sum;
  }
  // One mesh's share: its instances within reach, each by its place in the world (by the mesh's own matrix, mostly none) and turn.
  function shareOf(object, world, x, y, z, reach) {
    if (!object.geometry.boundingSphere) object.geometry.computeBoundingSphere();
    const matrix = object.instanceMatrix,
      instanceMatrices = matrix.array,
      stride = matrix.data?.stride ?? 16,
      range = reach + object.geometry.boundingSphere.radius;
    let sum = 0;
    for (let k = 0; k < object.count; k++) {
      const j = k * stride + (matrix.offset ?? 0),
        px = instanceMatrices[j + 12],
        py = instanceMatrices[j + 13],
        pz = instanceMatrices[j + 14],
        wx = world[0] * px + world[4] * py + world[8] * pz + world[12],
        wy = world[1] * px + world[5] * py + world[9] * pz + world[13],
        wz = world[2] * px + world[6] * py + world[10] * pz + world[14];
      if ((wx - x) ** 2 + (wy - y) ** 2 + (wz - z) ** 2 < range * range)
        sum += (k + 1) * (wx + 3 * wy + 7 * wz + instanceMatrices[j] + 5 * instanceMatrices[j + 2]);
    }
    return sum;
  }

  // Lets the listed casters go: nothing here holds a mesh until a light asks again, and then they are listed afresh.
  function forget() {
    skinned.length = instanced.length = 0;
    listedAt = -Infinity;
  }

  return { stirsOf, forget };
}
