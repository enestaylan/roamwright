// Installed before page scripts. Only diagnostic visits pay for the synchronous attachment queries.
'use strict';

/**
 * Record the program, framebuffer output formats, active colour blend and write masks of WebGL2 draws.
 * Read the census with window.pipelineOutputs(renderer.getContext()). Each row gives the calls grouped by
 * application frame, including the work before entry. An optional array of [label, WebGLFramebuffer] pairs
 * identifies known targets in the result. These are observable WebGL states. The native
 * driver can also specialize a pipeline for the vertex descriptor and can issue private draws.
 * @param {object} options Page globals for assigning draws to the application's frames.
 * @param {string} [options.debugName='APP'] The page's debug object with state.frame and loadTimes.ready.
 */
function installPipelineOutputs({ debugName = 'APP' } = {}) {
  const contexts = new WeakMap();
  window.pipelineOutputs = (gl, namedTargets) => contexts.get(gl)?.snapshot(namedTargets);
  window.pipelineOutputs.complete = gl => contexts.get(gl)?.complete() ?? false;
  const getContext = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (name, ...args) {
    const gl = getContext.call(this, name, ...args);
    if (name === 'webgl2' && gl && !contexts.has(gl)) observe(gl);
    return gl;
  };

  function observe(gl) {
    const programs = new WeakMap();
    const links = [];
    const ids = new WeakMap([[gl, 0]]);
    let nextFramebuffer = 1;
    const activeLocations = new WeakMap();
    const layouts = new WeakMap();
    let vertexArray = null;
    let firstPlayFrame;
    let complete = false;
    const phase = () => (window[debugName]?.loadTimes?.ready ? 'play' : 'load');
    let targets = new WeakMap();
    let readTarget = null;
    const rows = new Map();
    const extensions = new WeakSet();
    const indexedState = new Set();
    let target = null;
    let program = null;
    let enabled = false;
    let alphaToCoverage = false;
    let factors = [gl.ONE, gl.ZERO, gl.ONE, gl.ZERO];
    let equations = [gl.FUNC_ADD, gl.FUNC_ADD];
    let mask = 15;
    let formats;
    const attach = gl.DRAW_FRAMEBUFFER;
    const restore = [];
    const wrap = (owner, name, after) => {
      const original = owner[name];
      const own = Object.hasOwn(owner, name);
      const wrapped = function (...args) {
        const value = original.apply(this, args);
        after(args, value);
        return value;
      };
      owner[name] = wrapped;
      restore.push(() => {
        if (owner[name] !== wrapped) return;
        if (own) owner[name] = original;
        else delete owner[name];
      });
    };
    function linked(p) {
      const id = links.length + 1;
      programs.set(p, id);
      links.push({ id, linkedDuring: phase() });
      activeLocations.delete(p);
      return id;
    }
    wrap(gl, 'linkProgram', ([p]) => linked(p));
    wrap(gl, 'useProgram', ([p]) => (program = p));
    wrap(gl, 'bindFramebuffer', ([binding, fb]) => {
      if (binding !== gl.DRAW_FRAMEBUFFER) readTarget = fb;
      if (binding === gl.READ_FRAMEBUFFER) return;
      target = fb;
      if (fb && !ids.has(fb)) ids.set(fb, nextFramebuffer++);
      formats = targets.get(target ?? gl);
    });
    for (const name of ['framebufferTexture2D', 'framebufferTextureLayer', 'framebufferRenderbuffer']) {
      wrap(gl, name, ([binding]) => {
        const changed = binding === gl.READ_FRAMEBUFFER ? readTarget : target;
        targets.delete(changed ?? gl);
        if (changed === target) formats = undefined;
      });
    }
    // Storage can be replaced without detaching a texture or renderbuffer from its framebuffer.
    const forgetFormats = () => {
      targets = new WeakMap();
      formats = undefined;
    };
    for (const name of [
      'texImage2D',
      'texImage3D',
      'texStorage2D',
      'texStorage3D',
      'renderbufferStorage',
      'renderbufferStorageMultisample',
    ]) {
      wrap(gl, name, forgetFormats);
    }
    wrap(gl, 'bindVertexArray', ([vao]) => (vertexArray = vao));
    for (const name of [
      'enableVertexAttribArray',
      'disableVertexAttribArray',
      'vertexAttribPointer',
      'vertexAttribIPointer',
      'vertexAttribDivisor',
    ]) {
      wrap(gl, name, () => layouts.delete(vertexArray ?? gl));
    }
    function vertexLayout(id) {
      let variants = layouts.get(vertexArray ?? gl);
      if (!variants) layouts.set(vertexArray ?? gl, (variants = new Map()));
      if (variants.has(id)) return variants.get(id);
      let locations = activeLocations.get(program);
      if (!locations) {
        locations = [];
        const columns = new Map([
          [gl.FLOAT_MAT2, 2],
          [gl.FLOAT_MAT2x3, 2],
          [gl.FLOAT_MAT2x4, 2],
          [gl.FLOAT_MAT3, 3],
          [gl.FLOAT_MAT3x2, 3],
          [gl.FLOAT_MAT3x4, 3],
          [gl.FLOAT_MAT4, 4],
          [gl.FLOAT_MAT4x2, 4],
          [gl.FLOAT_MAT4x3, 4],
        ]);
        const count = gl.getProgramParameter(program, gl.ACTIVE_ATTRIBUTES);
        for (let i = 0; i < count; i++) {
          const attribute = gl.getActiveAttrib(program, i);
          const start = gl.getAttribLocation(program, attribute.name);
          if (start < 0) continue;
          const slots = attribute.size * (columns.get(attribute.type) ?? 1);
          for (let j = 0; j < slots; j++) locations.push(start + j);
        }
        activeLocations.set(program, locations);
      }
      const signature = locations
        .map(i => {
          if (!gl.getVertexAttrib(i, gl.VERTEX_ATTRIB_ARRAY_ENABLED)) return i + '=constant';
          const fields = ['SIZE', 'TYPE', 'NORMALIZED', 'INTEGER', 'STRIDE', 'DIVISOR'].map(
            field => +gl.getVertexAttrib(i, gl['VERTEX_ATTRIB_ARRAY_' + field]),
          );
          fields.push(gl.getVertexAttribOffset(i, gl.VERTEX_ATTRIB_ARRAY_POINTER));
          return i + '=' + fields.join('/');
        })
        .join(',');
      variants.set(id, signature);
      return signature;
    }
    // drawBuffers is framebuffer state. A depth-only pass can legally leave a colour attachment bound.
    wrap(gl, 'drawBuffers', () => {
      targets.delete(target ?? gl);
      formats = undefined;
    });
    wrap(gl, 'enable', ([flag]) => {
      if (flag === gl.BLEND) enabled = true;
      if (flag === gl.SAMPLE_ALPHA_TO_COVERAGE) alphaToCoverage = true;
    });
    wrap(gl, 'disable', ([flag]) => {
      if (flag === gl.BLEND) enabled = false;
      if (flag === gl.SAMPLE_ALPHA_TO_COVERAGE) alphaToCoverage = false;
    });
    wrap(gl, 'blendFunc', ([s, d]) => (factors = [s, d, s, d]));
    wrap(gl, 'blendFuncSeparate', a => (factors = a));
    wrap(gl, 'blendEquation', ([eq]) => (equations = [eq, eq]));
    wrap(gl, 'blendEquationSeparate', a => (equations = a));
    wrap(gl, 'colorMask', ([r, g, b, a]) => (mask = +r + 2 * g + 4 * b + 8 * a));
    const nColors = gl.getParameter(gl.MAX_DRAW_BUFFERS);
    const value = (at, property) => gl.getFramebufferAttachmentParameter(attach, at, gl['FRAMEBUFFER_ATTACHMENT_' + property]);
    function readFormats() {
      const samples = Math.max(1, gl.getParameter(gl.SAMPLES));
      const colors = [];
      const count = target ? nColors : 1;
      for (let i = 0; i < count; i++) {
        const at = target ? gl.COLOR_ATTACHMENT0 + i : gl.BACK;
        if (!value(at, 'OBJECT_TYPE')) continue;
        const bits = ['RED_SIZE', 'GREEN_SIZE', 'BLUE_SIZE', 'ALPHA_SIZE'].map(c => value(at, c));
        colors.push(
          'c' +
            i +
            '=' +
            bits.join('/') +
            ':' +
            value(at, 'COMPONENT_TYPE') +
            ':' +
            value(at, 'COLOR_ENCODING') +
            (gl.getParameter(gl.DRAW_BUFFER0 + i) === gl.NONE ? ':off' : ''),
        );
      }
      for (const name of ['DEPTH', 'STENCIL']) {
        const at = target ? gl[name + '_ATTACHMENT'] : gl[name];
        if (value(at, 'OBJECT_TYPE')) colors.push(name + '=' + value(at, name + '_SIZE') + ':' + value(at, 'COMPONENT_TYPE'));
      }
      return colors.join(' ') + ' x' + samples;
    }
    function draw([mode]) {
      if (!program) return;
      const stage = phase();
      const frame = window[debugName]?.state?.frame ?? -1;
      if (stage === 'play') {
        firstPlayFrame ??= frame;
        if (frame !== firstPlayFrame) {
          complete = true;
          for (const undo of restore) undo();
          restore.length = 0;
          return;
        }
      }
      if (formats === undefined) {
        formats = readFormats();
        targets.set(target ?? gl, formats);
      }
      const pid = programs.get(program);
      if (!pid) return;
      const blend = enabled ? [...factors, ...equations].join('/') : 'off';
      const coverage = alphaToCoverage && !formats.endsWith(' x1');
      const layout = vertexLayout(pid);
      const fid = ids.get(target ?? gl);
      const key = [pid, fid, formats, blend, mask, coverage, layout, mode, stage, frame].join('|');
      const known = rows.get(key);
      if (known) known.calls++;
      else rows.set(key, { program: pid, target: fid, formats, blend, mask, coverage, layout, mode, phase: stage, frame, calls: 1 });
    }
    for (const name of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements']) {
      wrap(gl, name, draw);
    }
    wrap(gl, 'getExtension', ([name], ext) => {
      if (!ext || extensions.has(ext)) return;
      if (name.toLowerCase() === 'oes_draw_buffers_indexed') {
        extensions.add(ext);
        for (const method of [
          'enableiOES',
          'disableiOES',
          'blendEquationiOES',
          'blendEquationSeparateiOES',
          'blendFunciOES',
          'blendFuncSeparateiOES',
          'colorMaskiOES',
        ]) {
          wrap(ext, method, () => indexedState.add(method));
        }
        return;
      }
      if (name.toLowerCase() !== 'webgl_multi_draw') return;
      extensions.add(ext);
      for (const method of [
        'multiDrawArraysWEBGL',
        'multiDrawElementsWEBGL',
        'multiDrawArraysInstancedWEBGL',
        'multiDrawElementsInstancedWEBGL',
      ]) {
        wrap(ext, method, draw);
      }
    });
    function snapshot(namedTargets = []) {
      const names = new Map((window[debugName]?.renderer?.info?.programs ?? []).map(p => [programs.get(p.program), p]));
      return {
        indexedState: [...indexedState],
        targets: namedTargets
          .filter(([, framebuffer]) => ids.has(framebuffer ?? gl))
          .map(([name, framebuffer]) => ({ name, id: ids.get(framebuffer ?? gl) })),
        programs: links.map(({ id, linkedDuring }) => {
          const variant = names.get(id);
          return {
            id,
            linkedDuring,
            linked: variant && gl.getProgramParameter(variant.program, gl.LINK_STATUS),
            name: variant?.name,
            type: variant?.type,
            key: variant?.cacheKey,
          };
        }),
        rows: Array.from(rows.values(), row => ({ ...row })),
      };
    }
    contexts.set(gl, { snapshot, complete: () => complete });
  }
}

/**
 * Count the distinct framebuffer objects, output configurations and attribute layouts used by the same
 * linked program. Holding the program identity in every key prevents unrelated passes from being paired.
 * @param {Array<object>} rows Draws from installPipelineOutputs for the time interval under examination.
 * @returns {object} Counts of submitted draw calls and observed combinations.
 */
function countPipelineOutputs(rows) {
  const count = fields => new Set(rows.map(row => JSON.stringify(fields.map(field => row[field])))).size;
  const output = ['program', 'formats', 'blend', 'mask', 'coverage'];
  return {
    calls: rows.reduce((total, row) => total + row.calls, 0),
    programs: count(['program']),
    framebufferPairs: count(['program', 'target']),
    formatPairs: count(['program', 'formats']),
    outputStates: count(output),
    layouts: count([...output, 'layout', 'mode']),
  };
}

module.exports = { installPipelineOutputs, countPipelineOutputs };
