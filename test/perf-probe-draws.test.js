import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createDrawWorkMeter } from '../rendering/measure/perf-probe-draws.js';

function fixture() {
  let currentProgram = null,
    frame = 0;
  const gl = {
    TRIANGLES: 0x0004,
    useProgram(program) {
      currentProgram = program;
    },
    uniform1f() {},
    uniformMatrix4fv() {},
    drawElements() {},
  };
  const renderer = {
    getContext: () => gl,
    getRenderTarget: () => null,
    extensions: { has: () => false },
    state: {
      useProgram(program) {
        if (currentProgram === program) return false;
        gl.useProgram(program);
        return true;
      },
    },
    render(scene, camera, objects) {
      for (const object of objects) {
        this.renderBufferDirect(camera, scene, object.geometry, object.material, object, null);
        if (object.after) object.after();
      }
    },
    renderBufferDirect(camera, scene, geometry, material) {
      const refreshed = this.state.useProgram(material.program);
      if (refreshed) gl.uniform1f(1);
      gl.uniformMatrix4fv(2);
      if (geometry.count) gl.drawElements(gl.TRIANGLES, geometry.count, 0, 0);
    },
  };
  const camera = {},
    geometry = count => ({ count, drawRange: { start: 0, count } }),
    near = { geometry: geometry(3), material: { program: 'near' } },
    empty = { geometry: geometry(0), material: { program: 'near' } },
    other = { geometry: geometry(3), material: { program: 'other' } };
  return {
    renderer,
    gl,
    camera,
    near,
    empty,
    other,
    getFrame: () => frame,
    advance: () => frame++,
    resetProgram: () => (currentProgram = null),
  };
}

test('the meter counts setProgram work even when no geometry draw follows, and restores every method', () => {
  const { renderer, gl, camera, empty, getFrame, advance } = fixture(),
    original = {
      render: renderer.render,
      direct: renderer.renderBufferDirect,
      useProgram: renderer.state.useProgram,
      glUseProgram: gl.useProgram,
      uniform: gl.uniform1f,
      matrix: gl.uniformMatrix4fv,
      draw: gl.drawElements,
    },
    meter = createDrawWorkMeter({ renderer, meshes: [empty], getFrame });
  meter.reset();
  renderer.render({}, camera, [empty]);
  advance();
  const row = meter.read().original;
  assert.equal(row.frames, 1);
  assert.equal(row.submissions, 1);
  assert.equal(row.programs, 1);
  assert.equal(row.uniforms, 2);
  assert.equal(row.draws, 0);
  assert.equal(row.triangles, 0);
  meter.restore();
  assert.equal(renderer.render, original.render);
  assert.equal(renderer.renderBufferDirect, original.direct);
  assert.equal(renderer.state.useProgram, original.useProgram);
  assert.equal(gl.useProgram, original.glUseProgram);
  assert.equal(gl.uniform1f, original.uniform);
  assert.equal(gl.uniformMatrix4fv, original.matrix);
  assert.equal(gl.drawElements, original.draw);
});

test('only repeated near-mesh program refreshes in the same camera pass are suppressed', () => {
  const { renderer, camera, near, other, getFrame, advance, resetProgram } = fixture(),
    meter = createDrawWorkMeter({ renderer, meshes: [near], getFrame });
  meter.reset();
  renderer.render({}, camera, [near, other, near]);
  advance();
  let row = meter.read().original;
  assert.equal(row.submissions, 2);
  assert.equal(row.programs, 2);
  assert.equal(row.uniforms, 4);
  assert.equal(row.draws, 2);
  assert.equal(row.triangles, 2);
  assert.equal(row.suppressed, 0);

  resetProgram();
  meter.reset();
  meter.setProgramCaching(true);
  renderer.render({}, camera, [near, other, near]);
  advance();
  row = meter.read().original;
  assert.equal(row.programs, 2, 'the real program binds still happen');
  assert.equal(row.suppressed, 1);
  assert.equal(row.uniforms, 3, 'the repeated light upload is skipped; both model matrices remain');
  assert.equal(row.draws, 2);
  meter.restore();
});

test('multi-draw in onAfterRender and the submitted ranges belong to the same near-mesh census', () => {
  const { renderer, gl, camera, near, getFrame, advance } = fixture(),
    multi = {
      calls: 0,
      multiDrawElementsWEBGL(mode, counts, countsOffset, type, starts, startsOffset, drawCount) {
        this.calls += drawCount;
      },
      multiDrawElementsInstancedWEBGL() {},
    };
  renderer.extensions = { has: () => true, get: () => multi };
  near.isPieceBatch = true;
  near.geometry.index = {};
  near.rest = 2;
  near.starts = new Int32Array([12, 24]);
  near.counts = new Int32Array([3, 6]);
  near.after = () => {
    multi.multiDrawElementsWEBGL(gl.TRIANGLES, near.counts, 0, gl.UNSIGNED_INT, near.starts, 0, 2);
    multi.multiDrawElementsInstancedWEBGL(gl.TRIANGLES, near.counts, 0, gl.UNSIGNED_INT, near.starts, 0, [10, 20], 0, 2);
  };
  const originalMulti = multi.multiDrawElementsWEBGL,
    meter = createDrawWorkMeter({ renderer, meshes: [near], getFrame });
  meter.capture(camera);
  renderer.render({}, camera, [near]);
  advance();
  const snapshots = meter.stopCapture(),
    row = meter.read().original;
  assert.deepEqual(
    snapshots.get(near).map(range => [...range]),
    [
      [0, 3],
      [3, 3],
      [6, 6],
    ],
  );
  assert.equal(row.submissions, 1);
  assert.equal(row.draws, 3);
  assert.equal(row.triangles, 4 + 10 + 40, 'each run by its own instances');
  assert.equal(multi.calls, 2);
  meter.restore();
  assert.equal(multi.multiDrawElementsWEBGL, originalMulti);
});
