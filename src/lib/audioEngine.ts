import { reportDiagnostic } from "./telemetry";

export interface AudioEngineHandlers {
  timeupdate: () => void;
  durationchange: () => void;
  ended: () => void;
  play: () => void;
  pause: () => void;
  error: (message: string) => void;
  waiting: () => void;
  canplay: () => void;
}

type Handler = () => void;

/**
 * Audio engine with two backing elements:
 *  - `local`  → user files (blob URLs) routed through a 10 band Web Audio EQ
 *  - `remote` → external stream URLs kept on a plain element so CORS-protected
 *               hosts still play (a MediaElementSource would silence them)
 * Handlers are wired by the store; the engine owns the Media Session hooks too.
 */
export class AudioEngine {
  private local: HTMLAudioElement | null = null;
  private remote: HTMLAudioElement | null = null;
  private active: "local" | "remote" = "local";
  private ctx: AudioContext | null = null;
  private sourceNode: MediaElementAudioSourceNode | null = null;
  private analyser: AnalyserNode | null = null;
  private eqNodes: BiquadFilterNode[] = [];
  private gainNode: GainNode | null = null;
  private handlers: { [K in keyof AudioEngineHandlers]?: Array<(payload: never) => void> } = {};
  private localUrl: string | null = null;
  private eqEnabled = false;
  private eqGains: number[] = new Array(10).fill(0);
  private freqData: Uint8Array<ArrayBuffer> | null = null;
  private graphBlocked = false;

  on<K extends keyof AudioEngineHandlers>(event: K, handler: AudioEngineHandlers[K]): () => void {
    const list = (this.handlers[event] ?? []) as Array<(payload: never) => void>;
    list.push(handler as (payload: never) => void);
    this.handlers[event] = list;
    return () => {
      const current = (this.handlers[event] ?? []) as Array<(payload: never) => void>;
      this.handlers[event] = current.filter((h) => h !== (handler as (payload: never) => void));
    };
  }

  private emit<K extends keyof AudioEngineHandlers>(event: K): void {
    const list = this.handlers[event] as Handler[] | undefined;
    if (!list) return;
    for (const handler of list) {
      try {
        handler();
      } catch {
        /* ignore listener failures */
      }
    }
  }

  private emitError(message: string): void {
    const list = this.handlers.error as ((m: string) => void)[] | undefined;
    if (!list) return;
    for (const handler of list) handler(message);
  }

  private wire(el: HTMLAudioElement): void {
    el.addEventListener("timeupdate", () => this.emit("timeupdate"));
    el.addEventListener("durationchange", () => this.emit("durationchange"));
    el.addEventListener("loadedmetadata", () => this.emit("durationchange"));
    el.addEventListener("ended", () => this.emit("ended"));
    el.addEventListener("play", () => this.emit("play"));
    el.addEventListener("pause", () => this.emit("pause"));
    el.addEventListener("waiting", () => this.emit("waiting"));
    el.addEventListener("playing", () => this.emit("canplay"));
    el.addEventListener("canplay", () => this.emit("canplay"));
    el.addEventListener("error", () => {
      const remote = el === this.remote;
      reportDiagnostic(remote ? "AUDIO_SOURCE_FAILED" : "AUDIO_DECODE_FAILED", {
        message: el.error ? `MediaError code ${el.error.code}: ${el.error.message}` : "Unknown audio error",
        meta: { source: el.currentSrc?.slice(0, 120) },
      });
      this.emitError(el.error?.message ?? "audio error");
    });
  }

  private ensureLocal(): HTMLAudioElement {
    if (!this.local) {
      this.local = new Audio();
      this.local.preload = "metadata";
      this.wire(this.local);
    }
    return this.local;
  }

  private ensureRemote(): HTMLAudioElement {
    if (!this.remote) {
      this.remote = new Audio();
      this.remote.preload = "metadata";
      this.wire(this.remote);
    }
    return this.remote;
  }

  private ensureGraph(): boolean {
    if (this.graphBlocked) return false;
    try {
      if (!this.ctx) {
        const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!Ctor) {
          reportDiagnostic("AUDIO_NOT_SUPPORTED", { message: "AudioContext unavailable" });
          this.graphBlocked = true;
          return false;
        }
        this.ctx = new Ctor();
      }
      const el = this.ensureLocal();
      if (!this.sourceNode) {
        this.sourceNode = this.ctx.createMediaElementSource(el);
        this.analyser = this.ctx.createAnalyser();
        this.analyser.fftSize = 2048;
        this.analyser.smoothingTimeConstant = 0.82;
        this.gainNode = this.ctx.createGain();
        this.gainNode.gain.value = 1;

        const frequencies = [32, 64, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];
        let previous: AudioNode = this.sourceNode;
        this.eqNodes = frequencies.map((freq, index) => {
          const filter = this.ctx!.createBiquadFilter();
          filter.type = index === 0 ? "lowshelf" : index === frequencies.length - 1 ? "highshelf" : "peaking";
          filter.frequency.value = freq;
          filter.Q.value = 1.1;
          filter.gain.value = this.eqEnabled ? this.eqGains[index] ?? 0 : 0;
          previous.connect(filter);
          previous = filter;
          return filter;
        });
        previous.connect(this.analyser);
        this.analyser.connect(this.gainNode);
        this.gainNode.connect(this.ctx.destination);
        this.freqData = new Uint8Array(this.analyser.frequencyBinCount);
      }
      if (this.ctx.state === "suspended") {
        void this.ctx.resume();
      }
      return true;
    } catch (error) {
      this.graphBlocked = true;
      reportDiagnostic("AUDIO_CONTEXT_BLOCKED", { message: String(error) });
      return false;
    }
  }

  get currentElement(): HTMLAudioElement | null {
    return this.active === "remote" ? this.remote : this.local;
  }

  get sourceKind(): "local" | "remote" {
    return this.active;
  }

  async load(options: { url: string; remote: boolean; autoplay?: boolean }): Promise<void> {
    this.stopOther();
    if (this.localUrl) {
      URL.revokeObjectURL(this.localUrl);
      this.localUrl = null;
    }
    if (options.remote) {
      this.active = "remote";
      const el = this.ensureRemote();
      el.src = options.url;
      el.load();
      if (options.autoplay) await this.play();
      return;
    }
    this.active = "local";
    const el = this.ensureLocal();
    if (!this.graphBlocked) this.ensureGraph();
    if (options.url.startsWith("blob:")) this.localUrl = options.url;
    el.src = options.url;
    el.load();
    if (options.autoplay) await this.play();
  }

  private stopOther(): void {
    const idle = this.active === "local" ? this.remote : null;
    if (idle) {
      idle.pause();
      idle.removeAttribute("src");
      try {
        idle.load();
      } catch {
        /* ignore */
      }
    }
  }

  async play(): Promise<void> {
    const el = this.currentElement;
    if (!el) return;
    if (this.active === "local" && !this.graphBlocked) this.ensureGraph();
    try {
      await el.play();
    } catch (error) {
      const message = (error as Error)?.message ?? "play() rejected";
      if (message.toLowerCase().includes("not allowed")) {
        reportDiagnostic("AUDIO_CONTEXT_BLOCKED", { message });
      } else {
        reportDiagnostic("AUDIO_DECODE_FAILED", { message });
      }
      this.emitError(message);
    }
  }

  pause(): void {
    this.local?.pause();
    this.remote?.pause();
  }

  seek(seconds: number): void {
    const el = this.currentElement;
    if (!el) return;
    const duration = Number.isFinite(el.duration) ? el.duration : 0;
    el.currentTime = Math.max(0, Math.min(seconds, duration > 0 ? duration - 0.1 : seconds));
  }

  setVolume(volume: number): void {
    const v = Math.max(0, Math.min(1, volume));
    if (this.local) this.local.volume = v;
    if (this.remote) this.remote.volume = v;
    if (this.gainNode) this.gainNode.gain.value = this.eqEnabled ? 1 : 1;
  }

  setMuted(muted: boolean): void {
    if (this.local) this.local.muted = muted;
    if (this.remote) this.remote.muted = muted;
  }

  setRate(rate: number): void {
    if (this.local) this.local.playbackRate = rate;
    if (this.remote) this.remote.playbackRate = rate;
  }

  setEq(enabled: boolean, gains: number[]): void {
    this.eqEnabled = enabled;
    this.eqGains = gains;
    for (const [index, node] of this.eqNodes.entries()) {
      node.gain.value = enabled ? gains[index] ?? 0 : 0;
    }
  }

  get time(): number {
    return this.currentElement?.currentTime ?? 0;
  }

  get duration(): number {
    const d = this.currentElement?.duration ?? 0;
    return Number.isFinite(d) ? d : 0;
  }

  get paused(): boolean {
    return this.currentElement?.paused ?? true;
  }

  /** Frequency data for the visualizer (null when the DSP graph is unavailable). */
  frequencyData(): Uint8Array<ArrayBuffer> | null {
    if (!this.analyser || !this.freqData) return null;
    this.analyser.getByteFrequencyData(this.freqData);
    return this.freqData;
  }

  waveformData(): Uint8Array<ArrayBuffer> | null {
    if (!this.analyser) return null;
    const data = new Uint8Array(this.analyser.fftSize) as Uint8Array<ArrayBuffer>;
    this.analyser.getByteTimeDomainData(data);
    return data;
  }

  /** Resume the DSP graph after a user gesture (settings → audio). */
  resumeContext(): Promise<void> | void {
    if (this.ctx && this.ctx.state === "suspended") return this.ctx.resume();
    this.graphBlocked = false;
    return;
  }

  dispose(): void {
    this.pause();
    if (this.localUrl) URL.revokeObjectURL(this.localUrl);
    this.localUrl = null;
    this.local?.removeAttribute("src");
    this.remote?.removeAttribute("src");
    try {
      this.ctx?.close();
    } catch {
      /* ignore */
    }
    this.ctx = null;
  }
}

let engineSingleton: AudioEngine | null = null;

export function audioEngine(): AudioEngine {
  if (!engineSingleton) engineSingleton = new AudioEngine();
  return engineSingleton;
}
