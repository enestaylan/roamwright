import assert from 'node:assert/strict';
import { test } from 'node:test';
import { layTitle, titleText } from '../runtime/loading/lay-title.js';
import { HAS_ICON, PAGE_ICONS, addPageIcon, iconLink, pageIcon } from '../runtime/pages/page-icon.js';
import { fakePage } from '../tools/fake-page.mjs';

const drawnIn = address => decodeURIComponent(address.replace('data:image/svg+xml,', ''));

test('an icon is one of the engine’s, shapes of the page’s own, or an address', () => {
  for (const [name, shapes] of Object.entries(PAGE_ICONS)) {
    assert.ok(drawnIn(pageIcon(name)).includes(shapes), name);
    assert.match(iconLink(pageIcon(name)), HAS_ICON);
  }
  assert.ok(drawnIn(pageIcon('<path d="M0 0h9"/>', { ink: '#abcdef' })).includes('<g fill="#abcdef"><path d="M0 0h9"/></g>'));
  assert.equal(pageIcon('/icon.png'), '/icon.png');
});

test('a page gets one icon: its title’s, else the engine’s', () => {
  const { document } = fakePage(),
    links = () => document.querySelectorAll('link').map(({ href }) => href);
  layTitle({ name: 'Haven', icon: 'tower', theme: { accent: '#ffb84d' } }, document);
  addPageIcon(document);
  assert.deepEqual(links(), [pageIcon('tower', { ink: '#ffb84d' })]);
  assert.equal(titleText({ name: 'Haven' }).icon, pageIcon());
});
