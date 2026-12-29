/**
 * Hands buffers to the graphics card a part at a time, so that a large mesh that has just been built does not hold the frame that
 * first draws it.
 *
 * ```js
 * const handOver = createHandOver({ painted: () => new Promise(requestAnimationFrame), frameShare: () => 2e6 });
 * ```
 *
 * @level part
 * @need a large mesh sent to the graphics card over several frames
 * @module
 */

/**
 * Shares what a frame may hand over between temporary draws of no range and writes straight into the buffers.
 * @param {object} options
 * @param {() => Promise<unknown>} options.painted Kept once the browser has painted.
 * @param {() => number} options.frameShare The bytes a frame may hand over now.
 * @returns {object} The share, in bytes: `frameShare()` is all of it, `shareLeft()` what is left, `frameFull()` whether none is; `countHanded(bytes)` takes
 *   from it, `nextShare(paint)` promises the next frame's, and `frameDrawn()`, after each frame, gives it.
 *   The work: `handToCard(roots, signal)` promises when all of `roots` is on the card; `paced(steps, signal)` runs a generator that yields
 *   the bytes it wrote at each step, a share a frame, and `drain(steps, signal)` runs one to its end at once.
 *   `heldBytes(geometry)` is what a geometry has still to hand over, `hasPending()` whether any work waits, `anyFrameDrawn()` whether a frame has
 *   been drawn yet, and `framesDrawn()` how many, for work worth doing once a drawn frame and not at every step of the world.
 */
export function createHandOver({ painted, frameShare }) {
  let handing = Promise.resolve();
  let handed = 0,
    drawn = 0,
    flushing = 0;
  const beforeFirst = [];
  // Overlapping roots may refer to the same geometry before it has drawn.
  const inHand = new WeakSet();
  function frameDrawn() {
    drawn++;
    handed = 0;
    if (beforeFirst.length) {
      restore(beforeFirst);
      beforeFirst.length = 0;
    }
  }
  const countHanded = bytes => {
    handed += bytes;
  };
  const frameFull = () => handed >= frameShare();
  // The bytes this frame's share still has room for: what a piece sent in parts may write now (PieceBatch.stepUpload)
  const shareLeft = () => Math.max(0, frameShare() - handed);
  // A browser can paint without rendering a scene while loading.
  async function nextShare(paint = painted) {
    const was = drawn;
    await paint();
    if (drawn === was) handed = 0;
  }

  const heldBytes = geometry =>
    Object.values(geometry.attributes).reduce((sum, attribute) => sum + (attribute.array?.byteLength ?? 0), 0) +
    (geometry.index?.array?.byteLength ?? 0);
  const letsGo = geometry => Object.values(geometry.attributes).some(attribute => Object.hasOwn(attribute, 'onUploadCallback'));

  function handToCard(roots, signal) {
    const turn = handing.then(() => handOver(roots, signal));
    handing = turn.catch(() => {});
    return turn;
  }
  async function handOver(roots, signal) {
    signal?.throwIfAborted();
    const found = new Map();
    for (const root of roots)
      root.traverse(o => {
        if (o.isMesh && !o.isSkinnedMesh && !inHand.has(o.geometry) && heldBytes(o.geometry) && letsGo(o.geometry))
          found.set(o.geometry, [...(found.get(o.geometry) ?? []), o]);
      });

    const batch = [];
    const restoreBatch = () => {
      restore(batch);
      batch.length = 0;
    };
    const flush = async () => {
      flushing++;
      signal?.addEventListener('abort', restoreBatch, { once: true });
      try {
        await nextShare();
      } finally {
        flushing--;
        signal?.removeEventListener('abort', restoreBatch);
        restoreBatch();
      }
    };
    for (const [geometry, meshes] of found) {
      signal?.throwIfAborted();
      if (inHand.has(geometry)) continue;
      inHand.add(geometry);
      const range = { ...geometry.drawRange },
        was = meshes.map(mesh =>
          mesh.isInstancedMesh
            ? { visible: mesh.visible, frustumCulled: mesh.frustumCulled, count: mesh.count }
            : { visible: mesh.visible, frustumCulled: mesh.frustumCulled },
        );
      geometry.setDrawRange(0, 0);
      if (geometry.userData) geometry.userData.warmDrawRange = range;
      for (const mesh of meshes) {
        mesh.visible = true;
        mesh.frustumCulled = false;
        if (mesh.isInstancedMesh && mesh.count === 0 && (mesh.instanceMatrix?.count ?? 0) > 0) mesh.count = 1;
      }
      // The first render uploads everything queued before the render loop started.
      if (!drawn && !signal) {
        beforeFirst.push([geometry, meshes, range, was]);
        continue;
      }
      countHanded(heldBytes(geometry));
      batch.push([geometry, meshes, range, was]);
      if (frameFull()) await flush();
    }
    if (batch.length) await flush();
    signal?.throwIfAborted();
  }
  function restore(handedOver) {
    for (const [geometry, meshes, range, was] of handedOver) {
      geometry.setDrawRange(range.start, range.count);
      if (geometry.userData) delete geometry.userData.warmDrawRange;
      inHand.delete(geometry);
      meshes.forEach((m, i) => Object.assign(m, was[i]));
    }
  }

  async function paced(steps, signal) {
    try {
      while (true) {
        signal?.throwIfAborted();
        if (frameFull()) await nextShare();
        signal?.throwIfAborted();
        const step = steps.next();
        if (step.done) return step.value;
        countHanded(step.value);
        if (frameFull()) await nextShare();
      }
    } catch (error) {
      steps.return?.();
      throw error;
    }
  }
  function drain(steps, signal) {
    try {
      while (true) {
        signal?.throwIfAborted();
        const step = steps.next();
        if (step.done) return step.value;
      }
    } catch (error) {
      steps.return?.();
      throw error;
    }
  }

  const anyFrameDrawn = () => drawn > 0;
  const hasPending = () => beforeFirst.length > 0 || flushing > 0;
  return {
    anyFrameDrawn,
    countHanded,
    drain,
    frameDrawn,
    frameFull,
    frameShare,
    framesDrawn: () => drawn,
    handToCard,
    hasPending,
    heldBytes,
    nextShare,
    paced,
    shareLeft,
  };
}
