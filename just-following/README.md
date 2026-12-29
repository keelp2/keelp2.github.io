# Just Following

Instagram with only the posts of people you follow, newest first. It works on
top of instagram.com in your browser, using your normal login.

- Home always opens Instagram's own chronological Following feed.
- Ads, suggested posts and "Suggested for you" lists are hidden.
- The Reels tab is gone and the search tab only finds accounts.
- A reel can be watched but not swiped to the next one.
- "Switch to app" prompts are hidden.
- Stories sit in a row above the feed: new ones first with a colored ring, seen ones grey.
  They play in Instagram's own player, one person after the next, so views, likes and
  replies work exactly as on Instagram.
- If the stories list can't be loaded, a **Stories** button opens Instagram's own row instead.
- DMs, profiles, likes and comments are untouched.

A small "3 posts hidden · show" button lets you check what was removed.

## Install

**Chrome or Edge (computer):** unzip the folder, open `chrome://extensions`, turn on
Developer mode, click **Load unpacked** and pick the folder.

**iPhone:** install the free *Userscripts* app, choose a folder in it, and save
`just-following.user.js` to that folder. Enable Userscripts under Settings > Apps >
Safari > Extensions and allow it on instagram.com. Use Instagram in Safari.

**Android or Firefox:** install the *Violentmonkey* add-on in Firefox, create a new
script, and paste in `just-following.user.js`.

For a Home Screen icon, use Safari's Share > Add to Home Screen with **Open as Web App**
turned off, so it opens in Safari where the script runs.

It cannot change the Instagram phone app, so delete that app or turn off its
"open links" setting to stay in the browser.

## Safety

- The script never likes, reacts, follows, comments, sends or presses anything. It only reads.
- Double-tapping a photo or message does nothing, so it can't like by accident.
- Like, Follow, Repost, votes, calls and story reactions need a second tap within four seconds.
- Taps left over when a story closes, or while one loads, never reach the page underneath.

The names and pictures in the stories row are remembered in the browser, on this device only.

Watching a story still counts as a view, as on Instagram, including people it moves on to.

## Limits

- Hiding relies on Instagram's English labels ("Follow", "Sponsored", "Ad"). For
  another language, edit `LABELS` and the `'follow'` check in the script.
- A post shared jointly with someone you don't follow may be hidden if Instagram
  shows a Follow button on it.
- Instagram changes its site often, so filters may need updating.

## If something jumps around

In the same tab, open `instagram.com/#jf-log`. It lists the last page changes, kept in that tab only.

## Test

`node just-following/test.js` runs the extension in Chromium against a stand-in page.
Add `1` or `2` to run half of it; the halves can run side by side.
