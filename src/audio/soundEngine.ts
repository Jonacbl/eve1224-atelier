import { AmbientLevels, SynthTimbre } from '../types';
import { BUILTIN_SONGS, BuiltinSongData } from './songs';

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private reverbSend: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private freqData: Uint8Array<ArrayBuffer> = new Uint8Array(new ArrayBuffer(128));

  // Built-in song sequencer state
  private currentSong: BuiltinSongData | null = null;
  private isPlayingBuiltin = false;
  private songBeat = 0;
  private lastTickTime = 0;
  private schedulerTimer: number | null = null;
  private playedEventsThisLoop = new Set<number>();

  // Ambient nodes
  private ambientLevels: AmbientLevels = {
    fireplace: 0,
    wind: 0,
    rain: 0,
    cafe: 0,
    clock: 0,
    chimes: 0,
  };
  private ambientNodesReady = false;
  private ambientGains: Partial<Record<keyof AmbientLevels, GainNode>> = {};
  private ambientInterval: number | null = null;
  private clockToggle = false;

  // Local media element connection
  private connectedAudioEl: HTMLAudioElement | null = null;
  private mediaSource: MediaElementAudioSourceNode | null = null;
  private localGain: GainNode | null = null;

  private masterVolume = 0.78;
  private listeners = new Set<() => void>();

  public subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit() {
    this.listeners.forEach((fn) => fn());
  }

  public ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.masterVolume;

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.85;

      this.ambientGain = this.ctx.createGain();
      this.ambientGain.gain.value = 0.9;

      const compressor = this.ctx.createDynamicsCompressor();
      compressor.threshold.value = -14;
      compressor.knee.value = 18;
      compressor.ratio.value = 4;
      compressor.attack.value = 0.005;
      compressor.release.value = 0.18;

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 256;
      this.analyser.smoothingTimeConstant = 0.82;
      this.freqData = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));

      // Create lush winter hall impulse response reverb
      this.reverbNode = this.ctx.createConvolver();
      this.reverbNode.buffer = this.createReverbImpulse(this.ctx, 2.6, 2.4);
      this.reverbSend = this.ctx.createGain();
      this.reverbSend.gain.value = 0.34;

      this.musicGain.connect(this.masterGain);
      this.musicGain.connect(this.reverbSend);
      this.reverbSend.connect(this.reverbNode);
      this.reverbNode.connect(this.masterGain);

      this.ambientGain.connect(this.masterGain);

      this.masterGain.connect(compressor);
      compressor.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private createReverbImpulse(ctx: AudioContext, duration: number, decay: number): AudioBuffer {
    const rate = ctx.sampleRate;
    const length = Math.floor(rate * duration);
    const impulse = ctx.createBuffer(2, length, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        const env = Math.pow(1 - i / length, decay);
        data[i] = (Math.random() * 2 - 1) * env * 0.6;
      }
    }
    return impulse;
  }

  public connectLocalAudio(audioEl: HTMLAudioElement) {
    const ctx = this.ensureContext();
    if (this.connectedAudioEl === audioEl) return;
    try {
      this.mediaSource = ctx.createMediaElementSource(audioEl);
      this.localGain = ctx.createGain();
      this.localGain.gain.value = 0.92;
      this.mediaSource.connect(this.localGain);
      this.localGain.connect(this.masterGain!);
      this.connectedAudioEl = audioEl;
    } catch {
      // Already connected
    }
  }

  public setMasterVolume(vol: number) {
    this.masterVolume = Math.max(0, Math.min(1, vol));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.masterVolume, this.ctx.currentTime, 0.03);
    }
    this.emit();
  }

  public getMasterVolume(): number {
    return this.masterVolume;
  }

  public getFrequencyData(): Uint8Array {
    if (!this.analyser) return this.freqData;
    this.analyser.getByteFrequencyData(this.freqData);
    return this.freqData;
  }

  public getEnergyLevel(): number {
    if (!this.analyser) return 0;
    this.analyser.getByteFrequencyData(this.freqData);
    let sum = 0;
    const len = Math.min(48, this.freqData.length);
    for (let i = 0; i < len; i++) sum += this.freqData[i];
    return sum / (len * 255);
  }

  // Synthesize expressive notes
  public playNote(
    midi: number,
    durationSec = 1.4,
    velocity = 0.7,
    timbre: SynthTimbre = 'musicbox',
    startOffsetSec = 0
  ) {
    const ctx = this.ensureContext();
    if (!this.musicGain) return;
    const now = ctx.currentTime + startOffsetSec;
    const freq = midiToFreq(midi);
    const out = ctx.createGain();
    out.connect(this.musicGain);

    if (timbre === 'musicbox') {
      // Metallic celesta/tine synthesis
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const osc3 = ctx.createOscillator();
      osc1.type = 'sine';
      osc2.type = 'sine';
      osc3.type = 'triangle';
      osc1.frequency.setValueAtTime(freq, now);
      osc2.frequency.setValueAtTime(freq * 2.756, now); // bell/tine overtone
      osc3.frequency.setValueAtTime(freq * 4.0, now);

      const g1 = ctx.createGain();
      const g2 = ctx.createGain();
      const g3 = ctx.createGain();

      g1.gain.setValueAtTime(0.0001, now);
      g1.gain.linearRampToValueAtTime(0.32 * velocity, now + 0.006);
      g1.gain.exponentialRampToValueAtTime(0.0008, now + Math.max(0.8, durationSec * 1.45));

      g2.gain.setValueAtTime(0.0001, now);
      g2.gain.linearRampToValueAtTime(0.09 * velocity, now + 0.003);
      g2.gain.exponentialRampToValueAtTime(0.0005, now + 0.35);

      g3.gain.setValueAtTime(0.0001, now);
      g3.gain.linearRampToValueAtTime(0.03 * velocity, now + 0.002);
      g3.gain.exponentialRampToValueAtTime(0.0004, now + 0.14);

      osc1.connect(g1).connect(out);
      osc2.connect(g2).connect(out);
      osc3.connect(g3).connect(out);

      const end = now + Math.max(1.1, durationSec * 1.6);
      osc1.start(now);
      osc2.start(now);
      osc3.start(now);
      osc1.stop(end);
      osc2.stop(end);
      osc3.stop(end);
    } else if (timbre === 'piano') {
      // Warm felt piano
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      osc1.type = 'triangle';
      osc2.type = 'sine';
      osc1.frequency.setValueAtTime(freq, now);
      osc2.frequency.setValueAtTime(freq * 1.0018, now);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(Math.min(2600, freq * 5), now);
      filter.frequency.exponentialRampToValueAtTime(Math.max(420, freq * 1.8), now + durationSec * 0.9);

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.28 * velocity, now + 0.015);
      env.gain.exponentialRampToValueAtTime(0.08 * velocity, now + durationSec * 0.55);
      env.gain.exponentialRampToValueAtTime(0.0008, now + durationSec + 0.55);

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(env).connect(out);

      const end = now + durationSec + 0.65;
      osc1.start(now);
      osc2.start(now);
      osc1.stop(end);
      osc2.stop(end);
    } else if (timbre === 'harp') {
      // Crystal plucked harp
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      osc1.type = 'triangle';
      osc2.type = 'sine';
      osc1.frequency.setValueAtTime(freq, now);
      osc2.frequency.setValueAtTime(freq * 2, now);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(4200, now);
      filter.frequency.exponentialRampToValueAtTime(900, now + durationSec);

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.26 * velocity, now + 0.008);
      env.gain.exponentialRampToValueAtTime(0.0008, now + durationSec + 0.7);

      const g2 = ctx.createGain();
      g2.gain.value = 0.25;

      osc1.connect(filter);
      osc2.connect(g2).connect(filter);
      filter.connect(env).connect(out);

      const end = now + durationSec + 0.8;
      osc1.start(now);
      osc2.start(now);
      osc1.stop(end);
      osc2.stop(end);
    } else {
      // Warm Winter Synth Pad
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      osc1.type = 'sawtooth';
      osc2.type = 'triangle';
      osc1.frequency.setValueAtTime(freq, now);
      osc2.frequency.setValueAtTime(freq * 0.997, now);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(980, now);
      filter.Q.value = 1.2;

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.16 * velocity, now + 0.16);
      env.gain.exponentialRampToValueAtTime(0.0008, now + durationSec + 0.85);

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(env).connect(out);

      const end = now + durationSec + 0.95;
      osc1.start(now);
      osc2.start(now);
      osc1.stop(end);
      osc2.stop(end);
    }
  }

  // Built-in song player
  public getCurrentBuiltinSong(): BuiltinSongData | null {
    return this.currentSong;
  }

  public getIsPlayingBuiltin(): boolean {
    return this.isPlayingBuiltin;
  }

  public getBuiltinProgress(): number {
    if (!this.currentSong) return 0;
    return (this.songBeat % this.currentSong.totalBeats) / this.currentSong.totalBeats;
  }

  public playBuiltinSong(songId: string) {
    const found = BUILTIN_SONGS.find((s) => s.id === songId) ?? BUILTIN_SONGS[0];
    this.ensureContext();
    this.currentSong = found;
    this.songBeat = 0;
    this.playedEventsThisLoop.clear();
    this.isPlayingBuiltin = true;
    this.lastTickTime = performance.now();
    this.startScheduler();
    this.emit();
  }

  public toggleBuiltinSong(songId?: string) {
    if (songId && this.currentSong?.id !== songId) {
      this.playBuiltinSong(songId);
      return;
    }
    if (!this.currentSong) {
      this.playBuiltinSong(BUILTIN_SONGS[0].id);
      return;
    }
    this.ensureContext();
    this.isPlayingBuiltin = !this.isPlayingBuiltin;
    if (this.isPlayingBuiltin) {
      this.lastTickTime = performance.now();
      this.startScheduler();
    } else {
      this.stopScheduler();
    }
    this.emit();
  }

  public stopBuiltinSong() {
    this.isPlayingBuiltin = false;
    this.stopScheduler();
    this.emit();
  }

  private startScheduler() {
    if (this.schedulerTimer !== null) return;
    this.schedulerTimer = window.setInterval(() => {
      if (!this.isPlayingBuiltin || !this.currentSong) return;
      const now = performance.now();
      const dtSec = (now - this.lastTickTime) / 1000;
      this.lastTickTime = now;
      const beatsPerSec = this.currentSong.bpm / 60;
      const prevBeat = this.songBeat;
      this.songBeat += dtSec * beatsPerSec;

      if (this.songBeat >= this.currentSong.totalBeats) {
        this.songBeat = this.songBeat % this.currentSong.totalBeats;
        this.playedEventsThisLoop.clear();
      }

      const secPerBeat = 60 / this.currentSong.bpm;
      this.currentSong.events.forEach((ev, idx) => {
        if (this.playedEventsThisLoop.has(idx)) return;
        const wrapped = prevBeat > this.songBeat;
        const shouldPlay = wrapped
          ? ev.beat <= this.songBeat
          : ev.beat >= prevBeat - 0.05 && ev.beat <= this.songBeat + 0.06;
        if (shouldPlay) {
          this.playedEventsThisLoop.add(idx);
          this.playNote(
            ev.midi,
            ev.duration * secPerBeat,
            ev.velocity ?? 0.72,
            ev.timbre ?? 'musicbox'
          );
        }
      });
    }, 35);
  }

  private stopScheduler() {
    if (this.schedulerTimer !== null) {
      clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
  }

  // Procedural Ambient Soundscape Mixer
  private initAmbientNodes() {
    if (this.ambientNodesReady) return;
    const ctx = this.ensureContext();
    if (!this.ambientGain) return;
    this.ambientNodesReady = true;

    // Create 4-second looping pink/brown noise buffers
    const sampleRate = ctx.sampleRate;
    const len = sampleRate * 4;
    const pinkBuf = ctx.createBuffer(2, len, sampleRate);
    const brownBuf = ctx.createBuffer(2, len, sampleRate);

    for (let ch = 0; ch < 2; ch++) {
      const pink = pinkBuf.getChannelData(ch);
      const brown = brownBuf.getChannelData(ch);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      let lastOut = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        pink[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.055;
        b6 = white * 0.115926;

        lastOut = (lastOut + 0.02 * white) / 1.02;
        brown[i] = lastOut * 2.8;
      }
    }

    const makeLoop = (buf: AudioBuffer) => {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      src.start();
      return src;
    };

    // 1. Fireplace (warm low brown rumble + stochastic crackles via interval)
    const fireSrc = makeLoop(brownBuf);
    const fireFilter = ctx.createBiquadFilter();
    fireFilter.type = 'lowpass';
    fireFilter.frequency.value = 340;
    const fireGain = ctx.createGain();
    fireGain.gain.value = 0;
    fireSrc.connect(fireFilter).connect(fireGain).connect(this.ambientGain);
    this.ambientGains.fireplace = fireGain;

    // 2. Winter Wind (slow LFO bandpass on pink noise)
    const windSrc = makeLoop(pinkBuf);
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 520;
    windFilter.Q.value = 2.6;
    const windLfo = ctx.createOscillator();
    windLfo.frequency.value = 0.11;
    const windLfoGain = ctx.createGain();
    windLfoGain.gain.value = 260;
    windLfo.connect(windLfoGain).connect(windFilter.frequency);
    windLfo.start();
    const windGain = ctx.createGain();
    windGain.gain.value = 0;
    windSrc.connect(windFilter).connect(windGain).connect(this.ambientGain);
    this.ambientGains.wind = windGain;

    // 3. Midnight Rain (soft high-passed pink noise)
    const rainSrc = makeLoop(pinkBuf);
    const rainHp = ctx.createBiquadFilter();
    rainHp.type = 'highpass';
    rainHp.frequency.value = 950;
    const rainLp = ctx.createBiquadFilter();
    rainLp.type = 'lowpass';
    rainLp.frequency.value = 4800;
    const rainGain = ctx.createGain();
    rainGain.gain.value = 0;
    rainSrc.connect(rainHp).connect(rainLp).connect(rainGain).connect(this.ambientGain);
    this.ambientGains.rain = rainGain;

    // 4. Warm Cafe Hum (mid-band muffled warmth)
    const cafeSrc = makeLoop(brownBuf);
    const cafeFilter = ctx.createBiquadFilter();
    cafeFilter.type = 'bandpass';
    cafeFilter.frequency.value = 620;
    cafeFilter.Q.value = 0.7;
    const cafeGain = ctx.createGain();
    cafeGain.gain.value = 0;
    cafeSrc.connect(cafeFilter).connect(cafeGain).connect(this.ambientGain);
    this.ambientGains.cafe = cafeGain;

    // 5. Clock & 6. Chimes have virtual gains controlled in stochastic loop
    const clockGain = ctx.createGain();
    clockGain.gain.value = 0;
    clockGain.connect(this.ambientGain);
    this.ambientGains.clock = clockGain;

    const chimesGain = ctx.createGain();
    chimesGain.gain.value = 0;
    chimesGain.connect(this.ambientGain);
    this.ambientGains.chimes = chimesGain;

    // Stochastic texture loop (fireplace pops, clock ticks, winter wind chimes)
    let tickCount = 0;
    this.ambientInterval = window.setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running') return;
      tickCount++;

      // Fireplace crackle pops
      if (this.ambientLevels.fireplace > 0.04 && Math.random() < 0.42) {
        this.triggerCrackle(this.ambientLevels.fireplace);
      }

      // Clock tick every 1s (interval runs every 250ms -> every 4 ticks)
      if (this.ambientLevels.clock > 0.04 && tickCount % 4 === 0) {
        this.triggerClockTick(this.ambientLevels.clock);
      }

      // Ice Wind Chimes gently shimmer
      if (this.ambientLevels.chimes > 0.04 && Math.random() < 0.14) {
        const pentatonic = [76, 79, 81, 84, 86, 88, 91];
        const midi = pentatonic[Math.floor(Math.random() * pentatonic.length)];
        this.playNote(midi, 1.8, 0.22 * this.ambientLevels.chimes, 'musicbox');
      }
    }, 250);
  }

  private triggerCrackle(level: number) {
    if (!this.ctx || !this.ambientGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(800 + Math.random() * 2400, now);
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1800 + Math.random() * 1400;
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.08 * level * (0.4 + Math.random() * 0.6), now + 0.002);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.025 + Math.random() * 0.02);
    osc.connect(bp).connect(env).connect(this.ambientGain);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  private triggerClockTick(level: number) {
    if (!this.ctx || !this.ambientGain) return;
    this.clockToggle = !this.clockToggle;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(this.clockToggle ? 1180 : 920, now);
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.11 * level, now + 0.002);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.032);
    osc.connect(env).connect(this.ambientGain);
    osc.start(now);
    osc.stop(now + 0.04);
  }

  public setAmbientLevel(key: keyof AmbientLevels, value: number) {
    const clamped = Math.max(0, Math.min(1, value));
    this.ambientLevels[key] = clamped;
    const hasAny = Object.values(this.ambientLevels).some((v) => v > 0.01);
    if (hasAny) {
      this.initAmbientNodes();
    }
    const gainNode = this.ambientGains[key];
    if (gainNode && this.ctx) {
      const scale =
        key === 'fireplace' ? 0.52 :
        key === 'wind' ? 0.36 :
        key === 'rain' ? 0.34 :
        key === 'cafe' ? 0.42 : 0.5;
      gainNode.gain.setTargetAtTime(clamped * scale, this.ctx.currentTime, 0.08);
    }
  }

  public applyAmbientPreset(levels: AmbientLevels) {
    (Object.keys(levels) as (keyof AmbientLevels)[]).forEach((k) => {
      this.setAmbientLevel(k, levels[k]);
    });
  }

  // UI & Celebration effects
  public playTaskChime() {
    this.playNote(76, 0.6, 0.45, 'musicbox', 0);
    this.playNote(84, 0.9, 0.5, 'musicbox', 0.09);
  }

  public playFocusCompleteFanfare() {
    const notes = [67, 72, 76, 79, 84];
    notes.forEach((n, i) => {
      this.playNote(n, 1.8, 0.6, 'musicbox', i * 0.13);
    });
  }

  public playBirthdayCelebration() {
    // Sparkling arpeggio + Happy Birthday opening glow
    const arp = [60, 64, 67, 72, 76, 79, 84];
    arp.forEach((n, i) => {
      this.playNote(n, 1.6, 0.55, 'harp', i * 0.06);
    });
    this.playBuiltinSong('eve-birthday');
  }

  public playCatchNote(combo: number) {
    const scale = [72, 74, 76, 79, 81, 84, 86, 88, 91];
    const midi = scale[combo % scale.length];
    this.playNote(midi, 0.8, 0.55, 'musicbox');
  }
}

export const soundEngine = new SoundEngine();
