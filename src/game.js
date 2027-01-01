/* =========================================================
   game.js — 龟龟叠叠乐 · 玩法 / HUD / 音乐 / 相机
   ========================================================= */
(function () {
'use strict';
const A = window.ART, $ = id => document.getElementById(id);
const cv = $('game'), ctx = cv.getContext('2d');
const clamp = A.clamp, frac = p => p - Math.floor(p);
const easeOutCubic = x => 1 - Math.pow(1 - x, 3);
const easeOutBack = x => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };

/* ---------- 世界尺寸 ---------- */
const VW = 480, VH = 900, W0 = 220, CAM0 = -640;
const HOVER = 90;          // 悬停的乌龟离塔顶多高
const FOLLOW = 446;        // 塔顶最高只升到离画面上沿这么远，再叠镜头就跟着上移
const NORMAL_GOAL = 10, DOOM_GOAL = 20, DOOM_TURN_LAYER = 10;
const MAX_LAYER = DOOM_GOAL, MIN_FRAC = 0.24, MAX_MUL = 1.06, DOOM_MAX_MUL = 1.50, OVER_TOL = 1.005;
const REVERSE_MIN = 1.03, REVERSE_TOL = 0.003, REVERSE_PERFECT = 1.05;
let W = 1, H = 1, DPR = 1, S = 1, OY = 0;

function resize() {
  const r = cv.getBoundingClientRect();
  W = Math.max(1, r.width || 1); H = Math.max(1, r.height || 1);
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
  S = Math.min(W / VW, H / VH); OY = (H - VH * S) / 2;
  A.setScale(S * DPR);
  skyCache.key = '';
  sizeWheel();
  if (G.state === 'title' && G.demo) G.camT = titleCam();
}
window.addEventListener('resize', resize);

/* ---------- 配置 ---------- */
const hardSpeedAt = n => n < 5 ? 1.00 : Math.max(0.42, 0.92 - (n - 5) * 0.10);
const DIFFS = {
  easy: {
    name: '小白', speedAt: () => 1.00, perfect: 0.940, blindFrom: null, jackW: 1.0,
    note: '小白：等同原标准，稳定节奏，完美窗口 94%'
  },
  normal: {
    name: '噩梦', speedAt: n => n < 7 ? 1.00 : Math.max(0.50, 1.00 - (n - 6) * 0.125),
    perfect: 0.950, blindFrom: 8, jackW: 0.72,
    note: '噩梦：第 7 只起逐只加速，终速为旧街机 1.6 倍'
  },
  hard: {
    name: '地狱', speedAt: hardSpeedAt,
    perfect: 0.965, blindFrom: 7, jackW: 0.48,
    note: '地狱：第 5 只起加速，红龟平滑加减速，金龙龟变异闪烁'
  },
  doom: {
    name: '末日', speedAt: n => n <= NORMAL_GOAL ? hardSpeedAt(n) : Math.max(0.30, 0.42 - (n - NORMAL_GOAL) * 0.012),
    perfect: 0.965, blindFrom: 7, jackW: 0.40,
    note: '末日：前 10 层同地狱；金龙后反转叠 20 层，上层必须更大且逐层提速'
  }
};
const LADDER = [5, 10, 20, 50, 60, 120, 200, 300, 500];
const LAYERS = [
  { period: 2300, mode: 'linear', tip: '匀速胀缩，比下面略小时按下' },
  { period: 2000, mode: 'linear', tip: '' },
  { period: 1750, mode: 'linear', tip: '快一点了' },
  { period: 1520, mode: 'linear', tip: '' },
  { period: 1320, mode: 'linear', tip: '过半了，稳住' },
  { period: 1140, mode: 'linear', tip: '' },
  { period: 980,  mode: 'linear', tip: '节奏更紧' },
  { period: 840,  mode: 'linear', tip: '真正的考验' },
  { period: 700,  mode: 'linear', tip: '还剩两只' },
  { period: 560,  mode: 'pulse',  tip: '终盘心跳变速！' }
];

/* ---------- 存档键名（要在 G 初始化之前声明，G.records 会立刻读取） ---------- */
const REC_KEY = 'mengshou_stack_records_v1';
const PREF_KEY = 'mengshou_stack_prefs_v1';
const RECORD_VERSION = 3;
const LEADERBOARD_API = 'https://turtleee-api.azurewebsites.net/api/leaderboard';
const RUNS_API = 'https://turtleee-api.azurewebsites.net/api/runs';
const OFFLINE_BOARD = location.search.indexOf('offline') >= 0;
const BOARD_KEYS = ['easy', 'normal', 'hard', 'doom'];
const MAX_BEHAVIOR_EVENTS = 32;

/* ---------- 全局状态 ---------- */
const G = {
  state: 'title', diff: 'normal', theme: 'park', char: 'turtle', coins: 5, tickets: 0, pool: 888, poolShow: 888,
  records: loadRecords(), recView: 'normal', recBoard: 'main', playerName: '', highlightRecordId: '', recFromRun: false,
  boards: {
    easy: { records: [], total: 0, loaded: false, loading: false, error: '', promise: null },
    normal: { records: [], total: 0, loaded: false, loading: false, error: '', promise: null },
    hard: { records: [], total: 0, loaded: false, loading: false, error: '', promise: null },
    doom: { records: [], total: 0, loaded: false, loading: false, error: '', promise: null }
  },
  shameBoards: {
    easy: { records: [], total: 0, loaded: false, loading: false, error: '', promise: null },
    normal: { records: [], total: 0, loaded: false, loading: false, error: '', promise: null },
    hard: { records: [], total: 0, loaded: false, loading: false, error: '', promise: null },
    doom: { records: [], total: 0, loaded: false, loading: false, error: '', promise: null }
  },
  boardMine: {}, submittingName: false,
  stack: [], active: null, falling: null, demo: null, demoPhase: 0, demoK: 0,
  layer: 0, phase: 0, aimT: 0, aimTimeMs: 0, lastUpdate: 0, perfects: 0, combo: 0, bestCombo: 0, runMs: 0, pendingRun: null,
  coverages: [],
  playToken: 0, runSession: null, runSessionPromise: null, runInputs: [], runQueue: Promise.resolve(),
  runRequestError: null, rankedEligible: false, verifiedRun: null, verifiedRunPromise: null, runVerificationError: null,
  behaviorStart: 0, behaviorEvents: [], behaviorLastMove: -1,
  meterVisible: false, meterR: 1, meterBeat: 0,
  chaosRate: 1, chaosFrom: 1, chaosTarget: 1, chaosLeft: 0, chaosTotal: 1, chaosBeat: 0,
  cam: CAM0, camT: CAM0, shake: 0, flash: 0, beatFlash: 0, time: 0, resultReady: false,
  particles: [], popups: [], rings: [], confetti: [], timers: []
};
const diff = () => DIFFS[G.diff];
const theme = () => A.THEMES[G.theme];
const cfg = (layer = G.layer) => LAYERS[Math.min(layer, LAYERS.length - 1)];
const topT = () => G.stack[G.stack.length - 1];
const goalNow = (d = G.diff) => d === 'doom' ? DOOM_GOAL : NORMAL_GOAL;
const doomReverse = (layer = G.layer) => G.diff === 'doom' && layer >= DOOM_TURN_LAYER;
const chaosMode = (layer = G.layer) => (G.diff === 'hard' || G.diff === 'doom') && layer === NORMAL_GOAL - 2;
const mutationMode = (layer = G.layer) => (G.diff === 'hard' || G.diff === 'doom') && layer === NORMAL_GOAL - 1;
const blind = () => doomReverse() ? false : (mutationMode() || (diff().blindFrom != null && G.layer >= diff().blindFrom));
const luckOf = () => clamp(G.perfects / goalNow(), 0, 1);
const levelValue = n => n <= 0 ? 0 : LADDER[Math.min(n, 9) - 1];
const maxMul = () => doomReverse() ? DOOM_MAX_MUL : (G.layer === 0 ? 1.0 : MAX_MUL);
const baseRate = (layer = G.layer) => chaosMode(layer)
  ? chaosBaseRate(layer) * G.chaosRate
  : 1 / (cfg(layer).period * diff().speedAt(layer + 1));
const stackTopY = () => { const t = topT(); return t.y - A.topOf(t); };
const landingY = (below, w) => below.y - A.stackDY(below, w);
function browserSignals() {
  const automation = !!(
    window.domAutomation
    || window.domAutomationController
    || window._phantom
    || window.callPhantom
    || window.__playwright__binding__
    || window.__pw_manual
    || window.__puppeteer_evaluation_script__
    || Object.keys(window).some(key => key.indexOf('__playwright') === 0 || key.indexOf('__puppeteer') === 0)
    || Object.keys(document).some(key => key.indexOf('$cdc_') === 0)
  );
  return { webdriver: navigator.webdriver === true, automation };
}
function resetBehaviorCapture() {
  G.behaviorStart = performance.now();
  G.behaviorEvents = [];
  G.behaviorLastMove = -1;
}
function recordBehaviorInput(kind, event) {
  if (G.state !== 'aim') return;
  if (kind === 0) {
    if (G.behaviorEvents.length >= MAX_BEHAVIOR_EVENTS) return;
    if (G.behaviorLastMove >= 0 && performance.now() - G.behaviorLastMove < 48) return;
    G.behaviorLastMove = performance.now();
  } else if (G.behaviorEvents.length >= MAX_BEHAVIOR_EVENTS - 1) {
    G.behaviorEvents.shift();
  }
  const rect = cv.getBoundingClientRect();
  const x = rect.width > 0 ? (Number(event.clientX || 0) - rect.left) / rect.width : 0;
  const y = rect.height > 0 ? (Number(event.clientY || 0) - rect.top) / rect.height : 0;
  const pointerType = event.pointerType === 'touch' ? 1
    : event.pointerType === 'pen' ? 2
      : kind === 2 ? 3 : 0;
  G.behaviorEvents.push([
    Math.max(0, Math.round(performance.now() - G.behaviorStart)),
    kind,
    Math.round(clamp(x, -0.2, 1.2) * 10000) / 10000,
    Math.round(clamp(y, -0.2, 1.2) * 10000) / 10000,
    Math.round(clamp(Number(event.pressure) || 0, 0, 1) * 100) / 100,
    pointerType,
    event.isTrusted ? 1 : 0
  ]);
}
function shapeS(mode, p) {
  if (mode === 'linear') return p < 0.5 ? p * 2 : (1 - p) * 2;
  const s = 0.5 - 0.5 * Math.cos(2 * Math.PI * p);
  return Math.pow(s, 1.7);
}
function widthAt(p) { const lo = W0 * MIN_FRAC, hi = W0 * maxMul(); return lo + (hi - lo) * shapeS(cfg().mode, frac(p)); }
const CHAOS_LAMBDA = 0.018;
const CHAOS_RATES = [1.00, 1.02, 1.04, 1.06];
const CHAOS_START_RATE = 1.02;
function chaosBaseRate(layer = G.layer) {
  return 1 / (LAYERS[NORMAL_GOAL - 3].period * diff().speedAt(NORMAL_GOAL - 2));
}
function chaosPhaseAt(ms, chaos) {
  if (!chaos || !Array.isArray(chaos.intervals) || !chaos.intervals.length) return ms * CHAOS_START_RATE;
  let elapsed = Math.max(0, ms), phase = 0;
  for (const interval of chaos.intervals) {
    if (elapsed <= interval.startMs) break;
    const duration = Math.min(elapsed, interval.endMs) - interval.startMs;
    if (duration <= 0) continue;
    if (interval.shape === 'smooth' || chaos.version === 2) {
      const total = Math.max(1, interval.endMs - interval.startMs);
      const progress = clamp(duration / total, 0, 1);
      phase += interval.fromRate * duration
        + (interval.targetRate - interval.fromRate) * total
        * (Math.pow(progress, 3) - 0.5 * Math.pow(progress, 4));
    } else {
      const decay = Math.exp(-CHAOS_LAMBDA * duration);
      phase += interval.targetRate * duration + (interval.fromRate - interval.targetRate) * (1 - decay) / CHAOS_LAMBDA;
    }
    if (elapsed <= interval.endMs) return phase;
  }
  const last = chaos.intervals[chaos.intervals.length - 1];
  if (elapsed > last.endMs) phase += (elapsed - last.endMs) * last.targetRate;
  return phase;
}
function mutationAtAimTime(ms, mutation) {
  const steps = mutation && Array.isArray(mutation.steps) ? mutation.steps : [];
  for (let index = 0; index < steps.length; index++) {
    if (ms < steps[index].untilMs) return { index, factor: steps[index].factor };
  }
  const last = steps[steps.length - 1];
  return { index: Math.max(0, steps.length - 1), factor: last ? last.factor : 1.02 };
}
function phaseAtAimTime(ms) {
  const challenge = G.runSession && G.runSession.challenge;
  if (chaosMode() && challenge && challenge.chaos) {
    return chaosPhaseAt(ms, challenge.chaos) * chaosBaseRate();
  }
  return ms * baseRate();
}
function mkChar(w, tier) {
  return { w, x: 0, y: 0, tier, kind: G.char, sq: 1, sqv: 0, rot: 0, expr: 'idle', exprT: 0, blink: 0, blinkNext: 1 + Math.random() * 3, look: 0, paddle: 0, sweat: 0, risk: 0, riskTarget: 0 };
}
function after(t, fn) { G.timers.push({ t, fn }); }
const restExpr = (i, n) => (n - 1 - i >= 2 + i * 3 ? 'strain' : 'idle');   // i：从下往上第几只，n：总数
function setExpr(t, e, dur) { t.expr = e; t.exprT = dur; }

/* =========================================================
   音频
   ========================================================= */
const AU = { ctx: null, master: null, sfx: null, mus: null, noise: null, muted: false, musicOn: true };
const now = () => AU.ctx.currentTime;
function ensureAudio() {
  try {
    if (!AU.ctx) {
      const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
      const c = new C(); AU.ctx = c;
      AU.master = c.createGain(); AU.master.gain.value = AU.muted ? 0 : 0.7; AU.master.connect(c.destination);
      AU.sfx = c.createGain(); AU.sfx.gain.value = 1; AU.sfx.connect(AU.master);
      AU.mus = c.createGain(); AU.mus.gain.value = AU.musicOn ? 0.42 : 0; AU.mus.connect(AU.master);
      const b = c.createBuffer(1, c.sampleRate, c.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      AU.noise = b;
    }
    if (AU.ctx.state === 'suspended') AU.ctx.resume();
  } catch (e) { }
}
function tone(type, f, t, dur, vol, dest, o) {
  o = o || {}; const c = AU.ctx; if (!c) return;
  const os = c.createOscillator(), g = c.createGain();
  os.type = type; os.frequency.setValueAtTime(f, t);
  if (o.slide) os.frequency.exponentialRampToValueAtTime(Math.max(20, o.slide), t + (o.slideT || dur));
  const a = o.att || 0.005;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(vol, 0.0002), t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + dur);
  os.connect(g); g.connect(dest || AU.sfx);
  os.start(t); os.stop(t + a + dur + 0.05);
}
function nz(t, dur, vol, ft, fq, dest) {
  const c = AU.ctx; if (!c) return;
  const s = c.createBufferSource(); s.buffer = AU.noise;
  const f = c.createBiquadFilter(); f.type = ft || 'highpass'; f.frequency.value = fq || 6000;
  const g = c.createGain(); g.gain.setValueAtTime(Math.max(vol, 0.0002), t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(dest || AU.sfx);
  s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.03);
}
const SFX = {
  click() { if (AU.ctx) tone('triangle', 560, now(), 0.06, 0.10); },
  coin() { if (!AU.ctx) return; const t = now(); tone('square', 988, t, 0.07, 0.06); tone('square', 1319, t + 0.07, 0.28, 0.06); },
  drop() { if (!AU.ctx) return; const t = now(); tone('sine', 880, t, 0.16, 0.08, null, { slide: 300 }); nz(t, 0.14, 0.04, 'bandpass', 2200); },
  land(n) { if (!AU.ctx) return; const t = now(); tone('sine', 170 + n * 18, t, 0.22, 0.42, null, { slide: 62 }); nz(t, 0.09, 0.12, 'lowpass', 800); tone('triangle', 240, t + 0.03, 0.14, 0.07, null, { slide: 520 }); },
  perfect(combo) {
    if (!AU.ctx) return; const t = now(), b = 660 * Math.pow(2, Math.min(combo - 1, 6) / 12);
    [0, 4, 7, 12, 16].forEach((s, i) => tone('sine', b * Math.pow(2, s / 12), t + i * 0.05, 0.45, 0.10));
    nz(t + 0.05, 0.3, 0.04, 'highpass', 9000);
  },
  wobble() { if (!AU.ctx) return; const t = now(); for (let i = 0; i < 6; i++) tone('square', 320 - i * 22, t + i * 0.12, 0.10, 0.04); },
  fall() { if (!AU.ctx) return; const t = now(); tone('sine', 1200, t, 0.85, 0.08, null, { slide: 170 }); nz(t + 0.7, 0.45, 0.16, 'lowpass', 900); },
  sad() { if (!AU.ctx) return; const t = now(); [392, 370, 349].forEach((f, i) => { tone('triangle', f, t + i * 0.32, 0.3, 0.09); }); tone('triangle', 311, t + 0.98, 0.6, 0.09, null, { slide: 280 }); },
  tick() { if (AU.ctx) tone('square', 1500, now(), 0.03, 0.04); },
  alarm() { if (!AU.ctx) return; const t = now(); for (let i = 0; i < 3; i++) tone('square', 760, t + i * 0.15, 0.08, 0.05); },
  fanfare() { if (!AU.ctx) return; const t = now(); [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => { tone('square', f, t + i * 0.10, 0.20, 0.045); tone('triangle', f, t + i * 0.10, 0.24, 0.08); }); },
  win() { if (!AU.ctx) return; const t = now(); [784, 988, 1175, 1568, 1976].forEach((f, i) => tone('triangle', f, t + i * 0.08, 0.4, 0.10)); },
  rage() {
    if (!AU.ctx) return; const t = now();
    tone('sawtooth', 92, t, 1.65, 0.11, null, { slide: 46, slideT: 1.45 });
    tone('square', 370, t, 0.22, 0.08, null, { slide: 740 });
    nz(t + 0.04, 0.55, 0.12, 'bandpass', 780);
    [0, 0.18, 0.36].forEach((d, i) => tone('triangle', 930 + i * 180, t + d, 0.24, 0.07, null, { slide: 410 }));
  },
  metro(big, layer) { if (!AU.ctx) return; const t = now(), r = 196 * Math.pow(2, layer * 2 / 12); if (big) tone('triangle', r * 1.5, t, 0.09, 0.08); else tone('sine', r, t, 0.16, 0.20, null, { slide: r * 0.5 }); }
};
/* 生成式背景音乐：瞄准时与胀缩节拍同步 */
const MU = { pos: 0, sched: -1, rate: 4, base: 0, silentUntil: 0 };
const MEL = [0, 4, 7, 4, 9, 7, 4, 2, 0, 4, 7, 12, 11, 7, 4, 2];
const ROOTS = [0, -3, 5, 7], CHORDS = [[0, 4, 7], [-3, 0, 4], [5, 9, 12], [7, 11, 14]];
function stepRate() {
  if (G.state === 'aim') return 8 * baseRate() * 1000;
  if (G.state === 'title' || G.state === 'result') return 3.6;
  if (G.state === 'wheel') return WH.state === 'done' ? 0 : 11;
  if (G.state === 'failing' || G.state === 'rage' || G.state === 'name') return 0;
  return MU.rate || 4;
}
function alignMusic() { MU.base = (Math.floor(MU.sched / 8) + 1) * 8; MU.sched = MU.base - 1; MU.pos = MU.base; }
function musicTick(dt) {
  const r = stepRate();
  if (G.state === 'aim') MU.pos = MU.base + G.phase * 8; else MU.pos += dt * r;
  if (r > 0) MU.rate = r;
  if (!AU.ctx || r <= 0) { MU.sched = Math.floor(MU.pos); return; }
  const ahead = MU.pos + r * 0.07; let n = 0;
  while (MU.sched + 1 <= ahead && n++ < 6) { MU.sched++; playStep(MU.sched, now() + Math.max(0, (MU.sched - MU.pos) / r), 1 / r); }
  if (MU.sched + 1 <= ahead) MU.sched = Math.floor(ahead);
}
function playStep(k, t, sd) {
  if (!AU.musicOn || G.time < MU.silentUntil) return;
  const s = ((k % 16) + 16) % 16, bar = ((Math.floor(k / 16) % 4) + 4) % 4;
  const L = Math.min(G.layer, goalNow() - 1);
  const inten = (G.state === 'title' || G.state === 'result') ? 0 : L <= 2 ? 1 : L <= 5 ? 2 : 3;
  const shift = G.state === 'wheel' ? 5 : [0, 0, 2, 2, 3, 3, 5, 5, 7, 0][L % 10];
  const R = 261.63 * Math.pow(2, shift / 12), f = n => R * Math.pow(2, n / 12);
  const ch = CHORDS[bar];
  if (s === 0) ch.forEach((n, i) => tone('sine', f(n) / 2, t, sd * 12, 0.035, AU.mus, { att: sd * 3 }));
  if (s % 4 === 0) tone('triangle', f(ROOTS[bar]) / 2, t, sd * 2.4, 0.22, AU.mus);
  if (inten >= 1 && (s === 0 || s === 8)) tone('sine', 150, t, 0.26, 0.4, AU.mus, { slide: 45, slideT: 0.12 });
  if (inten >= 2 && (s === 4 || s === 12)) nz(t, 0.09, 0.10, 'bandpass', 1700, AU.mus);
  if (inten >= 1 && s % 2 === 0) nz(t, 0.02, inten >= 2 ? 0.035 : 0.02, 'highpass', 8500, AU.mus);
  const n = MEL[s];
  if (s % 2 === 0 || inten >= 2) {
    tone('sine', f(n), t, inten === 0 ? 0.5 : 0.34, inten === 0 ? 0.07 : 0.085, AU.mus);
    tone('triangle', f(n) * 2, t, 0.06, 0.02, AU.mus);
  }
  if (inten >= 3 && s % 2 === 1) tone('triangle', f(ch[(s >> 1) % 3] + 12), t, 0.16, 0.03, AU.mus);
}

/* =========================================================
   HUD
   ========================================================= */
const rungsEl = $('rungs');
let groundCache = null, farCache = null;
const skyCache = { cv: null, c: null, key: '' };
function drawSky(th, alt) {
  const bucket = th.night ? Math.floor(G.time * 4) : 0;
  const key = G.theme + '|' + W + '|' + H + '|' + DPR + '|' + Math.round(alt / 6) + '|' + bucket;
  if (skyCache.key !== key) {
    if (!skyCache.cv) { skyCache.cv = document.createElement('canvas'); skyCache.c = skyCache.cv.getContext('2d'); }
    const pw = Math.round(W * DPR), ph = Math.round(H * DPR);
    if (skyCache.cv.width !== pw || skyCache.cv.height !== ph) { skyCache.cv.width = pw; skyCache.cv.height = ph; }
    skyCache.c.setTransform(DPR, 0, 0, DPR, 0, 0);
    A.sky(skyCache.c, W, H, th, alt, G.time);
    skyCache.key = key;
  }
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.drawImage(skyCache.cv, 0, 0, W, H);
}

function buildLadder() {
  rungsEl.innerHTML = '';
  const goal = goalNow();
  rungsEl.hidden = goal > NORMAL_GOAL;
  if (rungsEl.hidden) return;
  for (let i = 1; i <= goal; i++) {
    const d = document.createElement('div');
    const R = A.rosterOf(G.char)[i];
    d.className = 'rung' + (i === goal ? ' top' : '');
    d.style.setProperty('--c1', A.tint(R.head, 0.30));
    d.style.setProperty('--c2', A.shade(R.head, 0.12));
    const c = document.createElement('canvas'); c.width = 132; c.height = 102;
    A.portrait(c.getContext('2d'), c.width, c.height, i, theme(), G.char);
    const em = document.createElement('em');
    em.textContent = i === goal ? '奖池' : levelValue(i);
    if (i === goal) em.style.fontSize = '3.2cqw';
    d.appendChild(c); d.appendChild(em);
    rungsEl.appendChild(d);
  }
}
function updateLadder() {
  const rs = rungsEl.children;
  for (let i = 0; i < rs.length; i++) {
    const n = i + 1;
    rs[i].classList.toggle('done', n <= G.layer);
    rs[i].classList.toggle('cur', n === G.layer + 1 && (G.state === 'aim' || G.state === 'drop'));
  }
}
function updateHUD() {
  $('coins').textContent = G.coins; $('tickets').textContent = G.tickets;
  $('diffTag').textContent = G.diff === 'doom'
    ? '末日 · ' + G.layer + '/' + goalNow()
    : diff().name + ' · ' + theme().name;
  $('plaqueTxt').textContent = G.coins > 0 ? 'FREE PLAY' : 'INSERT COIN';
  $('plaque').classList.toggle('coin', G.coins <= 0);
  const cb = $('combo');
  if (G.combo > 1) { cb.hidden = false; $('comboNum').textContent = '×' + G.combo; } else cb.hidden = true;
}
let meterLo = 0.5, meterHi = 1.2;
const mpos = r => clamp((r - meterLo) / (meterHi - meterLo), 0, 1) * 100;
function setupMeter() {
  const below = topT();
  meterLo = (W0 * MIN_FRAC) / below.w; meterHi = (W0 * maxMul()) / below.w;
  G.meterVisible = !blind(); G.meterR = 1; G.meterBeat = 0;
}
function updateNeedle(r) { G.meterR = r; }
function hideMeter() { G.meterVisible = false; }
function updateTimer(left) {
  const v = clamp(left, 0, 10), el = $('clock');
  $('clockRing').style.setProperty('--p', (v * 10).toFixed(1));
  el.classList.toggle('low', v <= 3.2 && v > 0);
  $('timerNum').textContent = Math.ceil(v);
}
let bannerTimer = 0;
function banner(text, dur) {
  const el = $('banner'); el.textContent = text; el.classList.add('show');
  clearTimeout(bannerTimer); bannerTimer = setTimeout(() => el.classList.remove('show'), (dur || 1.8) * 1000);
}
function showOnly(id) {
  ['ovTitle', 'ovHelp', 'ovName', 'ovWheel', 'ovResult', 'ovRecords'].forEach(o => { $(o).hidden = o !== id; });
  $('stage').classList.toggle('is-title', id === 'ovTitle' || id === 'ovHelp' || id === 'ovName' || id === 'ovRecords');
  if (id === 'ovTitle') G.camT = titleCam();
}
function bumpPool() { const p = $('jackPod'); p.classList.remove('hot'); void p.offsetWidth; p.classList.add('hot'); }

/* ---------- 纪录 ---------- */
function loadPrefs() {
  try {
    const p = JSON.parse(localStorage.getItem(PREF_KEY) || '{}');
    if (p && typeof p === 'object') {
      if (DIFFS[p.diff]) G.diff = p.diff;
      if (A.THEMES[p.theme]) G.theme = p.theme;
      if (p.char === 'duck' || p.char === 'turtle') G.char = p.char;
      if (Number.isFinite(p.coins)) G.coins = clamp(p.coins | 0, 0, 99);
      if (Number.isFinite(p.tickets)) G.tickets = Math.max(0, p.tickets | 0);
      if (Number.isFinite(p.pool)) G.pool = clamp(p.pool | 0, 888, 99999);
      G.poolShow = G.pool;
      if (typeof p.muted === 'boolean') AU.muted = p.muted;
      if (typeof p.musicOn === 'boolean') AU.musicOn = p.musicOn;
      if (typeof p.playerName === 'string') G.playerName = cleanPlayerName(p.playerName);
    }
  } catch (e) { }
}
function savePrefs() {
  try {
    localStorage.setItem(PREF_KEY, JSON.stringify({ diff: G.diff, theme: G.theme, char: G.char, coins: G.coins, tickets: G.tickets, pool: G.pool, muted: AU.muted, musicOn: AU.musicOn, playerName: G.playerName }));
  } catch (e) { }
}
function buzz(ms) { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { } }
function loadRecords() { try { const a = JSON.parse(localStorage.getItem(REC_KEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
function saveLocalRecord(r) {
  G.records.push(r); if (G.records.length > 1000) G.records = G.records.slice(-1000);
  try { localStorage.setItem(REC_KEY, JSON.stringify(G.records)); } catch (e) { }
}
function energyFromCoverages(coverages) {
  const list = (coverages || []).slice(0, MAX_LAYER).map(value => clamp(Number(value) || 0, 0, 1));
  return list.length ? Math.round(list.reduce((sum, value) => sum + value, 0) / list.length * 1000) : 0;
}
function rankRecordList(records) {
  return records.slice().sort((a, b) =>
    (b.energy - a.energy)
    || (a.runMs - b.runMs)
    || (b.perfects - a.perfects)
    || String(a.createdAt || a.ts || '').localeCompare(String(b.createdAt || b.ts || '')))
    .map((record, index) => Object.assign({}, record, { rank: index + 1 }));
}
function recordsFor(d) {
  return G.boards[d] ? G.boards[d].records.slice() : [];
}
function boardState(d, board = G.recBoard) {
  return (board === 'infamous' ? G.shameBoards : G.boards)[d];
}
function boardMineKey(d, board) {
  return board + ':' + d;
}
function localBoardRecords(d) {
  return rankRecordList(G.records.filter(r =>
    r && r.version === RECORD_VERSION && r.cleared === true && r.diff === d && Number.isFinite(r.energy)));
}
async function readApiResponse(response) {
  let data = null;
  try { data = await response.json(); } catch (e) { }
  if (!response.ok || !data || data.ok === false) throw new Error((data && data.error) || '全服榜单暂时无法连接');
  return data;
}
async function postApi(url, payload) {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    cache: 'no-store'
  });
  return readApiResponse(response);
}
async function startVerifiedRun() {
  return postApi(RUNS_API + '/start', {
    difficulty: G.diff,
    char: G.char,
    theme: G.theme,
    clientSignals: browserSignals()
  });
}
function queueRunCheckpoint(layer, aimMs) {
  if (OFFLINE_BOARD || !G.runSession) return;
  const session = G.runSession, playToken = G.playToken;
  const telemetry = G.behaviorEvents.map(event => event.slice());
  G.runQueue = G.runQueue.then(async () => {
    if (G.runRequestError) return;
    await postApi(RUNS_API + '/checkpoint', {
      runId: session.runId,
      token: session.token,
      layer,
      aimMs,
      telemetry
    });
  }).catch(error => {
    if (G.playToken === playToken && !G.runRequestError) G.runRequestError = error;
  });
}
function beginRunVerification() {
  if (OFFLINE_BOARD) return;
  const session = G.runSession, playToken = G.playToken;
  if (!session) {
    G.verifiedRunPromise = Promise.reject(new Error('本局没有服务器开局凭证，无法上榜'));
    G.verifiedRunPromise.catch(error => { if (G.playToken === playToken) G.runVerificationError = error; });
    return;
  }
  G.verifiedRunPromise = (async () => {
    await G.runQueue;
    if (G.runRequestError) throw G.runRequestError;
    if (G.playToken !== playToken) throw new Error('游戏状态已经改变');
    const data = await postApi(RUNS_API + '/verify', { runId: session.runId, token: session.token });
    if (G.playToken === playToken) G.verifiedRun = data;
    return data;
  })();
  G.verifiedRunPromise.catch(error => {
    if (G.playToken === playToken && !G.runVerificationError) G.runVerificationError = error;
  });
}
async function loadBoard(d, force, board = 'main') {
  const state = boardState(d, board);
  if (OFFLINE_BOARD) {
    const local = board === 'infamous' ? [] : localBoardRecords(d);
    state.records = local.slice(0, 50);
    state.total = local.length;
    state.loaded = true; state.loading = false; state.error = '';
    return state;
  }
  if (state.promise) return state.promise;
  if (!force && state.loaded && !state.error) return state;
  state.loading = true; state.error = '';
  state.promise = (async () => {
    try {
      const response = await fetch(
        LEADERBOARD_API + '?difficulty=' + encodeURIComponent(d) + '&board=' + encodeURIComponent(board),
        { cache: 'no-store' }
      );
      const data = await readApiResponse(response);
      state.board = data.board || board;
      state.records = Array.isArray(data.records) ? data.records : [];
      state.total = Number(data.total) || state.records.length;
      state.loaded = true;
      return state;
    } catch (error) {
      state.loaded = false;
      state.error = error && error.message ? error.message : '全服榜单暂时无法连接';
      throw error;
    } finally {
      state.loading = false; state.promise = null;
    }
  })();
  return state.promise;
}
async function persistLeaderboardRecord(record) {
  if (OFFLINE_BOARD) {
    saveLocalRecord(record);
    const ranked = localBoardRecords(record.diff);
    const mine = ranked.find(item => item.id === record.id);
    const state = boardState(record.diff, 'main');
    state.records = ranked.slice(0, 50); state.total = ranked.length; state.loaded = true; state.loading = false; state.error = '';
    return { board: 'main', records: state.records, total: state.total, rank: mine.rank, submitted: mine };
  }
  if (!record.runId || !record.token) throw new Error('本局没有通过服务器通关校验，不能上榜');
  const data = await postApi(LEADERBOARD_API, {
    runId: record.runId,
    token: record.token,
    name: record.name
  });
  const board = data.board === 'infamous' ? 'infamous' : 'main';
  const state = boardState(record.diff, board);
  state.board = board;
  state.records = Array.isArray(data.records) ? data.records : [];
  state.total = Number(data.total) || state.records.length;
  state.loaded = true; state.loading = false; state.error = '';
  data.board = board;
  return data;
}
async function bestLine() {
  const d = G.diff;
  $('bestLine').textContent = DIFFS[d].name + '全服榜读取中…';
  try {
    const state = await loadBoard(d, true);
    if (G.diff !== d) return;
    const top = state.records[0];
    $('bestLine').textContent = top
      ? (DIFFS[d].name + '榜首：' + top.name + ' · ' + top.energy + ' 能量')
      : (DIFFS[d].name + '榜还没有守榜人，等你写下名字');
  } catch (error) {
    if (G.diff === d) $('bestLine').textContent = DIFFS[d].name + '全服榜暂时无法连接';
  }
}
function cleanPlayerName(value) {
  return Array.from(String(value == null ? '' : value).replace(/[\u0000-\u001f\u007f]/g, '').trim()).slice(0, 12).join('');
}
function fmtRun(ms) {
  const tenths = Math.max(0, Math.round((Number(ms) || 0) / 100));
  const sec = Math.floor(tenths / 10);
  return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0') + '.' + (tenths % 10);
}
function medalSvg(rank) {
  const p = [
    ['金', '#FFF4A4', '#F7C63C', '#B56A13', '#E84B42', '#FFE176'],
    ['银', '#FFFFFF', '#CFDBE6', '#788CA2', '#4F83BD', '#A8D5FF'],
    ['铜', '#FFD4AA', '#D7864A', '#85401F', '#267E72', '#7EE0CF']
  ][rank];
  const crown = rank === 0 ? '<path d="M28 10 30 5 35 8 40 5 42 10 37 10 35 7.5 33 10z" fill="url(#ma' + rank + ')" stroke="#2A1B3D" stroke-width="1.3" stroke-linejoin="round"/>' : '';
  return '<svg viewBox="0 0 72 72" role="img" aria-label="' + p[0] + '牌乌龟奖牌">'
    + '<defs><linearGradient id="ma' + rank + '" x1="0" y1="0" x2="1" y2="1"><stop stop-color="' + p[1] + '"/><stop offset=".48" stop-color="' + p[2] + '"/><stop offset="1" stop-color="' + p[3] + '"/></linearGradient>'
    + '<linearGradient id="mb' + rank + '" x1="0" y1="0" x2="0" y2="1"><stop stop-color="' + p[4] + '"/><stop offset="1" stop-color="' + p[5] + '"/></linearGradient>'
    + '<radialGradient id="mc' + rank + '" cx=".34" cy=".28" r=".75"><stop stop-color="#fff" stop-opacity=".85"/><stop offset=".5" stop-color="#fff" stop-opacity=".12"/><stop offset="1" stop-color="#000" stop-opacity=".18"/></radialGradient></defs>'
    + '<path d="M23 47 17 68l10-5 7 6 5-16z" fill="url(#mb' + rank + ')" stroke="#2A1B3D" stroke-width="2" stroke-linejoin="round"/>'
    + '<path d="M49 47 55 68l-10-5-7 6-5-16z" fill="url(#mb' + rank + ')" stroke="#2A1B3D" stroke-width="2" stroke-linejoin="round"/>'
    + '<circle cx="36" cy="35" r="25" fill="url(#ma' + rank + ')" stroke="#2A1B3D" stroke-width="2.5"/>'
    + '<circle cx="36" cy="35" r="20.2" fill="url(#mc' + rank + ')" stroke="' + p[3] + '" stroke-width="1.2"/>'
    + '<path d="M21 37c2-12 9-17 17-17s15 5 17 17c-2 8-8 12-17 12s-15-4-17-12z" fill="' + p[2] + '" stroke="#2A1B3D" stroke-width="2"/>'
    + '<path d="M29 26c2-3 5-5 8-6M23 34l27 8M25 42l22-14M32 49l10-21M41 49l6-19" fill="none" stroke="' + p[3] + '" stroke-width="1.35" opacity=".72"/>'
    + '<circle cx="50" cy="34" r="6.7" fill="' + p[1] + '" stroke="#2A1B3D" stroke-width="2"/><circle cx="52.3" cy="32.5" r="1.3" fill="#2A1B3D"/>'
    + '<path d="M53.2 37.4q2.3 1.6 4.2-.2" fill="none" stroke="#2A1B3D" stroke-width="1.2" stroke-linecap="round"/>'
    + '<path d="M21.5 37c3.2 2.4 6.4 2.4 9.5 0M42.5 45.5c5.6 1.7 10.3.8 14.5-3" fill="none" stroke="' + p[1] + '" stroke-width="1.6" stroke-linecap="round" opacity=".85"/>'
    + crown + '</svg>';
}
function renderRecords() {
  const shame = G.recBoard === 'infamous';
  const state = boardState(G.recView, G.recBoard), rows = $('recRows');
  const list = state.records.slice();
  const mine = G.boardMine[boardMineKey(G.recView, G.recBoard)];
  if (mine && !list.some(record => record.id === mine.id)) list.push(mine);
  const empty = $('recEmpty'), retry = $('btnRecRetry');
  const board = $('ovRecords');
  board.classList.remove('board-easy', 'board-normal', 'board-hard', 'board-doom', 'is-infamous');
  board.classList.add('board-' + G.recView);
  board.classList.toggle('is-infamous', shame);
  rows.innerHTML = '';
  $('recKicker').textContent = shame
    ? 'WALL OF SHAME · BEHAVIOR ISOLATION'
    : G.recView === 'doom' ? 'DOOM HOURGLASS · 20F CLEAR'
      : G.recView === 'hard' ? 'HELL ARCHIVE · 10F CLEAR'
        : G.recView === 'normal' ? 'NIGHTMARE LEAGUE · 10F CLEAR' : 'ROOKIE LEAGUE · 10F CLEAR';
  $('recTitle').textContent = DIFFS[G.recView].name + (shame ? ' · 外挂耻辱榜' : '通关榜');
  $('shameNotice').hidden = !shame;
  $('recHeader4').textContent = shame ? '隔离原因' : '完美';
  $('recHeader5').textContent = '用时';
  if (state.loading || (!state.loaded && !state.error)) {
    $('recBest').textContent = shame ? '正在读取行为隔离记录…' : '正在连接全服榜…';
    empty.hidden = false; $('recEmptyTitle').textContent = shame ? '正在读取耻辱榜' : '正在读取全服榜单';
    $('recEmptyText').textContent = shame ? '高置信机械自动化成绩会由服务器自动归入这里' : '所有玩家的成绩都保存在 Azure 云端';
    $('recEmptyIcon').textContent = '…'; retry.hidden = true;
    return;
  }
  if (state.error) {
    $('recBest').textContent = '全服榜暂时无法连接';
    empty.hidden = false; $('recEmptyTitle').textContent = '读取失败'; $('recEmptyText').textContent = state.error; $('recEmptyIcon').textContent = '!'; retry.hidden = false;
    return;
  }
  empty.hidden = list.length > 0; retry.hidden = true;
  $('recEmptyTitle').textContent = shame ? '耻辱榜暂时无人' : '榜单还是空的';
  $('recEmptyText').textContent = shame ? '目前没有成绩达到高置信外挂隔离标准。' : '通关并留下名字，成为第一位守榜人。';
  $('recEmptyIcon').textContent = shame ? '✓' : '?';
  const mineIndex = G.highlightRecordId ? list.findIndex(r => r.id === G.highlightRecordId) : -1;
  $('recBest').textContent = list.length
    ? (shame
      ? ('已隔离 ' + state.total + ' 条成绩 · 该榜不提供任何排位奖励' + (mineIndex >= 0 ? ' · 你的成绩已归入第 ' + (list[mineIndex].rank || mineIndex + 1) + ' 名' : ''))
      : ('全服共 ' + state.total + ' 位守榜人 · 能量越高排名越高' + (mineIndex >= 0 ? ' · 你的新成绩第 ' + (list[mineIndex].rank || mineIndex + 1) + ' 名' : '')))
    : (shame ? '当前没有达到隔离标准的行为样本' : '还没有人留下名字');
  list.forEach((r, i) => {
    const rankNo = r.rank || i + 1;
    const tr = document.createElement('tr');
    tr.className = shame ? '' : (rankNo === 1 ? 'podium gold' : rankNo === 2 ? 'podium silver' : rankNo === 3 ? 'podium bronze' : '');
    if (r.id && r.id === G.highlightRecordId) tr.classList.add('mine');
    const rank = document.createElement('td');
    if (!shame && rankNo <= 3) {
      const medal = document.createElement('span'); medal.className = 'medal-logo'; medal.innerHTML = medalSvg(rankNo - 1);
      rank.appendChild(medal);
    } else {
      const num = document.createElement('span'); num.className = 'rank-num'; num.textContent = rankNo; rank.appendChild(num);
    }
    const name = document.createElement('td'); name.className = 'player-cell'; name.textContent = r.name;
    if (r.id && r.id === G.highlightRecordId) { const mark = document.createElement('span'); mark.className = 'new-mark'; mark.textContent = '新'; name.appendChild(mark); }
    const energy = document.createElement('td'); energy.className = 'energy-cell'; energy.textContent = r.energy;
    const time = document.createElement('td'); time.className = 'time-cell'; time.textContent = fmtRun(r.runMs);
    const fourth = document.createElement('td');
    if (shame) {
      fourth.className = 'shame-reason';
      const reasons = Array.isArray(r.reasons) && r.reasons.length ? r.reasons : ['多信号自动化行为隔离'];
      fourth.textContent = reasons.slice(0, 2).join('；') + (reasons.length > 2 ? '（共 ' + reasons.length + ' 项）' : '');
    } else {
      fourth.textContent = r.perfects + '/' + goalNow(r.difficulty);
    }
    tr.append(rank, name, energy, fourth, time);
    rows.appendChild(tr);
  });
}
function selectBoard(d, force, board = G.recBoard) {
  G.recView = d;
  G.recBoard = board === 'infamous' ? 'infamous' : 'main';
  document.querySelectorAll('#recDiffSeg button').forEach(button => button.classList.toggle('on', button.dataset.d === d));
  document.querySelectorAll('#recBoardSeg button').forEach(button => button.classList.toggle('on', button.dataset.b === G.recBoard));
  renderRecords(); showOnly('ovRecords');
  const pending = loadBoard(d, force, G.recBoard);
  renderRecords();
  return pending.then(() => {
    if (G.recView === d) renderRecords();
  }).catch(() => {
    if (G.recView === d) renderRecords();
  });
}

/* ---------- 主题 ---------- */
function applyTheme() {
  A.clearSprites(); skyCache.key = '';
  groundCache = A.buildGround(theme());
  farCache = A.buildFar(theme());
  buildLadder(); updateLadder();
  const jc = $('jackArt'); A.ufo(jc.getContext('2d'), jc.width, jc.height, theme(), G.time);
  document.body.style.background = G.theme === 'night'
    ? 'radial-gradient(120% 80% at 50% 0%,#241C4A 0%,#151030 45%,#0A0818 100%)'
    : G.theme === 'candy'
      ? 'radial-gradient(120% 80% at 50% 0%,#4A2440 0%,#2E1630 45%,#180D20 100%)'
      : 'radial-gradient(120% 80% at 50% 0%,#3A2450 0%,#241634 45%,#150D22 100%)';
  updateHUD();
}

/* =========================================================
   流程
   ========================================================= */
function resetStack() { const b = mkChar(W0, 0); b.y = 0; G.stack = [b]; }
function titleCam() {
  const el = document.querySelector('.settings'), top = el ? el.getBoundingClientRect().top - cv.getBoundingClientRect().top : 0;
  return top > 0 ? -((top - OY) / S - 30) : CAM0;
}
function showTitle() {
  G.state = 'title'; G.timers = []; G.active = null; G.falling = null;
  $('stage').classList.remove('is-raging', 'is-dooming'); $('rageFx').hidden = true; $('rageFx').classList.remove('show', 'doom');
  resetStack();
  const s1 = mkChar(W0 * 0.97, 1); s1.y = landingY(G.stack[0], s1.w); G.stack.push(s1);
  const s2 = mkChar(W0 * 0.94, 2); s2.y = landingY(s1, s2.w); G.stack.push(s2);
  G.demo = mkChar(W0 * 0.8, 3); G.demo.paddle = 1; G.demoPhase = 0; G.demoK = 0;
  G.combo = 0; MU.silentUntil = 0;
  showOnly('ovTitle'); $('ladder').hidden = true; hideMeter(); $('hint').hidden = true;
  updateHUD(); updateTimer(10);
}
function startGame() {
  ensureAudio();
  if (G.coins <= 0) { G.coins = 1; banner('免费投币 +1，开玩！'); }
  G.coins--; G.pool += 12; bumpPool();
  const playToken = ++G.playToken;
  $('stage').classList.remove('is-raging', 'is-dooming'); $('rageFx').hidden = true; $('rageFx').classList.remove('show', 'doom');
  showOnly(null); $('ladder').hidden = false; $('hint').hidden = true; hideMeter();
  const b = mkChar(W0, 0); b.landY = 0; b.y = -430; b.vy = -60; b.sq = 1.06;
  G.stack = [b]; G.layer = 0; G.perfects = 0; G.combo = 0; G.bestCombo = 0; G.runMs = 0; G.coverages = [];
  G.aimTimeMs = 0; G.runSession = null; G.runSessionPromise = null; G.runInputs = []; G.runQueue = Promise.resolve();
  G.runRequestError = null; G.rankedEligible = OFFLINE_BOARD; G.verifiedRun = null; G.verifiedRunPromise = null; G.runVerificationError = null;
  G.active = null; G.falling = null; G.demo = null; G.timers = []; G.pendingRun = null; G.highlightRecordId = '';
  G.chaosRate = 1; G.chaosFrom = 1; G.chaosTarget = 1; G.chaosLeft = 0; G.chaosTotal = 1; G.chaosBeat = 0;
  G.camT = CAM0; G.cam = CAM0; G.state = 'intro'; MU.silentUntil = 0;
  if (!OFFLINE_BOARD) {
    G.runSessionPromise = startVerifiedRun().then(session => {
      if (G.playToken === playToken) G.runSession = session;
      return session;
    }).catch(error => {
      if (G.playToken === playToken && !G.runRequestError) G.runRequestError = error;
      return null;
    });
    banner('正在领取服务器开局凭证…', 1.1);
  }
  A.clearSprites();
  buildLadder(); updateHUD(); updateLadder(); updateTimer(10); SFX.coin(); savePrefs();
}
function finishIntro() {
  if (G.state !== 'intro') return;
  const b = G.stack[0]; b.y = b.landY; b.sq = 0.74; b.sqv = 0; dust(b);
  G.shake = Math.max(G.shake, 0.12); SFX.land(0); G.state = 'ready'; $('hint').hidden = false;
  setExpr(b, 'happy', 0.9);
  after(0.32, spawnWhenReady);
}
function spawnWhenReady() {
  if (G.state !== 'ready') return;
  if (OFFLINE_BOARD) { G.rankedEligible = true; spawn(); return; }
  const playToken = G.playToken;
  Promise.resolve(G.runSessionPromise).then(session => {
    if (G.playToken !== playToken || G.state !== 'ready') return;
    if (!session) {
      G.rankedEligible = false;
      banner('榜单校验暂不可用，本局仅供练习', 1.8);
      spawn();
      return;
    }
    G.runSession = session;
    G.rankedEligible = true;
    spawn();
  });
}
const MUTATION_SIZES = [0.38, 0.54, 0.72, 0.90, 1.02];
function applyMutationState(a, state, animate) {
  a.mutIndex = state.index;
  a.mutW = W0 * state.factor;
}
function setMutation(a, animate) {
  const choices = MUTATION_SIZES.map((s, i) => i).filter(i => i !== a.mutIndex);
  const index = choices[Math.floor(Math.random() * choices.length)];
  applyMutationState(a, { index, factor: MUTATION_SIZES[index] }, animate);
  a.mutNext = 0.70 + Math.random() * 0.65;
}
function updateChaos(dt) {
  if (!chaosMode()) {
    G.chaosRate = 1; G.chaosFrom = 1; G.chaosTarget = 1; G.chaosLeft = 0; G.chaosTotal = 1;
    return;
  }
  G.chaosLeft -= dt;
  if (G.chaosLeft <= 0) {
    G.chaosFrom = G.chaosTarget;
    let next = CHAOS_RATES[Math.floor(Math.random() * CHAOS_RATES.length)];
    if (Math.abs(next - G.chaosFrom) < 0.015) next = CHAOS_RATES[(CHAOS_RATES.indexOf(next) + 1) % CHAOS_RATES.length];
    G.chaosTarget = next;
    G.chaosTotal = 0.90 + Math.random() * 0.70;
    G.chaosLeft = G.chaosTotal;
    G.chaosBeat++;
  }
  const progress = clamp(1 - G.chaosLeft / G.chaosTotal, 0, 1);
  const eased = progress * progress * (3 - 2 * progress);
  G.chaosRate = G.chaosFrom + (G.chaosTarget - G.chaosFrom) * eased;
}
function spawn() {
  const L = cfg(), D = diff();
  resetBehaviorCapture();
  const a = mkChar(W0 * MIN_FRAC, G.layer + 1);
  a.hoverY = stackTopY() - HOVER; a.y = a.hoverY - 420; a.spawnT = 0; a.ready = false; a.look = 0; a.paddle = 1;
  G.active = a; G.phase = 0; G.lastUpdate = performance.now(); G.aimT = 0; G.aimTimeMs = 0;
  if (mutationMode()) {
    if (G.runSession && G.runSession.challenge && G.runSession.challenge.mutation) {
      applyMutationState(a, mutationAtAimTime(0, G.runSession.challenge.mutation), false);
      a.mutNext = 1e9;
    } else {
      a.mutIndex = Math.floor(Math.random() * MUTATION_SIZES.length);
      a.mutW = W0 * MUTATION_SIZES[a.mutIndex]; a.mutNext = 0.52 + Math.random() * 0.38;
    }
    a.w = a.mutW; a.expr = 'idle'; a.exprT = 0; a.paddle = 0;
  }
  if (chaosMode()) {
    G.chaosFrom = CHAOS_START_RATE;
    let next = CHAOS_RATES[Math.floor(Math.random() * CHAOS_RATES.length)];
    if (Math.abs(next - G.chaosFrom) < 0.015) next = CHAOS_RATES[(CHAOS_RATES.indexOf(next) + 1) % CHAOS_RATES.length];
    G.chaosTarget = next;
    G.chaosTotal = 0.90 + Math.random() * 0.70;
    G.chaosLeft = G.chaosTotal;
    G.chaosRate = G.chaosFrom;
  }
  G.state = 'aim'; alignMusic();
  setupMeter(); updateLadder(); updateTimer(10); $('hint').hidden = G.layer >= 3;
  let tip = L.tip;
  if (doomReverse()) tip = '反转叠法：这只必须比下面更大，速度会继续加快';
  else if (chaosMode()) tip = '速度会平滑加快、再放慢，别跟固定节拍';
  else if (mutationMode()) tip = '变异龟！大小会突然闪烁';
  else if (blind() && G.layer === diff().blindFrom) tip = '盲叠模式：没有宽度提示了';
  const roster = A.rosterOf(G.char), tier = Math.min(A.ROSTER.length - 1, G.layer + 1);
  banner('第 ' + (G.layer + 1) + ' 只 · ' + roster[tier].name + (tip ? ' · ' + tip : ''));
}
function onBeat(big) {
  if (!AU.musicOn) SFX.metro(big, G.layer);
  G.beatFlash = 1;
  G.meterBeat = 1;
}
function advancePhase(ms) {
  const prev = G.phase;
  G.phase += ms * baseRate();
  const h0 = Math.floor(prev * 2), h1 = Math.floor(G.phase * 2);
  if (h1 > h0) onBeat(h1 % 2 === 1);
}
function dropNow(ts) {
  const a = G.active; if (!a || !a.ready) return;
  const below = topT(), D = diff();
  const tnow = performance.now(), t = (typeof ts === 'number' && ts > 0) ? Math.min(ts, tnow) : tnow;
  const extra = clamp(t - G.lastUpdate, -60, 60);
  const p = G.phase + extra * baseRate();
  const sampleMs = Math.round(Math.max(0, G.aimTimeMs + extra));
  let w;
  if (G.runSession && G.rankedEligible) {
    w = mutationMode()
      ? W0 * mutationAtAimTime(sampleMs, G.runSession.challenge && G.runSession.challenge.mutation).factor
      : widthAt(phaseAtAimTime(sampleMs));
  } else {
    w = mutationMode() ? a.mutW : widthAt(p);
  }
  if (!OFFLINE_BOARD && G.runSession && G.rankedEligible) {
    const aimMs = Math.round(clamp(sampleMs, 0, 10250));
    G.runInputs[G.layer] = aimMs;
    queueRunCheckpoint(G.layer, aimMs);
  }
  let r = w / below.w, perfect = false;
  if (doomReverse()) {
    perfect = r >= REVERSE_MIN - REVERSE_TOL && r <= REVERSE_PERFECT;
  } else {
    if (r > 1 && r <= OVER_TOL) { w = below.w; r = 1; }
    if (r <= 1 && r >= D.perfect) { perfect = true; w = Math.max(w, 0.975 * below.w); r = w / below.w; }
  }
  a.r = r; a.w = w; a.perfect = perfect; a.vy = -50; a.landY = landingY(below, a.w);
  if (a.y > a.landY - 1) a.y = a.landY - 1;
  setExpr(a, 'shock', 0.32); a.paddle = 1.4; a.sweat = 0; a.riskTarget = 0;
  G.state = 'drop'; SFX.drop(); updateNeedle(r); updateLadder();
}
function land() {
  const a = G.active, below = topT(), r = a.r;
  const reverseLayer = doomReverse();
  if (reverseLayer ? r < REVERSE_MIN - REVERSE_TOL : r > OVER_TOL) return fail();
  a.sq = 0.74; a.sqv = 0; a.paddle = 0; below.sq = 0.90; below.sqv = 0;
  setExpr(a, a.perfect ? 'star' : 'happy', 1.3); setExpr(below, 'happy', 0.9);
  a.riskTarget = 0; a.look = 0;
  G.stack.push(a); G.active = null; G.layer++;
  const coverage = reverseLayer ? clamp(REVERSE_MIN / r, 0, 1) : clamp(r, 0, 1);
  G.coverages.push(coverage);
  SFX.land(G.layer);
  let txt, col;
  if (a.perfect) {
    G.perfects++; G.combo++; G.bestCombo = Math.max(G.bestCombo, G.combo);
    txt = G.combo > 1 ? '完美 ×' + G.combo : '完美！'; col = '#FFE066';
    burstStars(a); SFX.perfect(G.combo); G.flash = 0.22; confettiBurst(18); buzz(18);
  } else {
    G.combo = 0;
    if (reverseLayer) {
      if (coverage >= 0.94) { txt = '很好'; col = '#C4F5CF'; }
      else if (coverage >= 0.85) { txt = '稍大'; col = '#FFE1B0'; }
      else { txt = '长得太猛'; col = '#FFB199'; }
    } else {
      if (r >= 0.86) { txt = '很好'; col = '#C4F5CF'; }
      else if (r >= 0.72) { txt = '还行'; col = '#FFE1B0'; }
      else { txt = '太保守'; col = '#FFB199'; }
    }
  }
  dust(a);
  popup(txt, (coverage * 100).toFixed(1) + '%', 0, a.y - A.topOf(a) - 66, col);
  G.shake = Math.max(G.shake, 0.13);
  G.state = 'settle'; hideMeter(); updateLadder(); updateHUD();
  if (G.layer === 5) after(0.62, startRage);
  else if (G.diff === 'doom' && G.layer === DOOM_TURN_LAYER) after(0.62, startDoomTurn);
  else if (G.layer >= goalNow()) { beginRunVerification(); after(0.8, startWheel); }
  else after(0.44, spawn);
}
function fail() {
  const a = G.active, below = topT();
  G.active = null; G.falling = a;
  a.ph = 'teeter'; a.tT = 0; a.teeterDur = 1.15; a.below = below;
  a.dir = Math.random() < 0.5 ? -1 : 1; a.rot = 0; a.sweat = 1; a.paddle = 0; a.sq = 0.86;
  setExpr(a, 'shock', 1e9);
  for (const t of G.stack) { setExpr(t, 'shock', 1e9); t.look = a.dir; }
  if (doomReverse()) popup('还不够大！', '比下面小 ' + ((REVERSE_MIN - a.r) * 100).toFixed(1) + '%', 0, a.y - A.topOf(a) - 66, '#FF8A90');
  else popup('压不住！', '大了 ' + ((a.r - 1) * 100).toFixed(1) + '%', 0, a.y - A.topOf(a) - 66, '#FF8A90');
  SFX.land(G.layer + 1); G.shake = 0.3; G.state = 'failing'; G.combo = 0; updateHUD(); buzz([30, 40, 60]);
  hideMeter(); $('hint').hidden = true; MU.silentUntil = G.time + 1e9;
  after(0.9, () => SFX.alarm());
}
function updateFalling(dt) {
  const a = G.falling; a.tT += dt;
  if (a.ph === 'teeter') {
    const k = Math.min(1, a.tT / a.teeterDur);
    a.rot = Math.sin(a.tT * 15) * 0.055 * (1 + k * 1.7) + a.dir * k * k * 0.34;
    if (k >= 1) {
      a.ph = 'fall'; a.vx = a.dir * 330; a.vy = -210; a.av = a.dir * 5.2; a.paddle = 2;
      setExpr(a, 'dizzy', 1e9);
      for (const t of G.stack) setExpr(t, 'sad', 1e9);
      SFX.fall(); G.shake = 0.22;
    }
  } else {
    a.vy += 2400 * dt; a.x += a.vx * dt; a.y += a.vy * dt; a.rot += a.av * dt;
    if (!a.done && a.y > G.cam + VH / S + 320) { a.done = true; after(0.3, () => finish('fail')); }
  }
}
function drawOverhang(a) {
  if (a.ph !== 'teeter' || !a.below) return;
  const b = a.below, E = b.w * 0.5, y = a.y + A.rimOf(a);
  const fl = 0.45 + 0.35 * Math.sin(G.time * 16);
  ctx.save();
  ctx.globalAlpha = clamp(a.tT / 0.25, 0, 1);
  ctx.fillStyle = 'rgba(255,60,80,' + (0.22 + 0.2 * fl) + ')';
  for (const s of [-1, 1]) {
    const x0 = s * E, x1 = s * a.w * 0.5;
    ctx.fillRect(Math.min(x0, x1), y - b.w * 0.10, Math.abs(x1 - x0), b.w * 0.20);
  }
  ctx.setLineDash([12, 9]); ctx.lineWidth = Math.max(2.5, b.w * 0.016); ctx.strokeStyle = 'rgba(255,80,95,' + (0.6 + 0.4 * fl) + ')';
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * E, y - b.w * 0.34); ctx.lineTo(s * E, y + b.w * 0.16); ctx.stroke(); }
  ctx.setLineDash([]);
  ctx.restore();
}
function startRage() {
  if (G.state !== 'settle') return;
  G.state = 'rage'; showOnly(null); $('hint').hidden = true; hideMeter();
  clearTimeout(bannerTimer); $('banner').classList.remove('show');
  const fx = $('rageFx'); fx.hidden = false; fx.classList.remove('show', 'doom'); void fx.offsetWidth; fx.classList.add('show');
  $('stage').classList.add('is-raging');
  $('rageKicker').textContent = '5TH LAYER BREAK';
  $('rageTitle').textContent = '龟龟狂暴了！';
  $('rageCopy').textContent = '速度失控 · 继续冲顶';
  G.shake = Math.max(G.shake, 0.26); G.flash = Math.max(G.flash, 0.18);
  SFX.rage(); buzz([22, 30, 42]);
  after(2.0, () => {
    fx.classList.remove('show'); fx.hidden = true; $('stage').classList.remove('is-raging');
    G.state = 'settle'; G.shake = Math.max(G.shake, 0.12); after(0.16, spawn);
  });
}
function startDoomTurn() {
  if (G.state !== 'settle' || G.diff !== 'doom') return;
  G.state = 'doom'; showOnly(null); $('hint').hidden = true; hideMeter();
  clearTimeout(bannerTimer); $('banner').classList.remove('show');
  const fx = $('rageFx'); fx.hidden = false; fx.classList.remove('show'); fx.classList.add('doom'); void fx.offsetWidth; fx.classList.add('show');
  $('stage').classList.add('is-dooming');
  $('rageKicker').textContent = '10TH LAYER · HOURGLASS BREAK';
  $('rageTitle').textContent = '末日反转！';
  $('rageCopy').textContent = '从现在起：上面的乌龟必须比下面更大';
  G.shake = Math.max(G.shake, 0.2); G.flash = Math.max(G.flash, 0.12);
  SFX.rage(); buzz([18, 26]);
  after(2.2, () => {
    fx.classList.remove('show', 'doom'); fx.hidden = true; $('stage').classList.remove('is-dooming');
    G.state = 'settle'; G.shake = Math.max(G.shake, 0.1); after(0.16, spawn);
  });
}

/* ---------- 转盘 ---------- */
const WH = { cv: $('wheel'), c: null, segs: [], ang: 0, state: 'idle', omega: 13, t: 0, T: 1, a0: 0, D: 0, last: -1, lights: 0, win: null, luck: 0, mult: 1, size: 340 };
WH.c = WH.cv.getContext('2d');
function sizeWheel() {
  const s = 340;
  WH.cv.width = s * DPR; WH.cv.height = s * DPR; WH.size = s;
  WH.cv.style.width = ''; WH.cv.style.height = '';
}
function buildSegs() {
  const luck = WH.luck = luckOf(); WH.mult = 1 + luck * 0.45;
  let base = [{ label: '100', v: 100 }, { label: '300', v: 300 }, { label: '150', v: 150 }, { label: '大奖池', v: 'J' }, { label: '120', v: 120 }, { label: '500', v: 500 }, { label: '200', v: 200 }, { label: '250', v: 250 }];
  if (luck >= 0.55) { base = base.filter(s => s.v !== 100); base.push({ label: '超级奖', v: 'S' }); }
  const wts = base.map(s => s.v === 'J' ? diff().jackW * 0.8 * (1 + luck * 1.4) : (s.v === 'S' ? 0.45 + luck * 0.35 : 1));
  const tot = wts.reduce((a, b) => a + b, 0);
  let acc = 0;
  WH.segs = base.map((s, i) => {
    const a0 = acc; acc += wts[i] / tot * Math.PI * 2;
    const special = s.v === 'J' || s.v === 'S', teal = i % 2 === 0;
    return Object.assign({}, s, { a0, a1: acc, col: s.v === 'S' ? '#EF4B4B' : s.v === 'J' ? '#F9CE4B' : (teal ? '#3FA7B5' : '#FFE1B4'), tc: special ? '#FFF7EA' : (teal ? '#FFF7EA' : A.INK) });
  });
}
function segAt() {
  const loc = ((-WH.ang) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
  for (let i = 0; i < WH.segs.length; i++) if (loc >= WH.segs[i].a0 && loc < WH.segs[i].a1) return i;
  return 0;
}
function startWheel() {
  G.state = 'wheel'; buildSegs(); sizeWheel();
  WH.ang = Math.random() * Math.PI * 2; WH.state = 'spin'; WH.lights = 0; WH.win = null; WH.last = segAt();
  $('wheelText').textContent = '轻点转盘停下'; $('wheelTitle').textContent = goalNow() + '层通关！';
  const stars = Array.from({ length: goalNow() }, (_, i) => i < G.perfects ? '★' : '☆').join('');
  $('luckRow').innerHTML = '<span class="stars">' + stars + '</span> · 倍率 ×' + WH.mult.toFixed(2) + (WH.luck >= 0.55 ? ' · 超级奖已解锁' : '');
  showOnly('ovWheel'); $('hint').hidden = true;
  SFX.fanfare(); MU.silentUntil = G.time + 1.0; confettiBurst(90);
  for (const t of G.stack) setExpr(t, 'happy', 1e9);
}
function stopWheel() {
  if (WH.state !== 'spin') return;
  WH.state = 'stop'; WH.a0 = WH.ang; WH.D = Math.PI * 2 * (2 + Math.random()); WH.T = 3 * WH.D / WH.omega; WH.t = 0;
  SFX.click(); $('wheelText').textContent = '……';
}
function updateWheel(dt) {
  WH.lights += dt;
  if (WH.state === 'spin') WH.ang += WH.omega * dt;
  else if (WH.state === 'stop') {
    WH.t += dt; const e = Math.min(1, WH.t / WH.T);
    WH.ang = WH.a0 + WH.D * (1 - Math.pow(1 - e, 3));
    if (e >= 1) { WH.state = 'suspense'; WH.win = segAt(); WH.susT = 0; }
  } else if (WH.state === 'suspense') {
    WH.susT += dt;
    if (WH.susT > 0.55) {
      WH.state = 'done'; const s = WH.segs[WH.win], big = s.v === 'J' || s.v === 'S';
      const baseAmt = s.v === 'J' ? G.pool : (s.v === 'S' ? Math.round(G.pool * 1.5) : s.v);
      const amt = Math.round(baseAmt * (big ? 1 : WH.mult));
      $('wheelText').textContent = s.v === 'S' ? '超级大奖！！' : s.v === 'J' ? '大奖池到手！' : '抽中 ' + amt + ' 票';
      SFX.win(); if (big) { confettiBurst(s.v === 'S' ? 300 : 200); SFX.fanfare(); G.flash = 0.4; }
      for (const t of G.stack) setExpr(t, 'star', 1e9);
      after(big ? 1.7 : 1.2, () => { if (big) { G.pool = 888; bumpPool(); } finish('jackpot', { amount: amt, jack: s.v === 'J', superJack: s.v === 'S' }); });
    }
  }
  const idx = segAt();
  if (idx !== WH.last) { WH.last = idx; if (WH.state === 'spin' || WH.state === 'stop') SFX.tick(); }
  ctx.save();
  WH.c.setTransform(DPR, 0, 0, DPR, 0, 0);
  A.wheel(WH.c, WH, WH.size, theme());
  ctx.restore();
}

/* ---------- 结算 ---------- */
function countUp(n) {
  const el = $('rEarn'), t0 = performance.now(), dur = Math.min(1400, 400 + n * 2);
  (function tick(t) {
    const k = clamp((t - t0) / dur, 0, 1), e = 1 - Math.pow(1 - k, 3);
    el.textContent = '+' + Math.round(n * e);
    if (k < 1) requestAnimationFrame(tick); else el.textContent = '+' + n;
  })(t0);
}
function paintNameSummary(energy, perfects, earned) {
  const stamp = $('nameSummary'); stamp.replaceChildren();
  [['能量值', energy + ' 能量'], ['完美次数', perfects + '/' + goalNow()], ['本局奖励', '+' + earned + ' 票']].forEach(([label, value]) => {
    const cell = document.createElement('div'), small = document.createElement('small'), b = document.createElement('b');
    small.textContent = label; b.textContent = value; cell.append(small, b); stamp.appendChild(cell);
  });
}
async function waitForVerifiedRun(playToken) {
  const button = $('btnSubmitName');
  try {
    const result = await G.verifiedRunPromise;
    if (G.playToken !== playToken || G.state !== 'name' || !G.pendingRun) return;
    const pending = G.pendingRun;
    Object.assign(pending, {
      verified: true, runId: result.runId, token: G.runSession && G.runSession.token,
      diff: result.difficulty, char: result.char, theme: result.theme,
      coverages: result.coverages, energy: result.energy, perfects: result.perfects,
      bestCombo: result.bestCombo, runMs: result.runMs
    });
    paintNameSummary(pending.energy, pending.perfects, pending.earned);
    $('nameError').hidden = true;
    button.disabled = false; button.textContent = '写下名字，登上榜单';
  } catch (error) {
    if (G.playToken !== playToken || G.state !== 'name' || !G.pendingRun) return;
    G.pendingRun.verified = false; G.pendingRun.awaitingVerification = false;
    $('nameError').textContent = '本局成绩未通过服务器校验：' + ((error && error.message) || '请重新开始');
    $('nameError').hidden = false;
    button.disabled = true; button.textContent = '本局无法上榜';
  }
}
function openNameForm(placed, earned, val, title) {
  const coverages = G.coverages.slice(0, goalNow()).map(value => Math.round(value * 10000) / 10000);
  const energy = energyFromCoverages(coverages);
  const session = G.runSession;
  const waiting = !OFFLINE_BOARD;
  G.pendingRun = {
    version: RECORD_VERSION, id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
    cleared: true, diff: G.diff, theme: G.theme, char: G.char, layer: placed,
    perfects: G.perfects, bestCombo: G.bestCombo, earned, runMs: Math.round(G.runMs), energy, coverages,
    runId: session && session.runId, token: session && session.token,
    verified: !waiting, awaitingVerification: waiting,
    ts: Date.now(), createdAt: new Date().toISOString(), payout: val.amount, payoutTitle: title
  };
  $('nameDiff').textContent = diff().name;
  paintNameSummary(energy, G.perfects, earned);
  const input = $('playerNameInput'); input.value = G.playerName || '';
  $('nameError').hidden = true; input.closest('.name-card').classList.remove('shake');
  const button = $('btnSubmitName');
  button.disabled = waiting;
  button.textContent = waiting ? '正在校验本局成绩…' : '写下名字，登上榜单';
  G.state = 'name'; G.resultReady = false;
  showOnly('ovName'); $('hint').hidden = true; $('ladder').hidden = true; hideMeter();
  updateHUD(); savePrefs(); bestLine();
  if (waiting) waitForVerifiedRun(G.playToken);
  after(0.14, () => { try { input.focus({ preventScroll: true }); input.select(); } catch (e) { input.focus(); } });
}
function finish(kind, val) {
  const placed = G.layer, D = diff();
  let earned = 0, title = '', tip = '';
  if (kind === 'fail') {
    earned = levelValue(placed);
    title = placed >= goalNow() - 2 ? '就差一点！' : (placed >= 5 ? '狂暴后翻车' : '翻车了');
    tip = G.diff === 'doom' && placed >= DOOM_TURN_LAYER
      ? '反向后要等乌龟比下面至少大 3% 再落下；越贴近 3% 越省能量。'
      : '虚线变绿时落下；比下面小一点更稳妥。通关后才能留名上榜。';
    SFX.sad(); MU.silentUntil = G.time + 2.0;
  } else {
    earned = val.amount;
    title = val.superJack ? '超级大奖！！' : val.jack ? '大奖池到手！' : '恭喜抽中！';
    tip = val.superJack ? '完美次数让超级奖格更宽、倍率更高。' : val.jack ? '奖池已重置为 888，下一局继续累积。' : (G.perfects > 0 ? '已计入完美加成 ×' + WH.mult.toFixed(2) + '。' : '完美次数会提高转盘倍率。');
    MU.silentUntil = G.time + 0.8;
  }
  const bonus = G.perfects * 5; earned += bonus;
  G.tickets += earned;
  if (kind === 'jackpot') {
    openNameForm(placed, earned, val, title);
    return;
  }
  $('rTitle').textContent = title;
  countUp(earned);
  $('rDetail').innerHTML = '叠了 <b>' + placed + '/' + goalNow() + '</b> 只 · 完美 <b>' + G.perfects + '</b> 次（+' + bonus + ' 票）<br><span class="sub">最高连击 ×' + Math.max(1, G.bestCombo) + ' · ' + D.name + '难度 · ' + theme().name + '乐园</span>';
  $('rTip').textContent = tip;
  G.state = 'result'; G.resultReady = false; after(0.7, () => { G.resultReady = true; });
  showOnly('ovResult'); $('hint').hidden = true; $('ladder').hidden = true; hideMeter();
  updateHUD(); savePrefs(); bestLine();
}
async function submitPendingName() {
  if (G.state !== 'name' || !G.pendingRun || G.submittingName) return;
  if (G.pendingRun.verified !== true) {
    if (G.pendingRun.awaitingVerification) {
      $('nameError').textContent = '成绩仍在服务器校验，请稍候。'; $('nameError').hidden = false;
    }
    return;
  }
  const input = $('playerNameInput'), name = cleanPlayerName(input.value);
  if (!name) {
    $('nameError').textContent = '先写下名字，才能登上榜单。'; $('nameError').hidden = false; const card = input.closest('.name-card');
    card.classList.remove('shake'); void card.offsetWidth; card.classList.add('shake'); input.focus();
    return;
  }
  const button = $('btnSubmitName'), card = input.closest('.name-card');
  G.submittingName = true; button.disabled = true; button.textContent = '正在写入全服榜…'; $('nameError').hidden = true;
  try {
    const record = Object.assign({}, G.pendingRun, { version: RECORD_VERSION, name, ts: Date.now(), createdAt: G.pendingRun.createdAt || new Date().toISOString() });
    const data = await persistLeaderboardRecord(record);
    const saved = data.submitted || record;
    const savedBoard = data.board === 'infamous' ? 'infamous' : 'main';
    G.pendingRun = null; G.playerName = name; G.highlightRecordId = saved.id;
    G.boardMine[boardMineKey(record.diff, savedBoard)] = saved;
    G.recView = record.diff; G.recBoard = savedBoard; G.recFromRun = true;
    document.querySelectorAll('#recDiffSeg button').forEach(b => b.classList.toggle('on', b.dataset.d === G.recView));
    document.querySelectorAll('#recBoardSeg button').forEach(b => b.classList.toggle('on', b.dataset.b === G.recBoard));
    savePrefs(); SFX.win(); confettiBurst(34);
    renderRecords(); showOnly('ovRecords'); bestLine();
  } catch (error) {
    const message = (error && error.message) || '上榜失败，请检查网络后重试';
    $('nameError').textContent = message;
    $('nameError').hidden = false;
    card.classList.remove('shake'); void card.offsetWidth; card.classList.add('shake');
    input.focus();
  } finally {
    G.submittingName = false;
    const canSubmit = G.pendingRun && G.pendingRun.verified === true;
    button.disabled = !canSubmit;
    button.textContent = canSubmit
      ? '写下名字，登上榜单'
      : (G.pendingRun && G.pendingRun.awaitingVerification ? '正在校验本局成绩…' : '本局无法上榜');
  }
}

/* =========================================================
   粒子
   ========================================================= */
function dust(a) {
  for (let i = 0; i < 14; i++) {
    const s = i % 2 ? 1 : -1;
    G.particles.push({ k: 'dust', x: s * a.w * (0.22 + Math.random() * 0.16), y: a.y - 2, vx: s * (60 + Math.random() * 140), vy: -(20 + Math.random() * 80), life: 0.55, max: 0.55, size: 4 + Math.random() * 7, col: 'rgba(255,250,235,.95)' });
  }
}
function burstStars(a) {
  const cy = a.y - A.topOf(a) * 0.6;
  for (let i = 0; i < 22; i++) {
    const ang = Math.random() * Math.PI * 2, sp = 130 + Math.random() * 250;
    G.particles.push({ k: 'star', x: Math.cos(ang) * a.w * 0.3, y: cy, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - 130, life: 0.9, max: 0.9, size: 6 + Math.random() * 8, col: i % 3 ? '#FFE066' : '#FFFFFF', rot: Math.random() * 6, vr: (Math.random() - 0.5) * 10 });
  }
  G.rings.push({ y: a.y + A.rimOf(a), w: a.w, t: 0 });
}
function sparkle(a) {
  const ang = Math.PI + Math.random() * Math.PI;
  G.particles.push({ k: 'star', x: Math.cos(ang) * a.w * 0.46, y: a.y - 0.28 * a.w + Math.sin(ang) * a.w * 0.16, vx: 0, vy: -28, life: 0.6, max: 0.6, size: 4 + Math.random() * 4, col: '#FFF6C8', rot: 0, vr: 4, g: 0 });
}
function popup(text, sub, x, y, col) { G.popups.push({ text, sub, x, y, t: 0, col }); }
function confettiBurst(n) {
  const cols = ['#EF4B4B', '#FFE1B4', '#F9CE4B', '#3FA7B5', '#FFFFFF', '#8FE0A8', '#FF8FB8'];
  for (let i = 0; i < n; i++) G.confetti.push({ x: Math.random() * W, y: -20 - Math.random() * H * 0.5, vx: (Math.random() - 0.5) * 80, vy: 80 + Math.random() * 160, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 12, w: 5 + Math.random() * 6, h: 9 + Math.random() * 8, col: cols[i % cols.length], life: 4 + Math.random() * 2, round: i % 5 === 0 });
}

/* =========================================================
   更新
   ========================================================= */
function animChar(t, dt) {
  t.sqv += ((1 - t.sq) * 420 - t.sqv * 16) * dt; t.sq += t.sqv * dt;
  if (t.exprT > 0) { t.exprT -= dt; if (t.exprT <= 0) t.expr = 'idle'; }
  if (t.blink > 0) t.blink -= dt; else { t.blinkNext -= dt; if (t.blinkNext <= 0) { t.blink = 0.12; t.blinkNext = 2 + Math.random() * 3.5; } }
  t.risk += (t.riskTarget - t.risk) * (1 - Math.exp(-dt * 9));
}
function update(dt, tnow) {
  G.time += dt;
  if (G.state === 'intro' || G.state === 'ready' || G.state === 'aim' || G.state === 'drop' || G.state === 'settle' || G.state === 'rage' || G.state === 'doom') G.runMs += dt * 1000;
  for (let i = G.timers.length - 1; i >= 0; i--) { const tm = G.timers[i]; tm.t -= dt; if (tm.t <= 0) { G.timers.splice(i, 1); tm.fn(); } }

  if (G.state === 'title' && G.demo) {
    G.demoPhase += dt / 2.0;
    const r = 0.52 + 0.66 * (0.5 - 0.5 * Math.cos(2 * Math.PI * G.demoPhase));
    const dk = Math.floor(G.demoPhase);
    if (dk !== G.demoK) { G.demoK = dk; G.demo.tier = (dk % NORMAL_GOAL) + 1; }
    const d = G.demo;
    d.w = r * W0 * 0.94; d.y = stackTopY() - HOVER + Math.sin(G.time * 2.4) * 3;
    d.expr = r > 1 ? 'worried' : 'idle'; d.sweat = r > 0.93 && r <= 1 ? 1 : 0;
    animChar(d, dt);
  }
  if (G.state === 'aim' && G.active) {
    const a = G.active, below = topT();
    a.spawnT = Math.min(1, a.spawnT + dt / 0.36);
    a.y = a.hoverY - 420 * (1 - easeOutCubic(a.spawnT)) + Math.sin(G.time * 3) * 2;
    if (a.spawnT > 0.6) a.ready = true;
    G.aimTimeMs += dt * 1000; G.aimT = G.aimTimeMs / 1000; G.lastUpdate = tnow;
    if (mutationMode()) {
      if (G.runSession && G.runSession.challenge && G.runSession.challenge.mutation) {
        const state = mutationAtAimTime(G.aimTimeMs, G.runSession.challenge.mutation);
        if (state.index !== a.mutIndex) applyMutationState(a, state, true);
      } else {
        a.mutNext -= dt;
        if (a.mutNext <= 0) setMutation(a, true);
      }
      a.w = a.mutW; a.r = a.w / below.w;
      a.paddle = Math.max(0, a.paddle - dt * 2);
    } else {
      if (G.runSession && G.rankedEligible) G.phase = phaseAtAimTime(G.aimTimeMs);
      else { updateChaos(dt); advancePhase(dt * 1000); }
      a.w = widthAt(G.phase); a.r = a.w / below.w;
      a.expr = 'idle';
    }
    a.riskTarget = blind() ? 0 : (doomReverse()
      ? clamp((REVERSE_MIN - a.r) / 0.12, 0, 1)
      : clamp((a.r - 0.82) / 0.2, 0, 1));
    if (!mutationMode()) updateNeedle(a.r);
    const left = 10 - G.aimT;
    updateTimer(left);
    if (left <= 3.2 && left > 0 && Math.floor(left * 2) !== Math.floor((left + dt) * 2)) SFX.tick();
    if (left <= 0 && a.ready) dropNow(performance.now());
  }
  if (G.state === 'drop' && G.active) { const a = G.active; a.vy += 5000 * dt; a.y += a.vy * dt; if (a.y >= a.landY) { a.y = a.landY; land(); } }
  if (G.state === 'intro' && G.stack[0]) { const b = G.stack[0]; b.vy += 5000 * dt; b.y += b.vy * dt; if (b.y >= b.landY) finishIntro(); }
  if (G.falling) updateFalling(dt);
  for (const t of G.stack) animChar(t, dt);
  if (G.active) animChar(G.active, dt);
  if (G.falling) animChar(G.falling, dt);

  for (let i = G.particles.length - 1; i >= 0; i--) {
    const p = G.particles[i]; p.life -= dt;
    if (p.life <= 0) { G.particles.splice(i, 1); continue; }
    if (p.k === 'dust') { p.vx *= Math.pow(0.04, dt); p.vy += 60 * dt; }
    else { p.vy += (p.g === 0 ? 0 : 500) * dt; p.rot += p.vr * dt; }
    p.x += p.vx * dt; p.y += p.vy * dt;
  }
  for (let i = G.rings.length - 1; i >= 0; i--) { G.rings[i].t += dt; if (G.rings[i].t > 0.6) G.rings.splice(i, 1); }
  for (let i = G.popups.length - 1; i >= 0; i--) { G.popups[i].t += dt; if (G.popups[i].t > 1.4) G.popups.splice(i, 1); }
  for (let i = G.confetti.length - 1; i >= 0; i--) {
    const c = G.confetti[i]; c.life -= dt; c.vy += 40 * dt;
    c.x += (c.vx + Math.sin(G.time * 3 + i) * 30) * dt; c.y += c.vy * dt; c.rot += c.vr * dt;
    if (c.life <= 0 || c.y > H + 30) G.confetti.splice(i, 1);
  }
  if (G.state !== 'title') G.camT = Math.min(CAM0, stackTopY() - FOLLOW);
  G.cam += (G.camT - G.cam) * (1 - Math.exp(-dt * 3.6));
  G.shake = Math.max(0, G.shake - dt * 2.2);
  G.beatFlash = Math.max(0, G.beatFlash - dt * 4);
  G.meterBeat = Math.max(0, G.meterBeat - dt * 11);
  G.flash = Math.max(0, G.flash - dt * 1.2);
  G.poolShow += (G.pool - G.poolShow) * (1 - Math.exp(-dt * 6));
  if (Math.abs(G.pool - G.poolShow) < 0.5) G.poolShow = G.pool;
  $('pool').textContent = Math.round(G.poolShow);
  musicTick(dt);
  if (G.state === 'wheel') updateWheel(dt);
}

/* =========================================================
   渲染
   ========================================================= */
function drawCanvasMeter() {
  if (!G.meterVisible || blind()) return;
  const mw = Math.max(14, W * 0.043), mh = H * 0.36;
  const x = W - mw - W * 0.026, y = H * 0.34, bottom = y + mh;
  const perfect = diff().perfect;
  const pPerfect = mpos(perfect), pOne = mpos(1), pNeedle = mpos(G.meterR);
  function roundedPath(rx, ry, rw, rh, radius) {
    const r = Math.min(radius, rw / 2, rh / 2);
    ctx.beginPath();
    ctx.moveTo(rx + r, ry); ctx.lineTo(rx + rw - r, ry);
    ctx.quadraticCurveTo(rx + rw, ry, rx + rw, ry + r);
    ctx.lineTo(rx + rw, ry + rh - r); ctx.quadraticCurveTo(rx + rw, ry + rh, rx + rw - r, ry + rh);
    ctx.lineTo(rx + r, ry + rh); ctx.quadraticCurveTo(rx, ry + rh, rx, ry + rh - r);
    ctx.lineTo(rx, ry + r); ctx.quadraticCurveTo(rx, ry, rx + r, ry); ctx.closePath();
  }
  ctx.save();
  ctx.shadowColor = 'rgba(30,10,40,.32)'; ctx.shadowBlur = G.meterBeat * 14 + 8; ctx.shadowOffsetY = 3;
  roundedPath(x, y, mw, mh, mw * 0.48);
  ctx.fillStyle = '#273049'; ctx.fill();
  ctx.shadowColor = 'transparent';
  roundedPath(x + 2.5, y + 2.5, mw - 5, mh - 5, (mw - 5) * 0.48);
  ctx.clip();
  ctx.fillStyle = '#8C93A8'; ctx.fillRect(x, y, mw, mh);
  const span = 100 - 0;
  if (doomReverse()) {
    const pMin = mpos(REVERSE_MIN), pMax = mpos(REVERSE_PERFECT);
    ctx.fillStyle = '#E5484D'; ctx.fillRect(x, bottom - pMin / span * mh, mw, pMin / span * mh + 2);
    ctx.fillStyle = '#35C878'; ctx.fillRect(x, bottom - pMax / span * mh, mw, (pMax - pMin) / span * mh + 1);
    ctx.fillStyle = '#E9B93C'; ctx.fillRect(x, y, mw, (100 - pMax) / span * mh + 1);
    ctx.fillStyle = 'rgba(255,255,255,.88)'; ctx.fillRect(x, bottom - pMin / span * mh - 0.8, mw, 1.7);
  } else {
    ctx.fillStyle = '#E9B93C'; ctx.fillRect(x, bottom - pPerfect / span * mh, mw, pPerfect / span * mh + 2);
    ctx.fillStyle = '#35C878'; ctx.fillRect(x, bottom - pOne / span * mh, mw, (pOne - pPerfect) / span * mh + 1);
    ctx.fillStyle = '#E5484D'; ctx.fillRect(x, y, mw, (100 - pOne) / span * mh + 1);
    ctx.fillStyle = 'rgba(255,255,255,.88)'; ctx.fillRect(x, bottom - pOne / span * mh - 0.8, mw, 1.7);
  }
  ctx.restore();

  roundedPath(x, y, mw, mh, mw * 0.48);
  ctx.lineWidth = Math.max(2, mw * 0.17); ctx.strokeStyle = '#2A1B3D'; ctx.stroke();
  const ny = bottom - pNeedle / span * mh;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.3)'; ctx.shadowBlur = 5; ctx.shadowOffsetY = 2;
  roundedPath(x - mw * 0.34, ny - Math.max(3, mw * 0.19), mw * 1.68, Math.max(6, mw * 0.38), mw * 0.25);
  ctx.fillStyle = '#FFF7EA'; ctx.fill();
  ctx.lineWidth = Math.max(1.5, mw * 0.13); ctx.strokeStyle = '#2A1B3D'; ctx.stroke();
  ctx.restore();
}
function render() {
  const th = theme(), alt = Math.max(0, CAM0 - G.cam);
  const sx = (Math.random() - 0.5) * G.shake * 16, sy = (Math.random() - 0.5) * G.shake * 16;
  drawSky(th, alt);

  const world = (par) => ctx.setTransform(DPR * S, 0, 0, DPR * S, DPR * (W / 2 + sx), DPR * (OY + sy - S * G.cam * (par == null ? 1 : par)));
  // 云
  world(1); A.clouds(ctx, th, G.cam, G.time, VW);
  // 远景
  const farY = OY + (VH * 0.47 + alt * 0.40) * S + sy;
  ctx.setTransform(DPR * S, 0, 0, DPR * S, DPR * (W / 2 + sx), DPR * farY);
  if (farCache) ctx.drawImage(farCache.cv, farCache.x0, farCache.y0, farCache.w, farCache.h);
  A.coasterTrain(ctx, G.time, th);
  A.ferris(ctx, 202, -96, 62, th, G.time);
  // 草地
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const gg = ctx.createLinearGradient(0, farY - 2, 0, H);
  gg.addColorStop(0, th.grass); gg.addColorStop(1, th.grass2);
  ctx.fillStyle = gg; ctx.fillRect(0, farY - 2, W, H - farY + 2);
  const hz = ctx.createLinearGradient(0, farY - 26 * S, 0, farY + 30 * S);
  hz.addColorStop(0, 'rgba(255,255,255,0)'); hz.addColorStop(0.5, 'rgba(255,255,255,.35)'); hz.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = hz; ctx.fillRect(0, farY - 26 * S, W, 56 * S);
  // 近景 + 奖台 + 角色
  world(1);
  A.balloons(ctx, G.time, G.cam, th);
  if (groundCache) ctx.drawImage(groundCache.cv, groundCache.x0, groundCache.y0, groundCache.w, groundCache.h);
  A.podium(ctx, W0, th, G.time);

  const n = G.stack.length;
  const sway = n > 4 ? Math.sin(G.time * 1.3) * 0.0026 * (n - 4) : 0;
  const bob = G.state === 'failing' ? 0 : Math.pow(1 - frac(MU.pos / 4), 8);
  const aiming = G.state === 'aim' || G.state === 'drop';
  ctx.save();
  ctx.translate(0, 0); ctx.rotate(sway);
  // 光晕统一画在塔后面，不罩住别的乌龟
  G.stack.forEach(t => A.auraFor(ctx, t, G.time));
  if (G.state === 'title' && G.demo) A.auraFor(ctx, G.demo, G.time);
  if (G.active) A.auraFor(ctx, G.active, G.time);
  G.stack.forEach((t, i) => {
    const sq = (aiming && i === n - 1) ? t.sq : t.sq * (1 - bob * 0.03);
    A.characterCached(ctx, { kind: t.kind, w: t.w, x: t.x, y: t.y, tier: t.tier, sq: sq, rot: t.rot, expr: t.expr === 'idle' ? restExpr(i, n) : t.expr, blink: t.blink }, { theme: th, time: G.time, aura: false });
  });
  if (G.state === 'title' && G.demo) {
    A.guide(ctx, topT().w, landingY(topT(), G.demo.w), G.demo.w, G.demo.w / topT().w, diff().perfect, G.time, false, G.demo.y + A.rimOf(G.demo));
    A.character(ctx, G.demo, { theme: th, time: G.time, aura: false, shadow: false });
  }
  if (G.active) {
    if (G.state === 'aim' && !blind() && G.active.ready) {
      const a = G.active, b = topT();
      A.guide(
        ctx, b.w, landingY(b, a.w), a.w, a.r, diff().perfect, G.time,
        doomReverse() ? a.r < REVERSE_MIN - REVERSE_TOL : a.r > 1,
        a.y + A.rimOf(a), doomReverse() ? REVERSE_MIN : 1
      );
    }
    A.character(ctx, G.active, { theme: th, time: G.time, aura: false, shadow: false });
  }
  if (G.falling) { A.characterCached(ctx, G.falling, { theme: th, time: G.time }); drawOverhang(G.falling); }
  for (const rg of G.rings) {
    const k = rg.t / 0.6;
    ctx.strokeStyle = 'rgba(255,240,150,' + (1 - k) + ')'; ctx.lineWidth = 6 * (1 - k) + 1;
    ctx.beginPath(); ctx.ellipse(0, rg.y, 0.5 * rg.w * (1 + k * 0.7), 0.11 * rg.w * (1 + k * 0.7), 0, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();

  for (const p of G.particles) {
    ctx.globalAlpha = clamp(p.life / p.max, 0, 1); ctx.fillStyle = p.col;
    if (p.k === 'dust') { ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1.4 - p.life / p.max * 0.6), 0, Math.PI * 2); ctx.fill(); }
    else { A.starPath(ctx, p.x, p.y, p.size, p.rot || 0); ctx.fill(); }
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  for (const p of G.popups) {
    const sc = p.t < 0.18 ? easeOutBack(p.t / 0.18) : 1, al = p.t > 1 ? 1 - (p.t - 1) / 0.4 : 1;
    ctx.save(); ctx.globalAlpha = clamp(al, 0, 1);
    ctx.translate(p.x, p.y - p.t * 40); ctx.scale(sc, sc);
    ctx.font = "400 42px 'ZCOOL KuaiLe','PingFang SC',sans-serif";
    ctx.lineWidth = 8; ctx.strokeStyle = A.INK; ctx.strokeText(p.text, 0, 0);
    ctx.fillStyle = p.col; ctx.fillText(p.text, 0, 0);
    if (p.sub) {
      ctx.font = "400 22px 'ZCOOL KuaiLe','PingFang SC',sans-serif"; ctx.lineWidth = 6;
      ctx.strokeText(p.sub, 0, 42); ctx.fillStyle = '#FFF7EA'; ctx.fillText(p.sub, 0, 42);
    }
    ctx.restore();
  }
  // 屏幕空间
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  for (const c of G.confetti) {
    ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.rot); ctx.fillStyle = c.col;
    if (c.round) { ctx.beginPath(); ctx.arc(0, 0, c.w * 0.6, 0, Math.PI * 2); ctx.fill(); }
    else { const hh = c.h * Math.abs(Math.cos(c.rot * 1.3)) + 1; ctx.fillRect(-c.w / 2, -hh / 2, c.w, hh); }
    ctx.restore();
  }
  if (G.state === 'aim' && mutationMode()) {
    const mutant = mutationMode();
    const s = shapeS('pulse', frac(G.phase));
    const hv = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.75);
    hv.addColorStop(0, mutant ? 'rgba(255,137,70,0)' : 'rgba(229,72,77,0)');
    hv.addColorStop(1, mutant ? 'rgba(205,52,255,.08)' : 'rgba(229,72,77,' + (0.06 + 0.26 * s) + ')');
    ctx.fillStyle = hv; ctx.fillRect(0, 0, W, H);
  }
  if (G.flash > 0) { ctx.fillStyle = 'rgba(255,250,220,' + G.flash + ')'; ctx.fillRect(0, 0, W, H); }
  const vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.45, W / 2, H / 2, Math.max(W, H) * 0.8);
  vg.addColorStop(0, 'rgba(30,15,45,0)'); vg.addColorStop(1, 'rgba(30,15,45,.22)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  drawCanvasMeter();
}

/* =========================================================
   输入
   ========================================================= */
function primary(ts) {
  ensureAudio();
  if (G.state === 'title') startGame();
  else if (G.state === 'intro') finishIntro();
  else if (G.state === 'aim') dropNow(ts);
  else if (G.state === 'result') { if (G.resultReady) startGame(); }
  else if (G.state === 'wheel') stopWheel();
  else if (G.state === 'failing' && G.falling && G.falling.ph === 'teeter') G.falling.tT = G.falling.teeterDur;
}
function insertCoin() { ensureAudio(); G.coins++; SFX.coin(); updateHUD(); savePrefs(); banner('投币 +1，共 ' + G.coins + ' 枚', 1.2); }
function toggleMute() {
  ensureAudio(); AU.muted = !AU.muted;
  if (AU.master) AU.master.gain.value = AU.muted ? 0 : 0.7;
  $('muteBtn').classList.toggle('is-off', AU.muted);
  $('muteBtn').setAttribute('aria-label', AU.muted ? '开启声音' : '关闭声音'); savePrefs();
}
function toggleMusic() {
  ensureAudio(); AU.musicOn = !AU.musicOn;
  if (AU.mus) AU.mus.gain.setTargetAtTime(AU.musicOn ? 0.42 : 0, now(), 0.08);
  $('musicBtn').classList.toggle('is-off', !AU.musicOn);
  banner(AU.musicOn ? '音乐开启' : '音乐关闭（保留节拍音）', 1.2); savePrefs();
}
window.addEventListener('keydown', e => {
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) {
    if (e.key === 'Enter') { e.preventDefault(); submitPendingName(); }
    return;
  }
  if (e.code === 'Space' || e.key === ' ') {
    e.preventDefault();
    if (!e.repeat) { recordBehaviorInput(2, e); primary(e.timeStamp); }
    return;
  }
  const k = (e.key || '').toLowerCase();
  if (k === 'c') insertCoin();
  else if (k === 'm') toggleMute();
  else if (k === 'b') toggleMusic();
  else if (k === 'escape') { if (G.state === 'result') showTitle(); else if (!$('ovHelp').hidden) showOnly('ovTitle'); else if (!$('ovRecords').hidden) showOnly('ovTitle'); }
});
cv.addEventListener('pointermove', e => recordBehaviorInput(0, e), { passive: true });
cv.addEventListener('pointerdown', e => { e.preventDefault(); recordBehaviorInput(1, e); primary(e.timeStamp); });
WH.cv.addEventListener('pointerdown', e => { e.preventDefault(); ensureAudio(); stopWheel(); });
function btn(id, fn) { $(id).addEventListener('click', e => { e.currentTarget.blur(); ensureAudio(); fn(); }); }
btn('plaque', insertCoin);
btn('btnStart', startGame);
btn('btnHelp', () => { SFX.click(); showOnly('ovHelp'); });
btn('btnHelpClose', () => { SFX.click(); showOnly('ovTitle'); });
btn('btnRecords', () => {
  SFX.click(); G.highlightRecordId = ''; G.recFromRun = false; G.boardMine = {};
  selectBoard(G.diff, true, 'main');
});
btn('btnRecClose', () => { SFX.click(); G.highlightRecordId = ''; G.boardMine = {}; bestLine(); showOnly('ovTitle'); });
btn('btnRecRetry', () => { SFX.click(); selectBoard(G.recView, true, G.recBoard); });
btn('btnRecAgain', startGame);
btn('btnSubmitName', submitPendingName);
btn('btnAgain', () => { if (G.resultReady) startGame(); });
btn('btnHome', () => { SFX.click(); showTitle(); });
btn('muteBtn', toggleMute);
btn('musicBtn', toggleMusic);
document.querySelectorAll('#recDiffSeg button').forEach(b => b.addEventListener('click', e => {
  e.currentTarget.blur(); SFX.click(); selectBoard(b.dataset.d, true, G.recBoard);
}));
document.querySelectorAll('#recBoardSeg button').forEach(b => b.addEventListener('click', e => {
  e.currentTarget.blur(); SFX.click(); selectBoard(G.recView, true, b.dataset.b);
}));
$('playerNameInput').addEventListener('input', () => { $('nameError').hidden = true; });
document.querySelectorAll('#diffSeg button').forEach(b => b.addEventListener('click', e => {
  e.currentTarget.blur(); ensureAudio(); SFX.click(); G.diff = b.dataset.d;
  document.querySelectorAll('#diffSeg button').forEach(x => x.classList.toggle('on', x === b));
  $('diffNote').textContent = diff().note;
  buildLadder(); updateLadder(); updateHUD(); savePrefs(); bestLine();
}));
function applyCharText() {
  const duck = G.char === 'duck';
  $('hint').textContent = duck ? '轻点画面，放下鸭子' : '轻点画面，放下乌龟';
  const hs = $('helpSize');
  if (hs) hs.innerHTML = duck ? '上方的鸭子会不停<b>变大变小</b>，大小看翅膀张开的程度。'
                              : '上方的乌龟会不停<b>变大变小</b>，大小看龟壳的宽度。';
}
document.querySelectorAll('#charSeg button').forEach(b => b.addEventListener('click', e => {
  e.currentTarget.blur(); ensureAudio(); SFX.click(); G.char = b.dataset.k;
  document.querySelectorAll('#charSeg button').forEach(x => x.classList.toggle('on', x === b));
  applyCharText(); buildLadder(); updateLadder(); savePrefs();
  showTitle();
}));
document.querySelectorAll('#themeSeg button').forEach(b => b.addEventListener('click', e => {
  e.currentTarget.blur(); ensureAudio(); SFX.click(); G.theme = b.dataset.t;
  document.querySelectorAll('#themeSeg button').forEach(x => x.classList.toggle('on', x === b));
  applyTheme(); savePrefs();
  if (G.demo) { G.demo.sq = 0.72; G.demo.sqv = 0; setExpr(G.demo, 'happy', 0.7); }
}));

/* =========================================================
   启动
   ========================================================= */
resize();
A.setSpan(W0 * MIN_FRAC, W0 * MAX_MUL);
loadPrefs();
document.querySelectorAll('#charSeg button').forEach(x => x.classList.toggle('on', x.dataset.k === G.char));
document.querySelectorAll('#diffSeg button').forEach(x => x.classList.toggle('on', x.dataset.d === G.diff));
document.querySelectorAll('#themeSeg button').forEach(x => x.classList.toggle('on', x.dataset.t === G.theme));
$('muteBtn').classList.toggle('is-off', AU.muted);
$('musicBtn').classList.toggle('is-off', !AU.musicOn);
applyTheme();
applyCharText();
$('diffNote').textContent = diff().note;
showTitle();
bestLine();
let lastFrame = performance.now();
function frame(t) {
  const dt = Math.min(0.05, Math.max(0, (t - lastFrame) / 1000)); lastFrame = t;
  try { update(dt, t); render(); } catch (err) { console.error(err); }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
// 奖池 UFO 的小动画
setInterval(() => { const jc = $('jackArt'); if (!$('ladder').hidden || !$('ovTitle').hidden) A.ufo(jc.getContext('2d'), jc.width, jc.height, theme(), G.time); }, 140);
// 自动化钩子只允许本机文件与 localhost 使用，生产域名永远不暴露。
const localDebug = location.protocol === 'file:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1' || location.hostname === '::1';
if (localDebug && location.search.indexOf('debug') >= 0) window.__dbg = { G, WH, spawn, dropNow, land, fail, startGame, startWheel, startRage, submitPendingName, finish, widthAt, showTitle, landingY, topT, baseRate, chaosBaseRate, mutationMode, recordsFor, W0, MIN_FRAC, maxMul };
})();
