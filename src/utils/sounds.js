// Web Audio API ile sıfır harici bağımlılıklı eğlenceli oyun ses efektleri

class SoundManager {
  constructor() {
    this.ctx = null;
    this.muted = localStorage.getItem('sifreleyici_muted') === '1';
  }

  ensureContext() {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setMuted(muted) {
    this.muted = muted;
    localStorage.setItem('sifreleyici_muted', muted ? '1' : '0');
  }

  tone(freq, duration = 0.12, type = 'triangle', gainVal = 0.14, delay = 0) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  play(cue) {
    if (this.muted) return;
    switch (cue) {
      case 'click':
        this.tone(520, 0.06, 'sine', 0.1);
        break;
      case 'join':
        this.tone(440, 0.09, 'triangle', 0.12, 0);
        this.tone(660, 0.12, 'triangle', 0.12, 0.08);
        break;
      case 'shuffle':
        [380, 460, 540, 640].forEach((f, i) => this.tone(f, 0.06, 'sine', 0.09, i * 0.04));
        break;
      case 'game_start':
        [392, 523.25, 659.25, 783.99].forEach((f, i) => this.tone(f, 0.14, 'triangle', 0.14, i * 0.08));
        break;
      case 'clue_submit':
      case 'guess_lock':
        this.tone(587.33, 0.09, 'triangle', 0.12, 0);
        this.tone(880, 0.12, 'triangle', 0.12, 0.07);
        break;
      case 'hourglass_start':
        this.tone(740, 0.12, 'sawtooth', 0.07, 0);
        this.tone(587, 0.12, 'sawtooth', 0.07, 0.11);
        this.tone(740, 0.18, 'triangle', 0.12, 0.22);
        break;
      case 'timer_end':
        this.tone(310, 0.18, 'sawtooth', 0.1, 0);
        this.tone(240, 0.28, 'sawtooth', 0.1, 0.18);
        break;
      case 'clues_ready':
        this.tone(523.25, 0.1, 'triangle', 0.13, 0);
        this.tone(659.25, 0.1, 'triangle', 0.13, 0.09);
        this.tone(783.99, 0.16, 'triangle', 0.13, 0.18);
        break;
      case 'decode_success':
        this.tone(523.25, 0.1, 'sine', 0.12, 0);
        this.tone(659.25, 0.16, 'sine', 0.14, 0.09);
        break;
      case 'intercept_win':
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone(f, 0.14, 'triangle', 0.15, i * 0.07));
        break;
      case 'miscommunication':
        this.tone(330, 0.16, 'sawtooth', 0.09, 0);
        this.tone(247, 0.28, 'sawtooth', 0.1, 0.15);
        break;
      case 'next_phase':
        this.tone(480, 0.08, 'sine', 0.1, 0);
        this.tone(600, 0.1, 'sine', 0.1, 0.06);
        break;
      case 'victory':
        [523.25, 659.25, 783.99, 659.25, 1046.5].forEach((f, i) =>
          this.tone(f, i === 4 ? 0.45 : 0.13, 'triangle', 0.16, i * 0.11)
        );
        break;
      default:
        break;
    }
  }
}

export const soundManager = new SoundManager();
