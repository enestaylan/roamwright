// Which native pipelines a page builds as it draws: an init script that, for every WebGL2 draw, keys what a native
// pipeline state is made from (the program, the target's attachment formats and samples, blending, the colour mask, and
// the vertex layout of the three.js object drawn) and records each key the first time it is drawn, with the time, the
// object and its material. A key first drawn in a visible frame is a pipeline the driver builds there; on Metal that
// build runs in the system's shader compiler, out of the page's and the GPU process's sight, and the draw waits on it.
//
//   await context.addInitScript(watchPipelines, { debugName: 'APP' });
//   // later, in the page: window.__pipelines.fresh (entries with `at`, performance.now() ms), window.__pipelines.since(ms)
'use strict';

/**
 * Init script (stands on its own with page globals only): installs the pipeline watch on WebGL2 and on the page's
 * three.js renderer (`window[debugName].renderer`, whose `renderBufferDirect` names the object drawn).
 *
 * @param {{ debugName?: string, mark?: boolean }} [options] `mark` also writes a `new-pipeline …` performance mark per new
 *   key, so a trace can lay them beside the GPU process's work.
 */
function watchPipelines({ debugName = 'APP', mark = false } = {}) {
  const C = WebGL2RenderingContext.prototype;
  const ids = new WeakMap(),
    forms = new Map(),
    seen = new Set(),
    fresh = [];
  let next = 1,
    program = null,
    target = null,
    blend = false,
    blendFunc = '1/0/1/0',
    blendEq = '32774/32774',
    mask = '1111',
    object = null;
  const id = o => (o ? (ids.get(o) ?? (ids.set(o, next++), next - 1)) : 0);
  const wrap = (name, before) => {
    const f = C[name];
    if (typeof f !== 'function') return;
    C[name] = function (...a) {
      before.call(this, a);
      return f.apply(this, a);
    };
  };
  wrap('useProgram', a => (program = a[0]));
  wrap('bindFramebuffer', a => {
    if (a[0] !== C.READ_FRAMEBUFFER) target = a[1];
  });
  wrap('enable', a => a[0] === C.BLEND && (blend = true));
  wrap('disable', a => a[0] === C.BLEND && (blend = false));
  wrap('blendFunc', a => (blendFunc = `${a[0]}/${a[1]}/${a[0]}/${a[1]}`));
  wrap('blendFuncSeparate', a => (blendFunc = a.join('/')));
  wrap('blendEquation', a => (blendEq = `${a[0]}/${a[0]}`));
  wrap('blendEquationSeparate', a => (blendEq = a.join('/')));
  wrap('colorMask', a => (mask = a.map(Number).join('')));
  // The vertex pulls each vertex array was given (location: size, type, normalized, stride, offset), as the driver sees them:
  // a driver may copy a buffer whose layout its card cannot read as it is (an unaligned stride or offset) before the draw.
  const pulls = new WeakMap();
  let vao = null;
  wrap('bindVertexArray', a => (vao = a[0]));
  wrap('vertexAttribPointer', a => {
    if (!vao) return;
    let p = pulls.get(vao);
    if (!p) pulls.set(vao, (p = {}));
    p[a[0]] = `${a[1]}x${a[2]}${a[3] ? 'n' : ''}/${a[4]}+${a[5]}`;
  });
  wrap('vertexAttribIPointer', a => {
    if (!vao) return;
    let p = pulls.get(vao);
    if (!p) pulls.set(vao, (p = {}));
    p[a[0]] = `${a[1]}x${a[2]}i/${a[3]}+${a[4]}`;
  });
  wrap('vertexAttribDivisor', a => {
    if (!vao) return;
    let p = pulls.get(vao);
    if (!p) pulls.set(vao, (p = {}));
    p['d' + a[0]] = a[1];
  });
  const pullsOf = () => {
    const p = vao && pulls.get(vao);
    return p
      ? Object.keys(p)
          .filter(k => k[0] !== 'd')
          .map(k => `${k}:${p[k]}${p['d' + k] ? '/i' + p['d' + k] : ''}`)
          .join(' ')
      : '';
  };
  // The attachments' formats and samples: asked once per framebuffer (a few synchronous calls, outside any timing).
  const formOf = gl => {
    if (!target) return 'screen';
    const k = id(target);
    if (forms.has(k)) return forms.get(k);
    const parts = [];
    for (const [name, at] of [
      ['c0', gl.COLOR_ATTACHMENT0],
      ['c1', gl.COLOR_ATTACHMENT1],
      ['c2', gl.COLOR_ATTACHMENT2],
      ['depth', gl.DEPTH_ATTACHMENT],
      ['ds', gl.DEPTH_STENCIL_ATTACHMENT],
    ]) {
      const type = gl.getFramebufferAttachmentParameter(gl.DRAW_FRAMEBUFFER, at, gl.FRAMEBUFFER_ATTACHMENT_OBJECT_TYPE);
      if (!type) continue;
      const bits = ['RED', 'GREEN', 'BLUE', 'ALPHA', 'DEPTH', 'STENCIL']
        .map(c => gl.getFramebufferAttachmentParameter(gl.DRAW_FRAMEBUFFER, at, gl['FRAMEBUFFER_ATTACHMENT_' + c + '_SIZE']))
        .join('/');
      let samples = '';
      if (type === gl.RENDERBUFFER) {
        const rb = gl.getFramebufferAttachmentParameter(gl.DRAW_FRAMEBUFFER, at, gl.FRAMEBUFFER_ATTACHMENT_OBJECT_NAME);
        const was = gl.getParameter(gl.RENDERBUFFER_BINDING);
        gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
        samples = ' x' + gl.getRenderbufferParameter(gl.RENDERBUFFER, gl.RENDERBUFFER_SAMPLES);
        gl.bindRenderbuffer(gl.RENDERBUFFER, was);
      }
      parts.push(`${name} ${bits}${samples}`);
    }
    const form = parts.join(', ');
    forms.set(k, form);
    return form;
  };
  // The vertex layout three.js gives the object's geometry: each attribute's size, type and normalization, interleaving,
  // and per-instance attributes. What the program does not read is in it too: a key may split more finely than the driver's.
  const layouts = new WeakMap();
  const layoutOf = o => {
    const g = o?.geometry;
    if (!g) return '';
    // Kept per geometry and object kind, so a frame of thousands of draws does not rebuild the strings.
    const kind = `${!!o.isInstancedMesh}${!!o.instanceColor}${!!o.isSkinnedMesh}`,
      held = layouts.get(g),
      count = Object.keys(g.attributes).length;
    if (held && held.kind === kind && held.count === count) return held.layout;
    const parts = Object.keys(g.attributes)
      .sort()
      .map(n => {
        const a = g.attributes[n];
        const arr = a.isInterleavedBufferAttribute ? a.data.array : a.array;
        const inter = a.isInterleavedBufferAttribute ? `@${a.offset}/${a.data.stride}` : '';
        return `${n}${a.itemSize}${a.normalized ? 'n' : ''}${arr?.constructor?.name?.slice(0, 3) ?? ''}${inter}${a.isInstancedBufferAttribute || a.data?.isInstancedInterleavedBuffer ? 'i' : ''}`;
      });
    if (o.isInstancedMesh) parts.push('instanceMatrix', ...(o.instanceColor ? ['instanceColor'] : []));
    if (o.isSkinnedMesh) parts.push('skin');
    const layout = parts.join(',');
    layouts.set(g, { kind, count, layout });
    return layout;
  };
  const programName = p => {
    const r = window[debugName]?.renderer;
    for (const info of r?.info?.programs ?? []) if (info.program === p) return info.name || info.cacheKey?.slice(0, 40) || '';
    return '';
  };
  // The draw log (logDraws): every draw of the last frames, named, and before each frame's first draw a run of `glHint` calls,
  // as many as the frame's number modulo 4 plus one (the mipmap hint, between fastest and nicest). three.js never calls hint, so in a trace of the GPU process's commands
  // (set-cost.cjs --trace-commands) the runs mark where each frame's draws begin, and a draw that held the GPU process can be
  // counted back to its frame and its place in it (trace-held.cjs nameHeldDraws).
  const hint = C.hint,
    frames = [],
    named = new Map(),
    names = [];
  let logging = false,
    frameSeq = 0,
    frameT = 0,
    drawFrame = -1,
    hinted = 0;
  const count = t => {
    frameSeq++;
    frameT = t;
    if (logging) requestAnimationFrame(count);
  };
  const logDraw = (gl, a, key) => {
    if (drawFrame !== frameSeq) {
      drawFrame = frameSeq;
      // each call changes the hint, so no layer drops it as a call that changes nothing
      for (let i = 0; i <= frameSeq % 4; i++)
        hint.call(gl, gl.GENERATE_MIPMAP_HINT, (hinted = hinted === gl.FASTEST ? gl.NICEST : gl.FASTEST));
      frames.push({ seq: frameSeq, t: frameT, draws: [] });
      if (frames.length > 8) frames.shift();
    }
    const m = object?.material;
    const index = a.length >= 4 && (a[2] === 5121 || a[2] === 5123 || a[2] === 5125) ? ` | index ${a[2]}+${a[3]}` : '';
    const name = `${object ? `${object.name || object.type}${object.parent?.name ? ' in ' + object.parent.name : ''} ${m?.type ?? ''}${m?.name ? ' ' + m.name : ''}` : '(no object)'} | ${key} | mode ${a[0]}${index} | pulls ${pullsOf()}`;
    let n = named.get(name);
    if (n === undefined) named.set(name, (n = names.push(name) - 1));
    frames[frames.length - 1].draws.push(n);
  };
  // What tells the material of a draw apart from others of its type, in a few words: its colour, roughness and metalness, how it
  // blends and is culled, and what it reads (vertex colours, a map), so a pipeline can be traced to the material that drew it.
  const lookOf = m => {
    if (!m) return '';
    const parts = [];
    if (m.color?.getHexString) parts.push('#' + m.color.getHexString());
    if (typeof m.roughness === 'number') parts.push('r' + +m.roughness.toFixed(2));
    if (typeof m.metalness === 'number') parts.push('m' + +m.metalness.toFixed(2));
    if (m.transparent) parts.push('t' + +(m.opacity ?? 1).toFixed(2));
    if (m.side) parts.push('side' + m.side);
    if (m.vertexColors) parts.push('vc');
    if (m.map) parts.push('map');
    return parts.join(' ');
  };
  const note = function (a) {
    const form = formOf(this);
    const layout = layoutOf(object);
    // the vertex layout as the driver is given it (the pulls), which a geometry's own attributes no longer tell once their arrays
    // are let go after upload
    const key = `${id(program)}|${form}|${blend ? blendFunc + ':' + blendEq : 'opaque'}|${mask}|${a[0]}|${pullsOf() || layout}`;
    if (logging) logDraw(this, a, key);
    if (seen.has(key)) return;
    seen.add(key);
    const m = object?.material;
    const entry = {
      at: performance.now(),
      program: id(program),
      programName: programName(program),
      target: form,
      blend: blend ? blendFunc : 'opaque',
      mask,
      layout,
      pulls: pullsOf(),
      what: object ? `${object.name || object.type} ${m?.type ?? ''}${m?.name ? ' ' + m.name : ''}` : '',
      look: lookOf(m),
    };
    fresh.push(entry);
    if (mark)
      performance.mark(
        `new-pipeline ${entry.what} p${entry.program} into ${form}, ${entry.blend}, mask ${mask}, mode ${a[0]} [${layout}] pulls ${entry.pulls}`,
      );
  };
  for (const name of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements']) wrap(name, note);
  const tick = () => {
    const r = window[debugName]?.renderer;
    if (r && !r.__pipelinesWatched) {
      r.__pipelinesWatched = true;
      const f = r.renderBufferDirect.bind(r);
      r.renderBufferDirect = (camera, scene, geometry, material, o, group) => {
        object = o;
        try {
          return f(camera, scene, geometry, material, o, group);
        } finally {
          object = null;
        }
      };
    }
    if (!r?.__pipelinesWatched) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  window.__pipelines = {
    fresh,
    since: ms => fresh.filter(e => e.at >= ms),
    logDraws(on) {
      if (on && !logging) requestAnimationFrame(count);
      logging = on;
      if (!on) frames.length = 0;
    },
    // the logged frames, each with its number, its time and its draws named, oldest first
    recent: () => frames.map(f => ({ seq: f.seq, t: f.t, draws: f.draws.map(n => names[n]) })),
  };
}

/**
 * Formats new-pipeline entries as report lines, grouped by object and target.
 *
 * @param {Array<{ what: string, programName: string, program: number, target: string, blend: string, mask: string, layout: string, look?: string }>} entries
 * @param {string} [indent='    ']
 * @returns {string[]}
 */
function formatPipelines(entries, indent = '    ') {
  return entries.map(
    e =>
      `${indent}${e.at != null ? `${Math.round(e.at)} ms ` : ''}${e.what || '(no object)'}: program ${e.program}${e.programName ? ' ' + e.programName : ''} into ${e.target}, ${e.blend}, mask ${e.mask} [${e.layout}]${e.pulls ? ` pulls ${e.pulls}` : ''}${e.look ? ` {${e.look}}` : ''}`,
  );
}

module.exports = { watchPipelines, formatPipelines };
