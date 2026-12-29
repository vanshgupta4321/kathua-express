// V4 Theatre-Grade Broadcast Audio Engine for The Kathua Express.
// Features:
// - Single persistent AudioContext unlocked reliably on the first user gesture
//   (no broken async gesture tokens or duplicate suspended contexts).
// - Deep Hans Zimmer-style warm brassy sub-swell, timpani/taiko newsroom heartbeat,
//   silky air transitions, lush D5/Dsus2 resolving signature chord.
// - Broadcast Neumann-style neural anchor voice mastering chain with smooth music ducking.

export const INTRO_DURATION = 9.2;

export type VoiceMode = "en" | "hi" | "off";

export interface IntroAudioSession {
  stop: () => void;
  setMuted: (muted: boolean) => void;
  stream: MediaStream | null;
  context: AudioContext;
}

interface VoiceCue {
  file: string;
  at: number;
  duckTo: number;
  fallbackDur: number;
}

const VOICE_CUES: Record<Exclude<VoiceMode, "off">, VoiceCue[]> = {
  en: [
    { file: "/audio/vo-en-1.wav", at: 1.88, duckTo: 0.28, fallbackDur: 1.66 },
    { file: "/audio/vo-en-2.wav", at: 3.92, duckTo: 0.28, fallbackDur: 1.87 },
    { file: "/audio/vo-en-3.wav", at: 6.18, duckTo: 0.34, fallbackDur: 2.0 },
  ],
  hi: [
    { file: "/audio/vo-hi-1.wav", at: 1.8, duckTo: 0.28, fallbackDur: 1.91 },
    { file: "/audio/vo-hi-2.wav", at: 3.78, duckTo: 0.28, fallbackDur: 2.28 },
    { file: "/audio/vo-hi-3.wav", at: 6.24, duckTo: 0.34, fallbackDur: 1.96 },
  ],
};

// Persistent shared AudioContext + cached raw bytes and decoded buffers
let sharedCtx: AudioContext | null = null;
let sharedRoomIR: AudioBuffer | null = null;
let sharedNoiseBuf: AudioBuffer | null = null;
const rawAudioCache = new Map<string, Promise<ArrayBuffer | null>>();
const decodedCache = new Map<string, AudioBuffer>();

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (sharedCtx && sharedCtx.state !== "closed") return sharedCtx;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  sharedCtx = new AudioCtx();
  return sharedCtx;
}

/**
 * Call synchronously inside any click/pointerdown/keydown/touchstart handler
 * to permanently unlock Web Audio in Chrome/Edge/Safari.
 */
export function unlockIntroAudio(): AudioContext | null {
  const ctx = getAudioContext();
  if (!ctx) return null;
  if (ctx.state === "suspended") {
    void ctx.resume().catch(() => {});
  }
  return ctx;
}

function fetchAudioBytes(url: string): Promise<ArrayBuffer | null> {
  const existing = rawAudioCache.get(url);
  if (existing) return existing;
  const p = fetch(url)
    .then((res) => (res.ok ? res.arrayBuffer() : null))
    .catch(() => null);
  rawAudioCache.set(url, p);
  return p;
}

export function preloadIntroVoice(mode: VoiceMode) {
  if (typeof window === "undefined" || mode === "off") return;
  for (const cue of VOICE_CUES[mode]) {
    void fetchAudioBytes(cue.file);
  }
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (sharedNoiseBuf && sharedNoiseBuf.sampleRate === ctx.sampleRate) return sharedNoiseBuf;
  const length = Math.floor(ctx.sampleRate * 2.5);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let seed = 48271;
  for (let i = 0; i < length; i++) {
    seed = (seed * 16807) % 2147483647;
    data[i] = ((seed - 1) / 2147483646) * 2 - 1;
  }
  sharedNoiseBuf = buffer;
  return buffer;
}

function getRoomImpulse(ctx: AudioContext): AudioBuffer {
  if (sharedRoomIR && sharedRoomIR.sampleRate === ctx.sampleRate) return sharedRoomIR;
  const seconds = 0.85;
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  let seed = 731921;
  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    for (let i = 0; i < length; i++) {
      seed = (seed * 16807) % 2147483647;
      const noise = ((seed - 1) / 2147483646) * 2 - 1;
      const env = Math.pow(1 - i / length, 2.7);
      const pre = i < ctx.sampleRate * 0.02 ? i / (ctx.sampleRate * 0.02) : 1;
      data[i] = noise * env * pre * 0.48;
    }
  }
  sharedRoomIR = buffer;
  return buffer;
}

// Deep cinematic timpani / sub impact hit
function scheduleImpact(
  ctx: AudioContext,
  dest: AudioNode,
  startAt: number,
  fStart: number,
  fEnd: number,
  duration: number,
  gainPeak: number
) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(fStart, startAt);
  osc.frequency.exponentialRampToValueAtTime(Math.max(24, fEnd), startAt + duration);
  gain.gain.setValueAtTime(0.0001, startAt);
  gain.gain.linearRampToValueAtTime(gainPeak, startAt + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
  osc.connect(gain);
  gain.connect(dest);
  osc.start(startAt);
  osc.stop(startAt + duration + 0.05);
}

// Rich filtered air/silk sweep
function scheduleSweep(
  ctx: AudioContext,
  dest: AudioNode,
  noiseBuffer: AudioBuffer,
  startAt: number,
  duration: number,
  freqStart: number,
  freqEnd: number,
  gainPeak: number,
  q = 1.2
) {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.Q.setValueAtTime(q, startAt);
  filter.frequency.setValueAtTime(freqStart, startAt);
  filter.frequency.exponentialRampToValueAtTime(Math.max(100, freqEnd), startAt + duration);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, startAt);
  gain.gain.linearRampToValueAtTime(gainPeak, startAt + duration * 0.48);
  gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(dest);
  src.start(startAt);
  src.stop(startAt + duration + 0.03);
}

// Lush orchestral brass/string harmonic tone
function scheduleBrass(
  ctx: AudioContext,
  dest: AudioNode,
  freq: number,
  startAt: number,
  duration: number,
  attack: number,
  gainPeak: number,
  detune = 0
) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "sawtooth";
  osc.frequency.setValueAtTime(freq, startAt);
  osc.detune.setValueAtTime(detune, startAt);
  gain.gain.setValueAtTime(0.0001, startAt);
  gain.gain.linearRampToValueAtTime(gainPeak, startAt + attack);
  gain.gain.setValueAtTime(gainPeak * 0.92, startAt + Math.max(attack, duration * 0.58));
  gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
  osc.connect(gain);
  gain.connect(dest);
  osc.start(startAt);
  osc.stop(startAt + duration + 0.06);
}

// Glassy resonant signature chime
function scheduleChime(
  ctx: AudioContext,
  dest: AudioNode,
  freq: number,
  startAt: number,
  duration: number,
  gainPeak: number
) {
  const osc = ctx.createOscillator();
  const over = ctx.createOscillator();
  const gain = ctx.createGain();
  const overGain = ctx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(freq, startAt);
  over.type = "triangle";
  over.frequency.setValueAtTime(freq * 2, startAt);
  gain.gain.setValueAtTime(0.0001, startAt);
  gain.gain.linearRampToValueAtTime(gainPeak, startAt + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
  overGain.gain.setValueAtTime(gainPeak * 0.18, startAt);
  overGain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration * 0.42);
  osc.connect(gain);
  over.connect(overGain);
  overGain.connect(dest);
  gain.connect(dest);
  osc.start(startAt);
  over.start(startAt);
  osc.stop(startAt + duration + 0.05);
  over.stop(startAt + duration * 0.45 + 0.05);
}

export async function startIntroAudio(options: {
  offset?: number;
  muted?: boolean;
  voiceMode?: VoiceMode;
  captureStream?: boolean;
}): Promise<IntroAudioSession | null> {
  // Synchronously acquire & attempt resume of persistent context FIRST
  const ctx = unlockIntroAudio();
  if (!ctx) return null;

  const offset = Math.max(0, Math.min(INTRO_DURATION, options.offset ?? 0));
  const voiceMode: VoiceMode = options.voiceMode ?? "hi";

  const decodedCues: Array<{ cue: VoiceCue; buffer: AudioBuffer }> = [];
  if (voiceMode !== "off") {
    const cues = VOICE_CUES[voiceMode];
    const results = await Promise.all(
      cues.map(async (cue) => {
        if (cue.at + cue.fallbackDur < offset) return null;
        const cached = decodedCache.get(cue.file);
        if (cached) return { cue, buffer: cached };
        const bytes = await fetchAudioBytes(cue.file);
        if (!bytes) return null;
        try {
          const decoded = await ctx.decodeAudioData(bytes.slice(0));
          decodedCache.set(cue.file, decoded);
          return { cue, buffer: decoded };
        } catch {
          return null;
        }
      })
    );
    for (const r of results) {
      if (r) decodedCues.push(r);
    }
  }

  // Per-session gain node so stopping one session cleanly disconnects without killing sharedCtx
  const sessionMaster = ctx.createGain();
  sessionMaster.gain.setValueAtTime(options.muted ? 0.0 : 0.95, ctx.currentTime);

  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.setValueAtTime(-10, ctx.currentTime);
  limiter.knee.setValueAtTime(10, ctx.currentTime);
  limiter.ratio.setValueAtTime(7, ctx.currentTime);
  limiter.attack.setValueAtTime(0.004, ctx.currentTime);
  limiter.release.setValueAtTime(0.16, ctx.currentTime);
  limiter.connect(sessionMaster);
  sessionMaster.connect(ctx.destination);

  let mediaDest: MediaStreamAudioDestinationNode | null = null;
  if (options.captureStream && typeof ctx.createMediaStreamDestination === "function") {
    mediaDest = ctx.createMediaStreamDestination();
    limiter.connect(mediaDest);
  }

  const musicBus = ctx.createGain();
  musicBus.gain.setValueAtTime(0.88, ctx.currentTime);
  musicBus.connect(limiter);

  const room = ctx.createConvolver();
  room.buffer = getRoomImpulse(ctx);
  const musicVerb = ctx.createGain();
  musicVerb.gain.setValueAtTime(0.28, ctx.currentTime);
  musicBus.connect(room);
  room.connect(musicVerb);
  musicVerb.connect(limiter);

  const noiseBuf = getNoiseBuffer(ctx);
  const base = ctx.currentTime + 0.035 - offset;
  const at = (t: number) => (t >= offset - 0.04 ? Math.max(ctx.currentTime + 0.006, base + t) : null);

  // --- BROADCAST VOICE MASTERING CHAIN ---
  if (decodedCues.length > 0) {
    const voiceHP = ctx.createBiquadFilter();
    voiceHP.type = "highpass";
    voiceHP.frequency.setValueAtTime(84, ctx.currentTime);

    const voiceWarm = ctx.createBiquadFilter();
    voiceWarm.type = "lowshelf";
    voiceWarm.frequency.setValueAtTime(160, ctx.currentTime);
    voiceWarm.gain.setValueAtTime(4.2, ctx.currentTime);

    const voicePresence = ctx.createBiquadFilter();
    voicePresence.type = "peaking";
    voicePresence.frequency.setValueAtTime(3150, ctx.currentTime);
    voicePresence.Q.setValueAtTime(1.05, ctx.currentTime);
    voicePresence.gain.setValueAtTime(3.6, ctx.currentTime);

    const voiceComp = ctx.createDynamicsCompressor();
    voiceComp.threshold.setValueAtTime(-20, ctx.currentTime);
    voiceComp.knee.setValueAtTime(8, ctx.currentTime);
    voiceComp.ratio.setValueAtTime(4.6, ctx.currentTime);
    voiceComp.attack.setValueAtTime(0.005, ctx.currentTime);
    voiceComp.release.setValueAtTime(0.14, ctx.currentTime);

    const voiceGain = ctx.createGain();
    voiceGain.gain.setValueAtTime(1.55, ctx.currentTime);

    const voiceVerb = ctx.createGain();
    voiceVerb.gain.setValueAtTime(0.14, ctx.currentTime);

    voiceHP.connect(voiceWarm);
    voiceWarm.connect(voicePresence);
    voicePresence.connect(voiceComp);
    voiceComp.connect(voiceGain);
    voiceGain.connect(limiter);
    voiceGain.connect(room);
    room.connect(voiceVerb);
    voiceVerb.connect(limiter);

    for (const { cue, buffer } of decodedCues) {
      const startTime = base + cue.at;
      const endTime = startTime + buffer.duration;
      if (endTime <= ctx.currentTime + 0.02) continue;

      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.connect(voiceHP);
      if (startTime < ctx.currentTime + 0.005) {
        src.start(ctx.currentTime + 0.005, ctx.currentTime + 0.005 - startTime);
      } else {
        src.start(startTime);
      }

      const duckStart = Math.max(ctx.currentTime, startTime - 0.14);
      const duckEnd = Math.max(duckStart + 0.06, endTime + 0.08);
      musicBus.gain.setValueAtTime(0.88, duckStart);
      musicBus.gain.linearRampToValueAtTime(cue.duckTo, duckStart + 0.13);
      musicBus.gain.setValueAtTime(cue.duckTo, duckEnd);
      musicBus.gain.linearRampToValueAtTime(0.88, duckEnd + 0.25);
    }
  }

  // --- THEATRE-GRADE CINEMATIC SCORE ---
  // Opening deep ignition impact, radar signal pings & horizon shimmer (0.00s)
  const t0 = at(0.0);
  if (t0 !== null) {
    scheduleImpact(ctx, musicBus, t0, 112, 32, 1.5, 0.72);
    scheduleSweep(ctx, musicBus, noiseBuf, t0 + 0.02, 1.15, 280, 1900, 0.14);
    scheduleChime(ctx, musicBus, 587.33, t0 + 0.28, 1.5, 0.09);
    // Crisp satellite lock-on telemetry pings synced with the 3D globe radar
    scheduleChime(ctx, musicBus, 1174.66, t0 + 0.48, 0.26, 0.055);
    scheduleChime(ctx, musicBus, 1318.51, t0 + 0.78, 0.28, 0.06);
    scheduleChime(ctx, musicBus, 1760.0, t0 + 1.12, 0.42, 0.07);
  }

  // Lush Hans Zimmer-style low brassy D-minor swell (0.10 - 5.85s)
  const bedStart = at(0.1);
  if (bedStart !== null) {
    const dur = Math.max(0.4, 5.88 - Math.max(0.1, offset));
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(240, bedStart);
    lp.frequency.exponentialRampToValueAtTime(1150, Math.max(bedStart + 0.2, base + 5.75));
    lp.connect(musicBus);
    scheduleBrass(ctx, lp, 73.42, bedStart, dur, 0.5, 0.18, -5); // D2
    scheduleBrass(ctx, lp, 73.42, bedStart, dur, 0.5, 0.18, 5);
    scheduleBrass(ctx, lp, 110.0, bedStart + 0.12, dur - 0.12, 0.6, 0.11, 2); // A2
    scheduleBrass(ctx, lp, 146.83, bedStart + 0.22, dur - 0.22, 0.7, 0.075, -2); // D3
  }

  // Confident prime-time timpani heartbeat (118 BPM = 0.508s)
  for (let t = 0.5; t < 5.72; t += 0.508) {
    const pt = at(t);
    if (pt !== null) {
      scheduleImpact(ctx, musicBus, pt, 118, 42, 0.3, 0.36);
    }
    const mid = at(t + 0.254);
    if (mid !== null && t + 0.254 < 5.72) {
      scheduleSweep(ctx, musicBus, noiseBuf, mid, 0.055, 5200, 7600, 0.032, 1.8);
    }
  }

  // Landmark reveal swell (1.72s)
  const t172 = at(1.72);
  if (t172 !== null) {
    scheduleImpact(ctx, musicBus, t172, 130, 34, 1.1, 0.62);
    scheduleSweep(ctx, musicBus, noiseBuf, t172 - 0.08, 0.78, 220, 2100, 0.15);
  }

  // Tri-monolith steel sweep impacts synced with anchor Cue 2 (3.92s)
  for (const [hitT, fChime] of [
    [3.92, 587.33],
    [4.46, 659.25],
    [5.0, 739.99],
  ] as const) {
    const ht = at(hitT);
    if (ht !== null) {
      scheduleImpact(ctx, musicBus, ht, 145, 38, 0.42, 0.5);
      scheduleSweep(ctx, musicBus, noiseBuf, ht - 0.04, 0.32, 420, 2600, 0.12);
      scheduleChime(ctx, musicBus, fChime, ht + 0.02, 1.0, 0.075);
    }
  }

  // Rising anticipation sweep into the network logo lockup (5.25 -> 5.86s)
  const tRise = at(5.22);
  if (tRise !== null) {
    const riseDur = Math.max(0.18, 5.86 - Math.max(5.22, offset));
    scheduleSweep(ctx, musicBus, noiseBuf, tRise, riseDur, 360, 4800, 0.18, 2.2);
  }

  // GRAND SIGNATURE BOOM & RESOLVING CHORD ON LOGO LOCKUP (5.86s)
  const tLock = at(5.86);
  if (tLock !== null) {
    scheduleImpact(ctx, musicBus, tLock, 152, 28, 2.0, 0.92);
    scheduleSweep(ctx, musicBus, noiseBuf, tLock, 1.35, 3200, 880, 0.14, 0.8);

    const lpEnd = ctx.createBiquadFilter();
    lpEnd.type = "lowpass";
    lpEnd.frequency.setValueAtTime(2400, tLock);
    lpEnd.frequency.exponentialRampToValueAtTime(560, tLock + 3.1);
    lpEnd.connect(musicBus);
    scheduleBrass(ctx, lpEnd, 73.42, tLock, 3.25, 0.05, 0.2, -4); // D2
    scheduleBrass(ctx, lpEnd, 146.83, tLock, 3.15, 0.07, 0.14, 3); // D3
    scheduleBrass(ctx, lpEnd, 220.0, tLock + 0.03, 3.05, 0.1, 0.11, -2); // A3
    scheduleBrass(ctx, lpEnd, 293.66, tLock + 0.06, 2.95, 0.14, 0.08, 1); // D4

    // Iconic resolving broadcast chime (A4 -> D5 -> A5)
    scheduleChime(ctx, musicBus, 440.0, tLock + 0.08, 1.9, 0.1);
    scheduleChime(ctx, musicBus, 587.33, tLock + 0.26, 2.2, 0.12);
    scheduleChime(ctx, musicBus, 880.0, tLock + 0.48, 2.3, 0.06);
  }

  // Liquid silver specular sheen shimmer (6.45s)
  const tSheen = at(6.45);
  if (tSheen !== null) {
    scheduleSweep(ctx, musicBus, noiseBuf, tSheen, 1.05, 1600, 4800, 0.055, 3.5);
  }

  let closed = false;
  return {
    context: ctx,
    stream: mediaDest ? mediaDest.stream : null,
    setMuted(muted: boolean) {
      if (closed) return;
      sessionMaster.gain.setTargetAtTime(muted ? 0.0 : 0.95, ctx.currentTime, 0.02);
    },
    stop() {
      if (closed) return;
      closed = true;
      try {
        sessionMaster.gain.cancelScheduledValues(ctx.currentTime);
        sessionMaster.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.02);
      } catch {
        // ignore teardown errors
      }
      setTimeout(() => {
        try {
          sessionMaster.disconnect();
          limiter.disconnect();
          musicBus.disconnect();
          room.disconnect();
          musicVerb.disconnect();
        } catch {
          // ignore disconnect errors
        }
      }, 100);
    },
  };
}
