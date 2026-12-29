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
  <div id="side"><div><span>Suggested for you</span></div><a href="/x/">x</a></div></div>`);

(async () => {
  const ctx = await chromium.launchPersistentContext('', {
    channel: 'chromium',
    args: [`--disable-extensions-except=${__dirname}`, `--load-extension=${__dirname}`],
  });
  let stripVariant = false;
  let homeLoads = 0;
  await ctx.route('https://www.instagram.com/**', (route) => {
    const url = new URL(route.request().url());
    let body = shell(`<input id="search"><a id="grid" href="/p/abc/">p</a><a id="person" href="/pal/">pal</a>
      <article id="solo">${follow}</article>`);
    if (url.pathname === '/') {
      homeLoads++;
      body = home;
      if (stripVariant) body += '<script>history.replaceState(null, "", "/")</script>';
    }
    return route.fulfill({ contentType: 'text/html', body });
  });
  const page = await ctx.newPage();
  const IG = 'https://www.instagram.com';
  const open = (path) => page.goto(IG + path).catch(() => {}); // redirects abort the first load
  const shown = (id) => page.locator('#' + id).isVisible();
  const at = (path) => page.waitForURL(IG + path);
  const test = async (name, fn) => { await fn(); console.log('ok -', name); };

  await test('home becomes the Following feed', async () => {
    await open('/'); await at('/?variant=following');
  });
  await test('only followed posts remain', async () => {
    await page.locator('#jf-pill').waitFor();
    for (const id of ['friend', 'joker', 'stories']) assert(await shown(id), id);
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
  });
  await test('reels tab blocked, single reel opens as a post', async () => {
    await page.evaluate(() => sessionStorage.clear());
    await open('/reels/'); await at('/?variant=following');
    await open('/reels/XyZ_1-a/'); await at('/p/XyZ_1-a/');
  });
  await test('in-page navigation to home is caught', async () => {
    await page.evaluate(() => { sessionStorage.clear(); history.pushState(null, '', '/'); });
    await at('/?variant=following');
  });
  await test('no redirect loop if Instagram drops the feed', async () => {
    await page.evaluate(() => sessionStorage.clear());
    stripVariant = true; homeLoads = 0;
    await open('/');
    await page.getByText('Following feed unavailable').waitFor();
    await page.waitForTimeout(1500);
    assert(homeLoads <= 2, `loaded ${homeLoads} times`);
    assert(await shown('friend')); assert(!await shown('stranger'));
  });
  await ctx.close();
})().catch((e) => { console.error(e); process.exit(1); });
