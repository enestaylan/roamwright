// Stills of a scene's set from cameras of your own, with the frame's draw calls and triangles: the scene is played to a
// second, its actors held in that frame, and each view is shot from an eye and a target given in
// world metres, each height over the ground there. For comparing a set beside its last build where the scene's own shots miss it.
//   <event id> <seconds> <name>=<eyeX,eyeZ,eyeUp,targetX,targetZ,targetUp> [...]
//   A view `<name>=@<actor>:<dx,dz,eyeUp,targetUp>` stands the eye dx, dz metres from one of the cast and aims at them;
//   A view `<name>=own` is the scene's own camera at that second. After the views may follow another second, or another scene's id
//   and second, each with views of its own.
//   `--bodies=<actor,...>` prints, for each, the height over the ground under it of its pelvis, head, hands, feet and toes.
// Stills are <driver.OUT>/<name>.jpg (1600 x 900, High); each view prints its draw calls, triangles, the script's draw time in ms
// (the best of four benches) and the meshes' memory in MB.
'use strict';
const { readyPageForSceneInPage, routeForScene, seekSceneInPage, startSceneInPage, waitSceneReady } = require('./scene-run.cjs');

/**
 * What is looked at, in its order; a second without an id before it is the last scene's.
 * @param {string[]} words As on the command line, its flags left out.
 * @returns {{ id: string, seconds: number, views: string[] }[]}
 */
function parseSceneViews(words) {
  const asks = [];
  let id;
  for (const word of words)
    if (word.includes('=')) asks.at(-1)?.views.push(word);
    else if (Number.isFinite(Number(word))) asks.push({ id, seconds: Number(word), views: [] });
    else id = word;
  return asks;
}

// Plays one scene to its second, holds it there and shoots the views asked of it.
async function look(driver, page, { id, seconds, views }, bodies, routeFor) {
  await page.evaluate(d => (window[d].state.measuring = false), driver.contract);
  const meta = await page.evaluate(([d, want]) => window[d].scenes.find(e => e.id === want) ?? null, [driver.contract, id]);
  if (!meta) throw new Error(`Unknown event id '${id}'`);
  const route = routeForScene(meta, routeFor);
  if (route) await driver.enter(page, driver.routeUrl(route), { titledMs: 180000 });
  await page.waitForTimeout(1600);
  await page.evaluate(readyPageForSceneInPage, {
    debug: driver.contract,
    keepHud: false,
  });
  await page.evaluate(startSceneInPage, { debug: driver.contract, id });
  if (!(await waitSceneReady(page, driver.contract, 120000))) throw new Error(`${id} did not prepare`);
  // This view freezes immediately. There is no real-time playback to cover a settling interval.
  await page.evaluate(seekSceneInPage, {
    debug: driver.contract,
    targetSeconds: seconds,
    settleSeconds: 0,
    clearPerfLog: true,
  });
  // Holding the director alone leaves the limbs moving. Freeze the whole simulation and draw
  // explicitly so the measured bones and every camera show the same instant.
  await page.evaluate(d => (window[d].state.measuring = true), driver.contract);
  if (bodies.length) {
    // each body's parts as heights over the ground beneath each part, in metres
    const read = await page.evaluate(
      ([d, ids]) => {
        const app = window[d],
          ground = (x, z) => app.space?.ground?.(x, z) ?? app.terrainHeight(x, z),
          out = {};
        for (const who of ids) {
          const a = app.actors[who];
          if (!a) {
            out[who] = 'not in the cast';
            continue;
          }
          a.group.updateWorldMatrix(true, true);
          const parts = {};
          for (const part of ['pelvis', 'chest', 'head', 'handL', 'handR', 'footL', 'footR', 'toesL', 'toesR']) {
            const bone = a[part];
            if (!bone) continue;
            const e = bone.matrixWorld.elements;
            parts[part] = [+e[12].toFixed(2), +(e[13] - ground(e[12], e[14])).toFixed(3), +e[14].toFixed(2)];
          }
          out[who] = {
            at: [+a.x.toFixed(2), +a.z.toFixed(2)],
            scale: +a.group.scale.y.toFixed(2),
            pose: a.pose,
            parts,
          };
        }
        return out;
      },
      [driver.contract, bodies],
    );
    for (const who of bodies) console.log('body', who, JSON.stringify(read[who]));
  }
  for (const view of views) {
    const [name, spec] = view.split('='),
      own = spec === 'own';
    let [ex, ez, eUp, tx, tz, tUp] = spec.split(',').map(Number);
    if (spec.startsWith('@')) {
      // a view about one of the cast: the eye set off from them by dx, dz, aimed at them
      const [who, offsets] = spec.slice(1).split(':'),
        [dx, dz, eyeUp, targetUp] = offsets.split(',').map(Number),
        at = await page.evaluate(([d, w]) => window[d].actors[w] && [window[d].actors[w].x, window[d].actors[w].z], [driver.contract, who]);
      if (!at) throw new Error(`${who} is not in the cast`);
      [ex, ez, eUp, tx, tz, tUp] = [at[0] + dx, at[1] + dz, eyeUp, at[0], at[1], targetUp];
    }
    const counts = await page.evaluate(
      async ([d, own, ex, ez, eUp, tx, tz, tUp]) => {
        const app = window[d],
          ground = (x, z) => app.space?.ground?.(x, z) ?? app.terrainHeight(x, z),
          cam = app.camera;
        if (!own) {
          cam.position.set(ex, ground(ex, ez) + eUp, ez);
          cam.lookAt(tx, ground(tx, tz) + tUp, tz);
          cam.updateMatrixWorld();
        }
        // Settle temporal sampling without advancing time. bench() steps the world once per draw.
        let drawMs = Infinity;
        for (let i = 0; i < 16; i++) {
          await new Promise(r => requestAnimationFrame(r));
          const before = performance.now();
          app.draw();
          if (i >= 8) drawMs = Math.min(drawMs, performance.now() - before);
        }
        const { calls, triangles } = app.renderer.info.render;
        const memory = app.memory();
        return {
          calls,
          triangles,
          drawMs: +drawMs.toFixed(2),
          meshMB: +(memory.meshes / 2 ** 20).toFixed(2),
        };
      },
      [driver.contract, own, ex, ez, eUp, tx, tz, tUp],
    );
    await page.screenshot({
      path: `${driver.OUT}/${name}.jpg`,
      type: 'jpeg',
      quality: 82,
    });
    console.log(name, JSON.stringify(counts));
  }
}

/**
 * Shoots them all in one page.
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} options
 * @param {string[]} options.argv The command line, as above.
 * @param {(scene: object) => string} [options.routeFor] The route a scene is opened at, where the page's catalog gives none.
 * @returns {Promise<void>}
 */
async function runSceneLook(driver, { argv: args, routeFor }) {
  const bodies = (args.find(a => a.startsWith('--bodies=')) || '').slice('--bodies='.length).split(',').filter(Boolean),
    asks = parseSceneViews(args.filter(a => !a.startsWith('--')));
  if (!asks.length || asks.some(({ id, views }) => !id || (!views.length && !bodies.length)))
    throw new Error(
      'usage: scene-look [--bodies=id,...] <event id> <seconds> <name>=<ex,ez,eUp,tx,tz,tUp | @actor:dx,dz,eUp,tUp | own> ...',
    );
  const browser = await driver.chromium.launch({
    executablePath: driver.shell,
    ...driver.GPU,
  });
  const page = await browser.newPage({
    viewport: { width: 1600, height: 900 },
  });
  await driver.applyStorage(page, { quality: 'high' });
  const errs = [];
  page.on('pageerror', e => errs.push('PAGE ' + e.message.slice(0, 200)));
  page.on('console', m => m.type() === 'error' && errs.push('CONSOLE ' + m.text().slice(0, 200)));
  await driver.enter(page, driver.routeUrl(''), { titledMs: 180000 });
  for (const ask of asks) await look(driver, page, ask, bodies, routeFor);
  console.log(asks.map(({ id }) => id).join(' '), errs.length ? errs.join('\n') : 'no errors');
  await driver.closeBrowser(browser, 8000);
}

module.exports = { parseSceneViews, runSceneLook };
