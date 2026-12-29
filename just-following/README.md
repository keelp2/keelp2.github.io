# Just Following

Instagram with only the posts of people you follow, newest first. It works on
top of instagram.com in your browser, using your normal login.

- Home always opens Instagram's own chronological Following feed.
- Ads, suggested posts and "Suggested for you" lists are hidden.
- The Reels tab is gone and the search tab only finds accounts.
- A reel can be watched but not swiped to the next one.
- "Switch to app" prompts are dismissed.
- Stories sit in a row above the feed: new ones first with a colored ring, seen ones grey.
  They play over the feed: tap right or left to move, swipe sideways to change person, hold to
  pause, swipe down to close. **Reply or react in Instagram** opens the story in Instagram itself.
- Watching this way doesn't tell Instagram: friends won't see you in their viewer list, and
  other devices will still show the story as new.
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

The script never likes, reacts, follows, comments or sends anything. It only reads, and stray taps
from its own screens are kept from reaching posts underneath. The tests check both.

## Limits

- Hiding relies on Instagram's English labels ("Follow", "Sponsored", "Ad"). For
  another language, edit `LABELS` and the `'follow'` check in the script.
- A post shared jointly with someone you don't follow may be hidden if Instagram
  shows a Follow button on it.
- Instagram changes its site often, so filters may need updating.

## Test

`node just-following/test.js` runs the extension in Chromium against a stand-in page.
