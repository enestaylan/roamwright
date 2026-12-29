/**
 * Lazy-injected scoped stylesheet for the floating world search box and arrival banner.
 * Uses no backdrop blur or blend modes over the 3D scene; it has the page's look (`runtime/pages/page-theme.js`), or one of its own by `--ws-*`
 * custom properties.
 *
 * ```js
 * addWorldSearchStyle(document);
 * ```
 *
 * @level page
 * @need the look of the search box over a world
 * @module
 */
import { addPageStyle, themed } from '../pages/page-theme.js';

/** Default stylesheet injected once on first open; themed through `--ws-*` custom properties. */
export const WORLD_SEARCH_CSS = `
.ws-box[hidden],
.ws-box [hidden],
.ws-banner[hidden],
.ws-banner [hidden],
.ws-open[hidden] {
  display: none !important;
}
/* the search's own button is like those of the page's column (page-buttons.js), which then begins under it */
.ws-open {
  position: fixed;
  z-index: 16;
  left: calc(var(--sl, env(safe-area-inset-left, 0px)) + 10px);
  top: calc(var(--st, env(safe-area-inset-top, 0px)) + 10px);
  display: grid;
  place-items: center;
  width: var(--pb-size, 30px);
  height: var(--pb-size, 30px);
  padding: 0;
  border: 1px solid var(--ws-line, ${themed('line')});
  border-radius: 7px;
  background: var(--ws-panel, ${themed('paper')});
  color: var(--ws-text, ${themed('text')});
  cursor: pointer;
}
.ws-open:hover,
.ws-open.on {
  color: var(--ws-accent, ${themed('accent')});
}
.ws-open svg {
  width: 16px;
  height: 16px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.6;
  stroke-linecap: round;
}
:has(> .ws-open) > .pb-list {
  --pb-top: calc(10px + var(--pb-size, 30px) + var(--pb-gap, 6px));
}
.ws-box {
  --ws-row-h: 36px;
  position: fixed;
  z-index: 25;
  left: calc(var(--sl, 0px) + 48px);
  top: calc(var(--st, 0px) + 10px);
  width: min(350px, calc(100cqw - var(--sl, 0px) - var(--sr, 0px) - 62px));
  max-height: calc(100cqh - var(--st, 0px) - var(--sb, 0px) - 20px);
  display: flex;
  flex-direction: column;
  background: var(--ws-panel, ${themed('paper')});
  border: 1px solid var(--ws-line, ${themed('line')});
  border-radius: 12px;
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.5);
  color: var(--ws-text, ${themed('text')});
  font: 13px/1.35 var(--ws-font, ${themed('font')});
  overflow: hidden;
  pointer-events: auto;
  -webkit-user-select: text;
  user-select: text;
}
.ws-head {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 10px;
  border-bottom: 1px solid var(--ws-line, ${themed('line')});
  flex-shrink: 0;
}
.ws-input {
  flex: 1;
  min-width: 0;
  padding: 6px 10px 6px 28px;
  border-radius: 8px;
  border: 1px solid var(--ws-line, ${themed('line')});
  background: var(--ws-field, rgba(255, 255, 255, 0.06)) no-repeat 8px 50% / 14px
    url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%239fb0ab' stroke-width='2' stroke-linecap='round'%3E%3Ccircle cx='10.5' cy='10.5' r='6.5'/%3E%3Cpath d='M15.5 15.5L21 21'/%3E%3C/svg%3E");
  color: var(--ws-text, ${themed('text')});
  font: inherit;
  outline: none;
}
.ws-input:focus {
  outline: none; /* over a page's own ring, which would be a second one */
  border-color: var(--ws-accent, ${themed('accent')});
}
.ws-input::-webkit-search-cancel-button {
  display: none;
}
.ws-close {
  flex: none;
  width: 28px;
  height: 28px;
  border-radius: 7px;
  border: 1px solid transparent;
  background: none;
  color: var(--ws-dim, ${themed('dim')});
  font: 400 18px/1 var(--ws-font, ${themed('font')});
  display: grid;
  place-items: center;
  padding: 0;
  cursor: pointer;
}
.ws-close:hover {
  color: var(--ws-text, ${themed('text')});
  border-color: var(--ws-line, ${themed('line')});
}
.ws-empty {
  padding: 8px 12px 4px;
  color: var(--ws-dim, ${themed('dim')});
  font-size: 12px;
  flex-shrink: 0;
}
.ws-empty strong {
  color: var(--ws-text, ${themed('text')});
  font-weight: 600;
}
.ws-list {
  list-style: none;
  margin: 0;
  padding: 4px;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  max-height: calc(8 * var(--ws-row-h) + 8px);
  min-height: 0;
}
.ws-more {
  flex: none;
  padding: 5px 14px 7px;
  border-top: 1px solid var(--ws-line, ${themed('line')});
  color: var(--ws-dim, ${themed('dim')});
  font-size: 12px;
  text-align: center;
  cursor: pointer;
}
.ws-more[hidden] {
  display: none;
}
.ws-list li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  min-height: var(--ws-row-h);
  padding: 5px 9px;
  border-radius: 7px;
  cursor: pointer;
  -webkit-user-select: none;
  user-select: none;
}
.ws-list li:hover,
.ws-list li[aria-selected='true'] {
  background: var(--ws-hover, ${themed('button')});
}
.ws-list li[aria-selected='true'] .ws-name {
  color: var(--ws-accent, ${themed('accent')});
}
.ws-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 600;
  color: var(--ws-text, ${themed('text')});
}
.ws-meta {
  flex: none;
  display: flex;
  align-items: baseline;
  gap: 7px;
  font-size: 11.5px;
  color: var(--ws-dim, ${themed('dim')});
  white-space: nowrap;
}
.ws-kind {
  padding: 1px 6px;
  border-radius: 999px;
  border: 1px solid var(--ws-line, ${themed('line')});
  background: rgba(255, 255, 255, 0.04);
  font-size: 10.5px;
  letter-spacing: 0.02em;
}
.ws-count {
  font-variant-numeric: tabular-nums;
}
.ws-live {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
.ws-banner {
  position: fixed;
  z-index: 16;
  left: 50%;
  /* at the very foot of the page, just above a phone's own bar */
  bottom: max(5px, calc(var(--sb, 0px) - 8px));
  transform: translateX(-50%);
  max-width: min(520px, calc(100cqw - var(--sl, 0px) - var(--sr, 0px) - 24px));
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 7px 10px 7px 14px;
  border-radius: 999px;
  background: var(--ws-panel, ${themed('paper')});
  border: 1px solid var(--ws-line, ${themed('line')});
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45);
  color: var(--ws-text, ${themed('text')});
  font: 13px/1.3 var(--ws-font, ${themed('font')});
  pointer-events: auto;
}
.ws-banner-text {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ws-banner-next {
  flex: none;
  padding: 4px 11px;
  border-radius: 999px;
  border: 1px solid var(--ws-accent, ${themed('accent')});
  background: ${themed('button')};
  color: var(--ws-accent, ${themed('accent')});
  font: 600 12px/1.2 var(--ws-font, ${themed('font')});
  cursor: pointer;
}
.ws-banner-next:hover {
  background: ${themed('lit')};
}
.ws-banner-close {
  flex: none;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  border: 0;
  background: none;
  color: var(--ws-dim, ${themed('dim')});
  font: 400 17px/1 var(--ws-font, ${themed('font')});
  display: grid;
  place-items: center;
  padding: 0;
  cursor: pointer;
}
.ws-banner-close:hover {
  color: var(--ws-text, ${themed('text')});
}
@container page (max-height: 480px) {
  .ws-box {
    --ws-row-h: 32px;
    top: calc(var(--st, 0px) + 8px);
    left: calc(var(--sl, 0px) + 46px);
    width: min(330px, calc(100cqw - var(--sl, 0px) - var(--sr, 0px) - 60px));
    max-height: calc(100cqh - var(--st, 0px) - var(--sb, 0px) - var(--kb, 0px) - 16px);
  }
  .ws-head {
    padding: 6px 8px;
  }
  .ws-banner {
    padding: 5px 8px 5px 12px;
    font-size: 12px;
  }
}
`;

/**
 * Puts the search's style into the page, once.
 *
 * @param {Document} doc Target document.
 */
export const addWorldSearchStyle = doc => addPageStyle(doc, 'ws-style', WORLD_SEARCH_CSS);
