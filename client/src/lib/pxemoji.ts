// Hand-crafted 16x16 pixel-art emoji renderer ported from Farming Game (Mochi Meadow)
// and adapted to be 100% React-reconciliation safe.
// Every emoji used in the game has a bespoke 12x12 sprite in pxemojiData.ts
// drawn with a 1px warm dark outline (#3a2630); any unknown emoji falls back
// cleanly to a palette-quantized 16x16 sprite with the same outline.

import { PAL, SPRITES } from './pxemojiData';

export { PAL, SPRITES };

const N = 16;
const OUTLINE: readonly [number, number, number] = [58, 38, 48]; // #3a2630
const cache = new Map<string, HTMLCanvasElement>();
const urlCache = new Map<string, string>();

export const EMO = /(\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic})*)/u;
export const isEmo = (s: string): boolean => /^\p{Extended_Pictographic}/u.test(s);
export const normEmo = (ch: string): string => String(ch).replace(/\uFE0F/g, '');
export const hasSprite = (ch: string): boolean => Boolean(SPRITES[normEmo(ch)]);

// Precomputed RGB list from PAL for fallback quantization
const PAL_RGB: [number, number, number][] = Object.values(PAL).map((hex) => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16),
]);

function nearestPal(r: number, g: number, b: number): [number, number, number] {
  let best = PAL_RGB[0];
  let bestD = 1e9;
  for (let i = 0; i < PAL_RGB.length; i++) {
    const c = PAL_RGB[i];
    const dr = r - c[0];
    const dg = g - c[1];
    const db = b - c[2];
    const d = dr * dr * 2 + dg * dg * 4 + db * db * 3;
    if (d < bestD) {
      bestD = d;
      best = c;
    }
  }
  return best;
}

function drawGrid(grid: readonly string[]): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const g = c.getContext('2d');
  if (!g) return c;
  const h = grid.length;
  const w = grid[0].length;
  const ox = Math.floor((N - w) / 2);
  const oy = Math.floor((N - h) / 2);
  const on = new Uint8Array(N * N);
  for (let y = 0; y < h; y++) {
    const row = grid[y];
    for (let x = 0; x < w; x++) {
      const ch = row[x];
      if (ch === '.' || !PAL[ch]) continue;
      on[(y + oy) * N + (x + ox)] = 1;
    }
  }
  // 1px warm dark outline around sprite
  g.fillStyle = '#3a2630';
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const i = y * N + x;
      if (on[i]) continue;
      if (
        (x > 0 && on[i - 1]) ||
        (x < N - 1 && on[i + 1]) ||
        (y > 0 && on[i - N]) ||
        (y < N - 1 && on[i + N])
      ) {
        g.fillRect(x, y, 1, 1);
      }
    }
  }
  // Fill pixel colors
  for (let y = 0; y < h; y++) {
    const row = grid[y];
    for (let x = 0; x < w; x++) {
      const col = PAL[row[x]];
      if (!col) continue;
      g.fillStyle = col;
      g.fillRect(x + ox, y + oy, 1, 1);
    }
  }
  return c;
}

function drawFallback(ch: string): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const g = c.getContext('2d', { willReadFrequently: true });
  if (!g) return c;
  g.font = `${N - 4}px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(ch, N / 2, N / 2 + 1);
  const img = g.getImageData(0, 0, N, N);
  const a = img.data;
  const on = new Uint8Array(N * N);
  for (let i = 0; i < N * N; i++) {
    on[i] = a[i * 4 + 3] > 100 ? 1 : 0;
    if (on[i]) {
      const [r, gr, b] = nearestPal(a[i * 4], a[i * 4 + 1], a[i * 4 + 2]);
      a[i * 4] = r;
      a[i * 4 + 1] = gr;
      a[i * 4 + 2] = b;
      a[i * 4 + 3] = 255;
    } else {
      a[i * 4 + 3] = 0;
    }
  }
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const i = y * N + x;
      if (on[i]) continue;
      if (
        (x > 0 && on[i - 1]) ||
        (x < N - 1 && on[i + 1]) ||
        (y > 0 && on[i - N]) ||
        (y < N - 1 && on[i + N])
      ) {
        a[i * 4] = OUTLINE[0];
        a[i * 4 + 1] = OUTLINE[1];
        a[i * 4 + 2] = OUTLINE[2];
        a[i * 4 + 3] = 255;
      }
    }
  }
  g.putImageData(img, 0, 0);
  return c;
}

export function pxe(ch: string): HTMLCanvasElement {
  const key = normEmo(ch);
  let c = cache.get(key);
  if (c) return c;
  const grid = SPRITES[key];
  c = grid ? drawGrid(grid) : drawFallback(ch);
  cache.set(key, c);
  return c;
}

export function pxUrl(ch: string): string {
  const key = normEmo(ch);
  let url = urlCache.get(key);
  if (url) return url;
  url = pxe(ch).toDataURL();
  urlCache.set(key, url);
  return url;
}

// Measure & draw single-line text mixed with pixel emoji on a 2D canvas
export function measurePxText(ctx: CanvasRenderingContext2D, text: string, emoSize = 16): number {
  const parts = String(text).split(EMO).filter(Boolean);
  let w = 0;
  for (const p of parts) w += isEmo(p) ? emoSize + 1 : ctx.measureText(p).width;
  return w;
}

export function drawPxText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  emoSize = 16
): void {
  const str = String(text);
  if (!EMO.test(str)) {
    ctx.fillText(str, x, y);
    return;
  }
  const parts = str.split(EMO).filter(Boolean);
  const totalW = measurePxText(ctx, str, emoSize);
  const prevAlign = ctx.textAlign;
  const prevSmooth = ctx.imageSmoothingEnabled;
  let curX = x;
  if (prevAlign === 'center') curX = x - totalW / 2;
  else if (prevAlign === 'right' || prevAlign === 'end') curX = x - totalW;
  ctx.textAlign = 'left';
  ctx.imageSmoothingEnabled = false;
  const imgY = ctx.textBaseline === 'middle' ? y - emoSize / 2 : y - emoSize * 0.82;
  for (const p of parts) {
    if (isEmo(p)) {
      ctx.drawImage(pxe(p), Math.round(curX), Math.round(imgY), emoSize, emoSize);
      curX += emoSize + 1;
    } else {
      ctx.fillText(p, curX, y);
      curX += ctx.measureText(p).width;
    }
  }
  ctx.textAlign = prevAlign;
  ctx.imageSmoothingEnabled = prevSmooth;
}

// React-safe automatic DOM pixel-emoji replacer:
// Never removes or replaces React-owned Text nodes (avoiding NotFoundError on
// React reconciliation). Instead, clears the original Text node in place and
// mounts a tracked sibling <span class="pxe-run" data-no-pxe="1"> right after
// it, keeping flex/grid item counts identical and cleaning up automatically
// whenever React updates or removes the Text node.
const SKIP_TAGS = new Set([
  'SCRIPT',
  'STYLE',
  'TEXTAREA',
  'INPUT',
  'OPTION',
  'TITLE',
  'NOSCRIPT',
  'SVG',
  'CODE',
  'PRE',
]);

const ownedSpan = new WeakMap<Text, HTMLSpanElement>();
const clearedByUs = new WeakSet<Text>();
const generatedNodes = new WeakSet<Node>();

function shouldSkip(node: Node): boolean {
  let p: Node | null = node.parentNode;
  while (p && p.nodeType === 1) {
    const el = p as Element;
    if (SKIP_TAGS.has(el.tagName) || el.hasAttribute('data-no-pxe')) return true;
    p = p.parentNode;
  }
  return false;
}

function cleanupTextNode(tn: Text): void {
  const prev = ownedSpan.get(tn);
  if (prev) {
    prev.remove();
    ownedSpan.delete(tn);
  }
}

function cleanupSubtree(node: Node): void {
  if (node.nodeType === 3) {
    cleanupTextNode(node as Text);
    return;
  }
  if (node.nodeType !== 1) return;
  const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
  let n: Node | null;
  while ((n = walker.nextNode())) {
    cleanupTextNode(n as Text);
  }
}

function renderTextNode(tn: Text): void {
  if (generatedNodes.has(tn)) return;
  cleanupTextNode(tn);
  const val = tn.nodeValue;
  if (!val || !EMO.test(val) || shouldSkip(tn)) return;
  const parent = tn.parentNode;
  if (!parent) return;
  const parts = val.split(EMO);
  if (parts.length <= 1) return;

  const span = document.createElement('span');
  span.className = 'pxe-run';
  span.setAttribute('data-no-pxe', '1');
  generatedNodes.add(span);

  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    if (!part) continue;
    if (i % 2) {
      const img = document.createElement('img');
      img.className = 'pxe';
      img.src = pxUrl(part);
      img.alt = part;
      img.draggable = false;
      span.appendChild(img);
    } else {
      const childText = document.createTextNode(part);
      generatedNodes.add(childText);
      span.appendChild(childText);
    }
  }

  parent.insertBefore(span, tn.nextSibling);
  ownedSpan.set(tn, span);
  clearedByUs.add(tn);
  tn.nodeValue = '';
}

function scanTree(root: Node | null): void {
  if (!root || generatedNodes.has(root)) return;
  if (root.nodeType === 3) {
    renderTextNode(root as Text);
    return;
  }
  if (root.nodeType !== 1 && root.nodeType !== 11) return;
  if (root.nodeType === 1) {
    const el = root as Element;
    if (SKIP_TAGS.has(el.tagName) || el.hasAttribute('data-no-pxe')) return;
  }
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  let n: Node | null;
  while ((n = walker.nextNode())) {
    const tn = n as Text;
    if (!generatedNodes.has(tn) && tn.nodeValue && EMO.test(tn.nodeValue)) {
      nodes.push(tn);
    }
  }
  for (const tn of nodes) renderTextNode(tn);
}

let observerInstalled = false;
export function installPixelEmojiDOM(root: HTMLElement | null = typeof document !== 'undefined' ? document.body : null): void {
  if (observerInstalled || typeof document === 'undefined' || !root) return;
  observerInstalled = true;
  scanTree(root);
  const mo = new MutationObserver((records) => {
    for (const r of records) {
      if (r.type === 'characterData') {
        const tn = r.target as Text;
        if (generatedNodes.has(tn)) continue;
        if (tn.nodeValue === '' && clearedByUs.has(tn)) {
          clearedByUs.delete(tn);
          continue;
        }
        clearedByUs.delete(tn);
        renderTextNode(tn);
      } else if (r.type === 'childList') {
        for (const n of r.removedNodes) {
          if (!generatedNodes.has(n)) cleanupSubtree(n);
        }
        for (const n of r.addedNodes) {
          if (!generatedNodes.has(n)) scanTree(n);
        }
      }
    }
  });
  mo.observe(root, { childList: true, characterData: true, subtree: true });
}
