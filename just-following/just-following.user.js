// ==UserScript==
// @name         Just Following
// @namespace    https://keelp2.github.io/
// @version      1.6.0
// @description  Instagram with only the posts of people you follow, newest first.
// @match        https://www.instagram.com/*
// @updateURL    https://raw.githubusercontent.com/keelp2/keelp2.github.io/claude/zealous-newton-ldz10w/just-following/just-following.user.js
// @downloadURL  https://raw.githubusercontent.com/keelp2/keelp2.github.io/claude/zealous-newton-ldz10w/just-following/just-following.user.js
// @run-at       document-start
// @grant        none
// @noframes
// ==/UserScript==

// Runs either as a browser extension (see manifest.json) or as a userscript.
// It rearranges the page, and asks Instagram for your stories using the login
// already in the browser: the list once per feed load, and each person's as you
// watch. Nothing is sent anywhere else. Watching here does not tell Instagram,
// so what you have seen is remembered in this browser only.
//
// Safety rule: this script never likes, reacts, follows, comments or sends.
// Every request is a read, and the only thing it ever presses is the "Not now"
// on a "Switch to app" prompt. Taps meant for our own screens are kept from
// reaching the page underneath (see shield).
(() => {
  'use strict';

  const VERSION = '1.6.0';
  const FEED = '/?variant=following';
  const STORIES = '/#jf-stories';
  const GUARD_KEY = 'jf-last-redirect';
  const GUARD_MS = 10000;
  // Instagram's own English labels. Other languages need their wording here.
  const LABELS = new Set(['sponsored', 'ad', 'suggested for you', 'suggested posts', 'suggested']);
  const PANEL_LABELS = new Set(['suggested for you', 'suggested posts', 'suggested reels', 'reels']);
  const APP_LABELS = new Set(['switch to app', 'switch to the app', 'open app', 'open the app', 'open in app',
    'use app', 'use the app', 'get app', 'get the app', 'open instagram', 'open in instagram', 'continue in app']);
  const DISMISS_LABELS = new Set(['not now', 'close', 'dismiss', 'cancel', 'continue on web', 'stay on web']);

  const LOADERS = '[role="progressbar"], [data-visualcompletion="loading-state"], svg[aria-label^="Loading"]';

  const root = document.documentElement;

  // ---- Stray taps ----
  // When something of ours closes or the feed shifts, a tap already under way
  // (or the second half of a double tap) could land on a post and like it.
  // For a moment afterwards, such taps are swallowed.
  let shieldAll = 0;
  let shieldClicks = 0;
  const shield = (ms = 600) => { shieldAll = Math.max(shieldAll, Date.now() + ms); };
  for (const type of ['click', 'dblclick', 'mousedown', 'mouseup', 'pointerdown', 'pointerup', 'touchstart', 'touchend']) {
    addEventListener(type, (e) => {
      const now = Date.now();
      if (now >= shieldAll && !(now < shieldClicks && /click$/.test(type))) return;
      if (e.cancelable) e.preventDefault();
      e.stopImmediatePropagation();
    }, { capture: true, passive: false });
  }
  const startUrl = location.href;
  let feedUnavailable = false;
  // Instagram's Following feed can lack the stories row, which lives on its
  // normal home page. This mode shows that page with only the row visible.
  let storiesMode = location.pathname === '/' && location.hash === '#jf-stories';

  const style = document.createElement('style');
  style.textContent = `
    html:not([data-jf-reveal]) [data-jf-hidden] { display: none !important; }
    html[data-jf-page="leaving"] main { visibility: hidden !important; }
    a[href$="/reels/"] { display: none !important; }
    [data-jf-frozen] { overflow-y: hidden !important; }
    html[data-jf-page="reels-tab"] main { display: none !important; }
    html[data-jf-page="reel"], html[data-jf-page="reel"] body { overflow: hidden !important; }
    /* On phones the Explore tab is also the search tab, so keep it there. */
    @media (min-width: 768px) { a[href="/explore/"] { display: none !important; } }
    /* Invisible rather than removed: an empty page makes Instagram load forever. */
    html[data-jf-page="stories"] main article { visibility: hidden !important; }
    html[data-jf-page="stories"], html[data-jf-page="stories"] body { overflow: hidden !important; }
    #jf-stories { left: auto !important; right: 12px; max-width: 70vw; text-align: left; }
    #jf-pill, #jf-stories {
      position: fixed; left: 12px; bottom: 64px; z-index: 2147483647;
      padding: 7px 12px; border: 0; border-radius: 99px; cursor: pointer;
      font: 500 12px system-ui, sans-serif; color: #fff; background: rgba(0, 0, 0, .72);
    }
    #jf-row {
      display: flex; gap: 14px; box-sizing: border-box; min-height: 109px; width: 100%; max-width: 100vw; padding: 10px 14px;
      overflow-x: auto; scrollbar-width: none; -webkit-overflow-scrolling: touch;
      border-bottom: 1px solid rgba(128, 128, 128, .25);
    }
    #jf-row::-webkit-scrollbar { display: none; }
    #jf-row a {
      flex: 0 0 68px; width: 68px; text-align: center; text-decoration: none; color: inherit;
      font: 12px/16px -apple-system, system-ui, sans-serif; -webkit-tap-highlight-color: transparent;
    }
    #jf-row a:active { opacity: .6; }
    #jf-row .jf-ring { position: relative; display: block; width: 68px; height: 68px; margin-bottom: 4px; }
    #jf-row .jf-ring::before {
      content: ""; position: absolute; inset: 0; border-radius: 50%;
      background: linear-gradient(45deg, #feda75, #fa7e1e 25%, #d62976 55%, #962fbf 80%, #4f5bd5);
      -webkit-mask: radial-gradient(closest-side, transparent calc(100% - 2.5px), #000 calc(100% - 2px));
      mask: radial-gradient(closest-side, transparent calc(100% - 2.5px), #000 calc(100% - 2px));
    }
    #jf-row .jf-seen .jf-ring::before { background: rgba(128, 128, 128, .45); }
    #jf-row img { position: absolute; inset: 5px; width: 58px; height: 58px; border-radius: 50%; object-fit: cover; }
    #jf-row .jf-name { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    #jf-row .jf-seen .jf-name { opacity: .6; }
    #jf-row #jf-pill { position: static; flex: none; align-self: center; }
    #jf-viewer {
      position: fixed; inset: 0; z-index: 2147483647; background: #000; color: #fff; overflow: hidden;
      font: 14px -apple-system, system-ui, sans-serif; touch-action: none; user-select: none; -webkit-user-select: none;
      -webkit-touch-callout: none;
    }
    #jf-viewer [hidden] { display: none !important; }
    #jf-viewer .jf-media { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; pointer-events: none; }
    #jf-viewer .jf-bars { position: absolute; top: calc(env(safe-area-inset-top) + 8px); left: 8px; right: 8px; display: flex; gap: 3px; }
    #jf-viewer .jf-bars > i { flex: 1; height: 2px; border-radius: 2px; overflow: hidden; background: rgba(255, 255, 255, .35); }
    #jf-viewer .jf-bars > i > i { display: block; height: 100%; width: 0; background: #fff; }
    #jf-viewer .jf-head {
      position: absolute; top: calc(env(safe-area-inset-top) + 14px); left: 0; right: 0; padding: 4px 4px 4px 12px;
      display: flex; align-items: center; text-shadow: 0 0 4px rgba(0, 0, 0, .6);
    }
    #jf-viewer .jf-who { flex: 1; min-width: 0; display: flex; align-items: center; gap: 8px; color: inherit; text-decoration: none; }
    #jf-viewer .jf-who img { width: 32px; height: 32px; border-radius: 50%; }
    #jf-viewer .jf-who span { opacity: .7; }
    #jf-viewer button { width: 44px; height: 44px; border: 0; padding: 0; background: none; color: inherit; font-size: 20px; cursor: pointer; }
    #jf-viewer .jf-react {
      position: absolute; left: 50%; bottom: calc(env(safe-area-inset-bottom) + 16px); transform: translateX(-50%);
      width: auto; height: 40px; padding: 0 18px; border: 1px solid rgba(255, 255, 255, .5); border-radius: 99px;
      background: rgba(0, 0, 0, .45); font-size: 14px; white-space: nowrap;
    }
    #jf-viewer .jf-note { position: absolute; top: 50%; left: 0; right: 0; text-align: center; pointer-events: none; }
    :is(#jf-pill, #jf-stories)[hidden] { display: none; }
  `;
  root.append(style);

  const pill = document.createElement('button');
  pill.id = 'jf-pill';
  pill.type = 'button';
  pill.hidden = true;
  pill.addEventListener('click', () => {
    root.toggleAttribute('data-jf-reveal');
    scan();
  });

  const storiesButton = document.createElement('button');
  storiesButton.id = 'jf-stories';
  storiesButton.type = 'button';
  storiesButton.hidden = true;
  storiesButton.addEventListener('click', () => location.assign(storiesMode ? FEED : STORIES));

  // ---- Which page are we on, and should we be on it? ----

  function destination() {
    const path = location.pathname;
    if (path === '/' && !tidied && new URLSearchParams(location.search).get('variant') !== 'following') return FEED;
    if (/^\/reels\/?$/.test(path)) return FEED;
    // Hashtag, place, keyword and people-suggestion pages: back to plain account search.
    if (/^\/explore\/(?!search\/?$)[^/]/.test(path)) return '/explore/';
    // A profile's Reels tab becomes the profile.
    const profile = path.match(/^\/([\w.]+)\/reels\/?$/);
    return profile ? `/${profile[1]}/` : null;
  }

  // Single reels open where they are, with scrolling locked (see lockReel).
  const isReel = (path) => /^\/(?:[\w.]+\/)?reels?\/[\w-]+\/?$/.test(path);

  // Never redirect to the same place twice in quick succession: if Instagram
  // bounces us back, looping forever is worse than showing its page.
  function redirect(to) {
    try {
      const [last, at] = JSON.parse(sessionStorage.getItem(GUARD_KEY) || '["",0]');
      if (last === to && Date.now() - at < GUARD_MS) return false;
      sessionStorage.setItem(GUARD_KEY, JSON.stringify([to, Date.now()]));
    } catch {
      return false;
    }
    location.replace(to);
    return true;
  }

  // A tap or key press means the next redirect is the user's doing, not a loop.
  for (const type of ['pointerdown', 'keydown']) {
    addEventListener(type, (e) => {
      if (e.isTrusted) try { sessionStorage.removeItem(GUARD_KEY); } catch { /* storage blocked */ }
    }, { capture: true, passive: true });
  }

  // Addresses visited within this page load, so Home can step back to the feed
  // instead of reloading. Null when we can't be sure of the count.
  let trail = null;
  let trailLength = 0;
  let steppedBack = false;
  let popped = false;
  addEventListener('popstate', () => { popped = true; }, true);
  function trackHistory() {
    const grew = history.length - trailLength;
    trailLength = history.length;
    if (popped) {
      const at = trail ? trail.lastIndexOf(location.href, trail.length - 2) : -1;
      trail = at >= 0 ? trail.slice(0, at + 1) : null;
      steppedBack = true;
    } else if (trail && grew === 1 && !steppedBack) trail.push(location.href);
    else if (trail && grew === 0 && !steppedBack) trail[trail.length - 1] = location.href;
    else trail = null;
    if (!trail && isFeed()) { trail = [location.href]; steppedBack = popped; }
    popped = false;
    return grew;
  }

  // Instagram may tidy "?variant=following" out of the address while still
  // showing that feed. Reloading would only repeat that, so remember it.
  const FEED_URL = location.origin + FEED;
  let tidied = false;
  const isFeed = () => location.href === FEED_URL || (tidied && location.pathname === '/');

  let lastUrl = '';
  function checkPage() {
    if (location.href === lastUrl) return;
    const before = lastUrl || startUrl;
    lastUrl = location.href;
    if (before === FEED_URL && location.href === location.origin + '/' && !popped && history.length === (trailLength || history.length)) tidied = true;
    const grew = trackHistory();
    if (tidied && location.pathname === '/' && grew > 0 && before !== lastUrl && trailLength > 1 && !location.search) tidied = false;
    if (location.pathname !== '/') storiesMode = false; // closing a story returns to the feed
    const to = storiesMode ? null : destination();
    const leaving = to !== null && redirect(to);
    const path = location.pathname;
    feedUnavailable = path === '/' && to === FEED && !leaving;
    root.dataset.jfPage = leaving ? 'leaving'
      : storiesMode ? 'stories'
      : path.startsWith('/explore/') ? 'explore'
      : /^\/reels\/?$/.test(path) ? 'reels-tab'
      : isReel(path) ? 'reel' : 'ok';
  }

  // ---- Reels never scroll to the next one ----

  const scrollsVertically = (el) => {
    const { overflowY } = getComputedStyle(el);
    return (overflowY === 'auto' || overflowY === 'scroll') && el.scrollHeight > el.clientHeight + 1;
  };

  // A reel can open over any page (a DM, a profile) without the address
  // changing, so recognise the viewer by a video filling the screen's middle.
  function reelOnScreen() {
    if (root.dataset.jfPage === 'reel') return true;
    if (viewer.isConnected || location.pathname.startsWith('/stories/')) return false;
    return [...document.querySelectorAll('video')].some((video) => {
      if (location.pathname === '/' && video.closest('article')) return false; // a video in the feed
      const { top, bottom, height } = video.getBoundingClientRect();
      return height >= innerHeight * 0.55 && top < innerHeight / 2 && bottom > innerHeight / 2;
    });
  }

  // Page-by-page vertical scrollers holding videos are reel viewers, including
  // for wide reels too short for the check above. Freeze them outright.
  function freezeViewers() {
    for (const video of document.querySelectorAll('video')) {
      if (viewer.contains(video)) continue;
      for (let el = video.parentElement; el && el !== document.body; el = el.parentElement) {
        if (el.hasAttribute('data-jf-frozen')) break;
        if (el.clientHeight < innerHeight * 0.6) continue;
        const { scrollSnapType, overflowY } = getComputedStyle(el);
        if (/^(y|block|both)\b/.test(scrollSnapType) && overflowY !== 'visible') el.setAttribute('data-jf-frozen', '');
      }
    }
  }

  // Swipes, wheel and arrow keys do nothing on a reel, except inside something
  // that scrolls by itself and holds no video, such as the comments.
  function lockReel(e) {
    checkPage();
    if (e.target.closest?.('input, textarea, [contenteditable="true"]')) return;
    if (!e.target.closest?.('[data-jf-frozen]') && !reelOnScreen()) return;
    for (let el = e.target; el instanceof Element && el !== document.body && el !== root; el = el.parentElement) {
      if (scrollsVertically(el)) {
        if (!el.querySelector('video')) return;
        break;
      }
    }
    if (e.type === 'keydown' && !['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', ' '].includes(e.key)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.type === 'touchmove') shieldClicks = Date.now() + 400; // a blocked swipe is not a tap
  }
  for (const type of ['touchmove', 'wheel', 'keydown']) {
    addEventListener(type, lockReel, { capture: true, passive: false });
  }

  // Go straight to the Following feed when Home is tapped, instead of letting
  // Instagram start on the algorithmic one first.
  addEventListener('click', (e) => {
    if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const link = e.target.closest?.('a[href]');
    if (!link || link.origin !== location.origin) return;
    if (link.getAttribute('href') !== '/' || feedUnavailable) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    goHome();
  }, true);

  // Home without a reload where possible. On the feed: scroll to the top, or
  // refresh if already there. Elsewhere: step back to the feed still in memory.
  function goHome() {
    if (location.pathname === '/' && !storiesMode) {
      if (scrollY > 10) scrollTo({ top: 0, behavior: 'smooth' });
      else location.assign(FEED);
      return;
    }
    const nav = window.navigation;
    const here = nav?.currentEntry?.index ?? -1;
    const feed = here < 0 ? null : nav.entries().slice(0, here).reverse()
      .find((n) => n.sameDocument && n.url === location.origin + FEED);
    const known = trail ? trail.findLastIndex((url) => url === FEED_URL || (tidied && url === `${location.origin}/`)) : -1;
    const steps = feed ? feed.index - here : known >= 0 ? known - (trail.length - 1) : 0;
    if (!steps) { location.assign(FEED); return; }
    history.go(steps);
    setTimeout(() => { if (location.pathname !== '/') location.assign(FEED); }, 1000);
  }

  // ---- Remove whatever isn't from someone you follow ----

  const text = (el) => el.textContent.replace(/^[\s•·]+|\s+$/g, '').toLowerCase();
  const TEXT_TAGS = ':is(span, div, a, h2, h3, h4)';
  const leaves = (el, selector = TEXT_TAGS) => [...el.querySelectorAll(selector)].filter((n) => !n.childElementCount);

  // Verdict per post, forgotten when that post changes. Rechecking every post on
  // every page change would make long feeds stutter.
  const verdicts = new WeakMap();
  function isUnwantedCached(post) {
    if (!verdicts.has(post)) verdicts.set(post, isUnwanted(post));
    return verdicts.get(post);
  }

  function isUnwanted(post) {
    // Instagram only offers "Follow" on a feed post when you don't follow its author.
    if ([...post.querySelectorAll('button, [role="button"]')].some((b) => text(b) === 'follow')) return true;
    // Labels sit above the photo; ignoring everything below avoids matching captions.
    const media = post.querySelector('video, img:not([alt*="profile picture" i])');
    return leaves(post).some((n) =>
      LABELS.has(text(n)) &&
      (!media || n.compareDocumentPosition(media) & Node.DOCUMENT_POSITION_FOLLOWING));
  }

  const hasStories = (el) => [...el.querySelectorAll('[aria-label^="Story by" i], a[href^="/stories/"]')]
    .some((n) => !n.closest('article'));

  // "Suggested for you" account lists: hide the largest block that holds the
  // label but none of the feed's posts or stories.
  function suggestionPanels(main) {
    const panels = new Set();
    if (!main.querySelector('article')) return panels;
    for (const label of leaves(main, `${TEXT_TAGS}:not(article *)`)) {
      if (!PANEL_LABELS.has(text(label))) continue;
      let block = label;
      while (block.parentElement !== main && !block.parentElement.querySelector('article') &&
        !hasStories(block.parentElement)) block = block.parentElement;
      // Never take Instagram's own navigation bar down with it.
      if (!block.closest('nav') && !block.matches('a[href="/"]') && !block.querySelector('nav, a[href="/"]')) panels.add(block);
    }
    return panels;
  }

  // Search page: drop every post, reel, ad and hashtag, leaving accounts.
  function exploreClutter() {
    const bad = [];
    for (const a of document.querySelectorAll('a[href]')) {
      if (a.origin !== location.origin
        ? a.closest('main')
        : /\/(p|reels?)\//.test(a.pathname) || /^\/explore\/(?!search\/?$)[^/]/.test(a.pathname)) bad.push(a);
    }
    const junk = `video, img:not([alt*="profile picture" i]), ${LOADERS}`;
    bad.push(...document.querySelectorAll(`main :is(${junk})`));
    // Hide the post grid as a whole, spinner included. Hiding only its tiles
    // leaves the "load more" marker on screen, so Instagram loads forever.
    const isAccount = (a) => /^\/[\w.]+\/?$/.test(a.pathname) && !/^\/(explore|reels|direct|accounts)\/?$/.test(a.pathname);
    const prune = (el) => {
      for (const child of el.children) {
        if (child.querySelector('input') || [...child.querySelectorAll('a[href]')].some(isAccount)) prune(child);
        else if (child.querySelector(`${junk}, a[href*="/p/"], a[href*="/reel"]`)) bad.push(child);
      }
    };
    for (const main of document.querySelectorAll('main')) prune(main);
    return bad;
  }

  // "Switch to app" prompts: press their own "Not now" if there is one (which
  // also releases the page), otherwise hide them.
  const dismissed = new WeakSet();
  function appPrompts() {
    const found = [];
    for (const label of document.querySelectorAll(':is(button, a, [role="button"], h1, h2, h3, span):not(article *)')) {
      if (!APP_LABELS.has(text(label))) continue;
      let box = label;
      while (box && box !== document.body && !box.matches('[role="dialog"]') &&
        getComputedStyle(box).position !== 'fixed') box = box.parentElement;
      if (!box || box === document.body || box.querySelector('main, article, nav')) {
        found.push(label.closest('button, a, [role="button"]') || label);
        continue;
      }
      const no = [...box.querySelectorAll('button, [role="button"], [aria-label]')].find((b) =>
        DISMISS_LABELS.has(text(b)) || DISMISS_LABELS.has((b.getAttribute('aria-label') || '').toLowerCase()));
      if (no && !dismissed.has(box)) {
        dismissed.add(box);
        (no.closest('button, [role="button"]') || no).dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
      }
      found.push(box);
    }
    return found;
  }

  // ---- Stories row ----

  const row = document.createElement('div');
  row.id = 'jf-row';
  let storiesState = 'idle'; // idle, loading, ready or failed
  let storiesProblem = ''; // shown on the fallback button, so a screenshot explains itself
  let feedSince = 0;

  let people = []; // everyone with a story, in the order shown

  // Some ids are too long for JavaScript numbers and would be silently rounded.
  const parse = (json) => JSON.parse(json.replace(/([:[,]\s*)(\d{16,})(?=\s*[,}\]])/g, '$1"$2"'));

  // The script's only way of talking to Instagram. It can read and nothing else.
  const get = (path, headers = {}) => fetch(location.origin + path, {
    method: 'GET',
    credentials: 'include',
    signal: AbortSignal.timeout(12000),
    headers,
  });

  // Instagram's pages carry their data as JSON in script tags. Returns every
  // value stored under a matching name.
  async function readPage(path, name) {
    const reply = await get(path);
    if (!reply.ok) throw new Error(`refused ${reply.status}`);
    const page = new DOMParser().parseFromString(await reply.text(), 'text/html');
    const found = [];
    const collect = (value, key) => {
      if (!value || typeof value !== 'object') return;
      if (name.test(key)) found.push(value);
      for (const k of Object.keys(value)) collect(value[k], k);
    };
    for (const script of page.querySelectorAll('script[type="application/json"]')) {
      if (/reels_|tray/.test(script.textContent)) try { collect(parse(script.textContent), ''); } catch { /* not ours */ }
    }
    return found;
  }

  async function askInstagram(path, plain = false) {
    let appId = /Mobi/.test(navigator.userAgent) ? '1217981644879628' : '936619743392459';
    for (const script of document.scripts) {
      const found = script.textContent.match(/"(?:APP_ID|X-IG-App-ID)":"(\d+)"/);
      if (found) { appId = found[1]; break; }
    }
    const csrf = document.cookie.match(/(?:^|; )csrftoken=([^;]+)/);
    const reply = await get(path, plain ? { 'X-IG-App-ID': '936619743392459' } : {
      'X-IG-App-ID': appId, 'X-Requested-With': 'XMLHttpRequest', ...(csrf && { 'X-CSRFToken': csrf[1] }),
    });
    if (!reply.ok) throw new Error(`refused ${reply.status}`);
    if (!/json/.test(reply.headers.get('content-type') || '')) throw new Error(reply.redirected ? 'sent to login' : 'not a list');
    return parse(await reply.text());
  }

  // Who has a story. Instagram's list can fail for some logins, so there are
  // several ways to get it; the one that worked is tried first next time.
  const WAY_KEY = 'jf-stories-way';
  const NATIVE_KEY = 'jf-native-row';
  const usable = (tray) => {
    if (!Array.isArray(tray)) throw new Error('no list');
    return tray;
  };
  const ways = {
    list: async () => usable((await askInstagram('/api/v1/feed/reels_tray/')).tray),
    plain: async () => usable((await askInstagram('/api/v1/feed/reels_tray/', true)).tray),
    home: async () => usable((await readPage('/', /reels_tray/)).map((v) => v.tray || v).find((v) => Array.isArray(v) && v.length)),
    // What Instagram's own row showed when it was last on screen (see rememberRow).
    row: async () => {
      const { at, tray } = JSON.parse(sessionStorage.getItem(NATIVE_KEY) || '{}');
      return usable(Date.now() - at < 3600000 ? tray : null);
    },
  };

  async function getTray() {
    let first = '';
    try { first = sessionStorage.getItem(WAY_KEY) || ''; } catch { /* no memory, start from the top */ }
    const problems = [];
    for (const way of [...new Set([first, ...Object.keys(ways)])].filter((w) => ways[w])) {
      try {
        const tray = await ways[way]();
        try { sessionStorage.setItem(WAY_KEY, way); } catch { /* fine */ }
        return tray;
      } catch (error) { problems.push(`${way} ${error.message}`); }
    }
    throw new Error(problems.join(', '));
  }

  // On Instagram's normal home page, note who is in its own stories row.
  function rememberRow() {
    const tray = [];
    const now = Math.floor(Date.now() / 1000); // the row doesn't say when a story was posted
    for (const el of document.querySelectorAll('main [aria-label^="Story by" i]')) {
      const [, name, state] = el.getAttribute('aria-label').match(/^story by ([\w.]+)(.*)$/i) || [];
      const picture = el.querySelector('img')?.src;
      if (!name || !picture || el.closest('article')) continue;
      const seen = /seen/i.test(state) && !/not seen|unseen/i.test(state);
      tray.push({ user: { username: name.replace(/\.$/, ''), profile_pic_url: picture }, seen: seen ? now : 0, latest_reel_media: now });
    }
    if (tray.length) try { sessionStorage.setItem(NATIVE_KEY, JSON.stringify({ at: Date.now(), tray })); } catch { /* fine */ }
  }

  // Keep that note current as stories are watched here.
  function rememberWatched(p) {
    try {
      const note = JSON.parse(sessionStorage.getItem(NATIVE_KEY) || '{}');
      const entry = note.tray?.find((t) => t.user.username === p.name);
      if (!entry) return;
      entry.seen = entry.latest_reel_media;
      sessionStorage.setItem(NATIVE_KEY, JSON.stringify(note));
    } catch { /* fine */ }
  }

  async function loadStories() {
    storiesState = 'loading';
    try {
      people = (await getTray())
        .filter((t) => /^[\w.]+$/.test(t.user?.username || '') && /^https:/.test(t.user.profile_pic_url || ''))
        .map((t) => ({ t, ids: [...new Set([t.id, t.user.pk, t.user.pk_id, t.user.id].filter(Boolean).map(String))] }))
        .map(({ t, ids }) => ({
          id: ids[0] || t.user.username,
          ids,
          name: t.user.username,
          picture: t.user.profile_pic_url,
          seenAt: Number(t.seen) || 0,
          latest: Number(t.latest_reel_media) || 1,
        }));
      drawRow();
      storiesState = 'ready';
    } catch (error) {
      console.info('Just Following:', error);
      storiesProblem = String(error.message || error).slice(0, 160);
      storiesState = 'failed'; // the Stories button takes over; no retry until the next page load
    }
    scan();
  }

  // Instagram's order, with anything new before anything already watched.
  function drawRow() {
    people = [...people.filter((p) => !isSeen(p)), ...people.filter(isSeen)];
    const extra = pill.parentElement === row ? [pill] : [];
    row.replaceChildren(...people.map(storyLink), ...extra);
  }

  function storyLink(p) {
    const { name, picture } = p;
    const seen = isSeen(p);
    const link = document.createElement('a');
    link.href = `/stories/${name}/`;
    link.className = seen ? 'jf-seen' : '';
    link.setAttribute('aria-label', `${name}'s story, ${seen ? 'seen' : 'new'}`);
    const ring = document.createElement('span');
    ring.className = 'jf-ring';
    const img = document.createElement('img');
    img.alt = `${name}'s profile picture`;
    img.src = picture;
    ring.append(img);
    const label = document.createElement('span');
    label.className = 'jf-name';
    label.textContent = name;
    link.append(ring, label);
    link.addEventListener('click', (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      e.stopPropagation();
      openViewer(p);
    });
    return link;
  }

  // ---- Story viewer: plays over the feed, so nothing reloads ----

  const SEEN_KEY = 'jf-seen';
  const PHOTO_MS = 5000;
  const seenHere = (() => {
    try {
      const all = Object.entries(JSON.parse(localStorage.getItem(SEEN_KEY) || '{}'));
      return Object.fromEntries(all.filter(([, at]) => at > Date.now() / 1000 - 172800)); // stories last a day
    } catch { return {}; }
  })();
  const seenUpTo = (p) => Math.max(p.seenAt, seenHere[p.id] || 0);
  const isSeen = (p) => seenUpTo(p) >= p.latest;

  const viewer = document.createElement('div');
  viewer.id = 'jf-viewer';
  viewer.setAttribute('role', 'dialog');
  viewer.setAttribute('aria-label', 'Stories');
  const make = (tag, className, parent = viewer) => {
    const el = document.createElement(tag);
    el.className = className;
    parent.append(el);
    return el;
  };
  const photo = make('img', 'jf-media');
  // One video element throughout: iOS keeps sound allowed on an element once a tap has started it.
  const video = make('video', 'jf-media');
  video.playsInline = true;
  const bars = make('div', 'jf-bars');
  const head = make('div', 'jf-head');
  const who = make('a', 'jf-who', head);
  const face = make('img', '', who);
  const whoName = make('b', '', who);
  const when = make('span', '', who);
  const sound = make('button', 'jf-sound', head);
  const shut = make('button', 'jf-shut', head);
  shut.textContent = '✕';
  shut.setAttribute('aria-label', 'Close');
  const note = make('div', 'jf-note');
  // Deliberately a way out to Instagram's own controls: reacting there is a
  // separate, visible step that can't happen by mis-tapping here.
  const react = make('button', 'jf-react');
  react.textContent = 'Reply or react in Instagram ›';

  const itemsOf = new Map(); // reel id -> promise of its items
  let queue = [];
  let person = 0;
  let item = 0;
  let items = [];
  let ticket = 0; // goes up on every move, so late replies for an earlier story are ignored
  let elapsed = 0;
  let paused = false;
  let ready = false;

  const storyOf = (reels, p) => reels.find((r) => r?.items?.length &&
    (r.user?.username ? r.user.username === p.name : p.ids.includes(String(r.id))))?.items;

  // Ask for the story by every id Instagram gave for this person. If that comes
  // back empty, read it out of Instagram's own page for the story.
  async function readStory(p) {
    let problem = 'list: no id';
    if (p.ids.length) try {
      const query = p.ids.map((id) => `reel_ids=${encodeURIComponent(id)}`).join('&');
      const data = await askInstagram(`/api/v1/feed/reels_media/?${query}`);
      const keyed = Object.entries(data.reels || {}).map(([id, reel]) => ({ id, ...reel }));
      const items = storyOf([...keyed, ...(data.reels_media || [])], p);
      if (items) return items;
      problem = keyed.length ? 'list: no match' : 'list: empty';
    } catch (error) { problem = `list: ${error.message}`; }
    try {
      const items = storyOf(await reelsInPage(`/stories/${p.name}/`), p);
      if (items) return items;
      throw new Error('empty');
    } catch (error) { throw new Error(`${problem}; page: ${error.message}`); }
  }

  async function reelsInPage(path) {
    return (await readPage(path, /reels_media$/)).filter(Array.isArray).flat();
  }

  function loadItems(p) {
    if (!itemsOf.has(p.id)) {
      const request = readStory(p).then((found) => {
        const list = (found || []).map((i) => ({
          at: Number(i.taken_at) || 0,
          photo: i.image_versions2?.candidates?.[0]?.url,
          video: i.video_versions?.[0]?.url,
        })).filter((i) => i.photo || i.video);
        if (!list.length) throw new Error('no items');
        return list;
      });
      request.catch(() => itemsOf.delete(p.id));
      itemsOf.set(p.id, request);
    }
    return itemsOf.get(p.id);
  }

  const openInInstagram = (p) => location.assign(`/stories/${p.name}/`);

  function openViewer(p) {
    queue = [...people];
    video.muted = false;
    video.play().catch(() => {}); // inside the tap, to allow sound later
    root.append(viewer);
    showPerson(queue.indexOf(p));
    requestAnimationFrame(tick);
  }

  function closeViewer() {
    if (!viewer.isConnected) return;
    shield();
    ticket++;
    video.pause();
    video.removeAttribute('src');
    viewer.remove();
    const { scrollLeft } = row;
    drawRow();
    row.scrollLeft = scrollLeft;
  }

  async function showPerson(index, fromEnd = false) {
    if (index < 0) return showItem(0);
    if (index >= queue.length) return closeViewer();
    const p = queue[person = index];
    const mine = ++ticket;
    ready = false;
    items = [];
    item = 0;
    video.pause();
    photo.hidden = video.hidden = true;
    bars.replaceChildren();
    note.textContent = '';
    face.src = p.picture;
    face.alt = '';
    whoName.textContent = p.name;
    when.textContent = '';
    who.href = `/stories/${p.name}/`;
    let list;
    try {
      list = await loadItems(p);
    } catch (error) {
      // Say so and stay put; the user can move on or open it in Instagram.
      if (mine === ticket) note.textContent = `Couldn’t load this story (${VERSION}: ${error.message})`;
      return;
    }
    if (mine !== ticket) return;
    items = list;
    p.latest = Math.max(...items.map((i) => i.at));
    bars.replaceChildren(...items.map(() => {
      const bar = document.createElement('i');
      bar.append(document.createElement('i'));
      return bar;
    }));
    const firstNew = items.findIndex((i) => i.at > seenUpTo(p));
    showItem(fromEnd ? items.length - 1 : Math.max(firstNew, 0));
    // Have the next person ready, as the app does.
    const next = queue[person + 1];
    if (next) loadItems(next).then(([first]) => { if (first.photo) new Image().src = first.photo; }).catch(() => {});
  }

  function showItem(index) {
    if (index >= items.length) return showPerson(person + 1);
    if (index < 0) return person ? showPerson(person - 1, true) : showItem(0);
    const mine = ++ticket;
    const current = items[item = index];
    const p = queue[person];
    elapsed = 0;
    ready = false;
    note.textContent = '';
    video.pause();
    photo.hidden = !!current.video;
    video.hidden = !current.video;
    sound.hidden = !current.video;
    const minutes = Math.max(0, Math.floor((Date.now() / 1000 - current.at) / 60));
    when.textContent = !current.at ? '' : minutes < 60 ? `${minutes}m` : `${Math.floor(minutes / 60)}h`;
    [...bars.children].forEach((bar, i) => { bar.firstChild.style.width = i < index ? '100%' : '0'; });

    const start = () => {
      if (mine !== ticket) return;
      ready = true;
      seenHere[p.id] = Math.max(seenHere[p.id] || 0, current.at);
      if (current.at >= p.latest) rememberWatched(p);
      try { localStorage.setItem(SEEN_KEY, JSON.stringify(seenHere)); } catch { /* forgotten on reload */ }
    };
    const fail = () => {
      if (mine !== ticket) return;
      note.textContent = 'This story couldn’t be loaded';
      setTimeout(() => { if (mine === ticket) showItem(index + 1); }, 1500);
    };
    if (current.video) {
      video.poster = current.photo || '';
      video.onplaying = start;
      video.onended = () => { if (mine === ticket) showItem(index + 1); };
      video.onerror = fail;
      video.src = current.video;
      video.play().catch(() => {
        if (mine !== ticket || video.error) return;
        video.muted = true; // the phone refused sound without a fresh tap
        video.play().catch(() => {});
        drawSound();
      });
      drawSound();
    } else {
      photo.onload = start;
      photo.onerror = fail;
      photo.src = current.photo;
    }
    const after = items[index + 1];
    if (after?.photo) new Image().src = after.photo;
  }

  function drawSound() {
    sound.textContent = video.muted ? '🔇' : '🔊';
    sound.setAttribute('aria-label', video.muted ? 'Turn sound on' : 'Turn sound off');
  }

  let lastTick = 0;
  function tick(now) {
    if (!viewer.isConnected) return;
    const step = Math.min(now - lastTick, 100);
    lastTick = now;
    if (ready && !paused && items[item]) {
      if (!items[item].video) elapsed += step;
      const done = items[item].video ? video.currentTime / (video.duration || Infinity) : elapsed / PHOTO_MS;
      const bar = bars.children[item]?.firstChild;
      if (bar) bar.style.width = `${Math.min(done, 1) * 100}%`;
      if (done >= 1 && !items[item].video) showItem(item + 1);
    }
    requestAnimationFrame(tick);
  }

  function pause(on) {
    paused = on;
    if (video.hidden || !ready) return;
    if (on) video.pause();
    else video.play().catch(() => {});
  }

  // Tap right or left to move, hold to pause, swipe sideways to change person,
  // swipe down to close.
  let press = null;
  viewer.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.jf-head, .jf-react')) return;
    press = { x: e.clientX, y: e.clientY, at: Date.now() };
    pause(true);
  });
  viewer.addEventListener('pointerup', (e) => {
    if (!press) return;
    const { x, y, at } = press;
    const [dx, dy] = [e.clientX - x, e.clientY - y];
    press = null;
    pause(false);
    if (dy > 80 && dy > Math.abs(dx)) closeViewer();
    else if (Math.abs(dx) > 50) showPerson(person + (dx < 0 ? 1 : -1));
    else if (Date.now() - at < 300) showItem(item + (e.clientX < innerWidth * 0.3 ? -1 : 1));
  });
  viewer.addEventListener('pointercancel', () => { press = null; pause(false); });
  // No follow-up click from taps on the story itself.
  viewer.addEventListener('touchend', (e) => {
    if (!e.target.closest('.jf-head, .jf-react') && e.cancelable) e.preventDefault();
  }, { passive: false });
  viewer.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
  shut.addEventListener('click', closeViewer);
  sound.addEventListener('click', () => {
    video.muted = !video.muted;
    drawSound();
    video.play().catch(() => {});
  });
  react.addEventListener('click', () => openInInstagram(queue[person]));
  who.addEventListener('click', (e) => { e.preventDefault(); openInInstagram(queue[person]); });
  addEventListener('keydown', (e) => {
    if (!viewer.isConnected) return;
    if (e.key === 'Escape') closeViewer();
    else if (e.key === 'ArrowRight') showItem(item + 1);
    else if (e.key === 'ArrowLeft') showItem(item - 1);
    else return;
    e.preventDefault();
    e.stopImmediatePropagation();
  }, true);
  document.addEventListener('visibilitychange', () => { if (viewer.isConnected) pause(document.hidden); });

  // The spot just above the list of posts, in the same column. Placed outside
  // the list itself, whose children Instagram recycles while scrolling.
  function placeForRow() {
    return placeAbovePosts() || (Date.now() - feedSince > 2500 ? placeInMain() : null);
  }

  // Unfamiliar layout: settle for the top of the page's main area.
  function placeInMain() {
    const main = document.querySelector('main, [role="main"]');
    if (!main?.firstElementChild) return null;
    return stacks(main) ? main.firstElementChild : stacks(main.parentElement) ? main : null;
  }

  const stacks = (el) => {
    const { display, flexDirection } = getComputedStyle(el);
    return display === 'block' || (display.endsWith('flex') && flexDirection === 'column');
  };

  function placeAbovePosts() {
    let posts = [...document.querySelectorAll('article')];
    if (!posts.length) posts = [...document.querySelectorAll('a[href*="/p/"] time')];
    if (!posts.length || (posts.length === 1 && !posts[0].matches('article'))) return null;
    let list = posts[0].parentElement;
    while (posts[1] && !list.contains(posts[1])) list = list.parentElement;
    for (let el = list; el.parentElement && !el.matches('main, body'); el = el.parentElement) {
      if (stacks(el.parentElement)) return el;
    }
    return list.matches('main, body') ? posts[0].matches('article') ? posts[0] : null : null;
  }

  function updateRow() {
    const onFeed = location.pathname === '/' && !storiesMode && root.dataset.jfPage === 'ok';
    const native = [...document.querySelectorAll('main [aria-label^="Story by" i], main a[href^="/stories/"]')]
      .some((n) => !row.contains(n) && !n.closest('article') && n.getClientRects().length);
    if (!onFeed || native) { row.remove(); return native; }
    if (row.isConnected && storiesState !== 'failed' && (storiesState !== 'ready' || people.length)) return true;
    if (row.isConnected) { row.remove(); shield(350); return storiesState !== 'failed'; }
    if (!feedSince) {
      feedSince = Date.now();
      setTimeout(scan, 2600); // for placeForRow's second choice
    }
    const place = placeForRow();
    if (!place) {
      if (storiesState !== 'failed') storiesProblem = 'no spot found';
      return Date.now() - feedSince < 2500;
    }
    if (storiesState === 'idle') loadStories();
    if (storiesState === 'failed') return false;
    if (storiesState === 'ready' && !people.length) return true;
    place.before(row); // right away, at full height, so posts don't jump when the list arrives
    shield(350);
    return true;
  }
  // Coming back with the Back button: refresh which stories have been seen.
  addEventListener('pageshow', (e) => {
    if (e.persisted) { row.remove(); storiesState = 'idle'; scan(); }
  });

  function scan() {
    checkPage();
    freezeViewers();
    if (storiesMode) rememberRow();
    const rowHandled = updateRow();
    document.querySelector('meta[name="apple-itunes-app"]')?.remove(); // Safari's own app banner
    const main = location.pathname === '/' ? document.querySelector('main') : null;
    const posts = main && !storiesMode ? [...main.querySelectorAll('article')].filter(isUnwantedCached) : [];
    const unwanted = new Set([...posts, ...appPrompts()]);
    if (main) for (const el of suggestionPanels(main)) unwanted.add(el);
    if (root.dataset.jfPage === 'explore') for (const el of exploreClutter()) unwanted.add(el);
    // Below a single post, Instagram may queue up more to scroll through.
    if (/^\/(?:[\w.]+\/)?p\//.test(location.pathname)) {
      const [, ...more] = [...document.querySelectorAll('main article')].filter((a) => !a.parentElement.closest('article'));
      for (const el of more) unwanted.add(el);
    }
    // Instagram recycles elements while scrolling, so un-hide as well as hide.
    for (const el of document.querySelectorAll('[data-jf-hidden]')) {
      if (!unwanted.has(el)) el.removeAttribute('data-jf-hidden');
    }
    for (const el of unwanted) el.setAttribute('data-jf-hidden', '');

    const count = `${posts.length} ${posts.length === 1 ? 'post' : 'posts'}`;
    const message = main && feedUnavailable
      ? 'Following feed unavailable: showing Instagram’s own order'
      : posts.length ? (root.hasAttribute('data-jf-reveal') ? `Hide ${count} again` : `${count} hidden · show`) : '';
    if (pill.textContent !== message) pill.textContent = message;
    pill.hidden = !message;
    const label = storiesMode ? 'Back to feed' : `Stories (${VERSION}: ${storiesProblem})`;
    if (storiesButton.textContent !== label) storiesButton.textContent = label;
    // Only the fallback for when the row can't be shown; never on the login page.
    storiesButton.hidden = location.pathname !== '/' || (rowHandled && !storiesMode) || !!document.querySelector('input[type="password"]');
    if (!document.body) return;
    // The "posts hidden" button lives at the far end of the row when there is one.
    const pillHome = row.isConnected && !feedUnavailable ? row : root;
    if (pill.parentElement !== pillHome) pillHome.append(pill);
    if (!storiesButton.isConnected) root.append(storiesButton);
  }

  let queued = false;
  new MutationObserver((changes) => {
    for (const { target } of changes) {
      const post = (target.nodeType === Node.ELEMENT_NODE ? target : target.parentElement)?.closest('article');
      if (post) verdicts.delete(post);
    }
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; scan(); });
  }).observe(root, { childList: true, subtree: true, characterData: true });
  setInterval(checkPage, 250); // in-page navigation doesn't always touch the DOM first
  scan();
})();
