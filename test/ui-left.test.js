import assert from 'node:assert/strict';
import test from 'node:test';
import { mulberry32 } from '../math/random.js';
import { createSceneFlash } from '../rendering/scene-flash.js';
import { createHudRoom } from '../runtime/hud-room.js';
import {
  ARTICLE_LINK,
  collectArticleLinks,
  createArticleCatalog,
  formatArticleText,
  parseArticle,
  placeArticlePath,
  plainArticleParagraph,
} from '../runtime/articles.js';
import { createArticlePageRenderer, escapeHtml, renderArticleParagraph } from '../runtime/article-page.js';
import { createJourneyStore } from '../runtime/journey.js';
import { createSitePages, pageCard, slugify } from '../runtime/site-pages.js';
import { createTitleBackdrop, ridgeNoise } from '../rendering/title-backdrop.js';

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

test('articles catalog and article page renderer parse sections, links, plain text, and HTML', async () => {
  const sections = parseArticle('Opening note.\n\n## History\nFirst [[Northport|the port]] line.\n\nSecond [[Alder]] line.');
  assert.equal(sections.length, 2);
  assert.equal(sections[0].title, null);
  assert.equal(sections[1].title, 'History');
  assert.equal(plainArticleParagraph('See [[Northport|the port]] now.'), 'See the port now.');
  assert.ok(ARTICLE_LINK.test('[[Alder]]'));

  const characters = {
    alder: { name: 'Captain Alder', desc: 'Harbour master of Northport.', faction: 'watch', role: 'Captain', race: 'Coastal' },
    mira: { name: 'Mira Vance', desc: 'Cartographer.', faction: 'guild', role: 'Surveyor', race: 'Highlander' },
  };
  const factions = {
    watch: { label: 'Harbour Watch', color: '#4488aa' },
    guild: { label: 'Survey Guild', color: '#aa7733' },
  };
  const wikiSections = [
    { id: 'places', title: 'Landmarks', intro: 'Notable sites.', terms: [['Northport', 'A walled harbour.', { book: 1, who: ['alder'] }]] },
  ];
  const targets = new Map([
    ['captain-alder', { kind: 'person', path: 'person/captain-alder', name: 'Captain Alder', id: 'alder' }],
    ['alder', { kind: 'person', path: 'person/captain-alder', name: 'Captain Alder', id: 'alder' }],
    ['northport', { kind: 'term', path: 'wiki/places/northport', name: 'Northport' }],
    ['the-lighthouse', { kind: 'place', path: 'location/the-lighthouse', name: 'The Lighthouse' }],
  ]);
  // two place pages: the lighthouse has an article of its own, Northport's page shares the term's
  const placePages = {
    'the-lighthouse': { id: 'light', name: 'The Lighthouse', lede: 'A white tower on the point.', kind: 'landmark' },
    northport: { id: 'port', name: 'Northport', lede: 'The harbour town.' },
  };
  const resolveLink = name => targets.get(slugify(name)) ?? null;

  const catalog = createArticleCatalog({
    load: async () => ({
      personArticles: { alder: '## Service\nGuards [[Northport|the harbour]] alongside [[Mira|Unknown]].' },
      termArticles: { places: { northport: 'Built by [[Captain Alder]] on the bay.' } },
      placeArticles: { light: '## The lamp\nKept lit by [[Mira Vance|the surveyor]] for ships bound to [[Northport]].' },
    }),
    resolveLink,
    getCharacters: () => characters,
    getSections: () => wikiSections,
    findPlace: segment => placePages[segment] ?? null,
    slug: slugify,
  });

  assert.equal(catalog.hasLoaded(), false);
  assert.throws(() => catalog.findEntry('person/captain-alder'));
  await catalog.load();
  assert.equal(catalog.hasLoaded(), true);

  const personEntry = catalog.findEntry('person/captain-alder');
  assert.equal(personEntry.name, 'Captain Alder');
  assert.equal(formatArticleText(personEntry), 'Harbour master of Northport. Service. Guards the harbour alongside Unknown.');
  assert.deepEqual(
    collectArticleLinks(personEntry, resolveLink).map(t => t.path),
    ['wiki/places/northport'],
  );

  const termEntry = catalog.findEntry('wiki/places/northport');
  assert.equal(termEntry.kind, 'term');
  assert.equal(catalog.findEntry('person/nobody'), null);

  const placeEntry = catalog.findEntry('location/the-lighthouse');
  assert.equal(placeEntry.kind, 'place');
  assert.equal(placeEntry.path, 'location/the-lighthouse');
  // read in the encyclopedia at its own address, which is not the place's (that one travels there)
  assert.equal(placeEntry.article, 'wiki/location/the-lighthouse');
  assert.equal(placeArticlePath(placeEntry.path), placeEntry.article);
  assert.equal(placeEntry.placeKind, 'landmark');
  assert.deepEqual(catalog.findEntry('wiki/location/the-lighthouse'), placeEntry);
  assert.equal(catalog.findEntry('wiki/location/nowhere'), null);
  assert.deepEqual([personEntry.article, termEntry.article], ['person/captain-alder', 'wiki/places/northport']);
  assert.equal(
    formatArticleText(placeEntry),
    'A white tower on the point. The lamp. Kept lit by the surveyor for ships bound to Northport.',
  );
  assert.deepEqual(
    collectArticleLinks(placeEntry, resolveLink).map(t => t.path),
    ['wiki/places/northport'],
  );
  // a place without an article of its own shares the article of the term of its name
  const sharedEntry = catalog.findEntry('location/northport');
  assert.equal(sharedEntry.lede, 'The harbour town.');
  assert.deepEqual(sharedEntry.sections, termEntry.sections);
  assert.equal(catalog.findEntry('location/nowhere'), null);

  assert.equal(escapeHtml('<a & "b">'), '&lt;a &amp; &quot;b&quot;&gt;');
  assert.ok(renderArticleParagraph('Visit [[Northport|port]] & [[Missing]].', resolveLink).includes('data-go="Northport"'));

  const pageRenderer = createArticlePageRenderer({
    resolveLink,
    getCharacters: () => characters,
    getFactions: () => factions,
    getEvents: () => [{ n: 1, title: 'Harbour Dawn', who: ['alder'] }],
    bookTitles: { 1: 'First Chronicle' },
    renderPortrait: (id, name, small) => `<img alt="${name}" data-id="${id}" data-s="${small ?? 0}">`,
    hasWorldActor: id => id === 'alder',
    formatSceneMark: ev => `I.${ev.n}`,
  });

  const personHtml = pageRenderer.renderEntryPage(personEntry);
  assert.ok(personHtml.includes('data-find="alder"'));
  assert.ok(personHtml.includes('Harbour Dawn'));
  assert.ok(personHtml.includes('class="wlink k-term"'));

  const termHtml = pageRenderer.renderEntryPage(termEntry);
  assert.ok(termHtml.includes('First Chronicle'));
  assert.ok(termHtml.includes('data-actor="alder"'));

  // a place's page: its kicker, a way there, the map when it has a spot, its scenes, and what its article names
  const placeRenderer = createArticlePageRenderer({
    resolveLink,
    getCharacters: () => characters,
    getFactions: () => factions,
    getPlaceKicker: entry => `Landmark · ${entry.placeKind}`,
    getScenesAt: entry => (entry.id === 'light' ? [{ n: 2, title: 'Lamp Night' }] : []),
    entryLinks: entry => catalog.entryLinks(entry),
    hasMapSpot: entry => entry.id === 'light',
    formatSceneMark: ev => `I.${ev.n}`,
  });
  const placeHtml = placeRenderer.renderEntryPage(placeEntry);
  assert.ok(placeHtml.includes('<small>Landmark · landmark</small>'));
  assert.ok(placeHtml.includes('‹ Places'));
  assert.ok(placeHtml.includes('data-travel="location/the-lighthouse">Go there'));
  assert.ok(placeHtml.includes('data-map="location/the-lighthouse">Show on the map'));
  assert.ok(placeHtml.includes('<b>Scenes here</b>') && placeHtml.includes('data-scene="2"'));
  assert.ok(placeHtml.includes('<b>Named here</b>') && placeHtml.includes('class="wnamed k-term" data-go="Northport"'));
  assert.ok(!placeHtml.includes('data-find'), 'a place has no one to find');
  const sharedHtml = placeRenderer.renderEntryPage(sharedEntry);
  assert.ok(!sharedHtml.includes('data-map=') && !sharedHtml.includes('Scenes here'));
  // what the shared article names: Captain Alder, as his chip
  assert.ok(sharedHtml.includes('<b>Named here</b><div class="prow"><button data-actor="alder"'));
  const bare = placeRenderer.renderEntryPage({ ...placeEntry, sections: [] });
  assert.ok(bare.includes('class="wsoon"') && !bare.includes('Named here'));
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
    findEntry: path =>
      path === 'location/northport-quay' ? { path, sections: [{ title: null, paras: ['By the [[Fish Market]].'] }] } : null,
    entryLinks: () => [{ path: 'location/fish-market', name: 'Fish Market' }],
    entryText: () => 'Stone piers along the cove. By the Fish Market.',
    lands: ['valley', 'highlands'],
    setHosts: { watch: 'highlands' },
    defaultLand: 'valley',
  });
  const quay = withArticles.sitePages().find(p => p.path === 'location/northport-quay');
  assert.equal(quay.text, 'Stone piers along the cove. By the Fish Market.');
  assert.deepEqual(quay.links.find(g => g.label === 'Named here').items, [{ path: 'location/fish-market', name: 'Fish Market' }]);
  const watch = withArticles.sitePages().find(p => p.path === 'location/cliff-watch');
  assert.equal(watch.text, null);
  assert.ok(!watch.links.some(g => g.label === 'Named here'));

  // the landing page alone is the list's first page, and its card links the site's sections under the site's path
  assert.deepEqual(site.homePage(), pages[0]);
  assert.equal(
    pageCard(site.homePage(), { base: '/coast/', siteName: 'Coastland' }),
    '<section id="t-route" class="t-index"><nav aria-label="Pages"><p><b>Explore</b> <a href="/coast/events/">Events</a> · ' +
      '<a href="/coast/map/">Map</a> · <a href="/coast/wiki/">People</a></p></nav></section>',
  );
  const person = pages.find(p => p.path === 'person/captain-alder');
  const card = pageCard({ ...person, text: 'A <bold> captain & pilot.' }, { base: '/', siteName: 'Coastland' });
  assert.ok(card.startsWith('<section id="t-route"><span>'));
  assert.ok(card.includes('<h1>Captain Alder</h1><p>A &lt;bold&gt; captain &amp; pilot.</p>'));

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
    clientWidth: cw,
    clientHeight: ch,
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
  const ctrl = createTitleBackdrop(canvas, { seed: 7, cloudCount: 3, host });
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
