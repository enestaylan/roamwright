/**
 * The pages that tell of a world's places, one for each and one for all of them: plain pages that are there at once, with a picture taken
 * from the world, a few true words, a small map, and a way into the world at that very spot. They are what a search engine finds of a world
 * that is otherwise one drawn page.
 *
 * ```js
 * import { placePageHtml } from 'roamwright/runtime/pages/place-page.js';
 *
 * const mill = { slug: 'mill', view: 'mill', at: [40, -12], name: 'The Mill', title: 'The mill of Millbrook in 3D', description: 'A mill.', text: ['It grinds.'] };
 * placePageHtml({ name: 'Millbrook in 3D', places: [mill], index: { name: 'Places' } }, mill, { address: 'https://example.com/town/', box: [0, -50, 90, 40] });
 * ```
 *
 * `scripts/place-pages.mjs` writes them into a published site.
 *
 * @module
 * @level page
 * @need a page for each place of a world, for readers and for search engines
 */
import { escapeHtml } from './html-text.js';
import { breadcrumbs, pageHead } from './page-head.js';

/** The size of a place's picture, pixels: the card of a shared link has the same shape. */
export const PLACE_PICTURE = Object.freeze({ width: 1200, height: 675 });
const NEAR = 3, // how many neighbours a page leads to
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
.view{position:relative;display:block;border-radius:14px;overflow:hidden;background:#222831;aspect-ratio:16/9}
.view img{display:block;width:100%;height:100%;object-fit:cover}
.go{position:absolute;left:20px;bottom:20px;padding:12px 22px;border-radius:999px;background:var(--accent);color:#1c1710;font-weight:650;font-size:16px;text-decoration:none}
a.view:hover .go,a.view:focus-visible .go{filter:brightness(1.08)}
h1{font-size:clamp(30px,5vw,46px);line-height:1.12;font-weight:500;margin:30px 0 4px}
h2{font-size:24px;font-weight:500;margin:44px 0 14px}
.native{margin:0 0 20px;color:var(--quiet);font-style:italic}
.told{display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:44px;align-items:start}
.told p{margin:0 0 1em}
.map{position:relative;border-radius:14px;overflow:hidden;background:#1d222a}
.map img{display:block;width:100%;height:auto}
.map a{position:absolute;width:14px;height:14px;margin:-7px 0 0 -7px;border-radius:50%;background:#cfc8b8;border:2px solid var(--ground)}
.map a.here{width:22px;height:22px;margin:-11px 0 0 -11px;background:var(--accent)}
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
@media(max-width:760px){.told{grid-template-columns:1fr;gap:26px}.map .names{display:none}.wrap{padding:0 14px}
.top{display:block}.top .go{display:inline-block;margin-top:8px}.both{grid-template-columns:1fr;gap:14px}
.both .map{width:min(100%,calc(46vh*var(--shape)));min-width:0;margin:0 auto}.both .list{grid-template-columns:1fr 1fr;gap:12px 10px}}
`;

const metres = ([ax, az], [bx, bz]) => Math.hypot(ax - bx, az - bz),
  pictureName = ({ slug }) => `${slug}.webp`,
  linesOf = text => text.map(line => `<p>${escapeHtml(line)}</p>`).join('\n');

/** Where a place lies on the globe, as structured data, for a world that says how its metres lie there. */
function geoOf({ globe }, [x, z]) {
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
  return places.map(({ at: [x, z], name }) => {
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

/** The small map with a mark for each place, `here` the greater one. `up` leads to the folder of the pages. */
function mapHtml({ places }, { box: [left, top, right, bottom], up, here = null, named = false }) {
  const share = (value, from, to) => `${(((value - from) / (to - from)) * 100).toFixed(2)}%`,
    stands = named ? standNames(places, [left, top, right, bottom]) : [],
    marks = places.map((place, i) => {
      const [x, z] = place.at,
        name = escapeHtml(place.name),
        kinds = [place === here && 'here', stands[i]?.side < 0 && 'west'].filter(Boolean).join(' ');
      return (
        `<a href="${up}${place.slug}/"${kinds && ` class="${kinds}"`} style="left:${share(x, left, right)};top:${share(z, top, bottom)}"` +
        ` title="${name}" aria-label="${name}">${named ? `<span class="names"${stands[i].up ? ` style="margin-top:${stands[i].up}px"` : ''}>${name}</span>` : ''}</a>`
      );
    }),
    [width, height] = [Math.round(right - left), Math.round(bottom - top)];
  return `<div class="map" style="--shape:${(width / height).toFixed(3)}"><img src="${up}map.svg" width="${width}" height="${height}" alt="Map">${marks.join('')}</div>`;
}

/** Places as cards that lead to their pages. */
const listHtml = (places, up) =>
  `<ul class="list">${places
    .map(
      place =>
        `<li><a href="${up}${place.slug}/"><img src="${up}${pictureName(place)}" width="${PLACE_PICTURE.width}" height="${PLACE_PICTURE.height}"` +
        ` loading="lazy" decoding="async" alt="${escapeHtml(place.name)}"><b>${escapeHtml(place.name)}</b><span>${escapeHtml(place.native ?? '')}</span></a></li>`,
    )
    .join('')}</ul>`;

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

/** A page from its head on: `wide` for the page of all the places, which shows the map beside them on one screen. */
function wholePage(world, { head, way, body, wide = false }) {
  return (
    `<!doctype html>\n<html lang="en">\n<head><meta charset="utf-8">${head}<meta name="viewport" content="width=device-width, initial-scale=1">` +
    `<style>${PLACE_PAGE_STYLE.replace(/\n/g, '')}${themeOf(world)}</style></head>\n<body><div class="wrap${wide ? ' all' : ''}">\n<nav>${way}</nav>\n<main>\n${body}\n</main>\n` +
    `${footHtml(world)}\n</div></body>\n</html>\n`
  );
}

const cardOf = (file, alt, address) => ({ url: `${address}places/${file}`, ...PLACE_PICTURE, alt });

/**
 * The page of one place.
 *
 * @param {object} world What `scripts/place-pages.mjs` is given: `name` of the world's site, its `places`, its `index`, and if it has them `about` (what
 *   the whole of it is, a schema.org node), `globe` (`lat`, `lon`, `perLat`, `perLon`), `note`, `credits` and `theme`.
 * @param {object} place One of its places: `slug`, `view` (a named view of the world), `at` (`[x, z]`), `name`, `title`, `description`, `text` (paragraphs), and
 *   `native`, its name in the language of the country.
 * @param {{ address: string, box: number[] }} site The world's address with a slash at its end, and what the map shows: `[west, north, east, south]`, metres.
 * @returns {string} The page.
 */
export function placePageHtml(world, place, { address, box }) {
  const url = `${address}places/${place.slug}/`,
    near = world.places
      .filter(other => other !== place)
      .sort((a, b) => metres(a.at, place.at) - metres(b.at, place.at))
      .slice(0, NEAR),
    picture = cardOf(pictureName(place), `${place.name}, seen in the 3D world`, address),
    head = pageHead({
      ...{ title: place.title, description: place.description, url, siteName: world.name, image: picture },
      data: [
        {
          ...{
            '@type': 'WebPage',
            name: place.title,
            url,
            description: place.description,
            inLanguage: 'en',
            primaryImageOfPage: picture.url,
          },
          about: {
            ...{ '@type': 'Place', name: place.name, ...(place.native && { alternateName: place.native }), image: picture.url },
            ...geoOf(world, place.at),
            ...(world.about && { containedInPlace: world.about }),
          },
        },
        breadcrumbs([
          { name: world.name, url: address },
          { name: world.index.name, url: `${address}places/` },
          { name: place.name, url },
        ]),
      ],
    }),
    name = escapeHtml(place.name);
  return wholePage(world, {
    head,
    way: `<a href="../../">${escapeHtml(world.name)}</a> › <a href="../">${escapeHtml(world.index.name)}</a> › ${name}`,
    body: `<a class="view" href="../../#view=${encodeURIComponent(place.view)}"><img src="../${pictureName(place)}" width="${PLACE_PICTURE.width}" height="${
      PLACE_PICTURE.height
    }" fetchpriority="high" alt="${escapeHtml(picture.alt)}"><span class="go">Step in here, in 3D</span></a>
<h1>${name}</h1>
${place.native ? `<p class="native">${escapeHtml(place.native)}</p>` : ''}
<div class="told"><div>
${linesOf(place.text)}
</div>${mapHtml(world, { box, up: '../', here: place })}</div>
<h2>Close by</h2>
${listHtml(near, '../')}`,
  });
}

/**
 * The page of all the places, on one screen: the map with their names, and beside it each with its small picture.
 *
 * @param {object} world As for `placePageHtml`; its `index` has `name`, `title`, `description`, `heading`, `text` and `picture`, the named view it shows.
 * @param {{ address: string, box: number[] }} site
 * @returns {string} The page.
 */
export function placesPageHtml(world, { address, box }) {
  const { index, places } = world,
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
            itemListElement: places.map(({ name, slug }, i) => ({ '@type': 'ListItem', position: i + 1, name, url: `${url}${slug}/` })),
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
    wide: true,
    body: `<div class="top"><div><h1>${escapeHtml(index.heading)}</h1>
${linesOf(index.text)}</div>
<a class="go" href="../#view=${encodeURIComponent(index.picture)}">Fly over it, in 3D</a></div>
<div class="both">${mapHtml(world, { box, up: '', named: true })}
${listHtml(places, '')}</div>`,
  });
}
