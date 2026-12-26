// The phone, tested as desktop Chrome at a phone's size: `--as-phone` anywhere among the words of any tool opens every page of the run as a
// phone held sideways, so that the page takes its phone layout and the quality of one. page-driver.cjs reads the word for every tool.
'use strict';

/** An iPhone 14 Pro Max held sideways: 932 x 430 points at 3 pixels, touch, a phone's name for itself. */
const PHONE_CONTEXT = {
  viewport: { width: 932, height: 430 },
  screen: { width: 932, height: 430 },
  deviceScaleFactor: 3,
  hasTouch: true,
  userAgent:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.0.0 Mobile/15E148 Safari/604.1',
};

/** Takes `--as-phone` out of a command line, before a tool reads its own words there, and says whether it stood in it. */
function takePhoneWord(argv = process.argv) {
  const at = argv.indexOf('--as-phone');
  if (at >= 0) argv.splice(at, 1);
  return at >= 0;
}

/** Has every page a browser of `chromium` opens be a phone's: its size wins over the tool's own, or a desk's would give the desk's layout. */
function openAsPhone(chromium) {
  const launch = chromium.launch.bind(chromium);
  chromium.launch = async (...options) => {
    const browser = await launch(...options),
      newContext = browser.newContext.bind(browser),
      newPage = browser.newPage.bind(browser);
    browser.newContext = (asked = {}) => newContext({ ...asked, ...PHONE_CONTEXT });
    browser.newPage = (asked = {}) => newPage({ ...asked, ...PHONE_CONTEXT });
    return browser;
  };
}

module.exports = { PHONE_CONTEXT, openAsPhone, takePhoneWord };
