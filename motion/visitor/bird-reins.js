/**
 * What a visitor's hands ask of the bird they are in flight, for a page with a player of its own: a key held looks about while the bird flies on, the wheel brings the eye nearer and takes it
 * away, a key goes into the bird's own eyes. The bird may come later than the player, as when its feathers wait for the page's materials: until then all of this asks nobody.
 *
 * ```js
 * import { createPlayer } from 'roamwright/motion/visitor/player.js';
 * import { createSpaces } from 'roamwright/motion/solids/spaces.js';
 *
 * const { player, look } = createPlayer(createSpaces({ id: 'yard', flyable: true, bound: 200 })),
 *   keys = new Set(), // held down, by their codes
 *   reins = createBirdReins({ make: () => null, keys, isFlying: () => true, turn: look });
 * // in each frame, after the player has moved and once the camera stands at their eyes:
 * reins.update(1 / 60);
 * reins.applyTo({ position: { x: player.x, y: player.y, z: player.z }, rotation: { x: 0, y: 0, z: 0 } });
 * ```
 *
 * @level part
 * @need a page with a player of its own that flies as a bird
 * @module
 */

const LOOKS_ABOUT = 'KeyX',
  WHEEL = 0.0012; // of the eye's distance to a pixel the wheel is turned

/**
 * @param {object} options
 * @param {() => (object | null)} options.make Makes the bird (`createVisitorBird`), or gives null while it cannot yet: it is asked at each `applyTo` until there is one.
 * @param {Set<string>} options.keys The keys held down, by `KeyboardEvent.code`.
 * @param {() => boolean} options.isFlying Whether the visitor flies now.
 * @param {(dx: number, dy: number, sensitivity: number) => void} options.turn Turns the visitor's head by a drag, pixels and radians a pixel (`look` of `createPlayer`).
 * @returns {{ look: (dx: number, dy: number, sensitivity: number) => void, update: (seconds: number) => void, applyTo: (camera: object) => void, press: (code: string) => boolean,
 *   wheel: (event: WheelEvent) => void, inHead: (on: boolean) => void, isInHead: () => boolean, isShown: () => boolean, settle: () => void, hide: () => void }} `look` takes the drag in the
 *   place of `turn`; `press` a key, and says whether it was the bird's; `wheel` the event of the canvas. The others are the bird's own.
 */
export function createBirdReins({ make, keys, isFlying, turn }) {
  let bird = null;
  const looksAbout = () => bird !== null && isFlying() && keys.has(LOOKS_ABOUT);
  return {
    look(dx, dy, sensitivity) {
      if (looksAbout()) bird.look(-dx * sensitivity, -dy * sensitivity);
      else turn(dx, dy, sensitivity);
    },
    update(seconds) {
      if (!bird) return;
      if (!looksAbout()) bird.letGo();
      bird.update(seconds);
    },
    applyTo(camera) {
      bird ??= make();
      bird?.applyTo(camera);
    },
    press: code => bird !== null && isFlying() && bird.press(code),
    wheel(event) {
      if (isFlying() && bird?.zoom(Math.exp(event.deltaY * WHEEL))) event.preventDefault();
    },
    inHead: on => bird?.inHead(on),
    isInHead: () => bird !== null && bird.isInHead(),
    isShown: () => bird !== null && bird.isShown(),
    settle: () => bird?.settle(),
    hide: () => bird?.hide(),
  };
}
