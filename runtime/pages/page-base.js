/**
 * The ground every page round a world stands on: the picture fills it, nothing scrolls or zooms, lengths are measured from the page and not
 * from the screen (`cqw`, `cqh`), so that a page turned on its side for a phone keeps its layout, and the edges a notch or a bar takes are
 * told as `--st`, `--sr`, `--sb` and `--sl`. The classes of the body it answers to (`turned`, `framed`, `side-clear`) are those of
 * `createStageFrame`.
 *
 * ```js
 * import { PAGE_BASE_CSS } from 'roamwright/runtime/pages/page-base.js';
 * import { addPageStyle } from 'roamwright/runtime/pages/page-theme.js';
 *
 * addPageStyle(document, 'pg-style', PAGE_BASE_CSS);
 * ```
 *
 * @module
 * @level page
 */
import { themed } from './page-theme.js';

/** The style of a button that says what it does (`pg-button`, `pg-small`) and of the key named beside it (`pg-key`), which `PAGE_BASE_CSS` has. */
export const PAGE_BUTTON_CSS = /* @__PURE__ */ (() => `
.pg-button {
  padding: 9px 16px;
  border-radius: 999px;
  border: 1px solid ${themed('accent')};
  background: ${themed('button')};
  color: ${themed('text')};
  font: 600 13px ${themed('font')};
  letter-spacing: 0.05em;
  white-space: nowrap;
}
.pg-button:hover {
  background: ${themed('lit')};
}
.pg-button.pg-small {
  padding: 6px 12px;
  font-size: 12px;
}
/* a key named beside what it does is for those who have a keyboard */
body:is(.touch, .handheld) .pg-key,
body.handheld .ws-banner-key {
  display: none;
}
@media (hover: none), (pointer: coarse) {
  .pg-key {
    display: none;
  }
}
`)();

/** The style of the page itself. */
export const PAGE_BASE_CSS = /* @__PURE__ */ (() => `
:root {
  color-scheme: dark;
  --st: env(safe-area-inset-top, 0px);
  --sb: env(safe-area-inset-bottom, 0px);
  --sl: env(safe-area-inset-left, 0px);
  --sr: env(safe-area-inset-right, 0px);
}
* {
  box-sizing: border-box;
}
body {
  container: page / size;
}
/* no pinch or double-tap zoom: scrolling a list is the only gesture the browser handles itself */
html {
  touch-action: pan-x pan-y;
  /* an iPhone enlarges the text of blocks wider than its screen, which every block of a turned page is */
  -webkit-text-size-adjust: 100%;
  text-size-adjust: 100%;
}
html,
body {
  height: 100%;
  margin: 0;
  padding: 0;
  background: ${themed('ink')};
  color: ${themed('text')};
  font-family: ${themed('font')};
  font-size: 14px;
  overflow: hidden;
  overscroll-behavior: none;
  -webkit-user-select: none;
  user-select: none;
  -webkit-tap-highlight-color: transparent;
}
/* What is read can be selected and copied: each part says so of its own text. The world, a map's canvas and the buttons cannot, so that a
   drag to look or to pan selects nothing. */
canvas,
button {
  -webkit-user-select: none;
  user-select: none;
}
[hidden] {
  display: none !important;
}
body.turned {
  position: fixed;
  left: 0;
  top: 0;
  transform-origin: 0 0;
  transform: rotate(90deg) translateY(-100%);
  --sl: env(safe-area-inset-top, 0px);
  --sr: env(safe-area-inset-bottom, 0px);
  --st: env(safe-area-inset-right, 0px);
  --sb: env(safe-area-inset-left, 0px);
}
/* a page laid out wider than its window is framed to the window: the transform makes the body the frame its fixed parts are placed in, as
   it does on a turned page */
body.framed {
  position: fixed;
  left: 0;
  top: 0;
  transform: translate(0, 0);
}
/* the browser already keeps the page clear of the notch and the home bar, so nothing stands in again */
body.side-clear {
  --sl: 0px;
  --sr: 0px;
}
canvas.wd-canvas {
  position: fixed;
  inset: 0;
  display: block;
  width: 100%;
  height: 100%;
  touch-action: none;
  outline: none;
}
button {
  font: inherit;
  color: inherit;
  cursor: pointer;
}
button:focus-visible,
input:focus-visible,
select:focus-visible {
  outline: 2px solid ${themed('accent')};
  outline-offset: 2px;
}
${PAGE_BUTTON_CSS}
/* the dark, or the picture, drawn over the page while the visitor is moved (createCurtain) */
.pg-curtain {
  position: fixed;
  inset: 0;
  z-index: 15;
  opacity: 0;
  pointer-events: none;
  background: var(--pg-curtain, ${themed('ink')}) center / cover no-repeat;
  transition: opacity 0.4s;
}
/* a short message, which comes and goes at the foot of the world */
.pg-toast {
  position: fixed;
  left: 50%;
  bottom: calc(var(--sb) + 150px);
  transform: translateX(-50%);
  max-width: min(88cqw, 440px);
  padding: 9px 14px;
  border-radius: 10px;
  background: ${themed('paper')};
  border: 1px solid ${themed('line')};
  font-size: 13px;
  text-align: center;
  pointer-events: none;
  opacity: 0;
  transition: opacity 0.35s;
}
.pg-toast.show {
  opacity: 1;
}
/* one that offers something to press, over an open panel too */
.pg-toast.show:has(button) {
  z-index: 21;
  pointer-events: auto;
}
.pg-toast button {
  margin: 6px 0 0 8px;
  padding: 8px 14px;
  border: 1px solid ${themed('line')};
  border-radius: 8px;
  background: none;
}
/* a card open at the foot of the page covers its place: it goes to the head of the page meanwhile, under the place's name */
body:has(.ic-card:not([hidden])) .pg-toast {
  top: calc(var(--st) + 96px);
  bottom: auto;
}
@container page (max-height: 480px) {
  /* clear of what stands at the head of a short page */
  .pg-toast {
    bottom: calc(var(--sb) + 12px);
  }
  body:has(.ic-card:not([hidden])) .pg-toast {
    top: calc(var(--st) + 76px); /* under the name of the place */
  }
  /* the line that says where a search has led has the foot of the page: the message goes above it, and a card open there covers both */
  body:has(.ws-banner:not([hidden])) .pg-toast {
    bottom: calc(var(--sb) + 56px);
  }
}
body:has(.ic-card:not([hidden])) .ws-banner {
  visibility: hidden;
}
`)();
