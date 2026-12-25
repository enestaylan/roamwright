// In-page flight profiler and presentation-gap summarizer, installed only on profiling runs
// (the uninstrumented flight remains the acceptance guard).
'use strict';

/**
 * Installs per-frame script, streaming-quarter, shadow, reflection, and GPU-timer instrumentation on the page.
 * Each leg records its partial batch writes by frame, block, kind, detail, job and ticket. Drops include
 * the distance mask and the block's residency charge before removal.
 * Handed to `page.evaluate(installFlightProfile, driver.contract)`.
 *
 * @param {string} [debugName='APP'] Global name of the page's debug object (`window[debugName]`).
 */
function installFlightProfile(debugName = 'APP') {
  const game = window[debugName],
    renderer = game.renderer,
    gl = renderer.getContext();
  const timer = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  const timedLeg = new WeakMap();
  let leg = null,
    frame,
    previousScript,
    currentWork;

  function emptyWork() {
    return { calls: 0, triangles: 0, vertices: 0 };
  }

  function resetFrame() {
    frame = {
      streamMs: 0,
      shadowTris: 0,
      reflectionTris: 0,
      passes: { scene: emptyWork(), mirror: emptyWork(), post: emptyWork(), shadows: [] },
      installed: 0,
      blockUploadBytes: 0,
      bufferStores: 0,
      bufferWrites: 0,
      gpuCopyBytes: 0,
      textureWrites: 0,
      programLinks: 0,
    };
  }
  resetFrame();
  // Count driver submissions separately from completed building jobs. A GPU-to-GPU copy
  // can move an entire old batch, while its newly installed piece accounts for only a few bytes.
  for (const [field, names] of Object.entries({
    bufferStores: ['bufferData'],
    bufferWrites: ['bufferSubData'],
    textureWrites: [
      'texImage2D',
      'texSubImage2D',
      'texImage3D',
      'texSubImage3D',
      'texStorage2D',
      'texStorage3D',
      'compressedTexImage2D',
      'compressedTexSubImage2D',
      'compressedTexImage3D',
      'compressedTexSubImage3D',
    ],
    programLinks: ['linkProgram'],
  })) {
    for (const name of names) {
      const original = gl[name];
      if (original)
        gl[name] = function (...args) {
          if (leg) frame[field]++;
          return original.apply(this, args);
        };
    }
  }
  const copy = gl.copyBufferSubData;
  if (copy)
    gl.copyBufferSubData = function (source, destination, from, to, bytes) {
      if (leg) frame.gpuCopyBytes += bytes;
      return copy.call(this, source, destination, from, to, bytes);
    };

  // Count the submissions themselves, including the engine's manual multi-draws, which Three's
  // render-info counters cannot attribute to a pass. A multi-draw API call is one call here, as it
  // is in renderer.info; its vertex count is the sum of all its pieces.
  function countDraw(mode, count, instances = 1) {
    if (!leg || !currentWork) return;
    currentWork.calls++;
    currentWork.vertices += count * instances;
    if (mode === gl.TRIANGLES) currentWork.triangles += (count * instances) / 3;
  }
  function countMulti(mode, counts, offset, drawCount, instances, instancesOffset) {
    if (!leg || !currentWork) return;
    currentWork.calls++;
    for (let i = 0; i < drawCount; i++) {
      const count = counts[offset + i] * (instances ? instances[instancesOffset + i] : 1);
      currentWork.vertices += count;
      if (mode === gl.TRIANGLES) currentWork.triangles += count / 3;
    }
  }
  const drawArrays = gl.drawArrays,
    drawElements = gl.drawElements,
    drawArraysInstanced = gl.drawArraysInstanced,
    drawElementsInstanced = gl.drawElementsInstanced;
  gl.drawArrays = function (mode, first, count) {
    countDraw(mode, count);
    return drawArrays.call(this, mode, first, count);
  };
  gl.drawElements = function (mode, count, type, offset) {
    countDraw(mode, count);
    return drawElements.call(this, mode, count, type, offset);
  };
  gl.drawArraysInstanced = function (mode, first, count, instances) {
    countDraw(mode, count, instances);
    return drawArraysInstanced.call(this, mode, first, count, instances);
  };
  gl.drawElementsInstanced = function (mode, count, type, offset, instances) {
    countDraw(mode, count, instances);
    return drawElementsInstanced.call(this, mode, count, type, offset, instances);
  };
  const multi = gl.getExtension('WEBGL_multi_draw');
  if (multi) {
    const multiArrays = multi.multiDrawArraysWEBGL,
      multiElements = multi.multiDrawElementsWEBGL,
      multiInstanced = multi.multiDrawElementsInstancedWEBGL;
    multi.multiDrawArraysWEBGL = function (mode, starts, startsOffset, counts, countsOffset, drawCount) {
      countMulti(mode, counts, countsOffset, drawCount);
      return multiArrays.call(this, mode, starts, startsOffset, counts, countsOffset, drawCount);
    };
    multi.multiDrawElementsWEBGL = function (mode, counts, countsOffset, type, starts, startsOffset, drawCount) {
      countMulti(mode, counts, countsOffset, drawCount);
      return multiElements.call(this, mode, counts, countsOffset, type, starts, startsOffset, drawCount);
    };
    multi.multiDrawElementsInstancedWEBGL = function (mode, counts, countsOffset, type, starts, startsOffset, instances, at, drawCount) {
      countMulti(mode, counts, countsOffset, drawCount, instances, at);
      return multiInstanced.call(this, mode, counts, countsOffset, type, starts, startsOffset, instances, at, drawCount);
    };
  }

  // Read the results of the page's own whole-frame timers. Associate a delayed result
  // with the leg on which the query began, and exclude disjoint results.
  if (timer) {
    const begin = gl.beginQuery,
      read = gl.getQueryParameter;
    gl.beginQuery = function (target, query) {
      if (target === timer.TIME_ELAPSED_EXT && leg) timedLeg.set(query, { leg, atMs: performance.now() - leg.start });
      return begin.call(this, target, query);
    };
    gl.getQueryParameter = function (query, name) {
      const value = read.call(this, query, name);
      const owner = name === gl.QUERY_RESULT && timedLeg.get(query);
      if (owner) {
        owner.leg.gpu.push({ atMs: owner.atMs, ms: value / 1e6 });
        timedLeg.delete(query);
      }
      return value;
    };
  }
  const ticketIds = new WeakMap();
  const jobs = new WeakMap();
  let nextTicket = 0,
    nextJob = 0;
  for (const [quarterIndex, quarter] of (game.quarters || []).entries()) {
    const sent = [];
    let block;
    const drop = quarter.drop;
    if (drop)
      quarter.drop = function (cell, kinds) {
        if (leg) {
          leg.drops.push({
            frame: leg.frames.length,
            quarter: quarterIndex,
            x: cell.x,
            z: cell.z,
            rank: cell.rank,
            kinds,
            beyond: this.beyond(cell) & kinds,
            bytesHeld: cell.bytes,
          });
        }
        return drop.call(this, cell, kinds);
      };
    for (const [kind, batch] of Object.entries(quarter.batches || {})) {
      const step = batch.stepUpload;
      batch.stepUpload = function (ticket, budget) {
        const bytes = step.call(this, ticket, budget);
        if (leg && block && bytes) {
          if (!ticketIds.has(ticket)) ticketIds.set(ticket, nextTicket++);
          leg.writes.push({
            frame: leg.frames.length,
            quarter: quarterIndex,
            x: block.c.x,
            z: block.c.z,
            lean: block.lean,
            kind,
            job: jobs.get(block),
            ticket: ticketIds.get(ticket),
            bytes,
          });
        }
        return bytes;
      };
    }
    const sendMore = quarter.sendMore;
    quarter.sendMore = function (job, bytes) {
      if (leg && !jobs.has(job)) jobs.set(job, nextJob++);
      block = job;
      const written = sendMore.call(this, job, bytes);
      block = null;
      frame.blockUploadBytes += written;
      sent.push(job);
      return written;
    };
    for (const name of ['update', 'pack']) {
      const original = quarter[name];
      quarter[name] = function (...args) {
        const start = performance.now();
        const result = original.apply(this, args);
        frame.streamMs += performance.now() - start;
        // The budget captured the original finish method before this profile began. An installed
        // job has released its sending state. A partly uploaded or budget-deferred job retains it.
        for (const job of sent) if (!job.sending) frame.installed++;
        sent.length = 0;
        return result;
      };
    }
  }
  const shadow = renderer.shadowMap.render;
  renderer.shadowMap.render = function (lights, ...args) {
    if (!leg) return shadow.call(this, lights, ...args);
    const previousWork = currentWork,
      restore = [];
    try {
      for (let i = 0; i < lights.length; i++) {
        const lightShadow = lights[i].shadow;
        if (!lightShadow?.getCamera) continue;
        const getCamera = lightShadow.getCamera;
        restore.push([lightShadow, getCamera]);
        lightShadow.getCamera = function (...cameraArgs) {
          const work = (frame.passes.shadows[i] ??= emptyWork());
          currentWork = work;
          return getCamera.apply(this, cameraArgs);
        };
      }
      return shadow.call(this, lights, ...args);
    } finally {
      for (const [lightShadow, getCamera] of restore) lightShadow.getCamera = getCamera;
      currentWork = previousWork;
    }
  };
  const render = renderer.render;
  renderer.render = function (world, lens) {
    const main = world === game.scene && lens === game.camera,
      reflection = game.mirror && lens === game.mirror.cam;
    if (!leg || (!main && !reflection)) return render.call(this, world, lens);
    const previousWork = currentWork;
    currentWork = main ? frame.passes.scene : frame.passes.mirror;
    try {
      return render.call(this, world, lens);
    } finally {
      currentWork = previousWork;
    }
  };
  const composer = game.post?.composer,
    compose = composer?.render;
  if (composer)
    composer.render = function (...args) {
      if (!leg) return compose.apply(this, args);
      const previousWork = currentWork;
      currentWork = frame.passes.post;
      try {
        return compose.apply(this, args);
      } finally {
        currentWork = previousWork;
      }
    };
  window.flightProfile = {
    begin(start) {
      resetFrame();
      previousScript = game.frameStats.script;
      leg = { start, frames: [], gpu: [], writes: [], drops: [] };
      return leg;
    },
    sample() {
      const { calls, triangles } = renderer.info.render;
      frame.shadowTris = 0;
      for (const work of frame.passes.shadows) if (work) frame.shadowTris += work.triangles;
      frame.reflectionTris = frame.passes.mirror.triangles;
      const atMs = performance.now() - leg.start;
      const perf = game.frameStats;
      const total = perf.n === 0 ? perf.scriptMs * perf.frames : perf.script;
      leg.frames.push({ atMs, x: game.camera?.position.x, ...frame, scriptMs: total - previousScript, calls, triangles });
      previousScript = perf.script;
      resetFrame();
    },
    end() {
      leg = null;
    },
  };
}

// Counts long presentation gaps (> 1.5 refreshes) and notes which overlapped an over-budget script, quarter, or GPU sample.
function presentationGaps(presentedMs, frames, gpu, hz = 60) {
  const budgetMs = 1000 / hz;
  const gaps = { count: 0, overBudgetScript: 0, overBudgetQuarter: 0, sampledGpu: 0, overBudgetGpu: 0 };
  for (let i = 1; i < presentedMs.length; i++) {
    const start = presentedMs[i - 1],
      end = presentedMs[i];
    if (end - start < 1.5 * budgetMs) continue;
    gaps.count++;
    const within = sample => start <= sample.atMs && sample.atMs < end;
    if (frames.some(f => within(f) && f.scriptMs > budgetMs)) gaps.overBudgetScript++;
    if (frames.some(f => within(f) && f.streamMs > budgetMs)) gaps.overBudgetQuarter++;
    if (gpu.some(within)) gaps.sampledGpu++;
    if (gpu.some(s => within(s) && s.ms > budgetMs)) gaps.overBudgetGpu++;
  }
  return gaps;
}

/**
 * Summarizes per-frame profile samples and presentation timestamps for one flight leg.
 *
 * @param {{ frames: Array<object>, gpu: Array<object> }} sample
 * @param {number[]} presentedMs Presentation timestamps relative to leg start (ms).
 * @param {number} [hz=60]
 * @returns {object}
 */
function summarizeProfile({ frames, gpu }, presentedMs, hz = 60) {
  const summary = values => {
    if (!values.length) return null;
    const sorted = values.slice().sort((a, b) => a - b);
    const at = p => +sorted[Math.ceil(sorted.length * p) - 1].toFixed(2);
    return { n: sorted.length, median: at(0.5), p99: at(0.99) };
  };
  const metric = name => summary(frames.map(f => f[name]));
  const result = {
    scriptMsPerFrame: metric('scriptMs'),
    gpuMs: summary(gpu.map(s => s.ms)),
    quarterMs: metric('streamMs'),
    installedBlocks: frames.reduce((n, f) => n + f.installed, 0),
    drawCalls: metric('calls'),
    triangles: metric('triangles'),
    shadowTriangles: metric('shadowTris'),
    reflectionTriangles: metric('reflectionTris'),
    reflectionFrames: frames.filter(f => f.reflectionTris > 0).length,
    presentationGaps: presentationGaps(presentedMs, frames, gpu, hz),
  };
  if (frames.length && frames.every(f => f.passes)) {
    const workSummary = read => {
      const rows = [];
      for (const frame of frames) {
        const work = read(frame);
        if (work && (work.calls || work.triangles)) rows.push(work);
      }
      return {
        frames: rows.length,
        calls: summary(rows.map(work => work.calls)),
        triangles: summary(rows.map(work => work.triangles)),
        vertices: summary(rows.map(work => work.vertices)),
      };
    };
    result.passes = {
      scene: workSummary(frame => frame.passes.scene),
      mirror: workSummary(frame => frame.passes.mirror),
      post: workSummary(frame => frame.passes.post),
      shadows: [],
    };
    for (let i = 0; i < frames.length; i++) {
      const shadows = frames[i].passes.shadows;
      for (let j = 0; j < shadows.length; j++) {
        if (result.passes.shadows[j]) continue;
        result.passes.shadows[j] = workSummary(frame => frame.passes.shadows[j]);
      }
    }
  }
  // Older captures did not measure upload bytes.
  if (frames.length && frames.every(f => Number.isFinite(f.blockUploadBytes))) {
    result.blockUploadBytes = frames.reduce((n, f) => n + f.blockUploadBytes, 0);
  }
  return result;
}

module.exports = { installFlightProfile, presentationGaps, summarizeProfile };
