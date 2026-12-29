// ==UserScript==
// @name         Just Following
// @namespace    https://keelp2.github.io/
// @version      3.2.0
// @description  Instagram with only the posts of people you follow, newest first.
// @match        https://www.instagram.com/*
// @updateURL    https://raw.githubusercontent.com/keelp2/keelp2.github.io/claude/zealous-newton-ldz10w/just-following/just-following.user.js
// @downloadURL  https://raw.githubusercontent.com/keelp2/keelp2.github.io/claude/zealous-newton-ldz10w/just-following/just-following.user.js
// @run-at       document-start
// @grant        none
// @noframes
// ==/UserScript==

// Runs either as a browser extension (see manifest.json) or as a userscript.
// It rearranges the page, and asks Instagram who has a story using the login
// already in the browser. Nothing is sent anywhere else. Stories themselves play
// in Instagram's own player, so views, likes and replies are Instagram's.
//
// Safety rules:
// 1. This script never likes, reacts, follows, comments, sends or presses
//    anything. Its every request is a read.
// 2. Every tap goes through one gate (see "The gate"), which drops taps left
//    over from something that just closed, turns off double-tap-to-like, and
//    asks for a second tap on anything another person would be notified about.

(() => {
  'use strict';

  const VERSION = '3.2.0';
  const FEED = '/?variant=following';
  const STORIES = '/#jf-stories';
  const GUARD_KEY = 'jf-last-redirect';
  const GUARD_MS = 10000;
  // Instagram's own English labels. Other languages need their wording here.
  const LABELS = new Set(['sponsored', 'ad', 'suggested for you', 'suggested posts', 'suggested']);
  const PANEL_LABELS = new Set(['suggested for you', 'suggested posts', 'suggested reels', 'reels']);
  const APP_LABELS = new Set(['switch to app', 'switch to the app', 'open app', 'open the app', 'open in app',
    'use app', 'use the app', 'get app', 'get the app', 'open instagram', 'open in instagram', 'continue in app']);

  const LOADERS = '[role="progressbar"], [data-visualcompletion="loading-state"], svg[aria-label^="Loading"]';

  const root = document.documentElement;

  // ---- The gate: every tap passes through here first ----

  const TAP_EVENTS = ['pointerdown', 'touchstart', 'mousedown', 'pointerup', 'touchend', 'mouseup', 'click', 'dblclick'];
  const CONTROL = 'button, a, input, textarea, select, label, [role="button"], [role="link"], [contenteditable="true"]';
  // Things another person would see. Matched against Instagram's English labels.
  const NOTIFIES = /^(like|follow|follow back|request|repost|react|vote|confirm|(start )?(an? )?(audio|video|voice) call|call)$/i;
  // In a story nearly everything small is a reaction, poll or quiz, so there it
  // is the other way round: only these are harmless.
  const STORY_SAFE = /^(close|back|next|previous|play|pause|mute|unmute|(toggle )?(audio|sound).*|menu|more.*|view story|reply.*|send( message)?|share( story)?|cancel|not now)$/i;

  let shieldUntil = 0; // drop everything until then
  let clicksBlockedUntil = 0; // after a blocked swipe
  const shield = (ms = 600) => { shieldUntil = Math.max(shieldUntil, Date.now() + ms); };

  let down = { x: 0, y: 0 };
  // Instagram forgives 40px of movement in a double tap; anything longer is a swipe.
  const isTap = (e) => {
    const { clientX, clientY } = e.changedTouches?.[0] || e;
    return Math.hypot(clientX - down.x, clientY - down.y) < 45;
  };
  let swipingUntil = 0; // sideways, as through a post's photos
  addEventListener('touchmove', (e) => {
    const { clientX, clientY } = e.touches[0];
    const [dx, dy] = [Math.abs(clientX - down.x), Math.abs(clientY - down.y)];
    if (dx > 8 && dx > dy) swipingUntil = Date.now() + 350;
  }, { capture: true, passive: true });

  let verdict = 'pass'; // for the touch in progress: pass, drop, ask, or second (of a possible double tap)
  let lastTap = { at: 0, x: 0, y: 0 };
  let asked = { control: null, at: 0 };

  // The small thing under the finger, if any. Instagram also marks whole photos
  // as buttons (that is where double taps are caught); those don't count.
  function controlAt(target) {
    const control = target.closest?.(CONTROL) || target.closest?.('[aria-label]');
    return control && control.clientHeight < Math.min(140, innerHeight * 0.3) ? control : null;
  }
  function labelOf(control) {
    const icon = control.matches('[aria-label]') ? control : control.querySelector('svg[aria-label], img[alt]');
    return (icon?.getAttribute('aria-label') || control.textContent || icon?.getAttribute('alt') || '').trim();
  }

  function judge(e) {
    const now = Date.now();
    if (now < shieldUntil) return 'drop';
    const inStory = location.pathname.startsWith('/stories/');
    const control = controlAt(e.target);
    const again = now - lastTap.at < 600 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 60;
    if (!control) return again && !inStory ? 'second' : 'pass'; // no double-tap-to-like
    if (control.matches('input, textarea, select, [contenteditable="true"]')) return 'pass';
    const label = labelOf(control);
    const notifies = inStory
      ? !control.matches('a[href]') && !STORY_SAFE.test(label)
      : NOTIFIES.test(label);
    if (!notifies) return 'pass';
    const confirmed = asked.control === control && now - asked.at < 4000 && now - asked.at > 250;
    if (confirmed) { asked = { control: null, at: 0 }; hint(''); return 'pass'; }
    return 'ask';
  }

  const hintBox = document.createElement('div');
  hintBox.id = 'jf-hint';
  hintBox.setAttribute('role', 'status');
  let hintTimer = 0;
  function hint(message) {
    clearTimeout(hintTimer);
    hintBox.textContent = message;
    if (!message) { hintBox.remove(); return; }
    root.append(hintBox);
    hintTimer = setTimeout(() => hintBox.remove(), 4000);
  }

  for (const type of TAP_EVENTS) {
    addEventListener(type, (e) => {
      if (!e.isTrusted && !isOurs(e.target)) return; // Instagram talking to itself
      checkPage(); // the page may have changed since we last looked
      // Our own things sit inside Instagram's page, so keep Instagram from
      // seeing taps and swipes on them at all.
      if (isOurs(e.target)) {
        if (type === 'click' && (e.metaKey || e.ctrlKey || e.shiftKey)) return;
        e.stopImmediatePropagation();
        if (type !== 'click') return;
        e.preventDefault();
        if (Date.now() >= shieldUntil || curtain.contains(e.target)) tapped(e.target);
        return;
      }
      if (type === 'pointerdown' || (type === 'click' && e.detail === 0)) verdict = judge(e);
      if (type === 'pointerdown') down = { x: e.clientX, y: e.clientY };
      if (type === 'pointerup' && isTap(e)) lastTap = { at: Date.now(), x: e.clientX, y: e.clientY };
      // It may still turn out to be a swipe, so only its end is stopped, and only if it was a tap.
      const blocked = verdict === 'second' ? !/start$|down$/.test(type) && isTap(e) : verdict !== 'pass';
      const drop = blocked || Date.now() < shieldUntil ||
        (Date.now() < clicksBlockedUntil && /click$/.test(type));
      if (!drop) return;
      // Leave the start of a touch cancellable by scrolling; stop everything a tap turns into.
      if (e.cancelable && !/start$|down$/.test(type)) e.preventDefault();
      e.stopImmediatePropagation();
      // On touch screens a stopped tap never becomes a click, so ask when the finger lifts.
      if (verdict === 'ask' && (type === 'pointerup' || (type === 'click' && e.detail === 0))) {
        const control = controlAt(e.target);
        asked = { control, at: Date.now() };
        const label = control ? labelOf(control) : '';
        hint(label && label.length < 24 ? `Tap again to ${label.toLowerCase()}` : 'Tap again to confirm');
      }
    }, { capture: true, passive: type === 'touchstart' }); // never holds up the start of a scroll
  }
  for (const type of ['touchmove', 'pointermove', 'touchcancel', 'pointercancel']) {
    addEventListener(type, (e) => { if (isOurs(e.target)) e.stopImmediatePropagation(); }, { capture: true, passive: true });
  }

  const isOurs = (el) => el instanceof Node && [row, curtain, pill, storiesButton, hintBox].some((own) => own.contains(el));
  function tapped(target) {
    if (pill.contains(target)) {
      root.toggleAttribute('data-jf-reveal');
      scan();
    } else if (storiesButton.contains(target)) location.assign(storiesMode ? FEED : STORIES);
    else if (curtain.contains(target)) curtainTapped(target.closest('button'));
    else {
      const link = target.closest('#jf-row a');
      const p = link && people.find((one) => link.getAttribute('href') === `/stories/${one.name}/`);
      if (p) playStory(p);
    }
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
    /* Its slot in the bottom bar too, so the other tabs spread out evenly. */
    div:has(> a[href="/reels/"]):not(:has(a:not([href="/reels/"]))) { display: none !important; }
    /* Holding or tapping things shouldn't bring up Safari's menus, grey flashes or selections. */
    @media (pointer: coarse) {
      img, video, button, [role="button"], a[href^="/"] {
        -webkit-touch-callout: none; -webkit-tap-highlight-color: transparent; -webkit-user-select: none; user-select: none;
      }
    }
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
      overflow-x: auto; overscroll-behavior-x: contain; scrollbar-width: none; -webkit-overflow-scrolling: touch;
      border-bottom: 1px solid rgba(128, 128, 128, .25);
    }
    #jf-row::-webkit-scrollbar { display: none; }
    #jf-row a {
      flex: 0 0 68px; width: 68px; text-align: center; text-decoration: none; color: inherit;
      font: 12px/16px -apple-system, system-ui, sans-serif; -webkit-tap-highlight-color: transparent;
    }
    #jf-row .jf-ring { transition: transform .15s ease-out; }
    #jf-row a:active .jf-ring { transform: scale(.92); }
    #jf-row:empty { background: radial-gradient(circle at 34px 34px, rgba(128, 128, 128, .2) 29px, transparent 30px) 12px 10px / 82px 100px repeat-x; }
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
    #jf-curtain {
      position: fixed; inset: 0; z-index: 2147483647; background: #000; color: #fff; touch-action: none;
      display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px;
      font: 14px -apple-system, system-ui, sans-serif; user-select: none; -webkit-user-select: none;
    }
    /* Opens out of the row like the app does, over a blur of the person's picture. */
    #jf-curtain { animation: jf-open .2s ease-out; transition: opacity .18s ease-out; overflow: hidden; }
    #jf-curtain.jf-going { opacity: 0; }
    #jf-curtain::before {
      content: ""; position: absolute; z-index: -1; inset: -60px; background: var(--jf-face) center / cover; filter: blur(40px) brightness(.35);
    }
    #jf-curtain:has(img[hidden])::before { display: none; }
    @keyframes jf-open { from { opacity: 0; transform: scale(.94); } }
    #jf-curtain img { width: 72px; height: 72px; border-radius: 50%; animation: jf-pulse 1.2s ease-in-out infinite; }
    #jf-curtain button {
      position: absolute; top: calc(env(safe-area-inset-top) + 8px); right: 8px; width: 44px; height: 44px;
      border: 0; background: none; color: inherit; font-size: 20px;
    }
    #jf-curtain p { margin: 0 24px; text-align: center; white-space: pre-line; }
    #jf-curtain small { position: absolute; bottom: 12px; left: 12px; right: 12px; opacity: .45; font: 9px/1.4 monospace; white-space: pre-wrap; word-break: break-all; }
    #jf-curtain .jf-choice { position: static; width: auto; height: 44px; padding: 0 22px; border: 1px solid rgba(255, 255, 255, .5); border-radius: 99px; font-size: 15px; }
    #jf-curtain [hidden] { display: none; }
    #jf-hint {
      position: fixed; left: 50%; bottom: calc(env(safe-area-inset-bottom) + 84px); transform: translateX(-50%); z-index: 2147483647;
      padding: 10px 18px; border-radius: 99px; background: rgba(0, 0, 0, .85); color: #fff; pointer-events: none;
      font: 600 14px -apple-system, system-ui, sans-serif; white-space: nowrap; box-shadow: 0 2px 12px rgba(0, 0, 0, .3);
    }
    /* A hidden "Switch to app" prompt may have locked the page's scrolling. */
    html[data-jf-unlock]:not([data-jf-page="reel"], [data-jf-page="stories"]), html[data-jf-unlock]:not([data-jf-page="reel"], [data-jf-page="stories"]) body { overflow: auto !important; }
    @media (prefers-reduced-motion: reduce) { #jf-curtain, #jf-curtain img { animation: none; } }
    @keyframes jf-pulse { 50% { opacity: .45; } }
    :is(#jf-pill, #jf-stories)[hidden] { display: none; }
  `;
  root.append(style);

  const pill = document.createElement('button');
  pill.id = 'jf-pill';
  pill.type = 'button';
  pill.hidden = true;
  const storiesButton = document.createElement('button');
  storiesButton.id = 'jf-stories';
  storiesButton.type = 'button';
  storiesButton.hidden = true;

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

  // Move within Instagram without reloading: change the address and announce it
  // the way the Back button does, which Instagram's own page switcher follows.
  // If the page hasn't changed after a while, load it the ordinary way.
  let routerSeen = false;
  const canGoSoftly = () => {
    routerSeen ||= !!history.state?.key; // left there by Instagram's page switcher
    return routerSeen && document.readyState === 'complete';
  };
  const looks = () => [...document.querySelectorAll('a[href]')].filter((a) => !row.contains(a))
    .slice(0, 80).map((a) => a.getAttribute('href')).join();
  function go(to, replace = false, insist = true) {
    if (!canGoSoftly()) {
      if (replace) location.replace(to);
      else location.assign(to);
      return;
    }
    const before = looks();
    history[replace ? 'replaceState' : 'pushState'](null, '', to);
    const url = location.href;
    dispatchEvent(new PopStateEvent('popstate', { state: null }));
    if (insist) setTimeout(() => { if (location.href === url && looks() === before) location.replace(to); }, 7000);
  }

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
    go(to, true);
    return true;
  }

  // A tap or key press means the next redirect is the user's doing, not a loop.
  for (const type of ['pointerdown', 'keydown']) {
    addEventListener(type, (e) => {
      if (e.isTrusted) try { sessionStorage.removeItem(GUARD_KEY); } catch { /* storage blocked */ }
    }, { capture: true, passive: true });
  }

  let wentBack = false; // the Back button, as opposed to go()
  addEventListener('popstate', (e) => { if (e.isTrusted && location.href !== lastUrl) wentBack = true; }, true);

  // Instagram may tidy "?variant=following" out of the address while still
  // showing that feed. Reloading would only repeat that, so remember it.
  const FEED_URL = location.origin + FEED;
  let tidied = false;
  let historyLength = history.length;

  // Recent page changes, kept in this tab only. Opening instagram.com/#jf-log
  // shows them, so a screenshot can explain an odd jump.
  const LOG_KEY = 'jf-log';
  function log(entry) {
    try {
      const lines = JSON.parse(sessionStorage.getItem(LOG_KEY) || '[]').slice(-24);
      lines.push(`${new Date().toTimeString().slice(0, 8)} ${entry}`);
      sessionStorage.setItem(LOG_KEY, JSON.stringify(lines));
    } catch { /* fine */ }
  }
  if (location.hash === '#jf-log') {
    let lines = [];
    try { lines = JSON.parse(sessionStorage.getItem(LOG_KEY) || '[]'); } catch { /* empty */ }
    const pre = document.createElement('pre');
    pre.id = 'jf-log';
    pre.style.cssText = 'position:fixed;inset:0;z-index:2147483647;margin:0;padding:60px 12px;background:#fff;color:#000;font:11px/1.5 monospace;white-space:pre-wrap;overflow:auto';
    pre.textContent = [`Just Following ${VERSION}`, ...lines].join('\n');
    root.append(pre);
    return;
  }

  // Instagram remembers where things were opened from and goes back there when a
  // story closes, which can be a DM from much earlier. Only go to the DMs when
  // the user pressed something that leads there.
  let strays = [];
  function strayedToDms(before, back) {
    if (!/^\/(u\/)?direct(\/|$)/.test(location.pathname)) return false;
    const from = new URL(before).pathname;
    if (from !== '/' && !from.startsWith('/stories/')) return false;
    const afterStory = Date.now() - storyEndedAt < 5000;
    if (Date.now() - dmPressedAt < 10000 || (back && !afterStory)) return false;
    strays = [...strays.filter((at) => Date.now() - at < 10000), Date.now()];
    log('stray DMs, returning');
    return strays.length <= 4; // give up rather than fight forever
  }
  let dmPressedAt = 0;
  let storyEndedAt = 0;

  let lastUrl = '';
  function checkPage() {
    if (location.href === lastUrl) return;
    const before = lastUrl || startUrl;
    const url = location.href;
    lastUrl = url;
    const grew = history.length > historyLength;
    historyLength = history.length;
    const back = wentBack;
    log(`${location.pathname}${location.search}${back ? ' (back)' : ''}${grew ? ' +' : ''} press ${Date.now() - press.at}ms${press.close ? ' close' : ''}${press.to ? ` ${press.to}` : ''}${playing >= 0 ? ` story ${playing}${onScreen ? '' : ' loading'}` : ''}`);
    wentBack = false;
    if (location.href === `${location.origin}/`) {
      if (grew) tidied = false;
      else if (before === FEED_URL && !back) tidied = true;
    }
    if (storyMoved(back) && location.href !== url) return checkPage();
    if (strayedToDms(before, back)) {
      go(FEED, true);
      return checkPage();
    }
    if (location.pathname !== '/') storiesMode = false; // closing a story returns to the feed
    const to = storiesMode ? null : destination();
    const leaving = to !== null && redirect(to);
    if (leaving && location.href !== url) return checkPage(); // moved without reloading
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
    if (location.pathname.startsWith('/stories/')) return;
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
    if (e.type === 'touchmove') clicksBlockedUntil = Date.now() + 400; // a blocked swipe is not a tap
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
    if (link.pathname !== '/' || /variant=/.test(link.search) || feedUnavailable) return; // it's "/?nb=l" on phones
    e.preventDefault();
    e.stopImmediatePropagation();
    goHome();
  }, true);

  // On the feed, Home scrolls to the top, or refreshes if already there.
  function goHome() {
    if (location.pathname !== '/' || storiesMode) go(FEED);
    else if (scrollY > 10) scrollTo({ top: 0, behavior: 'smooth' });
    else location.assign(FEED);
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
      if (!block.closest('nav') && !block.matches('a[href="/"], a[href^="/?"]') &&
        !block.querySelector('nav, a[href="/"], a[href^="/?"]')) panels.add(block);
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

  // "Switch to app" prompts: hidden, never pressed.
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

  const isSeen = (p) => p.seenAt >= p.latest;
  let people = []; // everyone with a story, in the order shown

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
      if (/reels_tray/.test(script.textContent)) try { collect(JSON.parse(script.textContent), ''); } catch { /* not ours */ }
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
    return reply.json();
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

  // The last list, kept on this device so the row is there straight away.
  const PEOPLE_KEY = 'jf-people';
  function savePeople() {
    try { localStorage.setItem(PEOPLE_KEY, JSON.stringify({ at: Date.now(), people })); } catch { /* fine */ }
  }

  async function loadStories(quietly = false) {
    if (!quietly) storiesState = 'loading';
    if (!quietly && !people.length) {
      try {
        const saved = JSON.parse(localStorage.getItem(PEOPLE_KEY) || '{}');
        if (Date.now() - saved.at < 12 * 3600000) people = saved.people;
      } catch { /* start empty */ }
      drawRow();
    }
    try {
      const known = new Map(people.map((p) => [p.name, p.seenAt]));
      people = (await getTray())
        .filter((t) => /^[\w.]+$/.test(t.user?.username || '') && /^https:/.test(t.user.profile_pic_url || ''))
        .map((t) => ({
          name: t.user.username,
          picture: t.user.profile_pic_url,
          seenAt: Math.max(Number(t.seen) || 0, known.get(t.user.username) || 0),
          latest: Number(t.latest_reel_media) || 1,
        }));
      drawRow();
      storiesState = 'ready';
      savePeople();
    } catch (error) {
      console.info('Just Following:', error);
      if (quietly) return;
      storiesProblem = String(error.message || error).slice(0, 160);
      storiesState = 'failed'; // the Stories button takes over; no retry until the next page load
    }
    scan();
  }

  // Instagram's order, with anything new before anything already watched.
  function drawRow() {
    people = [...people.filter((p) => !isSeen(p)), ...people.filter(isSeen)];
    const extra = pill.parentElement === row ? [pill] : [];
    const wanted = [...people.map(storyLink), ...extra];
    if (wanted.length !== row.childNodes.length || wanted.some((el, i) => el !== row.childNodes[i])) row.replaceChildren(...wanted);
  }

  const links = new Map();
  function storyLink(p) {
    const { name, picture } = p;
    const seen = isSeen(p);
    const drawn = links.get(name); // reused, so pictures don't blink
    const link = drawn || document.createElement('a');
    if (!drawn) links.set(name, link);
    link.href = `/stories/${name}/`;
    link.className = seen ? 'jf-seen' : '';
    link.setAttribute('aria-label', `${name}'s story, ${seen ? 'seen' : 'new'}`);
    if (drawn) {
      const img = drawn.querySelector('img');
      if (img.src.split('?')[0] !== picture.split('?')[0] || !img.naturalWidth) img.src = picture;
      return link;
    }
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
    return link;
  }

  // ---- Playing stories, in Instagram's own player ----
  // Opened from here, Instagram plays one person and then returns to the home
  // page. When that happens because the story ended, move on to the next person.

  // Until a story is really on screen, cover the page. Otherwise the feed and
  // its header stay tappable underneath: a like or the DM button is one
  // impatient tap away.
  const curtain = document.createElement('div');
  curtain.id = 'jf-curtain';
  const curtainFace = document.createElement('img');
  curtainFace.alt = '';
  const curtainName = document.createElement('span');
  const curtainText = document.createElement('p');
  const curtainLog = document.createElement('small');
  const curtainButton = (label, className) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.className = className;
    return button;
  };
  const curtainClose = curtainButton('✕', '');
  curtainClose.setAttribute('aria-label', 'Close');
  const curtainNext = curtainButton('Next person', 'jf-choice');
  const curtainReload = curtainButton('Try with a page load', 'jf-choice');
  curtain.append(curtainFace, curtainName, curtainText, curtainNext, curtainReload, curtainClose, curtainLog);
  let curtainTimer = 0;

  function curtainTapped(button) {
    if (Date.now() - raisedAt < 450) return; // the second half of a double tap on the row
    if (button === curtainReload) location.assign(`/stories/${queue[playing].name}/`);
    else if (button === curtainNext && queue[playing + 1]) playAt(playing + 1, true);
    else if (button) finishStories();
  }

  function raiseCurtain(p) {
    onScreen = false;
    curtainFace.src = p.picture;
    curtain.style.setProperty('--jf-face', `url("${p.picture.replace(/["\\\n]/g, encodeURIComponent)}")`);
    const next = queue[playing + 1];
    if (next) new Image().src = next.picture; // ready for when it's their turn
    curtainFace.hidden = false;
    curtainName.textContent = p.name;
    curtainText.textContent = curtainLog.textContent = '';
    curtainNext.hidden = curtainReload.hidden = true;
    showCurtain();
    watch((waited) => {
      if (waited > 200 && storyShowing(p.name, waited > 3000)) return true;
      if (waited < 8000) return false;
      if (location.pathname.startsWith('/stories/') && !feedShowing()) return true; // something is there; let it be seen
      curtainText.textContent = 'This story didn’t open.';
      curtainNext.hidden = !queue[playing + 1];
      curtainReload.hidden = false;
      try { curtainLog.textContent = JSON.parse(sessionStorage.getItem(LOG_KEY)).slice(-8).join('\n'); } catch { /* no log */ }
      clearInterval(curtainTimer);
      return false;
    }, () => {
      onScreen = true;
      retries = 0;
      startedAt = itemSince = movedAt = Date.now();
      endedSince = 0;
    });
  }

  // Keep covered while going back, so no other page flashes by.
  function coverUntilFeed() {
    curtainFace.hidden = true;
    curtainName.textContent = curtainText.textContent = curtainLog.textContent = '';
    curtainNext.hidden = curtainReload.hidden = true;
    showCurtain();
    watch((waited) => (waited > 100 && location.pathname === '/' && feedShowing()) || waited > 3000, () => {});
  }

  let fadeTimer = 0;
  let raisedAt = 0;
  function showCurtain() {
    clearTimeout(fadeTimer);
    curtain.classList.remove('jf-going');
    if (!curtain.isConnected) {
      raisedAt = Date.now();
      root.append(curtain);
    }
  }

  function watch(done, then) {
    const since = Date.now();
    clearInterval(curtainTimer);
    curtainTimer = setInterval(() => {
      const mine = curtainTimer;
      checkPage();
      if (mine !== curtainTimer || !done(Date.now() - since)) return;
      dropCurtain();
      then();
    }, 50);
  }

  function dropCurtain() {
    clearInterval(curtainTimer);
    if (!curtain.isConnected || curtain.matches('.jf-going')) return;
    curtain.classList.add('jf-going'); // fades out; taps already go nowhere
    fadeTimer = setTimeout(() => curtain.remove(), 180);
    shield(400);
  }

  // ---- Has this story finished by itself? ----

  // Instagram may end a story by going back, which looks just like the Back
  // button, or may simply stop on it. So keep an eye on the story itself.
  let movedAt = 0; // when the user last touched something, or something last changed
  let itemSince = 0; // when this photo or video came up, or was last touched
  let nearEnd = false;
  let endedSince = 0;
  let fingerDown = false;
  let userBack = false; // the browser says so itself; only newer ones do
  let backAt = 0;
  addEventListener('pointerdown', () => { fingerDown = true; movedAt = Date.now(); }, true);
  for (const type of ['pointerup', 'pointercancel']) {
    addEventListener(type, () => { fingerDown = false; movedAt = itemSince = Date.now(); }, true);
  }
  window.navigation?.addEventListener?.('navigate', (e) => { userBack = e.navigationType === 'traverse' && e.userInitiated; });

  function watchStory() {
    if (playing < 0 || !onScreen || (curtain.isConnected && !curtain.matches('.jf-going')) || !location.pathname.startsWith('/stories/')) return;
    const now = Date.now();
    const video = [...document.querySelectorAll('video')].find((v) => showing(v) && v.clientHeight > innerHeight * 0.3);
    const timed = video && Number.isFinite(video.duration) && video.duration > 0;
    nearEnd = timed ? video.ended || video.duration - video.currentTime < 1 : now - itemSince > 4000;
    if (video && !video.ended && !video.paused) movedAt = now;
    if (document.getAnimations?.().some((a) => a.playState === 'running' && a.effect?.getTiming().iterations !== Infinity)) movedAt = now;
    if (!video?.ended) endedSince = 0;
    else if (!endedSince) endedSince = now;

    // Finished, but still here? Never while the user is holding, pausing, typing or being asked something.
    const quiet = now - movedAt;
    if (quiet < 2000 || fingerDown || document.hidden) return;
    if (!(endedSince && now - endedSince > 2000) && (video || quiet < 7000)) return;
    if (document.activeElement?.matches('input, textarea, [contenteditable="true"]')) return;
    if ([...document.querySelectorAll('[role="dialog"], [aria-label="Play" i]')].some((el) => showing(el) && el.clientHeight < innerHeight * 0.9)) return;
    if ([...document.querySelectorAll('button, [role="button"]')].some((el) => showing(el) && text(el) === 'view story')) return;
    log('story finished but stayed, moving on');
    nextStory(true);
  }

  function nextStory(replace) {
    markSeen(queue[playing]);
    if (queue[playing + 1]) playAt(playing + 1, replace);
    else finishStories();
  }

  const showing = (el) => el.getClientRects().length > 0 && !curtain.contains(el) && !row.contains(el);
  const feedShowing = () => [...document.querySelectorAll('article')].some(showing);

  // Is this person's story what the page now shows?
  function storyShowing(name, anyName) {
    if (!location.pathname.startsWith(`/stories/${name}`)) return false;
    if (feedShowing()) return false;
    const player = [...document.querySelectorAll('video, img, canvas')].some((el) => showing(el) && el.clientHeight > innerHeight * 0.4) ||
      [...document.querySelectorAll('button, [role="button"]')].some((el) => showing(el) && text(el) === 'view story');
    return player && (anyName || [...document.querySelectorAll('a[href], img[alt]')].some((el) => showing(el) &&
      (el.getAttribute('href') === `/${name}/` || (el.getAttribute('alt') || '').startsWith(name))));
  }

  let queue = [];
  let playing = -1; // position in queue, or -1
  let startedAt = 0;
  let retries = 0;
  let onScreen = false; // the current story has actually appeared
  let press = { at: 0, close: false, back: false, to: '' };
  let pressX = 0;
  let pressY = 0;
  addEventListener('pointerdown', (e) => { [pressX, pressY] = [e.clientX, e.clientY]; }, true);
  addEventListener('pointerup', (e) => {
    const button = e.target.closest?.('button, [role="button"], a, svg');
    const close = !!button && (/^close$/i.test(button.getAttribute('aria-label') || '') || !!button.querySelector('[aria-label="Close" i]'));
    const link = e.target.closest?.('a[href]');
    // The same swipes Instagram's player knows: down to close, right for the previous person.
    const [dx, dy] = [e.clientX - pressX, e.clientY - pressY];
    press = {
      at: Date.now(),
      close: close || (dy > 50 && Math.abs(dx) < 100),
      back: dx > 50 && Math.abs(dy) < 100,
      to: link?.origin === location.origin ? link.pathname : '',
    };
    const control = controlAt(e.target);
    if (/\/direct/.test(press.to) || (control && /direct|messag|messenger|inbox|chat/i.test(labelOf(control)))) dmPressedAt = Date.now();
  }, true);
  // A swipe that scrolls ends in pointercancel instead; the finger still says where it went.
  addEventListener('touchend', (e) => {
    const { clientX, clientY } = e.changedTouches[0];
    const [dx, dy] = [clientX - pressX, clientY - pressY];
    if (Math.abs(dx) > 50 || Math.abs(dy) > 50) {
      press = { at: Date.now(), close: dy > 50 && Math.abs(dx) < 100, back: dx > 50 && Math.abs(dy) < 100, to: '' };
    }
  }, true);
  addEventListener('keydown', (e) => { press = { at: Date.now(), close: e.key === 'Escape', back: false, to: '' }; }, true);

  function playStory(p) {
    queue = [...people];
    retries = 0;
    playAt(queue.indexOf(p), false);
  }

  // So that a story opened with a page load still leads on to the next person.
  const QUEUE_KEY = 'jf-queue';
  function rememberQueue() {
    try { sessionStorage.setItem(QUEUE_KEY, JSON.stringify({ at: Date.now(), queue, playing })); } catch { /* fine */ }
  }
  function resumeQueue() {
    const name = location.pathname.match(/^\/stories\/([\w.]+)/)?.[1];
    if (!name) return;
    try {
      const saved = JSON.parse(sessionStorage.getItem(QUEUE_KEY) || '{}');
      const at = Date.now() - saved.at < 20 * 60000 ? saved.queue.findIndex((p) => p.name === name) : -1;
      if (at < 0) return;
      queue = saved.queue;
      playing = at;
      onScreen = true;
      startedAt = itemSince = movedAt = Date.now();
    } catch { /* start fresh */ }
  }

  function playAt(position, replace) {
    playing = position;
    nearEnd = false;
    rememberQueue();
    raiseCurtain(queue[playing]);
    go(`/stories/${queue[playing].name}/`, replace, false);
  }

  function finishStories() {
    playing = -1;
    try { sessionStorage.removeItem(QUEUE_KEY); } catch { /* fine */ }
    storyEndedAt = Date.now();
    coverUntilFeed();
    shield(800);
    try { sessionStorage.removeItem(GUARD_KEY); } catch { /* storage blocked */ } // going to the feed now is expected
    drawRow();
    setTimeout(() => loadStories(true), 1500); // pick up what Instagram now counts as seen
    if (location.href !== FEED_URL) go(FEED, true);
  }

  function markSeen(p) {
    for (const one of [p, ...people]) if (one.name === p.name) one.seenAt = one.latest;
    rememberWatched(p);
    if (people.length) savePeople();
  }

  // Called when the address changes. True if this moved on to another story.
  function storyMoved(back) {
    if (playing < 0) return false;
    const name = location.pathname.match(/^\/stories\/([\w.]+)/)?.[1];
    if (name) { // still watching; Instagram may have moved to someone else itself
      const at = queue.findIndex((p) => p.name === name);
      if (at >= 0 && at !== playing) {
        markSeen(queue[playing]);
        playing = at;
        startedAt = Date.now();
        rememberQueue();
      }
      itemSince = movedAt = Date.now();
      nearEnd = false;
      return false;
    }
    const justPressed = Date.now() - press.at < 1500;
    // Leaving for a page the user tapped a link to (say, the person's profile).
    const chosen = justPressed && press.to !== '' && press.to === location.pathname && location.pathname !== '/';
    // Back closes, unless the story had just run out by itself. A second Back always closes.
    const asked = back && (userBack || !nearEnd || Date.now() - backAt < 4000);
    if (back) backAt = Date.now();
    const closed = chosen || (justPressed ? press.close : asked) ||
      !onScreen || Date.now() - startedAt < 700; // bounced straight out: don't race through everyone
    if (!chosen && !onScreen && !(justPressed && press.close) && retries < 1) {
      // Thrown out before it appeared, typically by the previous story closing late.
      retries++;
      log('story thrown out, retrying');
      playAt(playing, true);
      return true;
    }
    if (chosen) {
      playing = -1;
      storyEndedAt = 0;
      dropCurtain();
      return false;
    }
    if (closed) {
      finishStories();
      return true;
    }
    if (press.back && justPressed && playing > 0) {
      playAt(playing - 1, true);
      return true;
    }
    nextStory(!back); // after going back, a new entry, so the feed stays underneath
    return true;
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

  // If Instagram's fixed header covers the top of the row, move the row down:
  // the header's DM button must not sit on top of a story circle.
  function clearHeader() {
    if (scrollY > 2 || !row.clientHeight || curtain.isConnected) return;
    const { top, bottom } = row.getBoundingClientRect();
    let covered = 0;
    for (const x of [0.1, 0.5, 0.9]) {
      for (let el = document.elementFromPoint(innerWidth * x, top + 4); el && el !== root; el = el.parentElement) {
        if (el === row) break;
        if (!['fixed', 'sticky'].includes(getComputedStyle(el).position)) continue;
        const edge = el.getBoundingClientRect().bottom;
        if (edge < bottom + 60) covered = Math.max(covered, edge - top); // a header, not a full-screen layer
        break;
      }
    }
    if (covered > 0) {
      row.style.marginTop = `${(parseFloat(row.style.marginTop) || 0) + Math.ceil(covered)}px`;
      shield(350);
    }
  }

  function updateRow() {
    const onFeed = location.pathname === '/' && !storiesMode && root.dataset.jfPage === 'ok';
    const native = [...document.querySelectorAll('main [aria-label^="Story by" i], main a[href^="/stories/"]')]
      .some((n) => !row.contains(n) && !n.closest('article') && n.getClientRects().length);
    if (!onFeed || native) { row.remove(); return native; }
    if (row.isConnected) clearHeader();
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
    row.style.marginTop = '';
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
    const prompts = appPrompts();
    const unwanted = new Set([...posts, ...prompts]);
    const locking = prompts.some((el) => el.matches('[role="dialog"]') || el.querySelector('[role="dialog"]'));
    root.toggleAttribute('data-jf-unlock', locking && ![...document.querySelectorAll('[role="dialog"]')].some((d) => !prompts.some((el) => el.contains(d)) && showing(d)));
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
    if (playing >= 0 && changes.some(({ target }) => !isOurs(target))) movedAt = Date.now();
    for (const { target } of changes) {
      const post = (target.nodeType === Node.ELEMENT_NODE ? target : target.parentElement)?.closest('article');
      if (post) verdicts.delete(post);
    }
    if (queued) return;
    queued = true;
    const run = () => {
      if (Date.now() < swipingUntil) { setTimeout(run, 100); return; } // keep out of the way of a swipe
      queued = false;
      scan();
    };
    requestAnimationFrame(run);
  }).observe(root, { childList: true, subtree: true, characterData: true });
  new MutationObserver((changes) => {
    if (playing >= 0 && changes.some(({ target }) => !isOurs(target))) movedAt = Date.now();
  }).observe(root, { subtree: true, attributes: true, attributeFilter: ['style'] });
  resumeQueue();
  setInterval(() => { checkPage(); watchStory(); }, 100); // in-page navigation doesn't always touch the DOM first
  window.navigation?.addEventListener?.('currententrychange', (e) => {
    if (e.navigationType === 'traverse') wentBack = true; // this comes before popstate
    checkPage();
  });
  scan();
})();
