/**
 * What a visitor asks for by the keys they hold and the thumbs on the glass, as `createPlayer`'s `input` takes it: which way, how fast, up or
 * down, a jump. W A S D or the arrows go, Shift hurries, Space or E rises, Q or C sinks.
 *
 * ```js
 * const { input, update } = createPlayer(createSpaces({ id: 'meadow', bound: 500 })),
 *   keys = new Set(['KeyW', 'ShiftLeft']),
 *   pad = createPad();
 * askBy(input, keys, pad); // straight on, at a run
 * update(1 / 60);
 * ```
 *
 * @level part
 * @need the keys and the stick a visitor walks and flies by
 * @module
 */

const HURRY = 0.92; // how far out the stick is pushed, of all its way, for the fast pace

/**
 * Makes the record of what the fingers do, for `createWorldControls` to keep and {@link askBy} to read.
 * @returns {object} The stick, -1 to 1 to the right (`x`) and downwards (`y`), the finger on it (`joyId`, -1 for none) and where that came
 *   down (`x0`, `y0`, pixels); the finger that looks about (`lookId`) and where it was last (`lx`, `ly`); `up`, the button that climbs (1) or
 *   sinks (-1); `lockFail`, whether the browser refused to hold the mouse; `mouseDown`, and where and when it was pressed (`downX`, `downY`,
 *   pixels, `downT`, milliseconds), since a short press that stays there is a click.
 */
export const createPad = () => ({
  ...{ x: 0, y: 0, joyId: -1, x0: 0, y0: 0 },
  ...{ lookId: -1, lx: 0, ly: 0, up: 0 },
  ...{ lockFail: false, mouseDown: false, downX: 0, downY: 0, downT: 0 },
});

/**
 * Writes what is asked for into a player's input, once a frame. Two keys for one way ask no more than one.
 * @param {object} input `createPlayer`'s: takes `right`, `forward`, `run`, `jump` and `up`; whether they `fly` is left as it is.
 * @param {Set<string>} keys The codes of the keys held (`KeyboardEvent.code`).
 * @param {{ x: number, y: number, up: number }} pad As {@link createPad} makes it.
 * @param {number} [hurry=0.92] How far out the stick is pushed, 0 to 1, for the fast pace.
 * @returns {void}
 */
export function askBy(input, keys, pad, hurry = HURRY) {
  const held = (one, other) => (keys.has(one) || keys.has(other) ? 1 : 0);
  input.right = pad.x + held('KeyD', 'ArrowRight') - held('KeyA', 'ArrowLeft');
  input.forward = -pad.y + held('KeyW', 'ArrowUp') - held('KeyS', 'ArrowDown');
  input.run = held('ShiftLeft', 'ShiftRight') > 0 || Math.hypot(pad.x, pad.y) > hurry;
  input.jump = keys.has('Space');
  input.up = pad.up + held('Space', 'KeyE') - held('KeyQ', 'KeyC');
}
