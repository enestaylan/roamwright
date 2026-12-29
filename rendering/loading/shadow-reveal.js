/**
 * Staggered shadow-caster reveal for newly shown subtrees.
 *
 * Temporarily disables `castShadow` on casters past an initial batch and re-enables them a few
 * meshes per painted frame so shadow-map passes do not absorb an entire newly shown object or
 * streamed region in one frame.
 *
 * ```js
 * const shadows = createShadowReveal();
 * ```
 *
 * @level part
 * @need a town that appears and does not throw all its shadows in one frame
 * @module
 */

import { nextFrame } from '../../runtime/frames/frame-yield.js';
import { normalizeArray } from './pre-show-collect.js';

const DEFAULT_BATCH_SIZE = 2;

/**
 * Create a coordinator that staggers `castShadow` activation across frames for newly shown subtrees.
 *
 * @param {object} [options]
 * @param {() => Promise<void>} [options.painted] Resolves after the next painted frame (defaults to `nextFrame`).
 * @param {number} [options.batchSize=2] Default shadow casters enabled per painted frame.
 * @returns {{
 *   reveal: (roots: THREE.Object3D | THREE.Object3D[], options?: object) => { done: Promise<void>, cancel: () => void, finish: () => void },
 *   finishAll: () => void,
 * }}
 */
export function createShadowReveal({ painted = nextFrame, batchSize: defaultBatchSize = DEFAULT_BATCH_SIZE } = {}) {
  const activeReveals = new Set();

  /**
   * Stagger `castShadow` activation across frames for shadow-casting meshes in `roots`.
   * Calling `cancel()` or `finish()` synchronously restores every mesh's original `castShadow = true`.
   *
   * @param {THREE.Object3D | THREE.Object3D[]} roots Subtree root or roots being shown.
   * @param {object} [options]
   * @param {number} [options.batchSize] Shadow casters enabled per painted frame.
   * @param {number} [options.initialBatch=0] Shadow casters left enabled immediately on frame 0.
   * @param {AbortSignal} [options.signal] Optional abort signal that restores all original `castShadow` flags immediately.
   * @returns {{ done: Promise<void>, cancel: () => void, finish: () => void }}
   */
  function reveal(roots, { batchSize = defaultBatchSize, initialBatch = 0, signal } = {}) {
    const rootList = normalizeArray(roots);
    // Finish any overlapping reveal on the same meshes first so every original caster is discovered.
    for (const active of activeReveals) {
      if (active.touches(rootList)) active.finish();
    }

    const casters = [];
    for (let i = 0; i < rootList.length; i++) {
      rootList[i]?.traverse(object => {
        if (object.isMesh && object.castShadow) casters.push(object);
      });
    }

    const start = Math.max(0, Math.min(initialBatch, casters.length));
    const deferred = casters.slice(start);
    if (!deferred.length || signal?.aborted) {
      return { done: Promise.resolve(), cancel() {}, finish() {} };
    }

    for (let i = 0; i < deferred.length; i++) deferred[i].castShadow = false;

    let cursor = 0;
    let settled = false;
    let resolveDone;
    const done = new Promise(resolve => {
      resolveDone = resolve;
    });
    const step = Math.max(1, batchSize);
    const deferredSet = new Set(deferred);

    const restoreAll = () => {
      if (settled) return;
      settled = true;
      for (let i = cursor; i < deferred.length; i++) deferred[i].castShadow = true;
      cursor = deferred.length;
      activeReveals.delete(controller);
      signal?.removeEventListener('abort', restoreAll);
      resolveDone();
    };

    const controller = {
      finish: restoreAll,
      touches(otherRoots) {
        let hit = false;
        for (let i = 0; i < otherRoots.length && !hit; i++) {
          otherRoots[i]?.traverse(object => {
            if (deferredSet.has(object)) hit = true;
          });
        }
        return hit;
      },
    };
    activeReveals.add(controller);
    signal?.addEventListener('abort', restoreAll, { once: true });

    (async () => {
      try {
        while (!settled && cursor < deferred.length) {
          await painted();
          if (settled) break;
          const end = Math.min(deferred.length, cursor + step);
          for (let i = cursor; i < end; i++) deferred[i].castShadow = true;
          cursor = end;
        }
      } finally {
        restoreAll();
      }
    })();

    return { done, cancel: restoreAll, finish: restoreAll };
  }

  function finishAll() {
    for (const active of [...activeReveals]) active.finish();
  }

  return { reveal, finishAll };
}
