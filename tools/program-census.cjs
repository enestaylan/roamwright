// WebGL program census: records every shader program linked during startup, driver waits, first draws,
// main-thread stalls, and near-duplicate shader twins.
'use strict';
const fs = require('fs'),
  path = require('path');
const { loadRenewShaders, renewalFlags, saltFor } = require('./shader-renewal.cjs');
const { reportProgramCensus } = require('./program-census-report.cjs');

const FULL_SCREEN = { viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 2 };

// Installed in each new document before the world loads: stands completely on its own with page globals only.
// `pricePrograms` associates first draws with the warm-up's asynchronous fences. The caller warms one program per fence for
// a per-program price; use it only for a diagnostic census, never for judging a visit's own duration.
function observePrograms({ eager = 0, debugName = 'APP', storagePrefix = '', pricePrograms = false } = {}) {
  if (storagePrefix) {
    try {
      localStorage.setItem(`${storagePrefix}:muted`, '1');
    } catch {}
  }
  const eagerErrors = [];
  const links = new Map(),
    stages = new WeakMap(),
    attached = new Map(),
    fences = new Map(),
    firstSinceFence = [];
  const shaders = new WeakMap();
  const questions = [];
  const frames = [];
  const slowDraws = [];
  const drawTime = new Map();
  const busy = [];
  let inDraws = 0,
    inQuestions = 0;
  const calls = new Map();
  const targets = new WeakMap();
  let targetCount = 0;
  let current = null,
    drawing = null;
  const step = () => {
    const bar = document.getElementById('load');
    return !bar || bar.hidden ? 'outside the bar' : document.querySelector('#load-text')?.textContent || '';
  };
  const barTimes = { began: {}, ended: {} };
  document.addEventListener('DOMContentLoaded', () => {
    let shown = null;
    const watch = () => {
      const label = step(),
        now = performance.now();
      if (label === shown) return;
      if (shown !== null && shown !== 'outside the bar') barTimes.ended[shown] = Math.round(now);
      if (label !== 'outside the bar') barTimes.began[label] = Math.round(now);
      shown = label;
    };
    new MutationObserver(watch).observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ['hidden'],
    });
    watch();
  });
  for (const Context of [window.WebGL2RenderingContext, window.WebGLRenderingContext]) {
    if (!Context || Context.prototype.linkProgram.census) continue;
    const prototype = Context.prototype,
      create = prototype.createShader,
      compile = prototype.compileShader,
      source = prototype.shaderSource,
      attach = prototype.attachShader,
      link = prototype.linkProgram,
      use = prototype.useProgram,
      wait = prototype.clientWaitSync,
      fence = prototype.fenceSync,
      finish = prototype.finish;
    const question = (name, work, ofShader) =>
      function (...args) {
        const program = ofShader ? shaders.get(args[0]) : name === 'getError' ? null : args[0],
          linkEntry = links.get(program),
          completionPoll = name === 'getProgramParameter' && args[1] === 0x91b1,
          readyBefore = linkEntry?.readyAt !== undefined,
          began = performance.now(),
          result = work.apply(this, args),
          ended = performance.now(),
          ms = ended - began;
        inQuestions += ms;
        questions.push({
          ms,
          at: Math.round(began),
          answer: completionPoll ? result : undefined,
          name,
          program,
          readyBefore,
          step: step(),
          mesh: drawing,
        });
        if (linkEntry) {
          linkEntry.queryCount = (linkEntry.queryCount ?? 0) + 1;
          linkEntry.queryMs = (linkEntry.queryMs ?? 0) + ms;
          if (!linkEntry.firstQueryName) {
            linkEntry.firstQueryAt = Math.round(began);
            linkEntry.firstQueryName = name;
            linkEntry.firstQueryMs = ms;
            linkEntry.firstQueryReady = readyBefore;
          }
          if (completionPoll) {
            linkEntry.completionPolls = (linkEntry.completionPolls ?? 0) + 1;
            if (result === true && linkEntry.readyAt === undefined) linkEntry.readyAt = Math.round(ended);
          } else {
            linkEntry.useQueryCount = (linkEntry.useQueryCount ?? 0) + 1;
            linkEntry.useQueryMs = (linkEntry.useQueryMs ?? 0) + ms;
            if (!linkEntry.firstUseQueryName) {
              linkEntry.firstUseQueryAt = Math.round(began);
              linkEntry.firstUseQueryName = name;
              linkEntry.firstUseQueryMs = ms;
              linkEntry.firstUseQueryReady = readyBefore;
            }
          }
        }
        return result;
      };
    prototype.createShader = function (type) {
      const shader = create.call(this, type);
      if (shader) stages.set(shader, { type });
      return shader;
    };
    prototype.compileShader = function (shader) {
      const stage = stages.get(shader);
      const began = performance.now();
      compile.call(this, shader);
      if (stage) stage.ms = +(performance.now() - began).toFixed(2);
    };
    prototype.shaderSource = function (shader, text) {
      const result = source.call(this, shader, text);
      const stage = stages.get(shader) ?? {};
      stage.source = globalThis.renewedShaderSource?.(shader) ?? text;
      stages.set(shader, stage);
      return result;
    };
    prototype.attachShader = function (program, shader) {
      if (!attached.has(program)) attached.set(program, []);
      attached.get(program).push(shader);
      shaders.set(shader, program);
      return attach.call(this, program, shader);
    };
    prototype.linkProgram = function (program) {
      const began = performance.now();
      link.call(this, program);
      const entry = { at: Math.round(began), ms: +(performance.now() - began).toFixed(1), step: step(), drawing };
      // A shared shader may be compiled again later. Keep the submission used for this link.
      for (const shader of attached.get(program) ?? []) {
        const stage = stages.get(shader);
        if (!stage) continue;
        if (stage.type === this.VERTEX_SHADER) entry.vertexCompileMs = stage.ms;
        if (stage.type === this.FRAGMENT_SHADER) entry.fragmentCompileMs = stage.ms;
      }
      links.set(program, entry);
    };
    prototype.useProgram = function (program) {
      current = program;
      return use.call(this, program);
    };
    for (const name of [
      'getProgramParameter',
      'getProgramInfoLog',
      'getShaderInfoLog',
      'getShaderParameter',
      'getActiveUniform',
      'getActiveAttrib',
      'getUniformLocation',
      'getAttribLocation',
      'getError',
      'getSyncParameter',
    ])
      if (prototype[name]) prototype[name] = question(name, prototype[name], name === 'getShaderInfoLog' || name === 'getShaderParameter');
    if (pricePrograms && fence)
      prototype.fenceSync = function (...args) {
        const sync = fence.apply(this, args);
        fences.set(sync, { at: performance.now(), programs: firstSinceFence.splice(0) });
        return sync;
      };
    if (wait)
      prototype.clientWaitSync = function (...args) {
        const began = performance.now(),
          result = wait.apply(this, args);
        if (pricePrograms && result !== this.TIMEOUT_EXPIRED) {
          const pending = fences.get(args[0]);
          if (pending) {
            fences.delete(args[0]);
            const ended = performance.now();
            // A batched fence prices its whole group, never each program. The simulator's census asks for one-program bursts.
            if (pending.programs.length === 1) {
              const first = pending.programs[0];
              first.fenceMs = first.firstDrawMs = +(ended - first.drawStarted).toFixed(1);
            } else {
              for (const first of pending.programs) first.fenceMs = +(ended - pending.at).toFixed(1);
            }
          }
        }
        frames.push({ ms: performance.now() - began, step: step() });
        return result;
      };
    for (const name of [
      'drawArrays',
      'drawElements',
      'drawArraysInstanced',
      'drawElementsInstanced',
      'drawArraysInstancedANGLE',
      'drawElementsInstancedANGLE',
    ])
      if (prototype[name])
        prototype[name] = (work =>
          function (...args) {
            const program = current,
              first = program ? links.get(program) : null,
              at = performance.now();
            work.apply(this, args);
            // Outside the warm-up there may be no fence to observe. WebKit's synchronous finish also covers those first draws;
            // a browser where it is a no-op simply leaves the submission price and is not presented as a pipeline measurement.
            if (pricePrograms && first && !first.drawn && finish) finish.call(this);
            const ms = performance.now() - at;
            // The native pipeline is priced by its first draw, not by the asynchronous compile and link submissions.
            if (first && !first.drawn) {
              Object.assign(first, { drawn: Math.round(at), drawnIn: step(), firstDrawMs: +ms.toFixed(1), drawStarted: at });
              if (pricePrograms) firstSinceFence.push(first);
            }
            inDraws += ms;
            if (ms > 0.05) {
              const label = step();
              const place = drawTime.get(label) || { draws: 0, ms: 0 };
              place.draws++;
              place.ms += ms;
              drawTime.set(label, place);
            }
            if (ms >= 2) {
              const target = this.getParameter(this.FRAMEBUFFER_BINDING);
              if (target && !targets.has(target)) targets.set(target, ++targetCount);
              slowDraws.push({
                ms: +ms.toFixed(1),
                program,
                into: target ? 'framebuffer ' + targets.get(target) : 'the screen',
                mesh: drawing,
                step: step(),
              });
            }
          })(prototype[name]);
    prototype.linkProgram.census = true;
    const kept = new Set([
      'shaderSource',
      'attachShader',
      'linkProgram',
      'useProgram',
      'fenceSync',
      'clientWaitSync',
      'getProgramParameter',
      'getProgramInfoLog',
      'getShaderInfoLog',
      'getShaderParameter',
      'getActiveUniform',
      'getActiveAttrib',
      'getUniformLocation',
      'getAttribLocation',
      'getError',
      'getSyncParameter',
      'drawArrays',
      'drawElements',
      'drawArraysInstanced',
      'drawElementsInstanced',
      'drawArraysInstancedANGLE',
      'drawElementsInstancedANGLE',
    ]);
    for (const name of Object.getOwnPropertyNames(prototype)) {
      const work = Object.getOwnPropertyDescriptor(prototype, name)?.value;
      if (typeof work !== 'function' || kept.has(name) || prototype[name].timed) continue;
      prototype[name] = function (...args) {
        const began = performance.now(),
          result = work.apply(this, args),
          ms = performance.now() - began;
        if (ms >= 0.2) {
          const entry = calls.get(name) || { n: 0, ms: 0, most: 0 };
          entry.n++;
          entry.ms += ms;
          if (ms > entry.most) Object.assign(entry, { most: ms, at: Math.round(began), step: step() });
          calls.set(name, entry);
        }
        return result;
      };
      prototype[name].timed = true;
    }
  }
  const press = setInterval(() => {
    const button = document.getElementById('start');
    if (button && !button.disabled && window[debugName] && !window.__pressed) ((window.__pressed = true), button.click());
    if (window[debugName]?.loadTimes?.ready) clearInterval(press);
  }, 4);
  const WATCH_MS = 4,
    HELD_MS = 16;
  let lastTick = 0,
    lastInDraws = 0,
    lastInQuestions = 0;
  const watchThread = () => {
    const now = performance.now();
    if (lastTick && now - lastTick >= HELD_MS)
      busy.push({
        from: Math.round(lastTick),
        ms: Math.round(now - lastTick),
        step: step(),
        draws: +(inDraws - lastInDraws).toFixed(1),
        questions: +(inQuestions - lastInQuestions).toFixed(1),
      });
    lastTick = now;
    lastInDraws = inDraws;
    lastInQuestions = inQuestions;
    setTimeout(watchThread, WATCH_MS);
  };
  setTimeout(watchThread, WATCH_MS);
  Object.defineProperty(window, debugName, {
    configurable: true,
    set(game) {
      Object.defineProperty(window, debugName, { configurable: true, enumerable: true, writable: true, value: game });
      const direct = game.renderer.renderBufferDirect;
      game.renderer.renderBufferDirect = function (camera, scene, geometry, material, object, group) {
        const outer = drawing;
        drawing = [object?.name || object?.parent?.name || object?.type, material?.type].filter(Boolean).join(' ');
        try {
          return direct.call(this, camera, scene, geometry, material, object, group);
        } finally {
          drawing = outer;
        }
      };
      if (eager) {
        const handed = new Set();
        const warm = () => {
          const picked = [];
          game.scene.traverse(object => {
            if (!(object.isMesh || object.isPoints || object.isLine || object.isSprite) || !object.material) return;
            const materials = Array.isArray(object.material) ? object.material.map(m => m.uuid).join(',') : object.material.uuid,
              key =
                materials +
                ':' +
                [
                  object.isSkinnedMesh && 'skin',
                  object.isInstancedMesh && 'inst',
                  object.isPoints && 'pts',
                  object.isSprite && 'spr',
                  object.geometry?.attributes.uv1 && 'uv1',
                  object.geometry?.attributes.color?.itemSize === 4 && 'rgba',
                ]
                  .filter(Boolean)
                  .join('.');
            if (handed.has(key)) return;
            handed.add(key);
            picked.push(object);
          });
          if (picked.length)
            game.renderer.compile({ traverse: visit => picked.forEach(visit), traverseVisible: () => {} }, game.camera, game.scene);
        };
        const timer = setInterval(() => {
          if (game.loadTimes.ready || game.state.mode === 'play') return clearInterval(timer);
          try {
            warm();
          } catch (error) {
            eagerErrors.push(String(error?.message ?? error));
          }
        }, eager);
      }
    },
  });

  function tally(lines) {
    const counts = new Map();
    for (const line of lines) counts.set(line, (counts.get(line) || 0) + 1);
    return counts;
  }
  function apart(a, b) {
    const only = [[], []];
    for (const [line, n] of a) for (let i = b.get(line) || 0; i < n; i++) only[0].push(line);
    for (const [line, n] of b) for (let i = a.get(line) || 0; i < n; i++) only[1].push(line);
    return only;
  }

  window.programCensus = () => {
    const game = window[debugName],
      properties = game.renderer.properties,
      users = new Map();
    const note = (root, label) =>
      root?.traverse(object => {
        if (!(object.isMesh || object.isPoints || object.isLine || object.isSprite) || !object.material) return;
        for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
          const variants = properties.get(material).programs;
          if (!variants) continue;
          for (const program of variants.values()) {
            if (!users.has(program.program)) users.set(program.program, []);
            const list = users.get(program.program);
            const what = [label, object.type, object.name || object.parent?.name, material.name || material.type].filter(Boolean).join(' ');
            if (list.length < 3 && !list.includes(what)) list.push(what);
          }
        }
      });
    note(game.scene, 'scene');
    note(game.post?.maskScene, 'mask');
    const order = new Map();
    const programs = game.renderer.info.programs.map((program, at) => {
      order.set(program.program, at);
      const link = links.get(program.program) || {};
      const text = (attached.get(program.program) || []).map(shader => stages.get(shader)?.source || '').join('\n');
      return {
        order: at,
        id: program.id,
        name: program.name || '',
        type: program.type,
        usedTimes: program.usedTimes,
        key: String(program.cacheKey).split(','),
        linkAt: link.at,
        vertexCompileMs: link.vertexCompileMs,
        fragmentCompileMs: link.fragmentCompileMs,
        linkMs: link.ms,
        linkStep: link.step,
        linkedInDraw: link.drawing || '',
        readyAt: link.readyAt,
        completionPolls: link.completionPolls ?? 0,
        queryCount: link.queryCount ?? 0,
        queryMs: +(link.queryMs ?? 0).toFixed(2),
        useQueryCount: link.useQueryCount ?? 0,
        useQueryMs: +(link.useQueryMs ?? 0).toFixed(2),
        firstQueryAt: link.firstQueryAt,
        firstQueryName: link.firstQueryName,
        firstQueryMs: +(link.firstQueryMs ?? 0).toFixed(2),
        firstQueryReady: link.firstQueryReady,
        firstUseQueryAt: link.firstUseQueryAt,
        firstUseQueryName: link.firstUseQueryName,
        firstUseQueryMs: +(link.firstUseQueryMs ?? 0).toFixed(2),
        firstUseQueryReady: link.firstUseQueryReady,
        drawnAt: link.drawn,
        drawnIn: link.drawnIn,
        firstDrawMs: link.firstDrawMs,
        fenceMs: link.fenceMs,
        users: users.get(program.program) || [],
        lines: text.split('\n'),
        sourceLength: text.length,
      };
    });
    return {
      programs,
      steps: game.loadTimes.map(([name, ms]) => [name, ms]),
      barTimes,
      arrival: performance
        .getEntriesByType('measure')
        .filter(entry => /^(Arrival|Prepare|Warm|Card)/.test(entry.name))
        .map(entry => [entry.name, Math.round(entry.startTime), +entry.duration.toFixed(1)]),
      questions: questions.map(q => ({
        ms: +q.ms.toFixed(2),
        at: q.at,
        answer: q.answer,
        name: q.name,
        order: q.program ? order.get(q.program) : null,
        readyBefore: q.readyBefore,
        step: q.step,
        mesh: q.mesh,
      })),
      frames: frames.map(f => ({ ms: +f.ms.toFixed(1), step: f.step })),
      drawTime: [...drawTime].map(([stepLabel, place]) => ({ step: stepLabel, draws: place.draws, ms: +place.ms.toFixed(1) })),
      calls: [...calls].map(([name, entry]) => ({ name, ...entry, ms: +entry.ms.toFixed(1), most: +entry.most.toFixed(1) })),
      busy: busy.map(b => ({ ...b })),
      slowDraws: slowDraws.map(d => ({
        ms: d.ms,
        order: d.program ? order.get(d.program) : null,
        into: d.into,
        mesh: d.mesh,
        step: d.step,
      })),
      eagerErrors,
    };
  };

  window.programTwins = (programs, twinning) => {
    const tallies = programs.map(program => tally(program.lines));
    return programs.map((program, i) => {
      let best = null;
      for (let j = 0; j < programs.length; j++) {
        if (j === i) continue;
        const [here, there] = apart(tallies[i], tallies[j]);
        const lines = here.length + there.length;
        if (!best || lines < best.lines) best = { twin: j, lines, here, there };
      }
      if (!best) return null;
      const [keyHere, keyThere] = apart(tally(program.key), tally(programs[best.twin].key));
      return {
        order: i,
        twin: best.twin,
        lines: best.lines,
        here: best.here.slice(0, twinning),
        there: best.there.slice(0, twinning),
        keyHere,
        keyThere,
      };
    });
  };
}

/**
 * Runs the WebGL program census on a world page, prints the summary, and writes `programs-<address>.json`.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} [options]
 * @param {string[]} [options.argv=[]]
 * @param {boolean} [options.envFull=false]
 */
async function runProgramCensus(driver, { argv = [], envFull = false } = {}) {
  const renewal = renewalFlags(argv),
    words = renewal.rest.filter(word => !word.startsWith('--')),
    flags = Object.fromEntries(
      renewal.rest
        .filter(word => word.startsWith('--'))
        .map(word => {
          const [name, value] = word.slice(2).split('=');
          return [name, value ?? '1'];
        }),
    );
  const [address = '', twinLines = '14', seconds = '4'] = words;
  const full = !!(flags.full || envFull),
    salt = renewal.fresh ? saltFor(renewal, 0) : 0,
    parallel = renewal.parallel,
    eager = 'eager' in flags ? (flags.eager === '1' ? 60 : +flags.eager) : 0;

  const renewShaders = await loadRenewShaders();
  const browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU });
  try {
    const context = await browser.newContext(full ? FULL_SCREEN : { viewport: { width: 1280, height: 720 } });
    await context.addInitScript(renewShaders, { salt, parallel });
    await context.addInitScript(observePrograms, { eager, debugName: driver.contract, storagePrefix: driver.storagePrefix });
    const page = await context.newPage();
    const errors = [];
    let giveUp,
      loading = true;
    const failure = new Promise((_, reject) => (giveUp = reject));
    failure.catch(() => {});
    page.on('pageerror', error => {
      errors.push(error.message.slice(0, 300));
      console.log('PAGE ERROR', errors.at(-1));
      if (loading && errors.length >= 2) giveUp(new Error('the page failed as it loaded: ' + errors.join(' | ')));
    });
    console.log(
      `programs of "${address || '/'}": ${salt ? `every shader made new for this run (salt ${salt})` : "the build's own shaders"}, parallel compile ${
        parallel ? 'asked for' : 'not asked for'
      }, new programs handed over ${eager ? `every ${eager} ms while loading` : 'once after each loading step'}, ${full ? '3840 x 2160' : '1280 x 720'}`,
    );
    await page.goto(driver.BASE + address + (address.includes('?') ? '&' : '?') + 'v=' + Date.now());
    await Promise.race([page.waitForFunction(d => window[d]?.loadTimes?.ready, driver.contract, { timeout: 180000 }), failure]);
    loading = false;
    await page.waitForTimeout(+seconds * 1000);
    const result = await page.evaluate(() => window.programCensus());
    const twins = await page.evaluate(({ programs, twinning }) => window.programTwins(programs, twinning), {
      programs: result.programs,
      twinning: +twinLines,
    });
    reportProgramCensus(result, twins, { salt, twinLines: +twinLines });
    fs.mkdirSync(driver.OUT, { recursive: true });
    const file = path.join(driver.OUT, `programs-${(address || 'opening').replace(/[^A-Za-z0-9]+/g, '-')}.json`);
    fs.writeFileSync(file, JSON.stringify({ result, twins }, null, 1));
    console.log(`written ${file}`);
    return { result, twins, file };
  } finally {
    await browser.close();
  }
}

module.exports = { observePrograms, reportProgramCensus, runProgramCensus };
