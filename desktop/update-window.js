'use strict';

const eyebrow = document.getElementById('updateEyebrow');
const title = document.getElementById('updateTitle');
const copy = document.getElementById('updateCopy');
const notes = document.getElementById('updateNotes');
const notesText = document.getElementById('updateNotesText');
const progress = document.getElementById('updateProgress');
const progressTrack = document.querySelector('.update__progress-track');
const progressBar = document.getElementById('updateProgressBar');
const progressText = document.getElementById('updateProgressText');
const error = document.getElementById('updateError');
const action = document.getElementById('updateAction');
const later = document.getElementById('updateLater');
let actionHandler = () => window.filmxUpdate.download();

function render(state) {
  if (!state || typeof state !== 'object') return;

  const version = typeof state.version === 'string' ? state.version : '';
  title.textContent = version ? `FilmX ${version}` : 'FilmX update';
  error.hidden = true;
  notes.hidden = true;
  progress.hidden = true;
  action.disabled = false;
  actionHandler = () => window.filmxUpdate.download();
  later.disabled = false;

  if (state.status === 'downloading') {
    eyebrow.textContent = 'DOWNLOADING UPDATE';
    copy.textContent = 'FilmX is securely downloading the update to its private updater cache.';
    progress.hidden = false;
    const percent = Number.isFinite(state.percent) ? Math.max(0, Math.min(100, state.percent)) : 0;
    progressBar.style.width = `${percent}%`;
    progressTrack.setAttribute('aria-valuenow', String(percent));
    progressText.textContent = Number.isFinite(state.percent)
      ? `Downloading… ${percent}%`
      : 'Downloading update…';
    action.textContent = 'Downloading…';
    action.disabled = true;
    later.textContent = 'Hide';
    return;
  }

  if (state.status === 'downloaded') {
    eyebrow.textContent = 'READY TO RESTART';
    copy.textContent = 'The update is downloaded and ready to install.';
    progress.hidden = false;
    progressBar.style.width = '100%';
    progressTrack.setAttribute('aria-valuenow', '100');
    progressText.textContent = 'Download complete';
    action.textContent = 'Restart & install';
    actionHandler = () => window.filmxUpdate.install();
    later.textContent = 'Later';
    return;
  }

  action.textContent = state.status === 'error' ? 'Retry download' : 'Download update';
  later.textContent = 'Later';

  if (state.status === 'error') {
    eyebrow.textContent = 'UPDATE NOT DOWNLOADED';
    copy.textContent = 'FilmX could not download this update.';
    error.textContent = state.message || 'Please check your connection and try again.';
    error.hidden = false;
    return;
  }

  eyebrow.textContent = 'UPDATE AVAILABLE';
  copy.textContent = 'A new version is ready. Download now or keep using FilmX and install it later.';
  if (typeof state.releaseNotes === 'string' && state.releaseNotes.trim()) {
    notesText.textContent = state.releaseNotes.trim().slice(0, 2000);
    notes.hidden = false;
  }
}

window.filmxUpdate.onState(render);
action.addEventListener('click', () => actionHandler());
later.addEventListener('click', () => window.filmxUpdate.later());
document.querySelector('.update__close').addEventListener('click', () => window.filmxUpdate.later());
