// What a scene's long frames do, phone-shaped on a desk machine: opens a scene on its land at Medium with a phone's screen, with every
// shader new (--fresh) and the native-pipeline watch on, plays it (or seeks it to --at=<seconds> as the probe's `sceneAt` does:
// the steps run in slices without drawing between) and lists each frame over --over=<ms> with the scene's clock and the
// pipelines first drawn in it, so a held frame is told apart as a pipeline build or as plain draw cost.
//   <scene id> [--at=<s>] [--watch=<s>] [--over=25] [--fresh[=n]] [--desk]
//     --route    the route to open the scene's land at
//     --at       seek to this second first (the whole scene is played when it is left out)
//     --watch    seconds of play to watch after the seek, or after the curtain lifts (default 8, or the scene's length)
//     --over     a frame longer than this many ms is listed (default 25)
//     --desk     a 3840 x 2160 High desk page instead of the phone's Medium
// Prints, per visit, the curtain's own long frames, the seek's frames, and the pipelines new after the curtain lifted.
'use strict';
const { groupsInPage } = require('./group-cost.cjs');
const { watchPipelines, formatPipelines } = require('./pipeline-watch.cjs');
const { loadRenewShaders, renewalFlags, saltFor } = require('./shader-renewal.cjs');
const { phoneContextOptions } = require('./stills.cjs');

// Records every animation-frame gap with the scene's clock, from the page's start (passed to page.evaluate).
function logFrames({ debug }) {
  const log = (window.__frames = []);
  let last = performance.now();
  const tick = now => {
    const d = window[debug]?.director;
    log.push([+now.toFixed(1), +(now - last).toFixed(1), d?.ev ? +d.t.toFixed(2) : -1, d?.ready ? 1 : 0]);
    last = now;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  // the browser's own account of each long frame (start, length, and how much of it was script, style and layout, or render)
  window.__loafs = [];
  try {
    new PerformanceObserver(list => {
      for (const l of list.getEntries())
        window.__loafs.push([
          +l.startTime.toFixed(1),
          +l.duration.toFixed(1),
          +(l.renderStart ? l.renderStart - l.startTime : 0).toFixed(1),
          +(l.styleAndLayoutStart ? l.styleAndLayoutStart - l.startTime : 0).toFixed(1),
          +(l.blockingDuration || 0).toFixed(1),
          l.scripts
            .map(sc => `${sc.invoker || sc.sourceFunctionName || sc.type} ${sc.duration.toFixed(0)}ms`)
            .join('; ')
            .slice(0, 160),
        ]);
    }).observe({ type: 'long-animation-frame', buffered: true });
  } catch {
    // an older engine: no long-animation-frame entries
  }
}

// The same fast steps as the probe's `sceneAt` seek (the page probe's): the cues run in 50 ms steps, drawn in none.
async function seekInPage({ debug, to }) {
  const app = window[debug],
    start = app.director.t;
  app.state.measuring = true;
  let began = performance.now();
  while (app.director.ev && !app.director.ending && app.director.t < to) {
    const step = Math.min(0.05, to - app.director.t);
    if (step <= 0.0001) break;
    app.step(step, performance.now(), true);
    if (performance.now() - began > 22) {
      await new Promise(resolve => setTimeout(resolve, 0));
      began = performance.now();
    }
  }
  if (app.director.t > start && app.director.ev && !app.director.ending) app.scenePlayer.finishUnseenSteps();
  app.state.measuring = false;
}

// The phone's copy of this tool: an init script for a Simulator's page (`ios-sim.sh`) that watches pipelines and frames
// from the page's start and posts, `watch` seconds after the scene's curtain lifts, the frames over `over` ms (with the scene's
// clock) and the pipelines first drawn after the lift. Written with `--phone-script=<file>`.
function phoneScript({ watch, over, debug }) {
  const run = ({ watch, over, debug }) => {
    const game = () => window[debug];
    let lifted = 0,
      chosen = 0;
    const timer = setInterval(() => {
      const d = game()?.director;
      if (!chosen && (d?.preparing || d?.ev)) chosen = performance.now(); // the scene is chosen: its curtain falls
      if (!d?.ev || !d.ready || lifted) return;
      lifted = performance.now();
      clearInterval(timer);
      setTimeout(() => {
        const frames = window.__frames.filter(f => f[1] > over && f[0] >= lifted - 4000);
        const fresh = window.__pipelines.fresh.filter(p => p.at >= lifted).map(p => ({ ...p, at: Math.round(p.at - lifted) }));
        const gaps = window.__frames.filter(f => f[0] >= lifted).map(f => f[1]);
        fetch('/__roamwright-report', {
          method: 'POST',
          body: JSON.stringify({
            lifted: Math.round(lifted),
            chooseToReady: Math.round(lifted - chosen),
            frames: frames.map(f => [Math.round(f[0] - lifted), ...f.slice(1)]),
            loafs: (window.__loafs || []).filter(l => l[0] >= lifted - 4000).map(l => [Math.round(l[0] - lifted), ...l.slice(1)]),
            fresh,
            shown: gaps.length,
            worst: Math.max(0, ...gaps),
            render: game().renderer.info.render,
          }),
        }).catch(() => {});
      }, watch * 1000);
    }, 20);
  };
  return `(${watchPipelines.toString()})(${JSON.stringify({ debugName: debug })});\n(${logFrames.toString()})(${JSON.stringify({ debug })});\n(${run.toString()})(${JSON.stringify({ watch, over, debug })});\n`;
}

// What the frame draws, by where it hangs: for each visible mesh its triangles drawn (instances and draw range counted), and
// whether its bounding sphere is in the camera's frustum, summed per group (the mesh's parents up to two below the scene).
async function censusInPage({ debug, top }) {
  const app = window[debug],
    camera = app.camera,
    scene = app.fxScene ?? app.scene;
  camera.updateMatrixWorld();
  const m = camera.projectionMatrix.clone().multiply(camera.matrixWorldInverse);
  const planes = [];
  const e = m.elements;
  for (const [i, sign] of [
    [0, 1],
    [0, -1],
    [1, 1],
    [1, -1],
    [2, 1],
    [2, -1],
  ])
    planes.push([e[3] + sign * e[i], e[7] + sign * e[i + 4], e[11] + sign * e[i + 8], e[15] + sign * e[i + 12]]);
  const inside = (c, r) => planes.every(([a, b, cc, d]) => (a * c.x + b * c.y + cc * c.z + d) / Math.hypot(a, b, cc) >= -r);
  // what the renderer draws in the next two frames: each mesh's hook counts its triangles, in the picture (the page's camera)
  // and in the shadow passes (any other)
  const hooked = [],
    drew = new Map();
  scene.traverseVisible(o => {
    if (!o.isMesh || !o.geometry) return;
    const was = o.onBeforeRender;
    hooked.push([o, was]);
    o.onBeforeRender = function (r, sc, cam, ...rest) {
      const g = this.geometry,
        n = g.index ? g.index.count : (g.attributes.position?.count ?? 0),
        tris = (Math.min(n, g.drawRange.count) / 3) * (this.isInstancedMesh ? this.count : 1),
        e = drew.get(this) ?? [0, 0];
      e[cam === camera ? 0 : 1] += tris;
      drew.set(this, e);
      return was.call(this, r, sc, cam, ...rest);
    };
  });
  const frame0 = app.renderer.info.render.frame;
  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const frames = Math.max(1, app.renderer.info.render.frame - frame0);
  for (const [o, was] of hooked) o.onBeforeRender = was;
  const rows = new Map();
  scene.traverseVisible(mesh => {
    if (!mesh.isMesh || !mesh.geometry || !mesh.material) return;
    const geometry = mesh.geometry,
      index = geometry.index ? geometry.index.count : (geometry.attributes.position?.count ?? 0),
      range = Math.min(index, geometry.drawRange.count === Infinity ? index : geometry.drawRange.count),
      tris = (range / 3) * (mesh.isInstancedMesh ? mesh.count : 1);
    if (!tris) return;
    if (!geometry.boundingSphere) geometry.computeBoundingSphere();
    const middle = geometry.boundingSphere.center.clone().applyMatrix4(mesh.matrixWorld);
    const radius = geometry.boundingSphere.radius * Math.max(mesh.matrixWorld.getMaxScaleOnAxis(), 0.0001);
    const seen = !mesh.frustumCulled ? 'unculled' : mesh.isInstancedMesh ? 'inst' : 'one';
    let inView = 0;
    if (mesh.isInstancedMesh) {
      // each instance's own bounds: the whole mesh is drawn (one call), but only these are seen
      const one = new middle.constructor(),
        centre = geometry.boundingSphere.center,
        mat = mesh.matrixWorld.clone(),
        im = mesh.matrixWorld.clone();
      let seenInstances = 0;
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, im);
        mat.multiplyMatrices(mesh.matrixWorld, im);
        one.copy(centre).applyMatrix4(mat);
        if (inside(one, geometry.boundingSphere.radius * mat.getMaxScaleOnAxis())) seenInstances++;
      }
      inView = (tris * seenInstances) / Math.max(1, mesh.count);
    } else inView = inside(middle, radius) ? tris : 0;
    const chain = [];
    for (let p = mesh; p && p !== scene; p = p.parent) chain.unshift(p.name || p.type);
    const key = `${chain.slice(0, 2).join('/')} | ${mesh.material.name || mesh.material.type} | ${seen}`;
    const row = rows.get(key) ?? {
      key,
      meshes: 0,
      tris: 0,
      inView: 0,
      instances: 0,
      main: 0,
      shadow: 0,
      example: chain.join('>') + ' fc' + mesh.frustumCulled + ' ud:' + Object.keys(mesh.userData ?? {}).join(','),
    };
    row.meshes++;
    row.tris += tris;
    row.dist = Math.min(row.dist ?? Infinity, Math.max(0, middle.distanceTo(camera.position) - radius));
    row.inView += inView;
    row.main += (drew.get(mesh)?.[0] ?? 0) / frames;
    row.shadow += (drew.get(mesh)?.[1] ?? 0) / frames;
    row.instances += mesh.isInstancedMesh ? mesh.count : 0;
    rows.set(key, row);
  });
  const all = [...rows.values()].sort((a, b) => b.main + b.shadow - (a.main + a.shadow));
  return {
    main: all.reduce((n, r) => n + r.main, 0),
    shadow: all.reduce((n, r) => n + r.shadow, 0),
    total: all.reduce((n, r) => n + r.tris, 0),
    inView: all.reduce((n, r) => n + r.inView, 0),
    rows: all.slice(0, top),
  };
}

/**
 * Opens one scene, watches it and prints its long frames.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} options
 * @param {string[]} options.argv The command line, as above.
 * @param {string} options.debug The page's own object, with its scene player's `finishUnseenSteps`, which `--at` steps the scene with.
 * @returns {Promise<void>}
 */
async function runSceneHeld(driver, { argv, debug }) {
  const { fresh, start, parallel, rest } = renewalFlags(argv);
  const flag = (name, fallback = '') => rest.find(a => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;
  const id = rest.find(a => !a.startsWith('--'));
  if (!id && !flag('phone-script'))
    throw new Error('usage: scene-held <scene id> [--at=s] [--watch=s] [--over=ms] [--fresh[=n]] [--desk] [--throttle=N]');
  const out = flag('phone-script');
  if (out) {
    require('fs').writeFileSync(out, phoneScript({ watch: Number(flag('watch', '12')), over: Number(flag('over', '25')), debug }));
    console.log('written', out);
    return;
  }
  const desk = rest.includes('--desk'),
    at = flag('at') === '' ? null : Number(flag('at')),
    over = Number(flag('over', '25'));
  const renew = fresh || parallel ? await loadRenewShaders() : null;
  const browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU });
  try {
    const context = await browser.newContext(
      desk ? { viewport: { width: 3840, height: 2160 }, deviceScaleFactor: 1 } : phoneContextOptions(),
    );
    await driver.applyStorage(context, { quality: desk ? 'high' : 'medium', muted: '1' });
    await context.addInitScript(watchPipelines, { debugName: driver.contract });
    if (renew) await context.addInitScript(renew, { salt: fresh ? saltFor({ fresh, start }, 0) : 0, parallel });
    const page = await context.newPage();
    page.on('pageerror', e => console.log('PAGE ERROR', e.message.slice(0, 200)));
    // --throttle=N: the page's script runs N times slower (a phone's CPU against the Mac's), the long-animation-frame entries then tell
    // script from style, layout and render
    if (flag('throttle'))
      await (await context.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: Number(flag('throttle')) });
    const route = flag('route');
    if (!route) throw new Error('--route=<route> is needed: the land to open the scene on');
    await driver.enter(page, driver.routeUrl(route));
    await page.evaluate(logFrames, { debug: driver.contract });
    await page.evaluate(([d, scene]) => window[d].startScene(scene), [driver.contract, id]);
    const t0 = await page.evaluate(() => performance.now());
    await page.waitForFunction(d => window[d].director.ev && window[d].director.ready, driver.contract, { timeout: 180000 });
    const lifted = await page.evaluate(() => performance.now());
    const dur = await page.evaluate(([d]) => window[d].director.ev.dur, [driver.contract]);
    let seekFrom = null;
    if (at !== null) {
      seekFrom = await page.evaluate(() => performance.now());
      await page.evaluate(seekInPage, { debug, to: at });
    }
    const seekTo = await page.evaluate(() => performance.now());
    if (flag('census')) await page.waitForFunction(([d, t]) => window[d].director.t >= t, [driver.contract, Number(flag('census'))]);
    if (flag('groups')) {
      await page.waitForFunction(([d, t]) => window[d].director.t >= t, [driver.contract, Number(flag('groups'))]);
      await page.evaluate(([d]) => (window[d].state.measuring = false), [driver.contract]);
      const told = await page.evaluate(groupsInPage, { debug: driver.contract, top: 36 });
      console.log(`  frame at scene t ${flag('groups')}: ${told.base[0]} triangles, ${told.base[1]} calls; hiding each subtree takes off:`);
      for (const r of told.rows)
        console.log(`    ${String(r.drawn).padStart(8)} tris ${String(r.calls).padStart(4)} calls  (subtree ${r.subtree})  ${r.name}`);
    }
    if (flag('census')) {
      const census = await page.evaluate(censusInPage, { debug: driver.contract, top: 30 });
      console.log(
        `  census at scene t ${flag('census')}: ${census.total | 0} triangles in visible meshes, ${census.inView | 0} with bounds in view; drawn in the picture ${census.main | 0}, in shadow passes ${census.shadow | 0} (a frame, of two)`,
      );
      for (const r of census.rows)
        console.log(
          `    vis ${String(r.tris | 0).padStart(8)} seen ${String(r.inView | 0).padStart(8)} drawn ${String(r.main | 0).padStart(8)} shadow ${String(r.shadow | 0).padStart(8)} x${r.meshes} inst ${r.instances} near ${Math.round(r.dist ?? 0)} m  ${r.key}  e.g. ${r.example.slice(0, 150)}`,
        );
    }
    const watch = Number(flag('watch', at === null ? String(Math.min(dur, 110)) : '8'));
    await page.waitForTimeout(watch * 1000);
    const data = await page.evaluate(
      d => ({
        frames: window.__frames,
        fresh: window.__pipelines.fresh,
        loafs: window.__loafs,
        pr: window[d].renderer.info.render,
      }),
      driver.contract,
    );
    const rows = data.frames.filter(([now, ms]) => ms > over && now >= t0);
    console.log(
      `${id}${at === null ? '' : ` seeked to ${at} s`}: curtain lifted ${(lifted - t0).toFixed(0)} ms after start; seek ${seekFrom === null ? '-' : (seekTo - seekFrom).toFixed(0) + ' ms'}`,
    );
    const phase = now => (now < lifted ? 'curtain' : seekFrom !== null && now < seekTo + 200 ? 'seek' : 'play');
    for (const [now, ms, t] of rows) {
      const near = data.fresh.filter(p => p.at >= now - ms - 20 && p.at <= now + 5);
      console.log(
        `  ${phase(now).padEnd(7)} +${((now - lifted) / 1000).toFixed(2)} s  ${ms} ms  scene t ${t}  pipelines ${near.length}${
          near.length
            ? ' ' +
              near
                .map(p => p.what)
                .join('; ')
                .slice(0, 200)
            : ''
        }`,
      );
    }
    for (const [at, ms, render, layout, blocking, scripts] of data.loafs.filter(l => l[0] >= lifted && l[1] > over))
      console.log(
        `  loaf +${((at - lifted) / 1000).toFixed(2)} s  ${ms} ms (script before style/layout at ${layout} ms, render at ${render} ms, blocking ${blocking} ms)  ${scripts}`,
      );
    const after = data.fresh.filter(p => p.at >= lifted).map(p => ({ ...p, at: Math.round(p.at - lifted) }));
    console.log(`  pipelines first drawn after the lift: ${after.length}`);
    for (const line of formatPipelines(after)) console.log(line);
    console.log(`  last frame drew ${data.pr.calls} calls, ${data.pr.triangles} triangles`);
  } finally {
    await driver.closeBrowser(browser, 8000);
  }
}

module.exports = { phoneScript, runSceneHeld };
