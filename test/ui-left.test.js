import assert from 'node:assert/strict';
import test from 'node:test';
import { mulberry32 } from '../math/numbers/random.js';
import { createSceneFlash } from '../rendering/films/scene-flash.js';
import { createHudRoom } from '../runtime/pages/hud-room.js';
import { ARTICLE_LINK, parseArticle, placeArticlePath, plainArticleParagraph, plainArticleSections } from '../runtime/pages/articles.js';
import { escapeHtml } from '../runtime/pages/html-text.js';
import { createJourneyStore } from '../runtime/visitor/journey.js';
import { slugify } from '../runtime/pages/site-addresses.js';
import { createSitePages, pageCard } from '../runtime/wiki/site-pages.js';
import { createWikiCatalog } from '../runtime/wiki/wiki-catalog.js';
import { createTitleBackdrop } from '../rendering/pages/title-backdrop.js';
import { ridgeNoise } from '../rendering/pages/title-backdrop-sprites.js';

test('scene flash pulses exposure, bloom boost, light spill, dark dips, and clears cleanly', () => {
  const renderer = { toneMappingExposure: 1.0 };
  const uniform = { value: 1.2 };
  let bloomBoost = 0;
  const spills = [];

  const flash = createSceneFlash({
    renderer,
    exposureUniform: () => uniform,
    setBloomBoost: v => {
      bloomBoost = v;
    },
    onLightSpill: (...args) => spills.push(args),
  });

  flash.trigger(0xffaa33, 0.5, { x: 4, y: 1, z: -2 });
  assert.equal(spills.length, 1);
  assert.equal(spills[0][1], 2.15);
  assert.ok(renderer.toneMappingExposure > 1.0);
  assert.ok(uniform.value > 1.2);
  assert.ok(bloomBoost > 20);

  flash.update(0.25);
  assert.ok(bloomBoost > 0 && bloomBoost < 10);

  flash.update(0.5);
  assert.equal(renderer.toneMappingExposure, 1.0);
  assert.equal(uniform.value, 1.2);
  assert.equal(bloomBoost, 0);

  // Dark flash dips exposure without emitting a light spill or bloom boost.
  flash.trigger(0x000000, 0.4, { x: 0, y: 0, z: 0 });
  assert.equal(spills.length, 1);
  assert.ok(renderer.toneMappingExposure < 1.0);
  assert.equal(bloomBoost, 0);

  flash.clear();
  assert.equal(renderer.toneMappingExposure, 1.0);
  assert.equal(uniform.value, 1.2);
  assert.equal(bloomBoost, 0);
});

test('hud room tracks right-column bounds, conditional overlays, throttling, and overlap queries', () => {
  const elements = new Map([
    ['mini', { rect: { left: 900, top: 20, width: 120, height: 120 }, textContent: '' }],
    ['badge', { rect: { left: 920, top: 150, width: 100, height: 24 }, textContent: 'High' }],
    ['caption', { rect: { left: 200, top: 500, width: 400, height: 40 }, textContent: '' }],
    ['compass', { rect: { left: 300, top: 10, width: 200, height: 30 }, textContent: '' }],
  ]);

  const hud = createHudRoom({
    getElement: id => elements.get(id) ?? null,
    getRect: el => el.rect,
    rightColumn: ['mini', 'badge'],
    conditional: ['caption'],
    extra: ['compass'],
    readEvery: 0.5,
  });

  hud.update(0.1);
  assert.equal(hud.room.right.left, 900);
  assert.equal(hud.room.right.bottom, 174);
  assert.equal(hud.room.shared, 2);
  assert.equal(hud.room.count, 3);
  assert.equal(hud.overlaps(910, 30, 930, 50), true);
  assert.equal(hud.overlaps(310, 15, 350, 25), false); // compass is extra-only
  assert.equal(hud.overlapsAll(310, 15, 350, 25), true);
  assert.equal(hud.overlaps(250, 510, 280, 520), false); // empty caption skipped

  // Mutate while throttled: boxes stay unchanged until readEvery elapses.
  elements.get('caption').textContent = 'Harbour bell rings at dusk.';
  hud.update(0.2);
  assert.equal(hud.room.shared, 2);

  hud.update(0.35);
  assert.equal(hud.room.shared, 3);
  assert.equal(hud.overlaps(250, 510, 280, 520), true);
});

test('an article is read as sections, links and plain text', () => {
  const sections = parseArticle('Opening note.\n\n## History\nFirst [[Northport|the port]] line.\n\nSecond [[Alder]] line.');
  assert.equal(sections.length, 2);
  assert.equal(sections[0].title, null);
  assert.equal(sections[1].title, 'History');
  assert.equal(plainArticleParagraph('See [[Northport|the port]] now.'), 'See the port now.');
  assert.deepEqual(
    plainArticleSections({ lede: 'Pilot of [[Northport]].', sections: [{ title: 'Service', paras: ['Guards [[Northport|the port]].'] }] }),
    [
      { title: null, paras: ['Pilot of Northport.'] },
      { title: 'Service', paras: ['Guards the port.'] },
    ],
  );
  assert.ok(ARTICLE_LINK.test('[[Alder]]'));
  assert.equal(escapeHtml('<a & "b">'), '&lt;a &amp; &quot;b&quot;&gt;');
});

test('journey store records, matches, consumes, and tolerates blocked storage', () => {
  const backing = new Map();
  let blocked = false;
  const store = createJourneyStore({
    storageKey: 'test:journey',
    getStorage: () => ({
      setItem(k, v) {
        if (blocked) throw new Error('blocked');
        backing.set(k, v);
      },
      getItem(k) {
        if (blocked) throw new Error('blocked');
        return backing.get(k) ?? null;
      },
      removeItem(k) {
        if (blocked) throw new Error('blocked');
        backing.delete(k);
      },
    }),
  });

  const arrivals = [];
  store.onArrival('place', id => arrivals.push(id));
  store.arrive({ kind: 'place', id: 'harbour' });
  assert.deepEqual(arrivals, ['harbour']);

  const record = { land: 'valley', x: 50, z: -20, up: 12, fly: true, aim: { kind: 'place', id: 'harbour' } };
  store.note(record);
  assert.deepEqual(store.take('valley', 50, -20), record);
  assert.equal(store.take('valley', 50, -20), null);

  store.note(record);
  assert.equal(store.take('valley', 51, -20), null);
  assert.equal(backing.size, 0);

  blocked = true;
  store.note(record);
  assert.equal(store.take('valley', 50, -20), null);
});

test('site pages generates slugs, linked pages, titles, and land lookups', () => {
  assert.equal(slugify("Harbour's Édge — North!"), 'harbours-edge-north');

  const events = [
    {
      id: 'dawn',
      title: 'The Harbour Dawn',
      where: 'Northport Quay',
      space: 'valley',
      at: 'quay',
      who: ['alder'],
      narration: ['Mist lifts.'],
    },
    { id: 'spire', title: 'Watchtower Bell', where: 'High Watch', space: 'watch', who: ['alder'], narration: ['A bell tolls.'] },
  ];
  const characters = {
    alder: { name: 'Captain Alder', role: 'Harbour Master', desc: 'Keeps watch over the piers.', home: { at: 'quay' } },
  };
  const locations = [
    { id: 'quay', at: 'quay', space: 'valley', name: 'Northport Quay', desc: 'Stone piers along the cove.' },
    { id: 'market', at: 'quay', off: [40, 10], space: 'valley', name: 'Fish Market', desc: 'Morning stalls by the quay.' },
  ];
  const places = { quay: { x: 100, z: 200 } };
  const visions = [{ id: 'watch', title: 'High Watch', desc: 'A lonely cliff tower.' }];
  const atlasPlaces = [{ vision: 'watch', n: 'Cliff Watch' }];
  const wiki = [{ id: 'craft', title: 'Seafaring', intro: 'Ships and tides.', terms: [['Cog', 'A stout trading vessel.']] }];

  const site = createSitePages({
    site: 'Coastland',
    siteTitle: 'Coastland Atlas',
    siteDesc: 'An explorable coastal valley.',
    eventsDesc: 'All scenes.',
    mapDesc: 'All places.',
    getEvents: () => events,
    getEventOrder: () => ['dawn', 'spire'],
    getCharacters: () => characters,
    getLocations: () => locations,
    getPlaces: () => places,
    getVisions: () => visions,
    getAtlasPlaces: () => atlasPlaces,
    getWiki: () => wiki,
    getPeopleIntro: () => 'People of the coast.',
    lands: ['valley', 'highlands'],
    setHosts: { watch: 'highlands' },
    defaultLand: 'valley',
  });

  const pages = site.sitePages(false);
  assert.ok(pages.some(p => p.path === ''));
  assert.ok(pages.some(p => p.path === 'scene/the-harbour-dawn'));
  assert.ok(pages.some(p => p.path === 'location/cliff-watch'));
  assert.ok(pages.some(p => p.path === 'person/captain-alder'));
  assert.ok(pages.some(p => p.path === 'wiki/craft/cog'));
  assert.equal(site.pageTitle('location/northport-quay'), 'Northport Quay · Coastland');
  assert.equal(site.pageTitle('wiki/location/northport-quay'), 'Northport Quay · Coastland', "a place's article has its title");
  assert.equal(site.pageTitle('unknown/page'), 'Coastland Atlas');
  assert.equal(site.landOfSpace('watch'), 'highlands');
  assert.equal(site.landOfPath('scene/harbour-dawn'), 'valley');
  assert.equal(site.landOfPath('location/cliff-watch'), 'highlands');
  assert.equal(site.landOfPath('location/cliff%2Dwatch'), 'highlands');
  assert.equal(site.landOfPath('location/100%'), 'valley');

  // a place page with an article carries its text and the pages it names, as a term page does
  const catalog = createWikiCatalog({
    kinds: [{ id: 'location', name: 'Place' }],
    articles: [
      { kind: 'location', name: 'Northport Quay', lede: 'Stone piers along the cove.', text: 'By the [[Fish Market]].' },
      { kind: 'location', name: 'Fish Market', lede: 'Morning stalls.', place: { path: 'location/fish-market' } },
    ],
  });
  const withArticles = createSitePages({
    site: 'Coastland',
    siteTitle: 'Coastland Atlas',
    siteDesc: '',
    getEvents: () => events,
    getCharacters: () => characters,
    getLocations: () => locations,
    getPlaces: () => places,
    getVisions: () => visions,
    getAtlasPlaces: () => atlasPlaces,
    getCatalog: () => catalog,
    lands: ['valley', 'highlands'],
    setHosts: { watch: 'highlands' },
    defaultLand: 'valley',
  });
  const quay = withArticles.sitePages().find(p => p.path === 'location/northport-quay');
  assert.deepEqual(
    quay.text.flatMap(({ paras }) => paras),
    ['Stone piers along the cove.', 'By the Fish Market.'],
  );
  assert.deepEqual(quay.links.find(g => g.label === 'Named here').items, [{ path: 'location/fish-market', name: 'Fish Market' }]);
  const watch = withArticles.sitePages().find(p => p.path === 'location/cliff-watch');
  assert.equal(watch.text, null);
  assert.ok(!watch.links.some(g => g.label === 'Named here'));

  // the landing page alone is the list's first page, and its card links the site's sections under the site's path
  assert.deepEqual(site.homePage(), pages[0]);
  assert.equal(
    pageCard(site.homePage(), { base: '/coast/', siteName: 'Coastland' }),
    '<section id="t-route" class="tt-card tt-index"><nav aria-label="Pages"><p><b>Explore</b> <a href="/coast/events/">Events</a> · ' +
      '<a href="/coast/map/">Map</a> · <a href="/coast/wiki/">People</a></p></nav></section>',
  );
  const person = pages.find(p => p.path === 'person/captain-alder');
  const text = [
    { title: null, paras: ['A <bold> captain & pilot.'] },
    { title: 'Service', paras: ['Guards the harbour.'] },
  ];
  const card = pageCard({ ...person, text }, { base: '/', siteName: 'Coastland' });
  assert.ok(
    card.startsWith('<section id="t-route" class="tt-card"><span><a href="/">Coastland</a> · <a href="/wiki/">People</a></span>'),
    'the way back',
  );
  assert.ok(
    card.includes(
      '<h1>Captain Alder</h1><div class="tt-text"><p>A &lt;bold&gt; captain &amp; pilot.</p> <h2>Service</h2> <p>Guards the harbour.</p></div>',
    ),
  );

  // a section the world adds joins the Explore line, and is a page of its own with its title
  const withGraph = createSitePages({
    site: 'Coastland',
    siteTitle: 'Coastland Atlas',
    siteDesc: '',
    getEvents: () => events,
    getCharacters: () => characters,
    getLocations: () => locations,
    sections: [{ path: 'graph', name: 'Graph', desc: () => 'Everything, tied.' }],
  });
  assert.deepEqual(
    withGraph.homePage().links[0].items.map(i => i.path),
    ['events', 'map', 'wiki', 'graph'],
  );
  const graphPage = withGraph.sitePages(false).find(p => p.path === 'graph');
  assert.equal(graphPage.desc, 'Everything, tied.');
  assert.equal(withGraph.pageTitle('graph'), 'Graph · Coastland');
});

test('pages of one name are told apart by title, lead to each other, and name one address where they tell the same', () => {
  const site = createSitePages({
    site: 'Coastland',
    titles: { map: 'The coast on one sheet' },
    kindTitles: { person: 'Coastland person', term: 'Coastland term', place: 'Coastland place' },
    siteTitle: 'Coastland Atlas',
    siteDesc: '',
    getEvents: () => [
      { id: 'dawn', title: 'Dawn', where: 'Quay', who: ['alder', 'alder'], space: 'valley' },
      { id: 'dusk', title: 'Dusk', where: 'Quay', who: [], space: 'valley' },
    ],
    getCharacters: () => ({ alder: { name: 'Alder', desc: 'A pilot.' } }),
    getLocations: () => [{ id: 'mill', name: 'Old Mill', space: 'valley', desc: 'A mill by the weir.' }],
    getWiki: () => [
      {
        id: 'places',
        title: 'Places',
        intro: 'Where things are.',
        terms: [
          ['Old Mill', 'A mill by the weir.'],
          ['Alder', 'A tree of wet ground.'],
        ],
      },
    ],
    lands: ['valley'],
    defaultLand: 'valley',
  });
  const pages = site.sitePages();
  const at = path => pages.find(p => p.path === path);
  const linked = (page, label) => page.links.find(g => g.label === label)?.items.map(i => i.path);
  assert.equal(new Set(pages.map(p => p.title)).size, pages.length, 'no title twice');
  for (const page of pages.filter(p => p.path)) assert.equal(site.pageTitle(page.path), page.title, `${page.path}: the tab's title`);
  assert.equal(at('wiki/places/old-mill').canonical, 'location/old-mill', "the place's own page is the one to be found");
  assert.equal(at('location/old-mill').canonical, undefined);
  assert.equal(at('wiki/places/alder').canonical, undefined, 'a tree and a pilot are two pages');
  assert.deepEqual(linked(at('person/alder'), 'Also'), ['wiki/places/alder']);
  assert.deepEqual(linked(at('scene/dawn'), 'Who'), ['person/alder'], 'each once');
  assert.deepEqual(linked(at('scene/dawn'), 'Before and after'), ['scene/dusk']);
  assert.ok(!linked(at('wiki/places/alder'), 'Places').includes('wiki/places/alder'), 'no page leads to itself');
  assert.deepEqual(at('scene/dawn').section, { name: 'Scenes', path: 'events' });
});

test('ridgeNoise produces bounded deterministic profiles and createTitleBackdrop runs cleanly with standalone defaults', () => {
  const r1 = ridgeNoise(64, mulberry32(42), 5);
  const r2 = ridgeNoise(64, mulberry32(42), 5);
  assert.equal(r1.length, 65);
  assert.deepEqual(r1, r2);
  for (let i = 0; i < r1.length; i++) assert.ok(r1[i] >= 0 && r1[i] <= 1);

  const ops = [];
  let blobCalls = 0;
  const makeCtx = () => {
    const grad = { addColorStop() {} };
    return {
      save() {},
      restore() {},
      beginPath() {},
      closePath() {},
      rect() {},
      clip() {},
      scale() {},
      arc() {},
      fill() {},
      fillRect() {
        ops.push('fillRect');
      },
      drawImage() {
        ops.push('drawImage');
      },
      createLinearGradient: () => grad,
      createRadialGradient: () => grad,
    };
  };
  const makeCanvas = (cw = 0, ch = 0) => ({
    width: 0,
    height: 0,
    style: {},
    clientWidth: cw,
    clientHeight: ch,
    style: {},
    getContext: () => makeCtx(),
    toBlob: cb => {
      blobCalls++;
      cb({ mock: true });
    },
  });
  const rafs = new Map();
  let nextId = 0;
  let resizeFn = null;
  let removedResize = false;
  const host = {
    document: { createElement: () => makeCanvas() },
    window: {
      addEventListener(type, fn) {
        if (type === 'resize') resizeFn = fn;
      },
      removeEventListener(type, fn) {
        if (type === 'resize' && fn === resizeFn) removedResize = true;
      },
    },
    Path2D: class {
      moveTo() {}
      lineTo() {}
      closePath() {}
    },
    matchMedia: () => ({ matches: false }),
    devicePixelRatio: 1,
    performance: { now: () => 100 },
    requestAnimationFrame(cb) {
      const id = ++nextId;
      rafs.set(id, cb);
      return id;
    },
    cancelAnimationFrame(id) {
      rafs.delete(id);
    },
    URL: { createObjectURL: () => 'blob:mock' },
  };

  const canvas = makeCanvas(640, 360);
  const ctrl = createTitleBackdrop(canvas, { seed: 7, layers: [{ kind: 'sky' }, { kind: 'range' }, { kind: 'clouds', count: 3 }], host });
  const step = t => {
    const list = [...rafs.values()];
    rafs.clear();
    for (const cb of list) cb(t);
  };
  step(100);
  step(150);
  assert.equal(canvas.width, 640);
  assert.equal(canvas.height, 360);
  assert.ok(ops.includes('drawImage'));

  let kept = null;
  ctrl.freeze();
  step(200);
  assert.equal(blobCalls, 1); // the frozen paint was encoded before stop
  ctrl.stop(url => {
    kept = url;
  });
  assert.equal(blobCalls, 1); // stop reused that snapshot instead of encoding in the world
  assert.equal(kept, 'blob:mock');
  assert.equal(canvas.width, 0);
  assert.equal(removedResize, true);
});
