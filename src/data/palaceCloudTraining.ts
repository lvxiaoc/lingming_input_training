import {
  PALACE_PDF_CHAMBERS,
  PdfMonumentGlyph,
  PdfRadicalGlyph,
  PdfStrokeTier,
} from './palacePdfData';
import {
  getLingmingRadicalScript,
  LINGMING_CHAMBER_BY_KEY,
  LINGMING_CHAR_SPLITS,
  LINGMING_ROOT_MAP,
  getLingmingCharScript,
} from './lingming';
import { HUANGTING_CHAR_MAP } from './huangtingjing';
import {
  loadUserHuangtingOverrides,
  resolveHuangtingCharInfo,
} from './huangtingOverrides';
import { XRAY_HANZI_BY_CHAR, XRAY_HANZI_ENTRIES } from './xrayHanziData';
import { ALL_DRILL_CHARS } from './drillLexicon';
import { loadPalaceOverrides, PalaceOverridesMap } from './palaceEditor';
import { CharScript, matchesScript, ScriptMode } from './scriptFilter';

export type PalaceCloudTrainMode = 'template' | 'variant_cloud' | 'symbol_palace';
export type PalaceWalkOrder = 'sequential' | 'chamber_shuffle' | 'cross_key_jump';

export interface CloudWalkStep {
  nodeId: string;
  chamberKey: string;
  orderIndex: number;
  isMonument: boolean;
  char: string;
  rawChar: string;
  parentChar: string;
  ma: string;
  isXiao: boolean;
  tier: PdfStrokeTier;
  isVariant: boolean;
  isPua: boolean;
  path: string;
  cx: number;
  cy: number;
  r: number;
  pinyin: string;
  note: string;
  inScript: boolean;
  azimuthLabel: string;
}

export interface VariantHanziCarrier {
  char: string;
  matchedRadical: string;
  isVariantMatch: boolean;
  isVerifiedXray?: boolean;
  strokes?: string[];
  highlightIndices: number[];
  script: CharScript;
  fullCode: string;
}

// Bridge ONLY exact same-shape / same-key Kangxi & Unicode radical duplicates
// (never bridge distinct shapes or cross-key radicals like 讠↔言, 扌↔手, 饣↔食, 纟↔糸, 钅↔金, 灬↔火, 忄↔心, 犭↔犬, 氵↔水, 冫↔二)
const VARIANT_RADICAL_ALIASES: Record<string, string[]> = {
  '⻍': ['辶'],
  '⻌': ['辶'],
  '辶': ['⻍', '⻌'],
  '⺮': ['竹'],
  '竹': ['⺮'],
  '⺡': ['氵'],
  '氵': ['⺡'],
  '⺖': ['忄'],
  '忄': ['⺖'],
  '⺗': ['心'],
  '心': ['⺗'],
  '⺘': ['扌'],
  '扌': ['⺘'],
  '⺨': ['犭'],
  '犭': ['⺨'],
  '⺙': ['攵'],
  '攵': ['⺙'],
  '爫': ['爪', '⺥'],
  '⺥': ['爫', '爪'],
  '爪': ['爫', '⺥'],
  '⺧': ['牛', '牜'],
  '牛': ['⺧', '牜'],
  '牜': ['牛', '⺧'],
  '⻊': ['足'],
  '足': ['⻊'],
  '⻗': ['雨'],
  '雨': ['⻗'],
  '⻖': ['阝'],
  '⻏': ['阝'],
  '⻕': ['阝'],
  '阝': ['⻖', '⻏', '⻕'],
  '⺬': ['礻', '⺭'],
  '⺭': ['礻', '⺬'],
  '礻': ['⺬', '⺭'],
  '⻂': ['衤'],
  '衤': ['⻂'],
  '⻠': ['饣'],
  '饣': ['⻠'],
  '⻞': ['飠'],
  '⻡': ['飠'],
  '⻟': ['飠'],
  '飠': ['⻞', '⻟', '⻡'],
  '⺳': ['罒'],
  '罒': ['⺳'],
  '覀': ['襾'],
  '襾': ['覀'],
  '⻃': ['覀', '襾'],
  '⺪': ['疋'],
  '⺐': ['尤'],
  '⺁': ['厂'],
  '⺆': ['冂'],
  '⺇': ['几'],
  '⺈': ['刀'],
  '⺋': ['卩'],
  '⺍': ['⺌'],
  '⺌': ['⺍'],
  '⺎': ['尢'],
  '⺒': ['巳'],
  '⺓': ['幺'],
  '⺔': ['彐', '⺕'],
  '⺕': ['彐', '⺔'],
  '⺜': ['日'],
  '⺝': ['月'],
  '⺞': ['歹'],
  '⺦': ['丬'],
  '丬': ['⺦'],
  '⺩': ['王'],
  '王': ['⺩'],
  '⺫': ['目'],
  '⺵': ['羊'],
  '⺶': ['羊'],
  '羊': ['⺶', '⺷'],
  '⺷': ['羊'],
  '⺸': ['羊'],
  '⺹': ['耂'],
  '耂': ['⺹'],
  '⺽': ['臼'],
  '⺾': ['艹'],
  '⺿': ['艹'],
  '⻀': ['艹'],
  '艹': ['⺾', '⺿', '⻀'],
  '⻅': ['见'],
  '⻆': ['角'],
  '⻇': ['角'],
  '⻈': ['讠'],
  '讠': ['⻈'],
  '⻉': ['贝'],
  '⻋': ['车'],
  '⻔': ['门'],
  '⻘': ['青'],
  '⻙': ['韦'],
  '⻚': ['页'],
  '⻛': ['风'],
  '⻜': ['飞'],
  '⻢': ['马'],
  '⻣': ['骨'],
  '⻤': ['鬼'],
  '⻥': ['鱼'],
  '⻦': ['鸟'],
  '⻨': ['麦'],
  '⻩': ['黄'],
  '⻫': ['齐'],
  '⻬': ['齊'],
  '⻭': ['齿'],
  '⻯': ['龙'],
  '⻰': ['龍'],
  '⻱': ['龟'],
  '龴': ['マ'],
  'マ': ['龴'],
  '⺀': ['冫'],
  '冫': ['⺀'],
  '镸': ['長'],
  '戸': ['户', '戶'],
  '戶': ['户', '戸'],
  '户': ['戶', '戸'],
  '糹': ['糸'],
  '糸': ['糹'],
  '釒': ['金'],
  '金': ['釒'],
  '夂': ['夊'],
  '夊': ['夂'],
};

// Exact 1-to-1 Lingming PUA radical codepoints used inside HUANGTING_CHAR_MAP
// Mapped only when stroke count and shape genuinely correspond to the canonical Unicode radical
const HUANGTING_PUA_TO_RADICAL: Record<string, string> = {
  '\uF606': '钅',
  '\uF6A4': '饣',
  '\uF780': '讠',
  '\uF887': '纟',
  '\uF4C7': '扌',
  '\uF765': '忄',
  '\uF6A5': '犭',
  '\uF823': '阝',
  '\uF783': '衤',
  '\uF708': '冫',
  '\uF58C': '冊',
  '\uF888': '糸',
  '\uF605': '手',
  '\uF516': '止',
  '\uF697': '月',
  '\uF6A1': '勹',
  '\uF686': '勹',
  '\uF684': '儿',
  '\uF683': '匕',
  '\uF501': '卜',
  '\uF485': '丂',
  '\uF821': '卩',
  '\uF747': '羊',
  '\uF705': '高',
  '\uF701': '亦',
  '\uF632': '甶',
  '\uF690': '卯',
  '\uF8A0': '亅',
  '\uF8A3': '亅',
  '\uF8C1': '亅',
  '\uF8C3': '亅',
};

// Characters where \uF708 in HUANGTING_CHAR_MAP is NOT the left 2-dot ice radical 冫
const PUA_ICE_EXCLUDE_CHARS = new Set<string>(['窕', '桃', '兆', '逃', '跳', '挑', '眺']);

// Authoritative stroke-count bounds [min, max] per radical to reject corrupted strokeRootIndices slots
const RADICAL_STROKE_RANGES: Record<string, [number, number]> = {
  '一': [1, 1], '丨': [1, 1], '丿': [1, 1], '丶': [1, 1], '乙': [1, 1], '乚': [1, 1], '亅': [1, 1], '㇇': [1, 1],
  '二': [2, 2], '十': [2, 2], '厂': [2, 2], '匚': [2, 2], '卜': [2, 2], '刂': [2, 2], '八': [2, 2], '人': [2, 2],
  '亻': [2, 2], '入': [2, 2], '几': [2, 2], '力': [2, 2], '刀': [2, 2], '又': [2, 2], '了': [2, 2], '七': [2, 2],
  '九': [2, 2], '乃': [2, 2], '匕': [2, 2], '丁': [2, 2], '冖': [2, 2], '冫': [2, 2], '讠': [2, 2], '阝': [2, 2],
  '卩': [2, 2], '厶': [2, 2], '丷': [2, 2], '⺀': [2, 2], '丄': [2, 2], '丅': [2, 2], 'マ': [2, 2], '龴': [2, 2],
  '凵': [2, 2], '冂': [2, 2], '勹': [2, 2], '儿': [2, 2], '丂': [2, 2], '〢': [2, 2],
  '三': [3, 3], '干': [3, 3], '工': [3, 3], '土': [3, 3], '士': [3, 3], '寸': [3, 3], '大': [3, 3], '尢': [3, 3],
  '小': [3, 3], '⺌': [3, 3], '⺍': [3, 3], '口': [3, 3], '囗': [3, 3], '山': [3, 3], '巾': [3, 3], '广': [3, 3],
  '弓': [3, 3], '己': [3, 3], '已': [3, 3], '子': [3, 3], '女': [3, 3], '飞': [3, 3], '马': [3, 3], '幺': [3, 3],
  '彳': [3, 3], '彡': [3, 3], '夕': [3, 3], '久': [3, 3], '凡': [3, 3], '千': [3, 3], '川': [3, 3], '亡': [3, 3],
  '也': [3, 3], '才': [3, 3], '之': [3, 3], '门': [3, 3], '义': [3, 3], '尸': [3, 3], '卫': [3, 3], '习': [3, 3],
  '叉': [3, 3], '乡': [3, 3], '及': [3, 3], '屮': [3, 3], '彐': [3, 3], '彑': [3, 3], '廾': [3, 3], '艹': [3, 4],
  '扌': [3, 3], '氵': [3, 3], '忄': [3, 3], '犭': [3, 3], '饣': [3, 3], '纟': [3, 3], '辶': [3, 4], '廴': [2, 3],
  '丬': [3, 3], '巛': [3, 3], '丸': [3, 3], '万': [3, 3], '上': [3, 3], '下': [3, 3], '丈': [3, 3], '与': [3, 3],
  '个': [3, 3], '丫': [3, 3], '于': [3, 3], '亏': [3, 3], '丌': [3, 3], '宀': [3, 3], '夂': [3, 3], '夊': [3, 3],
  '王': [4, 4], '天': [4, 4], '夫': [4, 4], '无': [4, 4], '开': [4, 4], '木': [4, 4], '支': [4, 4], '犬': [4, 4],
  '太': [4, 4], '尤': [4, 4], '车': [4, 4], '戈': [4, 4], '比': [4, 4], '瓦': [4, 4], '止': [4, 4], '日': [4, 4],
  '曰': [4, 4], '中': [4, 4], '贝': [4, 4], '见': [4, 4], '父': [4, 4], '牛': [4, 4], '手': [4, 4], '毛': [4, 4],
  '气': [4, 4], '长': [4, 4], '片': [4, 4], '斤': [4, 4], '爪': [4, 4], '爫': [4, 4], '月': [4, 4], '欠': [4, 4],
  '风': [4, 4], '氏': [4, 4], '丹': [4, 4], '乌': [4, 4], '文': [4, 4], '方': [4, 4], '火': [4, 4], '灬': [4, 4],
  '心': [4, 4], '户': [4, 4], '戶': [4, 4], '水': [4, 4], '巴': [4, 4], '予': [4, 4], '书': [4, 4], '丑': [4, 4],
  '元': [4, 4], '公': [4, 4], '六': [4, 4], '内': [4, 4], '分': [4, 4], '化': [4, 4], '午': [4, 4], '升': [4, 4],
  '反': [4, 4], '友': [4, 4], '少': [4, 4], '尺': [4, 4], '引': [4, 4], '从': [4, 4], '今': [4, 4], '介': [4, 4],
  '不': [4, 4], '专': [4, 4], '丰': [4, 4], '五': [4, 4], '互': [4, 4], '云': [4, 4], '攴': [4, 4], '攵': [4, 4],
  '礻': [4, 4], '耂': [4, 4], '牜': [4, 4], '毋': [4, 4], '韦': [4, 4], '区': [4, 4], '匹': [4, 4], '牙': [4, 4],
  '屯': [4, 4], '廿': [3, 4], '卅': [3, 4], '卌': [4, 5], '井': [4, 4], '弔': [4, 4], '尹': [4, 4], '殳': [4, 4],
  '玉': [5, 5], '示': [5, 5], '末': [5, 5], '未': [5, 5], '正': [5, 5], '甘': [5, 5], '世': [5, 5], '本': [5, 5],
  '术': [5, 5], '可': [5, 5], '丙': [5, 5], '左': [5, 5], '右': [5, 5], '布': [5, 5], '龙': [5, 5], '平': [5, 5],
  '东': [5, 5], '业': [5, 5], '目': [5, 5], '且': [5, 5], '甲': [5, 5], '申': [5, 5], '电': [5, 5], '田': [5, 5],
  '由': [5, 5], '只': [5, 5], '央': [5, 5], '兄': [5, 5], '四': [5, 5], '罒': [5, 5], '生': [5, 5], '失': [5, 5],
  '禾': [5, 5], '丘': [5, 5], '白': [5, 5], '瓜': [5, 5], '鸟': [5, 5], '用': [5, 5], '甩': [5, 5], '乐': [5, 5],
  '句': [5, 5], '包': [5, 5], '主': [5, 5], '立': [5, 5], '玄': [5, 5], '兰': [5, 5], '半': [5, 5], '头': [5, 5],
  '必': [5, 5], '永': [5, 5], '司': [5, 5], '尼': [5, 5], '民': [5, 5], '出': [5, 5], '皮': [5, 5], '发': [5, 5],
  '圣': [5, 5], '对': [5, 5], '台': [5, 5], '矛': [5, 5], '幼': [5, 5], '丝': [5, 5], '钅': [5, 5], '衤': [5, 5],
  '石': [5, 5], '矢': [5, 5], '穴': [5, 5], '皿': [5, 5], '氺': [5, 5], '巨': [4, 5], '占': [5, 5], '古': [5, 5],
  '令': [5, 5], '母': [5, 5], '册': [5, 5], '冊': [5, 5], '戋': [5, 5], '疒': [5, 5], '癶': [5, 5], '卯': [5, 5],
  '竹': [6, 6], '米': [6, 6], '羊': [6, 6], '羽': [6, 6], '老': [6, 6], '而': [6, 6], '耳': [6, 6], '臣': [6, 6],
  '自': [6, 6], '至': [6, 6], '臼': [6, 6], '舌': [6, 6], '舟': [6, 6], '色': [6, 6], '虫': [6, 6], '血': [6, 6],
  '行': [6, 6], '衣': [6, 6], '西': [6, 6], '覀': [6, 6], '页': [6, 6], '齐': [6, 6], '交': [6, 6], '亦': [6, 6],
  '亥': [6, 6], '关': [6, 6], '兴': [6, 6], '军': [6, 6], '农': [6, 6], '曲': [6, 6], '曳': [6, 6], '朱': [6, 6],
  '先': [6, 6], '兆': [6, 6], '光': [6, 6], '共': [6, 6], '再': [6, 6], '同': [6, 6], '网': [6, 6], '回': [6, 6],
  '因': [6, 6], '团': [6, 6], '寺': [6, 6], '百': [6, 6], '有': [6, 6], '成': [6, 6], '死': [6, 6], '此': [6, 6],
  '岁': [6, 6], '师': [6, 6], '年': [6, 6], '并': [6, 6], '延': [6, 6], '异': [6, 6], '式': [6, 6], '当': [6, 6],
  '早': [6, 6], '旨': [6, 6], '旬': [6, 6], '肉': [6, 6], '各': [6, 6], '名': [6, 6], '多': [6, 6], '州': [6, 6],
  '艮': [6, 6], '糸': [6, 6], '缶': [6, 6], '耒': [6, 6], '聿': [6, 6], '虍': [6, 6], '襾': [6, 6], '甶': [5, 6],
  '辰': [7, 7], '里': [7, 7], '言': [7, 7], '貝': [7, 7], '見': [7, 7], '車': [7, 7], '足': [7, 7], '身': [7, 7],
  '辛': [7, 7], '走': [7, 7], '赤': [7, 7], '豆': [7, 7], '豕': [7, 7], '豸': [7, 7], '谷': [7, 7], '角': [7, 7],
  '酉': [7, 7], '釆': [7, 7], '麦': [7, 7], '卤': [7, 7], '邑': [7, 7], '金': [8, 8], '長': [8, 8], '門': [8, 8],
  '阜': [8, 8], '隶': [8, 8], '隹': [8, 8], '雨': [8, 8], '青': [8, 8], '非': [8, 8], '鱼': [8, 8], '齿': [8, 8],
  '其': [8, 8], '具': [8, 8], '典': [8, 8], '周': [8, 8], '尚': [8, 8], '易': [8, 8], '果': [8, 8], '直': [8, 8],
  '者': [8, 8], '虎': [8, 8], '表': [8, 8], '東': [8, 8], '飠': [8, 9], '食': [8, 9], '面': [9, 9], '革': [9, 9],
  '韋': [9, 9], '韭': [9, 9], '音': [9, 9], '頁': [9, 9], '風': [9, 9], '飛': [9, 9], '首': [9, 9], '香': [9, 9],
  '馬': [10, 10], '骨': [9, 10], '高': [10, 10], '鬼': [9, 10], '魚': [11, 11], '鳥': [11, 11], '鹿': [11, 11],
  '麥': [11, 11], '麻': [11, 11], '黄': [11, 11], '黑': [12, 12], '鼠': [13, 13], '鼻': [14, 14], '齊': [14, 14],
  '齒': [15, 15], '龍': [16, 16], '龜': [16, 18],
};

function isValidHighlightStrokeCount(radical: string, strokeCount: number): boolean {
  if (strokeCount <= 0) return false;
  const range = RADICAL_STROKE_RANGES[radical];
  if (!range) return true;
  return strokeCount >= range[0] && strokeCount <= range[1];
}

// Enclosing, canopy, or single-stem piercing radicals whose bounding box legitimately overlaps inner components
const ENCLOSING_RADICALS = new Set<string>([
  '囗', '門', '门', '匚', '冂', '广', '厂', '尸', '户', '戶', '疒', '虍', '麻', '气',
  '辶', '廴', '戈', '弋', '戊', '勹', '几', '风', '風', '走', '鬼', '髟', '毛', '虎',
  '巾', '山', '凵', '鬥', '行', '衣', '雨', '宀', '穴', '竹', '艹', '冖', '𠂇', '癶', '九', '肀',
  '亅', '丨', '\uF605', '\uF63A', '\uF516', '\uF8A0', '\uF8A3', '\uF8C1', '\uF8C3', '\uF6A1', '\uF421',
]);

// Known corrupted / visually-approximated (char|radical) slots in HUANGTING_CHAR_MAP & XRAY
// where sequential stroke slicing does not match the actual radical glyph (e.g. 棄|未, 谨/謹|革, 衡|鱼)
const CORRUPTED_HUANGTING_PAIRS = new Set<string>([
  '謹|革', '谨|革', '謹|二', '谨|二', '體|骨', '體|曲', '醴|曲', '髓|骨', '虛|丱',
  '藏|爿', '藏|臣', '藏|戈', '臟|臣', '臟|戈', '幽|山', '幽|幺', '極|了',
  '蘭|木', '陳|木', '陳|日', '東|木', '東|日', '棟|木', '棟|日',
  '歃|千', '歃|臼', '乘|禾', '乘|丬', '夷|大', '夷|弓', '銜|金', '銜|亍', '衡|亍', '衡|鱼', '衡|人', '術|木',
  '坐|人', '坐|土', '座|人', '座|土', '俠|大', '俠|人', '侠|夫', '侠|丷', '垂|千', '畢|日',
  '聽|耳', '聽|王', '豐|丰', '豐|山', '貴|口', '贵|口', '遺|口', '遗|口', '匱|口', '匮|口', '域|口',
  '義|戈', '數|口', '數|十', '喪|十', '丧|十', '劍|钅', '剑|钅', '应|钅',
  '鬱|木', '鬱|缶', '鬱|彡', '寒|八', '塞|八', '漱|木', '漱|口', '賴|木', '賴|口', '赖|木', '赖|口',
  '整|木', '整|口', '重|千', '重|里', '動|千', '動|里', '衝|彳', '衝|千', '衝|里', '衝|亍',
  '帶|卌', '無|卌', '滯|卌', '舞|卌',
  '棄|未', '棄|艹', '煉|木', '煉|囗', '煉|丷', '官|尸', '官|\uF800', '丹|亠', '梁|八',
  '炼|七', '炼|八', '东|七', '陈|七', '栋|七', '書|土', '晝|土', '顏|文', '顏|厂',
  '脑|文', '段|亻', '段|三', '临|〢', '臨|〢',
  '舆|\uF63A', '與|丄', '年|\uF48B', '義|\uF747', '琴|\uF8A3', '微|\uF643', '為|\uF69D', '偿|\uF570', '際|\uF698',
]);

interface StrokeBox {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  area: number;
}

function computeStrokeGroupBox(strokes: string[], idxs: number[]): StrokeBox | null {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const numRe = /-?\d+(?:\.\d+)?/g;
  for (const idx of idxs) {
    const d = strokes[idx];
    if (!d) continue;
    const nums = d.match(numRe);
    if (!nums) continue;
    for (let i = 0; i + 1 < nums.length; i += 2) {
      const gx = Number(nums[i]);
      const gy = 900 - Number(nums[i + 1]);
      if (!Number.isFinite(gx) || !Number.isFinite(gy) || gx < -200 || gx > 1224) continue;
      if (gx < minX) minX = gx;
      if (gx > maxX) maxX = gx;
      if (gy < minY) minY = gy;
      if (gy > maxY) maxY = gy;
    }
  }
  if (!Number.isFinite(minX)) return null;
  return {
    minX,
    minY,
    maxX,
    maxY,
    area: Math.max(1, (maxX - minX) * (maxY - minY)),
  };
}

function computeBoxOverlapRatio(a: StrokeBox, b: StrokeBox): number {
  const ox = Math.max(0, Math.min(a.maxX, b.maxX) - Math.max(a.minX, b.minX));
  const oy = Math.max(0, Math.min(a.maxY, b.maxY) - Math.max(a.minY, b.minY));
  return (ox * oy) / Math.min(a.area, b.area);
}

function computeAzimuthLabel(
  cx: number,
  cy: number,
  anchorCx: number,
  anchorCy: number,
  isMonument: boolean
): string {
  if (isMonument) return '中央骨架';
  const dx = cx - anchorCx;
  const dy = cy - anchorCy;
  const dist = Math.hypot(dx, dy);
  if (dist < 10) return '主根心位';

  // Angle in screen SVG space (y increases downward)
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
  if (angle >= -22.5 && angle < 22.5) return '正右翼';
  if (angle >= 22.5 && angle < 67.5) return '右下方';
  if (angle >= 67.5 && angle < 112.5) return '正下方';
  if (angle >= 112.5 && angle < 157.5) return '左下方';
  if (angle >= 157.5 || angle < -157.5) return '正左翼';
  if (angle >= -157.5 && angle < -112.5) return '左上方';
  if (angle >= -112.5 && angle < -67.5) return '正上方';
  return '右上方';
}

export interface ResolvedPdfRadicalInfo {
  ma: string;
  effectiveParentChar: string;
  hasValidParent: boolean;
  directCanonical: ReturnType<typeof LINGMING_ROOT_MAP.get>;
}

/**
 * Authoritatively resolves a PDF radical node's Lingming code and parent radical:
 * 1. Non-PUA standard radicals always prefer LINGMING_ROOT_MAP (fixing 11 PDF nodes
 *    whose empty-pinyin extraction accidentally inherited the previous node's code).
 * 2. PUA nodes explicitly marked "無讀音取o" resolve to `<chamberKey>o`.
 * 3. PUA nodes only keep `parentChar` when `parentChar`'s official code genuinely matches
 *    the node's code and the node isn't an independent PUA radical with its own reading
 *    (preventing e.g. s_1  [ska] from falsely inheriting parentChar "也" [se] and showing "她").
 */
export function resolvePdfRadicalInfo(
  n: PdfRadicalGlyph,
  chamberKey: string,
  fallbackMa = ''
): ResolvedPdfRadicalInfo {
  const key = chamberKey.toLowerCase();
  const directCanonical = !n.isPua ? LINGMING_ROOT_MAP.get(n.displayChar) : undefined;
  const rawParentCanonical = n.parentChar ? LINGMING_ROOT_MAP.get(n.parentChar) : undefined;

  let ma: string;
  if (directCanonical?.ma) {
    ma = directCanonical.ma;
  } else if (n.pinyin.includes('無讀音取o')) {
    ma = `${key}o`;
  } else {
    ma = n.ma || rawParentCanonical?.ma || fallbackMa;
  }

  if (!n.isPua) {
    return {
      ma,
      effectiveParentChar: n.parentChar,
      hasValidParent: Boolean(n.parentChar),
      directCanonical,
    };
  }

  const parentMatchesCode = Boolean(rawParentCanonical && rawParentCanonical.ma === ma);
  const isNoSoundRule = n.pinyin.includes('無讀音取o');
  const isMergedOrVariant =
    n.isVariant ||
    n.pinyin === '' ||
    n.pinyin.includes('歸併') ||
    n.pinyin.includes('繁體') ||
    n.pinyin.includes('簡體');

  const hasValidParent =
    parentMatchesCode &&
    isMergedOrVariant &&
    (!isNoSoundRule || (n.isVariant && rawParentCanonical?.ma === `${key}o`));

  return {
    ma,
    effectiveParentChar: hasValidParent ? n.parentChar : '',
    hasValidParent,
    directCanonical: undefined,
  };
}

function resolveNodeScript(
  displayChar: string,
  effectiveParentChar: string,
  chamberKey: string,
  ma: string
): CharScript {
  const ds = getLingmingRadicalScript(displayChar, chamberKey, ma);
  if (ds !== 'common') return ds;
  if (effectiveParentChar) {
    return getLingmingRadicalScript(effectiveParentChar, chamberKey, ma);
  }
  return 'common';
}

export function buildCloudWalkSequence(
  chamberKey: string,
  scriptMode: ScriptMode,
  includeMonument = true,
  overridesInput?: PalaceOverridesMap
): CloudWalkStep[] {
  const key = chamberKey.toLowerCase();
  const pdf = PALACE_PDF_CHAMBERS[key];
  if (!pdf) return [];

  const overrides = overridesInput ?? loadPalaceOverrides();
  const mon: PdfMonumentGlyph = pdf.monument;
  const mOv = overrides[mon.id];
  const anchorCx = mon.cx + (mOv?.dx ?? 0);
  const anchorCy = mon.cy + (mOv?.dy ?? 0);
  const monCanonical = LINGMING_ROOT_MAP.get(mon.displayChar);
  const monMa = monCanonical?.ma || mon.ma || `${key}o`;

  const steps: CloudWalkStep[] = [];
  if (includeMonument) {
    steps.push({
      nodeId: mon.id,
      chamberKey: key,
      orderIndex: 0,
      isMonument: true,
      char: mon.displayChar,
      rawChar: mon.rawChar,
      parentChar: mon.displayChar,
      ma: monMa,
      isXiao: monMa.length === 2,
      tier: 'primary',
      isVariant: false,
      isPua: false,
      path: mon.path,
      cx: anchorCx,
      cy: anchorCy,
      r: mon.r * (mOv?.scale ?? 1),
      pinyin: mon.pinyin,
      note: monCanonical?.note || '主字根骨架',
      inScript: true,
      azimuthLabel: '中央骨架',
    });
  }

  const nodeSteps: CloudWalkStep[] = [];
  for (const n of pdf.nodes as PdfRadicalGlyph[]) {
    const ov = overrides[n.id];
    const effCx = n.cx + (ov?.dx ?? 0);
    const effCy = n.cy + (ov?.dy ?? 0);
    const effR = n.r * (ov?.scale ?? 1);
    const resolved = resolvePdfRadicalInfo(n, key, monMa);
    const ma = resolved.ma;
    const effectiveParentChar = resolved.effectiveParentChar;
    const canonical =
      resolved.directCanonical ||
      (effectiveParentChar ? LINGMING_ROOT_MAP.get(effectiveParentChar) : undefined);
    const radScript = resolveNodeScript(n.displayChar, effectiveParentChar, key, ma);
    const inScript = matchesScript(radScript, scriptMode);

    nodeSteps.push({
      nodeId: n.id,
      chamberKey: key,
      orderIndex: steps.length + nodeSteps.length,
      isMonument: false,
      char: n.displayChar,
      rawChar: n.rawChar,
      parentChar: effectiveParentChar,
      ma,
      isXiao: ma.length === 2,
      tier: n.tier,
      isVariant: n.isVariant,
      isPua: n.isPua,
      path: n.path,
      cx: effCx,
      cy: effCy,
      r: effR,
      pinyin: n.pinyin,
      note:
        n.isVariant && effectiveParentChar && effectiveParentChar !== n.displayChar
          ? `「${effectiveParentChar}」變形根`
          : canonical?.note || (ma.length === 2 ? '小根 2 碼' : '大根 3 碼'),
      inScript,
      azimuthLabel: computeAzimuthLabel(effCx, effCy, anchorCx, anchorCy, false),
    });
  }

  // Keep in-script nodes in their native PDF stroke-order trajectory;
  // only fall back to all nodes if filtering leaves zero satellite nodes
  const inScriptNodes = nodeSteps.filter((s) => s.inScript);
  const chosenNodes = inScriptNodes.length > 0 ? inScriptNodes : nodeSteps;

  const combined = [...steps, ...chosenNodes];
  return combined.map((s, idx) => ({ ...s, orderIndex: idx }));
}

export function shuffleCloudSteps(steps: CloudWalkStep[]): CloudWalkStep[] {
  if (steps.length <= 1) return steps;
  const copy = [...steps];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  // Avoid starting on the exact same nodeId if we had >= 2 nodes
  if (copy[0].nodeId === steps[0].nodeId) {
    const swapIdx = 1 + Math.floor(Math.random() * (copy.length - 1));
    [copy[0], copy[swapIdx]] = [copy[swapIdx], copy[0]];
  }
  return copy;
}

export interface CrossKeyJumpDeck {
  stepsByKey: Record<string, CloudWalkStep[]>;
  deck: CloudWalkStep[];
  carriersByKey: Record<string, Record<string, VariantHanziCarrier | null>>;
}

export function buildCrossKeyJumpDeck(
  scriptMode: ScriptMode,
  includeMonument = false,
  overridesInput?: PalaceOverridesMap,
  previousCarriersByKey?: Record<string, Record<string, VariantHanziCarrier | null>>
): CrossKeyJumpDeck {
  const overrides = overridesInput ?? loadPalaceOverrides();
  const stepsByKey: Record<string, CloudWalkStep[]> = {};
  const carriersByKey: Record<string, Record<string, VariantHanziCarrier | null>> = {};
  const pool: CloudWalkStep[] = [];

  for (const key of Object.keys(PALACE_PDF_CHAMBERS)) {
    const seq = buildCloudWalkSequence(key, scriptMode, includeMonument, overrides);
    if (seq.length === 0) continue;
    stepsByKey[key] = seq;
    carriersByKey[key] = sampleEnhancedCloudCarriers(
      seq,
      key,
      scriptMode,
      previousCarriersByKey?.[key]
    );
    pool.push(...seq);
  }

  // Fisher-Yates shuffle across all 20 consonant chambers
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  // Anti-cluster pass: avoid consecutive items landing on the same palace key so each hit jumps across keys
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

  return { stepsByKey, deck: pool, carriersByKey };
}

// ==================== Offline Hanzi Carrier Index (Roots + Variants) ====================

type CarrierBucket = Map<string, VariantHanziCarrier[]>;
let cachedCarrierIndex: CarrierBucket | null = null;

function pushCarrier(
  bucket: CarrierBucket,
  radicalKey: string,
  item: VariantHanziCarrier,
  seenPerKey: Map<string, Set<string>>
) {
  if (!radicalKey) return;
  let seen = seenPerKey.get(radicalKey);
  if (!seen) {
    seen = new Set<string>();
    seenPerKey.set(radicalKey, seen);
  }
  if (seen.has(item.char)) return;
  seen.add(item.char);

  const arr = bucket.get(radicalKey);
  if (arr) {
    arr.push(item);
  } else {
    bucket.set(radicalKey, [item]);
  }
}

function getCarrierIndex(): CarrierBucket {
  if (cachedCarrierIndex) return cachedCarrierIndex;

  const bucket: CarrierBucket = new Map();
  const seenPerKey = new Map<string, Set<string>>();
  const userOverrides = loadUserHuangtingOverrides();

  // 1. Highest fidelity: XRAY_HANZI_ENTRIES (exact MakeMeAHanzi strokes + verified target strokeIndices)
  for (const entry of XRAY_HANZI_ENTRIES) {
    const script = getLingmingCharScript(entry.char);
    const ht = resolveHuangtingCharInfo(entry.char, userOverrides);
    const fullCode = ht?.code || '';
    for (const t of entry.targets) {
      if (CORRUPTED_HUANGTING_PAIRS.has(`${entry.char}|${t.radical}`)) continue;
      if (!isValidHighlightStrokeCount(t.radical, t.strokeIndices.length)) continue;
      pushCarrier(
        bucket,
        t.radical,
        {
          char: entry.char,
          matchedRadical: t.radical,
          isVariantMatch: false,
          isVerifiedXray: true,
          strokes: entry.strokes,
          highlightIndices: t.strokeIndices,
          script,
          fullCode,
        },
        seenPerKey
      );
    }
  }

  // 2. HUANGTING_CHAR_MAP (strictly filtered for GAP-free, non-overlapping per-slot accuracy)
  for (const ch of Object.keys(HUANGTING_CHAR_MAP)) {
    const info = resolveHuangtingCharInfo(ch, userOverrides);
    if (!info || !info.roots || info.roots.length === 0) continue;
    const script = getLingmingCharScript(ch);

    const hasGap = Boolean(info.strokeRootIndices?.includes(-1));
    const indicesBySlot: number[][] = info.roots.map(() => []);
    if (info.strokes && info.strokeRootIndices) {
      info.strokeRootIndices.forEach((slotIdx, strokeIdx) => {
        if (slotIdx >= 0 && slotIdx < indicesBySlot.length) {
          indicesBySlot[slotIdx].push(strokeIdx);
        }
      });
    }
    const slotBoxes = info.strokes
      ? indicesBySlot.map((idxs) => computeStrokeGroupBox(info.strokes!, idxs))
      : indicesBySlot.map(() => null);

    info.roots.forEach((rawRad, slotIdx) => {
      // Skip corrupted ⺗ slots in HUANGTING_CHAR_MAP (misused for 勿/易 slant strokes, not 心)
      if (rawRad === '⺗') return;
      const mappedPua = HUANGTING_PUA_TO_RADICAL[rawRad];
      if (mappedPua === '冫' && PUA_ICE_EXCLUDE_CHARS.has(ch)) return;
      const rad = mappedPua ?? rawRad;
      if (CORRUPTED_HUANGTING_PAIRS.has(`${ch}|${rawRad}`)) return;
      if (CORRUPTED_HUANGTING_PAIRS.has(`${ch}|${rad}`)) return;

      const highlightIndices = indicesBySlot[slotIdx] ?? [];
      if (info.strokes && info.strokes.length > 0) {
        if (!isValidHighlightStrokeCount(rad, highlightIndices.length)) return;
        // Gate 1: On 4-code abbreviated chars with omitted (-1) strokes, only trust the leading slot 0
        if (hasGap && slotIdx > 0) return;
        // Gate 2: Reject non-enclosing slots whose strokes heavily overlap another non-enclosing slot
        // (catches interleaved stroke-order slicing bugs like 谨/革, 幽/幺, 歃/臼, 東/木+日)
        const myBox = slotBoxes[slotIdx];
        if (myBox && !ENCLOSING_RADICALS.has(rawRad) && !ENCLOSING_RADICALS.has(rad)) {
          for (let j = 0; j < slotBoxes.length; j++) {
            if (j === slotIdx || !slotBoxes[j]) continue;
            const otherRaw = info.roots[j];
            const otherRad = HUANGTING_PUA_TO_RADICAL[otherRaw] ?? otherRaw;
            if (ENCLOSING_RADICALS.has(otherRaw) || ENCLOSING_RADICALS.has(otherRad)) continue;
            if (computeBoxOverlapRatio(myBox, slotBoxes[j]!) >= 0.42) return;
          }
        }
      }
      const carrierItem: VariantHanziCarrier = {
        char: ch,
        matchedRadical: rad,
        isVariantMatch: false,
        isVerifiedXray: false,
        strokes: info.strokes,
        highlightIndices,
        script,
        fullCode: info.code,
      };
      pushCarrier(bucket, rad, carrierItem, seenPerKey);
      // Also index exact Lingming PUA codepoint so PUA nodes in 萬象變根 directly match their exact variant Hanzi
      if (mappedPua && rawRad !== mappedPua) {
        pushCarrier(
          bucket,
          rawRad,
          { ...carrierItem, matchedRadical: rawRad },
          seenPerKey
        );
      }
    });
  }

  // 3. LINGMING_CHAR_SPLITS & ALL_DRILL_CHARS (enrich coverage; attach only verified Xray highlights)
  for (const [ch, parts] of LINGMING_CHAR_SPLITS) {
    const xray = XRAY_HANZI_BY_CHAR.get(ch);
    const ht = resolveHuangtingCharInfo(ch, userOverrides);
    const script = getLingmingCharScript(ch);
    for (const rad of parts) {
      if (CORRUPTED_HUANGTING_PAIRS.has(`${ch}|${rad}`)) continue;
      const xrayTarget = xray?.targets.find((t) => t.radical === rad);
      const validHighlights =
        xrayTarget && isValidHighlightStrokeCount(rad, xrayTarget.strokeIndices.length)
          ? xrayTarget.strokeIndices
          : [];
      const strokes = validHighlights.length > 0 ? xray?.strokes : undefined;
      pushCarrier(
        bucket,
        rad,
        {
          char: ch,
          matchedRadical: rad,
          isVariantMatch: false,
          isVerifiedXray: validHighlights.length > 0,
          strokes,
          highlightIndices: validHighlights,
          script,
          fullCode: ht?.code || '',
        },
        seenPerKey
      );
    }
  }

  for (const d of ALL_DRILL_CHARS) {
    const xray = XRAY_HANZI_BY_CHAR.get(d.char);
    const ht = resolveHuangtingCharInfo(d.char, userOverrides);
    const detectedScript = getLingmingCharScript(d.char);
    const script = detectedScript !== 'common' ? detectedScript : (d.script ?? 'common');
    for (const rad of d.parts) {
      if (CORRUPTED_HUANGTING_PAIRS.has(`${d.char}|${rad}`)) continue;
      const xrayTarget = xray?.targets.find((t) => t.radical === rad);
      const validHighlights =
        xrayTarget && isValidHighlightStrokeCount(rad, xrayTarget.strokeIndices.length)
          ? xrayTarget.strokeIndices
          : [];
      const strokes = validHighlights.length > 0 ? xray?.strokes : undefined;
      pushCarrier(
        bucket,
        rad,
        {
          char: d.char,
          matchedRadical: rad,
          isVariantMatch: false,
          isVerifiedXray: validHighlights.length > 0,
          strokes,
          highlightIndices: validHighlights,
          script,
          fullCode: d.code || ht?.code || '',
        },
        seenPerKey
      );
    }
  }

  cachedCarrierIndex = bucket;
  return bucket;
}

export function getCarriersForCloudStep(
  step: CloudWalkStep,
  chamberKey: string,
  scriptMode: ScriptMode
): VariantHanziCarrier[] {
  const bucket = getCarrierIndex();
  const collected: VariantHanziCarrier[] = [];
  const seenChars = new Set<string>();

  const appendFromKey = (lookupKey: string, isVariantBridge: boolean) => {
    const list = bucket.get(lookupKey);
    if (!list) return;
    for (const item of list) {
      if (seenChars.has(item.char)) continue;
      // Avoid picking the exact isolated standalone radical itself unless no compound exists
      seenChars.add(item.char);
      collected.push({
        ...item,
        isVariantMatch: item.isVariantMatch || isVariantBridge || step.isVariant,
      });
    }
  };

  // Priority 1: Direct match on node's displayed form (including exact Lingming PUA variant glyphs
  // indexed directly from HUANGTING_CHAR_MAP, like →篇/遍/倫, →看/拜, →是/從, →清/精/素)
  appendFromKey(step.char, step.isVariant);
  if (!step.isPua) {
    const directAliases = VARIANT_RADICAL_ALIASES[step.char];
    if (directAliases) {
      for (const a of directAliases) appendFromKey(a, true);
    }
  }

  // Priority 2: Bridge via canonical parentChar (captures PUA & merged variants like 龴→又, ⻍→辶, →冊)
  if (step.parentChar) {
    appendFromKey(step.parentChar, step.isVariant || step.parentChar !== step.char);
    const parentAliases = VARIANT_RADICAL_ALIASES[step.parentChar];
    if (parentAliases) {
      for (const a of parentAliases) appendFromKey(a, true);
    }
  }

  // Strictly enforce scriptMode: never leak Traditional-only Hanzi into 'simp' mode or Simplified-only Hanzi into 'trad' mode
  const scriptFiltered = collected.filter((c) => matchesScript(c.script, scriptMode));
  const pool = scriptMode === 'both' ? collected : scriptFiltered;

  const isPartialVectorCompound = (c: VariantHanziCarrier): boolean =>
    Boolean(
      c.strokes &&
        c.strokes.length > 0 &&
        c.highlightIndices.length > 0 &&
        c.highlightIndices.length < c.strokes.length &&
        c.char !== step.char &&
        c.char !== step.parentChar
    );

  // Prefer genuine partial-stroke-highlighted compound Hanzi (direct PUA match & verified X-Ray first)
  return [...pool].sort((a, b) => {
    const aPartial = isPartialVectorCompound(a) ? 1 : 0;
    const bPartial = isPartialVectorCompound(b) ? 1 : 0;
    if (aPartial !== bPartial) return bPartial - aPartial;

    // For PUA nodes, strongly prefer exact PUA-matched variant carriers over generic parent fallback
    if (step.isPua) {
      const aDirectPua = a.matchedRadical === step.char ? 1 : 0;
      const bDirectPua = b.matchedRadical === step.char ? 1 : 0;
      if (aDirectPua !== bDirectPua) return bDirectPua - aDirectPua;
    }

    const aVerified = a.isVerifiedXray && a.strokes && a.highlightIndices.length > 0 ? 1 : 0;
    const bVerified = b.isVerifiedXray && b.strokes && b.highlightIndices.length > 0 ? 1 : 0;
    if (aVerified !== bVerified) return bVerified - aVerified;

    const aXray = a.strokes && a.highlightIndices.length > 0 ? 1 : 0;
    const bXray = b.strokes && b.highlightIndices.length > 0 ? 1 : 0;
    if (aXray !== bXray) return bXray - aXray;

    const aCompound = a.char !== step.char && a.char !== step.parentChar ? 1 : 0;
    const bCompound = b.char !== step.char && b.char !== step.parentChar ? 1 : 0;
    if (aCompound !== bCompound) return bCompound - aCompound;

    const aHasStrokes = a.strokes && a.strokes.length > 0 ? 1 : 0;
    const bHasStrokes = b.strokes && b.strokes.length > 0 ? 1 : 0;
    return bHasStrokes - aHasStrokes;
  });
}

function pickRandomFromTopPool(
  candidates: VariantHanziCarrier[],
  avoidChars: Set<string>,
  requirePartialVector = false,
  preferredDirectRadical?: string
): VariantHanziCarrier | null {
  if (candidates.length === 0) return null;
  const partialVector = candidates.filter(
    (c) =>
      c.strokes &&
      c.strokes.length > 0 &&
      c.highlightIndices.length > 0 &&
      c.highlightIndices.length < c.strokes.length
  );

  let topPool: VariantHanziCarrier[];
  if (requirePartialVector) {
    if (partialVector.length === 0) return null;
    if (preferredDirectRadical) {
      const directPartial = partialVector.filter((c) => c.matchedRadical === preferredDirectRadical);
      if (directPartial.length > 0) {
        topPool = directPartial;
      } else {
        const verifiedPartial = partialVector.filter((c) => c.isVerifiedXray);
        topPool = verifiedPartial.length >= 3 ? verifiedPartial : partialVector;
      }
    } else {
      const verifiedPartial = partialVector.filter((c) => c.isVerifiedXray);
      topPool = verifiedPartial.length >= 3 ? verifiedPartial : partialVector;
    }
  } else {
    // Prefer Tier 1 verified X-Ray compound carriers exclusively when >= 3 exist; otherwise combine with vetted Tier 2 X-Ray
    const verifiedXray = candidates.filter(
      (c) => c.isVerifiedXray && c.strokes && c.highlightIndices.length > 0
    );
    const withXray =
      verifiedXray.length >= 3
        ? verifiedXray
        : candidates.filter((c) => c.strokes && c.highlightIndices.length > 0);
    topPool = withXray.length > 0 ? withXray : candidates;
  }

  const freshPool = topPool.filter((c) => !avoidChars.has(c.char));
  const finalPool = freshPool.length > 0 ? freshPool : topPool;
  const idx = Math.floor(Math.random() * finalPool.length);
  return finalPool[idx];
}

export function sampleEnhancedCloudCarriers(
  steps: CloudWalkStep[],
  chamberKey: string,
  scriptMode: ScriptMode,
  avoidPrevious?: Record<string, VariantHanziCarrier | null>
): Record<string, VariantHanziCarrier | null> {
  const result: Record<string, VariantHanziCarrier | null> = {};
  const usedInCloud = new Set<string>();

  for (const step of steps) {
    if (step.isMonument) {
      result[step.nodeId] = null;
      continue;
    }
    const candidates = getCarriersForCloudStep(step, chamberKey, scriptMode).filter(
      (c) => c.char !== step.char && c.char !== step.parentChar
    );
    const prevChar = avoidPrevious?.[step.nodeId]?.char;
    const avoid = new Set<string>(usedInCloud);
    if (prevChar && candidates.length > 1) {
      avoid.add(prevChar);
    }
    const picked = pickRandomFromTopPool(
      candidates,
      avoid,
      true,
      step.isPua ? step.char : undefined
    );
    result[step.nodeId] = picked;
    if (picked) {
      usedInCloud.add(picked.char);
    }
  }
  return result;
}

/**
 * Lightweight carrier lookup by raw radical glyph (used by TopologyMuscleTrainer's
 * 实字捕形 mode to embed any 20-key morph radical inside a real X-Ray compound Hanzi).
 */
export function getCarriersForRadical(
  radical: string,
  chamberKey: string,
  ma: string,
  scriptMode: ScriptMode = 'simp'
): VariantHanziCarrier[] {
  const bucket = getCarrierIndex();
  const collected: VariantHanziCarrier[] = [];
  const seenChars = new Set<string>();

  const appendFromKey = (lookupKey: string, isVariantBridge: boolean) => {
    const list = bucket.get(lookupKey);
    if (!list) return;
    for (const item of list) {
      if (seenChars.has(item.char)) continue;
      seenChars.add(item.char);
      collected.push({
        ...item,
        isVariantMatch: item.isVariantMatch || isVariantBridge,
      });
    }
  };

  appendFromKey(radical, false);
  const directAliases = VARIANT_RADICAL_ALIASES[radical];
  if (directAliases) {
    for (const a of directAliases) appendFromKey(a, true);
  }

  const scriptFiltered = collected.filter((c) => matchesScript(c.script, scriptMode));
  const pool = scriptMode === 'both' ? collected : scriptFiltered.length > 0 ? scriptFiltered : collected;

  // Prefer Tier 1 verified X-Ray compound Hanzi first, then clean Tier 2 X-Ray compound Hanzi
  return [...pool].sort((a, b) => {
    const aVerified = a.isVerifiedXray && a.strokes && a.highlightIndices.length > 0 ? 1 : 0;
    const bVerified = b.isVerifiedXray && b.strokes && b.highlightIndices.length > 0 ? 1 : 0;
    if (aVerified !== bVerified) return bVerified - aVerified;

    const aXray = a.strokes && a.highlightIndices.length > 0 ? 1 : 0;
    const bXray = b.strokes && b.highlightIndices.length > 0 ? 1 : 0;
    if (aXray !== bXray) return bXray - aXray;

    const aCompound = a.char !== radical ? 1 : 0;
    const bCompound = b.char !== radical ? 1 : 0;
    if (aCompound !== bCompound) return bCompound - aCompound;

    const aHasStrokes = a.strokes && a.strokes.length > 0 ? 1 : 0;
    const bHasStrokes = b.strokes && b.strokes.length > 0 ? 1 : 0;
    return bHasStrokes - aHasStrokes;
  });
}

export function pickRandomCarrierForRadical(
  radical: string,
  chamberKey: string,
  ma: string,
  avoidChar?: string,
  scriptMode: ScriptMode = 'simp'
): VariantHanziCarrier | null {
  const candidates = getCarriersForRadical(radical, chamberKey, ma, scriptMode);
  const avoid = new Set<string>();
  if (avoidChar && candidates.length > 1) {
    avoid.add(avoidChar);
  }
  return pickRandomFromTopPool(candidates, avoid);
}

