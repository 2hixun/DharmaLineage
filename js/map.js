// 계보도: 캔버스에 그리는 법맥 전체 그림. 세대별 방사형 배치와 논문의 Gephi 배치를 오간다.
import { BRANCH, descendants, ancestors } from './model.js';

const TAU = Math.PI * 2;
const INK = '#17231E';
const GROUND = '#EDF2EE';
const SANS = '"IBM Plex Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
// 제자 수와 세대를 나타내는 한 색조의 단계(옅음 → 짙음)
export const RAMP = ['#A9BDB4', '#7FA396', '#4F8574', '#256555', '#0C4034'];
export const FOCUS_COLORS = ['#2B62A8', '#CC5512', '#3FA07C', '#C9A227', '#8C2F3B'];
const REST = '#8E9B95';

export const countBin = (n) => (n === 0 ? 0 : n < 5 ? 1 : n < 15 ? 2 : n < 30 ? 3 : 4);
export const COUNT_LABELS = ['0', '1–4', '5–14', '15–29', '30+'];
export const genBin = (m) => (m.generation == null ? 0 : m.generation <= 3 ? 1 : m.generation <= 5 ? 2 : m.generation <= 7 ? 3 : 4);

const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const ease = (t) => 1 - (1 - t) ** 3;

export class LineageMap {
  constructor(canvas, model, { onSelect, onHover, label }) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.model = model;
    this.onSelect = onSelect;
    this.onHover = onHover;
    this.label = label;
    this.view = { x: 0, y: 0, k: 1 };
    this.insets = { left: 0, right: 0, top: 0, bottom: 0 };
    this.layout = 'generation';
    this.colorMode = 'branch';
    this.root = null;
    this.selected = null;
    this.marked = null; // 강조할 승려 집합(명단, 관계 찾기)
    this.markedEdges = null;
    this.isolated = null; // 범례에서 고른 색
    this.hover = null;
    this.applyLayout(false);
    this.bind();
    new ResizeObserver(() => this.resize()).observe(canvas);
    this.resize();
    document.fonts?.ready.then(() => this.draw());
  }

  // ── 배치 ──────────────────────────────────────────────
  visibleMonks() {
    if (!this.root) return this.model.monks;
    return [this.root, ...descendants(this.root)];
  }

  generationLayout(monks) {
    const inView = new Set(monks);
    const kids = (m) => m.children.filter((c) => inView.has(c));
    const tops = this.root ? [this.root] : this.model.roots;
    const base = this.root ? this.root.depth : 0;
    const n = monks.length;
    const maxDepth = Math.max(1, ...monks.map((m) => m.depth - base));
    // 전체 그림에서는 청허·부휴 이전의 외줄기 법맥을 안쪽에 촘촘히 모은다.
    const outer = Math.max(180, Math.min(1500, n * 1.1 + maxDepth * 40));
    const radius = (d) => {
      if (this.root) return d === 0 ? 0 : outer * (0.22 + 0.78 * (maxDepth === 1 ? 1 : (d - 1) / (maxDepth - 1)));
      if (d <= 6) return 24 + d * 24;
      return 168 + ((d - 6) / (maxDepth - 6)) ** 0.86 * (outer - 168);
    };
    const width = new Map();
    const measure = (m) => {
      const own = 1 / Math.max(60, radius(m.depth - base));
      const sum = kids(m).reduce((s, c) => s + measure(c), 0);
      const w = Math.max(own, sum + (kids(m).length ? own * 0.8 : 0));
      width.set(m, w);
      return w;
    };
    const total = tops.reduce((s, r) => s + measure(r), 0);
    const pos = new Map();
    const place = (m, a0, a1) => {
      const a = (a0 + a1) / 2;
      const r = radius(m.depth - base);
      pos.set(m, { a, r, x: Math.cos(a) * r, y: Math.sin(a) * r });
      const list = kids(m);
      const sum = list.reduce((s, c) => s + width.get(c), 0);
      const span = a1 - a0;
      let t = a0;
      for (const c of list) { const w = (width.get(c) / sum) * span; place(c, t, t + w); t += w; }
    };
    let a = -Math.PI / 2;
    for (const r of tops) { const w = (width.get(r) / total) * TAU; place(r, a, a + w); a += w; }
    this.rings = [];
    for (let d = 0; d <= maxDepth; d++) this.rings.push({ depth: d + base, r: radius(d) });
    return pos;
  }

  applyLayout(animate = true) {
    const monks = this.visibleMonks();
    const from = this.pos;
    let to;
    if (this.layout === 'gephi') {
      to = new Map();
      const known = monks.filter((m) => Number.isFinite(m.gx));
      for (const m of known) to.set(m, { x: m.gx * 0.5, y: m.gy * 0.5 });
      // 좌표가 아직 없는 새 승려는 스승 곁에 놓는다.
      for (const m of monks) {
        if (to.has(m)) continue;
        const p = to.get(m.primary) ?? { x: 0, y: 0 };
        const i = m.primary?.children.indexOf(m) ?? 0;
        to.set(m, { x: p.x + 14 * Math.cos(i * 2.4), y: p.y + 14 * Math.sin(i * 2.4) });
      }
    } else to = this.generationLayout(monks);

    const inView = new Set(monks);
    this.nodes = monks;
    this.edgeList = this.model.edges.filter((e) => inView.has(e.source) && inView.has(e.target));
    this.assignColors();
    this.target = to;
    cancelAnimationFrame(this.morph);
    if (!animate || !from || reduceMotion()) {
      this.pos = to;
      this.blend = 1;
      this.rebuild();
      return;
    }
    const start = performance.now();
    const origin = new Map(monks.map((m) => [m, from.get(m) ?? from.get(m.primary) ?? to.get(m)]));
    const step = (now) => {
      const t = ease(Math.min(1, (now - start) / 650));
      if (t >= 1) { this.pos = to; this.blend = 1; } else {
        this.blend = t;
        this.pos = new Map(monks.map((m) => {
          const p = origin.get(m), q = to.get(m);
          return [m, { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t }];
        }));
      }
      this.rebuild();
      this.draw();
      if (t < 1) this.morph = requestAnimationFrame(step);
    };
    this.morph = requestAnimationFrame(step);
  }

  assignColors() {
    this.focusBranches = null;
    if (this.root && this.colorMode === 'branch') {
      const big = [...this.root.children].filter((c) => c.descendantCount > 0)
        .sort((a, b) => b.descendantCount - a.descendantCount).slice(0, FOCUS_COLORS.length);
      this.focusBranches = big.map((m, i) => ({ monk: m, color: FOCUS_COLORS[i] }));
    }
    const headOf = new Map(this.focusBranches?.map((b) => [b.monk, b.color]) ?? []);
    const focusColor = new Map();
    this.color = new Map();
    for (const m of this.nodes) {
      let c;
      if (this.colorMode === 'count') c = RAMP[countBin(m.disciples.length)];
      else if (this.colorMode === 'generation') c = RAMP[genBin(m)];
      else if (this.focusBranches) {
        c = headOf.get(m) ?? focusColor.get(m.primary) ?? (m === this.root ? INK : null);
        if (m === this.root) { this.color.set(m, INK); continue; }
        c ??= REST;
        focusColor.set(m, c);
      } else c = BRANCH[m.branch].color;
      this.color.set(m, c);
    }
  }

  rebuild() {
    const paths = new Map();
    for (const e of this.edgeList) {
      const c = this.color.get(e.target);
      if (!paths.has(c)) paths.set(c, new Path2D());
      this.trace(paths.get(c), e.source, e.target);
    }
    this.edgePaths = paths;
    this.buildHighlight();
    // 가까운 점 찾기용 격자
    this.cell = 40;
    this.grid = new Map();
    for (const m of this.nodes) {
      const p = this.pos.get(m);
      const key = `${Math.floor(p.x / this.cell)},${Math.floor(p.y / this.cell)}`;
      if (!this.grid.has(key)) this.grid.set(key, []);
      this.grid.get(key).push(m);
    }
    this.byWeight = [...this.nodes].sort((a, b) => b.descendantCount - a.descendantCount || b.disciples.length - a.disciples.length);
  }

  trace(path, s, t) {
    const p = this.pos.get(s), q = this.pos.get(t);
    if (!p || !q) return;
    path.moveTo(p.x, p.y);
    if (this.layout === 'generation' && this.blend === 1 && p.r > 0) {
      const mid = (p.r + q.r) / 2;
      path.bezierCurveTo(Math.cos(p.a) * mid, Math.sin(p.a) * mid, Math.cos(q.a) * mid, Math.sin(q.a) * mid, q.x, q.y);
    } else path.lineTo(q.x, q.y);
  }

  traceBelow(e) {
    const c = this.color.get(e.target);
    if (!this.below.has(c)) this.below.set(c, new Path2D());
    this.trace(this.below.get(c), e.source, e.target);
  }

  buildHighlight() {
    this.lit = null;
    this.trunk = null;
    this.below = null;
    const inView = new Set(this.nodes);
    if (this.marked) {
      this.lit = new Set([...this.marked].filter((m) => inView.has(m)));
      if (this.markedEdges) {
        this.trunk = new Path2D();
        for (const [s, t] of this.markedEdges) if (inView.has(s) && inView.has(t)) this.trace(this.trunk, s, t);
      }
    } else if (this.selected && inView.has(this.selected)) {
      const up = ancestors(this.selected);
      const down = descendants(this.selected);
      this.lit = new Set([...up.keys(), ...down]);
      this.trunk = new Path2D();
      this.below = new Map();
      for (const e of this.edgeList) {
        if (up.has(e.target) && up.has(e.source)) this.trace(this.trunk, e.source, e.target);
        else if (down.has(e.target) && (down.has(e.source) || e.source === this.selected)) this.traceBelow(e);
      }
    } else if (this.isolated) {
      this.lit = new Set(this.nodes.filter((m) => this.color.get(m) === this.isolated));
      this.below = new Map();
      for (const e of this.edgeList) if (this.lit.has(e.target)) this.traceBelow(e);
    }
  }

  // ── 상태 바꾸기 ────────────────────────────────────────
  setLayout(layout) { if (layout !== this.layout) { this.layout = layout; this.applyLayout(); this.fit(); } }
  setColorMode(mode) { this.colorMode = mode; this.isolated = null; this.assignColors(); this.rebuild(); this.draw(); }
  setIsolated(color) { this.isolated = color; this.buildHighlight(); this.draw(); }
  setRoot(root) {
    if (root === this.root) return;
    this.root = root;
    this.isolated = null;
    this.applyLayout();
    this.fit();
  }
  setMarked(set, edges = null, fit = true) {
    if (set) this.isolated = null;
    this.marked = set;
    this.markedEdges = edges;
    this.buildHighlight();
    if (set && fit) this.fit([...set]);
    this.draw();
  }
  select(m, { move = true } = {}) {
    this.selected = m;
    this.marked = null;
    this.markedEdges = null;
    if (m && this.root && !this.nodes.includes(m)) this.setRoot(null);
    this.buildHighlight();
    if (m && move) this.reveal(m);
    this.draw();
  }

  // ── 시점 ──────────────────────────────────────────────
  resize() {
    const r = this.canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const first = !this.w;
    const cx = this.w ? this.w / 2 : 0, cy = this.h ? this.h / 2 : 0;
    this.dpr = Math.min(3, devicePixelRatio || 1);
    this.w = r.width;
    this.h = r.height;
    this.canvas.width = Math.round(r.width * this.dpr);
    this.canvas.height = Math.round(r.height * this.dpr);
    if (first) { this.fit(null, false); if (this.selected) this.reveal(this.selected, false); } else { this.view.x += this.w / 2 - cx; this.view.y += this.h / 2 - cy; }
    this.draw();
  }
  setInsets(insets) { this.insets = { left: 0, right: 0, top: 0, bottom: 0, ...insets }; }
  frame() {
    const { left, right, top, bottom } = this.insets;
    const w = Math.max(80, this.w - left - right), h = Math.max(80, this.h - top - bottom);
    return { w, h, cx: left + w / 2, cy: top + h / 2 };
  }
  fit(monks = null, animate = true) {
    if (!this.w) return;
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const m of monks?.length ? monks : this.nodes) {
      const p = this.target.get(m);
      if (!p) continue;
      x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y);
    }
    if (x0 === Infinity) return;
    const f = this.frame();
    const k = Math.min(2.4, Math.min(f.w / (x1 - x0 + 60), f.h / (y1 - y0 + 60)) * 0.96);
    this.fitScale = monks ? this.fitScale : k;
    this.moveTo({ k, x: f.cx - ((x0 + x1) / 2) * k, y: f.cy - ((y0 + y1) / 2) * k }, animate);
  }
  reveal(m, animate = true) {
    if (!this.w) return;
    const near = [m, ...m.teachers, ...m.disciples].filter((x) => this.target.has(x));
    const p = this.target.get(m);
    if (!p) return;
    let reach = 60;
    for (const x of near) { const q = this.target.get(x); reach = Math.max(reach, Math.hypot(q.x - p.x, q.y - p.y)); }
    const f = this.frame();
    const k = Math.max(0.35, Math.min(3, Math.min(f.w, f.h) / 2 / (reach * 1.15)));
    this.moveTo({ k, x: f.cx - p.x * k, y: f.cy - p.y * k }, animate);
  }
  moveTo(v, animate = true) {
    cancelAnimationFrame(this.flight);
    if (!animate || reduceMotion()) { this.view = v; this.draw(); return; }
    const s = { ...this.view };
    const start = performance.now();
    const f = this.frame();
    // 화면 중심의 세계 좌표를 따라 움직여야 확대와 이동이 어긋나지 않는다.
    const c0 = [(f.cx - s.x) / s.k, (f.cy - s.y) / s.k], c1 = [(f.cx - v.x) / v.k, (f.cy - v.y) / v.k];
    const step = (now) => {
      const t = ease(Math.min(1, (now - start) / 600));
      const k = s.k * (v.k / s.k) ** t;
      const u = Math.abs(v.k - s.k) < 1e-6 ? t : (1 / s.k - 1 / k) / (1 / s.k - 1 / v.k);
      const x = c0[0] + (c1[0] - c0[0]) * u, y = c0[1] + (c1[1] - c0[1]) * u;
      this.view = { k, x: f.cx - x * k, y: f.cy - y * k };
      this.draw();
      if (t < 1) this.flight = requestAnimationFrame(step);
    };
    this.flight = requestAnimationFrame(step);
  }
  zoomBy(f, cx, cy, animate = false) {
    const c = this.frame();
    cx ??= c.cx; cy ??= c.cy;
    const k = Math.min(14, Math.max((this.fitScale ?? 0.2) * 0.5, this.view.k * f));
    const g = k / this.view.k;
    this.moveTo({ k, x: cx - (cx - this.view.x) * g, y: cy - (cy - this.view.y) * g }, animate);
  }

  // ── 입력 ──────────────────────────────────────────────
  bind() {
    const c = this.canvas;
    const pts = new Map();
    let moved = 0, pinch = 0;
    const at = (e) => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    c.addEventListener('pointerdown', (e) => {
      cancelAnimationFrame(this.flight);
      c.setPointerCapture(e.pointerId);
      pts.set(e.pointerId, at(e));
      if (pts.size === 1) moved = 0;
      pinch = 0;
    });
    c.addEventListener('pointermove', (e) => {
      const p = at(e);
      const old = pts.get(e.pointerId);
      if (!old) {
        if (e.pointerType === 'mouse') this.setHover(this.pick(...p, 12), p);
        return;
      }
      pts.set(e.pointerId, p);
      if (pts.size === 1) {
        moved += Math.hypot(p[0] - old[0], p[1] - old[1]);
        if (moved > 4) { this.view.x += p[0] - old[0]; this.view.y += p[1] - old[1]; this.setHover(null); this.draw(); }
      } else if (pts.size === 2) {
        moved = 99;
        const [a, b] = [...pts.values()];
        const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (pinch) this.zoomBy(d / pinch, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
        pinch = d;
      }
    });
    const up = (e) => {
      if (!pts.delete(e.pointerId)) return;
      pinch = 0;
      if (e.type === 'pointerup' && moved <= 4 && !pts.size) {
        const m = this.pick(...at(e), e.pointerType === 'mouse' ? 12 : 24);
        this.onSelect(m);
      }
    };
    c.addEventListener('pointerup', up);
    c.addEventListener('pointercancel', up);
    c.addEventListener('pointerleave', () => this.setHover(null));
    c.addEventListener('wheel', (e) => {
      e.preventDefault();
      cancelAnimationFrame(this.flight);
      this.zoomBy(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : e.deltaMode ? 0.05 : 0.0016)), ...at(e));
    }, { passive: false });
  }
  pick(sx, sy, reach) {
    const { x, y, k } = this.view;
    const wx = (sx - x) / k, wy = (sy - y) / k, r = reach / k;
    let best = null, bd = r;
    if (r > 600) return null;
    for (let i = Math.floor((wx - r) / this.cell); i <= Math.floor((wx + r) / this.cell); i++) {
      for (let j = Math.floor((wy - r) / this.cell); j <= Math.floor((wy + r) / this.cell); j++) {
        for (const m of this.grid.get(`${i},${j}`) ?? []) {
          const p = this.pos.get(m);
          // 제자가 많은 승려, 강조된 승려를 조금 더 쉽게 고른다.
          const d = Math.hypot(p.x - wx, p.y - wy) - this.size(m) / k - (this.lit?.has(m) ? 2 / k : 0);
          if (d < bd) { bd = d; best = m; }
        }
      }
    }
    return best;
  }
  setHover(m, p) {
    if (m !== this.hover) { this.hover = m; this.canvas.style.cursor = m ? 'pointer' : 'grab'; this.draw(); }
    this.onHover?.(m, p);
  }

  // ── 그리기 ─────────────────────────────────────────────
  size(m) {
    const z = Math.min(2.2, Math.max(0.75, Math.sqrt(this.view.k / (this.fitScale ?? 0.25)) * 0.8));
    return (1.3 + Math.sqrt(m.disciples.length) * 0.95) * z;
  }
  draw() {
    if (this.queued) return;
    this.queued = true;
    requestAnimationFrame(() => { this.queued = false; this.render(); });
  }
  render(ctx = this.ctx, dpr = this.dpr) {
    if (!this.w) return;
    const { x, y, k } = this.view;
    const world = () => ctx.setTransform(dpr * k, 0, 0, dpr * k, dpr * x, dpr * y);
    const screen = () => ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    screen();
    ctx.fillStyle = GROUND;
    ctx.fillRect(0, 0, this.w, this.h);
    ctx.lineCap = 'round';

    const rings = this.layout === 'generation' && this.blend === 1 ? this.rings : [];
    world();
    ctx.lineWidth = 1 / k;
    ctx.strokeStyle = '#D5DFD9';
    for (const r of rings) if (r.r > 0) { ctx.beginPath(); ctx.arc(0, 0, r.r, 0, TAU); ctx.stroke(); }

    const dim = !!this.lit;
    ctx.lineWidth = Math.min(1.4, 0.55 + k * 0.35) / k;
    ctx.globalAlpha = dim ? 0.13 : 0.5;
    for (const [c, path] of this.edgePaths) { ctx.strokeStyle = c; ctx.stroke(path); }
    ctx.globalAlpha = 1;
    if (this.below) {
      ctx.lineWidth = 1.2 / k;
      ctx.globalAlpha = 0.75;
      for (const [c, path] of this.below) { ctx.strokeStyle = c; ctx.stroke(path); }
      ctx.globalAlpha = 1;
    }
    if (this.trunk) { ctx.lineWidth = 2.6 / k; ctx.strokeStyle = INK; ctx.stroke(this.trunk); }

    screen();
    const pad = 20;
    const onScreen = [];
    const groups = new Map();
    for (const m of this.nodes) {
      const p = this.pos.get(m);
      const sx = p.x * k + x, sy = p.y * k + y;
      if (sx < -pad || sy < -pad || sx > this.w + pad || sy > this.h + pad) continue;
      const lit = !dim || this.lit.has(m);
      const key = (lit ? '1' : '0') + this.color.get(m);
      if (!groups.has(key)) groups.set(key, []);
      // 명단에서 고른 승려는 제자가 없어도 눈에 띄게 그린다.
      groups.get(key).push([sx, sy, lit && this.marked ? Math.max(4.5, this.size(m)) : this.size(m) * (lit && dim ? 1.15 : 1)]);
      onScreen.push(m);
    }
    for (const pass of ['0', '1']) {
      for (const [key, list] of groups) {
        if (key[0] !== pass) continue;
        ctx.globalAlpha = pass === '0' ? 0.18 : 1;
        ctx.fillStyle = key.slice(1);
        ctx.beginPath();
        for (const [sx, sy, r] of list) { ctx.moveTo(sx + r, sy); ctx.arc(sx, sy, r, 0, TAU); }
        ctx.fill();
        if (pass === '1' && this.marked) { ctx.lineWidth = 1.5; ctx.strokeStyle = INK; ctx.stroke(); }
      }
    }
    ctx.globalAlpha = 1;
    for (const m of [this.selected, this.hover]) {
      if (!m || !this.pos.has(m)) continue;
      const p = this.pos.get(m);
      ctx.beginPath();
      ctx.arc(p.x * k + x, p.y * k + y, this.size(m) + 4, 0, TAU);
      ctx.lineWidth = 2;
      ctx.strokeStyle = INK;
      ctx.stroke();
    }
    if (this.blend === 1) this.labels(ctx, new Set(onScreen), rings);
  }

  labels(ctx, onScreen, rings) {
    const { x, y, k } = this.view;
    const cell = 24;
    const taken = new Set();
    const cells = (bx, by, bw, bh) => {
      const out = [];
      for (let i = Math.floor(bx / cell); i <= Math.floor((bx + bw) / cell); i++) for (let j = Math.floor(by / (cell / 2)); j <= Math.floor((by + bh) / (cell / 2)); j++) out.push(`${i},${j}`);
      return out;
    };
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';

    const put = (m, force) => {
      const p = this.pos.get(m);
      const sx = p.x * k + x, sy = p.y * k + y;
      if (!force && sx > this.w - this.insets.right) return;
      const r = this.size(m);
      const strong = m === this.selected || m === this.hover;
      const px = strong ? 15 : Math.min(15, 11 + Math.sqrt(m.disciples.length) * 0.55);
      ctx.font = `${strong || m.disciples.length > 14 ? 600 : 400} ${px}px ${SANS}`;
      const text = this.label(m);
      const w = ctx.measureText(text).width;
      const dim = this.lit && !this.lit.has(m) && !strong;
      if (dim) return;
      // 바깥쪽 승려는 방사 방향으로 눕혀 써서 이름이 겹치지 않게 한다.
      const radial = p.r > 0 && !m.children.length && !strong && this.layout === 'generation';
      if (radial) {
        const flip = Math.cos(p.a) < 0;
        const ex = sx + Math.cos(p.a) * (r + 4 + w), ey = sy + Math.sin(p.a) * (r + 4 + w);
        const slots = [];
        for (let t = 0; t <= 1.001; t += Math.min(1, 9 / w)) {
          slots.push(`r${Math.round((sx + (ex - sx) * t) / 11)},${Math.round((sy + (ey - sy) * t) / 11)}`);
          slots.push(...cells(sx + (ex - sx) * t - 4, sy + (ey - sy) * t - 5, 8, 10).map((c) => `h${c}`));
        }
        if (slots.some((s) => taken.has(s))) return;
        slots.filter((s) => s[0] === 'r').forEach((s) => taken.add(s));
        slots.filter((s) => s[0] === 'h').forEach((s) => taken.add(`q${s.slice(1)}`));
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(flip ? p.a + Math.PI : p.a);
        ctx.textAlign = flip ? 'right' : 'left';
        this.ink(ctx, text, flip ? -(r + 4) : r + 4, 0, false);
        ctx.restore();
        return;
      }
      const left = sx + r + 5 + w > this.w - this.insets.right;
      const bx = left ? sx - r - 5 - w : sx + r + 5;
      const box = cells(bx - 2, sy - px / 2 - 1, w + 4, px + 2);
      if (!force && box.some((c) => taken.has(`h${c}`) || taken.has(`q${c}`))) return;
      box.forEach((c) => taken.add(`h${c}`));
      ctx.textAlign = 'left';
      this.ink(ctx, text, bx, sy, strong);
    };

    const first = [this.hover, this.selected].filter((m) => m && onScreen.has(m));
    first.forEach((m) => put(m, true));
    const zoom = k / (this.fitScale ?? k);
    let shown = 0;
    const cap = this.w < 600 ? 90 : 240;
    const wanted = (m) => this.lit ? this.lit.has(m) : m.descendantCount * zoom * zoom > 130 || zoom > 6;
    for (const m of this.byWeight) {
      if (shown > cap) break;
      if (!onScreen.has(m) || first.includes(m) || !wanted(m)) continue;
      put(m, false);
      shown++;
    }
    // 세대 표시
    ctx.font = `400 11px ${SANS}`;
    ctx.textAlign = 'center';
    let last = -99;
    for (const r of rings) {
      const name = this.ringLabel?.(r.depth);
      const sy = y - r.r * k;
      if (!name || Math.abs(sy - last) < 22 || sy < this.insets.top || r.r === 0) continue;
      last = sy;
      const w = ctx.measureText(name).width;
      ctx.fillStyle = GROUND;
      ctx.fillRect(x - w / 2 - 4, sy - 8, w + 8, 16);
      ctx.fillStyle = '#51635B';
      ctx.fillText(name, x, sy);
    }
  }
  ink(ctx, text, x, y, strong) {
    ctx.lineWidth = strong ? 5 : 3.5;
    ctx.strokeStyle = GROUND;
    ctx.strokeText(text, x, y);
    ctx.fillStyle = INK;
    ctx.fillText(text, x, y);
  }

  /** 지금 보이는 그림을 PNG로. */
  toBlob(caption) {
    const c = document.createElement('canvas');
    const scale = Math.max(2, this.dpr);
    const bar = 34;
    c.width = this.w * scale;
    c.height = (this.h + bar) * scale;
    const ctx = c.getContext('2d');
    this.render(ctx, scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.fillStyle = GROUND;
    ctx.fillRect(0, this.h, this.w, bar);
    ctx.fillStyle = INK;
    ctx.font = `400 12px ${SANS}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(caption, 14, this.h + bar / 2, this.w - 28);
    return new Promise((res) => c.toBlob(res, 'image/png'));
  }
}
