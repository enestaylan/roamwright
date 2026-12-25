/**
 * What stands on the page over a film: its title card, the book or tale it comes from, its captions, the curtain its script draws and the
 * one its player seeks behind. It makes these itself, or uses those a page has: `element` answers each by its part.
 *
 * ```js
 * import { createSceneScreen } from 'roamwright/runtime/films/scene-screen.js';
 *
 * const screen = createSceneScreen({ source: film => film.tale });
 * screen.open({ title: 'The ford at dusk', where: 'Below the mill', tale: 'The miller’s tale' });
 * screen.caption('Nobody had crossed since the thaw.');
 * screen.close();
 * ```
 * @level page
 * @need a film's title, captions and curtains on the page
 * @module
 */
import { addPageStyle, pageElement, themed } from '../pages/page-theme.js';
import { createSceneFade } from './scene-fade.js';

/** The parts of a film's screen, each an element: a page that has its own answers them by these names. */
export const SCENE_SCREEN_PARTS = Object.freeze(['root', 'hud', 'source', 'card', 'mark', 'title', 'where', 'caption', 'fade', 'seek']);

/** The style put into the page once, with the first screen that makes its own elements. */
export const SCENE_SCREEN_CSS = `
.sn-root {
  position: fixed;
  z-index: 40;
  inset: 0;
  pointer-events: none;
  color: ${themed('text')};
  text-align: center;
  text-shadow:
    0 1px 3px #000,
    0 0 14px rgba(0, 0, 0, 0.85);
}
.sn-root[hidden] {
  display: none;
}
.sn-source {
  position: absolute;
  top: calc(var(--st, env(safe-area-inset-top, 0px)) + 10px);
  width: 100%;
  margin: 0;
  font: italic 16px/1.2 ${themed('display')};
}
.sn-card {
  position: absolute;
  top: 22%;
  left: 50%;
  width: min(90%, 640px);
  transform: translateX(-50%);
  transition: opacity 1.2s;
}
.sn-card.out {
  opacity: 0;
}
.sn-card h2 {
  margin: 6px 0 4px;
  font: 400 clamp(26px, 5vw, 46px)/1.1 ${themed('display')};
}
.sn-mark,
.sn-where {
  display: block;
  font: 13px/1.3 ${themed('font')};
  letter-spacing: 0.2em;
}
.sn-caption {
  position: absolute;
  z-index: 1;
  bottom: calc(var(--sb, env(safe-area-inset-bottom, 0px)) + 10px);
  left: 50%;
  width: max-content;
  max-width: min(92%, 720px);
  margin: 0;
  padding: 10px 16px;
  transform: translateX(-50%);
  border-radius: 12px;
  background: rgba(4, 8, 10, 0.35);
  font: 400 clamp(15px, 2.3vw, 19px)/1.45 ${themed('display')};
  text-wrap: pretty;
  opacity: 0;
  transition: opacity 0.28s;
}
.sn-caption.on {
  opacity: 1;
}
.sn-fade,
.sn-seek {
  position: absolute;
  inset: 0;
  background: #000;
  opacity: 0;
}
.sn-seek.on {
  opacity: 1;
}
@media (prefers-reduced-motion: reduce) {
  .sn-card,
  .sn-caption {
    transition: none;
  }
}
`;

function makeParts(doc, mount) {
  addPageStyle(doc, 'sn-style', SCENE_SCREEN_CSS);
  const parts = {
    source: pageElement(doc, 'p', { className: 'sn-source' }),
    mark: pageElement(doc, 'span', { className: 'sn-mark' }),
    title: pageElement(doc, 'h2'),
    where: pageElement(doc, 'small', { className: 'sn-where' }),
    caption: pageElement(doc, 'p', { className: 'sn-caption', 'aria-live': 'polite' }),
    fade: pageElement(doc, 'div', { className: 'sn-fade', 'aria-hidden': 'true' }),
    seek: pageElement(doc, 'div', { className: 'sn-seek', 'aria-hidden': 'true' }),
  };
  parts.card = pageElement(doc, 'div', { className: 'sn-card' }, parts.mark, parts.title, parts.where);
  parts.root = pageElement(
    doc,
    'div',
    { className: 'sn-root', hidden: true },
    parts.source,
    parts.card,
    parts.caption,
    parts.fade,
    parts.seek,
  );
  mount.append(parts.root);
  return parts;
}

/**
 * @param {object} [options]
 * @param {(part: string) => HTMLElement | null | undefined} [options.element] The page's own element for each of `SCENE_SCREEN_PARTS`, asked for
 *   each time it is needed; one it has not is passed over. Without it the screen makes its own.
 * @param {HTMLElement} [options.mount] What its own elements are put into; the page's body unless given.
 * @param {(film: object) => string} [options.mark] What stands over the title: a number, a chapter.
 * @param {(film: object) => string} [options.source] What it comes from, read at the top of the picture for the whole film.
 * @param {string} [options.bodyClass='in-scene'] The class the page's body has while a film shows, for a page that hides what is its own.
 * @param {number} [options.captionGap=260] Milliseconds from one caption's going to the next one's coming.
 * @param {() => void} [options.onOpen] The title stands: a sound for it.
 * @param {object} [options.host=globalThis] The browser's window.
 * @returns {{ open: (film: object) => void, close: () => void, caption: (text: string | null, stillShowing?: () => boolean) => void,
 *   cardOut: () => void, afresh: () => void, showCaption: (text: string | null) => void, setCurtain: (on: boolean) => void,
 *   fade: ReturnType<typeof createSceneFade>, dispose: () => void }} `caption` changes the words after a breath, if they are `stillShowing` by
 *   then, and `showCaption` at once (a seek); `afresh` stands the card there again with no caption, as at a film's start; `fade` is the
 *   curtain of the film's own script and `setCurtain` the one it is sought behind.
 */
export function createSceneScreen({
  element,
  host = globalThis,
  mount,
  mark = () => '',
  source = () => '',
  bodyClass = 'in-scene',
  captionGap = 260,
  onOpen = () => {},
} = {}) {
  const made = element ? null : makeParts(host.document, mount ?? host.document.body),
    part = made ? name => made[name] : element;
  const say = (name, text) => {
    const at = part(name);
    if (at) at.textContent = text;
  };
  const hide = (name, on) => {
    const at = part(name);
    if (at) at.hidden = on;
  };
  return {
    open(film) {
      host.document.body.classList.add(bodyClass);
      hide('hud', true);
      hide('root', false);
      say('mark', mark(film));
      say('source', source(film));
      say('title', film.title);
      say('where', film.where ?? '');
      onOpen();
    },
    close() {
      host.document.body.classList.remove(bodyClass);
      hide('root', true);
      hide('hud', false);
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
    dispose: () => made?.root.remove(),
  };
}
