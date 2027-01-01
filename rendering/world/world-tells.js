/**
 * Says what a thing of a world is when the visitor taps it, or stands and looks at it for a moment, in a card that goes again by itself.
 * It finds what is there by the ray from the eye to the first ground or wall, so that nothing behind a house is told of.
 * `createWorld` makes one of `tells: true`, or of the options below.
 *
 * ```js
 * const tells = createWorldTells({
 *   camera,
 *   canvas,
 *   groundAt: (x, z) => 0,
 *   places: [{ name: 'The fountain', x: 0, z: 12, reach: 5, desc: 'It has run since the square was paved.' }],
 *   whatAt: ({ y, on }) => (on === 'solid' && y > 20 ? { name: 'The old tower', text: 'Its bell strikes the quarters.' } : null),
 * });
 * tells.update(1 / 60); // each frame; `tells.at(640, 360)` finds what is told of a point of the canvas
 * ```
 *
 * @level page
 * @need to tell what a thing is when one taps it or looks at it
 * @module
 */
import * as THREE from 'three';
import { createInfoCard } from '../../runtime/pages/info-card.js';
import { createStageView } from '../../runtime/pages/stage-view.js';
import { PLACE_KINDS } from '../maps/place-kinds.js';

const TAP = Object.freeze({ ms: 300, px: 10 }),
  REACH = 8, // metres about the middle of a place of which nothing else is said
  STEP = Object.freeze({ least: 0.12, most: 24, ground: 0.6 }), // metres the ray goes on at once; of its height over the ground, the share
  NEAR = Object.freeze({ told: 34, asks: 0.25 }), // metres within which a thing looked at is told; seconds between two looks
  QUIET = 0.02; // how far the view may turn while one looks at a thing, as the length between two directions

/**
 * Makes the ray that finds what stands before the eye.
 *
 * @param {object} options
 * @param {(x: number, z: number) => number} options.groundAt The ground's height, metres.
 * @param {{ distance: (x: number, y: number, z: number, reach?: number) => number }} [options.solids] What stands on it (`createSpaces().solids`).
 * @param {number} [options.far=400] Metres it goes.
 * @returns {(from: THREE.Vector3, way: THREE.Vector3, out: THREE.Vector3, distance?: number) => 'ground' | 'solid' | null} Goes from a point in a direction (of length
 *   1) to the first thing in its way, writes where that is, and says what kind it is. Null for the open sky. A target distance in metres replaces `far` for that ray.
 */
export function createSightRay({ groundAt, solids = { distance: () => Infinity }, far = 400 }) {
  return function firstOf(from, way, out, distance = far) {
    for (let gone = 0; gone < distance; ) {
      out.copy(from).addScaledVector(way, gone);
      const over = out.y - groundAt(out.x, out.z);
      if (over <= 0) return 'ground';
      const wall = solids.distance(out.x, out.y, out.z, STEP.most);
      if (wall <= STEP.least) return 'solid';
      gone += Math.max(STEP.least, Math.min(STEP.most, wall, over * (way.y < 0 ? STEP.ground : 1) + STEP.least));
    }
    return null;
  };
}

/**
 * Makes the telling of things.
 *
 * @param {object} options
 * @param {THREE.PerspectiveCamera} options.camera
 * @param {HTMLElement} options.canvas What is tapped.
 * @param {(x: number, z: number) => number} options.groundAt
 * @param {object} [options.solids] As {@link createSightRay} takes them.
 * @param {object[]} [options.places=[]] Rows of `PLACE_FIELDS`: each is told of within its `reach`. A place written across the ground (a quarter, a
 *   country) is told only if it has one.
 * @param {(spot: { x: number, y: number, z: number, on: 'ground' | 'solid', far: number }) => (object | null)} [options.whatAt] What else there
 *   is at a point, asked first: `{ name, sub, text, tag }` as `createInfoCard` shows it, or null.
 * @param {number} [options.looks=1.4] Seconds one looks at a thing until it is told, while the visitor goes about; 0 to tell only by a tap.
 * @param {number} [options.seconds=7] How long the card stays.
 * @param {() => boolean} [options.mayTell] Whether anything may be told just now (not in a film, nor under a map).
 * @param {() => boolean} [options.isAbout] Whether the visitor goes about; what is looked at is told only then.
 * @param {number} [options.far=400] Metres a tap reaches.
 * @param {HTMLElement} [options.mount]
 * @param {ReturnType<typeof import('../../runtime/pages/stage-view.js').createStageView>} [options.stage] The page as it is seen, on a phone that turns it on its side.
 * @param {object} [options.host=globalThis] The browser's window.
 * @returns {{ at: (x: number, y: number) => object | null, tap: (x: number, y: number) => object | null, card: object,
 *   update: (seconds: number) => void, dispose: () => void }} `at` finds what is under a point of the canvas, CSS pixels from its left and top;
 *   `tap` shows it too, or puts the card away where there is nothing.
 */
export function createWorldTells({
  camera,
  canvas,
  groundAt,
  solids,
  places = [],
  whatAt = () => null,
  looks = 1.4,
  seconds: stays = 7,
  mayTell = () => true,
  isAbout = () => true,
  far = 400,
  host = globalThis,
  stage = createStageView(host),
  mount = host.document.body,
}) {
  const card = createInfoCard({ stays, doc: host.document, mount }),
    firstOf = createSightRay({ groundAt, solids, far }),
    way = new THREE.Vector3(),
    held = new THREE.Vector3(),
    met = new THREE.Vector3(),
    spot = { x: 0, y: 0, z: 0, on: 'ground', far: 0 },
    told = places
      .filter(({ kind, reach, sight }) => !sight && (reach || (kind !== 'region' && kind !== 'district')))
      .map(place => ({
        ...{ x: place.x, z: place.z, reach: place.reach ?? REACH },
        card: { name: place.name, sub: place.kind ? PLACE_KINDS[place.kind] : '', text: place.desc },
      }));

  // What lies in the direction `way`: the author's own first, then the place whose middle is nearest for its size.
  function find() {
    const on = firstOf(camera.position, way, met);
    if (!on) return null;
    Object.assign(spot, { x: met.x, y: met.y, z: met.z, on, far: met.distanceTo(camera.position) });
    const own = whatAt(spot);
    if (own) return own;
    let best = null,
      least = 1;
    for (const place of told) {
      const share = Math.hypot(place.x - met.x, place.z - met.z) / place.reach;
      if (share < least) [best, least] = [place, share];
    }
    return best?.card ?? null;
  }
  function at(x, y) {
    camera.updateMatrixWorld();
    way
      .set((x / (canvas.clientWidth || 1)) * 2 - 1, 1 - (y / (canvas.clientHeight || 1)) * 2, 0.5)
      .unproject(camera)
      .sub(camera.position)
      .normalize();
    return find();
  }
  function show(thing) {
    if (thing) card.show({ of: thing.name, ...thing });
    else card.hide();
    return thing;
  }
  const tap = (x, y) => (mayTell() ? show(at(x, y)) : null);

  // ── A tap: a press that neither lasts nor moves ──
  const down = { x: 0, y: 0, when: -Infinity, inMiddle: false };
  function onDown(event) {
    const { left, top } = stage.rectOf(canvas),
      { x, y } = stage.pointOf(event),
      inMiddle = host.document.pointerLockElement === canvas; // the mouse is taken, and has no place on the page
    Object.assign(down, {
      x: x - left,
      y: y - top,
      when: event.timeStamp,
      inMiddle,
      px: event.clientX,
      py: event.clientY,
    });
  }
  function onUp(event) {
    const isShort = event.timeStamp - down.when < TAP.ms,
      isStill = down.inMiddle || Math.hypot(event.clientX - down.px, event.clientY - down.py) < TAP.px;
    down.when = -Infinity;
    if (!isShort || !isStill) return;
    if (down.inMiddle) tap(canvas.clientWidth / 2, canvas.clientHeight / 2);
    else tap(down.x, down.y);
  }
  canvas.addEventListener('pointerdown', onDown, true);
  canvas.addEventListener('pointerup', onUp, true);

  // ── A look: the view held still on a thing not far off ──
  let still = 0,
    untilAsked = 0,
    last = null; // what was told of by a look, not again before one has looked at something else
  function look(seconds) {
    camera.getWorldDirection(way);
    if (way.distanceTo(held) > QUIET) {
      held.copy(way);
      still = 0;
      return;
    }
    still += seconds;
    if (still < looks || (untilAsked -= seconds) > 0) return;
    untilAsked = NEAR.asks;
    const thing = find(),
      name = thing && spot.far < NEAR.told ? thing.name : null;
    if (name === last) return;
    last = name;
    if (name && card.of() !== name) show(thing);
  }

  return {
    at,
    tap,
    card,
    update(seconds) {
      card.update(seconds);
      if (looks > 0 && isAbout() && mayTell()) look(seconds);
    },
    dispose() {
      canvas.removeEventListener('pointerdown', onDown, true);
      canvas.removeEventListener('pointerup', onUp, true);
      card.dispose();
    },
  };
}
