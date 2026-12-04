// Tiny ship sounds, synthesized with WebAudio — no files, no network.
// Everything is guarded: a silent game is fine, a crashed one is not.
export function createSound() {
  let context = null;
  function ensure() {
    if (context) return context;
    try {
      const AudioContext = window.AudioContext ?? window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    } catch {
      return null;
    }
    return context;
  }
  function blip(freq, dur, type, gainValue, when = 0) {
    const ctx = ensure();
    if (!ctx) return;
    try {
      if (ctx.state === 'suspended') void ctx.resume();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      const start = ctx.currentTime + when;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(gainValue, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
      osc.connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + dur + 0.05);
    } catch {
      // Sound never blocks the game.
    }
  }
  return function play(name) {
    if (name === 'scan') blip(880, 0.35, 'sine', 0.05);
    else if (name === 'discovery') { blip(523, 0.25, 'triangle', 0.07); blip(784, 0.4, 'triangle', 0.07, 0.12); }
    else if (name === 'collect') blip(660, 0.18, 'square', 0.03);
    else if (name === 'sell') { blip(587, 0.15, 'triangle', 0.06); blip(880, 0.25, 'triangle', 0.06, 0.1); }
    else if (name === 'dock') blip(440, 0.3, 'sine', 0.05);
    else if (name === 'hit') blip(140, 0.3, 'sawtooth', 0.08);
    else if (name === 'alarm') { blip(220, 0.2, 'square', 0.05); blip(220, 0.2, 'square', 0.05, 0.25); }
  };
}
