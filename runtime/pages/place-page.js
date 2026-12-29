/**
 * What the pages that tell of a world's places say. Each place has the world itself for a page (`location/<its name>/`), opened there, with its words on the title
 * and in its head: they are what a search engine finds of a world that is otherwise one drawn page. One plain page more shows them all, on a map and as a list.
 *
 * ```js
 * import { placePage } from 'roamwright/runtime/pages/place-page.js';
 *
 * const mill = { slug: 'the-mill', name: 'The mill', x: 40, z: -12, desc: 'It grinds.' };
 * placePage({ name: 'Millbrook in 3D', places: [mill] }, mill, { address: 'https://example.com/town/' }).title; // 'The mill · Millbrook in 3D'
 * ```
 *
 * `scripts/place-pages.mjs` writes them into a published site.
 *
 * @module
 * @level page
 * @need a page for each place of a world, for readers and for search engines
 */
import { escapeHtml } from './html-text.js';
import { breadcrumbs, describePage, pageHead } from './page-head.js';
import { PLACE_FOLDER, wholeName } from './place-addresses.js';

/** The size of a place's picture, pixels: the card of a shared link has the same shape. */
export const PLACE_PICTURE = Object.freeze({ width: 1200, height: 675 });
const NEAR = 6, // how many neighbours a page leads to
  TITLE_LETTERS = 65, // a search result shows about so many
  NAMED_HEIGHT = 700, // pixels: the map with names on a screen of a desk
  NAME_LETTER = 6.8, // pixels a letter of a name takes there
  NAME_HEIGHT = 14;

/** The one style of these pages. A world's `theme` changes its colours: `ground`, `text`, `quiet`, `accent`. */
export const PLACE_PAGE_STYLE = `
:root{--ground:#14171c;--text:#ece7dd;--quiet:#a9a69d;--accent:#ffd49a;color-scheme:dark}
*{box-sizing:border-box}
body{margin:0;background:var(--ground);color:var(--text);font:18px/1.65 "Iowan Old Style",Palatino,Georgia,serif}
a{color:var(--accent)}
.wrap{max-width:1060px;margin:0 auto;padding:0 22px}
nav,footer,.go,.names{font-family:system-ui,-apple-system,"Segoe UI",sans-serif}
nav{padding:18px 0;font-size:14px;color:var(--quiet)}
nav a{color:inherit}
.go{position:absolute;left:20px;bottom:20px;padding:12px 22px;border-radius:999px;background:var(--accent);color:#1c1710;font-weight:650;font-size:16px;text-decoration:none}
h1{font-size:clamp(30px,5vw,46px);line-height:1.12;font-weight:500;margin:30px 0 4px}
h2{font-size:17px;font-weight:500;margin:26px 0 8px}
.rest{columns:240px;gap:24px;padding:0;margin:0;list-style:none;font-size:14px;line-height:1.7}
.map{position:relative;border-radius:14px;overflow:hidden;background:#1d222a}
.map img{display:block;width:100%;height:auto}
.map a{position:absolute;width:14px;height:14px;margin:-7px 0 0 -7px;border-radius:50%;background:#cfc8b8;border:2px solid var(--ground)}
.map a::after{content:"";position:absolute;inset:-7px}
.names{font-size:14px;line-height:1.3}
.map .names{position:absolute;left:18px;top:-3px;white-space:nowrap;color:var(--text);text-shadow:0 0 4px var(--ground),0 0 4px var(--ground);pointer-events:none}
.map a.west .names{left:auto;right:18px}
.list{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:22px;padding:0;margin:0;list-style:none}
.list a{color:inherit;text-decoration:none;display:block}
.list img{display:block;width:100%;height:auto;border-radius:10px}
.list b{display:block;margin-top:8px;font-weight:500;font-size:19px;color:var(--accent)}
.list span{color:var(--quiet);font-size:15px;line-height:1.4;display:block}
footer{margin:40px 0 20px;padding-top:12px;border-top:1px solid #ffffff1f;font-size:12px;line-height:1.5;color:var(--quiet)}
footer p{margin:0 0 4px}
.all{max-width:1360px}
.all nav{padding:10px 0 6px;font-size:13px}
.all footer{margin:14px 0 10px;padding-top:8px}
.all h1{font-size:26px;margin:0}
.top{display:flex;align-items:center;justify-content:space-between;gap:20px;margin-bottom:12px}
.top p{margin:2px 0 0;font-size:15px;line-height:1.4;color:var(--quiet)}
.top .go{position:static;flex:none;padding:8px 16px;font-size:14px}
.both{display:grid;grid-template-columns:auto minmax(0,1fr);gap:18px;align-items:start}
.both .map{width:min(38vw,calc((100vh - 170px)*var(--shape)));min-width:300px}
.both .names{font-size:11.5px;left:14px;top:-2px}
.both .map a.west .names{right:14px}
.both .map a{width:11px;height:11px;margin:-6px 0 0 -6px}
.both .list{grid-template-columns:repeat(auto-fill,minmax(164px,1fr));gap:12px 14px}
.both .list img{border-radius:7px}
.both .list b{margin-top:4px;font-size:14.5px;line-height:1.25}
.both .list span{font-size:12px;line-height:1.3}
@media(max-width:760px){.map .names{display:none}.wrap{padding:0 14px}
.top{display:block}.top .go{display:inline-block;margin-top:8px}.both{grid-template-columns:1fr;gap:14px}
.both .map{width:min(100%,calc(46vh*var(--shape)));min-width:0;margin:0 auto}.both .list{grid-template-columns:1fr 1fr;gap:12px 10px}}
`;

const metres = (a, b) => Math.hypot(a.x - b.x, a.z - b.z),
  pictureName = ({ slug }) => `${slug}.webp`,
  linesOf = text => text.map(line => `<p>${escapeHtml(line)}</p>`).join('\n');

/** Where a place lies on the globe, as structured data, for a world that says how its metres lie there. */
function geoOf({ globe }, { x, z }) {
  if (!globe) return {};
  const degrees = value => Number(value.toFixed(5));
  return {
    geo: { '@type': 'GeoCoordinates', latitude: degrees(globe.lat - z / globe.perLat), longitude: degrees(globe.lon + x / globe.perLon) },
  };
}

/**
 * On which side of its mark each name stands, and how far up or down, so that none runs over another or past the map's edge: judged on a map
 * `NAMED_HEIGHT` high, a name taking the first of its stands that is free.
 */
function standNames(places, [left, top, right, bottom]) {
  const scale = NAMED_HEIGHT / (bottom - top),
    wide = (right - left) * scale,
    taken = [];
  return places.map(({ x, z, name }) => {
    const long = name.length * NAME_LETTER,
      [markX, markY] = [(x - left) * scale, (z - top) * scale],
      stands = [1, -1].flatMap(side => [0, -1, 1].map(row => ({ side, up: row * (NAME_HEIGHT - 4) }))),
      boxed = stands.map(({ side, up }) => ({ side, up, from: side > 0 ? markX + 9 : markX - 9 - long, y: markY + up })),
      isFree = ({ from, y }) =>
        from > 2 && from + long < wide - 2 && taken.every(t => Math.abs(t.y - y) >= NAME_HEIGHT || from > t.to || from + long < t.from),
      stand = boxed.find(isFree) ?? boxed[0];
    taken.push({ from: stand.from, to: stand.from + long, y: stand.y });
    return stand;
  });
}

const leadsTo = ({ slug }) => `../${PLACE_FOLDER}/${slug}/`;

/** The map with a mark and a name for each place. */
function mapHtml(places, [left, top, right, bottom]) {
  const share = (value, from, to) => `${(((value - from) / (to - from)) * 100).toFixed(2)}%`,
    stands = standNames(places, [left, top, right, bottom]),
    marks = places.map((place, i) => {
      const { x, z } = place,
        name = escapeHtml(place.name),
        { side, up } = stands[i];
      return (
        `<a href="${leadsTo(place)}"${side < 0 ? ' class="west"' : ''} style="left:${share(x, left, right)};top:${share(z, top, bottom)}"` +
        ` title="${name}" aria-label="${name}"><span class="names"${up ? ` style="margin-top:${up}px"` : ''}>${name}</span></a>`
      );
    }),
    [width, height] = [Math.round(right - left), Math.round(bottom - top)];
  return `<div class="map" style="--shape:${(width / height).toFixed(3)}"><img src="map.svg" width="${width}" height="${height}" alt="Map">${marks.join('')}</div>`;
}

/** Places with a picture as cards that lead to them. */
const cardsHtml = places =>
  `<ul class="list">${places
    .map(
      place =>
        `<li><a href="${leadsTo(place)}"><img src="${pictureName(place)}" width="${PLACE_PICTURE.width}" height="${PLACE_PICTURE.height}"` +
        ` loading="lazy" decoding="async" alt="${escapeHtml(place.name)}"><b>${escapeHtml(place.name)}</b><span>${escapeHtml(place.native ?? '')}</span></a></li>`,
    )
    .join('')}</ul>`;

/** And the others by their names. */
const namesHtml = places =>
  places.length
    ? `<h2>All the others</h2>\n<ul class="rest">${places.map(place => `<li><a href="${leadsTo(place)}">${escapeHtml(wholeName(place))}</a></li>`).join('')}</ul>`
    : '';

const themeOf = ({ theme = {} }) =>
  Object.keys(theme).length
    ? `:root{${Object.entries(theme)
        .map(([name, colour]) => `--${name}:${colour}`)
        .join(';')}}`
    : '';

const footHtml = ({ note = '', credits = [] }) =>
  `<footer>${note && `<p>${escapeHtml(note)}</p>`}<p>${credits
    .map(({ text, url }) => `<a href="${escapeHtml(url)}">${escapeHtml(text)}</a>`)
    .join(' · ')}</p></footer>`;

/** A page from its head on. */
function wholePage(world, { head, way, body }) {
  return (
    `<!doctype html>\n<html lang="en">\n<head><meta charset="utf-8">${head}<meta name="viewport" content="width=device-width, initial-scale=1">` +
    `<style>${PLACE_PAGE_STYLE.replace(/\n/g, '')}${themeOf(world)}</style></head>\n<body><div class="wrap all">\n<nav>${way}</nav>\n<main>\n${body}\n</main>\n` +
    `${footHtml(world)}\n</div></body>\n</html>\n`
  );
}

const cardOf = (file, alt, address) => ({ url: `${address}places/${file}`, ...PLACE_PICTURE, alt });

/** The title of a place's page, and what a search result says under it, where the world has no words of its own for it. */
const plainWords = (world, place) => ({
  title: fitting(`${wholeName(place)} · ${world.name}`, `${place.called ?? place.name} · ${world.name}`),
  description: describePage(
    place.desc ? `${place.called ?? place.name}: ${place.desc}` : `${wholeName(place)}, ${world.about?.name ?? world.name}, in 3D.`,
    `Walk and fly there in your browser${place.called && place.desc ? ` (${place.name})` : ''}, free and with nothing to install.`,
  ),
});
const fitting = (...titles) => titles.find(title => title.length <= TITLE_LETTERS) ?? titles.at(-1);

/**
 * What the page of one place tells: that page is the world itself, opened there, with these words on its title.
 *
 * @param {object} world What `scripts/place-pages.mjs` is given: the `name` of the world's site, its `places`, and if it has them its `index`, `about` (what
 *   the whole of it is, a schema.org node) and `globe` (`lat`, `lon`, `perLat`, `perLon`).
 * @param {object} place One of its places: `slug`, `name`, `x`, `z`, and if it has them `called`, `desc` and `page`, the words the world has for it: `name`,
 *   `native`, `title`, `description`, `text` (paragraphs), with a picture at `places/<slug>.webp`.
 * @param {{ address: string, image?: object }} site The world's address with a slash at its end, and the picture of a place that has none.
 * @returns {{ title: string, description: string, head: string, card: string }} `head`, the tags of its head, and `card`, the words for the title.
 */
export function placePage(world, place, { address, image = null }) {
  const { page, slug } = place,
    { title, description } = page ?? plainWords(world, place),
    url = `${address}${PLACE_FOLDER}/${slug}/`,
    name = page?.name ?? place.called ?? place.name,
    native = page?.native ?? (place.called && place.called !== place.name ? place.name : ''),
    picture = page
      ? cardOf(pictureName(place), `${name}, seen in the 3D world`, address)
      : (image ?? (world.index ? cardOf('index.webp', `${world.name}, from the air`, address) : null)),
    others = world.places.filter(other => other !== place),
    // a world with a page of all its places leads to that, and to those close by; another to all of them
    near = world.index ? others.sort((a, b) => metres(a, place) - metres(b, place)).slice(0, NEAR) : others,
    links = near.map(other => `<a href="../${other.slug}/">${escapeHtml(other.called ?? other.name)}</a>`).join(' · ');
  return {
    title,
    description,
    head: pageHead({
      ...{ title, description, url, siteName: world.name, image: picture },
      data: [
        {
          ...{ '@type': 'WebPage', name: title, url, description, inLanguage: 'en', ...(picture && { primaryImageOfPage: picture.url }) },
          about: {
            ...{ '@type': 'Place', name, ...(native && { alternateName: native }), ...(page && { image: picture.url }) },
            ...geoOf(world, place),
            ...(world.about && { containedInPlace: world.about }),
          },
        },
        breadcrumbs([
          { name: world.name, url: address },
          ...(world.index ? [{ name: world.index.name, url: `${address}places/` }] : []),
          { name, url },
        ]),
      ],
    }),
    card:
      `<section id="t-route" class="tt-card"><span><a href="../../">${escapeHtml(world.name)}</a>` +
      `${world.index ? ` · <a href="../../places/">${escapeHtml(world.index.name)}</a>` : ''}</span>` +
      `<h1>${escapeHtml(name)}</h1><div class="tt-text">${native ? `<p${world.language ? ` lang="${escapeHtml(world.language)}"` : ''}>${escapeHtml(native)}.</p>\n` : ''}` +
      `${linesOf(page?.text ?? (place.desc ? [place.desc] : []))}</div>` +
      `${links && `<nav aria-label="Other places"><p><b>${world.index ? 'Close by' : 'Places'}</b> ${links}</p></nav>`}</section>`,
  };
}

/**
 * The page of all the places, on one screen: the map with their names, and beside it each with its small picture.
 *
 * @param {object} world As for `placePage`; its `index` has `name`, `title`, `description`, `heading`, `text` and `picture`, the named view it shows.
 * @param {{ address: string, box: number[] }} site
 * @returns {string} The page.
 */
export function placesPageHtml(world, { address, box }) {
  const { index, places } = world,
    pictured = places.filter(({ page }) => page).map(({ page, ...place }) => ({ ...place, ...page })),
    url = `${address}places/`,
    picture = cardOf('index.webp', `${world.name}, from the air`, address),
    head = pageHead({
      ...{ title: index.title, description: index.description, url, siteName: world.name, image: picture },
      data: [
        {
          ...{
            '@type': 'CollectionPage',
            name: index.title,
            url,
            description: index.description,
            inLanguage: 'en',
            primaryImageOfPage: picture.url,
          },
          ...(world.about && { about: world.about }),
          mainEntity: {
            '@type': 'ItemList',
            itemListElement: places.map(({ name, called, slug }, i) => ({
              '@type': 'ListItem',
              position: i + 1,
              name: called ?? name,
              url: `${address}${PLACE_FOLDER}/${slug}/`,
            })),
          },
        },
        breadcrumbs([
          { name: world.name, url: address },
          { name: index.name, url },
        ]),
      ],
    });
  return wholePage(world, {
    head,
    way: `<a href="../">${escapeHtml(world.name)}</a> › ${escapeHtml(index.name)}`,
    body: `<div class="top"><div><h1>${escapeHtml(index.heading)}</h1>
${linesOf(index.text)}</div>
<a class="go" href="../">Walk and fly there, in 3D</a></div>
<div class="both">${mapHtml(pictured, box)}
${cardsHtml(pictured)}</div>
${namesHtml(places.filter(({ page }) => !page))}`,
  });
}
