# NFYT

Noise Free YouTube: a Chrome and Brave extension that hides the parts of YouTube you didn't ask for.

- **Shorts** (on by default): shelves, search results, the sidebar link and channel tabs. Direct Shorts links open in the normal player.
- **Mixes** (on by default): auto-generated playlists.
- **Playables** (on by default): the mini games on the home page and in the sidebar. Playables links open the YouTube home page.
- **Suggested videos** (off by default): the list beside a video and the grid when it ends.
- **Blocked channels and title words**: matching videos stay hidden.
- **Work hours** (off by default): opening YouTube between two times you set shows a reminder to work instead.

## Install

- Clone this repository
- Visit `brave://extensions/` or `chrome://extensions/`
- Turn on `Developer mode` at the top right
- Click `Load unpacked` at the top left
- Select the cloned `NFYT` folder

## Set work hours

Click the extension icon, turn on `Work hours` and set the two times. They use your computer's clock, apply every day and can run past midnight.

`Proceed anyway` lets you through in that tab until the work hours end. A tab that is already open gets the reminder when work hours start.

## Block channels

Click the extension icon and add a channel by name or @handle. `Edit block list` opens the full list, where you can also remove channels and block words in titles. Separate several entries with commas.
