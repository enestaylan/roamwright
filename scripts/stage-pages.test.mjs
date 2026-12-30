import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { makePages } from './make-pages.mjs';
import { landingCards } from './public-pages.mjs';
import { deadLinks } from './sitemap.mjs';
import { stagePages } from './stage-pages.mjs';

const MAP = '<script type="importmap">{"imports":{"kit":"../node_modules/kit/main.js","kit/more/":"../node_modules/kit/extra/"}}</script>';

function engine(t, files) {
  const root = mkdtempSync(path.join(tmpdir(), 'stage-pages-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const folder of ['examples', 'geometry', 'math', 'motion', 'rendering', 'runtime', 'licenses', 'docs'])
    mkdirSync(path.join(root, folder));
  const all = {
    'index.html': '<p>The landing page</p>',
    'index.js': '',
    LICENSE: '',
    'node_modules/kit/LICENSE': '',
    'node_modules/kit/main.js': '',
    'examples/a.html': `${MAP}<script type="module" src="./a.js"></script>`,
    ...files,
  };
  for (const [name, text] of Object.entries(all)) {
    mkdirSync(path.dirname(path.join(root, name)), { recursive: true });
    writeFileSync(path.join(root, name), text);
  }
  return root;
}

// Every address in the staged pages and in the scripts they load leads to a file of the site, and every script stands in the folder named
// by its contents.
function checkReferences(site, { folder, files }) {
  assert.match(folder, /^made-[0-9a-f]{12}$/);
  assert.deepEqual(readdirSync(path.join(site, folder)).sort(), [...files].sort());
  const pages = [...readdirSync(site, { recursive: true }).filter(name => name.endsWith('.html') && !name.startsWith('docs/'))],
    there = (from, name) => assert.ok(existsSync(path.join(site, path.dirname(from), name)), `${from} asks for ${name}`);
  for (const page of pages) {
    const html = readFileSync(path.join(site, page), 'utf8');
    assert.doesNotMatch(html, /importmap/, page);
    for (const [, name] of html.matchAll(/\b(?:src|href)="([^"#?:]+)["?#]/g)) {
      if (/^docs\/.+\.html$/.test(name)) continue; // a guide: made by TypeDoc, and looked for by describeSite
      there(page, name);
      if (/\.(js|css)$/.test(name))
        assert.ok(path.posix.join(path.posix.dirname(page), name).startsWith(`${folder}/`), `${page} loads ${name}`);
    }
  }
  const workers = new Set();
  for (const file of files.filter(name => name.endsWith('.js'))) {
    const code = readFileSync(path.join(site, folder, file), 'utf8');
    for (const [, name] of code.matchAll(/(?:\bfrom|\bimport|\bimport\()"([\w@./-]+)"/g)) there(`${folder}/${file}`, name);
    for (const [, name] of code.matchAll(/new URL\("([^"]+)",import\.meta\.url\)/g)) there(`${folder}/${file}`, name, workers.add(name));
  }
  return { pages, workers };
}

test('a page that opens on its title has its words, its style and its picture in it, ahead of the world', async t => {
  const root = engine(t, {
      'examples/a.html': `<html><head>${MAP}</head><body><noscript><h1>Haven</h1></noscript><canvas></canvas><script type="module" data-title="./title.js">
        import { openTitle } from '../rendering/pages/open-title.js';
        import { TITLE } from './title.js';
        openTitle(TITLE);
      </script><script type="module" src="./a.js"></script></body></html>`,
      'examples/a.js': 'console.log(1);',
      'examples/title.js': "export const TITLE = { name: 'Haven', sub: 'By the $& water', backdrop: { layers: [{ kind: 'sky', stops: [[0, '#123456'], [1, '#fedcba']] }] } };", // prettier-ignore
      'rendering/pages/open-title.js':
        "import { layTitle } from '../../runtime/loading/lay-title.js';\nexport const openTitle = title => layTitle(title).paint(title);",
      'runtime/loading/lay-title.js': "export const layTitle = () => 'the words again';",
    }),
    site = path.join(root, 'site'),
    staged = await stagePages(root, site);
  checkReferences(site, staged);
  const html = readFileSync(path.join(site, 'examples/a.html'), 'utf8'),
    at = text => {
      assert.ok(html.includes(text), text);
      return html.indexOf(text);
    };
  assert.doesNotMatch(html, /data-title|the words again/);
  assert.equal(html.match(/<h1/g).length, 1, 'one heading, the title’s');
  assert.ok(at('<style id="tt-style">') < at('</head>'));
  assert.match(html, /--tt-ground: ?linear-gradient\(#123456 0%, ?#fedcba 100%\)/, 'its sky stands before the picture');
  assert.match(html, /<h1 class="tt-name">Haven</);
  assert.ok(at('By the $&amp; water') < at('querySelector(".tt-page")'), 'the picture is drawn as soon as the words are there');
  assert.ok(at('querySelector(".tt-page")') < html.search(/<script type="module"/), 'and before the world is asked for');
  assert.ok(at('Opening the page') > 0);
});

test('a page is staged with what it imports, by its import map, and nothing else', async t => {
  const root = engine(t, {
      'examples/a.js':
        "import { b } from 'kit/more/composer.js';\n// import x from 'kit/more/unused.js';\nconsole.log(b, import('../math/lazy.js'));",
      'math/lazy.js': "import {\n  main,\n} from '../node_modules/kit/main.js';\nconsole.log(main);",
      'node_modules/kit/main.js': "export const main = 'the main part';",
      'node_modules/kit/extra/composer.js': "import { pass } from './pass.js';\nexport const b = pass;",
      'node_modules/kit/extra/pass.js': "export const pass = 'a pass';",
      'node_modules/kit/extra/unused.js': "console.log('unused');",
    }),
    site = path.join(root, 'site'),
    staged = await stagePages(root, site);
  checkReferences(site, staged);
  const code = staged.files.map(name => readFileSync(path.join(site, staged.folder, name), 'utf8')).join('\n');
  for (const text of ['the main part', 'a pass']) assert.ok(code.includes(text), text);
  assert.ok(!code.includes('unused'));
  assert.ok(existsSync(path.join(site, 'licenses/kit.txt')) && existsSync(path.join(site, 'LICENSE')));
});

test('a page that asks for what is not there stops the build', async t => {
  const gone = engine(t, { 'examples/a.js': "import 'kit/more/gone.js';" });
  await assert.rejects(stagePages(gone, path.join(gone, 'site')), /examples\/a\.js.*kit\/more\/gone\.js is not there/);
});

test('a world may stand at a short address: links lead there, and so does the address it had', async t => {
  const page = `<html><head>${MAP.replaceAll('../node', '../../node')}</head><body><a href="../a.html">a</a><script type="module" src="./world.js"></script></body></html>`,
    root = engine(t, {
      'index.html': '<a href="examples/bilkent/index.html">the campus</a> <a href="examples/a.html">a</a>',
      'examples/bilkent/index.html': page,
      'examples/bilkent/world.js': 'console.log(1);',
      'examples/a.js': 'console.log(2);',
    }),
    site = path.join(root, 'site'),
    htmlOf = file => readFileSync(path.join(site, file), 'utf8');
  checkReferences(site, await stagePages(root, site));
  assert.match(htmlOf('index.html'), /<a href="bilkent\/index\.html">the campus<\/a> <a href="examples\/a\.html">/);
  assert.match(htmlOf('bilkent/index.html'), /<a href="\.\.\/examples\/a\.html">[\s\S]*src="\.\.\/made-/);
  assert.match(htmlOf('examples/bilkent/index.html'), /noindex[\s\S]*url=\.\.\/\.\.\/bilkent\/"/);
});

test('each picture of a title comes along under a name of its own, the sharp and the tall one too', async t => {
  const picture = "{ src: './wide.webp', sharp: './sharp.webp', tall: { src: './tall.webp' } }",
    root = engine(t, {
      'examples/a.html': `<html><head>${MAP}</head><body><script type="module" data-title="./title.js">openTitle();</script><script type="module" src="./a.js"></script></body></html>`,
      'examples/a.js': 'console.log(1);',
      'examples/title.js': `export const TITLE = { name: 'Haven', picture: ${picture}, backdrop: false };`,
      ...Object.fromEntries(['wide', 'sharp', 'tall'].map(name => [`examples/${name}.webp`, name])),
    }),
    site = path.join(root, 'site');
  await stagePages(root, site);
  const html = readFileSync(path.join(site, 'examples/a.html'), 'utf8'),
    [img] = html.match(/<img [^>]*>/),
    [, set] = img.match(/srcset="([^"]+)"/),
    [, wide, sharp] = set.match(/^(\S+) 1920w, (\S+) 3840w$/),
    [, tall] = html.match(/<source [^>]*srcset="([^"]+)"/),
    shown = [wide, sharp, tall].map(name => readFileSync(path.join(site, 'examples', name), 'utf8'));
  assert.deepEqual(shown, ['wide', 'sharp', 'tall']);
  assert.ok(img.includes(` src="${wide}"`));
});

test('a package installed further up than beside the engine is found', async t => {
  const root = engine(t, {
      'packages/engine/a.html': `${MAP.replaceAll('../node', './node')}<script type="module">import 'kit/more/part.js';</script>`,
      'node_modules/kit/extra/part.js': "console.log('found above');",
    }),
    site = path.join(root, 'site'),
    { folder, files } = await makePages({ root, pages: ['packages/engine/a.html'], placeOf: () => 'index.html', site, isOwn: () => true });
  assert.ok(files.some(name => readFileSync(path.join(site, folder, name), 'utf8').includes('found above')));
  assert.ok(existsSync(path.join(site, 'index.html.br')));
});

test('another content has another address, a worker’s too, and the same content the same', async t => {
  const page = "new Worker(new URL('./a-worker.js', import.meta.url), { type: 'module' });",
    folderOf = async work => {
      const root = engine(t, {
          'examples/a.js': page,
          'examples/a-worker.js': "import { work } from '../math/work.js';\nwork();",
          'math/work.js': work,
        }),
        site = path.join(root, 'site'),
        staged = await stagePages(root, site);
      assert.equal(checkReferences(site, staged).workers.size, 1);
      return staged.folder;
    },
    first = await folderOf('export const work = () => postMessage(1);');
  assert.equal(await folderOf('export const work = () => postMessage(1);'), first);
  assert.notEqual(await folderOf('export const work = () => postMessage(2);'), first);
});

test("the engine's own pages are staged whole", async t => {
  const site = mkdtempSync(path.join(tmpdir(), 'stage-pages-'));
  t.after(() => rmSync(site, { recursive: true, force: true }));
  const { pages, workers } = checkReferences(site, await stagePages(path.resolve(import.meta.dirname, '..'), site));
  const examples = readdirSync(path.join(import.meta.dirname, '../examples')).filter(name => name.endsWith('.html'));
  assert.ok(pages.length > examples.length, 'each example, the small place and the landing page');
  assert.equal(
    workers.size,
    new Set(readdirSync(path.join(import.meta.dirname, '../examples'), { recursive: true }).filter(name => /worker\.js$/.test(name))).size +
      1,
    "each example's, and the one that every small world has",
  );
  for (const name of ['./bilkent-worker.js', './from-map-worker.js', './istanbul-today-worker.js', './times-square-worker.js'])
    assert.ok(workers.has(name), name);
  assert.match(readFileSync(path.join(site, 'licenses/three.txt'), 'utf8'), /three\.js authors/);
  const root = path.join(import.meta.dirname, '..'),
    guides = readdirSync(path.join(root, 'docs')).filter(name => name.endsWith('.md')),
    told = ['index.html', 'README.md', ...guides.map(name => `docs/${name}`)]
      .map(name => readFileSync(path.join(root, name), 'utf8'))
      .join('');
  const alone = pages.filter(page => page.startsWith('examples/') && page !== 'examples/index.html' && !told.includes(page));
  const [ofPlaces, others] = [alone.filter(page => page.includes('/location/')), alone.filter(page => !page.includes('/location/'))];
  assert.ok(ofPlaces.length > 50 && pages.includes('bilkent/location/library/index.html'), 'a page for each place of each world');
  for (const page of ofPlaces) {
    const [world, place] = page.split('location/');
    assert.ok(
      readFileSync(path.join(site, world, 'index.html'), 'utf8').includes(`href="location/${place.replace('index.html', '')}"`),
      page,
    );
  }
  assert.deepEqual(others, [], 'publishing stops on a page that no other leads to: link it, or let it say noindex and stay at home');
});

test('every example has a card on the landing page or words of its own, and every card opens an example', () => {
  const at = file => new URL(`../${file}`, import.meta.url),
    cards = landingCards(readFileSync(at('index.html'), 'utf8')),
    examples = readdirSync(at('examples')).filter(name => name.endsWith('.html') && name !== 'index.html'),
    pages = examples.map(name => `examples/${name}`);
  const bare = pages.filter(page => !cards.has(page) && !/<meta\s+name="description"/.test(readFileSync(at(page), 'utf8')));
  assert.deepEqual(bare, [], 'publishing stops on these');
  assert.deepEqual(
    [...cards.keys()].filter(page => page.startsWith('examples/') && !existsSync(at(page))),
    [],
  );
});

test('a world that the landing page opens lays no words or buttons of its own over the picture', () => {
  const at = file => new URL(`../${file}`, import.meta.url),
    worlds = [...landingCards(readFileSync(at('index.html'), 'utf8')).keys()].filter(page => page.startsWith('examples/'));
  assert.ok(worlds.length > 2);
  for (const page of worlds) {
    const [, body] = readFileSync(at(page), 'utf8').match(/<body[^>]*>([\s\S]*)<\/body>/),
      tags = Array.from(body.replace(/<noscript>[\s\S]*?<\/noscript>/g, '').matchAll(/<([a-z][\w-]*)/g), ([, tag]) => tag);
    assert.deepEqual(
      tags.filter(tag => tag !== 'canvas' && tag !== 'script'),
      [],
      `${page}: the keys and the small map come from the kit, and nothing else stands there`,
    );
  }
});

test('a reference is asked for links that lead to no file of it, each told once', t => {
  const folder = mkdtempSync(path.join(tmpdir(), 'dead-links-'));
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  mkdirSync(path.join(folder, 'pages'));
  writeFileSync(path.join(folder, 'index.html'), '<a class="x" href="pages/a.html#top">a</a><a href="https://example.org/gone">out</a>');
  writeFileSync(path.join(folder, 'pages/a.html'), '<a href="../index.html">home</a><a href="b.md#one">b</a><a href="b.md#two">b</a>');
  assert.deepEqual(deadLinks(folder), ['pages/a.html: a link leads to pages/b.md, which is not there']);
});
