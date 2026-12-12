// Synthesized WebAudio for Kartu Senja: no audio files, no network. A
// pentatonic pluck drifts in the background while playing, and every game
// event has its own short voice — a thud for a hit, a chime for a win.
export function createSound() {
  let ctx = null;
  let muted = false;
  let musicTimer = null;
  let musicStep = 0;
  // A slow pentatonic line over the kampung at dusk.
  const SCALE = [220.0, 261.63, 293.66, 329.63, 392.0, 440.0];
  const LINE = [0, 2, 4, 3, 5, 4, 2, 1, 0, 2, 3, 4];

  function ensure() {
    if (!ctx) {
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
      } catch {
        ctx = null;
      }
    }
    if (ctx && ctx.state === 'suspended') void ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type, gain, when = 0) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    const t0 = ac.currentTime + when;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function startMusic() {
    if (musicTimer !== null) return;
    ensure();
    musicTimer = window.setInterval(() => {
      if (muted || !ctx) return;
      const note = SCALE[LINE[musicStep % LINE.length]];
      tone(note, 0.9, 'triangle', 0.05);
      if (musicStep % 4 === 0) tone(note / 2, 1.4, 'sine', 0.04);
      musicStep += 1;
    }, 620);
  }

  function stopMusic() {
    if (musicTimer !== null) {
      window.clearInterval(musicTimer);
      musicTimer = null;
    }
  }

  return {
    unlock() {
      ensure();
      startMusic();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    card() {
      tone(520, 0.12, 'triangle', 0.12);
      tone(780, 0.1, 'sine', 0.08, 0.03);
    },
    hit() {
      tone(140, 0.16, 'sawtooth', 0.16);
      tone(90, 0.2, 'square', 0.1, 0.02);
    },
    block() {
      tone(300, 0.1, 'square', 0.08);
    },
    draw() {
      tone(660, 0.08, 'sine', 0.06);
    },
    win() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.35, 'triangle', 0.12, i * 0.09));
    },
    lose() {
      [392.0, 329.63, 261.63, 196.0].forEach((f, i) => tone(f, 0.4, 'sawtooth', 0.08, i * 0.12));
    },
    heal() {
      tone(880, 0.25, 'sine', 0.08);
      tone(1174.66, 0.3, 'sine', 0.06, 0.08);
    },
    turn() {
      tone(440, 0.1, 'triangle', 0.08);
    },
    relic() {
      tone(1046.5, 0.2, 'triangle', 0.1);
      tone(1318.5, 0.3, 'triangle', 0.09, 0.1);
    },
    stopMusic,
  };
}
