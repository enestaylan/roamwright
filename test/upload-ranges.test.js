import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { WebGLAttributes } from 'three/src/renderers/webgl/WebGLAttributes.js';
import { createPreShow } from '../rendering/loading/pre-show.js';
import { createUploadRanges, uploadSources } from '../rendering/gpu/upload-ranges.js';
import { createHandOver } from '../runtime/workers/hand-over.js';
import { mockRenderer } from './mock-renderer.js';

// A WebGL2 context that keeps each buffer's bytes, the bindings and every bufferData/bufferSubData call.
function recordingGL() {
  const calls = [];
  const bound = new Map();
  let vertexArray = { element: null };
  const gl = {
    ARRAY_BUFFER: 0x8892,
    ELEMENT_ARRAY_BUFFER: 0x8893,
    COPY_WRITE_BUFFER: 0x8f37,
    ARRAY_BUFFER_BINDING: 0x8894,
    ELEMENT_ARRAY_BUFFER_BINDING: 0x8895,
    COPY_WRITE_BUFFER_BINDING: 0x8f37 + 0x10000,
    STATIC_DRAW: 0x88e4,
    FLOAT: 0x1406,
    UNSIGNED_SHORT: 0x1403,
    UNSIGNED_INT: 0x1405,
    calls,
    createBuffer: () => ({ bytes: null }),
    bindBuffer(target, buffer) {
      if (target === gl.ELEMENT_ARRAY_BUFFER) vertexArray.element = buffer;
      else bound.set(target, buffer);
    },
    getParameter(name) {
      if (name === gl.ELEMENT_ARRAY_BUFFER_BINDING) return vertexArray.element;
      if (name === gl.ARRAY_BUFFER_BINDING) return bound.get(gl.ARRAY_BUFFER) ?? null;
      if (name === gl.COPY_WRITE_BUFFER_BINDING) return bound.get(gl.COPY_WRITE_BUFFER) ?? null;
      return null;
    },
    bufferData(target, data, usage) {
      const buffer = target === gl.ELEMENT_ARRAY_BUFFER ? vertexArray.element : bound.get(target);
      const size = typeof data === 'number' ? data : data.byteLength;
      buffer.bytes = new Uint8Array(size);
      if (typeof data !== 'number') buffer.bytes.set(new Uint8Array(data.buffer, data.byteOffset, data.byteLength));
      calls.push({ op: 'data', target, bytes: typeof data === 'number' ? 0 : size, usage });
    },
    bufferSubData(target, offset, data, srcOffset = 0, length = 0) {
      const buffer = target === gl.ELEMENT_ARRAY_BUFFER ? vertexArray.element : bound.get(target);
      const size = data.BYTES_PER_ELEMENT;
      const count = length || data.length - srcOffset;
      buffer.bytes.set(new Uint8Array(data.buffer, data.byteOffset + srcOffset * size, count * size), offset);
      calls.push({ op: 'sub', target, bytes: count * size });
    },
    useVertexArray(next) {
      vertexArray = next;
    },
  };
  return gl;
}

function bigGeometry(vertices) {
  const geometry = new THREE.BufferGeometry();
  const position = new Float32Array(vertices * 3).map((_, i) => i * 0.5);
  const colour = new Uint8Array(vertices * 4).map((_, i) => i & 255);
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colour, 4, true));
  geometry.setIndex(
    new THREE.BufferAttribute(
      new Uint32Array(vertices).map((_, i) => vertices - 1 - i),
      1,
    ),
  );
  return geometry;
}

// What Three.js does for a geometry at its first draw (WebGLGeometries.update, then WebGLBindingStates.setup).
function drawWith(attributes, geometry) {
  return () => {
    for (const name in geometry.attributes) attributes.update(geometry.attributes[name], 0x8892);
    if (geometry.index) attributes.update(geometry.index, 0x8893);
  };
}

const sameBytes = (buffer, array) => assert.deepEqual(buffer.bytes, new Uint8Array(array.buffer, array.byteOffset, array.byteLength));

test('a geometry goes up by ranges within each step, every byte once, into the buffers Three.js made', () => {
  const gl = recordingGL();
  const attributes = new WebGLAttributes(gl);
  const geometry = bigGeometry(5000);
  const arrays = uploadSources(geometry).map(s => s.array);
  const total = arrays.reduce((sum, a) => sum + a.byteLength, 0);
  const { available, begin } = createUploadRanges(gl);
  assert.equal(available, true);

  const task = begin(geometry, drawWith(attributes, geometry));
  assert.equal(
    gl.calls.every(c => c.op === 'data' && c.bytes === 0),
    true,
    'the draw allocated every buffer at its size only',
  );
  assert.equal(gl.calls.length, 3);
  gl.calls.length = 0;

  let steps = 0;
  let written = 0;
  while (!task.done()) {
    const wrote = task.step(16000);
    assert.ok(wrote > 0 && wrote <= 16000, `a step wrote ${wrote} bytes`);
    written += wrote;
    steps++;
  }
  assert.equal(written, total);
  assert.ok(steps >= Math.ceil(total / 16000));
  assert.equal(task.step(16000), 0);
  assert.ok(gl.calls.every(c => c.op === 'sub' && c.target === gl.COPY_WRITE_BUFFER));
  sameBytes(attributes.get(geometry.attributes.position).buffer, arrays[0]);
  sameBytes(attributes.get(geometry.attributes.color).buffer, arrays[1]);
  sameBytes(attributes.get(geometry.index).buffer, arrays[2]);
  assert.equal(gl.getParameter(gl.COPY_WRITE_BUFFER_BINDING), null, 'the copy binding is put back');
});

test('an attribute frees its array only once its last range is on the card, and keeps its own callback after', () => {
  const gl = recordingGL();
  const attributes = new WebGLAttributes(gl);
  const geometry = bigGeometry(3000);
  const freed = [];
  const release = function () {
    freed.push(this);
  };
  geometry.attributes.position.onUpload(release);
  const task = createUploadRanges(gl).begin(geometry, drawWith(attributes, geometry));
  assert.deepEqual(freed, [], 'nothing is freed by the sized allocation');
  while (!task.done()) task.step(4000);
  assert.deepEqual(freed, [geometry.attributes.position]);
  assert.equal(geometry.attributes.position.onUploadCallback, release);
  assert.equal(Object.hasOwn(geometry.attributes.color, 'onUploadCallback'), false, 'the prototype no-op is shadowed no longer');
});

test('the index is written through the copy target, leaving the vertex array bound by the draw as it was', () => {
  const gl = recordingGL();
  const attributes = new WebGLAttributes(gl);
  const geometry = bigGeometry(2000);
  const drawn = { element: null };
  gl.useVertexArray(drawn);
  const task = createUploadRanges(gl).begin(geometry, drawWith(attributes, geometry));
  const index = attributes.get(geometry.index).buffer;
  assert.equal(drawn.element, index);
  gl.useVertexArray({ element: 'another' });
  while (!task.done()) task.step(3000);
  assert.equal(drawn.element, index);
  sameBytes(index, geometry.index.array);
});

test('a geometry already on the card, or a draw that throws, leaves the callbacks as they were', () => {
  const gl = recordingGL();
  const attributes = new WebGLAttributes(gl);
  const geometry = bigGeometry(100);
  drawWith(attributes, geometry)();
  const release = () => {};
  geometry.attributes.position.onUpload(release);
  const ranges = createUploadRanges(gl);
  const task = ranges.begin(geometry, drawWith(attributes, geometry));
  assert.equal(task.done(), true);
  assert.equal(geometry.attributes.position.onUploadCallback, release);

  const fresh = bigGeometry(100);
  fresh.attributes.position.onUpload(release);
  assert.throws(() =>
    ranges.begin(fresh, () => {
      throw new Error('lost context');
    }),
  );
  assert.equal(fresh.attributes.position.onUploadCallback, release);
  assert.equal(gl.bufferData.name, 'bufferData', "the context's own bufferData is back");
});

test('an interleaved buffer is one source, and a step of Infinity writes everything left', () => {
  const gl = recordingGL();
  const attributes = new WebGLAttributes(gl);
  const geometry = new THREE.BufferGeometry();
  const shared = new THREE.InterleavedBuffer(
    new Float32Array(6000).map((_, i) => i),
    6,
  );
  geometry.setAttribute('position', new THREE.InterleavedBufferAttribute(shared, 3, 0));
  geometry.setAttribute('normal', new THREE.InterleavedBufferAttribute(shared, 3, 3));
  assert.equal(uploadSources(geometry).length, 1);
  const task = createUploadRanges(gl).begin(geometry, drawWith(attributes, geometry));
  task.step(1000);
  assert.equal(task.done(), false);
  assert.equal(task.step(Infinity), 24000 - 1000);
  assert.equal(task.done(), true);
  sameBytes(attributes.get(shared).buffer, shared.array);
});

test('without a WebGL2 context the draw uploads whole', () => {
  let drew = 0;
  const task = createUploadRanges(null).begin(bigGeometry(10), () => drew++);
  assert.equal(drew, 1);
  assert.equal(task.done(), true);
});

test("prepare puts a mesh over a frame's share on the card by ranges, no frame over the share", async () => {
  const gl = recordingGL();
  Object.assign(gl, { fenceSync: () => ({}), getSyncParameter: () => 1, SIGNALED: 1, deleteSync() {}, flush() {} });
  const attributes = new WebGLAttributes(gl);
  const base = mockRenderer();
  const renderer = {
    ...base,
    getContext: () => gl,
    compileAsync: async () => {},
    // Three.js puts what it draws on the card first, the whole geometry whatever its draw range.
    render(scene, camera) {
      base.render.call(renderer, scene, camera);
      scene.traverseVisible(o => o.isMesh && drawWith(attributes, o.geometry)());
    },
  };
  const frames = [];
  let handOver;
  const painted = async () => {
    frames.push(gl.calls.reduce((sum, c) => sum + c.bytes, 0));
    gl.calls.length = 0;
    handOver.frameDrawn();
  };
  handOver = createHandOver({ painted, frameShare: () => 4000 });
  const preShow = createPreShow({ renderer, scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(), handOver, painted });
  const geometry = bigGeometry(5000);
  const small = bigGeometry(100);
  const arrays = uploadSources(geometry).map(s => s.array);
  let freed = 0;
  geometry.attributes.position.onUpload(() => freed++);
  const group = new THREE.Group();
  group.add(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial()), new THREE.Mesh(small, new THREE.MeshBasicMaterial()));

  const summary = await preShow.prepare(group);
  frames.push(gl.calls.reduce((sum, c) => sum + c.bytes, 0));
  const total = arrays.reduce((sum, a) => sum + a.byteLength, 0);
  assert.equal(summary.geometries, 2);
  assert.ok(Math.max(...frames) <= 4000, `the most sent in a frame: ${Math.max(...frames)} bytes`);
  assert.ok(frames.length >= total / 4000, `${frames.length} frames for ${total} bytes`);
  assert.equal(freed, 1);
  sameBytes(attributes.get(geometry.attributes.position).buffer, arrays[0]);
  sameBytes(attributes.get(geometry.index).buffer, arrays[2]);
  sameBytes(attributes.get(small.attributes.position).buffer, small.attributes.position.array);
});

test('prepare sends a mesh the scene already shows whole: by ranges it would vanish until the last one', async () => {
  const gl = recordingGL();
  Object.assign(gl, { fenceSync: () => ({}), getSyncParameter: () => 1, SIGNALED: 1, deleteSync() {}, flush() {} });
  const attributes = new WebGLAttributes(gl);
  const base = mockRenderer();
  const renderer = {
    ...base,
    getContext: () => gl,
    compileAsync: async () => {},
    render(scene, camera) {
      base.render.call(renderer, scene, camera);
      scene.traverseVisible(o => o.isMesh && drawWith(attributes, o.geometry)());
    },
  };
  let handOver;
  const painted = async () => handOver.frameDrawn();
  handOver = createHandOver({ painted, frameShare: () => 4000 });
  const scene = new THREE.Scene();
  const preShow = createPreShow({ renderer, scene, camera: new THREE.PerspectiveCamera(), handOver, painted });
  const shown = new THREE.Mesh(bigGeometry(5000), new THREE.MeshBasicMaterial());
  const hidden = new THREE.Mesh(bigGeometry(5000), new THREE.MeshBasicMaterial());
  const parent = new THREE.Group();
  parent.visible = false;
  parent.add(hidden);
  scene.add(shown, parent);
  await preShow.prepare([shown, parent]);
  const whole = gl.calls.filter(c => c.op === 'data' && c.bytes > 0).length;
  const sized = gl.calls.filter(c => c.op === 'data' && c.bytes === 0).length;
  assert.equal(whole, 3, "the shown mesh's three arrays went whole");
  assert.equal(sized, 3, "the hidden mesh's three arrays were allocated by size and written by ranges");
  sameBytes(attributes.get(hidden.geometry.attributes.position).buffer, hidden.geometry.attributes.position.array);
});

test('prepare finishes ranged uploads in bounded frames while loading before frameDrawn ever runs', async () => {
  const runCase = async withNextShare => {
    const gl = recordingGL();
    Object.assign(gl, { fenceSync: () => ({}), getSyncParameter: () => 1, SIGNALED: 1, deleteSync() {}, flush() {} });
    const attributes = new WebGLAttributes(gl);
    const base = mockRenderer();
    const renderer = {
      ...base,
      getContext: () => gl,
      compileAsync: async () => {},
      render(scene, camera) {
        base.render.call(renderer, scene, camera);
        scene.traverseVisible(o => o.isMesh && drawWith(attributes, o.geometry)());
      },
    };
    let paints = 0;
    // Simulates startup loading behind the bar: painted() resolves without frameDrawn() running.
    const painted = async () => {
      paints++;
      assert.ok(paints < 200, `ranged upload stalled without frameDrawn (${paints} paints)`);
    };
    const fullHandOver = createHandOver({ painted, frameShare: () => 4000 });
    const handOver = withNextShare
      ? fullHandOver
      : {
          countHanded: fullHandOver.countHanded,
          frameFull: fullHandOver.frameFull,
          frameShare: fullHandOver.frameShare,
          shareLeft: fullHandOver.shareLeft,
        };
    const preShow = createPreShow({ renderer, scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(), handOver, painted });
    const first = bigGeometry(150); // 3000 B: fills most of the first share
    const large = bigGeometry(5000); // 100000 B: exceeds frameShare -> ranged upload
    const arrays = uploadSources(large).map(s => s.array);
    const group = new THREE.Group();
    group.add(new THREE.Mesh(first, new THREE.MeshBasicMaterial()), new THREE.Mesh(large, new THREE.MeshBasicMaterial()));
    const summary = await preShow.prepare(group);
    assert.equal(summary.geometries, 2);
    const total = arrays.reduce((sum, a) => sum + a.byteLength, 0);
    assert.ok(paints <= Math.ceil(total / 4000) * 4 + 10, `expected bounded paints, got ${paints}`);
    sameBytes(attributes.get(large.attributes.position).buffer, arrays[0]);
    sameBytes(attributes.get(large.index).buffer, arrays[2]);
    preShow.dispose();
  };
  await runCase(true);
  await runCase(false);
});
