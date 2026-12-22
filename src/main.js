// App wiring: lobby, room, controls and incoming messages.
import { HELLO_INTERVAL, QUIET_TIMEOUT, PEER_TIMEOUT } from './config.js';
import { me, roomId, send, seal, publishNow, trackRelays, subscribe } from './signaling.js';
import { media, audioTrack, cameraTrack, videoTrack, openDevices, replaceDevice, stopAll } from './media.js';
import { peers, maybeOffer, answer, accept, replaceTrack } from './peers.js';
import { $, mountIcons, toast, float, layout, renderTile, setTileStream, removeTile } from './ui.js';
import { toggleCaptions, showCaption, setCaptionLanguage } from './features/captions.js';
import { startRecording, stopRecording, isRecording } from './features/recorder.js';

const state = { name: '', mic: true, cam: true, hand: false, screen: false };
const chatLog = [];
const gone = new Set();

// Identifies this tab across refreshes, so the old entry is replaced at once.
// Removed while open, so a duplicated tab doesn't inherit it.
const client = sessionStorage.client || crypto.randomUUID();
sessionStorage.removeItem('client');

// The goodbye is signed ahead of time: a closing page can't wait for encryption.
let goodbye = null;
const prepareGoodbye = async () => { trackRelays(); goodbye = await seal({ type: 'bye' }); };
let joined = false, panel = null, captionSent = 0;

const selfStream = () => new MediaStream(videoTrack() ? [videoTrack()] : []);
const onTrack = peer => setTileStream(peer.id, peer.stream);
const hello = () => joined && send({ type: 'hello', state, client });

// ---------- rendering ----------
function paint() {
  for (const [id, on] of [['mic', state.mic], ['lmic', state.mic], ['cam', state.cam], ['lcam', state.cam]]) $(id).classList.toggle('off', !on);
  $('previewbox').classList.toggle('nocam', !state.cam);
  $('hand').classList.toggle('on', state.hand);
  $('share').classList.toggle('on', state.screen);
  if (!joined) return;
  renderTile(me, state, { self: true });
  renderPanel();
}

function renderPanel() {
  $('count').textContent = peers.size + 1;
  if (!panel) return;
  $('sidetitle').textContent = panel === 'chat' ? 'In-call messages' : 'People';
  $('chatform').hidden = panel !== 'chat';
  const rows = panel === 'chat'
    ? chatLog.map(c => [c.name, c.text])
    : [state, ...[...peers.values()].map(p => p.state)].map(s => [`${s.hand ? '✋ ' : ''}${s.name}`, `${s.mic ? 'Mic on' : 'Muted'} · ${s.cam ? 'Camera on' : 'Camera off'}`]);
  const nodes = rows.map(([title, body]) => {
    const row = document.createElement('div'), head = document.createElement('b'), text = document.createElement('div');
    row.className = 'row';
    head.textContent = title;
    text.textContent = body;
    if (panel === 'people') { const muted = document.createElement('span'); muted.textContent = body; text.replaceChildren(muted); }
    row.append(head, text);
    return row;
  });
  if (!nodes.length) nodes.push(Object.assign(document.createElement('p'), { className: 'empty', textContent: 'No messages yet.' }));
  $('list').replaceChildren(...nodes);
}

function openPanel(name) {
  panel = panel === name ? null : name;
  $('side').hidden = !panel;
  if (panel === 'chat') $('chat').classList.remove('unread');
  renderPanel();
  layout();
}

function addChat(name, text) {
  chatLog.push({ name, text });
  renderPanel();
  $('list').scrollTop = $('list').scrollHeight;
  if (panel !== 'chat') { $('chat').classList.add('unread'); toast(`${name}: ${text.slice(0, 60)}`); }
}

// ---------- incoming messages ----------
function drop(id) {
  const peer = peers.get(id);
  if (!peer) return;
  peer.pc?.close();
  peers.delete(id);
  removeTile(id);
  renderPanel();
  if (peer.announced) toast(`${peer.state.name} left`);
}

function receive(id, message) {
  if (!joined) return;
  if (gone.has(id)) return;
  if (message.type === 'bye') { gone.add(id); return drop(id); }
  let peer = peers.get(id);
  if (!peer) {
    peer = { id, stream: new MediaStream(), state: { name: 'Guest' }, seen: Date.now() };
    peers.set(id, peer);
    renderTile(id, peer.state, { stream: peer.stream });
    renderPanel();
    hello();
  }
  peer.seen = Date.now();
  const { name } = peer.state;
  switch (message.type) {
    case 'hello':
      peer.state = message.state;
      peer.client = message.client;
      for (const other of [...peers.values()])
        if (other !== peer && peer.client && other.client === peer.client) { gone.add(other.id); peer.announced = true; drop(other.id); }
      if (!peer.announced) { peer.announced = true; toast(`${peer.state.name} joined`); }
      renderTile(id, peer.state);
      renderPanel();
      maybeOffer(peer, onTrack);
      break;
    case 'offer': answer(peer, message.sdp, onTrack); break;
    case 'answer': accept(peer, message.sdp); break;
    case 'chat': addChat(name, message.text); break;
    case 'react': float(`${message.emoji} ${name}`); break;
    case 'caption': showCaption(name, message.text); break;
  }
}

// ---------- controls ----------
function toggle(kind) {
  const track = kind === 'mic' ? audioTrack() : cameraTrack();
  if (!track) return toast(`No ${kind === 'mic' ? 'microphone' : 'camera'} available. Check browser permissions.`);
  state[kind] = !state[kind];
  track.enabled = state[kind];
  paint();
  hello();
}

function updateVideo() {
  setTileStream(me, selfStream());
  replaceTrack('video', videoTrack());
  paint();
  hello();
}

function stopShare() {
  media.screen?.stop();
  media.screen = null;
  state.screen = false;
  updateVideo();
}

async function toggleShare() {
  if (media.screen) return stopShare();
  if (!navigator.mediaDevices.getDisplayMedia) return toast('Screen sharing is not supported on this device');
  try {
    media.screen = (await navigator.mediaDevices.getDisplayMedia({ video: true })).getVideoTracks()[0];
    media.screen.onended = stopShare;
    state.screen = true;
    updateVideo();
  } catch {}
}

async function copyLink() {
  try { await navigator.clipboard.writeText(location.href); toast('Invite link copied'); }
  catch { prompt('Copy this link', location.href); }
}

function announce(text) {
  send({ type: 'chat', text });
  addChat(state.name, text);
}

function showRecording(active) {
  const label = active ? 'Stop recording' : 'Start recording';
  $('rec').classList.toggle('off', active);
  $('rec').title = label;
  $('rec').setAttribute('aria-label', label);
}

function toggleRecording() {
  if (isRecording()) return stopRecording();
  startRecording(
    () => [media.local, ...[...peers.values()].map(p => p.stream)],
    () => { showRecording(false); announce('Stopped recording'); },
  );
  showRecording(true);
  announce('Started recording this meeting');
}

function togglePopover(id) {
  const open = $(id).hidden;
  $('reactions').hidden = $('more').hidden = true;
  $(id).hidden = !open;
  return open;
}

async function openSettings() {
  if (!togglePopover('more')) return;
  const devices = await navigator.mediaDevices.enumerateDevices();
  for (const [select, kind, current] of [['selmic', 'audioinput', audioTrack()], ['selcam', 'videoinput', cameraTrack()]]) {
    $(select).replaceChildren(...devices.filter(d => d.kind === kind).map((d, i) => new Option(d.label || `Device ${i + 1}`, d.deviceId)));
    if (current) $(select).value = current.getSettings().deviceId;
  }
}

async function switchDevice(kind, deviceId) {
  const track = await replaceDevice(kind, deviceId);
  track.enabled = state[kind === 'audio' ? 'mic' : 'cam'];
  if (kind === 'audio') replaceTrack('audio', track);
  else if (!media.screen) updateVideo();
}

function join() {
  if (joined) return;
  state.name = $('name').value.trim() || 'Guest ' + me.slice(0, 4);
  localStorage.name = $('name').value.trim();
  joined = true;
  $('lobby').hidden = true;
  $('room').hidden = false;
  renderTile(me, state, { self: true, stream: selfStream() });
  paint();
  subscribe(receive);
  prepareGoodbye();
  setTimeout(hello, 800);
  setInterval(() => {
    hello();
    prepareGoodbye(); // relays reject stale ephemeral events
    for (const p of [...peers.values()]) {
      const quiet = Date.now() - p.seen;
      if (quiet > PEER_TIMEOUT || (quiet > QUIET_TIMEOUT && p.pc?.connectionState !== 'connected')) drop(p.id);
    }
  }, HELLO_INTERVAL);
}

function leave() {
  stopRecording();
  send({ type: 'bye' });
  joined = false;
  for (const p of peers.values()) p.pc?.close();
  stopAll();
  setTimeout(() => {
    const screen = document.createElement('div');
    screen.className = 'left';
    screen.innerHTML = '<h1>You left the meeting</h1><button class="primary">Rejoin</button>';
    screen.querySelector('button').onclick = () => location.reload();
    document.body.replaceChildren(screen);
  }, 500);
}

mountIcons();
$('code').textContent = roomId.slice(0, 4) + '-' + roomId.slice(4, 8);
const tick = () => $('clock').textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
tick();
setInterval(tick, 10000);

$('lmic').onclick = $('mic').onclick = () => toggle('mic');
$('lcam').onclick = $('cam').onclick = () => toggle('cam');
$('share').onclick = toggleShare;
$('hand').onclick = () => { state.hand = !state.hand; paint(); hello(); };
$('reactbtn').onclick = () => togglePopover('reactions');
document.querySelectorAll('[data-react]').forEach(button => button.onclick = () => {
  send({ type: 'react', emoji: button.dataset.react });
  float(`${button.dataset.react} ${state.name}`);
  $('reactions').hidden = true;
});
$('cc').onclick = () => toggleCaptions((text, final) => {
  if (!state.mic) return;
  const now = Date.now();
  // Partial results update your own screen at once; relays get at most one a second.
  if (final || now - captionSent > 1000) { captionSent = now; send({ type: 'caption', text }); }
  showCaption(state.name, text);
});
$('rec').onclick = toggleRecording;
$('morebtn').onclick = openSettings;
$('cclang').value = localStorage.cclang || 'hinglish';
$('cclang').onchange = e => { localStorage.cclang = e.target.value; setCaptionLanguage(); };
$('selmic').onchange = e => switchDevice('audio', e.target.value);
$('selcam').onchange = e => switchDevice('video', e.target.value);
$('chat').onclick = () => openPanel('chat');
$('people').onclick = () => openPanel('people');
$('closeside').onclick = () => openPanel(panel);
$('chatform').onsubmit = e => {
  e.preventDefault();
  const text = $('msg').value.trim();
  if (!text) return;
  announce(text);
  $('msg').value = '';
};
$('invite').onclick = $('lcopy').onclick = copyLink;
$('leave').onclick = leave;
$('join').onclick = join;
$('name').value ||= localStorage.name || '';
// Braces matter: returning false from an on* handler cancels the keystroke.
$('name').onkeydown = e => { if (e.key === 'Enter') join(); };
addEventListener('keydown', e => {
  if (e.key === 'Escape') $('reactions').hidden = $('more').hidden = true;
  if (!joined || !(e.ctrlKey || e.metaKey) || !['d', 'e'].includes(e.key)) return;
  e.preventDefault();
  toggle(e.key === 'd' ? 'mic' : 'cam');
});
addEventListener('pagehide', () => {
  sessionStorage.client = client;
  if (joined && goodbye) publishNow(goodbye);
});
// A page restored from the back/forward cache has already said goodbye.
addEventListener('pageshow', e => e.persisted && location.reload());

await openDevices();
state.mic = !!audioTrack();
state.cam = !!cameraTrack();
$('preview').srcObject = media.local;
if (joined) { replaceTrack('audio', audioTrack()); updateVideo(); }
paint();
