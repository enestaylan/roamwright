// Take the draw list from a real moving frame before the stream can settle. Replaying that
// list prices its geometry and materials. The ordinary flight still measures uploads and display.
'use strict';
const { measureFrameLayers } = require('./frame-layers.cjs');

/** Benchmark a fixed inspection draw with a single WebGL fence at each end of the batch. */
function frozenDrawBench(game) {
  const gl = game.renderer.getContext();
  async function done() {
    const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (!fence) throw new Error('Could not fence a frozen frame');
    const start = performance.now();
    try {
      gl.flush();
      for (;;) {
        const status = gl.clientWaitSync(fence, 0, 0);
        if (status === gl.ALREADY_SIGNALED || status === gl.CONDITION_SATISFIED) return performance.now();
        if (status !== gl.TIMEOUT_EXPIRED || performance.now() - start > 1500) throw new Error('Frozen frame fence did not complete');
        await new Promise(resolve => setTimeout(resolve, 1));
      }
    } finally {
      gl.deleteSync(fence);
    }
  }
  return async frames => {
    game.draw();
    const start = await done();
    for (let i = 0; i < frames; i++) game.draw();
    return { ms: ((await done()) - start) / frames };
  };
}

async function captureAtMark({ debugName, centre, offset, halfSpan, speedMs, path, classify, measure, makeBench }) {
  const game = window[debugName],
    [x, z] = centre;
  const { move, nextFrame } = path;
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  async function fly(from, to, direction) {
    const start = await nextFrame();
    let now = start;
    while ((now - start) * speedMs < Math.abs(to - from)) {
      move(x + from + direction * (now - start) * speedMs, direction);
      now = await nextFrame();
    }
  }
  const bench = makeBench(game);
  move(x - halfSpan, 1);
  await wait(3500);
  await fly(-halfSpan, halfSpan, 1);
  await fly(halfSpan, offset, -1);
  const camera = game.camera.position.clone();
  if (Math.abs(camera.x - (x + offset)) > 12 || Math.abs(camera.z - z) > 0.05)
    throw new Error('Flight did not reach the requested snapshot');
  const result = { offset };
  for (const mode of ['moving', 'held']) {
    if (mode === 'held') {
      move(camera.x, -1);
      await wait(4500);
      if (camera.distanceTo(game.camera.position) > 0.05) throw new Error('Stationary control moved from the captured camera');
    }
    game.state.measuring = true;
    try {
      const xyz = game.camera.position.toArray();
      game.draw();
      const before = { ...game.renderer.info.render };
      const layers = await measure(game, classify(game), bench);
      const full = await bench(18);
      game.draw();
      const after = { ...game.renderer.info.render };
      if (before.calls !== after.calls || before.triangles !== after.triangles) {
        throw new Error('Draw calls or triangles changed during the frozen ' + mode + ' measurement at offset ' + offset);
      }
      result[mode] = { xyz, before, after, full, layers, quality: game.state.quality, drawn: game.post.drawn };
    } finally {
      game.state.measuring = false;
    }
  }
  return result;
}

/**
 * Capture each return mark reached on a real flight and its stationary control. The page's
 * animation loop must honour state.measuring and expose draw() for one inspection frame.
 * The classifier takes the debug object and returns a function naming an eye draw's family.
 */
async function captureFlightSnapshots(page, route, offsets, classifyLayer) {
  const upload = fn => page.evaluateHandle(text => (0, eval)('(' + text + ')'), fn.toString());
  const classify = await upload(classifyLayer),
    measure = await upload(measureFrameLayers),
    makeBench = await upload(frozenDrawBench);
  const results = [];
  try {
    for (const offset of offsets) {
      const result = await page.evaluate(captureAtMark, { ...route, offset, classify, measure, makeBench });
      results.push(result);
    }
    return results;
  } finally {
    await Promise.all([classify.dispose(), measure.dispose(), makeBench.dispose()]);
  }
}
module.exports = { captureFlightSnapshots, frozenDrawBench };
