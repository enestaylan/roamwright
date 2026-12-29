import assert from 'node:assert/strict';
import { test } from 'node:test';
import vm from 'node:vm';
import { countVisits } from '../runtime/pages/count-visits.js';

/** What the script does in a page at `origin`: the address it asks for, and what it told. */
function run(html, origin, webdriver = false) {
  const asked = [],
    window = {},
    page = {
      window,
      navigator: { webdriver },
      location: { origin },
      document: { createElement: () => ({}), head: { appendChild: tag => asked.push(tag.src) } },
      get dataLayer() {
        return window.dataLayer;
      },
      gtag: (...args) => window.gtag(...args),
    };
  vm.runInNewContext(html.replace(/^<script>|<\/script>$/g, ''), page);
  return { asked, told: (window.dataLayer ?? []).map(args => [...args]) };
}

test('a visit is counted on the published site alone, under its world', () => {
  const html = countVisits({ id: 'G-0000000000', origin: 'https://example.com', world: 'Mill </script> & Brook' }),
    { asked, told } = run(html, 'https://example.com');
  assert.deepEqual(asked, ['https://www.googletagmanager.com/gtag/js?id=G-0000000000']);
  assert.equal(told[1][1], 'G-0000000000');
  assert.equal(told[1][2].send_page_view, false);
  assert.deepEqual(told[2].slice(0, 2), ['event', 'page_view']);
  assert.equal(told[2][2].content_group, 'Mill </script> & Brook');
  assert.equal(html.match(/<\/script>/g).length, 1, 'a name cannot end the script');
  assert.deepEqual(run(html, 'http://localhost:8765').asked, []);
  assert.deepEqual(run(html, 'https://example.com', true).asked, []);
  assert.equal(countVisits({ origin: 'https://example.com' }), '');
});
