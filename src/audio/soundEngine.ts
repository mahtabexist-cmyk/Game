import { HANGOUT_ZONES, HangoutZone } from '../types/game';

/**
 * Hybrid Sound Engine for Chatgaiya Bond:
 * - Streams high-fidelity multi-station FM Radio & Zone Spatial Ambience (.wav)
 * - Generates crisp real-time Web Audio SFX (kettle, chai sip, smoke puff, rickshaw bell, carrom)
 * - Analyzes microphone input for proximity voice activity
 */

export interface RadioStationInfo {
  id: string;
  nameEn: string;
  nameBn: string;
  src: string;
}

export const RADIO_STATIONS: RadioStationInfo[] = [
  {
    id: 'baul_folk',
    nameEn: 'FM 92.4 Baul Folk',
    nameBn: 'এফএম ৯২.৪ বাউল ফোক',
    src: './assets/audio/station_baul_folk.wav',
  },
  {
    id: 'chatgaiya_lofi',
    nameEn: 'FM 98.0 Chatgaiya Lo-Fi',
    nameBn: 'এফএম ৯৮.০ চাটগাঁইয়া লো-ফাই',
    src: './assets/audio/station_chatgaiya_lofi.wav',
  },
  {
    id: 'rooftop_acoustic',
    nameEn: 'FM 101.2 Monsoon Acoustic',
    nameBn: 'এফএম ১০১.২ বৃষ্টির অ্যাকুস্টিক',
    src: './assets/audio/station_rooftop_acoustic.wav',
  },
  {
    id: 'bazaar_funk',
    nameEn: 'FM 104.6 Night Bazaar Beats',
    nameBn: 'এফএম ১০৪.৬ নাইট বাজার বিটস',
    src: './assets/audio/station_bazaar_funk.wav',
  },
  {
    id: 'river_breeze',
    nameEn: 'FM 107.8 Karnaphuli Bansuri',
    nameBn: 'এফএম ১০৭.৮ কর্ণফুলী বাঁশি',
    src: './assets/audio/station_river_breeze.wav',
  },
];

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private isMuted: boolean = false;
  private rainNode: AudioNode | null = null;
  private rainGain: GainNode | null = null;
  private radioGain: GainNode | null = null;
  private radioTimer: number | null = null;
  private isRadioPlaying: boolean = false;
  private currentStationIndex: number = 0;

  // High-fidelity HTML5 Audio streams for Radio Stations & Zone Ambience
  private radioAudio: HTMLAudioElement | null = null;
  private ambienceAudio: HTMLAudioElement | null = null;
  private currentAmbienceSrc: string = '';

  // Microphone analysis for proximity voice
  private micStream: MediaStream | null = null;
  private micAnalyser: AnalyserNode | null = null;
  private micDataArray: Uint8Array<ArrayBuffer> | null = null;

  public init() {
    if (!this.ctx) {
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.setValueAtTime(this.isMuted ? 0 : 0.7, this.ctx.currentTime);
        this.masterGain.connect(this.ctx.destination);
      } catch (e) {
        console.warn('Web Audio API not supported', e);
      }
    }
    if (!this.radioAudio && typeof Audio !== 'undefined') {
      this.radioAudio = new Audio();
      this.radioAudio.loop = true;
      this.radioAudio.preload = 'metadata';
      this.radioAudio.volume = 0.28;
    }
    if (!this.ambienceAudio && typeof Audio !== 'undefined') {
      this.ambienceAudio = new Audio();
      this.ambienceAudio.loop = true;
      this.ambienceAudio.preload = 'metadata';
      this.ambienceAudio.volume = 0.18;
    }
  }

  private ensureRunning() {
    if (!this.ctx) this.init();
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public setMute(muted: boolean) {
    this.isMuted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setValueAtTime(muted ? 0 : 0.7, this.ctx.currentTime);
    }
    if (this.radioAudio) this.radioAudio.muted = muted;
    if (this.ambienceAudio) this.ambienceAudio.muted = muted;
  }

  public toggleMute(): boolean {
    this.setMute(!this.isMuted);
    return this.isMuted;
  }

  public getMuted(): boolean {
    return this.isMuted;
  }

  public getStationIndex(): number {
    return this.currentStationIndex;
  }

  public getCurrentStation(): RadioStationInfo {
    return RADIO_STATIONS[this.currentStationIndex % RADIO_STATIONS.length];
  }

  public setRadioStation(index: number): RadioStationInfo {
    this.currentStationIndex = ((index % RADIO_STATIONS.length) + RADIO_STATIONS.length) % RADIO_STATIONS.length;
    if (this.isRadioPlaying) {
      this.playStationAudio();
    }
    return this.getCurrentStation();
  }

  public nextRadioStation(): RadioStationInfo {
    return this.setRadioStation(this.currentStationIndex + 1);
  }

  private playStationAudio() {
    this.init();
    const station = this.getCurrentStation();
    if (this.radioAudio) {
      const cleanRel = station.src.replace(/^\.\//, '');
      if (!this.radioAudio.src.endsWith(cleanRel)) {
        this.radioAudio.pause();
        this.radioAudio.src = station.src;
      }
      this.radioAudio.muted = this.isMuted;
      this.radioAudio
        .play()
        .then(() => {
          if (this.radioTimer !== null) {
            clearTimeout(this.radioTimer);
            this.radioTimer = null;
          }
        })
        .catch(() => {
          this.startSynthFallbackLoop();
        });
    } else {
      this.startSynthFallbackLoop();
    }
  }

  public setZoneAmbience(zone: HangoutZone) {
    this.init();
    const meta = HANGOUT_ZONES[zone];
    if (!meta || !this.ambienceAudio) return;
    if (this.currentAmbienceSrc === meta.ambienceTrack) return;
    this.currentAmbienceSrc = meta.ambienceTrack;
    this.ambienceAudio.pause();
    this.ambienceAudio.src = meta.ambienceTrack;
    this.ambienceAudio.muted = this.isMuted;
    this.ambienceAudio.play().catch(() => {});
  }

  public stopAmbience() {
    this.currentAmbienceSrc = '';
    if (this.ambienceAudio) {
      this.ambienceAudio.pause();
      this.ambienceAudio.removeAttribute('src');
    }
  }

  public playKettleSteam() {
    this.ensureRunning();
    if (!this.ctx || !this.masterGain || this.isMuted) return;

    const t = this.ctx.currentTime;
    const bufferSize = this.ctx.sampleRate * 1.5;
    const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      output[i] = Math.random() * 2 - 1;
    }

    const whiteNoise = this.ctx.createBufferSource();
    whiteNoise.buffer = noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(3200, t);
    filter.Q.setValueAtTime(4.0, t);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.01, t);
    gain.gain.exponentialRampToValueAtTime(0.15, t + 0.3);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 1.5);

    whiteNoise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    whiteNoise.start(t);
    whiteNoise.stop(t + 1.5);
  }

  public playChaiSip() {
    this.ensureRunning();
    if (!this.ctx || !this.masterGain || this.isMuted) return;

    const t = this.ctx.currentTime;
    const bufferSize = Math.floor(this.ctx.sampleRate * 0.4);
    const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      output[i] = (Math.random() * 2 - 1) * Math.sin((i / bufferSize) * Math.PI);
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(800, t);
    filter.frequency.exponentialRampToValueAtTime(2400, t + 0.3);
    filter.Q.setValueAtTime(5.0, t);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.01, t);
    gain.gain.exponentialRampToValueAtTime(0.25, t + 0.1);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.4);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    noise.start(t);

    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, t + 0.35);
    osc.frequency.exponentialRampToValueAtTime(90, t + 0.55);

    oscGain.gain.setValueAtTime(0.2, t + 0.35);
    oscGain.gain.exponentialRampToValueAtTime(0.001, t + 0.55);

    osc.connect(oscGain);
    oscGain.connect(this.masterGain);
    osc.start(t + 0.35);
    osc.stop(t + 0.55);
  }

  public playRickshawBell() {
    this.ensureRunning();
    if (!this.ctx || !this.masterGain || this.isMuted) return;

    const t = this.ctx.currentTime;
    const chimes = [0, 0.12];

    chimes.forEach((offset) => {
      const strikeTime = t + offset;
      const freqs = [1760, 2640, 3520];
      freqs.forEach((freq, idx) => {
        if (!this.ctx || !this.masterGain) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, strikeTime);

        const vol = 0.2 / (idx + 1);
        gain.gain.setValueAtTime(vol, strikeTime);
        gain.gain.exponentialRampToValueAtTime(0.0001, strikeTime + 0.35);

        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(strikeTime);
        osc.stop(strikeTime + 0.35);
      });
    });
  }

  public playSmokePuff() {
    this.ensureRunning();
    if (!this.ctx || !this.masterGain || this.isMuted) return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(260, t);
    osc.frequency.exponentialRampToValueAtTime(80, t + 0.2);

    gain.gain.setValueAtTime(0.2, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.25);
  }

  public playCarromStrike() {
    this.ensureRunning();
    if (!this.ctx || !this.masterGain || this.isMuted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(620, t);
    osc.frequency.exponentialRampToValueAtTime(160, t + 0.08);
    g.gain.setValueAtTime(0.28, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.09);
  }

  public playCoinPocket() {
    this.ensureRunning();
    if (!this.ctx || !this.masterGain || this.isMuted) return;
    const t = this.ctx.currentTime;
    [523.25, 783.99].forEach((freq, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t + i * 0.07);
      g.gain.setValueAtTime(0.18, t + i * 0.07);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.07 + 0.22);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t + i * 0.07);
      osc.stop(t + i * 0.07 + 0.22);
    });
  }

  public setRain(active: boolean) {
    this.ensureRunning();
    if (!this.ctx || !this.masterGain) return;

    if (!active) {
      if (this.rainGain && this.ctx) {
        this.rainGain.gain.setValueAtTime(0, this.ctx.currentTime);
      }
      return;
    }

    if (this.rainNode) {
      if (this.rainGain) {
        this.rainGain.gain.setValueAtTime(0.16, this.ctx.currentTime);
      }
      return;
    }

    const bufferSize = this.ctx.sampleRate * 2;
    const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    let lastOut = 0.0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      output[i] = (lastOut + 0.02 * white) / 1.02;
      lastOut = output[i];
      output[i] *= 3.5;
    }

    const whiteNoise = this.ctx.createBufferSource();
    whiteNoise.buffer = noiseBuffer;
    whiteNoise.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(950, this.ctx.currentTime);

    this.rainGain = this.ctx.createGain();
    this.rainGain.gain.setValueAtTime(0.14, this.ctx.currentTime);

    whiteNoise.connect(filter);
    filter.connect(this.rainGain);
    this.rainGain.connect(this.masterGain);

    whiteNoise.start();
    this.rainNode = whiteNoise;
  }

  private startSynthFallbackLoop() {
    if (!this.ctx || !this.masterGain || this.radioTimer !== null || !this.isRadioPlaying) return;

    if (!this.radioGain) {
      this.radioGain = this.ctx.createGain();
      this.radioGain.gain.setValueAtTime(0.14, this.ctx.currentTime);
      this.radioGain.connect(this.masterGain);
    }

    const scale = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25];
    const notes = [0, 2, 4, 3, 2, 0, 1, 3, 4, 5, 4, 2, 1, 0];
    let noteIdx = 0;

    const playNext = () => {
      if (!this.ctx || !this.radioGain || !this.isRadioPlaying) return;
      const t = this.ctx.currentTime;
      const freq = scale[notes[noteIdx % notes.length]];
      noteIdx++;

      const osc = this.ctx.createOscillator();
      const noteGain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);

      noteGain.gain.setValueAtTime(0.12, t);
      noteGain.gain.exponentialRampToValueAtTime(0.001, t + 0.45);

      const radioFilter = this.ctx.createBiquadFilter();
      radioFilter.type = 'lowpass';
      radioFilter.frequency.setValueAtTime(1400, t);

      osc.connect(radioFilter);
      radioFilter.connect(noteGain);
      noteGain.connect(this.radioGain);

      osc.start(t);
      osc.stop(t + 0.5);

      this.radioTimer = window.setTimeout(playNext, 280);
    };

    playNext();
  }

  public startRadioTune() {
    this.ensureRunning();
    if (this.isRadioPlaying) return;
    this.isRadioPlaying = true;
    this.playStationAudio();
  }

  public stopRadioTune() {
    this.isRadioPlaying = false;
    if (this.radioTimer !== null) {
      clearTimeout(this.radioTimer);
      this.radioTimer = null;
    }
    if (this.radioAudio) {
      this.radioAudio.pause();
    }
  }

  public toggleRadio(): boolean {
    if (this.isRadioPlaying) {
      this.stopRadioTune();
      return false;
    } else {
      this.startRadioTune();
      return true;
    }
  }

  public isRadioActive(): boolean {
    return this.isRadioPlaying;
  }

  public playEmoteSound(action: string) {
    this.ensureRunning();
    if (!this.ctx || !this.masterGain || this.isMuted) return;
    const t = this.ctx.currentTime;

    if (action === 'salam') {
      [392, 523.25, 659.25].forEach((f, i) => {
        if (!this.ctx || !this.masterGain) return;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, t + i * 0.12);
        g.gain.setValueAtTime(0.15, t + i * 0.12);
        g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.12 + 0.5);
        osc.connect(g);
        g.connect(this.masterGain);
        osc.start(t + i * 0.12);
        osc.stop(t + i * 0.12 + 0.5);
      });
    } else if (action === 'laugh') {
      [280, 310, 290].forEach((f, i) => {
        if (!this.ctx || !this.masterGain) return;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(f, t + i * 0.14);
        g.gain.setValueAtTime(0.08, t + i * 0.14);
        g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.14 + 0.12);
        osc.connect(g);
        g.connect(this.masterGain);
        osc.start(t + i * 0.14);
        osc.stop(t + i * 0.14 + 0.12);
      });
    } else if (action === 'lungi_dance') {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(120, t);
      osc.frequency.exponentialRampToValueAtTime(45, t + 0.2);
      g.gain.setValueAtTime(0.3, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.22);
    }
  }

  public async enableMicrophone(): Promise<boolean> {
    this.ensureRunning();
    try {
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        this.micStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
        if (this.ctx) {
          const micSource = this.ctx.createMediaStreamSource(this.micStream);
          this.micAnalyser = this.ctx.createAnalyser();
          this.micAnalyser.fftSize = 64;
          const buffer = new ArrayBuffer(this.micAnalyser.frequencyBinCount);
          this.micDataArray = new Uint8Array(buffer);
          micSource.connect(this.micAnalyser);
          return true;
        }
      }
    } catch (e) {
      console.warn('Microphone permission not granted or unavailable:', e);
    }
    return false;
  }

  public getMicVolume(): number {
    if (!this.micAnalyser || !this.micDataArray) return 0;
    this.micAnalyser.getByteFrequencyData(this.micDataArray);
    let sum = 0;
    for (let i = 0; i < this.micDataArray.length; i++) {
      sum += this.micDataArray[i];
    }
    const avg = sum / this.micDataArray.length;
    return Math.min(1.0, avg / 128);
  }

  public disableMicrophone() {
    if (this.micStream) {
      this.micStream.getTracks().forEach((t) => t.stop());
      this.micStream = null;
      this.micAnalyser = null;
    }
  }
}

export const soundEngine = new SoundEngine();
