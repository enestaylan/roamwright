/**
 * The page of a world, whole, as text: its head, its title, what stands at the edges of the view, a scene's screen, the script that says it
 * is loading, and the one style that dresses them. A build calls it and writes the two texts beside the world's script (`scripts/build.py`
 * does, for the module the manifest names under `page:`), so that the title and the bar are seen before any script has run, and a search
 * engine reads them. A world gives its words, its colours, its typefaces and its pictures.
 *
 * ```js
 * import { PAGE_ICONS } from 'roamwright/runtime/pages/page-buttons.js';
 * import { worldDocument } from 'roamwright/runtime/visitor/world-document.js';
 *
 * const { html, css } = worldDocument({
 *   name: 'Haven',
 *   theme: { accent: '#ffb25a' },
 *   title: { sub: 'A small town by the water', ways: [{ id: 'enter', name: 'Enter' }] },
 *   hud: { buttons: [{ id: 'b-map', name: 'Map', key: 'M', icon: PAGE_ICONS.map }] },
 *   boot: { keep: 'haven', ready: 'haven' },
 * });
 * ```
 *
 * @module
 * @level page
 * @need the whole page of a world from its words, there before any script
 */
import { SCENE_SCREEN_CSS, sceneScreenHtml } from '../films/scene-screen.js';
import { bootScripts } from '../loading/page-boot.js';
import { titleHtml } from '../loading/title-markup.js';
import { TITLE_CSS } from '../loading/title-style.js';
import { escapeHtml } from '../pages/html-text.js';
import { PAGE_BASE_CSS } from '../pages/page-base.js';
import { PAGE_BUTTONS_CSS } from '../pages/page-buttons.js';
import { themeRule } from '../pages/page-theme.js';
import { HUD_CSS, HUD_OVER_HTML, hudHtml } from './hud-markup.js';

// The page is as wide as the screen, never zoomed, and reaches under a phone's notch, which the style then stands clear of.
const VIEWPORT = 'width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover';

/** A picture's text as an address that needs no file. */
const iconAddress = svg => `data:image/svg+xml,${svg.replace(/"/g, "'").replace(/#/g, '%23')}`;

const headHtml = ({ name, icon, color, app, first }) => `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="${VIEWPORT}" />
    <title>${escapeHtml(name)}</title>
${icon ? `    <link rel="icon" href="${escapeHtml(iconAddress(icon))}" />\n` : ''}    <meta name="theme-color" content="${escapeHtml(color)}" />
    <meta name="mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
    ${first}
    <link rel="stylesheet" href="${app}app.css" />
  </head>
`;

/**
 * Writes the page.
 *
 * @param {object} options
 * @param {string} options.name The world's name, which its tab has too.
 * @param {string} [options.icon=''] The tab's picture: an SVG's text.
 * @param {string} [options.color='#0d1420'] The colour a phone gives its own bars beside the page.
 * @param {Partial<typeof import('../pages/page-theme.js').PAGE_THEME>} [options.theme={}] The look of the page, where it differs.
 * @param {Partial<typeof import('../pages/page-theme.js').PAGE_THEME>} [options.titleTheme={}] And of the title alone, which may stand on a
 *   light picture.
 * @param {Record<string, string>} [options.look={}] The page's other custom properties, by their full names: those of `title-markup.js`
 *   (`--tt-*`) and of `loading-page.js` (`--ld-*`), and `--pg-curtain`, the ground of the curtain.
 * @param {object} options.title What `titleHtml` takes, but its `name`.
 * @param {object} options.hud What `hudHtml` takes.
 * @param {object | null} [options.film={}] What `sceneScreenHtml` takes; null for a world without scenes.
 * @param {object} options.boot What `bootScripts` takes.
 * @param {string} [options.app='./app/'] The folder of the world's script and style, from the page.
 * @returns {{ html: string, css: string }}
 */
export function worldDocument({
  name,
  icon = '',
  color = '#0d1420',
  theme = {},
  titleTheme = {},
  look = {},
  title,
  hud,
  film = {},
  boot,
  app = './app/',
}) {
  const { first, last } = bootScripts(boot),
    body = [
      `<canvas id="c" class="wd-canvas" tabindex="0"></canvas>\n`,
      hudHtml(hud),
      film ? sceneScreenHtml(film) : '',
      '<div id="fade" class="pg-curtain"></div>\n',
      titleHtml({ ...title, name }),
      HUD_OVER_HTML,
      `${last}\n<script type="module" src="${app}main.js" onerror="scriptFailed()"></script>\n`,
    ];
  return {
    html: `${headHtml({ name, icon, color, app, first })}  <body>\n${body.join('')}  </body>\n</html>\n`,
    css: [
      themeRule(':root', theme, look),
      themeRule('.tt-page', titleTheme),
      PAGE_BASE_CSS,
      PAGE_BUTTONS_CSS,
      HUD_CSS,
      TITLE_CSS,
      film ? SCENE_SCREEN_CSS : '',
    ].join(''),
  };
}
