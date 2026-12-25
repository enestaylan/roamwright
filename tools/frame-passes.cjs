'use strict';

/**
 * Lists every draw call of one frame, pass by pass, with the object and material it came from: to find what a frame spends its
 * calls on.
 * @module
 */

/**
 * Create a page-side sampler for a world's benchmark. Each sample reports the final frame
 * of bench(1), including work submitted by an object's after-render hook.
 * @param {string} debugName Window property exposing the renderer, camera and bench function.
 */
function createPassCapture(debugName) {
  const game = window[debugName],
    { renderer, camera } = game;
  function maker(object, material, geometry) {
    let named = object;
    while (named && !named.name) named = named.parent;
    let key = '';
    try {
      key = String(material.customProgramCacheKey?.() ?? '').slice(0, 44);
    } catch {}
    if (material.isShaderMaterial)
      key = Object.keys(material.uniforms ?? {})
        .slice(0, 7)
        .join(',');
    else if (key.startsWith('onBeforeCompile')) key = geometry.type + ' ' + (material.color?.getHexString() ?? '');
    const kind = object.isPieceBatch
      ? 'pieces'
      : object.isBatchedMesh
        ? 'batched'
        : object.isInstancedMesh
          ? 'instanced'
          : object.isSkinnedMesh
            ? 'skinned'
            : object.type;
    // An instanced mesh is told from its fellows by its shape: the geometry's own name, or how many triangles a copy has.
    const corners = geometry.index?.count ?? geometry.attributes?.position?.count,
      shape = object.isInstancedMesh ? geometry.name || (corners ? `${Math.round(corners / 3)} triangles a copy` : '') : '';
    return [named?.name, kind, shape, material.name, material.type, key].filter(Boolean).join(' | ');
  }
  return async function capture() {
    const passFrames = [],
      { info, shadowMap } = renderer,
      counts = info.render;
    const render = renderer.render,
      shadows = shadowMap.render,
      direct = renderer.renderBufferDirect,
      reset = info.reset;
    let passes = [],
      drawers = {},
      pass = null,
      row = null,
      startCalls = 0,
      startTriangles = 0;
    // Which shadow map a draw goes into: a far cascade marks its lens (createFarShadow).
    const drawnInto = lens => (pass === 'shadow maps' && lens?.userData?.farShadow ? 'far shadow map' : pass);
    // A batched mesh can issue its remaining draws after renderBufferDirect returns. Charge
    // them to that mesh up to the next submission or pass boundary.
    function finishDraw() {
      if (!row) return;
      row[0] += counts.calls - startCalls;
      row[1] += counts.triangles - startTriangles;
      row = null;
    }
    renderer.renderBufferDirect = function (lens, scene, geometry, material, object, group) {
      finishDraw();
      if (pass && !passFrames.length) {
        const name = maker(object, material, geometry);
        row = (drawers[drawnInto(lens)] ??= {})[name] ??= [0, 0];
        startCalls = counts.calls;
        startTriangles = counts.triangles;
      }
      return direct.call(this, lens, scene, geometry, material, object, group);
    };
    shadowMap.render = function (...args) {
      finishDraw();
      const outer = pass,
        tris = counts.triangles,
        calls = counts.calls;
      pass = 'shadow maps';
      try {
        return shadows.apply(this, args);
      } finally {
        finishDraw();
        pass = outer;
        if (counts.calls > calls) passes.push({ into: 'shadow maps', tris: counts.triangles - tris, calls: counts.calls - calls });
      }
    };
    renderer.render = function (scene, lens) {
      finishDraw();
      const target = renderer.getRenderTarget(),
        into = target ? target.width + 'x' + target.height : 'screen';
      const through = lens.isOrthographicCamera ? 'flat' : lens === camera ? 'eye' : 'other';
      const outer = pass,
        firstChild = passes.length,
        tris = counts.triangles,
        calls = counts.calls;
      pass = into + ', ' + through + ' lens';
      try {
        return render.call(this, scene, lens);
      } finally {
        finishDraw();
        pass = outer;
        let ownTris = counts.triangles - tris,
          ownCalls = counts.calls - calls;
        for (let i = firstChild; i < passes.length; i++) {
          ownTris -= passes[i].tris;
          ownCalls -= passes[i].calls;
        }
        passes.push({ into, lens: through, tris: ownTris, calls: ownCalls });
      }
    };
    // bench can draw an untimed warm-up before its measured frame. The world's per-frame
    // counter reset is the boundary for both the pass list and the first frame's makers.
    info.reset = function (...args) {
      if (!pass) {
        passes = [];
        if (!passFrames.length) drawers = {};
      }
      return reset.apply(this, args);
    };
    try {
      for (let i = 0; i < 4; i++) {
        passes = [];
        await game.bench(1);
        passFrames.push(passes);
      }
      return { passFrames, drawers };
    } finally {
      info.reset = reset;
      renderer.render = render;
      shadowMap.render = shadows;
      renderer.renderBufferDirect = direct;
    }
  };
}

module.exports = { createPassCapture };
