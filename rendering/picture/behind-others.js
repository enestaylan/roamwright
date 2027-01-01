/**
 * Leaves out of a picture what stands wholly behind other things: a house behind a wood, the rooms of a library seen from its yard. The card itself is
 * asked, by the box of each thing against the depth of the picture just drawn, and answers a frame or two later; so a thing is drawn until it has been
 * hidden for a whole second, and its box is taken larger by what the next steps of the viewer may uncover. Somebody who flies or is set down elsewhere
 * has everything drawn, and what goes about, people and cars, always is. Shadows are not touched: what is behind a wall still casts its own. `createWorld` does this for its camera and its mirrors.
 *
 * A box reaches farther than what stands in it: over the rim of a pool, above the roof before it. So a thing is asked about by its own drawing too, in a mirror
 * and, while the viewer stands still, in the view: what has put no dot into the picture for a second is drawn in every few frames only, without colour, to ask again.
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
  MIRROR = { asks: 7, turn: Math.cos(THREE.MathUtils.degToRad(1)), way: Infinity }, // frames from one drawing to the next of what puts no dot into it, and how far it turns and goes before all is asked anew;
  // odd numbers, or one and the same of the picture's small shifts (taa) would be asked each time
  VIEW = { asks: 5, turn: Math.cos(THREE.MathUtils.degToRad(0.2)), way: 0.02 },
  STEP = 0.005, // metres in a frame from which on the viewer goes
  GOING = { asks: 3, beyond: 60 }, // then a mirror is asked so often, and only about what is so many metres off: what is nearer comes into the water too fast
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

// Whether one call draws the whole of a thing, so that one question asks about all of it.
const isDrawnAtOnce = (object, material) =>
  !Array.isArray(object.material) &&
  (object.onAfterRender === THREE.Object3D.prototype.onAfterRender || object.userData.isDrawnAtOnce) &&
  material.depthTest &&
  material.depthWrite && // (the sky behind everything is always there)
  !(material.transparent && material.side === THREE.DoubleSide && !material.forceSinglePass);

/**
 * @param {object} o
 * @param {THREE.WebGLRenderer} o.renderer
 * @param {THREE.Scene} o.scene
 * @param {() => number} [o.now] Milliseconds.
 * @returns {{ watch: (camera: THREE.Camera, kind?: { isMirror?: boolean }) => void, leftOut: (camera: THREE.Camera) => THREE.Object3D[], dispose: () => void }} `leftOut`: what was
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
    for (const { query, thing, epoch, own } of asked) {
      if (!gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) break;
      heard++;
      spare.push(query);
      const isSeen = gl.getQueryParameter(query, gl.QUERY_RESULT);
      if (own) {
        thing.isDrawnToAsk = false;
        if (own !== thing.own) continue;
        if (isSeen) thing.blank = Infinity;
        else if (thing.blank === Infinity) thing.blank = time;
        continue;
      }
      thing.isAsked = false;
      if (epoch !== thing.epoch) continue;
      if (isSeen) thing.since = Infinity;
      else if (thing.since === Infinity) thing.since = time;
    }
    asked.splice(0, heard);
  }

  // Whether a thing has put no dot into the picture for long enough. Notes whether its drawing is to ask again.
  function isBlank(thing) {
    const { frame, time, turned } = view;
    if (thing.own !== turned) {
      thing.own = turned;
      thing.blank = Infinity;
    }
    const isGoing = view.pace > STEP,
      isLeftOut = time - thing.blank > HIDDEN_FOR && !(isGoing && thing.away < GOING.beyond),
      asks = isGoing ? GOING.asks : view.kind.asks,
      isDue = !thing.isDrawnToAsk && !((frame + thing.turn) % (thing.blank < Infinity ? asks : ASKS_SEEN));
    if (isDue) {
      thing.away = boxOf(thing)?.distanceToPoint(view.from) ?? 0;
      view.drawn.set(thing.object, isLeftOut);
    }
    return isLeftOut && !isDue;
  }
  // Whether a thing is left out of the picture being drawn: a mesh, or a piece of a `batch`. Notes whether it is to be asked about.
  function isHidden(object, material, batch = null) {
    const { things, frame, ask, time } = view;
    let thing = things.get(object);
    if (!thing)
      things.set(
        object,
        (thing = {
          object,
          material,
          batch,
          drawn: -1,
          since: Infinity,
          isAsked: false,
          epoch: 0,
          turn: turns++,
          x: NaN,
          y: 0,
          z: 0,
          own: 0,
          away: 0,
          blank: Infinity,
          isDrawnToAsk: false,
        }),
      );
    if (thing.drawn < frame - 1) {
      // it comes into the picture: nobody knows yet what stands before it
      thing.since = thing.blank = Infinity;
      thing.epoch++;
    }
    if (thing.drawn !== frame && !thing.isAsked && !((frame + thing.turn) % (thing.since < Infinity ? ASKS_HIDDEN : ASKS_SEEN)))
      ask.push(thing);
    thing.drawn = frame;
    return time - thing.since > HIDDEN_FOR || (!batch && isDrawnAtOnce(object, material) && isBlank(thing));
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
    view.drawn.clear();
    hear(view);
    const { kind, back, stood } = view,
      [, , , , , , , , bx, by, bz] = camera.matrixWorld.elements;
    if (bx * back.x + by * back.y + bz * back.z < kind.turn || stood.distanceTo(view.from) > kind.way) {
      back.set(bx, by, bz);
      stood.copy(view.from);
      view.turned++;
    }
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

  // Draws a thing between the two ends of a question; what is left out, without a trace.
  let direct = null; // how the renderer draws by itself, while it draws what is watched
  function tracesNothing(isOn) {
    const { color, depth } = renderer.state.buffers;
    for (const buffer of [color, depth]) {
      if (isOn) buffer.setMask(false);
      buffer.setLocked(isOn);
    }
  }
  function drawAsking(camera, drawn, shape, stuff, object, group) {
    const isLeftOut = view?.camera === camera ? view.drawn.get(object) : undefined;
    if (isLeftOut === undefined) return direct.call(renderer, camera, drawn, shape, stuff, object, group);
    view.drawn.delete(object);
    if (isLeftOut) tracesNothing(true);
    const thing = view.things.get(object),
      query = spare.pop() ?? gl.createQuery();
    gl.beginQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE, query);
    direct.call(renderer, camera, drawn, shape, stuff, object, group);
    gl.endQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE);
    if (isLeftOut) tracesNothing(false);
    thing.isDrawnToAsk = true;
    view.asked.push({ query, thing, own: thing.own });
  }

  const before = scene.onBeforeRender,
    after = scene.onAfterRender;
  let inside = 0; // pictures begun while another is being drawn
  scene.onBeforeRender = function (drawer, drawn, camera, target) {
    before.call(this, drawer, drawn, camera, target);
    const list = renderer.renderLists.get(scene, inside++);
    view = inside === 1 && !scene.overrideMaterial ? (views.get(camera) ?? null) : null;
    asker.visible = !!view;
    if (view) {
      direct = renderer.renderBufferDirect;
      renderer.renderBufferDirect = drawAsking;
    }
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
    if (!inside && direct) {
      renderer.renderBufferDirect = direct;
      direct = null;
    }
    view = null;
  };
  const self = {
    watch(camera, { isMirror = false } = {}) {
      if (views.has(camera)) return;
      // a batch asks for each of its pieces (`piece-batch.js`)
      camera.hides = (piece, batch) => view?.camera === camera && isHidden(piece, batch.material, batch);
      views.set(camera, {
        ...{ camera, from: new THREE.Vector3(), pace: 1, climb: 1, grow: 1, growUp: 1, frame: 0, time: 0, isFast: true, out: [] },
        ...{ kind: isMirror ? MIRROR : VIEW, back: new THREE.Vector3(), stood: new THREE.Vector3(), turned: 1 },
        drawn: new Map(), // whose drawing asks, and whether it is left out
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
