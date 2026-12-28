/**
 * The style of a world's map (`rendering/maps/world-map.js`): its tabs, sheet, card, legends, list of places and mini-map, in the page's look
 * (`runtime/pages/page-theme.js`), with a layout for a phone on its side.
 * @level page
 * @module
 */
import { themed } from '../../runtime/pages/page-theme.js';

/** Put into the page once, with the first map. */
export const WORLD_MAP_CSS = `
.wm-tabs {
  display: flex;
  gap: 4px;
  padding: 6px 14px 0;
  border-bottom: 1px solid ${themed('line')};
}
.wm-tabs button {
  padding: 8px 12px;
  border: 0;
  border-bottom: 2px solid transparent;
  background: none;
  color: ${themed('dim')};
  font: 600 12.5px ${themed('font')};
  letter-spacing: 0.06em;
  text-transform: uppercase;
  cursor: pointer;
}
.wm-tabs button.on {
  color: ${themed('text')};
  border-bottom-color: ${themed('accent')};
}
.wm-body {
  display: flex;
  gap: 0;
  min-height: 0;
  flex: 1;
}
.wm-box {
  position: relative;
  flex: 1 1 auto;
  min-width: 0;
  min-height: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #0b1114;
  overflow: hidden;
}
.wm-sheet {
  display: block;
  touch-action: none;
  cursor: grab;
  max-width: 100%;
  max-height: 100%;
}
.wm-zoom {
  position: absolute;
  right: 10px;
  top: 10px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.wm-zoom button {
  display: grid;
  place-items: center;
  padding: 0;
  width: 36px;
  height: 36px;
  border-radius: 9px;
  border: 1px solid ${themed('line')};
  background: ${themed('paper')};
  color: inherit;
  font-size: 20px;
  line-height: 1;
  cursor: pointer;
}
.wm-zoom svg {
  width: 17px;
  height: 17px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.7;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.wm-card {
  position: absolute;
  left: 10px;
  bottom: 10px;
  display: flow-root;
  width: max-content;
  max-width: min(calc(100% - 66px), 410px); /* clear of the zoom buttons */
  padding: 14px 16px;
  overflow-wrap: anywhere;
  border-radius: 12px;
  background: ${themed('paper')};
  border: 1px solid ${themed('line')};
}
.wm-card > .wm-shut {
  float: right;
  margin: -10px -12px 4px 8px;
  width: 32px;
  height: 32px;
  padding: 0;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: ${themed('dim')};
  font-size: 20px;
  line-height: 1;
  cursor: pointer;
}
.wm-card > .wm-shut:hover {
  color: ${themed('text')};
  background: rgba(255, 255, 255, 0.06);
}
.wm-card b {
  display: block;
  font: 400 19px/1.2 ${themed('display')};
}
.wm-card small {
  display: block;
  margin-top: 2px;
  font-size: 11px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: ${themed('accent')};
}
.wm-card p {
  margin: 7px 0 9px;
  font-size: 13px;
  line-height: 1.45;
  color: ${themed('soft')};
}
.wm-button {
  padding: 6px 12px;
  border-radius: 999px;
  border: 1px solid ${themed('accent')};
  background: ${themed('button')};
  color: ${themed('text')};
  font: 600 12px ${themed('font')};
  letter-spacing: 0.05em;
  white-space: nowrap;
  cursor: pointer;
}
.wm-button:hover {
  background: ${themed('lit')};
}
.wm-button.wm-quiet {
  background: transparent;
  border-color: ${themed('line')};
}
.wm-legend {
  flex: 0 0 268px;
  overflow-y: auto;
  padding: 10px 12px 16px;
  border-left: 1px solid ${themed('line')};
  -webkit-overflow-scrolling: touch;
}
.wm-credits {
  flex: none;
  margin: 0;
  padding: 5px 12px 6px;
  border-top: 1px solid ${themed('line')};
  font: 11px/1.4 ${themed('font')};
  color: ${themed('dim')};
}
.wm-credits > * {
  margin-right: 14px;
  color: inherit;
}
.wm-legend h4 {
  margin: 12px 2px 5px;
  font: 600 11px ${themed('font')};
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: ${themed('dim')};
}
.wm-legend h4:first-child {
  margin-top: 2px;
}
.wm-legend .lg {
  display: grid;
  grid-template-columns: 26px 1fr;
  gap: 8px;
  align-items: center;
  width: 100%;
  padding: 5px 6px;
  border: 0;
  border-radius: 8px;
  background: none;
  color: inherit;
  font: inherit;
  text-align: left;
}
.wm-legend button.lg {
  cursor: pointer;
}
.wm-legend .lg:hover {
  background: rgba(255, 255, 255, 0.05);
}
.wm-legend .lg canvas {
  width: 24px;
  height: 24px;
}
.wm-legend .lg span {
  font-size: 13px;
  line-height: 1.25;
}
.wm-legend .lg small {
  display: block;
  font-size: 11px;
  color: ${themed('dim')};
}
.wm-legend .lg.off {
  opacity: 0.38;
}
.wm-legend .lg.off span {
  text-decoration: line-through;
}
.wm-legend p {
  margin: 8px 4px;
  font-size: 12.5px;
  line-height: 1.45;
  color: ${themed('soft')};
}
.wm-legend .sw {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 10px;
  padding: 2px 6px 6px 40px;
  font-size: 11.5px;
  color: ${themed('dim')};
}
.wm-legend .sw i {
  display: inline-block;
  width: 10px;
  height: 10px;
  border-radius: 2px;
  margin-right: 5px;
  vertical-align: -1px;
}
.wm-list {
  flex: 1 1 auto;
  min-width: 0;
  overflow-y: auto;
  padding: 6px 14px 18px;
  -webkit-overflow-scrolling: touch;
}
.wm-find {
  width: 100%;
  margin: 6px 0 2px;
  padding: 9px 13px;
  border-radius: 999px;
  border: 1px solid ${themed('line')};
  background: rgba(255, 255, 255, 0.04);
  color: ${themed('text')};
  font: 400 14px ${themed('font')};
  outline: none;
}
.wm-find:focus {
  outline: none; /* over a page's own ring, which would be a second one */
  border-color: ${themed('accent')};
}
/* below 16 px a phone zooms the page when a field takes the keyboard */
@media (pointer: coarse) {
  .wm-find {
    font-size: 16px;
  }
}
.wm-part h3 {
  margin: 22px 2px 2px;
  padding-bottom: 6px;
  border-bottom: 1px solid ${themed('line')};
  font: 400 15px/1.2 ${themed('font')};
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: ${themed('accent')};
}
.wm-list h4 {
  margin: 16px 2px 6px;
  font: 400 20px/1.2 ${themed('display')};
  color: ${themed('text')};
}
.wm-list h5 {
  margin: 10px 2px 6px;
  font: italic 400 17px/1.2 ${themed('display')};
  color: ${themed('soft')};
}
.wm-places {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 8px;
}
.wm-place {
  display: grid;
  grid-template-columns: 28px 1fr;
  gap: 10px;
  padding: 10px 12px;
  border: 1px solid ${themed('line')};
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.025);
}
/* what can be gone into is lit at its edge, as its door is lit in the world */
.wm-place.wm-enter {
  border-color: rgba(255, 194, 122, 0.55);
  box-shadow:
    0 0 0 1px rgba(255, 194, 122, 0.14),
    0 0 16px rgba(255, 168, 86, 0.2);
  background: rgba(255, 186, 104, 0.05);
}
.wm-place canvas {
  width: 24px;
  height: 24px;
  margin-top: 2px;
}
.wm-place b {
  display: block;
  font: 400 18px/1.15 ${themed('display')};
}
.wm-place small {
  display: block;
  margin-top: 2px;
  font-size: 10.5px;
  letter-spacing: 0.07em;
  text-transform: uppercase;
  color: ${themed('accent')};
}
.wm-place.wm-enter small {
  color: ${themed('warm')};
}
.wm-place p {
  margin: 6px 0 8px;
  font-size: 13px;
  line-height: 1.45;
  color: ${themed('soft')};
  text-wrap: pretty;
}
.wm-acts {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.wm-body [hidden],
.wm-tabs [hidden] {
  display: none !important;
}
.wm-key {
  display: inline-block;
  margin-left: 9px;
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
[hidden] + .wm-key {
  display: none;
}
@media (hover: none), (pointer: coarse) {
  .wm-key {
    display: none;
  }
}
@media (hover: none) and (pointer: coarse) {
  .wm-card > .wm-shut {
    width: 44px;
    height: 44px;
    font-size: 28px;
    color: ${themed('text')};
    background: rgba(255, 255, 255, 0.1);
  }
}
.wm-mini {
  position: absolute;
  z-index: 3;
  top: calc(var(--st, env(safe-area-inset-top, 0px)) + var(--wm-mini-top, 10px));
  right: calc(var(--sr, env(safe-area-inset-right, 0px)) + 10px);
  width: var(--wm-mini, 216px);
  height: var(--wm-mini, 216px);
  border-radius: 50%;
  border: 1px solid ${themed('line')};
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.5);
  cursor: pointer;
  background: ${themed('ink')};
}
.wm-mini.wm-left {
  right: auto;
  left: calc(var(--sl, env(safe-area-inset-left, 0px)) + 10px);
}
.wm-mini.wm-bottom {
  top: auto;
  bottom: calc(var(--sb, env(safe-area-inset-bottom, 0px)) + var(--wm-mini-top, 10px));
}
@media (max-width: 900px), (max-height: 600px) {
  .wm-mini {
    width: var(--wm-mini, 140px);
    height: var(--wm-mini, 140px);
  }
}
@media (max-width: 600px), (max-height: 480px) {
  .wm-mini {
    width: var(--wm-mini, 100px);
    height: var(--wm-mini, 100px);
  }
}
@container page (max-width: 760px) {
  .wm-body {
    flex-direction: column;
  }
  .wm-box {
    flex: 0 0 auto;
  }
  .wm-legend {
    flex: 1 1 auto;
    border-left: 0;
    border-top: 1px solid ${themed('line')};
  }
}
/* on a low page, a phone on its side, the legend stands to the right whatever the width, small: the map has the room */
@container page (max-height: 480px) {
  .wm-tabs {
    min-height: 48px;
    padding-right: 56px;
    align-items: center;
  }
  .wm-body {
    flex-direction: row;
  }
  .wm-box {
    flex: 1 1 auto;
  }
  .wm-card {
    max-width: min(calc(100% - 66px), 344px);
  }
  .wm-legend {
    flex: 0 0 min(150px, 21cqw);
    padding: 6px 7px 10px;
    border-top: 0;
    border-left: 1px solid ${themed('line')};
  }
  .wm-legend h4 {
    margin: 8px 2px 3px;
    font-size: 9.5px;
  }
  .wm-legend .lg {
    grid-template-columns: 16px 1fr;
    gap: 6px;
    padding: 3px 4px;
  }
  .wm-legend .lg canvas {
    width: 16px;
    height: 16px;
  }
  .wm-legend .lg span {
    font-size: 11px;
    line-height: 1.2;
  }
  .wm-legend .lg small {
    font-size: 9.5px;
  }
  .wm-legend p {
    margin: 6px 3px;
    font-size: 10.5px;
    line-height: 1.35;
  }
  .wm-legend p:first-child {
    display: none;
  }
  .wm-zoom {
    right: 8px;
    top: 8px;
  }
  .wm-zoom button {
    width: 32px;
    height: 32px;
  }
  .wm-zoom svg {
    width: 15px;
    height: 15px;
  }
}
`;
