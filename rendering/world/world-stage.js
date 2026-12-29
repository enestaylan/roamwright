/**
 * The page a world has to itself, on any device: turned on its side on a phone that is held upright, clear of its notch, filling the screen when
 * asked, and marked for the style with what it is worked by. The sizes and the pointers of a turned page are told by its view.
 *
 * ```js
 * const stage = standOnStage({ device: readDevice(), onResize: () => console.log('draw it in another size') });
 * console.log(stage.view.width(), stage.view.height()); // as the visitor sees it, however the phone is held
 * ```
 *
 * @level page
 * @need a world's page on a phone, held either way
 * @module
 */
import { watchPixelDensity } from '../gpu/viewport.js';
import { createStageFrame } from '../../runtime/pages/stage-frame.js';
import { createStageView } from '../../runtime/pages/stage-view.js';

/**
 * @param {object} options
 * @param {import('../../runtime/device/device.js').Device} options.device As `readDevice` tells it.
 * @param {() => void} [options.onResize] The page has another size, or the screen another density.
 * @param {() => void} [options.onTurn] The page was turned under the visitor's fingers.
 * @param {(isFull: boolean) => void} [options.onFullScreen]
 * @param {object} [options.host=globalThis] The browser's window.
 * @returns {{ view: ReturnType<typeof createStageView>, frame: ReturnType<typeof createStageFrame>, dispose: () => void }}
 */
export function standOnStage({ device, onResize = () => {}, onTurn = () => {}, onFullScreen = () => {}, host = globalThis }) {
  const view = createStageView(host),
    { body } = host.document;
  body.classList.toggle('touch', device.touch);
  body.classList.toggle('handheld', device.handheld); // no keyboard: no key is named
  const frame = createStageFrame({
    ...{ view: view.view, isPhone: device.kind === 'phone', isTouch: device.touch, host },
    ...{ onResize, onTurnChange: onTurn, onFullScreenChange: onFullScreen },
    ...(host.matchMedia && { watchDensity: changed => watchPixelDensity(changed, host) }),
  });
  return { view, frame, dispose: frame.dispose };
}
