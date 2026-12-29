/**
 * The look of a wiki's page: its frame, tabs, search, cards and articles, on the properties of runtime/pages/page-theme.js. It fits itself to the
 * room it is given, not to the window: a tall phone, a phone on its side, a panel, a whole screen.
 * @module
 *
 * ```js
 * const style = document.createElement('style');
 * style.textContent = WIKI_CSS;
 * ```
 *
 * @level page
 * @need the look of a world's wiki, to write it into a page
 */

import { themed } from '../pages/page-theme.js';

const LABEL = `font: 600 10.5px ${themed('font')}; letter-spacing: 0.1em; text-transform: uppercase;`;

/** The stylesheet's text; `createWiki` puts it in the document once. */
export const WIKI_CSS = `
.rw-wiki { container: rw-wiki / size; height: 100%; min-height: 0; color: ${themed('text')}; font: 14px/1.4 ${themed('font')}; }
.rw-wiki [hidden] { display: none; }
.rw-page { display: grid; grid-template-rows: auto auto auto auto minmax(0, 1fr); height: 100%; position: relative; }
.rw-top { padding: 14px 50px 11px 18px; border-bottom: 1px solid ${themed('line')}; }
.rw-top h2 { margin: 0; font: 400 25px/1.1 ${themed('display')}; }
.rw-top p { margin: 4px 0 0; color: ${themed('dim')}; font-size: 12.5px; }
.rw-close { position: absolute; right: 6px; top: 6px; width: 32px; height: 32px; border: 0; border-radius: 8px; background: none;
  color: inherit; font-size: 20px; line-height: 1; cursor: pointer; }
.rw-close:hover { background: ${themed('hover')}; }
.rw-tabs, .rw-views { display: flex; gap: 4px; padding: 6px 14px 0; overflow-x: auto; scrollbar-width: none; }
.rw-tabs { border-bottom: 1px solid ${themed('line')}; }
.rw-tabs a, .rw-views button { flex: none; padding: 8px 12px; border: 0; border-bottom: 2px solid transparent; background: none;
  color: ${themed('dim')}; text-decoration: none; cursor: pointer; font: 600 12px ${themed('font')}; letter-spacing: 0.06em; }
.rw-tabs a:hover, .rw-views button:hover { color: ${themed('text')}; }
.rw-tabs a[aria-current], .rw-views button[aria-pressed='true'] { color: ${themed('text')}; border-color: ${themed('accent')}; }
.rw-views button { padding: 6px 10px; font-size: 11.5px; }
.rw-find { padding: 10px 18px 0; }
.rw-find input { width: 100%; box-sizing: border-box; padding: 9px 14px; border: 1px solid ${themed('line')}; border-radius: 999px;
  background: ${themed('field')}; color: inherit; font: 14px ${themed('font')}; }
.rw-body { overflow-y: auto; min-height: 0; padding: 12px 18px 18px; -webkit-overflow-scrolling: touch; overscroll-behavior: contain; }
.rw-page :is(a, button, input, summary, .rw-body):focus-visible { outline: 2px solid ${themed('accent')}; outline-offset: 2px; }
.rw-page .rw-body:focus, .rw-page h2:focus { outline: none; }
.rw-said { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
.rw-note { margin: 2px 2px 10px; font-size: 13px; line-height: 1.45; color: ${themed('dim')}; }
.rw-note.apart { padding: 7px 10px; border: 1px solid ${themed('warm')}; border-radius: 10px; color: ${themed('warm')}; }

.rw-group { margin-bottom: 18px; }
.rw-group > :is(h2, h3) { margin: 4px 2px 6px; font: 400 20px/1.2 ${themed('display')}; }
.rw-cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(320px, 100%), 1fr)); gap: ${themed('space')}; }
.rw-card { position: relative; display: flex; align-items: center; gap: 11px; padding: 11px 14px; border: 1px solid ${themed('line')};
  border-radius: ${themed('radius')}; background: ${themed('card')}; content-visibility: auto; contain-intrinsic-size: auto 96px; }
.rw-card:not(.faced) { align-items: flex-start; }
.rw-card.faced { border-left: 3px solid var(--c, ${themed('line')}); padding: 8px 10px; }
.rw-card:hover { border-color: ${themed('accent')}; background: ${themed('hover')}; }
.rw-card > div { flex: 1; min-width: 0; }
.rw-card :is(h3, h4), .rw-story :is(h3, h4) { margin: 0; font: 400 19px/1.2 ${themed('display')}; }
.rw-card.faced :is(h3, h4) { font-size: 17px; }
.rw-card :is(h3, h4) a, .rw-story :is(h3, h4) a { color: inherit; text-decoration: none; }
.rw-card :is(h3, h4) a::after { content: ''; position: absolute; inset: 0; border-radius: inherit; } /* the whole card is its link */
.rw-card :is(.rw-chips, .rw-link, .rw-button) { position: relative; } /* but what is pressed on it lies above that */
.rw-card small { display: block; margin-top: 2px; color: ${themed('dim')}; font-size: 12px; font-style: italic; }
.rw-card.faced small:not(.also) { margin-top: 1px; color: var(--c, ${themed('dim')}); font-style: normal; font-size: 10.5px; letter-spacing: 0.07em;
  text-transform: uppercase; }
.rw-card em { display: inline-block; margin-top: 5px; padding: 1px 8px; border: 1px solid ${themed('accent')}; border-radius: 999px;
  color: ${themed('accent')}; font-style: normal; ${LABEL} }
.rw-card p { margin: 6px 0 0; font-size: 13.5px; line-height: 1.5; color: ${themed('soft')}; text-wrap: pretty; }
.rw-card.faced p { margin-top: 4px; font-size: 12.5px; line-height: 1.4; }
.rw-story { display: grid; grid-template-columns: auto 1fr; gap: 12px; padding: 10px 4px; border-bottom: 1px solid ${themed('line')}; }
.rw-story p { margin: 4px 0 0; font-size: 13.5px; line-height: 1.5; color: ${themed('soft')}; text-wrap: pretty; }

.rw-face { flex: none; display: grid; place-items: center; box-sizing: border-box; width: 58px; height: 58px; border-radius: 50%;
  border: 1.5px solid var(--c, ${themed('line')}); overflow: hidden; object-fit: cover; color: var(--c, ${themed('text')});
  background: radial-gradient(circle at 50% 35%, rgba(255, 255, 255, 0.17), rgba(0, 0, 0, 0.3) 75%); font: 400 22px ${themed('display')}; }
.rw-face.small { width: 22px; height: 22px; border-width: 1px; font-size: 12px; }
.rw-chips { display: flex; flex-wrap: wrap; gap: 8px; margin: 6px 0 4px; }
.rw-chip { display: inline-flex; align-items: center; gap: 7px; min-height: 26px; padding: 0 11px; border: 1px solid ${themed('line')};
  border-radius: 999px; background: ${themed('card')}; color: inherit; font-size: 13px; text-decoration: none; }
.rw-chip.faced { padding-left: 3px; }
.rw-chip:hover { border-color: ${themed('accent')}; }
.rw-chip i { ${LABEL} font-style: normal; color: ${themed('warm')}; }
.rw-button { flex: none; padding: 6px 12px; border: 1px solid ${themed('line')}; border-radius: 999px; background: ${themed('card')};
  color: inherit; font: 600 12px ${themed('font')}; cursor: pointer; }
.rw-button:hover { border-color: ${themed('accent')}; color: ${themed('accent')}; }

.rw-article { max-width: 780px; margin: 0 auto; }
.rw-back { display: inline-block; padding: 4px 0; color: ${themed('accent')}; text-decoration: none; ${LABEL} font-size: 12px; }
.rw-back:hover { color: ${themed('text')}; }
.rw-article > .rw-head { display: flex; align-items: center; gap: 14px; margin: 6px 0 12px; padding-bottom: 12px;
  border-bottom: 1px solid ${themed('line')}; }
.rw-article > .rw-head > div:not(.rw-actions) { flex: 1; min-width: 0; }
.rw-article > .rw-head .rw-face { width: 88px; height: 88px; font-size: 34px; }
.rw-article > .rw-head small { color: var(--c, ${themed('accent')}); ${LABEL} letter-spacing: 0.12em; }
.rw-article > .rw-head :is(h1, h2) { margin: 3px 0 2px; font: 400 30px/1.1 ${themed('display')}; }
.rw-article > .rw-head p { margin: 0; font-size: 13.5px; font-style: italic; color: ${themed('dim')}; }
.rw-actions { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 6px; }
.rw-lede { margin: 0 0 4px; font-size: calc(${themed('size')} + 1px); line-height: 1.55; text-wrap: pretty; }
.rw-article > section:not(.rw-row) > :is(h2, h3) { margin: 18px 0 5px; font: 400 19px/1.2 ${themed('display')}; }
.rw-article section > p { margin: 0 0 9px; font-size: ${themed('size')}; line-height: 1.62; color: ${themed('soft')}; text-wrap: pretty; }
.rw-link { color: ${themed('text')}; text-decoration: underline; text-decoration-color: ${themed('accent')}; text-underline-offset: 3px; }
.rw-link:hover { color: ${themed('accent')}; }
.rw-facts { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(240px, 100%), 1fr)); gap: 0 24px; margin: 12px 0; }
.rw-facts div { display: grid; grid-template-columns: minmax(80px, 38%) 1fr; gap: 10px; padding: 5px 0; border-bottom: 1px solid ${themed('line')}; }
.rw-facts dt { color: ${themed('dim')}; font-size: 12.5px; }
.rw-facts dd { margin: 0; font-size: 13.5px; }
.rw-row { margin-top: 14px; padding-top: 10px; border-top: 1px solid ${themed('line')}; }
.rw-row > :is(h3, h4) { margin: 0; color: ${themed('dim')}; ${LABEL} letter-spacing: 0.12em; }
.rw-figure { margin: 10px 0 6px; }
.rw-row :not(.rw-more) > summary { width: max-content; padding: 4px 2px; color: ${themed('accent')}; font-size: 13px; cursor: pointer; }
.rw-ties, .rw-lines { margin: 6px 0 4px; padding: 0; list-style: none; font-size: 13px; }
.rw-ties li { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; padding: 3px 0; }
.rw-row small { color: ${themed('dim')}; font-size: 12px; }
.rw-lines li { padding: 2px 0; color: ${themed('soft')}; }

.rw-sheet { position: fixed; inset: max(10px, 4vh) max(10px, 3vw); z-index: 20; background: ${themed('paper')}; border: 1px solid ${themed('line')};
  border-radius: 16px; overflow: hidden; box-shadow: 0 20px 60px rgba(0, 0, 0, 0.5); }
.rw-sheet[hidden] { display: none; }

/* a phone held upright: every tab in one row that slides */
@container rw-wiki (max-width: 600px) {
  .rw-tabs { gap: 0; padding-inline: 6px; }
  .rw-tabs a { padding: 9px 8px; font-size: 11px; letter-spacing: 0.02em; }
  .rw-article > .rw-head { flex-wrap: wrap; }
  .rw-article > .rw-head .rw-face { width: 64px; height: 64px; font-size: 26px; }
}
/* a phone on its side: the tabs and the close button share the first row, the search and the lists the second */
@container rw-wiki (max-height: 480px) {
  .rw-page { grid-template: 'tabs close' auto 'find views' auto 'body body' minmax(0, 1fr) / minmax(min(60%, 380px), 1fr) auto; }
  .rw-top { grid-area: close; padding: 0; border: 0; min-width: 48px; }
  .rw-top :is(h2, p) { display: none; }
  .rw-close { width: 44px; height: 44px; top: 2px; right: 2px; }
  .rw-tabs { grid-area: tabs; gap: 2px; min-height: 44px; padding: 0 8px; align-items: center; }
  .rw-tabs a { padding: 8px 7px; font-size: 11px; letter-spacing: 0.02em; }
  .rw-find { grid-area: find; padding: 4px 8px; }
  .rw-find input { height: 32px; padding: 3px 12px; }
  .rw-views { grid-area: views; padding: 0 8px; }
  .rw-body { grid-area: body; }
  .rw-article > .rw-head { gap: 10px; margin: 2px 0 8px; padding-bottom: 8px; flex-wrap: nowrap; }
  .rw-article > .rw-head .rw-face { width: 56px; height: 56px; font-size: 22px; }
  .rw-article > .rw-head :is(h1, h2) { font-size: 22px; }
}
@media (pointer: coarse) {
  .rw-find input { font-size: 16px; } /* smaller, and a phone's browser zooms the page as one writes */
  .rw-chip { min-height: 30px; }
}
`;
