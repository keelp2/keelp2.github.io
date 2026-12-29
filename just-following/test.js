// Loads the real extension in Chromium against a stand-in for instagram.com.
// Run: node just-following/test.js   (needs playwright)
const { chromium } = require('playwright');
const assert = require('node:assert');

const post = (id, head = '', caption = '') => `<article id="${id}"><div>
  <img alt="${id}'s profile picture"><a href="/${id}/"><span>${id}</span></a>${head}</div>
  <img alt="Photo by ${id}"><span>${caption}</span></article>`;
const follow = '<div role="button"><div>Follow</div></div>';
const shell = (body) => `<!doctype html><body><nav><a id="home" href="/">Home</a>
  <a id="reels" href="/reels/">Reels</a><a id="explore" href="/explore/">Explore</a></nav>
  <main>${body}</main></body>`;
const home = shell(`<div><div id="feed"><div id="stories">stories</div>
  ${post('friend')}${post('joker', '', 'Ad')}${post('brand', '<span>Sponsored</span>')}
  ${post('stranger', follow)}${post('algo', '<span>Suggested for you</span>')}</div>
  <div id="bar"><a href="/">Home</a><span>Reels</span></div>
  <div id="side"><div><span>Suggested for you</span></div><a href="/x/">x</a></div></div>`);

(async () => {
  const ctx = await chromium.launchPersistentContext('', {
    channel: 'chromium',
    args: [`--disable-extensions-except=${__dirname}`, `--load-extension=${__dirname}`],
  });
  let stripVariant = false;
  let bounceReels = false;
  let homeLoads = 0;
  await ctx.route('https://www.instagram.com/**', (route) => {
    const url = new URL(route.request().url());
    let body = shell(`<input id="search"><a id="grid" href="/p/abc/">p</a><a id="person" href="/pal/"><img alt="pal's profile picture">pal</a>
      <a id="tag" href="/explore/tags/cats/">#cats</a><a id="advert" href="https://shop.example/">shop</a>
      <div id="grid-block"><div><a href="/p/z/">z</a></div><div id="sentinel" style="height:9px"></div>
        <div id="spin" role="progressbar">...</div></div>
      <div id="tile"><img alt="A reel" width="50" height="50"></div>
      <a id="reel" href="/reel/Clicked/">reel</a><a id="tab" href="/pal/reels/">tab</a>
      <article id="solo">${follow}</article><article id="more">more</article>`);
    if (bounceReels && url.pathname.startsWith('/p/')) {
      body += `<div style="height:5000px"></div><script>history.replaceState(null, "", "/reels/Bounce/")</script>`;
    }
    if (url.pathname === '/') {
      homeLoads++;
      body = url.search ? home : home.replace('>stories<', '><a id="story" href="/stories/friend/1/">friend</a><span>Suggested for you</span><');
      if (stripVariant) body += '<script>history.replaceState(null, "", "/")</script>';
    }
    return route.fulfill({ contentType: 'text/html', body });
  });
  const page = await ctx.newPage();
  const IG = 'https://www.instagram.com';
  const open = (path) => page.goto(IG + path).catch(() => {}); // redirects abort the first load
  const shown = (id) => page.locator('#' + id).isVisible();
  const at = (path) => page.waitForURL(IG + path);
  const tap = () => page.keyboard.press('Shift'); // a real interaction, unlike goto()
  const test = async (name, fn) => { await fn(); console.log('ok -', name); };

  await test('home becomes the Following feed', async () => {
    await open('/'); await at('/?variant=following');
  });
  await test('only followed posts remain', async () => {
    await page.locator('#jf-pill').waitFor();
    for (const id of ['friend', 'joker', 'stories', 'bar']) assert(await shown(id), id);
    for (const id of ['brand', 'stranger', 'algo', 'side', 'reels', 'explore']) assert(!await shown(id), id);
  });
  await test('pill reveals and re-hides', async () => {
    assert.equal(await page.textContent('#jf-pill'), '3 posts hidden · show');
    await page.click('#jf-pill'); assert(await shown('stranger'));
    await page.click('#jf-pill'); assert(!await shown('stranger'));
  });
  await test('posts loaded while scrolling are filtered', async () => {
    await page.evaluate((h) => document.querySelector('#feed').insertAdjacentHTML('beforeend', h), post('late', follow));
    await page.locator('#late').waitFor({ state: 'hidden' });
  });
  await test('recycled elements are shown again', async () => {
    await page.evaluate(() => document.querySelector('#late [role=button]').remove());
    await page.locator('#late').waitFor({ state: 'visible' });
  });
  await test('other pages are left alone, Home link returns to feed', async () => {
    await open('/pal/'); assert(await shown('solo')); assert(await shown('grid'));
    await page.click('#home'); await at('/?variant=following');
  });
  await test('explore keeps search but loses the grid', async () => {
    await open('/explore/');
    await page.locator('#grid').waitFor({ state: 'hidden' });
    assert(await shown('search')); assert(await shown('person'));
    for (const id of ['tag', 'advert', 'tile', 'reel', 'spin', 'sentinel']) assert(!await shown(id), id);
    await open('/explore/tags/cats/'); await at('/explore/');
  });
  await test('reels tab blocked, single reel opens as a post', async () => {
    await tap();
    await open('/reels/'); await at('/?variant=following');
    await open('/reels/XyZ_1-a/'); await at('/p/XyZ_1-a/');
  });
  await test('tapping a reel opens one post with nothing after it', async () => {
    await open('/pal/'); assert(!await shown('tab'));
    await page.click('#reel'); await at('/p/Clicked/');
    await page.locator('#more').waitFor({ state: 'hidden' });
    assert(await shown('solo'));
    await open('/pal/reels/'); await at('/pal/');
  });
  await test('forced reel viewer cannot be scrolled', async () => {
    bounceReels = true;
    await open('/reels/Bounce/');
    await page.locator('html[data-jf-page="reel"]').waitFor({ state: 'attached' });
    await page.mouse.move(200, 200); await page.mouse.wheel(0, 800); await page.keyboard.press('PageDown');
    await page.waitForTimeout(300);
    assert.equal(await page.evaluate(() => scrollY), 0);
    assert(await page.evaluate(() => {
      const e = new Event('touchmove', { bubbles: true, cancelable: true });
      document.querySelector('main').dispatchEvent(e); return e.defaultPrevented;
    }), 'swipe');
    bounceReels = false;
  });
  await test('switch-to-app prompts are dismissed or hidden, other dialogs kept', async () => {
    await open('/pal/');
    await page.evaluate(() => document.body.insertAdjacentHTML('beforeend', `
      <div role="dialog" id="d1"><h2>Instagram is better on the app</h2><button>Switch to app</button>
        <button onclick="window.said = 1; document.body.dataset.no = 1">Not now</button></div>
      <div id="d2" style="position:fixed;top:0"><span>Get the full experience</span><a href="#">Open app</a></div>
      <div role="dialog" id="d3">Save your login info?<button onclick="document.body.dataset.wrong = 1">Not now</button></div>`));
    await page.locator('#d1').waitFor({ state: 'hidden' });
    await page.locator('#d2').waitFor({ state: 'hidden' });
    assert(await shown('d3'));
    assert.deepEqual(await page.evaluate(() => [document.body.dataset.no, document.body.dataset.wrong]), ['1', undefined]);
    await page.evaluate(() => document.querySelector('#d3').remove());
  });
  await test('in-page navigation to home is caught', async () => {
    await tap(); await page.evaluate(() => history.pushState(null, '', '/'));
    await at('/?variant=following');
  });
  await test('stories button opens just the stories row, then back to the feed', async () => {
    await open('/?variant=following');
    await page.click('#jf-stories'); await at('/#jf-stories');
    await page.locator('html[data-jf-page="stories"]').waitFor();
    assert(await shown('story')); assert(!await shown('friend')); assert(!await shown('stranger'));
    // Instagram tidying the address must not end the mode.
    await page.evaluate(() => history.replaceState(null, '', '/')); await page.waitForTimeout(600);
    assert(await shown('story'));
    await page.evaluate(() => history.pushState(null, '', '/stories/friend/1/')); await page.waitForTimeout(600);
    await tap(); await page.evaluate(() => history.pushState(null, '', '/'));
    await at('/?variant=following');
    await page.click('#jf-stories'); await page.getByText('Back to feed').click();
    await at('/?variant=following'); assert(await shown('friend'));
  });
  await test('stories button does not depend on page markup, but skips login', async () => {
    await open('/?variant=following');
    await page.evaluate(() => { document.querySelector('main').outerHTML = '<div>new layout</div>'; });
    await page.waitForTimeout(200); assert(await shown('jf-stories'));
    await page.evaluate(() => document.body.insertAdjacentHTML('beforeend', '<input type="password">'));
    await page.locator('#jf-stories').waitFor({ state: 'hidden' });
    await open('/pal/'); assert(!await shown('jf-stories'));
  });
  await test('no redirect loop if Instagram drops the feed', async () => {
    await tap();
    stripVariant = true; homeLoads = 0;
    await open('/');
    await page.getByText('Following feed unavailable').waitFor();
    await page.waitForTimeout(1500);
    assert(homeLoads <= 2, `loaded ${homeLoads} times`);
    assert(await shown('friend')); assert(!await shown('stranger'));
  });
  await ctx.close();
})().catch((e) => { console.error(e); process.exit(1); });
