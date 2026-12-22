// Local camera, microphone and screen capture.
export const media = { local: new MediaStream(), screen: null };

export const audioTrack = () => media.local.getAudioTracks()[0] || null;
export const cameraTrack = () => media.local.getVideoTracks()[0] || null;
export const videoTrack = () => media.screen || cameraTrack();

export async function openDevices() {
  for (const constraints of [{ audio: true, video: true }, { audio: true }, { video: true }]) {
    try { media.local = await navigator.mediaDevices.getUserMedia(constraints); return; } catch {}
  }
}

export async function replaceDevice(kind, deviceId) {
  const stream = await navigator.mediaDevices.getUserMedia({ [kind]: { deviceId: { exact: deviceId } } });
  const track = stream.getTracks()[0];
  const old = media.local.getTracks().find(t => t.kind === kind);
  if (old) { old.stop(); media.local.removeTrack(old); }
  media.local.addTrack(track);
  return track;
}

export function stopAll() {
  media.local.getTracks().forEach(t => t.stop());
  media.screen?.stop();
}
