/**
 * Tells a page what kind of device it is on, once and in one shape. Everything that behaves differently on a phone takes this
 * description as an option in place of testing the screen for itself.
 *
 * ```js
 * const { handheld } = readDevice();
 * ```
 *
 * @level matter
 * @need whether the page is on a phone, asked once
 * @module
 */

/**
 * What kind of device a page is on, told once, in one shape, for everything that behaves differently by device: which preset a
 * visit opens at, how large a picture is drawn, whether frames are paced, how the page is laid out.
 *
 * - `kind`: `'phone'` (touched, and small enough to be held in one hand), `'tablet'` (touched and held, with no mouse or
 *   trackpad), or `'desktop'` (anything with a fine pointer, a touch-screen laptop included).
 * - `aim`: what the device is built for here. A phone is geared to `'performance'` (a steady full frame rate first, on a small
 *   screen where less detail is seen); a desktop and a tablet to `'quality'` (the whole picture first).
 * - `touch`: it has a touch screen. `handheld`: it is held in the hand (a phone or a tablet).
 * - `shortSide`: the shorter side of its screen in CSS pixels; `memoryGB` and `cores` as the browser tells them, or undefined.
 *
 * @typedef {{ kind: 'phone' | 'tablet' | 'desktop', aim: 'performance' | 'quality', touch: boolean, handheld: boolean,
 *   shortSide: number, memoryGB: number | undefined, cores: number | undefined }} Device
 */

/**
 * Describes a device from its traits. Pure: a worker or a test gives it numbers, a page gives it what `readDevice` reads.
 *
 * @param {object} traits
 * @param {boolean} [traits.touch=false] It has a touch screen.
 * @param {boolean} [traits.coarsePointer=false] Its main pointer is a finger.
 * @param {boolean} [traits.finePointer=true] It has a mouse, a trackpad or a pen among its pointers.
 * @param {number} [traits.shortSide=Infinity] The shorter side of its screen, CSS pixels.
 * @param {number} [traits.memoryGB] Its memory in gigabytes, if known.
 * @param {number} [traits.cores] Its logical processors, if known.
 * @param {number} [traits.phoneShortSide=600] A touched device whose screen's shorter side is under this is a phone.
 * @returns {Device}
 */
export function describeDevice({
  touch = false,
  coarsePointer = false,
  finePointer = true,
  shortSide = Infinity,
  memoryGB,
  cores,
  phoneShortSide = 600,
} = {}) {
  const phone = touch && shortSide < phoneShortSide,
    held = coarsePointer && !finePointer,
    kind = phone ? 'phone' : held ? 'tablet' : 'desktop';
  return {
    kind,
    aim: phone ? 'performance' : 'quality',
    touch,
    handheld: phone || held,
    shortSide,
    memoryGB,
    cores,
  };
}

/**
 * Reads the device a page is on from the browser and describes it (`describeDevice`). Call it once at start-up and pass the
 * description on; it does not change while the page lives (a phone turned on its side has the same shorter side).
 *
 * @param {object} [scope=globalThis] The page's global object: its `navigator`, `screen` and `matchMedia` are read.
 * @param {number} [phoneShortSide=600]
 * @returns {Device}
 */
export function readDevice(scope = globalThis, phoneShortSide = 600) {
  const nav = scope.navigator ?? {},
    media = query => !!scope.matchMedia?.(query).matches,
    screen = scope.screen;
  return describeDevice({
    touch: nav.maxTouchPoints > 0 || media('(pointer:coarse)') || 'ontouchstart' in scope,
    coarsePointer: media('(pointer:coarse)'),
    finePointer: !scope.matchMedia || media('(any-pointer:fine)'),
    shortSide: screen ? Math.min(screen.width, screen.height) : Infinity,
    memoryGB: nav.deviceMemory,
    cores: nav.hardwareConcurrency,
    phoneShortSide,
  });
}

/**
 * How many of the device's cores a page may work with: all of them, or fewer where whoever opened it said so in its `roamwrightCores` before its scripts
 * ran, as a tool does that opens pages on a computer where others work too (tools/few-cores.cjs). Only how many workers build the world goes by it: what the
 * page is told of its device stays, and with it the quality it opens at.
 *
 * ```js
 * coresToUse({ navigator: { hardwareConcurrency: 10 } }); // 10
 * coresToUse({ navigator: { hardwareConcurrency: 10 }, roamwrightCores: 3 }); // 3
 * ```
 *
 * @need a page opened by a tool that leaves the computer's cores to others
 * @param {object} [scope=globalThis] The page's global object: its `navigator` and `roamwrightCores` are read.
 * @returns {number | undefined} Undefined where the browser does not tell and nobody said.
 */
export function coresToUse(scope = globalThis) {
  const { hardwareConcurrency: cores } = scope.navigator ?? {},
    most = scope.roamwrightCores;
  return most >= 1 ? Math.min(cores ?? most, most) : cores;
}

/**
 * Whether a page is worked by fingers alone, with no mouse, trackpad or keys beside them: what it tells its visitor is then what a
 * finger does. A laptop with a touch screen has more than that.
 *
 * @param {object} [scope=globalThis] The page's global object: its `matchMedia` is asked.
 * @returns {boolean}
 */
export const hasOnlyFingers = (scope = globalThis) => !!scope.matchMedia?.('(hover: none) and (pointer: coarse)').matches;
