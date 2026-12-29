import assert from 'node:assert/strict';
import { test } from 'node:test';
import { layTitle, titleText } from '../runtime/loading/lay-title.js';
import { HAS_TAB_ICON, TAB_ICONS, addTabIcon, tabIconLink, tabIcon } from '../runtime/pages/tab-icon.js';
import { fakePage } from '../tools/fake-page.mjs';

const drawnIn = address => decodeURIComponent(address.replace('data:image/svg+xml,', ''));

test('an icon is one of the engine’s, shapes of the page’s own, or an address', () => {
  for (const [name, shapes] of Object.entries(TAB_ICONS)) {
    assert.ok(drawnIn(tabIcon(name)).includes(shapes), name);
    assert.match(tabIconLink(tabIcon(name)), HAS_TAB_ICON);
  }
  assert.ok(drawnIn(tabIcon('<path d="M0 0h9"/>', { ink: '#abcdef' })).includes('<g fill="#abcdef"><path d="M0 0h9"/></g>'));
  assert.equal(tabIcon('/icon.png'), '/icon.png');
});

test('a page gets one icon: its title’s, else the engine’s', () => {
  const { document } = fakePage(),
    links = () => document.querySelectorAll('link').map(({ href }) => href);
  layTitle({ name: 'Haven', icon: 'tower', theme: { accent: '#ffb84d' } }, document);
  addTabIcon(document);
  assert.deepEqual(links(), [tabIcon('tower', { ink: '#ffb84d' })]);
  assert.equal(titleText({ name: 'Haven' }).icon, tabIcon());
});
