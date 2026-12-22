// WebRTC full mesh. Each pair exchanges one offer and one answer;
// mute, camera and screen share then only need replaceTrack.
import { ICE, OFFER_RETRY } from './config.js';
import { me, send } from './signaling.js';
import { audioTrack, videoTrack } from './media.js';

export const peers = new Map();

function newConnection(peer, onTrack) {
  peer.pc?.close();
  peer.stream = new MediaStream();
  const pc = peer.pc = new RTCPeerConnection(ICE);
  pc.ontrack = e => { peer.stream.addTrack(e.track); onTrack(peer); };
  pc.onconnectionstatechange = () => {
    if (pc.connectionState === 'failed') { pc.close(); if (peer.pc === pc) peer.pc = null; }
  };
  return pc;
}

// Candidates travel inside the SDP (no trickle) to keep relay traffic low.
const gathered = pc => new Promise(done => {
  if (pc.iceGatheringState === 'complete') return done();
  pc.addEventListener('icegatheringstatechange', () => pc.iceGatheringState === 'complete' && done());
  setTimeout(done, 2500);
});

// The peer with the smaller public key makes the offer.
export function maybeOffer(peer, onTrack) {
  const stale = peer.pc?.signalingState === 'have-local-offer' && Date.now() - peer.offeredAt > OFFER_RETRY;
  if (me < peer.id && (!peer.pc || stale)) offer(peer, onTrack);
}

async function offer(peer, onTrack) {
  const pc = newConnection(peer, onTrack);
  peer.offeredAt = Date.now();
  const audio = pc.addTransceiver('audio'), video = pc.addTransceiver('video');
  await audio.sender.replaceTrack(audioTrack());
  await video.sender.replaceTrack(videoTrack());
  await pc.setLocalDescription();
  await gathered(pc);
  if (peer.pc === pc) send({ type: 'offer', to: peer.id, sdp: pc.localDescription.sdp });
}

export async function answer(peer, sdp, onTrack) {
  const pc = newConnection(peer, onTrack);
  await pc.setRemoteDescription({ type: 'offer', sdp });
  for (const t of pc.getTransceivers()) {
    t.direction = 'sendrecv';
    await t.sender.replaceTrack(t.receiver.track.kind === 'audio' ? audioTrack() : videoTrack());
  }
  await pc.setLocalDescription();
  await gathered(pc);
  if (peer.pc === pc) send({ type: 'answer', to: peer.id, sdp: pc.localDescription.sdp });
}

export function accept(peer, sdp) {
  if (peer.pc?.signalingState === 'have-local-offer') peer.pc.setRemoteDescription({ type: 'answer', sdp }).catch(console.warn);
}

export function replaceTrack(kind, track) {
  for (const peer of peers.values())
    peer.pc?.getTransceivers().find(t => t.receiver.track.kind === kind)?.sender.replaceTrack(track);
}
