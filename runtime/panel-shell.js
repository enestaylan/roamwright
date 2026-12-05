/**
 * Generic overlay panel shell: mutually exclusive open/toggle/close of sheets, input clearing,
 * pointer-lock release, backdrop/close-button dismissal, and scroll-to-row positioning.
 * Worker-safe: DOM elements and host enter via parameters.
 * @module
 */

/**
 * Scrolls `scroller` so that descendant `row` sits `marginTop` pixels below the top of the scroller.
 *
 * @param {HTMLElement | null} scroller Scroll container element.
 * @param {HTMLElement | null} row Descendant element to reveal.
 * @param {number} [marginTop=60] Pixels of context kept visible above `row`.
 */
export function scrollItemIntoView(scroller, row, marginTop = 60) {
  if (!scroller || !row) return;
  let top = 0;
  for (let el = row; el && el !== scroller.offsetParent; el = el.offsetParent) top += el.offsetTop;
  scroller.scrollTop = top - scroller.offsetTop - marginTop;
}

/**
 * Creates a mutually exclusive panel shell controller.
 *
 * @param {object} options
 * @param {() => boolean} options.canOpen Returns true when panels may open (e.g. play mode).
 * @param {() => string | null} options.getActive Returns the active panel id, or null.
 * @param {(id: string | null) => void} options.setActive Sets the active panel id.
 * @param {(id: string) => HTMLElement | null} options.getElement Resolves a panel id to its sheet element.
 * @param {() => void} [options.onBeforeOpen] Called before a panel opens (e.g. clear keys, hide cards).
 * @param {(id: string) => void} [options.onOpen] Called right before unhiding the panel element.
 * @param {(id: string) => void} [options.onAfterOpen] Called immediately after unhiding the panel element.
 * @param {() => void} [options.onClose] Called after closing a panel (e.g. return focus to canvas).
 * @param {object} [options.host=globalThis] Host exposing `document`.
 * @returns {{ open: (id: string) => void, close: () => void, bindDismiss: (panels: Iterable<HTMLElement>) => () => void }}
 */
export function createPanelShell({
  canOpen,
  getActive,
  setActive,
  getElement,
  onBeforeOpen = () => {},
  onOpen = () => {},
  onAfterOpen = () => {},
  onClose = () => {},
  host = globalThis,
}) {
  const doc = host.document;

  function close() {
    const active = getActive();
    if (!active) return;
    const el = getElement(active);
    if (el) el.hidden = true;
    setActive(null);
    onClose();
  }

  function open(id) {
    if (!canOpen()) return;
    if (getActive() === id) {
      close();
      return;
    }
    close();
    onBeforeOpen();
    setActive(id);
    if (doc?.pointerLockElement) doc.exitPointerLock();
    onOpen(id);
    const el = getElement(id);
    if (el) el.hidden = false;
    onAfterOpen(id);
  }

  function bindDismiss(panels) {
    const cleanups = [];
    for (const panel of panels) {
      const onClick = e => {
        if (e.target === panel || e.target?.closest?.('[data-close]')) close();
      };
      panel.addEventListener('click', onClick);
      cleanups.push(() => panel.removeEventListener('click', onClick));
    }
    return () => {
      for (const off of cleanups) off();
    };
  }

  return { open, close, bindDismiss };
}
