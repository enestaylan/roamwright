/**
 * Going about a world in the first person, ready made: the player (`motion/visitor/player.js`) and the bindings (`runtime/visitor/world-controls.js`)
 * joined, on foot or on the wing. W A S D or the arrows go, the mouse looks, Shift goes faster, F or Space twice changes between
 * flying and walking, Space jumps or rises, Q sinks, Esc or a double click frees the mouse; on a touch screen a stick comes up under
 * the left thumb; one button takes off and rises, another sinks and, at the ground, lands. `createKeyGuide` tells these keys on the page.
 *
 * ```js
 * const spaces = createSpaces({ id: 'town', flyable: true, ground: (x, z) => 0, bound: 400 });
 * const visitor = createWalkAndFly({ camera, canvas, spaces });
 * createKeyGuide();
 * visitor.begin();
 * visitor.update(1 / 60); // once a frame, the seconds since the last
 * ```
 *
 * `visitor.arrive({ x, z })` sets them down in flight before a place; a map and a search take the visitor there by it.
 *
 * With a `bird` (`rendering/animals/visitor-bird.js`) one flies as that bird, seen from behind; without, as an eye.
 *
 * Give it the page's orbit camera (`orbit`) and it rests while the visitor goes about; pressing W, A, S or D sets off from where the
 * camera is, and `end` hands the view back.
 *
 * @level page
 * @need a visitor who walks and flies, on a desk and on a phone
 * @module
 */
import { createPlayer } from './player.js';
import { spaceFlightExtent } from '../solids/spaces.js';
import { createTouchParts, createWorldControls } from '../../runtime/visitor/world-controls.js';
import { askBy, createPad } from './walk-keys.js';

const SETS_OFF = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD']);
const ARRIVAL = Object.freeze({
  stand: 20, // metres short of a place, and as many more as it is high
  above: 9, // the eye over the place's foot at the least; half as high as a place that is taller
  clear: 6, // over the roofs under the eye and on the way to the place
  bounds: 2, // inside the edge of what can be flown in
  turns: [0, 0.8, -0.8, 1.6, -1.6, 2.4, -2.4, Math.PI], // radians off the way they came from, that one first
  climb: 0.6, // metres of height one would rather climb than turn a radian further away
});
const LOOKS_ABOUT = 'KeyX',
  WHEEL = 0.0012; // of the eye's distance to a pixel the wheel is turned
const TOUCHES = 0.05; // metres over the ground at which one who sinks has landed
const AHEAD = 40; // metres before the eye that an orbit camera turns about once it has the view back

/** How a person goes, metres and seconds: what `createWalkAndFly` gives `createPlayer` unless told otherwise. */
export const VISITOR_PACE = Object.freeze({
  eye: 1.7,
  walk: 4.5,
  run: 7,
  fly: 24,
  flyFast: 70,
  flightCeiling: 620,
  gravity: 24,
  jumpSpeed: 7.2,
  liftSpeed: 9,
  liftRange: 6,
  pitchLimit: 1.5,
  solidClearance: 1.2,
  solidClose: 0.5,
  bobStart: 0.5,
  bobRate: 0.95,
  bobAmplitude: 0.045,
});

/**
 * Lets the visitor walk and fly.
 *
 * @param {object} options
 * @param {import('three').PerspectiveCamera} options.camera What they see by.
 * @param {HTMLCanvasElement} options.canvas What the world is drawn on; it hears the mouse and the fingers.
 * @param {object} options.spaces A `createSpaces` registry: its ground, bounds and solids hold the visitor. It must be `flyable` to be flown in.
 * @param {{ controls: { enabled: boolean, target: import('three').Vector3 } } | null} [options.orbit=null] What `createOrbitCamera` gave.
 * @param {object} [options.pace] Settings for `createPlayer` over {@link VISITOR_PACE}.
 * @param {(going: 'fly' | 'walk' | null) => void} [options.onChange] Told whenever the visitor sets off, changes between flying and walking, or ends.
 * @param {(event: KeyboardEvent) => boolean | void} [options.onKey] The page's own keys, heard first; `true` for one it has dealt with.
 * @param {((about: { player: object, input: object, spaces: object, eyeHeight: number, fastest: number, host: object }) => object) | null} [options.bird=null] Makes the bird the
 *   visitor is while they fly: `about => createVisitorBird({ ...about, parent: scene })`. V then goes into its head and out, the wheel brings the eye nearer, and X, held, looks about.
 * @param {HTMLElement} [options.root] Where the stick and the buttons are put; the page's body unless given.
 * @param {object} [options.host=globalThis] The browser: its `document`, its window's events and its clock.
 * @returns {{ player: object, bird: object | null, going: () => 'fly' | 'walk' | null, begin: (fly?: boolean) => void, end: () => void,
 *   arrive: (place: { x: number, z: number }) => void, where: () => { x: number, y: number, z: number, yaw: number },
 *   update: (seconds: number) => void, dispose: () => void }} `update` moves the visitor and the camera, once a frame; `begin` sets
 *   off from where the camera is, on the wing unless told `false`; `arrive` sets them down in flight before a place, facing it, over
 *   what stands in between; `where` is the visitor, or the camera while nobody goes about.
 */
export function createWalkAndFly({
  camera,
  canvas,
  spaces,
  orbit = null,
  pace = {},
  onChange = () => {},
  onKey = () => false,
  bird: makeBird = null,
  host = globalThis,
  root = host.document.body,
}) {
  const doc = host.document;
  const { player, input, update, applyCamera, look, liftOff } = createPlayer(spaces, { ...VISITOR_PACE, ...pace });
  const bird =
    makeBird?.({
      ...{ player, input, spaces, host },
      eyeHeight: pace.eye ?? VISITOR_PACE.eye,
      fastest: pace.flyFast ?? VISITOR_PACE.flyFast,
    }) ?? null;
  const keys = new Set();
  const pad = createPad();
  const { stick, knob, lift, rise, sink } = createTouchParts(doc, root),
    isTouched = host.matchMedia?.('(hover: none) and (pointer: coarse)').matches ?? true;
  const facing = camera.position.clone();
  let going = null;

  function become(next) {
    going = next;
    input.fly = going === 'fly';
    lift.hidden = going === null || !isTouched;
    sink.hidden = !input.fly;
    onChange(going);
  }
  function begin(fly = true) {
    if (going) return change(fly);
    if (orbit) orbit.controls.enabled = false;
    const { x, y, z } = camera.position;
    camera.rotation.reorder('YXZ');
    Object.assign(player, { x, y, z, vx: 0, vy: 0, vz: 0, yaw: camera.rotation.y, pitch: camera.rotation.x, grounded: false });
    canvas.focus?.({ preventScroll: true });
    become(fly ? 'fly' : 'walk');
  }
  const seen = { x: 0, y: 0, z: 0, yaw: 0 };
  function where() {
    if (going) return player;
    camera.getWorldDirection(facing);
    seen.x = camera.position.x;
    seen.y = camera.position.y;
    seen.z = camera.position.z;
    seen.yaw = Math.atan2(-facing.x, -facing.z);
    return seen;
  }
  // The height of whatever stands at a point: the ground, or a roof over it.
  const topAt = (x, z) => Math.max(spaces.space.ground(x, z), spaces.overhead.ground(x, z, Infinity));
  function arrive({ x, z }) {
    const from = where(),
      foot = spaces.space.ground(x, z),
      high = topAt(x, z) - foot,
      far = ARRIVAL.stand + high,
      came = Math.hypot(from.x - x, from.z - z) > 1 ? Math.atan2(from.x - x, from.z - z) : 0,
      extent = spaceFlightExtent(spaces.space);
    let best = null;
    for (const turn of ARRIVAL.turns) {
      const angle = came + turn,
        at = { x: x + Math.sin(angle) * far, z: z + Math.cos(angle) * far };
      if (Math.abs(at.x - extent.cx) > extent.bx - ARRIVAL.bounds || Math.abs(at.z - extent.cz) > extent.bz - ARRIVAL.bounds) continue;
      at.y = foot + Math.max(ARRIVAL.above, high / 2);
      for (const share of [1, 0.75, 0.5]) at.y = Math.max(at.y, topAt(x + (at.x - x) * share, z + (at.z - z) * share) + ARRIVAL.clear);
      at.cost = at.y * ARRIVAL.climb + Math.abs(turn);
      if (!best || at.cost < best.cost) best = at;
    }
    best ??= { x, y: foot + high + ARRIVAL.above, z: z + 0.01 };
    camera.position.set(best.x, best.y, best.z);
    camera.lookAt(x, foot + high / 2, z);
    if (going) {
      camera.rotation.reorder('YXZ');
      Object.assign(player, {
        x: best.x,
        y: best.y,
        z: best.z,
        vx: 0,
        vy: 0,
        vz: 0,
        yaw: camera.rotation.y,
        pitch: camera.rotation.x,
        grounded: false,
      });
      change(true);
    } else begin();
    bird?.settle();
  }
  function change(fly) {
    if (fly === input.fly) return;
    if (fly) liftOff();
    else player.vy = Math.min(0, player.vy);
    become(fly ? 'fly' : 'walk');
  }
  function freeMouse() {
    if (doc.pointerLockElement === canvas) doc.exitPointerLock();
  }
  function end() {
    if (!going) return;
    keys.clear();
    freeMouse();
    if (orbit) {
      camera.getWorldDirection(orbit.controls.target).multiplyScalar(AHEAD).add(camera.position);
      orbit.controls.enabled = true;
    }
    bird?.rest();
    become(null);
  }
  // Held, the key for it turns the eye about the bird, which flies on.
  const looksAbout = () => bird !== null && input.fly && keys.has(LOOKS_ABOUT);
  function turn(dx, dy, sensitivity) {
    if (looksAbout()) bird.look(-dx * sensitivity, -dy * sensitivity);
    else look(dx, dy, sensitivity);
  }
  function onWheel(event) {
    if (going && bird?.zoom(Math.exp(event.deltaY * WHEEL))) event.preventDefault();
  }
  if (bird) canvas.addEventListener('wheel', onWheel, { passive: false });

  const takeOff = () => going === 'walk' && change(true);
  rise.addEventListener('pointerdown', takeOff);
  /** Whether the feet are on the ground, or on a roof under them; over water they never are. */
  function isDown() {
    const { x, y, z } = player,
      feet = y - (pace.eye ?? VISITOR_PACE.eye);
    return feet - Math.max(spaces.space.ground(x, z), spaces.overhead.ground(x, z, feet + TOUCHES)) <= TOUCHES;
  }
  const controls = createWorldControls({
    canvas,
    keys,
    pad,
    look: turn,
    isPlaying: () => going !== null,
    onDoubleClick: freeMouse,
    canDoubleSpace: () => going !== null,
    onDoubleSpace() {
      if (input.fly) keys.delete('Space');
      change(!input.fly);
    },
    onKeyDown(event) {
      const written = event.target?.closest?.('input, textarea, select') || event.ctrlKey || event.metaKey || event.altKey;
      if (written || onKey(event) === true) return true;
      if (event.code === 'KeyF' && !event.repeat) begin(!input.fly);
      else if (going && bird?.press(event.code)) return true;
      else if (!going && SETS_OFF.has(event.code)) begin();
      return !going;
    },
    joystick: { container: stick, knob },
    flyButtons: { up: rise, down: sink },
    host,
  });

  return {
    player,
    bird,
    going: () => going,
    begin,
    end,
    arrive,
    where,
    update(seconds) {
      if (!going) return;
      askBy(input, keys, pad);
      update(seconds);
      if (input.fly && pad.up < 0 && isDown()) change(false); // a finger has no key to walk by
      applyCamera(camera);
      if (!bird) return;
      if (!looksAbout()) bird.letGo();
      bird.update(seconds);
      bird.applyTo(camera);
    },
    dispose() {
      end();
      controls.dispose();
      canvas.removeEventListener('wheel', onWheel);
      bird?.dispose();
      rise.removeEventListener('pointerdown', takeOff);
      stick.remove();
      lift.remove();
    },
  };
}
