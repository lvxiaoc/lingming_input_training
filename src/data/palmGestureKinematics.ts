import {
  encodeLingmingRoots,
  getLingmingCharScript,
  LINGMING_CHAMBER_BY_KEY,
  LINGMING_CHAMBERS,
  LINGMING_CHAR_SPLITS,
  LINGMING_ROOT_MAP,
} from './lingming';
import { LINGMING_SCHEME } from './schemes';
import { matchesScript, ScriptMode } from './scriptFilter';
import { PALACE_PDF_CHAMBERS } from './palacePdfData';

export type HandSide = 'left' | 'right';
export type FingerSlot = 'pinky' | 'ring' | 'middle' | 'index';
export type KeyRowBand = 'top' | 'home' | 'bot';

export type PalmPostureKind =
  | 'reach_up'
  | 'anchor_home'
  | 'curl_down'
  | 'bridge_diag_up'
  | 'bridge_home'
  | 'bridge_diag_down';

export interface KeyBiomechanicsSpec {
  key: string;
  hand: HandSide;
  finger: FingerSlot;
  fingerLabel: string;
  homeKey: string;
  row: KeyRowBand;
  isInnerBridge: boolean;
  isVowel: boolean;
  isDisabled?: boolean;
  postureKind: PalmPostureKind;
  /** Whole-palm translation in key-width units (x positive = right, y positive = down) and wrist yaw in degrees */
  palmShift: {
    dx: number;
    dy: number;
    yawDeg: number;
  };
  /** Visual curl/extension factor of the active finger (-1 = curled down, 0 = neutral arch, +1 = extended reach) */
  extension: number;
  actionVerb: string;
  postureCue: string;
  primaryAnchor: string;
}

export interface PalmGestureChainSpec {
  id: string;
  title: string;
  fingerFocus: string;
  hand: HandSide | 'both';
  keys: string[];
  summary: string;
}

export interface PalmDrillStep {
  key: string;
  role: 'da' | 'sheng' | 'yun';
}

export interface PalmDrillItem {
  uid: string;
  displayChar: string;
  subtitle: string;
  code: string;
  parts: string[];
  roles: Array<'da' | 'sheng' | 'yun'>;
  chamberKey: string;
  chainId?: string;
}

export const KEY_BIOMECHANICS: Record<string, KeyBiomechanicsSpec> = {
  // ==================== LEFT HAND ====================
  q: {
    key: 'q',
    hand: 'left',
    finger: 'pinky',
    fingerLabel: '左小指',
    homeKey: 'a',
    row: 'top',
    isInnerBridge: false,
    isVowel: false,
    postureKind: 'reach_up',
    palmShift: { dx: -0.18, dy: -0.32, yawDeg: -5 },
    extension: 0.92,
    actionVerb: '上勾抓握',
    postureCue: '左掌微抬左傾，小指向上輕勾伸展（又 · 爪）',
    primaryAnchor: '又',
  },
  a: {
    key: 'a',
    hand: 'left',
    finger: 'pinky',
    fingerLabel: '左小指',
    homeKey: 'a',
    row: 'home',
    isInnerBridge: false,
    isVowel: true,
    postureKind: 'anchor_home',
    palmShift: { dx: -0.08, dy: 0.02, yawDeg: -1 },
    extension: 0.05,
    actionVerb: '基準輕呼',
    postureCue: '左小指於中排原位輕點，掌心不移作韻腹「a / 了」',
    primaryAnchor: '了',
  },
  z: {
    key: 'z',
    hand: 'left',
    finger: 'pinky',
    fingerLabel: '左小指',
    homeKey: 'a',
    row: 'bot',
    isInnerBridge: false,
    isVowel: false,
    isDisabled: true,
    postureKind: 'curl_down',
    palmShift: { dx: -0.1, dy: 0.25, yawDeg: 2 },
    extension: -0.8,
    actionVerb: '留空不按',
    postureCue: 'Z 鍵留空保護左小指（z/zh 併入 V）',
    primaryAnchor: '空',
  },
  w: {
    key: 'w',
    hand: 'left',
    finger: 'ring',
    fingerLabel: '左無名指',
    homeKey: 's',
    row: 'top',
    isInnerBridge: false,
    isVowel: false,
    postureKind: 'reach_up',
    palmShift: { dx: -0.06, dy: -0.28, yawDeg: -2 },
    extension: 0.88,
    actionVerb: '抬步前行',
    postureCue: '無名指從「土」位往上直伸邁步（辶 · 走之）',
    primaryAnchor: '辶',
  },
  s: {
    key: 's',
    hand: 'left',
    finger: 'ring',
    fingerLabel: '左無名指',
    homeKey: 's',
    row: 'home',
    isInnerBridge: false,
    isVowel: false,
    postureKind: 'anchor_home',
    palmShift: { dx: 0, dy: 0, yawDeg: 0 },
    extension: 0.08,
    actionVerb: '平立大地',
    postureCue: '左無名指自然落定中排基準，穩踏如地平線（土）',
    primaryAnchor: '土',
  },
  x: {
    key: 'x',
    hand: 'left',
    finger: 'ring',
    fingerLabel: '左無名指',
    homeKey: 's',
    row: 'bot',
    isInnerBridge: false,
    isVowel: false,
    postureKind: 'curl_down',
    palmShift: { dx: 0.06, dy: 0.28, yawDeg: 2.5 },
    extension: -0.85,
    actionVerb: '下捲扎根',
    postureCue: '左掌微收，無名指屈指下探泥底扎根（木）',
    primaryAnchor: '木',
  },
  e: {
    key: 'e',
    hand: 'left',
    finger: 'middle',
    fingerLabel: '左中指',
    homeKey: 'd',
    row: 'top',
    isInnerBridge: false,
    isVowel: true,
    postureKind: 'reach_up',
    palmShift: { dx: -0.04, dy: -0.26, yawDeg: -1.5 },
    extension: 0.85,
    actionVerb: '韻尾輕吐',
    postureCue: '左中指上探一點輕放即回，作韻腹「e / 的」',
    primaryAnchor: '的',
  },
  d: {
    key: 'd',
    hand: 'left',
    finger: 'middle',
    fingerLabel: '左中指',
    homeKey: 'd',
    row: 'home',
    isInnerBridge: false,
    isVowel: false,
    postureKind: 'anchor_home',
    palmShift: { dx: 0, dy: 0, yawDeg: 0 },
    extension: 0.08,
    actionVerb: '四方坐定',
    postureCue: '左中指最飽滿的中宮立定點，穩坐方圍（口）',
    primaryAnchor: '口',
  },
  c: {
    key: 'c',
    hand: 'left',
    finger: 'middle',
    fingerLabel: '左中指',
    homeKey: 'd',
    row: 'bot',
    isInnerBridge: false,
    isVowel: false,
    postureKind: 'curl_down',
    palmShift: { dx: 0.08, dy: 0.26, yawDeg: 2 },
    extension: -0.82,
    actionVerb: '分叉點落',
    postureCue: '左中指微屈下收點落，呈八字分叉散點（丷）',
    primaryAnchor: '丷',
  },
  r: {
    key: 'r',
    hand: 'left',
    finger: 'index',
    fingerLabel: '左食指',
    homeKey: 'f',
    row: 'top',
    isInnerBridge: false,
    isVowel: false,
    postureKind: 'reach_up',
    palmShift: { dx: 0.04, dy: -0.26, yawDeg: 1.5 },
    extension: 0.86,
    actionVerb: '上抬疊橫',
    postureCue: '左食指從基準「一」直上抬高一格，多疊一橫（二）',
    primaryAnchor: '二',
  },
  f: {
    key: 'f',
    hand: 'left',
    finger: 'index',
    fingerLabel: '左食指',
    homeKey: 'f',
    row: 'home',
    isInnerBridge: false,
    isVowel: false,
    postureKind: 'anchor_home',
    palmShift: { dx: 0, dy: 0, yawDeg: 0 },
    extension: 0.06,
    actionVerb: '基準平橫',
    postureCue: '左食指守住盲打凸點基準位，平直如橫畫（一）',
    primaryAnchor: '一',
  },
  v: {
    key: 'v',
    hand: 'left',
    finger: 'index',
    fingerLabel: '左食指',
    homeKey: 'f',
    row: 'bot',
    isInnerBridge: false,
    isVowel: false,
    postureKind: 'curl_down',
    palmShift: { dx: 0.12, dy: 0.26, yawDeg: 3 },
    extension: -0.8,
    actionVerb: '水往低流',
    postureCue: '左食指向下沉落收腕，意象水流下傾（水）',
    primaryAnchor: '水',
  },
  t: {
    key: 't',
    hand: 'left',
    finger: 'index',
    fingerLabel: '左食指內伸',
    homeKey: 'f',
    row: 'top',
    isInnerBridge: true,
    isVowel: false,
    postureKind: 'bridge_diag_up',
    palmShift: { dx: 0.42, dy: -0.28, yawDeg: 6.5 },
    extension: 0.96,
    actionVerb: '內斜上點',
    postureCue: '左掌向右前推掌斜展，食指跨橋斜上輕點（丶）',
    primaryAnchor: '丶',
  },
  g: {
    key: 'g',
    hand: 'left',
    finger: 'index',
    fingerLabel: '左食指內靠',
    homeKey: 'f',
    row: 'home',
    isInnerBridge: true,
    isVowel: false,
    postureKind: 'bridge_home',
    palmShift: { dx: 0.36, dy: 0.02, yawDeg: 4.5 },
    extension: 0.22,
    actionVerb: '內屈勾折',
    postureCue: '左食指橫移內靠中橋並微屈折角（厶）',
    primaryAnchor: '厶',
  },
  b: {
    key: 'b',
    hand: 'left',
    finger: 'index',
    fingerLabel: '左食指內壓',
    homeKey: 'f',
    row: 'bot',
    isInnerBridge: true,
    isVowel: false,
    postureKind: 'bridge_diag_down',
    palmShift: { dx: 0.48, dy: 0.28, yawDeg: 7.5 },
    extension: -0.78,
    actionVerb: '俯身覆蓋',
    postureCue: '左掌內旋下沉，食指向右下方覆蓋平蓋（冖）',
    primaryAnchor: '冖',
  },

  // ==================== RIGHT HAND ====================
  y: {
    key: 'y',
    hand: 'right',
    finger: 'index',
    fingerLabel: '右食指內仰',
    homeKey: 'j',
    row: 'top',
    isInnerBridge: true,
    isVowel: false,
    postureKind: 'bridge_diag_up',
    palmShift: { dx: -0.44, dy: -0.28, yawDeg: -6.5 },
    extension: 0.96,
    actionVerb: '仰臂張開',
    postureCue: '右掌向左前推展，食指高伸斜跨張臂（大）',
    primaryAnchor: '大',
  },
  h: {
    key: 'h',
    hand: 'right',
    finger: 'index',
    fingerLabel: '右食指內探',
    homeKey: 'j',
    row: 'home',
    isInnerBridge: true,
    isVowel: false,
    postureKind: 'bridge_home',
    palmShift: { dx: -0.36, dy: 0.02, yawDeg: -4.5 },
    extension: 0.22,
    actionVerb: '居中圓日',
    postureCue: '右食指橫向內收中橋位，與 K 白、L 月排成三曜（日）',
    primaryAnchor: '日',
  },
  n: {
    key: 'n',
    hand: 'right',
    finger: 'index',
    fingerLabel: '右食指下跨',
    homeKey: 'j',
    row: 'bot',
    isInnerBridge: true,
    isVowel: false,
    postureKind: 'bridge_diag_down',
    palmShift: { dx: -0.42, dy: 0.28, yawDeg: -6.5 },
    extension: -0.8,
    actionVerb: '下探邁步',
    postureCue: '右掌內傾下壓，食指分腿下探站開（人）',
    primaryAnchor: '人',
  },
  u: {
    key: 'u',
    hand: 'right',
    finger: 'index',
    fingerLabel: '右食指',
    homeKey: 'j',
    row: 'top',
    isInnerBridge: false,
    isVowel: true,
    postureKind: 'reach_up',
    palmShift: { dx: -0.06, dy: -0.26, yawDeg: -1.5 },
    extension: 0.88,
    actionVerb: '韻尾上呼',
    postureCue: '右食指上抬輕扣，作高頻純韻尾「u / 不」收音',
    primaryAnchor: '不',
  },
  j: {
    key: 'j',
    hand: 'right',
    finger: 'index',
    fingerLabel: '右食指',
    homeKey: 'j',
    row: 'home',
    isInnerBridge: false,
    isVowel: false,
    postureKind: 'anchor_home',
    palmShift: { dx: 0, dy: 0, yawDeg: 0 },
    extension: 0.06,
    actionVerb: '立正站定',
    postureCue: '右食指原地垂直穩落凸點基準，如挺立單人旁（亻）',
    primaryAnchor: '亻',
  },
  m: {
    key: 'm',
    hand: 'right',
    finger: 'index',
    fingerLabel: '右食指',
    homeKey: 'j',
    row: 'bot',
    isInnerBridge: false,
    isVowel: false,
    postureKind: 'curl_down',
    palmShift: { dx: -0.06, dy: 0.26, yawDeg: -2.5 },
    extension: -0.82,
    actionVerb: '斜壓偏撇',
    postureCue: '右食指向正下微捲偏壓，帶出橫撇反臂感（𠂇）',
    primaryAnchor: '𠂇',
  },
  i: {
    key: 'i',
    hand: 'right',
    finger: 'middle',
    fingerLabel: '右中指',
    homeKey: 'k',
    row: 'top',
    isInnerBridge: false,
    isVowel: true,
    postureKind: 'reach_up',
    palmShift: { dx: -0.04, dy: -0.26, yawDeg: -1 },
    extension: 0.86,
    actionVerb: '韻尾收聲',
    postureCue: '右中指自然上挺點落，專司韻腹「i / 是」',
    primaryAnchor: '是',
  },
  k: {
    key: 'k',
    hand: 'right',
    finger: 'middle',
    fingerLabel: '右中指',
    homeKey: 'k',
    row: 'home',
    isInnerBridge: false,
    isVowel: false,
    postureKind: 'anchor_home',
    palmShift: { dx: 0, dy: 0, yawDeg: 0 },
    extension: 0.08,
    actionVerb: '澄明中立',
    postureCue: '右中指舒展立於中排核心，左日右月夾出清透（白）',
    primaryAnchor: '白',
  },
  o: {
    key: 'o',
    hand: 'right',
    finger: 'ring',
    fingerLabel: '右無名指',
    homeKey: 'l',
    row: 'top',
    isInnerBridge: false,
    isVowel: true,
    postureKind: 'reach_up',
    palmShift: { dx: 0.04, dy: -0.28, yawDeg: 1.5 },
    extension: 0.88,
    actionVerb: '無音借代',
    postureCue: '右無名指上抬收韻「o / 我」，無聲母根皆順落此位',
    primaryAnchor: '我',
  },
  l: {
    key: 'l',
    hand: 'right',
    finger: 'ring',
    fingerLabel: '右無名指',
    homeKey: 'l',
    row: 'home',
    isInnerBridge: false,
    isVowel: false,
    postureKind: 'anchor_home',
    palmShift: { dx: 0, dy: 0, yawDeg: 0 },
    extension: 0.08,
    actionVerb: '右翼映月',
    postureCue: '右無名指輕放中排右側，與左無名「土」左右呼應（月）',
    primaryAnchor: '月',
  },
  p: {
    key: 'p',
    hand: 'right',
    finger: 'pinky',
    fingerLabel: '右小指',
    homeKey: ';',
    row: 'top',
    isInnerBridge: false,
    isVowel: false,
    postureKind: 'reach_up',
    palmShift: { dx: 0.16, dy: -0.32, yawDeg: 5 },
    extension: 0.94,
    actionVerb: '探勾包裹',
    postureCue: '右掌微向右外揚起，小指上伸勾弧包納（勹）',
    primaryAnchor: '勹',
  },
};

export const PALM_GESTURE_CHAINS: PalmGestureChainSpec[] = [
  {
    id: 'earth_tree_walk',
    title: '天地行止 · 左無名縱軸',
    fingerFocus: '左無名指 (W ↑ · S ● · X ↓)',
    hand: 'left',
    keys: ['s', 'w', 'x'],
    summary: '先中排立「土 (S)」，往上邁步「辶 (W)」，往下屈指扎根「木 (X)」',
  },
  {
    id: 'stroke_water',
    title: '橫流一線 · 左食指縱軸',
    fingerFocus: '左食指 (R ↑ · F ● · V ↓)',
    hand: 'left',
    keys: ['f', 'r', 'v'],
    summary: '守基準凸點「一 (F)」，上抬疊「二 (R)」，沉腕下流「水 (V)」',
  },
  {
    id: 'point_cover_bridge',
    title: '點折覆蓋 · 左掌內橋斜移',
    fingerFocus: '左食指內伸 (T ↗ · G → · B ↘)',
    hand: 'left',
    keys: ['t', 'g', 'b'],
    summary: '左掌微右旋推前：右上輕點「丶 (T)」，內勾「厶 (G)」，下覆蓋「冖 (B)」',
  },
  {
    id: 'human_split',
    title: '人形防混 · 右食指分層',
    fingerFocus: '右食指 (Y ↖ · J ● · N ↙ · M ↓)',
    hand: 'right',
    keys: ['j', 'y', 'n', 'm'],
    summary: '右食指立定「亻 (J)」，內仰張臂「大 (Y)」，下跨步「人 (N)」，正下斜撇「𠂇 (M)」',
  },
  {
    id: 'sun_white_moon',
    title: '三曜橫軸 · 右掌中排平掃',
    fingerFocus: '右手三指平推 (H · K · L)',
    hand: 'right',
    keys: ['h', 'k', 'l'],
    summary: '右手腕放鬆平掃中排：食指內收「日 (H)」、中指「白 (K)」、無名「月 (L)」',
  },
];

export type PalmDeckCategory = 'chains' | 'anchors' | 'bimanual' | 'custom';

/** Build drills grouped by finger motion chains (includes each chamber's representative roots with full 2-3 key rhythm!) */
export function buildPalmChainDeck(
  chainId: string | 'all',
  scriptMode: ScriptMode,
  includeFullCode = true
): PalmDrillItem[] {
  const chains =
    chainId === 'all'
      ? PALM_GESTURE_CHAINS
      : PALM_GESTURE_CHAINS.filter((c) => c.id === chainId);

  const items: PalmDrillItem[] = [];
  let seq = 0;

  for (const chain of chains) {
    for (const k of chain.keys) {
      const ch = LINGMING_CHAMBER_BY_KEY[k];
      if (!ch) continue;
      // Pick up to 3 representative roots per chamber so user practices the gesture rhythm + vowel alternation
      let picked = 0;
      for (const cl of ch.clusters) {
        for (const rad of cl.radicals) {
          if (picked >= 3) break;
          const fullCode = includeFullCode ? rad.ma : k;
          const roles: Array<'da' | 'sheng' | 'yun'> = !includeFullCode
            ? ['da']
            : rad.isXiao
              ? ['da', 'yun']
              : ['da', 'sheng', 'yun'];
          const pdf = PALACE_PDF_CHAMBERS[k];
          const display = rad.char || pdf?.monument.displayChar || ch.primaryAnchor;
          const spec = KEY_BIOMECHANICS[k];
          items.push({
            uid: `chain_${chain.id}_${k}_${seq++}`,
            displayChar: display,
            subtitle: `${spec?.fingerLabel ?? ''} · ${spec?.actionVerb ?? ch.primaryAnchor}`,
            code: fullCode,
            parts: [rad.char],
            roles,
            chamberKey: k,
            chainId: chain.id,
          });
          picked++;
        }
        if (picked >= 3) break;
      }
    }
  }

  // Filter strictly for empty/invalid codes
  void scriptMode;
  return items.filter((it) => it.code.length > 0);
}

/** Build 20-key anchor gesture deck (primary anchor roots across all 20 consonant chambers) */
export function buildPalmTwentyAnchorsDeck(includeFullCode = true): PalmDrillItem[] {
  const items: PalmDrillItem[] = [];
  let seq = 0;
  for (const ch of LINGMING_CHAMBERS) {
    const firstCluster = ch.clusters[0];
    const firstRad = firstCluster?.radicals[0];
    const spec = KEY_BIOMECHANICS[ch.key];
    const fullCode = includeFullCode && firstRad ? firstRad.ma : ch.key;
    const roles: Array<'da' | 'sheng' | 'yun'> =
      !includeFullCode || !firstRad
        ? ['da']
        : firstRad.isXiao
          ? ['da', 'yun']
          : ['da', 'sheng', 'yun'];
    items.push({
      uid: `anchor_${ch.key}_${seq++}`,
      displayChar: ch.primaryAnchor,
      subtitle: `${spec?.fingerLabel ?? ''} · ${spec?.actionVerb ?? ''}`,
      code: fullCode,
      parts: [ch.primaryAnchor],
      roles,
      chamberKey: ch.key,
    });
  }
  return items;
}

const CURATED_BIMANUAL_WORDS = [
  '木', '土', '口', '一', '水', '大', '人', '日', '白', '月',
  '明', '好', '林', '休', '想', '意', '思', '香', '和', '清',
  '靜', '静', '道', '風', '风', '山', '川', '心', '手', '足',
  '信', '音', '時', '时', '光', '花', '草', '枝', '葉', '叶',
  '江', '河', '湖', '海', '雲', '云', '雨', '雪', '春', '秋',
  '知', '行', '合', '一', '書', '书', '墨', '筆', '笔', '神',
];

const LINGMING_SPLIT_MAP = new Map<string, string[]>(LINGMING_CHAR_SPLITS);

/** Build real Lingming multi-root characters optimized for feeling bimanual Left-Right rhythm */
export function buildPalmBimanualCharsDeck(scriptMode: ScriptMode): PalmDrillItem[] {
  const items: PalmDrillItem[] = [];
  const seen = new Set<string>();
  let seq = 0;

  // Priority curated intuitive words from LINGMING_CHAR_SPLITS
  for (const ch of CURATED_BIMANUAL_WORDS) {
    if (seen.has(ch)) continue;
    const roots = LINGMING_SPLIT_MAP.get(ch);
    if (!roots || roots.length === 0) continue;
    const script = getLingmingCharScript(ch);
    if (!matchesScript(script, scriptMode)) continue;
    const encoded = encodeLingmingRoots(roots);
    if (!encoded.code) continue;
    seen.add(ch);
    items.push({
      uid: `bm_${ch}_${seq++}`,
      displayChar: ch,
      subtitle: roots.join(' + '),
      code: encoded.code,
      parts: roots,
      roles: encoded.roles,
      chamberKey: encoded.code[0],
    });
  }

  // Supplement up to 36 entries from LINGMING_SCHEME entries if needed
  for (const entry of LINGMING_SCHEME.entries) {
    if (items.length >= 36) break;
    if (entry.kind !== 'char') continue;
    if (seen.has(entry.char)) continue;
    if (entry.script && !matchesScript(entry.script, scriptMode)) continue;
    seen.add(entry.char);
    items.push({
      uid: `bm_ext_${entry.char}_${seq++}`,
      displayChar: entry.char,
      subtitle: entry.parts.join(' + '),
      code: entry.code,
      parts: entry.parts,
      roles: entry.roles ?? ['da'],
      chamberKey: entry.code[0],
    });
  }

  return items;
}

/** Parse arbitrary user text (radicals or Chinese characters) into PalmDrillItems */
export function buildCustomPalmDeck(
  rawText: string,
  scriptMode: ScriptMode
): { items: PalmDrillItem[]; skipped: string[] } {
  const chars = Array.from(rawText.replace(/\s+/g, ''));
  const items: PalmDrillItem[] = [];
  const skipped: string[] = [];
  let seq = 0;

  for (const ch of chars) {
    const roots = LINGMING_SPLIT_MAP.get(ch);
    if (roots && roots.length > 0) {
      const encoded = encodeLingmingRoots(roots);
      if (encoded.code) {
        items.push({
          uid: `cust_${ch}_${seq++}`,
          displayChar: ch,
          subtitle: roots.join(' + '),
          code: encoded.code,
          parts: roots,
          roles: encoded.roles,
          chamberKey: encoded.code[0],
        });
        continue;
      }
    }
    const radInfo = LINGMING_ROOT_MAP.get(ch);
    if (radInfo) {
      const roles: Array<'da' | 'sheng' | 'yun'> = radInfo.isXiao
        ? ['da', 'yun']
        : ['da', 'sheng', 'yun'];
      items.push({
        uid: `cust_r_${ch}_${seq++}`,
        displayChar: ch,
        subtitle: `${radInfo.chamberKey.toUpperCase()} 宮 · ${radInfo.anchor}`,
        code: radInfo.ma,
        parts: [ch],
        roles,
        chamberKey: radInfo.chamberKey,
      });
      continue;
    }
    // Check scheme entries
    const matched = LINGMING_SCHEME.entries.find(
      (e) => e.char === ch && e.kind === 'char' && (!e.script || matchesScript(e.script, scriptMode))
    );
    if (matched) {
      items.push({
        uid: `cust_s_${ch}_${seq++}`,
        displayChar: ch,
        subtitle: matched.parts.join(' + '),
        code: matched.code,
        parts: matched.parts,
        roles: matched.roles ?? ['da'],
        chamberKey: matched.code[0],
      });
    } else if (!/^[a-zA-Z0-9.,!?;:'"()，。！？、；：（）]$/.test(ch)) {
      skipped.push(ch);
    }
  }

  return { items, skipped };
}
