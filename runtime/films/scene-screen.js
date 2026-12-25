/**
 * What stands over the picture while a scene plays: the line that says where it comes from, its card (a number, a name and a place), the
 * caption, the dark it opens and closes with, the player's bar and the button that leaves it. As text, for a page whose markup is there
 * before any script, and one style.
 *
 * Its parts are found by their ids: `scene` round them all, `sc-book` (the line at the head), `sc-card` with `sc-num`, `sc-title` and
 * `sc-where`, `sc-cap` (for `createCaptionKeeper`), `sc-fade`, `sc-seek` (over a seek, `on` while it runs), `sc-player` (for
 * `createScenePlayerBar`) and `sc-skip`. The card goes with the class `out`, the caption comes with `on`.
 *
 * ```js
 * import { sceneScreenHtml } from 'roamwright/runtime/films/scene-screen.js';
 *
 * const markup = sceneScreenHtml({ skip: 'Leave the scene' });
 * ```
 *
 * @module
 * @level page
 * @need captions, a title card, a skip button and a player's bar over a playing scene
 */
import { escapeHtml } from '../pages/html-text.js';
import { themed } from '../pages/page-theme.js';
import { CAPTION_PLACE_CSS } from './caption-place.js';
import { SCENE_PLAYER_CSS } from './scene-player-style.js';

/** The style of a scene's screen. While the body has the class `in-scene`, messages and cards of the world behind it are not shown. */
export const SCENE_SCREEN_CSS = `
.sc-screen {
  position: fixed;
  inset: 0;
  pointer-events: none;
  z-index: 10;
}
/* where the scene comes from, over the picture for the whole of it, clear of the button that leaves it: no bar behind it, its shadow keeps it
   legible on a bright sky */
.sc-book {
  position: absolute;
  left: 50%;
  top: calc(var(--st) + 10px);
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
.sc-card span {
  display: block;
  font: 400 15px ${themed('display')};
  letter-spacing: 0.4em;
  color: ${themed('warm')};
}
.sc-card h2 {
  margin: 6px 0 4px;
  font: 400 clamp(26px, 5.4cqw, 46px) / 1.08 ${themed('display')};
  text-wrap: balance;
}
.sc-card small {
  font-size: 12px;
  letter-spacing: 0.2em;
  text-transform: uppercase;
  color: ${themed('dim')};
}
${CAPTION_PLACE_CSS}
/* as wide as its words, on a light veil, so that the scene shows round and through it; the shadow keeps the words legible */
.sc-cap {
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
.sc-cap:not(.cap-move) {
  transition:
    opacity 0.28s,
    top 0.3s;
}
.sc-cap.cap-snap {
  transition: opacity 0.28s;
}
@container page (max-height: 480px) {
  .sc-cap {
    padding: 6px 14px;
    font-size: 14.5px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .sc-cap:not(.cap-move) {
    transition: none;
  }
}
.sc-cap.on {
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
  right: calc(var(--sr) + 12px);
  top: calc(var(--st) + 10px);
  pointer-events: auto;
  z-index: 2;
}
${SCENE_PLAYER_CSS}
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
.sc-screen:has(.spb-bar:not(.idle, [hidden])) .sc-cap:not([data-place='top']) {
  top: calc(100cqh - var(--sb) - 48px);
}
body.in-scene :is(.pg-toast, .ic-card) {
  display: none;
}
`;

/**
 * The screen of a scene as HTML, hidden until one plays.
 *
 * @param {object} [options]
 * @param {string} [options.skip='Skip'] What leaves the scene says.
 * @param {string} [options.skipNote='Skip the scene (Esc)'] And as a pointer rests on it.
 * @param {string} [options.player='Scene player'] The bar's name for a screen reader.
 * @returns {string}
 */
export function sceneScreenHtml({ skip = 'Skip', skipNote = 'Skip the scene (Esc)', player = 'Scene player' } = {}) {
  return `<div id="scene" class="sc-screen" hidden>
  <p id="sc-book" class="sc-book"></p>
  <div id="sc-card" class="sc-card">
    <span id="sc-num"></span>
    <h2 id="sc-title"></h2>
    <small id="sc-where"></small>
  </div>
  <p id="sc-cap" class="sc-cap" aria-live="polite"></p>
  <div id="sc-fade" class="sc-fade" aria-hidden="true"></div>
  <div id="sc-seek" class="sc-seek" aria-hidden="true"></div>
  <div id="sc-player" class="spb-bar" role="group" aria-label="${escapeHtml(player)}"></div>
  <button id="sc-skip" class="pg-button pg-small sc-skip" title="${escapeHtml(skipNote)}">${escapeHtml(skip)}<span class="pg-key"> · Esc</span></button>
</div>
`;
}
