/**
 * The card that says who or what a visitor has pressed: a name, a line under it, a tag in a colour, a portrait that may come later, some
 * words, and buttons (go there, read on). It goes by itself after a while.
 *
 * ```js
 * const card = createInfoCard();
 * card.show({ of: 'miller', name: 'Old Peer', sub: 'The miller', tag: { text: 'Millfolk', color: '#d9a441' }, text: 'He sleeps by day.' });
 * card.update(1 / 60); // each frame
 * ```
 *
 * @level page
 * @need a card that says who or what I pressed
 * @module
 */
import { addPageStyle, pageElement, themed } from './page-theme.js';

const STAYS = 12, // seconds, unless the card says otherwise
  RETOLD = 0.5; // seconds between two readings of a tag that changes

const CARD = '[role="dialog"]:has(> h3)';
/**
 * Where the card's parts are, as selectors, for what looks at a page from outside: a check in a browser, or a page's own style. They go by
 * what each part is to a screen reader, whatever id or class it has, so that one check reads two builds of a page alike.
 *
 * ```js
 * await page.locator(INFO_CARD_PARTS.close).click();
 * await page.locator(INFO_CARD_PARTS.act('read')).click();
 * ```
 */
export const INFO_CARD_PARTS = Object.freeze({
  card: CARD,
  /** The card while it is up. */
  shown: `${CARD}:not([hidden])`,
  name: `${CARD} > h3`,
  close: `${CARD} > [aria-label]`,
  /** One of the card's buttons, by its name among the `acts` of {@link createInfoCard}. */
  act: id => `${CARD} > [data-act="${id}"]`,
});

/** The style of the card, put into the page once. */
export const INFO_CARD_CSS = `
.ic-card {
  position: fixed;
  z-index: 6;
  left: 50%;
  bottom: calc(var(--sb, env(safe-area-inset-bottom, 0px)) + 20px);
  transform: translateX(-50%);
  display: flow-root;
  width: max-content;
  max-width: min(92cqw, var(--ic-widest, 460px));
  padding: 7px 12px 8px;
  border: 1px solid ${themed('line')};
  border-radius: 10px;
  background: ${themed('paper')};
  color: ${themed('text')};
  font: 14px/normal ${themed('font')};
  overflow-wrap: anywhere;
  -webkit-user-select: text;
  user-select: text;
}
.ic-card[hidden],
.ic-card [hidden] {
  display: none;
}
/* The name, what it is and its tag run on one line, and wrap only where they must. */
.ic-card h3 {
  display: inline;
  margin: 0 8px 0 0;
  font: 400 16px/1.3 ${themed('display')};
  letter-spacing: 0.01em;
}
.ic-sub {
  display: inline;
  margin-right: 8px;
  color: ${themed('dim')};
  font-size: 11.5px;
  letter-spacing: 0.02em;
}
.ic-tag {
  display: inline-block;
  padding: 1px 7px;
  border: 1px solid;
  border-radius: 999px;
  color: ${themed('accent')};
  font-size: 10px;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}
.ic-card p {
  margin: 3px 0 0;
  font-size: 12.5px;
  line-height: 1.4;
  text-wrap: pretty;
}
.ic-card :is(p, .ic-sub):empty {
  display: none;
}
.ic-face {
  float: left;
  width: 44px;
  height: 44px;
  margin: 0 10px 2px 0;
  border: 1.5px solid ${themed('line')};
  border-radius: 50%;
  background: radial-gradient(circle at 50% 35%, #35424a, #0e1519 75%);
  object-fit: cover;
}
.ic-close {
  float: right;
  width: 26px;
  height: 26px;
  margin: -3px -7px 0 6px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: ${themed('dim')};
  font: 18px/1 ${themed('font')};
  cursor: pointer;
}
.ic-close:hover {
  color: ${themed('text')};
  background: rgba(255, 255, 255, 0.06);
}
.ic-act {
  margin: 6px 8px 0 0;
  padding: 4px 11px;
  border: 1px solid ${themed('accent')};
  border-radius: 999px;
  background: ${themed('button')};
  color: ${themed('text')};
  font: 600 11.5px ${themed('font')};
  letter-spacing: 0.05em;
  white-space: nowrap;
  cursor: pointer;
}
.ic-act:hover {
  background: ${themed('lit')};
}
.ic-act.ic-quiet {
  border-color: ${themed('line')};
  background: transparent;
}
.ic-key {
  display: inline-block;
  margin: 0 8px 0 1px;
  padding: 1px 7px 2px;
  border: 1px solid ${themed('line')};
  border-bottom-width: 2px;
  border-radius: 5px;
  color: ${themed('dim')};
  font: 600 11px/1.5 ${themed('font')};
  letter-spacing: 0.06em;
  text-transform: uppercase;
  vertical-align: middle;
}
@media (hover: none) and (pointer: coarse) {
  .ic-card {
    --ic-widest: 344px;
  }
  .ic-close {
    width: 44px;
    height: 44px;
    margin: -5px -8px 0 6px;
    font-size: 26px;
    color: ${themed('text')};
    background: rgba(255, 255, 255, 0.1);
  }
  .ic-key {
    display: none;
  }
}
`;

/**
 * Makes the card, put away.
 *
 * @param {object} [options]
 * @param {Record<string, string | { text: string, key?: string, isQuiet?: boolean }>} [options.acts] The buttons it can have, by a name of
 *   the page's own: what stands on each, the key that presses it too, and whether it stands back beside another.
 * @param {number} [options.stays=12] Seconds it stays, unless a card says otherwise.
 * @param {() => void} [options.onHide] Called when it goes, by itself or not.
 * @param {string} [options.id] The element's id, for a page's own style.
 * @param {string} [options.closeLabel='Close']
 * @param {HTMLElement} [options.mount] What it is put into; the page's body unless given.
 * @param {Document} [options.doc]
 * @returns {{ element: HTMLElement, show: (card: object) => void, hide: () => void, update: (seconds: number) => void, of: () => any,
 *   isShown: () => boolean, act: (id: string) => boolean, dispose: () => void }} `show` takes `name`, and if there are any `sub`,
 *   `tag: { text, color }` (a `text` that is a function is asked again while the card is up: how far off it is, whether one is there), `text`, `face` (a picture's address, or a function that finds one: `(isStillShown) => Promise<string | null>`),
 *   `acts` (what each button does; one that does nothing is not shown), `seconds`, and `of`, whatever says whose card it is. `of()` gives
 *   that back while the card is up; `act` presses a button, and says whether it was there to press.
 */
export function createInfoCard({
  acts = {},
  stays = STAYS,
  onHide = () => {},
  id = '',
  closeLabel = 'Close',
  doc = globalThis.document,
  mount = doc.body,
} = {}) {
  addPageStyle(doc, 'ic-style', INFO_CARD_CSS);
  const make = (tag, given, ...children) => pageElement(doc, tag, given, ...children),
    name = make('h3'),
    sub = make('div', { className: 'ic-sub' }),
    tag = make('span', { className: 'ic-tag' }),
    text = make('p'),
    face = make('img', { className: 'ic-face', alt: '', hidden: true }),
    close = make('button', { className: 'ic-close', type: 'button', textContent: '×', 'aria-label': closeLabel }),
    buttons = Object.entries(acts).map(([act, given]) => {
      const { text: words, key, isQuiet } = typeof given === 'string' ? { text: given } : given;
      return {
        act,
        button: make('button', { className: `ic-act${isQuiet ? ' ic-quiet' : ''}`, type: 'button', textContent: words, data: { act } }),
        hint: key ? make('kbd', { className: 'ic-key', textContent: key, 'aria-hidden': 'true' }) : null,
      };
    }),
    element = make(
      'div',
      { className: 'ic-card', id, role: 'dialog', hidden: true },
      ...[close, face, name, sub, tag, text],
      ...buttons.flatMap(({ button, hint }) => [button, hint]),
    );
  mount.append(element);
  let shown = null, // the card that is up: a portrait that comes late asks whether its own still is
    left = 0,
    untilRetold = 0;

  function tellTag() {
    const told = shown.tag?.text ?? '',
      words = typeof told === 'function' ? told() : told;
    if (tag.textContent !== words) tag.textContent = words;
    untilRetold = typeof told === 'function' ? RETOLD : Infinity;
  }
  function hide() {
    if (!shown) return;
    element.hidden = true;
    shown = null;
    onHide();
  }
  // A person may have several looks, each with a card and a portrait of its own: one that comes after its card has gone is dropped.
  async function showFace(card) {
    face.hidden = true;
    face.removeAttribute('src');
    if (!card.face) return;
    const isStillShown = () => shown === card,
      picture = typeof card.face === 'function' ? await card.face(isStillShown) : card.face;
    if (!picture || !isStillShown()) return;
    face.src = picture;
    face.hidden = false;
  }
  for (const { act, button } of buttons)
    button.addEventListener('click', () => {
      const does = shown?.acts?.[act];
      hide();
      does?.();
    });
  close.addEventListener('click', hide);

  return {
    element,
    hide,
    show(card) {
      shown = card;
      left = card.seconds ?? stays;
      name.textContent = card.name;
      element.setAttribute('aria-label', card.name);
      sub.textContent = card.sub ?? '';
      tag.hidden = !card.tag;
      tellTag();
      tag.style.color = tag.style.borderColor = card.tag?.color ?? '';
      text.textContent = card.text ?? '';
      for (const { act, button, hint } of buttons) {
        button.hidden = !card.acts?.[act];
        if (hint) hint.hidden = button.hidden;
      }
      element.hidden = false;
      void showFace(card);
    },
    update(seconds) {
      if (!shown) return;
      if ((left -= seconds) <= 0) hide();
      else if ((untilRetold -= seconds) <= 0) tellTag();
    },
    of: () => shown?.of ?? null,
    isShown: () => shown !== null,
    act(id) {
      if (!shown?.acts?.[id]) return false;
      buttons.find(({ act }) => act === id)?.button.click();
      return true;
    },
    dispose: () => element.remove(),
  };
}
