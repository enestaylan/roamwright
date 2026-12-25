/**
 * The panels of a page, told as rows and opened by name: one open at a time, the open one shut by asking for it again, and what a page puts
 * away first or does as one opens said once for all of them. Each stands in the frame of `runtime/pages/panel-frame.js`, and what is in it is the
 * caller's.
 *
 * ```js
 * const panels = createPanelGroup({ panels: [{ id: 'notes', title: 'Notes' }, { id: 'atlas', title: 'Atlas', size: 'wide' }] });
 * panels.frame('notes').body.append('The last boat goes at dusk.');
 * panels.toggle('notes');
 * ```
 *
 * @level page
 * @need several panels, of which one is open at a time
 * @module
 */
import { checkRows } from '../kinds/check-rows.js';
import { createPanelFrame } from './panel-frame.js';

/**
 * Makes the panels, all shut.
 *
 * @param {object} options
 * @param {ReadonlyArray<{ id: string, title: string, sub?: string, wide?: boolean, tabbed?: boolean, bare?: boolean, buttons?:
 *   HTMLElement[] }>} options.panels Their names here, what `createPanelFrame` takes for each, and the page's own buttons that open it.
 * @param {(id: string) => string} [options.elementId] The id of a panel's element; none unless given.
 * @param {() => boolean} [options.mayOpen] Whether the page has room for a panel just now (not while a film plays).
 * @param {(id: string) => void} [options.onBeforeOpen] Called before one opens: the keys that are held go, a card is put away.
 * @param {(id: string | null) => void} [options.onChange] Called with the panel that is open now, or null.
 * @param {() => void} [options.onClose] Called once one has shut.
 * @param {boolean} [options.keepKeys=true] As `createPanelFrame` has it.
 * @param {object} [options.host=globalThis] The browser's window.
 * @param {HTMLElement} [options.mount] What they are put into; the page's body unless given.
 * @returns {{ toggle: (id: string) => void, close: () => void, active: () => string | null, frame: (id: string) => object,
 *   whenOpens: (id: string, act: () => void) => void, beforeAny: (act: (id: string) => void) => void, dispose: () => void }} `toggle` opens a
 *   panel, or shuts it where it is open; `frame` is what stands round it; `whenOpens` and `beforeAny` are for the modules that own what is in
 *   a panel, or what has to go before one opens.
 * @throws {TypeError} For a row without its id or its title, and for a panel that is not there.
 */
export function createPanelGroup({
  panels,
  elementId = () => '',
  mayOpen = () => true,
  onBeforeOpen = () => {},
  onChange = () => {},
  onClose = () => {},
  keepKeys = true,
  host = globalThis,
  mount = host.document.body,
}) {
  checkRows('createPanelGroup', 'panels', panels, { id: 'text', title: 'text' });
  const opening = new Map(),
    before = [onBeforeOpen];
  let active = null;
  const frames = new Map(
    panels.map(({ id, buttons, ...given }) => [
      id,
      createPanelFrame({
        ...given,
        ...{ id: elementId(id), keepKeys, host, mount },
        onOpen() {
          onChange((active = id));
          opening.get(id)?.();
        },
        onClose() {
          onChange((active = null));
          onClose();
        },
      }),
    ]),
  );
  function frame(id) {
    const found = frames.get(id);
    if (!found) throw new TypeError(`createPanelGroup: there is no panel "${id}", only: ${[...frames.keys()].join(', ')}`);
    return found;
  }
  function toggle(id) {
    const wanted = frame(id);
    if (!mayOpen()) return;
    if (wanted.isOpen()) return wanted.close();
    for (const act of before) act(id);
    wanted.open();
  }
  for (const { id, buttons = [] } of panels) for (const button of buttons) button.addEventListener('click', () => toggle(id));
  return {
    frame,
    toggle,
    active: () => active,
    close: () => active && frame(active).close(),
    whenOpens: (id, act) => void opening.set(id, act),
    beforeAny: act => void before.push(act),
    dispose() {
      for (const each of frames.values()) each.dispose();
    },
  };
}
