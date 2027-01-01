/**
 * Leaves out of a picture what stands wholly behind other things: a house behind a wood, the rooms of a library seen from its yard. The card itself is
 * asked, by the box of each thing against the depth of the picture just drawn, and answers a frame or two later; so a thing is drawn until it has been
 * hidden for a whole second, and its box is taken larger by what the next steps of the viewer may uncover. Somebody who flies or is set down elsewhere
 * has everything drawn, and what goes about, people and cars, always is. Shadows are not touched: what is behind a wall still casts its own. `createWorld` does this for its camera and its mirrors.
 *
 * ```js
 * const behind = createBehindOthers({ renderer, scene });
 * behind.watch(camera); // from now on, whenever the scene is drawn through it
 * ```
 *
 * @level world
 * @need a town or a campus where most of what lies in the view stands behind something else
 * @cost a box of twelve triangles for each hidden thing every second frame, without colour
 * @module
 */
import * as THREE from 'three';

const HIDDEN_FOR = 1000, // milliseconds a thing must have been hidden for before it is left out: a bus that passes hides nothing
  ASKS_HIDDEN = 2, // frames from one question about a thing that is left out to the next
  ASKS_SEEN = 16, // and about one that is drawn
  LATE = 4, // frames from a step to the picture that knows of it
  NEAREST = 1.5, // metres off, the nearest thing that something else is hidden behind
  ALWAYS = 0.03, // of its distance, the least a box is taken larger by: a first step out of standing
  UPWARDS = 0.35, // of that in height, for one who walks over the ground
  MOST = 0.2, // and the most: from there on all is drawn
  MOVED = 0.01, // metres between two questions from which on a thing goes about
  ROOM = 0.3, // metres a box is larger by in any case
  LAST = 1e9; // in the order of drawing: after all that hides

const systems = new WeakMap();

/**
 * A mirror has its own camera watched by what watches over the scene it mirrors.
 * @param {THREE.Scene} scene
 * @returns {ReturnType<typeof createBehindOthers> | null} What watches over it, if anything does.
 */
export const behindOthersOf = scene => systems.get(scene) ?? null;

const _box = new THREE.Box3(),
  _corners = new Float32Array(6);

// The box a thing stands in, in the world; null where nobody can say, or where its stuff is drawn whatever stands before it.
function boxOf({ object, material, batch }) {
  if (batch) return _box.copy(object.box).applyMatrix4(batch.matrixWorld);
  if (!object.isMesh || object.isSkinnedMesh || !material.depthTest || material.depthFunc === THREE.GreaterDepth) return null;
  const { geometry, matrixWorld } = object,
    { mirrorBounds } = object.userData;
  if (mirrorBounds) return mirrorBounds.radius > 0 ? mirrorBounds.getBoundingBox(_box) : null; // (copies that change, in the world)
  if (!object.frustumCulled) return null;
  const box = object.boundingBox ?? (object.isInstancedMesh ? null : geometry.boundingBox);
  if (box) return box.isEmpty() ? null : _box.copy(box).applyMatrix4(matrixWorld);
  const sphere = object.isInstancedMesh ? object.boundingSphere : geometry.boundingSphere;
  return sphere?.radius > 0 ? sphere.getBoundingBox(_box).applyMatrix4(matrixWorld) : null;
}

/**
 * @param {object} o
 * @param {THREE.WebGLRenderer} o.renderer
 * @param {THREE.Scene} o.scene
 * @param {() => number} [o.now] Milliseconds.
 * @returns {{ watch: (camera: THREE.Camera) => void, leftOut: (camera: THREE.Camera) => THREE.Object3D[], dispose: () => void }} `leftOut`: what was
 *   left out of the last picture drawn through it.
 */
export function createBehindOthers({ renderer, scene, now = () => performance.now() }) {
  const gl = renderer.getContext(),
    views = new Map(),
    lists = new WeakSet(),
    spare = [],
    places = new WeakMap(); // of the corners, in each program the boxes are drawn with
  let view = null, // the one being drawn
    turns = 0;

  const material = new THREE.ShaderMaterial({
      ...{ colorWrite: false, depthWrite: false, side: THREE.DoubleSide, fog: false },
      vertexShader: /* glsl */ `uniform vec3 uCorners[2];
void main() { gl_Position = projectionMatrix * viewMatrix * vec4(mix(uCorners[0], uCorners[1], position), 1.0); }`,
      fragmentShader: /* glsl */ `void main() { gl_FragColor = vec4(0.0); }`,
    }),
    geometry = new THREE.BoxGeometry(1, 1, 1).translate(0.5, 0.5, 0.5),
    asker = new THREE.Mesh(geometry, material);
  for (const name of ['normal', 'uv']) geometry.deleteAttribute(name);
  geometry.clearGroups();
  const corners = geometry.index.count;
  Object.assign(asker, { name: 'asks what is hidden', frustumCulled: false, renderOrder: LAST, matrixAutoUpdate: false });
  asker.layers.enableAll();
  asker.raycast = () => {};
  scene.add(asker);

  // What the card has answered by now, oldest first.
  function hear({ asked, time }) {
    let heard = 0;
    for (const { query, thing, epoch } of asked) {
      if (!gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) break;
      heard++;
      spare.push(query);
      thing.isAsked = false;
      if (epoch !== thing.epoch) continue;
      if (gl.getQueryParameter(query, gl.QUERY_RESULT)) thing.since = Infinity;
      else if (thing.since === Infinity) thing.since = time;
    }
    asked.splice(0, heard);
  }

  // Whether a thing is left out of the picture being drawn: a mesh, or a piece of a `batch`. Notes whether it is to be asked about.
  function isHidden(object, material, batch = null) {
    const { things, frame, ask, time } = view;
    let thing = things.get(object);
    if (!thing)
      things.set(
        object,
        (thing = { object, material, batch, drawn: -1, since: Infinity, isAsked: false, epoch: 0, turn: turns++, x: NaN, y: 0, z: 0 }),
      );
    if (thing.drawn < frame - 1) {
      // it comes into the picture: nobody knows yet what stands before it
      thing.since = Infinity;
      thing.epoch++;
    }
    if (thing.drawn !== frame && !thing.isAsked && !((frame + thing.turn) % (thing.since < Infinity ? ASKS_HIDDEN : ASKS_SEEN)))
      ask.push(thing);
    thing.drawn = frame;
    return time - thing.since > HIDDEN_FOR;
  }
  // Takes what is hidden out of a list of things to be drawn.
  function sift(list) {
    let kept = 0;
    for (const item of list)
      if (isHidden(item.object, item.material)) view.out.push(item.object);
      else list[kept++] = item;
    list.length = kept;
  }

  function begin(camera, list) {
    const { x, y, z } = view.from;
    view.time = now();
    view.from.setFromMatrixPosition(camera.matrixWorld);
    // one who has just stopped may go on
    view.pace = Math.max(Math.hypot(view.from.x - x, view.from.z - z), view.pace * 0.9);
    view.climb = Math.max(Math.abs(view.from.y - y), view.climb * 0.9);
    view.grow = Math.max(ALWAYS, (view.pace * LATE) / NEAREST);
    view.growUp = Math.max(ALWAYS * UPWARDS, ((view.pace * UPWARDS + view.climb) * LATE) / NEAREST);
    view.frame++;
    view.out.length = 0;
    view.ask.length = 0;
    hear(view);
    view.isFast = Math.max(view.grow, view.growUp) > MOST;
    if (view.isFast) view.frame++; // as if all had been out of the picture
    sift(list.opaque);
    sift(list.transparent);
  }

  asker.onAfterRender = (_renderer, _scene, camera) => {
    if (view?.camera !== camera || view.isFast || !view.ask.length) return;
    const { program } = renderer.properties.get(material).currentProgram,
      at = places.get(program) ?? places.set(program, gl.getUniformLocation(program, 'uCorners')).get(program),
      { elements: into } = camera.matrixWorldInverse, // the third row: how far before the eye
      { from, grow, growUp, asked } = view;
    for (const thing of view.ask) {
      const box = boxOf(thing);
      if (!box) continue;
      const { min, max } = box,
        [x, y, z] = [(min.x + max.x) / 2, (min.y + max.y) / 2, (min.z + max.z) / 2],
        off = Math.hypot(x - from.x, y - from.y, z - from.z),
        more = ROOM + grow * off,
        [hx, hy, hz] = [max.x - x + more, max.y - y + ROOM + growUp * off, max.z - z + more];
      const hasMoved = Math.abs(x - thing.x) + Math.abs(y - thing.y) + Math.abs(z - thing.z) > MOVED;
      Object.assign(thing, { x, y, z });
      // one that reaches up to the eye is in view, and one that moves may be at any moment
      if (
        hasMoved ||
        -(into[2] * x + into[6] * y + into[10] * z + into[14]) -
          (Math.abs(into[2]) * hx + Math.abs(into[6]) * hy + Math.abs(into[10]) * hz) <
          camera.near
      ) {
        thing.since = Infinity;
        continue;
      }
      _corners.set([x - hx, y - hy, z - hz, x + hx, y + hy, z + hz]);
      gl.uniform3fv(at, _corners);
      const query = spare.pop() ?? gl.createQuery();
      gl.beginQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE, query);
      gl.drawElements(gl.TRIANGLES, corners, gl.UNSIGNED_SHORT, 0);
      gl.endQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE);
      thing.isAsked = true;
      asked.push({ query, thing, epoch: thing.epoch });
    }
  };

  const before = scene.onBeforeRender,
    after = scene.onAfterRender;
  let inside = 0; // pictures begun while another is being drawn
  scene.onBeforeRender = function (drawer, drawn, camera, target) {
    before.call(this, drawer, drawn, camera, target);
    const list = renderer.renderLists.get(scene, inside++);
    view = inside === 1 && !scene.overrideMaterial ? (views.get(camera) ?? null) : null;
    asker.visible = !!view;
    if (lists.has(list)) return;
    lists.add(list);
    const { finish } = list;
    list.finish = () => {
      finish();
      if (view) begin(view.camera, list);
    };
  };
  scene.onAfterRender = function (...args) {
    after.apply(this, args);
    inside--;
    view = null;
  };
  const self = {
    watch(camera) {
      if (views.has(camera)) return;
      // a batch asks for each of its pieces (`piece-batch.js`)
      camera.hides = (piece, batch) => view?.camera === camera && isHidden(piece, batch.material, batch);
      views.set(camera, {
        ...{ camera, from: new THREE.Vector3(), pace: 1, climb: 1, grow: 1, growUp: 1, frame: 0, time: 0, isFast: true, out: [] },
        things: new WeakMap(),
        ask: [],
        asked: [],
      });
    },
    leftOut: camera => views.get(camera)?.out ?? [],
    dispose() {
      for (const { camera, asked } of views.values()) {
        delete camera.hides;
        for (const { query } of asked) gl.deleteQuery(query);
      }
      for (const query of spare) gl.deleteQuery(query);
      views.clear();
      scene.onBeforeRender = before;
      scene.onAfterRender = after;
      asker.removeFromParent();
      geometry.dispose();
      material.dispose();
      systems.delete(scene);
    },
  };
  systems.set(scene, self);
  return self;
}
