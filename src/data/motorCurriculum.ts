import {
  LINGMING_CHAR_SPLITS,
  LINGMING_ROOT_MAP,
  encodeLingmingRoots,
  normalizeLingmingRoot,
} from './lingming';
import { getExtendedLingmingMap } from './lingmingExtendedSplits';
import {
  encodeSomaticA2Roots,
  getSomaticA2Radical,
  MotorSchemeId,
} from './somaticA2Scheme';

export type CurriculumLayerId = 'radicals' | 'chars' | 'words' | 'sentences';

export interface CurriculumLayerMeta {
  id: CurriculumLayerId;
  index: string;
  label: string;
  shortDesc: string;
}

export const CURRICULUM_LAYERS: CurriculumLayerMeta[] = [
  { id: 'radicals', index: '01', label: '字根起勢', shortDesc: '建立本階新根的手型動作原語' },
  { id: 'chars', index: '02', label: '熟根成字', shortDesc: '僅用已學字根串連成完整漢字' },
  { id: 'words', index: '03', label: '熟字成詞', shortDesc: '跨字無縫銜接的雙字肌肉跳躍' },
  { id: 'sentences', index: '04', label: '熟字成句', shortDesc: '全閉環連續整句流式輸入' },
];

export interface CurriculumUnitChar {
  char: string;
  code: string;
  roots: string[];
  isPunctuation: boolean;
}

export interface CurriculumDrillUnit {
  uid: string;
  layer: CurriculumLayerId;
  displayText: string;
  /** Individual characters (including punctuation marks for sentences, marked isPunctuation: true) */
  chars: CurriculumUnitChar[];
  /** Flattened sequence of playable typing beats (each beat maps to charIdx + key) */
  beats: Array<{ charIdx: number; key: string; beatInChar: number; charBeatCount: number }>;
}

export interface MotorCurriculumStageSpec {
  id: string;
  stageNumber: number;
  title: string;
  subtitle: string;
  focusBiomechanics: string;
  newRadicals: string[];
  chars: string[];
  words: string[];
  sentences: string[];
}

export const MOTOR_CURRICULUM_STAGES: MotorCurriculumStageSpec[] = [
  {
    id: 'stage-1',
    stageNumber: 1,
    title: '第一階 · 零阻雙掌起勢',
    subtitle: '14 個最高頻零阻力對拍根',
    focusBiomechanics: '全部為左右交替輕拍，零同指衝突，先讓雙手體驗純模仿的對稱彈跳。',
    newRadicals: ['口', '一', '木', '人', '土', '氵', '扌', '亻', '月', '八', '丶', '又', '女', '丿'],
    chars: [
      '一', '人', '口', '木', '土', '月', '八', '女', '又', '只',
      '从', '坐', '休', '林', '森', '朋', '杏', '本', '术', '束',
      '汉', '浴', '桂', '桑', '双', '保', '佳', '体', '权', '吐',
    ],
    words: [
      '林木', '森林', '杏林', '桂林', '桑林', '双人', '佳人', '汉人', '木本', '保本',
      '体术', '佳木', '月棚', '坐休', '林浴', '一双', '八人', '从人', '又只', '权术',
    ],
    sentences: [
      '一人坐林木，佳人休杏林。',
      '桂林森林佳，双人坐木棚。',
      '八人从汉土，月浴桑林口。',
    ],
  },
  {
    id: 'stage-2',
    stageNumber: 2,
    title: '第二階 · 雙掌拓展 · 草木江山',
    subtitle: '累計 28 根 · 解鎖 211 常用字',
    focusBiomechanics: '延續零阻力對拍並加入高頻包圍與走之勢，手掌開合幅度自然舒展。',
    newRadicals: ['艹', '王', '辶', '宀', '亠', '厶', '匕', '工', '儿', '纟', '彐', '勹', '乂', '冖'],
    chars: [
      '安', '宝', '江', '满', '法', '公', '能', '去', '松', '深',
      '荣', '始', '使', '红', '按', '扫', '构', '交', '伦', '王',
      '主', '住', '玉', '育', '约', '治', '统', '营', '药', '义',
    ],
    words: [
      '安全', '江汉', '深林', '松林', '宝玉', '公法', '能人', '主人', '义工', '治法',
      '深红', '安住', '满江', '统一', '交约', '营林', '药林', '松木', '红玉', '公义',
    ],
    sentences: [
      '江汉深林安，红玉满松沟。',
      '能人治公法，主人安坐住。',
      '松林深去佳，宝玉约朋交。',
    ],
  },
  {
    id: 'stage-3',
    stageNumber: 3,
    title: '第三階 · 同掌順滾 · 大小言火',
    subtitle: '累計 42 根 · 解鎖 401 常用字',
    focusBiomechanics: '引入同掌相鄰手指如琶音般的順向連滾，感受單手波浪的流暢節奏。',
    newRadicals: ['十', '大', '丷', '言', '讠', '火', '小', '立', '白', '厂', '刀', '广', '忄', '巾'],
    chars: [
      '大', '小', '十', '天', '的', '说', '分', '位', '信', '妙',
      '白', '火', '尘', '尖', '广', '产', '淡', '床', '沙', '太',
      '计', '认', '谈', '怕', '悦', '市', '枝', '少', '识', '论',
    ],
    words: [
      '大人', '大小', '天大', '言谈', '谈论', '认识', '十分', '信言', '妙法', '白沙',
      '大火', '广大', '淡泊', '悦人', '小木', '少林', '立本', '广义', '分位', '大言',
    ],
    sentences: [
      '大人说妙法，小人认大言。',
      '白沙满广江，大火立松林。',
      '天大十分广，信义立人本。',
    ],
  },
  {
    id: 'stage-4',
    stageNumber: 4,
    title: '第四階 · 左右連環 · 日月心寸',
    subtitle: '累計 56 根 · 解鎖 690 常用字',
    focusBiomechanics: '進入左右三拍鐘擺連環，當一手擊落時，對側手已自然提前抬指起勢。',
    newRadicals: ['日', '心', '禾', '寸', '二', '石', '耳', '子', '夕', '尸', '攵', '虫', '金', '也'],
    chars: [
      '日', '明', '时', '和', '地', '也', '子', '好', '心', '多',
      '二', '石', '耳', '对', '过', '他', '会', '秋', '香', '诗',
      '树', '村', '梦', '音', '意', '态', '暗', '取', '寻', '寸',
    ],
    words: [
      '明日', '日月', '时日', '大地', '和好', '好人', '心意', '多少', '石木', '对谈',
      '过去', '他人', '秋天', '诗意', '树木', '村庄', '好梦', '好音', '安心', '明月',
    ],
    sentences: [
      '明日秋天好，明月过松村。',
      '大地和心安，好诗悦人心。',
      '石多树木香，秋时寻好音。',
    ],
  },
  {
    id: 'stage-5',
    stageNumber: 5,
    title: '第五階 · 順滾進階 · 米貝皿隹',
    subtitle: '累計 70 根 · 日常虛實詞貫通',
    focusBiomechanics: '結合對掌切入與同掌滾收，讓「我、來、中、平、溫、陽」融入連打慣性。',
    newRadicals: ['米', '貝', '皿', '隹', '钅', '戈', '阝', '乙', '亅', '丨', '干', '士', '之', '用'],
    chars: [
      '我', '之', '来', '个', '中', '用', '种', '平', '干', '温',
      '阳', '阴', '集', '难', '镜', '锦', '米', '类', '推', '拥',
      '找', '志', '忠', '钟', '数', '谁', '维', '线', '艺', '评',
    ],
    words: [
      '我来', '之中', '本来', '个人', '中心', '妙用', '和平', '太阳', '温和', '平安',
      '平干', '钟音', '明镜', '难过', '集市', '推说', '志士', '艺林', '大米', '用心',
    ],
    sentences: [
      '我来大地中，太阳温人心。',
      '平心用好法，难日也能过。',
      '秋阳温松林，钟音满树村。',
    ],
  },
  {
    id: 'stage-6',
    stageNumber: 6,
    title: '第六階 · 同指折返 · 山田目竹',
    subtitle: '累計 84 根 · 掌控高阻回彈簽名',
    focusBiomechanics: '刻意體會同指上下跳躍的肌腱張力與回彈感，將阻力轉化為最穩固的手感錨點。',
    newRadicals: ['田', '山', '目', '竹', '足', '弓', '車', '牛', '手', '水', '止', '马', '鸟', '而'],
    chars: [
      '山', '水', '田', '目', '竹', '足', '弓', '牛', '手', '止',
      '马', '鸟', '而', '思', '想', '相', '细', '永', '泉', '岸',
      '岩', '等', '第', '强', '引', '捉', '踏', '鸣', '盼', '富',
    ],
    words: [
      '山水', '田地', '双目', '竹林', '手足', '手工', '止水', '马牛', '小鸟', '时而',
      '思想', '相信', '细水', '山泉', '江岸', '等日', '强大', '牵引', '鸟鸣', '安富',
    ],
    sentences: [
      '山水田地好，竹林小鸟鸣。',
      '细水过山泉，双目盼明月。',
      '手足相牵引，平心止多思。',
    ],
  },
  {
    id: 'stage-7',
    stageNumber: 7,
    title: '第七階 · 單掌三勢 · 力刀四貝',
    subtitle: '累計 98 根 · 單手微操與流暢造句',
    focusBiomechanics: '攻克單掌連續三拍與多指獨立微操，雙手進入整段流式盲打門檻。',
    newRadicals: ['力', '刂', '冂', '罒', '贝', '囗', '见', '生', '长', '雨', '门', '车', '几', '方'],
    chars: [
      '力', '国', '同', '见', '生', '长', '雨', '门', '车', '方',
      '风', '现', '星', '雪', '霜', '间', '闲', '问', '闻', '连',
      '网', '败', '胜', '张', '帐', '英', '映', '愉', '防', '访',
    ],
    words: [
      '用力', '国土', '同时', '相见', '生长', '雨水', '门口', '大方', '秋风', '现时',
      '星月', '风雪', '时间', '闲时', '问好', '见闻', '连日', '胜利', '愉悦', '访问',
    ],
    sentences: [
      '推门见大山，风雪过松林。',
      '雨水润田地，林木长生机。',
      '闲时问同人，明月映星江。',
    ],
  },
  {
    id: 'stage-8',
    stageNumber: 8,
    title: '第八階 · 萬象貫通 · 高頻全根',
    subtitle: '累計 127 核心高頻根 · 自由成文',
    focusBiomechanics: '收官核心生活高頻部首，從單根起勢到整句連續跳躍，徹底交由無意識內環接管。',
    newRadicals: [
      '文', '己', '已', '巴', '毛', '气', '片', '牙', '皮', '面',
      '身', '自', '至', '舟', '页', '食', '饣', '衤', '示', '礻',
      '犬', '犭', '羊', '耂', '虎', '虍', '辛', '非', '夫',
    ],
    chars: [
      '文', '自', '己', '已', '气', '面', '身', '至', '到', '都',
      '舟', '船', '食', '福', '祝', '独', '猫', '老', '者', '这',
      '非', '夫', '笔', '握', '把', '息', '改', '教', '谢', '样',
    ],
    words: [
      '文字', '自己', '已到', '天气', '水面', '身体', '达到', '舟船', '食米', '祝福',
      '独立', '小猫', '老人', '这些', '非也', '功夫', '握笔', '休息', '谢谢', '样子',
    ],
    sentences: [
      '秋风到水面，自己平心息。',
      '舟船过江水，祝福到门边。',
      '老人教好法，手到心自明。',
    ],
  },
];

let splitLookupCache: Map<string, string[]> | null = null;
function getCharRootsOfficial(ch: string): string[] | null {
  if (!splitLookupCache) {
    splitLookupCache = new Map<string, string[]>(LINGMING_CHAR_SPLITS);
  }
  const direct = splitLookupCache.get(ch);
  if (direct) return direct.map(normalizeLingmingRoot);
  const ext = getExtendedLingmingMap().get(ch);
  if (ext) return ext.roots.map(normalizeLingmingRoot);
  return null;
}

function buildTextDrillUnit(
  uid: string,
  layer: CurriculumLayerId,
  text: string,
  scheme: MotorSchemeId = 'lingming'
): CurriculumDrillUnit | null {
  const chars: CurriculumUnitChar[] = [];
  const beats: CurriculumDrillUnit['beats'] = [];

  for (const ch of Array.from(text)) {
    if (/[，。！？、；：「」『』\s]/.test(ch)) {
      chars.push({ char: ch, code: '', roots: [], isPunctuation: true });
      continue;
    }

    let code = '';
    let roots: string[] = [];

    if (layer === 'radicals') {
      const nr = normalizeLingmingRoot(ch);
      if (scheme === 'somatic_a2') {
        const a2Info = getSomaticA2Radical(nr) ?? getSomaticA2Radical(ch);
        if (!a2Info?.code) return null;
        code = a2Info.code.toLowerCase();
      } else {
        const info = LINGMING_ROOT_MAP.get(nr) ?? LINGMING_ROOT_MAP.get(ch);
        if (!info?.ma) return null;
        code = info.ma.toLowerCase();
      }
      roots = [nr];
    } else {
      const r = getCharRootsOfficial(ch);
      if (!r || r.length === 0) return null;
      code =
        scheme === 'somatic_a2'
          ? encodeSomaticA2Roots(r).code.toLowerCase()
          : encodeLingmingRoots(r).code.toLowerCase();
      roots = r;
    }

    if (!code) return null;
    const charIdx = chars.length;
    chars.push({ char: ch, code, roots, isPunctuation: false });
    for (let b = 0; b < code.length; b++) {
      beats.push({
        charIdx,
        key: code[b],
        beatInChar: b,
        charBeatCount: code.length,
      });
    }
  }

  if (beats.length === 0) return null;
  return { uid, layer, displayText: text, chars, beats };
}

export function buildStageLayerDeck(
  stageId: string,
  layer: CurriculumLayerId,
  scheme: MotorSchemeId = 'lingming'
): CurriculumDrillUnit[] {
  const stage =
    MOTOR_CURRICULUM_STAGES.find((s) => s.id === stageId) ?? MOTOR_CURRICULUM_STAGES[0];
  const rawList =
    layer === 'radicals'
      ? stage.newRadicals
      : layer === 'chars'
      ? stage.chars
      : layer === 'words'
      ? stage.words
      : stage.sentences;

  const prefix = scheme === 'somatic_a2' ? 'a2-' : '';
  const units: CurriculumDrillUnit[] = [];
  rawList.forEach((txt, idx) => {
    const u = buildTextDrillUnit(`${prefix}${stage.id}-${layer}-${idx}`, layer, txt, scheme);
    if (u) units.push(u);
  });
  return units;
}

export function getCumulativeRadicalCount(stageIndex: number): number {
  const set = new Set<string>();
  for (let i = 0; i <= stageIndex && i < MOTOR_CURRICULUM_STAGES.length; i++) {
    for (const r of MOTOR_CURRICULUM_STAGES[i].newRadicals) {
      set.add(normalizeLingmingRoot(r));
    }
  }
  return set.size;
}

// ==================== LOCAL PROGRESS PERSISTENCE ====================

export interface CurriculumProgressStore {
  /** Map of `${stageId}:${layerId}` -> completion count */
  completed: Record<string, number>;
  lastStageId: string;
  lastLayer: CurriculumLayerId;
}

const PROGRESS_STORAGE_KEY = 'inkkey_motor_curriculum_v1';

export function loadCurriculumProgress(): CurriculumProgressStore {
  try {
    const raw = localStorage.getItem(PROGRESS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<CurriculumProgressStore>;
      return {
        completed: parsed.completed && typeof parsed.completed === 'object' ? parsed.completed : {},
        lastStageId:
          typeof parsed.lastStageId === 'string' &&
          MOTOR_CURRICULUM_STAGES.some((s) => s.id === parsed.lastStageId)
            ? parsed.lastStageId
            : 'stage-1',
        lastLayer:
          parsed.lastLayer === 'radicals' ||
          parsed.lastLayer === 'chars' ||
          parsed.lastLayer === 'words' ||
          parsed.lastLayer === 'sentences'
            ? parsed.lastLayer
            : 'radicals',
      };
    }
  } catch {
    // Ignore storage errors
  }
  return { completed: {}, lastStageId: 'stage-1', lastLayer: 'radicals' };
}

export function saveCurriculumProgress(store: CurriculumProgressStore): void {
  try {
    localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage errors
  }
}

export function markCurriculumLayerDone(
  store: CurriculumProgressStore,
  stageId: string,
  layer: CurriculumLayerId
): CurriculumProgressStore {
  const key = `${stageId}:${layer}`;
  const next: CurriculumProgressStore = {
    ...store,
    completed: {
      ...store.completed,
      [key]: (store.completed[key] ?? 0) + 1,
    },
    lastStageId: stageId,
    lastLayer: layer,
  };
  saveCurriculumProgress(next);
  return next;
}

export function getStageCompletedLayerCount(
  store: CurriculumProgressStore,
  stageId: string
): number {
  let count = 0;
  for (const l of CURRICULUM_LAYERS) {
    if ((store.completed[`${stageId}:${l.id}`] ?? 0) > 0) count += 1;
  }
  return count;
}


// ==================== ADAPTIVE FAMILIARITY & REFLEX TEMPO ENGINE ====================

export type FamiliarityTierId = 'learning' | 'accelerating' | 'reflex_edge' | 'conditioned';

export interface FamiliarityTierSpec {
  id: FamiliarityTierId;
  label: string;
  /** Demo beat interval in ms (0 = faded out into pure blind reflex) */
  beatMs: number;
  scaffold: 'demo' | 'shadow' | 'blind';
  handOpacity: number;
}

export interface CharFamiliarityRecord {
  /** 0.00 (completely unfamiliar) .. 1.00 (conditioned reflex) */
  score: number;
  hits: number;
  misses: number;
  bestRtMs: number | null;
  lastIkiMs: number | null;
  cleanStreak: number;
}

export type MotorFamiliarityStore = Record<string, CharFamiliarityRecord>;

const FAMILIARITY_STORAGE_KEY = 'inkkey_motor_familiarity_v1';

export function loadMotorFamiliarityStore(): MotorFamiliarityStore {
  try {
    const raw = localStorage.getItem(FAMILIARITY_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as MotorFamiliarityStore;
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {
    // Ignore storage errors
  }
  return {};
}

export function saveMotorFamiliarityStore(store: MotorFamiliarityStore): void {
  try {
    localStorage.setItem(FAMILIARITY_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage errors
  }
}

export function getFamiliarityTier(score: number): FamiliarityTierSpec {
  if (score < 0.28) {
    return {
      id: 'learning',
      label: '初識慢描',
      beatMs: 440,
      scaffold: 'demo',
      handOpacity: 0.88,
    };
  }
  if (score < 0.58) {
    return {
      id: 'accelerating',
      label: '熟習提速',
      beatMs: 295,
      scaffold: 'demo',
      handOpacity: 0.76,
    };
  }
  if (score < 0.82) {
    return {
      id: 'reflex_edge',
      label: '反射逼近',
      beatMs: 185,
      scaffold: 'shadow',
      handOpacity: 0.54,
    };
  }
  return {
    id: 'conditioned',
    label: '條件反射 · 已漸隱',
    beatMs: 0,
    scaffold: 'blind',
    handOpacity: 0.30,
  };
}

export function recordCharFamiliarityOutcome(
  store: MotorFamiliarityStore,
  charKey: string,
  outcome: {
    clean: boolean;
    rtMs?: number | null;
    ikiMs?: number | null;
  }
): MotorFamiliarityStore {
  const prev: CharFamiliarityRecord = store[charKey] ?? {
    score: 0.08,
    hits: 0,
    misses: 0,
    bestRtMs: null,
    lastIkiMs: null,
    cleanStreak: 0,
  };

  let nextScore = prev.score;
  let nextStreak = prev.cleanStreak;
  let nextHits = prev.hits;
  let nextMisses = prev.misses;
  let nextBestRt = prev.bestRtMs;

  if (outcome.clean) {
    nextHits += 1;
    nextStreak += 1;
    const rt = outcome.rtMs ?? null;
    if (rt !== null && rt > 40 && rt < 4500) {
      nextBestRt = nextBestRt === null ? rt : Math.min(nextBestRt, rt);
    }
    // Speed-sensitive mastery gain: fast reflex (<420ms) accelerates demo rapidly toward fade-out
    const speedGain =
      rt !== null && rt <= 400
        ? 0.30
        : rt !== null && rt <= 680
        ? 0.22
        : rt !== null && rt <= 1050
        ? 0.14
        : 0.08;
    const streakBonus = Math.min(0.08, nextStreak * 0.02);
    nextScore = Math.min(1.0, nextScore + speedGain + streakBonus);
  } else {
    nextMisses += 1;
    nextStreak = 0;
    // Gently slow back down so the master hand steps in cleanly on an error
    nextScore = Math.max(0.05, nextScore - 0.18);
  }

  const next: MotorFamiliarityStore = {
    ...store,
    [charKey]: {
      score: Number(nextScore.toFixed(3)),
      hits: nextHits,
      misses: nextMisses,
      bestRtMs: nextBestRt,
      lastIkiMs: outcome.ikiMs ?? prev.lastIkiMs,
      cleanStreak: nextStreak,
    },
  };
  saveMotorFamiliarityStore(next);
  return next;
}
