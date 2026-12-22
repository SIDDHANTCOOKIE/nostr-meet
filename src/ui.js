// DOM helpers, icons, video tiles and overlays. User text only goes through textContent.
export const $ = id => document.getElementById(id);

const PATHS = {
  more: '<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3"/>',
  micoff: '<path d="M4 4l16 16M9 9v2a3 3 0 0 0 5 2M15 10V6a3 3 0 0 0-6-.5M5 11a7 7 0 0 0 11 5.7M19 11a7 7 0 0 1-.5 2.5M12 18v3"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
  cam: '<rect x="3" y="6" width="12" height="12" rx="2"/><path d="M15 10l6-3v10l-6-3"/>',
  screen: '<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8M12 14V8m-3 3l3-3 3 3"/>',
  hand: '<path d="M7 13V6a1.5 1.5 0 0 1 3 0v5V4.5a1.5 1.5 0 0 1 3 0V11V6a1.5 1.5 0 0 1 3 0v6-3a1.5 1.5 0 0 1 3 0v5a7 7 0 0 1-7 7c-3 0-4-1-6-4l-2-3c-1-2 1-3 2-2z"/>',
  smile: '<circle cx="12" cy="12" r="9"/><path d="M8 14s1.5 2 4 2 4-2 4-2M9 9h.01M15 9h.01"/>',
  cc: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M11 10a2.500 2.500 0 1 0 0 4M17 10a2.500 2.500 0 1 0 0 4"/>',
  record: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3.500" fill="currentColor"/>',
  settings: '<path d="M4 7h10m4 0h2M4 17h2m4 0h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
  leave: '<path d="M3 15c5-6 13-6 18 0l-2.500 2.500-3.500-2v-2.500c-2-.7-4-.7-6 0v2.500l-3.500 2z"/>',
  link: '<path d="M10 14a4 4 0 0 0 6 .5l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6-.5l-3 3a4 4 0 0 0 6 6l1-1"/>',
  people: '<circle cx="9" cy="8" r="3"/><path d="M3 20a6 6 0 0 1 12 0M16 5.500a3 3 0 0 1 0 5.500M18 14.500a6 6 0 0 1 3 5.500"/>',
  chat: '<path d="M4 5h16v11H9l-5 4z"/>',
  send: '<path d="M4 12l16-8-5 16-3-6z"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
};

const icon = name => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${PATHS[name]}</svg>`;

export function mountIcons() {
  for (const el of document.querySelectorAll('[data-icon]'))
    el.insertAdjacentHTML('afterbegin', icon(el.dataset.icon));
}

export function toast(text) {
  const el = document.createElement('div');
  el.textContent = text;
  $('toasts').append(el);
  setTimeout(() => el.remove(), 3500);
}

export function float(text) {
  const el = document.createElement('div');
  el.textContent = text;
  $('float').append(el);
  setTimeout(() => el.remove(), 3000);
}

let pinned = null;

export function layout() {
  const tiles = [...$('grid').children];
  if (!tiles.some(t => t.dataset.id === pinned)) pinned = null;
  $('grid').classList.toggle('pinned', !!pinned && tiles.length > 1);
  tiles.forEach(t => t.classList.toggle('pin', t.dataset.id === pinned));
  const portrait = innerHeight > innerWidth;
  const columns = portrait && tiles.length < 3 ? 1 : Math.ceil(Math.sqrt(tiles.length));
  $('grid').style.gridTemplateColumns = `repeat(${columns}, 1fr)`;
}
addEventListener('resize', layout);

export function renderTile(id, state, { self = false, stream } = {}) {
  let tile = $('t' + id);
  if (!tile) {
    tile = document.createElement('div');
    tile.id = 't' + id;
    tile.dataset.id = id;
    tile.className = 'tile' + (self ? ' me' : '');
    tile.title = 'Click to pin, double-click for picture-in-picture';
    const video = document.createElement('video');
    video.autoplay = video.playsInline = true;
    video.muted = self;
    if (stream) video.srcObject = stream;
    const avatar = document.createElement('div');
    avatar.className = 'av';
    const label = document.createElement('div');
    label.className = 'label';
    tile.append(video, avatar, label);
    tile.onclick = () => { pinned = pinned === id ? null : id; layout(); };
    tile.ondblclick = () => video.requestPictureInPicture?.().catch(() => {});
    $('grid').append(tile);
    layout();
  }
  tile.classList.toggle('nocam', !state.cam && !state.screen);
  tile.classList.toggle('screen', !!state.screen);
  tile.classList.toggle('hand', !!state.hand);
  tile.querySelector('.av').textContent = [...(state.name || '?')][0].toUpperCase();
  const name = document.createElement('span');
  name.textContent = state.name + (self ? ' (You)' : '');
  const label = tile.querySelector('.label');
  label.replaceChildren(name);
  if (!state.mic) label.insertAdjacentHTML('afterbegin', icon('micoff'));
  if (state.hand) label.insertAdjacentHTML('afterbegin', icon('hand').replace('<svg', '<svg class="raised"'));
}

export function setTileStream(id, stream) {
  const video = $('t' + id)?.querySelector('video');
  if (!video) return;
  video.srcObject = stream;
  video.play().catch(() => {});
}

export function removeTile(id) {
  $('t' + id)?.remove();
  layout();
}
