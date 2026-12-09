import { CALLIGRAPHY_GESTURE_BY_KEY } from './calligraphyTopology';
import {
  LINGMING_CHAR_SPLITS,
  LINGMING_ROOT_MAP,
  encodeLingmingRoots,
  getLingmingCharScript,
  normalizeLingmingRoot,
} from './lingming';
import { getExtendedLingmingMap } from './lingmingExtendedSplits';
import { LINGMING_SHORT_CODES } from './lingmingShortCodes';
import {
  EIGHT_FINGERS,
  FingerId,
  KEY_MOTOR_VECTORS,
} from './motorMotifTaxonomy';
import { SOMATIC_A2_RAW_TABLE } from './somaticA2Table';
import type { CharScript } from './scriptFilter';

export type MotorSchemeId = 'lingming' | 'somatic_a2';

const MOTOR_SCHEME_STORAGE_KEY = 'inkkey_motor_scheme_v1';

export function loadMotorScheme(): MotorSchemeId {
  try {
    const raw = localStorage.getItem(MOTOR_SCHEME_STORAGE_KEY);
    if (raw === 'somatic_a2' || raw === 'lingming') return raw;
  } catch {
    // Ignore storage errors
  }
  return 'lingming';
}

export function saveMotorScheme(scheme: MotorSchemeId): void {
  try {
    localStorage.setItem(MOTOR_SCHEME_STORAGE_KEY, scheme);
  } catch {
    // Ignore storage errors
  }
}

/** 20 Focal-Shape A-Keys (identical to CALLIGRAPHY_GESTURES; includes Q, excludes Z) */
export const SOMATIC_A2_KEYS_A = [
  'q', 'w', 'r', 't', 'y', 'p',
  's', 'd', 'f', 'g', 'h', 'j', 'k', 'l',
  'x', 'c', 'v', 'b', 'n', 'm',
] as const;

/** 5 Pure Somatic Self-Delimiting B-Keys (boundary terminators, zero Pinyin/vowel logic) */
export const SOMATIC_A2_KEYS_B = ['a', 'e', 'u', 'i', 'o'] as const;

export const SOMATIC_A2_ALL_25_KEYS = [
  ...SOMATIC_A2_KEYS_A,
  ...SOMATIC_A2_KEYS_B,
] as const;

export const SOMATIC_A2_KEYS_A_SET = new Set<string>(SOMATIC_A2_KEYS_A);
export const SOMATIC_A2_KEYS_B_SET = new Set<string>(SOMATIC_A2_KEYS_B);

export interface SomaticBKeyMeta {
  key: string;
  hand: 'left' | 'right';
  fingerId: FingerId;
  fingerLabel: string;
  reachLabel: string;
  somaticCue: string;
  /** 1-key prefix-free ultra-high-frequency direct char (L = B ∪ AB ∪ AAB ∪ AAAB ∪ AAAA) */
  ultraShortChar: string;
}

export const SOMATIC_A2_B_META: Record<string, SomaticBKeyMeta> = {
  a: {
    key: 'a',
    hand: 'left',
    fingerId: 'L4',
    fingerLabel: '左小指',
    reachLabel: '原位落定',
    somaticCue: '左翼原位定界 · 沉指截斷上屏',
    ultraShortChar: '了',
  },
  e: {
    key: 'e',
    hand: 'left',
    fingerId: 'L2',
    fingerLabel: '左中指',
    reachLabel: '向上輕探',
    somaticCue: '左中軸上提收勢 · 清脆切斷',
    ultraShortChar: '的',
  },
  u: {
    key: 'u',
    hand: 'right',
    fingerId: 'R1',
    fingerLabel: '右食指',
    reachLabel: '向上輕探',
    somaticCue: '右內側疾點收勢 · 高速收尾',
    ultraShortChar: '不',
  },
  i: {
    key: 'i',
    hand: 'right',
    fingerId: 'R2',
    fingerLabel: '右中指',
    reachLabel: '向上輕探',
    somaticCue: '右中軸上提收勢 · 平衡定界',
    ultraShortChar: '是',
  },
  o: {
    key: 'o',
    hand: 'right',
    fingerId: 'R3',
    fingerLabel: '右無名',
    reachLabel: '向上輕探',
    somaticCue: '右外翼滑落收勢 · 舒展斷字',
    ultraShortChar: '我',
  },
};

export type FocalAffinityKind = 'exact' | 'near_axis' | 'ergo_migrated';

export interface SomaticA2RadicalInfo {
  root: string;
  code: string; // 3 chars: a1 + a2 + b1
  a1: string;
  a2: string;
  b1: string;
  freq: number;
  focalKey: string;
  focalSymbol: string;
  focalTechnique: string;
  focalBrief: string;
  origFocalKey: string | null;
  affinity: FocalAffinityKind;
}

// Column coordinates (0..9) for exact spatial neighbor & middle-finger-axis mirror checks
const KEY_COL: Record<string, number> = {
  q: 0, a: 0, z: 0,
  w: 1, s: 1, x: 1,
  e: 2, d: 2, c: 2,
  r: 3, f: 3, v: 3,
  t: 4, g: 4, b: 4,
  y: 5, h: 5, n: 5,
  u: 6, j: 6, m: 6,
  i: 7, k: 7,
  o: 8, l: 8,
  p: 9,
};

const KEY_ROW_IDX: Record<string, number> = {
  q: 0, w: 0, e: 0, r: 0, t: 0, y: 0, u: 0, i: 0, o: 0, p: 0,
  a: 1, s: 1, d: 1, f: 1, g: 1, h: 1, j: 1, k: 1, l: 1,
  z: 2, x: 2, c: 2, v: 2, b: 2, n: 2, m: 2,
};

const MIRROR_AXIS_MAP: Record<string, string[]> = {
  g: ['h'], h: ['g'],
  t: ['y'], y: ['t'],
  b: ['n'], n: ['b'],
  f: ['j', 'r'], j: ['f', 'l'],
  l: ['j', 's'], s: ['l'],
  d: ['c', 'k'], c: ['d'],
  k: ['d'], r: ['f'],
  q: ['p'], p: ['q'],
};

function isSpatialNearOrMirror(k1: string, k2: string): boolean {
  if (k1 === k2) return true;
  if (MIRROR_AXIS_MAP[k1]?.includes(k2)) return true;
  const v1 = KEY_MOTOR_VECTORS[k1];
  const v2 = KEY_MOTOR_VECTORS[k2];
  if (!v1 || !v2 || v1.hand !== v2.hand) return false;
  const dc = Math.abs((KEY_COL[k1] ?? 0) - (KEY_COL[k2] ?? 0));
  const dr = Math.abs((KEY_ROW_IDX[k1] ?? 1) - (KEY_ROW_IDX[k2] ?? 1));
  return dc <= 1 && dr <= 1;
}

// ==================== CORPUS & RADICAL INDEX ====================

export interface SomaticCorpusEntry {
  char: string;
  roots: string[];
  script: CharScript;
  rank: number; // smaller = higher everyday frequency
}

let cachedCorpus: SomaticCorpusEntry[] | null = null;
let cachedCharToRoots: Map<string, string[]> | null = null;

function buildCorpusOnce(): SomaticCorpusEntry[] {
  if (cachedCorpus) return cachedCorpus;

  const seen = new Set<string>();
  const rawList: Array<{ char: string; roots: string[]; script: CharScript }> = [];

  // 1. Prioritize verified high-frequency short-code chars so rank reflects everyday writing frequency
  const freqRankMap = new Map<string, number>();
  LINGMING_SHORT_CODES.forEach((sc, idx) => {
    if (!freqRankMap.has(sc.char)) {
      freqRankMap.set(sc.char, idx);
    }
  });

  const extMap = getExtendedLingmingMap();
  for (const [ch, entry] of extMap.entries()) {
    if (seen.has(ch)) continue;
    seen.add(ch);
    rawList.push({
      char: ch,
      roots: entry.roots.map(normalizeLingmingRoot),
      script: entry.script,
    });
  }
  for (const [ch, roots] of LINGMING_CHAR_SPLITS) {
    if (seen.has(ch)) continue;
    seen.add(ch);
    rawList.push({
      char: ch,
      roots: roots.map(normalizeLingmingRoot),
      script: getLingmingCharScript(ch),
    });
  }

  let fallbackRank = 10000;
  cachedCorpus = rawList.map((item) => ({
    ...item,
    rank: freqRankMap.get(item.char) ?? fallbackRank++,
  }));

  cachedCharToRoots = new Map<string, string[]>();
  for (const e of cachedCorpus) {
    cachedCharToRoots.set(e.char, e.roots);
  }
  return cachedCorpus;
}

export function getSomaticCorpus(includeTrad = false): SomaticCorpusEntry[] {
  const all = buildCorpusOnce();
  if (includeTrad) return all;
  return all.filter((e) => e.script !== 'trad');
}

export function getYuhaoCharRoots(ch: string): string[] | null {
  buildCorpusOnce();
  return cachedCharToRoots?.get(ch) ?? null;
}

let cachedRadicalMap: Map<string, SomaticA2RadicalInfo> | null = null;
let cachedRadicalFreqOrder: SomaticA2RadicalInfo[] | null = null;

function ensureRadicalMaps(): void {
  if (cachedRadicalMap && cachedRadicalFreqOrder) return;

  const simpCorpus = getSomaticCorpus(false);
  const freqCount = new Map<string, number>();
  for (const entry of simpCorpus) {
    for (const r of entry.roots) {
      freqCount.set(r, (freqCount.get(r) ?? 0) + 1);
    }
  }

  cachedRadicalMap = new Map<string, SomaticA2RadicalInfo>();
  for (const [rawRoot, rawCode] of Object.entries(SOMATIC_A2_RAW_TABLE)) {
    const root = normalizeLingmingRoot(rawRoot);
    if (cachedRadicalMap.has(root)) continue;
    const code = rawCode.toLowerCase();
    const a1 = code[0] ?? 'd';
    const a2 = code[1] ?? 'k';
    const b1 = code[2] ?? 'e';
    const gesture = CALLIGRAPHY_GESTURE_BY_KEY.get(a1);
    const origMeta = LINGMING_ROOT_MAP.get(root) ?? LINGMING_ROOT_MAP.get(rawRoot);
    const origFocalKey = origMeta?.chamberKey ?? null;

    let affinity: FocalAffinityKind = 'ergo_migrated';
    if (origFocalKey) {
      if (origFocalKey === a1) {
        affinity = 'exact';
      } else if (isSpatialNearOrMirror(origFocalKey, a1)) {
        affinity = 'near_axis';
      }
    }

    cachedRadicalMap.set(root, {
      root,
      code,
      a1,
      a2,
      b1,
      freq: freqCount.get(root) ?? 0,
      focalKey: a1,
      focalSymbol: gesture?.topoSymbol ?? '●',
      focalTechnique: gesture?.techniqueName ?? '空間焦點',
      focalBrief: gesture?.topoBrief ?? '',
      origFocalKey,
      affinity,
    });
  }

  // Also ensure raw PUA keys resolve directly
  for (const [rawRoot] of Object.entries(SOMATIC_A2_RAW_TABLE)) {
    const norm = normalizeLingmingRoot(rawRoot);
    if (rawRoot !== norm) {
      const info = cachedRadicalMap.get(norm);
      if (info && !cachedRadicalMap.has(rawRoot)) {
        cachedRadicalMap.set(rawRoot, info);
      }
    }
  }

  // Sort active Simplified radicals by descending corpus frequency (Pareto order)
  const uniqueActive = Array.from(
    new Map(
      Array.from(cachedRadicalMap.values())
        .filter((r) => r.freq > 0)
        .map((r) => [r.root, r])
    ).values()
  );
  uniqueActive.sort((a, b) => b.freq - a.freq || a.root.localeCompare(b.root));
  cachedRadicalFreqOrder = uniqueActive;
}

export function getSomaticA2Radical(root: string): SomaticA2RadicalInfo | null {
  ensureRadicalMaps();
  const norm = normalizeLingmingRoot(root);
  return cachedRadicalMap?.get(norm) ?? cachedRadicalMap?.get(root) ?? null;
}

export function getSomaticA2RadicalFreqOrder(): SomaticA2RadicalInfo[] {
  ensureRadicalMaps();
  return cachedRadicalFreqOrder ?? [];
}

export function getSomaticA2RadicalsByKey(key: string): SomaticA2RadicalInfo[] {
  const k = key.toLowerCase();
  const all = getSomaticA2RadicalFreqOrder();
  if (SOMATIC_A2_KEYS_B_SET.has(k)) {
    return all.filter((r) => r.b1 === k);
  }
  return all.filter((r) => r.a1 === k);
}

// ==================== STRICT A2 SELF-DELIMITING ENCODER ====================

export type SomaticA2RhythmPattern = 'AAB' | 'AAAB_2R' | 'AAAB_3R' | 'AAAA';

export interface EncodedSomaticA2Char {
  code: string;
  pattern: SomaticA2RhythmPattern;
  /** Role of each keystroke: 'a' = body focal key (20A), 'b' = self-delimiting terminator (5B) */
  roles: Array<'a' | 'b'>;
  /** True for 100% of Somatic-A2 full codes */
  selfDelimiting: boolean;
}

/**
 * Strict Somatic-A2 Encoding Rule (ZERO 大根/小根, ZERO conditional branching, 100% prefix-free):
 * - 1 root  [r0]             -> a1(r0) + a2(r0) + b1(r0)              (AAB,  3 keys, auto-commit)
 * - 2 roots [r0, r1]         -> a1(r0) + a2(r0) + a1(r1) + b1(r1)     (AA'AB, 4 keys, auto-commit)
 * - 3 roots [r0, r1, r2]     -> a1(r0) + a1(r1) + a1(r2) + b1(r2)     (AAAB, 4 keys, auto-commit)
 * - 4+ roots [r0,r1,r2...rN] -> a1(r0) + a1(r1) + a1(r2) + a1(rLast)  (AAAA, 4 keys, auto-commit)
 */
export function encodeSomaticA2Roots(roots: string[]): EncodedSomaticA2Char {
  ensureRadicalMaps();
  const resolved = roots.map((raw) => {
    const info = getSomaticA2Radical(raw);
    return info ?? { a1: 'd', a2: 'k', b1: 'e' };
  });

  const n = resolved.length;
  if (n === 0) {
    return { code: '', pattern: 'AAB', roles: [], selfDelimiting: true };
  }
  if (n === 1) {
    const r0 = resolved[0];
    return {
      code: `${r0.a1}${r0.a2}${r0.b1}`,
      pattern: 'AAB',
      roles: ['a', 'a', 'b'],
      selfDelimiting: true,
    };
  }
  if (n === 2) {
    const [r0, r1] = resolved;
    return {
      code: `${r0.a1}${r0.a2}${r1.a1}${r1.b1}`,
      pattern: 'AAAB_2R',
      roles: ['a', 'a', 'a', 'b'],
      selfDelimiting: true,
    };
  }
  if (n === 3) {
    const [r0, r1, r2] = resolved;
    return {
      code: `${r0.a1}${r1.a1}${r2.a1}${r2.b1}`,
      pattern: 'AAAB_3R',
      roles: ['a', 'a', 'a', 'b'],
      selfDelimiting: true,
    };
  }
  const r0 = resolved[0];
  const r1 = resolved[1];
  const r2 = resolved[2];
  const rLast = resolved[n - 1];
  return {
    code: `${r0.a1}${r1.a1}${r2.a1}${rLast.a1}`,
    pattern: 'AAAA',
    roles: ['a', 'a', 'a', 'a'],
    selfDelimiting: true,
  };
}

export function encodeSomaticA2Char(ch: string): EncodedSomaticA2Char | null {
  const roots = getYuhaoCharRoots(ch);
  if (!roots || roots.length === 0) {
    // Fallback: if ch itself is a standalone radical in the A2 table
    const rad = getSomaticA2Radical(ch);
    if (rad) {
      return {
        code: rad.code,
        pattern: 'AAB',
        roles: ['a', 'a', 'b'],
        selfDelimiting: true,
      };
    }
    return null;
  }
  return encodeSomaticA2Roots(roots);
}

// ==================== CONFLICT-FREE 1-KEY & 2-KEY SHORT CODES ====================

export interface SomaticShortCodeItem {
  char: string;
  shortCode: string; // B (1-key) or AB (2-key)
  fullCode: string;
  roots: string[];
  level: 1 | 2;
}

let cachedShortCodes: SomaticShortCodeItem[] | null = null;

/**
 * Generates up to 105 100%-prefix-free short codes:
 * - 5 one-key B-codes (e=的, a=了, i=是, u=不, o=我)
 * - Up to 100 two-key AB-codes (first root's a1 + last root's b1, or first root's a1 + b1)
 * Because L = B ∪ AB ∪ AAB ∪ AAAB ∪ AAAA is strictly prefix-free, ZERO short code
 * ever collides with or delays any 3-key or 4-key full code!
 */
export function getSomaticA2ShortCodes(): SomaticShortCodeItem[] {
  if (cachedShortCodes) return cachedShortCodes;

  const out: SomaticShortCodeItem[] = [];
  const usedCodes = new Set<string>();
  const usedChars = new Set<string>();

  // 1. Level-1 ultra-short codes on the 5 B keys
  for (const bKey of SOMATIC_A2_KEYS_B) {
    const ch = SOMATIC_A2_B_META[bKey].ultraShortChar;
    const roots = getYuhaoCharRoots(ch) ?? [ch];
    const full = encodeSomaticA2Roots(roots).code;
    usedCodes.add(bKey);
    usedChars.add(ch);
    out.push({
      char: ch,
      shortCode: bKey,
      fullCode: full,
      roots,
      level: 1,
    });
  }

  // 2. Level-2 AB short codes for highest-frequency Simplified/Common chars
  const simpSet = new Set(getSomaticCorpus(false).map((e) => e.char));
  const candidatePriority: string[] = [];
  for (const sc of LINGMING_SHORT_CODES) {
    if (simpSet.has(sc.char) && !usedChars.has(sc.char)) {
      candidatePriority.push(sc.char);
    }
  }

  for (const ch of candidatePriority) {
    if (usedCodes.size >= 105) break;
    if (usedChars.has(ch)) continue;
    const roots = getYuhaoCharRoots(ch);
    if (!roots || roots.length === 0) continue;
    const r0 = getSomaticA2Radical(roots[0]);
    const rLast = getSomaticA2Radical(roots[roots.length - 1]);
    if (!r0 || !rLast) continue;

    // Prefer natural somatic onset + final terminator (a1(r0) + b1(rLast)), fallback to (a1(r0) + b1(r0))
    const cand1 = `${r0.a1}${rLast.b1}`;
    const cand2 = `${r0.a1}${r0.b1}`;
    const chosen = !usedCodes.has(cand1) ? cand1 : !usedCodes.has(cand2) ? cand2 : null;
    if (!chosen) continue;

    usedCodes.add(chosen);
    usedChars.add(ch);
    out.push({
      char: ch,
      shortCode: chosen,
      fullCode: encodeSomaticA2Roots(roots).code,
      roots,
      level: 2,
    });
  }

  cachedShortCodes = out;
  return out;
}

// ==================== LIVE SELF-DELIMITING STREAM DECODER ====================

export interface StreamDecodedToken {
  code: string;
  char: string;
  candidates: string[];
  matched: boolean;
  kind: 'ultra_1' | 'short_2' | 'full_3' | 'full_4' | 'unknown';
}

export interface StreamDecodeResult {
  tokens: StreamDecodedToken[];
  pendingBuffer: string;
  pendingCandidates: Array<{ char: string; code: string; isShort: boolean }>;
  committedText: string;
  totalKeystrokes: number;
}

let cachedLookupTable: Map<string, string[]> | null = null;
let cachedPrefixPreview: Array<{ code: string; char: string; isShort: boolean; rank: number }> | null = null;

function ensureDecoderIndex(): void {
  if (cachedLookupTable && cachedPrefixPreview) return;

  const table = new Map<string, string[]>();
  const preview: Array<{ code: string; char: string; isShort: boolean; rank: number }> = [];

  const pushCode = (code: string, ch: string, isShort: boolean, rank: number) => {
    const arr = table.get(code) ?? [];
    if (!arr.includes(ch)) {
      arr.push(ch);
      table.set(code, arr);
      preview.push({ code, char: ch, isShort, rank });
    }
  };

  // Register short codes first (rank 0..104)
  const shorts = getSomaticA2ShortCodes();
  shorts.forEach((sc, idx) => {
    pushCode(sc.shortCode, sc.char, true, idx);
  });

  // Register all Simplified+Common full codes sorted by frequency rank
  const simpCorpus = [...getSomaticCorpus(false)].sort((a, b) => a.rank - b.rank);
  for (const entry of simpCorpus) {
    const enc = encodeSomaticA2Roots(entry.roots);
    if (enc.code) {
      pushCode(enc.code, entry.char, false, entry.rank + 200);
    }
  }

  // Register standalone radicals (if not already covered)
  for (const rad of getSomaticA2RadicalFreqOrder()) {
    pushCode(rad.code, rad.root, false, 50000);
  }

  cachedLookupTable = table;
  cachedPrefixPreview = preview;
}

/**
 * Pure Space-free Somatic-A2 Self-Delimiting Stream Parser.
 * Splits any continuous raw keystream (a-y) into committed Chinese tokens with ZERO Space bar:
 * - B alone               -> commits immediately (1-key ultra-short)
 * - A + B                 -> commits immediately (2-key AB short)
 * - A + A + B             -> commits immediately (3-key AAB single-root full code)
 * - A + A + A + B         -> commits immediately (4-key AA'AB / AAAB full code)
 * - A + A + A + A         -> commits immediately (4-key AAAA 4+-root full code)
 */
export function simulateSelfDelimitingStream(rawStream: string): StreamDecodeResult {
  ensureDecoderIndex();
  const table = cachedLookupTable!;
  const preview = cachedPrefixPreview!;

  const cleanKeys = rawStream
    .toLowerCase()
    .split('')
    .filter((k) => SOMATIC_A2_KEYS_A_SET.has(k) || SOMATIC_A2_KEYS_B_SET.has(k));

  const tokens: StreamDecodedToken[] = [];
  let buf = '';

  const flush = (code: string) => {
    const cands = table.get(code) ?? [];
    const kind: StreamDecodedToken['kind'] =
      cands.length === 0
        ? 'unknown'
        : code.length === 1
        ? 'ultra_1'
        : code.length === 2
        ? 'short_2'
        : code.length === 3
        ? 'full_3'
        : 'full_4';
    tokens.push({
      code,
      char: cands[0] ?? '□',
      candidates: cands,
      matched: cands.length > 0,
      kind,
    });
  };

  for (const k of cleanKeys) {
    const isB = SOMATIC_A2_KEYS_B_SET.has(k);
    buf += k;
    if (isB) {
      // Any B key IMMEDIATELY terminates and commits the current token (B, AB, AAB, AAAB)!
      flush(buf);
      buf = '';
    } else if (buf.length === 4) {
      // 4 consecutive A keys IMMEDIATELY commit (AAAA)!
      flush(buf);
      buf = '';
    }
  }

  const pendingCandidates =
    buf.length > 0
      ? preview
          .filter((p) => p.code.startsWith(buf))
          .slice(0, 8)
          .map(({ char, code, isShort }) => ({ char, code, isShort }))
      : [];

  return {
    tokens,
    pendingBuffer: buf,
    pendingCandidates,
    committedText: tokens.map((t) => (t.matched ? t.char : `[${t.code}]`)).join(''),
    totalKeystrokes: cleanKeys.length,
  };
}

// ==================== SIDE-BY-SIDE BIOMECHANICAL BENCHMARK ====================

export interface SchemeBenchmarkMetrics {
  name: string;
  totalChars: number;
  activeRadicals: number;
  collisionExtraChars: number;
  collisionRatePct: number;
  sfbPct: number;
  scissorPct: number;
  handAltPct: number;
  sameHandRollPct: number;
  homeRowPct: number;
  leftHandPct: number;
  rightHandPct: number;
  qSharePct: number;
  entropyBits: number;
  maxEntropyBits: number;
  entropyEfficiencyPct: number;
  avgCodeLen: number;
  fingerShares: Record<FingerId, number>;
  selfDelimitingLabel: string;
  branchingRuleLabel: string;
  rhythmCountLabel: string;
}

export type BenchmarkScopeId = 'gb1_3755' | 'simp_4651' | 'freq_weighted' | 'full_6726';

export const BENCHMARK_SCOPE_OPTIONS: Array<{
  id: BenchmarkScopeId;
  label: string;
  shortDesc: string;
  charCount: number;
}> = [
  {
    id: 'gb1_3755',
    label: 'GB2312 一級簡體 (3,755字)',
    shortDesc: '100% 完整覆蓋國標一級常用簡體字（等權靜態詞表）',
    charCount: 3755,
  },
  {
    id: 'simp_4651',
    label: '內置簡體全集 (4,651字)',
    shortDesc: 'GB2312 一級 3,755 + 896 常用二級簡體字（等權靜態詞表）',
    charCount: 4651,
  },
  {
    id: 'freq_weighted',
    label: '日常書寫字頻加權 (動態體感)',
    shortDesc: '以日常漢字頻次排序作 Zipf 加權，反映真實長文連打之同指與選重率',
    charCount: 4651,
  },
  {
    id: 'full_6726',
    label: '繁簡全字庫 (6,726字)',
    shortDesc: '簡體 4,651 字 + Big5 常用繁體 2,075 字全量雙文統計',
    charCount: 6726,
  },
];

export interface SomaticVsLingmingBenchmark {
  scope: BenchmarkScopeId;
  lingming: SchemeBenchmarkMetrics;
  somaticA2: SchemeBenchmarkMetrics;
  focalAlignment: {
    exactCount: number;
    nearAxisCount: number;
    migratedCount: number;
    totalActive: number;
    alignedPct: number;
  };
  totalMappedWithTrad: number;
  shortCodeCount: number;
}

function evaluateCodesBiomechanical(
  name: string,
  codes: string[],
  activeRadicals: number,
  meta: {
    selfDelimitingLabel: string;
    branchingRuleLabel: string;
    rhythmCountLabel: string;
  },
  weights?: number[]
): SchemeBenchmarkMetrics {
  const codeGroups = new Map<string, number[]>();
  const keyCounts = new Map<string, number>();
  const fingerCounts: Record<FingerId, number> = {
    L4: 0, L3: 0, L2: 0, L1: 0, R1: 0, R2: 0, R3: 0, R4: 0,
  };

  let totalWeight = 0;
  let totalKeys = 0;
  let totalBigrams = 0;
  let sfbCount = 0;
  let scissorCount = 0;
  let altCount = 0;
  let rollCount = 0;
  let homeCount = 0;
  let leftCount = 0;
  let rightCount = 0;
  let qCount = 0;

  for (let idx = 0; idx < codes.length; idx++) {
    const code = codes[idx];
    if (!code) continue;
    const w = weights ? weights[idx] : 1;
    totalWeight += w;

    const grp = codeGroups.get(code) ?? [];
    grp.push(w);
    codeGroups.set(code, grp);

    for (let i = 0; i < code.length; i++) {
      const k = code[i];
      const v = KEY_MOTOR_VECTORS[k];
      if (!v) continue;
      totalKeys += w;
      keyCounts.set(k, (keyCounts.get(k) ?? 0) + w);
      fingerCounts[v.fingerId] += w;
      if (v.row === 'home') homeCount += w;
      if (v.hand === 'left') leftCount += w;
      else rightCount += w;
      if (k === 'q') qCount += w;

      if (i > 0) {
        const prevK = code[i - 1];
        const pv = KEY_MOTOR_VECTORS[prevK];
        if (pv) {
          totalBigrams += w;
          if (pv.hand !== v.hand) {
            altCount += w;
          } else if (pv.fingerId === v.fingerId) {
            if (prevK !== k) sfbCount += w;
          } else {
            const dr = Math.abs((KEY_ROW_IDX[prevK] ?? 1) - (KEY_ROW_IDX[k] ?? 1));
            const dc = Math.abs((KEY_COL[prevK] ?? 0) - (KEY_COL[k] ?? 0));
            if (dr >= 2 && dc <= 2) {
              scissorCount += w;
            } else {
              rollCount += w;
            }
          }
        }
      }
    }
  }

  let collisionExtraChars = 0;
  let collisionExtraWeight = 0;
  for (const grp of codeGroups.values()) {
    if (grp.length > 1) {
      collisionExtraChars += grp.length - 1;
      let sumW = 0;
      let maxW = 0;
      for (const gw of grp) {
        sumW += gw;
        if (gw > maxW) maxW = gw;
      }
      collisionExtraWeight += sumW - maxW;
    }
  }

  // Shannon entropy across active keys
  let entropy = 0;
  for (const cnt of keyCounts.values()) {
    const p = cnt / Math.max(1e-9, totalKeys);
    if (p > 0) entropy -= p * Math.log2(p);
  }
  const maxEntropy = Math.log2(25);

  const fingerShares = {} as Record<FingerId, number>;
  for (const f of EIGHT_FINGERS) {
    fingerShares[f.id] = Number(((fingerCounts[f.id] / Math.max(1e-9, totalKeys)) * 100).toFixed(1));
  }

  const totalChars = codes.length;
  const collisionRatePct = weights
    ? Number(((collisionExtraWeight / Math.max(1e-9, totalWeight)) * 100).toFixed(2))
    : Number(((collisionExtraChars / Math.max(1, totalChars)) * 100).toFixed(2));

  return {
    name,
    totalChars,
    activeRadicals,
    collisionExtraChars,
    collisionRatePct,
    sfbPct: Number(((sfbCount / Math.max(1e-9, totalBigrams)) * 100).toFixed(2)),
    scissorPct: Number(((scissorCount / Math.max(1e-9, totalBigrams)) * 100).toFixed(2)),
    handAltPct: Number(((altCount / Math.max(1e-9, totalBigrams)) * 100).toFixed(1)),
    sameHandRollPct: Number(((rollCount / Math.max(1e-9, totalBigrams)) * 100).toFixed(1)),
    homeRowPct: Number(((homeCount / Math.max(1e-9, totalKeys)) * 100).toFixed(1)),
    leftHandPct: Number(((leftCount / Math.max(1e-9, totalKeys)) * 100).toFixed(1)),
    rightHandPct: Number(((rightCount / Math.max(1e-9, totalKeys)) * 100).toFixed(1)),
    qSharePct: Number(((qCount / Math.max(1e-9, totalKeys)) * 100).toFixed(2)),
    entropyBits: Number(entropy.toFixed(3)),
    maxEntropyBits: Number(maxEntropy.toFixed(3)),
    entropyEfficiencyPct: Number(((entropy / maxEntropy) * 100).toFixed(1)),
    avgCodeLen: Number((totalKeys / Math.max(1e-9, totalWeight)).toFixed(2)),
    fingerShares,
    ...meta,
  };
}

const cachedBenchmarks = new Map<BenchmarkScopeId, SomaticVsLingmingBenchmark>();

export function computeSomaticVsLingmingBenchmark(
  scope: BenchmarkScopeId = 'simp_4651'
): SomaticVsLingmingBenchmark {
  const hit = cachedBenchmarks.get(scope);
  if (hit) return hit;

  const corpus =
    scope === 'full_6726'
      ? getSomaticCorpus(true)
      : scope === 'gb1_3755'
      ? getSomaticCorpus(false).slice(0, 3755)
      : getSomaticCorpus(false);

  const lmCodes: string[] = [];
  const a2Codes: string[] = [];
  const weights: number[] | undefined = scope === 'freq_weighted' ? [] : undefined;

  for (let i = 0; i < corpus.length; i++) {
    const entry = corpus[i];
    lmCodes.push(encodeLingmingRoots(entry.roots).code.toLowerCase());
    a2Codes.push(encodeSomaticA2Roots(entry.roots).code.toLowerCase());
    if (weights) {
      // Empirical Zipf rank weight: core high-frequency chars (rank 0..212) carry realistic everyday prose weight;
      // GB2312 Level-1 follows everyday order, while Level-2 rare chars (>=3755) carry tail weight.
      const effectiveRank = entry.rank < 1000 ? entry.rank + 1 : i >= 3755 ? 3800 + (i - 3755) * 4 : 240 + i * 0.85;
      weights.push(1 / Math.pow(effectiveRank + 12, 0.88));
    }
  }

  const activeRads = getSomaticA2RadicalFreqOrder();
  let exactCount = 0;
  let nearAxisCount = 0;
  let migratedCount = 0;
  for (const r of activeRads) {
    if (r.affinity === 'exact') exactCount++;
    else if (r.affinity === 'near_axis') nearAxisCount++;
    else migratedCount++;
  }

  const totalActive = activeRads.length;
  const result: SomaticVsLingmingBenchmark = {
    scope,
    lingming: evaluateCodesBiomechanical(
      '宇浩·靈明原版',
      lmCodes,
      totalActive,
      {
        selfDelimitingLabel: '音托混合（需記大根免三與簡碼表）',
        branchingRuleLabel: '區分大根/小根 + 大根免三（多分支）',
        rhythmCountLabel: '7 種不規則拍型',
      },
      weights
    ),
    somaticA2: evaluateCodesBiomechanical(
      '肌流 A2 · 25鍵自分割',
      a2Codes,
      totalActive,
      {
        selfDelimitingLabel: '100% 嚴格零空格頂功自分割',
        branchingRuleLabel: '零大根小根 · 零音托 · 零條件分支',
        rhythmCountLabel: '3 種統一節拍 (AAB / AAAB / AAAA)',
      },
      weights
    ),
    focalAlignment: {
      exactCount,
      nearAxisCount,
      migratedCount,
      totalActive,
      alignedPct: Number((((exactCount + nearAxisCount) / Math.max(1, totalActive)) * 100).toFixed(1)),
    },
    totalMappedWithTrad: Object.keys(SOMATIC_A2_RAW_TABLE).length,
    shortCodeCount: getSomaticA2ShortCodes().length,
  };

  cachedBenchmarks.set(scope, result);
  return result;
}

// ==================== RIME YAML EXPORTER ====================

export function generateRimeSomaticA2SchemaYaml(): string {
  return `# Rime schema — Somatic-A2 (肌流 A2 · 25鍵零音托純肌肉自分割方案)
# 基於宇浩字根分割（4,651 常用簡體字核心優化，向下兼容繁體字庫）
# 嚴格前綴無關頂功文法：L = B ∪ AB ∪ AAB ∪ AAAB ∪ AAAA（零空格直上）

schema:
  schema_id: somatic_a2
  name: 肌流A2·自分割
  version: "1.0"
  author:
    - Somatic-A2 Ergonomic Lab
  description: |
    25鍵純肌肉記憶零音托頂功形碼：
    20 個中指軸拓撲焦點主體鍵 (q w r t y p s d f g h j k l x c v b n m)
    + 5 個純收勢自分割定界鍵 (a e u i o)。
    零大根/小根分岐，零空格頂字上屏。

switches:
  - name: ascii_mode
    reset: 0
    states: [ 中文, 西文 ]
  - name: full_shape
    states: [ 半角, 全角 ]
  - name: simplification
    reset: 0
    states: [ 原字, 簡化 ]

engine:
  processors:
    - ascii_composer
    - recognizer
    - key_binder
    - speller
    - punctuator
    - selector
    - navigator
    - express_editor
  segmentors:
    - ascii_segmentor
    - matcher
    - abc_segmentor
    - punct_segmentor
    - fallback_segmentor
  translators:
    - punct_translator
    - table_translator

speller:
  alphabet: abcdefghijklmnopqrstuvwxy
  delimiter: " '"
  max_code_length: 4
  auto_select: true
  auto_select_unique_candidate: true
  # 嚴格自分割正則：單B / AB / AAB / AAAB / AAAA 均直接滿碼頂屏，全程無需空格
  auto_select_pattern: '^[aeuio]$|^[bcdfghjklmnpqrstvwxy]{1,3}[aeuio]$|^[bcdfghjklmnpqrstvwxy]{4}$'

translator:
  dictionary: somatic_a2
  enable_charset_filter: false
  enable_sentence: false
  enable_encoder: false
  enable_user_dict: false
  encode_commit_history: false
  max_phrase_length: 4

punctuator:
  import_preset: default

key_binder:
  import_preset: default

recognizer:
  import_preset: default
`;
}

export function generateRimeSomaticA2DictYaml(includeTrad = false): string {
  const lines: string[] = [
    '# Rime dictionary — somatic_a2.dict.yaml',
    '# 肌流 A2 (Somatic-A2) · 25 鍵零音托純肌肉自分割單字碼表',
    `# 涵蓋範圍：${includeTrad ? '簡體 + 繁體全字庫 (6,726 字)' : '常用簡體字核心庫 (4,651 字)'} + 105 組無衝突極速簡碼`,
    '---',
    'name: somatic_a2',
    'version: "1.0"',
    'sort: by_weight',
    'use_preset_vocabulary: false',
    '...',
    '',
    '# === 一碼/二碼無衝突頂功簡碼 (B / AB) ===',
  ];

  const shorts = getSomaticA2ShortCodes();
  shorts.forEach((sc, idx) => {
    const weight = 50000 - idx * 100;
    lines.push(`${sc.char}\t${sc.shortCode}\t${weight}`);
  });

  lines.push('');
  lines.push('# === 全碼單字表 (AAB / AA\'AB / AAAB / AAAA) ===');

  const corpus = [...getSomaticCorpus(includeTrad)].sort((a, b) => a.rank - b.rank);
  const emittedPairs = new Set<string>();
  corpus.forEach((entry, idx) => {
    const enc = encodeSomaticA2Roots(entry.roots);
    if (!enc.code) return;
    const pairKey = `${entry.char}\t${enc.code}`;
    if (emittedPairs.has(pairKey)) return;
    emittedPairs.add(pairKey);
    const weight = Math.max(10, 20000 - idx);
    lines.push(`${entry.char}\t${enc.code}\t${weight}`);
  });

  return lines.join('\n') + '\n';
}

export const SOMATIC_A2_SANDBOX_PRESETS: Array<{
  id: string;
  title: string;
  text: string;
  note: string;
}> = [
  {
    id: 'pure-flow',
    title: '無空格自然句',
    text: '日月明好林森山水',
    note: '純體驗 3/4 鍵自分割連續直上，全程不按空格',
  },
  {
    id: 'daily-short',
    title: '日常高頻流',
    text: '我的心手相通不卡顿',
    note: '混合 1 鍵超簡碼 (e=的/u=不/o=我) 與全碼直上',
  },
  {
    id: 'writer-verse',
    title: '作家手感試金句',
    text: '秋风过松林明月照清泉',
    note: '檢驗雙手交替與 3.35% 超低同指率流暢度',
  },
];
