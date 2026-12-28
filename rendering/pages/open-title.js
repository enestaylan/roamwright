/**
 * The title that a world's page opens on: its words, its drawn background and the bar, there before the world's own script has come. A page
 * calls it in a script of its own, ahead of the world's, with the data of the title; a build of the site writes that script and the words into
 * the page itself, so that they are seen with its first bytes. `createWorld` then tells its steps on that title and fades it over the finished
 * picture.
 *
 * ```js
 * import { openTitle } from 'roamwright/rendering/pages/open-title.js';
 *
 * openTitle({
 *   name: 'Haven',
 *   sub: 'A small town by the water',
 *   backdrop: { layers: [{ kind: 'sky' }, { kind: 'water' }, { kind: 'skyline', of: [{ form: 'houses' }, { form: 'tower', x: 0.8 }] }] },
 * });
 * ```
 *
 * @level page
 * @need a world's title and its drawn background, there before the world's script
 * @module
 */
import { layTitle } from '../../runtime/loading/lay-title.js';
import { titleLight } from '../../runtime/loading/title-lights.js';
import { createTitleBackdrop } from './title-backdrop.js';

/**
 * Lays the title, or takes the one that stands in the page, and draws its background until it is gone. One that is drawn already keeps its picture.
 *
 * @param {object} title What `titleText` takes (`name`, `over`, `sub`, `credits`, `hints`, `opening`, `light`, `theme`, `look` ...), and:
 * @param {object | false | ((canvas: HTMLCanvasElement) => (() => void) | void)} [title.backdrop={}] For `createTitleBackdrop`: `layers`, `seed`,
 *   `veil`, `shade` ...; `false` leaves the title on its ground (`--tt-ground`); a function draws another and gives back what ends it.
 * @param {object} [host=globalThis] The browser's window.
 * @returns {HTMLElement} The title.
 */
export function openTitle(title, host = globalThis) {
  const { backdrop = {}, light = 'day' } = title,
    element = layTitle(title, host.document),
    canvas = element.querySelector('canvas');
  if (!backdrop || !canvas || element.dataset.drawn) return element; // drawn by the page's own script: that picture stays
  element.dataset.drawn = 'true';
  const end =
    typeof backdrop === 'function'
      ? backdrop(canvas)
      : createTitleBackdrop(canvas, { host, atOnce: true, ...titleLight(light).backdrop, ...backdrop }).stop;
  if (end) element.addEventListener('gone', () => end(), { once: true });
  return element;
}
