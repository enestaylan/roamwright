// Gives the pages of the engine's public site (the examples and the API reference, laid out by stage-pages.mjs) what the pages
// themselves need not carry: a description, the one address, a card with a picture and structured data, all read from the
// landing page's cards and the reference's own words. Then the sitemap, the page for an address that is gone, and the check.
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { escapeHtml } from '../runtime/pages/html-text.js';
import { walkFiles } from './module-graph.mjs';
import { breadcrumbs, describePage, pageHead } from '../runtime/pages/page-head.js';
import { HAS_TAB_ICON, tabIconLink } from '../runtime/pages/tab-icon.js';
import { pictureSize } from './picture-size.mjs';
import { assertPagesFound, datePages, PAGE_DATES, pageMark, sitemapText } from './sitemap.mjs';

const NAME = 'Roamwright',
  REFERENCE = `${NAME} API`,
  REPOSITORY = 'https://github.com/enestaylan/roamwright',
  ENGINE = `${NAME}, the procedural worldbuilding engine for Three.js`;

// A search result shows about so many letters of a title, on a desk.
const TITLE_LETTERS = 65;
// A page of one symbol with fewer words of its own answers no search: it stays for the reader who comes from its module's page, and out of
// the search engines, where thousands of such pages would hide the guides. A module's page lists what it exports besides.
const LEAST_WORDS = { modules: 20, documents: 0, other: 40 };

// What a guide is searched by, where its own heading is too short to say it.
const GUIDE_TITLES = {
  'A_world.html': 'Procedural sky, weather and sound in Three.js',
  'docs_hair.html': 'Procedural hair in Three.js: cuts, beards, lashes',
  'docs_hands.html': 'Procedural hands and arms in Three.js',
  'From_map_data_to_a_world.html': 'From map data to a 3D world in Three.js',
  'Groups_and_places.html': 'Procedural streets, crowds and harbours in Three.js',
  'Make_a_film.html': 'Directed scenes and cameras in Three.js',
  'Make_a_new_creature.html': 'Procedural animals and monsters in Three.js',
  'Make_a_new_people.html': 'Procedural people and crowds in Three.js',
  'Make_a_world.html': 'Make a procedural world in Three.js, step by step',
  'Movement.html': 'Procedural walking, gestures and falls in Three.js',
};

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', nbsp: ' ', '#39': "'" };
/**
 * @param {string} html
 * @returns {string} Its words alone, in one line.
 */
const wordsOf = html =>
  html
    .replace(/<(script|style|svg)\b[\s\S]*?<\/\1>/g, ' ')
    .replace(/<\/?(?:a|b|cite|code|em|i|span|strong|wbr)\b[^>]*>/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&(#?\w+);/g, (all, name) => ENTITIES[name] ?? all)
    .replace(/\s+([.,;:!?)])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
// The first of some titles that a search result shows whole, or the last.
const fitting = (...titles) => titles.find(title => title.length <= TITLE_LETTERS) ?? titles.at(-1);
const first = (html, pattern) => html.match(pattern)?.[1] ?? '';
const attribute = (tag, name) => wordsOf(first(tag, new RegExp(`\\s${name}="([^"]*)"`)));

/**
 * The cards of the landing page, by the page each opens: its name, its words and its picture.
 *
 * @param {string} html The landing page.
 * @returns {Map<string, { name: string, text: string, picture: string, alt: string }>}
 */
export function landingCards(html) {
  const cards = new Map();
  for (const [, href, inside] of html.matchAll(/<a href="((?!docs\/)[\w-]+\/[^"?#:]+\.html)[^"]*">([\s\S]*?)<\/a>/g)) {
    const image = first(inside, /(<img[^>]*>)/);
    if (!image || cards.has(href)) continue;
    cards.set(href, {
      name: wordsOf(first(inside, /<h[23]>([\s\S]*?)<\/h[23]>/)),
      text: wordsOf(first(inside, /<p>([\s\S]*?)<\/p>/)),
      picture: attribute(image, 'src'),
      alt: attribute(image, 'alt'),
    });
  }
  return cards;
}

/**
 * Tells each picture's size in the page, so that nothing moves when it comes, and leaves those after the first until they are
 * near the screen.
 *
 * @param {string} html
 * @param {(src: string) => { width: number, height: number }} sizeOf
 * @returns {string}
 */
export function sizePictures(html, sizeOf) {
  let count = 0;
  return html.replace(/<img\b([^>]*?)\s*\/?>/g, (tag, attributes) => {
    const { width, height } = sizeOf(attribute(tag, 'src'));
    return `<img${attributes} width="${width}" height="${height}" ${count++ ? 'loading="lazy" decoding="async"' : 'fetchpriority="high"'} />`;
  });
}

// How many words a page of the reference says of its own: what its comments tell, without the signatures and the examples.
const ownWords = html =>
  [...html.matchAll(/<div class="tsd-comment tsd-typography">([\s\S]*?)<\/div>/g)]
    .map(([, comment]) => wordsOf(comment.replace(/<pre[\s\S]*?<\/pre>/g, ' ')))
    .join(' ')
    .split(/\s+/)
    .filter(Boolean).length;

// A page of the API reference: its symbol and module, its first words, and the page it repeats where a module gives on another's.
function readReference(file, html, files) {
  const [kind, name] = file.split('/').slice(1);
  if (!name) {
    const titles = { 'index.html': 'Roamwright API reference', 'modules.html': 'All modules', 'hierarchy.html': 'Class hierarchy' };
    const words = {
      'index.html': describePage(wordsOf(first(html, /<h1>[^<]*<\/h1>[\s\S]*?<p>([\s\S]*?)<\/p>/))),
      'modules.html': `Every module of ${NAME} and what it exports: geometry, motion, rendering, maths and the runtime of a procedural Three.js world.`,
      'hierarchy.html': `How the classes of ${NAME}, the procedural worldbuilding engine for Three.js, extend one another.`,
    };
    return {
      title: file === 'docs/index.html' ? `${titles[kind]} · Procedural worlds in Three.js` : `${titles[kind]} · ${REFERENCE}`,
      name: titles[kind],
      line: words[kind],
      way: [],
      findable: kind !== 'hierarchy.html', // a list of names alone
    };
  }
  const heading = wordsOf(first(html, /<h1[^>]*>([\s\S]*?)<\/h1>/).replace(/<code class="tsd-tag">[\s\S]*?<\/code>/g, '')), // without "Const" and its like
    module = first(html, /<ul class="tsd-breadcrumb"[^>]*>\s*<li><a href="[^"]*">([^<]*)<\/a>/),
    crumb = module && first(html, /<ul class="tsd-breadcrumb"[^>]*>\s*<li><a href="\.\.\/([^"]*)"/),
    [type, ...rest] = heading.split(' ');
  if (kind === 'documents') {
    const guide = heading || wordsOf(first(html, /<title>([^<|]*)/));
    return {
      title: GUIDE_TITLES[name]
        ? `${GUIDE_TITLES[name]} · ${NAME}`
        : fitting(`${guide} · Building worlds in Three.js · ${NAME}`, `${guide} · ${NAME}`),
      name: guide,
      line: wordsOf(first(html, /class="tsd-panel tsd-typography"[^>]*>[\s\S]*?<p>([\s\S]*?)<\/p>/)),
      more: `A guide to ${ENGINE}.`,
      way: [],
      isGuide: true,
    };
  }
  const symbol = rest.join(' ') || type,
    line = wordsOf(first(html, /<div class="tsd-comment tsd-typography">\s*<p>([\s\S]*?)<\/p>/)),
    source = first(html, /<aside class="tsd-sources">[\s\S]*?\/blob\/[^/]+\/([^"#]+)\.js#L/).replaceAll('/', '_'),
    member = name.slice(name.indexOf('.') + 1),
    home = `docs/${kind}/${source}.${member}`;
  const called = `${symbol}${kind === 'modules' ? ' module' : ` · ${module}`}`;
  return {
    title: fitting(`${called} · ${REFERENCE}`, `${called} · ${NAME}`, called),
    name: called.split(' · ')[0],
    line,
    more: `${symbol} is ${kind === 'modules' ? 'a module' : `a ${type.toLowerCase()} of ${module}`} in ${ENGINE}.`,
    way: module && kind !== 'modules' ? [{ name: module, file: `docs/${crumb}` }] : [],
    // not: a module that only sends its readers on to where its things stand now, and what is told in a few words
    findable: !/<h1 class="deprecated"/.test(html) && ownWords(html) >= (LEAST_WORDS[kind] ?? LEAST_WORDS.other),
    isSymbol: kind !== 'modules',
    canonical: kind !== 'modules' && source && home !== file && files.has(home) ? home : null,
  };
}

/**
 * Describes every page of the laid out site and lists them in its sitemap.
 *
 * @param {string} site The site's folder.
 * @param {object} options
 * @param {string} options.address The site's address, ending in `/`.
 * @param {Record<string, [string, string]>} [options.previous={}] What the live site keeps of its pages' days (`fetchPageDates`).
 * @param {string} [options.today] `YYYY-MM-DD`.
 * @param {boolean} [options.isWhole=true] Whether the guides (`docs/`) are laid out too, which lead to some of the examples and are led to: every
 *   link is then followed.
 * @returns {number} The pages listed.
 */
export function describeSite(site, { address, isWhole = true, previous = {}, today = new Date().toISOString().slice(0, 10) }) {
  const at = file => path.join(site, file),
    urlOf = file => address + file.replace(/(^|\/)index\.html$/, '$1'),
    landing = readFileSync(at('index.html'), 'utf8'),
    cards = landingCards(landing),
    [cover] = cards.values(),
    pictureOf = card => ({ url: address + card.picture, ...pictureSize(at(card.picture)), alt: card.alt }),
    homeName = { name: NAME, url: address },
    listed = [];
  const write = (file, html, { title, description, image, data, canonical: named, findable = true, mark }) => {
    // a page that names an address at another site is found there, and only shown here
    const elsewhere = first(html, /<link rel="canonical" href="(https:[^"]+)"/),
      canonical = named ?? (elsewhere || file);
    const head = pageHead({
      title,
      description,
      url: canonical === elsewhere ? elsewhere : urlOf(canonical),
      siteName: NAME,
      image,
      data,
      listed: findable,
    });
    const bare = html.replace(/<title>[^<]*<\/title>/, '').replace(/\s*<(?:meta\s+name="description"|link rel="canonical")[^>]*>/g, '');
    writeFileSync(
      at(file),
      bare.replace(/<meta charset="utf-8"\s*\/?>/i, tag => tag + head + (HAS_TAB_ICON.test(html) ? '' : tabIconLink())),
    );
    if (canonical === file && findable) listed.push({ path: file, mark: pageMark([title, description, mark]) });
  };

  const leadsTo = (html, file) =>
    new URL(first(html, /http-equiv="refresh" content="[^"]*url=([^"]*)"/), address + file).href.replace(/index\.html$/, '');
  const titleOf = html => wordsOf(first(html, /<title>([^<]*)/)),
    descriptionOf = html => wordsOf(first(html, /<meta\s+name="description"\s+content="([^"]*)"/)),
    home = { title: titleOf(landing), description: descriptionOf(landing) };
  write(
    'index.html',
    sizePictures(landing, src => pictureSize(at(src))),
    {
      ...home,
      image: pictureOf(cover),
      mark: wordsOf(first(landing, /<body>([\s\S]*)<\/body>/)),
      data: [
        { '@type': 'WebSite', '@id': address + '#site', name: NAME, url: address, description: home.description, inLanguage: 'en' },
        {
          '@type': 'SoftwareSourceCode',
          name: NAME,
          description: home.description,
          url: address,
          codeRepository: REPOSITORY,
          programmingLanguage: 'JavaScript',
          runtimePlatform: 'Web browser with WebGL 2, Three.js',
          license: 'https://opensource.org/license/mit',
          author: { '@type': 'Person', name: 'Enes TAYLAN' },
          image: address + cover.picture,
        },
      ],
    },
  );

  const pages = walkFiles(site)
      .map(file => path.relative(site, file).split(path.sep).join('/'))
      .filter(file => file.endsWith('.html')),
    isReference = file => file.startsWith('docs/');
  for (const file of pages.filter(name => name.includes('/') && !isReference(name))) {
    const html = readFileSync(at(file), 'utf8');
    if (/<meta http-equiv="refresh"/.test(html)) {
      writeFileSync(at(file), html.replace('</title>', `</title><link rel="canonical" href="${leadsTo(html, file)}">`));
      continue;
    }
    // the page of a place says all of itself already (place-pages.mjs)
    if (/<meta property="og:url"/.test(html) && /<link rel="canonical"/.test(html)) {
      const [title, description] = [titleOf(html), descriptionOf(html)];
      if (html.includes(`<link rel="canonical" href="${urlOf(file)}"`)) listed.push({ path: file, mark: pageMark([title, description]) });
      continue;
    }
    const card = cards.get(file) ?? { ...cover, name: titleOf(html).replace(` · ${NAME}`, ''), text: descriptionOf(html) }; // (a page the landing page only links to)
    if (!card.text) throw new Error(`${file} has no card on the landing page and no description of its own`);
    const title = `${card.name} · ${NAME}`,
      description = describePage(card.text, `A live world made with ${NAME}, the procedural worldbuilding engine.`);
    write(file, html, {
      title,
      description,
      image: pictureOf(card),
      mark: wordsOf(first(html, /<body>([\s\S]*)<\/body>/)), // (its scripts' address changes with every publish)
      data: [
        { '@type': 'WebPage', name: card.name, description, url: urlOf(file), isPartOf: { '@id': address + '#site' }, inLanguage: 'en' },
        breadcrumbs([homeName, { name: card.name, url: urlOf(file) }]),
      ],
    });
  }

  const reference = pages.filter(isReference),
    files = new Set(reference),
    referenceName = { name: 'API reference', url: urlOf('docs/index.html') },
    toldBy = new Map(), // how many pages say a description: one comment may stand over a whole row of constants
    read = new Map();
  for (const file of reference) {
    const page = readReference(file, readFileSync(at(file), 'utf8'), files);
    page.description = describePage(page.line, page.more) || page.more;
    read.set(file, page);
    if (!page.canonical) toldBy.set(page.description, (toldBy.get(page.description) ?? 0) + 1);
  }
  // what repeats another page's thing is as findable as that page
  const isFound = ({ canonical, findable = true, isSymbol, description }) =>
    canonical ? isFound(read.get(canonical)) : findable && !(isSymbol && toldBy.get(description) > 1);
  for (const [file, page] of read) {
    const { title, name, description, way, canonical, isGuide } = page;
    const html = readFileSync(at(file), 'utf8'),
      steps = [homeName, referenceName, ...way.map(step => ({ name: step.name, url: urlOf(step.file) }))];
    if (file !== 'docs/index.html') steps.push({ name, url: urlOf(file) });
    write(file, html, {
      title,
      description,
      image: pictureOf(cover),
      canonical: canonical ?? file,
      findable: isFound(page),
      // where a thing stands in its file moves with its neighbours, and says nothing of it
      mark: wordsOf(
        first(html, /<div class="col-content">([\s\S]*?)<div class="col-sidebar">/).replace(
          /<aside class="tsd-sources">[\s\S]*?<\/aside>/g,
          '',
        ),
      ),
      data: [
        ...(isGuide
          ? [
              {
                '@type': 'TechArticle',
                headline: name,
                description,
                url: urlOf(file),
                image: address + cover.picture,
                isPartOf: { '@id': address + '#site' },
                inLanguage: 'en',
              },
            ]
          : []),
        breadcrumbs(steps),
      ],
    });
  }

  const dates = datePages(listed, previous, today);
  writeFileSync(at(PAGE_DATES), JSON.stringify(dates));
  writeFileSync(at('sitemap.xml'), sitemapText(listed.map(page => ({ url: urlOf(page.path), day: dates[page.path][1] }))));
  writeFileSync(at('404.html'), notFoundPage(address));
  assertPagesFound(site, file => file !== '404.html', { address: isWhole ? address : undefined });
  return listed.length;
}

// GitHub Pages shows a site's own 404.html, at whatever address was asked for: its links are whole ones.
const notFoundPage = address => `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="robots" content="noindex" />
    <title>No such page · ${NAME}</title>
    ${tabIconLink()}
    <script>
      // a place that a world does not have: the world says so itself
      const [, world, name] = location.pathname.match(/^(.*\\/)location\\/([^/]+)\\/?$/) ?? [];
      if (name) location.replace(\`\${world}?r=location/\${name}\${location.search.replace('?', '&')}\`);
    </script>
    <style>
      :root {
        color-scheme: light dark;
        font: 100%/1.5 system-ui, sans-serif;
      }
      body {
        margin: 3rem auto;
        max-width: 36rem;
        padding: 0 1rem;
      }
    </style>
  </head>
  <body>
    <h1>There is no page here</h1>
    <p>It may have moved. See the <a href="${escapeHtml(address)}">examples</a> or the <a href="${escapeHtml(address)}docs/">API reference</a>.</p>
  </body>
</html>
`;
