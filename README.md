# NFYT

Noise Free YouTube, and Facebook too: a Chrome and Brave extension that hides the parts you didn't ask for.

## YouTube

- **Shorts** (on by default): shelves, search results, the sidebar link and channel tabs. Direct Shorts links open in the normal player.
- **Mixes** (on by default): auto-generated playlists.
- **Playables** (on by default): the mini games on the home page and in the sidebar. Playables links open the YouTube home page.
- **Suggested videos** (off by default): the list beside a video and the grid when it ends.
- **Blocked channels and title words**: matching videos stay hidden.

## Facebook

- **Reels** (on by default): posts with a reel, the sidebar link and profile tabs. Reels links open the Facebook home page. Facebook publishes most videos as reels, so this hides most video posts, including ones from friends.
- **Ads** (on by default): sponsored posts, the right column and Marketplace. Ads inside videos and Stories still play.

Facebook keeps changing how it marks ads to get past blockers, so expect some to slip through until the rules in `facebook.js` are updated.

These work on `www.facebook.com` and `web.facebook.com`. On `m.facebook.com` only the work hours reminder and the Reels redirect are reliable.

## Work hours

Off by default, with a separate switch for each site. Opening the site between two times you set shows a reminder to work instead.

## Install

- Clone this repository
- Visit `brave://extensions/` or `chrome://extensions/`
- Turn on `Developer mode` at the top right
- Click `Load unpacked` at the top left
- Select the cloned `NFYT` folder

## Set work hours

Click the extension icon, turn on YouTube, Facebook or both under `Work hours reminder` and set the two times. Both sites share them. They use your computer's clock, apply every day and can run past midnight.

`Proceed anyway` lets you through in that tab until the work hours end. A tab that is already open gets the reminder when work hours start. Facebook's login pages never show it, so signing in to other sites with Facebook still works.

## Block YouTube channels

Click the extension icon and add a channel by name or @handle. `Edit block list` opens the full list, where you can also remove channels and block words in titles. Separate several entries with commas.
