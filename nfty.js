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

const root = document.documentElement;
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

// Work hours: a full-page reminder covers YouTube until they end or you proceed anyway.
const PASS = 'nfyt-pass-until';
const gate = document.createElement('dialog');
const gateText = document.createElement('p');
let gated = false;
let interrupted; // The video the reminder stopped, to resume on "Proceed anyway".

function isWorkTime() {
  const { workStart, workEnd } = settings;
  const now = new Date().toTimeString().slice(0, 5);
  return workStart < workEnd
    ? now >= workStart && now < workEnd
    : now >= workStart || now < workEnd; // Runs past midnight, or all day if equal.
}

function nextWorkEnd() {
  const end = new Date();
  end.setHours(...settings.workEnd.split(':'), 0, 0);
  if (end <= new Date()) end.setDate(end.getDate() + 1);
  return end;
}

function holdVideo(video) {
  video.pause();
  interrupted = video;
}

function openGate() {
  gate.showModal();
  gate.focus(); // Otherwise the button has focus and a stray Enter skips the reminder.
}

function buildGate() {
  const title = document.createElement('h1');
  const proceed = document.createElement('button');
  gate.id = 'nfyt-gate';
  gate.tabIndex = -1;
  title.id = 'nfyt-gate-title';
  title.textContent = 'You should be working';
  gate.setAttribute('aria-labelledby', title.id);
  proceed.type = 'button';
  proceed.textContent = 'Proceed anyway';
  proceed.addEventListener('click', () => {
    // Kept per tab, and only until these work hours end.
    sessionStorage.setItem(PASS, nextWorkEnd().getTime());
    checkWorkHours();
    if (interrupted?.isConnected) interrupted.play().catch(() => {});
    interrupted = undefined;
  });
  // Escape can close any dialog, so put it back while the reminder still applies.
  gate.addEventListener('close', () => {
    if (gated && !gate.open) openGate();
  });
  // Keep YouTube's keyboard shortcuts from reacting behind the reminder.
  gate.addEventListener('keydown', (event) => event.stopPropagation());
  gate.append(title, gateText, proceed);
}

function checkWorkHours() {
  gated = settings.blockWorkHours && isWorkTime()
    && !(Date.now() < Number(sessionStorage.getItem(PASS)));
  root.toggleAttribute('data-nfyt-gated', gated);
  if (!gated) {
    if (gate.open) gate.close();
    return;
  }
  const end = nextWorkEnd().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const text = `Your work hours run until ${end}. Close this tab and get back to it.`;
  if (gateText.textContent !== text) gateText.textContent = text;
  if (gate.open) return;
  if (!gate.isConnected) root.append(gate);
  openGate();
  for (const video of document.querySelectorAll('video')) {
    if (!video.paused) holdVideo(video);
  }
}

async function refresh() {
  settings = await loadSettings();
  channels = new Set(settings.channels.map(normalize));
  words = settings.words.map(normalize).filter(Boolean);
  apply();
  checkWorkHours();
  leaveHiddenPages();
  scheduleScan();
}

buildGate();
apply(); // Use the defaults until storage answers, so nothing flashes on screen.
refresh();
chrome.storage.onChanged.addListener(refresh);
document.addEventListener('yt-navigate-finish', leaveHiddenPages);
document.addEventListener('play', (event) => {
  if (gated) holdVideo(event.target);
}, true);
// Catch work hours starting or ending while the tab is open, or while the computer slept.
setInterval(checkWorkHours, 15_000);
document.addEventListener('visibilitychange', checkWorkHours);
new MutationObserver(scheduleScan).observe(root, {
  subtree: true,
  childList: true,
  characterData: true,
  attributes: true,
  attributeFilter: ['href'],
});
