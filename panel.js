// Drives both popup.html and options.html.
const FILTERS = [
  ['hideShorts', 'Shorts'],
  ['hideMixes', 'Mixes'],
  ['hidePlayables', 'Playables'],
  ['hideSuggested', 'suggested videos'],
];
const HOURS = ['workStart', 'workEnd'];

let settings;
const errorBox = document.getElementById('error');

async function save(changes) {
  try {
    await chrome.storage.sync.set(changes);
    settings = { ...settings, ...changes };
    errorBox.textContent = '';
    return true;
  } catch (err) {
    errorBox.textContent = /quota/i.test(err.message)
      ? 'That list is too long to sync. Remove some entries and try again.'
      : `Couldn't save: ${err.message}`;
    return false;
  } finally {
    render();
  }
}

// The filters share the bars evenly, so each one switched on quiets its part of the noise.
function drawNoise() {
  const noise = document.getElementById('noise');
  const count = noise.dataset.bars;
  for (let i = 0; i < count; i++) {
    const bar = document.createElement('i');
    const level = Math.abs(Math.sin(i * 1.7) * 0.6 + Math.sin(i * 0.43 + 1) * 0.4);
    bar.style.setProperty('--level', (0.18 + level * 0.82).toFixed(3));
    bar.dataset.filter = FILTERS[i % FILTERS.length][0];
    noise.append(bar);
  }
}

function render() {
  for (const [key] of FILTERS) {
    document.getElementById(key).checked = settings[key];
  }
  document.getElementById('blockWorkHours').checked = settings.blockWorkHours;
  document.getElementById('hours').hidden = !settings.blockWorkHours;
  for (const key of HOURS) {
    const input = document.getElementById(key);
    // Leave a time alone while it is being typed.
    if (input !== document.activeElement) input.value = settings[key];
  }
  for (const bar of document.querySelectorAll('#noise i')) {
    bar.classList.toggle('quiet', settings[bar.dataset.filter]);
  }

  const hidden = FILTERS.filter(([key]) => settings[key]).map(([, name]) => name);
  const names = new Intl.ListFormat('en').format(hidden);
  document.getElementById('summary').textContent = hidden.length
    ? `Hiding ${names}`
    : 'Nothing is hidden';

  const count = document.getElementById('blocked-count');
  if (count) {
    const n = settings.channels.length + settings.words.length;
    count.textContent = n ? `Edit block list (${n})` : 'Edit block list';
  }

  for (const list of document.querySelectorAll('ul[data-list]')) {
    const key = list.dataset.list;
    list.replaceChildren(...settings[key].map((entry) => {
      const li = document.createElement('li');
      const name = document.createElement('span');
      const remove = document.createElement('button');
      name.textContent = entry;
      remove.type = 'button';
      remove.textContent = '×';
      remove.setAttribute('aria-label', `Unblock ${entry}`);
      remove.addEventListener('click', () => {
        save({ [key]: settings[key].filter((e) => e !== entry) });
        document.querySelector(`form[data-list="${key}"] input`).focus();
      });
      li.append(name, remove);
      return li;
    }));
  }
}

async function addEntries(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const key = form.dataset.list;
  const input = form.querySelector('input');
  const seen = new Set(settings[key].map((e) => e.toLowerCase()));
  const added = splitEntries(input.value).filter((entry) => {
    const id = entry.toLowerCase();
    return !seen.has(id) && seen.add(id);
  });
  if (added.length && !(await save({ [key]: [...settings[key], ...added] }))) return;
  input.value = '';
}

(async () => {
  settings = await loadSettings();
  drawNoise();
  render();

  for (const [key] of FILTERS) {
    document.getElementById(key).addEventListener('change', (e) => save({ [key]: e.target.checked }));
  }
  document.getElementById('blockWorkHours').addEventListener('change', (e) => save({ blockWorkHours: e.target.checked }));
  for (const key of HOURS) {
    const input = document.getElementById(key);
    input.addEventListener('change', () => input.value && save({ [key]: input.value }));
    input.addEventListener('blur', render); // Restores a time that was cleared.
  }
  for (const form of document.querySelectorAll('form[data-list]')) {
    form.addEventListener('submit', addEntries);
  }
  document.getElementById('blocked-count')?.addEventListener('click', () => chrome.runtime.openOptionsPage());

  chrome.storage.onChanged.addListener(async () => {
    settings = await loadSettings();
    render();
  });
  // Let the first paint settle so the bars only animate when a switch is flipped.
  requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.add('ready')));
})();
