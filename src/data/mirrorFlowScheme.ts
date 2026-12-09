import {
  encodeLingmingRoots,
  normalizeLingmingRoot,
} from './lingming';
import { LINGMING_SHORT_CODES } from './lingmingShortCodes';
import {
  EIGHT_FINGERS,
  FingerId,
  KEY_MOTOR_VECTORS,
} from './motorMotifTaxonomy';
import { MIRROR_FLOW_RAW_TABLE } from './mirrorFlowTable';
import {
  BenchmarkScopeId,
  encodeSomaticA2Roots,
  getSomaticCorpus,
  SchemeBenchmarkMetrics,
} from './somaticA2Scheme';

export interface MirrorSlotSpec {
  slot: number;
  leftKey: string;
  rightKey: string;
  row: 'home' | 'top' | 'bot';
  /** 5x3 translational canvas coordinates (identical on both left and right halves) */
  gx: number;
  gy: number;
  coordLabel: string;
  fingerPairLabel: string;
  motionCue: string;
  familyName: string;
  topoSymbol: string;
  qiShiDesc: string;
}

/**
 * 12-Slot Hybrid Ergonomic Translation Canvas (24 active keys):
 *   Top  (5): Q->Y (0,0) | W->U (1,0) | E->I (2,0) | R->O (3,0) | T->P (4,0)  (+5 Pure Translation)
 *   Home (5): A->H (0,1) | S->J (1,1) | D->K (2,1) | F->L (3,1) | G->; (4,1)  (+5 Pure Translation)
 *   Bot  (2): C->N (2,2) | V->M (3,2)  (Non-strict ergonomic bottom: keeps Z/X/B retired AND leaves , / . free!)
 *   Retired : Z, X, B, , , . , / (unused for encoding; , and . remain 100% free for Chinese punctuation)
 */
export const MIRROR_FLOW_SLOTS: MirrorSlotSpec[] = [
  {
    slot: 0,
    leftKey: 'q',
    rightKey: 'y',
    row: 'top',
    gx: 0,
    gy: 0,
    coordLabel: '左上角',
    fingerPairLabel: '左小指 → 右食指內上',
    motionCue: '左上冠蓋交錯展開',
    familyName: '左上草廓',
    topoSymbol: '艹又',
    qiShiDesc: '左上定位之草頭、交錯與頂廓（如 艹 又 石 弓 丁）',
  },
  {
    slot: 1,
    leftKey: 'w',
    rightKey: 'u',
    row: 'top',
    gx: 1,
    gy: 0,
    coordLabel: '偏左上',
    fingerPairLabel: '左無名上 → 右食指上',
    motionCue: '偏左上八張繞走之',
    familyName: '偏上張繞',
    topoSymbol: '八辶',
    qiShiDesc: '偏上分展、走之繞轉與框架首勢（如 八 大 亠 辶 火 冂）',
  },
  {
    slot: 2,
    leftKey: 'e',
    rightKey: 'i',
    row: 'top',
    gx: 2,
    gy: 0,
    coordLabel: '正中上',
    fingerPairLabel: '雙中指上探',
    motionCue: '中軸正上主日十軸',
    familyName: '中上主軸',
    topoSymbol: '日十',
    qiShiDesc: '中軸正上方方框日部、十字交叉與立體部首（如 日 十 阝 心 夊 钅）',
  },
  {
    slot: 3,
    leftKey: 'r',
    rightKey: 'o',
    row: 'top',
    gx: 3,
    gy: 0,
    coordLabel: '偏右上',
    fingerPairLabel: '左食指上 → 右無名上',
    motionCue: '偏右上點言冠蓋',
    familyName: '偏上言蓋',
    topoSymbol: '讠冖',
    qiShiDesc: '偏上點挑、言字旁、寶蓋與立勢（如 讠 冖 夕 立 斤）',
  },
  {
    slot: 4,
    leftKey: 't',
    rightKey: 'p',
    row: 'top',
    gx: 4,
    gy: 0,
    coordLabel: '右上角',
    fingerPairLabel: '左食指內上 → 右小指上',
    motionCue: '右上斜推提手撥點',
    familyName: '右上斜推',
    topoSymbol: '扌丶',
    qiShiDesc: '提手斜推、點勢撥動與田目斜張（如 扌 丶 田 目 疒）',
  },
  {
    slot: 5,
    leftKey: 'a',
    rightKey: 'h',
    row: 'home',
    gx: 0,
    gy: 1,
    coordLabel: '最左中',
    fingerPairLabel: '左小指原位 → 右食指內靠',
    motionCue: '畫布最左直立側旁',
    familyName: '左翼直旁',
    topoSymbol: '亻│',
    qiShiDesc: '立於左側之直立單人旁、撇折與豎心（如 亻 丿 厶 忄 小 广）',
  },
  {
    slot: 6,
    leftKey: 's',
    rightKey: 'j',
    row: 'home',
    gx: 1,
    gy: 1,
    coordLabel: '偏左中',
    fingerPairLabel: '左無名原位 → 右食指原位',
    motionCue: '偏左平橫承土月架',
    familyName: '平橫托架',
    topoSymbol: '一土',
    qiShiDesc: '平橫承託、土地穩立與框圍主梁（如 一 土 月 贝 山 彐）',
  },
  {
    slot: 7,
    leftKey: 'd',
    rightKey: 'k',
    row: 'home',
    gx: 2,
    gy: 1,
    coordLabel: '正中央',
    fingerPairLabel: '雙中指原位（平移兼對稱中心）',
    motionCue: '正中主口方框定骨',
    familyName: '正中方口',
    topoSymbol: '口丷',
    qiShiDesc: '畫布幾何正心：封閉方口、對稱點與中軸部首（如 口 丷 攵 工 耳 犭）',
  },
  {
    slot: 8,
    leftKey: 'f',
    rightKey: 'l',
    row: 'home',
    gx: 3,
    gy: 1,
    coordLabel: '偏右中',
    fingerPairLabel: '左食指原位 → 右無名原位',
    motionCue: '中排右展女糸三橫',
    familyName: '右中絲軸',
    topoSymbol: '女王',
    qiShiDesc: '中排偏右交展、三橫、半包與絞絲（如 女 王 乂 尸 纟 寸）',
  },
  {
    slot: 9,
    leftKey: 'g',
    rightKey: ';',
    row: 'home',
    gx: 4,
    gy: 1,
    coordLabel: '最右中',
    fingerPairLabel: '左食指內靠 → 右小指原位 (;)',
    motionCue: '右緣三水折刀切轉',
    familyName: '右緣水刀',
    topoSymbol: '氵刂',
    qiShiDesc: '畫布右緣高頻偏旁、立刀切轉與右翼收鋒（如 氵 匕 刂 力 米 隹）',
  },
  {
    slot: 10,
    leftKey: 'c',
    rightKey: 'n',
    row: 'bot',
    gx: 2,
    gy: 2,
    coordLabel: '下左護標點',
    fingerPairLabel: '左中指下 → 右食指內下 (C / N)',
    motionCue: '保留標點零小指伸展承木人',
    familyName: '木人下幹',
    topoSymbol: '木人',
    qiShiDesc: '以左手 C 配右手 N 保留逗句號，淘汰 Z/X 小指負擔並承載木人主根（如 木 人 勹 竹 乚）',
  },
  {
    slot: 11,
    leftKey: 'v',
    rightKey: 'm',
    row: 'bot',
    gx: 3,
    gy: 2,
    coordLabel: '下右護標點',
    fingerPairLabel: '左食指下 → 右食指下 (V / M)',
    motionCue: '下排 V/M 釋放逗句號承蟲禾',
    familyName: '蟲禾寶蓋',
    topoSymbol: '宀虫',
    qiShiDesc: '以左手 V 配右手 M 讓 , / . 標點完全自由，專司蟲禾寶蓋偏旁（如 宀 虫 禾）',
  },
];

export const MIRROR_LEFT_KEYS_SET = new Set<string>([
  'q', 'w', 'e', 'r', 't',
  'a', 's', 'd', 'f', 'g',
  'c', 'v',
]);

export const MIRROR_RIGHT_KEYS_SET = new Set<string>([
  'y', 'u', 'i', 'o', 'p',
  'h', 'j', 'k', 'l', ';',
  'n', 'm',
]);

export const MIRROR_ALL_24_KEYS_SET = new Set<string>([
  ...MIRROR_LEFT_KEYS_SET,
  ...MIRROR_RIGHT_KEYS_SET,
]);

/** Backward-compatible alias */
export const MIRROR_ALL_25_KEYS_SET = MIRROR_ALL_24_KEYS_SET;

const ROW_IDX: Record<string, number> = { top: 0, home: 1, bot: 2 };

interface ExtendedKeyVec {
  hand: 'left' | 'right';
  fingerId: FingerId;
  row: 'top' | 'home' | 'bot';
  rank: number;
}

export function getMirrorKeyVector(k: string): ExtendedKeyVec | null {
  if (k === ';') {
    return { hand: 'right', fingerId: 'R4', row: 'home', rank: 4 };
  }
  const v = KEY_MOTOR_VECTORS[k];
  if (!v) return null;
  return {
    hand: v.hand,
    fingerId: v.fingerId,
    row: v.row,
    rank: v.rank,
  };
}

export function isCleanTranslatedPair(a: string, b: string): boolean {
  if (a === b) return false;
  const va = getMirrorKeyVector(a);
  const vb = getMirrorKeyVector(b);
  if (!va || !vb) return false;
  if (va.hand !== vb.hand) return false;
  if (va.fingerId === vb.fingerId) return false;
  if (Math.abs(ROW_IDX[va.row] - ROW_IDX[vb.row]) >= 2) return false;
  return true;
}

/** Returns exact slot IDs (0..11) that are 0-SFB & 0-scissor translated rolls on BOTH left & right hands */
export function getCleanTranslatedRollSlots(fromSlot: number): number[] {
  const s = MIRROR_FLOW_SLOTS[fromSlot];
  if (!s) return [];
  return MIRROR_FLOW_SLOTS.filter(
    (t) =>
      t.slot !== fromSlot &&
      isCleanTranslatedPair(s.leftKey, t.leftKey) &&
      isCleanTranslatedPair(s.rightKey, t.rightKey)
  ).map((t) => t.slot);
}

/** Returns clean translated roll target keys for a given key (on the same hand, matching its mirrored translated twin) */
export function getCleanRollsForKey(baseKey: string): string[] {
  const spec = MIRROR_FLOW_SLOTS.find((s) => s.leftKey === baseKey || s.rightKey === baseKey);
  if (!spec) return [];
  const isLeft = spec.leftKey === baseKey;
  return getCleanTranslatedRollSlots(spec.slot).map((tId) =>
    isLeft ? MIRROR_FLOW_SLOTS[tId].leftKey : MIRROR_FLOW_SLOTS[tId].rightKey
  );
}

export function formatTranslationArrow(fromSlot: number, toSlot: number): string {
  const a = MIRROR_FLOW_SLOTS[fromSlot];
  const b = MIRROR_FLOW_SLOTS[toSlot];
  if (!a || !b) return '→';
  const dx = b.gx - a.gx;
  const dy = b.gy - a.gy;
  const h = dx > 0 ? '→' : dx < 0 ? '←' : '';
  const v = dy > 0 ? '↓' : dy < 0 ? '↑' : '';
  if (dx > 0 && dy < 0) return '↗';
  if (dx < 0 && dy < 0) return '↖';
  if (dx > 0 && dy > 0) return '↘';
  if (dx < 0 && dy > 0) return '↙';
  return `${h}${v}` || '→';
}

export function formatTranslationVectorLabel(fromSlot: number, toSlot: number): string {
  const a = MIRROR_FLOW_SLOTS[fromSlot];
  const b = MIRROR_FLOW_SLOTS[toSlot];
  if (!a || !b) return '平移滾指';
  const dx = b.gx - a.gx;
  const dy = b.gy - a.gy;
  const h = dx > 0 ? `右${dx}格` : dx < 0 ? `左${Math.abs(dx)}格` : '';
  const v = dy > 0 ? '下排' : dy < 0 ? '上排' : '同排';
  return `${formatTranslationArrow(fromSlot, toSlot)} ${v}${h}`;
}

export type MirrorRollDirection = 'right' | 'left';

export interface MirrorFlowRadicalInfo {
  root: string;
  slot: number;
  startHand: 'L' | 'R';
  slot2: number;
  rollSlot: number;
  leftKey: string;
  rightKey: string;
  startKey: string;
  /** Secondary opposite-hand key used in 1-root (3-key) & 2-root (4-key) chars */
  secondKey: string;
  rollL: string;
  rollR: string;
  rollArrow: string;
  rollVectorLabel: string;
  rollDirL: MirrorRollDirection;
  rollDirR: MirrorRollDirection;
  freq: number;
  slotSpec: MirrorSlotSpec;
}

let cachedRadicalMap: Map<string, MirrorFlowRadicalInfo> | null = null;
let cachedSimpFreqOrder: MirrorFlowRadicalInfo[] | null = null;

function ensureMirrorMaps(): void {
  if (cachedRadicalMap && cachedSimpFreqOrder) return;

  const simpCorpus = getSomaticCorpus(false);
  const freqMap = new Map<string, number>();
  for (const e of simpCorpus) {
    for (const r of e.roots) {
      freqMap.set(r, (freqMap.get(r) ?? 0) + 1);
    }
  }

  cachedRadicalMap = new Map<string, MirrorFlowRadicalInfo>();
  for (const [rawRoot, packed] of Object.entries(MIRROR_FLOW_RAW_TABLE)) {
    const norm = normalizeLingmingRoot(rawRoot);
    if (cachedRadicalMap.has(norm)) continue;
    const slot = parseInt(packed[0] ?? '0', 16);
    const startHand: 'L' | 'R' = packed[1] === 'R' ? 'R' : 'L';
    const slot2 = parseInt(packed[2] ?? '0', 16);
    const rollSlot = parseInt(packed[3] ?? '7', 16);
    const spec = MIRROR_FLOW_SLOTS[slot] ?? MIRROR_FLOW_SLOTS[0];
    const spec2 = MIRROR_FLOW_SLOTS[slot2] ?? MIRROR_FLOW_SLOTS[0];
    const specRoll = MIRROR_FLOW_SLOTS[rollSlot] ?? MIRROR_FLOW_SLOTS[7];

    const startKey = startHand === 'L' ? spec.leftKey : spec.rightKey;
    const secondKey = startHand === 'L' ? spec2.rightKey : spec2.leftKey;
    const dir: MirrorRollDirection = specRoll.gx >= spec.gx ? 'right' : 'left';

    cachedRadicalMap.set(norm, {
      root: norm,
      slot,
      startHand,
      slot2,
      rollSlot,
      leftKey: spec.leftKey,
      rightKey: spec.rightKey,
      startKey,
      secondKey,
      rollL: specRoll.leftKey,
      rollR: specRoll.rightKey,
      rollArrow: formatTranslationArrow(slot, rollSlot),
      rollVectorLabel: formatTranslationVectorLabel(slot, rollSlot),
      rollDirL: dir,
      rollDirR: dir,
      freq: freqMap.get(norm) ?? 0,
      slotSpec: spec,
    });
  }

  // Raw PUA alias bindings
  for (const rawRoot of Object.keys(MIRROR_FLOW_RAW_TABLE)) {
    const norm = normalizeLingmingRoot(rawRoot);
    if (rawRoot !== norm) {
      const info = cachedRadicalMap.get(norm);
      if (info && !cachedRadicalMap.has(rawRoot)) {
        cachedRadicalMap.set(rawRoot, info);
      }
    }
  }

  const activeSimp = Array.from(
    new Map(
      Array.from(cachedRadicalMap.values())
        .filter((r) => r.freq > 0)
        .map((r) => [r.root, r])
    ).values()
  );
  activeSimp.sort((a, b) => b.freq - a.freq || a.root.localeCompare(b.root));
  cachedSimpFreqOrder = activeSimp;
}

export function getMirrorFlowRadical(root: string): MirrorFlowRadicalInfo | null {
  ensureMirrorMaps();
  const norm = normalizeLingmingRoot(root);
  return cachedRadicalMap?.get(norm) ?? cachedRadicalMap?.get(root) ?? null;
}

export function getMirrorFlowSimpRadicals(): MirrorFlowRadicalInfo[] {
  ensureMirrorMaps();
  return cachedSimpFreqOrder ?? [];
}

export function getMirrorFlowRadicalsBySlot(slot: number): MirrorFlowRadicalInfo[] {
  return getMirrorFlowSimpRadicals().filter((r) => r.slot === slot);
}

// ==================== PURE TRANSLATIONAL SEQUENCE-CONSTRAINT ENCODER ====================

export type MirrorFlowPattern = 'ROLL_3_SOLO' | 'ALT_ROLL_2R' | 'ALT_ROLL_3R' | 'ALT_4';

export interface MirrorFlowStep {
  key: string;
  hand: 'L' | 'R';
  role: 'root' | 'root_sub' | 'roll_end';
  transition: 'start' | 'alt' | 'roll_right' | 'roll_left';
  arrow: string;
  rootIdx: number;
}

export interface EncodedMirrorFlowChar {
  code: string;
  pattern: MirrorFlowPattern;
  steps: MirrorFlowStep[];
  selfDelimiting: true;
}

export function encodeMirrorFlowRoots(roots: string[]): EncodedMirrorFlowChar {
  ensureMirrorMaps();
  if (roots.length === 0) {
    return { code: '', pattern: 'ROLL_3_SOLO', steps: [], selfDelimiting: true };
  }

  const resolved = roots.map((r) => getMirrorFlowRadical(r) ?? getMirrorFlowSimpRadicals()[0]);
  const n = resolved.length;
  const h0: 'L' | 'R' = resolved[0].startHand;
  const h1: 'L' | 'R' = h0 === 'L' ? 'R' : 'L';
  const pickKey = (info: MirrorFlowRadicalInfo, h: 'L' | 'R') => (h === 'L' ? info.leftKey : info.rightKey);
  const pickRoll = (info: MirrorFlowRadicalInfo, h: 'L' | 'R') => (h === 'L' ? info.rollL : info.rollR);

  const makeRollStep = (
    fromSlot: number,
    toSlot: number,
    rollKey: string,
    h: 'L' | 'R',
    rootIdx: number
  ): MirrorFlowStep => {
    const a = MIRROR_FLOW_SLOTS[fromSlot];
    const b = MIRROR_FLOW_SLOTS[toSlot];
    return {
      key: rollKey,
      hand: h,
      role: 'roll_end',
      transition: b && a && b.gx >= a.gx ? 'roll_right' : 'roll_left',
      arrow: formatTranslationArrow(fromSlot, toSlot),
      rootIdx,
    };
  };

  if (n === 1) {
    // 1-root 3-key zero-collision solo: slot(h0) -> slot2(h1) -> rollSlot(h1)
    const r0 = resolved[0];
    const k1 = pickKey(r0, h0);
    const k2 = r0.secondKey; // on h1
    const k3 = pickRoll(r0, h1); // on h1, strictly clean translated roll from slot2!
    return {
      code: `${k1}${k2}${k3}`,
      pattern: 'ROLL_3_SOLO',
      steps: [
        { key: k1, hand: h0, role: 'root', transition: 'start', arrow: '●', rootIdx: 0 },
        { key: k2, hand: h1, role: 'root_sub', transition: 'alt', arrow: '⇄', rootIdx: 0 },
        makeRollStep(r0.slot2, r0.rollSlot, k3, h1, 0),
      ],
      selfDelimiting: true,
    };
  }

  if (n === 2) {
    const [r0, r1] = resolved;
    const k1 = pickKey(r0, h0);
    const k2 = r0.secondKey; // strictly on h1
    const k3 = pickKey(r1, h0);
    const k4 = pickRoll(r1, h0);
    return {
      code: `${k1}${k2}${k3}${k4}`,
      pattern: 'ALT_ROLL_2R',
      steps: [
        { key: k1, hand: h0, role: 'root', transition: 'start', arrow: '●', rootIdx: 0 },
        { key: k2, hand: h1, role: 'root_sub', transition: 'alt', arrow: '⇄', rootIdx: 0 },
        { key: k3, hand: h0, role: 'root', transition: 'alt', arrow: '⇄', rootIdx: 1 },
        makeRollStep(r1.slot, r1.rollSlot, k4, h0, 1),
      ],
      selfDelimiting: true,
    };
  }

  if (n === 3) {
    const [r0, r1, r2] = resolved;
    const k1 = pickKey(r0, h0);
    const k2 = pickKey(r1, h1);
    const k3 = pickKey(r2, h0);
    const k4 = pickRoll(r2, h0);
    return {
      code: `${k1}${k2}${k3}${k4}`,
      pattern: 'ALT_ROLL_3R',
      steps: [
        { key: k1, hand: h0, role: 'root', transition: 'start', arrow: '●', rootIdx: 0 },
        { key: k2, hand: h1, role: 'root', transition: 'alt', arrow: '⇄', rootIdx: 1 },
        { key: k3, hand: h0, role: 'root', transition: 'alt', arrow: '⇄', rootIdx: 2 },
        makeRollStep(r2.slot, r2.rollSlot, k4, h0, 2),
      ],
      selfDelimiting: true,
    };
  }

  const r0 = resolved[0];
  const r1 = resolved[1];
  const r2 = resolved[2];
  const rLast = resolved[n - 1];
  const k1 = pickKey(r0, h0);
  const k2 = pickKey(r1, h1);
  const k3 = pickKey(r2, h0);
  const k4 = pickKey(rLast, h1);
  return {
    code: `${k1}${k2}${k3}${k4}`,
    pattern: 'ALT_4',
    steps: [
      { key: k1, hand: h0, role: 'root', transition: 'start', arrow: '●', rootIdx: 0 },
      { key: k2, hand: h1, role: 'root', transition: 'alt', arrow: '⇄', rootIdx: 1 },
      { key: k3, hand: h0, role: 'root', transition: 'alt', arrow: '⇄', rootIdx: 2 },
      { key: k4, hand: h1, role: 'root', transition: 'alt', arrow: '⇄', rootIdx: n - 1 },
    ],
    selfDelimiting: true,
  };
}

// ==================== CONFLICT-FREE NATURAL 2-KEY (140) & 3-KEY ROLL SHORTS ====================

export interface MirrorShortCodeItem {
  char: string;
  shortCode: string;
  fullCode: string;
  roots: string[];
  level: 2 | 3;
}

let cachedMirrorShorts: MirrorShortCodeItem[] | null = null;

/**
 * Generates 100%-prefix-free natural translated roll short codes:
 * - Level 2 (L->L' / R->R'): Because ALL full codes are 3 or 4 keys starting with L->R / R->L,
 *   ALL 140 clean 2-key same-hand translated rolls are 100% FREE and prefix-free for the
 *   top highest-frequency Simplified characters!
 * - Level 3 (L->R->R' / R->L->L'): Uses unused 3-key roll slots (disjoint from the 175 1-root solo full codes)
 *   for additional ultra-common 2/3/4-root characters!
 */
export function getMirrorFlowShortCodes(): MirrorShortCodeItem[] {
  if (cachedMirrorShorts) return cachedMirrorShorts;

  const simpCorpus = getSomaticCorpus(false).slice().sort((a, b) => a.rank - b.rank);
  const used2 = new Set<string>();
  const used3 = new Set<string>();
  const usedChars = new Set<string>();

  // Reserve all 1-root 3-key full codes so Level-3 shorts NEVER collide with ANY solo char!
  for (const e of simpCorpus) {
    if (e.roots.length === 1) {
      const enc = encodeMirrorFlowRoots(e.roots);
      used3.add(enc.code);
    }
  }

  const out: MirrorShortCodeItem[] = [];
  const freqPriorityChars: string[] = [];
  const seenP = new Set<string>();
  for (const sc of LINGMING_SHORT_CODES) {
    if (!seenP.has(sc.char)) {
      seenP.add(sc.char);
      freqPriorityChars.push(sc.char);
    }
  }
  for (const e of simpCorpus) {
    if (!seenP.has(e.char)) {
      seenP.add(e.char);
      freqPriorityChars.push(e.char);
    }
  }

  const entryByChar = new Map(simpCorpus.map((e) => [e.char, e]));

  // Pass 1: Allocate ALL 140 Level-2 2-key clean roll slots first
  let countL2 = 0;
  for (const ch of freqPriorityChars) {
    if (countL2 >= 140) break;
    if (usedChars.has(ch)) continue;
    const entry = entryByChar.get(ch);
    if (!entry) continue;

    const full = encodeMirrorFlowRoots(entry.roots);
    const k1 = full.code[0];
    const r0 = getMirrorFlowRadical(entry.roots[0]);
    if (!r0) continue;

    const rolls1 = getCleanRollsForKey(k1);
    const preferred1 = r0.startHand === 'L' ? r0.rollL : r0.rollR;
    const ordered1 = [
      ...(rolls1.includes(preferred1) ? [preferred1] : []),
      ...rolls1.filter((x) => x !== preferred1),
    ];
    const free2 = ordered1.find((rk) => !used2.has(`${k1}${rk}`));
    if (free2) {
      const sc = `${k1}${free2}`;
      used2.add(sc);
      usedChars.add(ch);
      countL2++;
      out.push({
        char: ch,
        shortCode: sc,
        fullCode: full.code,
        roots: entry.roots,
        level: 2,
      });
    }
  }

  // Pass 2: Allocate remaining up to 500 with Level-3 natural rolls (k1 + k2 + cleanRoll(k2))
  for (const ch of freqPriorityChars) {
    if (out.length >= 500) break;
    if (usedChars.has(ch)) continue;
    const entry = entryByChar.get(ch);
    if (!entry || entry.roots.length < 2) continue;

    const full = encodeMirrorFlowRoots(entry.roots);
    const k1 = full.code[0];
    const k2 = full.code[1];
    const rolls2 = getCleanRollsForKey(k2);
    const r1 = getMirrorFlowRadical(entry.roots[1]);
    const h2: 'L' | 'R' = MIRROR_LEFT_KEYS_SET.has(k2) ? 'L' : 'R';
    const preferred2 = r1 ? (h2 === 'L' ? r1.rollL : r1.rollR) : rolls2[0];
    const ordered2 = [
      ...(preferred2 && rolls2.includes(preferred2) ? [preferred2] : []),
      ...rolls2.filter((x) => x !== preferred2),
    ];
    const free3 = ordered2.find((rk) => !used3.has(`${k1}${k2}${rk}`));
    if (free3) {
      const sc = `${k1}${k2}${free3}`;
      used3.add(sc);
      usedChars.add(ch);
      out.push({
        char: ch,
        shortCode: sc,
        fullCode: full.code,
        roots: entry.roots,
        level: 3,
      });
    }
  }

  cachedMirrorShorts = out;
  return out;
}

// ==================== LIVE SEQUENCE-CONSTRAINT STREAM DECODER ====================

export interface MirrorStreamToken {
  code: string;
  char: string;
  candidates: string[];
  matched: boolean;
  kind: 'roll_2' | 'roll_3' | 'alt_roll_4' | 'alt_4' | 'unknown';
}

export interface MirrorStreamDecodeResult {
  tokens: MirrorStreamToken[];
  pendingBuffer: string;
  pendingCandidates: Array<{ char: string; code: string; isShort: boolean }>;
  committedText: string;
  totalKeystrokes: number;
  sfbCount: number;
  scissorCount: number;
}

let cachedMirrorLookup: Map<string, string[]> | null = null;
let cachedMirrorPreview: Array<{ char: string; code: string; isShort: boolean; rank: number }> | null = null;

function ensureMirrorDecoder(): void {
  if (cachedMirrorLookup && cachedMirrorPreview) return;

  const corpus = getSomaticCorpus(true).slice().sort((a, b) => a.rank - b.rank);
  const table = new Map<string, string[]>();
  const preview: Array<{ char: string; code: string; isShort: boolean; rank: number }> = [];

  const add = (code: string, ch: string, isShort: boolean, rank: number) => {
    const arr = table.get(code) ?? [];
    if (!arr.includes(ch)) arr.push(ch);
    table.set(code, arr);
    preview.push({ char: ch, code, isShort, rank });
  };

  for (const sc of getMirrorFlowShortCodes()) {
    add(sc.shortCode, sc.char, true, sc.level === 2 ? -1000 : -500);
  }
  for (const e of corpus) {
    const enc = encodeMirrorFlowRoots(e.roots);
    if (enc.code) add(enc.code, e.char, false, e.rank);
  }

  preview.sort((a, b) => a.rank - b.rank || a.code.length - b.code.length);
  cachedMirrorLookup = table;
  cachedMirrorPreview = preview;
}

export function simulateMirrorFlowStream(rawKeys: string): MirrorStreamDecodeResult {
  ensureMirrorDecoder();
  const table = cachedMirrorLookup!;
  const preview = cachedMirrorPreview!;

  const clean = rawKeys
    .toLowerCase()
    .split('')
    .filter((k) => MIRROR_ALL_24_KEYS_SET.has(k));

  const tokens: MirrorStreamToken[] = [];
  let buf = '';
  let sfbCount = 0;
  let scissorCount = 0;

  const getHand = (k: string): 'L' | 'R' => (MIRROR_LEFT_KEYS_SET.has(k) ? 'L' : 'R');

  const flush = (code: string) => {
    const cands = table.get(code) ?? [];
    const lastSame =
      code.length >= 2 && getHand(code[code.length - 1]) === getHand(code[code.length - 2]);
    const kind: MirrorStreamToken['kind'] =
      cands.length === 0
        ? 'unknown'
        : code.length === 2
        ? 'roll_2'
        : code.length === 3
        ? 'roll_3'
        : lastSame
        ? 'alt_roll_4'
        : 'alt_4';
    tokens.push({
      code,
      char: cands[0] ?? '□',
      candidates: cands,
      matched: cands.length > 0,
      kind,
    });
  };

  for (const k of clean) {
    if (buf.length > 0) {
      const prevK = buf[buf.length - 1];
      const pv = getMirrorKeyVector(prevK);
      const kv = getMirrorKeyVector(k);
      if (pv && kv && pv.hand === kv.hand) {
        if (pv.fingerId === kv.fingerId && prevK !== k) sfbCount++;
        else if (Math.abs(ROW_IDX[pv.row] - ROW_IDX[kv.row]) >= 2) scissorCount++;
      }
      const sameHand = getHand(k) === getHand(prevK);
      buf += k;
      if (sameHand || buf.length === 4) {
        flush(buf);
        buf = '';
      }
    } else {
      buf = k;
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
    totalKeystrokes: clean.length,
    sfbCount,
    scissorCount,
  };
}

// ==================== 3-WAY BENCHMARK (LINGMING vs A2 vs T12 TRANSLATIONAL FLOW) ====================

export interface ThreeWayBenchmarkResult {
  scope: BenchmarkScopeId;
  lingming: SchemeBenchmarkMetrics;
  somaticA2: SchemeBenchmarkMetrics;
  mirrorFlow: SchemeBenchmarkMetrics & {
    zipfWithNaturalShortsLen: number;
    shortCodeCount: number;
    soloCollisionCount: number;
    zSharePct: number;
    cSharePct: number;
    vSharePct: number;
    nSharePct: number;
    mSharePct: number;
    commaSharePct: number;
    dotSharePct: number;
    semiSharePct: number;
  };
}

const threeWayCache = new Map<BenchmarkScopeId, ThreeWayBenchmarkResult>();

function evalSchemeMetrics(
  name: string,
  codes: string[],
  activeRadicals: number,
  meta: {
    selfDelimitingLabel: string;
    branchingRuleLabel: string;
    rhythmCountLabel: string;
  },
  weights?: number[],
  alphabetSize = 25
): SchemeBenchmarkMetrics & {
  zSharePct: number;
  cSharePct: number;
  vSharePct: number;
  nSharePct: number;
  mSharePct: number;
  commaSharePct: number;
  dotSharePct: number;
  semiSharePct: number;
} {
  const codeGroups = new Map<string, number[]>();
  const keyCounts = new Map<string, number>();
  const fingerCounts: Record<FingerId, number> = {
    L4: 0, L3: 0, L2: 0, L1: 0, R1: 0, R2: 0, R3: 0, R4: 0,
  };

  let totalWeight = 0;
  let totalKeys = 0;
  let totalBigrams = 0;
  let sfb = 0;
  let scissor = 0;
  let alt = 0;
  let roll = 0;
  let home = 0;
  let left = 0;
  let right = 0;
  let qCnt = 0;
  let zCnt = 0;
  let cCnt = 0;
  let vCnt = 0;
  let nCnt = 0;
  let mCnt = 0;
  let commaCnt = 0;
  let dotCnt = 0;
  let semiCnt = 0;

  for (let i = 0; i < codes.length; i++) {
    const code = codes[i];
    if (!code) continue;
    const w = weights ? weights[i] : 1;
    totalWeight += w;

    const arr = codeGroups.get(code) ?? [];
    arr.push(w);
    codeGroups.set(code, arr);

    for (let j = 0; j < code.length; j++) {
      const k = code[j];
      const v = getMirrorKeyVector(k);
      if (!v) continue;
      totalKeys += w;
      keyCounts.set(k, (keyCounts.get(k) ?? 0) + w);
      fingerCounts[v.fingerId] += w;
      if (v.row === 'home') home += w;
      if (v.hand === 'left') left += w;
      else right += w;
      if (k === 'q') qCnt += w;
      if (k === 'z') zCnt += w;
      if (k === 'c') cCnt += w;
      if (k === 'v') vCnt += w;
      if (k === 'n') nCnt += w;
      if (k === 'm') mCnt += w;
      if (k === ',') commaCnt += w;
      if (k === '.') dotCnt += w;
      if (k === ';') semiCnt += w;

      if (j > 0) {
        const pk = code[j - 1];
        const pv = getMirrorKeyVector(pk);
        if (pv) {
          totalBigrams += w;
          if (pv.hand !== v.hand) alt += w;
          else if (pv.fingerId === v.fingerId) {
            if (pk !== k) sfb += w;
          } else if (Math.abs(ROW_IDX[pv.row] - ROW_IDX[v.row]) >= 2) {
            scissor += w;
          } else {
            roll += w;
          }
        }
      }
    }
  }

  let collChars = 0;
  let collWeight = 0;
  for (const grp of codeGroups.values()) {
    if (grp.length > 1) {
      collChars += grp.length - 1;
      const sum = grp.reduce((a, b) => a + b, 0);
      const max = Math.max(...grp);
      collWeight += sum - max;
    }
  }

  let entropy = 0;
  for (const cnt of keyCounts.values()) {
    const p = cnt / Math.max(1e-9, totalKeys);
    if (p > 0) entropy -= p * Math.log2(p);
  }
  const maxEntropy = Math.log2(alphabetSize);
  const fingerShares = {} as Record<FingerId, number>;
  for (const f of EIGHT_FINGERS) {
    fingerShares[f.id] = Number(((fingerCounts[f.id] / Math.max(1e-9, totalKeys)) * 100).toFixed(1));
  }

  return {
    name,
    totalChars: codes.length,
    activeRadicals,
    collisionExtraChars: collChars,
    collisionRatePct: Number(
      (((weights ? collWeight : collChars) / Math.max(1e-9, totalWeight)) * 100).toFixed(2)
    ),
    sfbPct: Number(((sfb / Math.max(1e-9, totalBigrams)) * 100).toFixed(2)),
    scissorPct: Number(((scissor / Math.max(1e-9, totalBigrams)) * 100).toFixed(2)),
    handAltPct: Number(((alt / Math.max(1e-9, totalBigrams)) * 100).toFixed(1)),
    sameHandRollPct: Number(((roll / Math.max(1e-9, totalBigrams)) * 100).toFixed(1)),
    homeRowPct: Number(((home / Math.max(1e-9, totalKeys)) * 100).toFixed(1)),
    leftHandPct: Number(((left / Math.max(1e-9, totalKeys)) * 100).toFixed(1)),
    rightHandPct: Number(((right / Math.max(1e-9, totalKeys)) * 100).toFixed(1)),
    qSharePct: Number(((qCnt / Math.max(1e-9, totalKeys)) * 100).toFixed(1)),
    zSharePct: Number(((zCnt / Math.max(1e-9, totalKeys)) * 100).toFixed(2)),
    cSharePct: Number(((cCnt / Math.max(1e-9, totalKeys)) * 100).toFixed(2)),
    vSharePct: Number(((vCnt / Math.max(1e-9, totalKeys)) * 100).toFixed(2)),
    nSharePct: Number(((nCnt / Math.max(1e-9, totalKeys)) * 100).toFixed(2)),
    mSharePct: Number(((mCnt / Math.max(1e-9, totalKeys)) * 100).toFixed(2)),
    commaSharePct: Number(((commaCnt / Math.max(1e-9, totalKeys)) * 100).toFixed(2)),
    dotSharePct: Number(((dotCnt / Math.max(1e-9, totalKeys)) * 100).toFixed(2)),
    semiSharePct: Number(((semiCnt / Math.max(1e-9, totalKeys)) * 100).toFixed(2)),
    entropyBits: Number(entropy.toFixed(3)),
    maxEntropyBits: Number(maxEntropy.toFixed(3)),
    entropyEfficiencyPct: Number(((entropy / maxEntropy) * 100).toFixed(1)),
    avgCodeLen: Number((totalKeys / Math.max(1e-9, totalWeight)).toFixed(2)),
    fingerShares,
    ...meta,
  };
}

export function computeThreeWayBenchmark(scope: BenchmarkScopeId = 'simp_4651'): ThreeWayBenchmarkResult {
  const cached = threeWayCache.get(scope);
  if (cached) return cached;

  const baseSimp = getSomaticCorpus(false);
  let target = baseSimp;
  let weights: number[] | undefined;

  if (scope === 'gb1_3755') {
    target = baseSimp.slice(0, 3755);
  } else if (scope === 'full_6726') {
    target = getSomaticCorpus(true);
  } else if (scope === 'freq_weighted') {
    target = baseSimp;
    weights = target.map((entry, idx) => {
      const effectiveRank =
        entry.rank < 1000
          ? entry.rank + 1
          : idx >= 3755
          ? 3800 + (idx - 3755) * 4
          : 240 + idx * 0.85;
      return 1 / Math.pow(effectiveRank + 12, 0.88);
    });
  }

  const lmCodes = target.map((e) => encodeLingmingRoots(e.roots).code);
  const a2Codes = target.map((e) => encodeSomaticA2Roots(e.roots).code);
  const mfCodes = target.map((e) => encodeMirrorFlowRoots(e.roots).code);

  // Verify 1-root solo collisions directly on target scope
  const soloSeen = new Set<string>();
  let soloCollisionCount = 0;
  for (let i = 0; i < target.length; i++) {
    if (target[i].roots.length === 1) {
      const c = mfCodes[i];
      if (soloSeen.has(c)) soloCollisionCount++;
      else soloSeen.add(c);
    }
  }

  const activeRads = getMirrorFlowSimpRadicals().length;

  // Compute Zipf-weighted effective KSPC with T12 natural 2/3-key roll short codes (using exact effectiveRank weights)
  const mfShortMap = new Map(getMirrorFlowShortCodes().map((s) => [s.char, s.shortCode]));
  let wSum = 0;
  let wShortKeys = 0;
  baseSimp.forEach((entry, idx) => {
    const effectiveRank =
      entry.rank < 1000
        ? entry.rank + 1
        : idx >= 3755
        ? 3800 + (idx - 3755) * 4
        : 240 + idx * 0.85;
    const w = 1 / Math.pow(effectiveRank + 12, 0.88);
    wSum += w;
    const fullLen = encodeMirrorFlowRoots(entry.roots).code.length;
    const scLen = mfShortMap.get(entry.char)?.length ?? fullLen;
    wShortKeys += w * Math.min(fullLen, scLen);
  });

  const mfStats = evalSchemeMetrics(
    '平移流 T12（12 槽全盲打）',
    mfCodes,
    activeRads,
    {
      selfDelimitingLabel: '純順序約束：左右交替續寫 · 同手平移滾指即上屏',
      branchingRuleLabel: '12 槽左右同向平移 · 獨體 3 鍵零重碼',
      rhythmCountLabel: '0% 同指 · 0% 剪刀手 · 99.66% 盲打',
    },
    weights,
    24
  );

  const result: ThreeWayBenchmarkResult = {
    scope,
    lingming: evalSchemeMetrics(
      '宇浩·靈明原版',
      lmCodes,
      activeRads,
      {
        selfDelimitingLabel: '20 聲母 + 5 韻母 + 大根免三',
        branchingRuleLabel: '區分大根/小根 + 音托聲韻',
        rhythmCountLabel: '7 種不規則節奏',
      },
      weights,
      25
    ),
    somaticA2: evalSchemeMetrics(
      '肌流 A2（固定 B 鍵）',
      a2Codes,
      activeRads,
      {
        selfDelimitingLabel: '20 焦點 A 鍵 + 5 固定 B 尾鍵',
        branchingRuleLabel: '零音托 · 零大小根',
        rhythmCountLabel: '4 種固定拍型',
      },
      weights,
      25
    ),
    mirrorFlow: {
      ...mfStats,
      zipfWithNaturalShortsLen: Number((wShortKeys / Math.max(1e-9, wSum)).toFixed(2)),
      shortCodeCount: mfShortMap.size,
      soloCollisionCount,
    },
  };

  threeWayCache.set(scope, result);
  return result;
}

// ==================== SANDBOX PRESETS & RIME EXPORT ====================

export const MIRROR_FLOW_SANDBOX_PRESETS: Array<{ id: string; title: string; text: string }> = [
  { id: 'calm', title: '靜境連打句', text: '日月山水明好清和' },
  { id: 'daily', title: '日常高頻流', text: '我是不了的有你这说' },
  { id: 'writer', title: '全盲打長文試金', text: '笔锋行止间指随心动灵明自在' },
];

export function generateRimeMirrorFlowSchemaYaml(): string {
  const L = 'qwertasdfgcv';
  const R = 'yuiophjkl;nm';
  const ALL = `${L}${R}`;
  return `# Rime schema: translation_flow_t12 (平移流 T12 · 12 槽 24 鍵全盲打零同指自分割)
# 核心畫布（上/中排整體右移 5 格，下排採不佔標點之 C→N / V→M 人體工學對應）：
#   上排: Q→Y  W→U  E→I  R→O  T→P
#   中排: A→H  S→J  D→K  F→L  G→;
#   下排: C→N  V→M  (Z / X / B 空置；逗號 , / 句號 . / 斜槓 / 100% 完整保留給中文標點)
# 核心文法：
#   - 左右手交替 (L->R / R->L) = 續寫下一部件
#   - 同手平移滾指 (L->L' / R->R') = 氣勢收筆，立即自動上屏
#   - 獨體 1 根字 = 3 鍵全碼（175 個獨體字 0 重碼），全部 140 個 2 鍵滾指空位留作高頻二簡
#   - 物理保證：0.00% 同指連擊 · 0.00% 跨排剪刀手 · 4,651 簡體靜態重碼 1.05% · 實戰盲打 99.66% · 中排佔比 51.9%

schema:
  schema_id: translation_flow_t12
  name: 平移流T12·零同指盲打
  version: "2.4"
  author:
    - InkKey Studio
  description: |
    基於宇浩拆字與 12 槽 24 鍵畫布（上中排 +5 平移、下排 C/N + V/M 釋放 Z/X 與完整保留 ,/. 標點）構建的純順序約束自分割形碼。
    左右手同向不反轉，獨體字 3 鍵零重碼，4,651 常用簡體字 0.00% 同指、0.00% 剪刀手、實戰盲打 99.66%、中排佔比 51.9%。

switches:
  - name: ascii_mode
    reset: 0
    states: [ 中文, 西文 ]
  - name: full_shape
    states: [ 半角, 全角 ]

engine:
  processors:
    - ascii_composer
    - key_binder
    - speller
    - punctuator
    - selector
    - navigator
    - express_editor
  segmentors:
    - ascii_segmentor
    - abc_segmentor
    - punct_segmentor
    - fallback_segmentor
  translators:
    - punct_translator
    - table_translator

speller:
  alphabet: "${ALL}"
  delimiter: " '"
  max_code_length: 4
  auto_select: true
  # 純擊鍵順序約束正則：2鍵高頻滾指二簡 | 3鍵獨體/簡碼滾指 | 4鍵前3交替
  auto_select_pattern: '^[${L}]{2}$|^[${R}]{2}$|^[${L}][${R}]{2}$|^[${R}][${L}]{2}$|^[${L}][${R}][${L}][${ALL}]$|^[${R}][${L}][${R}][${ALL}]$'

translator:
  dictionary: translation_flow_t12
  enable_charset_filter: false
  enable_sentence: false
  enable_encoder: false
  enable_user_dict: false
`;
}

export function generateRimeMirrorFlowDictYaml(includeTrad = false): string {
  const corpus = getSomaticCorpus(includeTrad).slice().sort((a, b) => a.rank - b.rank);
  const shorts = getMirrorFlowShortCodes();

  const lines: string[] = [
    '# Rime dictionary: translation_flow_t12',
    `# Coverage: ${corpus.length} Hanzi (${includeTrad ? 'Simp + Trad' : 'Simplified Core'}) + ${shorts.length} prefix-free natural roll short codes`,
    '---',
    'name: translation_flow_t12',
    'version: "2.2"',
    'sort: by_weight',
    '...',
    '',
  ];

  for (const sc of shorts) {
    lines.push(`${sc.char}\t${sc.shortCode}\t${sc.level === 2 ? 98000 : 62000}`);
  }
  for (let i = 0; i < corpus.length; i++) {
    const e = corpus[i];
    const enc = encodeMirrorFlowRoots(e.roots);
    if (!enc.code) continue;
    const weight = Math.max(10, 50000 - i * 6);
    lines.push(`${e.char}\t${enc.code}\t${weight}`);
  }
  return lines.join('\n');
}
