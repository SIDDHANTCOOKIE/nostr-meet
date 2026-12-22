export const RELAYS = ['wss://relay.damus.io', 'wss://nos.lol', 'wss://relay.primal.net'];

// Add TURN servers here so peers behind strict NATs can connect.
export const ICE = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }] };

export const EVENT_KIND = 25050; // ephemeral range: relays forward but don't store
export const HELLO_INTERVAL = 4000;
export const OFFER_RETRY = 8000;
export const QUIET_TIMEOUT = 12000; // silent and not connected
export const PEER_TIMEOUT = 30000; // silent, even if the connection still looks alive
