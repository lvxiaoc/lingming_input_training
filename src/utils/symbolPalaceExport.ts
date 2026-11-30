import {
  buildSymbolPalaceChamber,
  MUSCLE_SUPER_CLUSTERS,
  SpinePt,
  SymbolFreqTier,
  SymbolPalaceChamberModel,
} from '../data/symbolPalace';
import { ScriptMode } from '../data/scriptFilter';
import { toSimplifiedUi } from '../data/uiScript';

export const SYMBOL_POSTER_W = 3508;
export const SYMBOL_POSTER_H = 2480;

export interface SymbolAtlasRenderOptions {
  scriptMode: ScriptMode;
  isWash: boolean;
  showCodes: boolean;
  showFingerVector: boolean;
  scale?: number;
}

const DARK_FREQ: Record<SymbolFreqTier, string> = {
  high: '#EEF6F2',
  mid: '#7ED2C6',
  low: '#B99F84',
};

const WASH_FREQ: Record<SymbolFreqTier, string> = {
  high: '#1B2825',
  mid: '#1E7468',
  low: '#86624E',
};

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function sampleCatmullCanvas(pts: SpinePt[], steps = 20): SpinePt[] {
  if (pts.length < 2) return pts;
  const out: SpinePt[] = [];
  const n = pts.length;
  const get = (i: number) => pts[Math.max(0, Math.min(n - 1, i))];
  for (let i = 0; i < n - 1; i++) {
    const p0 = get(i - 1);
    const p1 = get(i);
    const p2 = get(i + 1);
    const p3 = get(i + 2);
    const lim = i === n - 2 ? steps + 1 : steps;
    for (let s = 0; s < lim; s++) {
      const t = s / steps;
      const t2 = t * t;
      const t3 = t2 * t;
      out.push({
        x:
          0.5 *
          (2 * p1.x +
            (-p0.x + p2.x) * t +
            (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
            (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
        y:
          0.5 *
          (2 * p1.y +
            (-p0.y + p2.y) * t +
            (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
            (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
      });
    }
  }
  return out;
}

function drawArrowHead(
  ctx: CanvasRenderingContext2D,
  tipX: number,
  tipY: number,
  ux: number,
  uy: number,
  size: number
) {
  const px = -uy;
  const py = ux;
  const bx = tipX - ux * size;
  const by = tipY - uy * size;
  ctx.beginPath();
  ctx.moveTo(bx + px * size * 0.55, by + py * size * 0.55);
  ctx.lineTo(tipX, tipY);
  ctx.lineTo(bx - px * size * 0.55, by - py * size * 0.55);
  ctx.stroke();
}

function drawSymbolCard(
  ctx: CanvasRenderingContext2D,
  model: SymbolPalaceChamberModel,
  x: number,
  y: number,
  w: number,
  h: number,
  opts: SymbolAtlasRenderOptions
) {
  const { spec, cluster, steps, startPoint, terminalTangent } = model;
  const isWash = opts.isWash;
  const fmt = (s: string) => (opts.scriptMode === 'trad' ? s : toSimplifiedUi(s));
  const accent = isWash ? cluster.washAccentHex : cluster.accentHex;
  const freqPalette = isWash ? WASH_FREQ : DARK_FREQ;

  // Card surface
  ctx.save();
  drawRoundedRect(ctx, x, y, w, h, 18);
  ctx.fillStyle = isWash ? '#FAF9F4' : '#111824';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = isWash ? 'rgba(28,36,33,0.14)' : 'rgba(226,232,240,0.12)';
  ctx.stroke();

  // Top header inside card
  const headH = 62;
  ctx.fillStyle = accent;
  ctx.font = '700 32px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(spec.key.toUpperCase(), x + 22, y + 32);

  ctx.fillStyle = isWash ? '#1C2623' : '#F1F5F9';
  ctx.font = '700 30px "Noto Serif SC", "Noto Serif TC", serif';
  ctx.fillText(`${spec.symbol} ${fmt(spec.name)}`, x + 64, y + 32);

  ctx.fillStyle = isWash ? '#5A6863' : '#8FA0B5';
  ctx.font = '500 20px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'right';
  ctx.fillText(`${fmt(spec.fingerRoute)} · ${steps.length}根`, x + w - 20, y + 32);

  // Subtle divider
  ctx.beginPath();
  ctx.moveTo(x + 18, y + headH);
  ctx.lineTo(x + w - 18, y + headH);
  ctx.strokeStyle = isWash ? 'rgba(28,36,33,0.08)' : 'rgba(226,232,240,0.08)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Square symbol stage inside card
  const footH = 44;
  const availW = w - 24;
  const availH = h - headH - footH;
  const stageSize = Math.min(availW, availH);
  const sx = x + (w - stageSize) / 2;
  const sy = y + headH + (availH - stageSize) / 2;
  const mapX = (u: number) => sx + (u / 100) * stageSize;
  const mapY = (v: number) => sy + (v / 100) * stageSize;
  const unit = stageSize / 100;

  // Crosshair
  ctx.save();
  ctx.setLineDash([5, 7]);
  ctx.strokeStyle = isWash ? 'rgba(28,36,33,0.07)' : 'rgba(226,232,240,0.06)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(mapX(50), mapY(8));
  ctx.lineTo(mapX(50), mapY(92));
  ctx.moveTo(mapX(8), mapY(50));
  ctx.lineTo(mapX(92), mapY(50));
  ctx.stroke();
  ctx.restore();

  // Monumental standardized focal symbol spine
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const stroke of spec.spineStrokes) {
    const pts = spec.curved ? sampleCatmullCanvas(stroke, 20) : stroke;
    if (pts.length < 2) continue;

    // Broad translucent body
    ctx.beginPath();
    ctx.moveTo(mapX(pts[0].x), mapY(pts[0].y));
    for (let i = 1; i < pts.length; i++) ctx.lineTo(mapX(pts[i].x), mapY(pts[i].y));
    ctx.strokeStyle = accent;
    ctx.globalAlpha = isWash ? 0.16 : 0.22;
    ctx.lineWidth = 6.0 * unit;
    ctx.stroke();

    // Inner architectural core bone
    ctx.globalAlpha = isWash ? 0.44 : 0.56;
    ctx.lineWidth = 1.45 * unit;
    ctx.stroke();
  }

  // Terminal arrow
  if (spec.terminalArrow && terminalTangent) {
    ctx.strokeStyle = accent;
    ctx.globalAlpha = isWash ? 0.55 : 0.68;
    ctx.lineWidth = 1.7 * unit;
    drawArrowHead(
      ctx,
      mapX(terminalTangent.tip.x),
      mapY(terminalTangent.tip.y),
      terminalTangent.ux,
      terminalTangent.uy,
      5.8 * unit
    );
  }

  // Flanking beads for V
  if (spec.accentBeads) {
    for (const b of spec.accentBeads) {
      ctx.fillStyle = accent;
      ctx.globalAlpha = isWash ? 0.16 : 0.22;
      ctx.beginPath();
      ctx.arc(mapX(b.x), mapY(b.y), 4.0 * unit, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = isWash ? 0.58 : 0.72;
      ctx.beginPath();
      ctx.arc(mapX(b.x), mapY(b.y), 1.8 * unit, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Shock arc for T/Y
  if (spec.shockArc) {
    ctx.strokeStyle = accent;
    ctx.globalAlpha = isWash ? 0.48 : 0.6;
    ctx.lineWidth = 1.3 * unit;
    ctx.beginPath();
    ctx.moveTo(mapX(spec.shockArc.start.x), mapY(spec.shockArc.start.y));
    ctx.quadraticCurveTo(
      mapX(spec.shockArc.ctrl.x),
      mapY(spec.shockArc.ctrl.y),
      mapX(spec.shockArc.end.x),
      mapY(spec.shockArc.end.y)
    );
    ctx.stroke();
  }

  // Secondary micro-trough for J
  if (spec.secondaryTrough && spec.secondaryTrough.length >= 2) {
    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = accent;
    ctx.globalAlpha = isWash ? 0.34 : 0.4;
    ctx.lineWidth = 1.1 * unit;
    ctx.beginPath();
    ctx.moveTo(mapX(spec.secondaryTrough[0].x), mapY(spec.secondaryTrough[0].y));
    for (let i = 1; i < spec.secondaryTrough.length; i++) {
      ctx.lineTo(mapX(spec.secondaryTrough[i].x), mapY(spec.secondaryTrough[i].y));
    }
    ctx.stroke();
    ctx.restore();
  }

  // Start anchor ring
  ctx.strokeStyle = accent;
  ctx.globalAlpha = 0.58;
  ctx.lineWidth = 0.85 * unit;
  ctx.beginPath();
  ctx.arc(mapX(startPoint.x), mapY(startPoint.y), 2.4 * unit, 0, Math.PI * 2);
  ctx.stroke();

  // Finger vector arrow
  if (opts.showFingerVector && spec.vectorArrow) {
    const { from, to } = spec.vectorArrow;
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const len = Math.hypot(dx, dy) || 1;
    ctx.save();
    ctx.setLineDash([5, 4]);
    ctx.strokeStyle = accent;
    ctx.globalAlpha = 0.46;
    ctx.lineWidth = 0.9 * unit;
    ctx.beginPath();
    ctx.moveTo(mapX(from.x), mapY(from.y));
    ctx.lineTo(mapX(to.x), mapY(to.y));
    ctx.stroke();
    ctx.setLineDash([]);
    drawArrowHead(ctx, mapX(to.x), mapY(to.y), dx / len, dy / len, 3.6 * unit);
    ctx.restore();
  }
  ctx.restore();

  // Frequency-ordered radicals
  const bgFill = isWash ? '#FAF9F4' : '#111824';
  for (const step of steps) {
    const px = mapX(step.cx);
    const py = mapY(step.cy);
    const fs = step.glyphSize * 1.12 * unit;

    // Soft local paper cushion
    const grad = ctx.createRadialGradient(px, py, 0, px, py, Math.max(4.5 * unit, fs * 0.78));
    grad.addColorStop(0, bgFill);
    grad.addColorStop(0.65, isWash ? 'rgba(250,249,244,0.68)' : 'rgba(17,24,36,0.72)');
    grad.addColorStop(1, isWash ? 'rgba(250,249,244,0)' : 'rgba(17,24,36,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(px, py, Math.max(4.5 * unit, fs * 0.78), 0, Math.PI * 2);
    ctx.fill();

    // High-freq #1 marker ring
    if (step.freqIndex === 0) {
      ctx.save();
      ctx.strokeStyle = accent;
      ctx.globalAlpha = 0.52;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(px, py, fs * 0.62, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.fillStyle = freqPalette[step.symbolFreqTier];
    ctx.font = `${step.symbolFreqTier === 'high' ? 700 : step.symbolFreqTier === 'mid' ? 600 : 500} ${fs.toFixed(1)}px "Noto Serif SC", "Noto Serif TC", serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(step.char, px, py);

    if (opts.showCodes) {
      ctx.fillStyle = isWash ? '#55625E' : '#8A9BB0';
      ctx.font = `600 ${(2.55 * unit).toFixed(1)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
      ctx.fillText(step.ma.toUpperCase(), px, py + fs * 0.62);
    }
  }

  // Footer muscle cue
  ctx.fillStyle = isWash ? '#475550' : '#94A3B8';
  ctx.font = '500 20px "Noto Sans SC", "Noto Sans TC", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(fmt(spec.muscleCue), x + w / 2, y + h - 22);

  ctx.restore();
}

export function renderSymbolPalacePoster(
  canvas: HTMLCanvasElement,
  opts: SymbolAtlasRenderOptions
) {
  const scale = opts.scale ?? 1;
  const W = Math.round(SYMBOL_POSTER_W * scale);
  const H = Math.round(SYMBOL_POSTER_H * scale);
  canvas.width = W;
  canvas.height = H;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.save();
  ctx.scale(scale, scale);

  const isWash = opts.isWash;
  const fmt = (s: string) => (opts.scriptMode === 'trad' ? s : toSimplifiedUi(s));
  // Background
  ctx.fillStyle = isWash ? '#F3F2EC' : '#090D14';
  ctx.fillRect(0, 0, SYMBOL_POSTER_W, SYMBOL_POSTER_H);

  // Subtle outer frame
  ctx.strokeStyle = isWash ? 'rgba(28,36,33,0.14)' : 'rgba(226,232,240,0.12)';
  ctx.lineWidth = 2;
  ctx.strokeRect(42, 38, SYMBOL_POSTER_W - 84, SYMBOL_POSTER_H - 76);

  // Title Header
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.fillStyle = isWash ? '#192421' : '#F8FAFC';
  ctx.font = '700 54px "Noto Serif SC", "Noto Serif TC", serif';
  ctx.fillText(fmt('靈明二十焦形記憶宮殿總圖'), 78, 114);

  ctx.fillStyle = isWash ? '#556560' : '#94A3B8';
  ctx.font = '500 25px "Noto Sans SC", "Noto Sans TC", sans-serif';
  ctx.fillText(
    fmt('以 20 標準拓撲焦形為主軸 · 按四大肌肉集群排布 · 全部字根依字頻由起筆至收鋒排列'),
    78,
    158
  );

  // Frequency legend on top-right
  const legendItems: Array<{ label: string; color: string }> = [
    { label: fmt('高頻起勢'), color: isWash ? WASH_FREQ.high : DARK_FREQ.high },
    { label: fmt('中頻行筆'), color: isWash ? WASH_FREQ.mid : DARK_FREQ.mid },
    { label: fmt('低頻收尾'), color: isWash ? WASH_FREQ.low : DARK_FREQ.low },
  ];
  let lx = SYMBOL_POSTER_W - 86;
  ctx.font = '600 24px "Noto Sans SC", "Noto Sans TC", sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (let i = legendItems.length - 1; i >= 0; i--) {
    const it = legendItems[i];
    ctx.fillStyle = isWash ? '#465450' : '#CBD5E1';
    ctx.fillText(it.label, lx, 112);
    const tw = ctx.measureText(it.label).width;
    ctx.fillStyle = it.color;
    ctx.beginPath();
    ctx.arc(lx - tw - 18, 112, 9, 0, Math.PI * 2);
    ctx.fill();
    lx -= tw + 64;
  }

  // 4 horizontal cluster strips (6 / 4+mantra / 5 / 5)
  const padX = 78;
  const startY = 192;
  const availW = SYMBOL_POSTER_W - padX * 2;
  const rowGap = 24;
  const rowH = (SYMBOL_POSTER_H - startY - 66 - rowGap * 3) / 4;
  const stripHeaderH = 44;
  const cardH = rowH - stripHeaderH;
  const colGap = 20;
  const sixCardW = (availW - colGap * 5) / 6;

  MUSCLE_SUPER_CLUSTERS.forEach((cluster, rIdx) => {
    const ry = startY + rIdx * (rowH + rowGap);
    const accent = isWash ? cluster.washAccentHex : cluster.accentHex;

    // Strip header
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(padX + 10, ry + 20, 7, 0, Math.PI * 2);
    ctx.fill();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = isWash ? '#1C2623' : '#F1F5F9';
    ctx.font = '700 28px "Noto Serif SC", "Noto Serif TC", serif';
    ctx.fillText(fmt(`集群 ${cluster.order} · ${cluster.title}`), padX + 28, ry + 20);

    ctx.fillStyle = isWash ? '#556560' : '#94A3B8';
    ctx.font = '500 22px "Noto Sans SC", "Noto Sans TC", sans-serif';
    ctx.fillText(fmt(cluster.mantra), padX + 350, ry + 20);

    const cardY = ry + stripHeaderH;
    const keys = cluster.keys;
    const cardW =
      keys.length === 6
        ? sixCardW
        : keys.length === 4
          ? sixCardW
          : (availW - colGap * (keys.length - 1)) / keys.length;

    keys.forEach((k, cIdx) => {
      const cx = padX + cIdx * (cardW + colGap);
      const model = buildSymbolPalaceChamber(k, opts.scriptMode);
      drawSymbolCard(ctx, model, cx, cardY, cardW, cardH, opts);
    });

    // On Row 2 (4 keys), fill the right 2-card slot with the Muscle-Memory Mantra Summary Card
    if (keys.length === 4) {
      const bx = padX + 4 * (cardW + colGap);
      const bw = availW - 4 * (cardW + colGap);
      ctx.save();
      drawRoundedRect(ctx, bx, cardY, bw, cardH, 18);
      ctx.fillStyle = isWash ? '#F4F7F5' : '#0E1522';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = isWash ? 'rgba(13,122,103,0.22)' : 'rgba(67,232,176,0.22)';
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillStyle = isWash ? '#0D7A67' : '#43E8B0';
      ctx.font = '700 30px "Noto Serif SC", "Noto Serif TC", serif';
      ctx.fillText(fmt('閉眼手感總譜 · 20 鍵降維心法'), bx + 36, cardY + 34);

      const lines = [
        '1. 中縫六門跟手走：上推牆 T/Y · 中平拐 G/H · 下八字 B/N',
        '2. 右手一柱掛雙翼：中指 K│ · 左 J┫ · 右 L┣ · 下甩 M㇂',
        '3. 左中天蓋地兜底：蓋 D冂 / 兜 C⊔；左食 R= · F━ · V·↓·',
        '4. 左無名曲穩方折：W∿ / S┻ / X└；雙小指左交 Q✕ 右抱 P⟯',
        '5. 易混切分：斜推 T/Y vs 靜掛 J/L · 左直短按 B vs 右沉鈍甩 M',
      ];
      ctx.fillStyle = isWash ? '#2E3B37' : '#CBD5E1';
      ctx.font = '500 24px "Noto Sans SC", "Noto Sans TC", sans-serif';
      lines.forEach((ln, i) => {
        ctx.fillText(fmt(ln), bx + 36, cardY + 96 + i * 62);
      });
      ctx.restore();
    }
  });

  ctx.restore();
}

export function exportSymbolPalacePosterPng(opts: SymbolAtlasRenderOptions): void {
  const canvas = document.createElement('canvas');
  renderSymbolPalacePoster(canvas, { ...opts, scale: 1 });
  const link = document.createElement('a');
  link.download = `灵明二十焦形记忆宫殿总图_${opts.isWash ? '水墨宣纸' : '玄墨夜练'}.png`;
  link.href = canvas.toDataURL('image/png');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function buildSymbolPalacePrintDataUrl(opts: SymbolAtlasRenderOptions): string {
  const canvas = document.createElement('canvas');
  // Print always looks cleanest on Xuan paper light mode unless user specifically chose dark
  renderSymbolPalacePoster(canvas, { ...opts, scale: 0.8 });
  return canvas.toDataURL('image/png');
}
