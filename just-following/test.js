// Loads the real extension in Chromium against a stand-in for instagram.com.
// Run: node just-following/test.js   (needs playwright)
const { chromium } = require('playwright');
const assert = require('node:assert');

const post = (id, head = '', caption = '') => `<article id="${id}"><div>
  <img alt="${id}'s profile picture"><a href="/${id}/"><span>${id}</span></a>${head}</div>
  <img alt="Photo by ${id}"><span>${caption}</span></article>`;
const follow = '<div role="button"><div>Follow</div></div>';
const shell = (body) => `<!doctype html><body><nav><a id="home" href="/?nb=l">Home</a>
  <a id="reels" href="/reels/">Reels</a><a id="explore" href="/explore/">Explore</a></nav>
  <main>${body}</main><script>
    // Like Instagram's: a page switcher that follows popstate.
    history.replaceState({ key: 'initial' }, '');
    window.show = async () => {
      const html = await (await fetch(location.href, { headers: { 'x-soft': '1' } })).text();
      document.querySelector('main').innerHTML = new DOMParser().parseFromString(html, 'text/html').querySelector('main').innerHTML;
    };
    if (!window.deaf) addEventListener('popstate', show);
    window.leave = (to) => { history.pushState({ key: 'x' }, '', to); show(); };
  </script></body>`;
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
  const T = Math.floor(Date.now() / 1000) - 3600;
  let stripVariant = false;
  let tidyVariant = false;
  const writes = [];
  let bounceReels = false;
  let trayWorks = true;
  let homeHasTray = false;
  let pageLoads = 0;
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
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
    if (url.pathname.startsWith('/api/')) {
      return route.fulfill(trayWorks ? { json: { tray } } : { status: 500, body: 'no' });
    }
    if (route.request().isNavigationRequest()) pageLoads++;
    let body = shell(`<input id="search"><a id="grid" href="/p/abc/">p</a><a id="person" href="/pal/"><img alt="pal's profile picture">pal</a>
      <a id="tag" href="/explore/tags/cats/">#cats</a><a id="advert" href="https://shop.example/">shop</a>
      <div id="grid-block"><div><a href="/p/z/">z</a></div><div id="sentinel" style="height:9px"></div>
        <div id="spin" role="progressbar">...</div></div>
      <div id="tile"><img alt="A reel" width="50" height="50"></div>
      <a id="reel" href="/reel/Clicked/">reel</a><a id="tab" href="/pal/reels/">tab</a>
      <article id="solo">${follow}</article><article id="more">more</article>`);
    if (url.pathname.startsWith('/stories/')) {
      body = shell(`<div id="player">${url.pathname.split('/')[2]}</div>
        <a id="owner" href="/${url.pathname.split('/')[2]}/">owner</a><img alt="Story" src="/pic.png" style="display:block;height:60vh;width:50px"><button id="close" aria-label="Close">x</button>
        <button id="next" onclick="leave('/')">next</button>`);
    }
    if (bounceReels && url.pathname.startsWith('/reels/')) {
      body += `<div style="height:5000px"></div>`;
    }
    if (url.pathname === '/') {
      homeLoads++;
      if (homeHasTray && !route.request().isNavigationRequest() && !route.request().headers()['x-soft']) {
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
  const test = async (name, fn) => {
    // `node test.js 1` and `node test.js 2` each run half, and can run side by side.
    const story = /^(stories play|closing a story|a story (that (runs|just)|opened with|ending)|tapping the person)/.test(name);
    const part = process.argv[2];
    if (part && !/^nothing was ever sent/.test(name) && story !== (part === '2')) return;
    try { await fn(); console.log('ok -', name); } catch (e) { process.exitCode = 1; console.log('FAIL -', name, '\n  ', e.stack.split('\n').filter((l) => /rror|test\.js|===?|^\s*[+-] /.test(l)).slice(0, 5).join('\n   ')); }
  };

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
  await test('removing the Reels tab leaves no hole in the bottom bar', async () => {
    await page.evaluate(() => document.body.insertAdjacentHTML('beforeend', `<div id="tabs" style="position:fixed;bottom:0;width:400px;display:flex">${
      ['/', '/reels/', '/direct/inbox/', '/pal/'].map((h) => `<div style="flex:1 1 auto"><a href="${h}">x</a><i></i></div>`).join('')}</div>`));
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('#tabs > div')].map((d) => Math.round(d.getBoundingClientRect().width))), [133, 0, 133, 133]);
    await page.evaluate(() => document.querySelector('#tabs').remove());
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
  await test('switch-to-app prompts are hidden without pressing anything, other dialogs kept', async () => {
    await open('/pal/');
    await page.evaluate(() => document.body.insertAdjacentHTML('beforeend', `
      <div role="dialog" id="d1"><h2>Instagram is better on the app</h2><button>Switch to app</button>
        <button onclick="window.said = 1; document.body.dataset.no = 1">Not now</button></div>
      <div id="d2" style="position:fixed;top:0"><span>Get the full experience</span><a href="#">Open app</a></div>
      <div role="dialog" id="d3">Save your login info?<button onclick="document.body.dataset.wrong = 1">Not now</button></div>`));
    await page.locator('#d1').waitFor({ state: 'hidden' });
    await page.locator('#d2').waitFor({ state: 'hidden' });
    assert(await shown('d3'));
    assert.deepEqual(await page.evaluate(() => [document.body.dataset.no, document.body.dataset.wrong]), [undefined, undefined]);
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
  const watching = (name) => page.waitForFunction((n) => document.querySelector('#player')?.textContent === n, name);
  const pause = async () => { await page.locator('#jf-curtain').waitFor({ state: 'detached' }); await page.waitForTimeout(800); }; // longer than a story that bounced
  const row = async () => { await page.locator('#jf-row a').first().waitFor(); await page.waitForTimeout(950); };
  await test('stories play one person after the next, with no page load', async () => {
    await open('/?variant=following'); await row();
    const loads = pageLoads;
    await page.locator('#jf-row a').first().click(); await at('/stories/new.one/'); await watching('new.one'); await pause();
    await page.click('#next'); await at('/stories/more_new/'); await watching('more_new'); await pause(); // tapped past the end
    await page.waitForTimeout(600); await page.evaluate(() => leave('/')); await watching('watched'); await pause(); // ended by itself
    await page.click('#next'); await at('/?variant=following'); await row(); // nobody left
    assert.equal(await page.locator('#jf-row .jf-seen').count(), 3, 'all marked seen');
    assert(await shown('friend')); assert.equal(pageLoads, loads);
  });
  await test('closing a story, or Back, stops instead of moving on', async () => {
    const loads = pageLoads;
    await page.evaluate(() => document.addEventListener('click', (e) => { if (e.target.id === 'close') leave('/'); }));
    await page.locator('#jf-row a').first().click(); await page.locator('#close').waitFor(); await pause();
    await page.click('#close'); await at('/?variant=following'); await row();
    await page.locator('#jf-row a').first().click(); await page.locator('#close').waitFor(); await pause(); await page.waitForTimeout(600);
    await page.evaluate(() => history.back()); await at('/?variant=following'); await row();
    assert.equal(pageLoads, loads);
  });
  await test('a story that runs out moves on, even when it ends by going back', async () => {
    const loads = pageLoads;
    await page.locator('#jf-row a').first().click(); await watching('new.one'); await pause();
    await page.waitForTimeout(3800); await page.evaluate(() => history.back()); // Instagram, not the user
    await watching('more_new'); await pause();
    await page.waitForTimeout(3800); await page.goBack(); await at('/?variant=following'); await row(); // the user
    assert.equal(pageLoads, loads);
  });
  await test('a story that just stops moves on, but not while paused, typing or still playing', async () => {
    await page.locator('#jf-row a').first().click(); await watching('new.one'); await pause();
    await page.evaluate(() => {
      document.querySelector('main').insertAdjacentHTML('beforeend', '<i id="bar2">.</i><svg id="play" aria-label="Play" width="20" height="20"></svg>');
      window.beat = setInterval(() => { document.querySelector('#bar2').style.width = Math.random() + 'px'; }, 200);
    });
    await page.waitForTimeout(8000); // still playing
    await page.evaluate(() => clearInterval(beat)); await page.waitForTimeout(8000); // paused
    assert.equal(await page.textContent('#player'), 'new.one');
    await page.evaluate(() => document.querySelector('#play').remove());
    await watching('more_new'); await pause();
    await page.click('#close'); await at('/?variant=following'); await row();
  });
  await test('a story opened with a page load still leads on', async () => {
    await page.locator('#jf-row a').first().click(); await watching('new.one'); await pause();
    await page.reload(); await page.waitForTimeout(1000);
    await page.evaluate(() => leave('/')); await watching('more_new'); await pause();
    await open('/?variant=following'); await row();
  });
  await test('a story ending in the DMs goes on to the next person, or to the feed', async () => {
    await open('/?variant=following'); await row();
    await page.locator('#jf-row a').first().click(); await pause(); await page.waitForTimeout(800);
    await page.evaluate(() => leave('/direct/inbox/')); await at('/stories/more_new/'); await pause();
    await page.evaluate(() => { for (const b of document.querySelectorAll('#close')) b.onclick = () => leave('/direct/inbox/'); });
    await page.click('#close'); await at('/?variant=following'); await row();
  });
  await test('tapping the person in a story goes to their profile and stays there', async () => {
    await page.locator('#jf-row a').first().click(); await pause();
    await page.evaluate(() => { document.querySelector('#owner').onclick = (e) => { e.preventDefault(); leave(e.target.pathname); }; });
    const to = await page.evaluate(() => document.querySelector('#owner').pathname);
    await page.click('#owner'); await page.waitForTimeout(700); assert.equal(page.url(), IG + to);
    await open('/?variant=following'); await row();
  });
  await test('while a story loads, nothing underneath can be tapped', async () => {
    await page.evaluate(() => {
      window.stray = 0;
      for (const t of ['click', 'touchend', 'pointerup']) document.addEventListener(t, (e) => { if (!e.target.closest('#jf-row')) window.stray++; });
      window.realFetch = window.fetch; window.fetch = async (...a) => { await new Promise((r) => setTimeout(r, 1500)); return realFetch(...a); };
    });
    await page.locator('#jf-row a').first().click();
    for (let i = 0; i < 5; i++) { await page.mouse.click(1200, 30 + i * 100); await page.waitForTimeout(150); }
    assert.equal(await page.evaluate(() => window.stray), 0);
    await page.locator('#jf-curtain [aria-label="Close"]').click(); await at('/?variant=following');
    await open('/?variant=following'); await row();
  });
  await test('row is moved out from under a fixed header', async () => {
    await page.evaluate(() => document.body.insertAdjacentHTML('afterbegin', '<header id="hd" style="position:fixed;top:0;left:0;right:0;height:70px;background:#eee">DM</header>'));
    await page.waitForTimeout(500);
    assert(await page.evaluate(() => document.querySelector('#jf-row').getBoundingClientRect().top >= 70));
    await open('/?variant=following'); await row();
  });
  await test('a story that bounces straight back does not race through everyone', async () => {
    await page.evaluate(() => { new MutationObserver(() => {
      if (document.querySelector('#player')) leave('/');
    }).observe(document.querySelector('main'), { childList: true }); });
    await page.locator('#jf-row a').first().click();
    await at('/?variant=following'); await page.waitForTimeout(500);
    assert.equal(new URL(page.url()).pathname, '/');
  });
  await test('home returns without a page load, then scrolls to the top', async () => {
    await open('/?variant=following'); await row();
    const loads = pageLoads;
    await page.evaluate(() => leave('/pal/')); await page.locator('#solo').waitFor();
    await page.click('#home'); await at('/?variant=following'); await page.locator('#friend').waitFor();
    await page.evaluate(() => { document.body.style.height = '5000px'; document.querySelector('nav').style.cssText = 'position:fixed;top:0'; scrollTo(0, 900); });
    await page.waitForTimeout(500);
    await page.click('#home'); await page.waitForFunction(() => scrollY === 0);
    assert.equal(pageLoads, loads);
  });
  await test('if a story will not open, it says so and offers a way on', async () => {
    const loads = pageLoads;
    await page.evaluate(() => removeEventListener('popstate', show));
    await page.locator('#jf-row a').first().click();
    await page.getByText('This story didn’t open.').waitFor({ timeout: 10000 });
    assert.equal(pageLoads, loads);
    assert(await page.getByText('Next person').isVisible());
    await page.getByText('Try with a page load').click();
    await page.locator('#player').waitFor(); assert.equal(pageLoads, loads + 1);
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
    assert.match(await page.textContent('#jf-stories'), /^Stories \(\d+\.\d+\.\d+: .+\)$/);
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
  await test('impatient taps as stories end never reach a post, on a touch screen', async () => {
    stripVariant = false; trayWorks = true;
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true });
    await open('/?variant=following'); await row();
    // Everything but the story itself "likes" on any tap.
    await page.evaluate(() => {
      window.likes = 0;
      const like = (e) => { if (!document.querySelector('#player')) window.likes++; };
      for (const t of ['click', 'dblclick', 'touchend', 'pointerup', 'mouseup']) document.addEventListener(t, like);
      // Stories advance on touch, the way that leaves a click behind.
      document.addEventListener('pointerdown', () => { if (document.querySelector('#player')) { leave('/'); document.querySelector('main').innerHTML = ''; } });
    });
    const touch = async () => {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 1000, y: 500 }] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    };
    await page.locator('#jf-row a').last().click(); await watching('watched'); await pause();
    await page.evaluate(() => { window.likes = 0; });
    for (let i = 0; i < 4; i++) await touch();
    await at('/?variant=following');
    assert.equal(await page.evaluate(() => window.likes), 0, 'a story tap liked a post');
    await page.waitForTimeout(1200); await touch(); await page.waitForTimeout(100);
    assert(await page.evaluate(() => window.likes) > 0, 'a deliberate tap afterwards still works');
  });
  await test('double tap never likes; Like and Follow need a second, deliberate tap', async () => {
    await open('/?variant=following'); await row();
    // Built like Instagram's own: photos count two touches, hearts act on click.
    await page.evaluate(() => {
      window.did = [];
      document.querySelector('#friend').insertAdjacentHTML('beforeend', `
        <div role="button" id="photo" style="position:fixed;left:0;top:200px;width:400px;height:350px;background:#ccc"><img alt="x" style="height:300px"></div>
        <button id="heart" style="position:fixed;left:500px;top:300px;width:40px;height:40px"><svg aria-label="Like" width="24" height="24"></svg></button>
        <button id="reply" style="position:fixed;left:600px;top:300px;width:40px;height:40px"><svg aria-label="Comment" width="24" height="24"></svg></button>`);
      let n = 0, last = 0;
      document.querySelector('#photo').addEventListener('touchend', () => { n = Date.now() - last < 400 ? n + 1 : 1; last = Date.now(); if (n === 2) did.push('double'); });
      document.querySelector('#photo').addEventListener('dblclick', () => did.push('double'));
      document.querySelector('#heart').addEventListener('click', () => did.push('like'));
      document.querySelector('#reply').addEventListener('click', () => did.push('comment'));
    });
    const cdp = await ctx.newCDPSession(page);
    const touch = async (x, y) => {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await page.waitForTimeout(60);
    };
    const did = () => page.evaluate(() => window.did.splice(0));
    await page.waitForTimeout(500);
    for (let i = 0; i < 4; i++) await touch(200, 350);
    assert.deepEqual(await did(), [], 'double tap');
    await touch(520, 320); assert.deepEqual(await did(), [], 'one tap on the heart');
    assert.equal(await page.textContent('#jf-hint'), 'Tap again to like');
    await touch(520, 320); assert.deepEqual(await did(), [], 'a double tap on the heart is still one gesture');
    await page.waitForTimeout(500); await touch(520, 320); assert.deepEqual(await did(), ['like'], 'deliberate second tap');
    await touch(620, 320); assert.deepEqual(await did(), ['comment'], 'other buttons work first time');
  });
  await test('quick swipes through the photos of a post all get through', async () => {
    const cdp = await ctx.newCDPSession(page);
    const swipe = async (moves) => {
      const send = (type, x) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: x === null ? [] : [{ x, y: 350 }] });
      await send('touchStart', 300);
      for (const x of moves) await send('touchMove', x);
      await send('touchEnd', null);
    };
    await page.evaluate(() => {
      window.seen = [];
      const photo = document.querySelector('#photo');
      photo.style.touchAction = 'pan-y';
      for (const type of ['touchstart', 'touchend']) photo.addEventListener(type, () => seen.push(type[5]));
    });
    await page.waitForTimeout(700);
    for (let i = 0; i < 4; i++) { await swipe([260, 200, 140]); await page.waitForTimeout(80); }
    assert.equal(await page.evaluate(() => window.seen.splice(0).join('')), 'sesesese');
    await swipe([]); await page.waitForTimeout(80); await swipe([260, 200, 140]); // a tap, then a swipe
    assert.equal(await page.evaluate(() => window.seen.splice(0).join('')), 'sese');
    await page.evaluate(() => { window.did = []; });
  });
  await test('in a story, reactions and polls need a second tap; moving on does not', async () => {
    await page.locator('#jf-row a').first().click(); await pause();
    await page.evaluate(() => {
      window.did = [];
      document.querySelector('main').insertAdjacentHTML('beforeend', `<div style="position:fixed;right:0;top:100px;background:#fff">
        <button id="emoji">😂</button><button id="poll">Yes</button><button id="mute" aria-label="Mute">m</button></div>
        <button id="zone" style="position:fixed;left:300px;top:100px;width:100px;height:500px"></button>`);
      for (const id of ['emoji', 'poll', 'mute', 'zone']) document.getElementById(id).addEventListener('click', () => did.push(id));
    });
    for (const id of ['emoji', 'poll', 'mute', 'zone', 'zone']) await page.click('#' + id);
    assert.deepEqual(await page.evaluate(() => window.did), ['mute', 'zone', 'zone']);
    await open('/?variant=following'); await row();
  });
  await test('Instagram wandering into the DMs is undone; going there on purpose is not', async () => {
    await page.evaluate(() => leave('/direct/inbox/')); await at('/?variant=following'); await row();
    await page.evaluate(() => {
      document.querySelector('nav').insertAdjacentHTML('beforeend', '<a id="dm" href="/direct/inbox/"><svg aria-label="Messenger" width="20" height="20"></svg></a>');
      document.querySelector('#dm').addEventListener('click', (e) => { e.preventDefault(); setTimeout(() => leave('/direct/inbox/'), 1500); });
    });
    await page.click('#dm'); await page.waitForTimeout(2200);
    assert.equal(new URL(page.url()).pathname, '/direct/inbox/');
  });
  await test('a story whose predecessor closes late, into the DMs, still opens', async () => {
    await open('/?variant=following'); await row();
    await page.locator('#jf-row a').first().click(); await pause(); await page.waitForTimeout(800);
    await page.evaluate(() => { leave('/'); setTimeout(() => leave('/direct/inbox/'), 150); });
    await at('/stories/more_new/'); await pause();
    await page.evaluate(() => { document.querySelector('#close').onclick = () => leave('/'); });
    assert.equal(await page.textContent('#player'), 'more_new'); assert.equal(new URL(page.url()).pathname, '/stories/more_new/');
    await page.click('#close'); await at('/?variant=following'); await row();
  });
  await test('nothing was ever sent to Instagram, only read', async () => {
    assert.deepEqual(writes, []);
    const source = require('node:fs').readFileSync(`${__dirname}/just-following.user.js`, 'utf8');
    assert.equal(source.match(/\.click\(|MouseEvent\(|TouchEvent\(|\.submit\(|sendBeacon|XMLHttpRequest\(/), null, 'never presses or sends anything');
    assert.equal(source.match(/fetch\(/g).length, 1); assert.match(source, /method: 'GET'/);
  });
  await ctx.close();
})().catch((e) => { console.error(e); process.exit(1); });
