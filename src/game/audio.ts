/**
 * Procedural Web Audio API sound engine for ASHEN VEIL.
 * Zero external audio files required — works 100% offline.
 */
class AshenAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private droneGain: GainNode | null = null;
  private droneNodes: OscillatorNode[] = [];
  private droneRunning = false;
  private volume = 0.65;
  private muted = false;
  private shardPitchStep = 0;
  private lastShardAt = 0;
  private noiseBuffer: AudioBuffer | null = null;

  configure(volume: number, muted: boolean): void {
    this.volume = Math.max(0, Math.min(1, volume));
    this.muted = muted;
    this.applyGain();
  }

  unlock(): void {
    if (typeof window === 'undefined') return;
    if (
      typeof navigator !== 'undefined' &&
      'userActivation' in navigator &&
      navigator.userActivation &&
      !navigator.userActivation.hasBeenActive
    ) {
      return;
    }
    if (!this.ctx) {
      const AudioCtor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return;
      this.ctx = new AudioCtor();
      this.masterGain = this.ctx.createGain();
      this.masterGain.connect(this.ctx.destination);
      this.createNoiseBuffer();
      this.applyGain();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
  }

  private applyGain(): void {
    if (!this.masterGain || !this.ctx) return;
    const target = this.muted ? 0 : this.volume * 0.65;
    this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.04);
  }

  private createNoiseBuffer(): void {
    if (!this.ctx) return;
    const length = this.ctx.sampleRate * 0.6;
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
  }

  private getReadyAudio(): { ctx: AudioContext; masterGain: GainNode } | null {
    if (!this.ctx || !this.masterGain || this.muted || this.ctx.state !== 'running') {
      return null;
    }
    return { ctx: this.ctx, masterGain: this.masterGain };
  }

  startAmbient(): void {
    if (!this.ctx || !this.masterGain || this.droneRunning || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 2.2);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(210, now);

    // Dark abbey minor drone (D2 + A2 + F2 faint)
    const freqs = [73.42, 110.0, 87.31];
    this.droneNodes = freqs.map((f, idx) => {
      const osc = this.ctx!.createOscillator();
      osc.type = idx === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(f, now);
      osc.detune.setValueAtTime((idx - 1) * 7, now);
      const subGain = this.ctx!.createGain();
      subGain.gain.setValueAtTime(idx === 2 ? 0.22 : 0.4, now);
      osc.connect(subGain);
      subGain.connect(filter);
      osc.start(now);
      return osc;
    });

    filter.connect(gain);
    gain.connect(this.masterGain);
    this.droneGain = gain;
    this.droneRunning = true;
  }

  stopAmbient(): void {
    if (!this.droneRunning || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.droneGain) {
      this.droneGain.gain.setTargetAtTime(0.0001, now, 0.2);
    }
    const nodes = this.droneNodes;
    this.droneNodes = [];
    this.droneRunning = false;
    setTimeout(() => {
      nodes.forEach((n) => {
        try {
          n.stop();
          n.disconnect();
        } catch {
          // ignore already stopped
        }
      });
    }, 350);
  }

  playSlash(style: 'sword' | 'axe' | 'dagger' = 'sword'): void {
    const audioCtx = this.getReadyAudio();
    if (!audioCtx || !this.noiseBuffer) return;
    const { ctx, masterGain } = audioCtx;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    const pitchJitter = 0.92 + Math.random() * 0.16;
    const startFreq = style === 'axe' ? 540 : style === 'dagger' ? 1680 : 980;
    const endFreq = style === 'axe' ? 140 : style === 'dagger' ? 560 : 260;
    const dur = style === 'axe' ? 0.22 : style === 'dagger' ? 0.095 : 0.14;
    filter.frequency.setValueAtTime(startFreq * pitchJitter, now);
    filter.frequency.exponentialRampToValueAtTime(endFreq * pitchJitter, now + dur);
    filter.Q.setValueAtTime(style === 'axe' ? 1.2 : style === 'dagger' ? 2.6 : 1.8, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(style === 'axe' ? 0.36 : style === 'dagger' ? 0.2 : 0.28, now + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur + 0.01);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(masterGain);
    src.start(now);
    src.stop(now + dur + 0.02);
  }

  playHit(heavy = false): void {
    const audioCtx = this.getReadyAudio();
    if (!audioCtx) return;
    const { ctx, masterGain } = audioCtx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    const base = heavy ? 130 : 190;
    const jitter = 0.92 + Math.random() * 0.16;
    osc.frequency.setValueAtTime(base * jitter, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + (heavy ? 0.16 : 0.09));

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(heavy ? 0.36 : 0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.17 : 0.1));

    osc.connect(gain);
    gain.connect(masterGain);
    osc.start(now);
    osc.stop(now + (heavy ? 0.18 : 0.11));
  }

  playPlayerHurt(): void {
    const audioCtx = this.getReadyAudio();
    if (!audioCtx) return;
    const { ctx, masterGain } = audioCtx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(150, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.22);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(520, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.32, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  playEnemyDeath(): void {
    const audioCtx = this.getReadyAudio();
    if (!audioCtx || !this.noiseBuffer) return;
    const { ctx, masterGain } = audioCtx;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(640, now);
    filter.frequency.exponentialRampToValueAtTime(110, now + 0.26);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(masterGain);
    src.start(now);
    src.stop(now + 0.3);
  }

  playDash(): void {
    const audioCtx = this.getReadyAudio();
    if (!audioCtx || !this.noiseBuffer) return;
    const { ctx, masterGain } = audioCtx;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(420, now);
    filter.frequency.exponentialRampToValueAtTime(1400, now + 0.08);
    filter.frequency.exponentialRampToValueAtTime(280, now + 0.19);
    filter.Q.setValueAtTime(2.6, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(masterGain);
    src.start(now);
    src.stop(now + 0.21);
  }

  playShard(): void {
    const audioCtx = this.getReadyAudio();
    if (!audioCtx) return;
    const { ctx, masterGain } = audioCtx;
    const now = ctx.currentTime;
    if (now - this.lastShardAt < 1.1) {
      this.shardPitchStep = Math.min(8, this.shardPitchStep + 1);
    } else {
      this.shardPitchStep = 0;
    }
    this.lastShardAt = now;

    // Minor pentatonic spectral chimes
    const scale = [587.33, 659.25, 698.46, 880.0, 932.33, 1046.5, 1174.66, 1318.51, 1396.91];
    const freq = scale[this.shardPitchStep];

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.02, now + 0.11);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    osc.connect(gain);
    gain.connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  playLevelUp(): void {
    const audioCtx = this.getReadyAudio();
    if (!audioCtx) return;
    const { ctx, masterGain } = audioCtx;
    const now = ctx.currentTime;
    const chord = [293.66, 440.0, 587.33, 698.46];
    chord.forEach((f, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + i * 0.045);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now + i * 0.045);
      gain.gain.linearRampToValueAtTime(0.16, now + i * 0.045 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.045 + 0.65);

      osc.connect(gain);
      gain.connect(masterGain);
      osc.start(now + i * 0.045);
      osc.stop(now + i * 0.045 + 0.7);
    });
  }

  playUpgradePick(): void {
    const audioCtx = this.getReadyAudio();
    if (!audioCtx) return;
    const { ctx, masterGain } = audioCtx;
    const now = ctx.currentTime;
    [440, 659.25].forEach((f, idx) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.06);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.18, now + idx * 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.06 + 0.25);
      osc.connect(gain);
      gain.connect(masterGain);
      osc.start(now + idx * 0.06);
      osc.stop(now + idx * 0.06 + 0.27);
    });
  }

  playLootDrop(rarity: 'common' | 'rare' | 'epic' | 'legendary'): void {
    const audioCtx = this.getReadyAudio();
    if (!audioCtx) return;
    const { ctx, masterGain } = audioCtx;
    const now = ctx.currentTime;
    const chords: Record<string, number[]> = {
      common: [440, 523.25],
      rare: [493.88, 659.25, 783.99],
      epic: [392.0, 587.33, 783.99],
      legendary: [293.66, 440, 587.33, 880],
    };
    const notes = chords[rarity] ?? chords.common;
    notes.forEach((f, i) => {
      const osc = ctx.createOscillator();
      osc.type = rarity === 'legendary' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f, now + i * 0.055);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now + i * 0.055);
      gain.gain.linearRampToValueAtTime(rarity === 'legendary' ? 0.2 : 0.14, now + i * 0.055 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.055 + 0.55);
      osc.connect(gain);
      gain.connect(masterGain);
      osc.start(now + i * 0.055);
      osc.stop(now + i * 0.055 + 0.6);
    });
  }

  playBellToll(deep = false): void {
    const audioCtx = this.getReadyAudio();
    if (!audioCtx) return;
    const { ctx, masterGain } = audioCtx;
    const now = ctx.currentTime;
    const base = deep ? 110 : 220;
    const partials = [1, 2.0, 2.4, 3.0, 4.2];
    partials.forEach((ratio, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(base * ratio, now);

      const gain = ctx.createGain();
      const peak = (deep ? 0.28 : 0.14) / (idx + 1);
      const decay = deep ? 2.1 / (idx * 0.4 + 1) : 1.0 / (idx * 0.5 + 1);
      gain.gain.setValueAtTime(peak, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + decay);

      osc.connect(gain);
      gain.connect(masterGain);
      osc.start(now);
      osc.stop(now + decay + 0.05);
    });
  }

  playVictory(): void {
    const audioCtx = this.getReadyAudio();
    if (!audioCtx) return;
    const { ctx, masterGain } = audioCtx;
    const now = ctx.currentTime;
    [293.66, 369.99, 440, 587.33].forEach((f, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + i * 0.12);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now + i * 0.12);
      gain.gain.linearRampToValueAtTime(0.2, now + i * 0.12 + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.12 + 1.4);
      osc.connect(gain);
      gain.connect(masterGain);
      osc.start(now + i * 0.12);
      osc.stop(now + i * 0.12 + 1.5);
    });
  }

  playDefeat(): void {
    this.playBellToll(true);
    const audioCtx = this.getReadyAudio();
    if (!audioCtx) return;
    const { ctx, masterGain } = audioCtx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(98, now + 0.1);
    osc.frequency.exponentialRampToValueAtTime(49, now + 1.3);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(240, now + 0.1);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.18, now + 0.1);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.4);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(masterGain);
    osc.start(now + 0.1);
    osc.stop(now + 1.5);
  }
}

export const audio = new AshenAudio();
