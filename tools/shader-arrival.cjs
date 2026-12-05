// Shader arrival and late-compile audits: counts shader links inside draws, unused programs, frame gaps,
// and slow first uniform lookups across fresh and repeat visits (`runShaderArrival`, `runLateCompiles`).
'use strict';

const fullScreen = { viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 2 };

// Installed in each new document before the world loads; must stand on its own with page globals only.
function observeShaderArrival(arg = {}) {
  const opts = typeof arg === 'boolean' ? { timeUniforms: arg } : arg || {};
  const timeUniforms = !!opts.timeUniforms,
    debugName = opts.debugName || 'APP',
    storagePrefix = opts.storagePrefix || '';
  if (storagePrefix) {
    try {
      localStorage.setItem(`${storagePrefix}:muted`, '1');
      localStorage.setItem(`${storagePrefix}:quality`, 'high');
    } catch {}
  }
  const keptPrefix = storagePrefix ? `${storagePrefix}:kept ` : 'kept ';
  const keptAtOpen = Object.keys(localStorage).filter(k => k.startsWith(keptPrefix)).length;

  Object.defineProperty(window, debugName, {
    configurable: true,
    set(game) {
      Object.defineProperty(window, debugName, { configurable: true, enumerable: true, writable: true, value: game });
      watch(game);
    },
  });

  function watch(game) {
    const renderer = game.renderer,
      gl = renderer.getContext();
    const direct = renderer.renderBufferDirect,
      link = gl.linkProgram,
      use = gl.useProgram;
    const links = new Map(),
      selected = new Set(),
      beforeEntry = [],
      late = [],
      gaps = [],
      slow = [];
    const awaitingUse = new Map();
    let drawing = null,
      material = null,
      atEntry,
      entryDisplay,
      firstWorldDraw,
      enteredAt,
      count;

    function display() {
      const pixels = [gl.drawingBufferWidth, gl.drawingBufferHeight];
      const drawn = game.post.on ? [game.post.sceneRT?.width, game.post.sceneRT?.height] : pixels;
      return { quality: game.state.quality, pixels, drawn };
    }
    function mesh() {
      return (
        drawing &&
        [drawing.name || drawing.parent?.name, drawing.isInstancedMesh ? 'InstancedMesh' : drawing.type, material.type]
          .filter(Boolean)
          .join(' ')
      );
    }
    renderer.renderBufferDirect = function (camera, scene, geometry, skin, object, group) {
      if (!firstWorldDraw && scene === game.scene && camera === game.camera) {
        if (!atEntry) checkEntry();
        if (atEntry && renderer.getRenderTarget() === (game.post.on ? game.post.sceneRT : null)) firstWorldDraw = display();
      }
      const outerObject = drawing,
        outerMaterial = material;
      drawing = object;
      material = skin;
      try {
        return direct.call(this, camera, scene, geometry, skin, object, group);
      } finally {
        drawing = outerObject;
        material = outerMaterial;
      }
    };
    gl.linkProgram = function (program) {
      if (!atEntry) checkEntry();
      links.set(program, links.size);
      if (atEntry || drawing) {
        const record = { program, where: drawing ? 'draw' : 'preparation', mesh: mesh() };
        (atEntry ? late : beforeEntry).push(record);
        if (timeUniforms && !drawing) awaitingUse.set(program, record);
      }
      return link.call(this, program);
    };
    gl.useProgram = function (program) {
      if (!atEntry) checkEntry();
      if (atEntry && program) selected.add(program);
      if (drawing && awaitingUse.size && awaitingUse.has(program)) {
        awaitingUse.get(program).mesh = mesh();
        awaitingUse.delete(program);
      }
      return use.call(this, program);
    };

    if (timeUniforms) {
      const programs = renderer.info.programs,
        push = programs.push;
      programs.push = function (program) {
        const get = program.getUniforms;
        program.getUniforms = function () {
          program.getUniforms = get;
          const start = performance.now(),
            result = get.call(this),
            ms = performance.now() - start;
          if (atEntry && ms > 1.5)
            slow.push({ at: Math.round(start - enteredAt), ms: +ms.toFixed(1), program: links.get(program.program), mesh: mesh() });
          return result;
        };
        return push.call(this, program);
      };
    }

    const title = document.getElementById('title');
    const entry = new MutationObserver(checkEntry);
    entry.observe(title, { attributes: true, attributeFilter: ['class'] });
    function checkEntry() {
      if (atEntry || !game.loadTimes.ready || !title.classList.contains('gone')) return;
      entry.disconnect();
      enteredAt = performance.now();
      entryDisplay = display();
      atEntry = renderer.info.programs.map(p => [p.program, p.cacheKey]);
      count = links.size;
      let last = enteredAt;
      function frame(now) {
        if (now - last >= 50) gaps.push(Math.round(now - last));
        last = now;
        requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
      window.shaderArrival = () => {
        const names = new Map(
          renderer.info.programs.map(p => [p.program, [p.name, String(p.cacheKey).split(',').at(-1)].filter(Boolean).join(' ')]),
        );
        const describe = ({ program, where, mesh: m }) => [links.get(program), where, m, names.get(program)];
        const phases = Object.fromEntries(
          performance
            .getEntriesByType('measure')
            .filter(e => e.name.startsWith('Arrival '))
            .map(e => [e.name, +e.duration.toFixed(1)]),
        );
        return {
          ready: game.loadTimes.ready,
          shaders: game.loadTimes.find(([label]) => label === 'Preparing shaders')?.[1],
          phases,
          entryDisplay,
          firstWorldDraw,
          ...display(),
          keptAtOpen,
          linkedAtEntry: count,
          liveAtEntry: atEntry.length,
          unused: atEntry.filter(([p]) => !selected.has(p)).map(([p, key]) => [links.get(p), key]),
          firstDrawsBeforeEntry: beforeEntry.map(describe),
          later: late.map(describe),
          gaps,
          slow,
        };
      };
    }
  }
}

/**
 * Verifies a shader-arrival measurement: native 3840 x 2160 high-preset display at entry, first world draw,
 * and sample, and zero programs linked inside draw calls.
 *
 * @param {string} label
 * @param {object} result
 * @param {object} [options]
 * @param {[number, number]} [options.resolution=[3840, 2160]]
 * @returns {string[]} Failure messages (empty on pass).
 */
function verifyShaderArrival(label, result, { resolution = [3840, 2160] } = {}) {
  const failures = [];
  const full = ([w, h]) => w === resolution[0] && h === resolution[1];
  for (const [when, view] of [
    ['entry', result.entryDisplay],
    ['first world draw', result.firstWorldDraw],
    ['sample', result],
  ]) {
    if (!view) {
      failures.push(`no ${when} observed`);
      continue;
    }
    if (view.quality !== 'high' || !full(view.pixels) || !full(view.drawn))
      failures.push(`${when} at ${view.quality}, buffer ${view.pixels.join('x')}, world ${view.drawn.join('x')}`);
  }
  const before = result.firstDrawsBeforeEntry.length,
    after = result.later.filter(([, where]) => where === 'draw').length;
  if (before || after) failures.push(`programs linked inside draws: ${before} before entry, ${after} after`);
  if (failures.length) {
    console.error('FAILED', label, failures.join('; '));
    process.exitCode = 1;
  }
  return failures;
}

/**
 * Runs fresh and repeat visit shader-arrival checks across a list of routes.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} options
 * @param {string[]} options.cities
 * @param {number} [options.rounds=3]
 * @param {number} [options.seconds=10]
 * @param {string} [options.base2='']
 * @param {string} [options.routePrefix='location/']
 */
async function runShaderArrival(driver, { cities, rounds = 3, seconds = 10, base2 = '', routePrefix = 'location/' }) {
  const browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU });
  try {
    for (const city of cities) {
      for (let round = 0; round < +rounds; round++) {
        const bases = [driver.BASE, base2].filter(Boolean);
        if (round % 2) bases.reverse();
        for (const base of bases) {
          const context = await browser.newContext(fullScreen);
          await context.addInitScript(observeShaderArrival, {
            timeUniforms: false,
            debugName: driver.contract,
            storagePrefix: driver.storagePrefix,
          });
          for (let visit = 1; visit <= 2; visit++) {
            const page = await context.newPage();
            await page.goto(base + '?r=' + routePrefix + encodeURIComponent(city), { waitUntil: 'domcontentloaded' });
            await page.waitForFunction(() => !!window.shaderArrival, null, { timeout: 120000 });
            await page.waitForTimeout(+seconds * 1000);
            const result = await page.evaluate(() => window.shaderArrival());
            console.log('ARRIVAL', JSON.stringify({ city, round, base, visit, ...result }));
            verifyShaderArrival(`${city} round ${round} ${base} visit ${visit}`, result);
            await driver.printLog(page);
            await page.close();
          }
          await context.close();
        }
      }
    }
  } finally {
    await browser.close();
  }
}

/**
 * Runs fresh and repeat visit late-compile and slow-uniform-lookup checks, optionally followed by a script.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} [options]
 * @param {string} [options.address='']
 * @param {string} [options.script='']
 * @param {number} [options.seconds=6]
 */
async function runLateCompiles(driver, { address = '', script = '', seconds = 6 } = {}) {
  function report(label, result, previous) {
    const { quality, pixels, drawn, firstWorldDraw, phases } = result;
    console.log(label, JSON.stringify({ ready: result.ready, shaders: result.shaders, quality, pixels, drawn, firstWorldDraw, phases }));
    const programs = previous ? [] : result.firstDrawsBeforeEntry;
    for (const [id, , mesh, name] of programs) console.log(`  #${id} linked in a draw before entry: ${name || ''} ${mesh}`);
    const later = result.later.slice(previous?.later.length ?? 0);
    console.log(`  ${later.length} new program links`);
    for (const [id, where, mesh, name] of later) console.log(`  #${id} linked in ${where}: ${name || ''} ${mesh || ''}`);
    for (const { at, ms, program, mesh } of result.slow.slice(previous?.slow.length ?? 0))
      console.log(`  #${program} first uniform lookup took ${ms} ms, ${at} ms after entry: ${mesh || 'preparation'}`);
    verifyShaderArrival(label, result);
  }

  const browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU });
  try {
    const context = await browser.newContext(fullScreen);
    await context.addInitScript(observeShaderArrival, {
      timeUniforms: true,
      debugName: driver.contract,
      storagePrefix: driver.storagePrefix,
    });
    for (let visit = 1; visit <= 2; visit++) {
      const page = await context.newPage();
      page.on('pageerror', e => console.log('PAGE ERROR', e.message.slice(0, 300)));
      await page.goto(driver.BASE + '?r=' + address, { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(
        () => document.body.classList.contains('crossing') || document.getElementById('t-enter')?.hidden === false,
        null,
        { timeout: 120000 },
      );
      await page.evaluate(() => {
        if (!document.getElementById('t-enter').hidden) document.getElementById('start').click();
      });
      await page.waitForFunction(() => !!window.shaderArrival, null, { timeout: 120000 });
      await page.waitForTimeout(+seconds * 1000);
      const arrival = await page.evaluate(() => window.shaderArrival());
      report(`${address} visit ${visit} after arrival`, arrival);
      if (script) {
        await page.evaluate(v => {
          (0, eval)(v);
        }, script);
        await page.waitForTimeout(+seconds * 1000);
        report(`${address} visit ${visit} after script`, await page.evaluate(() => window.shaderArrival()), arrival);
      }
      await driver.printLog(page);
      await page.close();
    }
    await context.close();
  } finally {
    await browser.close();
  }
}

module.exports = {
  fullScreen,
  observeShaderArrival,
  runLateCompiles,
  runShaderArrival,
  verifyShaderArrival,
};
