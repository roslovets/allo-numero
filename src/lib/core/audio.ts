// Web Audio engine: decode the bundled French clips and play them as a paced
// sequence (synced highlight via onClipStart), plus short correct/wrong tones.
// Clip URLs go through import.meta.env.BASE_URL so audio resolves under /<repo>/
// on GitHub Pages. The AudioContext is created/resumed on a user gesture.

/** Default silence between clips at normal pace (ms). */
export const PACE_NORMAL_MS = 360;
/** Slower pace — longer gaps so each pair is easy to repeat. */
export const PACE_SLOW_MS = 720;

export interface PlayOptions {
  /** Gap between consecutive clips, in ms. */
  gapMs?: number;
  /** Called right before clip `index` starts (drives the UI highlight). */
  onClipStart?: (index: number, clip: string) => void;
  /** Called when clip `index` finishes playing. */
  onClipEnd?: (index: number, clip: string) => void;
}

type AudioContextCtor = typeof AudioContext;

function resolveAudioContextCtor(): AudioContextCtor {
  const w = window as unknown as {
    AudioContext?: AudioContextCtor;
    webkitAudioContext?: AudioContextCtor;
  };
  const Ctor = w.AudioContext ?? w.webkitAudioContext;
  if (!Ctor) throw new Error('Web Audio API не поддерживается этим браузером');
  return Ctor;
}

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private readonly cache = new Map<string, Promise<AudioBuffer>>();
  private readonly active = new Set<AudioBufferSourceNode>();
  /** Bumped on every new playback / stop so stale sequences bail out. */
  private playToken = 0;
  private readonly base = import.meta.env.BASE_URL;

  private context(): AudioContext {
    if (!this.ctx) this.ctx = new (resolveAudioContextCtor())();
    return this.ctx;
  }

  /** Resume the context — must run inside a click/tap to satisfy autoplay policy. */
  async unlock(): Promise<void> {
    const ctx = this.context();
    if (ctx.state === 'suspended') await ctx.resume();
  }

  private clipUrl(clip: string): string {
    return `${this.base}audio/${clip}.mp3`;
  }

  private load(clip: string): Promise<AudioBuffer> {
    let pending = this.cache.get(clip);
    if (!pending) {
      pending = fetch(this.clipUrl(clip))
        .then((res) => {
          if (!res.ok) throw new Error(`Не удалось загрузить клип ${clip}: ${res.status}`);
          return res.arrayBuffer();
        })
        .then((buf) => this.context().decodeAudioData(buf));
      this.cache.set(clip, pending);
    }
    return pending;
  }

  /** Warm the cache for the given clips (errors are swallowed — best effort). */
  async preload(clips: readonly string[]): Promise<void> {
    await Promise.all(clips.map((clip) => this.load(clip).catch(() => null)));
  }

  /** Stop any in-flight sequence and silence currently playing sources. */
  stop(): void {
    this.playToken++;
    for (const src of this.active) {
      try {
        src.stop();
      } catch {
        // already stopped
      }
    }
    this.active.clear();
  }

  /** Play a single clip. */
  async playClip(clip: string): Promise<void> {
    await this.playSequence([clip], { gapMs: 0 });
  }

  /** Play clips in order with a gap between them, firing the highlight callbacks. */
  async playSequence(clips: readonly string[], opts: PlayOptions = {}): Promise<void> {
    const gap = opts.gapMs ?? PACE_NORMAL_MS;
    await this.unlock();

    const token = ++this.playToken;
    const ctx = this.context();

    // Decode everything up front so playback is gapless and predictable.
    const buffers = await Promise.all(clips.map((clip) => this.load(clip)));
    if (token !== this.playToken) return; // superseded while decoding

    for (let i = 0; i < buffers.length; i++) {
      if (token !== this.playToken) return; // canceled
      opts.onClipStart?.(i, clips[i]);
      await this.playBuffer(ctx, buffers[i], token);
      if (token !== this.playToken) return;
      opts.onClipEnd?.(i, clips[i]);
      if (i < buffers.length - 1) await delay(gap);
    }
  }

  private playBuffer(ctx: AudioContext, buffer: AudioBuffer, token: number): Promise<void> {
    return new Promise((resolve) => {
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.connect(ctx.destination);
      this.active.add(src);
      src.onended = () => {
        this.active.delete(src);
        resolve();
      };
      if (token !== this.playToken) {
        this.active.delete(src);
        resolve();
        return;
      }
      src.start();
    });
  }

  /** Short feedback tone — a rising chime for correct, a low blip for wrong. */
  cue(kind: 'correct' | 'wrong'): void {
    const ctx = this.context();
    if (ctx.state === 'suspended') void ctx.resume();
    const now = ctx.currentTime;
    const notes = kind === 'correct' ? [660, 990] : [200, 150];
    const type: OscillatorType = kind === 'correct' ? 'triangle' : 'sawtooth';
    const step = 0.09;

    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      const start = now + i * step;
      const end = start + step + 0.04;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.22, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, end);
      osc.connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(end + 0.02);
    });
  }
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Shared engine instance for the whole app. */
export const audio = new AudioEngine();
