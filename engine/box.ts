// Motion Canvas nodes used by the timeline and the motion components.
//
// `Box` is a Motion Canvas node that understands CSS-style properties: a hidden DOM element lays it out
// (flexbox, padding, text wrapping, the same technique Motion Canvas' own Layout node uses) and the node paints
// background, border, shadows, text, filters and masks on the scene canvas. `css` may be a function: it is
// evaluated every frame, so any property can follow time. Native Motion Canvas nodes (Rect, Txt, Circle, Path…)
// can be placed inside a Box; their origin is the centre of that box.
import { Node, type NodeProps } from '@motion-canvas/2d';
import { DependencyContext, createSignal } from '@motion-canvas/core';
import { loadEmoji, withEmoji } from './fonts';
import { alpha, blurOf, softBlur, paintBackground, parseShadows, rgba, scaleFilter, setShadow, spacing, splitTop } from './css';

/* eslint-disable @typescript-eslint/no-explicit-any */
export type CSS = Partial<Record<keyof CSSStyleDeclaration | 'WebkitTextStroke' | 'WebkitBackgroundClip' | 'backdropFilter', any>> & { [k: string]: any };
export type MaybeFn<T> = T | (() => T);
type Item = string | (() => string | number) | Node;
export type BoxProps = Omit<NodeProps, 'children' | 'opacity' | 'filters'> & {
  css?: MaybeFn<CSS>;
  /** Build nothing / take no space while this returns false. */
  show?: () => boolean;
  /** Custom painting under the children; origin = top-left of the box. */
  draw?: (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
  /** Extra px around the box that `draw` may paint on. */
  bleed?: number;
  /** Inline text run (<span>) inside a parent's text. */
  inline?: boolean;
  children?: any;
};
const unwrap = <T,>(v: MaybeFn<T>): T => (typeof v === 'function' ? (v as () => T)() : v);

const UNITLESS = new Set(['opacity', 'zIndex', 'lineHeight', 'fontWeight', 'flex', 'flexGrow', 'flexShrink', 'order', 'aspectRatio', 'WebkitLineClamp', 'columnCount', 'gridColumn', 'gridRow', 'scale']);
/** Painted by the node itself; the layout element never sees these. */
const PAINT = new Set(['transform', 'transformOrigin', 'opacity', 'filter', 'clipPath', 'background', 'backgroundColor', 'backgroundImage', 'backgroundClip', 'WebkitBackgroundClip',
  'WebkitTextFillColor', 'boxShadow', 'textShadow', 'color', 'mixBlendMode', 'backdropFilter', 'WebkitBackdropFilter', 'maskImage', 'WebkitMaskImage', 'WebkitTextStroke', 'borderRadius',
  'textTransform', 'objectFit', 'objectPosition', 'zIndex', 'pointerEvents', 'willChange', 'backfaceVisibility', 'transformStyle', 'perspective', 'textDecoration', 'borderColor', 'outline']);

type Inherit = { color: string; textShadow: string; textTransform: string; stroke: string };
const ROOT_INHERIT: Inherit = { color: '#000', textShadow: '', textTransform: '', stroke: '' };
type Rect = { x: number; y: number; w: number; h: number };
type Line = { text: string; x: number; y: number; w: number; h: number };
type TextRun = { node: Text; src: string | (() => string | number); shown: string; lines: Line[] };

/* ---------- layout root shared by one stage ---------- */

let layoutHost: HTMLElement | null = null;
/** Hidden element that carries every layout tree. */
export function getLayoutHost() {
  if (!layoutHost?.isConnected) {
    layoutHost = document.createElement('div');
    layoutHost.style.cssText = 'position:absolute;left:0;top:0;width:0;height:0;overflow:hidden;visibility:hidden;pointer-events:none;contain:strict;font:400 16px/normal "Times New Roman",serif,"Noto Color Emoji";color:#000;text-align:left;letter-spacing:normal;text-transform:none;white-space:normal';
    layoutHost.setAttribute('aria-hidden', 'true');
    document.body.prepend(layoutHost);
  }
  return layoutHost;
}

export class Tree {
  dirty = true;
  /** Number of the frame being drawn. */
  frame = 0;
  readonly tick = createSignal(0);
  readonly root: HTMLElement;
  constructor(readonly width: number, readonly height: number) {
    this.root = document.createElement('div');
    this.root.style.cssText = `position:absolute;left:0;top:0;width:${width}px;height:${height}px;box-sizing:content-box`;
    getLayoutHost().append(this.root);
  }
  dispose() { this.root.remove(); }
}

/* ---------- scratch canvases for groups with opacity / filters / masks ---------- */

const pool: HTMLCanvasElement[] = [];
function takeLayer(w: number, h: number): CanvasRenderingContext2D {
  const c = pool.pop() || document.createElement('canvas');
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  const ctx = c.getContext('2d')!;
  ctx.reset();
  return ctx;
}
const giveLayer = (ctx: CanvasRenderingContext2D) => { if (pool.length < 12) pool.push(ctx.canvas); };

/* ---------- what changed since the last frame ----------
 * Canvas painting is by far the most expensive part of a frame (shadows, blurs, photos), and most of a frame is the
 * same as the one before. `Box.stamp` compares every node with its previous frame; subtrees whose content stood still
 * are kept as bitmaps (moving, fading or clipping one only composites it), and a frame with no change isn't drawn. */

/** Counts reads of the time: a `draw` callback that never reads it can't change by itself. */
export const clock = { reads: 0 };
/** Style that applies when the finished content is put on the page; changing it doesn't touch the content. */
const OUTER = new Set(['transform', 'transformOrigin', 'opacity', 'clipPath', 'maskImage', 'WebkitMaskImage', 'mixBlendMode', 'visibility', 'zIndex', 'left', 'right', 'top', 'bottom', 'inset',
  'position', 'margin', 'marginTop', 'marginLeft', 'marginRight', 'marginBottom', 'willChange', 'pointerEvents', 'width', 'height']);
/** These only act through the node's matrix, which is compared by itself. */
const MATRIX = new Set(['transform', 'transformOrigin', 'left', 'right', 'top', 'bottom', 'inset', 'position', 'margin', 'marginTop', 'marginLeft', 'marginRight', 'marginBottom', 'width', 'height', 'willChange', 'pointerEvents']);
/** Springs creep towards their end by thousandths of a px for a long time. Differences are measured from what was last drawn, so they can't add up. */
const outerSame = (k: string, a: any, b: any) => a === b || MATRIX.has(k) || (k === 'opacity' && Math.abs(Number(a ?? 1) - Number(b ?? 1)) < 0.003);
const drift = (a: DOMMatrix, b: DOMMatrix, w: number, h: number) => Math.max(Math.abs(a.a - b.a) * w, Math.abs(a.b - b.b) * w, Math.abs(a.c - b.c) * h, Math.abs(a.d - b.d) * h, Math.abs(a.e - b.e), Math.abs(a.f - b.f));
/** 0 same, 1 only OUTER properties differ, 2 content differs. */
function styleDiff(a: CSS, b: CSS): 0 | 1 | 2 {
  if (a === b) return 0;
  let d: 0 | 1 = 0;
  for (const k in a) if (a[k] !== b[k]) { if (!OUTER.has(k)) return 2; if (!outerSame(k, a[k], b[k])) d = 1; }
  for (const k in b) if (!(k in a) && b[k] != null) { if (!OUTER.has(k)) return 2; if (!outerSame(k, undefined, b[k])) d = 1; }
  return d;
}
type Bitmap = {
  ctx: CanvasRenderingContext2D;
  /** local (centred) px → bitmap px */
  m: DOMMatrix;
  /** device matrix it was drawn for, when it matches the device pixels 1:1 */
  exact: DOMMatrix | null;
  /** covers everything the node paints (not cut at the frame edge) */
  full: boolean;
  scale: number; px: number;
};
const near = (a: number, b: number) => Math.abs(a - b) < 1e-4;
const sameLinear = (a: DOMMatrix, b: DOMMatrix) => near(a.a, b.a) && near(a.b, b.b) && near(a.c, b.c) && near(a.d, b.d);
const whole = (n: number) => near(n, Math.round(n));
/** Bitmaps kept per page; an export runs several pages side by side. */
const MAX_CACHE_PX = 60e6;
let cachePx = 0;
const cached = new Set<Box>();
/** After a frame: free the bitmaps it didn't use. */
export function sweepBitmaps(tree: Tree) { for (const b of cached) b.sweep(tree); }

/* ---------- CSS transform → matrix ---------- */

const num = (v: string, full: number) => (v.trim().endsWith('%') ? (parseFloat(v) / 100) * full : parseFloat(v) || 0);
const ang = (v: string) => { const n = parseFloat(v) || 0; return v.includes('turn') ? n * 360 : v.includes('rad') ? (n * 180) / Math.PI : n; };

/** 3D rotations are flattened to their 2D projection (no perspective foreshortening on canvas 2D). */
export function parseTransform(s: string, w: number, h: number): DOMMatrix {
  const m = new DOMMatrix();
  for (const [, fn, args] of s.matchAll(/([a-zA-Z0-9]+)\(([^)]*)\)/g)) {
    const a = args.split(',');
    switch (fn) {
      case 'translate': m.translateSelf(num(a[0], w), a[1] ? num(a[1], h) : 0); break;
      case 'translate3d': m.translateSelf(num(a[0], w), num(a[1], h)); break;
      case 'translateX': m.translateSelf(num(a[0], w), 0); break;
      case 'translateY': m.translateSelf(0, num(a[0], h)); break;
      case 'scale': m.scaleSelf(parseFloat(a[0]), parseFloat(a[1] ?? a[0])); break;
      case 'scaleX': m.scaleSelf(parseFloat(a[0]), 1); break;
      case 'scaleY': m.scaleSelf(1, parseFloat(a[0])); break;
      case 'rotate': case 'rotateZ': m.rotateSelf(ang(a[0])); break;
      case 'rotateX': m.scaleSelf(1, Math.cos((ang(a[0]) * Math.PI) / 180)); break;
      case 'rotateY': m.scaleSelf(Math.cos((ang(a[0]) * Math.PI) / 180), 1); break;
      case 'skew': m.skewXSelf(ang(a[0])); if (a[1]) m.skewYSelf(ang(a[1])); break;
      case 'skewX': m.skewXSelf(ang(a[0])); break;
      case 'skewY': m.skewYSelf(ang(a[0])); break;
      case 'matrix': m.multiplySelf(new DOMMatrix(a.map(Number))); break;
      default: break;
    }
  }
  return m;
}

function originOf(s: string | undefined, w: number, h: number): [number, number] {
  if (!s) return [w / 2, h / 2];
  const t = s.trim().split(/\s+/);
  const word = (v: string, full: number) => (v === 'left' || v === 'top' ? 0 : v === 'right' || v === 'bottom' ? full : v === 'center' ? full / 2 : num(v, full));
  if (t.length === 1) return t[0] === 'top' || t[0] === 'bottom' ? [w / 2, word(t[0], h)] : [word(t[0], w), h / 2];
  if (/top|bottom/.test(t[0]) || /left|right/.test(t[1])) t.reverse();
  return [word(t[0], w), word(t[1], h)];
}

/** clip-path: inset / circle / ellipse / polygon / path. */
function clipShape(s: string, w: number, h: number): Path2D | null {
  const m = /^(inset|circle|ellipse|polygon|path)\(([\s\S]*)\)$/.exec(s.trim());
  if (!m) return null;
  const p = new Path2D();
  if (m[1] === 'path') return new Path2D(m[2].replace(/^["']|["']$/g, ''));
  if (m[1] === 'polygon') {
    splitTop(m[2]).filter((x) => !/^(nonzero|evenodd)$/.test(x)).forEach((pt, i) => { const [x, y] = pt.split(/\s+/); if (i) p.lineTo(num(x, w), num(y, h)); else p.moveTo(num(x, w), num(y, h)); });
    p.closePath();
    return p;
  }
  if (m[1] === 'inset') {
    const [edges, round] = m[2].split(/\s+round\s+/);
    const e = edges.trim().split(/\s+/);
    const t = num(e[0], h), r = num(e[1] ?? e[0], w), b = num(e[2] ?? e[0], h), l = num(e[3] ?? e[1] ?? e[0], w);
    const cw = Math.max(0, w - l - r), ch = Math.max(0, h - t - b);
    if (round) p.roundRect(l, t, cw, ch, num(round, Math.min(w, h))); else p.rect(l, t, cw, ch);
    return p;
  }
  const [size, at = '50% 50%'] = m[2].split(/\s*\bat\s+/);
  const [cx, cy] = originOf(at, w, h);
  const rs = size.trim().split(/\s+/).filter(Boolean);
  const rx = rs[0] ? num(rs[0], m[1] === 'circle' ? Math.hypot(w, h) / Math.SQRT2 : w) : Math.min(w, h) / 2;
  const ry = m[1] === 'circle' ? rx : num(rs[1] ?? rs[0], h);
  p.ellipse(cx, cy, Math.max(0, rx), Math.max(0, ry), 0, 0, Math.PI * 2);
  return p;
}

type Radii = [number, number][]; // [rx, ry] per corner: tl, tr, br, bl
function radiiOf(v: any, w: number, h: number): Radii | null {
  if (v == null || v === 0 || v === '0') return null;
  const one = (s: string) => { const t = s.trim().split(/\s+/); const pick = [t[0], t[1] ?? t[0], t[2] ?? t[0], t[3] ?? t[1] ?? t[0]]; return pick; };
  const [hx, vy] = String(v).split('/');
  const xs = one(hx).map((s) => num(s, w)), ys = one(vy ?? hx).map((s) => num(s, h));
  const k = Math.min(1, w / Math.max(1e-6, xs[0] + xs[1]), w / Math.max(1e-6, xs[3] + xs[2]), h / Math.max(1e-6, ys[0] + ys[3]), h / Math.max(1e-6, ys[1] + ys[2]));
  return xs.map((x, i) => [Math.max(0, x * k), Math.max(0, ys[i] * k)] as [number, number]);
}
function boxPath(x: number, y: number, w: number, h: number, r: Radii | null, inset = 0): Path2D {
  const p = new Path2D();
  w = Math.max(0, w - inset * 2); h = Math.max(0, h - inset * 2);
  if (!r) p.rect(x + inset, y + inset, w, h);
  else p.roundRect(x + inset, y + inset, w, h, r.map(([rx, ry]) => ({ x: Math.max(0, rx - inset), y: Math.max(0, ry - inset) })));
  return p;
}

const EMPTY: Rect = { x: 0, y: 0, w: 0, h: 0 };
const union = (a: Rect, b: Rect): Rect => {
  if (b.w <= 0 || b.h <= 0) return a;
  if (a.w <= 0 || a.h <= 0) return b;
  const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y);
  return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y };
};
const grow = (r: Rect, n: number): Rect => ({ x: r.x - n, y: r.y - n, w: r.w + n * 2, h: r.h + n * 2 });
const mapRect = (m: DOMMatrix, r: Rect): Rect => {
  const xs: number[] = [], ys: number[] = [];
  for (const [x, y] of [[r.x, r.y], [r.x + r.w, r.y], [r.x, r.y + r.h], [r.x + r.w, r.y + r.h]]) { xs.push(m.a * x + m.c * y + m.e); ys.push(m.b * x + m.d * y + m.f); }
  const x = Math.min(...xs), y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
};

const flat = (c: any, out: Item[] = []): Item[] => {
  if (c == null || c === false || c === true || c === '') return out;
  if (Array.isArray(c)) c.forEach((x) => flat(x, out));
  else out.push(typeof c === 'number' ? String(c) : c);
  return out;
};

export class Box extends Node {
  /** This frame's style. */
  s: CSS = {};
  el!: HTMLElement;
  shown = true;
  /** Layout rectangle in page px. */
  r: Rect = EMPTY;
  private frags: Rect[] = [];
  private cssSrc!: MaybeFn<CSS>;
  private showSrc?: () => boolean;
  private drawSrc?: BoxProps['draw'];
  private bleed = 0;
  private applied: Record<string, any> = {};
  private runs: TextRun[] = [];
  private m = new DOMMatrix();
  private inh: Inherit = ROOT_INHERIT;
  private font = '';
  private spacing = '0px';
  private em = 16;
  protected tree!: Tree;
  private inlineRun = false;
  /** Bumped when a picture or video shows something new. */
  protected media = 0;
  private timed = true; // `draw` reads the time (assumed until it has run once)
  private layoutKey = '';
  private was: { s: CSS; m: DOMMatrix; inh: Inherit; layout: string; media: number; shown: boolean } | null = null;
  /** Frames since the content last changed. */
  private still = 0;
  private costly = false;
  private blends = false; // something inside mixes with what lies behind this node
  private bitmap: Bitmap | null = null;
  private usedAt = -1;
  private device: DOMMatrix | null = null;
  private plate: { key: string; t: DOMMatrix; x: number; y: number; canvas: HTMLCanvasElement } | null = null;
  private plateAt: DOMMatrix | null = null;
  private plating = 0;
  /** Frames in a row this node looked the same to its parent / its own decoration was the same. */
  private calmFor = 0;
  private ownCalm = 0;
  private get calm() { return this.calmFor > 0; }

  constructor({ css, show, draw, bleed, inline, children, ...rest }: BoxProps) {
    super(rest as NodeProps);
    this.cssSrc = css ?? {};
    this.showSrc = show;
    this.drawSrc = draw;
    this.bleed = bleed ?? 0;
    this.inlineRun = !!inline;
    this.el = this.createElement(inline ? 'span' : 'div');
    this.el.style.boxSizing = 'border-box';
    const nodes: Node[] = [];
    for (const it of flat(children)) {
      if (it instanceof Node) { nodes.push(it); if (it instanceof Box) this.el.append(it.el); } else {
        const node = document.createTextNode('');
        this.el.append(node);
        this.runs.push({ node, src: it, shown: '', lines: [] });
      }
    }
    if (nodes.length) this.add(nodes);
  }

  protected createElement(tag: string): HTMLElement { return document.createElement(tag); }
  /** Extra per-frame work of subclasses (media). */
  protected tickMedia() {}
  protected paintMedia(_ctx: CanvasRenderingContext2D, _w: number, _h: number, _clip: Path2D | null) {}

  /** Append a child after construction (used by the timeline's lazily built clips). */
  push(node: Node) { this.add(node); if (node instanceof Box) this.el.append(node.el); if (this.tree) this.tree.dirty = true; }
  drop(node: Node) { if (node instanceof Box) node.el.remove(); node.remove(); node.dispose(); if (this.tree) this.tree.dirty = true; }

  /** Pass 1: evaluate the styles for this frame and hand the layout part to the DOM. */
  update(tree: Tree, inherit: Inherit = ROOT_INHERIT) {
    this.tree = tree;
    const on = this.showSrc ? !!this.showSrc() : true;
    const s = on ? unwrap(this.cssSrc) || {} : this.s;
    this.shown = on && s.display !== 'none';
    if (!this.shown) { this.put('display', 'none'); return; }
    this.s = s;
    this.put('display', s.display ?? '');
    for (const k in s) if (!PAINT.has(k) && k !== 'display') this.put(k, s[k]);
    for (const k in this.applied) if (k !== 'display' && this.applied[k] !== '' && !(k in s)) this.put(k, '');
    this.inh = { color: s.color ?? inherit.color, textShadow: s.textShadow ?? inherit.textShadow, textTransform: s.textTransform ?? inherit.textTransform, stroke: s.WebkitTextStroke ?? inherit.stroke };
    for (const run of this.runs) {
      let t = String(unwrap(run.src as MaybeFn<string | number>) ?? '');
      if (this.inh.textTransform === 'uppercase') t = t.toLocaleUpperCase('vi');
      else if (this.inh.textTransform === 'lowercase') t = t.toLocaleLowerCase('vi');
      if (t !== run.shown) {
        run.shown = t; run.node.data = t; tree.dirty = true;
        const wait = loadEmoji(t);
        if (wait) DependencyContext.collectPromise(wait.then(() => { this.media++; tree.dirty = true; }));
      }
    }
    this.tickMedia();
    for (const c of this.children()) if (c instanceof Box) c.update(tree, this.inh);
  }
  private put(k: string, v: any) {
    const css = v == null || v === false ? '' : typeof v === 'number' && !UNITLESS.has(k) ? `${v}px` : k === 'fontFamily' ? withEmoji(String(v)) : String(v);
    if (this.applied[k] === css) return;
    this.applied[k] = css;
    (this.el.style as any)[k] = css;
    this.tree.dirty = true;
  }

  /** Pass 2: read positions back after the browser laid the tree out. */
  measure() {
    if (!this.shown) return;
    const b = this.el.getBoundingClientRect();
    this.r = { x: b.x, y: b.y, w: b.width, h: b.height };
    if (this.inlineRun) this.frags = [...this.el.getClientRects()].map((f) => ({ x: f.x, y: f.y, w: f.width, h: f.height }));
    if (this.runs.length) {
      const cs = getComputedStyle(this.el);
      this.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      this.spacing = cs.letterSpacing === 'normal' ? '0px' : cs.letterSpacing;
      this.em = parseFloat(cs.fontSize) || 16;
      for (const run of this.runs) run.lines = breakLines(run.node);
    }
    this.layoutKey = `${this.r.w},${this.r.h}|${this.frags.map((f) => `${f.x - this.r.x},${f.y - this.r.y},${f.w}`).join()}|${this.runs.map((n) => n.lines.map((l) => `${l.text}@${l.x - this.r.x},${l.y - this.r.y}`).join()).join()}|${this.font}${this.spacing}`;
    for (const c of this.children()) if (c instanceof Box) c.measure();
  }

  /** Pass 3: matrices (after all rectangles are known). */
  place(parent: Rect | null) {
    if (!this.shown) return;
    const { x, y, w, h } = this.r;
    const m = new DOMMatrix();
    if (parent) m.translateSelf(x + w / 2 - (parent.x + parent.w / 2), y + h / 2 - (parent.y + parent.h / 2));
    if (this.s.transform && this.s.transform !== 'none' && !this.inlineRun) {
      const [ox, oy] = originOf(this.s.transformOrigin, w, h);
      m.translateSelf(ox - w / 2, oy - h / 2).multiplySelf(parseTransform(String(this.s.transform), w, h)).translateSelf(w / 2 - ox, h / 2 - oy);
    }
    this.m = m;
    for (const c of this.children()) if (c instanceof Box) c.place(this.r);
  }

  stamp(): boolean {
    const changed = this.compare();
    this.calmFor = changed ? 0 : this.calmFor + 1;
    return changed;
  }
  /** Pass 4: compare with the previous frame. Returns true when this node will look different to its parent. */
  private compare(): boolean {
    const w = this.was, { s, m } = this;
    if (!this.shown) { const gone = !!w?.shown; if (w) w.shown = false; return gone; }
    const hidden = s.opacity != null && !(Number(s.opacity) > 0);
    if (hidden && w?.shown && w.s.opacity != null && !(Number(w.s.opacity) > 0)) return false;
    const style = w ? styleDiff(s, w.s) : 2;
    let inner = !w || !w.shown || style === 2 || w.layout !== this.layoutKey || w.media !== this.media || (!!this.drawSrc && this.timed)
      || w.inh.color !== this.inh.color || w.inh.textShadow !== this.inh.textShadow || w.inh.stroke !== this.inh.stroke;
    const bg = s.background ?? s.backgroundImage;
    this.costly = !!(s.boxShadow || s.filter || this.drawSrc || this.media || s.WebkitTextStroke || (this.runs.length && this.inh.textShadow) || (bg && String(bg).includes('gradient')));
    this.ownCalm = inner ? 0 : this.ownCalm + 1;
    this.blends = false;
    for (const c of this.children()) {
      if (!(c instanceof Box)) { inner = true; continue; }
      if (c.stamp()) inner = true;
      if (!c.shown) continue;
      const cs = c.s;
      this.costly ||= c.costly;
      this.blends ||= (!!cs.mixBlendMode && cs.mixBlendMode !== 'normal') || !!(cs.backdropFilter ?? cs.WebkitBackdropFilter) || (c.blends && !c.isolated());
    }
    this.still = inner ? 0 : this.still + 1;
    // content changed: the kept bitmap is out of date. (`sweep` alone doesn't catch it: a plate keeps `usedAt` fresh.)
    if (inner) this.freeBitmap();
    const moved = !w || !w.shown || style > 0 || drift(m, w.m, this.r.w, this.r.h) > 0.02;
    if (!inner && !moved) { this.m = w!.m; this.s = w!.s; return false; } // paint (and keep comparing with) what is on screen
    this.was = { s, m, inh: this.inh, layout: this.layoutKey, media: this.media, shown: true };
    return inner || moved;
  }
  private isolated() { const s = this.s; return !!((s.filter && s.filter !== 'none') || (s.maskImage ?? s.WebkitMaskImage) || (s.opacity != null && Number(s.opacity) < 1) || (s.mixBlendMode && s.mixBlendMode !== 'normal') || (s.transform && s.transform !== 'none')); }

  private free() { if (this.bitmap) this.freeBitmap(); }
  private freeBitmap() { if (!this.bitmap) return; cachePx -= this.bitmap.px; const c = this.bitmap.ctx.canvas; c.width = c.height = 0; this.bitmap = null; if (!this.plate) cached.delete(this); }
  sweep(tree: Tree) { if (this.tree === tree && this.usedAt !== tree.frame) { this.free(); this.freePlate(); } }
  /** Motion Canvas asks for this when it computes world matrices of native child nodes. */
  localToParent(): DOMMatrix { this.tree?.tick(); return this.m; }

  /** Area this node and its children paint on, in local (centred) px. */
  ink(): Rect {
    if (!this.shown) return EMPTY;
    const { w, h } = this.r, s = this.s;
    let out: Rect = { x: -w / 2, y: -h / 2, w, h };
    if (s.overflow === 'visible') out = grow(out, this.bleed || Math.max(w, h) * 0.75 + 40);
    if (this.drawSrc && this.bleed) out = grow(out, this.bleed);
    if (s.boxShadow) for (const sh of parseShadows(s.boxShadow)) if (!sh.inset) out = union(out, grow({ x: -w / 2 + sh.x, y: -h / 2 + sh.y, w, h }, sh.spread + sh.blur * 1.6));
    if (s.overflow === 'hidden' || s.overflow === 'clip') return out;
    if (this.runs.length) {
      let pad = this.em * 0.6;
      for (const sh of parseShadows(this.inh.textShadow)) pad = Math.max(pad, this.em * 0.3 + sh.blur * 1.6 + Math.hypot(sh.x, sh.y));
      for (const run of this.runs) for (const l of run.lines) out = union(out, grow({ x: l.x - this.r.x - w / 2, y: l.y - this.r.y - h / 2, w: l.w, h: l.h }, pad));
    }
    for (const c of this.children()) {
      if (c instanceof Box) {
        if (!c.shown) continue;
        const r = c.ink();
        out = union(out, mapRect(c.m, c.s.filter ? grow(r, blurOf(String(c.s.filter)) * 3 + (/drop-shadow/.test(c.s.filter) ? Math.max(w, h) * 0.25 + 40 : 0)) : r));
      } else {
        const b = (c as any).fullCacheBBox();
        out = union(out, mapRect(c.localToParent(), { x: b.x, y: b.y, w: b.width, h: b.height }));
      }
    }
    return out;
  }

  render(ctx: CanvasRenderingContext2D) {
    if (!this.shown) return;
    const s = this.s;
    const op = s.opacity == null ? 1 : Math.max(0, Math.min(1, Number(s.opacity)));
    if (!(op > 0) || s.visibility === 'hidden') return;
    ctx.save();
    ctx.transform(this.m.a, this.m.b, this.m.c, this.m.d, this.m.e, this.m.f);
    const { w, h } = this.r;
    if (s.clipPath && s.clipPath !== 'none') {
      const p = clipShape(String(s.clipPath), w, h);
      if (p) { ctx.translate(-w / 2, -h / 2); ctx.clip(p); ctx.translate(w / 2, h / 2); }
    }
    const back = s.backdropFilter ?? s.WebkitBackdropFilter;
    if (back && back !== 'none') this.paintBackdrop(ctx, String(back), op);
    const filter = s.filter && s.filter !== 'none' ? String(s.filter) : '';
    const mask = s.maskImage ?? s.WebkitMaskImage;
    const blend = s.mixBlendMode && s.mixBlendMode !== 'normal' ? (String(s.mixBlendMode) as GlobalCompositeOperation) : null;
    const simple = op < 1 && !s.boxShadow && !this.inh.textShadow && this.children().length === 0
      && (this.runs.length ? 1 : 0) + (s.background || s.backgroundColor || s.backgroundImage ? 1 : 0) + (s.border ? 1 : 0) + (this.drawSrc ? 2 : 0) <= 1;
    const apart = this.blends && !!s.transform && s.transform !== 'none'; // as in CSS, a transformed box is a blending group of its own
    if (!filter && !mask && !blend && !apart && (op >= 1 || simple)) {
      ctx.globalAlpha *= op;
      const b = this.still > 0 && this.costly && !this.blends && !this.inlineRun ? this.kept(ctx, ctx.getTransform(), '') : null;
      if (b) { this.put2(ctx, b, ctx.getTransform(), 0, 0); if (b !== this.bitmap) giveLayer(b.ctx); } else this.paint(ctx);
      ctx.restore();
      return;
    }
    // group: draw on a canvas of its own, then composite it in one go
    const t = ctx.getTransform();
    const keep = this.still > 0 && this.costly;
    const bmp = (keep && this.kept(ctx, t, filter)) || this.raster(ctx, t, filter, true);
    if (bmp) {
      ctx.globalAlpha *= op;
      if (blend) ctx.globalCompositeOperation = blend;
      if (mask && mask !== 'none') {
        const box = grow(mapRect(t, this.ink()), 2), x0 = Math.max(0, Math.floor(box.x)), y0 = Math.max(0, Math.floor(box.y));
        const x1 = Math.min(ctx.canvas.width, Math.ceil(box.x + box.w)), y1 = Math.min(ctx.canvas.height, Math.ceil(box.y + box.h));
        if (x1 > x0 && y1 > y0) {
          const layer = takeLayer(x1 - x0, y1 - y0), shape = takeLayer(x1 - x0, y1 - y0);
          const at = new DOMMatrix([t.a, t.b, t.c, t.d, t.e - x0, t.f - y0]);
          this.put2(layer, bmp, at, x0, y0);
          shape.setTransform(at);
          shape.translate(-w / 2, -h / 2);
          const p = new Path2D(); p.rect(0, 0, w, h);
          paintBackground(shape, String(mask), p, 0, 0, w, h);
          layer.setTransform(1, 0, 0, 1, 0, 0);
          layer.globalCompositeOperation = 'destination-in';
          layer.drawImage(shape.canvas, 0, 0);
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          ctx.drawImage(layer.canvas, x0, y0);
          giveLayer(shape); giveLayer(layer);
        }
      } else this.put2(ctx, bmp, t, 0, 0);
      if (bmp !== this.bitmap) giveLayer(bmp.ctx);
    }
    ctx.restore();
  }

  /** Composite a bitmap under device matrix `t` (its origin moved by x0, y0). */
  private put2(ctx: CanvasRenderingContext2D, b: Bitmap, t: DOMMatrix, x0: number, y0: number) {
    const e = b.exact;
    if (e && sameLinear(e, t) && whole(t.e + x0 - e.e) && whole(t.f + y0 - e.f)) {
      // same pixels, possibly moved by whole px: plain copy
      ctx.setTransform(1, 0, 0, 1, Math.round(t.e - b.m.e), Math.round(t.f - b.m.f));
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(b.ctx.canvas, 0, 0);
      ctx.imageSmoothingEnabled = true;
      return;
    }
    ctx.setTransform(t.multiply(b.m.inverse()));
    ctx.imageSmoothingQuality = 'low'; // bilinear: the bitmap already is about as large as it is shown
    ctx.drawImage(b.ctx.canvas, 0, 0);
  }

  /** The bitmap kept for this node, made or renewed when needed; null = not worth keeping. */
  private kept(ctx: CanvasRenderingContext2D, t: DOMMatrix, filter: string): Bitmap | null {
    // squashed to nothing (scale(0) before a pop-in): no pixels to keep, and a bitmap made now would have no usable scale
    if (Math.abs(t.a * t.d - t.b * t.c) < 1e-6) { this.free(); return null; }
    const d = this.device, rest = !!d && sameLinear(d, t) && near(d.e, t.e) && near(d.f, t.f);
    this.device = t;
    this.usedAt = this.tree.frame;
    const b = this.bitmap;
    if (b) {
      if (b.exact && sameLinear(b.exact, t) && whole(t.e - b.exact.e) && whole(t.f - b.exact.f) && (b.full || (near(t.e, b.exact.e) && near(t.f, b.exact.f)))) return b;
      const q = (Math.hypot(t.a, t.b) || 1) / b.scale;
      if (!rest && b.full && q <= 1.02 && q > 0.75) return b;
      this.free();
    }
    // standing still: exactly the pixels a direct paint gives. Moving: a little larger than shown, reused while it moves
    const n = this.raster(ctx, t, filter, rest);
    if (!n) return null;
    if (cachePx + n.px > MAX_CACHE_PX || (!n.exact && !n.full)) return n;
    // the pooled canvas becomes this node's own
    cachePx += n.px;
    this.bitmap = n;
    cached.add(this);
    return n;
  }

  /** Paint content + filter on a separate canvas: `exact` = for the device pixels of `t`, else upright at a rounded-up scale. */
  private raster(ctx: CanvasRenderingContext2D, t: DOMMatrix, filter: string, exact: boolean): Bitmap | null {
    const k = Math.hypot(t.a, t.b) || 1, ink = this.ink();
    let R = t, scale = k;
    if (!exact) {
      scale = 1.1 ** Math.ceil(Math.log(k) / Math.log(1.1) - 1e-6);
      if (ink.w * ink.h * scale * scale > ctx.canvas.width * ctx.canvas.height * 2.5) exact = true; else R = new DOMMatrix([scale, 0, 0, scale, 0, 0]);
    }
    if (exact) scale = k;
    // a wide blur has no fine detail: do it on a smaller canvas
    const soft = filter ? softBlur(filter) * scale : 0, ds = soft >= 8 ? Math.min(8, 2 ** Math.floor(Math.log2(soft / 4))) : 1;
    if (ds > 1) R = new DOMMatrix([1 / ds, 0, 0, 1 / ds, 0, 0]).multiply(R);
    const kr = scale / ds, spread = filter ? blurOf(filter) * 3 * kr + 2 : 0;
    const drop = filter && /drop-shadow/.test(filter) ? 60 * kr : 0;
    const box = grow(mapRect(R, ink), 2 + spread + drop);
    let x0 = Math.floor(box.x), y0 = Math.floor(box.y), x1 = Math.ceil(box.x + box.w), y1 = Math.ceil(box.y + box.h), full = true;
    if (exact) {
      const pad = Math.ceil(spread + drop), W = Math.ceil(ctx.canvas.width / ds) + pad, H = Math.ceil(ctx.canvas.height / ds) + pad;
      if (x0 < -pad || y0 < -pad || x1 > W || y1 > H) { full = false; x0 = Math.max(x0, -pad); y0 = Math.max(y0, -pad); x1 = Math.min(x1, W); y1 = Math.min(y1, H); }
    }
    if (x1 <= x0 || y1 <= y0) return null;
    const m = new DOMMatrix([R.a, R.b, R.c, R.d, R.e - x0, R.f - y0]);
    let layer = takeLayer(x1 - x0, y1 - y0);
    layer.setTransform(m);
    layer.imageSmoothingQuality = 'high';
    this.paint(layer);
    if (filter) {
      const out = takeLayer(x1 - x0, y1 - y0);
      out.filter = scaleFilter(filter, kr);
      out.drawImage(layer.canvas, 0, 0);
      giveLayer(layer);
      layer = out;
    }
    return { ctx: layer, m, exact: exact && ds === 1 ? t : null, full, scale: ds > 1 ? 1e9 : scale, px: (x1 - x0) * (y1 - y0) };
  }

  private paintBackdrop(ctx: CanvasRenderingContext2D, filter: string, op: number) {
    const { w, h } = this.r;
    const t = ctx.getTransform(), k = Math.hypot(t.a, t.b) || 1, pad = Math.ceil(blurOf(filter) * 3 * k);
    const b = grow(mapRect(t, { x: -w / 2, y: -h / 2, w, h }), pad);
    const x = Math.max(0, Math.floor(b.x)), y = Math.max(0, Math.floor(b.y));
    const W = Math.min(ctx.canvas.width, Math.ceil(b.x + b.w)) - x, H = Math.min(ctx.canvas.height, Math.ceil(b.y + b.h)) - y;
    if (W <= 0 || H <= 0) return;
    const layer = takeLayer(W, H);
    layer.drawImage(ctx.canvas, -x, -y);
    ctx.save();
    ctx.clip(boxPath(-w / 2, -h / 2, w, h, radiiOf(this.s.borderRadius, w, h)));
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha *= op;
    ctx.filter = scaleFilter(filter, k);
    ctx.drawImage(layer.canvas, x, y);
    ctx.restore();
    giveLayer(layer);
  }

  private paint(ctx: CanvasRenderingContext2D) {
    const s = this.s, { w, h } = this.r;
    const bg = s.background ?? s.backgroundImage ?? s.backgroundColor;
    const bgText = (s.WebkitBackgroundClip ?? s.backgroundClip) === 'text';
    ctx.save();
    const kids = this.children();
    const z = (n: Node) => (n instanceof Box ? Number(n.s.zIndex) || 0 : 0);
    const order = kids.some((n) => z(n)) ? [...kids].sort((a, b) => z(a) - z(b)) : kids;
    const from = this.paintPlate(ctx, order, bgText);
    if (from > 0) {
      if (s.overflow === 'hidden' || s.overflow === 'clip') { ctx.translate(-w / 2, -h / 2); ctx.clip(boxPath(0, 0, w, h, radiiOf(s.borderRadius, w, h), this.borderWidth())); ctx.translate(w / 2, h / 2); }
      for (let i = from; i < order.length; i++) order[i].render(ctx);
      ctx.restore();
      return;
    }
    ctx.translate(-w / 2, -h / 2);
    if (this.inlineRun) {
      if (bg && !bgText) for (const f of this.frags) {
        const x = f.x - this.r.x, y = f.y - this.r.y;
        paintBackground(ctx, String(bg), boxPath(x, y, f.w, f.h, radiiOf(s.borderRadius, f.w, f.h)), x, y, f.w, f.h);
      }
    } else this.paintDecoration(ctx, bgText ? null : bg, w, h);
    const hide = s.overflow === 'hidden' || s.overflow === 'clip';
    const r = radiiOf(s.borderRadius, w, h);
    this.paintMedia(ctx, w, h, r ? boxPath(0, 0, w, h, r) : null);
    if (hide) ctx.clip(boxPath(0, 0, w, h, r, this.borderWidth()));
    if (this.drawSrc) { const n = clock.reads; this.drawSrc(ctx, w, h); this.timed = clock.reads !== n; }
    if (this.runs.length) {
      if (bgText && bg) this.paintGradientText(ctx, String(bg), w, h); else this.paintText(ctx, this.inh.color, true);
    }
    ctx.translate(w / 2, h / 2);
    if (this.plating) { order.slice(0, this.plating).forEach((c) => c.render(ctx)); } else for (const c of order) c.render(ctx);
    ctx.restore();
  }

  /**
   * Backdrop plate: when only the upper children move, the node's own background and the children below them are one
   * bitmap. Returns how many children it covered (0 = no plate, paint normally).
   */
  private paintPlate(ctx: CanvasRenderingContext2D, order: Node[], bgText: boolean): number {
    if (this.plating || this.inlineRun || this.still > 0 || this.runs.length || this.media || bgText || (this.drawSrc && this.timed)) { if (!this.plating && this.plate) this.freePlate(); return 0; }
    let n = 0, costly = !!(this.s.background || this.s.boxShadow || this.drawSrc) ? 1 : 0;
    while (n < order.length) {
      const c = order[n];
      if (!(c instanceof Box)) break;
      if (c.shown) { const cs = c.s; if (!c.calm || c.blends || cs.backdropFilter || cs.WebkitBackdropFilter || (cs.mixBlendMode && cs.mixBlendMode !== 'normal')) break; costly += c.costly || c.children().length ? 1 : 0; }
      n++;
    }
    const t = ctx.getTransform(), key = `${n}|${ctx.canvas.width}x${ctx.canvas.height}`, p = this.plate;
    const rest = this.plateAt && sameLinear(this.plateAt, t) && near(this.plateAt.e, t.e) && near(this.plateAt.f, t.f);
    this.plateAt = t;
    if (!rest || costly < 2 || !n || n === order.length) { this.freePlate(); return 0; }
    if (p && p.key === key && sameLinear(p.t, t) && near(p.t.e, t.e) && near(p.t.f, t.f) && order.slice(0, n).every((c) => (c as Box).calmFor > 1 || !(c as Box).shown) && this.ownCalm > 1) { this.usedAt = this.tree.frame; ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false; ctx.drawImage(p.canvas, p.x, p.y); ctx.restore(); return n; }
    this.freePlate();
    const { w, h } = this.r;
    let ink = this.s.overflow === 'hidden' ? { x: -w / 2, y: -h / 2, w, h } : this.ink();
    if (this.s.boxShadow) ink = this.ink();
    const b = grow(mapRect(t, ink), 2), x = Math.max(0, Math.floor(b.x)), y = Math.max(0, Math.floor(b.y));
    const W = Math.min(ctx.canvas.width, Math.ceil(b.x + b.w)) - x, H = Math.min(ctx.canvas.height, Math.ceil(b.y + b.h)) - y;
    if (W <= 0 || H <= 0 || cachePx + W * H > MAX_CACHE_PX) return 0;
    const layer = document.createElement('canvas').getContext('2d')!;
    layer.canvas.width = W; layer.canvas.height = H;
    layer.setTransform(t.a, t.b, t.c, t.d, t.e - x, t.f - y);
    this.plating = n;
    try { this.paint(layer); } finally { this.plating = 0; }
    this.plate = { key, t, x, y, canvas: layer.canvas };
    cachePx += W * H;
    cached.add(this);
    this.usedAt = this.tree.frame;
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false; ctx.drawImage(layer.canvas, x, y); ctx.restore();
    return n;
  }
  private freePlate() { const p = this.plate; if (!p) return; cachePx -= p.canvas.width * p.canvas.height; p.canvas.width = p.canvas.height = 0; this.plate = null; if (!this.bitmap) cached.delete(this); }

  private borderWidth() { const b = this.s.border; return b ? parseFloat(String(b)) || 0 : 0; }

  private paintDecoration(ctx: CanvasRenderingContext2D, bg: any, w: number, h: number) {
    const s = this.s;
    const r = radiiOf(s.borderRadius, w, h);
    const shadows = s.boxShadow ? parseShadows(String(s.boxShadow)) : [];
    if (shadows.length) {
      const full = boxPath(0, 0, w, h, r);
      for (let i = shadows.length - 1; i >= 0; i--) {
        const sh = shadows[i];
        if (sh.inset) continue;
        // CSS never paints the shadow under the box itself
        const hole = new Path2D(); hole.rect(-1e4, -1e4, 2e4 + w, 2e4 + h); hole.addPath(full);
        ctx.save();
        ctx.clip(hole, 'evenodd');
        const far = 20000;
        ctx.fillStyle = '#000';
        setShadow(ctx, sh, far);
        const m = ctx.getTransform();
        ctx.setTransform(m.a, m.b, m.c, m.d, m.e - far, m.f);
        ctx.fill(boxPath(0, 0, w, h, r, -sh.spread));
        ctx.restore();
      }
    }
    if (bg) paintBackground(ctx, String(bg), boxPath(0, 0, w, h, r), 0, 0, w, h);
    for (const sh of shadows) {
      if (!sh.inset) continue;
      ctx.save();
      ctx.clip(boxPath(0, 0, w, h, r));
      const ring = new Path2D(); ring.rect(-w - 500, -h - 500, w * 3 + 1000, h * 3 + 1000);
      ring.addPath(boxPath(0, 0, w, h, r, sh.spread));
      ctx.fillStyle = '#000';
      setShadow(ctx, sh, 20000);
      const m = ctx.getTransform();
      ctx.setTransform(m.a, m.b, m.c, m.d, m.e - 20000, m.f);
      ctx.fill(ring, 'evenodd');
      ctx.restore();
    }
    const side = (v: any): [number, string, string] | null => {
      if (!v || v === 'none') return null;
      const [bw, style, ...c] = splitTop(String(v), ' ');
      return parseFloat(bw) > 0 && style !== 'none' ? [parseFloat(bw), style, c.join(' ') || this.inh.color] : null;
    };
    const dash = (style: string, bw: number) => ctx.setLineDash(style === 'dashed' ? [bw * 2.5, bw * 2] : style === 'dotted' ? [0.01, bw * 2] : []);
    const all = side(s.border);
    if (all) {
      const [bw, style, color] = all;
      ctx.save();
      ctx.strokeStyle = s.borderColor || color; ctx.lineWidth = bw; dash(style, bw);
      if (style === 'dotted') ctx.lineCap = 'round';
      ctx.stroke(boxPath(0, 0, w, h, r, bw / 2));
      ctx.restore();
    }
    const edge = (v: any, x: number, y: number, ew: (b: number) => number, eh: (b: number) => number, ox: number, oy: number) => {
      const b = side(v); if (!b) return;
      ctx.save();
      if (r) ctx.clip(boxPath(0, 0, w, h, r));
      ctx.fillStyle = b[2]; ctx.fillRect(x + ox * b[0], y + oy * b[0], ew(b[0]), eh(b[0]));
      ctx.restore();
    };
    edge(s.borderTop, 0, 0, () => w, (b) => b, 0, 0);
    edge(s.borderBottom, 0, h, () => w, (b) => b, 0, -1);
    edge(s.borderLeft, 0, 0, (b) => b, () => h, 0, 0);
    edge(s.borderRight, w, 0, (b) => b, () => h, -1, 0);
    if (s.outline) { const o = side(s.outline); if (o) { ctx.strokeStyle = o[2]; ctx.lineWidth = o[0]; ctx.stroke(boxPath(0, 0, w, h, r, -o[0] / 2)); } }
  }

  private paintGradientText(ctx: CanvasRenderingContext2D, bg: string, w: number, h: number) {
    const t = ctx.getTransform();
    const layer = takeLayer(ctx.canvas.width, ctx.canvas.height);
    layer.setTransform(t);
    this.paintText(layer, '#000', false);
    layer.globalCompositeOperation = 'source-in';
    const pad = this.em * 0.4;
    const p = new Path2D(); p.rect(-pad, -pad, w + pad * 2, h + pad * 2);
    paintBackground(layer, bg, p, 0, 0, w, h);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(layer.canvas, 0, 0);
    ctx.restore();
    giveLayer(layer);
  }

  private paintText(ctx: CanvasRenderingContext2D, color: string, effects: boolean) {
    ctx.font = this.font;
    ctx.letterSpacing = this.spacing;
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';
    ctx.fontKerning = 'normal';
    const asc = ctx.measureText('x').fontBoundingBoxAscent;
    const fill = this.s.WebkitTextFillColor ?? color;
    const each = (fn: (t: string, x: number, y: number) => void) => {
      for (const run of this.runs) for (const l of run.lines) if (l.text) fn(l.text, l.x - this.r.x, l.y - this.r.y + asc);
    };
    if (effects && this.inh.textShadow) {
      const sh = parseShadows(this.inh.textShadow);
      const far = 20000;
      for (let i = sh.length - 1; i >= 0; i--) {
        ctx.save();
        ctx.fillStyle = '#000';
        setShadow(ctx, sh[i], far);
        const m = ctx.getTransform();
        ctx.setTransform(m.a, m.b, m.c, m.d, m.e - far, m.f);
        each((t, x, y) => ctx.fillText(t, x, y));
        ctx.restore();
      }
    }
    if (rgba(fill)[3] > 0) { ctx.fillStyle = fill; each((t, x, y) => ctx.fillText(t, x, y)); }
    if (effects && this.inh.stroke) {
      const [sw, ...c] = splitTop(this.inh.stroke, ' ');
      ctx.lineWidth = parseFloat(sw); ctx.strokeStyle = c.join(' ') || color; ctx.lineJoin = 'round';
      if (ctx.lineWidth > 0) each((t, x, y) => ctx.strokeText(t, x, y));
    }
    if (this.s.textDecoration && this.s.textDecoration !== 'none') {
      ctx.fillStyle = color;
      const through = /line-through/.test(this.s.textDecoration), th = Math.max(1, this.em * 0.06);
      for (const run of this.runs) for (const l of run.lines) if (l.text) ctx.fillRect(l.x - this.r.x, l.y - this.r.y + asc + (through ? -this.em * 0.28 : this.em * 0.1), l.w, th);
    }
  }

  dispose() {
    this.free();
    this.freePlate();
    this.el?.remove();
    super.dispose();
  }
}

/** Where the browser broke one text node into lines. */
function breakLines(node: Text): Line[] {
  const text = node.data;
  if (!text) return [];
  const range = document.createRange();
  range.selectNodeContents(node);
  const whole = range.getClientRects();
  if (!whole.length) return [];
  const pre = /^(pre|pre-wrap|break-spaces)$/.test(getComputedStyle(node.parentElement!).whiteSpace);
  const tidy = (s: string) => s.replace(/[\n\r]/g, pre ? '' : ' ');
  if (whole.length === 1) {
    // a space that ended up at a line break takes no room: the word after it starts the line
    let s = collapse(tidy(text), pre);
    const lead = pre ? 0 : text.length - text.trimStart().length;
    if (lead && lead < text.length) {
      range.setStart(node, 0); range.setEnd(node, lead);
      if (![...range.getClientRects()].some((r) => r.width > 0 && Math.abs(r.top - whole[0].top) < 1)) s = s.trimStart();
    }
    return [{ text: s, x: whole[0].x, y: whole[0].y, w: whole[0].width, h: whole[0].height }];
  }
  const lines: Line[] = [];
  const add = (from: number, to: number) => {
    range.setStart(node, from); range.setEnd(node, to);
    const rects = [...range.getClientRects()].filter((r) => r.width > 0);
    if (!rects.length) { const last = lines[lines.length - 1]; if (last && !/\n/.test(text.slice(from, to))) last.text += text.slice(from, to); return; }
    if (rects.length > 1 && to - from > 1 && rects.some((r) => Math.abs(r.top - rects[0].top) > 1)) {
      const g = [...new Intl.Segmenter('vi', { granularity: 'grapheme' }).segment(text.slice(from, to))];
      for (const s of g) add(from + s.index, from + s.index + s.segment.length);
      return;
    }
    const r = rects[0], last = lines[lines.length - 1];
    if (last && Math.abs(last.y - r.y) < 1) { last.text += text.slice(from, to); last.w = Math.max(last.w, r.x + r.width - last.x); } else lines.push({ text: text.slice(from, to), x: r.x, y: r.y, w: r.width, h: r.height });
  };
  for (const m of text.matchAll(/\s+|\S+/g)) add(m.index!, m.index! + m[0].length);
  return lines.map((l) => ({ ...l, text: collapse(tidy(l.text), pre) })).filter((l) => l.text);
}
const collapse = (s: string, pre: boolean) => (pre ? s : s.replace(/[ \t]+/g, ' '));

/** Full-size absolutely positioned column, the usual root of a scene. */
export class Fill extends Box {
  constructor(p: BoxProps) {
    const src = p.css;
    const base = { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', display: 'flex', flexDirection: 'column' };
    super({ ...p, css: typeof src === 'function' ? () => ({ ...base, ...(src as () => CSS)() }) : { ...base, ...src } });
  }
}

/* ---------- pictures ---------- */

type Pixels = { src: CanvasImageSource; w: number; h: number } | null;
const pictures = new Map<string, { p: Promise<Pixels>; v?: Pixels }>();
/** Largest side kept in memory; bigger photos are scaled down once instead of on every frame. */
export const MAX_SIDE = 3200;
export function loadPicture(url: string) {
  let e = pictures.get(url);
  if (!e) {
    const img = new Image();
    img.src = url;
    const entry: { p: Promise<Pixels>; v?: Pixels } = {
      p: img.decode().then(async () => {
        const w = img.naturalWidth || 300, h = img.naturalHeight || 150, k = Math.min(1, MAX_SIDE / Math.max(w, h));
        const svg = /\.svg(\?|$)|^data:image\/svg/i.test(url);
        const src: CanvasImageSource = svg ? img : await createImageBitmap(img, { resizeWidth: Math.round(w * k), resizeHeight: Math.round(h * k), resizeQuality: 'high' }).catch(() => img);
        return (entry.v = { src, w, h });
      }).catch(() => { console.warn('image not loaded:', url); return (entry.v = null); }),
    };
    e = entry;
    pictures.set(url, e);
    if (pictures.size > 400) pictures.delete(pictures.keys().next().value!);
  }
  return e;
}

const place = (v: string | undefined, free: number) => { if (!v || v === 'center') return free / 2; if (/^(left|top)$/.test(v)) return 0; if (/^(right|bottom)$/.test(v)) return free; return v.endsWith('%') ? (parseFloat(v) / 100) * free : parseFloat(v); };
function drawFitted(ctx: CanvasRenderingContext2D, src: CanvasImageSource, iw: number, ih: number, w: number, h: number, fit: string, pos: string | undefined, clip: Path2D | null) {
  if (!iw || !ih || !w || !h) return;
  const k = fit === 'contain' ? Math.min(w / iw, h / ih) : fit === 'cover' ? Math.max(w / iw, h / ih) : fit === 'none' ? 1 : 0;
  const dw = k ? iw * k : w, dh = k ? ih * k : h;
  let [px, py] = String(pos || 'center center').split(/\s+/);
  if (/top|bottom/.test(px)) { py = px; px = 'center'; }
  ctx.save();
  if (clip) ctx.clip(clip); else if (dw > w + 0.5 || dh > h + 0.5) { ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.clip(); }
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src, place(px, w - dw), place(py, h - dh), dw, dh);
  ctx.restore();
}

/** An image laid out like <img>: size, objectFit and objectPosition come from `css`. A file that can't be loaded paints nothing. */
export class Picture extends Box {
  private url!: MaybeFn<string | undefined>;
  private cur = '';
  private entry?: ReturnType<typeof loadPicture>;
  private last?: Pixels;
  constructor({ src, ...rest }: BoxProps & { src: MaybeFn<string | undefined> }) { super(rest); this.url = src; }
  /** Start fetching before the picture is on screen. */
  preload() { const u = unwrap(this.url); if (u) loadPicture(u); }
  protected createElement() { return document.createElement('canvas'); } // a replaced element: keeps the aspect ratio when only one side is set
  protected tickMedia() {
    const u = unwrap(this.url) || '';
    if (u !== this.cur) { this.cur = u; this.entry = u ? loadPicture(u) : undefined; }
    if (this.entry && this.entry.v === undefined) DependencyContext.collectPromise(this.entry.p);
    const v = this.entry?.v, el = this.el as HTMLCanvasElement;
    if (v !== this.last) { this.last = v; this.media++; }
    const w = v?.w ?? 0, h = v?.h ?? 0;
    if (el.dataset.s !== `${w}x${h}`) { el.dataset.s = `${w}x${h}`; setIntrinsic(el, w, h); this.tree.dirty = true; }
  }
  protected paintMedia(ctx: CanvasRenderingContext2D, w: number, h: number, clip: Path2D | null) {
    const v = this.entry?.v;
    if (v) drawFitted(ctx, v.src, v.w, v.h, w, h, this.s.objectFit || 'fill', this.s.objectPosition, clip);
  }
}
/** Intrinsic size (a canvas without a context allocates no pixels). */
function setIntrinsic(el: HTMLElement, w: number, h: number) { (el as HTMLCanvasElement).width = w; (el as HTMLCanvasElement).height = h; }

/* ---------- video ---------- */

/** How the page wants its videos driven: 'seek' (export: exact frames) or 'play' (preview: real time). */
export const videoMode = {
  mode: 'play' as 'seek' | 'play', playing: false, rate: 1,
  /** Export only: short all-keyframe copies of the parts of each video a scene needs (source seconds) — seeking those is fast and exact. */
  cuts: {} as Record<string, { from: number; to: number; url: string }[]>,
};
const seekTo = (v: HTMLVideoElement, t: number) => new Promise<void>((done) => {
  const end = () => { clearTimeout(timer); v.removeEventListener('seeked', end); v.removeEventListener('error', end); done(); };
  const timer = setTimeout(end, 8000);
  v.addEventListener('seeked', end); v.addEventListener('error', end);
  v.currentTime = t;
});

/** A video laid out like <video>. `at` = source time in seconds for the current frame (sound is mixed elsewhere). */
export class Video extends Box {
  private video!: HTMLVideoElement;
  private atSrc!: () => number;
  private rateSrc: () => number;
  private last = -1;
  private offset = 0;
  private shownAt = '';
  private ready!: Promise<unknown>;
  constructor({ src, at, rate, ...rest }: BoxProps & { src: string; at: () => number; rate?: () => number }) {
    super(rest);
    this.atSrc = at;
    this.rateSrc = rate ?? (() => 1);
    const v = this.video = document.createElement('video');
    v.muted = true; v.playsInline = true; v.preload = 'auto';
    this.ready = new Promise((ok) => { v.addEventListener('loadeddata', ok, { once: true }); v.addEventListener('error', ok, { once: true }); setTimeout(ok, 15000); });
    const cut = videoMode.mode === 'seek' && videoMode.cuts[src]?.find((c) => at() >= c.from - 0.05 && at() <= c.to + 0.05);
    this.offset = cut ? cut.from : 0;
    v.src = cut ? cut.url : src;
  }
  protected createElement() { return document.createElement('canvas'); }
  protected tickMedia() {
    const v = this.video, el = this.el;
    const key = `${v.videoWidth}x${v.videoHeight}`;
    if (el.dataset.s !== key) { el.dataset.s = key; setIntrinsic(el, v.videoWidth, v.videoHeight); this.tree.dirty = true; }
    const t = Math.max(0, Math.min(this.atSrc() - this.offset, (v.duration || 1e9) - 0.001));
    if (videoMode.mode === 'seek') {
      if (v.readyState < 2 && !v.error) { DependencyContext.collectPromise(this.ready.then(() => { this.media++; })); return; }
      if (Math.abs(t - this.last) > 1e-4) { this.last = t; DependencyContext.collectPromise(seekTo(v, t).then(() => { this.media++; })); }
      return;
    }
    const now = `${v.currentTime}|${v.seeking}|${v.readyState > 1}`;
    if (now !== this.shownAt) { this.shownAt = now; this.media++; }
    const want = this.rateSrc() * videoMode.rate;
    if (videoMode.playing && this.atSrc() < (v.duration || 1e9) - 0.05) {
      if (v.playbackRate !== want) try { v.playbackRate = Math.max(0.0625, Math.min(16, want)); } catch { /* unsupported rate */ }
      if (Math.abs(v.currentTime - t) > 0.25) v.currentTime = t;
      if (v.paused) v.play().catch(() => {});
    } else {
      if (!v.paused) v.pause();
      if (Math.abs(v.currentTime - t) > 0.02 && !v.seeking) v.currentTime = t;
    }
  }
  protected paintMedia(ctx: CanvasRenderingContext2D, w: number, h: number, clip: Path2D | null) {
    const v = this.video;
    if (v.readyState >= 2) drawFitted(ctx, v, v.videoWidth, v.videoHeight, w, h, this.s.objectFit || 'fill', this.s.objectPosition, clip);
  }
  /** Preview: true while the browser hasn't got the frame for the playhead yet. */
  get busy() { return !this.video.error && (this.video.seeking || this.video.readyState < 2); }
  dispose() { this.video.pause(); this.video.removeAttribute('src'); this.video.load(); super.dispose(); }
}

/* ---------- vector drawings ---------- */

export type Shape = {
  d?: string; circle?: [number, number, number]; ellipse?: [number, number, number, number]; rect?: [number, number, number, number, number?]; line?: [number, number, number, number]; points?: number[] | string;
  text?: string; at?: [number, number]; font?: string; anchor?: 'left' | 'center' | 'right';
  fill?: string; stroke?: string; width?: number; cap?: CanvasLineCap; join?: CanvasLineJoin; dash?: number[]; dashOffset?: number;
  /** 0..1: draw only this part of the outline (hand-drawn reveal). */
  draw?: number;
  opacity?: number; transform?: string; origin?: [number, number]; blur?: number; children?: Shape[];
};
const paths = new Map<string, { p: Path2D; len?: number }>();
const pathOf = (d: string) => { let e = paths.get(d); if (!e) { if (paths.size > 3000) paths.clear(); e = { p: new Path2D(d) }; paths.set(d, e); } return e; };
export const pathLength = (d: string) => { const e = pathOf(d); if (e.len == null) { const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', d); e.len = p.getTotalLength(); } return e.len; };

export function drawShapes(ctx: CanvasRenderingContext2D, shapes: (Shape | null | false | undefined)[]) {
  for (const s of shapes) {
    if (!s || s.opacity === 0) continue;
    ctx.save();
    if (s.opacity != null) ctx.globalAlpha *= Math.max(0, Math.min(1, s.opacity));
    if (s.transform) {
      const [ox, oy] = s.origin ?? [0, 0];
      ctx.translate(ox, oy); const m = parseTransform(s.transform, 0, 0); ctx.transform(m.a, m.b, m.c, m.d, m.e, m.f); ctx.translate(-ox, -oy);
    }
    if (s.blur) { const m = ctx.getTransform(); ctx.filter = `blur(${s.blur * Math.hypot(m.a, m.b)}px)`; }
    if (s.children) drawShapes(ctx, s.children);
    if (s.text != null) {
      ctx.font = s.font || '16px sans-serif'; ctx.textAlign = s.anchor || 'left'; ctx.textBaseline = 'alphabetic';
      const [x, y] = s.at ?? [0, 0];
      if (s.stroke) { ctx.strokeStyle = s.stroke; ctx.lineWidth = s.width ?? 1; ctx.lineJoin = 'round'; ctx.strokeText(s.text, x, y); }
      if (s.fill !== 'none') { ctx.fillStyle = s.fill || '#000'; ctx.fillText(s.text, x, y); }
      ctx.restore();
      continue;
    }
    let p: Path2D | null = null, len = 0;
    if (s.d) { p = pathOf(s.d).p; if (s.draw != null && s.draw < 1) len = pathLength(s.d); } else {
      p = new Path2D();
      if (s.circle) { const [x, y, r] = s.circle; p.arc(x, y, Math.max(0, r), 0, Math.PI * 2); len = Math.PI * 2 * r; } else if (s.ellipse) { const [x, y, rx, ry] = s.ellipse; p.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), 0, 0, Math.PI * 2); len = Math.PI * (rx + ry); } else if (s.rect) { const [x, y, w, h, r] = s.rect; if (r) p.roundRect(x, y, w, h, r); else p.rect(x, y, w, h); len = 2 * (w + h); } else if (s.line) { p.moveTo(s.line[0], s.line[1]); p.lineTo(s.line[2], s.line[3]); len = Math.hypot(s.line[2] - s.line[0], s.line[3] - s.line[1]); } else if (s.points) {
        const n = typeof s.points === 'string' ? s.points.trim().split(/[\s,]+/).map(Number) : s.points;
        for (let i = 0; i < n.length; i += 2) if (i) p.lineTo(n[i], n[i + 1]); else p.moveTo(n[0], n[1]);
        if (s.fill && s.fill !== 'none') p.closePath();
      } else p = null;
    }
    if (p) {
      if (s.fill && s.fill !== 'none') { ctx.fillStyle = s.fill; ctx.fill(p); }
      if (s.stroke && s.stroke !== 'none' && (s.draw == null || s.draw > 0)) {
        ctx.strokeStyle = s.stroke; ctx.lineWidth = s.width ?? 1; ctx.lineCap = s.cap ?? 'butt'; ctx.lineJoin = s.join ?? 'miter';
        if (s.draw != null && s.draw < 1) ctx.setLineDash([len * s.draw, len * 2]); else if (s.dash) { ctx.setLineDash(s.dash); ctx.lineDashOffset = s.dashOffset ?? 0; }
        ctx.stroke(p);
      }
    }
    ctx.restore();
  }
}

/** Vector drawing in a viewBox; `shapes` is evaluated every frame. */
export class Vector extends Box {
  constructor({ viewBox, shapes, stretch, css, ...rest }: Omit<BoxProps, 'draw'> & { viewBox?: [number, number, number, number]; shapes: MaybeFn<(Shape | null | false | undefined)[]>; stretch?: boolean }) {
    const base = { overflow: 'hidden' };
    super({
      ...rest,
      css: typeof css === 'function' ? () => ({ ...base, ...(css as () => CSS)() }) : { ...base, ...css },
      draw: (ctx, w, h) => {
        ctx.save();
        if (viewBox) {
          const [vx, vy, vw, vh] = viewBox;
          if (stretch) ctx.scale(w / vw, h / vh);
          else { const k = Math.min(w / vw, h / vh); ctx.translate((w - vw * k) / 2, (h - vh * k) / 2); ctx.scale(k, k); }
          ctx.translate(-vx, -vy);
        }
        drawShapes(ctx, unwrap(shapes));
        ctx.restore();
      },
    });
  }
}
export { alpha, spacing };
