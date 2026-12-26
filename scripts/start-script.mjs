/**
 * Lets a site's pages stand still from one build to the next: whatever in them names the build goes into one small script they all
 * load, so that a publish sends that script and not every page again.
 * @module
 */

const TAGS = /<link\b[^>]*>|<script\b[^>]*>[\s\S]*?<\/script>/g;
const TIME = /(<p id="t-updated"[^>]*>[^<]*)(<time\b[^>]*>[^<]*<\/time>)/;
const MAIN = /^<script type="module" src="([^"]+)"([^>]*)><\/script>$/;

/**
 * Takes the build out of a page. Its links and inline scripts that name `appFolder` move into the start script, which writes the links
 * and runs the scripts in the order they stood; the page's module script stays in its place and asks the start script for its address,
 * and the title's line of when it was last updated asks it for the time.
 *
 * @example
 * const { page, start } = liftBuild(html, { appFolder: 'app-0123456789/', src: '/world/start.js', links: preloads });
 * // every page: page; once: writeFileSync('start.js', bundleScript(esbuild, start))
 *
 * @param {string} html The built page.
 * @param {object} options
 * @param {string} options.appFolder The build's folder, as the page's addresses hold it (`app-0123456789/`).
 * @param {string} options.src The start script's own address.
 * @param {string} [options.links=''] More links for it to write: the modules to fetch at once.
 * @returns {{ page: string, start: string }} The page, which loads `src` where the first of them stood (its tag has a `data-land` to
 *   fill in: `landOfPage`), and the start script's source.
 */
export function liftBuild(html, { appFolder, src, links = '' }) {
  const code = [];
  let written = links,
    placed = false;
  const page = html.replace(TAGS, tag => {
    if (!tag.includes(appFolder)) return tag;
    const main = tag.match(MAIN);
    if (main) {
      code.push(`window.worldScript=${JSON.stringify(main[1])};`);
      const rest = JSON.stringify(`"${main[2]}></script>`).replace('</', '<\\/');
      return `<script>document.write('<script type="module" src="'+worldScript+${rest})</script>`;
    }
    if (tag.startsWith('<link')) written += tag;
    else code.push(tag.replace(/^<script>|<\/script>$/g, ''));
    if (placed) return '';
    placed = true;
    return `<script src="${src}" data-land=""></script>`;
  });
  const timed = page.replace(TIME, (line, words, time) => {
    code.unshift(`window.worldTime=${JSON.stringify(time).replaceAll('</', '<\\/')};`);
    return `${words}<script>document.write(worldTime)</script>`;
  });
  if (!placed) throw new Error('liftBuild: the page names no build');
  if (page.includes(appFolder)) throw new Error(`liftBuild: the page still names ${appFolder}`);
  return { page: timed, start: `document.write(${JSON.stringify(written)});${code.join('\n')}` };
}

/** The page that `liftBuild` gave, told which land its visitor arrives in (null: none yet). */
export const landOfPage = (page, land) => page.replace(' data-land=""', () => (land ? ` data-land="${land}"` : ''));

/**
 * A page told how many steps lead to where its address stands, for its first script (`bootPage`, runtime/loading/page-boot.js), whose line
 * then counts to the right number from the first.
 *
 * @param {string} page Its HTML.
 * @param {number | null} steps Null or 0 leaves it to that script's own.
 * @returns {string}
 */
export function stepsOfPage(page, steps) {
  if (!steps) return page;
  if (!page.includes('<body')) throw new Error('stepsOfPage: the page has no body');
  return page.replace('<body', () => `<body data-arrival-steps="${steps}"`);
}
