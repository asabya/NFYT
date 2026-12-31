// Settings shared by the content script, the popup and the options page.
const DEFAULT_SETTINGS = {
  hideShorts: true,
  hideMixes: true,
  hidePlayables: true,
  hideSuggested: false,
  hideFbReels: true,
  hideFbAds: true,
  blockWorkHours: false, // On YouTube.
  blockFbWorkHours: false,
  workStart: '09:00', // 24-hour local time, as <input type="time"> gives it
  workEnd: '17:00',
  channels: [],
  words: [],
};

const splitEntries = (text) => text.split(',').map((s) => s.trim()).filter(Boolean);

async function loadSettings() {
  // Versions before 1.0 kept one comma-separated string called "blacklists".
  const { blacklists, channels, ...rest } = await chrome.storage.sync.get({
    ...DEFAULT_SETTINGS,
    channels: null,
    blacklists: '',
  });
  return { ...rest, channels: channels ?? splitEntries(blacklists) };
}
