// audio.js — synthesized WebAudio only: playWhistle, playCrowdCheer,
// kicks, post pings and board thuds. No audio files, no network; the
// context wakes on the first user gesture.

var audioCtx = null;

function ensureAudio() {
  if (audioCtx) { if (audioCtx.state === 'suspended') audioCtx.resume(); return audioCtx; }
  try {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  } catch (e) { audioCtx = null; }
  return audioCtx;
}

function tone(freq, dur, type, gain, slideTo) {
  var ctx = ensureAudio();
  if (!ctx) return;
  var t = ctx.currentTime;
  var osc = ctx.createOscillator();
  var g = ctx.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(gain || 0.12, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(g); g.connect(ctx.destination);
  osc.start(t); osc.stop(t + dur + 0.02);
}

function noiseBurst(dur, gain, filterFreq) {
  var ctx = ensureAudio();
  if (!ctx) return;
  var t = ctx.currentTime;
  var len = Math.floor(ctx.sampleRate * dur);
  var buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  var data = buffer.getChannelData(0);
  for (var i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  var src = ctx.createBufferSource(); src.buffer = buffer;
  var filter = ctx.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = filterFreq || 900;
  var g = ctx.createGain();
  g.gain.setValueAtTime(gain || 0.1, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(filter); filter.connect(g); g.connect(ctx.destination);
  src.start(t);
}

// playWhistle blows once, twice for half-time, three times for full-time.
function playWhistle(blasts) {
  for (var i = 0; i < (blasts || 1); i++) {
    setTimeout(function () { tone(2350, 0.16, 'square', 0.05); noiseBurst(0.14, 0.03, 2600); }, i * 220);
  }
}

// playCrowdCheer swells filtered noise under a rising chant tone.
function playCrowdCheer() {
  noiseBurst(1.4, 0.16, 700);
  tone(392, 0.5, 'triangle', 0.05, 523);
  setTimeout(function () { tone(523, 0.6, 'triangle', 0.05, 659); }, 180);
}

function playKick(speed) {
  tone(120 + Math.min(speed, 900) * 0.08, 0.09, 'sine', 0.14, 60);
  noiseBurst(0.05, 0.05, 500);
}

function playPostPing() { tone(1180, 0.28, 'triangle', 0.10, 900); }
function playBoardThud() { tone(95, 0.07, 'sine', 0.07, 55); }
function playSaveThud() { noiseBurst(0.12, 0.10, 400); tone(150, 0.1, 'sine', 0.08, 80); }
function playUiClick() { tone(660, 0.05, 'square', 0.04); }
