import test from 'node:test';
import assert from 'node:assert/strict';
import { demoteSiteHeading, isUnlisted } from '../scripts/site.mjs';

test('isUnlisted keeps the named top-level paths out of the index, never the landing page', () => {
  const unlisted = ['settings', 'controls'];
  assert.equal(isUnlisted('settings', unlisted), true);
  assert.equal(isUnlisted('controls', unlisted), true);
  assert.equal(isUnlisted('', unlisted), false);
  assert.equal(isUnlisted('person/settings-keeper', unlisted), false);
  assert.equal(isUnlisted('wiki/settings', unlisted), false);
  assert.equal(isUnlisted('settings', []), false);
});

test('demoteSiteHeading leaves one top-level heading: the site heading becomes a paragraph of the same class', () => {
  const page =
    '<div id="title"><h1 class="t-brand">Coastland<em>An atlas</em></h1></div>' + '<section id="t-route"><h1>Captain Alder</h1></section>';
  const out = demoteSiteHeading(page, 't-brand');
  assert.equal(
    out,
    '<div id="title"><p class="t-brand">Coastland<em>An atlas</em></p></div><section id="t-route"><h1>Captain Alder</h1></section>',
  );
  assert.equal((out.match(/<h1/g) || []).length, 1);
  assert.equal(demoteSiteHeading(page, ''), page);
  assert.equal(demoteSiteHeading(page, 'other'), page);
  assert.equal(demoteSiteHeading('<h1 id="x" class="big t-brand wide">A</h1>', 't-brand'), '<p id="x" class="big t-brand wide">A</p>');
});
