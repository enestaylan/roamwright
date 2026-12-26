// What a place's long frames after it is entered do, at 4K High on the desk with every shader new (--fresh): opens the address
// as arrival-probe.cjs does, with the engine's pipeline watch on, and lists each frame over --over ms (seconds after the title
// went) with the pipelines first drawn in it and the long animation frames' scripts, so a held frame is told apart as a
// pipeline build, an upload or plain script.
//
//   const { runArrivalHeld } = require('roamwright/tools/arrival-held.cjs');
//   await runArrivalHeld(driver, { argv: ['place/harbour', '--rounds=3', '--fresh'] });
//
// The words of `argv`: `<address> [--rounds=3] [--over=30] [--watch=6] [--quality=high] [--fresh[=n]] [--draws[=all]] [--marks=1] [--groups=1]
// [--culled=<group>] [--trace=<file>]`.
'use strict';
const { groupsInPage } = require('./group-cost.cjs');
const { watchPipelines, formatPipelines } = require('./pipeline-watch.cjs');
const { HELD_TRACE_CATEGORIES, readHeldTrace, summarizeHeldFrames, formatHeldFrames } = require('./trace-held.cjs');
const { installArrivalWatcher } = require('./arrival-probe.cjs');
const { loadRenewShaders, renewalFlags, saltFor } = require('./shader-renewal.cjs');

// Records, every animation frame, the gap and what the renderer reported for the last frame it drew (calls, triangles, the
// renderer's frame counter), so a held frame can be read as a heavier frame (a pass that ran) or a plain gap.
function logDraws({ debug, over }) {
  const log = (window.__draws = []);
  let last = performance.now();
  const tick = now => {
    const info = window[debug]?.renderer?.info;
    if (info)
      log.push([
        +now.toFixed(1),
        +(now - last).toFixed(1),
        info.render.calls,
        info.render.triangles,
        info.render.frame,
        info.memory.geometries,
        info.memory.textures,
        info.programs?.length ?? 0,
      ]);
    if (now - last > over)
      performance.measure(
        `held-frame ${(now - last).toFixed(0)} ms at ${((now - (window.__arrivalProbe?.addressState?.enteredAt || now)) / 1000).toFixed(2)} s`,
        { start: last, end: now },
      ); // named in a --trace
    last = now;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

// Experiment: how much of the frame is instances the eye cannot see. Times the frame (the contract's `bench`, three runs, least), then compacts each
// instanced mesh under the named group to the instances whose bounds meet the view frustum (count lowered, the rest moved behind), times again.
async function culledInPage({ debug, group }) {
  const app = window[debug],
    scene = app.fxScene ?? app.scene,
    bench = async () => {
      let ms = Infinity;
      for (let i = 0; i < 3; i++) ms = Math.min(ms, (await app.bench(40)).ms);
      return ms;
    };
  const before = await bench();
  const camera = app.camera,
    Matrix4 = camera.projectionMatrix.constructor,
    frustumOf = () => {
      camera.updateMatrixWorld();
      const m = new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      const cells = m.elements,
        planes = [];
      for (const [a, sign] of [
        [0, 1],
        [0, -1],
        [1, 1],
        [1, -1],
        [2, 1],
        [2, -1],
      ]) {
        const row = [
            cells[3] + sign * cells[a],
            cells[7] + sign * cells[a + 4],
            cells[11] + sign * cells[a + 8],
            cells[15] + sign * cells[a + 12],
          ],
          len = Math.hypot(row[0], row[1], row[2]);
        planes.push(row.map(v => v / len));
      }
      return planes;
    };
  const planes = frustumOf();
  let kept = 0,
    all = 0;
  const target = scene.getObjectByName(group);
  const undo = [];
  target.traverse(mesh => {
    if (!mesh.isInstancedMesh) return;
    const g = mesh.geometry;
    if (!g.boundingSphere) g.computeBoundingSphere();
    const radius = g.boundingSphere.radius,
      c0 = g.boundingSphere.center,
      mat = new Matrix4(),
      outside = [],
      inside = [];
    mesh.updateMatrixWorld();
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, mat);
      mat.premultiply(mesh.matrixWorld);
      const p = c0.clone().applyMatrix4(mat),
        r = radius * mat.getMaxScaleOnAxis();
      (planes.every(([x, y, z, w]) => x * p.x + y * p.y + z * p.z + w > -r) ? inside : outside).push(i);
    }
    all += mesh.count;
    kept += inside.length;
    const arr = mesh.instanceMatrix.array.slice(),
      carr = mesh.instanceColor ? mesh.instanceColor.array.slice() : null;
    undo.push([mesh, mesh.count, arr, carr]);
    [...inside, ...outside].forEach((from, to) => {
      mesh.instanceMatrix.array.set(arr.subarray(from * 16, from * 16 + 16), to * 16);
      if (carr) mesh.instanceColor.array.set(carr.subarray(from * 3, from * 3 + 3), to * 3);
    });
    mesh.count = inside.length;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  });
  const after = await bench();
  for (const [o, count, arr, carr] of undo) {
    o.count = count;
    o.instanceMatrix.array.set(arr);
    if (carr) o.instanceColor.array.set(carr);
    o.instanceMatrix.needsUpdate = true;
    if (o.instanceColor) o.instanceColor.needsUpdate = true;
  }
  return { before, after, kept, all };
}

/**
 * Enters the address `--rounds` times and prints each arrival's long frames, with what was first drawn in them.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {{ argv?: string[] }} [options]
 */
async function runArrivalHeld(driver, { argv = [] } = {}) {
  const { fresh, start, rest } = renewalFlags(argv);
  const flag = (name, fallback = '') => rest.find(a => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;
  const address = rest.find(a => !a.startsWith('--'));
  if (!address) throw new Error('name the address to enter');
  const over = Number(flag('over', '30')),
    rounds = Number(flag('rounds', '3')),
    watch = Number(flag('watch', '6'));
  const renew = fresh ? await loadRenewShaders() : null;
  const browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU });
  try {
    for (let round = 0; round < rounds; round++) {
      const context = await browser.newContext({ viewport: { width: 3840, height: 2160 }, deviceScaleFactor: 1 });
      await driver.applyStorage(context, { quality: flag('quality', 'high'), muted: '1' });
      await context.addInitScript(watchPipelines, { debugName: driver.contract });
      if (renew) await context.addInitScript(renew, { salt: saltFor({ fresh, start }, round), parallel: false });
      await context.addInitScript(installArrivalWatcher, {
        debugName: driver.contract,
        travelName: driver.debug,
        watchMs: watch * 1000,
        thresholdMs: over,
      });
      await context.addInitScript(logDraws, { debug: driver.contract, over });
      const page = await context.newPage();
      page.on('pageerror', e => console.log('PAGE ERROR', e.message.slice(0, 200)));
      const tracePath = flag('trace') && round === 0 ? require('path').resolve(driver.OUT || '.', flag('trace')) : '';
      if (tracePath) await browser.startTracing(page, { path: tracePath, screenshots: false, categories: HELD_TRACE_CATEGORIES });
      const url = driver.routeUrl(address);
      await page.goto(url + (url.includes('?') ? '&' : '?') + 'v=' + Date.now() + round);
      await page.waitForFunction(() => window.__arrivalProbe?.addressState?.done, null, { timeout: 180000 });
      if (flag('groups')) {
        const told = await page.evaluate(groupsInPage, { debug: driver.contract, top: 30 });
        console.log(`  frame at the end: ${told.base[0]} triangles, ${told.base[1]} calls; hiding each subtree takes off:`);
        for (const g of told.rows)
          console.log(`    ${String(g.drawn).padStart(8)} tris ${String(g.calls).padStart(4)} calls  (subtree ${g.subtree})  ${g.name}`);
      }
      if (flag('culled')) {
        const told = await page.evaluate(culledInPage, { debug: driver.contract, group: flag('culled') });
        console.log(
          `  frame ${told.before.toFixed(2)} ms; with only the ${told.kept} of ${told.all} instances meeting the view ${told.after.toFixed(2)} ms`,
        );
      }
      if (tracePath) await browser.stopTracing();
      const data = await page.evaluate(() => ({
        entered: window.__arrivalProbe.addressState.enteredAt,
        result: window.__arrivalProbe.addressState.result,
        fresh: window.__pipelines.fresh,
        draws: window.__draws,
        marks: performance
          .getEntriesByType('mark')
          .map(m => [m.name, m.startTime])
          .concat(performance.getEntriesByType('measure').map(m => [m.name + ' (measure ' + m.duration.toFixed(0) + ' ms)', m.startTime])),
      }));
      const { result, entered } = data;
      console.log(
        `${address} round ${round + 1}: ready ${result.readyMs} ms, reveal +${result.revealMs} ms, ${result.frames.length} frames`,
      );
      for (const f of result.frames.filter(f => f.ms > over)) {
        const near = data.fresh.filter(p => p.at >= entered + f.atMs - f.ms - 20 && p.at <= entered + f.atMs + 5);
        console.log(
          `  ${f.phase.padEnd(7)} +${(f.atMs / 1000).toFixed(2)} s  ${f.ms.toFixed(1)} ms  pipelines ${near.length}${
            near.length
              ? ' ' +
                near
                  .map(p => p.what)
                  .join('; ')
                  .slice(0, 300)
              : ''
          }`,
        );
      }
      if (flag('marks'))
        for (const [name, at] of data.marks.sort((a, b) => a[1] - b[1]).filter(([, at]) => at > entered - 1500 && at < entered + 8000))
          console.log(`  mark ${((at - entered) / 1000).toFixed(3)} s ${name}`);
      if (flag('draws')) {
        // the frames from the title's going, each line where a count moved or the gap passed 20 ms (--draws=all: the first 1.5 s)
        const from = flag('draws') === 'all' ? entered - 100 : entered + (result.frames.find(f => f.ms > over)?.atMs ?? 0) - 600;
        const to = flag('draws') === 'all' ? entered + 1500 : entered + 8000;
        let was = [];
        for (const d of data.draws.filter(d => d[0] >= from && d[0] <= to)) {
          if (d[1] > 20 || d[2] !== was[2] || d[3] !== was[3] || d[5] !== was[5] || d[6] !== was[6] || d[7] !== was[7])
            console.log(
              `  draw ${((d[0] - entered) / 1000).toFixed(3)} s ${d[1]} ms calls ${d[2]} tris ${d[3]} geom ${d[5]} tex ${d[6]} programs ${d[7]}`,
            );
          was = d;
        }
      }
      for (const l of result.loafs ?? []) console.log(`  loaf ${l.inWindow ?? l.duration} ms (script ${l.scriptMs} ms ${l.script})`);
      const after = data.fresh.filter(p => p.at >= entered).map(p => ({ ...p, at: Math.round(p.at - entered) }));
      console.log(`  pipelines first drawn after entering: ${after.length}`);
      for (const line of formatPipelines(after)) console.log(line);
      if (tracePath) {
        console.log(`trace written to ${tracePath}`);
        for (const line of formatHeldFrames(summarizeHeldFrames(await readHeldTrace(tracePath), { minMs: 3, tasks: 4 }))) console.log(line);
      }
      await context.close();
    }
  } finally {
    await driver.closeBrowser(browser, 8000);
  }
}

module.exports = { runArrivalHeld };
