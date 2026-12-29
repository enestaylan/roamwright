/**
 * The stylesheet of the drawings that stand in a page: ties, a family tree, a timeline, a journey, a chart, a small map. It takes its colours from the look
 * every page of a world shares (`page-theme.js`), so a world recolours them with `theme`, or by setting `--rw-*`.
 * @module
 *
 * ```js
 * const { id, css } = FIGURE_STYLE;
 * ```
 *
 * @level page
 * @need the look of the family trees, timelines and charts in a page
 */

import { themed } from '../pages/page-theme.js';

const LINE = `1px solid ${themed('line')}`;

const TIES = `
.rwt { display: block; width: 100%; height: auto; }
.rwt-groups rect { fill: var(--c); fill-opacity: 0.045; stroke: var(--c); stroke-opacity: 0.34; }
.rwt-groups text { fill: color-mix(in srgb, var(--c) 60%, ${themed('text')}); font: 600 12px ${themed('font')}; letter-spacing: 0.1em; text-transform: uppercase; }
.rwt-lines path { fill: none; stroke: var(--c); stroke-width: 1.4; stroke-linecap: round; stroke-linejoin: round; }
.rwt-words { fill: ${themed('text')}; stroke: ${themed('paper')}; stroke-width: 5px; stroke-linejoin: round; paint-order: stroke; font: 500 12px ${themed('font')}; text-anchor: middle; }
.rwt foreignObject { pointer-events: none; }
.rwt-one { display: flex; flex-direction: column; align-items: center; gap: 3px; width: fit-content; max-width: 100%; box-sizing: border-box; margin: auto; padding: 2px 4px;
  border-radius: 8px; color: inherit; text-decoration: none; pointer-events: auto; }
.rwt-one > :first-child { box-sizing: border-box; width: 42px; height: 42px; border-radius: 50%; }
.rwt-one > i { display: grid; place-items: center; border: 1.5px solid var(--c); background: ${themed('paper')}; font: 400 20px ${themed('display')}; }
.rwt-one b { max-width: 100%; overflow: hidden; text-overflow: ellipsis; font: 400 14px/18px ${themed('display')}; white-space: nowrap; }
a.rwt-one:is(:hover, :focus-visible) { color: ${themed('accent')}; background: ${themed('paper')}; outline: 1px solid ${themed('accent')}; outline-offset: -1px; }
`;

const TREE = `
.rwf-tree { position: relative; margin: 2px auto; }
.rwf-tree svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
.rwf-tree path { fill: none; stroke: ${themed('dim')}; stroke-opacity: 0.6; stroke-width: 1.4; stroke-linejoin: round; }
.rwf-tree path.is-beside { stroke-width: 3; }
.rwf-tree path.is-lit { stroke: ${themed('accent')}; stroke-opacity: 1; }
.rwf-one { position: absolute; display: flex; align-items: center; gap: 7px; box-sizing: border-box; padding: 4px 9px; border: ${LINE}; border-radius: 9px;
  color: inherit; background: ${themed('paper')}; text-decoration: none; overflow: hidden; }
.rwf-one.has-kind { box-shadow: inset 3px 0 var(--c); }
.rwf-one > :not(span:last-child) { flex: none; box-sizing: border-box; width: 30px; height: 30px; font-size: 14px; }
.rwf-one > span:last-child { flex: 1; min-width: 0; text-align: center; }
.rwf-one > :first-child:not(:last-child) + span:last-child { text-align: left; }
.rwf-one b { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; font: 400 14px/16px ${themed('display')}; overflow-wrap: anywhere; }
.rwf-one small { display: block; overflow: hidden; color: ${themed('dim')}; font-size: 11.5px; line-height: 15px; text-overflow: ellipsis; white-space: nowrap; }
.rwf-one.is-chosen { border-color: ${themed('accent')}; border-width: 2px; padding: 3px 8px; }
a.rwf-one:is(:hover, :focus-visible) { color: ${themed('accent')}; border-color: ${themed('accent')}; outline: none; }
`;

const TIME = `
.rwf-time { position: relative; overflow: hidden; border-block: ${LINE}; cursor: grab; touch-action: pan-y; user-select: none; -webkit-user-select: none; }
.rwf-time.is-dragged { cursor: grabbing; }
.rwf-time.is-dragged a { pointer-events: none; }
.rwf-time:focus-visible { outline: 1px solid ${themed('accent')}; outline-offset: 2px; }
.rwf-date { position: absolute; inset-block: 0; padding: 5px 0 0 5px; border-left: ${LINE}; color: ${themed('dim')}; font: 400 11.5px/15px ${themed('font')}; white-space: nowrap; pointer-events: none; }
.rwf-when { position: absolute; display: flex; align-items: center; gap: 6px; height: 24px; color: inherit; text-decoration: none; white-space: nowrap; }
.rwf-when i { flex: none; height: 11px; border-radius: 6px; background: var(--c, ${themed('accent')}); }
.rwf-when b { font: 400 12.5px ${themed('font')}; text-shadow: 0 0 3px ${themed('paper')}, 0 0 3px ${themed('paper')}; }
.rwf-when.is-inside i { height: 22px; border-radius: 5px; border: 1px solid var(--c, ${themed('accent')}); box-sizing: border-box;
  background: color-mix(in srgb, var(--c, ${themed('accent')}) 24%, ${themed('paper')}); }
.rwf-when.is-inside b { position: absolute; left: 7px; }
a.rwf-when:is(:hover, :focus-visible) { color: ${themed('accent')}; outline: none; text-decoration: underline; text-underline-offset: 3px; }
.rwf-mark { position: absolute; width: 3px; height: 11px; border-radius: 1px; background: var(--c, ${themed('accent')}); }
.rwf-hidden { position: absolute; left: 5px; color: ${themed('dim')}; font-size: 12px; }
.rwf-zoom { display: flex; gap: 6px; margin-top: 8px; }
.rwf-zoom button { width: 36px; height: 32px; border: ${LINE}; border-radius: 8px; color: inherit; background: none; font: 16px ${themed('font')}; cursor: pointer; }
.rwf-zoom button:is(:hover, :focus-visible) { border-color: ${themed('accent')}; color: ${themed('accent')}; }
:is(.rwf-rail, .rwf-journey) { margin: 4px 0 10px; padding: 0 0 0 5px; list-style: none; }
:is(.rwf-rail, .rwf-journey) li { position: relative; margin: 0; padding: 0 0 13px 20px; border-left: 2px solid ${themed('line')}; }
:is(.rwf-rail, .rwf-journey) li:last-child { border-left-color: transparent; padding-bottom: 0; }
:is(.rwf-rail, .rwf-journey) li::before { content: ''; position: absolute; left: -6px; top: 5px; width: 10px; height: 10px; border-radius: 50%; background: var(--c, ${themed('accent')}); }
:is(.rwf-rail, .rwf-journey) li > small { display: block; color: ${themed('dim')}; font-size: 12px; }
:is(.rwf-rail, .rwf-journey) li > :is(a, b) { color: inherit; font: 400 16px/1.3 ${themed('display')}; text-decoration: none; }
:is(.rwf-rail, .rwf-journey) li > a:is(:hover, :focus-visible) { color: ${themed('accent')}; text-decoration: underline; text-underline-offset: 3px; }
.rwf-rail li:has(small)::before { top: 20px; }
.rwf-rail li p { margin: 2px 0 0; color: ${themed('soft')}; font-size: 13.5px; }
.rwf-journey li:not(:first-child) { padding-top: 0; }
.rwf-journey li:has(small)::before { top: 21px; }
.rwf-journey li:last-child:has(small) { border-image: linear-gradient(${themed('line')} 21px, transparent 21px) 2; }
.rwf-journey li:not(:first-child) > small { font-style: italic; }
`;

const PLACES = `
.rwf-map { position: relative; overflow: hidden; border-radius: 10px; background: #0b1114; }
.rwf-map canvas { display: block; width: 100%; height: 100%; }
.rwf-map a { --size: 34px; position: absolute; width: var(--size); height: var(--size); margin: calc(var(--size) / -2); border-radius: 50%; }
.rwf-map a:is(:hover, :focus-visible) { outline: 2px solid ${themed('accent')}; background: rgba(255, 226, 176, .16); }
.rwf-map p { position: absolute; inset: 0; display: grid; place-content: center; margin: 0; color: ${themed('dim')}; }
`;

const CHART = `
.rwf-bars { display: grid; grid-template-columns: fit-content(42%) minmax(0, 1fr); gap: 0 10px; margin: 0; }
.rwf-bars > div { display: grid; grid-template-columns: subgrid; grid-column: 1 / -1; align-items: center; min-height: 26px; }
.rwf-bars dt { text-align: right; overflow-wrap: anywhere; line-height: 1.25; }
.rwf-bars dt a, .rwf-parts a { color: inherit; text-decoration: none; }
:is(.rwf-bars, .rwf-parts) a:is(:hover, :focus-visible) { color: ${themed('accent')}; text-decoration: underline; text-underline-offset: 3px; }
.rwf-bars dd { display: flex; align-items: center; margin: 0; min-width: 0; padding-right: 64px; }
.rwf-bars dd > span { position: relative; flex: 1; height: 14px; }
.rwf-bars dd i { position: absolute; inset-block: 0; min-width: 1px; border-radius: 0 4px 4px 0; background: var(--c, ${themed('accent')}); }
.rwf-bars dd i.is-below { border-radius: 4px 0 0 4px; }
.rwf-bars dd b { position: absolute; top: 50%; transform: translateY(-50%); padding-left: 7px; font: 400 12.5px ${themed('font')}; font-variant-numeric: tabular-nums; white-space: nowrap; }
.rwf-share { display: flex; gap: 2px; height: 26px; margin-bottom: 10px; }
.rwf-share i { flex: var(--share) 1 0; min-width: 1px; background: var(--c); }
.rwf-share i:first-child { border-radius: 5px 0 0 5px; }
.rwf-share i:last-child { border-radius: 0 5px 5px 0; }
.rwf-share i:only-child { border-radius: 5px; }
.rwf-parts { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(210px, 100%), 1fr)); gap: 3px 20px; margin: 0; padding: 0; list-style: none; }
.rwf-parts li { display: flex; align-items: baseline; gap: 8px; margin: 0; }
.rwf-parts li > i { flex: none; width: 11px; height: 11px; border-radius: 3px; background: var(--c); }
.rwf-parts li > small { margin-left: auto; color: ${themed('dim')}; font-size: 12.5px; font-variant-numeric: tabular-nums; }
.rwf-lines { position: relative; }
.rwf-lines svg { display: block; width: 100%; height: auto; overflow: visible; }
.rwf-lines svg path { fill: none; stroke: var(--c, ${themed('accent')}); stroke-width: 2; stroke-linejoin: round; stroke-linecap: round; }
.rwf-lines svg circle { fill: var(--c, ${themed('accent')}); stroke: ${themed('paper')}; stroke-width: 2; }
.rwf-lines svg .is-grid { stroke: ${themed('line')}; stroke-width: 1; }
.rwf-lines svg text { fill: ${themed('dim')}; font: 11.5px ${themed('font')}; font-variant-numeric: tabular-nums; }
.rwf-lines svg text.is-name { fill: ${themed('text')}; font-size: 12.5px; }
.rwf-at { position: absolute; top: 0; width: 1px; background: ${themed('dim')}; pointer-events: none; }
.rwf-at > span { position: absolute; top: 0; left: 8px; padding: 6px 9px; border: ${LINE}; border-radius: 8px; background: ${themed('paper')}; font-size: 12.5px; white-space: nowrap; }
.rwf-at.is-left > span { left: auto; right: 8px; }
.rwf-at span small { display: block; color: ${themed('dim')}; }
.rwf-at span i { display: inline-block; width: 14px; height: 2px; margin-right: 7px; vertical-align: middle; background: var(--c, ${themed('accent')}); }
.rw-more table { margin: 8px 0; border-collapse: collapse; font-size: 13.5px; }
.rw-more td { padding: 4px 16px 4px 0; border-bottom: ${LINE}; }
.rw-more td:last-child { text-align: right; font-variant-numeric: tabular-nums; }
.rw-more td a { color: inherit; }
`;

/** What every drawing of this folder that is markup is styled by. */
export const FIGURE_STYLE = Object.freeze({ id: 'rw-figure-style', css: TIES + TREE + TIME + PLACES + CHART });
