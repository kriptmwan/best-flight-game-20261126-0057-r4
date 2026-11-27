// audio.js — synthesised WebAudio sounds. No audio files, no network.
export function createAudio() {
  let ctx = null, engineOsc = null, engineGain = null, windGain = null, windSrc = null;
  let muted = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 55;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.value = 420;
      engineGain = ctx.createGain(); engineGain.gain.value = 0;
      engineOsc.connect(lp); lp.connect(engineGain); engineGain.connect(ctx.destination);
      engineOsc.start();
      // Wind: looped noise buffer through a bandpass.
      const len = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      windSrc = ctx.createBufferSource();
      windSrc.buffer = buf; windSrc.loop = true;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass'; bp.frequency.value = 700; bp.Q.value = 0.6;
      windGain = ctx.createGain(); windGain.gain.value = 0;
      windSrc.connect(bp); bp.connect(windGain); windGain.connect(ctx.destination);
      windSrc.start();
      return true;
    } catch (e) { return false; }
  }

  function tone(freq, dur, type, vol, when = 0) {
    if (!ctx || muted) return;
    const t = ctx.currentTime + when;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(ctx.destination);
    o.start(t); o.stop(t + dur + 0.05);
  }

  return {
    unlock() { if (ensure() && ctx.state === 'suspended') ctx.resume(); },
    setEngine(throttle, speed) {
      if (!ctx || muted) return;
      engineOsc.frequency.value = 48 + throttle * 70 + speed * 0.25;
      engineGain.gain.value = 0.028 + throttle * 0.05;
      windGain.gain.value = Math.min(0.06, speed * 0.00045);
    },
    chime() { tone(880, 0.35, 'sine', 0.16); tone(1318, 0.5, 'sine', 0.12, 0.09); },
    thud() { tone(70, 0.3, 'sine', 0.3); tone(45, 0.4, 'triangle', 0.2, 0.02); },
    crash() {
      tone(60, 0.7, 'sawtooth', 0.25);
      tone(40, 0.9, 'triangle', 0.25, 0.05);
    },
    click() { tone(660, 0.08, 'square', 0.06); },
    toggleMute() { muted = !muted; return muted; },
  };
}
