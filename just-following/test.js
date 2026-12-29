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
  const IMG = 'https://www.instagram.com/pic.png';
  const CLIP = 'https://www.instagram.com/clip.webm';
  const T = Math.floor(Date.now() / 1000) - 3600;
  let stripVariant = false;
  let tidyVariant = false;
  const writes = [];
  let bounceReels = false;
  let trayWorks = true;
  let mediaWorks = false;
  let oddIds = false;
  let homeHasTray = false;
  let pageLoads = 0;
  // One second of flat colour.
  const clip = Buffer.from('GkXfo59ChoEBQveBAULygQRC84EIQoKEd2VibUKHgQJChYECGFOAZwEAAAAAAALKEU2bdLpNu4tTq4QVSalmU6yBoU27i1OrhBZUrmtTrIHYTbuMU6uEElTDZ1OsggEeTbuMU6uEHFO7a1OsggK07AEAAAAAAABZAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAVSalmsirXsYMPQkBNgI1MYXZmNjAuMTYuMTAxV0GNTGF2ZjYwLjE2LjEwMUSJiECPQAAAAAAAFlSua8GuAQAAAAAAADjXgQFzxYit0KvQ9otUopyBACK1nIN1bmSIgQCGhVZfVlA4g4EBI+ODhAX14QDgibCBILqBOJqBAhJUw2f8c3OgY8CAZ8iaRaOHRU5DT0RFUkSHjUxhdmY2MC4xNi4xMDFzc9ZjwItjxYit0KvQ9otUomfIoUWjh0VOQ09ERVJEh5RMYXZjNjAuMzEuMTAyIGxpYnZweGfIoUWjiERVUkFUSU9ORIeTMDA6MDA6MDEuMDAwMDAwMDAwAB9DtnVBD+eBAKO7gQAAgFADAJ0BKiAAOAAARwiFhYiFhIgCAgJ1qgP4A/gCB4SHfNrlAJv/3wJmnY3/b//97BYJz7/0+ACjlYEAZACxAQABEBAAGAAYWC/0AAiUAKOVgQDIALEBAAEQEAAYABhYL/QACJQAo5WBASwAsQEAARAQABgAGFgv9AAIlACjlYEBkACxAQABEBAAGAAYWC/0AAiUAKOVgQH0ALEBAAEQEAAYABhYL/QACJQAo5WBAlgAsQEAARAQABgAGFgv9AAIlACjlYECvACxAQABEBAUYABhYL/QACJQAKOVgQMgALEBAAEQEAAYABhYL/QACJQAo5WBA4QAsQEAARAQABgAGFgv9AAIlAAcU7trkbuPs4EAt4r3gQHxggGf8IED', 'base64');
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
  const reels = {
    'new.one': [{ taken_at: T + 29, image_versions2: { candidates: [{ url: IMG }] } }, { taken_at: T + 30, video_versions: [{ url: CLIP }] }],
    more_new: [{ taken_at: T + 5, image_versions2: { candidates: [{ url: IMG }] } }, { taken_at: T + 40, image_versions2: { candidates: [{ url: IMG }] } }],
    watched: [{ taken_at: T + 20, image_versions2: { candidates: [{ url: IMG }] } }],
  };
  const tray = [
    { id: 'watched', user: { username: 'watched', profile_pic_url: IMG }, seen: T + 20, latest_reel_media: T + 20 },
    { id: 'new.one', user: { username: 'new.one', profile_pic_url: IMG }, seen: 0, latest_reel_media: T + 30 },
    { id: 'more_new', user: { username: 'more_new', profile_pic_url: IMG }, seen: T + 5, latest_reel_media: T + 40 },
    { user: { username: 'bad/name', profile_pic_url: IMG } }, { id: 'no user' },
  ];
  let homeLoads = 0;
  await ctx.route('https://www.instagram.com/**', (route) => {
    const url = new URL(route.request().url());
    if (route.request().method() !== 'GET') writes.push(url.href);
    if (url.pathname === '/pic.png') return route.fulfill({ contentType: 'image/png', body: png });
    if (url.pathname === '/clip.webm') return route.fulfill({ contentType: 'video/webm', body: clip });
    if (url.pathname.includes('reels_media')) {
      const ids = url.searchParams.getAll('reel_ids');
      if (oddIds) { // answers only to one of the ids, and that one is too long for a JS number
        return route.fulfill({ contentType: 'application/json', body: ids.includes('17841400000000001')
          ? `{"reels":{"999":{"id":999,"user":{"username":"odd"},"items":${JSON.stringify(reels.watched)}}}}` : '{"reels":{}}' });
      }
      const id = ids[0];
      return route.fulfill(mediaWorks ? { json: { reels: { [id]: { items: reels[id] } } } } : { status: 500, body: 'no' });
    }
    if (url.pathname.startsWith('/api/')) {
      if (oddIds) {
        return route.fulfill({ contentType: 'application/json', body: `{"tray":[
          {"id":5,"user":{"username":"odd","pk":17841400000000001,"profile_pic_url":"${IMG}"},"latest_reel_media":${T}},
          {"id":6,"user":{"username":"paged","profile_pic_url":"${IMG}"},"latest_reel_media":${T}}]}` });
      }
      return route.fulfill(trayWorks ? { json: { tray } } : { status: 500, body: 'no' });
    }
    if (['/stories/paged/', '/stories/pal.one/'].includes(url.pathname)) {
      return route.fulfill({ contentType: 'text/html', body: `<script type="application/json">${JSON.stringify(
        { deep: [{ xdt_api__v1__feed__reels_media: { reels_media: [{ id: '6', user: { username: url.pathname.split('/')[2] }, items: reels.watched }] } }] })}</script>` });
    }
    if (route.request().isNavigationRequest()) pageLoads++;
    let body = shell(`<input id="search"><a id="grid" href="/p/abc/">p</a><a id="person" href="/pal/"><img alt="pal's profile picture">pal</a>
      <a id="tag" href="/explore/tags/cats/">#cats</a><a id="advert" href="https://shop.example/">shop</a>
      <div id="grid-block"><div><a href="/p/z/">z</a></div><div id="sentinel" style="height:9px"></div>
        <div id="spin" role="progressbar">...</div></div>
      <div id="tile"><img alt="A reel" width="50" height="50"></div>
      <a id="reel" href="/reel/Clicked/">reel</a><a id="tab" href="/pal/reels/">tab</a>
      <article id="solo">${follow}</article><article id="more">more</article>`);
    if (bounceReels && url.pathname.startsWith('/reels/')) {
      body += `<div style="height:5000px"></div>`;
    }
    if (url.pathname === '/') {
      homeLoads++;
      if (homeHasTray && !route.request().isNavigationRequest()) {
        body = `<script type="application/json">${JSON.stringify({ a: [{ xdt_api__v1__feed__reels_tray: { tray } }] })}</script>`;
        return route.fulfill({ contentType: 'text/html', body });
      }
      body = url.search ? home : home.replace('>stories<', '><a id="story" href="/stories/friend/1/">friend</a><div aria-label="Story by pal.one, not seen"><img src="/pic.png"></div>' +
        '<div aria-label="Story by pal_two, seen"><img src="/pic.png"></div><span>Suggested for you</span><');
      if (stripVariant && url.search) body = '<script>location.replace("/")</script>';
      if (tidyVariant && url.search) body += '<script>history.replaceState(null, "", "/")</script>';
    }
    return route.fulfill({ contentType: 'text/html', body });
  });
  const page = await ctx.newPage();
  page.setDefaultTimeout(8000);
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
    await page.waitForTimeout(500); // taps right after the feed shifts are ignored on purpose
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
  await test('reels tab blocked', async () => {
    await tap();
    await open('/reels/'); await at('/?variant=following');
   
  });
  await test('a reel opens in place; a post has nothing after it', async () => {
    await open('/pal/'); assert(!await shown('tab'));
    await page.click('#reel'); await at('/reel/Clicked/');
    await open('/p/abc/');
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
  await test('a reel opened over a DM cannot be scrolled, chat and comments can', async () => {
    const swipe = (id) => page.evaluate((i) => {
      const e = new Event('touchmove', { bubbles: true, cancelable: true });
      document.getElementById(i).dispatchEvent(e); return e.defaultPrevented;
    }, id);
    const viewer = (snap, height) => `<div role="dialog" id="viewer" style="position:fixed;inset:0;background:#fff">
      <div id="scroller" style="height:100vh;overflow-y:scroll;${snap}">
        <div id="r1" style="height:100vh"><video style="height:${height};width:100%"></video></div>
        <div style="height:100vh"><video style="height:${height};width:100%"></video></div></div>
      <div id="comments" style="position:fixed;bottom:0;height:90px;overflow-y:auto"><p id="c1" style="height:900px">c</p></div></div>`;
    await open('/direct/t/1/');
    await page.evaluate(() => document.body.insertAdjacentHTML('beforeend',
      '<div id="chat" style="height:200px;overflow-y:auto"><video height="90"></video><p id="msg" style="height:900px">hi</p></div>'));
    assert(!await swipe('msg'), 'chat scrolls');
    for (const [snap, height] of [['scroll-snap-type:y mandatory', '30vh'], ['', '90vh']]) {
      await page.evaluate((h) => document.body.insertAdjacentHTML('beforeend', h), viewer(snap, height));
      await page.waitForTimeout(150);
      assert(await swipe('r1'), 'reel locked');
      assert(!await swipe('c1'), 'comments scroll');
      await page.mouse.move(300, 100); await page.mouse.wheel(0, 900); await page.waitForTimeout(200);
      assert.equal(await page.evaluate(() => document.querySelector('#scroller').scrollTop), 0);
      await page.evaluate(() => document.querySelector('#viewer').remove());
      assert(!await swipe('msg'), 'chat scrolls again');
    }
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
  await test('stories row sits above the posts, new before seen', async () => {
    await open('/?variant=following');
    await page.locator('#jf-row a').first().waitFor(); await page.waitForTimeout(400);
    assert.deepEqual(await page.locator('#jf-row .jf-name').allTextContents(), ['new.one', 'more_new', 'watched']);
    assert.deepEqual(await page.locator('#jf-row .jf-seen').count(), 1);
    assert(await page.evaluate(() => document.querySelector('#jf-row').getBoundingClientRect().bottom <=
      document.querySelector('#friend').getBoundingClientRect().top));
    assert(!await shown('jf-stories'));
    assert.equal(await page.locator('#jf-row #jf-pill').count(), 1);
  });
  await test('stories row still appears when posts are not recognised', async () => {
    await open('/?variant=following');
    await page.evaluate(() => { document.querySelector('main').innerHTML = '<section>unfamiliar</section>'; });
    await page.locator('#jf-row a').first().waitFor({ timeout: 5000 });
    assert(!await shown('jf-stories'));
    await open('/?variant=following'); await page.locator('#jf-row a').first().waitFor(); await page.waitForTimeout(400);
  });
  await test('story viewer: tap through people without a page load', async () => {
    mediaWorks = true;
    await open('/?variant=following');
    await page.locator('#jf-row a').first().waitFor(); await page.waitForTimeout(400);
    const loads = pageLoads;
    const now = () => page.evaluate(() => [document.querySelector('#jf-viewer b')?.textContent,
      [...document.querySelectorAll('.jf-bars > i > i')].filter((b) => b.style.width === '100%').length]);
    const settle = () => page.waitForTimeout(250);
    const right = async () => { await page.mouse.click(1000, 400); await settle(); };
    const left = async () => { await page.mouse.click(50, 400); await settle(); };
    await page.locator('#jf-row a').first().click(); await settle();
    assert.deepEqual(await now(), ['new.one', 0]);
    await right(); assert.deepEqual(await now(), ['new.one', 1]);
    await page.waitForFunction(() => document.querySelector('#jf-viewer b').textContent === 'more_new'); // clip ends by itself
    await settle(); assert.deepEqual(await now(), ['more_new', 1], 'starts at the first unseen item');
    await left(); await left(); assert.deepEqual(await now(), ['new.one', 1], 'back to the previous person');
    await page.keyboard.press('ArrowRight'); await settle(); assert.equal((await now())[0], 'more_new');
    await page.mouse.move(900, 400); await page.mouse.down(); await page.mouse.move(600, 400); await page.mouse.up(); await settle();
    assert.equal((await now())[0], 'watched', 'sideways swipe');
    await right(); assert(!await page.locator('#jf-viewer').count(), 'closes after the last');
    assert.equal(await page.locator('#jf-row .jf-seen').count(), 3, 'all marked seen');
    assert.equal(pageLoads, loads);
    await open('/?variant=following'); await page.locator('#jf-row a').first().waitFor(); await page.waitForTimeout(400);
    assert.equal(await page.locator('#jf-row .jf-seen').count(), 3, 'remembered');
    await page.locator('#jf-row a').first().click(); await settle();
    await page.mouse.move(600, 200); await page.mouse.down(); await page.mouse.move(610, 400); await page.mouse.up(); await settle();
    assert(!await page.locator('#jf-viewer').count(), 'swipe down closes');
    await page.evaluate(() => localStorage.clear());
    mediaWorks = false;
  });
  await test('home returns to the feed in memory, then to the top', async () => {
    await open('/?variant=following'); await page.locator('#jf-row a').first().waitFor(); await page.waitForTimeout(400);
    const loads = pageLoads;
    await page.evaluate(() => { history.pushState(null, '', '/pal/'); });
    await page.waitForTimeout(300);
    await page.click('#home'); await at('/?variant=following'); await page.waitForTimeout(1200);
    await page.evaluate(() => { document.body.style.height = '5000px'; document.querySelector('nav').style.cssText = 'position:fixed;top:0'; scrollTo(0, 900); });
    await page.click('#home'); await page.waitForFunction(() => scrollY === 0);
    assert.equal(pageLoads, loads);
    await open('/?variant=following'); await page.locator('#jf-row a').first().waitFor(); await page.waitForTimeout(400);
  });
  await test('stories load whatever id Instagram uses, or from its story page', async () => {
    oddIds = true;
    await open('/?variant=following'); await page.locator('#jf-row a').first().waitFor(); await page.waitForTimeout(400);
    for (const name of ['odd', 'paged']) {
      await page.waitForTimeout(300);
      if (name === 'odd') await page.locator('#jf-row a').first().click(); else await page.mouse.click(1000, 400);
      await page.locator('.jf-bars > i').first().waitFor({ state: 'attached' });
      assert.equal(await page.textContent('#jf-viewer b'), name);
      assert.equal(await page.textContent('.jf-note'), '');
    }
    oddIds = false;
    await page.evaluate(() => localStorage.clear());
    await open('/?variant=following'); await page.locator('#jf-row a').first().waitFor(); await page.waitForTimeout(400);
  });
  await test('a story that fails to load says so, without leaving the page', async () => {
    const loads = pageLoads;
    await page.locator('#jf-row a').first().click();
    await page.getByText('Couldn’t load this story').waitFor();
    await page.mouse.click(1000, 400); await page.waitForTimeout(200);
    assert.equal(await page.textContent('#jf-viewer b'), 'more_new', 'can still move on');
    assert.equal(pageLoads, loads);
    await page.locator('.jf-react').click(); await at('/stories/more_new/');
    trayWorks = false; // from here on, exercise the fallback button
  });
  await test('stories button opens just the stories row, then back to the feed', async () => {
    await open('/?variant=following');
    await page.locator('#jf-stories').waitFor(); await page.waitForTimeout(400); await page.click('#jf-stories'); await at('/#jf-stories');
    await page.locator('html[data-jf-page="stories"]').waitFor();
    assert(await shown('story')); assert(!await shown('friend')); assert(!await shown('stranger'));
    // Instagram tidying the address must not end the mode.
    await page.evaluate(() => history.replaceState(null, '', '/')); await page.waitForTimeout(600);
    assert(await shown('story'));
    await page.evaluate(() => history.pushState(null, '', '/stories/friend/1/')); await page.waitForTimeout(600);
    await tap(); await page.evaluate(() => history.pushState(null, '', '/'));
    await at('/?variant=following');
    await open('/#jf-stories'); await page.getByText('Back to feed').click();
    await at('/?variant=following'); assert(await shown('friend'));
  });
  await test('stories list refused: row comes from Instagram\'s own row once seen', async () => {
    await page.locator('#jf-row a').first().waitFor(); // the test above visited Instagram's row
    assert.deepEqual(await page.locator('#jf-row .jf-name').allTextContents(), ['pal.one', 'pal_two']);
    assert.equal(await page.locator('#jf-row .jf-seen').count(), 1);
    await page.waitForTimeout(400); await page.locator('#jf-row a').first().click();
    await page.locator('.jf-bars > i').first().waitFor({ state: 'attached' }); await page.waitForTimeout(200);
    await page.locator('.jf-shut').click();
    await open('/?variant=following'); await page.locator('#jf-row a').first().waitFor();
    assert.equal(await page.locator('#jf-row .jf-seen').count(), 2, 'watched stays watched');
  });
  await test('stories list refused: row comes from the home page', async () => {
    await page.evaluate(() => sessionStorage.clear());
    homeHasTray = true;
    await open('/?variant=following'); await page.locator('#jf-row a').first().waitFor();
    assert.deepEqual(await page.locator('#jf-row .jf-name').allTextContents(), ['new.one', 'more_new', 'watched']);
    homeHasTray = false;
    await page.evaluate(() => sessionStorage.clear());
  });
  await test('stories button does not depend on page markup, but skips login', async () => {
    await open('/?variant=following');
    await page.evaluate(() => { document.querySelector('main').outerHTML = '<div>new layout</div>'; });
    await page.locator('#jf-stories').waitFor({ timeout: 5000 });
    assert.match(await page.textContent('#jf-stories'), /^Stories \(1\.\d+\.\d+: .+\)$/);
    await page.evaluate(() => document.body.insertAdjacentHTML('beforeend', '<input type="password">'));
    await page.locator('#jf-stories').waitFor({ state: 'hidden' });
    await open('/pal/'); assert(!await shown('jf-stories'));
  });
  await test('address tidied by Instagram: no reload, and Home still works', async () => {
    tidyVariant = true;
    await open('/?variant=following'); await page.waitForTimeout(600);
    const loads = pageLoads;
    await page.evaluate(() => history.pushState(null, '', '/pal/')); await page.waitForTimeout(400);
    await page.evaluate(() => history.back()); await page.waitForTimeout(600);
    assert.equal(pageLoads, loads); assert(await shown('friend'));
    tidyVariant = false;
  });
  await test('no redirect loop if Instagram drops the feed', async () => {
    await tap();
    stripVariant = true; homeLoads = 0;
    await open('/');
    await page.getByText('Following feed unavailable').waitFor();
    await page.waitForTimeout(1500);
    assert(homeLoads <= 4, `loaded ${homeLoads} times`);
    assert(await shown('friend')); assert(!await shown('stranger'));
  });
  await test('taps never reach the post underneath, on a touch screen', async () => {
    stripVariant = false; trayWorks = mediaWorks = true;
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true });
    await open('/?variant=following'); await page.locator('#jf-row a').first().waitFor(); await page.waitForTimeout(400);
    // Cover the whole screen, under the viewer, with something that "likes" on any tap.
    await page.evaluate(() => {
      window.likes = 0;
      const like = document.createElement('button');
      like.style.cssText = 'position:fixed;inset:200px 0 0 0;opacity:.1';
      for (const t of ['click', 'dblclick', 'touchend', 'pointerup', 'mouseup']) like.addEventListener(t, () => window.likes++);
      document.querySelector('main').append(like);
    });
    const likes = () => page.evaluate(() => window.likes);
    const touch = async (x, y) => {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    };
    const begin = async () => { await page.locator('#jf-row a').last().click(); await page.waitForTimeout(700); };
    await begin();
    for (let i = 0; i < 12 && await page.locator('#jf-viewer').count(); i++) await touch(1000, 400);
    assert(!await page.locator('#jf-viewer').count());
    await touch(1000, 400); await touch(1000, 400); // an impatient double tap just after it closes
    assert.equal(await likes(), 0, 'story taps liked a post');
    await page.waitForTimeout(800); await touch(1000, 400); await page.waitForTimeout(100);
    assert(await likes() > 0, 'a deliberate tap afterwards still works');
  });
  await test('nothing was ever sent to Instagram, only read', async () => {
    assert.deepEqual(writes, []);
    const source = require('node:fs').readFileSync(`${__dirname}/just-following.user.js`, 'utf8');
    assert.equal(source.match(/\.click\(|MouseEvent\(/g).length, 1, 'only the "Not now" press');
    assert.equal(source.match(/fetch\(/g).length, 1); assert.match(source, /method: 'GET'/);
  });
  await ctx.close();
})().catch((e) => { console.error(e); process.exit(1); });
