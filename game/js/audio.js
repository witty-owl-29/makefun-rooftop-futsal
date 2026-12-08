// Synthesised match audio: whistle, kick thump, crowd swell. WebAudio only,
// created lazily on the first user gesture so the page loads silent.
let ctx = null;

function ensureContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type, gainPeak, slideTo) {
  const ac = ensureContext();
  if (!ac) return;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ac.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
  gain.gain.setValueAtTime(0.0001, ac.currentTime);
  gain.gain.exponentialRampToValueAtTime(gainPeak, ac.currentTime + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
  osc.connect(gain).connect(ac.destination);
  osc.start();
  osc.stop(ac.currentTime + dur + 0.05);
}

function noiseBurst(dur, gainPeak, filterFreq) {
  const ac = ensureContext();
  if (!ac) return;
  const len = Math.floor(ac.sampleRate * dur);
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = filterFreq;
  const gain = ac.createGain();
  gain.gain.setValueAtTime(gainPeak, ac.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
  src.connect(filter).connect(gain).connect(ac.destination);
  src.start();
}

export function playWhistle(long = false) {
  tone(2200, long ? 0.7 : 0.25, 'square', 0.05, 2100);
}

export function playKick(power01 = 0.5) {
  tone(120 + power01 * 60, 0.12, 'sine', 0.16, 55);
  noiseBurst(0.06, 0.05, 900);
}

export function playCrowdCheer() {
  noiseBurst(1.6, 0.14, 1200);
  tone(523, 0.5, 'triangle', 0.03);
  tone(659, 0.5, 'triangle', 0.03);
}

export function playPostPing() {
  tone(1560, 0.4, 'sine', 0.08, 1400);
}
