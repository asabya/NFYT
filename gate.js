// Work hours: a full-page reminder covers the site until they end or you
// proceed anyway. Each site's script turns it on with setWorkHours().
const PASS = 'nfyt-pass-until';
const root = document.documentElement;
const gate = document.createElement('dialog');
const gateText = document.createElement('p');
let workHours = { on: false };
let gated = false;
let interrupted; // The video the reminder stopped, to resume on "Proceed anyway".

function isWorkTime() {
  const { workStart, workEnd } = workHours;
  const now = new Date().toTimeString().slice(0, 5);
  return workStart < workEnd
    ? now >= workStart && now < workEnd
    : now >= workStart || now < workEnd; // Runs past midnight, or all day if equal.
}

function nextWorkEnd() {
  const end = new Date();
  end.setHours(...workHours.workEnd.split(':'), 0, 0);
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
  // Keep the site's keyboard shortcuts from reacting behind the reminder.
  gate.addEventListener('keydown', (event) => event.stopPropagation());
  gate.append(title, gateText, proceed);
}

function checkWorkHours() {
  gated = workHours.on && isWorkTime()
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

function setWorkHours(on, { workStart, workEnd }) {
  workHours = { on, workStart, workEnd };
  checkWorkHours();
}

buildGate();
document.addEventListener('play', (event) => {
  if (gated) holdVideo(event.target);
}, true);
// Catch work hours starting or ending while the tab is open, or while the computer slept.
setInterval(checkWorkHours, 15_000);
document.addEventListener('visibilitychange', checkWorkHours);
