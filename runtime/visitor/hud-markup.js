/**
 * What a visitor has at the edges of the view while they walk or fly: the compass and the name of the place at the head, the column of
 * buttons at the left, the small map and the quality at the right, the stick and the two buttons to rise and sink on a touched screen, the
 * keys in a corner, the cross-hair, the waypoint, the ways out of a place and back from a journey, a short message and a box of numbers. All
 * of it as text, for a page whose markup is there before any script, and one style.
 *
 * Its parts are found by their ids, which `createCompassStrip`, `createHudFrame`, `createHudRoom`, `createWorldControls`, `createWayBack` and
 * `createMinimap` are given by the page: `hud` round them all, `compass` and `compass-strip`, `locname` with `loc-at` and `loc-way`, `btns`,
 * `joy-hint`, `keys`, `joy` with `joy-knob`, `flybtns` with `b-up` and `b-down`, `cross`, `objective`, `b-leave`, `b-back`, `wp`, `quality`
 * with `q-now` and `q-own`, `minimap`; and beside it `toast`, `fade`, and `debug` with `debug-c` and `debug-t`.
 *
 * ```js
 * import { hudHtml } from 'roamwright/runtime/visitor/hud-markup.js';
 * import { PAGE_ICONS } from 'roamwright/runtime/pages/page-buttons.js';
 *
 * const markup = hudHtml({ buttons: [{ id: 'b-map', name: 'Map', key: 'M', icon: PAGE_ICONS.map }] });
 * ```
 *
 * @module
 * @level page
 * @need a compass, a small map, buttons and a stick at the edges of the view, there before any script
 */
import { escapeHtml } from '../pages/html-text.js';
import { PAGE_ICONS, pageButtonHtml, pageButtonsHtml } from '../pages/page-buttons.js';
import { themed, themedShare } from '../pages/page-theme.js';
import { COMPASS_CSS } from './compass-strip.js';
import { TOUCH_CONTROLS_CSS } from './world-controls.js';

/** The style of the edges of the view. `--hd-map` is how wide the small map is, which what stands under it is measured from. */
export const HUD_CSS = `
.hd-view {
  position: fixed;
  inset: 0;
  pointer-events: none;
}
.hd-view > * {
  pointer-events: auto;
}
${COMPASS_CSS}
/* where the visitor stands, and out on the land how far and which way from the nearest place of note */
.hd-place {
  position: absolute;
  top: calc(var(--st) + 36px);
  left: 50%;
  transform: translateX(-50%);
  padding: 16px 20px; /* room for the soft shadow: cut off at the letters it drew a grey box about them */
  max-width: calc(100cqw - 2 * var(--hd-map) - 80px); /* clear of the buttons and the small map */
  overflow: hidden;
  text-overflow: ellipsis;
  pointer-events: none;
  font: italic 15px/1.2 ${themed('display')};
  letter-spacing: 0.04em;
  /* a close dark edge as well as the soft one: over a bright sky the soft shadow alone let the name fade away */
  text-shadow:
    0 0 2px rgba(0, 0, 0, 0.95),
    0 1px 4px #000,
    0 0 14px rgba(0, 0, 0, 0.85);
  white-space: nowrap;
  transition: opacity 0.5s;
}
.hd-way {
  font: 500 11.5px ${themed('font')};
  letter-spacing: 0.02em;
}
.hd-way:not(:empty)::before {
  content: '·';
  margin: 0 0.5em;
}
.hd-view .pb-list {
  position: absolute;
  z-index: auto;
}
${TOUCH_CONTROLS_CSS}
.hd-cross {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 6px;
  height: 6px;
  margin: -3px 0 0 -3px;
  border-radius: 50%;
  border: 1px solid ${themedShare('text', 80)};
  pointer-events: none;
}
/* the keys and the mouse, named in a corner of the world for those who have them; a touched screen has its stick */
.hd-keys {
  position: absolute;
  left: calc(var(--sl) + 10px); /* under the column of buttons, which ends well above it on a page this tall */
  bottom: calc(var(--sb) + 10px);
  /* a layer of its own, for the same reason as the buttons': it changes only with the layout */
  will-change: transform;
  pointer-events: none;
}
body.touch .hd-keys,
body:has(.ic-card:not([hidden])) .hd-keys {
  display: none; /* a card at the foot of a narrow page would meet it */
}
/* on a short page it would meet the small map's numbers and the card: it is left out */
@container page (max-height: 560px) {
  .hd-keys {
    display: none;
  }
}
/* on a page too narrow for both side by side, the keys stand above the line that says where a search has led */
@container page (max-width: 1580px) {
  body:has(.ws-banner:not([hidden])) .hd-keys {
    bottom: calc(var(--sb) + 68px);
  }
}
.hd-objective {
  position: absolute;
  top: calc(var(--st) + 74px);
  left: 50%;
  transform: translateX(-50%);
  max-width: min(92cqw, 520px);
  padding: 3px 11px;
  border-radius: 999px;
  pointer-events: none;
  background: ${themedShare('ink', 55)};
  border: 1px solid ${themed('line')};
  font-size: 12px;
  letter-spacing: 0.03em;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
/* the ways out of a place, and back after a journey (createWayBack: shown for a few seconds, then it fades). Solid, not a button's thin
   wash: each floats alone over the world, under a pale sky as much as a dark one, and over the names drawn there */
.pg-button.hd-leave {
  position: absolute;
  top: calc(var(--st) + 106px);
  left: 50%;
  transform: translateX(-50%);
  background: ${themed('field')};
}
.pg-button.hd-leave:hover {
  background: color-mix(in srgb, ${themed('field')}, #fff 12%);
}
.hd-back {
  opacity: 0;
  transition: opacity 0.6s;
}
.hd-back.show {
  opacity: 1;
}
body.touch .hd-back {
  min-height: 44px; /* a finger wide */
  padding: 0 18px;
}
.hd-waypoint {
  position: absolute;
  left: 0;
  top: 0;
  width: 0;
  height: 0;
  pointer-events: none;
}
.hd-waypoint::before {
  content: '';
  position: absolute;
  left: -9px;
  top: -9px;
  width: 18px;
  height: 18px;
  transform: rotate(45deg);
  border: 2px solid ${themed('warm')};
  background: ${themedShare('warm', 25)};
  box-shadow: 0 0 12px ${themedShare('warm', 70)};
}
.hd-waypoint.edge::before {
  background: ${themed('warm')};
}
.hd-view,
.hd-numbers {
  --hd-map: 216px;
}
/* the quality in use and the one suggested, in two small lines under the small map */
.hd-quality {
  position: absolute;
  top: calc(var(--st) + 14px + var(--hd-map));
  right: calc(var(--sr) + 10px);
  width: 132px; /* as wide as the box of numbers under it */
  padding: 3px 8px;
  border: 0;
  border-radius: 8px;
  background: ${themedShare('ink', 45)};
  color: ${themed('text')};
  font: 500 10px/1.35 ${themed('font')};
  letter-spacing: 0.03em;
  text-align: center;
  white-space: nowrap;
  cursor: pointer;
  opacity: 0.85;
}
.hd-quality span {
  display: block;
}
.hd-quality.other span + span {
  color: color-mix(in srgb, ${themed('warm')}, #fff 45%);
}
.hd-map {
  position: absolute;
  top: calc(var(--st) + 10px);
  right: calc(var(--sr) + 10px);
  width: var(--hd-map);
  height: var(--hd-map);
  border-radius: 50%;
  border: 1px solid ${themed('line')};
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.5);
  cursor: pointer;
  background: ${themed('ink')};
}
/* the box of numbers, under the small map and the quality: drawn on a canvas by a worker of its own, or written as text where a browser has
   no canvas for a worker */
.hd-numbers {
  position: absolute;
  right: calc(var(--sr) + 10px);
  top: calc(var(--st) + 56px + var(--hd-map));
  z-index: 6;
  background: rgba(0, 0, 0, 0.62);
  border-radius: 6px;
  pointer-events: none;
}
.hd-numbers canvas {
  display: block;
}
.hd-numbers pre {
  margin: 0;
  padding: 6px 9px;
  color: color-mix(in srgb, ${themed('accent')}, #fff 55%);
  font:
    11px/1.45 ui-monospace,
    Menlo,
    Consolas,
    monospace;
  font-variant-numeric: tabular-nums;
  white-space: pre;
}
.hd-numbers pre:empty {
  display: none;
}
@container page (max-width: 900px) or (max-height: 600px) {
  .hd-view,
  .hd-numbers {
    --hd-map: 140px;
  }
}
@container page (max-width: 600px) {
  .hd-view,
  .hd-numbers {
    --hd-map: 96px;
  }
  .hd-place {
    left: calc(50% - 22px);
    max-width: calc(100cqw - 180px);
    font-size: 13.5px;
  }
  .hd-objective {
    top: calc(var(--st) + 128px);
    left: calc(var(--sl) + 62px);
    right: calc(var(--sr) + 10px);
    transform: none;
    max-width: none;
    text-align: center;
  }
  .pg-button.hd-leave {
    top: calc(var(--st) + 160px);
  }
}
/* on a phone the map is smaller still, whichever way the page is turned, and the numbers are scaled down, so that they end well above the
   buttons in the corner below them; their canvas is drawn at the screen's density, so it stays sharp */
body.phone :is(.hd-view, .hd-numbers) {
  --hd-map: 104px;
}
body.phone .hd-numbers {
  transform: scale(0.62);
  transform-origin: top right;
}
`;

/** What the parts are called and say, each to be replaced by a world's own. */
export const HUD_WORDS = Object.freeze({
  menus: 'Menus', // the column of buttons
  rise: 'Fly up',
  sink: 'Fly down',
  leave: 'Leave this place',
  back: 'Back to where you were',
  quality: 'Quality',
  qualityNote: 'Quality: change it in Settings',
  map: 'Mini-map',
  mapNote: 'Open the map (M)',
});

const MAP_DOTS = 236; // of the small map's canvas until it is drawn, a little over its width on the page

/** A button to press as long as one wants to rise or sink. */
const lift = (id, name, icon) => pageButtonHtml({ id, name, icon });

/**
 * The edges of the view as HTML, hidden until the visitor is in the world.
 *
 * @param {object} options
 * @param {ReadonlyArray<object>} options.buttons The column at the left: rows of `PAGE_BUTTON_FIELDS`.
 * @param {Partial<typeof HUD_WORDS>} [options.words]
 * @param {boolean} [options.hasTouch=true] Whether the stick, its ring and the buttons to rise and sink are among them; a page whose visitor brings their
 *   own (`createWalkAndFly`) puts those there.
 * @returns {string}
 */
export function hudHtml({ buttons, words = {}, hasTouch = true }) {
  const given = { ...HUD_WORDS, ...words },
    say = Object.fromEntries(Object.entries(given).map(([what, text]) => [what, escapeHtml(text)]));
  return `<div id="hud" class="hd-view" hidden>
  <div id="compass" class="cs-compass"><div id="compass-strip" class="cs-strip"></div></div>
  <div id="locname" class="hd-place"><span id="loc-at"></span><span id="loc-way" class="hd-way"></span></div>
  ${pageButtonsHtml(buttons, { id: 'btns', label: given.menus })}
${
  hasTouch
    ? `  <div id="joy-hint" class="vc-hint"></div>
  <div id="joy" class="vc-stick" hidden><i id="joy-knob"></i></div>
  <div id="flybtns" class="vc-lift" hidden>${lift('b-up', given.rise, PAGE_ICONS.up)}${lift('b-down', given.sink, PAGE_ICONS.down)}</div>
`
    : ''
}  <div id="keys" class="hd-keys"></div>
  <div id="cross" class="hd-cross" hidden></div>
  <div id="objective" class="hd-objective" hidden></div>
  <button id="b-leave" class="pg-button pg-small hd-leave" hidden>${say.leave}<span class="pg-key"> (Esc)</span></button>
  <button id="b-back" class="pg-button pg-small hd-leave hd-back" hidden>${say.back}</button>
  <div id="wp" class="hd-waypoint" hidden></div>
  <button id="quality" class="hd-quality" title="${say.qualityNote}" aria-label="${say.quality}"><span id="q-now"></span><span id="q-own"></span></button>
  <canvas id="minimap" class="hd-map" width="${MAP_DOTS}" height="${MAP_DOTS}" title="${say.mapNote}" aria-label="${say.map}"></canvas>
</div>
`;
}

/** What lies over the edges of the view and the title alike: a short message, and the box of numbers. */
export const HUD_OVER_HTML = `<div id="toast" class="pg-toast" role="status"></div>
<div id="debug" class="hd-numbers" hidden>
  <canvas id="debug-c" hidden></canvas>
  <pre id="debug-t"></pre>
</div>
`;
