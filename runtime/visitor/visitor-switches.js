/**
 * What a visitor turns by a key or a button: flying or walking, day or night. Each knows when it may not be turned and says why in a few
 * words, and shows on its button how it stands.
 *
 * ```js
 * const day = createDaySwitch({ hourOf: () => 0.5, turnTo: hour => console.log(hour), tell: words => console.log(words) });
 * day.toggle(); // Night
 * ```
 *
 * @level page
 * @need a key and a button for flying or walking, and for day or night
 * @module
 */

/** What {@link createFlySwitch} tells the visitor, each word to be replaced by a world's own. */
export const FLY_WORDS = Object.freeze({
  noRoom: 'There is no room to fly here.',
  tooHigh: 'Too high to walk: fly down first.',
  flying: 'Flying.',
  walking: 'Walking.',
});

/**
 * Makes the switch between flying and walking.
 *
 * @param {object} options
 * @param {() => boolean} options.isFlying
 * @param {(on: boolean) => void} options.turn Takes the visitor into the air, or sets them walking.
 * @param {() => boolean} [options.mayFly] Whether there is room to fly here.
 * @param {() => boolean} [options.mayWalk] Whether the ground is near enough to walk (`belongsInAir` in `motion/solids/spaces.js`).
 * @param {(words: string) => void} [options.tell] Shows a line to the visitor.
 * @param {HTMLElement | null} [options.button] It has the class `on` while the visitor flies.
 * @param {HTMLElement | null} [options.riseAndSink] The buttons to rise and to sink by, for a page of fingers: hidden while the visitor walks.
 * @param {Partial<typeof FLY_WORDS>} [options.words]
 * @returns {{ set: (on: boolean) => boolean, toggle: () => boolean, show: () => void }} `set` and `toggle` say whether it was turned; `show`
 *   brings the buttons to how things stand, after something else has turned it.
 */
export function createFlySwitch({
  isFlying,
  turn,
  mayFly = () => true,
  mayWalk = () => true,
  tell = () => {},
  button = null,
  riseAndSink = null,
  words = {},
}) {
  const say = { ...FLY_WORDS, ...words };
  function show() {
    const on = isFlying();
    button?.classList.toggle('on', on);
    if (riseAndSink) riseAndSink.hidden = !on;
  }
  function set(on) {
    const refused = on ? !mayFly() && say.noRoom : isFlying() && !mayWalk() && say.tooHigh;
    if (refused) {
      tell(refused);
      return false;
    }
    turn(on);
    show();
    tell(on ? say.flying : say.walking);
    return true;
  }
  button?.addEventListener('click', () => set(!isFlying()));
  return { set, show, toggle: () => set(!isFlying()) };
}

/** What {@link createDaySwitch} tells the visitor and writes on its button, each word to be replaced by a world's own. */
export const DAY_SWITCH_WORDS = Object.freeze({
  day: 'Day',
  night: 'Night',
  title: 'Day or night (N)', // its button's, to a pointer
  label: 'Switch between day and night', // and to a screen reader
  fixed: 'The hour is fixed in this place.',
});

/** Hours as shares of a day, from midnight: between which it is day, and where the switch turns the clock to. */
export const DAY_SWITCH_HOURS = Object.freeze({ dawn: 0.22, dusk: 0.78, day: 0.45, night: 0.92 });

/**
 * Makes the switch between day and night.
 *
 * @param {object} options
 * @param {() => number} options.hourOf The hour the clock stands at or is on its way to, 0 to 1.
 * @param {(hour: number) => void} options.turnTo Sends the clock there.
 * @param {() => string | boolean} [options.fixed] Whether the hour cannot be turned here; a text says why.
 * @param {(words: string, seconds?: number) => void} [options.tell] Shows a line to the visitor.
 * @param {HTMLElement | null} [options.button] Greyed (the class `fixed`), with the reason as its title, where the hour is fixed.
 * @param {Partial<typeof DAY_SWITCH_HOURS>} [options.hours]
 * @param {Partial<typeof DAY_SWITCH_WORDS>} [options.words]
 * @returns {{ toggle: () => boolean, show: () => void }} `toggle` says whether it was turned; `show` brings the button to where the visitor
 *   is, each time they come to another place.
 */
export function createDaySwitch({ hourOf, turnTo, fixed = () => false, tell = () => {}, button = null, hours = {}, words = {} }) {
  const say = { ...DAY_SWITCH_WORDS, ...words },
    at = { ...DAY_SWITCH_HOURS, ...hours },
    reason = () => {
      const why = fixed();
      return why === true ? say.fixed : why || '';
    };
  function toggle() {
    const why = reason();
    if (why) {
      tell(why);
      return false;
    }
    const isDay = hourOf() > at.dawn && hourOf() < at.dusk;
    turnTo(isDay ? at.night : at.day);
    tell(isDay ? say.night : say.day, 1.6);
    return true;
  }
  function show() {
    if (!button) return;
    const why = reason();
    button.classList.toggle('fixed', !!why);
    button.setAttribute('aria-disabled', String(!!why));
    button.title = why || say.title;
    button.setAttribute('aria-label', why || say.label);
  }
  button?.addEventListener('click', toggle);
  show();
  return { toggle, show };
}
