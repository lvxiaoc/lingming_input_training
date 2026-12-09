import { jsPDF } from 'jspdf';
import { HUANGTING_CHAR_MAP } from '../data/huangtingjing';
import { loadUserHuangtingOverrides, resolveHuangtingCharInfo } from '../data/huangtingOverrides';
import { LINGMING_SHORT_CODES } from '../data/lingmingShortCodes';
import {
  computeThreeWayBenchmark,
  encodeMirrorFlowRoots,
  formatTranslationArrow,
  formatTranslationVectorLabel,
  getCleanTranslatedRollSlots,
  getMirrorFlowRadicalsBySlot,
  getMirrorFlowShortCodes,
  getMirrorKeyVector,
  MIRROR_FLOW_SLOTS,
  MIRROR_LEFT_KEYS_SET,
  MirrorFlowRadicalInfo,
  MirrorShortCodeItem,
} from '../data/mirrorFlowScheme';
import { EIGHT_FINGERS } from '../data/motorMotifTaxonomy';
import { PALACE_PDF_CHAMBERS } from '../data/palacePdfData';
import { getYuhaoCharRoots } from '../data/somaticA2Scheme';
import { UiScript } from '../data/scriptFilter';
import { uiText } from '../data/uiScript';
import { XRAY_HANZI_BY_CHAR } from '../data/xrayHanziData';

// ==================== A4 PORTRAIT EDITORIAL METRICS (200 DPI LOGICAL CANVAS) ====================

export const T12_A4_W = 1654;
export const T12_A4_H = 2339;

const M_X = 88;
const M_TOP = 84;
const M_BOT = 84;
const CONTENT_W = T12_A4_W - M_X * 2; // 1478

const SERIF_FONT =
  '"Noto Serif SC", "Noto Serif TC", "Songti SC", "STSong", "PingFang SC", "Microsoft YaHei", serif';
const SANS_FONT =
  '"Plus Jakarta Sans", "PingFang SC", "Noto Sans SC", "Microsoft YaHei", sans-serif';
const MONO_FONT = '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace';

// Warm archival white-paper print palette (high legibility on both screen & laser/inkjet print)
const C_PAPER = '#FFFFFF';
const C_TINT = '#F8F7F4';
const C_TINT_WARM = '#FBF7F0';
const C_TINT_PINE = '#F2F8F6';
const C_INK = '#161614';
const C_SUB = '#4A4843';
const C_MUTED = '#76726A';
const C_LINE = '#DDD9D0';
const C_LINE_STRONG = '#B8B2A6';
const C_OCHRE = '#B45309';
const C_OCHRE_BG = '#FEF3E2';
const C_PINE = '#166656';
const C_PINE_BG = '#E6F4F0';
const C_INDIGO = '#3E4F9A';
const C_CRIMSON = '#B23326';
const C_CRIMSON_BG = '#FCECE9';

const PRINT_ROOT_PALETTE = [C_PINE, C_OCHRE, C_INDIGO, C_CRIMSON];

// Supplementary Traditional -> Simplified map for manual-specific terms
const EXTRA_SIMP_MAP: Record<string, string> = {
  夾: '夹',
  戶: '户',
  鬚: '须',
  廳: '厅',
  撕: '撕',
  彎: '弯',
  補: '补',
  鐘: '钟',
  擺: '摆',
  衝: '冲',
  突: '突',
  壓: '压',
  捲: '卷',
  鉤: '钩',
  豎: '竖',
  橫: '横',
  廓: '廓',
  繞: '绕',
  蓋: '盖',
  疊: '叠',
  頂: '顶',
  輔: '辅',
  徑: '径',
  軌: '轨',
  跡: '迹',
  掃: '扫',
  釋: '释',
  顯: '显',
  覽: '览',
  區: '区',
  頁: '页',
  冊: '册',
  檔: '档',
  裡: '里',
  裏: '里',
  脈: '脉',
  鄰: '邻',
  順: '顺',
  暢: '畅',
  嚴: '严',
  禁: '禁',
  擰: '拧',
  挑: '挑',
  頓: '顿',
  潔: '洁',
  淨: '净',
  齊: '齐',
  盤: '盘',
  鍵: '键',
  槽: '槽',
};

function L(text: string, script: UiScript): string {
  if (!text || script === 'trad') return text;
  const base = uiText(text, 'simp').replace(/座标/g, '坐标').replace(/檔案/g, '文件').replace(/资料夹/g, '文件夹').replace(/資料夾/g, '文件夹');
  let out = '';
  for (let i = 0; i < base.length; i++) {
    const ch = base[i];
    out += EXTRA_SIMP_MAP[ch] ?? ch;
  }
  return out;
}

// ==================== PUA VECTOR PATH & HANZI STROKE LOOKUPS ====================

let puaLookupCache: Map<string, { path: string; cx: number; cy: number; r: number }> | null = null;

function getPuaVectorInfo(ch: string) {
  if (!puaLookupCache) {
    puaLookupCache = new Map();
    for (const chamber of Object.values(PALACE_PDF_CHAMBERS)) {
      if (chamber.monument.rawChar && chamber.monument.path) {
        puaLookupCache.set(chamber.monument.rawChar, {
          path: chamber.monument.path,
          cx: chamber.monument.cx,
          cy: chamber.monument.cy,
          r: chamber.monument.r,
        });
      }
      for (const n of chamber.nodes) {
        if (n.rawChar && n.path && !puaLookupCache.has(n.rawChar)) {
          puaLookupCache.set(n.rawChar, {
            path: n.path,
            cx: n.cx,
            cy: n.cy,
            r: n.r,
          });
        }
      }
    }
  }
  return puaLookupCache.get(ch);
}

const PUA_UNICODE_FALLBACK: Record<string, string> = {
  '': '纟',
  '': '衤',
  '': '阝',
  '': '礻',
  '': '钅',
  '': '亻',
  '': '饣',
  '': '忄',
  '': '冫',
  '': '扌',
  '': '刂',
  '': '氵',
  '': '犭',
  '': '讠',
};

function isPuaCodepoint(ch: string): boolean {
  if (!ch) return false;
  const cp = ch.codePointAt(0) ?? 0;
  return cp >= 0xe000 && cp <= 0xf8ff;
}

/**
 * Draws any radical glyph (including all 93 Yuhao PUA glyphs + Ext-B 𠂇)
 * centered at (cx, cy) inside a square box of size `size` with zero tofu boxes.
 */
function drawRadicalGlyph(
  ctx: CanvasRenderingContext2D,
  glyph: string,
  cx: number,
  cy: number,
  size: number,
  color: string,
  weight = 700
): void {
  if (!glyph) return;
  ctx.save();
  ctx.fillStyle = color;

  if (isPuaCodepoint(glyph)) {
    const vec = getPuaVectorInfo(glyph);
    if (vec && vec.path) {
      const half = Math.max(vec.r * 1.24, 3.0);
      const scale = size / (half * 2);
      ctx.translate(cx - vec.cx * scale, cy - vec.cy * scale);
      ctx.scale(scale, scale);
      const p2d = new Path2D(vec.path);
      ctx.fill(p2d);
      ctx.restore();
      return;
    }
    const fb = PUA_UNICODE_FALLBACK[glyph];
    if (fb) {
      ctx.font = `${weight} ${Math.round(size * 0.9)}px ${SERIF_FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(fb, cx, cy + size * 0.04);
      ctx.restore();
      return;
    }
  }

  // Calligraphic fallback for Ext-B 𠂇 if font lacks Ext-B
  if (glyph === '𠂇') {
    const s = size * 0.44;
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(2.2, size * 0.095);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - s * 0.85, cy - s * 0.25);
    ctx.lineTo(cx + s * 0.9, cy - s * 0.35);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx + s * 0.05, cy - s * 0.85);
    ctx.quadraticCurveTo(cx - s * 0.15, cy + s * 0.15, cx - s * 0.8, cy + s * 0.9);
    ctx.stroke();
    ctx.restore();
    return;
  }

  ctx.font = `${weight} ${Math.round(size * 0.9)}px ${SERIF_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(glyph, cx, cy + size * 0.04);
  ctx.restore();
}

let shortCodeMapCache: Map<string, (typeof LINGMING_SHORT_CODES)[number]> | null = null;
function getShortCodeEntry(ch: string) {
  if (!shortCodeMapCache) {
    shortCodeMapCache = new Map(LINGMING_SHORT_CODES.map((s) => [s.char, s]));
  }
  return shortCodeMapCache.get(ch);
}

/**
 * Draws a Color-Ink Hanzi stroke decomposition inside a square Mi-zi-ge box.
 */
function drawColorInkHanzi(
  ctx: CanvasRenderingContext2D,
  ch: string,
  x: number,
  y: number,
  size: number
): void {
  ctx.save();
  // Soft rice-paper Mi-zi-ge frame
  drawRoundedRect(ctx, x, y, size, size, 12);
  ctx.fillStyle = C_TINT;
  ctx.fill();
  ctx.strokeStyle = C_LINE;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Dashed center crosshair
  ctx.save();
  ctx.strokeStyle = 'rgba(22, 22, 20, 0.10)';
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(x + size / 2, y + 6);
  ctx.lineTo(x + size / 2, y + size - 6);
  ctx.moveTo(x + 6, y + size / 2);
  ctx.lineTo(x + size - 6, y + size / 2);
  ctx.stroke();
  ctx.restore();

  let strokes: string[] | undefined;
  let strokeRootIndices: number[] | undefined;

  const lsc = getShortCodeEntry(ch);
  if (lsc?.strokes?.length) {
    strokes = lsc.strokes;
    strokeRootIndices = lsc.strokeRootIndices;
  } else {
    const xray = XRAY_HANZI_BY_CHAR.get(ch);
    if (xray?.strokes?.length) {
      strokes = xray.strokes;
      strokeRootIndices = xray.strokes.map((_, sIdx) =>
        xray.targets.findIndex((tg) => tg.strokeIndices.includes(sIdx))
      );
    } else if (HUANGTING_CHAR_MAP[ch]) {
      const resolved = resolveHuangtingCharInfo(ch, loadUserHuangtingOverrides());
      if (resolved?.strokes?.length) {
        strokes = resolved.strokes;
        strokeRootIndices = resolved.strokeRootIndices;
      }
    }
  }

  if (strokes && strokes.length > 0) {
    const pad = size * 0.08;
    const inner = size - pad * 2;
    const scale = inner / 1024;
    ctx.save();
    ctx.translate(x + pad, y + pad + 900 * scale);
    ctx.scale(scale, -scale);
    for (let i = 0; i < strokes.length; i++) {
      const rIdx = strokeRootIndices?.[i] ?? 0;
      ctx.fillStyle =
        rIdx < 0 ? '#9A968E' : PRINT_ROOT_PALETTE[rIdx % PRINT_ROOT_PALETTE.length];
      ctx.fill(new Path2D(strokes[i]));
    }
    ctx.restore();
  } else {
    ctx.fillStyle = C_INK;
    ctx.font = `700 ${Math.round(size * 0.68)}px ${SERIF_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ch, x + size / 2, y + size / 2 + size * 0.04);
  }

  ctx.restore();
}

// ==================== CANVAS DRAWING PRIMITIVES ====================

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number
): number {
  let cursorY = y;
  const paragraphs = text.split('\n');
  for (const para of paragraphs) {
    let line = '';
    for (let i = 0; i < para.length; i++) {
      const test = line + para[i];
      if (ctx.measureText(test).width > maxWidth && line.length > 0) {
        ctx.fillText(line, x, cursorY);
        line = para[i];
        cursorY += lineHeight;
      } else {
        line = test;
      }
    }
    if (line) {
      ctx.fillText(line, x, cursorY);
      cursorY += lineHeight;
    }
  }
  return cursorY;
}

function drawArrowLine(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string,
  lineWidth = 3,
  headSize = 11
): void {
  const angle = Math.atan2(y2 - y1, x2 - x1);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2 - Math.cos(angle) * (headSize * 0.7), y2 - Math.sin(angle) * (headSize * 0.7));
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(
    x2 - headSize * Math.cos(angle - Math.PI / 6),
    y2 - headSize * Math.sin(angle - Math.PI / 6)
  );
  ctx.lineTo(
    x2 - headSize * Math.cos(angle + Math.PI / 6),
    y2 - headSize * Math.sin(angle + Math.PI / 6)
  );
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawPageChrome(
  ctx: CanvasRenderingContext2D,
  script: UiScript,
  chapterTag: string,
  pageTitle: string,
  pageNum: number,
  totalPages: number,
  isCover = false
): void {
  ctx.fillStyle = C_PAPER;
  ctx.fillRect(0, 0, T12_A4_W, T12_A4_H);

  if (!isCover) {
    // Editorial running header
    ctx.fillStyle = C_MUTED;
    ctx.font = `600 18px ${SANS_FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(L(`平移流 T12 · 完整使用說明書  |  ${chapterTag}`, script), M_X, M_TOP - 18);

    ctx.textAlign = 'right';
    ctx.font = `600 17px ${MONO_FONT}`;
    ctx.fillText(`T12 · 12-SLOT TRANSLATION CANVAS`, T12_A4_W - M_X, M_TOP - 18);

    ctx.strokeStyle = C_LINE;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(M_X, M_TOP - 4);
    ctx.lineTo(T12_A4_W - M_X, M_TOP - 4);
    ctx.stroke();

    // Section headline
    ctx.fillStyle = C_INK;
    ctx.font = `700 40px ${SERIF_FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(L(pageTitle, script), M_X, M_TOP + 50);
  }

  // Footer with hairline + exact page number
  const footY = T12_A4_H - M_BOT + 26;
  ctx.strokeStyle = C_LINE;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(M_X, footY - 28);
  ctx.lineTo(T12_A4_W - M_X, footY - 28);
  ctx.stroke();

  ctx.fillStyle = C_MUTED;
  ctx.font = `500 17px ${SANS_FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(
    L('平移流 T12（24 鍵純平移畫布 · 獨體 3 鍵零重碼 · 0.00% 同指 / 0.00% 剪刀手）', script),
    M_X,
    footY
  );

  ctx.textAlign = 'right';
  ctx.font = `600 18px ${MONO_FONT}`;
  ctx.fillStyle = C_SUB;
  ctx.fillText(L(`第 ${pageNum} / ${totalPages} 頁`, script), T12_A4_W - M_X, footY);
}

// ==================== DYNAMIC MULTI-PAGE BOOK PLAN ====================

export type T12ManualPageKind =
  | { type: 'cover' }
  | { type: 'canvas_layout' }
  | { type: 'gesture_guide' }
  | { type: 'decomp_rules' }
  | { type: 'radical_catalog'; slots: number[]; partIndex: number; partTotal: number }
  | { type: 'short_codes' }
  | { type: 'curriculum' };

export interface T12ManualPageSpec {
  index: number;
  pageNum: number;
  chapterTag: string;
  title: string;
  shortNavTitle: string;
  kind: T12ManualPageKind;
}

const RADICAL_COLS = 4;
const RADICAL_CARD_H = 74;
const RADICAL_CARD_GAP_Y = 8;
const SLOT_HEADER_H = 52;
const SLOT_BLOCK_GAP = 22;
const CATALOG_START_Y = M_TOP + 92;
const CATALOG_MAX_Y = T12_A4_H - M_BOT - 38;

function estimateSlotBlockHeight(slot: number): number {
  const rads = getMirrorFlowRadicalsBySlot(slot);
  const rows = Math.max(1, Math.ceil(rads.length / RADICAL_COLS));
  return SLOT_HEADER_H + rows * RADICAL_CARD_H + (rows - 1) * RADICAL_CARD_GAP_Y + 12;
}

/**
 * Dynamically partitions the 12 slots (338 active Simplified radicals) across A4 pages
 * so no slot is ever clipped or awkwardly split across a page boundary.
 */
function buildRadicalCatalogSlotPages(): number[][] {
  const usableH = CATALOG_MAX_Y - CATALOG_START_Y;
  const groups: number[][] = [];
  let current: number[] = [];
  let usedH = 0;

  for (let slot = 0; slot < MIRROR_FLOW_SLOTS.length; slot++) {
    const h = estimateSlotBlockHeight(slot);
    const gap = current.length > 0 ? SLOT_BLOCK_GAP : 0;
    if (current.length > 0 && usedH + gap + h > usableH) {
      groups.push(current);
      current = [slot];
      usedH = h;
    } else {
      current.push(slot);
      usedH += gap + h;
    }
  }
  if (current.length > 0) {
    groups.push(current);
  }
  return groups;
}

export function buildT12ManualPlan(script: UiScript = 'simp'): T12ManualPageSpec[] {
  const slotGroups = buildRadicalCatalogSlotPages();
  const pages: Array<Omit<T12ManualPageSpec, 'index' | 'pageNum'>> = [
    {
      chapterTag: '第一章 · 總覽',
      title: '平移流 T12 · 完整使用說明書與字根總表',
      shortNavTitle: '封面與三案總覽',
      kind: { type: 'cover' },
    },
    {
      chapterTag: '第二章 · 左右手平移畫布',
      title: '什麼是「左右手平移畫布」？24 鍵全景與 12 槽座標',
      shortNavTitle: '左右手平移畫布',
      kind: { type: 'canvas_layout' },
    },
    {
      chapterTag: '第三章 · 手勢與滾指教學',
      title: '八指分工與「同手平移滾指」肌肉手勢教學',
      shortNavTitle: '滾指手勢教學',
      kind: { type: 'gesture_guide' },
    },
    {
      chapterTag: '第四章 · 拆字與取碼實戰',
      title: '四類結構取碼公式、零空格斷字與 12 字彩墨拆字精講',
      shortNavTitle: '取碼與彩墨拆字',
      kind: { type: 'decomp_rules' },
    },
  ];

  slotGroups.forEach((slots, idx) => {
    const first = MIRROR_FLOW_SLOTS[slots[0]];
    const last = MIRROR_FLOW_SLOTS[slots[slots.length - 1]];
    const rangeTag = `${first.leftKey.toUpperCase()}/${first.rightKey.toUpperCase()}–${last.leftKey.toUpperCase()}/${last.rightKey.toUpperCase()}`;
    pages.push({
      chapterTag: `第五章 · 338 字根總表 (${idx + 1}/${slotGroups.length})`,
      title: `常用簡體 338 活躍字根分布總表 · ${rangeTag}`,
      shortNavTitle: `字根總表 (${rangeTag})`,
      kind: {
        type: 'radical_catalog',
        slots,
        partIndex: idx + 1,
        partTotal: slotGroups.length,
      },
    });
  });

  pages.push({
    chapterTag: '第六章 · 高頻二簡速查',
    title: '140 個無衝突高頻 2 鍵滾指二簡完整速查表（可單頁貼桌邊）',
    shortNavTitle: '140 高頻二簡表',
    kind: { type: 'short_codes' },
  });

  pages.push({
    chapterTag: '第七章 · 7 天訓練與 Rime 安裝',
    title: '7 天肌肉記憶漸進課表、新手 Q&A 與 Rime 安裝三步指南',
    shortNavTitle: '7 天課表與安裝',
    kind: { type: 'curriculum' },
  });

  return pages.map((p, i) => ({
    ...p,
    chapterTag: L(p.chapterTag, script),
    title: L(p.title, script),
    shortNavTitle: L(p.shortNavTitle, script),
    index: i,
    pageNum: i + 1,
  }));
}

// ==================== PAGE 1: COVER & 3-WAY BENCHMARK ====================

function renderCoverPage(
  ctx: CanvasRenderingContext2D,
  script: UiScript,
  plan: T12ManualPageSpec[]
): void {
  drawPageChrome(ctx, script, '', '', 1, plan.length, true);

  const benchStatic = computeThreeWayBenchmark('simp_4651');
  const benchZipf = computeThreeWayBenchmark('freq_weighted');
  const t12 = benchStatic.mirrorFlow;
  const a2 = benchStatic.somaticA2;
  const lm = benchStatic.lingming;
  const t12Z = benchZipf.mirrorFlow;
  const a2Z = benchZipf.somaticA2;
  const lmZ = benchZipf.lingming;

  // Top editorial rule & label
  ctx.fillStyle = C_OCHRE;
  ctx.font = `700 20px ${MONO_FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('TRANSLATION FLOW T12  ·  COMPLETE PRINTABLE MANUAL', M_X, M_TOP + 22);

  ctx.strokeStyle = C_INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(M_X, M_TOP + 42);
  ctx.lineTo(T12_A4_W - M_X, M_TOP + 42);
  ctx.stroke();

  // Main Cover Title
  ctx.fillStyle = C_INK;
  ctx.font = `800 92px ${SERIF_FONT}`;
  ctx.fillText(L('平移流 T12', script), M_X, M_TOP + 152);

  ctx.fillStyle = C_SUB;
  ctx.font = `600 32px ${SERIF_FONT}`;
  ctx.fillText(
    L('12 槽 24 鍵左右平移畫布 · 獨體 3 鍵零重碼全盲打方案', script),
    M_X,
    M_TOP + 214
  );

  ctx.fillStyle = C_MUTED;
  ctx.font = `500 22px ${SANS_FONT}`;
  ctx.fillText(
    L('完整使用說明書 · 左右手概念圖解 · 同手滾指手勢教學 · 338 常用簡體字根總表 · 140 高頻二簡速查', script),
    M_X,
    M_TOP + 258
  );

  // 4 Hero Metrics Cards
  const kpiY = M_TOP + 306;
  const kpiGap = 20;
  const kpiW = (CONTENT_W - kpiGap * 3) / 4;
  const kpiH = 166;
  const kpis = [
    {
      num: '0.00%',
      label: '同指連擊率 (SFB)',
      sub: '全庫 4,651 簡體字零同指跳排',
      accent: C_PINE,
      bg: C_TINT_PINE,
    },
    {
      num: '0.00%',
      label: '跨排剪刀手 (Scissor)',
      sub: '徹底杜絕跨兩排彆扭擰指',
      accent: C_PINE,
      bg: C_TINT_PINE,
    },
    {
      num: '0 / 175',
      label: '獨體字重碼數',
      sub: '獨體 3 鍵全盲打零撞車',
      accent: C_OCHRE,
      bg: C_TINT_WARM,
    },
    {
      num: `${(100 - t12Z.collisionRatePct).toFixed(2)}%`,
      label: '實戰全盲打率',
      sub: `靜態重碼 ${t12.collisionRatePct.toFixed(2)}% · 無空格自動上屏`,
      accent: C_OCHRE,
      bg: C_TINT_WARM,
    },
  ];

  kpis.forEach((k, idx) => {
    const x = M_X + idx * (kpiW + kpiGap);
    drawRoundedRect(ctx, x, kpiY, kpiW, kpiH, 14);
    ctx.fillStyle = k.bg;
    ctx.fill();
    ctx.strokeStyle = C_LINE;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = k.accent;
    ctx.font = `800 46px ${MONO_FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(k.num, x + 24, kpiY + 66);

    ctx.fillStyle = C_INK;
    ctx.font = `700 22px ${SANS_FONT}`;
    ctx.fillText(L(k.label, script), x + 24, kpiY + 108);

    ctx.fillStyle = C_MUTED;
    ctx.font = `500 17px ${SANS_FONT}`;
    ctx.fillText(L(k.sub, script), x + 24, kpiY + 140);
  });

  // Core 3-Principle Philosophy Box
  const philY = kpiY + kpiH + 34;
  drawRoundedRect(ctx, M_X, philY, CONTENT_W, 250, 14);
  ctx.fillStyle = C_TINT;
  ctx.fill();
  ctx.strokeStyle = C_LINE;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = C_INK;
  ctx.font = `700 26px ${SERIF_FONT}`;
  ctx.fillText(L('一分鐘讀懂「平移流 T12」的核心設計哲學', script), M_X + 28, philY + 46);

  const principles = [
    {
      tag: '01',
      title: '上中排右移 +5 平移 · 下排 C/N + V/M 完整保留標點',
      body: '上排 Q–T→Y–P 與中排 A–G→H–; 採純向右平移 +5，下排則以左手 C/V 配右手 N/M（釋放 Z/X 小指同時完整保留 , / . 中文逗句號），字根雙手方向感清晰直覺。',
    },
    {
      tag: '02',
      title: '異手交替續寫，同手滾指斷字',
      body: '寫作全程不需要按空格！只要你在左右手之間來回交替，就是在拼同一個字；一旦同隻手順滑「平移滾指」（或滿 4 鍵），輸入法瞬間識別字界並自動上屏。',
    },
    {
      tag: '03',
      title: '獨體 3 鍵零重碼 + 140 個高頻 2 鍵二簡',
      body: '175 個常用獨體字全部採用 3 鍵零重碼編碼，寫作不看候選框；同時 140 個「2 鍵同手滾指」天然前綴無關，留給「的、一、是、了、我、不、在」等最高頻漢字一滾直出。',
    },
  ];

  let py = philY + 86;
  principles.forEach((p) => {
    ctx.fillStyle = C_OCHRE;
    ctx.font = `700 20px ${MONO_FONT}`;
    ctx.fillText(p.tag, M_X + 28, py);

    ctx.fillStyle = C_INK;
    ctx.font = `700 21px ${SANS_FONT}`;
    ctx.fillText(L(p.title, script), M_X + 70, py);

    ctx.fillStyle = C_SUB;
    ctx.font = `500 18.5px ${SANS_FONT}`;
    drawWrappedText(ctx, L(p.body, script), M_X + 70, py + 28, CONTENT_W - 102, 26);
    py += 58;
  });

  // 3-Way Honest Benchmark Table
  const tblY = philY + 286;
  ctx.fillStyle = C_INK;
  ctx.font = `700 27px ${SERIF_FONT}`;
  ctx.fillText(
    L('三代方案真實跑分對照表（簡體核心 4,651 常用字實測）', script),
    M_X,
    tblY
  );

  const cols = [
    { label: '評測指標', x: M_X + 18, align: 'left' as const },
    { label: '靈明原版 (25 鍵)', x: M_X + 540, align: 'right' as const },
    { label: '肌流 A2 (20 鍵)', x: M_X + 940, align: 'right' as const },
    { label: '平移流 T12 (24 鍵 · 本書)', x: M_X + CONTENT_W - 22, align: 'right' as const },
  ];

  const tHeadY = tblY + 20;
  drawRoundedRect(ctx, M_X, tHeadY, CONTENT_W, 48, 8);
  ctx.fillStyle = C_INK;
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 19px ${SANS_FONT}`;
  cols.forEach((c) => {
    ctx.textAlign = c.align;
    ctx.fillText(L(c.label, script), c.x, tHeadY + 31);
  });

  const rows: Array<[string, string, string, string, boolean]> = [
    [
      '同指連擊率 (SFB)',
      `${lm.sfbPct.toFixed(2)}%`,
      `${a2.sfbPct.toFixed(2)}%`,
      `${t12.sfbPct.toFixed(2)}% (清零)`,
      true,
    ],
    [
      '跨排剪刀手率 (Scissor)',
      `${lm.scissorPct.toFixed(2)}%`,
      `${a2.scissorPct.toFixed(2)}%`,
      `${t12.scissorPct.toFixed(2)}% (清零)`,
      true,
    ],
    [
      '獨體字（1 根）重碼數',
      '10 處',
      '0 處',
      `${t12.soloCollisionCount} / 175 (零重碼)`,
      true,
    ],
    [
      '全庫靜態重碼率 (4,651 字)',
      `${lm.collisionRatePct.toFixed(2)}%`,
      `${a2.collisionRatePct.toFixed(2)}%`,
      `${t12.collisionRatePct.toFixed(2)}%`,
      true,
    ],
    [
      'Zipf 實戰盲打率 (1 - 詞頻重碼)',
      `${(100 - lmZ.collisionRatePct).toFixed(2)}%`,
      `${(100 - a2Z.collisionRatePct).toFixed(2)}%`,
      `${(100 - t12Z.collisionRatePct).toFixed(2)}%`,
      true,
    ],
    [
      'Zipf 加權平均碼長（含無衝突簡碼）',
      `${lmZ.avgCodeLen.toFixed(2)} 鍵/字`,
      `${a2Z.avgCodeLen.toFixed(2)} 鍵/字`,
      `${t12Z.zipfWithNaturalShortsLen.toFixed(2)} 鍵/字`,
      false,
    ],
    [
      '左右手擊鍵平衡（左 : 右）',
      `${lm.leftHandPct.toFixed(1)}% : ${lm.rightHandPct.toFixed(1)}%`,
      `${a2.leftHandPct.toFixed(1)}% : ${a2.rightHandPct.toFixed(1)}%`,
      `${t12.leftHandPct.toFixed(1)}% : ${t12.rightHandPct.toFixed(1)}%`,
      false,
    ],
    [
      '無空格自斷字（純順序約束）',
      '需按空格確認',
      '零空格自動上屏',
      '零空格自動上屏',
      true,
    ],
    [
      '底排雙槽 (C/V · N/M) 與分號 ; 負荷',
      'C/V 不同型 / ; 未用',
      'C/V 不同型 / ; 未用',
      `C ${t12Z.cSharePct.toFixed(1)} · V ${t12Z.vSharePct.toFixed(1)} · N ${t12Z.nSharePct.toFixed(1)} · M ${t12Z.mSharePct.toFixed(1)} · ; ${t12Z.semiSharePct.toFixed(1)}%`,
      false,
    ],
  ];

  const rowH = 44;
  rows.forEach((r, idx) => {
    const ry = tHeadY + 48 + idx * rowH;
    if (idx % 2 === 1) {
      ctx.fillStyle = C_TINT;
      ctx.fillRect(M_X, ry, CONTENT_W, rowH);
    }
    ctx.strokeStyle = C_LINE;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(M_X, ry + rowH);
    ctx.lineTo(M_X + CONTENT_W, ry + rowH);
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = C_INK;
    ctx.font = `600 18.5px ${SANS_FONT}`;
    ctx.fillText(L(r[0], script), cols[0].x, ry + 29);

    ctx.textAlign = 'right';
    ctx.fillStyle = C_MUTED;
    ctx.font = `500 18.5px ${MONO_FONT}`;
    ctx.fillText(L(r[1], script), cols[1].x, ry + 29);
    ctx.fillText(L(r[2], script), cols[2].x, ry + 29);

    ctx.fillStyle = r[4] ? C_PINE : C_INK;
    ctx.font = `700 19px ${MONO_FONT}`;
    ctx.fillText(L(r[3], script), cols[3].x, ry + 29);
  });

  // Table of Contents Box at Bottom of Page 1
  const tocY = tHeadY + 48 + rows.length * rowH + 34;
  const tocH = T12_A4_H - M_BOT - 44 - tocY;
  drawRoundedRect(ctx, M_X, tocY, CONTENT_W, tocH, 14);
  ctx.fillStyle = C_TINT_WARM;
  ctx.fill();
  ctx.strokeStyle = C_LINE;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = C_INK;
  ctx.font = `700 24px ${SERIF_FONT}`;
  ctx.fillText(L(`全書目錄索引（共 ${plan.length} 頁 A4 可直接列印裝訂）`, script), M_X + 28, tocY + 42);

  const halfCount = Math.ceil(plan.length / 2);
  const colW = (CONTENT_W - 84) / 2;
  plan.forEach((p, idx) => {
    const col = idx < halfCount ? 0 : 1;
    const row = idx < halfCount ? idx : idx - halfCount;
    const tx = M_X + 28 + col * (colW + 28);
    const ty = tocY + 82 + row * 38;

    ctx.fillStyle = C_OCHRE;
    ctx.font = `700 17px ${MONO_FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(`P.${String(p.pageNum).padStart(2, '0')}`, tx, ty);

    ctx.fillStyle = C_INK;
    ctx.font = `600 18px ${SANS_FONT}`;
    ctx.fillText(p.shortNavTitle, tx + 64, ty);

    ctx.fillStyle = C_MUTED;
    ctx.font = `500 15.5px ${SANS_FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText(p.chapterTag, tx + colW, ty);
  });
}

// ==================== PAGE 2: 24-KEY TRANSLATIONAL CANVAS & 12-SLOT TABLE ====================

const LEFT_ROWS = [
  ['q', 'w', 'e', 'r', 't'],
  ['a', 's', 'd', 'f', 'g'],
  ['z', 'x', 'c', 'v', 'b'],
];
const RIGHT_ROWS = [
  ['y', 'u', 'i', 'o', 'p'],
  ['h', 'j', 'k', 'l', ';'],
  ['n', 'm', ',', '.', '/'],
];
const RETIRED_SET = new Set(['z', 'x', 'b', ',', '.', '/']);

function getSlotByKey(k: string): number {
  return MIRROR_FLOW_SLOTS.find((s) => s.leftKey === k || s.rightKey === k)?.slot ?? -1;
}

function getFingerShort(k: string): string {
  const v = getMirrorKeyVector(k);
  if (!v) return '';
  return EIGHT_FINGERS.find((f) => f.id === v.fingerId)?.shortLabel ?? '';
}

function renderCanvasLayoutPage(
  ctx: CanvasRenderingContext2D,
  script: UiScript,
  spec: T12ManualPageSpec,
  totalPages: number
): void {
  drawPageChrome(ctx, script, spec.chapterTag, spec.title, spec.pageNum, totalPages);

  // Concept explainer callout
  const expY = M_TOP + 82;
  drawRoundedRect(ctx, M_X, expY, CONTENT_W, 184, 14);
  ctx.fillStyle = C_TINT_PINE;
  ctx.fill();
  ctx.strokeStyle = '#C6DFD8';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = C_PINE;
  ctx.font = `700 22px ${SANS_FONT}`;
  ctx.fillText(
    L('為什麼是「整體向右平移 +5 格」，而不是「左右鏡面翻轉」？', script),
    M_X + 26,
    expY + 42
  );

  ctx.fillStyle = C_INK;
  ctx.font = `500 19px ${SANS_FONT}`;
  drawWrappedText(
    ctx,
    L(
      '如果採用左右鏡面翻轉，左手「偏左的 S」會翻成右手「偏右的 L」，導致字根的左右方向感在雙手間徹底顛倒！\n平移流 T12 把鍵盤分成左右兩張完全相同的 5×3 空間畫布：右手每一個鍵都是左手對應鍵「原封不動向右平移 5 格」（x_R = x_L + 5）。\n因此「最左永遠在 A / H，正中永遠在 D / K，最右永遠在 G / ;」。無論單手哪一側出擊，字根的空間位置與滾指箭頭方向 100% 一致！',
      script
    ),
    M_X + 26,
    expY + 78,
    CONTENT_W - 52,
    31
  );

  // Visual 24-Key Translated Keyboard Diagram
  const kbY = expY + 208;
  const kbH = 516;
  drawRoundedRect(ctx, M_X, kbY, CONTENT_W, kbH, 16);
  ctx.fillStyle = C_TINT;
  ctx.fill();
  ctx.strokeStyle = C_LINE;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Half titles
  const halfW = 630;
  const leftX = M_X + 28;
  const rightX = T12_A4_W - M_X - 28 - halfW;

  ctx.textAlign = 'left';
  ctx.fillStyle = C_PINE;
  ctx.font = `700 22px ${SANS_FONT}`;
  ctx.fillText(L('左手 5×3 基準畫布（12 有效鍵 · 底排 C/V，Z/X/B 空置）', script), leftX, kbY + 42);

  ctx.fillStyle = C_OCHRE;
  ctx.fillText(L('右手 5×3 對應畫布（上中排右移 +5 · 下排 N/M 保留逗句號）', script), rightX, kbY + 42);

  // Center translation badge & 3 parallel arrows
  const midX = (leftX + halfW + rightX) / 2;
  ctx.textAlign = 'center';
  ctx.fillStyle = C_INK;
  ctx.font = `700 17px ${MONO_FONT}`;
  ctx.fillText('+5 COL', midX, kbY + 132);
  ctx.font = `600 16px ${SANS_FONT}`;
  ctx.fillStyle = C_SUB;
  ctx.fillText(L('純平移', script), midX, kbY + 156);

  const keyGap = 10;
  const keyW = (halfW - keyGap * 4) / 5; // 118
  const keyH = 122;
  const startKeyY = kbY + 66;

  [0, 1, 2].forEach((rowIdx) => {
    const ry = startKeyY + rowIdx * (keyH + 14);
    drawArrowLine(ctx, leftX + halfW + 14, ry + keyH / 2, rightX - 14, ry + keyH / 2, C_OCHRE, 3.2, 12);
  });

  const drawKeyBlock = (rows: string[][], baseX: number, side: 'L' | 'R') => {
    rows.forEach((row, rIdx) => {
      row.forEach((k, cIdx) => {
        const kx = baseX + cIdx * (keyW + keyGap);
        const ky = startKeyY + rIdx * (keyH + 14);
        const retired = RETIRED_SET.has(k);

        if (retired) {
          ctx.save();
          drawRoundedRect(ctx, kx, ky, keyW, keyH, 12);
          ctx.fillStyle = '#EFECE6';
          ctx.fill();
          ctx.setLineDash([5, 4]);
          ctx.strokeStyle = '#C7C1B5';
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = '#9D978C';
          ctx.font = `700 22px ${MONO_FONT}`;
          ctx.textAlign = 'center';
          ctx.fillText(k.toUpperCase(), kx + keyW / 2, ky + 56);
          ctx.font = `500 15px ${SANS_FONT}`;
          ctx.fillText(L('空置不用', script), kx + keyW / 2, ky + 88);
          ctx.restore();
          return;
        }

        const slotIdx = getSlotByKey(k);
        const slotSpec = MIRROR_FLOW_SLOTS[slotIdx];
        const rads = getMirrorFlowRadicalsBySlot(slotIdx);
        const leadRad = rads[0]?.root ?? '';
        const isCenter = slotIdx === 7;
        const isHome = rIdx === 1;

        drawRoundedRect(ctx, kx, ky, keyW, keyH, 12);
        ctx.fillStyle = isCenter ? C_OCHRE_BG : isHome ? '#FFFFFF' : '#FAF9F6';
        ctx.fill();
        ctx.strokeStyle = isCenter ? C_OCHRE : isHome ? C_LINE_STRONG : C_LINE;
        ctx.lineWidth = isCenter ? 2.4 : 1.5;
        ctx.stroke();

        // Top row: key letter & slot number
        ctx.textAlign = 'left';
        ctx.fillStyle = side === 'L' ? C_PINE : C_OCHRE;
        ctx.font = `800 23px ${MONO_FONT}`;
        ctx.fillText(k.toUpperCase(), kx + 12, ky + 28);

        ctx.textAlign = 'right';
        ctx.fillStyle = C_MUTED;
        ctx.font = `600 15px ${MONO_FONT}`;
        ctx.fillText(`#${String(slotIdx + 1).padStart(2, '0')}`, kx + keyW - 10, ky + 26);

        // Center representative radical (vector PUA-safe)
        drawRadicalGlyph(ctx, leadRad, kx + keyW / 2, ky + 66, 40, C_INK, 700);

        // Bottom: coordinate label + finger
        ctx.textAlign = 'center';
        ctx.fillStyle = C_SUB;
        ctx.font = `600 14px ${SANS_FONT}`;
        ctx.fillText(L(slotSpec.coordLabel, script), kx + keyW / 2, ky + 109);
      });
    });
  };

  drawKeyBlock(LEFT_ROWS, leftX, 'L');
  drawKeyBlock(RIGHT_ROWS, rightX, 'R');

  // Legend below keyboard
  ctx.textAlign = 'left';
  ctx.fillStyle = C_SUB;
  ctx.font = `600 17px ${SANS_FONT}`;
  ctx.fillText(
    L('★ D / K（#08 正中央）是雙中指原位；下排以 C/N 與 V/M 釋放 Z/X 小指下探，同時 100% 保留逗號 , 與句號 . 標點鍵，中排率達 51.9%。', script),
    leftX,
    kbY + kbH - 18
  );

  // Full 12-Slot Master Reference Table
  const tblY = kbY + kbH + 34;
  ctx.fillStyle = C_INK;
  ctx.font = `700 26px ${SERIF_FONT}`;
  ctx.fillText(L('12 槽平移座標、八指分工與代表字根總覽', script), M_X, tblY);

  const headY = tblY + 18;
  drawRoundedRect(ctx, M_X, headY, CONTENT_W, 44, 8);
  ctx.fillStyle = C_INK;
  ctx.fill();

  const tCols = [
    { label: '槽號', x: M_X + 16 },
    { label: '左鍵→右鍵', x: M_X + 94 },
    { label: '畫布座標', x: M_X + 236 },
    { label: '形意家族', x: M_X + 360 },
    { label: '雙手對應手指', x: M_X + 516 },
    { label: '本槽字根數', x: M_X + 812 },
    { label: '前 6 高頻代表字根', x: M_X + 960 },
  ];

  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 17px ${SANS_FONT}`;
  ctx.textAlign = 'left';
  tCols.forEach((c) => ctx.fillText(L(c.label, script), c.x, headY + 28));

  const rowH = 82;
  MIRROR_FLOW_SLOTS.forEach((s, idx) => {
    const ry = headY + 44 + idx * rowH;
    const rads = getMirrorFlowRadicalsBySlot(s.slot);
    const lCnt = rads.filter((r) => r.startHand === 'L').length;
    const rCnt = rads.filter((r) => r.startHand === 'R').length;

    if (idx % 2 === 1) {
      ctx.fillStyle = C_TINT;
      ctx.fillRect(M_X, ry, CONTENT_W, rowH);
    }
    ctx.strokeStyle = C_LINE;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(M_X, ry + rowH);
    ctx.lineTo(M_X + CONTENT_W, ry + rowH);
    ctx.stroke();

    const midY = ry + 36;
    ctx.textAlign = 'left';
    ctx.fillStyle = C_OCHRE;
    ctx.font = `700 18px ${MONO_FONT}`;
    ctx.fillText(`#${String(s.slot + 1).padStart(2, '0')}`, tCols[0].x, midY);

    ctx.fillStyle = C_INK;
    ctx.font = `800 22px ${MONO_FONT}`;
    ctx.fillText(`${s.leftKey.toUpperCase()} → ${s.rightKey.toUpperCase()}`, tCols[1].x, midY);

    ctx.fillStyle = C_SUB;
    ctx.font = `600 18px ${SANS_FONT}`;
    ctx.fillText(L(s.coordLabel, script), tCols[2].x, midY);

    ctx.fillStyle = C_INK;
    ctx.font = `700 18px ${SANS_FONT}`;
    ctx.fillText(L(s.familyName, script), tCols[3].x, midY);

    ctx.fillStyle = C_SUB;
    ctx.font = `500 17px ${SANS_FONT}`;
    ctx.fillText(
      L(`${getFingerShort(s.leftKey)} → ${getFingerShort(s.rightKey)}`, script),
      tCols[4].x,
      midY
    );

    ctx.fillStyle = C_PINE;
    ctx.font = `700 17px ${MONO_FONT}`;
    ctx.fillText(L(`${rads.length} 根 (L${lCnt}/R${rCnt})`, script), tCols[5].x, midY);

    // Draw top 6 vector radicals cleanly
    const top6 = rads.slice(0, 6);
    top6.forEach((r, rIdx) => {
      drawRadicalGlyph(ctx, r.root, tCols[6].x + 22 + rIdx * 66, ry + 32, 30, C_INK, 700);
    });

    // Second line: concise motion cue
    ctx.fillStyle = C_MUTED;
    ctx.font = `500 15.5px ${SANS_FONT}`;
    ctx.fillText(L(s.motionCue, script), tCols[2].x, ry + 66);
  });
}

// ==================== PAGE 3: EIGHT-FINGER ERGONOMICS & ROLL GESTURE TRAINING ====================

interface GestureDrillCard {
  name: string;
  leftPair: [string, string];
  rightPair: [string, string];
  arrow: string;
  cue: string;
  sampleWords: string;
}

const CORE_GESTURE_DRILLS: GestureDrillCard[] = [
  {
    name: '① 中排右平滾（最順滑內滾）',
    leftPair: ['d', 'f'],
    rightPair: ['k', 'l'],
    arrow: '→ 同排右 1 格',
    cue: '中指輕滾食指 / 中指輕滾無名，像鋼琴連音一樣自然落鍵。',
    sampleWords: '核心手勢 · 高頻收尾',
  },
  {
    name: '② 中排左平滾（經典回勾）',
    leftPair: ['f', 'd'],
    rightPair: ['l', 'k'],
    arrow: '← 同排左 1 格',
    cue: '從橫軸 F/L 輕快向左回勾至正心 D/K，雙手空間方向完全相同。',
    sampleWords: '橫軸字根高頻收尾',
  },
  {
    name: '③ 右上輕挑滾（中排→上排）',
    leftPair: ['s', 'e'],
    rightPair: ['j', 'i'],
    arrow: '↗ 上排右 1 格',
    cue: '偏左中排輕挑中指上排，跨排僅 1 排零剪刀，節奏輕盈俐落。',
    sampleWords: '冠蓋 / 托底常見連滾',
  },
  {
    name: '④ 右下輕沉滾（中排→下排 V/M）',
    leftPair: ['d', 'v'],
    rightPair: ['k', 'm'],
    arrow: '↘ 中排落 V / M',
    cue: '正中 D/K 向 V/M 順勢輕落，既完整保留逗句號，又徹底告別 Z/X 小指拉伸。',
    sampleWords: '正中與下展過渡手勢',
  },
  {
    name: '⑤ 頂排右滑滾（上排平推）',
    leftPair: ['e', 'r'],
    rightPair: ['i', 'o'],
    arrow: '→ 同排右 1 格',
    cue: '雙手上排中指平推至偏右指位，不降落中排一氣呵成。',
    sampleWords: '上排冠蓋收尾手勢',
  },
  {
    name: '⑥ 右緣回心滾（邊緣復位）',
    leftPair: ['g', 'd'],
    rightPair: [';', 'k'],
    arrow: '← 同排左 2 格',
    cue: '由最右緣 G/; 順手帶回正中央 D/K，打完立刻歸位基準鍵！',
    sampleWords: '右緣折拐與分號減負',
  },
];

function drawMiniHalfKeyboard(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  side: 'L' | 'R',
  fromKey: string,
  toKey: string
): void {
  const rows = side === 'L' ? LEFT_ROWS : RIGHT_ROWS;
  const kw = 48;
  const kh = 34;
  const gap = 5;

  let fromCenter: { x: number; y: number } | null = null;
  let toCenter: { x: number; y: number } | null = null;

  rows.forEach((row, rIdx) => {
    row.forEach((k, cIdx) => {
      const kx = x + cIdx * (kw + gap);
      const ky = y + rIdx * (kh + gap);
      const retired = RETIRED_SET.has(k);
      const isFrom = k === fromKey;
      const isTo = k === toKey;

      if (isFrom) fromCenter = { x: kx + kw / 2, y: ky + kh / 2 };
      if (isTo) toCenter = { x: kx + kw / 2, y: ky + kh / 2 };

      drawRoundedRect(ctx, kx, ky, kw, kh, 6);
      if (retired) {
        ctx.fillStyle = '#F2F0EB';
        ctx.fill();
        ctx.strokeStyle = '#DDD9D0';
        ctx.lineWidth = 1;
        ctx.stroke();
      } else if (isFrom) {
        ctx.fillStyle = side === 'L' ? C_PINE : C_OCHRE;
        ctx.fill();
      } else if (isTo) {
        ctx.fillStyle = side === 'L' ? C_PINE_BG : C_OCHRE_BG;
        ctx.fill();
        ctx.strokeStyle = side === 'L' ? C_PINE : C_OCHRE;
        ctx.lineWidth = 2;
        ctx.stroke();
      } else {
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.strokeStyle = C_LINE;
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      if (!retired) {
        ctx.fillStyle = isFrom ? '#FFFFFF' : isTo ? (side === 'L' ? C_PINE : C_OCHRE) : C_SUB;
        ctx.font = `700 15px ${MONO_FONT}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(k.toUpperCase(), kx + kw / 2, ky + kh / 2 + 1);
      }
    });
  });

  if (fromCenter && toCenter) {
    const fc = fromCenter as { x: number; y: number };
    const tc = toCenter as { x: number; y: number };
    drawArrowLine(ctx, fc.x, fc.y, tc.x, tc.y, C_CRIMSON, 3, 10);
  }
}

function renderGestureGuidePage(
  ctx: CanvasRenderingContext2D,
  script: UiScript,
  spec: T12ManualPageSpec,
  totalPages: number
): void {
  drawPageChrome(ctx, script, spec.chapterTag, spec.title, spec.pageNum, totalPages);

  // Top 3 Ergonomic Laws
  const lawY = M_TOP + 82;
  const lawGap = 18;
  const lawW = (CONTENT_W - lawGap * 2) / 3;
  const lawH = 192;

  const laws = [
    {
      badge: '禁令 ① · 0.00% 同指',
      title: '嚴禁同一手指上下跳排',
      desc: '像 D→E、F→R、K→I、L→O 這類同一根手指連按不同排的動作，會打斷打字慣性。T12 編碼表從源頭 100% 剔除全部同指組合！',
      bg: C_CRIMSON_BG,
      border: '#E9C5BF',
      color: C_CRIMSON,
    },
    {
      badge: '禁令 ② · 0.00% 剪刀手',
      title: '嚴禁鄰指跨兩排擰麻花',
      desc: '像 Q→X、W→Z、Y→M 這類從最上排直接跨到最下排的剪刀手最傷手腕。T12 硬性規定同手連擊跨排幅度絕不超過 1 排！',
      bg: C_CRIMSON_BG,
      border: '#E9C5BF',
      color: C_CRIMSON,
    },
    {
      badge: '法則 ③ · 同向平移滾指',
      title: '雙手同向＝零額外記憶',
      desc: '每一次同手收尾滾指，左手與右手的方向向量完全平行（如左 D→F、右 K→L 皆為「→」）。換手打同一個字根，收尾方向絕不反轉！',
      bg: C_TINT_PINE,
      border: '#C2DED6',
      color: C_PINE,
    },
  ];

  laws.forEach((law, idx) => {
    const x = M_X + idx * (lawW + lawGap);
    drawRoundedRect(ctx, x, lawY, lawW, lawH, 14);
    ctx.fillStyle = law.bg;
    ctx.fill();
    ctx.strokeStyle = law.border;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = law.color;
    ctx.font = `700 17px ${SANS_FONT}`;
    ctx.fillText(L(law.badge, script), x + 20, lawY + 34);

    ctx.fillStyle = C_INK;
    ctx.font = `700 22px ${SERIF_FONT}`;
    ctx.fillText(L(law.title, script), x + 20, lawY + 68);

    ctx.fillStyle = C_SUB;
    ctx.font = `500 16.5px ${SANS_FONT}`;
    drawWrappedText(ctx, L(law.desc, script), x + 20, lawY + 102, lawW - 40, 25);
  });

  // 6 Core Muscle-Memory Gesture Drills (2 cols x 3 rows)
  const drillTitleY = lawY + lawH + 40;
  ctx.textAlign = 'left';
  ctx.fillStyle = C_INK;
  ctx.font = `700 26px ${SERIF_FONT}`;
  ctx.fillText(L('六組黃金「雙手同向滾指」肌肉手勢練習圖解（左右手並排對照）', script), M_X, drillTitleY);

  const dGapX = 22;
  const dGapY = 18;
  const dW = (CONTENT_W - dGapX) / 2; // 728
  const dH = 232;
  const dStartY = drillTitleY + 18;

  CORE_GESTURE_DRILLS.forEach((d, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const x = M_X + col * (dW + dGapX);
    const y = dStartY + row * (dH + dGapY);

    drawRoundedRect(ctx, x, y, dW, dH, 14);
    ctx.fillStyle = C_TINT;
    ctx.fill();
    ctx.strokeStyle = C_LINE;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = C_INK;
    ctx.font = `700 20px ${SANS_FONT}`;
    ctx.fillText(L(d.name, script), x + 20, y + 34);

    ctx.textAlign = 'right';
    ctx.fillStyle = C_OCHRE;
    ctx.font = `700 17px ${MONO_FONT}`;
    ctx.fillText(L(d.arrow, script), x + dW - 20, y + 34);

    // Left mini keyboard & right mini keyboard
    const miniY = y + 52;
    drawMiniHalfKeyboard(ctx, x + 22, miniY, 'L', d.leftPair[0], d.leftPair[1]);

    // Center "=" parallel indicator
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = C_OCHRE;
    ctx.font = `800 22px ${MONO_FONT}`;
    ctx.fillText('≡', x + dW / 2, miniY + 56);
    ctx.font = `600 13px ${SANS_FONT}`;
    ctx.fillStyle = C_MUTED;
    ctx.fillText(L('同向', script), x + dW / 2, miniY + 80);

    drawMiniHalfKeyboard(ctx, x + dW - 22 - 260, miniY, 'R', d.rightPair[0], d.rightPair[1]);

    // Bottom cue
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = C_PINE;
    ctx.font = `700 16.5px ${MONO_FONT}`;
    ctx.fillText(
      L(
        `左 ${d.leftPair[0].toUpperCase()}→${d.leftPair[1].toUpperCase()}  /  右 ${d.rightPair[0].toUpperCase()}→${d.rightPair[1].toUpperCase()}`,
        script
      ),
      x + 22,
      y + 190
    );

    ctx.fillStyle = C_SUB;
    ctx.font = `500 16px ${SANS_FONT}`;
    ctx.fillText(L(d.cue, script), x + 22, y + 216);
  });

  // Bottom Complete 12-Slot Clean Translated Roll Matrix
  const matTitleY = dStartY + 3 * dH + 2 * dGapY + 40;
  ctx.textAlign = 'left';
  ctx.fillStyle = C_INK;
  ctx.font = `700 25px ${SERIF_FONT}`;
  ctx.fillText(L('全部 12 槽「雙手 0 同指 · 0 剪刀」合法同向平移滾指全矩陣', script), M_X, matTitleY);

  const mHeadY = matTitleY + 16;
  drawRoundedRect(ctx, M_X, mHeadY, CONTENT_W, 38, 8);
  ctx.fillStyle = C_INK;
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 16px ${SANS_FONT}`;
  ctx.fillText(L('起始槽（左/右）', script), M_X + 16, mHeadY + 25);
  ctx.fillText(L('可合法同向平移滾指的目標槽（左右手方向箭頭完全一致）', script), M_X + 218, mHeadY + 25);

  const mRowH = 44;
  MIRROR_FLOW_SLOTS.forEach((s, idx) => {
    const ry = mHeadY + 38 + idx * mRowH;
    if (idx % 2 === 1) {
      ctx.fillStyle = C_TINT;
      ctx.fillRect(M_X, ry, CONTENT_W, mRowH);
    }
    ctx.strokeStyle = C_LINE;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(M_X, ry + mRowH);
    ctx.lineTo(M_X + CONTENT_W, ry + mRowH);
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = C_INK;
    ctx.font = `700 16.5px ${MONO_FONT}`;
    ctx.fillText(
      `#${String(s.slot + 1).padStart(2, '0')} ${s.leftKey.toUpperCase()}/${s.rightKey.toUpperCase()}`,
      M_X + 16,
      ry + 28
    );

    const targets = getCleanTranslatedRollSlots(s.slot);
    const itemsText = targets
      .map((tId) => {
        const ts = MIRROR_FLOW_SLOTS[tId];
        const arr = formatTranslationArrow(s.slot, tId);
        return `${ts.leftKey.toUpperCase()}/${ts.rightKey.toUpperCase()}${arr}`;
      })
      .join('  ·  ');

    ctx.fillStyle = C_SUB;
    ctx.font = `600 15.5px ${MONO_FONT}`;
    ctx.fillText(itemsText, M_X + 218, ry + 28);
  });
}

// ==================== PAGE 4: 4 RULES + ZERO-SPACE LOGIC + 12 COLOR-INK EXEMPLARS ====================

const MANUAL_COLOR_EXEMPLARS: Array<{ char: string; tag: string; note: string }> = [
  { char: '日', tag: '1 根獨體 · 3 鍵零重碼', note: '起手→異手補拍→同手滾指，另享 2 鍵二簡' },
  { char: '月', tag: '1 根獨體 · 3 鍵零重碼', note: '175 個獨體字全數 0 重碼，寫作不看選框' },
  { char: '心', tag: '1 根獨體 · 3 鍵零重碼', note: '3 鍵獨體徹底與「方」分流，零撞車盲打' },
  { char: '自', tag: '1 根獨體 · 3 鍵零重碼', note: '與「火」完全隔離，同時支援 2 鍵直出' },
  { char: '明', tag: '2 根合體 · 交替收滾', note: '日、月雙根左右接力，第 4 拍平移滾指上屏' },
  { char: '好', tag: '2 根合體 · 交替收滾', note: '女、子交替補拍後同手滾指，高頻享二簡' },
  { char: '和', tag: '2 根合體 · 交替收滾', note: '禾、口左右平移接力，0 同指 0 剪刀手' },
  { char: '灵', tag: '2 根合體 · 交替收滾', note: '彐、火兩根結構，末拍同向滾指瞬間截斷' },
  { char: '清', tag: '3 根合體 · 交替收滾', note: '前三拍 氵⇄青上⇄月 嚴格交替，末拍輕滾' },
  { char: '但', tag: '3 根合體 · 交替收滾', note: '亻⇄日⇄一 三拍交替，第 4 拍滾指無空格' },
  { char: '说', tag: '4 根結構 · 左右全交替', note: '讠⇄丷⇄口⇄儿 滿 4 拍左右鐘擺直接上屏！' },
  { char: '得', tag: '4 根結構 · 左右全交替', note: '彳⇄日⇄一⇄寸 四拍純交替，連尾碼都不用！' },
];

function renderDecompRulesPage(
  ctx: CanvasRenderingContext2D,
  script: UiScript,
  spec: T12ManualPageSpec,
  totalPages: number
): void {
  drawPageChrome(ctx, script, spec.chapterTag, spec.title, spec.pageNum, totalPages);

  // Top Section: 4 Encoding Formulas + 2-Key Short Rule
  const ruleY = M_TOP + 80;
  drawRoundedRect(ctx, M_X, ruleY, CONTENT_W, 434, 14);
  ctx.fillStyle = C_TINT;
  ctx.fill();
  ctx.strokeStyle = C_LINE;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = C_INK;
  ctx.font = `700 24px ${SERIF_FONT}`;
  ctx.fillText(
    L('核心口訣：「左右交替＝繼續拼字，同手平移滾指（或滿 4 鍵）＝立刻自動上屏」', script),
    M_X + 26,
    ruleY + 42
  );

  const formulas = [
    {
      badge: '1 根獨體（3 鍵 · 0 重碼）',
      seq: '起手(H1)  ⇄  異手次槽(H2)  →  同手滾指(H2′)',
      why: '第 3 拍同手滾指瞬間自動上屏！175 個獨體字全部零重碼。',
      color: C_OCHRE,
    },
    {
      badge: '2 根合體（4 鍵 · 交替收滾）',
      seq: '根1起手(H1)  ⇄  根1次槽(H2)  ⇄  根2起手(H1)  →  根2滾指(H1′)',
      why: '前 3 拍左右交替，第 4 拍依末根平移方向同手滾指直出。',
      color: C_PINE,
    },
    {
      badge: '3 根合體（4 鍵 · 交替收滾）',
      seq: '根1(H1)  ⇄  根2(H2)  ⇄  根3(H1)  →  根3滾指(H1′)',
      why: '一、二、三根各只取第 1 碼左右交替，第 4 拍末根滾指斷字。',
      color: C_INDIGO,
    },
    {
      badge: '4+ 根合體（4 鍵 · 全交替）',
      seq: '根1(H1)  ⇄  根2(H2)  ⇄  根3(H1)  ⇄  末根(H2)',
      why: '取「首、二、三、末」四根各第 1 碼，四拍左右鐘擺直接上屏！',
      color: C_CRIMSON,
    },
    {
      badge: '★ 2 鍵高頻二簡（140 字）',
      seq: '首根起手(H1)  →  同手平移滾指(H1′)',
      why: '因所有全碼第 2 拍都是異手交替，2 鍵同手滾指 100% 前綴無關、直出不衝突！',
      color: C_INK,
    },
  ];

  formulas.forEach((f, idx) => {
    const fy = ruleY + 72 + idx * 70;
    drawRoundedRect(ctx, M_X + 22, fy, CONTENT_W - 44, 60, 10);
    ctx.fillStyle = idx === 4 ? C_TINT_WARM : '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = idx === 4 ? '#E6C99E' : C_LINE;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.fillStyle = f.color;
    ctx.font = `700 18px ${SANS_FONT}`;
    ctx.fillText(L(f.badge, script), M_X + 38, fy + 27);

    ctx.fillStyle = C_INK;
    ctx.font = `700 17.5px ${MONO_FONT}`;
    ctx.fillText(L(f.seq, script), M_X + 342, fy + 27);

    ctx.fillStyle = C_SUB;
    ctx.font = `500 16px ${SANS_FONT}`;
    ctx.fillText(L(f.why, script), M_X + 38, fy + 51);
  });

  // Bottom Section: 12 Color-Ink Exemplar Cards (3 cols x 4 rows)
  const exTitleY = ruleY + 474;
  ctx.fillStyle = C_INK;
  ctx.font = `700 26px ${SERIF_FONT}`;
  ctx.fillText(
    L('12 組高頻漢字「彩墨分根＋逐拍手勢」實戰拆解（四色對應首二三末根）', script),
    M_X,
    exTitleY
  );

  const shortMap = new Map(getMirrorFlowShortCodes().map((s) => [s.char, s]));

  const cols = 3;
  const gapX = 18;
  const gapY = 18;
  const cardW = (CONTENT_W - gapX * (cols - 1)) / cols; // 480.6
  const cardH = 368;
  const startY = exTitleY + 20;

  MANUAL_COLOR_EXEMPLARS.forEach((ex, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const x = M_X + col * (cardW + gapX);
    const y = startY + row * (cardH + gapY);

    drawRoundedRect(ctx, x, y, cardW, cardH, 14);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = C_LINE;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const roots = getYuhaoCharRoots(ex.char) ?? [];
    const enc = encodeMirrorFlowRoots(roots);
    const shortItem = shortMap.get(ex.char);

    // Top bar: pattern tag + full code
    ctx.textAlign = 'left';
    ctx.fillStyle = C_MUTED;
    ctx.font = `600 15px ${SANS_FONT}`;
    ctx.fillText(L(ex.tag, script), x + 18, y + 30);

    ctx.textAlign = 'right';
    ctx.fillStyle = C_OCHRE;
    ctx.font = `800 24px ${MONO_FONT}`;
    ctx.fillText(enc.code.toUpperCase(), x + cardW - 18, y + 32);

    // Left: Color-Ink Hanzi box (122x122)
    drawColorInkHanzi(ctx, ex.char, x + 18, y + 48, 122);

    // Right of Hanzi: decomposed roots with matching mineral pigment
    const rx = x + 156;
    ctx.textAlign = 'left';
    ctx.fillStyle = C_MUTED;
    ctx.font = `600 14.5px ${SANS_FONT}`;
    ctx.fillText(L('彩墨拆根序列', script), rx, y + 66);

    roots.forEach((r, rIdx) => {
      const colColor = PRINT_ROOT_PALETTE[rIdx % PRINT_ROOT_PALETTE.length];
      const bx = rx + rIdx * 66;
      const by = y + 78;
      drawRoundedRect(ctx, bx, by, 56, 52, 8);
      ctx.fillStyle = C_TINT;
      ctx.fill();
      ctx.strokeStyle = colColor;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      drawRadicalGlyph(ctx, r, bx + 28, by + 26, 30, colColor, 700);
    });

    if (shortItem) {
      ctx.fillStyle = C_PINE;
      ctx.font = `700 15.5px ${MONO_FONT}`;
      ctx.fillText(
        L(`★ ${shortItem.level} 鍵高頻簡碼：${shortItem.shortCode.toUpperCase()}`, script),
        rx,
        y + 158
      );
    } else {
      ctx.fillStyle = C_MUTED;
      ctx.font = `500 15px ${SANS_FONT}`;
      ctx.fillText(L('全碼零重碼直出（無需簡碼）', script), rx, y + 158);
    }

    // Step-by-step beat pills (horizontal grid)
    const stepY = y + 186;
    const stepW = (cardW - 36 - (enc.steps.length - 1) * 8) / Math.max(1, enc.steps.length);
    enc.steps.forEach((st, sIdx) => {
      const sx = x + 18 + sIdx * (stepW + 8);
      const isRoll = st.transition === 'roll_left' || st.transition === 'roll_right';
      const handColor = st.hand === 'L' ? C_PINE : C_OCHRE;
      drawRoundedRect(ctx, sx, stepY, stepW, 92, 9);
      ctx.fillStyle = isRoll ? C_TINT_WARM : C_TINT;
      ctx.fill();
      ctx.strokeStyle = isRoll ? C_OCHRE : C_LINE;
      ctx.lineWidth = isRoll ? 1.8 : 1.2;
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.fillStyle = C_MUTED;
      ctx.font = `600 13px ${MONO_FONT}`;
      ctx.fillText(`P${sIdx + 1} · ${st.hand}`, sx + stepW / 2, stepY + 20);

      ctx.fillStyle = handColor;
      ctx.font = `800 28px ${MONO_FONT}`;
      ctx.fillText(st.key.toUpperCase(), sx + stepW / 2, stepY + 54);

      ctx.fillStyle = isRoll ? C_OCHRE : C_SUB;
      ctx.font = `600 13px ${SANS_FONT}`;
      const roleTxt =
        sIdx === 0
          ? '起手'
          : isRoll
          ? `${st.arrow} 滾斷`
          : st.role === 'root_sub'
          ? '⇄ 補拍'
          : '⇄ 交替';
      ctx.fillText(L(roleTxt, script), sx + stepW / 2, stepY + 80);
    });

    // Concise coaching note at bottom
    ctx.textAlign = 'left';
    ctx.fillStyle = C_SUB;
    ctx.font = `500 15px ${SANS_FONT}`;
    drawWrappedText(ctx, L(ex.note, script), x + 18, y + 306, cardW - 36, 22);
  });
}

// ==================== PAGES 5..N: COMPLETE 338 ACTIVE SIMPLIFIED RADICALS CATALOG ====================

function renderRadicalCatalogPage(
  ctx: CanvasRenderingContext2D,
  script: UiScript,
  spec: T12ManualPageSpec,
  slots: number[],
  totalPages: number
): void {
  drawPageChrome(ctx, script, spec.chapterTag, spec.title, spec.pageNum, totalPages);

  // Subtle top legend bar
  const legY = M_TOP + 76;
  ctx.textAlign = 'left';
  ctx.fillStyle = C_SUB;
  ctx.font = `600 15.5px ${SANS_FONT}`;
  ctx.fillText(
    L('圖例：字根按本槽構字頻次由高到低排列 · [L/R] 為慣用起手 · 「首→次」為獨體/雙根前兩拍 · 「左滾 / 右滾 (箭頭)」為同向平移收尾鍵', script),
    M_X,
    legY
  );

  let cursorY = CATALOG_START_Y;
  const gapX = 12;
  const cardW = (CONTENT_W - gapX * (RADICAL_COLS - 1)) / RADICAL_COLS; // 360.5

  for (const slot of slots) {
    const sSpec = MIRROR_FLOW_SLOTS[slot];
    const rads = getMirrorFlowRadicalsBySlot(slot);
    const lCnt = rads.filter((r) => r.startHand === 'L').length;
    const rCnt = rads.filter((r) => r.startHand === 'R').length;

    // Slot section header banner
    drawRoundedRect(ctx, M_X, cursorY, CONTENT_W, 44, 8);
    ctx.fillStyle = C_INK;
    ctx.fill();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#F7C97E';
    ctx.font = `800 20px ${MONO_FONT}`;
    ctx.fillText(
      `#${String(slot + 1).padStart(2, '0')}  ${sSpec.leftKey.toUpperCase()} → ${sSpec.rightKey.toUpperCase()}`,
      M_X + 18,
      cursorY + 29
    );

    ctx.fillStyle = '#FFFFFF';
    ctx.font = `700 19px ${SANS_FONT}`;
    ctx.fillText(
      L(`${sSpec.coordLabel} · ${sSpec.familyName}（${getFingerShort(sSpec.leftKey)} → ${getFingerShort(sSpec.rightKey)}）`, script),
      M_X + 190,
      cursorY + 29
    );

    ctx.textAlign = 'right';
    ctx.fillStyle = '#D7D3C9';
    ctx.font = `600 16px ${MONO_FONT}`;
    ctx.fillText(
      L(`共 ${rads.length} 字根  (左起 L:${lCnt} · 右起 R:${rCnt})`, script),
      M_X + CONTENT_W - 18,
      cursorY + 29
    );

    cursorY += SLOT_HEADER_H;

    // Radical grid cards (4 columns)
    rads.forEach((r: MirrorFlowRadicalInfo, idx: number) => {
      const col = idx % RADICAL_COLS;
      const row = Math.floor(idx / RADICAL_COLS);
      const cx = M_X + col * (cardW + gapX);
      const cy = cursorY + row * (RADICAL_CARD_H + RADICAL_CARD_GAP_Y);

      const isL = r.startHand === 'L';
      const handColor = isL ? C_PINE : C_OCHRE;
      const handBg = isL ? C_TINT_PINE : C_TINT_WARM;

      drawRoundedRect(ctx, cx, cy, cardW, RADICAL_CARD_H, 8);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = C_LINE;
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Left glyph box
      drawRoundedRect(ctx, cx + 6, cy + 6, 62, RADICAL_CARD_H - 12, 6);
      ctx.fillStyle = handBg;
      ctx.fill();

      drawRadicalGlyph(ctx, r.root, cx + 37, cy + RADICAL_CARD_H / 2, 40, C_INK, 700);

      // Right metadata: Line 1 = Start hand + Start->Second key + Freq
      const tx = cx + 78;
      ctx.textAlign = 'left';
      ctx.fillStyle = handColor;
      ctx.font = `800 16px ${MONO_FONT}`;
      ctx.fillText(
        `${r.startHand} ${r.startKey.toUpperCase()}→${r.secondKey.toUpperCase()}`,
        tx,
        cy + 28
      );

      ctx.textAlign = 'right';
      ctx.fillStyle = C_MUTED;
      ctx.font = `500 14.5px ${MONO_FONT}`;
      ctx.fillText(`×${r.freq}`, cx + cardW - 10, cy + 28);

      // Line 2 = Same-hand roll pairs on Left & Right + arrow
      ctx.textAlign = 'left';
      ctx.fillStyle = C_SUB;
      ctx.font = `600 15px ${MONO_FONT}`;
      ctx.fillText(
        L(
          `滾 ${r.leftKey.toUpperCase()}${r.rollL.toUpperCase()} / ${r.rightKey.toUpperCase()}${r.rollR.toUpperCase()}`,
          script
        ),
        tx,
        cy + 56
      );

      ctx.textAlign = 'right';
      ctx.fillStyle = C_INK;
      ctx.font = `700 15px ${SANS_FONT}`;
      ctx.fillText(
        L(formatTranslationVectorLabel(r.slot, r.rollSlot), script),
        cx + cardW - 10,
        cy + 56
      );
    });

    const rowsUsed = Math.max(1, Math.ceil(rads.length / RADICAL_COLS));
    cursorY += rowsUsed * RADICAL_CARD_H + (rowsUsed - 1) * RADICAL_CARD_GAP_Y + 12 + SLOT_BLOCK_GAP;
  }
}

// ==================== SHORT CODES PAGE: ALL 151 LEVEL-2 ROLL SHORTS ====================

function renderShortCodesPage(
  ctx: CanvasRenderingContext2D,
  script: UiScript,
  spec: T12ManualPageSpec,
  totalPages: number
): void {
  drawPageChrome(ctx, script, spec.chapterTag, spec.title, spec.pageNum, totalPages);

  const l2Shorts: MirrorShortCodeItem[] = getMirrorFlowShortCodes().filter((s) => s.level === 2);

  // Explainer box
  const infoY = M_TOP + 80;
  drawRoundedRect(ctx, M_X, infoY, CONTENT_W, 92, 12);
  ctx.fillStyle = C_TINT_WARM;
  ctx.fill();
  ctx.strokeStyle = '#E6C99E';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = C_OCHRE;
  ctx.font = `700 19px ${SANS_FONT}`;
  ctx.fillText(
    L(`為什麼全部 ${l2Shorts.length} 個 2 鍵二簡 100% 零衝突、不用按空格？`, script),
    M_X + 22,
    infoY + 34
  );

  ctx.fillStyle = C_SUB;
  ctx.font = `500 17.5px ${SANS_FONT}`;
  ctx.fillText(
    L('因為平移流 T12 所有 3/4 鍵全碼的第 2 拍都是「異手交替」，所以全部「同手 2 鍵平滑滾指」天然空置、前綴無關！打完 2 鍵立刻自動上屏，實戰碼長直降至 3.13 鍵/字。', script),
    M_X + 22,
    infoY + 68
  );

  // 8-column x 20-row clean grid (fits all 160 Level-2 shorts generously on 1 A4 page!)
  const cols = 8;
  const rows = Math.ceil(l2Shorts.length / cols); // 20
  const gridY = infoY + 114;
  const availH = T12_A4_H - M_BOT - 44 - gridY;
  const gapX = 10;
  const gapY = 9;
  const cellW = (CONTENT_W - gapX * (cols - 1)) / cols; // ~176
  const cellH = Math.min(94, Math.floor((availH - gapY * (rows - 1)) / rows)); // ~92

  l2Shorts.forEach((sc, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const x = M_X + col * (cellW + gapX);
    const y = gridY + row * (cellH + gapY);

    const k1 = sc.shortCode[0];
    const k2 = sc.shortCode[1];
    const isLeft = MIRROR_LEFT_KEYS_SET.has(k1);
    const s1 = getSlotByKey(k1);
    const s2 = getSlotByKey(k2);
    const arrow = s1 >= 0 && s2 >= 0 ? formatTranslationArrow(s1, s2) : '→';

    drawRoundedRect(ctx, x, y, cellW, cellH, 9);
    ctx.fillStyle = isLeft ? C_TINT_PINE : C_TINT_WARM;
    ctx.fill();
    ctx.strokeStyle = isLeft ? '#CBE0D9' : '#E7D5BC';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Rank badge top-left
    ctx.textAlign = 'left';
    ctx.fillStyle = C_MUTED;
    ctx.font = `600 12.5px ${MONO_FONT}`;
    ctx.fillText(String(idx + 1).padStart(3, '0'), x + 9, y + 19);

    // Hand + arrow top-right
    ctx.textAlign = 'right';
    ctx.fillStyle = isLeft ? C_PINE : C_OCHRE;
    ctx.font = `700 13.5px ${MONO_FONT}`;
    ctx.fillText(`${isLeft ? 'L' : 'R'}${arrow}`, x + cellW - 9, y + 19);

    // Character left-center
    ctx.textAlign = 'left';
    ctx.fillStyle = C_INK;
    ctx.font = `700 36px ${SERIF_FONT}`;
    ctx.fillText(sc.char, x + 14, y + cellH - 18);

    // 2-key short code bold right-center
    ctx.textAlign = 'right';
    ctx.fillStyle = isLeft ? C_PINE : C_OCHRE;
    ctx.font = `800 28px ${MONO_FONT}`;
    ctx.fillText(sc.shortCode.toUpperCase(), x + cellW - 12, y + cellH - 22);
  });
}

// ==================== FINAL PAGE: 7-DAY CURRICULUM + FAQ + RIME SETUP ====================

function renderCurriculumPage(
  ctx: CanvasRenderingContext2D,
  script: UiScript,
  spec: T12ManualPageSpec,
  totalPages: number
): void {
  drawPageChrome(ctx, script, spec.chapterTag, spec.title, spec.pageNum, totalPages);

  // Section 1: 7-Day Progressive Muscle-Memory Curriculum
  const curY = M_TOP + 82;
  ctx.textAlign = 'left';
  ctx.fillStyle = C_INK;
  ctx.font = `700 25px ${SERIF_FONT}`;
  ctx.fillText(L('一、7 天肌肉記憶漸進訓練課表（每日 15–20 分鐘即可入門盲打）', script), M_X, curY);

  const days = [
    {
      day: 'Day 1',
      goal: '建立「12 槽左右平移」空間座標感',
      drill: '先熟記中排 5 槽 A→H / S→J / D→K / F→L / G→;，閉眼輪流敲左手與右手對應鍵，體會「整體右移 5 格」而非鏡面翻轉。',
      target: '看到任一槽能秒指雙手兩鍵',
    },
    {
      day: 'Day 2',
      goal: '練熟六組「同手平移滾指」肌肉手勢',
      drill: '對照第 3 頁練習 D→F/K→L、F→D/L→K、S→E/J→I、D→V/K→M、E→R/I→O、G→D/;→K，各連敲 20 組，養成 0 同指 0 剪刀本能。',
      target: '雙手同向滾指零停頓',
    },
    {
      day: 'Day 3',
      goal: '攻克 Top 60 高頻核心字根（覆蓋 60% 漢字）',
      drill: '翻開第 5 頁起字根總表，每個槽位先只背排在前 5 位的高頻大字根（如 口、日、月、一、亻、氵、木、火、女、土），按慣用起手 L/R 打 3 遍。',
      target: '見常用偏旁反射出對應槽',
    },
    {
      day: 'Day 4',
      goal: '掌握「獨體 3 鍵零重碼」＋ 前 50 高頻二簡',
      drill: '專練 日 月 心 自 人 大 中 水 火 等獨體 3 鍵，再配合二簡表練「的、一、是、了、我、不、在、人、有、這」，體驗零空格自動上屏。',
      target: '獨體與超高頻字脫口而出',
    },
    {
      day: 'Day 5',
      goal: '攻克 2 根 & 3 根「交替 + 尾拍收滾」節奏',
      drill: '在全盲打沙盒練「明 好 和 灵 清 但 你 格」：感受前拍左右交替如鐘擺，最後一拍順勢平移滾指截斷上屏的流暢手感。',
      target: '掌握 2/3 根 4 鍵收滾節拍',
    },
    {
      day: 'Day 6',
      goal: '4+ 根純左右鐘擺 ＋ 補全 140 高頻二簡',
      drill: '練「說 得 筆 影 語 經 過 樣」等四根字（直接取首二三末左右交替 4 拍，連尾碼都不用），並將二簡速查表貼桌邊隨查隨打。',
      target: '全結構貫通，平均 3.13 鍵',
    },
    {
      day: 'Day 7',
      goal: 'Rime 實戰長文盲打（完全告別候選框）',
      drill: '安裝 Rime 配置，每天盲打 500 字日常聊天或日記。遇到不熟字根查閱本冊總表，一週後即可享受 99.66% 不看選框的暢快寫作！',
      target: '進入全盲打心流寫作',
    },
  ];

  const rowH = 98;
  const startY = curY + 20;
  days.forEach((d, idx) => {
    const ry = startY + idx * (rowH + 10);
    drawRoundedRect(ctx, M_X, ry, CONTENT_W, rowH, 10);
    ctx.fillStyle = idx % 2 === 0 ? C_TINT : '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = C_LINE;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Day tag block
    drawRoundedRect(ctx, M_X + 14, ry + 16, 106, 66, 8);
    ctx.fillStyle = idx < 3 ? C_PINE : C_OCHRE;
    ctx.fill();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `800 22px ${MONO_FONT}`;
    ctx.fillText(d.day, M_X + 67, ry + 57);

    // Goal + Drill
    ctx.textAlign = 'left';
    ctx.fillStyle = C_INK;
    ctx.font = `700 20px ${SANS_FONT}`;
    ctx.fillText(L(d.goal, script), M_X + 138, ry + 35);

    ctx.textAlign = 'right';
    ctx.fillStyle = C_PINE;
    ctx.font = `600 15.5px ${SANS_FONT}`;
    ctx.fillText(L(`目標：${d.target}`, script), M_X + CONTENT_W - 18, ry + 34);

    ctx.textAlign = 'left';
    ctx.fillStyle = C_SUB;
    ctx.font = `500 16.5px ${SANS_FONT}`;
    drawWrappedText(ctx, L(d.drill, script), M_X + 138, ry + 64, CONTENT_W - 160, 24);
  });

  // Section 2: Beginner 4 Q&A (2x2 grid)
  const qaTitleY = startY + days.length * (rowH + 10) + 34;
  ctx.textAlign = 'left';
  ctx.fillStyle = C_INK;
  ctx.font = `700 25px ${SERIF_FONT}`;
  ctx.fillText(L('二、新手最常問的 4 個問題精解', script), M_X, qaTitleY);

  const qas = [
    {
      q: 'Q1：同一個字根左右手各有一鍵，我怎麼知道該按哪隻手？',
      a: '只有「每個字的第 1 個字根」需要跟隨字根表的慣用起手（L 或 R）；從第 2 根開始嚴格「左右交替」，系統與肌肉都會自然引導你換另一隻手，不用費腦想！',
    },
    {
      q: 'Q2：獨體字要打 3 鍵，比 2 鍵多按 1 鍵會不會變慢？',
      a: '反而更快！2 鍵獨體會有 47 處重碼，寫作頻頻停頓選字；升級 3 鍵後 175 個獨體字徹底 0 重碼，而且高頻獨體（日、月、一、人、心、自等）仍享有 2 鍵二簡直出！',
    },
    {
      q: 'Q3：連續寫句子真的全程不用按空格鍵嗎？',
      a: '是的！平移流 T12 用純順序正則切分字界：一旦出現「同手平滑滾指（2 鍵或 3 鍵）」或「打滿 4 鍵」，立刻瞬間上屏，緊接著直接按下一字首碼即可無縫連打。',
    },
    {
      q: 'Q4：底排改用 C/N 與 V/M 後，為什麼既不佔標點又能保護小指？',
      a: '這是專門的雙贏設計：右手保留常用字母區 N/M、完全不佔 , / .，中文逗號句號與全套標點 100% 原生直打；同時左手仍徹底淘汰難按的 Z/X，中排率保持 51.9%，且全程依舊 0.00% 同指與 0.00% 剪刀手！',
    },
  ];

  const qaStartY = qaTitleY + 18;
  const qaGap = 18;
  const qaW = (CONTENT_W - qaGap) / 2;
  const qaH = 152;

  qas.forEach((item, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const x = M_X + col * (qaW + qaGap);
    const y = qaStartY + row * (qaH + 14);

    drawRoundedRect(ctx, x, y, qaW, qaH, 12);
    ctx.fillStyle = C_TINT_WARM;
    ctx.fill();
    ctx.strokeStyle = '#E6D4B8';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = C_OCHRE;
    ctx.font = `700 17.5px ${SANS_FONT}`;
    ctx.fillText(L(item.q, script), x + 18, y + 32);

    ctx.fillStyle = C_INK;
    ctx.font = `500 16px ${SANS_FONT}`;
    drawWrappedText(ctx, L(item.a, script), x + 18, y + 62, qaW - 36, 25);
  });

  // Section 3: 3-Step Rime Installation Strip
  const rimeY = qaStartY + 2 * (qaH + 14) + 18;
  const rimeH = T12_A4_H - M_BOT - 44 - rimeY;
  drawRoundedRect(ctx, M_X, rimeY, CONTENT_W, Math.max(150, rimeH), 14);
  ctx.fillStyle = C_TINT_PINE;
  ctx.fill();
  ctx.strokeStyle = '#C2DED6';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = C_PINE;
  ctx.font = `700 22px ${SERIF_FONT}`;
  ctx.fillText(L('三、Rime 實戰安裝三步指南（小狼毫 / 鼠鬚管 / 同文輸入法通用）', script), M_X + 24, rimeY + 40);

  const steps = [
    '① 在應用內「全盲打沙盒 · Rime 導出」下載 translation_flow_t12.schema.yaml 與 translation_flow_t12.dict.yaml。',
    '② 將兩個檔案複製進 Rime 用戶資料夾，並在 default.custom.yaml 的 schema_list 加入 - schema: translation_flow_t12。',
    '③ 點擊 Rime「重新部署」，按 Ctrl+` 或 F4 切換至「平移流 T12」，立即享受 0.00% 同指、零空格全盲打體驗！',
  ];

  steps.forEach((st, i) => {
    ctx.fillStyle = C_INK;
    ctx.font = `600 17px ${SANS_FONT}`;
    ctx.fillText(L(st, script), M_X + 24, rimeY + 78 + i * 34);
  });
}

// ==================== PUBLIC RENDER & PDF EXPORT API ====================

export interface T12ManualRenderOptions {
  script: UiScript;
  /** Canvas scale: 0.55 for crisp fast preview, 1.0 (1654x2339, 200 DPI) for print PDF */
  scale?: number;
}

export interface T12ManualPageAsset {
  spec: T12ManualPageSpec;
  dataUrl: string;
}

export function renderT12ManualPageToCanvas(
  canvas: HTMLCanvasElement,
  pageIndex: number,
  options: T12ManualRenderOptions
): T12ManualPageSpec {
  const script = options.script;
  const scale = options.scale ?? 1;
  const plan = buildT12ManualPlan(script);
  const safeIdx = Math.max(0, Math.min(plan.length - 1, pageIndex));
  const spec = plan[safeIdx];

  canvas.width = Math.round(T12_A4_W * scale);
  canvas.height = Math.round(T12_A4_H * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) return spec;

  ctx.save();
  ctx.scale(scale, scale);
  ctx.textBaseline = 'alphabetic';

  switch (spec.kind.type) {
    case 'cover':
      renderCoverPage(ctx, script, plan);
      break;
    case 'canvas_layout':
      renderCanvasLayoutPage(ctx, script, spec, plan.length);
      break;
    case 'gesture_guide':
      renderGestureGuidePage(ctx, script, spec, plan.length);
      break;
    case 'decomp_rules':
      renderDecompRulesPage(ctx, script, spec, plan.length);
      break;
    case 'radical_catalog':
      renderRadicalCatalogPage(ctx, script, spec, spec.kind.slots, plan.length);
      break;
    case 'short_codes':
      renderShortCodesPage(ctx, script, spec, plan.length);
      break;
    case 'curriculum':
      renderCurriculumPage(ctx, script, spec, plan.length);
      break;
  }

  ctx.restore();
  return spec;
}

/**
 * Generates high-clarity preview data URLs for every page in the A4 manual.
 */
export async function renderT12ManualPreviewPages(options: {
  script: UiScript;
  scale?: number;
  onProgress?: (done: number, total: number) => void;
}): Promise<T12ManualPageAsset[]> {
  const plan = buildT12ManualPlan(options.script);
  const canvas = document.createElement('canvas');
  const scale = options.scale ?? 0.62;
  const assets: T12ManualPageAsset[] = [];

  for (let i = 0; i < plan.length; i++) {
    const spec = renderT12ManualPageToCanvas(canvas, i, { script: options.script, scale });
    assets.push({
      spec,
      dataUrl: canvas.toDataURL('image/jpeg', 0.92),
    });
    options.onProgress?.(i + 1, plan.length);
    await new Promise((r) => window.setTimeout(r, 4));
  }
  return assets;
}

/**
 * Builds the full multi-page 200-DPI A4 Portrait PDF and triggers direct download via jsPDF.
 */
export async function downloadT12ManualPdf(options: {
  script: UiScript;
  onProgress?: (done: number, total: number) => void;
}): Promise<{ pageCount: number; filename: string }> {
  const plan = buildT12ManualPlan(options.script);
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const canvas = document.createElement('canvas');

  for (let i = 0; i < plan.length; i++) {
    if (i > 0) {
      pdf.addPage('a4', 'portrait');
    }
    renderT12ManualPageToCanvas(canvas, i, {
      script: options.script,
      scale: 1.0,
    });
    const imgData = canvas.toDataURL('image/jpeg', 0.93);
    pdf.addImage(imgData, 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
    options.onProgress?.(i + 1, plan.length);
    await new Promise((r) => window.setTimeout(r, 8));
  }

  const filename =
    options.script === 'simp'
      ? '平移流T12-完整使用说明书与338字根总表-A4可打印版.pdf'
      : '平移流T12-完整使用說明書與338字根總表-A4可列印版.pdf';

  pdf.save(filename);
  return { pageCount: plan.length, filename };
}

/**
 * Exports a single A4 page as a crisp 200-DPI PNG (handy for printing the 1-page 151 short-code desk sheet).
 */
export function downloadT12ManualSinglePagePng(pageIndex: number, script: UiScript): void {
  const plan = buildT12ManualPlan(script);
  const safeIdx = Math.max(0, Math.min(plan.length - 1, pageIndex));
  const canvas = document.createElement('canvas');
  const spec = renderT12ManualPageToCanvas(canvas, safeIdx, { script, scale: 1.0 });
  const url = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  link.href = url;
  link.download = `平移流T12-第${String(spec.pageNum).padStart(2, '0')}页-${spec.shortNavTitle}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
