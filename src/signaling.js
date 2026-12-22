// Encrypted room messaging over Nostr relays.
import { generateSecretKey, getPublicKey, finalizeEvent } from 'https://esm.sh/nostr-tools@2.10.4/pure';
import { SimplePool } from 'https://esm.sh/nostr-tools@2.10.4/pool';
import { RELAYS, EVENT_KIND } from './config.js';

// The room secret lives in the URL fragment, which is never sent to a server.
// replaceState adds the secret without firing hashchange, which would reload the page.
if (location.hash.length < 10) history.replaceState(null, '', '#' + crypto.randomUUID().replaceAll('-', ''));
const secret = location.hash.slice(1);
window.addEventListener('hashchange', () => location.reload());

const enc = new TextEncoder(), dec = new TextDecoder();
const sha = text => crypto.subtle.digest('SHA-256', enc.encode(text));
export const roomId = [...new Uint8Array(await sha('room:' + secret))].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 32);
const aes = await crypto.subtle.importKey('raw', await sha('key:' + secret), 'AES-GCM', false, ['encrypt', 'decrypt']);

const sk = generateSecretKey();
export const me = getPublicKey(sk);
const pool = new SimplePool();

// Builds a signed, encrypted event without sending it.
export async function seal(message) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, aes, enc.encode(JSON.stringify(message))));
  let bin = '';
  for (const b of [...iv, ...data]) bin += String.fromCharCode(b);
  return finalizeEvent({ kind: EVENT_KIND, created_at: Math.floor(Date.now() / 1000), tags: [['t', roomId]], content: btoa(bin) }, sk);
}

export const publish = event => pool.publish(RELAYS, event).forEach(p => p.catch(() => {}));
export const send = async message => publish(await seal(message));

// A closing page gets no time for the pool's promises, so write to open sockets directly.
const open = new Set();
export function publishNow(event) {
  const frame = JSON.stringify(['EVENT', event]);
  for (const relay of open) if (relay.ws?.readyState === WebSocket.OPEN) relay.ws.send(frame);
}
export const trackRelays = () => RELAYS.forEach(url => pool.ensureRelay(url).then(r => open.add(r)).catch(() => {}));

export function subscribe(onMessage) {
  pool.subscribeMany(RELAYS, [{ kinds: [EVENT_KIND], '#t': [roomId] }], {
    async onevent(event) {
      if (event.pubkey === me) return;
      let message;
      try {
        const raw = Uint8Array.from(atob(event.content), c => c.charCodeAt(0));
        const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: raw.slice(0, 12) }, aes, raw.slice(12));
        message = JSON.parse(dec.decode(plain));
      } catch { return; }
      if (!message.to || message.to === me) onMessage(event.pubkey, message);
    },
  });
}
