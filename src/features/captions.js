// Each participant with CC on transcribes their own microphone (Web Speech API).
import { $, toast } from '../ui.js';
import { romanize } from './romanize.js';

let recognition = null, hideTimer;

export function showCaption(name, text) {
  if (!recognition) return;
  $('captions').textContent = `${name}: ${text}`;
  $('captions').hidden = false;
  clearTimeout(hideTimer);
  hideTimer = setTimeout(() => $('captions').hidden = true, 5000);
}

function stop() {
  const current = recognition;
  recognition = null;
  current?.stop();
  $('captions').hidden = true;
  $('cc').classList.remove('on');
}

const language = () => $('cclang').value;

// Restarting picks up the new language through onend.
export function setCaptionLanguage() {
  if (!recognition) return;
  recognition.lang = language() === 'hinglish' ? 'hi-IN' : language();
  recognition.abort();
}

export function toggleCaptions(onSpeech) {
  if (recognition) return stop();
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Recognition) return toast('Captions need Chrome or Edge');
  recognition = new Recognition();
  recognition.continuous = true;
  recognition.lang = language() === 'hinglish' ? 'hi-IN' : language();
  recognition.interimResults = true;
  recognition.onresult = e => {
    const result = e.results[e.results.length - 1];
    let text = result[0].transcript.trim();
    if (language() === 'hinglish') text = romanize(text);
    if (text) onSpeech(text, result.isFinal);
  };
  recognition.onend = () => recognition?.start();
  recognition.onerror = e => { if (e.error === 'not-allowed') stop(); };
  recognition.start();
  $('cc').classList.add('on');
  toast('Captions on');
}
