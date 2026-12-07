/**
 * The knowledge-graph page's stylesheet (`knowledge-graph-page.js`): its layout, and a dark look a world recolours by setting
 * the `--kg-*` custom properties on the page's root or above it.
 * @module
 */

/** The stylesheet's text, put in the document once by the first page made. */
export const KNOWLEDGE_GRAPH_CSS = `
.kg {
  --kg-ink: var(--kg-text, #e9e2d0);
  container-type: size; /* its own size, not the window's, says whether it is short or narrow */
  position: relative; display: flex; flex-direction: column; height: 100%; min-height: 0;
  color: var(--kg-ink); font: 13px/1.35 var(--kg-font, system-ui, sans-serif);
}
.kg-bar {
  display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; padding: 10px 14px;
  border-bottom: 1px solid var(--kg-line, rgba(140, 220, 205, 0.22));
}
.kg-find { position: relative; flex: 1 1 220px; max-width: 380px; }
.kg-find input {
  width: 100%; padding: 7px 10px 7px 30px; border-radius: 9px; font: inherit; color: var(--kg-ink);
  background: var(--kg-field, rgba(255, 255, 255, 0.06)) no-repeat 9px 50% / 14px
    url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%239fb0ab' stroke-width='2.2' stroke-linecap='round'%3E%3Ccircle cx='10.5' cy='10.5' r='6.5'/%3E%3Cpath d='M15.5 15.5L21 21'/%3E%3C/svg%3E");
  border: 1px solid var(--kg-line, rgba(140, 220, 205, 0.22)); outline: none;
}
.kg-find input:focus { border-color: var(--kg-accent, #62e6cb); }
.kg-results {
  position: absolute; z-index: 4; top: calc(100% + 4px); left: 0; right: 0; margin: 0; padding: 4px; list-style: none;
  background: var(--kg-card, #0d181c); border: 1px solid var(--kg-line, rgba(140, 220, 205, 0.22)); border-radius: 10px;
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.45); max-height: min(340px, 60cqh); overflow: auto;
}
.kg-results button, .kg-chips button {
  display: flex; align-items: center; gap: 8px; width: 100%; padding: 6px 8px; border: 0; border-radius: 7px;
  background: none; color: var(--kg-ink); font: inherit; text-align: left; cursor: pointer;
}
.kg-results button:hover, .kg-results button.on { background: var(--kg-hover, rgba(98, 230, 203, 0.12)); }
.kg-results b { font-weight: 600; flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.kg-results small, .kg-chips small { color: var(--kg-dim, #9fb0ab); white-space: nowrap; }
.kg-results .none { padding: 6px 8px; color: var(--kg-dim, #9fb0ab); }
.kg-dot { flex: none; width: 9px; height: 9px; border-radius: 50%; box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.5); }
.kg-filter { display: flex; align-items: center; gap: 6px; color: var(--kg-dim, #9fb0ab); }
.kg-filter select {
  font: inherit; color: var(--kg-ink); background: var(--kg-field, rgba(255, 255, 255, 0.06));
  border: 1px solid var(--kg-line, rgba(140, 220, 205, 0.22)); border-radius: 8px; padding: 5px 6px;
}
.kg-legend { display: flex; flex-wrap: wrap; gap: 5px; flex: 1 1 100%; }
.kg-legend button {
  display: inline-flex; align-items: center; gap: 6px; padding: 3px 9px 3px 7px; border-radius: 999px; cursor: pointer;
  font: inherit; font-size: 12px; color: var(--kg-ink); background: var(--kg-field, rgba(255, 255, 255, 0.05));
  border: 1px solid var(--kg-line, rgba(140, 220, 205, 0.22));
}
.kg-legend button small { color: var(--kg-dim, #9fb0ab); }
.kg-legend button[aria-pressed='false'] { opacity: 0.42; }
.kg-legend button[aria-pressed='false'] .kg-dot { background: transparent !important; box-shadow: inset 0 0 0 1.5px var(--kg-dim, #9fb0ab); }
.kg-stage { position: relative; flex: 1; min-height: 0; overflow: hidden; touch-action: none; cursor: grab; }
.kg-stage.dragging { cursor: grabbing; }
.kg-stage.over { cursor: pointer; }
.kg-stage canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
.kg-status {
  position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); color: var(--kg-dim, #9fb0ab);
  font-style: italic; pointer-events: none;
}
.kg-zoom { position: absolute; left: 12px; bottom: 12px; display: flex; flex-direction: column; gap: 4px; }
.kg-zoom button {
  width: 32px; height: 32px; border-radius: 8px; font: 600 16px/1 var(--kg-font, system-ui, sans-serif); cursor: pointer;
  color: var(--kg-ink); background: var(--kg-card, #0d181c); border: 1px solid var(--kg-line, rgba(140, 220, 205, 0.22));
}
.kg-zoom button:hover, .kg-legend button:hover { border-color: var(--kg-accent, #62e6cb); }
.kg-card {
  position: absolute; top: 12px; right: 12px; bottom: 12px; width: min(340px, 44%); overflow: auto; padding: 14px 16px 16px;
  background: var(--kg-card, #0d181c); border: 1px solid var(--kg-line, rgba(140, 220, 205, 0.22)); border-radius: 12px;
  box-shadow: 0 12px 40px rgba(0, 0, 0, 0.4); -webkit-user-select: text; user-select: text;
}
.kg-card .kg-x {
  position: absolute; top: 6px; right: 6px; width: 34px; height: 34px; border: 0; background: none; cursor: pointer;
  color: var(--kg-dim, #9fb0ab); font-size: 22px; line-height: 1;
}
.kg-kind { display: flex; align-items: center; gap: 7px; color: var(--kg-dim, #9fb0ab); font-size: 11.5px;
  letter-spacing: 0.06em; text-transform: uppercase; }
.kg-card h3 { margin: 6px 28px 6px 0; font: 400 22px/1.15 var(--kg-display, Georgia, serif); }
.kg-card p { margin: 0 0 10px; color: var(--kg-dim, #9fb0ab); }
.kg-open { display: inline-block; margin-bottom: 6px; color: var(--kg-accent, #62e6cb); text-decoration: none; font-weight: 600; }
.kg-open:hover { text-decoration: underline; }
.kg-opens { display: flex; flex-direction: column; align-items: flex-start; gap: 2px; margin-bottom: 6px; }
.kg-opens .kg-open { margin: 0; }
.kg-card h4 { margin: 12px 0 4px; font-size: 11.5px; font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase;
  color: var(--kg-dim, #9fb0ab); }
.kg-ties { margin: 0; padding: 0; list-style: none; }
.kg-ties li { padding: 2px 0; }
.kg-chips { display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 0 4px; }
.kg-chips button { padding: 4px 6px; }
.kg-chips button:hover { background: var(--kg-hover, rgba(98, 230, 203, 0.12)); }
.kg-chips button span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
@container (max-height: 520px) {
  .kg-bar { padding: 6px 10px; gap: 6px 10px; }
  .kg-legend { gap: 4px; }
  .kg-legend button { padding: 1px 7px 1px 6px; font-size: 11px; gap: 5px; }
  .kg-card { top: 8px; bottom: 8px; right: 8px; padding: 10px 12px; }
  .kg-card h3 { font-size: 18px; }
}
@container (max-width: 560px) {
  /* upright on a phone: the search takes the whole line, and the card rises from the bottom, under the graph's middle */
  .kg-bar { padding: 8px 10px; gap: 6px 8px; }
  .kg-find { flex-basis: 100%; max-width: none; }
  .kg-legend { gap: 4px; }
  .kg-legend button { padding: 1px 7px 1px 6px; font-size: 11px; gap: 5px; }
  .kg-card { top: auto; left: 8px; right: 8px; bottom: 8px; width: auto; max-height: 50%; padding: 10px 12px; }
  .kg-card h3 { font-size: 18px; }
}
`;

/**
 * Puts the stylesheet in a document, once.
 * @param {Document} doc
 */
export function addKnowledgeGraphStyle(doc) {
  if (doc.getElementById('kg-style')) return;
  const style = doc.createElement('style');
  style.id = 'kg-style';
  style.textContent = KNOWLEDGE_GRAPH_CSS;
  doc.head.append(style);
}

/**
 * The canvas's look as the page's `--kg-*` custom properties set it (edges, node rims, labels, their halo, the chosen ring
 * and the labels' font), with the dark defaults where a world sets none.
 * @param {{ getComputedStyle?: (element: Element) => CSSStyleDeclaration }} host
 * @param {Element} root The page's element.
 * @returns {{ edge: string, rim: string, label: string, labelDim: string, halo: string, ring: string, font: string }}
 */
export function knowledgeGraphLook(host, root) {
  const read = name => host.getComputedStyle?.(root).getPropertyValue(name).trim();
  return {
    edge: read('--kg-edge') || 'rgba(160, 200, 190, 0.16)',
    rim: read('--kg-rim') || 'rgba(6, 12, 14, 0.85)',
    label: read('--kg-text') || '#e9e2d0',
    labelDim: read('--kg-dim') || 'rgba(159, 176, 171, 0.6)',
    halo: read('--kg-halo') || 'rgba(7, 13, 16, 0.9)',
    ring: read('--kg-ring') || '#e9e2d0',
    font: `12px ${read('--kg-font') || 'system-ui, sans-serif'}`,
  };
}
