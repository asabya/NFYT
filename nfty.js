const CARDS = [
  'ytd-rich-item-renderer',
  'ytd-video-renderer',
  'ytd-grid-video-renderer',
  'ytd-compact-video-renderer',
  'ytd-playlist-renderer',
  'ytd-channel-renderer',
  'ytd-grid-channel-renderer',
  'yt-lockup-view-model',
].join(',');
const TITLE = '#video-title, h3';
const CHANNEL = [
  'ytd-channel-name #text',
  'ytd-grid-channel-renderer #title',
  '.ytContentMetadataViewModelMetadataRow',
].join(',');
const CHIPS = 'yt-chip-cloud-chip-renderer';

let settings = DEFAULT_SETTINGS;
let channels = new Set();
let words = [];
let scanTimer;

const normalize = (text) => (text ?? '').replace(/\s+/g, ' ').trim().toLowerCase();

function apply() {
  root.toggleAttribute('data-nfyt-shorts', settings.hideShorts);
  root.toggleAttribute('data-nfyt-mixes', settings.hideMixes);
  root.toggleAttribute('data-nfyt-playables', settings.hidePlayables);
  root.toggleAttribute('data-nfyt-suggested', settings.hideSuggested);
}

function isBlocked(card) {
  const title = normalize(card.querySelector(TITLE)?.textContent);
  if (words.some((word) => title.includes(word))) return true;
  if (!channels.size) return false;

  const handle = card.querySelector('a[href^="/@"]')?.getAttribute('href').split(/[/?]/)[1];
  return channels.has(normalize(card.querySelector(CHANNEL)?.textContent))
    || (handle && channels.has(normalize(decodeURIComponent(handle))))
    // The old single block list also matched exact video titles.
    || channels.has(title);
}

// YouTube reuses card elements for new videos, so every scan re-checks them all.
function scan() {
  scanTimer = undefined;
  for (const card of document.querySelectorAll(CARDS)) {
    card.toggleAttribute('data-nfyt-hidden', isBlocked(card));
  }
  for (const chip of document.querySelectorAll(CHIPS)) {
    const label = normalize(chip.textContent);
    chip.toggleAttribute('data-nfyt-hidden',
      (settings.hideShorts && label === 'shorts')
      || (settings.hideMixes && label === 'mixes')
      || (settings.hidePlayables && label === 'playables'));
  }
}

function scheduleScan() {
  scanTimer ??= setTimeout(scan, 100);
}

// Direct Shorts links open in the normal player; a channel's Shorts tab opens its home.
// Playables pages open the YouTube home page.
function leaveHiddenPages() {
  const { pathname } = location;
  if (settings.hidePlayables && /^\/playables(\/|$)/.test(pathname)) location.replace('/');
  if (!settings.hideShorts) return;
  const video = pathname.match(/^\/shorts\/([\w-]+)/);
  const channel = pathname.match(/^(\/(?:@|channel\/|c\/|user\/)[^/]+)\/shorts\/?$/);
  if (video) location.replace(`/watch?v=${video[1]}`);
  else if (channel) location.replace(channel[1]);
  else if (/^\/shorts\/?$/.test(pathname)) location.replace('/');
}

async function refresh() {
  settings = await loadSettings();
  channels = new Set(settings.channels.map(normalize));
  words = settings.words.map(normalize).filter(Boolean);
  apply();
  setWorkHours(settings.blockWorkHours, settings);
  leaveHiddenPages();
  scheduleScan();
}

apply(); // Use the defaults until storage answers, so nothing flashes on screen.
refresh();
chrome.storage.onChanged.addListener(refresh);
document.addEventListener('yt-navigate-finish', leaveHiddenPages);
new MutationObserver(scheduleScan).observe(root, {
  subtree: true,
  childList: true,
  characterData: true,
  attributes: true,
  attributeFilter: ['href'],
});
