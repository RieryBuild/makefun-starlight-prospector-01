// Procedural sound, one job: every blip the game makes, synthesised with
// WebAudio — no audio files, no network. All calls are guarded so a
// browser without audio (headless screenshots) never throws.
export function createAudio() {
  let ctx = null;
  let muted = false;
  let thrustNodes = null;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    } catch {
      return null;
    }
    return ctx;
  }

  function tone(freq, dur, type, gain, slideTo) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    try {
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, ac.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
      g.gain.setValueAtTime(gain || 0.08, ac.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
      osc.connect(g);
      g.connect(ac.destination);
      osc.start();
      osc.stop(ac.currentTime + dur + 0.02);
    } catch {
      // Audio is decoration; a failure never breaks the game.
    }
  }

  function scanPing() {
    tone(880, 0.5, 'sine', 0.09, 1760);
    setTimeout(() => tone(1320, 0.4, 'sine', 0.06, 1980), 120);
  }
  function discovery() {
    tone(523, 0.16, 'triangle', 0.1);
    setTimeout(() => tone(659, 0.16, 'triangle', 0.1), 140);
    setTimeout(() => tone(784, 0.3, 'triangle', 0.12), 280);
  }
  function relic() {
    tone(392, 0.2, 'sine', 0.1, 784);
    setTimeout(() => tone(587, 0.35, 'sine', 0.1, 1174), 180);
  }
  function hit() {
    tone(140, 0.25, 'sawtooth', 0.12, 60);
  }
  function mineTick() {
    tone(1200 + Math.random() * 500, 0.05, 'square', 0.02);
  }
  function complete() {
    [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.4, 'triangle', 0.11), i * 160));
  }
  function over() {
    tone(330, 0.8, 'sawtooth', 0.1, 110);
  }
  function dock() {
    tone(660, 0.12, 'sine', 0.05);
  }

  function thrustStart() {
    if (muted || thrustNodes) return;
    const ac = ensure();
    if (!ac) return;
    try {
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(52, ac.currentTime);
      g.gain.setValueAtTime(0.0, ac.currentTime);
      g.gain.linearRampToValueAtTime(0.035, ac.currentTime + 0.15);
      osc.connect(g);
      g.connect(ac.destination);
      osc.start();
      thrustNodes = { osc, g };
    } catch {
      thrustNodes = null;
    }
  }
  function thrustStop() {
    if (!thrustNodes) return;
    try {
      const { osc, g } = thrustNodes;
      const ac = ctx;
      g.gain.linearRampToValueAtTime(0.0, ac.currentTime + 0.12);
      osc.stop(ac.currentTime + 0.15);
    } catch {
      // Already gone.
    }
    thrustNodes = null;
  }

  function toggleMute() {
    muted = !muted;
    if (muted) thrustStop();
    return muted;
  }

  return { scanPing, discovery, relic, hit, mineTick, complete, over, dock, thrustStart, thrustStop, toggleMute, isMuted: () => muted };
}
