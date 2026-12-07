// Capcom CPS-1 / CPS-2 inspired YM2151 FM + QSound Web Audio Synthesizer
// Features: Master Compressor, Warm Cabinet Saturation, Algorithmic Stereo Hall Reverb,
// Sample-Accurate Lookahead Sequencer, 5 Multi-Track Stage Themes, Low-HP Panic Speedup,
// Multi-Layered Saturated Combat SFX, and Arcade Announcer Voice Calls.

import { StageId } from './types';

export type BgmTrackId = StageId | 'select' | 'shadow_opera';
export type HitSfxVariant = 'normal' | 'fire' | 'electric' | 'claw' | 'slash';

interface TrackDefinition {
  tempo: number;
  rootMidi: number;
  lead: (number | null)[]; // 64 steps (16th notes), semitone offsets from rootMidi + 24, null = rest
  leadHold: number[]; // step sustain duration in 16ths (parallel or fallback)
  arp: (number | null)[]; // 64 steps, semitone offsets from rootMidi + 12
  bass: (number | null)[]; // 64 steps, semitone offsets from rootMidi
  chords: number[][]; // 8 half-bar chords (semitone offsets from rootMidi + 12)
  drumStyle: 'rock' | 'funk' | 'oriental' | 'boss' | 'shadow_opera';
  leadTimbre: 'brass' | 'guitar' | 'koto' | 'organ' | 'erhu';
}

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// Helper to compactly author 64-step melodies ('.' = rest, number = semitone offset)
function pat(items: (number | null)[]): (number | null)[] {
  return items;
}

const _ = null;

// 5 Distinct, Memorable 64-Step (4-Bar) Arcade FM Soundtracks!
const STAGE_TRACKS: Record<BgmTrackId, TrackDefinition> = {
  // 1. SUZAKU CASTLE (Japan) — Heroic D-Minor Driving Dojo Rock!
  suzaku: {
    tempo: 148,
    rootMidi: 38, // D2
    leadTimbre: 'brass',
    drumStyle: 'rock',
    // Classic heroic minor martial-arts anthem with soaring A/B phrasing
    lead: pat([
      7, _, 10, _, 12, _, 10, 7, 5, _, 7, _, 10, _, _, _,
      12, _, 14, _, 15, _, 14, 12, 10, _, 12, _, 7, _, _, _,
      15, _, 14, _, 12, _, 10, _, 12, _, 10, 7, 5, _, 7, _,
      10, _, 12, _, 14, _, 15, 14, 12, _, 10, _, 12, _, _, _,
    ]),
    leadHold: [],
    arp: pat([
      0, 7, 10, 12, 0, 7, 10, 12, -2, 5, 10, 12, -2, 5, 10, 12,
      -4, 3, 7, 10, -4, 3, 7, 10, -2, 5, 9, 12, -2, 5, 9, 12,
      3, 7, 10, 15, 3, 7, 10, 15, 5, 10, 12, 17, 5, 10, 12, 17,
      -2, 5, 10, 14, -2, 5, 10, 14, 0, 7, 11, 14, 0, 7, 12, 14,
    ]),
    bass: pat([
      0, 0, 12, 0, 0, 0, 10, 0, -2, -2, 10, -2, -2, 0, 3, 5,
      -4, -4, 8, -4, -4, -4, 7, -4, -2, -2, 10, -2, 0, 3, 5, 7,
      3, 3, 15, 3, 3, 3, 12, 3, 5, 5, 17, 5, 5, 3, 0, -2,
      -2, -2, 10, -2, -2, 0, 3, 5, 7, 7, 19, 7, 5, 3, 2, 0,
    ]),
    chords: [
      [0, 3, 7],
      [-2, 2, 5],
      [-4, 0, 3],
      [-2, 2, 5],
      [3, 7, 10],
      [5, 8, 12],
      [-2, 2, 5],
      [7, 11, 14],
    ],
  },

  // 2. AIR FORCE BASE (U.S.A.) — Uplifting F-Major Heroic Jet-Fighter Anthem!
  airbase: {
    tempo: 152,
    rootMidi: 41, // F2
    leadTimbre: 'brass',
    drumStyle: 'rock',
    lead: pat([
      12, _, 12, 14, 16, _, 12, _, 14, _, 12, _, 9, _, _, _,
      7, _, 9, _, 12, _, 14, 12, 9, _, 7, _, 5, _, _, _,
      12, _, 14, _, 16, _, 19, _, 17, _, 16, 14, 12, _, 14, _,
      16, _, 14, _, 12, _, 9, 12, 14, _, _, _, 16, _, _, _,
    ]),
    leadHold: [],
    arp: pat([
      0, 4, 7, 12, 0, 4, 7, 12, -2, 2, 5, 10, -2, 2, 5, 10,
      -5, 0, 4, 7, -5, 0, 4, 7, -3, 0, 5, 9, -3, 0, 5, 9,
      5, 9, 12, 17, 5, 9, 12, 17, 7, 11, 14, 19, 7, 11, 14, 19,
      4, 7, 12, 16, 2, 5, 9, 14, 7, 11, 14, 17, 7, 12, 14, 19,
    ]),
    bass: pat([
      0, _, 0, 12, _, 0, 7, 9, -2, _, -2, 10, _, -2, 5, 7,
      -5, _, -5, 7, _, -5, 4, 5, -3, _, -3, 9, _, -3, 0, 2,
      5, _, 5, 17, _, 5, 12, 14, 7, _, 7, 19, _, 7, 14, 12,
      4, _, 4, 16, 2, _, 2, 14, 7, 7, _, 7, 9, 10, 11, 12,
    ]),
    chords: [
      [0, 4, 7],
      [-2, 2, 5],
      [-5, 0, 4],
      [-3, 0, 5],
      [5, 9, 12],
      [7, 11, 14],
      [4, 7, 12],
      [7, 10, 14],
    ],
  },

  // 3. BUSTLING MARKET (China) — Bright G-Pentatonic Martial Arts Dance-Rock!
  market: {
    tempo: 158,
    rootMidi: 43, // G2
    leadTimbre: 'koto',
    drumStyle: 'oriental',
    lead: pat([
      12, _, 14, 16, 19, _, 16, 14, 12, _, 9, _, 7, _, _, _,
      9, _, 12, _, 14, _, 16, 14, 12, _, 9, _, 14, _, _, _,
      19, _, 19, 21, 19, _, 16, 14, 16, _, 14, 12, 9, _, 12, _,
      14, _, 16, _, 19, _, 16, 14, 12, _, _, _, 19, _, _, _,
    ]),
    leadHold: [],
    arp: pat([
      0, 7, 9, 12, 14, 12, 9, 7, 2, 9, 12, 14, 16, 14, 12, 9,
      4, 7, 12, 16, 19, 16, 12, 7, 2, 7, 9, 14, 16, 14, 9, 7,
      5, 9, 12, 17, 19, 17, 12, 9, 7, 11, 14, 19, 21, 19, 14, 11,
      4, 9, 12, 16, 2, 7, 9, 14, 7, 12, 14, 19, 14, 12, 9, 7,
    ]),
    bass: pat([
      0, _, 12, _, 0, 7, 9, _, 2, _, 14, _, 2, 9, 7, _,
      4, _, 16, _, 4, 12, 9, _, 2, _, 14, _, 7, 9, 12, 14,
      5, _, 17, _, 5, 12, 9, _, 7, _, 19, _, 7, 14, 12, _,
      4, _, 16, 12, 2, _, 14, 9, 7, _, 7, 9, 12, _, 14, _,
    ]),
    chords: [
      [0, 4, 7],
      [2, 7, 9],
      [4, 7, 12],
      [2, 7, 11],
      [5, 9, 12],
      [7, 11, 14],
      [4, 9, 12],
      [7, 12, 14],
    ],
  },

  // 4. SUNSET TEMPLE (Thailand / Boss) — Menacing E-Harmonic-Minor / Phrygian Boss Rock!
  temple: {
    tempo: 154,
    rootMidi: 40, // E2
    leadTimbre: 'guitar',
    drumStyle: 'boss',
    lead: pat([
      12, _, 13, _, 16, _, 13, 12, 11, _, 12, _, 13, _, _, _,
      16, _, 19, _, 20, _, 19, 16, 15, _, 16, _, 12, _, _, _,
      20, _, 19, _, 16, _, 13, _, 16, _, 13, 12, 11, _, 12, _,
      13, _, 16, _, 19, _, 20, 19, 23, _, _, _, 24, _, _, _,
    ]),
    leadHold: [],
    arp: pat([
      0, 7, 12, 13, 0, 7, 12, 13, 1, 8, 13, 16, 1, 8, 13, 16,
      0, 7, 11, 16, 0, 7, 11, 16, -1, 6, 11, 15, -1, 6, 11, 15,
      5, 8, 12, 17, 5, 8, 12, 17, 3, 7, 12, 15, 3, 7, 12, 15,
      1, 5, 8, 13, 1, 5, 8, 13, -1, 6, 11, 15, 11, 15, 19, 23,
    ]),
    bass: pat([
      0, 0, 0, 12, 0, 0, 1, 0, 1, 1, 1, 13, 1, 1, 0, -1,
      0, 0, 0, 12, 0, 3, 5, 7, -1, -1, 11, -1, -1, 3, 6, 11,
      5, 5, 17, 5, 5, 5, 13, 5, 3, 3, 15, 3, 3, 1, 0, -1,
      1, 1, 13, 1, 1, 5, 8, 13, -1, -1, 11, -1, 11, 10, 8, 7,
    ]),
    chords: [
      [0, 4, 7],
      [1, 5, 8],
      [0, 3, 7],
      [-1, 3, 6],
      [5, 8, 12],
      [3, 7, 10],
      [1, 5, 8],
      [-1, 3, 6],
    ],
  },

  // 5. CHARACTER SELECT — Upbeat Funky C-Minor Arcade Select Groove!
  select: {
    tempo: 134,
    rootMidi: 36, // C2
    leadTimbre: 'brass',
    drumStyle: 'funk',
    lead: pat([
      12, _, _, 15, _, 17, 19, _, 17, _, 15, _, 12, _, _, _,
      10, _, _, 12, _, 15, 17, _, 15, _, 12, _, 10, _, _, _,
      12, _, 15, _, 17, _, 19, 22, 19, _, 17, _, 15, _, 17, _,
      19, _, _, 17, _, 15, 12, _, 14, _, 15, _, 19, _, _, _,
    ]),
    leadHold: [],
    arp: pat([
      0, 7, 10, 15, _, 7, 10, 15, 5, 10, 12, 17, _, 10, 12, 17,
      3, 7, 10, 15, _, 7, 10, 15, 2, 7, 10, 14, _, 7, 11, 14,
      0, 7, 10, 15, _, 7, 10, 15, 5, 10, 12, 17, _, 10, 12, 17,
      3, 7, 10, 15, 5, 8, 12, 17, 7, 11, 14, 19, _, 11, 14, 19,
    ]),
    bass: pat([
      0, _, 0, 12, _, 10, 0, _, 5, _, 5, 17, _, 15, 5, _,
      3, _, 3, 15, _, 12, 3, _, 2, _, 2, 14, 7, _, 10, 11,
      0, _, 0, 12, _, 10, 0, _, 5, _, 5, 17, _, 15, 7, _,
      3, _, 3, 15, 5, _, 5, 17, 7, _, 7, 19, 10, 12, 14, 15,
    ]),
    chords: [
      [0, 3, 7, 10],
      [5, 8, 12, 15],
      [3, 7, 10, 14],
      [2, 5, 7, 11],
      [0, 3, 7, 10],
      [5, 8, 12, 15],
      [3, 7, 10, 14],
      [7, 11, 14, 17],
    ],
  },

  // 6. CHINESE SHADOW PUPPETRY OPERA (皮影戏武场) — D-Pentatonic Banhu/Erhu + Pipa + Luogu Percussion!
  shadow_opera: {
    tempo: 152,
    rootMidi: 38, // D2 -> heroic Yu/Shang Chinese pentatonic (0, 2, 5, 7, 9, 12, 14, 17, 19)
    leadTimbre: 'erhu',
    drumStyle: 'shadow_opera',
    // Urgent Qinqiang / Beijing Opera martial melody with expressive leaps & cadences!
    lead: pat([
      12, _, 14, 17, 19, _, 17, 14, 12, _, 9, _, 7, _, _, _,
      9, _, 12, _, 14, _, 17, 14, 12, _, 9, 7, 5, _, _, _,
      19, _, 19, 21, 19, _, 17, 14, 17, _, 14, 12, 9, _, 12, _,
      14, _, 17, _, 19, _, 21, 19, 17, _, 14, _, 12, _, _, _,
    ]),
    leadHold: [],
    // Sparkling Pipa / Sanxian rapid pentatonic counter-plucks
    arp: pat([
      0, 7, 12, 14, 17, 14, 12, 7, 5, 9, 12, 17, 14, 12, 9, 5,
      2, 7, 9, 14, 17, 14, 9, 7, 0, 5, 7, 12, 14, 12, 7, 5,
      7, 12, 14, 19, 21, 19, 14, 12, 5, 9, 14, 17, 19, 17, 14, 9,
      2, 7, 12, 14, 5, 9, 14, 17, 7, 12, 14, 19, 14, 12, 7, 5,
    ]),
    // Low bowed Gehu & resonant Dagu harmonic pedal
    bass: pat([
      0, _, 7, _, 0, _, 12, 7, 5, _, 12, _, 5, _, 9, 7,
      2, _, 9, _, 2, _, 14, 9, 0, _, 7, _, 0, 2, 5, 7,
      7, _, 14, _, 7, _, 12, 9, 5, _, 12, _, 5, _, 7, 9,
      2, _, 9, 7, 5, _, 12, 9, 7, _, 14, _, 12, 9, 7, 5,
    ]),
    // Open fifth & quartal Chinese guzheng/sheng drones (no Western triads!)
    chords: [
      [0, 7, 12],
      [5, 12, 17],
      [2, 7, 14],
      [0, 7, 12],
      [7, 12, 19],
      [5, 12, 14],
      [2, 9, 14],
      [7, 14, 19],
    ],
  },
};

class ArcadeSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private sfxBus: GainNode | null = null;
  private crunchBus: GainNode | null = null;
  private bgmBus: GainNode | null = null;
  private reverbSend: GainNode | null = null;
  private whiteNoiseBuf: AudioBuffer | null = null;
  private pinkNoiseBuf: AudioBuffer | null = null;

  private sfxEnabled = true;
  private bgmEnabled = true;

  // Lookahead sequencer state
  private schedulerId: number | null = null;
  private nextStepTime = 0;
  private bgmStep = 0;
  private activeTrackId: BgmTrackId = 'suzaku';
  private panicMode = false;
  private shadowMode = false;
  private bgmPlaying = false;
  private bgmDuckTimeout: number | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.initMasterChain(this.ctx);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private initMasterChain(ctx: AudioContext): void {
    // 1. Dynamics Compressor for punchy, zero-clipping arcade cabinet loudness
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.setValueAtTime(-14, ctx.currentTime);
    comp.knee.setValueAtTime(14, ctx.currentTime);
    comp.ratio.setValueAtTime(4.5, ctx.currentTime);
    comp.attack.setValueAtTime(0.004, ctx.currentTime);
    comp.release.setValueAtTime(0.14, ctx.currentTime);
    comp.connect(ctx.destination);
    this.compressor = comp;

    // 2. Master Gain
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.92, ctx.currentTime);
    master.connect(comp);
    this.masterGain = master;

    // 3. Procedural Stereo Arcade Hall Reverb (QSound spatial depth!)
    const reverbLen = Math.floor(ctx.sampleRate * 1.15);
    const impulse = ctx.createBuffer(2, reverbLen, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < reverbLen; i++) {
        const decay = Math.pow(1 - i / reverbLen, 2.75);
        // Subtle stereo decorrelation + early reflection density
        const early = i < ctx.sampleRate * 0.028 ? 0.55 : 1.0;
        data[i] = (Math.random() * 2 - 1) * decay * early;
      }
    }
    const convolver = ctx.createConvolver();
    convolver.buffer = impulse;

    const revHp = ctx.createBiquadFilter();
    revHp.type = 'highpass';
    revHp.frequency.setValueAtTime(280, ctx.currentTime);
    const revLp = ctx.createBiquadFilter();
    revLp.type = 'lowpass';
    revLp.frequency.setValueAtTime(4600, ctx.currentTime);

    const revGain = ctx.createGain();
    revGain.gain.setValueAtTime(0.32, ctx.currentTime);

    const revSend = ctx.createGain();
    revSend.gain.setValueAtTime(1.0, ctx.currentTime);
    revSend.connect(convolver);
    convolver.connect(revHp);
    revHp.connect(revLp);
    revLp.connect(revGain);
    revGain.connect(master);
    this.reverbSend = revSend;

    // 4. Clean SFX Bus
    const sfx = ctx.createGain();
    sfx.gain.setValueAtTime(0.95, ctx.currentTime);
    sfx.connect(master);
    this.sfxBus = sfx;

    // 5. Saturated Crunch Bus (warm analog arcade speaker punch for heavy hits & slams!)
    const shaper = ctx.createWaveShaper();
    const curve = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) {
      const x = (i * 2) / 1024 - 1;
      curve[i] = Math.tanh(x * 2.6);
    }
    shaper.curve = curve;
    shaper.oversample = '2x';

    const crunchLp = ctx.createBiquadFilter();
    crunchLp.type = 'lowpass';
    crunchLp.frequency.setValueAtTime(5600, ctx.currentTime);

    const crunch = ctx.createGain();
    crunch.gain.setValueAtTime(0.92, ctx.currentTime);
    crunch.connect(shaper);
    shaper.connect(crunchLp);
    crunchLp.connect(sfx);
    this.crunchBus = crunch;

    // 6. BGM Bus with warm low-end cabinet contour + dynamic ducking
    const bgmShelf = ctx.createBiquadFilter();
    bgmShelf.type = 'lowshelf';
    bgmShelf.frequency.setValueAtTime(120, ctx.currentTime);
    bgmShelf.gain.setValueAtTime(2.5, ctx.currentTime);

    const bgm = ctx.createGain();
    bgm.gain.setValueAtTime(0.68, ctx.currentTime);
    bgm.connect(bgmShelf);
    bgmShelf.connect(master);
    this.bgmBus = bgm;

    // 7. Pre-generate White & Pink Noise Buffers (zero allocation during combat!)
    const noiseLen = Math.floor(ctx.sampleRate * 2.0);
    const white = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
    const pink = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
    const wData = white.getChannelData(0);
    const pData = pink.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;
    for (let i = 0; i < noiseLen; i++) {
      const w = Math.random() * 2 - 1;
      wData[i] = w;
      b0 = 0.99886 * b0 + w * 0.0555179;
      b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.96900 * b2 + w * 0.1538520;
      b3 = 0.86650 * b3 + w * 0.3104856;
      b4 = 0.55000 * b4 + w * 0.5329522;
      b5 = -0.7616 * b5 - w * 0.0168980;
      pData[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11));
      b6 = w * 0.115926;
    }
    this.whiteNoiseBuf = white;
    this.pinkNoiseBuf = pink;
  }

  public unlock(): void {
    this.ensureContext();
  }

  public setSfxEnabled(enabled: boolean): void {
    this.sfxEnabled = enabled;
    if (!enabled && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }
    }
  }

  public setBgmEnabled(enabled: boolean): void {
    this.bgmEnabled = enabled;
    if (!enabled) {
      this.stopBgm();
    } else if (!this.bgmPlaying) {
      this.startStageBgm(this.activeTrackId);
    }
  }

  public isSfxEnabled(): boolean {
    return this.sfxEnabled;
  }

  public isBgmEnabled(): boolean {
    return this.bgmEnabled;
  }

  // Smoothly duck BGM during Super Flash, K.O., and Victory Fanfare
  public duckBgm(durationMs: number, level = 0.24): void {
    const ctx = this.ctx;
    if (!ctx || !this.bgmBus) return;
    const now = ctx.currentTime;
    this.bgmBus.gain.cancelScheduledValues(now);
    this.bgmBus.gain.setValueAtTime(this.bgmBus.gain.value, now);
    this.bgmBus.gain.linearRampToValueAtTime(level, now + 0.04);

    if (this.bgmDuckTimeout !== null) {
      window.clearTimeout(this.bgmDuckTimeout);
    }
    this.bgmDuckTimeout = window.setTimeout(() => {
      if (!this.ctx || !this.bgmBus) return;
      const t = this.ctx.currentTime;
      this.bgmBus.gain.cancelScheduledValues(t);
      this.bgmBus.gain.setValueAtTime(this.bgmBus.gain.value, t);
      this.bgmBus.gain.linearRampToValueAtTime(0.68, t + 0.45);
      this.bgmDuckTimeout = null;
    }, durationMs);
  }

  // Classic SF2 Low-HP / Low-Timer Music Speedup (1.20x tempo!)
  public setPanicMode(active: boolean): void {
    this.panicMode = active;
  }

  public setShadowMode(active: boolean): void {
    this.shadowMode = active;
  }

  // Traditional Chinese Opera Gong (大锣/小锣) with signature metallic pitch-bend shimmer!
  private playOperaGong(
    time: number,
    baseFreq = 260,
    bendRatio = 0.88,
    duration = 0.72,
    volume = 0.2,
    dest?: AudioNode
  ): void {
    const out = dest ?? this.sfxBus;
    if (!this.ctx || !out) return;
    this.playFmTone({
      time,
      freqStart: baseFreq,
      freqEnd: baseFreq * bendRatio,
      duration,
      carrierType: 'triangle',
      modRatio: 2.76,
      modIndexStart: baseFreq * 2.4,
      modIndexEnd: baseFreq * 0.35,
      filterFreq: 4200,
      volume,
      attack: 0.004,
      reverb: 0.55,
      dest: out,
    });
    this.playFilteredNoise({
      time,
      duration: duration * 0.45,
      volume: volume * 0.55,
      filterType: 'bandpass',
      freqStart: baseFreq * 5.2,
      freqEnd: baseFreq * 2.6,
      q: 2.4,
      reverb: 0.5,
      dest: out,
    });
  }

  // Crisp Bangu / Bangzi (板鼓/梆子) hardwood shadow-theater clapper!
  private playWoodClapper(time: number, pitch = 1580, volume = 0.16, dest?: AudioNode): void {
    const out = dest ?? this.sfxBus;
    if (!this.ctx || !out) return;
    this.playFmTone({
      time,
      freqStart: pitch,
      freqEnd: pitch * 0.82,
      duration: 0.048,
      carrierType: 'triangle',
      modRatio: 2.41,
      modIndexStart: 520,
      modIndexEnd: 20,
      filterFreq: 5200,
      volume,
      attack: 0.001,
      reverb: 0.24,
      dest: out,
    });
  }

  // Optional Arcade Announcer Voice (English arcade cadence via Web Speech API; silent-safe fallback)
  private speakAnnouncer(text: string, pitch = 0.78, rate = 1.12, volume = 0.78): void {
    if (!this.sfxEnabled || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return;
    }
    try {
      const synth = window.speechSynthesis;
      synth.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'en-US';
      utter.pitch = pitch;
      utter.rate = rate;
      utter.volume = volume;
      const voices = synth.getVoices();
      const preferred =
        voices.find((v) => /en[-_]US/i.test(v.lang) && /(male|david|alex|google us|daniel|mark)/i.test(v.name)) ||
        voices.find((v) => /en[-_]/i.test(v.lang));
      if (preferred) utter.voice = preferred;
      synth.speak(utter);
    } catch {
      // SpeechSynthesis may be blocked in headless/restricted environments
    }
  }

  // Core 2-Operator YM2151 FM Voice Helper
  private playFmTone(opts: {
    time?: number;
    freqStart: number;
    freqEnd?: number;
    duration: number;
    carrierType?: OscillatorType;
    modRatio?: number;
    modIndexStart?: number;
    modIndexEnd?: number;
    volume: number;
    attack?: number;
    filterFreq?: number;
    filterQ?: number;
    pan?: number;
    reverb?: number;
    dest: AudioNode;
    vibratoHz?: number;
    vibratoCents?: number;
  }): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const now = opts.time ?? ctx.currentTime;
    const dur = Math.max(0.02, opts.duration);
    const atk = opts.attack ?? 0.006;

    const carrier = ctx.createOscillator();
    carrier.type = opts.carrierType ?? 'sawtooth';
    carrier.frequency.setValueAtTime(Math.max(20, opts.freqStart), now);
    if (opts.freqEnd && opts.freqEnd !== opts.freqStart) {
      carrier.frequency.exponentialRampToValueAtTime(Math.max(20, opts.freqEnd), now + dur);
    }

    // Optional FM modulator for genuine YM2151 metallic/brass/slap richness
    let mod: OscillatorNode | null = null;
    if (opts.modIndexStart && opts.modIndexStart > 0) {
      mod = ctx.createOscillator();
      mod.type = 'sine';
      const ratio = opts.modRatio ?? 2;
      mod.frequency.setValueAtTime(Math.max(20, opts.freqStart * ratio), now);
      if (opts.freqEnd && opts.freqEnd !== opts.freqStart) {
        mod.frequency.exponentialRampToValueAtTime(Math.max(20, opts.freqEnd * ratio), now + dur);
      }
      const modGain = ctx.createGain();
      modGain.gain.setValueAtTime(opts.modIndexStart, now);
      modGain.gain.exponentialRampToValueAtTime(
        Math.max(0.5, opts.modIndexEnd ?? opts.modIndexStart * 0.15),
        now + dur
      );
      mod.connect(modGain);
      modGain.connect(carrier.frequency);
      mod.start(now);
      mod.stop(now + dur + 0.03);
    }

    // Optional delayed vibrato for singing FM brass leads
    if (opts.vibratoHz && opts.vibratoCents && dur > 0.14) {
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.setValueAtTime(opts.vibratoHz, now);
      lfoGain.gain.setValueAtTime(0, now);
      lfoGain.gain.linearRampToValueAtTime(opts.vibratoCents, now + Math.min(0.14, dur * 0.5));
      lfo.connect(lfoGain);
      lfoGain.connect(carrier.detune);
      lfo.start(now);
      lfo.stop(now + dur + 0.03);
    }

    let tail: AudioNode = carrier;

    if (opts.filterFreq) {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.Q.setValueAtTime(opts.filterQ ?? 1.5, now);
      filter.frequency.setValueAtTime(Math.min(18000, opts.filterFreq * 1.65), now);
      filter.frequency.exponentialRampToValueAtTime(Math.max(120, opts.filterFreq), now + dur * 0.65);
      tail.connect(filter);
      tail = filter;
    }

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(opts.volume, now + atk);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    tail.connect(gain);
    tail = gain;

    if (opts.pan && typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(opts.pan, now);
      tail.connect(panner);
      tail = panner;
    }

    tail.connect(opts.dest);

    if (opts.reverb && opts.reverb > 0 && this.reverbSend) {
      const send = ctx.createGain();
      send.gain.setValueAtTime(opts.reverb, now);
      tail.connect(send);
      send.connect(this.reverbSend);
    }

    carrier.start(now);
    carrier.stop(now + dur + 0.03);
  }

  private playFilteredNoise(opts: {
    time?: number;
    duration: number;
    volume: number;
    pink?: boolean;
    filterType?: BiquadFilterType;
    freqStart: number;
    freqEnd?: number;
    q?: number;
    reverb?: number;
    pan?: number;
    dest: AudioNode;
  }): void {
    const ctx = this.ctx;
    const buf = opts.pink ? this.pinkNoiseBuf : this.whiteNoiseBuf;
    if (!ctx || !buf) return;

    const now = opts.time ?? ctx.currentTime;
    const dur = Math.max(0.015, opts.duration);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const offset = Math.random() * Math.max(0.01, buf.duration - dur - 0.05);

    const filter = ctx.createBiquadFilter();
    filter.type = opts.filterType ?? 'bandpass';
    filter.Q.setValueAtTime(opts.q ?? 1.2, now);
    filter.frequency.setValueAtTime(Math.max(40, opts.freqStart), now);
    if (opts.freqEnd && opts.freqEnd !== opts.freqStart) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, opts.freqEnd), now + dur);
    }

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(opts.volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(filter);
    filter.connect(gain);

    let out: AudioNode = gain;
    if (opts.pan && typeof ctx.createStereoPanner === 'function') {
      const p = ctx.createStereoPanner();
      p.pan.setValueAtTime(opts.pan, now);
      out.connect(p);
      out = p;
    }

    out.connect(opts.dest);
    if (opts.reverb && opts.reverb > 0 && this.reverbSend) {
      const send = ctx.createGain();
      send.gain.setValueAtTime(opts.reverb, now);
      out.connect(send);
      send.connect(this.reverbSend);
    }

    src.start(now, offset, dur + 0.02);
  }

  // ==================== UI & MENU SFX ====================

  public menuMove(): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const t = ctx.currentTime;
    this.playFmTone({
      time: t,
      freqStart: 680,
      freqEnd: 940,
      duration: 0.055,
      carrierType: 'triangle',
      modRatio: 2,
      modIndexStart: 180,
      volume: 0.14,
      reverb: 0.15,
      dest: this.sfxBus,
    });
  }

  public menuConfirm(): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const t = ctx.currentTime;
    [523.25, 659.25, 1046.5].forEach((freq, i) => {
      this.playFmTone({
        time: t + i * 0.045,
        freqStart: freq,
        duration: i === 2 ? 0.24 : 0.1,
        carrierType: 'sawtooth',
        modRatio: 2,
        modIndexStart: 220,
        filterFreq: 3200,
        volume: 0.13,
        reverb: 0.28,
        dest: this.sfxBus!,
      });
    });
  }

  public fighterSelect(enName: string): void {
    this.menuConfirm();
    this.speakAnnouncer(enName, 0.85, 1.05, 0.72);
  }

  public coinInsert(): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const t = ctx.currentTime;
    // Authentic Japanese arcade B5 -> E6 bell chime + coin clink
    this.playFilteredNoise({
      time: t,
      duration: 0.04,
      volume: 0.14,
      filterType: 'highpass',
      freqStart: 4200,
      dest: this.sfxBus,
    });
    this.playFmTone({
      time: t,
      freqStart: 987.77,
      duration: 0.1,
      carrierType: 'sine',
      modRatio: 2.5,
      modIndexStart: 320,
      volume: 0.18,
      reverb: 0.25,
      dest: this.sfxBus,
    });
    this.playFmTone({
      time: t + 0.085,
      freqStart: 1318.51,
      duration: 0.42,
      carrierType: 'sine',
      modRatio: 2.5,
      modIndexStart: 380,
      modIndexEnd: 12,
      volume: 0.2,
      reverb: 0.4,
      dest: this.sfxBus,
    });
  }

  // ==================== COMBAT SFX ====================

  public whoosh(heavy = false): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const t = ctx.currentTime;
    this.playFilteredNoise({
      time: t,
      duration: heavy ? 0.16 : 0.09,
      volume: heavy ? 0.26 : 0.15,
      pink: true,
      filterType: 'bandpass',
      freqStart: heavy ? 1900 : 3200,
      freqEnd: heavy ? 340 : 950,
      q: 1.8,
      reverb: 0.12,
      dest: this.sfxBus,
    });
    this.playFmTone({
      time: t,
      freqStart: heavy ? 220 : 380,
      freqEnd: heavy ? 68 : 160,
      duration: heavy ? 0.13 : 0.07,
      carrierType: 'triangle',
      volume: heavy ? 0.12 : 0.07,
      dest: this.sfxBus,
    });
  }

  public hit(heavy = false, variant: HitSfxVariant = 'normal'): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus || !this.crunchBus) return;
    const t = ctx.currentTime;

    // Layer 1: Meaty Capcom Sub-Thump Body (routed through warm saturation!)
    this.playFmTone({
      time: t,
      freqStart: heavy ? 158 : 235,
      freqEnd: heavy ? 34 : 68,
      duration: heavy ? 0.2 : 0.1,
      carrierType: 'triangle',
      modRatio: 1.5,
      modIndexStart: heavy ? 140 : 75,
      volume: heavy ? 0.42 : 0.26,
      attack: 0.002,
      reverb: heavy ? 0.22 : 0.08,
      dest: this.crunchBus,
    });

    // Layer 2: Punchy Mid-Range Slap / Crunch Transient
    this.playFilteredNoise({
      time: t,
      duration: heavy ? 0.17 : 0.085,
      volume: heavy ? 0.46 : 0.28,
      pink: true,
      filterType: 'bandpass',
      freqStart: heavy ? 1350 : 2100,
      freqEnd: heavy ? 320 : 780,
      q: 0.9,
      reverb: heavy ? 0.25 : 0.1,
      dest: this.crunchBus,
    });

    // Layer 3: Crisp High-Frequency Bone/Leather Crack
    this.playFilteredNoise({
      time: t,
      duration: heavy ? 0.065 : 0.038,
      volume: heavy ? 0.34 : 0.2,
      filterType: 'highpass',
      freqStart: 2400,
      dest: this.sfxBus,
    });

    // Layer 4: Extra sub-bass boom on Heavy Punches / Kicks / Sweeps / Specials
    if (heavy) {
      this.playFmTone({
        time: t,
        freqStart: 96,
        freqEnd: 28,
        duration: 0.24,
        carrierType: 'sine',
        volume: 0.38,
        attack: 0.003,
        dest: this.crunchBus,
      });
    }

    // Shadow Puppetry Mode: authentic Bangu wood clapper + Xiao Luo gong accent on strikes!
    if (this.shadowMode) {
      this.playWoodClapper(t, heavy ? 1320 : 1720, heavy ? 0.22 : 0.14, this.sfxBus);
      if (heavy) {
        this.playOperaGong(t + 0.01, 440, 1.12, 0.28, 0.14, this.sfxBus);
      }
    }

    // Special Element Overlays (Fire / Electric / Claw / Sonic Slash)
    if (variant === 'fire') {
      this.playFilteredNoise({
        time: t + 0.01,
        duration: 0.28,
        volume: 0.34,
        pink: true,
        filterType: 'bandpass',
        freqStart: 920,
        freqEnd: 240,
        q: 1.6,
        reverb: 0.42,
        dest: this.crunchBus,
      });
    } else if (variant === 'electric') {
      this.playFmTone({
        time: t,
        freqStart: 540,
        freqEnd: 1120,
        duration: 0.16,
        carrierType: 'sawtooth',
        modRatio: 7.3,
        modIndexStart: 1400,
        filterFreq: 4200,
        volume: 0.22,
        reverb: 0.3,
        dest: this.sfxBus,
      });
    } else if (variant === 'claw') {
      this.playFmTone({
        time: t,
        freqStart: 2400,
        freqEnd: 980,
        duration: 0.13,
        carrierType: 'sine',
        modRatio: 1.414,
        modIndexStart: 1200,
        volume: 0.22,
        reverb: 0.32,
        dest: this.sfxBus,
      });
    } else if (variant === 'slash') {
      this.playFilteredNoise({
        time: t,
        duration: 0.14,
        volume: 0.3,
        filterType: 'bandpass',
        freqStart: 3800,
        freqEnd: 1100,
        q: 2.8,
        reverb: 0.28,
        dest: this.sfxBus,
      });
    }
  }

  public block(): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const t = ctx.currentTime;
    // Crisp CPS-2 metallic guard clang + tight wood-knock
    this.playFmTone({
      time: t,
      freqStart: 880,
      freqEnd: 520,
      duration: 0.095,
      carrierType: 'triangle',
      modRatio: 2.75,
      modIndexStart: 620,
      modIndexEnd: 40,
      volume: 0.22,
      attack: 0.002,
      reverb: 0.22,
      dest: this.sfxBus,
    });
    this.playFmTone({
      time: t,
      freqStart: 220,
      freqEnd: 95,
      duration: 0.065,
      carrierType: 'triangle',
      volume: 0.2,
      attack: 0.002,
      dest: this.sfxBus,
    });
    this.playFilteredNoise({
      time: t,
      duration: 0.055,
      volume: 0.2,
      filterType: 'highpass',
      freqStart: 2600,
      reverb: 0.16,
      dest: this.sfxBus,
    });
    if (this.shadowMode) {
      this.playWoodClapper(t, 2050, 0.18, this.sfxBus);
    }
  }

  public grab(): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus || !this.crunchBus) return;
    const t = ctx.currentTime;
    // Unmistakable collar-snatch + arcade clinch lock chime
    this.playFilteredNoise({
      time: t,
      duration: 0.09,
      volume: 0.32,
      pink: true,
      filterType: 'bandpass',
      freqStart: 1400,
      freqEnd: 480,
      q: 1.4,
      dest: this.crunchBus,
    });
    this.playFmTone({
      time: t,
      freqStart: 420,
      freqEnd: 840,
      duration: 0.08,
      carrierType: 'triangle',
      modRatio: 2,
      modIndexStart: 240,
      volume: 0.22,
      reverb: 0.24,
      dest: this.sfxBus,
    });
    this.playFmTone({
      time: t + 0.045,
      freqStart: 660,
      freqEnd: 990,
      duration: 0.09,
      carrierType: 'sine',
      modRatio: 1.5,
      modIndexStart: 180,
      volume: 0.18,
      reverb: 0.28,
      dest: this.sfxBus,
    });
  }

  public throwTech(): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const t = ctx.currentTime;
    this.playFmTone({
      time: t,
      freqStart: 1180,
      freqEnd: 1760,
      duration: 0.14,
      carrierType: 'sine',
      modRatio: 2.5,
      modIndexStart: 520,
      volume: 0.22,
      reverb: 0.4,
      dest: this.sfxBus,
    });
    this.playFilteredNoise({
      time: t,
      duration: 0.12,
      volume: 0.22,
      filterType: 'highpass',
      freqStart: 2200,
      reverb: 0.3,
      dest: this.sfxBus,
    });
  }

  public slam(): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.crunchBus || !this.sfxBus) return;
    const t = ctx.currentTime;
    // Seismic earth-shattering ground slam for throws & piledrivers!
    this.playFmTone({
      time: t,
      freqStart: 145,
      freqEnd: 24,
      duration: 0.38,
      carrierType: 'sine',
      modRatio: 1.5,
      modIndexStart: 180,
      modIndexEnd: 10,
      volume: 0.52,
      attack: 0.002,
      reverb: 0.45,
      dest: this.crunchBus,
    });
    this.playFilteredNoise({
      time: t,
      duration: 0.34,
      volume: 0.5,
      pink: true,
      filterType: 'lowpass',
      freqStart: 1850,
      freqEnd: 160,
      q: 1.1,
      reverb: 0.48,
      dest: this.crunchBus,
    });
    // Floor stone crackle burst
    this.playFilteredNoise({
      time: t + 0.015,
      duration: 0.14,
      volume: 0.3,
      filterType: 'bandpass',
      freqStart: 2600,
      freqEnd: 900,
      q: 1.6,
      reverb: 0.3,
      dest: this.sfxBus,
    });
    if (this.shadowMode) {
      this.playOperaGong(t, 210, 0.84, 0.65, 0.24, this.sfxBus);
    }
  }

  public fireball(): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus || !this.crunchBus) return;
    const t = ctx.currentTime;
    // Plasma ki surge + resonant launch blast
    this.playFmTone({
      time: t,
      freqStart: 180,
      freqEnd: 620,
      duration: 0.22,
      carrierType: 'sawtooth',
      modRatio: 2,
      modIndexStart: 420,
      modIndexEnd: 80,
      filterFreq: 2600,
      volume: 0.22,
      reverb: 0.42,
      dest: this.crunchBus,
    });
    this.playFmTone({
      time: t + 0.07,
      freqStart: 390,
      freqEnd: 145,
      duration: 0.26,
      carrierType: 'triangle',
      modRatio: 3,
      modIndexStart: 280,
      filterFreq: 1800,
      volume: 0.2,
      reverb: 0.38,
      dest: this.sfxBus,
    });
    this.playFilteredNoise({
      time: t + 0.02,
      duration: 0.28,
      volume: 0.26,
      pink: true,
      filterType: 'bandpass',
      freqStart: 2200,
      freqEnd: 460,
      q: 1.8,
      reverb: 0.4,
      dest: this.sfxBus,
    });
  }

  public shoryuken(): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.crunchBus || !this.sfxBus) return;
    const t = ctx.currentTime;
    // Roaring ascending Dragon Punch flame & steel rise!
    this.playFmTone({
      time: t,
      freqStart: 175,
      freqEnd: 940,
      duration: 0.32,
      carrierType: 'sawtooth',
      modRatio: 2.5,
      modIndexStart: 560,
      modIndexEnd: 120,
      filterFreq: 3400,
      volume: 0.26,
      reverb: 0.45,
      dest: this.crunchBus,
    });
    this.playFilteredNoise({
      time: t,
      duration: 0.34,
      volume: 0.32,
      pink: true,
      filterType: 'bandpass',
      freqStart: 420,
      freqEnd: 2900,
      q: 1.5,
      reverb: 0.45,
      dest: this.crunchBus,
    });
  }

  public hurricane(): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const t = ctx.currentTime;
    const pan = (Math.random() - 0.5) * 0.7;
    this.playFilteredNoise({
      time: t,
      duration: 0.16,
      volume: 0.24,
      pink: true,
      filterType: 'bandpass',
      freqStart: 1750,
      freqEnd: 480,
      q: 2.2,
      pan,
      reverb: 0.25,
      dest: this.sfxBus,
    });
    this.playFmTone({
      time: t,
      freqStart: 280,
      freqEnd: 460,
      duration: 0.11,
      carrierType: 'triangle',
      modRatio: 2,
      modIndexStart: 140,
      volume: 0.14,
      pan,
      dest: this.sfxBus,
    });
  }

  public superFlash(): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus || !this.crunchBus) return;
    const t = ctx.currentTime;
    this.duckBgm(650, 0.16);

    // Iconic CPS-2 Super Combo Freeze Shimmering Arpeggio + Sub Boom!
    this.playFmTone({
      time: t,
      freqStart: 110,
      freqEnd: 32,
      duration: 0.42,
      carrierType: 'sine',
      volume: 0.46,
      reverb: 0.5,
      dest: this.crunchBus,
    });
    const sparkle = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98, 2093.0];
    sparkle.forEach((freq, idx) => {
      this.playFmTone({
        time: t + idx * 0.032,
        freqStart: freq,
        freqEnd: freq * 1.03,
        duration: 0.34,
        carrierType: 'sine',
        modRatio: 3,
        modIndexStart: 420,
        modIndexEnd: 20,
        volume: 0.18,
        pan: ((idx % 2 === 0 ? -1 : 1) * 0.55),
        reverb: 0.65,
        dest: this.sfxBus!,
      });
    });
    this.playFilteredNoise({
      time: t,
      duration: 0.4,
      volume: 0.26,
      filterType: 'bandpass',
      freqStart: 900,
      freqEnd: 6200,
      q: 1.4,
      reverb: 0.55,
      dest: this.sfxBus,
    });
  }

  public roundCall(roundNumber = 1): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (ctx && this.sfxBus) {
      const t = ctx.currentTime;
      if (this.shadowMode) {
        // Traditional Shadow Theater Opening: rapid Bangu clapper roll + Xiao Luo gong!
        [0, 0.07, 0.14, 0.21].forEach((offset, i) => {
          this.playWoodClapper(t + offset, 1480 + i * 95, 0.17, this.sfxBus!);
        });
        this.playOperaGong(t + 0.26, 390, 1.14, 0.52, 0.2, this.sfxBus);
      } else {
        // Dramatic FM brass herald stab
        [293.66, 440, 587.33].forEach((freq) => {
          this.playFmTone({
            time: t,
            freqStart: freq,
            duration: 0.22,
            carrierType: 'sawtooth',
            modRatio: 2,
            modIndexStart: 220,
            filterFreq: 2400,
            volume: 0.1,
            reverb: 0.4,
            dest: this.sfxBus!,
          });
        });
        [349.23, 523.25, 698.46].forEach((freq) => {
          this.playFmTone({
            time: t + 0.18,
            freqStart: freq,
            duration: 0.3,
            carrierType: 'sawtooth',
            modRatio: 2,
            modIndexStart: 260,
            filterFreq: 2800,
            volume: 0.11,
            reverb: 0.45,
            dest: this.sfxBus!,
          });
        });
      }
    }
    const label = roundNumber >= 3 ? 'Final Round!' : roundNumber === 2 ? 'Round Two!' : 'Round One!';
    this.speakAnnouncer(label, 0.76, 1.04, 0.82);
  }

  public fightCall(): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (ctx && this.sfxBus && this.crunchBus) {
      const t = ctx.currentTime;
      if (this.shadowMode) {
        // Dramatic Da Luo (大锣) + Nao Bo Cymbal crash to launch the shadow-puppet bout!
        this.playOperaGong(t, 225, 0.84, 0.82, 0.28, this.sfxBus);
        this.playWoodClapper(t, 1650, 0.22, this.sfxBus);
        this.playFilteredNoise({
          time: t,
          duration: 0.42,
          volume: 0.26,
          filterType: 'bandpass',
          freqStart: 4200,
          freqEnd: 2400,
          q: 1.2,
          reverb: 0.55,
          dest: this.sfxBus,
        });
      } else {
        // Explosive gong/crash + soaring brass power-chord!
        [440, 659.25, 880].forEach((freq) => {
          this.playFmTone({
            time: t,
            freqStart: freq,
            duration: 0.38,
            carrierType: 'sawtooth',
            modRatio: 2,
            modIndexStart: 320,
            filterFreq: 3400,
            volume: 0.13,
            reverb: 0.5,
            dest: this.sfxBus!,
          });
        });
        this.playFilteredNoise({
          time: t,
          duration: 0.34,
          volume: 0.22,
          filterType: 'highpass',
          freqStart: 3200,
          reverb: 0.5,
          dest: this.sfxBus,
        });
      }
      this.playFmTone({
        time: t,
        freqStart: 130,
        freqEnd: 44,
        duration: 0.22,
        carrierType: 'triangle',
        volume: 0.3,
        dest: this.crunchBus,
      });
    }
    this.speakAnnouncer('Fight!', 0.72, 1.18, 0.9);
  }

  public koImpact(isPerfect = false): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    this.duckBgm(2000, 0.15);
    if (ctx && this.crunchBus && this.sfxBus) {
      const t = ctx.currentTime;
      // Iconic Street Fighter II Slow-Mo Echoing K.O. Crash (4 decaying echoes!)
      const echoes = [
        { d: 0, v: 1.0 },
        { d: 0.18, v: 0.62 },
        { d: 0.36, v: 0.38 },
        { d: 0.54, v: 0.22 },
      ];
      for (const e of echoes) {
        this.playFmTone({
          time: t + e.d,
          freqStart: 168 * (0.94 + e.v * 0.06),
          freqEnd: 26,
          duration: 0.42,
          carrierType: 'sawtooth',
          modRatio: 1.5,
          modIndexStart: 240 * e.v,
          filterFreq: 1100,
          volume: 0.38 * e.v,
          reverb: 0.6,
          dest: this.crunchBus,
        });
        this.playFilteredNoise({
          time: t + e.d,
          duration: 0.32,
          volume: 0.4 * e.v,
          pink: true,
          filterType: 'lowpass',
          freqStart: 2200,
          freqEnd: 260,
          reverb: 0.6,
          dest: this.crunchBus,
        });
      }
      if (this.shadowMode) {
        this.playOperaGong(t, 185, 0.78, 1.25, 0.3, this.sfxBus);
      }
    }
    this.speakAnnouncer('K.O.!', 0.68, 0.96, 0.92);
  }

  public dizzyChime(): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const t = ctx.currentTime;
    const notes = [1174.66, 1479.98, 1760.0, 1479.98];
    notes.forEach((f, i) => {
      this.playFmTone({
        time: t + i * 0.065,
        freqStart: f,
        duration: 0.09,
        carrierType: 'sine',
        modRatio: 2,
        modIndexStart: 90,
        volume: 0.12,
        reverb: 0.35,
        dest: this.sfxBus!,
      });
    });
  }

  public victoryFanfare(isPerfect = false, announcement = 'You Win!'): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    this.duckBgm(2400, 0.14);
    if (ctx && this.sfxBus && this.crunchBus) {
      const t = ctx.currentTime;
      // Triumphant Capcom FM Brass Victory Fanfare + Snare Roll + Crash!
      const melody = [
        { d: 0.0, f: 523.25, len: 0.14 },
        { d: 0.13, f: 523.25, len: 0.12 },
        { d: 0.24, f: 523.25, len: 0.12 },
        { d: 0.36, f: 659.25, len: 0.24 },
        { d: 0.58, f: 587.33, len: 0.18 },
        { d: 0.76, f: 659.25, len: 0.18 },
        { d: 0.94, f: 783.99, len: 0.22 },
        { d: 1.16, f: 1046.5, len: 0.72 },
      ];
      melody.forEach((n, idx) => {
        const isFinal = idx === melody.length - 1;
        this.playFmTone({
          time: t + n.d,
          freqStart: n.f,
          duration: n.len,
          carrierType: 'sawtooth',
          modRatio: 2,
          modIndexStart: 280,
          modIndexEnd: 40,
          filterFreq: 3400,
          volume: isFinal ? 0.17 : 0.14,
          vibratoHz: isFinal ? 5.8 : 0,
          vibratoCents: isFinal ? 16 : 0,
          reverb: 0.52,
          dest: this.sfxBus!,
        });
      });

      // Harmonizing brass chord under final high C
      [261.63, 329.63, 392.0, 523.25].forEach((f) => {
        this.playFmTone({
          time: t + 1.16,
          freqStart: f,
          duration: 0.78,
          carrierType: 'sawtooth',
          modRatio: 1,
          modIndexStart: 120,
          filterFreq: 2200,
          volume: 0.09,
          reverb: 0.55,
          dest: this.sfxBus!,
        });
      });

      // Celebratory crash cymbal on finale
      this.playFilteredNoise({
        time: t + 1.16,
        duration: 0.65,
        volume: 0.18,
        filterType: 'highpass',
        freqStart: 4200,
        reverb: 0.55,
        dest: this.sfxBus,
      });
    }
    window.setTimeout(() => {
      this.speakAnnouncer(isPerfect ? `Perfect! ${announcement}` : announcement, 0.78, 1.02, 0.85);
    }, 380);
  }

  public defeatFanfare(): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    this.duckBgm(2200, 0.14);
    if (ctx && this.sfxBus) {
      const t = ctx.currentTime;
      // Classic dramatic minor-key descending arcade defeat brass jingle
      const notes = [
        { d: 0.0, f: 392.0, len: 0.22 },
        { d: 0.22, f: 369.99, len: 0.22 },
        { d: 0.44, f: 349.23, len: 0.24 },
        { d: 0.68, f: 311.13, len: 0.76 },
      ];
      notes.forEach((n, idx) => {
        const isFinal = idx === notes.length - 1;
        this.playFmTone({
          time: t + n.d,
          freqStart: n.f,
          freqEnd: isFinal ? n.f * 0.96 : n.f,
          duration: n.len,
          carrierType: 'sawtooth',
          modRatio: 1.5,
          modIndexStart: 220,
          modIndexEnd: 30,
          filterFreq: 1850,
          volume: isFinal ? 0.16 : 0.13,
          vibratoHz: isFinal ? 4.8 : 0,
          vibratoCents: isFinal ? 18 : 0,
          reverb: 0.55,
          dest: this.sfxBus!,
        });
      });
      // Somber low minor chord under final note
      [155.56, 185.0, 233.08].forEach((f) => {
        this.playFmTone({
          time: t + 0.68,
          freqStart: f,
          duration: 0.82,
          carrierType: 'triangle',
          modRatio: 1,
          modIndexStart: 90,
          filterFreq: 1100,
          volume: 0.1,
          reverb: 0.55,
          dest: this.sfxBus!,
        });
      });
    }
    window.setTimeout(() => {
      this.speakAnnouncer('You Lose!', 0.66, 0.94, 0.86);
    }, 340);
  }

  // ==================== LOOKAHEAD YM2151 FM BGM ENGINE ====================

  public startStageBgm(trackId: BgmTrackId): void {
    this.activeTrackId = trackId;
    this.panicMode = false;
    this.stopBgm();
    if (!this.bgmEnabled) return;

    const ctx = this.ensureContext();
    if (!ctx) return;

    this.bgmPlaying = true;
    this.bgmStep = 0;
    this.nextStepTime = ctx.currentTime + 0.06;

    // 25ms lookahead scheduler -> sample-accurate zero-jitter arcade rhythm!
    this.schedulerId = window.setInterval(() => {
      this.scheduleAhead();
    }, 25);
  }

  // Backwards-compatible overload used if tempo/scale are passed directly
  public startBgm(
    tempoOrStage: number | BgmTrackId = 'suzaku',
    _scale?: number[]
  ): void {
    if (typeof tempoOrStage === 'string') {
      this.startStageBgm(tempoOrStage);
      return;
    }
    this.startStageBgm(this.activeTrackId);
  }

  public stopBgm(): void {
    this.bgmPlaying = false;
    if (this.schedulerId !== null) {
      window.clearInterval(this.schedulerId);
      this.schedulerId = null;
    }
  }

  private scheduleAhead(): void {
    if (!this.bgmEnabled || !this.bgmPlaying || !this.ctx || !this.bgmBus) return;
    if (this.ctx.state !== 'running') return;

    const track = STAGE_TRACKS[this.activeTrackId] ?? STAGE_TRACKS.suzaku;
    const effectiveTempo = this.panicMode ? track.tempo * 1.2 : track.tempo;
    const secondsPer16th = 60 / effectiveTempo / 4;

    // Reset clock if tab was backgrounded so we don't burst-fire old steps
    if (this.nextStepTime < this.ctx.currentTime - 0.25) {
      this.nextStepTime = this.ctx.currentTime + 0.04;
    }

    const lookaheadSec = 0.13;
    while (this.nextStepTime < this.ctx.currentTime + lookaheadSec) {
      this.scheduleStep(track, this.bgmStep, this.nextStepTime, secondsPer16th);
      this.nextStepTime += secondsPer16th;
      this.bgmStep++;
    }
  }

  private scheduleStep(
    track: TrackDefinition,
    stepNum: number,
    time: number,
    stepSec: number
  ): void {
    if (!this.bgmBus) return;
    const idx = stepNum % 64;
    const barStep = idx % 16;
    const bar = Math.floor(idx / 16);

    // 1. FM Slap Bass (punchy YM2151 metallic slap attack + deep fundamental)
    const bassSemi = track.bass[idx];
    if (bassSemi !== null && bassSemi !== undefined) {
      const freq = midiToFreq(track.rootMidi + bassSemi);
      this.playFmTone({
        time,
        freqStart: freq,
        duration: stepSec * 1.45,
        carrierType: 'triangle',
        modRatio: 2,
        modIndexStart: 190,
        modIndexEnd: 12,
        filterFreq: 950,
        filterQ: 2.0,
        volume: 0.24,
        attack: 0.004,
        dest: this.bgmBus,
      });
    }

    // 2. Heroic FM Lead Melody (Brass / Guitar / Koto with vibrato + stereo hall!)
    const leadSemi = track.lead[idx];
    if (leadSemi !== null && leadSemi !== undefined) {
      // Measure sustain until next note so sustained phrases sing smoothly
      let holdSteps = 1;
      for (let look = 1; look <= 4; look++) {
        if (track.lead[(idx + look) % 64] === null) holdSteps++;
        else break;
      }
      const freq = midiToFreq(track.rootMidi + 24 + leadSemi);
      const isKoto = track.leadTimbre === 'koto';
      const isGuitar = track.leadTimbre === 'guitar';
      const isErhu = track.leadTimbre === 'erhu';
      this.playFmTone({
        time,
        freqStart: isErhu ? freq * 0.965 : freq,
        freqEnd: freq,
        duration: stepSec * holdSteps * (isKoto ? 0.95 : isErhu ? 1.12 : 1.05),
        carrierType: isKoto ? 'triangle' : 'sawtooth',
        modRatio: isErhu ? 1 : isKoto ? 3 : isGuitar ? 1.5 : 2,
        modIndexStart: isErhu ? 190 : isKoto ? 420 : isGuitar ? 340 : 240,
        modIndexEnd: isErhu ? 65 : isKoto ? 14 : 45,
        filterFreq: isErhu ? 2650 : isKoto ? 4200 : isGuitar ? 2800 : 3200,
        filterQ: isErhu ? 4.2 : 1.8,
        volume: isErhu ? 0.135 : isKoto ? 0.14 : 0.115,
        attack: isErhu ? 0.022 : isKoto ? 0.003 : 0.012,
        vibratoHz: isErhu ? 6.4 : holdSteps >= 3 ? 5.6 : 0,
        vibratoCents: isErhu ? 24 : holdSteps >= 3 ? 16 : 0,
        pan: -0.18,
        reverb: isErhu ? 0.44 : 0.36,
        dest: this.bgmBus,
      });
    }

    // 3. Stereo-Panned FM Arpeggio / Counter-Rhythm Pluck
    const arpSemi = track.arp[idx];
    if (arpSemi !== null && arpSemi !== undefined && (stepNum >= 16 || idx % 2 === 0)) {
      const freq = midiToFreq(track.rootMidi + 12 + arpSemi);
      this.playFmTone({
        time,
        freqStart: freq,
        duration: stepSec * 0.9,
        carrierType: 'triangle',
        modRatio: 2,
        modIndexStart: 120,
        modIndexEnd: 8,
        filterFreq: 2600,
        volume: 0.068,
        attack: 0.004,
        pan: 0.32,
        reverb: 0.24,
        dest: this.bgmBus,
      });
    }

    // 4. Warm FM Synth Brass Chord Stabs (on half-bar downbeats + syncopated accent!)
    if (barStep === 0 || barStep === 6 || (track.drumStyle === 'funk' && barStep === 10)) {
      const chordIdx = Math.floor(idx / 8) % track.chords.length;
      const chord = track.chords[chordIdx];
      const dur = barStep === 0 ? stepSec * 3.2 : stepSec * 1.6;
      chord.forEach((semi, ci) => {
        const freq = midiToFreq(track.rootMidi + 12 + semi);
        this.playFmTone({
          time,
          freqStart: freq,
          duration: dur,
          carrierType: 'sawtooth',
          modRatio: 1,
          modIndexStart: 85,
          modIndexEnd: 15,
          filterFreq: 1950,
          volume: 0.044,
          attack: 0.014,
          pan: (ci - 1) * 0.25,
          reverb: 0.32,
          dest: this.bgmBus!,
        });
      });
    }

    // 5. Authentic 1990s Arcade Drum Kit (Kick, Gated Reverb Snare, Crisp Hats, Crash, Bar-4 Toms!)
    this.scheduleDrumStep(track.drumStyle, bar, barStep, time, stepSec);
  }

  private scheduleDrumStep(
    style: TrackDefinition['drumStyle'],
    bar: number,
    barStep: number,
    time: number,
    _stepSec: number
  ): void {
    if (!this.bgmBus) return;

    // Dedicated Traditional Chinese Shadow-Puppet Opera Percussion Ensemble (武场锣鼓经!)
    if (style === 'shadow_opera') {
      // Bar 1 downbeat: Big Da Luo (大锣) + Nao Bo Cymbals!
      if (bar === 0 && barStep === 0) {
        this.playOperaGong(time, 230, 0.85, 0.68, 0.14, this.bgmBus);
        this.playFilteredNoise({
          time,
          duration: 0.36,
          volume: 0.14,
          filterType: 'bandpass',
          freqStart: 4400,
          freqEnd: 2600,
          q: 1.2,
          reverb: 0.42,
          pan: -0.22,
          dest: this.bgmBus,
        });
      }

      // Bar 4 dramatic rapid Bangzi/Bangu + Xiao Luo turnaround (紧打慢唱急急风!)
      if (bar === 3 && barStep >= 12) {
        this.playWoodClapper(time, 1480 + (barStep - 12) * 140, 0.16, this.bgmBus);
        if (barStep === 14) {
          this.playOperaGong(time, 420, 1.12, 0.24, 0.1, this.bgmBus);
        }
        return;
      }

      // Dagu (大鼓) deep war drum pulse
      if (barStep === 0 || barStep === 6 || barStep === 8 || barStep === 12) {
        this.playFmTone({
          time,
          freqStart: barStep === 0 ? 132 : 118,
          freqEnd: 46,
          duration: 0.18,
          carrierType: 'sine',
          modRatio: 1.5,
          modIndexStart: 55,
          volume: barStep === 0 ? 0.26 : 0.2,
          attack: 0.003,
          reverb: 0.26,
          dest: this.bgmBus,
        });
      }

      // Crisp Bangu (板鼓) hardwood clapper driving rhythm
      if (barStep === 2 || barStep === 4 || barStep === 10 || barStep === 12 || barStep === 14) {
        this.playWoodClapper(time, barStep % 4 === 0 ? 1560 : 1820, 0.125, this.bgmBus);
      }

      // Xiao Luo (小锣) bright rising shimmer on off-beats & Nao Bo (铙钹) splash on beat 3
      if (barStep === 8) {
        this.playFilteredNoise({
          time,
          duration: 0.16,
          volume: 0.12,
          filterType: 'bandpass',
          freqStart: 4600,
          freqEnd: 3100,
          q: 1.5,
          pan: 0.24,
          reverb: 0.34,
          dest: this.bgmBus,
        });
      } else if (barStep === 4 && bar % 2 === 1) {
        this.playOperaGong(time, 460, 1.1, 0.22, 0.085, this.bgmBus);
      }
      return;
    }

    // Bar 1 Crash Cymbal for big energetic section turnaround!
    if (bar === 0 && barStep === 0) {
      this.playFilteredNoise({
        time,
        duration: 0.62,
        volume: 0.14,
        filterType: 'highpass',
        freqStart: 4800,
        reverb: 0.45,
        pan: -0.25,
        dest: this.bgmBus,
      });
    }

    // Bar 4 Tom-Tom Fill (steps 12, 13, 14, 15) — pure Capcom arcade energy!
    if (bar === 3 && barStep >= 12) {
      const tomFreqs = [220, 185, 148, 118];
      const f = tomFreqs[barStep - 12];
      this.playFmTone({
        time,
        freqStart: f,
        freqEnd: f * 0.48,
        duration: 0.15,
        carrierType: 'triangle',
        modRatio: 1.5,
        modIndexStart: 90,
        volume: 0.22,
        reverb: 0.32,
        pan: (barStep - 13.5) * 0.28,
        dest: this.bgmBus,
      });
      return;
    }

    // Kick Patterns
    const isKick =
      style === 'boss'
        ? barStep === 0 || barStep === 3 || barStep === 6 || barStep === 8 || barStep === 10 || barStep === 14
        : style === 'funk'
          ? barStep === 0 || barStep === 6 || barStep === 8 || barStep === 11
          : barStep === 0 || barStep === 6 || barStep === 8 || barStep === 10;

    if (isKick) {
      this.playFmTone({
        time,
        freqStart: 152,
        freqEnd: 42,
        duration: 0.12,
        carrierType: 'sine',
        modRatio: 1.5,
        modIndexStart: 60,
        volume: 0.28,
        attack: 0.002,
        dest: this.bgmBus,
      });
      this.playFilteredNoise({
        time,
        duration: 0.018,
        volume: 0.11,
        filterType: 'bandpass',
        freqStart: 2200,
        dest: this.bgmBus,
      });
    }

    // Gated 1991 Arcade Snare on beats 2 & 4 (steps 4 & 12)
    if (barStep === 4 || barStep === 12) {
      this.playFmTone({
        time,
        freqStart: 205,
        freqEnd: 118,
        duration: 0.095,
        carrierType: 'triangle',
        volume: 0.18,
        attack: 0.002,
        reverb: 0.22,
        dest: this.bgmBus,
      });
      this.playFilteredNoise({
        time,
        duration: 0.14,
        volume: 0.22,
        filterType: 'bandpass',
        freqStart: 2400,
        freqEnd: 1400,
        q: 0.85,
        reverb: 0.42,
        dest: this.bgmBus,
      });
    }

    // Crisp Metallic Hi-Hats (accented 16ths + open hat on step 14!)
    const isOpenHat = barStep === 14;
    if (barStep % 2 === 0 || (style === 'funk' && barStep % 4 === 3)) {
      this.playFilteredNoise({
        time,
        duration: isOpenHat ? 0.15 : 0.036,
        volume: isOpenHat ? 0.1 : barStep % 4 === 2 ? 0.085 : 0.055,
        filterType: 'highpass',
        freqStart: isOpenHat ? 6200 : 7800,
        pan: 0.24,
        reverb: isOpenHat ? 0.2 : 0,
        dest: this.bgmBus,
      });
    }
  }
}

export const arcadeSound = new ArcadeSoundEngine();
