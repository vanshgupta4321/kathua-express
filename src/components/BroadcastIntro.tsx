"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Download,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from "lucide-react";
import {
  INTRO_DURATION,
  preloadIntroVoice,
  startIntroAudio,
  unlockIntroAudio,
  type IntroAudioSession,
  type VoiceMode,
} from "@/lib/intro-audio";

type AspectMode = "16:9" | "9:16";

// --- Cinema Motion Curves ---
function clamp(v: number, min = 0, max = 1) {
  return Math.max(min, Math.min(max, v));
}

function invLerp(a: number, b: number, v: number) {
  return clamp((v - a) / (b - a));
}

function easeOutQuint(x: number) {
  const t = clamp(x);
  return 1 - Math.pow(1 - t, 5);
}

function easeOutExpo(x: number) {
  const t = clamp(x);
  return t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
}

function easeOutCubic(x: number) {
  const t = clamp(x);
  return 1 - Math.pow(1 - t, 3);
}

function easeInOutCubic(x: number) {
  const t = clamp(x);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function easeInOutQuart(x: number) {
  const t = clamp(x);
  return t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2;
}

function pseudoRand(seed: number) {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

function pickSupportedRecorderMime(): { mimeType: string; ext: string } {
  if (typeof MediaRecorder === "undefined") return { mimeType: "", ext: "webm" };
  const candidates = [
    { mimeType: "video/mp4;codecs=avc1.42E01E,mp4a.40.2", ext: "mp4" },
    { mimeType: "video/mp4;codecs=avc1,mp4a", ext: "mp4" },
    { mimeType: "video/mp4", ext: "mp4" },
    { mimeType: "video/webm;codecs=vp9,opus", ext: "webm" },
    { mimeType: "video/webm;codecs=vp8,opus", ext: "webm" },
    { mimeType: "video/webm", ext: "webm" },
  ];
  for (const c of candidates) {
    if (MediaRecorder.isTypeSupported(c.mimeType)) return c;
  }
  return { mimeType: "", ext: "webm" };
}

function createCinemaGrain(): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const g = c.getContext("2d");
  if (!g) return c;
  const img = g.createImageData(256, 256);
  let seed = 4219;
  for (let i = 0; i < img.data.length; i += 4) {
    seed = (seed * 16807) % 2147483647;
    const v = Math.floor(((seed - 1) / 2147483646) * 255);
    img.data[i] = v;
    img.data[i + 1] = v;
    img.data[i + 2] = v;
    img.data[i + 3] = 15;
  }
  g.putImageData(img, 0, 0);
  return c;
}

// Draw image with CSS object-fit: cover + Ken Burns zoom & focal pan
function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  x: number,
  y: number,
  w: number,
  h: number,
  zoom = 1,
  panX = 0.5,
  panY = 0.5
) {
  if (!img || !img.complete || img.naturalWidth <= 0) {
    const fallback = ctx.createLinearGradient(x, y, x + w, y + h);
    fallback.addColorStop(0, "#1c0d14");
    fallback.addColorStop(0.5, "#0f1522");
    fallback.addColorStop(1, "#07090f");
    ctx.fillStyle = fallback;
    ctx.fillRect(x, y, w, h);
    return;
  }

  const imgRatio = img.naturalWidth / img.naturalHeight;
  const boxRatio = w / h;
  let drawW = w;
  let drawH = h;
  if (imgRatio > boxRatio) {
    drawH = h * zoom;
    drawW = drawH * imgRatio;
  } else {
    drawW = w * zoom;
    drawH = drawW / imgRatio;
  }

  const dx = x + (w - drawW) * clamp(panX, 0, 1);
  const dy = y + (h - drawH) * clamp(panY, 0, 1);
  ctx.drawImage(img, dx, dy, drawW, drawH);
}

// Razor-sharp anamorphic broadcast lens flare
function drawAnamorphicFlare(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  width: number,
  thickness: number,
  alpha: number,
  tint: "crimson" | "white" = "crimson"
) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalCompositeOperation = "screen";

  const g = ctx.createLinearGradient(cx - width * 0.5, cy, cx + width * 0.5, cy);
  if (tint === "crimson") {
    g.addColorStop(0, "rgba(220, 38, 38, 0)");
    g.addColorStop(0.28, `rgba(220, 38, 38, ${0.32 * alpha})`);
    g.addColorStop(0.46, `rgba(255, 190, 180, ${0.72 * alpha})`);
    g.addColorStop(0.5, `rgba(255, 255, 255, ${0.95 * alpha})`);
    g.addColorStop(0.54, `rgba(255, 190, 180, ${0.72 * alpha})`);
    g.addColorStop(0.72, `rgba(220, 38, 38, ${0.32 * alpha})`);
    g.addColorStop(1, "rgba(220, 38, 38, 0)");
  } else {
    g.addColorStop(0, "rgba(255, 255, 255, 0)");
    g.addColorStop(0.5, `rgba(255, 255, 255, ${0.88 * alpha})`);
    g.addColorStop(1, "rgba(255, 255, 255, 0)");
  }
  ctx.fillStyle = g;
  ctx.fillRect(cx - width * 0.5, cy - thickness * 0.5, width, thickness);

  // Soft bloom core
  const bloomR = Math.max(thickness * 8, 60);
  const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, bloomR);
  halo.addColorStop(0, `rgba(255, 240, 236, ${0.5 * alpha})`);
  halo.addColorStop(0.32, tint === "crimson" ? `rgba(220, 38, 38, ${0.26 * alpha})` : `rgba(255,255,255,${0.22 * alpha})`);
  halo.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, bloomR, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// 3D Projected Rotating Broadcast Wireframe Globe (BBC World / CNN International signature)
function drawBroadcastGlobe(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  rotY: number,
  tiltX: number,
  lockProgress: number,
  t: number,
  alpha: number
) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;

  // Ambient crimson orbital aura behind sphere
  const aura = ctx.createRadialGradient(cx, cy, radius * 0.15, cx, cy, radius * 1.9);
  aura.addColorStop(0, "rgba(200, 30, 30, 0.28)");
  aura.addColorStop(0.48, "rgba(130, 18, 28, 0.14)");
  aura.addColorStop(1, "rgba(4, 6, 12, 0)");
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 1.9, 0, Math.PI * 2);
  ctx.fill();

  // Deep glassy sphere body
  const body = ctx.createRadialGradient(
    cx - radius * 0.28,
    cy - radius * 0.3,
    radius * 0.05,
    cx,
    cy,
    radius
  );
  body.addColorStop(0, "rgba(44, 52, 72, 0.45)");
  body.addColorStop(0.55, "rgba(12, 16, 26, 0.72)");
  body.addColorStop(1, "rgba(6, 8, 14, 0.94)");
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();

  const cosT = Math.cos(tiltX);
  const sinT = Math.sin(tiltX);

  const project = (latDeg: number, lonDeg: number) => {
    const lat = (latDeg * Math.PI) / 180;
    const lon = (lonDeg * Math.PI) / 180 + rotY;
    const x0 = Math.cos(lat) * Math.sin(lon);
    const y0 = Math.sin(lat);
    const z0 = Math.cos(lat) * Math.cos(lon);
    const y = y0 * cosT - z0 * sinT;
    const z = y0 * sinT + z0 * cosT;
    return {
      x: cx + x0 * radius,
      y: cy - y * radius,
      z,
    };
  };

  // Clip wireframe cleanly to sphere silhouette
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.clip();

  // Latitude rings
  const lats = [-60, -30, 0, 30, 60];
  for (const lat of lats) {
    ctx.beginPath();
    let started = false;
    for (let lon = -180; lon <= 180; lon += 6) {
      const p = project(lat, lon);
      if (p.z < -0.05) {
        started = false;
        continue;
      }
      if (!started) {
        ctx.moveTo(p.x, p.y);
        started = true;
      } else {
        ctx.lineTo(p.x, p.y);
      }
    }
    ctx.strokeStyle =
      lat === 0
        ? "rgba(248, 113, 113, 0.42)"
        : "rgba(203, 213, 225, 0.22)";
    ctx.lineWidth = lat === 0 ? 1.6 : 1.1;
    ctx.stroke();
  }

  // Longitude meridians
  for (let lon = -180; lon < 180; lon += 24) {
    ctx.beginPath();
    let started = false;
    for (let lat = -84; lat <= 84; lat += 6) {
      const p = project(lat, lon);
      if (p.z < -0.05) {
        started = false;
        continue;
      }
      if (!started) {
        ctx.moveTo(p.x, p.y);
        started = true;
      } else {
        ctx.lineTo(p.x, p.y);
      }
    }
    ctx.strokeStyle = "rgba(203, 213, 225, 0.19)";
    ctx.lineWidth = 1.05;
    ctx.stroke();
  }

  // Precision newsroom node dots along northern latitude band
  for (let i = 0; i < 18; i++) {
    const p = project(12 + (i % 5) * 11, i * 20 - 160);
    if (p.z <= 0.15) continue;
    ctx.fillStyle = i % 4 === 0 ? `rgba(248, 113, 113, ${0.45 * p.z})` : `rgba(226, 232, 240, ${0.32 * p.z})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 1.8 + p.z * 1.4, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();

  // Outer precision rim + tilted satellite orbital ring
  ctx.strokeStyle = "rgba(255, 255, 255, 0.28)";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.stroke();

  // Crimson rim backlight arc
  ctx.strokeStyle = "rgba(239, 68, 68, 0.72)";
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(cx, cy, radius + 1, -Math.PI * 0.75 + t * 0.4, -Math.PI * 0.2 + t * 0.4);
  ctx.stroke();

  // Sweeping inclined orbital track
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.28);
  ctx.scale(1, 0.34);
  ctx.strokeStyle = "rgba(248, 113, 113, 0.38)";
  ctx.setLineDash([10, 10]);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 1.32, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Orbiting satellite beacon dot
  const satAng = t * 1.8 - 0.5;
  const sx = Math.cos(satAng) * radius * 1.32;
  const sy = Math.sin(satAng) * radius * 1.32;
  ctx.fillStyle = "#ffffff";
  ctx.shadowColor = "#ef4444";
  ctx.shadowBlur = 18;
  ctx.beginPath();
  ctx.arc(sx, sy, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.restore();

  // Target Lock-On Pin: Kathua, J&K (32.3840° N, 75.5173° E)
  const target = project(32.38, 0);
  const lx = cx + (target.x - cx) * easeOutQuint(lockProgress);
  const ly = cy + (target.y - cy) * easeOutQuint(lockProgress);
  const pulse = (t * 2.1) % 1;

  // Crosshair ticks converging on Kathua
  const chR = (28 + (1 - easeOutExpo(lockProgress)) * 75);
  ctx.strokeStyle = `rgba(248, 113, 113, ${0.85 * clamp(lockProgress * 1.4)})`;
  ctx.lineWidth = 1.6;
  const tickLen = 9;
  // Top/Bottom/Left/Right
  ctx.beginPath();
  ctx.moveTo(lx - chR, ly);
  ctx.lineTo(lx - chR + tickLen, ly);
  ctx.moveTo(lx + chR, ly);
  ctx.lineTo(lx + chR - tickLen, ly);
  ctx.moveTo(lx, ly - chR);
  ctx.lineTo(lx, ly - chR + tickLen);
  ctx.moveTo(lx, ly + chR);
  ctx.lineTo(lx, ly + chR - tickLen);
  ctx.stroke();

  // Concentric radar ping rings
  for (let r = 0; r < 2; r++) {
    const pp = (pulse + r * 0.5) % 1;
    ctx.strokeStyle = `rgba(239, 68, 68, ${(1 - pp) * 0.78 * lockProgress})`;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(lx, ly, 8 + pp * 62, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Hot beacon center dot
  ctx.fillStyle = "#ef4444";
  ctx.shadowColor = "rgba(239, 68, 68, 0.9)";
  ctx.shadowBlur = 22;
  ctx.beginPath();
  ctx.arc(lx, ly, 7.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(lx, ly, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;

  // Precision callout leader line
  const callIn = easeOutQuint(invLerp(0.35, 0.95, lockProgress));
  if (callIn > 0.01) {
    ctx.save();
    ctx.globalAlpha = alpha * callIn;
    ctx.strokeStyle = "rgba(248, 113, 113, 0.85)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(lx + 14, ly - 10);
    ctx.lineTo(lx + 54, ly - 44);
    ctx.lineTo(lx + 54 + 138 * callIn, ly - 44);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
  return { lx, ly };
}

// Broadcast subtle corner registration brackets + live telemetry chrome
function drawBroadcastChrome(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  isPortrait: boolean,
  alpha: number,
  darkTheme = true,
  label = "LIVE SIGNAL"
) {
  if (alpha <= 0.01) return;
  const padX = isPortrait ? 44 : 62;
  const padY = isPortrait ? 58 : 48;
  const brk = isPortrait ? 24 : 28;
  const lineCol = darkTheme ? "rgba(255,255,255,0.22)" : "rgba(15,23,42,0.18)";
  const textCol = darkTheme ? "rgba(226,232,240,0.78)" : "rgba(30,41,59,0.72)";

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = lineCol;
  ctx.lineWidth = 1.5;

  // 4 sleek viewfinder corner ticks
  const corners = [
    [padX, padY, 1, 1],
    [w - padX, padY, -1, 1],
    [padX, h - padY, 1, -1],
    [w - padX, h - padY, -1, -1],
  ];
  for (const [cx, cy, dx, dy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx + dx * brk, cy);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx, cy + dy * brk);
    ctx.stroke();
  }

  // Top-left live pill
  const blink = 0.55 + 0.45 * Math.sin(t * 7.2);
  ctx.fillStyle = `rgba(220, 38, 38, ${blink})`;
  ctx.beginPath();
  ctx.arc(padX + 14, padY + 26, 5.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.font = `700 ${isPortrait ? 18 : 15}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.letterSpacing = "3px";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillStyle = textCol;
  ctx.fillText(label, padX + 28, padY + 27);

  // Top-right mini frequency EQ bars (broadcast audio meter feel)
  const barCount = 5;
  const barBaseX = w - padX - barCount * 9;
  const barBaseY = padY + 34;
  for (let i = 0; i < barCount; i++) {
    const bh = 6 + Math.abs(Math.sin(t * (4.2 + i * 0.9) + i * 1.4)) * 15;
    ctx.fillStyle = i === 2 ? "#dc2626" : darkTheme ? "rgba(255,255,255,0.5)" : "rgba(15,23,42,0.45)";
    ctx.fillRect(barBaseX + i * 9, barBaseY - bh, 4, bh);
  }

  // Subtle bottom-left channel id
  ctx.font = `600 ${isPortrait ? 16 : 14}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.letterSpacing = "4px";
  ctx.fillStyle = darkTheme ? "rgba(203,213,225,0.58)" : "rgba(51,65,85,0.55)";
  ctx.fillText("TKE · J&K NETWORK", padX + 10, h - padY - 18);

  // Bottom-right timecode
  const sec = Math.floor(t);
  const ff = Math.floor((t - sec) * 60);
  const tc = `00:00:0${sec}:${String(ff).padStart(2, "0")}`;
  ctx.textAlign = "right";
  ctx.fillText(tc, w - padX - 10, h - padY - 18);

  ctx.restore();
}

// Floating ultra-fine broadcast dust particles
function drawDustMotes(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  count: number,
  alphaScale: number
) {
  ctx.save();
  for (let i = 0; i < count; i++) {
    const sx = pseudoRand(i * 1.9 + 3);
    const sy = pseudoRand(i * 2.7 + 11);
    const r = 1 + pseudoRand(i * 5.3) * 1.8;
    const x = ((sx * w + Math.sin(t * 0.4 + i) * 20) % w + w) % w;
    const y = ((sy * h - t * (16 + pseudoRand(i * 7.1) * 26)) % h + h) % h;
    const a = (0.2 + 0.8 * Math.abs(Math.sin(t * 1.6 + i * 2.1))) * 0.25 * alphaScale;
    ctx.globalAlpha = a;
    ctx.fillStyle = i % 4 === 0 ? "#f87171" : "#e2e8f0";
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// Slanted broadcast polygon path
function pathSlanted(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  skew: number
) {
  ctx.beginPath();
  ctx.moveTo(x + skew, y);
  ctx.lineTo(x + w + skew, y);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x, y + h);
  ctx.closePath();
}

interface LoadedImages {
  logo: HTMLImageElement | null;
  atalSetu: HTMLImageElement | null;
  billawar: HTMLImageElement | null;
  bani: HTMLImageElement | null;
  hiranagar: HTMLImageElement | null;
}

export function BroadcastIntro({
  mode = "studio",
  onComplete,
}: {
  mode?: "studio" | "splash";
  onComplete?: () => void;
} = {}) {
  const isSplash = mode === "splash";
  const [aspect, setAspect] = useState<AspectMode>(() => {
    if (isSplash && typeof window !== "undefined") {
      return window.innerHeight > window.innerWidth * 1.05 ? "9:16" : "16:9";
    }
    return "16:9";
  });
  const [voiceMode, setVoiceMode] = useState<VoiceMode>("hi");
  const [playing, setPlaying] = useState(true);
  const [muted, setMuted] = useState(false);
  const [audioBlocked, setAudioBlocked] = useState(false);
  const [inLightStage, setInLightStage] = useState(false);
  const [splashProgress, setSplashProgress] = useState(0);
  const [time, setTime] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportNotice, setExportNotice] = useState<string | null>(null);
  const [assetsReady, setAssetsReady] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imagesRef = useRef<LoadedImages>({
    logo: null,
    atalSetu: null,
    billawar: null,
    bani: null,
    hiranagar: null,
  });
  const grainRef = useRef<HTMLCanvasElement | null>(null);
  const sheenCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fontFamilyRef = useRef<string>('"Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif');
  const audioRef = useRef<IntroAudioSession | null>(null);
  const audioLaunchIdRef = useRef(0);
  const completedRef = useRef(false);
  const onCompleteRef = useRef(onComplete);
  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  const timeRef = useRef(0);
  const playingRef = useRef(true);
  const mutedRef = useRef(false);
  const aspectRef = useRef<AspectMode>(aspect);
  const voiceRef = useRef<VoiceMode>("hi");
  const lastFrameRef = useRef<number | null>(null);
  const lastUiSyncRef = useRef(0);
  const exportingRef = useRef(false);

  useEffect(() => {
    playingRef.current = playing;
  }, [playing]);
  useEffect(() => {
    mutedRef.current = muted;
    audioRef.current?.setMuted(muted);
  }, [muted]);
  useEffect(() => {
    aspectRef.current = aspect;
  }, [aspect]);
  useEffect(() => {
    voiceRef.current = voiceMode;
    preloadIntroVoice(voiceMode);
  }, [voiceMode]);

  useEffect(() => {
    grainRef.current = createCinemaGrain();
    sheenCanvasRef.current = document.createElement("canvas");
    preloadIntroVoice("hi");
    preloadIntroVoice("en");

    const computedFont = getComputedStyle(document.body).fontFamily;
    if (computedFont) fontFamilyRef.current = computedFont;

    const loadImg = (key: keyof LoadedImages, src: string, onDone: () => void) => {
      const img = new Image();
      img.decoding = "async";
      img.onload = onDone;
      img.onerror = onDone;
      img.src = src;
      imagesRef.current[key] = img;
    };

    let loaded = 0;
    const total = 5;
    const tick = () => {
      loaded += 1;
      if (loaded >= total) setAssetsReady(true);
    };

    loadImg("logo", "/images/kathua-express-logo-clean.png", tick);
    loadImg("atalSetu", "/images/kathua-basohli-atal-setu.jpg", tick);
    loadImg("billawar", "/images/kathua-billawar.jpg", tick);
    loadImg("bani", "/images/kathua-bani.jpg", tick);
    loadImg("hiranagar", "/images/kathua-hiranagar.jpg", tick);

    if (document.fonts?.ready) {
      void document.fonts.ready.then(() => {
        const f = getComputedStyle(document.body).fontFamily;
        if (f) fontFamilyRef.current = f;
      });
    }

    return () => {
      audioLaunchIdRef.current += 1;
      audioRef.current?.stop();
      audioRef.current = null;
    };
  }, []);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  // --- V5 FLAGSHIP BROADCAST NETWORK IDENT RENDERER ---
  const renderFrame = useCallback(
    (ctx: CanvasRenderingContext2D, t: number, mode: AspectMode, vMode: VoiceMode) => {
      const isPortrait = mode === "9:16";
      const w = isPortrait ? 1080 : 1920;
      const h = isPortrait ? 1920 : 1080;
      const font = fontFamilyRef.current;
      const imgs = imagesRef.current;

      if (ctx.canvas.width !== w || ctx.canvas.height !== h) {
        ctx.canvas.width = w;
        ctx.canvas.height = h;
      }

      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);

      // Base cinema obsidian slate
      const baseBg = ctx.createRadialGradient(
        w * 0.5,
        h * 0.48,
        40,
        w * 0.5,
        h * 0.5,
        Math.max(w, h) * 0.72
      );
      baseBg.addColorStop(0, "#141824");
      baseBg.addColorStop(0.55, "#090b11");
      baseBg.addColorStop(1, "#030407");
      ctx.fillStyle = baseBg;
      ctx.fillRect(0, 0, w, h);

      // Subtle architectural newsroom hairline grid behind dark acts
      if (t < 6.0) {
        ctx.save();
        ctx.globalAlpha = 0.06;
        ctx.strokeStyle = "#e2e8f0";
        ctx.lineWidth = 1;
        const step = isPortrait ? 90 : 100;
        const shiftX = (t * 24) % step;
        for (let gx = -step; gx < w + step; gx += step) {
          ctx.beginPath();
          ctx.moveTo(gx - shiftX, 0);
          ctx.lineTo(gx - shiftX, h);
          ctx.stroke();
        }
        for (let gy = 0; gy < h; gy += step) {
          ctx.beginPath();
          ctx.moveTo(0, gy);
          ctx.lineTo(w, gy);
          ctx.stroke();
        }
        ctx.restore();
      }

      // =========================================================
      // ACT 1: SATELLITE GLOBE & KATHUA SIGNAL LOCK (0.00 - 1.85s)
      // =========================================================
      if (t < 1.92) {
        const out = easeInOutCubic(invLerp(1.5, 1.88, t));
        const cx = w * 0.5;
        const cy = h * 0.5;
        const baseR = isPortrait ? 255 : 275;
        const globeScale = easeOutExpo(invLerp(0.0, 0.72, t)) * (1 + out * 0.95);
        const lockP = easeOutCubic(invLerp(0.22, 1.18, t));

        ctx.save();
        ctx.globalAlpha = 1 - out;

        // Horizontal razor ignition flare across center
        const flareP = easeOutExpo(invLerp(0.0, 0.85, t));
        drawAnamorphicFlare(
          ctx,
          cx,
          cy,
          w * (0.2 + flareP * 1.15),
          6 + 10 * Math.sin(clamp(t / 1.4) * Math.PI),
          0.88 * (1 - invLerp(0.95, 1.65, t)),
          "crimson"
        );

        // 3D Rotating Meridian Globe
        const targetPos = drawBroadcastGlobe(
          ctx,
          cx,
          cy,
          Math.max(10, baseR * globeScale),
          t * 0.72 - 0.35,
          0.32,
          lockP,
          t,
          easeOutCubic(invLerp(0.04, 0.55, t))
        );

        // Precision Kathua Lock-On Label next to callout leader line
        const lblIn = easeOutQuint(invLerp(0.55, 1.25, t));
        if (targetPos && lblIn > 0.01) {
          ctx.save();
          ctx.globalAlpha = (1 - out) * lblIn;
          const tx = targetPos.lx + 62;
          const ty = targetPos.ly - 62;
          ctx.textAlign = "left";
          ctx.textBaseline = "bottom";
          ctx.fillStyle = "#f87171";
          ctx.font = `800 ${isPortrait ? 20 : 18}px ui-monospace, SFMono-Regular, Menlo, monospace`;
          ctx.letterSpacing = "4px";
          ctx.fillText("KATHUA · J&K", tx, ty);

          ctx.textBaseline = "top";
          ctx.fillStyle = "rgba(226, 232, 240, 0.78)";
          ctx.font = `600 ${isPortrait ? 14 : 13}px ui-monospace, SFMono-Regular, Menlo, monospace`;
          ctx.letterSpacing = "2px";
          ctx.fillText("32.38° N  75.52° E", tx, ty + 24);
          ctx.restore();
        }

        // Crisp kinetic headline reveal at bottom of globe
        const headIn = easeOutQuint(invLerp(0.32, 1.12, t));
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, cy + baseR + 18, w, 140);
        ctx.clip();
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.font = `900 ${isPortrait ? 48 : 54}px ${font}`;
        ctx.letterSpacing = `${isPortrait ? 12 : 18}px`;
        ctx.fillStyle = "#ffffff";
        ctx.fillText(
          "KATHUA EXPRESS",
          cx,
          cy + baseR + (isPortrait ? 78 : 74) + (1 - headIn) * 62,
          w * 0.88
        );
        ctx.restore();

        drawDustMotes(ctx, w, h, t, 32, 0.85);
        drawBroadcastChrome(ctx, w, h, t, isPortrait, easeOutCubic(invLerp(0.1, 0.5, t)), true, "SIGNAL LOCK");
        ctx.restore();
      }

      // =========================================================
      // ACT 2: REAL ATAL SETU SUNSET & MONUMENTAL TITLE (1.72 - 4.00s)
      // =========================================================
      if (t >= 1.72 && t < 4.08) {
        const enter = invLerp(1.72, 2.28, t);
        const exit = invLerp(3.64, 4.04, t);
        const actP = invLerp(1.72, 4.04, t);

        ctx.save();
        // Cinematic iris/wipe entrance from center
        const wipe = easeOutQuint(enter);
        ctx.globalAlpha = easeOutCubic(enter) * (1 - easeInOutCubic(exit));

        // Real iconic Atal Setu sunset photograph with moody cinema zoom
        ctx.save();
        const zoom = 1.08 + actP * 0.14;
        drawCoverImage(ctx, imgs.atalSetu, 0, 0, w, h, zoom, 0.52 - actP * 0.06, 0.55);

        // Broadcast color-grade: rich obsidian vignette + warm crimson horizon tint
        const grade = ctx.createLinearGradient(0, 0, 0, h);
        grade.addColorStop(0, "rgba(7, 10, 18, 0.72)");
        grade.addColorStop(0.42, "rgba(18, 12, 16, 0.34)");
        grade.addColorStop(0.72, "rgba(15, 6, 10, 0.68)");
        grade.addColorStop(1, "rgba(4, 6, 10, 0.94)");
        ctx.fillStyle = grade;
        ctx.fillRect(0, 0, w, h);

        const vig = ctx.createRadialGradient(w * 0.5, h * 0.52, Math.min(w, h) * 0.25, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
        vig.addColorStop(0, "rgba(0,0,0,0)");
        vig.addColorStop(1, "rgba(3,4,8,0.68)");
        ctx.fillStyle = vig;
        ctx.fillRect(0, 0, w, h);

        // Delicate crimson-amber sunset accent bar across lower-third
        const barW = w * 0.22 * easeOutExpo(invLerp(1.9, 2.75, t));
        ctx.fillStyle = "rgba(220, 38, 38, 0.16)";
        ctx.fillRect(0, h * 0.5 - 120, barW, 240);
        ctx.restore();

        // Sweeping anamorphic flare along the Atal Setu horizon
        drawAnamorphicFlare(
          ctx,
          w * (0.3 + actP * 0.4),
          h * (isPortrait ? 0.52 : 0.56),
          w * 1.1,
          10,
          0.62 * wipe,
          "crimson"
        );

        // Monumental masked title (Voice of Kathua / कठुआ की आवाज़)
        const cx = w * 0.5;
        const headY = isPortrait ? h * 0.42 : h * 0.44;
        const titleIn = easeOutQuint(invLerp(1.88, 2.7, t));

        // Eyebrow pill tag
        const eyeIn = easeOutCubic(invLerp(1.85, 2.45, t));
        ctx.save();
        ctx.globalAlpha *= eyeIn;
        const eyeY = headY - (isPortrait ? 112 : 122);
        const pillText = "ATAL SETU  ·  BASOHLI  ·  KATHUA";
        ctx.font = `700 ${isPortrait ? 18 : 17}px ui-monospace, SFMono-Regular, Menlo, monospace`;
        ctx.letterSpacing = "5px";
        const pw = ctx.measureText(pillText).width + 44;
        ctx.fillStyle = "rgba(8, 10, 16, 0.68)";
        ctx.strokeStyle = "rgba(248, 113, 113, 0.55)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(cx - pw * 0.5, eyeY - 22, pw, 44, 22);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#fca5a5";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(pillText, cx, eyeY + 1);
        ctx.restore();

        // Main masked headline
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, headY - 96, w, 195);
        ctx.clip();
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.shadowColor = "rgba(0,0,0,0.8)";
        ctx.shadowBlur = 46;
        const mainGrad = ctx.createLinearGradient(0, headY - 70, 0, headY + 70);
        mainGrad.addColorStop(0, "#ffffff");
        mainGrad.addColorStop(1, "#e2e8f0");
        ctx.fillStyle = mainGrad;
        ctx.font = `900 ${isPortrait ? 78 : 140}px ${font}`;
        ctx.letterSpacing = vMode === "hi" ? "1px" : "2px";
        ctx.fillText(
          vMode === "hi" ? "कठुआ की आवाज़" : "VOICE OF KATHUA",
          cx,
          headY + (1 - titleIn) * 125,
          w * 0.88
        );
        ctx.restore();

        // Expanding crimson underline bar
        const ruleW = (isPortrait ? 240 : 340) * easeOutExpo(invLerp(2.12, 2.9, t));
        ctx.fillStyle = "#dc2626";
        ctx.fillRect(cx - ruleW * 0.5, headY + (isPortrait ? 98 : 108), ruleW, 5);

        // Sub-caption below rule
        const subIn = easeOutCubic(invLerp(2.3, 3.0, t));
        ctx.save();
        ctx.globalAlpha *= subIn * 0.92;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.font = `700 ${isPortrait ? 24 : 24}px ${font}`;
        ctx.letterSpacing = `${isPortrait ? 8 : 11}px`;
        ctx.fillStyle = "#f1f5f9";
        ctx.fillText(
          vMode === "hi" ? "हर तहसील  ·  हर खबर" : "DISTRICT KATHUA  ·  J&K",
          cx,
          headY + (isPortrait ? 148 : 162),
          w * 0.88
        );
        ctx.restore();

        // Minimal diagonal cinema speed line overlay
        ctx.save();
        ctx.globalAlpha *= 0.14;
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(w * 0.12 - actP * 80, h);
        ctx.lineTo(w * 0.34 - actP * 80, 0);
        ctx.moveTo(w * 0.78 + actP * 60, h);
        ctx.lineTo(w * 0.96 + actP * 60, 0);
        ctx.stroke();
        ctx.restore();

        drawDustMotes(ctx, w, h, t, 36, 0.9);
        drawBroadcastChrome(ctx, w, h, t, isPortrait, wipe, true, "ON AIR");
        ctx.restore();
      }

      // =========================================================
      // ACT 3: REAL DISTRICT TRIPTYCH MONTAGE (3.86 - 5.92s)
      // Synced to exact beats: 3.92s, 4.46s, 5.00s
      // =========================================================
      if (t >= 3.86 && t < 5.98) {
        const enter = easeOutCubic(invLerp(3.86, 4.06, t));
        const compress = easeInOutQuart(invLerp(5.44, 5.92, t));
        ctx.save();
        ctx.globalAlpha = enter;

        const panels =
          vMode === "hi"
            ? [
                {
                  num: "01",
                  word: "तेज़",
                  sub: "BILLAWAR · BREAKING",
                  img: imgs.billawar,
                  at: 3.92,
                },
                {
                  num: "02",
                  word: "सच्चा",
                  sub: "BANI · VERIFIED",
                  img: imgs.bani,
                  at: 4.46,
                },
                {
                  num: "03",
                  word: "बेबाक",
                  sub: "HIRANAGAR · FEARLESS",
                  img: imgs.hiranagar,
                  at: 5.0,
                },
              ]
            : [
                {
                  num: "01",
                  word: "FAST",
                  sub: "BILLAWAR · BREAKING",
                  img: imgs.billawar,
                  at: 3.92,
                },
                {
                  num: "02",
                  word: "VERIFIED",
                  sub: "BANI · GROUND TRUTH",
                  img: imgs.bani,
                  at: 4.46,
                },
                {
                  num: "03",
                  word: "FEARLESS",
                  sub: "HIRANAGAR · UNFILTERED",
                  img: imgs.hiranagar,
                  at: 5.0,
                },
              ];

        const gap = 8;
        const skew = isPortrait ? 0 : 72;

        panels.forEach((p, idx) => {
          const pIn = easeOutExpo(invLerp(p.at - 0.1, p.at + 0.34, t));
          if (pIn <= 0.001) return;

          const hitGlow = clamp(1 - Math.abs(t - p.at) * 3.8);
          const drift = invLerp(p.at - 0.1, 5.92, t);

          ctx.save();

          let px = 0;
          let py = 0;
          let pw = w;
          let ph = h;

          if (isPortrait) {
            // Vertical 3-row stacked cinematic photo strips on mobile/reels
            ph = (h - gap * 2) / 3;
            py = idx * (ph + gap);
            const slideX = (idx % 2 === 0 ? -1 : 1) * (1 - pIn) * w * 0.45;
            px = slideX;
            ctx.beginPath();
            ctx.rect(0, py, w, ph);
            ctx.clip();
          } else {
            // Dynamic angled 3-column newsroom triptych on TV/Desktop
            const colW = (w + skew * 2) / 3;
            px = -skew + idx * colW;
            py = (1 - pIn) * h * (idx % 2 === 0 ? 0.35 : -0.35);
            pw = colW - gap;
            ph = h;
            ctx.translate(0, py);
            pathSlanted(ctx, px, 0, pw, h, skew);
            ctx.clip();
          }

          // Real Kathua district photo with smooth slow zoom (covers slanted edge completely)
          drawCoverImage(
            ctx,
            p.img,
            px,
            isPortrait ? py : 0,
            isPortrait ? pw : pw + skew,
            ph,
            1.12 + drift * 0.12,
            0.5,
            0.46
          );

          // Rich editorial scrim so giant type pops at broadcast contrast
          const scrimTop = isPortrait ? py : 0;
          const scrim = ctx.createLinearGradient(0, scrimTop, 0, scrimTop + ph);
          scrim.addColorStop(0, "rgba(7, 9, 15, 0.58)");
          scrim.addColorStop(0.5, "rgba(10, 12, 20, 0.42)");
          scrim.addColorStop(1, "rgba(5, 7, 12, 0.86)");
          ctx.fillStyle = scrim;
          ctx.fillRect(px - 20, scrimTop, pw + skew + 40, ph);

          // Crisp hot crimson flash tint on exact audio hit beat
          if (hitGlow > 0.02) {
            ctx.fillStyle = `rgba(220, 38, 38, ${0.32 * hitGlow})`;
            ctx.fillRect(px - 20, scrimTop, pw + skew + 40, ph);
          }

          // Subtle leading red accent edge on panel divider
          if (!isPortrait) {
            ctx.strokeStyle = hitGlow > 0.15 ? "#f87171" : "rgba(220, 38, 38, 0.85)";
            ctx.lineWidth = hitGlow > 0.15 ? 8 : 4;
            ctx.beginPath();
            ctx.moveTo(px + skew, 0);
            ctx.lineTo(px, h);
            ctx.stroke();
          } else {
            ctx.fillStyle = hitGlow > 0.15 ? "#f87171" : "#dc2626";
            ctx.fillRect(0, py, w, hitGlow > 0.15 ? 8 : 4);
          }

          // Giant crisp editorial typography centered in each district frame
          const midX = isPortrait ? w * 0.5 : px + pw * 0.5 + skew * 0.5;
          const midY = isPortrait ? py + ph * 0.5 : h * 0.5;

          ctx.globalAlpha = enter * pIn * (1 - compress * 0.85);
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";

          // Tiny crisp number badge
          ctx.font = `700 ${isPortrait ? 20 : 18}px ui-monospace, SFMono-Regular, Menlo, monospace`;
          ctx.letterSpacing = "6px";
          ctx.fillStyle = "#f87171";
          ctx.fillText(p.num, midX, midY - (isPortrait ? 72 : 84));

          // Main kinetic word
          ctx.shadowColor = "rgba(0,0,0,0.78)";
          ctx.shadowBlur = 32;
          ctx.font = `900 ${isPortrait ? 92 : 88}px ${font}`;
          ctx.letterSpacing = vMode === "hi" ? "1px" : "2px";
          ctx.fillStyle = "#ffffff";
          ctx.fillText(p.word, midX, midY + (1 - pIn) * 32, isPortrait ? w * 0.86 : pw * 0.84);
          ctx.shadowBlur = 0;

          // Red underline accent
          const uw = (isPortrait ? 120 : 110) * pIn;
          ctx.fillStyle = "#dc2626";
          ctx.fillRect(midX - uw * 0.5, midY + (isPortrait ? 58 : 66), uw, 4);

          // Real district sub-label
          ctx.font = `700 ${isPortrait ? 18 : 15}px ui-monospace, SFMono-Regular, Menlo, monospace`;
          ctx.letterSpacing = "4px";
          ctx.fillStyle = "rgba(241, 245, 249, 0.9)";
          ctx.fillText(p.sub, midX, midY + (isPortrait ? 94 : 102));

          ctx.restore();
        });

        // Dramatic anticipation closing blast doors converging to center (5.44 -> 5.90s)
        if (compress > 0.01) {
          const shutterW = w * 0.52 * compress;
          ctx.fillStyle = "#080a10";
          ctx.fillRect(0, 0, shutterW, h);
          ctx.fillRect(w - shutterW, 0, shutterW, h);
          ctx.fillStyle = "#dc2626";
          ctx.fillRect(shutterW - 6, 0, 6, h);
          ctx.fillRect(w - shutterW, 0, 6, h);
          drawAnamorphicFlare(ctx, w * 0.5, h * 0.5, 420 * (1 - compress * 0.5), h * 0.4, compress * 0.95, "crimson");
        }

        drawBroadcastChrome(ctx, w, h, t, isPortrait, 0.95 * (1 - compress), true, "LIVE DESK");
        ctx.restore();
      }

      // =========================================================
      // ACT 4: FLAGSHIP PEARL-PLATINUM STUDIO LOCKUP (5.84 - 9.20s)
      // Matches the real Kathua Express transparent logo perfectly!
      // =========================================================
      if (t >= 5.84) {
        const reveal = easeOutExpo(invLerp(5.84, 6.46, t));
        const p = invLerp(5.84, INTRO_DURATION, t);
        const cx = w * 0.5;

        ctx.save();
        // Precision horizontal broadcast shutter parting from center
        const openW = w * reveal;
        ctx.beginPath();
        ctx.rect((w - openW) * 0.5, 0, openW, h);
        ctx.clip();

        // Museum-grade luminous pearl-platinum studio cyclorama
        const studioBg = ctx.createRadialGradient(
          cx,
          h * 0.4,
          40,
          cx,
          h * 0.5,
          Math.max(w, h) * 0.72
        );
        studioBg.addColorStop(0, "#ffffff");
        studioBg.addColorStop(0.54, "#f1f5f9");
        studioBg.addColorStop(1, "#cbd5e1");
        ctx.fillStyle = studioBg;
        ctx.fillRect(0, 0, w, h);

        // Echo of Act 1's Globe: Giant subtle rotating studio signal rings behind logo
        ctx.save();
        ctx.translate(cx, isPortrait ? h * 0.44 : h * 0.43);
        ctx.strokeStyle = "rgba(15, 23, 42, 0.055)";
        ctx.lineWidth = 1.6;
        for (const rScale of [0.28, 0.42, 0.58]) {
          ctx.beginPath();
          ctx.arc(0, 0, Math.max(w, h) * rScale, 0, Math.PI * 2);
          ctx.stroke();
        }
        // Subtle rotating dashed crimson broadcast arc
        ctx.rotate(t * 0.12);
        ctx.strokeStyle = "rgba(200, 30, 30, 0.18)";
        ctx.lineWidth = 2.5;
        ctx.setLineDash([18, 22]);
        ctx.beginPath();
        ctx.arc(0, 0, isPortrait ? w * 0.48 : h * 0.46, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();

        // Soft drifting studio gallery light ribbons
        ctx.save();
        ctx.translate(cx, h * 0.42);
        for (let i = 0; i < 3; i++) {
          const ang = -0.62 + i * 0.55 + p * 0.08;
          ctx.rotate(ang);
          ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
          ctx.fillRect(-90, -Math.max(w, h), 180, Math.max(w, h) * 2);
          ctx.rotate(-ang);
        }
        ctx.restore();

        // Subtle crimson top & bottom broadcast frame bars
        const frameBar = (isPortrait ? 8 : 10) * reveal;
        ctx.fillStyle = "#c81e1e";
        ctx.fillRect(0, 0, w, frameBar);
        ctx.fillStyle = "#0f172a";
        ctx.fillRect(0, h - frameBar, w, frameBar);

        // Real Clean Transparent Logo (1024x488)
        const logoIn = easeOutQuint(invLerp(5.94, 6.82, t));
        const activeLogo = imgs.logo;
        const logoCenterY = isPortrait ? h * 0.42 : h * 0.415;
        let logoBottomY = isPortrait ? h * 0.54 : h * 0.65;

        if (activeLogo && activeLogo.complete && activeLogo.naturalWidth > 0) {
          const targetW = isPortrait ? w * 0.88 : Math.min(w * 0.58, 1110);
          const ratio = activeLogo.naturalHeight / activeLogo.naturalWidth;
          const targetH = targetW * ratio;
          const heroScale = (1.1 - 0.1 * logoIn) * (1 + p * 0.028);
          logoBottomY = logoCenterY + targetH * 0.5;

          const drawX = -targetW * 0.5;
          const drawY = -targetH * 0.5;

          // Delicate natural ambient contact shadow
          ctx.save();
          ctx.globalAlpha = easeOutCubic(invLerp(6.15, 6.85, t)) * 0.22;
          const sg = ctx.createRadialGradient(
            cx,
            logoBottomY + 20,
            10,
            cx,
            logoBottomY + 20,
            targetW * 0.44
          );
          sg.addColorStop(0, "rgba(15, 23, 42, 0.52)");
          sg.addColorStop(1, "rgba(15, 23, 42, 0)");
          ctx.fillStyle = sg;
          ctx.fillRect(cx - targetW * 0.48, logoBottomY - 10, targetW * 0.96, 62);
          ctx.restore();

          ctx.save();
          ctx.translate(cx, logoCenterY + (1 - logoIn) * 26);
          ctx.scale(heroScale, heroScale);
          ctx.globalAlpha = easeOutCubic(invLerp(5.94, 6.32, t));

          ctx.shadowColor = "rgba(15, 23, 42, 0.18)";
          ctx.shadowBlur = 42;
          ctx.shadowOffsetY = 18;
          ctx.drawImage(activeLogo, drawX, drawY, targetW, targetH);
          ctx.shadowColor = "transparent";
          ctx.shadowBlur = 0;
          ctx.shadowOffsetY = 0;

          // Liquid silver specular sheen strictly masked to logo alpha pixels
          const sweep = invLerp(6.42, 7.62, t);
          if (sweep > 0 && sweep < 1 && sheenCanvasRef.current) {
            const sc = sheenCanvasRef.current;
            const cw = Math.max(1, Math.round(targetW));
            const ch = Math.max(1, Math.round(targetH));
            if (sc.width !== cw || sc.height !== ch) {
              sc.width = cw;
              sc.height = ch;
            }
            const sctx = sc.getContext("2d");
            if (sctx) {
              sctx.clearRect(0, 0, cw, ch);
              sctx.globalCompositeOperation = "source-over";
              sctx.drawImage(activeLogo, 0, 0, cw, ch);
              sctx.globalCompositeOperation = "source-atop";
              const sxPos = -cw * 0.34 + sweep * cw * 1.7;
              const lg = sctx.createLinearGradient(sxPos - 160, 0, sxPos + 160, ch * 0.65);
              lg.addColorStop(0, "rgba(255,255,255,0)");
              lg.addColorStop(0.5, "rgba(255,255,255,0.72)");
              lg.addColorStop(1, "rgba(255,255,255,0)");
              sctx.fillStyle = lg;
              sctx.fillRect(0, 0, cw, ch);
              ctx.save();
              ctx.globalCompositeOperation = "screen";
              ctx.drawImage(sc, drawX, drawY, targetW, targetH);
              ctx.restore();
            }
          }
          ctx.restore();
        }

        // Precision Newsroom Strapline Lockup (Zero cheesy triangle darts!)
        const tagIn = easeOutQuint(invLerp(6.32, 7.08, t));
        const strapY = logoBottomY + (isPortrait ? 74 : 74);
        ctx.save();
        ctx.globalAlpha = tagIn;

        // Clean hairline crimson-slate rule expanding outward
        const ruleHalf = (isPortrait ? 320 : 410) * easeOutExpo(invLerp(6.36, 7.16, t));
        const rGrad = ctx.createLinearGradient(cx - ruleHalf, strapY, cx + ruleHalf, strapY);
        rGrad.addColorStop(0, "rgba(200,30,30,0)");
        rGrad.addColorStop(0.25, "rgba(200,30,30,0.85)");
        rGrad.addColorStop(0.5, "rgba(15,23,42,0.95)");
        rGrad.addColorStop(0.75, "rgba(200,30,30,0.85)");
        rGrad.addColorStop(1, "rgba(200,30,30,0)");
        ctx.fillStyle = rGrad;
        ctx.fillRect(cx - ruleHalf, strapY - 34, ruleHalf * 2, 2.5);

        // Bold crisp red "VOICE OF KATHUA" strap badge
        const strapText = vMode === "hi" ? "कठुआ की आवाज़  ·  सत्य एवं निष्पक्ष" : "VOICE OF KATHUA";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = "#0f172a";
        ctx.font = `900 ${isPortrait ? 36 : 38}px ${font}`;
        ctx.letterSpacing = vMode === "hi" ? "2px" : "10px";
        ctx.fillText(strapText, cx, strapY + 6 + (1 - tagIn) * 14, w * 0.88);

        // District coverage strip underneath
        const distIn = easeOutCubic(invLerp(6.72, 7.45, t));
        ctx.globalAlpha = distIn * 0.72;
        ctx.fillStyle = "#334155";
        ctx.font = `700 ${isPortrait ? 17 : 16}px ui-monospace, SFMono-Regular, Menlo, monospace`;
        ctx.letterSpacing = `${isPortrait ? 3 : 6}px`;
        ctx.fillText(
          "KATHUA  ·  HIRANAGAR  ·  BILLAWAR  ·  BASOHLI  ·  BANI",
          cx,
          strapY + (isPortrait ? 60 : 62),
          w * 0.9
        );
        ctx.restore();

        // Sleek light-stage viewfinder chrome
        drawBroadcastChrome(ctx, w, h, t, isPortrait, easeOutCubic(invLerp(6.35, 6.9, t)), false, "LIVE NEWS");

        // Razor-thin vertical edge glow along blast doors while parting
        if (reveal < 0.99) {
          drawAnamorphicFlare(ctx, (w - openW) * 0.5, h * 0.5, 22, h, (1 - reveal) * 0.95, "white");
          drawAnamorphicFlare(ctx, (w + openW) * 0.5, h * 0.5, 22, h, (1 - reveal) * 0.95, "white");
        }

        ctx.restore();
      }

      // Subtle cinema grain overlay for true broadcast film texture
      if (grainRef.current) {
        ctx.save();
        const pat = ctx.createPattern(grainRef.current, "repeat");
        if (pat) {
          ctx.globalAlpha = t >= 6.0 ? 0.12 : 0.26;
          ctx.fillStyle = pat;
          ctx.fillRect(0, 0, w, h);
        }
        ctx.restore();
      }

      ctx.restore();
    },
    []
  );

  const restartAudio = useCallback(async (offset: number, captureStream = false) => {
    audioLaunchIdRef.current += 1;
    const launchId = audioLaunchIdRef.current;
    audioRef.current?.stop();
    audioRef.current = null;
    const session = await startIntroAudio({
      offset,
      muted: mutedRef.current,
      voiceMode: voiceRef.current,
      captureStream,
    });
    if (audioLaunchIdRef.current !== launchId) {
      session?.stop();
      return null;
    }
    audioRef.current = session;
    if (session) {
      const blocked = session.context.state !== "running" && !mutedRef.current;
      setAudioBlocked(blocked);
      session.context.onstatechange = () => {
        if (session.context.state === "running") {
          setAudioBlocked(false);
        }
      };
    }
    return session;
  }, []);

  // Auto-start unmuted audio on load (both splash & studio) + unlock on first user gesture
  useEffect(() => {
    const syncAspect = () => {
      if (!isSplash) return;
      const next: AspectMode = window.innerHeight > window.innerWidth * 1.05 ? "9:16" : "16:9";
      aspectRef.current = next;
      setAspect(next);
    };
    syncAspect();
    if (isSplash) {
      window.addEventListener("resize", syncAspect);
    }
    void restartAudio(0);

    const handleFirstGesture = (ev: Event) => {
      const target = ev.target as HTMLElement | null;
      if (target?.closest("button, a, input")) return;
      const wasRunning = audioRef.current?.context.state === "running";
      const ctx = unlockIntroAudio();
      if (!mutedRef.current && !completedRef.current && playingRef.current && !wasRunning) {
        setAudioBlocked(false);
        void restartAudio(timeRef.current);
      }
      if (ctx && wasRunning) {
        setAudioBlocked(false);
        window.removeEventListener("pointerdown", handleFirstGesture);
        window.removeEventListener("keydown", handleFirstGesture);
        window.removeEventListener("touchstart", handleFirstGesture);
      }
    };
    window.addEventListener("pointerdown", handleFirstGesture, { passive: true });
    window.addEventListener("keydown", handleFirstGesture, { passive: true });
    window.addEventListener("touchstart", handleFirstGesture, { passive: true });

    return () => {
      if (isSplash) window.removeEventListener("resize", syncAspect);
      window.removeEventListener("pointerdown", handleFirstGesture);
      window.removeEventListener("keydown", handleFirstGesture);
      window.removeEventListener("touchstart", handleFirstGesture);
    };
  }, [isSplash, restartAudio]);

  // 60fps animation loop
  useEffect(() => {
    let rafId = 0;
    const tick = (now: number) => {
      if (lastFrameRef.current === null) lastFrameRef.current = now;
      const dt = Math.min(0.05, (now - lastFrameRef.current) / 1000);
      lastFrameRef.current = now;

      if (playingRef.current) {
        timeRef.current += dt;
        if (timeRef.current >= INTRO_DURATION) {
          timeRef.current = INTRO_DURATION;
          playingRef.current = false;
          setPlaying(false);
          setTime(INTRO_DURATION);
          setSplashProgress(100);
          audioRef.current?.stop();
          audioRef.current = null;
          if (isSplash && !completedRef.current) {
            completedRef.current = true;
            onCompleteRef.current?.();
          }
        } else if (now - lastUiSyncRef.current > 50) {
          lastUiSyncRef.current = now;
          if (!isSplash) setTime(timeRef.current);
          if (isSplash) {
            setInLightStage(timeRef.current >= 5.95);
            setSplashProgress(Math.min(100, (timeRef.current / INTRO_DURATION) * 100));
          }
        }
      }

      const ctx = canvasRef.current?.getContext("2d");
      if (ctx) renderFrame(ctx, timeRef.current, aspectRef.current, voiceRef.current);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [renderFrame, isSplash]);

  const handleReplay = useCallback(() => {
    unlockIntroAudio();
    setExportNotice(null);
    timeRef.current = 0;
    setTime(0);
    lastFrameRef.current = null;
    playingRef.current = true;
    setPlaying(true);
    void restartAudio(0);
  }, [restartAudio]);

  const handleTogglePlay = useCallback(() => {
    if (exportingRef.current) return;
    const ctx = unlockIntroAudio();
    // If browser blocked autoplay and intro is playing silently, first tap unlocks sound without pausing!
    if (playingRef.current && !mutedRef.current && (audioBlocked || (ctx && ctx.state !== "running"))) {
      setAudioBlocked(false);
      void restartAudio(timeRef.current);
      return;
    }
    if (timeRef.current >= INTRO_DURATION - 0.05) {
      handleReplay();
      return;
    }
    const next = !playingRef.current;
    playingRef.current = next;
    setPlaying(next);
    lastFrameRef.current = null;
    if (next) {
      void restartAudio(timeRef.current);
    } else {
      audioLaunchIdRef.current += 1;
      audioRef.current?.stop();
      audioRef.current = null;
    }
  }, [audioBlocked, handleReplay, restartAudio]);

  const handleScrub = useCallback(
    (nextTime: number) => {
      if (exportingRef.current) return;
      unlockIntroAudio();
      timeRef.current = clamp(nextTime, 0, INTRO_DURATION);
      setTime(timeRef.current);
      if (playingRef.current) void restartAudio(timeRef.current);
    },
    [restartAudio]
  );

  const handleToggleMute = useCallback(() => {
    const ctx = unlockIntroAudio();
    // If browser suspended autoplay, first click UNLOCKS & keeps unmuted instead of muting!
    if (!mutedRef.current && (audioBlocked || (ctx && ctx.state !== "running") || !audioRef.current)) {
      setAudioBlocked(false);
      mutedRef.current = false;
      setMuted(false);
      if (playingRef.current) void restartAudio(timeRef.current);
      return;
    }
    setMuted((prev) => {
      const next = !prev;
      mutedRef.current = next;
      if (!next) {
        setAudioBlocked(false);
        if (!audioRef.current && playingRef.current) {
          void restartAudio(timeRef.current);
        } else {
          audioRef.current?.setMuted(false);
        }
      } else {
        audioRef.current?.setMuted(true);
      }
      return next;
    });
  }, [audioBlocked, restartAudio]);

  const handleSkipSplash = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    playingRef.current = false;
    audioLaunchIdRef.current += 1;
    audioRef.current?.stop();
    audioRef.current = null;
    onCompleteRef.current?.();
  }, []);

  const handleToggleFullscreen = useCallback(async () => {
    if (!stageRef.current) return;
    try {
      if (!document.fullscreenElement) await stageRef.current.requestFullscreen();
      else await document.exitFullscreen();
    } catch {
      // ignore denied fullscreen
    }
  }, []);

  const handleExportVideo = useCallback(async () => {
    const canvas = canvasRef.current;
    if (!canvas || exportingRef.current) return;
    if (typeof MediaRecorder === "undefined" || typeof canvas.captureStream !== "function") {
      setExportNotice("Direct export not supported in this browser — use Fullscreen + screen record.");
      return;
    }

    unlockIntroAudio();
    exportingRef.current = true;
    setExporting(true);
    setExportProgress(0);
    setExportNotice(null);
    playingRef.current = false;
    setPlaying(false);
    timeRef.current = 0;
    setTime(0);

    const audioSession = await restartAudio(0, true);
    const { mimeType, ext } = pickSupportedRecorderMime();
    const videoStream = canvas.captureStream(60);
    const tracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()];
    if (audioSession?.stream) tracks.push(...audioSession.stream.getAudioTracks());
    const combined = new MediaStream(tracks);

    let recorder: MediaRecorder;
    try {
      recorder = mimeType
        ? new MediaRecorder(combined, { mimeType, videoBitsPerSecond: 14_000_000 })
        : new MediaRecorder(combined, { videoBitsPerSecond: 14_000_000 });
    } catch {
      recorder = new MediaRecorder(combined);
    }

    const chunks: Blob[] = [];
    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunks.push(ev.data);
    };
    const done = new Promise<Blob>((resolve) => {
      recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType || "video/webm" }));
    });

    lastFrameRef.current = null;
    playingRef.current = true;
    setPlaying(true);
    recorder.start(120);

    const progressTimer = window.setInterval(() => {
      setExportProgress(Math.min(99, Math.round((timeRef.current / INTRO_DURATION) * 100)));
    }, 80);

    await new Promise<void>((resolve) => {
      const check = () => {
        if (timeRef.current >= INTRO_DURATION - 0.02 || !exportingRef.current) resolve();
        else setTimeout(check, 60);
      };
      check();
    });

    window.clearInterval(progressTimer);
    setExportProgress(100);
    setTimeout(() => {
      if (recorder.state !== "inactive") recorder.stop();
    }, 220);

    const blob = await done;
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `kathua-express-intro-${aspectRef.current.replace(":", "x")}-${voiceRef.current}.${ext}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);

    exportingRef.current = false;
    setExporting(false);
    setExportNotice(
      `Exported ${ext.toUpperCase()} (${(blob.size / (1024 * 1024)).toFixed(1)} MB) — ${
        aspectRef.current === "16:9" ? "1920×1080" : "1080×1920"
      } @ 60fps`
    );
  }, [restartAudio]);

  // --- FULLSCREEN SPLASH MODE (Minimal Mute + Skip + sleek progress hairline) ---
  if (isSplash) {
    return (
      <div
        className={`relative w-full h-full flex items-center justify-center transition-colors duration-500 select-none ${
          inLightStage ? "bg-[#cbd5e1]" : "bg-[#030407]"
        }`}
      >
        <canvas ref={canvasRef} className="w-full h-full block object-contain" />

        <div className="absolute inset-x-0 bottom-[max(1.5rem,calc(env(safe-area-inset-bottom)+0.75rem))] px-5 sm:px-8 flex items-center justify-between gap-3 pointer-events-none">
          <button
            type="button"
            onClick={handleToggleMute}
            aria-label={muted ? "Unmute sound" : audioBlocked ? "Enable sound" : "Mute sound"}
            className={`pointer-events-auto inline-flex items-center gap-2 px-3.5 py-2 rounded-full text-xs font-semibold backdrop-blur-md border transition-colors cursor-pointer ${
              audioBlocked && !muted
                ? "bg-[#C81E1E] hover:bg-[#b01919] text-white border-red-400/50 shadow-lg shadow-red-900/40 animate-pulse"
                : inLightStage
                ? "bg-[#0f172a]/10 hover:bg-[#0f172a]/18 text-[#0f172a] border-[#0f172a]/20"
                : "bg-white/10 hover:bg-white/18 text-white/90 border-white/20"
            }`}
          >
            {muted ? (
              <VolumeX className="w-4 h-4" />
            ) : (
              <Volume2 className="w-4 h-4" />
            )}
            <span>{muted ? "Unmute" : audioBlocked ? "Tap for Sound" : "Mute"}</span>
          </button>

          <button
            type="button"
            onClick={handleSkipSplash}
            className={`pointer-events-auto inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold backdrop-blur-md border transition-colors cursor-pointer ${
              inLightStage
                ? "bg-[#0f172a]/85 hover:bg-[#0f172a] text-white border-transparent"
                : "bg-white/10 hover:bg-white/18 text-white/90 border-white/20"
            }`}
          >
            <span>Skip Intro</span>
            <span aria-hidden="true">→</span>
          </button>
        </div>

        {/* Ultra-thin broadcast progress line along bottom edge */}
        <div className="absolute inset-x-0 bottom-0 h-[3px] bg-black/20 pointer-events-none">
          <div
            className="h-full bg-[#dc2626] transition-[width] duration-75 ease-linear"
            style={{ width: `${splashProgress}%` }}
          />
        </div>
      </div>
    );
  }

  // --- STUDIO MODE (/intro) ---
  return (
    <div className="min-h-screen bg-[#06070c] text-white flex flex-col">
      <header className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 border-b border-white/10">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-white/75 hover:text-white transition-colors px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </Link>
          <div className="min-w-0">
            <h1 className="text-sm sm:text-base font-bold tracking-tight truncate">
              The Kathua Express — Broadcast Intro Studio
            </h1>
            <p className="text-[11px] sm:text-xs text-white/50 truncate">
              3D Signal Globe · Real Kathua Aerials · 1080p 60fps · Video Export
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="inline-flex rounded-lg bg-white/5 border border-white/10 p-0.5">
            {(
              [
                { id: "hi", label: "Hindi VO" },
                { id: "en", label: "English VO" },
                { id: "off", label: "Music Only" },
              ] as const
            ).map((v) => (
              <button
                key={v.id}
                type="button"
                disabled={exporting}
                onClick={() => {
                  voiceRef.current = v.id;
                  setVoiceMode(v.id);
                  handleReplay();
                }}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer disabled:opacity-40 ${
                  voiceMode === v.id
                    ? "bg-[#C81E1E] text-white"
                    : "text-white/65 hover:text-white"
                }`}
              >
                {v.label}
              </button>
            ))}
          </div>

          <div className="inline-flex rounded-lg bg-white/5 border border-white/10 p-0.5">
            {(["16:9", "9:16"] as const).map((m) => (
              <button
                key={m}
                type="button"
                disabled={exporting}
                onClick={() => {
                  setAspect(m);
                  handleReplay();
                }}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer disabled:opacity-40 ${
                  aspect === m
                    ? "bg-white text-[#0a0b10]"
                    : "text-white/65 hover:text-white"
                }`}
              >
                {m === "16:9" ? "16:9 TV" : "9:16 Reel"}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 py-5 sm:py-6 flex flex-col items-center justify-center gap-4">
        <div
          ref={stageRef}
          className={`relative bg-[#040508] rounded-2xl overflow-hidden border border-white/12 shadow-[0_30px_90px_rgba(0,0,0,0.68)] flex items-center justify-center group ${
            isFullscreen
              ? "w-screen h-screen rounded-none border-0"
              : aspect === "16:9"
              ? "w-full max-w-[1180px] aspect-video"
              : "w-full max-w-[390px] aspect-[9/16]"
          }`}
          onClick={handleTogglePlay}
        >
          <canvas
            ref={canvasRef}
            className={`${
              isFullscreen ? "max-w-full max-h-full" : "w-full h-full"
            } block object-contain cursor-pointer`}
          />

          {!assetsReady && (
            <div className="absolute inset-0 flex items-center justify-center bg-[#040508]/90 text-xs font-semibold tracking-widest uppercase text-white/60">
              Loading broadcast assets…
            </div>
          )}

          {exporting && (
            <div
              className="absolute top-4 right-4 flex items-center gap-2.5 px-3.5 py-2 rounded-full bg-black/80 backdrop-blur-md border border-red-500/40 text-xs font-semibold"
              onClick={(e) => e.stopPropagation()}
            >
              <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
              <span>Exporting… {exportProgress}%</span>
            </div>
          )}

          {isFullscreen && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                void handleToggleFullscreen();
              }}
              className="absolute bottom-5 right-5 opacity-0 group-hover:opacity-100 transition-opacity px-3 py-2 rounded-lg bg-black/70 border border-white/20 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Minimize2 className="w-3.5 h-3.5" /> Exit
            </button>
          )}
        </div>

        <div className="w-full max-w-[1180px] rounded-2xl bg-[#0e1017] border border-white/10 p-3 sm:p-4 flex flex-col gap-3">
          <div className="flex items-center gap-3">
            <span className="text-[11px] font-mono text-white/60 tabular-nums w-10">
              {time.toFixed(1)}s
            </span>
            <input
              type="range"
              min={0}
              max={INTRO_DURATION}
              step={0.02}
              value={time}
              disabled={exporting}
              onChange={(e) => handleScrub(parseFloat(e.target.value))}
              aria-label="Intro timeline scrubber"
              className="flex-1 accent-[#c81e1e] h-1.5 cursor-pointer disabled:opacity-40"
            />
            <span className="text-[11px] font-mono text-white/45 tabular-nums w-10 text-right">
              {INTRO_DURATION.toFixed(1)}s
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleTogglePlay}
                disabled={exporting}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white text-[#0a0b10] hover:bg-white/90 text-xs sm:text-sm font-bold transition-colors cursor-pointer disabled:opacity-40"
              >
                {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                <span>{playing ? "Pause" : time >= INTRO_DURATION - 0.05 ? "Play Again" : "Play"}</span>
              </button>

              <button
                type="button"
                onClick={handleReplay}
                disabled={exporting}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/8 hover:bg-white/14 border border-white/12 text-xs sm:text-sm font-semibold transition-colors cursor-pointer disabled:opacity-40"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Replay</span>
              </button>

              <button
                type="button"
                onClick={handleToggleMute}
                className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                  audioBlocked && !muted
                    ? "bg-[#C81E1E] hover:bg-[#b01919] border-red-400/50 text-white animate-pulse"
                    : "bg-white/8 hover:bg-white/14 border-white/10"
                }`}
                aria-label={muted ? "Unmute audio" : audioBlocked ? "Enable sound" : "Mute audio"}
              >
                {muted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4" />}
                {audioBlocked && !muted && <span>Sound On</span>}
              </button>

              <button
                type="button"
                onClick={() => void handleToggleFullscreen()}
                className="inline-flex items-center justify-center p-2 rounded-xl bg-white/8 hover:bg-white/14 border border-white/10 transition-colors cursor-pointer"
                aria-label="Toggle fullscreen"
              >
                <Maximize2 className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => void handleExportVideo()}
              disabled={exporting}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#C81E1E] hover:bg-[#b01919] text-white text-xs sm:text-sm font-bold shadow-lg shadow-red-900/25 transition-colors cursor-pointer disabled:opacity-50"
            >
              <Download className="w-4 h-4" />
              <span>
                {exporting
                  ? `Exporting ${exportProgress}%…`
                  : `Export ${aspect === "16:9" ? "1080p" : "Reel"} Video`}
              </span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-white/8 text-[11px] text-white/50">
            <span className="mr-1 font-medium text-white/35">Scenes:</span>
            {[
              { label: "1. Signal Globe", t: 0.9 },
              { label: "2. Atal Setu", t: 2.75 },
              { label: "3. District Montage", t: 5.25 },
              { label: "4. Logo Lockup", t: 7.5 },
            ].map((b) => (
              <button
                key={b.label}
                type="button"
                disabled={exporting}
                onClick={() => handleScrub(b.t)}
                className="px-2.5 py-1 rounded-md bg-white/5 hover:bg-white/10 border border-white/8 hover:text-white transition-colors cursor-pointer disabled:opacity-40"
              >
                {b.label}
              </button>
            ))}
          </div>

          {exportNotice && (
            <p className="text-xs font-semibold text-emerald-400 pt-1">{exportNotice}</p>
          )}
        </div>
      </main>
    </div>
  );
}
