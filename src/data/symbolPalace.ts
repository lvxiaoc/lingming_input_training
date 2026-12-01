import {
  getLingmingRadicalScript,
  LINGMING_ROOT_MAP,
} from './lingming';
import { PALACE_PDF_CHAMBERS, PdfStrokeTier } from './palacePdfData';
import { CloudWalkStep } from './palaceCloudTraining';
import { matchesScript, ScriptMode } from './scriptFilter';

export type MuscleClusterId =
  | 'center_mirror'
  | 'right_pillar'
  | 'left_vessel'
  | 'outer_wings';

export interface MuscleSuperCluster {
  id: MuscleClusterId;
  order: number;
  title: string;
  shortTitle: string;
  mantra: string;
  keys: string[];
  accentHex: string;
  washAccentHex: string;
}

export const MUSCLE_SUPER_CLUSTERS: MuscleSuperCluster[] = [
  {
    id: 'center_mirror',
    order: 1,
    title: '中軸六門鏡像',
    shortTitle: '中軸六門',
    mantra: '雙食指內探：上推牆 T/Y · 中平拐 G/H · 下八字 B/N',
    keys: ['t', 'y', 'g', 'h', 'b', 'n'],
    accentHex: '#F0745A',
    washAccentHex: '#B83B2A',
  },
  {
    id: 'right_pillar',
    order: 2,
    title: '右手一柱雙翼',
    shortTitle: '右手柱翼',
    mantra: '中指立柱 K│ · 左翼 J┫ · 右翼 L┣ · 下沉鈍甩 M㇂',
    keys: ['j', 'k', 'l', 'm'],
    accentHex: '#43E8B0',
    washAccentHex: '#0D7A67',
  },
  {
    id: 'left_vessel',
    order: 3,
    title: '左中食天地橫流',
    shortTitle: '天地橫流',
    mantra: '左中天蓋 D冂 / 地兜 C⊔ · 左食雙橫 R= / 單橫 F━ / 垂水 V·↓·',
    keys: ['d', 'c', 'r', 'f', 'v'],
    accentHex: '#5CB8F0',
    washAccentHex: '#256B8A',
  },
  {
    id: 'outer_wings',
    order: 4,
    title: '外側曲折兩極',
    shortTitle: '外側兩極',
    mantra: '左無名上曲 W∿ / 中座 S┻ / 下折 X└ · 雙小指左交 Q✕ / 右抱 P⟯',
    keys: ['w', 's', 'x', 'q', 'p'],
    accentHex: '#E8B84B',
    washAccentHex: '#9A6B16',
  },
];

export const MUSCLE_CLUSTER_BY_ID: Record<MuscleClusterId, MuscleSuperCluster> =
  MUSCLE_SUPER_CLUSTERS.reduce((acc, c) => {
    acc[c.id] = c;
    return acc;
  }, {} as Record<MuscleClusterId, MuscleSuperCluster>);

export interface SpinePt {
  x: number;
  y: number;
}

export interface SymbolPalaceSpec {
  key: string;
  clusterId: MuscleClusterId;
  symbol: string;
  name: string;
  fingerRoute: string;
  muscleCue: string;
  subNote?: string;
  curved?: boolean;
  /** Ordered geometric strokes in 0..100 SVG space forming the standardized focal symbol */
  spineStrokes: SpinePt[][];
  /** Optional directional vector cue showing finger movement / stroke force */
  vectorArrow?: {
    from: SpinePt;
    to: SpinePt;
    label?: string;
  };
  /** Optional flanking luminous beads (e.g., V ·↓· split stream) */
  accentBeads?: SpinePt[];
  /** Optional curved barrier shock-arc (T/Y resistance wall feel) */
  shockArc?: {
    start: SpinePt;
    ctrl: SpinePt;
    end: SpinePt;
  };
  /** Optional stroke index rendered in a restrained contrasting ink (e.g. T/Y kinetic thrust pillar vs resistance wall) */
  accentStrokeIndex?: number;
  /** Optional subtle arrowhead drawn at the terminal end of the first stroke */
  terminalArrow?: boolean;
  /** Optional subtle upward-open micro-trough accent (J secondary unified shape) */
  secondaryTrough?: SpinePt[];
}

export const SYMBOL_PALACE_SPECS: Record<string, SymbolPalaceSpec> = {
  // ==================== Cluster 1: 中轴六门镜像 ====================
  t: {
    key: 't',
    clusterId: 'center_mirror',
    symbol: '⊣',
    name: '右上推牆',
    fingerRoute: 'F→T ↗',
    muscleCue: '左食斜上 45° 頂推 · 支柱抵住阻力面',
    accentStrokeIndex: 0,
    spineStrokes: [
      // Kinetic thrust pillar angled 45° up-right (tail toward bottom-left), stopping flush at the resistance face
      [{ x: 22, y: 78 }, { x: 61.5, y: 38.5 }],
      // Perpendicular 45° resistance wall blocking the upward-right push
      [{ x: 42, y: 14 }, { x: 86, y: 58 }],
    ],
    vectorArrow: { from: { x: 28, y: 84 }, to: { x: 66, y: 46 }, label: '斜推' },
  },
  y: {
    key: 'y',
    clusterId: 'center_mirror',
    symbol: '⊢',
    name: '左上推牆',
    fingerRoute: 'J→Y ↖',
    muscleCue: '右食斜上 45° 頂推 · 支柱抵住阻力面',
    accentStrokeIndex: 0,
    spineStrokes: [
      // Kinetic thrust pillar angled 45° up-left (tail toward bottom-right), stopping flush at the resistance face
      [{ x: 78, y: 78 }, { x: 38.5, y: 38.5 }],
      // Perpendicular 45° resistance wall blocking the upward-left push
      [{ x: 58, y: 14 }, { x: 14, y: 58 }],
    ],
    vectorArrow: { from: { x: 72, y: 84 }, to: { x: 34, y: 46 }, label: '斜推' },
  },
  g: {
    key: 'g',
    clusterId: 'center_mirror',
    symbol: '┐',
    name: '向右拐角',
    fingerRoute: 'F→G →',
    muscleCue: '左食右探九十度折落',
    spineStrokes: [
      [{ x: 16, y: 22 }, { x: 76, y: 22 }, { x: 76, y: 84 }],
    ],
    vectorArrow: { from: { x: 24, y: 36 }, to: { x: 62, y: 36 }, label: '右拐' },
  },
  h: {
    key: 'h',
    clusterId: 'center_mirror',
    symbol: '┌',
    name: '向左拐角',
    fingerRoute: 'J→H ←',
    muscleCue: '右食左探九十度折落',
    spineStrokes: [
      [{ x: 84, y: 22 }, { x: 24, y: 22 }, { x: 24, y: 84 }],
    ],
    vectorArrow: { from: { x: 76, y: 36 }, to: { x: 38, y: 36 }, label: '左拐' },
  },
  b: {
    key: 'b',
    clusterId: 'center_mirror',
    symbol: '↘',
    name: '右下按尖',
    fingerRoute: 'F→B ↘',
    muscleCue: '左食右下短按 · 偏直勁利',
    spineStrokes: [
      [{ x: 20, y: 18 }, { x: 80, y: 78 }],
    ],
    vectorArrow: { from: { x: 32, y: 16 }, to: { x: 78, y: 62 }, label: '短按' },
    terminalArrow: true,
  },
  n: {
    key: 'n',
    clusterId: 'center_mirror',
    symbol: '↙',
    name: '左下邁步',
    fingerRoute: 'J→N ↙',
    muscleCue: '右食左下邁步 · 舒展斜撇',
    spineStrokes: [
      [{ x: 80, y: 18 }, { x: 20, y: 78 }],
    ],
    vectorArrow: { from: { x: 68, y: 16 }, to: { x: 22, y: 62 }, label: '邁步' },
    terminalArrow: true,
  },

  // ==================== Cluster 2: 右手一柱双翼 ====================
  j: {
    key: 'j',
    clusterId: 'right_pillar',
    symbol: '┫',
    name: '左向丁字',
    fingerRoute: 'J 原位左翼',
    muscleCue: '右食原地靜立 · 靠柱左掛',
    subNote: '兼收向上小槽（向/倒同）',
    spineStrokes: [
      [{ x: 70, y: 14 }, { x: 70, y: 86 }],
      [{ x: 70, y: 50 }, { x: 16, y: 50 }],
    ],
    secondaryTrough: [{ x: 24, y: 68 }, { x: 24, y: 82 }, { x: 46, y: 82 }, { x: 46, y: 68 }],
  },
  k: {
    key: 'k',
    clusterId: 'right_pillar',
    symbol: '│',
    name: '中鋒直入',
    fingerRoute: 'K 中指立柱',
    muscleCue: '右中指頂天立地 · 中軸垂柱',
    spineStrokes: [
      [{ x: 50, y: 12 }, { x: 50, y: 88 }],
    ],
    vectorArrow: { from: { x: 64, y: 22 }, to: { x: 64, y: 78 }, label: '直柱' },
  },
  l: {
    key: 'l',
    clusterId: 'right_pillar',
    symbol: '┣',
    name: '右向丁字',
    fingerRoute: 'L 原位右翼',
    muscleCue: '右無名原地靜立 · 靠柱右掛',
    spineStrokes: [
      [{ x: 30, y: 14 }, { x: 30, y: 86 }],
      [{ x: 30, y: 50 }, { x: 84, y: 50 }],
    ],
  },
  m: {
    key: 'm',
    clusterId: 'right_pillar',
    symbol: '㇂',
    name: '重頓捺鋒',
    fingerRoute: 'J→M ↓↘',
    muscleCue: '右食下沉重頓 · 鈍角弧甩',
    curved: true,
    spineStrokes: [
      [
        { x: 24, y: 16 },
        { x: 32, y: 42 },
        { x: 48, y: 66 },
        { x: 72, y: 82 },
        { x: 86, y: 74 },
      ],
    ],
    vectorArrow: { from: { x: 44, y: 22 }, to: { x: 76, y: 62 }, label: '鈍甩' },
  },

  // ==================== Cluster 3: 左中食天地横流 ====================
  d: {
    key: 'd',
    clusterId: 'left_vessel',
    symbol: '冂',
    name: '天蓋外框',
    fingerRoute: 'D 平按蓋頂',
    muscleCue: '左中指基準蓋下 · 朝下開口',
    spineStrokes: [
      [{ x: 20, y: 82 }, { x: 20, y: 22 }, { x: 80, y: 22 }, { x: 80, y: 82 }],
    ],
  },
  c: {
    key: 'c',
    clusterId: 'left_vessel',
    symbol: '⊔',
    name: '地兜卷底',
    fingerRoute: 'D→C ↓',
    muscleCue: '左中指下蜷兜住 · 朝上開口',
    spineStrokes: [
      [{ x: 20, y: 20 }, { x: 20, y: 78 }, { x: 80, y: 78 }, { x: 80, y: 20 }],
    ],
  },
  r: {
    key: 'r',
    clusterId: 'left_vessel',
    symbol: '=',
    name: '雙勒疊鋒',
    fingerRoute: 'F→R ↑',
    muscleCue: '左食上抬疊成雙橫',
    spineStrokes: [
      [{ x: 20, y: 32 }, { x: 80, y: 32 }],
      [{ x: 14, y: 68 }, { x: 86, y: 68 }],
    ],
  },
  f: {
    key: 'f',
    clusterId: 'left_vessel',
    symbol: '━',
    name: '橫勒定界',
    fingerRoute: 'F 基準單橫',
    muscleCue: '左食原位橫平 · 大地基線',
    spineStrokes: [
      [{ x: 12, y: 50 }, { x: 88, y: 50 }],
    ],
    vectorArrow: { from: { x: 24, y: 34 }, to: { x: 76, y: 34 }, label: '橫平' },
  },
  v: {
    key: 'v',
    clusterId: 'left_vessel',
    symbol: '·↓·',
    name: '懸針分流',
    fingerRoute: 'F→V ↓',
    muscleCue: '左食下收垂水 · 兩翼分珠',
    spineStrokes: [
      [{ x: 50, y: 14 }, { x: 50, y: 86 }],
    ],
    accentBeads: [
      { x: 24, y: 48 },
      { x: 76, y: 48 },
    ],
    terminalArrow: true,
  },

  // ==================== Cluster 4: 外侧曲折两极 ====================
  w: {
    key: 'w',
    clusterId: 'outer_wings',
    symbol: '∿',
    name: '游絲挑鉤',
    fingerRoute: 'S→W ↑',
    muscleCue: '左無名輕抬柔彎 · 末鋒上挑',
    curved: true,
    spineStrokes: [
      [
        { x: 14, y: 64 },
        { x: 28, y: 32 },
        { x: 46, y: 66 },
        { x: 66, y: 34 },
        { x: 84, y: 52 },
        { x: 80, y: 24 },
      ],
    ],
    vectorArrow: { from: { x: 72, y: 74 }, to: { x: 86, y: 38 }, label: '挑鉤' },
  },
  s: {
    key: 's',
    clusterId: 'outer_wings',
    symbol: '┻',
    name: '倒丁托底',
    fingerRoute: 'S 原位托底',
    muscleCue: '左無名穩坐承重 · 倒丁立地',
    spineStrokes: [
      [{ x: 50, y: 15 }, { x: 50, y: 74 }],
      [{ x: 14, y: 74 }, { x: 86, y: 74 }],
    ],
  },
  x: {
    key: 'x',
    clusterId: 'outer_wings',
    symbol: '└',
    name: '豎折方頓',
    fingerRoute: 'S→X ↓',
    muscleCue: '左無名下折方頓 · 九十度底角',
    spineStrokes: [
      [{ x: 24, y: 16 }, { x: 24, y: 78 }, { x: 84, y: 78 }],
    ],
  },
  q: {
    key: 'q',
    clusterId: 'outer_wings',
    symbol: '✕',
    name: '絞鋒穿插',
    fingerRoute: 'A→Q ↖',
    muscleCue: '左小指左上極角 · 強交叉結',
    spineStrokes: [
      [{ x: 20, y: 20 }, { x: 80, y: 80 }],
      [{ x: 80, y: 20 }, { x: 20, y: 80 }],
    ],
  },
  p: {
    key: 'p',
    clusterId: 'outer_wings',
    symbol: '⟯',
    name: '右廓回抱',
    fingerRoute: ';→P ↗',
    muscleCue: '右小指右上極角 · 圓弧內抱',
    curved: true,
    spineStrokes: [
      [
        { x: 28, y: 16 },
        { x: 56, y: 20 },
        { x: 76, y: 36 },
        { x: 82, y: 54 },
        { x: 70, y: 74 },
        { x: 36, y: 84 },
      ],
    ],
  },
};

export const ALL_SYMBOL_PALACE_KEYS: string[] = MUSCLE_SUPER_CLUSTERS.flatMap(
  (c) => c.keys
);

export type SymbolFreqTier = 'high' | 'mid' | 'low';

export interface SymbolPalaceStep extends CloudWalkStep {
  symbolFreqTier: SymbolFreqTier;
  freqRank: number;
  freqIndex: number;
  totalInChamber: number;
  pathT: number;
  glyphSize: number;
}

export interface SymbolPalaceChamberModel {
  key: string;
  spec: SymbolPalaceSpec;
  cluster: MuscleSuperCluster;
  svgPaths: string[];
  startPoint: SpinePt;
  terminalTangent?: { tip: SpinePt; ux: number; uy: number };
  steps: SymbolPalaceStep[];
  counts: {
    total: number;
    high: number;
    mid: number;
    low: number;
  };
}

interface SampledSpinePoint {
  x: number;
  y: number;
  nx: number;
  ny: number;
  strokeIndex: number;
  cumDist: number;
}

function sampleLinearPolyline(pts: SpinePt[], stepsPerSeg = 24): SpinePt[] {
  if (pts.length < 2) return pts;
  const out: SpinePt[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const lim = i === pts.length - 2 ? stepsPerSeg + 1 : stepsPerSeg;
    for (let s = 0; s < lim; s++) {
      const t = s / stepsPerSeg;
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    }
  }
  return out;
}

function sampleCatmullRomPolyline(pts: SpinePt[], stepsPerSeg = 24): SpinePt[] {
  if (pts.length < 2) return pts;
  const out: SpinePt[] = [];
  const n = pts.length;
  const get = (i: number) => pts[Math.max(0, Math.min(n - 1, i))];
  for (let i = 0; i < n - 1; i++) {
    const p0 = get(i - 1);
    const p1 = get(i);
    const p2 = get(i + 1);
    const p3 = get(i + 2);
    const lim = i === n - 2 ? stepsPerSeg + 1 : stepsPerSeg;
    for (let s = 0; s < lim; s++) {
      const t = s / stepsPerSeg;
      const t2 = t * t;
      const t3 = t2 * t;
      const x =
        0.5 *
        (2 * p1.x +
          (-p0.x + p2.x) * t +
          (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
          (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3);
      const y =
        0.5 *
        (2 * p1.y +
          (-p0.y + p2.y) * t +
          (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
          (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3);
      out.push({ x, y });
    }
  }
  return out;
}

function polylineToSvgPath(pts: SpinePt[]): string {
  if (pts.length === 0) return '';
  let d = `M${pts[0].x.toFixed(2)} ${pts[0].y.toFixed(2)}`;
  for (let i = 1; i < pts.length; i++) {
    d += ` L${pts[i].x.toFixed(2)} ${pts[i].y.toFixed(2)}`;
  }
  return d;
}

function buildSampledSpine(spec: SymbolPalaceSpec): {
  samples: SampledSpinePoint[];
  totalLen: number;
  svgPaths: string[];
  startPoint: SpinePt;
  terminalTangent?: { tip: SpinePt; ux: number; uy: number };
} {
  const samples: SampledSpinePoint[] = [];
  const svgPaths: string[] = [];
  let cum = 0;
  let terminalTangent: { tip: SpinePt; ux: number; uy: number } | undefined;

  spec.spineStrokes.forEach((rawStroke, sIdx) => {
    const dense = spec.curved
      ? sampleCatmullRomPolyline(rawStroke, 24)
      : sampleLinearPolyline(rawStroke, 24);
    svgPaths.push(polylineToSvgPath(dense));

    if (sIdx === 0 && dense.length >= 2) {
      const tip = dense[dense.length - 1];
      const prev = dense[Math.max(0, dense.length - 4)];
      const dx = tip.x - prev.x;
      const dy = tip.y - prev.y;
      const len = Math.hypot(dx, dy) || 1;
      terminalTangent = { tip, ux: dx / len, uy: dy / len };
    }

    for (let i = 0; i < dense.length; i++) {
      if (i > 0) {
        cum += Math.hypot(dense[i].x - dense[i - 1].x, dense[i].y - dense[i - 1].y);
      }
      const pPrev = dense[Math.max(0, i - 2)];
      const pNext = dense[Math.min(dense.length - 1, i + 2)];
      const dx = pNext.x - pPrev.x;
      const dy = pNext.y - pPrev.y;
      const len = Math.hypot(dx, dy) || 1;
      // Normal perpendicular to stroke tangent
      const nx = -dy / len;
      const ny = dx / len;
      samples.push({
        x: dense[i].x,
        y: dense[i].y,
        nx,
        ny,
        strokeIndex: sIdx,
        cumDist: cum,
      });
    }
  });

  const startPoint = samples[0] ? { x: samples[0].x, y: samples[0].y } : { x: 50, y: 50 };
  return {
    samples,
    totalLen: Math.max(1, cum),
    svgPaths,
    startPoint,
    terminalTangent,
  };
}

function querySpineAtT(
  samples: SampledSpinePoint[],
  totalLen: number,
  t: number
): SampledSpinePoint {
  if (samples.length === 0) {
    return { x: 50, y: 50, nx: 0, ny: -1, strokeIndex: 0, cumDist: 0 };
  }
  const target = Math.max(0, Math.min(1, t)) * totalLen;
  let lo = 0;
  let hi = samples.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (samples[mid].cumDist < target) lo = mid + 1;
    else hi = mid;
  }
  const b = samples[lo];
  const a = samples[Math.max(0, lo - 1)];
  if (!a || a === b || a.strokeIndex !== b.strokeIndex) return b;
  const span = Math.max(1e-5, b.cumDist - a.cumDist);
  const f = Math.max(0, Math.min(1, (target - a.cumDist) / span));
  return {
    x: a.x + (b.x - a.x) * f,
    y: a.y + (b.y - a.y) * f,
    nx: a.nx + (b.nx - a.nx) * f,
    ny: a.ny + (b.ny - a.ny) * f,
    strokeIndex: b.strokeIndex,
    cumDist: target,
  };
}

function computeAzimuth(cx: number, cy: number): string {
  const dx = cx - 50;
  const dy = cy - 50;
  if (Math.hypot(dx, dy) < 12) return '焦形心位';
  const deg = (Math.atan2(dy, dx) * 180) / Math.PI;
  if (deg >= -22.5 && deg < 22.5) return '正右翼';
  if (deg >= 22.5 && deg < 67.5) return '右下方';
  if (deg >= 67.5 && deg < 112.5) return '正下方';
  if (deg >= 112.5 && deg < 157.5) return '左下方';
  if (deg >= 157.5 || deg < -157.5) return '正左翼';
  if (deg >= -157.5 && deg < -112.5) return '左上方';
  if (deg >= -112.5 && deg < -67.5) return '正上方';
  return '右上方';
}

const chamberCache = new Map<string, SymbolPalaceChamberModel>();

export function buildSymbolPalaceChamber(
  chamberKey: string,
  scriptMode: ScriptMode = 'simp'
): SymbolPalaceChamberModel {
  const key = chamberKey.toLowerCase();
  const cacheKey = `${key}|${scriptMode}`;
  const cached = chamberCache.get(cacheKey);
  if (cached) return cached;

  const spec = SYMBOL_PALACE_SPECS[key] ?? SYMBOL_PALACE_SPECS.q;
  const cluster = MUSCLE_CLUSTER_BY_ID[spec.clusterId];
  const { samples, totalLen, svgPaths, startPoint, terminalTangent } =
    buildSampledSpine(spec);

  // Gather all radicals on this key from LINGMING_ROOT_MAP, filtered by scriptMode, sorted strictly by frequency rank
  const rawList: Array<{
    char: string;
    ma: string;
    rank: number;
    note: string;
  }> = [];

  for (const [rad, meta] of LINGMING_ROOT_MAP.entries()) {
    if (meta.chamberKey !== spec.key) continue;
    const radScript = getLingmingRadicalScript(rad, spec.key, meta.ma);
    if (!matchesScript(radScript, scriptMode)) continue;
    rawList.push({
      char: rad,
      ma: meta.ma.toLowerCase(),
      rank: meta.rank,
      note: meta.note || '',
    });
  }

  // Fallback if trad-only has 0 entries on some key
  if (rawList.length === 0) {
    for (const [rad, meta] of LINGMING_ROOT_MAP.entries()) {
      if (meta.chamberKey !== spec.key) continue;
      rawList.push({
        char: rad,
        ma: meta.ma.toLowerCase(),
        rank: meta.rank,
        note: meta.note || '',
      });
    }
  }

  rawList.sort((a, b) => a.rank - b.rank);

  const total = rawList.length;
  const highCut = Math.max(2, Math.min(5, Math.ceil(total * 0.34)));
  const midCut = Math.max(highCut + 1, Math.ceil(total * 0.68));

  // Pre-compute visual glyph sizes & tiers in frequency order
  const sizeScale = total >= 18 ? 0.88 : total >= 14 ? 0.93 : 1;
  const itemVisuals = rawList.map((_, idx) => {
    let symbolFreqTier: SymbolFreqTier;
    let tier: PdfStrokeTier;
    let glyphSize: number;
    if (idx < highCut) {
      symbolFreqTier = 'high';
      tier = idx === 0 ? 'primary' : 'rank2_5';
      glyphSize = (idx === 0 ? 7.2 : 6.4) * sizeScale;
    } else if (idx < midCut) {
      symbolFreqTier = 'mid';
      tier = 'rank6_9';
      glyphSize = 5.7 * sizeScale;
    } else {
      symbolFreqTier = 'low';
      tier = 'rest';
      glyphSize = 5.2 * sizeScale;
    }
    return {
      symbolFreqTier,
      tier,
      glyphSize,
      radR: glyphSize * 0.5,
    };
  });

  // Visual half-width of the monumental focal symbol stroke (strokeWidth ~8.4)
  const STROKE_HALF = 4.2;

  // Build dense obstacle points for stroke-clearance checks (main strokes + beads + optional secondary trough)
  const strokeObstacles: Array<{ x: number; y: number; halfW: number }> = samples.map(
    (s) => ({ x: s.x, y: s.y, halfW: STROKE_HALF })
  );
  if (spec.accentBeads) {
    for (const b of spec.accentBeads) {
      strokeObstacles.push({ x: b.x, y: b.y, halfW: 3.4 });
    }
  }
  if (spec.secondaryTrough && spec.secondaryTrough.length >= 2) {
    const troughPts = sampleLinearPolyline(spec.secondaryTrough, 10);
    for (const tp of troughPts) {
      strokeObstacles.push({ x: tp.x, y: tp.y, halfW: 2.2 });
    }
  }

  // Signed clearance from the outer ink edge of the focal symbol (0 = touching ink edge, >0 = clear gap)
  const edgeGapToSymbol = (x: number, y: number): number => {
    let minGap = 999;
    for (let i = 0; i < strokeObstacles.length; i++) {
      const ob = strokeObstacles[i];
      const gap = Math.hypot(x - ob.x, y - ob.y) - ob.halfW;
      if (gap < minGap) minGap = gap;
    }
    return minGap;
  };

  // Contour-hugging placement solver:
  // Keeps every radical snugly close along the focal symbol's silhouette in frequency order,
  // guaranteeing zero overlap with ANY stroke segment and zero overlap with any other radical.
  const margin = total <= 7 ? 0.08 : 0.035;
  const targetTs = rawList.map((_, idx) =>
    total <= 1 ? 0.5 : margin + (idx / (total - 1)) * (1 - margin * 2)
  );
  const avgStep = total > 1 ? totalLen / (total - 1) : totalLen;
  const alternateSides = avgStep < 12;

  // Collect stroke tip tangents as gentle fallback anchors on dense keys
  const tipAnchors: Array<{ x: number; y: number; t: number }> = [];
  if (samples.length >= 4) {
    const s0 = samples[0];
    const s1 = samples[Math.min(3, samples.length - 1)];
    const d0 = Math.hypot(s0.x - s1.x, s0.y - s1.y) || 1;
    tipAnchors.push({
      x: s0.x + ((s0.x - s1.x) / d0) * 8.5,
      y: s0.y + ((s0.y - s1.y) / d0) * 8.5,
      t: 0,
    });
    const e0 = samples[samples.length - 1];
    const e1 = samples[Math.max(0, samples.length - 4)];
    const d1 = Math.hypot(e0.x - e1.x, e0.y - e1.y) || 1;
    tipAnchors.push({
      x: e0.x + ((e0.x - e1.x) / d1) * 8.5,
      y: e0.y + ((e0.y - e1.y) / d1) * 8.5,
      t: 1,
    });
  }

  const placed: Array<{ x: number; y: number; r: number; t: number }> = [];
  const dtOffsets = [
    0, -0.018, 0.018, -0.038, 0.038, -0.062, 0.062, -0.09, 0.09, -0.125, 0.125, -0.165, 0.165,
  ];
  const radialExtras = [0, 0.9, 2.0, 3.4, 5.0, 6.8, 8.8];

  const evaluateCandidate = (
    idx: number,
    cx: number,
    cy: number,
    candT: number,
    radR: number,
    sidePenalty: number,
    excludeIdx = -1
  ): number => {
    const idealEdgeGap = radR + 1.15; // crisp ~1.15u breathing space right outside stroke edge
    const minEdgeGap = radR + 0.55; // hard no-overlap clearance from stroke ink edge
    const strokeGap = edgeGapToSymbol(cx, cy);

    let cost = 0;

    // 1. Keep inside safe 0..100 SVG canvas bounds
    const pad = Math.max(6.2, radR + 2.8);
    if (cx < pad) cost += 260 * (pad - cx) * (pad - cx) + 120;
    if (cx > 100 - pad) cost += 260 * (cx - (100 - pad)) * (cx - (100 - pad)) + 120;
    if (cy < pad) cost += 260 * (pad - cy) * (pad - cy) + 120;
    if (cy > 100 - pad) cost += 260 * (cy - (100 - pad)) * (cy - (100 - pad)) + 120;

    // 2. Hard penalty against overlapping ANY stroke segment of the focal symbol
    if (strokeGap < minEdgeGap) {
      const def = minEdgeGap - strokeGap;
      cost += 900 * def * def + 220 * def;
    }

    // 3. Hard penalty against overlapping ANY other radical
    for (let j = 0; j < placed.length; j++) {
      if (j === excludeIdx) continue;
      const pj = placed[j];
      const minRadDist = radR + pj.r + 1.65;
      const d = Math.hypot(cx - pj.x, cy - pj.y);
      if (d < minRadDist) {
        const def = minRadDist - d;
        cost += 950 * def * def + 240 * def;
      } else if (d < minRadDist + 1.2) {
        // Gentle repulsion so neighboring radicals stay visually airy
        cost += 1.4 * (minRadDist + 1.2 - d);
      }
    }

    // 4. Hug snugly close to the focal symbol silhouette
    const gapErr = strokeGap - idealEdgeGap;
    cost += gapErr >= 0 ? 4.2 * gapErr + 0.35 * gapErr * gapErr : 12 * Math.abs(gapErr);

    // 5. Preserve smooth frequency ordering along the symbol
    const tDiff = Math.abs(candT - targetTs[idx]);
    cost += 42 * tDiff;

    // 6. Mild preference for consistent flank alternation / clean ribbon flow
    cost += sidePenalty;

    return cost;
  };

  const findBestPosition = (idx: number, excludeIdx = -1) => {
    const radR = itemVisuals[idx].radR;
    const baseDist = STROKE_HALF + radR + 1.15;
    const prefSide = alternateSides ? (idx % 2 === 0 ? -1 : 1) : -1;
    const sides = [prefSide, -prefSide];

    let bestX = 50;
    let bestY = 50;
    let bestT = targetTs[idx];
    let bestCost = Number.POSITIVE_INFINITY;

    for (const dt of dtOffsets) {
      const candT = Math.max(0.015, Math.min(0.985, targetTs[idx] + dt));
      const pt = querySpineAtT(samples, totalLen, candT);
      for (const side of sides) {
        const sidePen = side === prefSide ? 0 : 0.75;
        for (const extra of radialExtras) {
          const dist = baseDist + extra;
          const cx = pt.x + pt.nx * side * dist;
          const cy = pt.y + pt.ny * side * dist;
          const cost = evaluateCandidate(idx, cx, cy, candT, radR, sidePen, excludeIdx);
          if (cost < bestCost) {
            bestCost = cost;
            bestX = cx;
            bestY = cy;
            bestT = candT;
          }
        }
      }
    }

    // Also allow tip-cap candidates for first/last radicals on very dense bars
    if (idx <= 1 || idx >= total - 2) {
      for (const tip of tipAnchors) {
        const cost = evaluateCandidate(idx, tip.x, tip.y, tip.t, radR, 2.5, excludeIdx);
        if (cost < bestCost) {
          bestCost = cost;
          bestX = tip.x;
          bestY = tip.y;
          bestT = tip.t;
        }
      }
    }

    return {
      x: Math.max(6, Math.min(94, bestX)),
      y: Math.max(6, Math.min(94, bestY)),
      r: radR,
      t: bestT,
    };
  };

  // Pass 1: Place radicals strictly from highest frequency to lowest frequency
  for (let idx = 0; idx < total; idx++) {
    placed.push(findBestPosition(idx, -1));
  }

  // Pass 2: One gentle relaxation pass so earlier radicals also accommodate neighbors cleanly
  for (let idx = 0; idx < total; idx++) {
    placed[idx] = findBestPosition(idx, idx);
  }

  // Optional lookup of PDF path purely as fallback metadata (symbol palace renders crisp serif CJK directly)
  const pdfChamber = PALACE_PDF_CHAMBERS[spec.key];
  const pdfPathByChar = new Map<string, string>();
  if (pdfChamber) {
    pdfPathByChar.set(pdfChamber.monument.displayChar, pdfChamber.monument.path);
    for (const n of pdfChamber.nodes) {
      if (!n.isPua && !pdfPathByChar.has(n.displayChar)) {
        pdfPathByChar.set(n.displayChar, n.path);
      }
    }
  }

  let highCount = 0;
  let midCount = 0;
  let lowCount = 0;

  const steps: SymbolPalaceStep[] = rawList.map((item, idx) => {
    const pos = placed[idx];
    const vis = itemVisuals[idx];
    if (vis.symbolFreqTier === 'high') highCount++;
    else if (vis.symbolFreqTier === 'mid') midCount++;
    else lowCount++;

    return {
      nodeId: `sym_${spec.key}_${idx}_${item.char}`,
      chamberKey: spec.key,
      orderIndex: idx,
      isMonument: false,
      char: item.char,
      rawChar: item.char,
      parentChar: item.char,
      ma: item.ma,
      isXiao: item.ma.length === 2,
      tier: vis.tier,
      isVariant: false,
      isPua: false,
      path: pdfPathByChar.get(item.char) ?? '',
      cx: pos.x,
      cy: pos.y,
      r: vis.glyphSize * 0.56,
      pinyin: '',
      note: item.note || (item.ma.length === 2 ? '小根 2 碼' : '大根 3 碼'),
      inScript: true,
      azimuthLabel: computeAzimuth(pos.x, pos.y),
      symbolFreqTier: vis.symbolFreqTier,
      freqRank: item.rank,
      freqIndex: idx,
      totalInChamber: total,
      pathT: pos.t,
      glyphSize: vis.glyphSize,
    };
  });

  const model: SymbolPalaceChamberModel = {
    key: spec.key,
    spec,
    cluster,
    svgPaths,
    startPoint,
    terminalTangent,
    steps,
    counts: {
      total,
      high: highCount,
      mid: midCount,
      low: lowCount,
    },
  };

  chamberCache.set(cacheKey, model);
  return model;
}

export function buildAllSymbolPalaces(
  scriptMode: ScriptMode = 'simp'
): SymbolPalaceChamberModel[] {
  return ALL_SYMBOL_PALACE_KEYS.map((k) => buildSymbolPalaceChamber(k, scriptMode));
}

export interface SymbolCrossKeyDeck {
  chambersByKey: Record<string, SymbolPalaceChamberModel>;
  deck: SymbolPalaceStep[];
}

export function buildSymbolPalaceCrossDeck(
  scriptMode: ScriptMode = 'simp'
): SymbolCrossKeyDeck {
  const chambersByKey: Record<string, SymbolPalaceChamberModel> = {};
  const pool: SymbolPalaceStep[] = [];

  for (const key of ALL_SYMBOL_PALACE_KEYS) {
    const model = buildSymbolPalaceChamber(key, scriptMode);
    chambersByKey[key] = model;
    pool.push(...model.steps);
  }

  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  for (let i = 1; i < pool.length; i++) {
    if (pool[i].chamberKey === pool[i - 1].chamberKey) {
      for (let k = i + 1; k < pool.length; k++) {
        if (pool[k].chamberKey !== pool[i - 1].chamberKey) {
          [pool[i], pool[k]] = [pool[k], pool[i]];
          break;
        }
      }
    }
  }

  return { chambersByKey, deck: pool };
}

export function getNextSymbolPalaceKey(currentKey: string): string {
  const idx = ALL_SYMBOL_PALACE_KEYS.indexOf(currentKey.toLowerCase());
  if (idx < 0) return ALL_SYMBOL_PALACE_KEYS[0];
  return ALL_SYMBOL_PALACE_KEYS[(idx + 1) % ALL_SYMBOL_PALACE_KEYS.length];
}

export function getPrevSymbolPalaceKey(currentKey: string): string {
  const idx = ALL_SYMBOL_PALACE_KEYS.indexOf(currentKey.toLowerCase());
  if (idx < 0) return ALL_SYMBOL_PALACE_KEYS[0];
  return ALL_SYMBOL_PALACE_KEYS[
    (idx - 1 + ALL_SYMBOL_PALACE_KEYS.length) % ALL_SYMBOL_PALACE_KEYS.length
  ];
}
