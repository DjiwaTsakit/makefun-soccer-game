// All sound is synthesised with WebAudio — no audio files, no network.
// A kick is a short thump, the whistle is two tones, and a goal is a
// rising cheer made of filtered noise. M toggles mute.
export function createAudio() {
  let context = null;
  let muted = false;
  let cheerNodes = [];

  function ensure() {
    if (!context) {
      try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        context = new AudioContext();
      } catch {
        context = null;
      }
    }
    if (context && context.state === 'suspended') context.resume();
    return context;
  }

  function tone(freq, seconds, type, gainValue, when = 0) {
    const ctx = ensure();
    if (!ctx || muted) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    const start = ctx.currentTime + when;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(gainValue, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + seconds + 0.05);
  }

  function noise(seconds, gainValue) {
    const ctx = ensure();
    if (!ctx || muted) return;
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 900;
    const gain = ctx.createGain();
    gain.gain.value = gainValue;
    source.connect(filter).connect(gain).connect(ctx.destination);
    source.start();
    cheerNodes.push(source);
  }

  return {
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    get muted() {
      return muted;
    },
    kick(power) {
      tone(140 + power * 60, 0.09, 'sine', 0.25 + power * 0.2);
      noise(0.05, 0.08);
    },
    pass() {
      tone(220, 0.06, 'triangle', 0.12);
    },
    whistle(times = 1) {
      for (let i = 0; i < times; i += 1) tone(2350, 0.22, 'square', 0.06, i * 0.28);
    },
    goalCheer() {
      noise(1.4, 0.22);
      tone(523, 0.35, 'triangle', 0.1, 0.05);
      tone(659, 0.35, 'triangle', 0.1, 0.15);
      tone(784, 0.5, 'triangle', 0.12, 0.25);
    },
    click() {
      tone(660, 0.05, 'triangle', 0.08);
    },
    stopCheer() {
      for (const node of cheerNodes) {
        try { node.stop(); } catch { /* already stopped */ }
      }
      cheerNodes = [];
    },
  };
}
