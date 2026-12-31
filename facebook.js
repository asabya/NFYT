// Facebook's class names are random and change often, so everything here relies on
// roles, link addresses and labels instead.
const POSTS = ['[aria-posinset]', '[data-pagelet^="FeedUnit_"]', '[role="article"]:not([aria-label])']
  .map((post) => `[role="main"] ${post}`)
  .join(',');
const COMMENT = '[role="article"][aria-label]';
const MESSAGE = '[data-ad-preview="message"], [data-ad-comet-preview="message"], [data-ad-rendering-role="story_message"]';
const RAIL = '[role="complementary"]';
const TILE = '[style*="--x-maxInlineSize"]'; // One item in the Marketplace grid.
// Links in ads carry much longer tracking tokens than links in ordinary posts.
const AD_TOKEN_LENGTH = 290;
const AD_LABELS = new Set([
  'sponsored', 'مُموَّل', 'спонсорирано', 'sponzorováno', 'gesponsert', 'anzeige', 'χορηγούμενη',
  'publicidad', 'sponsoroitu', 'sponsorisé', 'ממומן', 'bersponsor', 'sponsorizzato', '広告',
  'apmaksāta reklāma', 'gesponsord', 'sponsorowane', 'patrocinado', 'реклама', 'sponsorlu',
  'спонсорована', 'được tài trợ', '赞助内容', '贊助',
]);
const REEL_HEADINGS = new Set(['reels', 'reels and short videos']);
const HEADING = 'h1, h2, h3, h4, [role="heading"]';

let settings = DEFAULT_SETTINGS;
let scanTimer;

// Also drops the invisible characters Facebook mixes into its labels.
const normalize = (text) => (text ?? '')
  .replace(/[\u00ad\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, '')
  .replace(/\s+/g, ' ')
  .trim()
  .toLowerCase();

function apply() {
  root.toggleAttribute('data-nfyt-fb-reels', settings.hideFbReels);
  root.toggleAttribute('data-nfyt-fb-ads', settings.hideFbAds);
}

const textOf = (id) => document.getElementById(id)?.textContent ?? '';

// "Sponsored" is often drawn as an SVG or named by an element elsewhere on the page.
function isAdLabel(element) {
  const named = [element, ...element.querySelectorAll('[aria-label], [aria-labelledby]')];
  const labels = [element.textContent];
  for (const el of named) {
    labels.push(el.getAttribute('aria-label'));
    labels.push(el.getAttribute('aria-labelledby')?.split(/\s+/).map(textOf).join(' '));
  }
  for (const use of element.querySelectorAll('svg use')) {
    labels.push(textOf((use.getAttribute('href') ?? use.getAttribute('xlink:href') ?? '').slice(1)));
  }
  return labels.some((label) => AD_LABELS.has(normalize(label)));
}

const isAdInfo = (link) => link.pathname.startsWith('/ads/about');

const adTokenLength = (link) => new URLSearchParams(link.search).get('__cft__[0]')?.length ?? 0;

// Where an ordinary post links its date to the post, an ad has a link that leads nowhere.
const isBlankLink = (link) => link.getAttribute('href').startsWith('?') || link.pathname === '/';

function isAdPost(links) {
  return links.some((link) => isAdInfo(link)
    || isAdLabel(link)
    || (isBlankLink(link) && adTokenLength(link) >= AD_TOKEN_LENGTH));
}

const isReel = (link) => /^\/reel(\/|$)/.test(link.pathname);
const isReelHeading = (heading) => REEL_HEADINGS.has(normalize(heading.textContent));

// Grows from one element to the largest block around it that passes the test.
function growBlock(start, passes) {
  let block = start;
  while (block.parentElement && passes(block.parentElement)) block = block.parentElement;
  return block;
}

// The Reels shelf in the feed isn't always marked up as a post, so find it by its contents.
function scanReelShelves() {
  const shelves = new Set();
  const isShelf = (el) => !el.matches('[role="main"], [role="feed"]')
    && !el.querySelector(`[role="main"], [role="feed"], [role="textbox"], ${POSTS}`)
    && [...el.querySelectorAll('a[href]')].every(isReel);
  const starts = [
    ...[...document.querySelectorAll('[role="main"] a[href]')].filter(isReel),
    ...[...document.querySelectorAll(`[role="main"] :is(${HEADING})`)].filter(isReelHeading),
  ];
  for (const start of starts) {
    if (start.closest(`${POSTS}, ${COMMENT}, ${MESSAGE}`)) continue;
    if ([...shelves].some((shelf) => shelf.contains(start))) continue;
    shelves.add(growBlock(start, isShelf));
  }
  for (const old of document.querySelectorAll('[data-nfyt-shelf]')) {
    // Like posts, shelves are emptied when far off screen.
    if (!shelves.has(old) && old.querySelector('a[href]')) old.removeAttribute('data-nfyt-shelf');
  }
  for (const shelf of shelves) shelf.setAttribute('data-nfyt-shelf', '');
}

function scanPosts() {
  for (const post of document.querySelectorAll(POSTS)) {
    const links = [...post.querySelectorAll('a[href]')].filter((link) => {
      const comment = link.closest(COMMENT);
      return !link.closest(MESSAGE) && (!comment || comment.contains(post));
    });
    // Facebook empties posts that are far off screen. Leave those as they were.
    if (!links.length) continue;
    const kinds = [];
    if (isAdPost(links)) kinds.push('ad');
    if (links.some(isReel) || [...post.querySelectorAll(HEADING)].some(isReelHeading)) kinds.push('reel');
    if (kinds.length) post.setAttribute('data-nfyt-post', kinds.join(' '));
    else post.removeAttribute('data-nfyt-post');
  }
}

function isRailAd(link) {
  if (link.target === 'rhcad2') return true;
  const leavesFacebook = link.hostname === 'l.facebook.com' || !/(^|\.)facebook\.com$/.test(link.hostname);
  return leavesFacebook && link.hasAttribute('attributionsrc') && !!link.querySelector('img');
}

// The whole "Sponsored" block around an ad, stopping before anything else.
function railBlock(link, rail) {
  return growBlock(link, (el) => el !== rail
    && [...el.querySelectorAll('a[href]')].every((a) => isRailAd(a) || isAdInfo(a))
    && [...el.querySelectorAll(HEADING)].every(isAdLabel));
}

function scanAdSlots() {
  const slots = new Set();
  for (const link of document.querySelectorAll(`${RAIL} a[href]`)) {
    if (isRailAd(link)) slots.add(railBlock(link, link.closest(RAIL)));
  }
  if (location.pathname.startsWith('/marketplace')) {
    for (const link of document.querySelectorAll('[role="main"] a[href]')) {
      const isAd = isAdInfo(link)
        || link.getAttribute('attributionsrc')?.startsWith('/privacy_sandbox/comet/register/source/');
      const tile = isAd && link.closest(TILE);
      if (tile) slots.add(tile);
    }
  }
  for (const old of document.querySelectorAll('[data-nfyt-ad]')) {
    if (!slots.has(old)) old.removeAttribute('data-nfyt-ad');
  }
  for (const slot of slots) slot.setAttribute('data-nfyt-ad', '');
}

function scan() {
  scanTimer = undefined;
  scanPosts();
  scanReelShelves();
  scanAdSlots();
}

function scheduleScan() {
  scanTimer ??= setTimeout(scan, 100);
}

// Reels open the home page; a profile's Reels tab opens the profile.
function leaveReels() {
  if (!settings.hideFbReels) return;
  const { pathname, search } = location;
  const params = new URLSearchParams(search);
  const profile = pathname.match(/^(\/[^/]+)\/reels\/?$/);
  if (/^\/reels?(\/|$)/.test(pathname)) location.replace('/');
  else if (profile) location.replace(profile[1]);
  else if (pathname === '/profile.php' && params.get('sk')?.startsWith('reels')) {
    params.delete('sk');
    location.replace(`${pathname}?${params}`);
  }
}

async function refresh() {
  settings = await loadSettings();
  apply();
  setWorkHours(settings.blockFbWorkHours, settings);
  leaveReels();
}

apply(); // Use the defaults until storage answers, so nothing flashes on screen.
refresh();
scheduleScan();
chrome.storage.onChanged.addListener(refresh);
// Facebook changes pages without reloading.
navigation.addEventListener('currententrychange', leaveReels);
new MutationObserver(scheduleScan).observe(root, {
  subtree: true,
  childList: true,
  characterData: true,
  attributes: true,
  attributeFilter: ['href', 'aria-label', 'aria-labelledby', 'attributionsrc'],
});
