/**
 * Asks the graphics card whether a mesh can be seen at all or stands behind something, so that costly work for hidden things can be
 * left out.
 *
 * ```js
 * const { isSeen } = createVisibilityQueries({ renderer, camera, frame: () => frame });
 * ```
 *
 * @level part
 * @need costly work left out for what stands behind a wall
 * @module
 */

/**
 * Test mesh visibility using asynchronous WebGL 2 occlusion queries from the
 * supplied camera. A stale or unavailable answer is treated as visible.
 * watchSeen takes ownership of the mesh's before/after render callbacks.
 *
 * @param {object} options
 * @param {import('three').WebGLRenderer} options.renderer The renderer that draws the meshes.
 * @param {import('three').Camera} options.camera Only what is drawn for this camera is asked about, not shadows or mirrors.
 * @param {() => number} options.frame Gives the number of the frame being drawn.
 * @param {number} [options.freshFrames=4] An answer older than this many frames is not trusted.
 * @param {number} [options.patienceMs=500] An answer that has not come by then is asked for again, milliseconds.
 * @param {() => number} [options.now] The clock, milliseconds.
 */
export function createVisibilityQueries({ renderer, camera, frame, freshFrames = 4, patienceMs = 500, now = () => performance.now() }) {
  function watchSeen(mesh) {
    const gl = renderer.getContext(),
      watch = { query: null, asking: false, waiting: false, seen: true, asked: -Infinity, askedAt: 0 };
    mesh.onBeforeRender = (_renderer, _scene, viewer) => {
      if (viewer !== camera || watch.waiting) return;
      watch.query ??= gl.createQuery();
      gl.beginQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE, watch.query);
      watch.asking = true;
    };
    mesh.onAfterRender = () => {
      if (!watch.asking) return;
      gl.endQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE);
      watch.asking = false;
      watch.waiting = true;
      watch.asked = frame();
      watch.askedAt = now();
    };
    return watch;
  }
  function hidden(watch) {
    const gl = renderer.getContext();
    if (watch.waiting && gl.getQueryParameter(watch.query, gl.QUERY_RESULT_AVAILABLE)) {
      watch.seen = gl.getQueryParameter(watch.query, gl.QUERY_RESULT) > 0;
      watch.waiting = false;
    }
    if (watch.seen) return false;
    return watch.waiting ? now() - watch.askedAt < patienceMs : frame() - watch.asked <= freshFrames;
  }
  return { hidden, watchSeen };
}
