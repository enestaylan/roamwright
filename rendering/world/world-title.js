/**
 * The title of a world that `createWorld` makes: the one its page opened on (`openTitle`), or one laid now. It tells step by step on its bar
 * how the world is made, over its drawn background, and fades over the first finished picture by itself, or waits for the visitor to come in.
 *
 * ```js
 * const title = createWorldTitle({ name: 'Haven', sub: 'A small town by the water', enter: 'Enter', go: async bar => bar.show(1, 1, 'Raising the houses') });
 * title.isOpen(); // true until the world stands
 * title.joinSearch(null); // there is none here; given that of `createWorldSearch` its button opens it over the title, and what is found there is gone to as the visitor comes in
 * ```
 *
 * @level page
 * @need a title that tells how the world is made and goes over into it
 * @module
 */
import { UPRIGHT, linesHtml } from '../../runtime/loading/title-markup.js';
import { createTitleWays } from '../../runtime/loading/title-ways.js';
import { joinSingleKeys } from '../../runtime/pages/key-guide.js';
import { createSearchDoor } from '../../runtime/search/search-door.js';
import { openTitle } from '../pages/open-title.js';

/** A phone held upright turns the page on its side (`createStageFrame`), and from then on the title shows its wide picture. */
function keepPictureUpright(element, { document: doc, MutationObserver }) {
  const tall = element.querySelector('.tt-picture source');
  if (!tall || !MutationObserver) return;
  const fit = () => (tall.media = doc.body.classList.contains('turned') ? 'not all' : UPRIGHT),
    watch = new MutationObserver(fit);
  fit();
  watch.observe(doc.body, { attributeFilter: ['class'] });
  element.addEventListener('gone', () => watch.disconnect(), { once: true });
}

/**
 * Where a title stands in the page already (`openTitle`), that one is taken as it is, with its words and its picture.
 *
 * @param {object} options What `titleHtml` takes besides, and:
 * @param {string} options.name The world's name.
 * @param {string} [options.over=''] A small line over the name.
 * @param {string} [options.sub=''] A line under it.
 * @param {ReadonlyArray<string>} [options.parts=[]] What the world is made of (books, islands), in a numbered column.
 * @param {object | null} [options.credits=null] A line that says what the world is after, and the rest behind a word (`titleHtml`).
 * @param {ReadonlyArray<readonly [string, string]>} [options.hints] Lines of its own in place of the page's keys, `[keys, what they do]`.
 * @param {ReadonlyArray<{ name: string, href: string }>} [options.links=[]] Small links under it all.
 * @param {string} [options.opening='Opening the page'] What the bar says before the first step.
 * @param {'day' | 'night'} [options.light='day'] Dark letters on a bright picture, or bright ones on a dark one (`TITLE_LIGHTS`).
 * @param {object} [options.theme={}] Its colours and letters over those of the light, by the names of `PAGE_THEME`.
 * @param {Record<string, string>} [options.look={}] Other properties of its style by their full names, as `--tt-size`.
 * @param {object | false | Function} [options.backdrop={}] The picture behind it, for `createTitleBackdrop`: `layers`, `seed` ...; `false` for none.
 * @param {{ src: string, tall?: { src: string } }} [options.picture] A picture of the world in the backdrop's place (`titleText`).
 * @param {(loading: object) => Promise<any>} options.go Resolves once the first picture is there; `loading` is the bar (`createLoadingBar`).
 * @param {string} options.enter The word of the way in.
 * @param {string} [options.again='Try again'] That of the button that loads the page again, where the world could not be made.
 * @param {string} [options.failed] What is said then.
 * @param {boolean} [options.waits=false] Whether the visitor presses to come in; else the title goes by itself.
 * @param {() => void} [options.onChoose] Called in the visitor's own click, which is when a page may begin sound or fill the screen.
 * @param {() => void} [options.onEnter] Called when the world stands, as the title begins to fade.
 * @param {(error: Error) => string | void} [options.onFail] Called when the world could not be made; a text it gives is said in place of `failed`.
 * @param {number} [options.fadeMs=900] How long it takes to fade over the finished picture, milliseconds.
 * @param {object} [options.host=globalThis] The browser's window.
 * @returns {object} As `createTitleWays` gives it, and `tellKeys(rows)`, which puts the rows of the page's corner on it once the world knows them all;
 *   `joinSearch(search)`, which gives its search button the world's search (`createWorldSearch`), or takes the button away where there is none: pressed
 *   earlier it waits for it, and the title stays as long as the search is open; `over()`, for that search's own `over`.
 */
export function createWorldTitle({
  go,
  enter,
  again = 'Try again',
  failed,
  waits = false,
  onChoose,
  onEnter,
  onFail = () => {},
  fadeMs = 900,
  host = globalThis,
  ...title
}) {
  const element = openTitle(title, host);
  element.style.setProperty('--tt-fade', `${fadeMs}ms`);
  keepPictureUpright(element, host);
  element.addEventListener('gone', () => element.remove(), { once: true }); // and its canvas is let go
  const button = element.querySelector('.tt-search');
  let searchCame,
    searchShut = null; // told when the search is put away
  const door = createSearchDoor({
    fetch: () => new Promise(resolve => (searchCame = resolve)),
    mayOpen: () => page.isOpen(),
    onWait: waiting => button.setAttribute('aria-busy', String(waiting)),
    toggle: button,
    host,
  });
  void door.get();
  const page = createTitleWays({
    ...{ element, onChoose, onEnter, fadeMs, keepsSearch: true, doc: host.document },
    ways: [
      {
        name: enter,
        async go(loading) {
          const answer = await go(loading);
          if (door.search?.isOpen()) await new Promise(resolve => (searchShut = resolve));
          return answer;
        },
      },
    ],
    onFail(error) {
      page.offer([{ name: again, go: () => (host.location.reload(), false) }]);
      return onFail(error) || failed;
    },
  });
  if (!waits) void page.choose(enter);
  return {
    ...page,
    tellKeys(rows) {
      const lines = element.querySelector('.tt-keys'); // none where the title has lines of its own
      if (lines) lines.innerHTML = linesHtml(joinSingleKeys(rows));
    },
    joinSearch(search) {
      if (search) searchCame(search);
      else button?.remove();
    },
    /** The search was put away: the title may go. */
    searchClosed: () => searchShut?.(),
    over: () => (button && page.isOpen() ? { page: element, under: button } : null),
    dispose() {
      page.dispose();
      element.remove();
    },
  };
}
