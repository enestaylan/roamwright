// First-draw pipeline audit: records every framebuffer format, every (program, target format) pair first drawn
// after entry, and every long frame (> 40 ms) with its new (program, target, VAO) draws. Supports `--fresh`,
// `--all-pairs`, `--finish`, `--profile` (via cpu-profile.cjs), `--trace`, and `--screen=WxH` (the page's size, 1280x720
// unless given: a frame that waits on the card only at a large size shows only there).
'use strict';
const path = require('path');
const fs = require('node:fs');
const { installPipelineOutputs, countPipelineOutputs } = require('./pipeline-outputs.cjs');
const { loadRenewShaders, renewalFlags, saltFor } = require('./shader-renewal.cjs');
const { startCpuProfile, stopCpuProfile, summarizeCpuProfile } = require('./cpu-profile.cjs');

// Installed before the world loads; must stand on its own with page globals only.
function watchDraws({ finishing = false, debugName = 'APP' } = {}) {
  const slow = [],
    totals = {};
  const seen = new Set(),
    ids = new WeakMap(),
    fresh = [],
    frames = [];
  let next = 1,
    program = null,
    target = null,
    vao = null;
  const id = o => (o ? (ids.has(o) ? ids.get(o) : (ids.set(o, next++), ids.get(o))) : 0);
  const C = WebGL2RenderingContext.prototype;
  const getContext = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (...a) {
    const g = getContext.apply(this, a);
    if (a[0] === 'webgl2' && g) window.__gl ??= g;
    return g;
  };
  const wrap = (name, before) => {
    const f = C[name];
    C[name] = function (...a) {
      before.call(this, a);
      return f.apply(this, a);
    };
  };
  wrap('useProgram', a => (program = a[0]));
  const targets = new Map(),
    pairs = new Map();
  wrap('bindFramebuffer', a => {
    if (a[0] !== C.READ_FRAMEBUFFER) target = a[1];
  });
  const noteTarget = gl => {
    const k = id(target);
    if (targets.has(k)) return;
    let form = 'screen';
    if (target) {
      const parts = [];
      for (const [name, at] of [
        ['c0', gl.COLOR_ATTACHMENT0],
        ['c1', gl.COLOR_ATTACHMENT1],
        ['depth', gl.DEPTH_ATTACHMENT],
        ['ds', gl.DEPTH_STENCIL_ATTACHMENT],
      ]) {
        const type = gl.getFramebufferAttachmentParameter(gl.DRAW_FRAMEBUFFER, at, gl.FRAMEBUFFER_ATTACHMENT_OBJECT_TYPE);
        if (!type) continue;
        const bits = ['RED', 'GREEN', 'BLUE', 'ALPHA', 'DEPTH', 'STENCIL']
          .map(c => gl.getFramebufferAttachmentParameter(gl.DRAW_FRAMEBUFFER, at, gl['FRAMEBUFFER_ATTACHMENT_' + c + '_SIZE']))
          .join('/');
        const comp = gl.getFramebufferAttachmentParameter(gl.DRAW_FRAMEBUFFER, at, gl.FRAMEBUFFER_ATTACHMENT_COMPONENT_TYPE);
        let samples = '';
        if (type === gl.RENDERBUFFER) {
          const rb = gl.getFramebufferAttachmentParameter(gl.DRAW_FRAMEBUFFER, at, gl.FRAMEBUFFER_ATTACHMENT_OBJECT_NAME);
          const was = gl.getParameter(gl.RENDERBUFFER_BINDING);
          gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
          samples = ' x' + gl.getRenderbufferParameter(gl.RENDERBUFFER, gl.RENDERBUFFER_SAMPLES);
          gl.bindRenderbuffer(gl.RENDERBUFFER, was);
        }
        parts.push(`${name} ${type === gl.TEXTURE ? 'tex' : 'rb'} ${bits} c${comp}${samples}`);
      }
      form = parts.join(', ');
    }
    targets.set(k, { at: performance.now(), form, what: window.__object ? window.__object.name || window.__object.type : '' });
  };
  wrap('bindVertexArray', a => (vao = a[0]));
  const note = function () {
    if (this instanceof WebGL2RenderingContext) noteTarget(this);
    const form = targets.get(id(target))?.form ?? '?';
    const pair = id(program) + ' into ' + form;
    if (!pairs.has(pair))
      pairs.set(pair, {
        at: performance.now(),
        program,
        form,
        what: window.__object ? `${window.__object.name || window.__object.type} ${window.__object.material?.type || ''}` : '',
        target: id(target),
      });
    const key = id(program) + ':' + id(target) + ':' + id(vao);
    if (seen.has(key)) return;
    seen.add(key);
    const o = window.__object,
      g = o?.geometry,
      layout = g
        ? Object.entries(g.attributes)
            .map(
              ([n, a]) =>
                n + (a.itemSize || '') + (a.normalized ? 'n' : '') + (a.array?.constructor?.name?.[0] || (a.type ? 'g' + a.type : '')),
            )
            .join(',')
        : '';
    fresh.push({
      at: performance.now(),
      program,
      target: id(target),
      vao: id(vao),
      what: o ? `${o.name || o.type}${o.isInstancedMesh ? ' instanced' : ''} [${layout}${g?.index ? ' idx' : ''}]` : '',
    });
  };
  for (const name of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements']) wrap(name, note);
  let describing = false;
  const timing = () => finishing && window.__nearEntry && !describing;
  const described = (gl, kind, a) => {
    const o = window.__object,
      m = o?.material;
    const fb = gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING);
    let samples = 0;
    if (fb) {
      const rb = gl.getFramebufferAttachmentParameter(gl.DRAW_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.FRAMEBUFFER_ATTACHMENT_OBJECT_TYPE);
      if (rb === gl.RENDERBUFFER) samples = gl.getRenderbufferParameter(gl.RENDERBUFFER, gl.RENDERBUFFER_SAMPLES) || 0;
    }
    return {
      kind,
      what: o ? `${o.name || o.type}${o.isInstancedMesh ? ' instanced' : ''} ${m?.type || ''}${m?.name ? ' ' + m.name : ''}` : '',
      program: id(program),
      target: id(target) + (samples ? ' msaa' + samples : ''),
      state: [
        gl.isEnabled(gl.BLEND) ? 'blend' + gl.getParameter(gl.BLEND_SRC_RGB) + '/' + gl.getParameter(gl.BLEND_DST_RGB) : 'opaque',
        gl.getParameter(gl.DEPTH_WRITEMASK) ? 'zwrite' : 'noz',
        gl.isEnabled(gl.CULL_FACE) ? 'cull' + gl.getParameter(gl.CULL_FACE_MODE) : 'nocull',
        'mask' + gl.getParameter(gl.COLOR_WRITEMASK).map(Number).join(''),
        'mode' + a[0],
      ].join(' '),
      size:
        kind.startsWith('draw') || kind.startsWith('multi')
          ? ''
          : JSON.stringify(a.filter(x => typeof x === 'number')).slice(0, 60) +
            (a.find(x => x?.byteLength) ? ' ' + a.find(x => x?.byteLength).byteLength + ' B' : ''),
    };
  };
  const describe = (gl, kind, a) => {
    describing = true;
    try {
      return described(gl, kind, a);
    } finally {
      describing = false;
    }
  };
  const timed = (name, holder = C) => {
    const f = holder[name];
    const g = function (...a) {
      if (!timing()) return f.apply(this, a);
      const gl = holder === C ? this : window.__gl;
      const b = performance.now();
      gl.finish();
      const t = performance.now();
      totals.before = (totals.before || 0) + t - b;
      const r = f.apply(this, a);
      gl.finish();
      const ms = performance.now() - t;
      totals[name] = (totals[name] || 0) + ms;
      totals.n = (totals.n || 0) + 1;
      if (ms > 3) slow.push({ at: t, ms: Math.round(ms), ...describe(gl, name, a) });
      return r;
    };
    g.__timed = true;
    holder[name] = g;
  };
  if (finishing) {
    for (const name of [
      'drawArrays',
      'drawElements',
      'drawArraysInstanced',
      'drawElementsInstanced',
      'drawRangeElements',
      'texImage2D',
      'texSubImage2D',
      'texImage3D',
      'texSubImage3D',
      'texStorage2D',
      'texStorage3D',
      'bufferData',
      'bufferSubData',
      'generateMipmap',
      'compressedTexSubImage2D',
      'compressedTexImage2D',
      'blitFramebuffer',
      'clear',
      'readPixels',
      'useProgram',
      'linkProgram',
    ])
      timed(name);
    for (const name of Object.getOwnPropertyNames(C)) {
      const d = Object.getOwnPropertyDescriptor(C, name);
      if (typeof d.value !== 'function' || name === 'constructor' || name === 'finish' || C[name].__timed) continue;
      const f = C[name];
      const g = function (...a) {
        if (!timing()) return f.apply(this, a);
        const t = performance.now();
        const r = f.apply(this, a);
        const ms = performance.now() - t;
        totals[name] = (totals[name] || 0) + ms;
        if (ms > 3) slow.push({ at: t, ms: Math.round(ms), ...describe(this, name, a) });
        return r;
      };
      g.__timed = true;
      C[name] = g;
    }
  }
  const ext = C.getExtension;
  C.getExtension = function (n) {
    const e = ext.call(this, n);
    if (e && n === 'WEBGL_multi_draw' && !e.__watched)
      for (const k of Object.keys(Object.getPrototypeOf(e)))
        if (k.startsWith('multiDraw')) {
          const f = e[k].bind(e);
          e[k] = (...a) => (note.call(window.__gl), f(...a));
          if (finishing) timed(k, e);
          e.__watched = true;
        }
    return e;
  };
  let last = 0;
  const tick = now => {
    const app = window[debugName],
      r = app?.renderer;
    if (r && !r.__watched) {
      r.__watched = true;
      const f = r.renderBufferDirect.bind(r);
      r.renderBufferDirect = (camera, scene, geometry, material, object, group) => {
        window.__object = object;
        return f(camera, scene, geometry, material, object, group);
      };
    }
    if (!window.__nearEntry && app?.loadTimes?.some(l => /Preparing shaders/.test(l[0]))) window.__nearEntry = now;
    if (app?.state?.mode === 'play') {
      window.__entered ??= now;
      frames.push({ at: last, end: now, ms: now - last });
    }
    last = now;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  window.__draws = { fresh, frames, slow, totals, targets, pairs };
  setInterval(() => {
    const b = document.getElementById('start');
    if (b && !b.disabled && window[debugName] && !window.__clicked) ((window.__clicked = 1), b.click());
  }, 4);
}

/**
 * Audits first-draw pipelines and long frames after entering a world page.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} [options]
 * @param {string[]} [options.argv=[]]
 */
async function runFirstDraws(driver, { argv = [] } = {}) {
  const renewal = renewalFlags(argv);
  const [address = '', seconds = '4'] = renewal.rest.filter(word => !word.startsWith('--'));
  const finishing = argv.includes('--finish'),
    profiling = argv.includes('--profile'),
    allPairs = argv.includes('--all-pairs'),
    tracing = argv.includes('--trace') && path.join(driver.OUT, 'first-draws-trace.json');

  const renewShaders = await loadRenewShaders();
  const browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU });
  const screen = /^--screen=(\d+)x(\d+)$/.exec(argv.find(word => word.startsWith('--screen=')) ?? ''),
    viewport = screen ? { width: +screen[1], height: +screen[2] } : { width: 1280, height: 720 };
  const ctx = await browser.newContext({ viewport });
  await ctx.addInitScript(renewShaders, { salt: renewal.fresh ? saltFor(renewal, 0) : 0 });
  if (argv.includes('--outputs')) {
    try {
      await ctx.addInitScript(installPipelineOutputs, { debugName: driver.contract });
      const page = await ctx.newPage();
      await driver.enter(page, driver.routeUrl(address));
      await page.waitForFunction(d => window.pipelineOutputs.complete(window[d].renderer.getContext()), driver.contract, {
        timeout: 180000,
      });
      const data = await page.evaluate(d => window.pipelineOutputs(window[d].renderer.getContext()), driver.contract);
      if (!data || data.indexedState.length || !data.rows.some(row => row.phase === 'play')) {
        throw new Error('Incomplete output census: requires WebGL2 draws through the first play frame with global blend and write masks');
      }
      const file = path.join(driver.OUT, 'pipeline-outputs.json');
      fs.mkdirSync(driver.OUT, { recursive: true });
      fs.writeFileSync(file, JSON.stringify(data));
      console.log('Program link submissions before entry:', data.programs.filter(p => p.linkedDuring === 'load').length);
      for (const phase of ['load', 'play']) console.log(phase, countPipelineOutputs(data.rows.filter(row => row.phase === phase)));
      console.log('WebGL output states and vertex layouts:', file);
      return;
    } finally {
      await browser.close();
    }
  }
  await ctx.addInitScript(watchDraws, { finishing, debugName: driver.contract });
  const page = await ctx.newPage();
  if (tracing)
    await browser.startTracing(page, {
      path: tracing,
      categories: [
        'gpu',
        'toplevel',
        'disabled-by-default-gpu.angle',
        'disabled-by-default-gpu.service',
        'viz',
        'disabled-by-default-devtools.timeline',
        'devtools.timeline',
        'blink',
        'gpu.angle',
        'disabled-by-default-gpu.decoder',
        'disabled-by-default-gpu.passthrough',
        'disabled-by-default-gpu.device',
        'gpu.capture',
      ],
    });
  let cdp = null;
  if (profiling) {
    cdp = await ctx.newCDPSession(page);
    await startCpuProfile(cdp, 200);
  }
  await page.goto(driver.BASE + address + '?v=' + Date.now());
  await page.waitForFunction(s => window.__entered && performance.now() - window.__entered > s * 1000, +seconds, { timeout: 180000 });
  const out = await page.evaluate(
    ([d, showAll]) => {
      const app = window[d],
        { fresh, frames } = window.__draws,
        programs = app.renderer.info.programs,
        users = new Map();
      app.scene.traverse(o => {
        if (!o.material || Array.isArray(o.material)) return;
        const p = app.renderer.properties.get(o.material).currentProgram;
        if (p && !users.has(p.program)) users.set(p.program, (o.name || o.type) + ' ' + o.material.type + (o.castShadow ? ' casting' : ''));
      });
      const label = gl => {
        const p = programs.find(q => q.program === gl);
        return p ? `#${p.id} ${p.name || p.type || ''} ${users.get(gl) || ''}`.trim() : 'unknown';
      };
      return {
        slow: window.__draws.slow.map(row => ({ ...row, at: Math.round(row.at - window.__entered) })),
        totals: window.__draws.totals,
        pairs: [...window.__draws.pairs]
          .filter(([, p]) => showAll || p.at >= window.__entered)
          .map(
            ([, p]) =>
              `${String(Math.round(p.at - window.__entered)).padStart(6)} ms ${label(p.program)} into ${p.form} (target ${p.target}, ${p.what})${[...window.__draws.pairs.values()].some(q => q.at < window.__entered && q.program === p.program) ? '' : ' NEW PROGRAM'}`,
          ),
        pairsBefore: [...window.__draws.pairs].filter(([, p]) => p.at < window.__entered).length,
        targets: [...window.__draws.targets].map(
          ([k, t]) => `target ${k} first drawn into at ${Math.round(t.at - window.__entered)} ms (${t.what}): ${t.form}`,
        ),
        entered: window.__entered,
        frames: frames
          .filter(f => f.ms > 40)
          .map(f => ({
            at: Math.round(f.at - window.__entered),
            ms: Math.round(f.ms),
            drawn: fresh
              .filter(row => row.at >= f.at && row.at < f.end)
              .map(row => {
                const earlier = fresh.filter(e => e.at < window.__entered);
                const tag = !earlier.some(e => e.program === row.program)
                  ? 'NEW PROGRAM'
                  : earlier.some(e => e.layout === row.layout)
                    ? 'seen layout'
                    : 'NEW LAYOUT ';
                return `${tag} ${label(row.program)} into ${row.target || 'screen'}: ${row.what}`;
              }),
          })),
        before: fresh.filter(row => row.at < window.__entered).length,
        known: [...new Set(fresh.filter(row => row.at < window.__entered).map(row => row.layout))],
        programsBefore: [...new Set(fresh.filter(row => row.at < window.__entered).map(row => row.program))].length,
        after: fresh.filter(row => row.at >= window.__entered).length,
      };
    },
    [driver.contract, allPairs],
  );
  if (tracing) await browser.stopTracing();
  if (cdp) {
    const profile = await stopCpuProfile(cdp);
    const totalDeltaUs = (profile.timeDeltas || []).reduce((a, b) => a + b, 0);
    const pageNow = await page.evaluate(() => performance.now());
    const entryUs = (profile.startTime || 0) + totalDeltaUs - (pageNow - out.entered) * 1000;
    const summary = summarizeCpuProfile(profile, {
      style: 'col',
      originUs: entryUs,
      windowStartMs: -200,
      windowEndMs: +seconds * 1000,
    });
    console.log('script from 0.2 s before entry to the end, by self time:');
    for (const [k, v] of summary.self.slice(0, 30)) console.log(`  ${String(Math.round(v)).padStart(6)} ms ${k}`);
    console.log('by total time:');
    for (const [k, v] of summary.total.slice(0, 45)) console.log(`  ${String(Math.round(v)).padStart(6)} ms ${k}`);
  }
  console.log(`entered at ${Math.round(out.entered)} ms of the page's clock`);
  for (const t of out.targets) console.log(t);
  console.log(
    `program and target-format pairs: ${out.pairsBefore} before entry, ${out.pairs.length - (allPairs ? out.pairsBefore : 0)} after:`,
  );
  for (const p of out.pairs) console.log('  ', p);
  console.log(`new draw kinds: ${out.before} before entry, ${out.after} after`);
  for (const f of out.frames) {
    console.log(`frame at +${f.at} ms took ${f.ms} ms, ${f.drawn.length} new draw kinds`);
    for (const d of f.drawn.slice(0, 40)) console.log('   ', d);
  }
  if (finishing) {
    console.log(`draws and uploads that held the card over 3 ms (each waited out alone), from ${out.slow.length}:`);
    for (const d of out.slow)
      console.log(
        `  ${String(d.at).padStart(6)} ms ${String(d.ms).padStart(5)} ms ${d.kind} #${d.program} into ${d.target} ${d.state} ${d.what} ${d.size}`,
      );
    const sum = out.slow.reduce((a, d) => a + d.ms, 0);
    console.log(`  in all ${sum} ms`);
    console.log(
      'time in each kind of call, and in the finish before each:',
      JSON.stringify(Object.fromEntries(Object.entries(out.totals).map(([k, v]) => [k, Math.round(v)]))),
    );
  }
  await browser.close();
  return out;
}

module.exports = { runFirstDraws, watchDraws };
