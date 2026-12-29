/**
 * Opt-in attribution for visible frame gaps. Ordinary visits never install these wrappers.
 *
 * ```js
 * const bytes = bufferBytes(new Float32Array(100)); // what one upload gave the card
 * ```
 *
 * @level page
 * @need to find out what a single long frame was doing
 * @module
 */

import { addFrameTotals, emptyTotals } from './frame-totals.js';

/**
 * Bytes supplied by one WebGL bufferData or bufferSubData call.
 *
 * @param {number | ArrayBufferView | ArrayBuffer | null} source What the call was given: a size, or the data.
 * @param {number} [srcOffset=0] The first element taken of it.
 * @param {number} [length=0] How many elements; 0 for all the rest.
 * @returns {number} Bytes.
 */
export function bufferBytes(source, srcOffset = 0, length = 0) {
  if (typeof source === 'number') return source;
  if (!source || typeof source.byteLength !== 'number') return 0;
  const elementBytes = source.BYTES_PER_ELEMENT || 1;
  const remaining = Math.max(0, source.byteLength - srcOffset * elementBytes);
  return length ? Math.min(remaining, length * elementBytes) : remaining;
}

/**
 * Transferable bytes and object count reachable in a worker message, with shared buffers counted once.
 *
 * @param {any} value What is posted.
 * @returns {{ bytes: number, objects: number }} Its size.
 */
export function transferableSize(value) {
  const pending = [value],
    visited = new Set(),
    buffers = new Set();
  let bytes = 0,
    objects = 0;
  while (pending.length) {
    const item = pending.pop();
    if (item === null || typeof item !== 'object' || visited.has(item)) continue;
    visited.add(item);
    objects++;
    if (ArrayBuffer.isView(item)) {
      if (item.buffer instanceof ArrayBuffer && !buffers.has(item.buffer)) {
        buffers.add(item.buffer);
        bytes += item.buffer.byteLength;
      }
      continue;
    }
    if (item instanceof ArrayBuffer) {
      if (!buffers.has(item)) {
        buffers.add(item);
        bytes += item.byteLength;
      }
      continue;
    }
    for (const key in item) pending.push(item[key]);
  }
  return { bytes, objects };
}

function emptyFrame() {
  return {
    pairIds: [],
    pairDetails: [],
    at: 0,
    ms: 0,
    bufferStores: 0,
    bufferStoreBytes: 0,
    bufferWrites: 0,
    bufferWriteBytes: 0,
    copies: 0,
    copyBytes: 0,
    textures: 0,
    textureBytes: 0,
    links: 0,
    draws: 0,
    targetChanges: 0,
    firstPrograms: 0,
    firstPairs: 0,
    workers: 0,
    workerBytes: 0,
    workerObjects: 0,
    decodes: 0,
    decodeMs: 0,
    snapshotMs: 0,
    storageMs: 0,
    gcEntries: 0,
    gcMs: 0,
    heap: null,
    heapDelta: null,
  };
}

// Reuse both adjacent frames: allocations by a monitor can themselves trigger the pauses it observes.
function clearFrame(frame) {
  for (const key in frame) {
    if (key === 'pairIds' || key === 'pairDetails') frame[key].length = 0;
    else frame[key] = key === 'heap' || key === 'heapDelta' ? null : 0;
  }
}

/**
 * One compact frame record. Byte counts are submissions, not completed GPU work.
 *
 * @param {object} frame A frame that ran long, as the recorder keeps it.
 * @returns {string} One line for the log.
 */
export function formatBurstFrame(frame) {
  const pairs = frame.pairIds.length ? ` (${frame.pairIds.join(',')})` : '';
  const heap =
    frame.heap === null ? 'unavailable' : `${frame.heap.toFixed(1)} MB (${frame.heapDelta >= 0 ? '+' : ''}${frame.heapDelta.toFixed(1)})`;
  return (
    `burst at ${(frame.at / 1000).toFixed(3)} s: ${Math.round(frame.ms)} ms; ` +
    `buffer stores ${frame.bufferStores}/${frame.bufferStoreBytes} B, writes ${frame.bufferWrites}/${frame.bufferWriteBytes} B, ` +
    `GPU copies ${frame.copies}/${frame.copyBytes} B, texture writes ${frame.textures}/${frame.textureBytes} B of typed sources; ` +
    `draws ${frame.draws}, target switches ${frame.targetChanges}, links ${frame.links}, first uses ${frame.firstPrograms}, first program-target pairs ${frame.firstPairs}${pairs}; ` +
    `worker replies ${frame.workers}/${frame.workerBytes} B in ${frame.workerObjects} objects; ` +
    `canvas snapshot ${frame.snapshotMs.toFixed(1)} ms, storage write ${frame.storageMs.toFixed(1)} ms; ` +
    `decode calls ${frame.decodes}/${frame.decodeMs.toFixed(1)} ms, GC entries ${frame.gcEntries}/${frame.gcMs.toFixed(1)} ms; heap ${heap}`
  );
}

// Takes a wrapper off a browser's object again, unless another has been put over it since. One the object only inherited (not its `own`)
// is inherited again.
function putBack(owner, name, { wrapped, original, own }) {
  if (owner[name] !== wrapped) return;
  if (own) owner[name] = original;
  else delete owner[name];
}

/**
 * Record GL submissions, first program/target draws, worker replies, decodes, GC entries and heap samples around
 * requestAnimationFrame gaps. This is an opt-in diagnostic: wrappers and the frame record are restored by stop().
 * Worker bytes count reachable ArrayBuffers once. Texture bytes count typed source sizes.
 * @param {object} options
 * @param {object} options.renderer WebGL renderer whose submissions should be recorded.
 * @param {Function} options.noteLog Accepts a severity and one diagnostic message.
 * @param {Function} [options.observeReplies] Registers a pool reply listener and returns its unsubscribe function.
 * @param {boolean} [options.measureFence=false] Poll the preceding GPU fence on an independent 8 ms timer.
 * @param {object} [options.page=globalThis] Browser globals.
 * @param {Function} [options.now] Monotonic clock sharing the animation timestamp's time origin.
 * @param {number} [options.longFrameMs=50] Minimum gap to log, in milliseconds.
 * @returns {{ stop: () => void, totals: () => object }} `totals()` gives the running totals of every frame since the start, to take a
 *   snapshot from (`totalsSince`, `frameAverage`).
 */
export function createFrameBurst({
  renderer,
  noteLog,
  observeReplies,
  measureFence = false,
  page = globalThis,
  now = () => performance.now(),
  longFrameMs = 50,
}) {
  const gl = renderer.getContext(),
    restore = [],
    programs = new WeakMap(),
    programNames = new WeakMap(),
    targets = new WeakMap(),
    usedPrograms = new WeakSet(),
    usedPairs = new WeakMap(),
    defaultTarget = {},
    Observer = page.PerformanceObserver;
  let current = emptyFrame(),
    stopped = false,
    last = now(),
    previousHeap = null,
    nextProgram = 1,
    nextTarget = 1,
    activeProgram = gl.getParameter?.(gl.CURRENT_PROGRAM) ?? null,
    activeTarget = gl.getParameter?.(gl.DRAW_FRAMEBUFFER_BINDING) ?? null,
    activeMaterial = null,
    activeObject = null,
    frameHandle = 0,
    observer = null,
    previous = emptyFrame(),
    hasPrevious = false;
  const totals = emptyTotals(),
    enteredAt = last;
  for (const [at, info] of (renderer.info.programs || []).entries()) {
    programs.set(info.program, at + 1);
    programNames.set(info.program, info.name || info.type);
  }
  nextProgram = (renderer.info.programs || []).length + 1;

  function wrap(owner, name, record) {
    const original = owner?.[name];
    if (typeof original !== 'function') return;
    const own = Object.hasOwn(owner, name),
      wrapped = function () {
        if (!stopped) record(arguments);
        return original.apply(this, arguments);
      };
    owner[name] = wrapped;
    restore.push(() => putBack(owner, name, { wrapped, original, own }));
  }
  // These synchronous browser calls can run between world updates, outside the loop's script timer.
  function timeCall(owner, name, field) {
    const original = owner?.[name];
    if (typeof original !== 'function') return;
    const wrapped = function (...args) {
      const began = now();
      try {
        return original.apply(this, args);
      } finally {
        current[field] += now() - began;
      }
    };
    owner[name] = wrapped;
    restore.push(() => {
      if (owner[name] === wrapped) owner[name] = original;
    });
  }
  timeCall(page.HTMLCanvasElement?.prototype, 'toBlob', 'snapshotMs');
  timeCall(page.Storage?.prototype, 'setItem', 'storageMs');

  function programId(program) {
    if (!program) return 0;
    if (!programs.has(program)) programs.set(program, nextProgram++);
    return programs.get(program);
  }
  function targetId(target) {
    if (!target) return 0;
    if (!targets.has(target)) targets.set(target, nextTarget++);
    return targets.get(target);
  }
  function draw() {
    current.draws++;
    if (!activeProgram) return;
    let targetsSeen = usedPairs.get(activeProgram);
    if (!targetsSeen) {
      targetsSeen = new WeakSet();
      usedPairs.set(activeProgram, targetsSeen);
    }
    const target = activeTarget || defaultTarget;
    if (targetsSeen.has(target)) return;
    targetsSeen.add(target);
    current.firstPairs++;
    const pair = `${programId(activeProgram)}:${targetId(activeTarget)}`;
    if (current.pairIds.length < 4) current.pairIds.push(pair);
    if (current.pairDetails.length < 24) {
      const material = programNames.get(activeProgram) || activeMaterial?.type || 'unknown material',
        object = activeObject?.name || activeObject?.type || 'unknown object';
      current.pairDetails.push(`${pair} ${material} ${object}`);
    }
  }
  wrap(renderer, 'renderBufferDirect', args => {
    activeMaterial = args[3];
    activeObject = args[4];
  });

  wrap(gl, 'bufferData', args => {
    current.bufferStores++;
    current.bufferStoreBytes += bufferBytes(args[1], args[3], args[4]);
  });
  wrap(gl, 'bufferSubData', args => {
    current.bufferWrites++;
    current.bufferWriteBytes += bufferBytes(args[2], args[3], args[4]);
  });
  wrap(gl, 'copyBufferSubData', args => {
    current.copies++;
    current.copyBytes += args[4] || 0;
  });
  for (const name of [
    'texImage2D',
    'texSubImage2D',
    'texImage3D',
    'texSubImage3D',
    'compressedTexImage2D',
    'compressedTexSubImage2D',
    'compressedTexImage3D',
    'compressedTexSubImage3D',
  ])
    wrap(gl, name, args => {
      current.textures++;
      for (let i = args.length - 1; i >= 0; i--)
        if (args[i] && typeof args[i].byteLength === 'number') {
          current.textureBytes += args[i].byteLength;
          break;
        }
    });
  wrap(gl, 'linkProgram', args => {
    current.links++;
    programId(args[0]);
  });
  wrap(gl, 'useProgram', args => {
    activeProgram = args[0];
    if (activeProgram && !usedPrograms.has(activeProgram)) {
      usedPrograms.add(activeProgram);
      current.firstPrograms++;
    }
  });
  wrap(gl, 'bindFramebuffer', args => {
    if (args[0] !== gl.READ_FRAMEBUFFER && activeTarget !== args[1]) {
      current.targetChanges++;
      activeTarget = args[1];
    }
  });
  for (const name of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements'])
    wrap(gl, name, draw);
  const multi = gl.getExtension?.('WEBGL_multi_draw');
  if (multi)
    for (const name of [
      'multiDrawArraysWEBGL',
      'multiDrawElementsWEBGL',
      'multiDrawArraysInstancedWEBGL',
      'multiDrawElementsInstancedWEBGL',
    ])
      wrap(multi, name, draw);

  const releaseReplies = observeReplies?.(reply => {
    const size = transferableSize(reply);
    current.workers++;
    current.workerBytes += size.bytes;
    current.workerObjects += size.objects;
  });

  function decode(owner, name) {
    const original = owner?.[name];
    if (typeof original !== 'function') return;
    const own = Object.hasOwn(owner, name),
      wrapped = function (...args) {
        const began = now();
        current.decodes++;
        const result = original.apply(this, args);
        result?.then?.(
          () => {
            if (!stopped) current.decodeMs += now() - began;
          },
          () => {},
        );
        return result;
      };
    owner[name] = wrapped;
    restore.push(() => putBack(owner, name, { wrapped, original, own }));
  }
  decode(page, 'createImageBitmap');
  decode(page.HTMLImageElement?.prototype, 'decode');

  const gcSupported = !!Observer?.supportedEntryTypes?.includes('gc');
  if (gcSupported) {
    observer = new Observer(list => {
      for (const entry of list.getEntries()) {
        current.gcEntries++;
        current.gcMs += entry.duration || 0;
      }
    });
    try {
      observer.observe({ type: 'gc' });
    } catch {
      observer = null;
    }
  }
  noteLog(
    'note',
    `burst recorder started; GC performance entries ${observer ? 'supported' : 'unsupported'}, texture bytes count typed sources only`,
  );

  // A short independent timer can observe the preceding frame's GPU fence while rAF waits.
  // A signalled fence bounds command completion. It cannot measure compositor presentation.
  let fence = null,
    issued = 0,
    completed = null,
    fenceState = 'unavailable',
    lastTick = now(),
    longestTick = 0;
  function pollFence() {
    if (!fence) return;
    const status = gl.clientWaitSync(fence, 0, 0);
    if (status === gl.TIMEOUT_EXPIRED) return;
    gl.deleteSync(fence);
    fence = null;
    fenceState = status === gl.WAIT_FAILED ? 'failed' : 'signalled';
    if (fenceState === 'signalled') completed = now();
  }
  const timer =
    measureFence && typeof gl.fenceSync === 'function'
      ? page.setInterval(() => {
          const tick = now();
          longestTick = Math.max(longestTick, tick - lastTick);
          lastTick = tick;
          pollFence();
        }, 8)
      : null;

  function frame(at) {
    if (stopped) return;
    current.at = at - enteredAt;
    current.ms = at - last;
    addFrameTotals(totals, current);
    const heap = page.performance?.memory?.usedJSHeapSize;
    if (typeof heap === 'number') {
      current.heap = heap / 1048576;
      current.heapDelta = previousHeap === null ? 0 : current.heap - previousHeap;
      previousHeap = current.heap;
    }
    if (timer !== null) pollFence();
    const callbackAt = now();
    if (current.ms >= longFrameMs) {
      if (timer !== null) {
        const ready =
          completed === null
            ? fenceState
            : `signalled by +${Math.round(completed - issued)} ms, ${Math.round(callbackAt - completed)} ms before this callback`;
        noteLog(
          'note',
          `burst timing at ${(current.at / 1000).toFixed(3)} s: preceding fence ${ready}, longest timer gap ${Math.round(Math.max(longestTick, callbackAt - lastTick))} ms`,
        );
      }
      if (hasPrevious) noteLog('note', `preceding submission: ${formatBurstFrame(previous)}`);

      if (current.pairDetails.length) noteLog('note', `burst first program-target pairs: ${current.pairDetails.join(', ')}`);
      noteLog('perf', formatBurstFrame(current));
    }
    if (timer !== null) {
      if (fence) gl.deleteSync(fence);
      issued = now();
      fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      completed = null;
      fenceState = fence ? 'pending' : 'unavailable';
      longestTick = 0;
    }
    const reusable = previous;
    previous = current;
    current = reusable;
    clearFrame(current);
    hasPrevious = true;
    last = at;
    frameHandle = page.requestAnimationFrame(frame);
  }
  frameHandle = page.requestAnimationFrame(frame);
  const onHide = () => stop();
  page.addEventListener?.('pagehide', onHide, { once: true });

  function stop() {
    if (stopped) return;
    stopped = true;
    page.cancelAnimationFrame?.(frameHandle);
    observer?.disconnect();
    releaseReplies?.();
    if (timer !== null) page.clearInterval(timer);
    if (fence) gl.deleteSync(fence);
    page.removeEventListener?.('pagehide', onHide);
    for (let i = restore.length - 1; i >= 0; i--) restore[i]();
  }
  /** A copy of the running totals, so that a snapshot taken now is not changed by the frames after it. */
  function totalsNow() {
    return { ...totals };
  }
  return { stop, totals: totalsNow };
}
