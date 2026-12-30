/**
 * How the title page looks (`titleHtml` of `title-markup.js`), and the bar and the search on it: put into the page once, or written into its
 * stylesheet by a build.
 *
 * The look is the page's (`page-theme.js`), and of its own it has these: `--tt-ground`, what it stands on (a colour, a gradient or a
 * picture); `--tt-halo`, the shadow of its letters, `--tt-halo-close` that of the smallest and `--tt-halo-name` that of the name; the ways'
 * `--tt-way`, `--tt-way-lit`, `--tt-way-edge`, `--tt-way-text`, `--tt-way-shadow` and `--tt-glow`; and `--tt-sheet`, under the credits and
 * the search.
 *
 * @module
 *
 * ```js
 * const style = document.createElement('style');
 * style.textContent = TITLE_CSS;
 * ```
 *
 * @level page
 * @need the look of the title page, to write it into my own stylesheet
 */
import { themed, themedShare } from '../pages/page-theme.js';
import { LOADING_CSS } from './loading-page.js';

/** The title's style: put into the page once, or written into its stylesheet. */
export const TITLE_CSS = `
.tt-page {
  position: fixed;
  inset: 0;
  z-index: 8;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--tt-gap, 14px);
  padding: calc(var(--st, env(safe-area-inset-top, 0px)) + var(--tt-pad, 20px)) max(20px, var(--sr, env(safe-area-inset-right, 0px)))
    calc(var(--sb, env(safe-area-inset-bottom, 0px)) + var(--tt-pad, 20px)) max(20px, var(--sl, env(safe-area-inset-left, 0px)));
  text-align: center;
  color: ${themed('text')};
  font-family: ${themed('font')};
  font-size: 14px;
  background: var(--tt-ground, radial-gradient(ellipse at 50% 120%, #2b4a50 0%, #10222a 55%, ${themed('ink')} 100%));
  text-shadow: var(--tt-halo, none);
  transition: opacity var(--tt-fade, 900ms);
  -webkit-user-select: text;
  user-select: text;
}
/* a short, wide page (a phone on its side): a smaller name and a wider paragraph, so that everything fits its height */
@container page (max-height: 480px) {
  .tt-page {
    --tt-gap: 7px;
    --tt-pad: 8px;
    --tt-size: 38px;
    --tt-measure: 78ch;
    --tt-way-pad: 11px 26px;
    --tt-way-size: 13.5px;
  }
}
/* shorter still (under the browser's bar): a smaller name, and the line over it goes */
@container page (max-height: 400px) {
  .tt-page {
    --tt-gap: 5px;
    --tt-size: 28px;
  }
  .tt-over {
    display: none;
  }
}
.tt-page [hidden],
.tt-page[hidden] {
  display: none;
}
.tt-page.gone {
  opacity: 0;
  pointer-events: none;
}
/* what is drawn behind the words */
.tt-page > canvas {
  position: absolute;
  inset: 0;
  z-index: -1;
  width: 100%;
  height: 100%;
  pointer-events: none;
  -webkit-user-select: none;
  user-select: none;
}
/* or a picture of the world itself, whole at once when it has come; --tt-veil is what lies between it and the words */
.tt-picture {
  position: absolute;
  inset: 0;
  z-index: -1;
  pointer-events: none;
}
.tt-picture img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: var(--tt-picture-at, 50% 50%);
}
/* over a picture the words stand in its sky, and what it is of stands whole under them */
.tt-page:has(.tt-picture) {
  --tt-pad: 6vh;
  justify-content: flex-start;
}
/* so too on an upright page with a picture of its own */
@media (max-aspect-ratio: 3/4) {
  body:not(.turned) .tt-page:has(.tt-picture source) {
    --tt-pad: 9vh;
    justify-content: flex-start;
  }
  body:not(.turned) .tt-picture source + img {
    object-position: var(--tt-picture-at-tall, 50% 100%);
  }
}
.tt-picture::after {
  content: '';
  position: absolute;
  inset: 0;
  background: var(--tt-veil, none);
}
.tt-over {
  font: 600 11px ${themed('font')};
  letter-spacing: 0.34em;
  text-transform: uppercase;
  color: ${themed('accent')};
  /* small and thin, it needs a closer, denser halo than the rest where something dark drifts behind it */
  text-shadow: var(--tt-halo-close, var(--tt-halo, none));
}
.tt-page p {
  margin: 0;
  max-width: var(--tt-measure, 46ch);
  color: ${themed('text')};
  font-size: 14px;
  line-height: 1.5;
  text-wrap: pretty;
}
/* a heading on the landing page, a paragraph on every other of a site: the same look either way */
.tt-page .tt-name {
  margin: 0;
  max-width: none;
  font: 400 var(--tt-size, clamp(34px, 8.5cqw, 72px)) / 1.02 ${themed('display')};
  letter-spacing: 0.02em;
  text-wrap: balance;
  text-shadow: var(--tt-halo-name, var(--tt-halo, none));
}
/* with no line between them, the ways in keep their distance from the name */
.tt-page .tt-name:has(+ .tt-ways) {
  margin-bottom: 12px;
}
.tt-name em {
  display: block;
  margin-top: 0.5em;
  font-size: 0.3em;
  font-style: italic;
  letter-spacing: 0.06em;
  color: ${themed('dim')};
}
/* the parts in a numbered column at the right edge, where one more is one more row; a narrow or a low page keeps only the line */
.tt-parts {
  position: absolute;
  top: 50%;
  right: max(28px, var(--sr, 0px));
  transform: translateY(-50%);
  padding: 0 0 0 16px;
  border-left: 1px solid ${themed('line')};
  counter-reset: part;
  text-align: left;
  font: italic 400 15px / 1.9 ${themed('display')};
  letter-spacing: 0.02em;
}
.tt-parts > span {
  display: block;
  counter-increment: part;
}
.tt-parts > span::before {
  content: counter(part);
  display: inline-block;
  width: 1.6em;
  font: 600 11px ${themed('font')};
  color: ${themed('accent')};
}
/* a panel opened over the title covers the page's right edge, where the column would show through it */
body:has(.pf-panel:not([hidden])) .tt-parts {
  visibility: hidden;
}
@media (max-width: 1100px), (max-height: 520px) {
  .tt-parts {
    display: none;
  }
}
.tt-page .tt-updated,
.tt-credit {
  font: 500 11px ${themed('font')};
  letter-spacing: 0.06em;
  color: ${themed('dim')};
}
.tt-ways {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 10px 18px;
  margin-top: 8px;
}
@container page (max-height: 480px) {
  .tt-ways {
    margin-top: 0;
    gap: 4px 12px;
  }
}
/* the ways in: large and bright, a light passing across them and a glow that breathes, so that a visitor knows where to press */
.tt-way {
  position: relative;
  overflow: hidden;
  padding: var(--tt-way-pad, 15px 38px);
  border: 1.5px solid var(--tt-way-edge, ${themed('accent')});
  border-radius: 999px;
  background: var(--tt-way, linear-gradient(180deg, color-mix(in srgb, ${themed('accent')} 58%, #000), color-mix(in srgb, ${themed('accent')} 34%, #000)));
  color: var(--tt-way-text, #fffaf0);
  font: 700 var(--tt-way-size, 16px) ${themed('font')};
  letter-spacing: 0.16em;
  text-transform: uppercase;
  text-shadow: 0 1px 3px rgba(0, 20, 20, 0.8);
  cursor: pointer;
  --glow: var(--tt-glow, ${themed('accent')});
  --under: var(--tt-way-shadow, rgba(0, 0, 0, 0.45));
  box-shadow:
    0 4px 18px var(--under),
    0 0 22px color-mix(in srgb, var(--glow) 45%, transparent),
    inset 0 0 14px color-mix(in srgb, color-mix(in srgb, var(--glow), #fff 60%) 30%, transparent);
  animation: tt-breathe 2.8s ease-in-out infinite;
  transition:
    transform 0.2s,
    background 0.2s;
}
.tt-way::after {
  content: '';
  position: absolute;
  top: -10%;
  bottom: -10%;
  left: -70%;
  width: 50%;
  background: linear-gradient(100deg, transparent, rgba(255, 255, 255, 0.6), transparent);
  transform: skewX(-20deg);
  animation: tt-sweep 3.6s ease-in-out infinite;
  pointer-events: none;
}
/* one after another, not all at once */
.tt-way:nth-child(3n + 2) {
  animation-delay: -0.93s;
}
.tt-way:nth-child(3n) {
  animation-delay: -1.87s;
}
.tt-way:nth-child(3n + 2)::after {
  animation-delay: 1.2s;
}
.tt-way:nth-child(3n)::after {
  animation-delay: 2.4s;
}
@keyframes tt-breathe {
  50% {
    box-shadow:
      0 4px 22px var(--under),
      0 0 40px color-mix(in srgb, var(--glow) 90%, transparent),
      0 0 80px color-mix(in srgb, var(--glow) 35%, transparent),
      inset 0 0 18px color-mix(in srgb, color-mix(in srgb, var(--glow), #fff 70%) 45%, transparent);
  }
}
@keyframes tt-sweep {
  0% {
    left: -70%;
  }
  55%,
  100% {
    left: 130%;
  }
}
.tt-way:hover:not(:disabled) {
  transform: scale(1.06);
  background: var(--tt-way-lit, linear-gradient(180deg, color-mix(in srgb, ${themed('accent')} 68%, #000), color-mix(in srgb, ${themed('accent')} 42%, #000)));
}
.tt-way:disabled {
  opacity: 0.55;
  border-color: ${themed('line')};
  cursor: progress;
}
@media (prefers-reduced-motion: reduce) {
  .tt-way {
    animation: none;
  }
  .tt-way::after {
    display: none;
  }
}
/* the search on a line of its own under the ways: a quiet button, so that the ways stay the first thing to press */
.tt-ways:has(.tt-search)::before {
  content: '';
  order: 1;
  flex-basis: 100%;
  height: 0;
}
.tt-search {
  order: 2;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 36px;
  padding: 7px 18px;
  border: 1px solid ${themedShare('text', 40)};
  border-radius: 999px;
  background: color-mix(in srgb, var(--tt-sheet, ${themed('paper')}) 72%, transparent);
  color: ${themed('text')};
  font: 600 13px ${themed('font')};
  letter-spacing: 0.04em;
  cursor: pointer;
}
.tt-search:hover,
.tt-search.on {
  border-color: ${themed('accent')};
  color: ${themed('accent')};
}
.tt-search svg {
  width: 17px;
  height: 17px;
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  stroke-linecap: round;
}
/* the search's box over the title: just under its button (--under, set by the page), or as much higher as a low page needs for a few rows */
.ws-box.over-title {
  --top: max(8px, min(var(--under, 9cqh), 100cqh - 250px));
  left: 50%;
  top: var(--top);
  max-height: calc(100cqh - var(--top) - 10px);
  transform: translateX(-50%);
}
.tt-links {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 10px 14px;
  font-size: 12px;
}
.tt-links a {
  color: ${themed('dim')};
}
.tt-credit {
  position: relative;
}
.tt-credit summary {
  list-style: none;
  cursor: pointer;
  padding: 6px 10px;
}
.tt-credit summary::-webkit-details-marker {
  display: none;
}
.tt-credit :is(u, a) {
  color: ${themed('accent')};
  text-underline-offset: 0.18em;
}
/* everything there is to credit, over the page and out of its flow: opened by that one line, closed by it or a press elsewhere */
.tt-credits {
  position: absolute;
  z-index: 3;
  left: 50%;
  bottom: 100%;
  transform: translateX(-50%);
  width: min(560px, 92cqw);
  padding: 14px 18px;
  border-radius: 14px;
  background: color-mix(in srgb, var(--tt-sheet, ${themed('paper')}) 97%, transparent);
  box-shadow: 0 10px 34px rgba(30, 40, 44, 0.28);
  color: ${themed('text')};
  text-wrap: balance;
}
.tt-page .tt-credits p {
  max-width: none;
  font: inherit;
  line-height: 1.45;
  letter-spacing: 0.02em;
}
.tt-page .tt-credits p + p {
  margin-top: 0.55em;
}
/* the address a visitor came by (a scene, a place, a person), written in by a build of the site (pageCard, wiki/site-pages.js) */
.tt-card {
  max-width: var(--tt-measure, 46ch);
  padding: 10px 18px 12px;
  border-top: 1px solid ${themed('line')};
  border-bottom: 1px solid ${themed('line')};
}
.tt-card span {
  font: 600 10px ${themed('font')};
  letter-spacing: 0.3em;
  text-transform: uppercase;
  color: ${themed('dim')};
}
.tt-card h1 {
  margin: 4px 0 6px;
  font: 400 clamp(20px, 4.4cqw, 28px) / 1.15 ${themed('display')};
}
.tt-card span a {
  color: inherit;
  text-decoration: none;
}
.tt-card a:hover {
  color: ${themed('accent')};
}
/* its text in sections, run on in one paragraph of four lines: the whole of it opens in the wiki */
.tt-text {
  max-width: var(--tt-measure, 46ch);
  line-height: 1.5;
  display: -webkit-box;
  -webkit-line-clamp: 4;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.tt-text > * {
  display: inline;
  font: inherit;
}
.tt-text h2::after {
  content: '.';
}
.tt-card nav {
  margin-top: 8px;
  font: 12px/1.6 ${themed('font')};
  color: ${themed('dim')};
}
/* never a scrolling box on the title: a page's groups of links are cut to two whole lines each, the title page's list is shown in full */
.tt-page .tt-card nav p {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  margin: 0 0 4px;
}
.tt-page .tt-index nav p {
  display: block;
}
/* a long list in groups runs on in the same two lines */
.tt-page .tt-groups {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  margin: 0 0 4px;
}
.tt-page .tt-card nav .tt-groups > * {
  display: inline;
}
/* on a low page every group keeps to one line */
@container page (max-height: 480px) {
  .tt-text {
    -webkit-line-clamp: 2;
  }
  .tt-page .tt-card nav p {
    display: -webkit-box;
    -webkit-line-clamp: 1;
  }
  .tt-page .tt-groups {
    -webkit-line-clamp: 1;
  }
}
.tt-card nav h2,
.tt-card nav b {
  font-weight: 600;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  font-size: 10px;
}
.tt-card nav a {
  color: ${themed('text')};
  text-decoration: none;
  border-bottom: 1px solid ${themed('line')};
}
.tt-index {
  border: 0;
  padding-top: 0;
}
${LOADING_CSS}
/* the far side of a crossing needs no second welcome: only the bar, at the middle of the page, over what is drawn behind it */
body.crossing .tt-page > :not(.ld-bar, canvas) {
  display: none;
}
.tt-hints {
  display: grid;
  grid-template-columns: auto auto;
  gap: 4px 14px;
  margin-top: calc(var(--tt-gap, 14px) - 8px);
  text-align: left;
  font-size: 12.5px;
  color: ${themed('dim')};
}
.tt-hints b {
  color: ${themed('text')};
  font-weight: 600;
  text-align: right;
}
/* the rows of the page's corner: room for a world's own keys, so that nothing moves when they are told */
.tt-keys {
  gap: 1px 12px;
  align-content: start;
  min-height: calc(8 * 1.45em);
  font-size: 12px;
  line-height: 1.4;
}
/* over a picture they stand at its foot in a few short rows, on a veil of their own, and leave what it shows in view */
.tt-page:has(.tt-picture) .tt-hints {
  grid-template-columns: repeat(3, auto auto);
  gap: 2px 12px;
  min-height: 0;
  margin-top: auto;
  padding: 8px 16px;
  border-radius: 10px;
  background: color-mix(in srgb, ${themed('ink')} 62%, transparent);
  font-size: 11.5px;
  text-shadow: none;
}
@container page (max-width: 720px) {
  .tt-page:has(.tt-picture) .tt-hints {
    grid-template-columns: repeat(2, auto auto);
  }
}
/* the keys are named for those who have a keyboard; a touched screen is told how to move once inside */
body.touch .tt-hints {
  display: none;
}
@media (hover: none), (pointer: coarse) {
  .tt-hints {
    display: none;
  }
}
/* where no script runs no world can be entered and no panel opened: the page is its text and links, whole */
@media (scripting: none) {
  .tt-page {
    justify-content: flex-start;
    overflow: auto;
  }
  .tt-ways,
  .tt-hints {
    display: none;
  }
  .tt-text,
  .tt-page .tt-groups,
  .tt-page .tt-card nav p {
    display: block;
  }
  .tt-page .tt-card nav .tt-groups > * {
    display: block;
    margin: 0 0 0.5em;
  }
  .tt-text > * {
    display: block;
    margin: 0 0 0.6em;
  }
  .tt-text h2 {
    font-weight: 600;
  }
  .tt-text h2::after {
    content: none;
  }
}
`;
