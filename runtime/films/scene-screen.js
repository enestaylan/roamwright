/**
 * What stands over the picture while a scene plays: the line that says where it comes from, its card (a mark, a name and a place), the
 * caption, the curtain its script draws and the one its player seeks behind, the player's bar and the button that leaves it.
 * `createSceneScreen` shows, changes and hides them. A page that is there before any script has them already, as `sceneScreenHtml` and
 * `SCENE_SCREEN_CSS` write them (`worldDocument` puts both in); on any other page the screen puts the same markup and style in itself.
 *
 * ```js
 * import { createSceneScreen } from 'roamwright/runtime/films/scene-screen.js';
 *
 * const screen = createSceneScreen({ source: film => film.tale });
 * screen.open({ title: 'The ford at dusk', where: 'Below the mill', tale: 'The miller’s tale' });
 * screen.caption('Nobody had crossed since the thaw.');
 * screen.close();
 * ```
 *
 * @module
 * @level page
 * @need a film's title card, captions, curtains, player's bar and skip button over the picture
 */
import { escapeHtml } from '../pages/html-text.js';
import { PAGE_BUTTON_CSS } from '../pages/page-base.js';
import { addPageStyle, themed } from '../pages/page-theme.js';
import { CAPTION_PLACE_CSS } from './caption-place.js';
import { createSceneFade } from './scene-fade.js';
import { SCENE_PLAYER_CSS } from './scene-player-style.js';

/**
 * The parts of a scene's screen. Each is one element, whose id and class are `sc-` and this name: `root` round them all, `source` at the
 * head, `card` with its `mark`, `title` and `where` (it goes with the class `out`), `caption` (for `createCaptionKeeper`; it comes with
 * `on`), `fade`, `seek` (over a seek, `on` while it runs), `player` (for `createScenePlayerBar`, whose class `spb-bar` it has) and `skip`.
 */
export const SCENE_SCREEN_PARTS = Object.freeze([
  ...['root', 'source', 'card', 'mark', 'title', 'where', 'caption', 'fade', 'seek', 'player', 'skip'],
]);

/** The style of a scene's screen, and of its player's bar (which shows once `createScenePlayerBar` has filled it). While the body has the class `in-scene`, messages and cards of the world behind it are not shown. */
export const SCENE_SCREEN_CSS = `
.sc-root {
  position: fixed;
  inset: 0;
  pointer-events: none;
  z-index: 10;
  color: ${themed('text')};
  font-family: ${themed('font')};
}
.sc-root * {
  box-sizing: border-box;
}
/* where the scene comes from, over the picture for the whole of it, clear of the button that leaves it: no bar behind it, its shadow keeps it
   legible on a bright sky */
.sc-source {
  position: absolute;
  left: 50%;
  top: calc(var(--st, 0px) + 10px);
  transform: translateX(-50%);
  width: min(60cqw, 720px);
  margin: 0;
  text-shadow:
    0 1px 2px #000,
    0 0 6px rgba(0, 0, 0, 0.9),
    0 0 16px rgba(0, 0, 0, 0.8);
  text-align: center;
  font: italic 400 clamp(13px, 1.7cqw, 17px) / 1.2 ${themed('display')};
  letter-spacing: 0.04em;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.sc-card {
  position: absolute;
  left: 50%;
  top: 22%;
  transform: translateX(-50%);
  text-align: center;
  width: min(90cqw, 640px);
  transition: opacity 1.2s;
  text-shadow:
    0 2px 18px #000,
    0 0 4px #000;
}
.sc-card.out {
  opacity: 0;
}
.sc-mark {
  display: block;
  font: 400 15px ${themed('display')};
  letter-spacing: 0.4em;
  color: ${themed('warm')};
}
.sc-title {
  margin: 6px 0 4px;
  font: 400 clamp(26px, 5.4cqw, 46px) / 1.08 ${themed('display')};
  text-wrap: balance;
}
.sc-where {
  font-size: 12px;
  letter-spacing: 0.2em;
  text-transform: uppercase;
  color: ${themed('dim')};
}
${CAPTION_PLACE_CSS}
/* as wide as its words, on a light veil, so that the scene shows round and through it; the shadow keeps the words legible */
.sc-caption {
  margin: 0;
  padding: 10px 16px;
  border-radius: 12px;
  background: rgba(4, 8, 10, 0.35);
  text-shadow:
    0 1px 3px #000,
    0 0 14px rgba(0, 0, 0, 0.85);
  font: 400 clamp(15px, 2.3cqw, 19px) / 1.45 ${themed('display')};
  text-align: center;
  text-wrap: pretty;
  opacity: 0;
}
.sc-caption:not(.cap-move) {
  transition:
    opacity 0.28s,
    top 0.3s;
}
.sc-caption.cap-snap {
  transition: opacity 0.28s;
}
@container page (max-height: 480px) {
  .sc-caption {
    padding: 6px 14px;
    font-size: 14.5px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .sc-caption:not(.cap-move) {
    transition: none;
  }
}
.sc-caption.on {
  opacity: 1;
}
.sc-fade {
  position: absolute;
  inset: 0;
  background: #000;
  opacity: 0;
}
.pg-button.sc-skip {
  position: absolute;
  right: calc(var(--sr, 0px) + 12px);
  top: calc(var(--st, 0px) + 10px);
  pointer-events: auto;
  z-index: 2;
}
${SCENE_PLAYER_CSS}
.spb-bar:empty {
  display: none;
}
/* a seek steps the scene behind this, unseen; it lifts once what follows the camera has caught up */
.sc-seek {
  position: absolute;
  inset: 0;
  background: #04070a;
  opacity: 0;
  visibility: hidden;
}
.sc-seek.on {
  opacity: 1;
  visibility: visible;
}
/* while the player shows, the caption steps up over it, and settles back down to the edge once the bar has faded */
.sc-root:has(.spb-bar:not(.idle, [hidden], :empty)) .sc-caption:not([data-place='top']) {
  top: calc(100cqh - var(--sb, 0px) - 48px);
}
body.in-scene :is(.pg-toast, .ic-card) {
  display: none;
}
`;

/**
 * The screen of a scene as HTML, hidden until one plays.
 *
 * @param {object} [options]
 * @param {string | null} [options.skip='Skip'] What the button that leaves the scene says; null for a screen without one.
 * @param {string} [options.skipNote='Skip the scene (Esc)'] And as a pointer rests on it.
 * @param {string} [options.player='Scene player'] The bar's name for a screen reader.
 * @returns {string}
 */
export function sceneScreenHtml({ skip = 'Skip', skipNote = 'Skip the scene (Esc)', player = 'Scene player' } = {}) {
  const leave =
    skip === null
      ? ''
      : `
  <button id="sc-skip" class="pg-button pg-small sc-skip" title="${escapeHtml(skipNote)}">${escapeHtml(skip)}<span class="pg-key"> · Esc</span></button>`;
  return `<div id="sc-root" class="sc-root" hidden>
  <p id="sc-source" class="sc-source"></p>
  <div id="sc-card" class="sc-card">
    <span id="sc-mark" class="sc-mark"></span>
    <h2 id="sc-title" class="sc-title"></h2>
    <small id="sc-where" class="sc-where"></small>
  </div>
  <p id="sc-caption" class="sc-caption" aria-live="polite"></p>
  <div id="sc-fade" class="sc-fade" aria-hidden="true"></div>
  <div id="sc-seek" class="sc-seek" aria-hidden="true"></div>
  <div id="sc-player" class="spb-bar" role="group" aria-label="${escapeHtml(player)}"></div>${leave}
</div>
`;
}

/** Puts the markup and its style in a page that was built without them, and gives the root. */
function putInPage(doc, mount, words) {
  addPageStyle(doc, 'sc-style', PAGE_BUTTON_CSS + SCENE_SCREEN_CSS);
  const box = doc.createElement('div');
  box.innerHTML = sceneScreenHtml(words);
  const root = box.querySelector('#sc-root');
  mount.append(root);
  return root;
}

/**
 * The screen of the page's scenes: the one the page was built with, or, where it has none, one put in now.
 *
 * @param {object} [options]
 * @param {(film: object) => string} [options.mark] What stands over the title: a number, a chapter.
 * @param {(film: object) => string} [options.source] What it comes from, read at the top of the picture for the whole film.
 * @param {() => void} [options.onOpen] The title stands: a sound for it.
 * @param {(() => void) | null} [options.onSkip=null] The button that leaves the scene was pressed; the page's keys do the same for Esc. A screen
 *   put in now has the button only with this.
 * @param {string} [options.behind='hud'] The id of what is hidden while a film shows, if the page has it: what `worldDocument` lays over the world.
 * @param {string} [options.bodyClass='in-scene'] The class the page's body has while a film shows, for a page that hides what is its own.
 * @param {number} [options.captionGap=260] Milliseconds from one caption's going to the next one's coming.
 * @param {object} [options.words={}] What `sceneScreenHtml` takes, for a screen put in now.
 * @param {HTMLElement} [options.mount] What it is then put into; the page's body unless given.
 * @param {object} [options.host=globalThis] The browser's window.
 * @returns {{ part: (name: string) => HTMLElement | null, open: (film: object) => void, close: () => void,
 *   caption: (text: string | null, stillShowing?: () => boolean) => void, cardOut: () => void, afresh: () => void,
 *   showCaption: (text: string | null) => void, setCurtain: (on: boolean) => void, fade: ReturnType<typeof createSceneFade>,
 *   dispose: () => void }} `part` gives the element of one of `SCENE_SCREEN_PARTS`; `caption` changes the words after a breath, if they are
 *   `stillShowing` by then, and `showCaption` at once (a seek); `afresh` stands the card there again with no caption, as at a film's start;
 *   `fade` is the curtain of the film's own script and `setCurtain` the one it is sought behind; `dispose` leaves the page as it was.
 */
export function createSceneScreen({
  mark = () => '',
  source = () => '',
  onOpen = () => {},
  onSkip = null,
  behind = 'hud',
  bodyClass = 'in-scene',
  captionGap = 260,
  words = {},
  mount,
  host = globalThis,
} = {}) {
  const doc = host.document,
    made = doc.getElementById('sc-root') ? null : putInPage(doc, mount ?? doc.body, onSkip ? words : { ...words, skip: null });
  const part = name => (made && name !== 'root' ? made.querySelector(`#sc-${name}`) : (made ?? doc.getElementById(`sc-${name}`)));
  const say = (name, text) => (part(name).textContent = text);
  const hideBehind = on => {
    const element = doc.getElementById(behind);
    if (element) element.hidden = on;
  };
  if (onSkip) part('skip').addEventListener('click', onSkip);
  return {
    part,
    open(film) {
      doc.body.classList.add(bodyClass);
      hideBehind(true);
      part('root').hidden = false;
      say('mark', mark(film));
      say('source', source(film));
      say('title', film.title);
      say('where', film.where ?? '');
      onOpen();
    },
    close() {
      doc.body.classList.remove(bodyClass);
      part('root').hidden = true;
      hideBehind(false);
    },
    caption(text, stillShowing = () => true) {
      const line = part('caption');
      line.classList.remove('on');
      if (text === null) return;
      setTimeout(() => {
        if (!stillShowing()) return;
        line.textContent = text;
        line.classList.add('on');
      }, captionGap);
    },
    cardOut: () => part('card').classList.add('out'),
    afresh() {
      part('card').classList.remove('out');
      say('caption', '');
      part('caption').classList.remove('on');
    },
    showCaption(text) {
      const line = part('caption');
      if (text !== null) line.textContent = text;
      line.classList.toggle('on', text !== null);
    },
    setCurtain: on => part('seek').classList[on ? 'add' : 'remove']('on'),
    fade: createSceneFade((keyframes, options) => part('fade').animate(keyframes, options)),
    dispose() {
      if (onSkip) part('skip').removeEventListener('click', onSkip);
      made?.remove();
    },
  };
}
