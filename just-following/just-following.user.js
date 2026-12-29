// ==UserScript==
// @name         Just Following
// @namespace    https://keelp2.github.io/
// @version      1.3.1
// @description  Instagram with only the posts of people you follow, newest first.
// @match        https://www.instagram.com/*
// @updateURL    https://raw.githubusercontent.com/keelp2/keelp2.github.io/claude/zealous-newton-ldz10w/just-following/just-following.user.js
// @downloadURL  https://raw.githubusercontent.com/keelp2/keelp2.github.io/claude/zealous-newton-ldz10w/just-following/just-following.user.js
// @run-at       document-start
// @grant        none
// @noframes
// ==/UserScript==

// Runs either as a browser extension (see manifest.json) or as a userscript.
// It rearranges the page and makes one request per feed load: Instagram's own
// list of stories, from Instagram, with the login already in the browser.
// Nothing is sent anywhere else.
(() => {
  'use strict';

  const VERSION = '1.3.1';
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
    #jf-stories { left: auto !important; right: 12px; }
    #jf-pill, #jf-stories {
      position: fixed; left: 12px; bottom: 64px; z-index: 2147483647;
      padding: 7px 12px; border: 0; border-radius: 99px; cursor: pointer;
      font: 500 12px system-ui, sans-serif; color: #fff; background: rgba(0, 0, 0, .72);
    }
    #jf-row {
      display: flex; gap: 14px; box-sizing: border-box; width: 100%; max-width: 100vw; padding: 10px 14px;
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
    if (path === '/' && new URLSearchParams(location.search).get('variant') !== 'following') return FEED;
    if (/^\/reels\/?$/.test(path)) return FEED;
    // Hashtag, place, keyword and people-suggestion pages: back to plain account search.
    if (/^\/explore\/(?!search\/?$)[^/]/.test(path)) return '/explore/';
    // A profile's Reels tab becomes the profile.
    const profile = path.match(/^\/([\w.]+)\/reels\/?$/);
    return profile ? `/${profile[1]}/` : singlePost(path);
  }

  // A single reel opens as a plain post, without the endless reel scroller.
  function singlePost(path) {
    const reel = path.match(/^\/(?:[\w.]+\/)?reels?\/([\w-]+)\/?$/);
    return reel ? `/p/${reel[1]}/` : null;
  }

  // Never redirect to the same place twice in quick succession: if Instagram
  // bounces us back, looping forever is worse than showing its page.
  function redirect(to, keepHistory = false) {
    try {
      const [last, at] = JSON.parse(sessionStorage.getItem(GUARD_KEY) || '["",0]');
      if (last === to && Date.now() - at < GUARD_MS) return false;
      sessionStorage.setItem(GUARD_KEY, JSON.stringify([to, Date.now()]));
    } catch {
      return false;
    }
    if (keepHistory) location.assign(to);
    else location.replace(to);
    return true;
  }

  // A tap or key press means the next redirect is the user's doing, not a loop.
  for (const type of ['pointerdown', 'keydown']) {
    addEventListener(type, (e) => {
      if (e.isTrusted) try { sessionStorage.removeItem(GUARD_KEY); } catch { /* storage blocked */ }
    }, { capture: true, passive: true });
  }

  let lastUrl = '';
  function checkPage() {
    if (location.href === lastUrl) return;
    lastUrl = location.href;
    if (location.pathname !== '/') storiesMode = false; // closing a story returns to the feed
    const to = storiesMode ? null : destination();
    const leaving = to !== null && redirect(to);
    const path = location.pathname;
    feedUnavailable = path === '/' && to === FEED && !leaving;
    root.dataset.jfPage = leaving ? 'leaving'
      : storiesMode ? 'stories'
      : path.startsWith('/explore/') ? 'explore'
      : /^\/reels\/?$/.test(path) ? 'reels-tab'
      : singlePost(path) ? 'reel' : 'ok';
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
    if (location.pathname.startsWith('/stories/')) return false;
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
    const post = singlePost(link.pathname);
    if (post && redirect(post, true)) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
    if (link.getAttribute('href') !== '/' || feedUnavailable) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    location.assign(FEED);
  }, true);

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

  const STORY_KEY = 'jf-opened-story';
  const row = document.createElement('div');
  row.id = 'jf-row';
  let storiesState = 'idle'; // idle, loading, ready or failed
  let storiesProblem = ''; // shown on the fallback button, so a screenshot explains itself
  let feedSince = 0;

  async function loadStories() {
    storiesState = 'loading';
    try {
      let appId = /Mobi/.test(navigator.userAgent) ? '1217981644879628' : '936619743392459';
      for (const script of document.scripts) {
        const found = script.textContent.match(/"(?:APP_ID|X-IG-App-ID)":"(\d+)"/);
        if (found) { appId = found[1]; break; }
      }
      const csrf = document.cookie.match(/(?:^|; )csrftoken=([^;]+)/);
      const reply = await fetch(`${location.origin}/api/v1/feed/reels_tray/`, {
        credentials: 'include',
        headers: { 'X-IG-App-ID': appId, 'X-Requested-With': 'XMLHttpRequest', ...(csrf && { 'X-CSRFToken': csrf[1] }) },
      });
      if (!reply.ok) throw new Error(`refused ${reply.status}`);
      if (!/json/.test(reply.headers.get('content-type') || '')) throw new Error(reply.redirected ? 'sent to login' : 'not a list');
      const { tray } = await reply.json();
      if (!Array.isArray(tray)) throw new Error('unknown format');
      const people = tray
        .filter((t) => /^[\w.]+$/.test(t.user?.username || '') && /^https:/.test(t.user.profile_pic_url || ''))
        .map((t) => ({ name: t.user.username, picture: t.user.profile_pic_url, seen: (t.seen || 0) >= (t.latest_reel_media || 1) }));
      // Instagram's order, with anything new before anything already watched.
      row.replaceChildren(...[...people.filter((p) => !p.seen), ...people.filter((p) => p.seen)].map(storyLink));
      storiesState = 'ready';
    } catch (error) {
      console.info('Just Following:', error);
      storiesProblem = String(error.message || error).slice(0, 40);
      storiesState = 'failed'; // the Stories button takes over; no retry until the next page load
    }
    scan();
  }

  function storyLink({ name, picture, seen }) {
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
    link.addEventListener('click', () => {
      try { sessionStorage.setItem(STORY_KEY, String(Date.now())); } catch { /* asks to confirm instead */ }
    });
    return link;
  }

  // Opening a story by address makes Instagram ask "View story?". The tap on
  // the row already answered that, so answer it once, for that tap only.
  function confirmStory() {
    if (!location.pathname.startsWith('/stories/')) return;
    try {
      const opened = Number(sessionStorage.getItem(STORY_KEY));
      if (!opened) return;
      const button = [...document.querySelectorAll('button, [role="button"]')].find((b) => text(b) === 'view story');
      if (!button && Date.now() - opened < 20000) return;
      sessionStorage.removeItem(STORY_KEY);
      button?.click();
    } catch { /* storage blocked */ }
  }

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
    if (row.isConnected) return true;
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
    if (storiesState !== 'ready' || !row.childElementCount) return storiesState !== 'failed';
    place.before(row);
    return true;
  }
  // Coming back with the Back button: refresh which stories have been seen.
  addEventListener('pageshow', (e) => {
    if (e.persisted) { row.remove(); storiesState = 'idle'; scan(); }
  });

  function scan() {
    checkPage();
    confirmStory();
    freezeViewers();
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
