/* =========================================================
   art.js — 龟龟叠叠乐 的所有美术
   角色：11 只乌龟，大脑袋 + 两个拳头 + 背后一整片扁宽的龟壳（按原版街机截图的画法）
   场景：游乐园（过山车 / 城堡 / 摩天轮 / 马戏帐篷 / 石板广场 / 条纹奖台）
   ========================================================= */
window.ART = (function () {
'use strict';

const TAU = Math.PI * 2;
const INK = '#2A1B3D';

/* ---------- 颜色工具 ---------- */
function hx(h) {
  if (h[0] === '#') { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  const m = h.match(/[\d.]+/g); return [+m[0], +m[1], +m[2]];
}
function mix(a, b, k) {
  const A = hx(a), B = hx(b);
  return 'rgb(' + Math.round(A[0] + (B[0] - A[0]) * k) + ',' + Math.round(A[1] + (B[1] - A[1]) * k) + ',' + Math.round(A[2] + (B[2] - A[2]) * k) + ')';
}
function rgba(h, a) { const c = hx(h); return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }
function shade(h, k) { return mix(h, '#000000', k); }
function tint(h, k) { return mix(h, '#FFFFFF', k); }
function rng(seed) { let s = seed >>> 0 || 1; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

function ell(ctx, x, y, rx, ry, rot) { ctx.beginPath(); ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot || 0, 0, TAU); }
function rr(ctx, x, y, w, h, r) {
  r = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  ctx.beginPath(); ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function starPath(ctx, x, y, r, rot, inner) {
  const k = inner || 0.45;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rr2 = i % 2 ? r * k : r, a = (rot || 0) + i * Math.PI / 5 - Math.PI / 2;
    const px = x + Math.cos(a) * rr2, py = y + Math.sin(a) * rr2;
    i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
  }
  ctx.closePath();
}
function heartPath(ctx, x, y, r, rot) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot || 0);
  ctx.beginPath(); ctx.moveTo(0, r * 0.92);
  ctx.bezierCurveTo(-r * 1.30, r * 0.02, -r * 0.92, -r * 1.10, 0, -r * 0.34);
  ctx.bezierCurveTo(r * 0.92, -r * 1.10, r * 1.30, r * 0.02, 0, r * 0.92);
  ctx.closePath(); ctx.restore();
}
function spark4(ctx, x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4 - Math.PI / 2, r2 = i % 2 ? r * 0.24 : r;
    const px = x + Math.cos(a) * r2, py = y + Math.sin(a) * r2;
    i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
  }
  ctx.closePath(); ctx.fill();
}

/* =========================================================
   乌龟阵容：0 号是底座，1..10 号依次往上叠
   造型照原版街机：正面大头 + 两只撑地的拳头 + 背后一整片扁宽龟壳
   head/face：额头色→下半脸浅色；shell：亮/中/暗；rim：壳沿面/底
   ========================================================= */
const ROSTER = [
  { name: '元气龟', head: '#55C848', face: '#E6FACD', paw: '#35B348', shell: ['#A9EC78', '#45B04E', '#1C6B3B'], rim: ['#FFFAE8', '#D6C49C'], eye: ['#2E2016', '#9A6A38'], eyes: 'lid',    mouth: 'smile',  acc: 'sprout',  blush: '#FF9BB0' , hand: 'wristband'},
  { name: '桃桃龟', head: '#FBA0D2', face: '#FFF1FB', paw: '#F45DBF', shell: ['#FF8F80', '#E22B3C', '#8C1024'], rim: ['#FDFCFF', '#BCB4D2'], eye: ['#34182A', '#B0567E'], eyes: 'round',  mouth: 'o',      acc: 'peach',   blush: '#FF7FA8' , hand: 'lollipop', nails: '#C1123F'},
  { name: '花花龟', head: '#FFC52E', face: '#FFFEF5', paw: '#FFE56A', shell: ['#FFEE9C', '#EFB632', '#9A6612'], rim: ['#FFFCEE', '#DCC397'], eye: ['#1B1842', '#7F72F5'], eyes: 'lash',   mouth: 'open',   acc: 'flower',  ears: 1, blush: '#FF93AE' , hand: 'flower'},
  { name: '海盗龟', head: '#3FCBBE', face: '#E4FCF7', paw: '#2CB6AD', shell: ['#8DB4FF', '#3D63C8', '#1B2E78'], rim: ['#FFF9E8', '#CDBF9E'], eye: ['#10292F', '#2FA3A8'], eyes: 'patch',  mouth: 'smirk',  acc: 'bandana', blush: '#FF9FA8' , hand: 'dagger'},
  { name: '蒙面龟', head: '#C9A4F6', face: '#F5ECFF', paw: '#A66CEB', shell: ['#CDA6FF', '#7E43D4', '#412080'], rim: ['#F8F4FF', '#B7A6D8'], eye: ['#24103A', '#8A3AE0'], eyes: 'mask',   mouth: 'fang',   acc: 'mask',    ears: 1, blush: '#E08CF0' , hand: 'kunai'},
  { name: '独角龟', head: '#1E9C88', face: '#FEF7DE', paw: '#2CAF93', shell: ['#93EBBF', '#2C9F7A', '#0F5244'], rim: ['#FFFBEA', '#CFC6A0'], eye: ['#161616', '#FFD24A'], eyes: 'beast',  mouth: 'roar',   acc: 'horn',    spikes: 1, blush: '#F2B8A0' , hand: 'wand'},
  { name: '刺球龟', head: '#FF9434', face: '#FFEDD3', paw: '#F7791C', shell: ['#FFC585', '#CF5428', '#7A2212'], rim: ['#FFF8E6', '#D9BB94'], eye: ['#3A1608', '#E0661C'], eyes: 'angry',  mouth: 'grit',   acc: 'bandaid', spikes: 2, blush: '#FF8A5A' , hand: 'knife'},
  { name: '铁甲龟', head: '#9BB2CD', face: '#F0F6FC', paw: '#8097B4', shell: ['#F0F5FB', '#8FA1BB', '#43526B'], rim: ['#FFFFFF', '#AEBBCB'], eye: ['#1B2433', '#5A7FA8'], eyes: 'shades', mouth: 'smirk',  acc: 'shades',  rivets: 1, blush: '#B8C8E8' , hand: 'shield'},
  { name: '魔王龟', head: '#6A42A6', face: '#CDB4F2', paw: '#583493', shell: ['#8F63DE', '#3C2768', '#170C33'], rim: ['#EFE7FF', '#9785C0'], eye: ['#2A0608', '#FFD23A'], eyes: 'demon',  mouth: 'evil',   acc: 'horns',   spikes: 2, blush: '#A05AE0', aura: '#B45CFF' , hand: 'pitchfork'},
  { name: '雷霆龟', head: '#F78CC8', face: '#FFC6E9', paw: '#F02420', shell: ['#FF7A66', '#DC1820', '#7C0A14'], rim: ['#FFFFFF', '#CBBDB2'], eye: ['#3A3038', '#8A7A86'], eyes: 'boxer',  mouth: 'clench', acc: 'helmet',  ears: 1, glove: 1, blush: '#FF7FC0', aura: '#FF5A3A' },
  { name: '金龙龟', head: '#FFC634', face: '#FFF9E0', paw: '#FFBE28', shell: ['#FFF6C4', '#F4B622', '#A2640A'], rim: ['#FFFFFF', '#E0B860'], eye: ['#5A2408', '#FF9A1E'], eyes: 'royal',  mouth: 'grin',   acc: 'crown',   gems: 1, blush: '#FFB060', aura: '#FFD34A' , hand: 'scepter'}
];


/* =========================================================
   鸭鸭阵容：11 只与乌龟一一对应，鸭身 + 大鸭嘴 + 会张合的翅膀
   翅膀永远是全身最宽的地方，所以"变大变小"就看翅膀张多开
   shell = 翅膀配色，bill/billD = 鸭嘴上/下色
   ========================================================= */
const ROSTER_DUCK = [
  { name: '元气鸭', head: '#6FD44E', face: '#EDFFE0', paw: '#4FBF45', shell: ['#B7EE86', '#57BC50', '#2C7A34'], rim: ['#FFFBE8', '#D8CCA4'], bill: '#FFC93C', billD: '#E8A317', eye: ['#2E2016', '#9A6A38'], eyes: 'lid',    mouth: 'smile', acc: 'sprout',  blushAt: [0.186, -0.152], blush: '#FF9BB0' },
  { name: '桃桃鸭', head: '#F79AD0', face: '#FFF0FA', paw: '#F055BB', shell: ['#FF9386', '#DE3040', '#8A1226'], rim: ['#FDFCFF', '#BCB4D2'], bill: '#FFB84D', billD: '#E08A1E', eye: ['#34182A', '#B0567E'], eyes: 'round',  mouth: 'o',      acc: 'peach',   blushAt: [0.186, -0.152], blush: '#FF7FA8' },
  { name: '花花鸭', head: '#FFC22E', face: '#FFFDF2', paw: '#FFE05E', shell: ['#FFEC96', '#EDB22E', '#96620F'], rim: ['#FFFCEE', '#DCC397'], bill: '#FF9E2C', billD: '#DE7A12', eye: ['#1B1842', '#7F72F5'], eyes: 'lash',   mouth: 'open',   acc: 'flower',  ears: 1, blushAt: [0.186, -0.152], blush: '#FF93AE' },
  { name: '海盗鸭', head: '#38C7BA', face: '#DFFCF5', paw: '#26B2AA', shell: ['#8AB2FF', '#3A60C6', '#1A2C76'], rim: ['#FFF9E8', '#CDBF9E'], bill: '#FFC93C', billD: '#E8A317', eye: ['#10292F', '#2FA3A8'], eyes: 'patch',  mouth: 'smirk',  acc: 'bandana', blushAt: [0.186, -0.152], blush: '#FF9FA8' },
  { name: '蒙面鸭', head: '#C59EF5', face: '#F4EAFF', paw: '#A268E9', shell: ['#CBA4FF', '#7C40D2', '#401E7E'], rim: ['#F8F4FF', '#B7A6D8'], bill: '#FFB84D', billD: '#E08A1E', eye: ['#24103A', '#8A3AE0'], eyes: 'mask',   mouth: 'fang',   acc: 'mask',    ears: 1, blushAt: [0.186, -0.152], blush: '#E08CF0' },
  { name: '独角鸭', head: '#1C9A86', face: '#FEF6DA', paw: '#28AD91', shell: ['#91E9BD', '#2A9D78', '#0E5042'], rim: ['#FFFBEA', '#CFC6A0'], bill: '#FFD24A', billD: '#E0A61E', eye: ['#161616', '#FFD24A'], eyes: 'beast',  mouth: 'roar',   acc: 'horn',    spikes: 1, blushAt: [0.186, -0.152], blush: '#F2B8A0' },
  { name: '刺球鸭', head: '#FF9134', face: '#FFEBD0', paw: '#F5761A', shell: ['#FFC282', '#CD5126', '#782010'], rim: ['#FFF8E6', '#D9BB94'], bill: '#FFD24A', billD: '#E0A61E', eye: ['#3A1608', '#E0661C'], eyes: 'angry',  mouth: 'grit',   acc: 'bandaid', spikes: 2, blushAt: [0.186, -0.152], blush: '#FF8A5A' },
  { name: '铁甲鸭', head: '#98AFCA', face: '#EFF5FB', paw: '#7D94B2', shell: ['#EEF4FB', '#8D9FB9', '#41506A'], rim: ['#FFFFFF', '#AEBBCB'], bill: '#FFC93C', billD: '#E8A317', eye: ['#1B2433', '#5A7FA8'], eyes: 'shades', mouth: 'smirk',  acc: 'shades',  rivets: 1, blushAt: [0.186, -0.152], blush: '#B8C8E8' },
  { name: '魔王鸭', head: '#6740A3', face: '#CCB2F1', paw: '#553290', shell: ['#8D61DC', '#3A2566', '#150B31'], rim: ['#EFE7FF', '#9785C0'], bill: '#FF9A2E', billD: '#D97706', eye: ['#2A0608', '#FFD23A'], eyes: 'demon',  mouth: 'evil',   acc: 'horns',   spikes: 2, blushAt: [0.186, -0.152], blush: '#A05AE0', aura: '#B45CFF' },
  { name: '雷霆鸭', head: '#F589C6', face: '#FFC4E8', paw: '#EE211D', shell: ['#FF7864', '#DA161E', '#7A0812'], rim: ['#FFFFFF', '#CBBDB2'], bill: '#FFC93C', billD: '#E8A317', eye: ['#3A3038', '#8A7A86'], eyes: 'boxer',  mouth: 'clench', acc: 'helmet',  ears: 1, blushAt: [0.186, -0.152], blush: '#FF7FC0', aura: '#FF5A3A' },
  { name: '金龙鸭', head: '#FFC432', face: '#FFF8DE', paw: '#FFBC26', shell: ['#FFF4BE', '#F2B420', '#A06208'], rim: ['#FFFFFF', '#E0B860'], bill: '#FF9A2E', billD: '#D97706', eye: ['#5A2408', '#FF9A1E'], eyes: 'royal',  mouth: 'grin',   acc: 'crown',   gems: 1, blushAt: [0.186, -0.152], blush: '#FFB060', aura: '#FFD34A' }
];
const KIND_ROSTER = { turtle: ROSTER, duck: ROSTER_DUCK };
function rosterOf(kind) { return kind === 'duck' ? ROSTER_DUCK : ROSTER; }
function recOf(t) { return rosterOf(t.kind)[clamp(t.tier | 0, 0, 10)]; }

/* 比例：全部以壳宽 u 为单位，y 向上为负，0 = 拳头和下巴着地的位置 */
const CH = {
  top: 0.42,       // 头顶（不含装饰）
  step: 0.245,     // 叠放时每只抬高多少（原版叠得很紧）
  rimY: -0.232     // 壳沿高度：宽度就在这里量
};
function headTop(u) { return CH.top * u; }

/* ---- 鸭鸭几何：单位空间 1 = 当前宽度 u，y = 0 是脚底 ----
   身体和脑袋到一定大小就封顶不再变，只剩翅膀继续变长变高，
   于是"变大变小"表现成翅膀一张一合（sp = 0 收拢，1 全开）。 */
let SPAN = [53, 233];                    // 宽度的最小/最大世界值，由 game.js 设置
function setSpan(a, b) { SPAN = [a, b]; }
function topOf(t) { return CH.top * t.w; }                       // 鸭鸭同款头顶高度 → 叠高一致
function rimOf(t) { return CH.rimY * t.w; }
function stackDY(below, w) { return CH.step * below.w + 0.02 * w; }

/* =========================================================
   乌龟绘制（以下坐标都在「壳宽 = 1」的单位空间里）
   ========================================================= */
const RIM = CH.rimY, DH = 0.146, IH = 0.106;   // 壳沿高度、穹顶高、内圈盾片高
function el(c, x, y, rx, ry, rot) { c.ellipse(x, y, Math.max(1e-4, rx), Math.max(1e-4, ry), rot || 0, 0, TAU); }
function dot(c, x, y, rx, ry, col, rot) { c.beginPath(); el(c, x, y, rx, ry, rot); c.fillStyle = col; c.fill(); }
function vgrad(c, y0, y1, stops) { const g = c.createLinearGradient(0, y0, 0, y1); stops.forEach(s => g.addColorStop(s[0], s[1])); return g; }
/* 赛璐珞上色：底色 + 右下暗边 + 左上亮边 + 描边。trace 只描路径，不 beginPath */
function cel(c, trace, fill, o) {
  c.beginPath(); trace(c); c.fillStyle = fill; c.fill();
  c.save(); c.clip();
  if (o.inner) o.inner(c);
  const edge = (dx, dy, col) => { c.save(); c.beginPath(); trace(c); c.translate(dx, dy); trace(c); c.fillStyle = col; c.fill('evenodd'); c.restore(); };
  if (o.lo) edge(-(o.lx || 0), -(o.ly == null ? 0.016 : o.ly), o.lo);
  if (o.hi) edge(o.hx || 0, o.hy == null ? 0.013 : o.hy, o.hi);
  c.restore();
  if (o.lw) { c.beginPath(); trace(c); c.lineWidth = o.lw; c.strokeStyle = o.ink || INK; c.stroke(); }
}

/* ---------- 龟壳 ---------- */
function domeTrace(c) {
  c.moveTo(-0.470, RIM + 0.006);
  c.bezierCurveTo(-0.430, RIM - DH * 0.48, -0.262, RIM - DH, 0, RIM - DH);
  c.bezierCurveTo(0.262, RIM - DH, 0.430, RIM - DH * 0.48, 0.470, RIM + 0.006);
  c.bezierCurveTo(0.30, RIM + 0.064, -0.30, RIM + 0.064, -0.470, RIM + 0.006);
  c.closePath();
}
function innerDomeTrace(c) {
  c.moveTo(-0.398, RIM + 0.030);
  c.bezierCurveTo(-0.352, RIM - IH * 0.47, -0.215, RIM - IH, 0, RIM - IH);
  c.bezierCurveTo(0.215, RIM - IH, 0.352, RIM - IH * 0.47, 0.398, RIM + 0.030);
  c.closePath();
}
function rimTrace(c) {      // 含描边后左右正好是 ±0.5：看到的壳宽 = 判定用的宽度
  c.moveTo(-0.480, RIM - 0.014);
  c.bezierCurveTo(-0.394, RIM + 0.018, -0.217, RIM + 0.048, 0, RIM + 0.048);
  c.bezierCurveTo(0.217, RIM + 0.048, 0.394, RIM + 0.018, 0.480, RIM - 0.014);
  c.bezierCurveTo(0.4975, RIM - 0.018, 0.4995, RIM + 0.010, 0.4855, RIM + 0.022);
  c.bezierCurveTo(0.433, RIM + 0.078, 0.256, RIM + 0.122, 0, RIM + 0.122);
  c.bezierCurveTo(-0.256, RIM + 0.122, -0.433, RIM + 0.078, -0.4855, RIM + 0.022);
  c.bezierCurveTo(-0.4995, RIM + 0.010, -0.4975, RIM - 0.018, -0.480, RIM - 0.014);
  c.closePath();
}
/* 穹顶上某个 x 处的边缘点与法线，用来长刺 */
function domeEdge(x) {
  const t = clamp((x + 0.470) / 0.940, 0, 1), f = v => {
    const s = v < 0.5 ? v * 2 : (1 - v) * 2, m = 1 - s;
    const px = -0.470 * m * m * m + 3 * -0.430 * m * m * s + 3 * -0.262 * m * s * s, py = 0.006 * m * m * m - 3 * DH * 0.48 * m * m * s - 3 * DH * m * s * s - DH * s * s * s;
    return [v < 0.5 ? px : -px, RIM + py];
  };
  const a = f(t), b = f(Math.min(1, t + 0.01)), p = f(Math.max(0, t - 0.01)), dx = b[0] - p[0], dy = b[1] - p[1], L = Math.hypot(dx, dy) || 1;
  return { x: a[0], y: a[1], nx: dy / L, ny: -dx / L };
}
function drawSpikes(c, R, lw) {
  const list = R.spikes === 2 ? [[0.10, 0.105, 0.036], [0.215, 0.100, 0.036], [0.325, 0.090, 0.033], [0.420, 0.060, 0.026]] : [[0.16, 0.085, 0.032], [0.29, 0.078, 0.030], [0.402, 0.058, 0.025]];
  if (R.acc === 'horns') list.shift();
  for (const s of [-1, 1]) for (const p of list) {
    const e = domeEdge(s * p[0]), len = p[1], hw = p[2], tx = -e.ny, ty = e.nx;
    const bx = e.x - e.nx * 0.02, by = e.y - e.ny * 0.02;
    const tr = k => { k.moveTo(bx - tx * hw, by - ty * hw); k.quadraticCurveTo(e.x + e.nx * len * 0.45 - tx * hw * 0.35, e.y + e.ny * len * 0.45 - ty * hw * 0.35, e.x + e.nx * len, e.y + e.ny * len); k.quadraticCurveTo(e.x + e.nx * len * 0.45 + tx * hw * 0.35, e.y + e.ny * len * 0.45 + ty * hw * 0.35, bx + tx * hw, by + ty * hw); k.closePath(); };
    const g = c.createLinearGradient(bx, by, e.x + e.nx * len, e.y + e.ny * len); g.addColorStop(0, '#E2C99A'); g.addColorStop(0.55, '#FFF6DE'); g.addColorStop(1, '#FFFFFF');
    cel(c, tr, g, { lo: 'rgba(120,80,60,.32)', lx: 0.010 * s, ly: 0.002, lw: lw * 0.85 });
  }
}
function drawShell(c, R, lw) {
  const L = R.shell[0], M = R.shell[1], D = R.shell[2];
  // 壳底：填住头和拳头之间的空隙
  c.beginPath(); el(c, 0, -0.115, 0.335, 0.085); c.fillStyle = mix(D, INK, 0.35); c.fill();
  if (R.spikes) drawSpikes(c, R, lw);
  cel(c, domeTrace, vgrad(c, RIM - DH, RIM + 0.05, [[0, tint(L, 0.12)], [0.42, L], [1, M]]), {
    inner: k => {
      // 外圈盾片分隔线
      k.strokeStyle = rgba(D, 0.55); k.lineWidth = lw * 0.62; k.lineCap = 'round';
      for (const s of [-1, 1]) for (const p of [[0.055, 0.050], [0.165, 0.140], [0.265, 0.228], [0.350, 0.302], [0.420, 0.365]]) {
        const e = domeEdge(s * p[0]);
        k.beginPath(); k.moveTo(e.x, e.y); k.lineTo(s * p[1], RIM - IH + Math.pow(p[1] / 0.398, 2.3) * (IH + 0.020)); k.stroke();
      }
      // 内圈大盾片
      k.beginPath(); innerDomeTrace(k); k.fillStyle = vgrad(k, RIM - IH, RIM + 0.045, [[0, M], [0.55, mix(M, D, 0.32)], [1, D]]); k.fill();
      k.strokeStyle = rgba(D, 0.85); k.lineWidth = lw * 0.75; k.stroke();
      k.save(); k.beginPath(); innerDomeTrace(k); k.clip();
      k.strokeStyle = rgba(D, 0.75); k.lineWidth = lw * 0.62;
      for (const s of [-1, 1]) {
        k.beginPath(); k.moveTo(s * 0.150, RIM - 0.11); k.lineTo(s * 0.186, RIM - 0.030); k.lineTo(s * 0.150, RIM + 0.05); k.stroke();
        k.beginPath(); k.moveTo(s * 0.186, RIM - 0.030); k.lineTo(s * 0.284, RIM - 0.016); k.stroke();
        k.beginPath(); k.moveTo(s * 0.268, RIM - 0.090); k.lineTo(s * 0.284, RIM - 0.016); k.lineTo(s * 0.320, RIM + 0.04); k.stroke();
      }
      k.fillStyle = rgba(L, 0.35);
      for (const s of [-1, 1]) { k.beginPath(); k.moveTo(s * 0.190, RIM - 0.078); k.lineTo(s * 0.262, RIM - 0.060); k.lineTo(s * 0.268, RIM - 0.040); k.lineTo(s * 0.196, RIM - 0.052); k.closePath(); k.fill(); }
      k.restore();
      // 高光
      k.fillStyle = 'rgba(255,255,255,.62)';
      k.beginPath(); el(k, -0.302, RIM - 0.083, 0.060, 0.0110, -0.36); k.fill();
      k.beginPath(); el(k, -0.386, RIM - 0.046, 0.017, 0.0075, -0.52); k.fill();
      k.fillStyle = 'rgba(255,255,255,.34)';
      k.beginPath(); el(k, 0.306, RIM - 0.081, 0.048, 0.0085, 0.36); k.fill();
      if (R.rivets) for (const s of [-1, 1]) for (const p of [[0.232, -0.110], [0.322, -0.078], [0.396, -0.038]]) { dot(k, s * p[0], RIM + p[1], 0.0105, 0.0105, D); dot(k, s * p[0] - 0.002, RIM + p[1] - 0.003, 0.0065, 0.0065, '#FFFFFF'); }
      if (R.gems) for (const s of [-1, 1]) for (const p of [[0.236, -0.046, '#FF5A6A'], [0.330, 0.000, '#4AC8F0']]) { dot(k, s * p[0], RIM + p[1], 0.020, 0.015, D); dot(k, s * p[0], RIM + p[1] - 0.001, 0.0155, 0.011, p[2]); dot(k, s * p[0] - 0.004, RIM + p[1] - 0.005, 0.006, 0.0035, 'rgba(255,255,255,.9)'); }
    },
    hi: 'rgba(255,255,255,.75)', hy: 0.011, lw: lw
  });
  // 壳沿：一整圈奶白色盘边，两端收尖
  cel(c, rimTrace, R.rim[0], {
    inner: k => {
      k.beginPath(); k.moveTo(-0.51, RIM + 0.012);
      k.bezierCurveTo(-0.40, RIM + 0.052, -0.22, RIM + 0.082, 0, RIM + 0.082); k.bezierCurveTo(0.22, RIM + 0.082, 0.40, RIM + 0.052, 0.51, RIM + 0.012);
      k.lineTo(0.51, RIM + 0.2); k.lineTo(-0.51, RIM + 0.2); k.closePath();
      k.fillStyle = vgrad(k, RIM + 0.01, RIM + 0.12, [[0, R.rim[1]], [1, mix(R.rim[1], INK, 0.28)]]); k.fill();
      k.strokeStyle = rgba(INK, 0.38); k.lineWidth = lw * 0.55; k.stroke();
      k.strokeStyle = rgba(mix(R.rim[1], INK, 0.35), 0.75); k.lineWidth = lw * 0.55;
      for (const s of [-1, 1]) for (const x of [0.12, 0.20, 0.275, 0.345, 0.405, 0.455]) {
        const y0 = RIM + 0.048 - Math.pow(x / 0.487, 2) * 0.060, h = 0.034 - 0.010 * (x / 0.487);
        k.beginPath(); k.moveTo(s * x, y0); k.lineTo(s * (x + 0.006), y0 + h); k.stroke();
      }
    }, lw: lw
  });
}

/* ---------- 手臂和拳头（右侧坐标，左侧镜像） ---------- */
function armTrace(c) {
  c.moveTo(0.150, -0.060);
  c.bezierCurveTo(0.150, -0.150, 0.196, -0.200, 0.256, -0.200);
  c.bezierCurveTo(0.312, -0.200, 0.338, -0.164, 0.340, -0.122);
  c.bezierCurveTo(0.342, -0.080, 0.330, -0.030, 0.300, -0.026);
  c.bezierCurveTo(0.240, -0.022, 0.180, -0.036, 0.150, -0.060);
  c.closePath();
}
function fistTrace(c) {
  c.moveTo(0.278, -0.086);
  c.bezierCurveTo(0.276, -0.126, 0.306, -0.154, 0.352, -0.156);
  c.bezierCurveTo(0.404, -0.158, 0.436, -0.126, 0.436, -0.080);
  c.bezierCurveTo(0.436, -0.030, 0.404, 0.000, 0.356, 0.000);
  c.bezierCurveTo(0.308, 0.000, 0.280, -0.036, 0.278, -0.086);
  c.closePath();
}
function gloveTrace(c) {
  c.moveTo(0.284, -0.104);
  c.bezierCurveTo(0.292, -0.158, 0.336, -0.182, 0.384, -0.178);
  c.bezierCurveTo(0.446, -0.174, 0.474, -0.130, 0.468, -0.080);
  c.bezierCurveTo(0.462, -0.026, 0.420, 0.004, 0.372, 0.002);
  c.bezierCurveTo(0.318, 0.000, 0.284, -0.034, 0.284, -0.104);
  c.closePath();
}
function drawArms(c, t, R, lw, time, duck) {
  const e = t.expr || 'idle', arm = duck ? R.shell[1] : R.glove ? R.head : R.paw;
  const lift = e === 'happy' || e === 'star' ? 1 : e === 'shock' ? 0.75 : e === 'dizzy' ? -0.25 : 0;
  const pad = t.paddle ? Math.min(1.4, t.paddle) : 0;
  const sp = duck ? clamp((Math.max(1, t.w) - SPAN[0]) / (SPAN[1] - SPAN[0]), 0, 1) : 0;
  for (const s of [-1, 1]) {
    const w = pad ? Math.sin(time * 9 + (s > 0 ? 0 : Math.PI * 0.55)) * 0.13 * pad : 0;
    c.save(); c.scale(s, 1);
    c.translate(0.20, -0.12); c.rotate(-lift * 0.42 + w); c.translate(-0.20, 0.12);
    cel(c, armTrace, vgrad(c, -0.20, -0.02, [[0, tint(arm, 0.24)], [0.6, arm], [1, shade(arm, 0.12)]]), { hi: 'rgba(255,255,255,.72)', hx: -0.004, hy: 0.013, lw: lw });
    // 手持道具画在拳头下面：棍/柄被拳头盖住，只露上半截
    if (!duck) {
      if (R.hand === 'wristband') wristband(c, R, lw);
      else if (R.hand && R.hand !== 'shield' && s === 1) handProp(c, R, lw, R.hand);
    }
    if (duck) {
      wingHand(c, R, lw, sp);
    } else if (R.glove) {
      cel(c, gloveTrace, vgrad(c, -0.18, 0, [[0, tint(R.paw, 0.16)], [0.45, R.paw], [1, shade(R.paw, 0.30)]]), { hi: 'rgba(255,255,255,.85)', hx: -0.009, hy: 0.012, lo: 'rgba(70,0,20,.22)', lx: -0.006, ly: 0.018, lw: lw });
      c.beginPath(); c.moveTo(0.300, -0.052); c.bezierCurveTo(0.330, -0.078, 0.372, -0.076, 0.388, -0.050); c.lineWidth = lw * 0.8; c.strokeStyle = rgba(INK, 0.75); c.stroke();
      // 奶白色腕口 —— 拳击手套的标志
      cel(c, k => { k.moveTo(0.268, -0.158); k.lineTo(0.334, -0.172); k.lineTo(0.346, -0.076); k.lineTo(0.278, -0.062); k.closePath(); },
        vgrad(c, -0.175, -0.06, [[0, '#FFFDF5'], [1, '#E7DAC0']]), { lo: rgba('#93886F', 0.35), lx: 0.003, ly: 0.006, lw: lw * 0.9 });
    } else {
      cel(c, fistTrace, vgrad(c, -0.156, 0, [[0, tint(R.paw, 0.30)], [0.5, R.paw], [1, shade(R.paw, 0.14)]]), { hi: 'rgba(255,255,255,.78)', hx: -0.007, hy: 0.012, lo: rgba(shade(R.paw, 0.55), 0.26), lx: -0.004, ly: 0.014, lw: lw });
      // 指节
      c.lineWidth = lw * 0.72; c.strokeStyle = rgba(mix(R.paw, INK, 0.72), 0.9); c.lineCap = 'round';
      for (const x of [0.334, 0.376]) { c.beginPath(); c.moveTo(x, -0.004); c.quadraticCurveTo(x + 0.007, -0.022, x + 0.002, -0.042); c.stroke(); }
      // 拇指
      cel(c, k => el(k, 0.306, -0.104, 0.036, 0.026, -0.62), vgrad(c, -0.13, -0.07, [[0, tint(R.paw, 0.34)], [1, R.paw]]), { hi: 'rgba(255,255,255,.6)', hx: 0.003, hy: 0.008, lw: lw * 0.8 });
      // 美甲（女生角色）
      if (R.nails) drawNails(c, R, lw);
    }
    // 盾牌盖在拳头前面
    if (!duck && R.hand === 'shield' && s === 1) handProp(c, R, lw, 'shield');
    c.restore();
  }
}

/* ---------- 鸭鸭的翅膀手：同款龟壳的两只手，开合随宽度 ---------- */
function wingHandTrace(c, sp) {
  const Sx = 0.288, Sy = -0.118, h0 = 0.058;
  const ang = -0.70 + sp * 0.90, L = 0.112 + sp * 0.058;
  const dx = Math.cos(ang), dy = -Math.sin(ang), px = Math.sin(ang), py = Math.cos(ang);
  const ax = (k, q) => Sx + dx * L * k + px * q, ay = (k, q) => Sy + dy * L * k + py * q;
  const ht = 0.032 + sp * 0.008;
  c.moveTo(ax(0, -h0), ay(0, -h0));
  c.bezierCurveTo(ax(0.30, -(h0 + 0.030)), ay(0.30, -(h0 + 0.030)),
                  ax(0.70, -(ht + 0.020)), ay(0.70, -(ht + 0.020)),
                  ax(1, -ht), ay(1, -ht));
  c.quadraticCurveTo(ax(1.14, 0), ay(1.14, 0), ax(1, ht), ay(1, ht));
  c.bezierCurveTo(ax(0.70, ht + 0.026), ay(0.70, ht + 0.026),
                  ax(0.32, h0 + 0.036), ay(0.32, h0 + 0.036),
                  ax(0, h0), ay(0, h0));
  c.quadraticCurveTo(ax(-0.10, 0), ay(-0.10, 0), ax(0, -h0), ay(0, -h0));
  c.closePath();
}
function wingHand(c, R, lw, sp) {
  cel(c, k => wingHandTrace(k, sp), vgrad(c, -0.24, 0.04, [[0, tint(R.shell[0], 0.16)], [0.45, R.shell[0]], [1, R.shell[1]]]), {
    inner: k => {
      const ang = -0.70 + sp * 0.90, L = 0.112 + sp * 0.058;
      const dx = Math.cos(ang), dy = -Math.sin(ang), px = Math.sin(ang), py = Math.cos(ang);
      const ax = (kk, q) => 0.288 + dx * L * kk + px * q, ay = (kk, q) => -0.118 + dy * L * kk + py * q;
      const ht = 0.032 + sp * 0.008;
      k.strokeStyle = rgba(mix(R.shell[2], INK, 0.35), 0.40); k.lineWidth = lw * 0.7; k.lineCap = 'round';
      for (const q of [-ht * 0.45, ht * 0.45]) {
        k.beginPath(); k.moveTo(ax(0.24, q), ay(0.24, q)); k.lineTo(ax(0.82, q), ay(0.82, q)); k.stroke();
      }
      k.fillStyle = 'rgba(255,255,255,.34)'; k.beginPath();
      el(k, ax(0.44, -ht * 0.52), ay(0.44, -ht * 0.52), L * 0.24, ht * 0.30, -ang);
      k.fill();
    },
    lo: rgba(shade(R.shell[2], 0.30), 0.30), lx: 0.003, ly: 0.012, lw: lw });
}
/* ---------- 手部小道具：按角色个性 ---------- */
function wristband(c, R, lw) {
  const C = [0.242, -0.104], ang = -0.31, a = 0.027, b = 0.080;
  const alx = Math.cos(ang), aly = Math.sin(ang), acx = -Math.sin(ang), acy = Math.cos(ang);
  const P = (sa, sb) => [C[0] + sa * a * alx + sb * b * acx, C[1] + sa * a * aly + sb * b * acy];
  const p1 = P(1, 1), p2 = P(1, -1), p3 = P(-1, -1), p4 = P(-1, 1), m1 = P(0, -1), m2 = P(0, 1);
  cel(c, k => { k.moveTo(p1[0], p1[1]); k.lineTo(p2[0], p2[1]); k.lineTo(p3[0], p3[1]); k.lineTo(p4[0], p4[1]); k.closePath(); },
    vgrad(c, -0.19, -0.02, [[0, '#FFFFFF'], [0.55, '#FFF9EC'], [1, '#E9E0CB']]), {
      inner: k => {
        k.strokeStyle = rgba(R.paw, 0.92); k.lineWidth = lw * 1.7; k.lineCap = 'butt';
        k.beginPath(); k.moveTo(m1[0], m1[1]); k.lineTo(m2[0], m2[1]); k.stroke();
        k.strokeStyle = 'rgba(255,255,255,.75)'; k.lineWidth = lw * 0.55;
        k.beginPath(); k.moveTo(p4[0] + 0.007, p4[1] - 0.016); k.lineTo(p1[0] + 0.007, p1[1] - 0.016); k.stroke();
      },
      lo: rgba('#8E8676', 0.3), lx: 0.003, ly: 0.006, lw: lw * 0.9 });
}
function drawNails(c, R, lw) {
  const col = R.nails;
  for (const q of [[0.320, -0.006], [0.356, -0.006], [0.400, -0.020]]) {
    const x = q[0], y = q[1];
    cel(c, k => {
      k.moveTo(x - 0.012, y - 0.013); k.lineTo(x + 0.012, y - 0.013);
      k.quadraticCurveTo(x + 0.014, y + 0.003, x, y + 0.006);
      k.quadraticCurveTo(x - 0.014, y + 0.003, x - 0.012, y - 0.013); k.closePath();
    }, vgrad(c, y - 0.013, y + 0.006, [[0, tint(col, 0.38)], [1, col]]), {
      inner: k => { k.fillStyle = 'rgba(255,255,255,.9)'; k.beginPath(); el(k, x - 0.004, y - 0.008, 0.005, 0.004, -0.4); k.fill(); },
      lo: rgba(shade(col, 0.5), 0.45), lx: 0.001, ly: 0.004 });
  }
}
function handProp(c, R, lw, p) {
  // 棍/柄（下半截被拳头盖住）
  const stick = (x0, y0, x1, y1, hw, col) => {
    const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1;
    const nx = -dy / L * hw, ny = dx / L * hw;
    cel(c, k => { k.moveTo(x0 + nx, y0 + ny); k.lineTo(x1 + nx, y1 + ny); k.lineTo(x1 - nx, y1 - ny); k.lineTo(x0 - nx, y0 - ny); k.closePath(); },
      vgrad(c, y0, y1, [[0, tint(col, 0.2)], [1, col]]), { lo: rgba(shade(col, 0.5), 0.3), lx: 0.002, ly: 0.004, lw: lw * 0.85 });
  };
  const starAt = (cx, cy, R1, R2, rot, fill, edge) => {
    cel(c, k => {
      for (let i2 = 0; i2 < 10; i2++) {
        const a = rot + i2 * Math.PI / 5, r = i2 % 2 ? R2 : R1;
        const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
        i2 ? k.lineTo(x, y) : k.moveTo(x, y);
      }
      k.closePath();
    }, vgrad(c, cy - R1, cy + R1, [[0, tint(fill, 0.28)], [1, fill]]), { lo: rgba(edge, 0.5), lx: 0.002, ly: 0.005, lw: lw * 0.9 });
  };
  if (p === 'lollipop') {
    stick(0.352, -0.110, 0.412, -0.296, 0.010, '#FFF7E8');
    cel(c, k => el(k, 0.428, -0.342, 0.053, 0.053), vgrad(c, -0.395, -0.289, [[0, '#FFC2DD'], [0.45, '#FF74AC'], [1, '#E83E8C']]), {
      inner: k => {
        k.strokeStyle = 'rgba(255,255,255,.8)'; k.lineWidth = lw * 0.85; k.lineCap = 'round';
        k.beginPath(); k.arc(0.428, -0.342, 0.034, -0.6, 2.4); k.stroke();
        k.beginPath(); k.arc(0.428, -0.342, 0.015, 2.7, 5.6); k.stroke();
        k.fillStyle = 'rgba(255,255,255,.8)'; k.beginPath(); el(k, 0.410, -0.362, 0.015, 0.010, -0.5); k.fill();
      }, lo: rgba('#A81E63', 0.35), lx: 0.003, ly: 0.007, lw: lw });
  } else if (p === 'flower') {
    stick(0.352, -0.110, 0.408, -0.288, 0.009, '#4FA847');
    cel(c, k => { k.moveTo(0.370, -0.190); k.quadraticCurveTo(0.406, -0.202, 0.422, -0.172); k.quadraticCurveTo(0.392, -0.160, 0.370, -0.190); k.closePath(); },
      vgrad(c, -0.21, -0.16, [[0, '#93E584'], [1, '#3E9B3C']]), { lw: lw * 0.8 });
    const cx = 0.422, cy = -0.332;
    for (let i2 = 0; i2 < 5; i2++) {
      const a = -Math.PI / 2 + i2 * Math.PI * 2 / 5;
      cel(c, k => el(k, cx + Math.cos(a) * 0.035, cy + Math.sin(a) * 0.035, 0.025, 0.023, a),
        vgrad(c, cy - 0.06, cy + 0.06, [[0, '#FFF9FC'], [1, '#FFD3E4']]), { lo: rgba('#E58AB0', 0.4), lx: 0.002, ly: 0.004, lw: lw * 0.7 });
    }
    cel(c, k => el(k, cx, cy, 0.026, 0.026), vgrad(c, cy - 0.026, cy + 0.026, [[0, '#FFED9E'], [1, '#F2A323']]), { lo: rgba('#A96E10', 0.4), lx: 0.002, ly: 0.005, lw: lw * 0.8 });
  } else if (p === 'wand') {
    stick(0.352, -0.110, 0.414, -0.302, 0.010, '#FFF3DE');
    starAt(0.430, -0.348, 0.050, 0.024, -Math.PI / 2, '#FFD23F', '#DE8F0A');
    cel(c, k => { k.beginPath(); el(k, 0.414, -0.366, 0.012, 0.008, -0.5); k.fillStyle = 'rgba(255,255,255,.9)'; k.fill(); }, 'rgba(0,0,0,0)', {});
  } else if (p === 'scepter') {
    stick(0.350, -0.110, 0.414, -0.330, 0.011, '#F7D98B');
    cel(c, k => el(k, 0.428, -0.376, 0.047, 0.047), vgrad(c, -0.423, -0.329, [[0, '#FFF3C4'], [0.5, '#F2C14E'], [1, '#C98A1E']]), { lo: rgba('#8A5D10', 0.4), lx: 0.003, ly: 0.006, lw: lw });
    cel(c, k => el(k, 0.428, -0.376, 0.020, 0.020), vgrad(c, -0.396, -0.356, [[0, '#FF9FB6'], [1, '#E23B57']]), { lo: rgba('#8E1630', 0.4), lx: 0.002, ly: 0.004, lw: lw * 0.8 });
    cel(c, k => { k.beginPath(); el(k, 0.417, -0.390, 0.010, 0.007, -0.5); k.fillStyle = 'rgba(255,255,255,.85)'; k.fill(); }, 'rgba(0,0,0,0)', {});
  } else if (p === 'dagger') {
    stick(0.344, -0.096, 0.368, -0.164, 0.014, '#4A3A2C');
    cel(c, k => { k.moveTo(0.308, -0.176); k.lineTo(0.416, -0.194); k.lineTo(0.420, -0.170); k.lineTo(0.312, -0.152); k.closePath(); },
      vgrad(c, -0.195, -0.15, [[0, '#FFEFB8'], [1, '#C28F2A']]), { lo: rgba('#75530F', 0.4), lx: 0.002, ly: 0.004, lw: lw * 0.85 });
    cel(c, k => { k.moveTo(0.344, -0.180); k.lineTo(0.402, -0.198); k.lineTo(0.466, -0.402); k.quadraticCurveTo(0.424, -0.344, 0.352, -0.268); k.closePath(); },
      vgrad(c, -0.40, -0.18, [[0, '#FFFFFF'], [0.45, '#DCE9F5'], [1, '#9DB2C9']]), {
        inner: k => { k.strokeStyle = 'rgba(255,255,255,.75)'; k.lineWidth = lw * 0.7; k.beginPath(); k.moveTo(0.372, -0.212); k.quadraticCurveTo(0.410, -0.300, 0.452, -0.384); k.stroke(); },
        lo: rgba('#5E7286', 0.45), lx: 0.002, ly: 0.005, lw: lw * 0.9 });
  } else if (p === 'kunai') {
    c.beginPath(); c.arc(0.356, 0.014, 0.020, 0, TAU);
    c.lineWidth = lw * 3.6; c.strokeStyle = INK; c.stroke();
    c.lineWidth = lw * 2.2; c.strokeStyle = '#8FA4B8'; c.stroke();
    stick(0.352, -0.096, 0.364, -0.156, 0.013, '#3E4A58');
    cel(c, k => {
      k.moveTo(0.364, -0.150);
      k.quadraticCurveTo(0.420, -0.240, 0.462, -0.392);
      k.quadraticCurveTo(0.416, -0.300, 0.336, -0.212);
      k.quadraticCurveTo(0.350, -0.176, 0.364, -0.150); k.closePath();
    }, vgrad(c, -0.39, -0.15, [[0, '#FFFFFF'], [0.4, '#D5E2EE'], [1, '#8DA3B8']]), {
      inner: k => { k.strokeStyle = 'rgba(90,110,130,.55)'; k.lineWidth = lw * 0.65; k.beginPath(); k.moveTo(0.352, -0.166); k.quadraticCurveTo(0.404, -0.262, 0.452, -0.382); k.stroke(); },
      lo: rgba('#4E6172', 0.45), lx: 0.002, ly: 0.005, lw: lw * 0.9 });
  } else if (p === 'knife') {
    stick(0.346, -0.100, 0.370, -0.166, 0.014, '#5B4530');
    cel(c, k => { k.moveTo(0.374, -0.156); k.lineTo(0.408, -0.170); k.lineTo(0.462, -0.368); k.quadraticCurveTo(0.436, -0.398, 0.414, -0.372); k.closePath(); },
      vgrad(c, -0.40, -0.16, [[0, '#FFFFFF'], [0.5, '#E2ECF6'], [1, '#A9BDD0']]), {
        inner: k => { k.strokeStyle = 'rgba(120,140,160,.5)'; k.lineWidth = lw * 0.65; k.beginPath(); k.moveTo(0.396, -0.176); k.lineTo(0.444, -0.366); k.stroke(); },
        lo: rgba('#5D7186', 0.4), lx: 0.002, ly: 0.005, lw: lw * 0.9 });
  } else if (p === 'shield') {
    cel(c, k => el(k, 0.374, -0.086, 0.104, 0.112), vgrad(c, -0.198, 0.026, [[0, '#E9F2FB'], [0.45, '#B9CFE4'], [1, '#7E99B4']]), {
      inner: k => {
        k.fillStyle = 'rgba(255,255,255,.78)';
        for (const q of [[-0.062, -0.048], [0.062, -0.048], [-0.062, 0.048], [0.062, 0.048]]) { k.beginPath(); el(k, 0.374 + q[0], -0.086 + q[1], 0.012, 0.012); k.fill(); }
        k.strokeStyle = rgba(INK, 0.5); k.lineWidth = lw * 1.1;
        k.beginPath(); k.moveTo(0.374, -0.140); k.lineTo(0.414, -0.118); k.lineTo(0.406, -0.052); k.quadraticCurveTo(0.374, -0.024, 0.342, -0.052); k.lineTo(0.334, -0.118); k.closePath(); k.stroke();
        k.fillStyle = 'rgba(255,255,255,.4)'; k.beginPath(); el(k, 0.350, -0.146, 0.028, 0.012, -0.5); k.fill();
      }, lo: rgba('#3E5468', 0.45), lx: 0.003, ly: 0.007, lw: lw });
  } else if (p === 'pitchfork') {
    stick(0.352, -0.096, 0.416, -0.336, 0.011, '#4A3A52');
    cel(c, k => { k.moveTo(0.378, -0.330); k.lineTo(0.456, -0.352); k.lineTo(0.459, -0.330); k.lineTo(0.381, -0.308); k.closePath(); },
      vgrad(c, -0.355, -0.305, [[0, '#D8CCE8'], [1, '#7A6690']]), { lw: lw * 0.85 });
    const prong = (x0, y0, x1, y1, x2, y2) => cel(c, k => {
      k.moveTo(x0, y0); k.quadraticCurveTo(x1, y1, x2, y2);
      k.quadraticCurveTo(x1 + 0.017, y1 + 0.010, x0 + 0.021, y0 + 0.005); k.closePath();
    }, vgrad(c, -0.47, -0.30, [[0, '#E6DCF2'], [1, '#8872A0']]), { lo: rgba('#4A3A52', 0.4), lx: 0.002, ly: 0.004, lw: lw * 0.85 });
    prong(0.386, -0.330, 0.372, -0.404, 0.388, -0.450);
    prong(0.418, -0.338, 0.424, -0.412, 0.428, -0.464);
    prong(0.448, -0.348, 0.464, -0.414, 0.468, -0.454);
  }
}
/* ---------- 头 ---------- */
/* 鸭头：头顶三撮羽毛（羽尖=原头顶高度，叠高不变）、鼓腮、下巴收窄让鸭嘴探出 */
function duckHeadTrace(c) {
  c.moveTo(0, -0.396);                                        // 中羽尖
  c.quadraticCurveTo(0.034, -0.374, 0.058, -0.352);           // 中羽右坡→谷
  c.quadraticCurveTo(0.088, -0.376, 0.118, -0.378);           // 右羽尖
  c.quadraticCurveTo(0.140, -0.362, 0.152, -0.334);           // 右羽坡→肩
  c.bezierCurveTo(0.198, -0.304, 0.232, -0.256, 0.232, -0.186);   // 右肩→腮最宽
  c.bezierCurveTo(0.232, -0.134, 0.224, -0.094, 0.208, -0.070);   // 腮下收
  c.bezierCurveTo(0.184, -0.034, 0.120, -0.013, 0, -0.011);       // 收到窄下巴
  c.bezierCurveTo(-0.120, -0.013, -0.184, -0.034, -0.208, -0.070);
  c.bezierCurveTo(-0.224, -0.094, -0.232, -0.134, -0.232, -0.186);
  c.bezierCurveTo(-0.232, -0.256, -0.198, -0.304, -0.152, -0.334);
  c.quadraticCurveTo(-0.140, -0.362, -0.118, -0.378);
  c.quadraticCurveTo(-0.088, -0.376, -0.058, -0.352);
  c.quadraticCurveTo(-0.034, -0.374, 0, -0.396);
  c.closePath();
}
function headTrace(c) {
  c.moveTo(0, -0.396);
  c.bezierCurveTo(0.112, -0.396, 0.196, -0.366, 0.206, -0.266);
  c.bezierCurveTo(0.209, -0.228, 0.230, -0.196, 0.230, -0.146);
  c.bezierCurveTo(0.230, -0.058, 0.128, -0.012, 0, -0.012);
  c.bezierCurveTo(-0.128, -0.012, -0.230, -0.058, -0.230, -0.146);
  c.bezierCurveTo(-0.230, -0.196, -0.209, -0.228, -0.206, -0.266);
  c.bezierCurveTo(-0.196, -0.366, -0.112, -0.396, 0, -0.396);
  c.closePath();
}
/* 带角耳的头：耳尖直接从头顶两角长出来（原版黄龟、拳击龟都是这种轮廓） */
function headEarTrace(c) {
  c.moveTo(0, -0.398);
  c.bezierCurveTo(0.058, -0.398, 0.106, -0.392, 0.140, -0.376);
  c.quadraticCurveTo(0.178, -0.402, 0.206, -0.446);
  c.quadraticCurveTo(0.226, -0.372, 0.212, -0.280);
  c.bezierCurveTo(0.212, -0.232, 0.230, -0.196, 0.230, -0.146);
  c.bezierCurveTo(0.230, -0.058, 0.128, -0.012, 0, -0.012);
  c.bezierCurveTo(-0.128, -0.012, -0.230, -0.058, -0.230, -0.146);
  c.bezierCurveTo(-0.230, -0.196, -0.212, -0.232, -0.212, -0.280);
  c.quadraticCurveTo(-0.226, -0.372, -0.206, -0.446);
  c.quadraticCurveTo(-0.178, -0.402, -0.140, -0.376);
  c.bezierCurveTo(-0.106, -0.392, -0.058, -0.398, 0, -0.398);
  c.closePath();
}
function drawBackAcc(c, R, lw) {
  if (R.glove) for (const s of [-1, 1]) {
    c.save(); c.scale(s, 1);
    cel(c, k => { k.moveTo(0.120, -0.360); k.quadraticCurveTo(0.176, -0.374, 0.232, -0.412); k.quadraticCurveTo(0.256, -0.350, 0.206, -0.284); k.lineTo(0.120, -0.284); k.closePath(); }, vgrad(c, -0.41, -0.29, [[0, tint(R.head, 0.30)], [1, R.head]]), { hi: 'rgba(255,255,255,.85)', hx: -0.004, hy: 0.013, lw: lw });
    c.restore();
  }
  if (R.acc === 'horns') for (const s of [-1, 1]) {
    c.save(); c.scale(s, 1);
    cel(c, k => { k.moveTo(0.084, -0.366); k.bezierCurveTo(0.110, -0.440, 0.180, -0.470, 0.262, -0.520); k.bezierCurveTo(0.268, -0.430, 0.236, -0.350, 0.182, -0.300); k.closePath(); }, vgrad(c, -0.52, -0.30, [[0, '#FFFFFF'], [0.45, '#FFEFC8'], [1, '#C79A5A']]), {
      inner: k => { k.strokeStyle = 'rgba(120,80,50,.45)'; k.lineWidth = lw * 0.6; for (const p of [[0.110, -0.420, 0.190, -0.330], [0.142, -0.448, 0.216, -0.366], [0.180, -0.472, 0.238, -0.410]]) { k.beginPath(); k.moveTo(p[0], p[1]); k.quadraticCurveTo(p[0] + 0.045, p[1] + 0.055, p[2], p[3]); k.stroke(); } },
      lo: 'rgba(110,60,40,.28)', lx: 0.012, ly: 0.004, lw: lw });
    c.restore();
  }
  if (R.acc === 'crown') for (const s of [-1, 1]) {
    // 龙角
    c.save(); c.scale(s, 1);
    cel(c, k => { k.moveTo(0.118, -0.350); k.bezierCurveTo(0.150, -0.420, 0.176, -0.452, 0.200, -0.520); k.lineTo(0.222, -0.468); k.quadraticCurveTo(0.250, -0.486, 0.286, -0.490); k.quadraticCurveTo(0.262, -0.450, 0.232, -0.430); k.bezierCurveTo(0.226, -0.380, 0.206, -0.340, 0.178, -0.306); k.closePath(); }, vgrad(c, -0.52, -0.31, [[0, '#FFFBE8'], [0.5, '#FFD98A'], [1, '#D98A2A']]), { hi: 'rgba(255,255,255,.7)', hx: 0.006, hy: 0.008, lw: lw });
    c.restore();
  }
}
function drawHead(c, t, R, lw, duck) {
  if (!duck && R.eyes === 'boxer') {
    cel(c, headTrace, vgrad(c, -0.39, -0.02, [[0, R.head], [0.5, R.head], [1, R.face]]), { lo: rgba(shade(R.head, 0.6), 0.20), ly: 0.016, lw: lw });
    return;
  }
  const heart = !duck && R.acc === 'peach';
  const headFill = duck
    ? vgrad(c, -0.396, -0.012, [[0, tint(R.head, 0.14)], [0.46, R.head], [1, shade(R.head, 0.14)]])   // 鸭头纯色：让黄鸭嘴跳出来
    : heart ? vgrad(c, -0.30, -0.012, [[0, R.face], [0.62, R.face], [1, mix(R.face, R.head, 0.30)]])
    : vgrad(c, -0.396, -0.012, [[0, tint(R.head, 0.10)], [0.30, R.head], [0.62, mix(R.head, R.face, 0.72)], [0.78, R.face], [1, R.face]]);
  cel(c, duck ? duckHeadTrace : (R.ears ? headEarTrace : headTrace), headFill, {
    inner: k => {
      if (heart) {
        // 额头的深粉色在两眼之间收成一个尖（原版粉龟的花纹）
        k.beginPath(); k.moveTo(-0.25, -0.42); k.lineTo(-0.25, -0.176);
        k.bezierCurveTo(-0.222, -0.250, -0.176, -0.296, -0.108, -0.296); k.bezierCurveTo(-0.056, -0.296, -0.026, -0.262, -0.021, -0.206); k.quadraticCurveTo(-0.012, -0.176, 0, -0.150);
        k.quadraticCurveTo(0.012, -0.176, 0.021, -0.206); k.bezierCurveTo(0.026, -0.262, 0.056, -0.296, 0.108, -0.296); k.bezierCurveTo(0.176, -0.296, 0.222, -0.250, 0.25, -0.176); k.lineTo(0.25, -0.42); k.closePath();
        k.fillStyle = vgrad(k, -0.40, -0.15, [[0, tint(R.head, 0.12)], [0.5, R.head], [1, shade(R.head, 0.06)]]); k.fill();
      }
      if (duck) {
        // 羽毛质地：头顶放射羽纹 + 两颊短羽
        k.strokeStyle = rgba(mix(R.head, INK, 0.5), 0.26); k.lineWidth = lw * 0.6; k.lineCap = 'round';
        const f = (x0, y0, x1, y1, b) => { k.beginPath(); k.moveTo(x0, y0); k.quadraticCurveTo((x0 + x1) / 2 + b, (y0 + y1) / 2, x1, y1); k.stroke(); };
        f(-0.034, -0.352, -0.086, -0.314, -0.006); f(0.034, -0.352, 0.086, -0.314, 0.006);
        f(-0.100, -0.336, -0.152, -0.300, -0.008); f(0.100, -0.336, 0.152, -0.300, 0.008);
        f(-0.168, -0.286, -0.202, -0.246, -0.006); f(0.168, -0.286, 0.202, -0.246, 0.006);
      }
      // 腮红
      const a = t.expr === 'happy' || t.expr === 'star' ? 0.80 : 0.55;
      const bp = R.blushAt || [0.158, -0.116];
      for (const s of [-1, 1]) {
        dot(k, s * bp[0], bp[1], 0.034, 0.0185, rgba(R.blush, a));
        k.strokeStyle = rgba(mix(R.blush, '#C02050', 0.45), 0.55); k.lineWidth = lw * 0.5; k.lineCap = 'round';
        for (const d of [-0.012, 0.002, 0.016]) { k.beginPath(); k.moveTo(s * bp[0] + d + 0.004, bp[1] - 0.010); k.lineTo(s * bp[0] + d - 0.005, bp[1] + 0.009); k.stroke(); }
      }
      // 额头高光
      k.fillStyle = 'rgba(255,255,255,.50)'; k.beginPath(); el(k, -0.098, -0.352, 0.052, 0.0135, -0.38); k.fill();
      k.fillStyle = 'rgba(255,255,255,.42)'; k.beginPath(); el(k, -0.164, -0.312, 0.013, 0.009, -0.8); k.fill();
      // 下巴暗部：头与壳之间的一点点纵深
      const jg = k.createLinearGradient(0, -0.116, 0, -0.012);
      jg.addColorStop(0, 'rgba(38,22,58,0)'); jg.addColorStop(1, 'rgba(38,22,58,.17)');
      k.fillStyle = jg; k.beginPath(); k.rect(-0.24, -0.116, 0.48, 0.104); k.fill();
    },
    lo: rgba(shade(R.head, 0.5), 0.22), ly: 0.015, hi: 'rgba(255,255,255,.54)', hx: 0.008, hy: 0.013, lw: lw
  });
}

/* ---------- 眼睛 ---------- */
const EX = 0.103, EY = -0.200;
const LITE = { beast: '#FFE98A', mask: '#FFFFFF', demon: '#FFD23A' };   // 深色面具上的眼线颜色
function arcEye(c, s, up, lw, col) {      // 眯眼笑 / 打瞌睡
  c.lineWidth = lw * 2.1; c.strokeStyle = col || INK; c.lineCap = 'round'; c.beginPath();
  if (up) { c.moveTo(s * EX - 0.050, EY + 0.020); c.quadraticCurveTo(s * EX, EY - 0.066, s * EX + 0.050, EY + 0.020); }
  else { c.moveTo(s * EX - 0.046, EY); c.quadraticCurveTo(s * EX, EY + 0.044, s * EX + 0.046, EY); }
  c.stroke();
}
/* 圆亮大眼：lidIn/lidOut 控制上眼皮内外两端压到多低（0 = 不压） */
function bigEye(c, s, t, R, lw, o) {
  const rx = o.rx, ry = o.ry * (t.blink > 0 ? 0.10 : 1), look = (t.look || 0) * 0.012;
  c.save(); c.translate(s * EX, EY);
  c.beginPath(); el(c, 0, 0, rx, ry); c.fillStyle = '#FFFFFF'; c.fill();
  if (t.blink > 0) { c.lineWidth = lw * 2; c.strokeStyle = INK; c.beginPath(); c.moveTo(-rx, 0); c.quadraticCurveTo(0, 0.016, rx, 0); c.stroke(); c.restore(); return; }
  c.save(); c.clip();
  c.fillStyle = 'rgba(120,100,170,.20)'; c.fillRect(-rx, -ry, rx * 2, ry * 0.42);
  const k = o.pupil || 1, ix = -s * 0.006 + look, iy = o.dy == null ? 0.004 : o.dy, irx = rx * 0.80 * k, iry = ry * 0.84 * k;
  c.beginPath(); el(c, ix, iy, irx, iry); c.fillStyle = vgrad(c, iy - iry, iy + iry, [[0, R.eye[0]], [0.45, R.eye[0]], [1, R.eye[1]]]); c.fill();
  dot(c, ix, iy + iry * 0.62, irx * 0.52, iry * 0.24, rgba(tint(R.eye[1], 0.45), 0.60));
  dot(c, ix, iy, irx * 0.50, iry * 0.52, rgba(shade(R.eye[0], 0.45), 0.92));
  dot(c, ix - irx * 0.27, iy - iry * 0.37, irx * 0.47, iry * 0.38, '#FFFFFF', -0.35);
  dot(c, ix + irx * 0.40, iy + iry * 0.40, irx * 0.18, iry * 0.15, 'rgba(255,255,255,.95)');
  // 上眼皮（肤色）
  if (o.lidIn || o.lidOut) {
    const yi = -ry + (o.lidIn || 0) * ry * 2, yo = -ry + (o.lidOut || 0) * ry * 2;
    c.beginPath(); c.moveTo(-s * rx * 1.2, yi); c.quadraticCurveTo(0, (yi + yo) / 2 - ry * 0.10, s * rx * 1.2, yo); c.lineTo(s * rx * 1.2, -ry * 1.4); c.lineTo(-s * rx * 1.2, -ry * 1.4); c.closePath();
    c.fillStyle = o.lidCol || mix(R.head, R.face, 0.25); c.fill();
  }
  c.restore();
  // 眼线：下半圈细，上眼线中间粗、两头收尖
  c.beginPath(); el(c, 0, 0, rx, ry); c.lineWidth = lw * (o.ring ? 1.0 : 0.6); c.strokeStyle = o.ring ? mix(R.eye[1], '#6E5A80', 0.62) : rgba(INK, 0.60); c.stroke();
  c.fillStyle = INK; c.strokeStyle = INK; c.lineWidth = lw * 0.55;
  const th = lw * (o.thick || 1.5);
  if (o.lidIn || o.lidOut) {
    const yi = -ry + (o.lidIn || 0) * ry * 2, yo = -ry + (o.lidOut || 0) * ry * 2;
    const xAt = y => rx * Math.max(0.5, Math.sqrt(Math.max(0, 1 - Math.pow(clamp(y / ry, -1, 1), 2))));
    const xi = -s * xAt(yi) * 1.02, xo = s * xAt(yo) * 1.12, my = (yi + yo) / 2 - ry * 0.16;
    c.beginPath(); c.moveTo(xi, yi); c.quadraticCurveTo(0, my - th * 0.7, xo, yo - th * 0.35); c.quadraticCurveTo(xo - s * 0.004, yo + th * 0.45, xo - s * 0.010, yo + th * 0.55); c.quadraticCurveTo(0, my + th * 0.75, xi, yi + th * 0.12); c.closePath(); c.fill(); c.stroke();
  } else if (!o.ring) {
    c.save(); c.rotate(s * (o.tilt || 0)); c.beginPath(); c.ellipse(0, 0, rx * 1.02, ry * 1.01 + th * 0.55, 0, Math.PI, TAU); c.ellipse(0, 0, rx, ry - th * 0.55, 0, TAU, Math.PI, true); c.closePath(); c.fill(); c.stroke(); c.restore();
  }
  if (o.lash) {
    c.lineWidth = lw * 1.0;
    for (const p of [[0.66, -0.80, 1.02, -1.30], [0.88, -0.58, 1.34, -0.96], [1.0, -0.30, 1.50, -0.52]]) { c.beginPath(); c.moveTo(s * rx * p[0], ry * p[1]); c.quadraticCurveTo(s * rx * (p[0] + p[2]) / 2 + s * 0.004, ry * (p[1] + p[3]) / 2 + 0.004, s * rx * p[2], ry * p[3]); c.stroke(); }
  }
  c.restore();
}
/* 怒目：sl = 1 最凶，变小会逐渐变成八字眼 */
function angryEye(c, s, t, R, lw, o) {
  const sl = o.sl == null ? 1 : o.sl, look = (t.look || 0) * 0.012, yi = -0.206 + 0.030 * sl, yo = -0.212 - 0.030 * sl;
  c.save(); c.scale(s, 1);
  const tr = k => { k.moveTo(0.026, yi); k.quadraticCurveTo(0.100, (yi + yo) / 2 + 0.006, 0.172, yo); k.bezierCurveTo(0.188, -0.196, 0.174, -0.146, 0.122, -0.134); k.bezierCurveTo(0.080, -0.126, 0.040, -0.138, 0.026, yi); k.closePath(); };
  if (t.blink > 0) { c.lineWidth = lw * 2.2; c.strokeStyle = LITE[R.eyes] || INK; c.beginPath(); c.moveTo(0.034, -0.160); c.quadraticCurveTo(0.10, -0.150, 0.166, -0.186); c.stroke(); c.restore(); return; }
  if (o.glow) { c.beginPath(); tr(c); c.lineWidth = lw * 4.6; c.strokeStyle = rgba(o.glow, 0.42); c.stroke(); }
  c.beginPath(); tr(c); c.fillStyle = o.fill || '#FFFFFF'; c.fill();
  c.save(); c.clip();
  const px = (o.px || 0.088) + s * look, py = (o.py || -0.168), r = o.r || 0.026;
  if (o.slit) { dot(c, px, py, r * 0.40, r * 1.35, INK); }
  else if (o.tiny) { dot(c, px, py, r, r, R.eye[1]); dot(c, px, py, r * 0.62, r * 0.62, R.eye[0]); }
  else {
    dot(c, px, py, r, r * 1.18, R.eye[1]); dot(c, px, py, r * 0.62, r * 0.74, R.eye[0]);
    dot(c, px - s * r * 0.34, py - r * 0.42, r * 0.34, r * 0.32, '#FFFFFF');
  }
  c.fillStyle = 'rgba(60,30,80,.16)'; c.beginPath(); c.moveTo(0.02, yi - 0.02); c.lineTo(0.19, yo - 0.02); c.lineTo(0.19, yo + 0.014); c.lineTo(0.02, yi + 0.012); c.fill();
  c.restore();
  c.beginPath(); tr(c); c.lineWidth = lw * 0.8; c.strokeStyle = o.line || INK; c.stroke();
  // 压眼的粗眉线
  c.beginPath(); c.moveTo(0.018, yi + 0.004); c.quadraticCurveTo(0.100, (yi + yo) / 2 + 0.003, 0.180, yo - 0.004); c.quadraticCurveTo(0.100, (yi + yo) / 2 - 0.022, 0.018, yi + 0.004); c.closePath(); c.fillStyle = o.line || INK; c.fill(); c.lineWidth = lw; c.stroke();
  c.restore();
}
function brow(c, s, k, lw, col, thick) {  // k>0 怒，k<0 愁
  const y = EY - 0.092, a = Math.abs(k);
  c.lineWidth = lw * (thick || 2.4); c.strokeStyle = col || INK; c.lineCap = 'round';
  c.beginPath(); c.moveTo(s * (EX - 0.044), y + k * 0.022); c.quadraticCurveTo(s * EX, y - 0.010 * (1 - a * 0.5), s * (EX + 0.050), y - k * 0.018); c.stroke();
}
function shadesLens(c, R, lw, time) {
  for (const s of [-1, 1]) {
    c.save(); c.scale(s, 1);
    c.lineWidth = lw * 2.4; c.strokeStyle = INK; c.beginPath(); c.moveTo(0.170, -0.232); c.lineTo(0.216, -0.246); c.stroke();
    c.restore();
  }
  c.lineWidth = lw * 3; c.strokeStyle = INK; c.beginPath(); c.moveTo(-0.03, -0.226); c.quadraticCurveTo(0, -0.238, 0.03, -0.226); c.stroke();
  for (const s of [-1, 1]) {
    const tr = k => { k.moveTo(s * 0.018, -0.234); k.quadraticCurveTo(s * 0.100, -0.254, s * 0.186, -0.246); k.bezierCurveTo(s * 0.194, -0.190, s * 0.170, -0.138, s * 0.110, -0.136); k.bezierCurveTo(s * 0.056, -0.134, s * 0.022, -0.170, s * 0.018, -0.234); k.closePath(); };
    cel(c, tr, vgrad(c, -0.25, -0.135, [[0, '#0C1020'], [0.6, '#1E2C4C'], [1, '#4C6C9C']]), {
      inner: k => { k.fillStyle = 'rgba(255,255,255,.55)'; const x = s * 0.10 - 0.030; k.beginPath(); k.moveTo(x, -0.26); k.lineTo(x + 0.030, -0.26); k.lineTo(x - 0.010, -0.13); k.lineTo(x - 0.040, -0.13); k.closePath(); k.fill(); k.fillStyle = 'rgba(255,255,255,.35)'; k.beginPath(); k.moveTo(x + 0.044, -0.26); k.lineTo(x + 0.054, -0.26); k.lineTo(x + 0.014, -0.13); k.lineTo(x + 0.004, -0.13); k.closePath(); k.fill(); },
      hi: 'rgba(255,255,255,.35)', hy: 0.007, lw: lw * 1.2 });
  }
}
const FIERCE = { mask: 1, beast: 1, angry: 1, demon: 1, boxer: 1 };
function drawEyes(c, t, R, lw, time) {
  const e = t.expr || 'idle', kind = R.eyes, risk = t.risk || 0;
  // 眼睛底下的花纹
  if (kind === 'mask') {
    cel(c, k => {
      k.moveTo(0, -0.216); k.bezierCurveTo(0.050, -0.268, 0.130, -0.290, 0.244, -0.318); k.bezierCurveTo(0.262, -0.250, 0.252, -0.190, 0.214, -0.158); k.bezierCurveTo(0.150, -0.112, 0.060, -0.112, 0, -0.158);
      k.bezierCurveTo(-0.060, -0.112, -0.150, -0.112, -0.214, -0.158); k.bezierCurveTo(-0.252, -0.190, -0.262, -0.250, -0.244, -0.318); k.bezierCurveTo(-0.130, -0.290, -0.050, -0.268, 0, -0.216); k.closePath();
    }, vgrad(c, -0.31, -0.12, [[0, '#E23CD0'], [0.5, '#A4169E'], [1, '#5A0E80']]), { hi: 'rgba(255,255,255,.55)', hy: 0.011, lo: 'rgba(40,0,60,.35)', ly: 0.012, lw: lw });
  }
  if (kind === 'beast') for (const s of [-1, 1]) {
    c.save(); c.scale(s, 1);
    cel(c, k => { k.moveTo(0.008, -0.212); k.bezierCurveTo(0.060, -0.252, 0.130, -0.290, 0.214, -0.312); k.bezierCurveTo(0.226, -0.250, 0.222, -0.196, 0.206, -0.166); k.bezierCurveTo(0.140, -0.150, 0.070, -0.150, 0.030, -0.166); k.closePath(); }, vgrad(c, -0.31, -0.16, [[0, '#2A6FB8'], [1, '#0E2B54']]), { hi: 'rgba(160,220,255,.6)', hy: 0.010, lw: lw * 0.8 });
    c.restore();
  }
  if (kind === 'shades' && e !== 'star' && e !== 'dizzy' && e !== 'shock') { shadesLens(c, R, lw, time); if (e === 'worried' || e === 'sad' || risk > 0.55) for (const s of [-1, 1]) brow(c, s, -0.9, lw, INK, 2.2); return; }
  for (const s of [-1, 1]) {
    if (kind === 'patch' && s < 0) continue;
    if (e === 'happy') { arcEye(c, s, true, lw, LITE[kind]); continue; }
    if (e === 'sleepy') { arcEye(c, s, false, lw, LITE[kind]); continue; }
    if (e === 'star') { starPath(c, s * EX, EY, 0.066, Math.sin(time * 5) * 0.25); c.fillStyle = '#FFE066'; c.fill(); c.lineWidth = lw; c.strokeStyle = INK; c.stroke(); continue; }
    if (e === 'dizzy') {
      c.beginPath(); el(c, s * EX, EY, 0.058, 0.060); c.fillStyle = '#FFF'; c.fill(); c.lineWidth = lw; c.strokeStyle = INK; c.stroke();
      c.beginPath(); for (let i = 0; i <= 34; i++) { const a = i / 34 * Math.PI * 4 + time * 8 * s, r = 0.003 + i / 34 * 0.046, x = s * EX + Math.cos(a) * r, y = EY + Math.sin(a) * r; i ? c.lineTo(x, y) : c.moveTo(x, y); }
      c.lineWidth = lw * 0.9; c.stroke(); continue;
    }
    if (e === 'shock') { bigEye(c, s, t, R, lw, { rx: 0.060, ry: 0.068, pupil: 0.46, dy: 0, ring: 1 }); continue; }
    if (e === 'worried' || e === 'sad') { bigEye(c, s, t, R, lw, { rx: 0.055, ry: 0.060, pupil: 0.80, lidIn: 0.02, lidOut: 0.26, dy: 0.008 }); continue; }
    const sl = 1 - 1.55 * risk;
    if (kind === 'boxer') { angryEye(c, s, t, R, lw, { r: 0.0150, tiny: 1, px: 0.064, py: -0.1745, sl: sl }); continue; }
    if (kind === 'mask') { angryEye(c, s, t, R, lw, { r: 0.022, px: 0.086, py: -0.172, sl: sl * 0.9 }); continue; }
    if (kind === 'beast') { angryEye(c, s, t, R, lw, { r: 0.021, px: 0.074, py: -0.166, sl: sl, fill: '#FFE98A' }); continue; }
    if (kind === 'demon') { angryEye(c, s, t, R, lw, { r: 0.026, px: 0.090, py: -0.172, slit: 1, sl: sl, glow: '#2A0F52', fill: vgrad(c, -0.24, -0.13, [[0, '#FF8A1E'], [0.6, '#FFE24A'], [1, '#FFF7B8']]) }); continue; }
    if (kind === 'angry') { angryEye(c, s, t, R, lw, { r: 0.028, px: 0.086, py: -0.168, sl: sl }); continue; }
    const strain = e === 'strain';
    if (kind === 'lash') bigEye(c, s, t, R, lw, { rx: 0.063, ry: 0.066, lidIn: strain ? 0.34 : 0, lidOut: strain ? 0.10 : 0, tilt: 0.42, lash: 1 });
    else if (kind === 'royal') bigEye(c, s, t, R, lw, { rx: 0.060, ry: 0.063, lidIn: strain ? 0.34 : 0, lidOut: strain ? 0.10 : 0, tilt: 0.16 });
    else if (kind === 'round') bigEye(c, s, t, R, lw, { rx: 0.064, ry: 0.066, ring: 1, lidIn: strain ? 0.10 : 0, lidOut: strain ? 0.30 : 0 });
    else if (kind === 'patch') bigEye(c, s, t, R, lw, { rx: 0.060, ry: 0.065, lidIn: strain ? 0.30 : 0, lidOut: strain ? 0.12 : 0, tilt: 0.20 });
    else bigEye(c, s, t, R, lw, { rx: 0.060, ry: 0.067, lidIn: strain ? 0.26 : 0, lidOut: strain ? 0.44 : 0 });
    if (strain || risk > 0.45) brow(c, s, -Math.max(strain ? 0.8 : 0, risk), lw, mix(R.head, INK, 0.75), 1.9);
    else if (kind === 'royal') brow(c, s, 0.55, lw, '#A8641A', 2.3);
  }
  if (FIERCE[kind] && (e === 'worried' || e === 'sad') && kind !== 'boxer' && kind !== 'mask') for (const s of [-1, 1]) brow(c, s, -0.9, lw, INK, 2.4);
  // 眼泪
  if (e === 'sad') {
    const ty = EY + 0.078 + ((time * 0.8) % 1) * 0.050;
    for (const s of [1]) { c.beginPath(); c.moveTo(s * 0.128, ty - 0.034); c.quadraticCurveTo(s * 0.156, ty + 0.002, s * 0.128, ty + 0.018); c.quadraticCurveTo(s * 0.100, ty + 0.002, s * 0.128, ty - 0.034); c.closePath(); c.fillStyle = '#8FDCFF'; c.fill(); c.lineWidth = lw * 0.7; c.strokeStyle = rgba(INK, 0.6); c.stroke(); }
  }
}

/* ---------- 嘴 ---------- */
const MOUTH_D = '#8A1B34', TONGUE = '#FF8BA2';
function mouthFill(c, tr, lw, inner) { cel(c, tr, MOUTH_D, { inner: inner, lw: lw * 1.15 }); }
const MOUTHS = {
  smile(c, lw) { c.lineWidth = lw * 1.5; c.strokeStyle = INK; c.beginPath(); c.moveTo(-0.046, -0.098); c.bezierCurveTo(-0.032, -0.066, 0.032, -0.066, 0.046, -0.098); c.stroke(); c.lineWidth = lw * 1.1; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 0.039, -0.103); c.quadraticCurveTo(s * 0.049, -0.100, s * 0.054, -0.092); c.stroke(); } },
  open(c, lw) { mouthFill(c, k => { k.moveTo(-0.066, -0.108); k.quadraticCurveTo(0, -0.094, 0.066, -0.108); k.bezierCurveTo(0.064, -0.054, 0.034, -0.029, 0, -0.029); k.bezierCurveTo(-0.034, -0.029, -0.064, -0.054, -0.066, -0.108); k.closePath(); }, lw, k => dot(k, 0, -0.034, 0.040, 0.024, TONGUE)); },
  o(c, lw) { mouthFill(c, k => el(k, 0, -0.082, 0.021, 0.024), lw * 0.9, k => dot(k, 0, -0.070, 0.016, 0.011, '#D8708C')); },
  strain(c, lw) { mouthFill(c, k => { k.moveTo(-0.098, -0.048); k.bezierCurveTo(-0.094, -0.100, -0.060, -0.117, 0, -0.117); k.bezierCurveTo(0.060, -0.117, 0.094, -0.100, 0.098, -0.048); k.bezierCurveTo(0.084, -0.028, 0.050, -0.047, 0, -0.047); k.bezierCurveTo(-0.050, -0.047, -0.084, -0.028, -0.098, -0.048); k.closePath(); }, lw, k => { dot(k, 0, -0.040, 0.070, 0.026, TONGUE); k.fillStyle = '#FFFFFF'; k.fillRect(-0.052, -0.125, 0.104, 0.020); }); },
  gasp(c, lw) { mouthFill(c, k => el(k, 0, -0.074, 0.034, 0.042), lw, k => dot(k, 0, -0.044, 0.026, 0.020, TONGUE)); },
  smirk(c, lw) { c.lineWidth = lw * 1.6; c.strokeStyle = INK; c.beginPath(); c.moveTo(-0.044, -0.078); c.bezierCurveTo(-0.008, -0.056, 0.044, -0.062, 0.066, -0.104); c.stroke(); c.lineWidth = lw * 1.1; c.beginPath(); c.moveTo(0.056, -0.110); c.quadraticCurveTo(0.070, -0.108, 0.077, -0.097); c.stroke(); },
  fang(c, lw) { mouthFill(c, k => { k.moveTo(-0.070, -0.102); k.quadraticCurveTo(-0.026, -0.084, 0, -0.102); k.quadraticCurveTo(0.026, -0.084, 0.070, -0.102); k.bezierCurveTo(0.050, -0.050, 0.024, -0.035, 0, -0.035); k.bezierCurveTo(-0.024, -0.035, -0.050, -0.050, -0.070, -0.102); k.closePath(); }, lw, k => { dot(k, 0, -0.037, 0.034, 0.020, TONGUE); k.fillStyle = '#FFF'; k.beginPath(); k.moveTo(0.030, -0.098); k.lineTo(0.042, -0.062); k.lineTo(0.056, -0.100); k.closePath(); k.fill(); }); },
  roar(c, lw) { mouthFill(c, k => { k.moveTo(-0.122, -0.050); k.bezierCurveTo(-0.092, -0.106, -0.050, -0.124, 0, -0.124); k.bezierCurveTo(0.050, -0.124, 0.092, -0.106, 0.122, -0.050); k.bezierCurveTo(0.070, -0.030, -0.070, -0.030, -0.122, -0.050); k.closePath(); }, lw, k => {
    dot(k, 0, -0.034, 0.075, 0.022, TONGUE); k.fillStyle = '#FFFDF2'; k.strokeStyle = rgba(INK, 0.55); k.lineWidth = lw * 0.5;
    for (const p of [[-0.072, -0.110, 0.016], [-0.036, -0.122, 0.018], [0, -0.127, 0.018], [0.036, -0.122, 0.018], [0.072, -0.110, 0.016]]) { k.beginPath(); k.moveTo(p[0] - p[2], p[1] - 0.004); k.lineTo(p[0], p[1] + 0.036); k.lineTo(p[0] + p[2], p[1] - 0.004); k.closePath(); k.fill(); k.stroke(); } }); },
  grit(c, lw) { cel(c, k => { k.moveTo(-0.076, -0.096); k.quadraticCurveTo(0, -0.120, 0.076, -0.096); k.quadraticCurveTo(0.090, -0.070, 0.074, -0.048); k.quadraticCurveTo(0, -0.066, -0.074, -0.048); k.quadraticCurveTo(-0.090, -0.070, -0.076, -0.096); k.closePath(); }, '#FFFDF4', { inner: k => { k.strokeStyle = rgba(INK, 0.7); k.lineWidth = lw * 0.65; k.beginPath(); k.moveTo(-0.09, -0.074); k.quadraticCurveTo(0, -0.096, 0.09, -0.074); k.stroke(); for (const x of [-0.050, -0.024, 0.002, 0.028, 0.054]) { k.beginPath(); k.moveTo(x, -0.12); k.lineTo(x, -0.04); k.stroke(); } }, lo: 'rgba(120,90,120,.25)', ly: 0.008, lw: lw * 1.15 }); },
  clench(c, lw) { c.save(); c.translate(0, 0.008); c.scale(1, 0.94); cel(c, k => { k.moveTo(-0.094, -0.090); k.bezierCurveTo(-0.040, -0.082, 0.006, -0.104, 0.040, -0.120); k.bezierCurveTo(0.088, -0.136, 0.106, -0.090, 0.092, -0.062); k.bezierCurveTo(0.080, -0.040, 0.050, -0.042, 0.010, -0.050); k.bezierCurveTo(-0.030, -0.056, -0.060, -0.050, -0.074, -0.052); k.quadraticCurveTo(-0.072, -0.072, -0.094, -0.090); k.closePath(); }, '#FFFFFF', { inner: k => { k.strokeStyle = rgba(INK, 0.85); k.lineWidth = lw * 0.75; k.beginPath(); k.moveTo(-0.090, -0.072); k.lineTo(-0.040, -0.070); k.lineTo(-0.012, -0.078); k.lineTo(0.022, -0.080); k.lineTo(0.034, -0.068); k.lineTo(0.054, -0.090); k.lineTo(0.100, -0.092); k.stroke(); }, lo: 'rgba(120,90,140,.22)', ly: 0.007, lw: lw * 1.1 }); c.restore(); },
  evil(c, lw) { cel(c, k => { k.moveTo(-0.112, -0.116); k.quadraticCurveTo(0, -0.076, 0.112, -0.116); k.bezierCurveTo(0.092, -0.052, 0.046, -0.032, 0, -0.032); k.bezierCurveTo(-0.046, -0.032, -0.092, -0.052, -0.112, -0.116); k.closePath(); }, '#FFFBEA', { inner: k => { k.strokeStyle = INK; k.lineWidth = lw * 0.9; k.beginPath(); for (let i = 0; i <= 12; i++) { const x = -0.108 + i * 0.018, y = -0.066 - Math.pow(x / 0.112, 2) * 0.030 + (i % 2 ? 0.013 : -0.011); i ? k.lineTo(x, y) : k.moveTo(x, y); } k.stroke(); }, lo: 'rgba(120,80,140,.28)', ly: 0.010, lw: lw * 1.2 }); },
  grin(c, lw) { mouthFill(c, k => { k.moveTo(-0.084, -0.112); k.quadraticCurveTo(0, -0.092, 0.084, -0.112); k.bezierCurveTo(0.076, -0.054, 0.040, -0.029, 0, -0.029); k.bezierCurveTo(-0.040, -0.029, -0.076, -0.054, -0.084, -0.112); k.closePath(); }, lw, k => { dot(k, 0, -0.033, 0.042, 0.022, TONGUE); k.fillStyle = '#FFFFFF'; k.beginPath(); k.moveTo(-0.09, -0.12); k.lineTo(0.09, -0.12); k.lineTo(0.078, -0.088); k.lineTo(0.066, -0.062); k.lineTo(0.050, -0.084); k.quadraticCurveTo(0, -0.074, -0.050, -0.084); k.lineTo(-0.066, -0.062); k.lineTo(-0.078, -0.088); k.closePath(); k.fill(); k.strokeStyle = rgba(INK, 0.4); k.lineWidth = lw * 0.5; k.stroke(); }); },
  wobble(c, lw) { c.lineWidth = lw * 1.6; c.strokeStyle = INK; c.beginPath(); c.moveTo(-0.058, -0.074); c.quadraticCurveTo(-0.042, -0.104, -0.022, -0.080); c.quadraticCurveTo(-0.004, -0.060, 0.016, -0.082); c.quadraticCurveTo(0.036, -0.104, 0.058, -0.074); c.stroke(); },
  frown(c, lw) { mouthFill(c, k => { k.moveTo(-0.054, -0.050); k.bezierCurveTo(-0.046, -0.100, 0.046, -0.100, 0.054, -0.050); k.quadraticCurveTo(0, -0.068, -0.054, -0.050); k.closePath(); }, lw, k => dot(k, 0, -0.052, 0.034, 0.012, TONGUE)); }
};
function drawMouth(c, t, R, lw) {
  const e = t.expr || 'idle', f = FIERCE[R.eyes];
  let m = R.mouth;
  if (e === 'happy' || e === 'star') m = R.mouth === 'evil' ? 'evil' : (f || R.eyes === 'royal') ? 'grin' : 'open';
  else if (e === 'shock') m = 'gasp';
  else if (e === 'sad') m = 'frown';
  else if (e === 'worried' || e === 'dizzy') m = 'wobble';
  else if (e === 'oof') m = f ? (R.mouth === 'fang' ? 'grit' : R.mouth) : 'o';
  else if (e === 'strain') m = f ? (R.mouth === 'clench' ? 'clench' : 'grit') : 'strain';
  if (R.eyes !== 'boxer' && R.acc !== 'peach' && m !== 'strain' && m !== 'roar') for (const s of [-1, 1]) dot(c, s * 0.017, -0.140, 0.0050, 0.0062, rgba(mix(R.head, INK, 0.62), 0.75), s * 0.3);
  if (m === 'roar') for (const s of [-1, 1]) dot(c, s * 0.024, -0.150, 0.0072, 0.0085, rgba(INK, 0.75), s * 0.3);
  MOUTHS[m](c, lw);
}

/* ---------- 头上的装饰 ---------- */
function drawAcc(c, t, R, lw, time) {
  const a = R.acc;
  if (a === 'sprout') {
    c.lineWidth = lw * 2.2; c.strokeStyle = '#2E7A32'; c.beginPath(); c.moveTo(0.002, -0.392); c.quadraticCurveTo(-0.006, -0.418, 0.004, -0.440); c.stroke();
    for (const s of [-1, 1]) { const sw = Math.sin(time * 2.2) * 0.05; c.save(); c.translate(0.004, -0.438); c.rotate(s * 0.10 + sw); c.scale(s, 1); cel(c, k => { k.moveTo(0, 0); k.bezierCurveTo(0.010, -0.044, 0.050, -0.056, 0.084, -0.040); k.bezierCurveTo(0.070, 0.000, 0.032, 0.014, 0, 0); k.closePath(); }, vgrad(c, -0.05, 0.01, [[0, '#C8F77A'], [1, '#4FB83E']]), { hi: 'rgba(255,255,255,.6)', hy: 0.008, lw: lw * 0.9 }); c.lineWidth = lw * 0.6; c.strokeStyle = 'rgba(30,90,40,.6)'; c.beginPath(); c.moveTo(0.006, -0.004); c.quadraticCurveTo(0.036, -0.022, 0.066, -0.030); c.stroke(); c.restore(); }
  } else if (a === 'peach') {
    c.save(); c.translate(0.098, -0.374); c.rotate(0.22);
    for (const g of [[-0.55, -0.034, -0.026], [0.62, 0.034, -0.026]]) { c.save(); c.translate(g[1] * 0.4, g[2]); c.rotate(g[0]); cel(c, k => { k.moveTo(0, 0.006); k.bezierCurveTo(-0.026, -0.018, -0.020, -0.046, 0, -0.060); k.bezierCurveTo(0.020, -0.046, 0.026, -0.018, 0, 0.006); k.closePath(); }, vgrad(c, -0.06, 0, [[0, '#B8F07A'], [1, '#4FB04A']]), { lw: lw * 0.8 }); c.restore(); }
    cel(c, k => { k.moveTo(0, -0.030); k.bezierCurveTo(-0.020, -0.048, -0.056, -0.034, -0.054, 0.002); k.bezierCurveTo(-0.052, 0.030, -0.020, 0.040, 0, 0.050); k.bezierCurveTo(0.020, 0.040, 0.052, 0.030, 0.054, 0.002); k.bezierCurveTo(0.056, -0.034, 0.020, -0.048, 0, -0.030); k.closePath(); }, vgrad(c, -0.045, 0.05, [[0, '#FFE3CE'], [0.45, '#FF9C9A'], [1, '#F0457E']]), {
      inner: k => { k.strokeStyle = 'rgba(200,40,90,.6)'; k.lineWidth = lw * 0.7; k.beginPath(); k.moveTo(0, -0.032); k.quadraticCurveTo(0.014, 0.004, 0.002, 0.034); k.stroke(); dot(k, -0.026, -0.014, 0.012, 0.008, 'rgba(255,255,255,.8)', -0.5); }, lw: lw * 0.9 });
    c.restore();
  } else if (a === 'flower') {
    c.save(); c.translate(-0.092, -0.376); c.rotate(0.18);
    for (let i = 0; i < 6; i++) { const an = i / 6 * TAU; c.beginPath(); el(c, Math.cos(an) * 0.040, Math.sin(an) * 0.040, 0.026, 0.026); c.lineWidth = lw * 1.9; c.strokeStyle = '#7E0E18'; c.stroke(); }
    for (let i = 0; i < 6; i++) { const an = i / 6 * TAU; dot(c, Math.cos(an) * 0.040, Math.sin(an) * 0.040, 0.026, 0.026, '#EE2B34'); dot(c, Math.cos(an) * 0.047 - 0.004, Math.sin(an) * 0.047 - 0.006, 0.0105, 0.0085, 'rgba(255,170,160,.75)'); }
    dot(c, 0, 0, 0.030, 0.030, '#C81A26'); c.beginPath(); el(c, 0, 0, 0.0225, 0.0225); c.fillStyle = '#FFDF6A'; c.fill(); c.lineWidth = lw * 0.6; c.strokeStyle = '#B06A10'; c.stroke(); dot(c, -0.006, -0.007, 0.008, 0.006, '#FFFBE0');
    c.restore();
  } else if (a === 'bandana') {
    // 眼罩
    c.lineWidth = lw * 1.9; c.strokeStyle = '#1B1626'; c.beginPath(); c.moveTo(-0.196, -0.170); c.lineTo(-0.10, -0.205); c.moveTo(-0.07, -0.235); c.lineTo(0.120, -0.312); c.stroke();
    cel(c, k => { k.moveTo(-0.168, -0.236); k.quadraticCurveTo(-0.100, -0.272, -0.040, -0.238); k.bezierCurveTo(-0.034, -0.180, -0.060, -0.136, -0.104, -0.134); k.bezierCurveTo(-0.150, -0.134, -0.172, -0.180, -0.168, -0.236); k.closePath(); }, vgrad(c, -0.25, -0.13, [[0, '#4A4460'], [1, '#15111F']]), { hi: 'rgba(255,255,255,.35)', hx: 0.004, hy: 0.010, lw: lw });
    // 头巾结
    for (const p of [[0.216, -0.286, 0.7], [0.222, -0.276, 1.25]]) { c.save(); c.translate(p[0], p[1]); c.rotate(p[2] + Math.sin(time * 3 + p[2]) * 0.05); cel(c, k => { k.moveTo(-0.006, -0.010); k.quadraticCurveTo(0.044, -0.030, 0.086, -0.012); k.lineTo(0.070, 0.006); k.lineTo(0.084, 0.026); k.quadraticCurveTo(0.040, 0.018, -0.006, 0.010); k.closePath(); }, '#E8323E', { lo: 'rgba(90,0,20,.3)', ly: 0.007, lw: lw * 0.9 }); c.restore(); }
    cel(c, k => { k.moveTo(-0.214, -0.262); k.bezierCurveTo(-0.204, -0.372, -0.116, -0.408, 0, -0.408); k.bezierCurveTo(0.116, -0.408, 0.204, -0.372, 0.214, -0.262); k.bezierCurveTo(0.130, -0.306, -0.130, -0.306, -0.214, -0.262); k.closePath(); }, vgrad(c, -0.41, -0.27, [[0, '#FF6A62'], [0.5, '#E62E3C'], [1, '#B01628']]), {
      inner: k => { for (const p of [[-0.150, -0.322], [-0.082, -0.368], [0.082, -0.368], [0.150, -0.322], [-0.100, -0.312], [0.100, -0.312], [-0.03, -0.396], [0.036, -0.396], [-0.186, -0.290], [0.186, -0.290]]) dot(k, p[0], p[1], 0.0105, 0.0095, 'rgba(255,255,255,.92)'); },
      hi: 'rgba(255,255,255,.55)', hy: 0.011, lw: lw });
    // 小骷髅
    cel(c, k => { k.moveTo(-0.026, -0.346); k.bezierCurveTo(-0.028, -0.386, 0.028, -0.386, 0.026, -0.346); k.quadraticCurveTo(0.024, -0.334, 0.014, -0.333); k.lineTo(0.013, -0.320); k.lineTo(-0.013, -0.320); k.lineTo(-0.014, -0.333); k.quadraticCurveTo(-0.024, -0.334, -0.026, -0.346); k.closePath(); }, '#FFFFFF', { lw: lw * 0.75 });
    dot(c, -0.0105, -0.349, 0.0072, 0.0085, INK); dot(c, 0.0105, -0.349, 0.0072, 0.0085, INK);
  } else if (a === 'horn') {
    cel(c, k => { k.moveTo(-0.044, -0.352); k.bezierCurveTo(-0.030, -0.420, -0.012, -0.470, 0.002, -0.528); k.bezierCurveTo(0.016, -0.470, 0.034, -0.420, 0.046, -0.352); k.quadraticCurveTo(0, -0.332, -0.044, -0.352); k.closePath(); }, vgrad(c, -0.53, -0.34, [[0, '#FFFFFF'], [0.6, '#FFF6DC'], [1, '#D9BE8A']]), { inner: k => { k.strokeStyle = 'rgba(130,100,60,.45)'; k.lineWidth = lw * 0.65; for (const p of [[-0.036, -0.392, 0.037], [-0.027, -0.430, 0.028], [-0.017, -0.466, 0.019]]) { k.beginPath(); k.moveTo(p[0], p[1]); k.quadraticCurveTo(0, p[1] + 0.018, p[2], p[1] - 0.004); k.stroke(); } }, lo: 'rgba(120,90,70,.30)', lx: 0.014, ly: 0, lw: lw });
  } else if (a === 'bandaid') {
    c.save(); c.translate(0.096, -0.322);
    for (const r of [0.62, -0.72]) { c.save(); c.rotate(r); cel(c, k => { const w = 0.046, h = 0.015, q = 0.014; k.moveTo(-w + q, -h); k.lineTo(w - q, -h); k.quadraticCurveTo(w, -h, w, 0); k.quadraticCurveTo(w, h, w - q, h); k.lineTo(-w + q, h); k.quadraticCurveTo(-w, h, -w, 0); k.quadraticCurveTo(-w, -h, -w + q, -h); k.closePath(); }, '#FFE3BE', { hi: 'rgba(255,255,255,.7)', hy: 0.005, lw: lw * 0.75 }); for (const x of [-0.030, 0.030]) dot(c, x, 0, 0.0032, 0.0032, '#C89A6A'); c.restore(); }
    c.restore();
  } else if (a === 'shades') {
    // 莫西干钢冠
    cel(c, k => { k.moveTo(-0.030, -0.372); k.lineTo(-0.044, -0.452); k.lineTo(-0.018, -0.428); k.lineTo(0, -0.486); k.lineTo(0.018, -0.428); k.lineTo(0.044, -0.452); k.lineTo(0.030, -0.372); k.quadraticCurveTo(0, -0.360, -0.030, -0.372); k.closePath(); }, vgrad(c, -0.49, -0.36, [[0, '#FF9A8A'], [0.5, '#E8404A'], [1, '#A01A2A']]), { hi: 'rgba(255,255,255,.6)', hx: 0.006, hy: 0.006, lw: lw });
  } else if (a === 'crown') {
    cel(c, k => { k.moveTo(-0.100, -0.366); k.lineTo(-0.118, -0.470); k.lineTo(-0.058, -0.424); k.lineTo(0, -0.502); k.lineTo(0.058, -0.424); k.lineTo(0.118, -0.470); k.lineTo(0.100, -0.366); k.quadraticCurveTo(0, -0.340, -0.100, -0.366); k.closePath(); }, vgrad(c, -0.50, -0.35, [[0, '#FFF9C8'], [0.45, '#FFD23E'], [1, '#D98A12']]), { hi: 'rgba(255,255,255,.8)', hx: 0.006, hy: 0.010, lo: 'rgba(150,70,0,.28)', lx: 0.006, ly: 0.010, lw: lw });
    for (const p of [[0, -0.502, '#FF5A6A'], [-0.118, -0.470, '#4AC8F0'], [0.118, -0.470, '#4AC8F0']]) { c.beginPath(); el(c, p[0], p[1], 0.0125, 0.0125); c.fillStyle = p[2]; c.fill(); c.lineWidth = lw * 0.7; c.strokeStyle = INK; c.stroke(); dot(c, p[0] - 0.004, p[1] - 0.004, 0.004, 0.003, '#FFF'); }
    c.beginPath(); el(c, 0, -0.392, 0.019, 0.021); c.fillStyle = '#E5283A'; c.fill(); c.lineWidth = lw * 0.8; c.stroke(); dot(c, -0.006, -0.399, 0.006, 0.005, 'rgba(255,255,255,.9)');
    for (const s of [-1, 1]) { c.beginPath(); el(c, s * 0.058, -0.388, 0.011, 0.012); c.fillStyle = '#2FB8E8'; c.fill(); c.lineWidth = lw * 0.6; c.strokeStyle = INK; c.stroke(); }
    const tw = Math.sin(time * 4); if (tw > 0.4) { c.fillStyle = '#FFFFFF'; spark4(c, 0.072, -0.470, 0.050 * (tw - 0.4) * 1.7); }
  } else if (a === 'helmet') {
    cel(c, k => { k.moveTo(-0.160, -0.350); k.bezierCurveTo(-0.128, -0.440, -0.060, -0.474, 0, -0.474); k.bezierCurveTo(0.060, -0.474, 0.128, -0.440, 0.160, -0.350); k.closePath(); }, vgrad(c, -0.474, -0.35, [[0, '#FF4A3A'], [1, '#C8101A']]), { hi: '#FFFFFF', hy: 0.024, lw: lw });
    cel(c, k => {
      k.moveTo(-0.198, -0.352); k.bezierCurveTo(-0.140, -0.386, 0.140, -0.386, 0.198, -0.352); k.bezierCurveTo(0.218, -0.300, 0.220, -0.220, 0.208, -0.140); k.lineTo(0.178, -0.146); k.bezierCurveTo(0.186, -0.190, 0.186, -0.222, 0.178, -0.246);
      k.bezierCurveTo(0.120, -0.226, 0.050, -0.216, 0, -0.210); k.bezierCurveTo(-0.050, -0.216, -0.120, -0.226, -0.178, -0.246); k.bezierCurveTo(-0.186, -0.222, -0.186, -0.190, -0.178, -0.146); k.lineTo(-0.208, -0.140); k.bezierCurveTo(-0.220, -0.220, -0.218, -0.300, -0.198, -0.352); k.closePath();
    }, vgrad(c, -0.38, -0.14, [[0, '#FF3A2E'], [0.45, '#EE1A1E'], [1, '#A80C18']]), { hi: '#FFFFFF', hy: 0.014, lo: 'rgba(90,0,20,.30)', ly: 0.012, lw: lw });
    c.beginPath(); c.moveTo(0.024, -0.346); c.lineTo(-0.030, -0.300); c.lineTo(-0.004, -0.294); c.lineTo(-0.022, -0.244); c.lineTo(0.032, -0.298); c.lineTo(0.006, -0.304); c.closePath(); c.fillStyle = '#FFE14A'; c.fill(); c.lineWidth = lw * 0.75; c.strokeStyle = '#A8480A'; c.stroke();
  }
}
/* 拳击龟的大口鼻（原版三瓣脸颊） */
function drawMuzzle(c, R, lw) {
  cel(c, k => { k.moveTo(-0.222, -0.098); k.bezierCurveTo(-0.226, -0.142, -0.160, -0.152, -0.112, -0.126); k.bezierCurveTo(-0.084, -0.162, 0.084, -0.162, 0.112, -0.126); k.bezierCurveTo(0.160, -0.152, 0.226, -0.142, 0.222, -0.098); k.bezierCurveTo(0.214, -0.040, 0.116, -0.006, 0, -0.006); k.bezierCurveTo(-0.116, -0.006, -0.214, -0.040, -0.222, -0.098); k.closePath(); },
    vgrad(c, -0.18, -0.01, [[0, tint(R.face, 0.35)], [0.5, R.face], [1, R.head]]), { hi: 'rgba(255,255,255,.9)', hy: 0.011, lo: rgba(shade(R.head, 0.45), 0.25), ly: 0.012, lw: lw });
  c.strokeStyle = rgba(mix(R.head, INK, 0.5), 0.55); c.lineWidth = lw * 0.8;
  for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 0.112, -0.126); c.quadraticCurveTo(s * 0.128, -0.112, s * 0.124, -0.095); c.stroke(); }
}

function drawAura(c, R, time) {
  const p = 0.5 + 0.5 * Math.sin(time * 3.4), g = c.createRadialGradient(0, -0.22, 0.12, 0, -0.22, 0.72);
  g.addColorStop(0, rgba(R.aura, 0)); g.addColorStop(0.55, rgba(R.aura, 0.16 + 0.14 * p)); g.addColorStop(1, rgba(R.aura, 0));
  c.fillStyle = g; c.fillRect(-0.8, -1, 1.6, 1.6);
}


/* =========================================================
   鸭鸭绘制
   ========================================================= */
function duckBillState(R, e) {
  let m = R.mouth;
  /* 表达式覆盖必须用 map 的键名（mouth 名），写状态名会 map[m] 落空静默退回 smile */
  if (e === 'happy' || e === 'star') m = (R.eyes === 'demon' || R.eyes === 'boxer') ? 'evil' : 'open';
  else if (e === 'shock') m = 'open';
  else if (e === 'sad') m = 'frown';
  else if (e === 'worried' || e === 'dizzy') m = 'wobble';
  else if (e === 'strain') m = 'grit';
  else if (e === 'oof') m = 'o';
  const map = { smile: 'smile', o: 'small', open: 'big', smirk: 'smirk', fang: 'big', roar: 'big', grit: 'flat', evil: 'smirk', clench: 'flat', grin: 'big', frown: 'frown', wobble: 'wobble' };
  return map[m] || 'smile';
}
/* 鸭嘴（唐老鸭式）：喙根中间起脊、两侧外扩到接近腮宽、上下喙分离、笑线嘴角上扬 */
function drawBill(c, t, R, lw, st) {
  const W = 0.226, TOP = -0.148, TS = -0.122, CORN = -0.074, SEAM = -0.046, BOT = -0.006;
  // 上喙：中间高、向两侧外扩到喙角
  const up = k => {
    k.moveTo(-W * 0.72, TS);
    k.bezierCurveTo(-W * 0.44, TOP - 0.005, -W * 0.20, TOP, 0, TOP);
    k.bezierCurveTo(W * 0.20, TOP, W * 0.44, TOP - 0.005, W * 0.72, TS);
    k.bezierCurveTo(W * 0.94, TS + 0.026, W, CORN + 0.022, W, CORN);
    k.bezierCurveTo(W * 0.84, SEAM + 0.022, W * 0.42, SEAM, 0, SEAM);
    k.bezierCurveTo(-W * 0.42, SEAM, -W * 0.84, SEAM + 0.022, -W, CORN);
    k.bezierCurveTo(-W, CORN + 0.022, -W * 0.94, TS + 0.026, -W * 0.72, TS);
    k.closePath();
  };
  // 下喙/口腔组件：上边贴接缝，下边随 g 下沉
  const low = g => k => {
    k.moveTo(-W, CORN);
    k.bezierCurveTo(-W * 0.84, SEAM + 0.022, -W * 0.42, SEAM, 0, SEAM);
    k.bezierCurveTo(W * 0.42, SEAM, W * 0.84, SEAM + 0.022, W, CORN);
    k.bezierCurveTo(W * 0.96, CORN + 0.034 + g, W * 0.58, BOT - 0.006 + g, 0, BOT + g);
    k.bezierCurveTo(-W * 0.58, BOT - 0.006 + g, -W * 0.96, CORN + 0.034 + g, -W, CORN + g);
    k.closePath();
  };
  const gradU = vgrad(c, TOP, SEAM, [[0, tint(R.bill, 0.24)], [0.45, R.bill], [1, R.billD]]);
  const gradL = vgrad(c, SEAM, BOT + 0.05, [[0, R.billD], [1, shade(R.billD, 0.28)]]);
  const hi = k => {
    k.fillStyle = 'rgba(255,255,255,.55)'; k.beginPath(); el(k, -W * 0.46, TOP + 0.028, W * 0.26, 0.011, -0.18); k.fill();
    // 上喙两个鼻孔
    k.fillStyle = rgba(shade(R.billD, 0.4), 0.8);
    for (const sd of [-1, 1]) { k.beginPath(); el(k, sd * 0.042, TOP + 0.046, 0.012, 0.0075, sd * 0.2); k.fill(); }
  };
  if (st === 'smile' || st === 'smirk' || st === 'wobble' || st === 'frown' || st === 'flat') {
    cel(c, low(0), gradL, { lo: rgba(shade(R.billD, 0.45), 0.32), ly: 0.010, lw: lw });
    cel(c, up, gradU, { inner: hi, lo: rgba(shade(R.billD, 0.4), 0.30), ly: 0.010, lw: lw });
    // 笑线：贴着上下喙接缝，嘴角上扬
    c.lineWidth = lw * 1.5; c.strokeStyle = rgba(INK, 0.9); c.lineCap = 'round';
    c.beginPath();
    if (st === 'smile') { c.moveTo(-W * 0.86, CORN + 0.004); c.quadraticCurveTo(0, SEAM + 0.032, W * 0.86, CORN + 0.004); }
    else if (st === 'smirk') { c.moveTo(-W * 0.72, SEAM + 0.016); c.quadraticCurveTo(W * 0.1, SEAM + 0.028, W * 0.94, CORN - 0.018); }
    else if (st === 'wobble') { for (let i = 0; i <= 4; i++) { const x = -W * 0.72 + i * W * 0.36, y = SEAM + 0.014 + (i % 2 ? 0.018 : -0.006); i ? c.lineTo(x, y) : c.moveTo(x, y); } }
    else if (st === 'flat') { c.moveTo(-W * 0.78, SEAM + 0.016); c.lineTo(W * 0.78, SEAM + 0.016); }
    else { c.moveTo(-W * 0.80, CORN - 0.008); c.quadraticCurveTo(0, SEAM - 0.026, W * 0.80, CORN - 0.008); }
    c.stroke();
    return;
  }
  // 张开：下喙下沉，露出口腔和舌头，再盖上喙
  const open = st === 'big' ? 1 : st === 'small' ? 0.42 : 0;
  const gap = 0.044 * open;
  cel(c, low(gap), gradL, { lo: rgba(shade(R.billD, 0.5), 0.34), ly: 0.008, lw: lw });
  if (open > 0.5) dot(c, 0, SEAM + gap + 0.030, W * 0.40, 0.021, TONGUE);
  cel(c, up, gradU, { inner: hi, lo: rgba(shade(R.billD, 0.4), 0.30), ly: 0.010, lw: lw });
}
/* 翅膀：宽翅根 + 圆羽尖 + 后缘羽毛缺口
   收拢(sp=0)翅膀下垂，张开(sp=1)向上扬；长度按角度补偿，
   所以不管收拢还是张开，翅尖永远正好在 ±0.5 = 判定宽度 */
/* 主入口：绘制一只乌龟（鸭鸭 = 同款龟壳 + 鸭头鸭手）。t.w = 壳宽，(t.x, t.y) = 着地点中心 */
function character(ctx, t, o) {
  o = o || {};
  const duck = t.kind === 'duck';
  const time = o.time || 0, R = rosterOf(t.kind)[clamp(t.tier | 0, 0, ROSTER.length - 1)];
  const u = Math.max(1, t.w), sq = t.sq == null ? 1 : t.sq, lw = Math.max(1.15, u * 0.0112) / u;
  ctx.save();
  ctx.translate(t.x || 0, t.y || 0);
  if (t.rot) ctx.rotate(t.rot);
  ctx.scale(u * (1 + (1 - sq) * 0.5), u * sq);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  if (o.shadow !== false) dot(ctx, 0, 0.000, 0.41, 0.026, 'rgba(40,20,60,.22)');
  if (o.aura !== false && R.aura) drawAura(ctx, R, time);
  drawShell(ctx, R, lw);
  drawArms(ctx, t, R, lw, time, duck);
  if (!o.calm) ctx.translate(0, Math.sin(time * 2.4) * 0.004);
  drawBackAcc(ctx, R, lw);
  drawHead(ctx, t, R, lw, duck);
  if (duck) { ctx.translate(0, -0.016); drawEyes(ctx, t, R, lw, time); ctx.translate(0, 0.016); drawBill(ctx, t, R, lw, duckBillState(R, t.expr || 'idle')); }
  else if (R.eyes === 'boxer') { drawEyes(ctx, t, R, lw, time); drawMuzzle(ctx, R, lw); drawMouth(ctx, t, R, lw); }
  else { drawMouth(ctx, t, R, lw); drawEyes(ctx, t, R, lw, time); }
  drawAcc(ctx, t, R, lw, time);
  // 冷汗
  const sweat = Math.max(t.sweat || 0, t.risk || 0);
  if (sweat > 0.05) {
    const y = -0.330 + Math.sin(time * 7) * 0.006;
    ctx.globalAlpha = Math.min(1, sweat * 1.4);
    cel(ctx, k => { k.moveTo(0.236, y - 0.058); k.bezierCurveTo(0.262, y - 0.016, 0.268, y + 0.022, 0.236, y + 0.024); k.bezierCurveTo(0.204, y + 0.022, 0.210, y - 0.016, 0.236, y - 0.058); k.closePath(); }, vgrad(ctx, y - 0.05, y + 0.02, [[0, '#D8F4FF'], [1, '#6CC8F8']]), { hi: 'rgba(255,255,255,.8)', hx: 0.008, hy: 0.002, lw: lw * 0.85 });
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

/* =========================================================
   主题（乐园配色）
   ========================================================= */
const THEMES = {
  park: {
    key: 'park', name: '阳光',
    sky: ['#FFD9A6', '#FFE9C8', '#CFEAF7'], skyHigh: ['#F9B7D6', '#FFDCBE', '#B7DFF2'],
    hill: '#A8DE86', hill2: '#8ACB68', grass: '#BCE795', grass2: '#9ED873',
    road: '#EFE9F7', road2: '#DFD5EE', stone: '#E7DEF3', stoneLine: '#CDC0E2',
    house: ['#F8DAC2', '#CFE0F5', '#F9E6B8', '#E7D3EE'], roof: ['#E9808C', '#7FA8DE', '#E8B45C', '#A98BD0'],
    castle: '#FDFAFF', castleRoof: '#8FB6E8', coaster: '#F0A0BC',
    tree: '#6FC06A', tree2: '#4E A85C'.replace(' ', ''), tent: '#EF5B6B',
    metal: 'gold', podium: { a: '#EF4B4B', b: '#2E86D8', star: '#FFF3C4' },
    night: 0
  },
  candy: {
    key: 'candy', name: '糖果',
    sky: ['#FFC2E0', '#FFE0F0', '#E9D6FF'], skyHigh: ['#E79BD0', '#FFC8E4', '#D8C0F8'],
    hill: '#F7B8D8', hill2: '#EE9CC8', grass: '#FBD0E6', grass2: '#F3B4D6',
    road: '#FFF2F8', road2: '#F8DCEA', stone: '#FDE8F2', stoneLine: '#EFC3DA',
    house: ['#FFE3B8', '#D8E8FF', '#FFD1E4', '#E4D6FF'], roof: ['#FF8FB0', '#8FB8F0', '#FFC46B', '#B79BE8'],
    castle: '#FFF8FC', castleRoof: '#F58FB8', coaster: '#C79BF0',
    tree: '#F79FC8', tree2: '#EE86B8', tent: '#FF7FA8',
    metal: 'rose', podium: { a: '#FF6FA8', b: '#8FD4F0', star: '#FFF6FA' },
    night: 0
  },
  night: {
    key: 'night', name: '星夜',
    sky: ['#2A2258', '#4A3A78', '#8E6FA8'], skyHigh: ['#141033', '#2E2458', '#6A4E90'],
    hill: '#3E5A6E', hill2: '#2E4658', grass: '#46647A', grass2: '#38536A',
    road: '#5A5580', road2: '#4A456E', stone: '#635C8C', stoneLine: '#4C4670',
    house: ['#6A5A88', '#5A6A90', '#7A6A80', '#605A88'], roof: ['#C05A70', '#4A7AB0', '#C08A4A', '#8A6AB0'],
    castle: '#E8E0F8', castleRoof: '#6A7AC0', coaster: '#C07FA8',
    tree: '#3E6A6A', tree2: '#2E5458', tent: '#C04A60',
    metal: 'silver', podium: { a: '#C0384E', b: '#2A6AB0', star: '#FFF0C0' },
    night: 1
  }
};

/* ---------- 精灵缓存：叠好的角色只画一次，之后按变换贴图 ---------- */
let spriteScale = 2;
const SPRITES = new Map(), AURAS = new Map();
function setScale(sc) { sc = Math.max(0.5, Math.min(4, sc)); if (Math.abs(sc - spriteScale) > 0.001) { spriteScale = sc; SPRITES.clear(); AURAS.clear(); } }
function clearSprites() { SPRITES.clear(); AURAS.clear(); }
function auraSprite(u, R) {
  const key = R.name + '|' + Math.round(u);
  let a = AURAS.get(key);
  if (!a) {
    const sc = spriteScale, size = Math.ceil(u * 1.5 * sc);
    const c2 = document.createElement('canvas'); c2.width = size; c2.height = size;
    const g2 = c2.getContext('2d'); g2.setTransform(sc, 0, 0, sc, size / 2, size / 2);
    const g = g2.createRadialGradient(0, 0, 0.10 * u, 0, 0, 0.72 * u);
    g.addColorStop(0, rgba(R.aura, 0)); g.addColorStop(0.55, rgba(R.aura, 0.32)); g.addColorStop(1, rgba(R.aura, 0));
    g2.fillStyle = g; g2.fillRect(-0.75 * u, -0.75 * u, 1.5 * u, 1.5 * u);
    a = { cv: c2, s: size / sc };
    if (AURAS.size > 24) AURAS.delete(AURAS.keys().next().value);
    AURAS.set(key, a);
  }
  return a;
}
function characterSprite(t, th, time) {
  const u = Math.round(t.w);
  const bucket = t.tier >= 10 ? Math.floor(time * 3) : 0;   // 金龙龟及其后的末日金龟皇冠会闪
  const kind = t.kind === 'duck' ? 'duck' : 'turtle';
  const key = kind + '|' + th.key + '|' + t.tier + '|' + u + '|' + (t.expr || 'idle') + '|' + (t.blink > 0 ? 1 : 0) + '|' + bucket;
  let sp = SPRITES.get(key);
  if (!sp) {
    const sc = spriteScale, halfX = 0.54, bot = 0.06;
    const top = 0.58;   // 头顶留白：装得下犄角/皇冠/手持道具（鸭鸭同一套）
    const cw = Math.max(2, Math.ceil(u * halfX * 2 * sc)), ch = Math.max(2, Math.ceil(u * (top + bot) * sc));
    const c2 = document.createElement('canvas'); c2.width = cw; c2.height = ch;
    const g2 = c2.getContext('2d');
    g2.setTransform(sc, 0, 0, sc, cw / 2, u * top * sc);
    character(g2, { kind: kind, w: u, x: 0, y: 0, tier: t.tier, sq: 1, expr: t.expr, exprT: 0, blink: t.blink, look: 0, paddle: 0, risk: 0, sweat: 0 },
      { theme: th, time: time, calm: true, aura: false });
    sp = { cv: c2, ox: -cw / (2 * sc), oy: -u * top, w: cw / sc, h: ch / sc };
    if (SPRITES.size > 44) SPRITES.delete(SPRITES.keys().next().value);
    SPRITES.set(key, sp);
  }
  return sp;
}
function auraFor(ctx, t, time) {
  const R = recOf(t);
  if (!R.aura) return;
  const a = auraSprite(t.w, R);
  const cy = -0.21 * t.w;
  ctx.save(); ctx.translate(t.x || 0, t.y || 0);
  ctx.globalAlpha = 0.55 + 0.45 * Math.sin(time * 3.4);
  ctx.drawImage(a.cv, -a.s / 2, cy - a.s / 2, a.s, a.s);
  ctx.restore();
}
function characterCached(ctx, t, o) {
  const th = (o && o.theme) || THEMES.park, time = (o && o.time) || 0;
  const R = recOf(t);
  const sq = t.sq == null ? 1 : t.sq;
  ctx.save();
  ctx.translate(t.x || 0, t.y || 0);
  if (t.rot) ctx.rotate(t.rot);
  ctx.scale(1 + (1 - sq) * 0.5, sq);
  if (R.aura && !(o && o.aura === false)) {
    const a = auraSprite(t.w, R);
    const cy = -0.21 * t.w;
    ctx.globalAlpha = 0.55 + 0.45 * Math.sin(time * 3.4);
    ctx.drawImage(a.cv, -a.s / 2, cy - a.s / 2, a.s, a.s);
    ctx.globalAlpha = 1;
  }
  const sp = characterSprite(t, th, time);
  ctx.drawImage(sp.cv, sp.ox, sp.oy, sp.w, sp.h);
  ctx.restore();
}

/* 阶梯头像：只取脸部特写（原版阶梯就是一格一张大脸） */
function portrait(ctx, w, h, tier, theme, kind) {
  const R = rosterOf(kind)[tier];
  ctx.clearRect(0, 0, w, h);
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, tint(R.shell[0], 0.62)); g.addColorStop(1, tint(R.shell[1], 0.30));
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  // 头像只取脑袋：乌龟按宽度缩放，鸭鸭按头顶高度定缩放
  const k = w * 1.78;   // 鸭鸭同款头顶高度 → 同一套取景
  const yy = h * 0.985;
  character(ctx, { kind: kind, w: k, x: w / 2, y: yy, tier: tier, sq: 1, expr: 'idle', blink: 0, look: 0, paddle: 0, risk: 0 }, { theme: theme, time: 0, shadow: false, aura: false });
}

/* 奖池 UFO */
function ufo(ctx, w, h, theme, time) {
  ctx.clearRect(0, 0, w, h);
  ctx.save();
  ctx.translate(w / 2, h * 0.98);
  const u = w * 0.86, lw = Math.max(1.4, u * 0.022);
  ctx.lineJoin = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = lw;
  // 玻璃罩
  ctx.beginPath(); ctx.ellipse(0, -u * 0.30, u * 0.26, u * 0.26, 0, Math.PI, TAU); ctx.closePath();
  const gg = ctx.createLinearGradient(0, -u * 0.56, 0, -u * 0.30);
  gg.addColorStop(0, 'rgba(210,245,255,.95)'); gg.addColorStop(1, 'rgba(150,205,240,.75)');
  ctx.fillStyle = gg; ctx.fill(); ctx.stroke();
  // 驾驶员：原版飞碟里的红色独眼外星人
  ctx.save(); ctx.translate(0, -u * 0.285); ctx.scale(u, u);
  const al = lw / u, bob = Math.sin(time * 3) * 0.006, look = Math.sin(time * 0.9) * 0.010;
  for (const s of [-1, 1]) {
    ctx.lineWidth = al * 0.9; ctx.strokeStyle = INK; ctx.beginPath(); ctx.moveTo(s * 0.052, -0.160 + bob); ctx.quadraticCurveTo(s * 0.060, -0.190 + bob, s * 0.068, -0.200 + bob); ctx.stroke();
    dot(ctx, s * 0.070, -0.204 + bob, 0.018, 0.018, '#5B3A7E');
    ctx.beginPath(); ctx.moveTo(s * 0.134, 0.010); ctx.lineTo(s * 0.134, -0.062); ctx.lineWidth = al * 1.7; ctx.strokeStyle = '#7A4FA8'; ctx.stroke();
    dot(ctx, s * 0.134, -0.070 - s * bob, 0.020, 0.020, '#4A3380');
  }
  ctx.beginPath(); ctx.moveTo(-0.082, 0.02); ctx.bezierCurveTo(-0.066, -0.040, -0.096, -0.080, -0.090, -0.128 + bob); ctx.bezierCurveTo(-0.080, -0.176 + bob, 0.080, -0.176 + bob, 0.090, -0.128 + bob); ctx.bezierCurveTo(0.096, -0.080, 0.066, -0.040, 0.082, 0.02); ctx.closePath();
  const ag = ctx.createLinearGradient(0, -0.17, 0, 0.02); ag.addColorStop(0, '#FF6A5A'); ag.addColorStop(0.5, '#E2323A'); ag.addColorStop(1, '#A81C30');
  ctx.fillStyle = ag; ctx.fill(); ctx.lineWidth = al; ctx.strokeStyle = INK; ctx.stroke();
  ctx.beginPath(); ctx.ellipse(0, -0.094 + bob, 0.048, 0.046, 0, 0, TAU); ctx.fillStyle = '#FFFDF2'; ctx.fill(); ctx.lineWidth = al * 0.8; ctx.stroke();
  dot(ctx, look, -0.092 + bob, 0.025, 0.027, '#1A1026'); dot(ctx, look - 0.009, -0.103 + bob, 0.009, 0.009, '#FFFFFF');
  ctx.beginPath(); ctx.moveTo(-0.024, -0.030); ctx.quadraticCurveTo(0, -0.012, 0.024, -0.030); ctx.lineWidth = al * 0.8; ctx.stroke();
  ctx.restore();
  ctx.fillStyle = 'rgba(255,255,255,.45)';
  ell(ctx, -u * 0.12, -u * 0.44, u * 0.06, u * 0.03, -0.6); ctx.fill();
  // 碟身
  const by = -u * 0.30;
  ctx.beginPath();
  ctx.moveTo(-u * 0.50, by);
  ctx.bezierCurveTo(-u * 0.34, by + u * 0.20, u * 0.34, by + u * 0.20, u * 0.50, by);
  ctx.bezierCurveTo(u * 0.30, by - u * 0.06, -u * 0.30, by - u * 0.06, -u * 0.50, by);
  ctx.closePath();
  const bg = ctx.createLinearGradient(0, by - u * 0.06, 0, by + u * 0.20);
  bg.addColorStop(0, '#B79BF0'); bg.addColorStop(0.5, '#7E5AD8'); bg.addColorStop(1, '#4A2E96');
  ctx.fillStyle = bg; ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.35)';
  ell(ctx, -u * 0.16, by + u * 0.03, u * 0.16, u * 0.022); ctx.fill();
  for (let i = -2; i <= 2; i++) {
    const on = (Math.floor(time * 4) + i + 2) % 3 === 0;
    ell(ctx, i * u * 0.16, by + u * 0.115, u * 0.026, u * 0.026);
    ctx.fillStyle = on ? '#FFE066' : '#3A2470'; ctx.fill();
    ctx.lineWidth = lw * 0.6; ctx.stroke();
  }
  ctx.restore();
}

/* =========================================================
   奖台（红蓝条纹 + 星星）
   ========================================================= */
function podium(ctx, W0, theme, time) {
  const P = theme.podium;
  const topRx = W0 * 0.47, topRy = W0 * 0.105, H = W0 * 0.40, botRx = topRx * 1.22, botRy = topRy * 1.35;
  const lw = Math.max(2, W0 * 0.016);
  ctx.save();
  ctx.lineJoin = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = lw;
  ctx.fillStyle = 'rgba(40,20,60,.20)';
  ell(ctx, 0, H + botRy * 0.55, botRx * 1.10, botRy * 0.80); ctx.fill();
  // 台身
  const body = () => {
    ctx.beginPath();
    ctx.moveTo(-topRx, 0);
    ctx.lineTo(-botRx, H);
    ctx.ellipse(0, H, botRx, botRy, 0, Math.PI, 0, true);
    ctx.lineTo(topRx, 0);
    ctx.ellipse(0, 0, topRx, topRy, 0, 0, Math.PI, true);
    ctx.closePath();
  };
  body();
  ctx.fillStyle = P.a; ctx.fill();
  ctx.save(); body(); ctx.clip();
  // 斜条纹
  const sw = W0 * 0.150, gap = W0 * 0.326, x0 = -W0 * 0.204 - gap * 5;
  ctx.fillStyle = P.b;
  for (let x = x0; x < botRx + H; x += gap) {
    ctx.beginPath();
    ctx.moveTo(x, -topRy); ctx.lineTo(x + sw, -topRy);
    ctx.lineTo(x + sw + H * 0.42, H + botRy); ctx.lineTo(x + H * 0.42, H + botRy);
    ctx.closePath(); ctx.fill();
  }
  // 图案跟着条纹走（原版的排法）：红条上一高一低两颗星，蓝条上一颗亮灯；靠边放不下的不画
  const lean = H * 0.42 / (H + botRy + topRy), arc = (v, r) => Math.sqrt(Math.max(0, 1 - (v / r) * (v / r)));
  const mark = (xs, f, r, draw) => {
    let x = xs, y = H / 2;
    for (let i = 0; i < 4; i++) {
      x = xs + lean * (y + topRy);
      const yt = topRy * arc(x, topRx), yb = H + botRy * arc(x, botRx); y = yt + (yb - yt) * f;
    }
    if (Math.abs(x) + r * 1.25 < topRx + (botRx - topRx) * clamp(y / H, 0, 1)) draw(x, y, r);
  };
  const star = (x, y, r) => {
    starPath(ctx, x, y, r, 0); ctx.fillStyle = P.star; ctx.fill();
    ctx.lineWidth = lw * 0.4; ctx.strokeStyle = rgba(INK, 0.35); ctx.stroke();
  };
  const lamp = (x, y, r) => {
    ctx.fillStyle = rgba(tint(P.b, 0.55), 0.45); ell(ctx, x, y, r * 1.7, r * 1.7); ctx.fill();
    ctx.fillStyle = tint(P.b, 0.80); ell(ctx, x, y, r, r); ctx.fill();
  };
  for (let x = x0; x < botRx + H; x += gap) {
    const red = x + sw + (gap - sw) / 2;
    mark(x + sw / 2, 0.50, W0 * 0.021, lamp);
    mark(red, 0.29, W0 * 0.040, star); mark(red, 0.72, W0 * 0.040, star);
  }
  // 明暗
  const sg = ctx.createLinearGradient(-botRx, 0, botRx, 0);
  sg.addColorStop(0, 'rgba(0,0,0,.28)'); sg.addColorStop(0.28, 'rgba(0,0,0,0)');
  sg.addColorStop(0.72, 'rgba(0,0,0,0)'); sg.addColorStop(1, 'rgba(0,0,0,.28)');
  ctx.fillStyle = sg; ctx.fillRect(-botRx, -topRy, botRx * 2, H + botRy * 2);
  const tg = ctx.createLinearGradient(0, -topRy, 0, topRy * 2);
  tg.addColorStop(0, 'rgba(0,0,0,.22)'); tg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = tg; ctx.fillRect(-botRx, -topRy, botRx * 2, topRy * 3);
  ctx.restore();
  body(); ctx.lineWidth = lw; ctx.strokeStyle = INK; ctx.stroke();
  // 台面
  ell(ctx, 0, 0, topRx, topRy);
  const tg2 = ctx.createLinearGradient(0, -topRy, 0, topRy);
  tg2.addColorStop(0, '#FFF3D6'); tg2.addColorStop(1, '#F2C97E');
  ctx.fillStyle = tg2; ctx.fill(); ctx.stroke();
  ell(ctx, 0, 0, topRx * 0.86, topRy * 0.80);
  ctx.fillStyle = rgba(P.a, 0.55); ctx.fill();
  ctx.lineWidth = lw * 0.6; ctx.strokeStyle = rgba(INK, 0.4); ctx.stroke();
  ctx.restore();
}

/* =========================================================
   场景：远景缓存（山丘 / 过山车 / 城堡）
   ========================================================= */
function buildFar(theme) {
  const S = 2, x0 = -300, y0 = -320, w = 600, h = 360;
  const cv = document.createElement('canvas'); cv.width = w * S; cv.height = h * S;
  const c = cv.getContext('2d');
  c.setTransform(S, 0, 0, S, -x0 * S, -y0 * S);
  c.lineJoin = 'round'; c.lineCap = 'round';
  const R = rng(21);
  // 远山
  c.fillStyle = rgba(theme.hill2, 0.85);
  for (const p of [[-230, 96, 54], [-90, 130, 66], [60, 110, 50], [230, 120, 58]]) {
    c.beginPath(); c.ellipse(p[0], 6, p[1], p[2], 0, Math.PI, TAU); c.fill();
  }
  c.fillStyle = theme.hill;
  for (const p of [[-170, 120, 44], [10, 150, 52], [190, 130, 46]]) {
    c.beginPath(); c.ellipse(p[0], 10, p[1], p[2], 0, Math.PI, TAU); c.fill();
  }
  // 过山车
  c.strokeStyle = rgba(theme.coaster, 0.95); c.lineWidth = 4;
  const track = [];
  for (let x = -292; x <= -20; x += 4) {
    const y = -46 - 34 * Math.sin((x + 292) / 52) - 12 * Math.sin((x + 292) / 17);
    track.push([x, y]);
  }
  c.beginPath(); track.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.stroke();
  c.lineWidth = 2; c.strokeStyle = rgba(theme.coaster, 0.6);
  c.beginPath(); track.forEach((p, i) => i ? c.lineTo(p[0], p[1] + 9) : c.moveTo(p[0], p[1] + 9)); c.stroke();
  for (let i = 0; i < track.length; i += 5) {
    const p = track[i];
    c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(p[0], p[1] + 9); c.stroke();
    if (i % 15 === 0) { c.beginPath(); c.moveTo(p[0], p[1] + 9); c.lineTo(p[0], 8); c.stroke(); }
  }
  // 环形轨道
  c.lineWidth = 4; c.strokeStyle = rgba(theme.coaster, 0.95);
  c.beginPath(); c.ellipse(-150, -66, 34, 34, 0, 0, TAU); c.stroke();
  c.lineWidth = 2; c.strokeStyle = rgba(theme.coaster, 0.55);
  c.beginPath(); c.ellipse(-150, -66, 27, 27, 0, 0, TAU); c.stroke();
  // 城堡
  const cx = 62, base = 8;
  c.strokeStyle = rgba(INK, 0.55); c.lineWidth = 2.4;
  const tower = (x, w2, h2, roofH) => {
    c.fillStyle = theme.castle;
    rr(c, x - w2 / 2, base - h2, w2, h2, 3); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(x - w2 / 2 - 4, base - h2); c.lineTo(x, base - h2 - roofH); c.lineTo(x + w2 / 2 + 4, base - h2); c.closePath();
    c.fillStyle = theme.castleRoof; c.fill(); c.stroke();
    c.strokeStyle = rgba(INK, 0.5); c.lineWidth = 2;
    c.beginPath(); c.moveTo(x, base - h2 - roofH); c.lineTo(x, base - h2 - roofH - 14); c.stroke();
    c.beginPath(); c.moveTo(x, base - h2 - roofH - 14); c.lineTo(x + 13, base - h2 - roofH - 10); c.lineTo(x, base - h2 - roofH - 6); c.closePath();
    c.fillStyle = '#EF5B6B'; c.fill();
    c.strokeStyle = rgba(INK, 0.55); c.lineWidth = 2.4;
    c.fillStyle = rgba(theme.castleRoof, 0.75);
    for (let i = 0; i < 2; i++) { rr(c, x - 5, base - h2 + 12 + i * 22, 10, 14, 5); c.fill(); }
  };
  c.fillStyle = theme.castle;
  rr(c, cx - 44, base - 74, 88, 74, 4); c.fill(); c.stroke();
  for (let i = 0; i < 5; i++) { c.fillStyle = theme.castle; rr(c, cx - 44 + i * 19, base - 84, 12, 12, 2); c.fill(); c.stroke(); }
  tower(cx - 52, 26, 96, 30); tower(cx + 52, 26, 96, 30); tower(cx, 32, 118, 36);
  c.fillStyle = rgba(theme.castleRoof, 0.85);
  rr(c, cx - 12, base - 34, 24, 34, 12); c.fill(); c.stroke();
  c.fillStyle = rgba(theme.castleRoof, 0.6);
  for (const x of [cx - 30, cx + 30]) { rr(c, x - 6, base - 56, 12, 16, 6); c.fill(); }
  // 远处小树
  for (let i = 0; i < 14; i++) {
    const x = -290 + R() * 580, y = 4 + R() * 6;
    if (x > cx - 70 && x < cx + 70) continue;
    c.fillStyle = theme.tree2;
    c.beginPath(); c.ellipse(x, y - 12, 9 + R() * 5, 13 + R() * 6, 0, 0, TAU); c.fill();
  }
  return { cv: cv, x0: x0, y0: y0, w: w, h: h };
}

/* 摩天轮（动态） */
function ferris(ctx, x, y, r, theme, time) {
  ctx.save(); ctx.translate(x, y);
  const lw = Math.max(1.6, r * 0.045);
  ctx.strokeStyle = rgba(INK, 0.5); ctx.lineWidth = lw; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-r * 0.5, r * 1.06); ctx.lineTo(0, 0); ctx.lineTo(r * 0.5, r * 1.06); ctx.stroke();
  const ang = time * 0.22;
  ctx.strokeStyle = rgba(theme.castleRoof, 0.95); ctx.lineWidth = lw * 1.2;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke();
  ctx.strokeStyle = rgba(theme.castleRoof, 0.6); ctx.lineWidth = lw * 0.7;
  ctx.beginPath(); ctx.arc(0, 0, r * 0.82, 0, TAU); ctx.stroke();
  const cols = ['#FF8FB0', '#FFD84D', '#8FD4F0', '#B79BF0', '#8FE0A8', '#FFB060'];
  for (let i = 0; i < 10; i++) {
    const a = ang + i / 10 * TAU, px = Math.cos(a) * r, py = Math.sin(a) * r;
    ctx.strokeStyle = rgba(theme.castleRoof, 0.7); ctx.lineWidth = lw * 0.6;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(px, py); ctx.stroke();
    ctx.fillStyle = cols[i % cols.length];
    rr(ctx, px - r * 0.10, py - r * 0.02, r * 0.20, r * 0.16, r * 0.05); ctx.fill();
    ctx.strokeStyle = rgba(INK, 0.45); ctx.lineWidth = lw * 0.55; ctx.stroke();
  }
  ctx.fillStyle = theme.castleRoof; ctx.beginPath(); ctx.arc(0, 0, r * 0.10, 0, TAU); ctx.fill();
  ctx.restore();
}

/* 近景缓存（草地 / 房子 / 帐篷 / 广场石板） */
function buildGround(theme) {
  const S = 2, x0 = -480, y0 = -230, w = 960, h = 800;
  const cv = document.createElement('canvas'); cv.width = w * S; cv.height = h * S;
  const c = cv.getContext('2d');
  c.setTransform(S, 0, 0, S, -x0 * S, -y0 * S);
  c.lineJoin = 'round'; c.lineCap = 'round';
  const R = rng(99);
  // 蜿蜒小路（草地由屏幕空间的草带绘制，这里保持透明）
  c.strokeStyle = rgba(theme.road, 0.55); c.lineWidth = 40; c.lineCap = 'round';
  c.beginPath(); c.moveTo(62, -150); c.bezierCurveTo(24, -126, 92, -104, 32, -66); c.bezierCurveTo(-8, -38, 12, -18, 0, 12); c.stroke();
  c.strokeStyle = rgba('#FFFFFF', 0.18); c.lineWidth = 14; c.stroke();
  // 房子
  const house = (x, base, w2, h2, ci) => {
    c.fillStyle = theme.house[ci % theme.house.length];
    c.strokeStyle = rgba(INK, 0.45); c.lineWidth = 2.4;
    rr(c, x - w2 / 2, base - h2, w2, h2, 3); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(x - w2 / 2 - 5, base - h2); c.lineTo(x, base - h2 - h2 * 0.42); c.lineTo(x + w2 / 2 + 5, base - h2); c.closePath();
    c.fillStyle = theme.roof[ci % theme.roof.length]; c.fill(); c.stroke();
    c.fillStyle = rgba(theme.roof[ci % theme.roof.length], 0.55);
    const cols = Math.max(2, Math.round(w2 / 22));
    for (let i = 0; i < cols; i++) for (let j = 0; j < 2; j++) {
      rr(c, x - w2 / 2 + 8 + i * (w2 - 16) / cols, base - h2 + 12 + j * 24, 11, 13, 2); c.fill();
    }
    c.fillStyle = rgba(INK, 0.35); rr(c, x - 7, base - 20, 14, 20, 3); c.fill();
  };
  house(-232, -52, 76, 74, 0); house(-150, -58, 62, 60, 1);
  house(150, -56, 70, 68, 2); house(232, -50, 80, 80, 3); house(310, -56, 66, 62, 0);
  house(-330, -54, 70, 66, 2);
  // 马戏帐篷
  const tx = -74, tb = -58;
  c.strokeStyle = rgba(INK, 0.5); c.lineWidth = 2.6;
  c.beginPath(); c.moveTo(tx - 46, tb); c.lineTo(tx, tb - 74); c.lineTo(tx + 46, tb); c.closePath();
  c.fillStyle = '#FFF6EA'; c.fill();
  c.save(); c.clip();
  c.fillStyle = theme.tent;
  for (let i = -3; i <= 3; i += 2) {
    c.beginPath(); c.moveTo(tx + i * 13, tb); c.lineTo(tx + (i + 1) * 13, tb); c.lineTo(tx + (i + 0.5) * 5, tb - 74); c.closePath(); c.fill();
  }
  c.restore();
  c.beginPath(); c.moveTo(tx - 46, tb); c.lineTo(tx, tb - 74); c.lineTo(tx + 46, tb); c.closePath(); c.stroke();
  c.beginPath(); c.moveTo(tx, tb - 74); c.lineTo(tx, tb - 90); c.stroke();
  c.beginPath(); c.moveTo(tx, tb - 90); c.lineTo(tx + 16, tb - 85); c.lineTo(tx, tb - 80); c.closePath();
  c.fillStyle = '#FFD84D'; c.fill();
  // 树
  const tree = (x, base, s) => {
    c.strokeStyle = rgba(INK, 0.4); c.lineWidth = 2.2;
    c.fillStyle = '#A9764A'; rr(c, x - 4 * s, base - 22 * s, 8 * s, 22 * s, 3); c.fill();
    c.fillStyle = theme.tree;
    c.beginPath(); c.ellipse(x, base - 34 * s, 20 * s, 22 * s, 0, 0, TAU); c.fill(); c.stroke();
    c.fillStyle = rgba(theme.tree2, 0.7);
    c.beginPath(); c.ellipse(x + 7 * s, base - 28 * s, 12 * s, 12 * s, 0, 0, TAU); c.fill();
  };
  tree(-108, -50, 1); tree(102, -52, 1.1); tree(280, -46, 0.9); tree(-286, -46, 0.95);
  // 草地上的小花与灌木
  for (let i = 0; i < 70; i++) {
    const x = -460 + R() * 920, y = -148 + R() * 96;
    if (Math.abs(x) < 46 && y > -110) continue;
    const col = ['#FFF6E0', '#FF9BC0', '#FFE066', '#FFFFFF'][(i % 4)];
    c.fillStyle = col;
    for (let k = 0; k < 4; k++) {
      const a = k / 4 * TAU;
      c.beginPath(); c.arc(x + Math.cos(a) * 2.4, y + Math.sin(a) * 2.4, 2.1, 0, TAU); c.fill();
    }
    c.fillStyle = '#FFD84D'; c.beginPath(); c.arc(x, y, 1.7, 0, TAU); c.fill();
  }
  for (let i = 0; i < 12; i++) {
    const x = -440 + R() * 880, y = -140 + R() * 84;
    if (Math.abs(x) < 70) continue;
    c.fillStyle = rgba(theme.tree2, 0.75);
    c.beginPath(); c.ellipse(x, y, 13 + R() * 8, 7 + R() * 4, 0, 0, TAU); c.fill();
  }
  // 广场边的路灯
  const lamp = (x, base) => {
    c.strokeStyle = rgba(INK, 0.55); c.lineWidth = 3;
    c.beginPath(); c.moveTo(x, base); c.lineTo(x, base - 62); c.stroke();
    c.fillStyle = '#FFE9A0';
    c.beginPath(); c.arc(x, base - 68, 8, 0, TAU); c.fill(); c.stroke();
    c.fillStyle = rgba(INK, 0.5);
    rr(c, x - 6, base - 4, 12, 6, 2); c.fill();
  };
  lamp(-176, -34); lamp(176, -34);
  // 彩旗
  c.strokeStyle = rgba(INK, 0.35); c.lineWidth = 2;
  const bunting = (xa, xb, y, sag) => {
    c.beginPath(); c.moveTo(xa, y); c.quadraticCurveTo((xa + xb) / 2, y + sag, xb, y); c.stroke();
    const cols = ['#FF6F8A', '#FFD84D', '#7FD4F0', '#B79BF0', '#8FE0A8'];
    for (let i = 0; i <= 10; i++) {
      const k = i / 10, px = xa + (xb - xa) * k;
      const py = y + sag * 2 * k * (1 - k);
      c.beginPath(); c.moveTo(px - 7, py); c.lineTo(px + 7, py); c.lineTo(px, py + 15); c.closePath();
      c.fillStyle = cols[i % cols.length]; c.fill();
    }
  };
  bunting(-300, -110, -128, 26); bunting(110, 320, -124, 24);
  // 广场
  const plaza = () => { c.beginPath(); c.ellipse(0, 300, 470, 342, 0, 0, TAU); };
  plaza();
  const pg = c.createLinearGradient(0, -42, 0, 420);
  pg.addColorStop(0, theme.road); pg.addColorStop(1, theme.road2);
  c.fillStyle = pg; c.fill();
  c.save(); plaza(); c.clip();
  // 石板（透视）
  let y = -40, row = 0;
  while (y < 560) {
    const h2 = 12 + row * 2.6, w2 = 26 + row * 5.2;
    const off = (row % 2) * w2 * 0.5;
    for (let x = -520 + off; x < 520; x += w2) {
      const jx = (R() - 0.5) * 4, jy = (R() - 0.5) * 3;
      c.beginPath();
      const sw2 = w2 * 0.90, sh2 = h2 * 0.82;
      c.moveTo(x + jx + 4, y + jy);
      c.lineTo(x + jx + sw2 - 4, y + jy + (R() - 0.5) * 2);
      c.quadraticCurveTo(x + jx + sw2, y + jy + sh2 * 0.5, x + jx + sw2 - 5, y + jy + sh2);
      c.lineTo(x + jx + 5, y + jy + sh2 + (R() - 0.5) * 2);
      c.quadraticCurveTo(x + jx, y + jy + sh2 * 0.5, x + jx + 4, y + jy);
      c.closePath();
      c.fillStyle = R() < 0.5 ? theme.stone : rgba(theme.stone, 0.55);
      c.fill();
      c.strokeStyle = rgba(theme.stoneLine, 0.9); c.lineWidth = 1.6; c.stroke();
    }
    y += h2; row++;
  }
  c.restore();
  plaza(); c.strokeStyle = rgba(theme.stoneLine, 0.9); c.lineWidth = 3; c.stroke();
  return { cv: cv, x0: x0, y0: y0, w: w, h: h };
}

/* 天空 */
function sky(ctx, W, H, theme, alt, time) {
  const k = clamp(alt / 1100, 0, 1);
  const g = ctx.createLinearGradient(0, 0, 0, H);
  for (let i = 0; i < 3; i++) g.addColorStop(i / 2, mix(theme.sky[i], theme.skyHigh[i], k));
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  if (theme.night) {
    const R = rng(5);
    for (let i = 0; i < 70; i++) {
      const x = R() * W, y = R() * H * 0.7, r = R() * 1.6 + 0.6;
      ctx.globalAlpha = 0.35 + 0.5 * Math.abs(Math.sin(time * (0.6 + R()) + i));
      ctx.fillStyle = '#FFF6D0'; ctx.fillRect(x, y, r, r);
    }
    ctx.globalAlpha = 1;
    const mx = W * 0.78, my = H * 0.14, mr = Math.min(W, H) * 0.055;
    const mg = ctx.createRadialGradient(mx, my, 0, mx, my, mr * 4);
    mg.addColorStop(0, 'rgba(255,246,208,.35)'); mg.addColorStop(1, 'rgba(255,246,208,0)');
    ctx.fillStyle = mg; ctx.fillRect(mx - mr * 4, my - mr * 4, mr * 8, mr * 8);
    // 月牙：两段圆弧围成，不再用深色圆去盖
    ctx.fillStyle = '#FFF6D8'; ctx.beginPath(); ctx.arc(mx, my, mr, 0.6355, 4.6827); ctx.arc(mx + mr * 0.42, my - mr * 0.22, mr * 0.9, 4.189, 1.129, true); ctx.closePath(); ctx.fill();
  } else {
    // 太阳光晕
    const sx = W * 0.80, sy = H * 0.13, sr = Math.min(W, H) * 0.30;
    const sg = ctx.createRadialGradient(sx, sy, 0, sx, sy, sr);
    sg.addColorStop(0, 'rgba(255,246,200,.75)'); sg.addColorStop(1, 'rgba(255,246,200,0)');
    ctx.fillStyle = sg; ctx.fillRect(sx - sr, sy - sr, sr * 2, sr * 2);
    ctx.fillStyle = 'rgba(255,252,232,.95)'; ctx.beginPath(); ctx.arc(sx, sy, sr * 0.20, 0, TAU); ctx.fill();
  }
}

const CLOUDS = (function () {
  const R = rng(31), a = [];
  for (let i = 0; i < 16; i++) a.push({ x: R(), y: -1500 + i * 118 + R() * 60, s: 0.55 + R() * 0.8, v: 4 + R() * 10 });
  return a;
})();

function clouds(ctx, theme, cam, time, VW) {
  const span = VW + 420;
  for (const c of CLOUDS) {
    const y = c.y + cam * 0.70;
    const x = ((c.x * span + time * c.v) % span) - span / 2;
    const s = c.s * 46;
    ctx.beginPath();
    for (const p of [[0, 0, 1], [-0.95, 0.22, 0.66], [0.95, 0.24, 0.70], [0.34, -0.42, 0.70], [-0.40, -0.26, 0.58]]) {
      ctx.moveTo(x + (p[0] + p[2]) * s, y + p[1] * s); ctx.arc(x + p[0] * s, y + p[1] * s, p[2] * s, 0, TAU);
    }
    ctx.fillStyle = theme.night ? 'rgba(190,180,225,.55)' : 'rgba(255,255,255,.94)'; ctx.fill();
    // 云底阴影：裁在云朵轮廓里
    ctx.save(); ctx.clip();
    ctx.fillStyle = theme.night ? 'rgba(120,110,165,.32)' : 'rgba(150,195,225,.26)';
    ctx.beginPath(); ctx.moveTo(x - s * 1.8, y + s * 0.62); ctx.quadraticCurveTo(x - s * 0.9, y + s * 0.30, x, y + s * 0.62); ctx.quadraticCurveTo(x + s * 0.9, y + s * 0.34, x + s * 1.8, y + s * 0.62); ctx.lineTo(x + s * 1.8, y + s * 1.2); ctx.lineTo(x - s * 1.8, y + s * 1.2); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}

/* 热气球 */
function balloons(ctx, time, cam, theme) {
  const B = [[-190, -900, '#FF8FB0', 0.9], [175, -1250, '#FFD84D', 1.1], [-60, -1600, '#8FD4F0', 0.8]];
  for (let i = 0; i < B.length; i++) {
    const b = B[i], y = b[1] + cam * 0.55 + Math.sin(time * 0.6 + i) * 12;
    const x = b[0] + Math.sin(time * 0.25 + i * 2) * 26, s = b[3] * 30;
    ctx.save(); ctx.translate(x, y);
    ctx.strokeStyle = rgba(INK, 0.45); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-s * 0.32, s * 0.72); ctx.lineTo(-s * 0.18, s * 1.15); ctx.moveTo(s * 0.32, s * 0.72); ctx.lineTo(s * 0.18, s * 1.15); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, s * 0.95);
    ctx.bezierCurveTo(-s * 1.05, s * 0.35, -s * 0.95, -s * 1.05, 0, -s * 1.05);
    ctx.bezierCurveTo(s * 0.95, -s * 1.05, s * 1.05, s * 0.35, 0, s * 0.95);
    ctx.closePath();
    ctx.fillStyle = b[2]; ctx.fill(); ctx.stroke();
    ctx.save(); ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,.55)';
    for (const k of [-0.55, 0.15, 0.8]) { ctx.beginPath(); ctx.ellipse(s * k, 0, s * 0.16, s * 1.1, 0, 0, TAU); ctx.fill(); }
    ctx.restore();
    ctx.fillStyle = '#C89A5A'; rr(ctx, -s * 0.22, s * 1.12, s * 0.44, s * 0.32, 3); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
}

/* 过山车小火车 */
function coasterTrain(ctx, time, theme) {
  const base = -((time * 46) % 300);
  for (let i = 0; i < 3; i++) {
    const x = -292 + ((base + 300 + i * -18) % 272 + 272) % 272;
    const y = -46 - 34 * Math.sin((x + 292) / 52) - 12 * Math.sin((x + 292) / 17) - 7;
    ctx.fillStyle = ['#FF6F8A', '#FFD84D', '#7FD4F0'][i];
    rr(ctx, x - 8, y - 8, 16, 11, 3); ctx.fill();
    ctx.strokeStyle = rgba(INK, 0.5); ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = rgba(INK, 0.6);
    ctx.beginPath(); ctx.arc(x - 4, y + 4, 2, 0, TAU); ctx.arc(x + 4, y + 4, 2, 0, TAU); ctx.fill();
  }
}

/* 瞄准辅助：目标宽度托架 */
function guide(ctx, belowW, landY, activeW, ratio, perfectWin, time, warn, fromY, minRatio) {
  const E = belowW * 0.5, y = landY + CH.rimY * activeW;
  const reverse = minRatio > 1;
  const good = reverse ? ratio >= minRatio - 0.003 : ratio <= 1.0005;
  const perf = reverse ? good && ratio <= minRatio + 0.02 : ratio >= perfectWin && good;
  const col = !good ? '#FF5A6A' : perf ? '#57E08A' : '#FFFFFF';
  const topY = fromY == null ? y - belowW * 0.30 : fromY;
  ctx.save();
  ctx.lineWidth = Math.max(2, belowW * 0.014);
  ctx.setLineDash([belowW * 0.055, belowW * 0.045]);
  ctx.lineDashOffset = -time * 60;
  ctx.strokeStyle = rgba(col, 0.28); ctx.lineWidth = Math.max(5, belowW * 0.034);
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * E, topY); ctx.lineTo(s * E, y + belowW * 0.10); ctx.stroke(); }
  ctx.beginPath(); ctx.moveTo(-E, y); ctx.lineTo(E, y); ctx.stroke();
  ctx.strokeStyle = rgba(col, 0.98); ctx.lineWidth = Math.max(2, belowW * 0.014);
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * E, topY); ctx.lineTo(s * E, y + belowW * 0.10); ctx.stroke(); }
  ctx.beginPath(); ctx.moveTo(-E, y); ctx.lineTo(E, y); ctx.stroke();
  ctx.setLineDash([]);
  // 端点小三角
  ctx.fillStyle = rgba(col, 0.95);
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * E, y - belowW * 0.035); ctx.lineTo(s * (E - belowW * 0.05), y); ctx.lineTo(s * E, y + belowW * 0.035);
    ctx.closePath(); ctx.fill();
  }
  if (warn) {
    ctx.globalAlpha = 0.35 + 0.35 * Math.sin(time * 18);
    ctx.strokeStyle = '#FF5A6A'; ctx.lineWidth = Math.max(3, belowW * 0.02);
    ctx.beginPath(); ctx.moveTo(-E, y); ctx.lineTo(E, y); ctx.stroke();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

/* 转盘 */
function wheel(ctx, WH, size, theme) {
  const cx = size / 2, cy = size / 2 + 6, R = size * 0.435;
  ctx.clearRect(0, 0, size, size);
  ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.arc(cx, cy, R + 13, 0, TAU); ctx.fillStyle = INK; ctx.fill();
  const flash = WH.state === 'done' && Math.floor(WH.lights * 8) % 2 === 0;
  WH.segs.forEach((s, i) => {
    const a0 = -Math.PI / 2 + WH.ang + s.a0, a1 = -Math.PI / 2 + WH.ang + s.a1;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, R, a0, a1); ctx.closePath();
    ctx.fillStyle = (flash && WH.win === i) ? '#FFFFFF' : s.col; ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    ctx.save(); ctx.translate(cx, cy); ctx.rotate((a0 + a1) / 2);
    ctx.textAlign = 'right'; ctx.textBaseline = 'middle'; ctx.fillStyle = s.tc;
    ctx.font = '800 ' + (s.v === 'J' || s.v === 'S' ? size * 0.058 : size * 0.072) + "px 'Baloo 2','ZCOOL KuaiLe',sans-serif";
    ctx.fillText(s.label, R - 14, 0); ctx.restore();
  });
  const sp = WH.state === 'spin' ? 10 : 3;
  for (let i = 0; i < 24; i++) {
    const a = i / 24 * TAU, on = (i + Math.floor(WH.lights * sp)) % 2 === 0;
    ctx.beginPath(); ctx.arc(cx + Math.cos(a) * (R + 6.5), cy + Math.sin(a) * (R + 6.5), 3.6, 0, TAU);
    ctx.fillStyle = on ? '#FFF3B0' : '#6B5A2A'; ctx.fill();
  }
  ctx.beginPath(); ctx.arc(cx, cy, size * 0.088, 0, TAU);
  ctx.fillStyle = '#EF4B4B'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
  ctx.fillStyle = '#FFF7EA'; ctx.font = "400 " + size * 0.062 + "px 'ZCOOL KuaiLe',sans-serif";
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(WH.state === 'spin' ? '停' : '奖', cx, cy + 1);
  ctx.beginPath(); ctx.moveTo(cx - 17, 4); ctx.lineTo(cx + 17, 4); ctx.lineTo(cx, 44); ctx.closePath();
  ctx.fillStyle = '#EF4B4B'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
}

return {
  INK, ROSTER, THEMES, CH,
  clamp, mix, rgba, shade, tint, rng, ell, rr, starPath, heartPath, spark4,
  character, characterCached, auraFor, setScale, clearSprites, portrait, ufo, podium, guide, wheel,
  buildFar, buildGround, ferris, sky, clouds, balloons, coasterTrain,
  headTop, stackDY, topOf, rimOf, rosterOf, recOf, setSpan, ROSTER_DUCK
};
})();
