// Page-side GPU queries for a live flight. Only the diagnostic runner installs these hooks.
'use strict';

/**
 * Sample one draw interval per frame. The eye includes its nested shadows. Post starts when
 * the eye returns and ends with the composer. Whole spans the renderer's frame reset through
 * the same endpoint. An empty query measures the clock's floor on this driver.
 * @param {string} debugName Name of the world's inspection object on window.
 * @returns {object} A controller for finite capture windows, with asynchronous readback.
 */
function createFlightPassTimer(debugName) {
  const { renderer, camera, scene, mirror, post } = window[debugName];
  const gl = renderer.getContext();
  const timer = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  if (!timer || !gl.getQuery(timer.TIME_ELAPSED_EXT, timer.QUERY_COUNTER_BITS_EXT)) throw new Error('GPU elapsed queries unavailable');
  if (!post?.on || !post.composer) throw new Error('Pass timing requires the active post composer');
  const target = timer.TIME_ELAPSED_EXT;
  // Bypass other profiling wrappers so these queries cannot enter the world's whole-frame samples.
  const beginQuery = gl.beginQuery.bind(gl),
    read = gl.getQueryParameter.bind(gl);
  const pending = [];
  const parts = ['whole', 'eye with shadows', 'shadows', 'mirror', 'post', 'empty'];
  let rows,
    row,
    active,
    inEye = false;

  function collect() {
    if (!pending.length) return;
    const disjoint = gl.getParameter(timer.GPU_DISJOINT_EXT);
    while (pending.length) {
      const { query, owner } = pending[0];
      if (!disjoint && !read(query, gl.QUERY_RESULT_AVAILABLE)) break;
      if (disjoint) owner.issue = 'disjoint';
      else owner.ms = read(query, gl.QUERY_RESULT) / 1e6;
      gl.deleteQuery(query);
      pending.shift();
    }
  }
  function begin(part) {
    if (!row || row.part !== part || row.issue) return;
    if (active || pending.length >= 32 || gl.getQuery(target, gl.CURRENT_QUERY)) {
      row.issue = 'query busy';
      return;
    }
    active = gl.createQuery();
    if (!active) row.issue = 'query unavailable';
    else beginQuery(target, active);
  }
  function end(part) {
    if (!active || row.part !== part) return;
    gl.endQuery(target);
    pending.push({ query: active, owner: row });
    active = null;
  }
  const reset = renderer.info.reset,
    render = renderer.render,
    shadows = renderer.shadowMap.render;
  const compose = post.composer.render;
  renderer.info.reset = function (...args) {
    if (rows) {
      const n = rows.length,
        k = parts.length;
      if (n % k === 0) collect();
      // Shift the phase each round so a pass sees both halves of an every-other-frame redraw.
      row = { atMs: performance.now(), x: camera.position.x, part: parts[(n + Math.floor(n / k)) % k], ms: null };
      rows.push(row);
      begin('whole');
      begin('empty');
      end('empty');
    }
    return reset.apply(this, args);
  };
  renderer.render = function (world, lens) {
    const eye = world === scene && lens === camera,
      reflection = mirror && lens === mirror.cam;
    if (!row || (!eye && !reflection)) return render.call(this, world, lens);
    const outer = inEye,
      part = eye ? 'eye with shadows' : 'mirror';
    inEye = eye;
    begin(part);
    try {
      return render.call(this, world, lens);
    } finally {
      end(part);
      inEye = outer;
      if (eye) begin('post');
    }
  };
  renderer.shadowMap.render = function (...args) {
    if (!row || !inEye) return shadows.apply(this, args);
    begin('shadows');
    try {
      return shadows.apply(this, args);
    } finally {
      end('shadows');
    }
  };
  post.composer.render = function (...args) {
    try {
      return compose.apply(this, args);
    } finally {
      if (row) {
        end('post');
        end('whole');
        // Absence of a reflection render is a real zero. A missing timer result stays null.
        if (row.part === 'mirror' && !row.issue && !pending.some(item => item.owner === row)) row.ms = 0;
        row = null;
      }
    }
  };
  return {
    begin() {
      rows = [];
      return rows;
    },
    end() {
      rows = null;
    },
    async finish() {
      const deadline = performance.now() + 2000;
      try {
        while (pending.length && performance.now() < deadline) {
          await new Promise(resolve => setTimeout(resolve, 10));
          collect();
        }
      } finally {
        for (const { query, owner } of pending) {
          owner.issue = 'readback timeout';
          gl.deleteQuery(query);
        }
        pending.length = 0;
        renderer.info.reset = reset;
        renderer.render = render;
        renderer.shadowMap.render = shadows;
        post.composer.render = compose;
      }
    },
  };
}

module.exports = { createFlightPassTimer };
