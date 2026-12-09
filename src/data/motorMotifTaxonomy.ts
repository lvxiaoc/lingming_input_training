import {
  LINGMING_CHAMBERS,
  LINGMING_CHAR_SPLITS,
  encodeLingmingRoots,
  normalizeLingmingRoot,
} from './lingming';
import { getExtendedLingmingMap } from './lingmingExtendedSplits';
import { SOMATIC_A2_RAW_TABLE } from './somaticA2Table';

export type MotorHand = 'left' | 'right';
export type FingerId = 'L4' | 'L3' | 'L2' | 'L1' | 'R1' | 'R2' | 'R3' | 'R4';
export type ReachVector = 'home' | 'up' | 'down' | 'in' | 'in_up' | 'in_down';

export type MotorPatternId =
  | 'mirror_clap'
  | 'pendulum_alt'
  | 'palm_roll'
  | 'finger_recoil'
  | 'single_palm_trio'
  | 'combo_flow';

export interface FingerDescriptor {
  id: FingerId;
  hand: MotorHand;
  /** 1 = index, 2 = middle, 3 = ring, 4 = pinky */
  rank: 1 | 2 | 3 | 4;
  shortLabel: string;
  fullLabel: string;
  /** Anatomical order left-to-right 0..7 */
  slotIndex: number;
}

export interface KeyMotorVector {
  /** Internal physical key code only used for listening to hardware keystrokes — NEVER displayed */
  key: string;
  fingerId: FingerId;
  hand: MotorHand;
  rank: 1 | 2 | 3 | 4;
  row: 'top' | 'home' | 'bot';
  reach: ReachVector;
  isInnerBridge: boolean;
  /** Pure biomechanical arrow glyph (no QWERTY letters) */
  arrow: string;
  /** Pure somatic move label (no keyboard terms, no pinyin) */
  moveLabel: string;
  /** Anatomical stretch distance from home resting joint (0 = home, 1 = standard row, 1.35..1.6 = diagonal bridge) */
  effort: number;
  /** Normalized offset in finger-space (dx: +right, dy: -up/+down) */
  dx: number;
  dy: number;
}

export type StepTransitionKind =
  | 'start'
  | 'cross_hand'
  | 'roll_in'
  | 'roll_out'
  | 'same_finger_jump'
  | 'same_finger_repeat';

export interface MotifStep {
  key: string;
  vector: KeyMotorVector;
  transitionFromPrev: StepTransitionKind;
  transitionResistance: number; // 0 = effortless alternation, 1 = roll, 2.2 = same-finger recoil
}

export interface MotorMotifItem {
  uid: string;
  displayGlyph: string;
  /** Raw hardware sequence used solely for keydown matching (never rendered) */
  code: string;
  isCombo: boolean;
  /** Constituent radicals if it is a multi-radical character combo */
  comboParts?: string[];
  patternId: MotorPatternId;
  startFingerId: FingerId;
  startReach: ReachVector;
  steps: MotifStep[];
  /** Biomechanical resistance score (0..100) computed purely from finger stretch, bridge reach & SFB recoil */
  resistanceScore: number;
  resistanceTier: 'zero' | 'low' | 'medium' | 'high';
  /** Pure somatic choreography phrase, e.g. "左食原位 → 右中上探" (never contains letters or pinyin) */
  somaticPhrase: string;
  /** Compact directional cadence signature, e.g. "● → ↑" */
  cadenceGlyph: string;
  /** Hand flow sequence, e.g. "左→右" or "左→右→左" */
  handFlowLabel: string;
  freqRank: number;
}

export interface MotorPatternMeta {
  id: MotorPatternId;
  title: string;
  subtitle: string;
  resistanceTag: string;
  biomechanicsSummary: string;
  trainingInsight: string;
}

export const EIGHT_FINGERS: FingerDescriptor[] = [
  { id: 'L4', hand: 'left', rank: 4, shortLabel: '左小', fullLabel: '左小指', slotIndex: 0 },
  { id: 'L3', hand: 'left', rank: 3, shortLabel: '左無', fullLabel: '左無名指', slotIndex: 1 },
  { id: 'L2', hand: 'left', rank: 2, shortLabel: '左中', fullLabel: '左中指', slotIndex: 2 },
  { id: 'L1', hand: 'left', rank: 1, shortLabel: '左食', fullLabel: '左食指', slotIndex: 3 },
  { id: 'R1', hand: 'right', rank: 1, shortLabel: '右食', fullLabel: '右食指', slotIndex: 4 },
  { id: 'R2', hand: 'right', rank: 2, shortLabel: '右中', fullLabel: '右中指', slotIndex: 5 },
  { id: 'R3', hand: 'right', rank: 3, shortLabel: '右無', fullLabel: '右無名指', slotIndex: 6 },
  { id: 'R4', hand: 'right', rank: 4, shortLabel: '右小', fullLabel: '右小指', slotIndex: 7 },
];

export const FINGER_BY_ID: Record<FingerId, FingerDescriptor> = Object.fromEntries(
  EIGHT_FINGERS.map((f) => [f.id, f])
) as Record<FingerId, FingerDescriptor>;

export const REACH_LABELS: Record<ReachVector, { arrow: string; label: string }> = {
  home: { arrow: '●', label: '原位' },
  up: { arrow: '↑', label: '上探' },
  down: { arrow: '↓', label: '下收' },
  in: { arrow: '↔', label: '內展' },
  in_up: { arrow: '↗', label: '斜上' },
  in_down: { arrow: '↘', label: '斜下' },
};

const mkVec = (
  key: string,
  fingerId: FingerId,
  row: 'top' | 'home' | 'bot',
  reach: ReachVector,
  dx: number,
  dy: number,
  effort: number
): KeyMotorVector => {
  const f = FINGER_BY_ID[fingerId];
  const isLeft = f.hand === 'left';
  let arrow = '●';
  let moveLabel = '原位點';
  if (reach === 'up') {
    arrow = '↑';
    moveLabel = '上探';
  } else if (reach === 'down') {
    arrow = '↓';
    moveLabel = '下收';
  } else if (reach === 'in') {
    arrow = isLeft ? '→' : '←';
    moveLabel = '內橫展';
  } else if (reach === 'in_up') {
    arrow = isLeft ? '↗' : '↖';
    moveLabel = '內斜上';
  } else if (reach === 'in_down') {
    arrow = isLeft ? '↘' : '↙';
    moveLabel = '內斜下';
  }
  return {
    key,
    fingerId,
    hand: f.hand,
    rank: f.rank,
    row,
    reach,
    isInnerBridge: reach === 'in' || reach === 'in_up' || reach === 'in_down',
    arrow,
    moveLabel,
    effort,
    dx,
    dy,
  };
};

/**
 * Pure biomechanical finger-movement vectors for the 26 hardware keys.
 * Internal key letters are ONLY mapped for event matching and never surfaced in UI.
 */
export const KEY_MOTOR_VECTORS: Record<string, KeyMotorVector> = {
  // Left pinky (L4)
  q: mkVec('q', 'L4', 'top', 'up', -0.06, -1.0, 1.15),
  a: mkVec('a', 'L4', 'home', 'home', 0, 0, 0.15),
  z: mkVec('z', 'L4', 'bot', 'down', 0.12, 1.0, 1.35),
  // Left ring (L3)
  w: mkVec('w', 'L3', 'top', 'up', -0.04, -1.0, 1.05),
  s: mkVec('s', 'L3', 'home', 'home', 0, 0, 0.1),
  x: mkVec('x', 'L3', 'bot', 'down', 0.1, 1.0, 1.25),
  // Left middle (L2)
  e: mkVec('e', 'L2', 'top', 'up', -0.04, -1.0, 0.9),
  d: mkVec('d', 'L2', 'home', 'home', 0, 0, 0.05),
  c: mkVec('c', 'L2', 'bot', 'down', 0.08, 1.0, 1.1),
  // Left index (L1) — home + vertical + inner bridge
  r: mkVec('r', 'L1', 'top', 'up', -0.03, -1.0, 0.85),
  f: mkVec('f', 'L1', 'home', 'home', 0, 0, 0.05),
  v: mkVec('v', 'L1', 'bot', 'down', 0.08, 1.0, 1.0),
  t: mkVec('t', 'L1', 'top', 'in_up', 0.72, -1.02, 1.45),
  g: mkVec('g', 'L1', 'home', 'in', 0.78, 0, 1.05),
  b: mkVec('b', 'L1', 'bot', 'in_down', 0.85, 1.02, 1.6),
  // Right index (R1) — home + vertical + inner bridge
  y: mkVec('y', 'R1', 'top', 'in_up', -0.78, -1.02, 1.48),
  h: mkVec('h', 'R1', 'home', 'in', -0.78, 0, 1.05),
  n: mkVec('n', 'R1', 'bot', 'in_down', -0.72, 1.02, 1.42),
  u: mkVec('u', 'R1', 'top', 'up', -0.04, -1.0, 0.85),
  j: mkVec('j', 'R1', 'home', 'home', 0, 0, 0.05),
  m: mkVec('m', 'R1', 'bot', 'down', 0.04, 1.0, 1.0),
  // Right middle (R2)
  i: mkVec('i', 'R2', 'top', 'up', -0.04, -1.0, 0.9),
  k: mkVec('k', 'R2', 'home', 'home', 0, 0, 0.05),
  // Right ring (R3)
  o: mkVec('o', 'R3', 'top', 'up', -0.04, -1.0, 1.05),
  l: mkVec('l', 'R3', 'home', 'home', 0, 0, 0.1),
  // Right pinky (R4)
  p: mkVec('p', 'R4', 'top', 'up', -0.04, -1.0, 1.15),
};

export const MOTOR_PATTERN_CATALOG: MotorPatternMeta[] = [
  {
    id: 'mirror_clap',
    title: '雙掌對拍',
    subtitle: '零阻力 · 二拍鏡像交替',
    resistanceTag: '零阻力',
    biomechanicsSummary: '一手起勢、對側手收尾，左右肌腱完全無牽扯，形成最快的雙手彈跳反射。',
    trainingInsight: '最適合建立第一層條件反射：不要想任何位置，只感受「左點→右點」或「右點→左點」的對稱拍感。',
  },
  {
    id: 'pendulum_alt',
    title: '左右連環',
    subtitle: '零阻力 · 三拍鐘擺交替',
    resistanceTag: '零阻力',
    biomechanicsSummary: '左→右→左 或 右→左→右 三拍交替；當一手擊落時，對側手指提前蓄力起勢。',
    trainingInsight: '利用雙手天然的協同起勢（Coarticulation），把三拍字根壓縮成一個「三連鼓點」整體記住。',
  },
  {
    id: 'palm_roll',
    title: '同掌順滾',
    subtitle: '低阻力 · 單掌波浪連滾',
    resistanceTag: '低阻力',
    biomechanicsSummary: '同一手掌相鄰兩指如鋼琴琶音般內捲或外展滾過（多含收尾落左小指或左中指）。',
    trainingInsight: '順手滾動的肌肉波浪極具辨識度，重點體會兩指間連續滾落而非分開點按的流暢感。',
  },
  {
    id: 'finger_recoil',
    title: '同指折返',
    subtitle: '高阻力簽名 · 同指上下跳躍',
    resistanceTag: '阻力簽名',
    biomechanicsSummary: '同一根手指必須在連續兩拍間跨排跳動或斜展回彈，帶來鮮明的肌腱回彈張力。',
    trainingInsight: '不要排斥阻力——這 38 個字根特有的「同指折返手感」反而是最難混淆的本體感覺錨點。',
  },
  {
    id: 'single_palm_trio',
    title: '單掌三勢',
    subtitle: '高密度 · 單手連續三拍',
    resistanceTag: '單掌微操',
    biomechanicsSummary: '整套三拍動作全部落在同一隻手掌內部，考驗四指獨立張合與手腕微旋重心。',
    trainingInsight: '把三拍當作單掌的一套獨立小招式（例如內跨→上探→落小指），一氣呵成不中斷。',
  },
  {
    id: 'combo_flow',
    title: '高頻合字連招',
    subtitle: '實戰串招 · 字根無縫銜接',
    resistanceTag: '連招實戰',
    biomechanicsSummary: '選取高頻實字，將前後字根的指法收勢直接接入下一指的起勢，形成整字肌肉組塊。',
    trainingInsight: '當你不再拆開想「前一根 + 後一根」，而是把整個字打成一道不間斷的手指軌跡，內環便接管了。',
  },
];

export const PATTERN_META_BY_ID: Record<MotorPatternId, MotorPatternMeta> = Object.fromEntries(
  MOTOR_PATTERN_CATALOG.map((m) => [m.id, m])
) as Record<MotorPatternId, MotorPatternMeta>;

function classifyStepTransition(prev: KeyMotorVector, curr: KeyMotorVector): {
  kind: StepTransitionKind;
  resistance: number;
} {
  if (prev.hand !== curr.hand) {
    return { kind: 'cross_hand', resistance: 0.1 };
  }
  if (prev.fingerId === curr.fingerId) {
    if (prev.key === curr.key) {
      return { kind: 'same_finger_repeat', resistance: 1.5 };
    }
    // Same-finger vertical or diagonal jump carries high proprioceptive recoil signature
    const dist = Math.hypot(curr.dx - prev.dx, curr.dy - prev.dy);
    return { kind: 'same_finger_jump', resistance: 2.0 + Math.min(1.2, dist * 0.45) };
  }
  // Same hand, different fingers: roll-in (pinky→index) feels slightly faster than roll-out (index→pinky)
  const isRollIn = prev.rank > curr.rank;
  const rowJump = Math.abs((curr.row === 'top' ? 0 : curr.row === 'home' ? 1 : 2) - (prev.row === 'top' ? 0 : prev.row === 'home' ? 1 : 2));
  return {
    kind: isRollIn ? 'roll_in' : 'roll_out',
    resistance: (isRollIn ? 0.55 : 0.78) + rowJump * 0.25,
  };
}

function classifyMotifPattern(steps: MotifStep[], isCombo: boolean): MotorPatternId {
  if (isCombo) return 'combo_flow';
  const hasSameFinger = steps.some(
    (s) => s.transitionFromPrev === 'same_finger_jump' || s.transitionFromPrev === 'same_finger_repeat'
  );
  if (steps.length === 2) {
    const [a, b] = steps;
    if (a.vector.hand !== b.vector.hand) return 'mirror_clap';
    if (hasSameFinger) return 'finger_recoil';
    return 'palm_roll';
  }
  if (steps.length >= 3) {
    const [a, b, c] = steps;
    if (a.vector.hand !== b.vector.hand && b.vector.hand !== c.vector.hand) {
      return 'pendulum_alt';
    }
    if (hasSameFinger) return 'finger_recoil';
    if (a.vector.hand === b.vector.hand && b.vector.hand === c.vector.hand) {
      return 'single_palm_trio';
    }
    return 'palm_roll';
  }
  return 'mirror_clap';
}

function buildMotifItem(
  uid: string,
  displayGlyph: string,
  code: string,
  freqRank: number,
  isCombo: boolean,
  comboParts?: string[]
): MotorMotifItem | null {
  const keys = code.toLowerCase().split('');
  const vecs = keys.map((k) => KEY_MOTOR_VECTORS[k]);
  if (vecs.length === 0 || vecs.some((v) => !v)) return null;

  const steps: MotifStep[] = vecs.map((vec, idx) => {
    if (idx === 0) {
      return { key: vec.key, vector: vec, transitionFromPrev: 'start', transitionResistance: 0 };
    }
    const tr = classifyStepTransition(vecs[idx - 1], vec);
    return {
      key: vec.key,
      vector: vec,
      transitionFromPrev: tr.kind,
      transitionResistance: tr.resistance,
    };
  });

  const patternId = classifyMotifPattern(steps, isCombo);

  // Compute physical resistance score 0..100 from finger effort + transition friction
  const effortAvg = steps.reduce((sum, s) => sum + s.vector.effort, 0) / steps.length;
  const transSum = steps.reduce((sum, s) => sum + s.transitionResistance, 0);
  const rawScore = Math.round(Math.min(100, effortAvg * 22 + transSum * 19));
  const resistanceTier: MotorMotifItem['resistanceTier'] =
    rawScore <= 26 ? 'zero' : rawScore <= 46 ? 'low' : rawScore <= 68 ? 'medium' : 'high';

  const somaticPhrase = steps
    .map((s) => `${FINGER_BY_ID[s.vector.fingerId].shortLabel}${s.vector.moveLabel}`)
    .join(' → ');

  const cadenceGlyph = steps.map((s) => s.vector.arrow).join(' ');
  const handFlowLabel = steps.map((s) => (s.vector.hand === 'left' ? '左' : '右')).join('→');

  return {
    uid,
    displayGlyph,
    code: code.toLowerCase(),
    isCombo,
    comboParts,
    patternId,
    startFingerId: steps[0].vector.fingerId,
    startReach: steps[0].vector.reach,
    steps,
    resistanceScore: rawScore,
    resistanceTier,
    somaticPhrase,
    cadenceGlyph,
    handFlowLabel,
    freqRank,
  };
}

/** High-frequency everyday Hanzi selected for clean 2-to-4-beat continuous motor chaining */
const CURATED_COMBO_CHARS = [
  '明', '好', '時', '地', '國', '道', '清', '風', '月', '山',
  '水', '天', '和', '知', '行', '心', '意', '靜', '光', '花',
  '林', '森', '休', '信', '仙', '見', '言', '語', '話', '請',
  '河', '海', '湖', '江', '活', '法', '治', '理', '玉', '現',
  '想', '思', '感', '情', '快', '慢', '動', '作', '位', '住',
  '同', '合', '名', '多', '少', '早', '晚', '春', '秋', '空',
];

let cachedRadicalMotifs: MotorMotifItem[] | null = null;
let cachedComboMotifs: MotorMotifItem[] | null = null;
let cachedA2RadicalMotifs: MotorMotifItem[] | null = null;
let cachedA2ComboMotifs: MotorMotifItem[] | null = null;

function encodeRootsA2Inline(roots: string[]): string {
  const codes = roots.map((r) => {
    const nr = normalizeLingmingRoot(r);
    return (SOMATIC_A2_RAW_TABLE[nr] ?? SOMATIC_A2_RAW_TABLE[r] ?? 'dke').toLowerCase();
  });
  const n = codes.length;
  if (n === 0) return '';
  if (n === 1) return codes[0];
  if (n === 2) return `${codes[0][0]}${codes[0][1]}${codes[1][0]}${codes[1][2]}`;
  if (n === 3) return `${codes[0][0]}${codes[1][0]}${codes[2][0]}${codes[2][2]}`;
  return `${codes[0][0]}${codes[1][0]}${codes[2][0]}${codes[n - 1][0]}`;
}

export function getAllRadicalMotifs(scheme: 'lingming' | 'somatic_a2' = 'lingming'): MotorMotifItem[] {
  if (scheme === 'somatic_a2') {
    if (cachedA2RadicalMotifs) return cachedA2RadicalMotifs;
    const list: MotorMotifItem[] = [];
    const seen = new Set<string>();
    for (const chamber of LINGMING_CHAMBERS) {
      for (const cluster of chamber.clusters) {
        for (const rad of cluster.radicals) {
          const nr = normalizeLingmingRoot(rad.char);
          if (seen.has(nr)) continue;
          const a2Code = (SOMATIC_A2_RAW_TABLE[nr] ?? SOMATIC_A2_RAW_TABLE[rad.char])?.toLowerCase();
          if (!a2Code) continue;
          seen.add(nr);
          const item = buildMotifItem(`a2-rad-${rad.char}-${a2Code}`, rad.char, a2Code, rad.rank, false);
          if (item) list.push(item);
        }
      }
    }
    list.sort((a, b) => a.freqRank - b.freqRank || a.resistanceScore - b.resistanceScore);
    cachedA2RadicalMotifs = list;
    return list;
  }

  if (cachedRadicalMotifs) return cachedRadicalMotifs;
  const list: MotorMotifItem[] = [];
  const seen = new Set<string>();
  for (const chamber of LINGMING_CHAMBERS) {
    for (const cluster of chamber.clusters) {
      for (const rad of cluster.radicals) {
        const key = `${rad.char}:${rad.ma}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const item = buildMotifItem(`rad-${rad.char}-${rad.ma}`, rad.char, rad.ma, rad.rank, false);
        if (item) list.push(item);
      }
    }
  }
  // Prioritize higher-frequency core radicals first within any filter
  list.sort((a, b) => a.freqRank - b.freqRank || a.resistanceScore - b.resistanceScore);
  cachedRadicalMotifs = list;
  return list;
}

export function getAllComboMotifs(scheme: 'lingming' | 'somatic_a2' = 'lingming'): MotorMotifItem[] {
  if (scheme === 'somatic_a2') {
    if (cachedA2ComboMotifs) return cachedA2ComboMotifs;
    const splitMap = new Map<string, string[]>(LINGMING_CHAR_SPLITS);
    const extMap = getExtendedLingmingMap();
    const list: MotorMotifItem[] = [];
    CURATED_COMBO_CHARS.forEach((ch, idx) => {
      const roots = splitMap.get(ch) ?? extMap.get(ch)?.roots;
      if (!roots || roots.length === 0) return;
      const encoded = encodeRootsA2Inline(roots);
      if (!encoded || encoded.length < 2 || encoded.length > 4) return;
      const item = buildMotifItem(`a2-combo-${ch}-${encoded}`, ch, encoded, idx + 1, true, roots);
      if (item) list.push(item);
    });
    cachedA2ComboMotifs = list;
    return list;
  }

  if (cachedComboMotifs) return cachedComboMotifs;
  const splitMap = new Map<string, string[]>(LINGMING_CHAR_SPLITS);
  const extMap = getExtendedLingmingMap();
  const list: MotorMotifItem[] = [];
  CURATED_COMBO_CHARS.forEach((ch, idx) => {
    const roots = splitMap.get(ch) ?? extMap.get(ch)?.roots;
    if (!roots || roots.length === 0) return;
    const encoded = encodeLingmingRoots(roots).code;
    if (!encoded || encoded.length < 2 || encoded.length > 4) return;
    const item = buildMotifItem(`combo-${ch}-${encoded}`, ch, encoded, idx + 1, true, roots);
    if (item) list.push(item);
  });
  cachedComboMotifs = list;
  return list;
}

export function getPatternCounts(scheme: 'lingming' | 'somatic_a2' = 'lingming'): Record<MotorPatternId, number> {
  const counts: Record<MotorPatternId, number> = {
    mirror_clap: 0,
    pendulum_alt: 0,
    palm_roll: 0,
    finger_recoil: 0,
    single_palm_trio: 0,
    combo_flow: 0,
  };
  for (const r of getAllRadicalMotifs(scheme)) {
    counts[r.patternId] += 1;
  }
  counts.combo_flow = getAllComboMotifs(scheme).length;
  return counts;
}

export function getMotifsByPattern(
  patternId: MotorPatternId,
  coreOnly = false,
  scheme: 'lingming' | 'somatic_a2' = 'lingming'
): MotorMotifItem[] {
  if (patternId === 'combo_flow') {
    return getAllComboMotifs(scheme);
  }
  const all = getAllRadicalMotifs(scheme).filter((m) => m.patternId === patternId);
  return coreOnly ? all.filter((m) => m.freqRank <= 5) : all;
}

export function getMotifsByFinger(
  fingerId: FingerId,
  reachFilter: ReachVector | 'all' = 'all',
  coreOnly = false,
  scheme: 'lingming' | 'somatic_a2' = 'lingming'
): MotorMotifItem[] {
  const all = getAllRadicalMotifs(scheme).filter((m) => {
    if (m.startFingerId !== fingerId) return false;
    if (reachFilter !== 'all' && m.startReach !== reachFilter) return false;
    if (coreOnly && m.freqRank > 5) return false;
    return true;
  });
  return all;
}

export function getAvailableReachesForFinger(
  fingerId: FingerId,
  scheme: 'lingming' | 'somatic_a2' = 'lingming'
): ReachVector[] {
  const set = new Set<ReachVector>();
  for (const m of getAllRadicalMotifs(scheme)) {
    if (m.startFingerId === fingerId) {
      set.add(m.startReach);
    }
  }
  const order: ReachVector[] = ['home', 'up', 'down', 'in', 'in_up', 'in_down'];
  return order.filter((r) => set.has(r));
}

export function getFingerCounts(scheme: 'lingming' | 'somatic_a2' = 'lingming'): Record<FingerId, number> {
  const counts: Record<FingerId, number> = {
    L4: 0,
    L3: 0,
    L2: 0,
    L1: 0,
    R1: 0,
    R2: 0,
    R3: 0,
    R4: 0,
  };
  for (const m of getAllRadicalMotifs(scheme)) {
    counts[m.startFingerId] += 1;
  }
  return counts;
}
