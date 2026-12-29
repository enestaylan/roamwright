/**
 * Hears everything that goes wrong on a page and keeps it for the visitor to send in: the console's errors and warnings, what nobody caught,
 * and what the world notes itself.
 *
 * ```js
 * const log = createPageLog({ storageKey: 'haven:log' });
 * console.warn('the mill has no wheel'); // still told on the console, and written down
 * console.log(log.readLog('warn').at(-1).text); // the mill has no wheel
 * ```
 *
 * @level page
 * @need a page's own errors and warnings, kept without asking anyone
 * @module
 */
import { createDiagnosticLog } from './diagnostic-log.js';

// What Chrome, Firefox and Safari say of a part that could not be fetched.
const NO_PART = /dynamically imported module|Importing a module script failed/;

function safeJson(value) {
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}
// What was given to the console, as one line of text.
const said = args =>
  args.map(one => (one instanceof Error ? one.stack || one.message : typeof one === 'string' ? one : safeJson(one))).join(' ');

/**
 * @param {object} options Beside these, what {@link runtime/pages/diagnostic-log!createDiagnosticLog | createDiagnosticLog} takes.
 * @param {string} options.storageKey The browser storage key the log is kept under.
 * @param {() => void} [options.onMissing] Told when an entry says that a part of the page could not be fetched, whoever asked for it.
 * @param {Window & typeof globalThis} [options.page] The page listened to.
 * @returns {object} What `createDiagnosticLog` gives, and `dispose()`, which gives the console back.
 */
export function createPageLog({ storageKey, onMissing = () => {}, page = globalThis, ...more }) {
  const log = createDiagnosticLog({ ...more, storageKey, page }),
    { console: told, navigator, screen } = page,
    listening = new AbortController();
  function noteLog(kind, text) {
    log.noteLog(kind, text);
    if (NO_PART.test(text)) onMissing();
  }
  const own = ['error', 'warn'].map(kind => {
    const tell = told[kind];
    told[kind] = (...args) => {
      tell.apply(told, args);
      noteLog(kind, said(args));
    };
    return [kind, tell];
  });
  const hear = (name, does) => page.addEventListener(name, does, { signal: listening.signal });
  hear('error', e => noteLog('error', e.error?.stack || `${e.message} (${e.filename}:${e.lineno})`));
  hear('unhandledrejection', e => noteLog('error', 'unhandled: ' + said([e.reason])));
  hear('pagehide', log.save);
  noteLog('note', `visit: ${navigator.userAgent}, ${screen.width} x ${screen.height} at ${page.devicePixelRatio}`);
  return {
    ...log,
    noteLog,
    dispose() {
      listening.abort();
      for (const [kind, tell] of own) told[kind] = tell;
    },
  };
}
