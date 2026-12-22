// Records all tiles plus mixed audio on this device and downloads the file.
import { $ } from '../ui.js';

let recorder = null;

export const stopRecording = () => recorder?.stop();
export const isRecording = () => !!recorder;

export function startRecording(getStreams, onStop) {
  const canvas = Object.assign(document.createElement('canvas'), { width: 1280, height: 720 });
  const g = canvas.getContext('2d');
  const audio = new AudioContext(), mix = audio.createMediaStreamDestination(), connected = new Set();

  const draw = () => {
    for (const stream of getStreams())
      for (const track of stream.getAudioTracks())
        if (!connected.has(track)) { connected.add(track); audio.createMediaStreamSource(new MediaStream([track])).connect(mix); }
    const tiles = [...$('grid').children];
    const cols = Math.ceil(Math.sqrt(tiles.length)), rows = Math.ceil(tiles.length / cols);
    const w = canvas.width / cols, h = canvas.height / rows;
    g.fillStyle = '#0b0d12';
    g.fillRect(0, 0, canvas.width, canvas.height);
    g.font = '20px system-ui, sans-serif';
    tiles.forEach((tile, i) => {
      const x = (i % cols) * w, y = Math.floor(i / cols) * h, video = tile.querySelector('video');
      if (video.videoWidth && !tile.classList.contains('nocam')) {
        const k = Math.min(w / video.videoWidth, h / video.videoHeight);
        const dw = video.videoWidth * k, dh = video.videoHeight * k;
        g.drawImage(video, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
      }
      g.fillStyle = '#fff';
      g.fillText(tile.querySelector('.label').textContent, x + 12, y + h - 12);
    });
  };
  const timer = setInterval(draw, 50);
  draw();

  const chunks = [];
  recorder = new MediaRecorder(new MediaStream([...canvas.captureStream(20).getTracks(), ...mix.stream.getTracks()]));
  recorder.ondataavailable = e => chunks.push(e.data);
  recorder.onstop = () => {
    clearInterval(timer);
    audio.close();
    const type = recorder.mimeType;
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob(chunks, { type }));
    link.download = `meeting.${type.includes('mp4') ? 'mp4' : 'webm'}`;
    link.click();
    recorder = null;
    onStop();
  };
  recorder.start(1000);
}
