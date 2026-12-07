import { HUANGTING_CHAR_MAP, HuangtingCharInfo } from './huangtingjing';

export interface HuangtingCharOverride {
  code?: string;
  shortCode?: string;
  roots?: string[];
  rootCodes?: string[];
  /** Per-stroke root index (0..N-1), or -1 for omitted/neutral middle strokes */
  strokeRootIndices?: number[];
  note?: string;
  updatedAt?: number;
}

export type HuangtingOverrideMap = Record<string, HuangtingCharOverride>;

const USER_OVERRIDES_STORAGE_KEY = 'lingming_huangting_overrides_v1';

/**
 * Version-controlled permanent fixes merged on top of the auto-generated HUANGTING_CHAR_MAP.
 * Users can copy a ready-to-paste patch from the in-app 「拆字校訂」 modal and commit here.
 */
export const BUILTIN_HUANGTING_OVERRIDES: HuangtingOverrideMap = {
  霞: {
    // 雨(0..7) + (8..10, 叚左上三筆) + 二(11..12, 叚左下二橫) + 略コ(13..14, 中間省略部) + 又(15..16)
    strokeRootIndices: [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 2, 2, -1, -1, 3, 3],
    note: '雨(0-7) + (8-10) + 二(11-12) + 略コ(13-14) + 又(15-16)',
  },

  // === 空槽字根修正（補齊原本 0 筆的字根槽位） ===
  衝: {
    // 彳(0-2) + 千(3,4,9) + 里(5-8,10-11) + 亍(12-14)
    strokeRootIndices: [0, 0, 0, 1, 1, 2, 2, 2, 2, 1, 2, 2, 3, 3, 3],
  },
  泯: {
    // 氵(0-2) + (3-5) + (6-7)
    strokeRootIndices: [0, 0, 0, 1, 1, 1, 2, 2],
  },
  執: {
    // 土(0-2) + (3-7) + 九(8-9) + 丶(10)
    strokeRootIndices: [0, 0, 0, 1, 1, 1, 1, 1, 2, 2, 3],
  },
  舆: {
    // 臼(0-3,8-10) + 车(4-7) + 一(11) + 八(12-13)
    strokeRootIndices: [0, 0, 0, 0, 1, 1, 1, 1, 0, 0, 0, 2, 3, 3],
  },
  眄: {
    // 目(0-4) + 丅(5-6) + 乚(7) + (8)
    strokeRootIndices: [0, 0, 0, 0, 0, 1, 1, 2, 3],
  },
  眠: {
    // 目(0-4) + (5-7) + (8-9)
    strokeRootIndices: [0, 0, 0, 0, 0, 1, 1, 1, 2, 2],
  },
  澤: {
    // 氵(0-2) + 罒(3-7) + 土(8-10) + (11-15)
    strokeRootIndices: [0, 0, 0, 1, 1, 1, 1, 1, 2, 2, 2, 3, 3, 3, 3, 3],
  },
  薰: {
    // 艹(0-2) + 千(3,4,10) + 黑(5-9,11-16)
    strokeRootIndices: [0, 0, 0, 1, 1, 2, 2, 2, 2, 2, 1, 2, 2, 2, 2, 2, 2],
  },
  扬: {
    // 扌(0-2) + (3) + ⺗(4-5)
    strokeRootIndices: [0, 0, 0, 1, 2, 2],
  },
  属: {
    // 尸(0-2) + 丿(3) + 口(4-6) + (7-11)
    strokeRootIndices: [0, 0, 0, 1, 2, 2, 2, 3, 3, 3, 3, 3],
  },
  偿: {
    // 亻(0-1) + (2-6) + 二(7-8) + 厶(9-10)
    strokeRootIndices: [0, 0, 1, 1, 1, 1, 1, 2, 2, 3, 3],
  },
  绕: {
    // 纟(0-2) + (3-4) + 丿(5) + 兀(6-8)
    strokeRootIndices: [0, 0, 0, 1, 1, 2, 3, 3, 3],
  },
  烧: {
    // 火(0-3) + (4-5) + 丿(6) + 兀(7-9)
    strokeRootIndices: [0, 0, 0, 0, 1, 1, 2, 3, 3, 3],
  },
  荡: {
    // 艹(0-2) + 氵(3-5) + (6) + ⺗(7-8)
    strokeRootIndices: [0, 0, 0, 1, 1, 1, 2, 3, 3],
  },
  畅: {
    // 申(0-4) + (5) + ⺗(6-7)
    strokeRootIndices: [0, 0, 0, 0, 0, 1, 2, 2],
  },

  // === 包圍與外框結構修正（匚 / 囗 / 戊 / 戈 / 丁 / 凵） ===
  翳: {
    // 匚(0,6) + 矢(1-5) + 殳(7-10) + 略习(11-13) + 习(14-16)
    strokeRootIndices: [0, 1, 1, 1, 1, 1, 0, 2, 2, 2, 2, -1, -1, -1, 3, 3, 3],
  },
  樞: {
    // 木(0-3) + 匚(4,14) + 口(5-7) + 略口(8-10) + 口(11-13)
    strokeRootIndices: [0, 0, 0, 0, 1, 2, 2, 2, -1, -1, -1, 3, 3, 3, 1],
  },
  驅: {
    // 馬(0-9) + 匚(10,20) + 口(11-13) + 略口(14-16) + 口(17-19)
    strokeRootIndices: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 2, 2, 2, -1, -1, -1, 3, 3, 3, 1],
  },
  枢: {
    // 木(0-3) + 匚(4,7) + 乂(5-6)
    strokeRootIndices: [0, 0, 0, 0, 1, 2, 2, 1],
  },
  驱: {
    // 马(0-2) + 匚(3,6) + 乂(4-5)
    strokeRootIndices: [0, 0, 0, 1, 2, 2, 1],
  },
  匱: {
    // 匚(0,13) + 口(1-3) + 丄(4-5) + 貝(6-12)
    strokeRootIndices: [0, 1, 1, 1, 2, 2, 3, 3, 3, 3, 3, 3, 3, 0],
  },
  匮: {
    // 匚(0,10) + 口(1-3) + 丄(4-5) + 贝(6-9)
    strokeRootIndices: [0, 1, 1, 1, 2, 2, 3, 3, 3, 3, 0],
  },
  咽: {
    // 口(0-2) + 囗(3,4,8) + 大(5-7)
    strokeRootIndices: [0, 0, 0, 1, 1, 2, 2, 2, 1],
  },
  烟: {
    // 火(0-3) + 囗(4,5,9) + 大(6-8)
    strokeRootIndices: [0, 0, 0, 0, 1, 1, 2, 2, 2, 1],
  },
  徊: {
    // 彳(0-2) + 囗(3,4,8) + 口(5-7)
    strokeRootIndices: [0, 0, 0, 1, 1, 2, 2, 2, 1],
  },
  迴: {
    // 囗(0,1,5) + 口(2-4) + 辶(6-8)
    strokeRootIndices: [0, 0, 1, 1, 1, 0, 2, 2, 2],
  },
  圖: {
    // 囗(0,1,13) + 口(2-4) + 十(5-6) + 略外回(7,8,12) + 内口(9-11)
    strokeRootIndices: [0, 0, 1, 1, 1, 2, 2, -1, -1, 3, 3, 3, -1, 0],
  },
  煉: {
    // 火(0-3) + 木(4,10,11,12) + 囗(5,6,9) + 丷(7,8)
    strokeRootIndices: [0, 0, 0, 0, 1, 2, 2, 3, 3, 2, 1, 1, 1],
  },
  滅: {
    // 氵(0-2) + 戊(3,4,10,11,12) + 一(5) + 火(6-9)
    strokeRootIndices: [0, 0, 0, 1, 1, 2, 3, 3, 3, 3, 1, 1, 1],
  },
  城: {
    // 土(0-2) + 戊(3,4,6,7,8) + (5)
    strokeRootIndices: [0, 0, 0, 1, 1, 2, 1, 1, 1],
  },
  盛: {
    // 戊(0,1,3,4,5) + (2) + 皿(6-10)
    strokeRootIndices: [0, 0, 1, 0, 0, 0, 2, 2, 2, 2, 2],
  },
  誠: {
    // 言(0-6) + 戊(7,8,10,11,12) + (9)
    strokeRootIndices: [0, 0, 0, 0, 0, 0, 0, 1, 1, 2, 1, 1, 1],
  },
  诚: {
    // 讠(0-1) + 戊(2,3,5,6,7) + (4)
    strokeRootIndices: [0, 0, 1, 1, 2, 1, 1, 1],
  },
  穢: {
    // 禾(0-4) + 止(5-8) + 戊(9,10,15,16,17) + 略橫(11) + 少(12-14)
    strokeRootIndices: [0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, -1, 3, 3, 3, 2, 2, 2],
  },
  域: {
    // 土(0-2) + 戈(3,8,9,10) + 口(4-6) + 一(7)
    strokeRootIndices: [0, 0, 0, 1, 2, 2, 2, 3, 1, 1, 1],
  },
  藏: {
    // 艹(0-2) + 戈(3,14,15,16) + 爿(4-7) + 臣(8-13)
    strokeRootIndices: [0, 0, 0, 1, 2, 2, 2, 2, 3, 3, 3, 3, 3, 3, 1, 1, 1],
  },
  臟: {
    // 月(0-3) + 艹(4-7) + 戈(8,19,20,21) + 略爿(9-12) + 臣(13-18)
    strokeRootIndices: [0, 0, 0, 0, 1, 1, 1, 1, 2, -1, -1, -1, -1, 3, 3, 3, 3, 3, 3, 2, 2, 2],
  },
  柯: {
    // 木(0-3) + 丁(4,8) + 口(5-7)
    strokeRootIndices: [0, 0, 0, 0, 1, 2, 2, 2, 1],
  },
  疴: {
    // 疒(0-4) + 丁(5,9) + 口(6-8)
    strokeRootIndices: [0, 0, 0, 0, 0, 1, 2, 2, 2, 1],
  },
  凶: {
    // 乂(0-1) + 凵(2-3)
    strokeRootIndices: [0, 0, 1, 1],
  },

  // === 穿插筆順、筆數錯位與四筆艹／略筆修正 ===
  謹: {
    // 言(0-6) + 革(7-14,16) + 二(15,17)
    strokeRootIndices: [0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 2, 1, 2],
  },
  谨: {
    // 讠(0-1) + 革(2-9,11) + 二(10,12)
    strokeRootIndices: [0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 2, 1, 2],
  },
  動: {
    // 千(0,1,6) + 里(2-5,7,8) + 力(9-10)
    strokeRootIndices: [0, 0, 1, 1, 1, 1, 0, 1, 1, 2, 2],
  },
  鬱: {
    // 木(0-3) + 缶(4-9) + 木(10-13) + 略冖鬯(14-25) + 彡(26-28)
    strokeRootIndices: [0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 2, 2, 2, 2, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, 3, 3, 3],
  },
  羸: {
    // (0-5) + 略月(6-9) + 羊(10-15) + 略凡(16-18)
    strokeRootIndices: [0, 0, 0, 0, 0, 0, -1, -1, -1, -1, 1, 1, 1, 1, 1, 1, -1, -1, -1],
  },
  會: {
    // 人(0-1) + 一(2) + (3-8) + 日(9-12)
    strokeRootIndices: [0, 0, 1, 2, 2, 2, 2, 2, 2, 3, 3, 3, 3],
  },
  數: {
    // 口(0,1,3) + 十(2,7) + 口(4-6) + 略女(8-10) + 攵(11-14)
    strokeRootIndices: [0, 0, 1, 0, 2, 2, 2, 1, -1, -1, -1, 3, 3, 3, 3],
  },
  寒: {
    // 宀(0-2) + (3-7) + 八(8-9) + ⺀(10-11)
    strokeRootIndices: [0, 0, 0, 1, 1, 1, 1, 1, 2, 2, 3, 3],
  },
  塞: {
    // 宀(0-2) + (3-7) + 八(8-9) + 土(10-12)
    strokeRootIndices: [0, 0, 0, 1, 1, 1, 1, 1, 2, 2, 3, 3, 3],
  },
  我: {
    // 丿(0) + (1-3) + 戈(4-6)
    strokeRootIndices: [0, 1, 1, 1, 2, 2, 2],
  },
  義: {
    // (0-5) + 丿(6) + (7-9) + 戈(10-12)
    strokeRootIndices: [0, 0, 0, 0, 0, 0, 1, 2, 2, 2, 3, 3, 3],
  },
  儀: {
    // 亻(0-1) + (2-7) + 丿(8) + 略扌(9-11) + 戈(12-14)
    strokeRootIndices: [0, 0, 1, 1, 1, 1, 1, 1, 2, -1, -1, -1, 3, 3, 3],
  },
  临: {
    // 〢(0-1) + (2-4) + (5-8)
    strokeRootIndices: [0, 0, 1, 1, 1, 2, 2, 2, 2],
  },
  銜: {
    // 彳(0-2) + 金(3,6,8-13) + 亍(4,5,7)
    strokeRootIndices: [0, 0, 0, 1, 2, 2, 1, 2, 1, 1, 1, 1, 1, 1],
  },
  棟: {
    // 木(0-3) + 東[木(4,9-11) + 日(5-8)]
    strokeRootIndices: [0, 0, 0, 0, 1, 2, 2, 2, 2, 1, 1, 1],
  },
  漱: {
    // 氵(0-2) + 束[木(3,7-9) + 口(4-6)] + 欠(10-13)
    strokeRootIndices: [0, 0, 0, 1, 2, 2, 2, 1, 1, 1, 3, 3, 3, 3],
  },
  賴: {
    // 束[木(0,4-6) + 口(1-3)] + ⺈(7-8) + 貝(9-15)
    strokeRootIndices: [0, 1, 1, 1, 0, 0, 0, 2, 2, 3, 3, 3, 3, 3, 3, 3],
  },
  赖: {
    // 束[木(0,4-6) + 口(1-3)] + ⺈(7-8) + 贝(9-12)
    strokeRootIndices: [0, 1, 1, 1, 0, 0, 0, 2, 2, 3, 3, 3, 3],
  },
  侠: {
    // 亻(0-1) + 夫(2,5-7) + 丷(3-4)
    strokeRootIndices: [0, 0, 1, 2, 2, 1, 1, 1],
  },
  幽: {
    // 山(0,7,8) + 幺(1-3) + 幺(4-6)
    strokeRootIndices: [0, 1, 1, 1, 2, 2, 2, 0, 0],
  },
  桃: {
    // 木(0-3) + 儿(4,7) + (5,6) + (8,9)
    strokeRootIndices: [0, 0, 0, 0, 1, 2, 2, 1, 3, 3],
  },
  窕: {
    // 穴(0-4) + 儿(5,8) + (6,7) + (9,10)
    strokeRootIndices: [0, 0, 0, 0, 0, 1, 2, 2, 1, 3, 3],
  },
  體: {
    // 骨(0-9) + 曲(10-15) + 一(16) + 略口(17-19) + 䒑(20-22)
    strokeRootIndices: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 2, -1, -1, -1, 3, 3, 3],
  },
  蘭: {
    // 艹(0-3) + 門(4-11) + 木(12,18-20) + 略囗(13,14,17) + 丷(15,16)
    strokeRootIndices: [0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 2, -1, -1, 3, 3, -1, 2, 2, 2],
  },
  蕩: {
    // 艹(0-3) + 氵(4-6) + 日(7-10) + 略一(11) + ⺗勿(12-15)
    strokeRootIndices: [0, 0, 0, 0, 1, 1, 1, 2, 2, 2, 2, -1, 3, 3, 3, 3],
  },
  蓮: {
    // 艹(0-3) + 車(4-10) + 辶(11-13)
    strokeRootIndices: [0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 2, 2, 2],
  },
  蒼: {
    // 艹(0-3) + 人(4-5) + 丶(6) + 略彐丿(7-10) + 口(11-13)
    strokeRootIndices: [0, 0, 0, 0, 1, 1, 2, -1, -1, -1, -1, 3, 3, 3],
  },
  蔭: {
    // 艹(0-3) + 阝(4-5) + 人(6-7) + 略云丶(8-11) + 厶(12-13)
    strokeRootIndices: [0, 0, 0, 0, 1, 1, 2, 2, -1, -1, -1, -1, 3, 3],
  },
  華: {
    // 艹(0-3) + (4-8) + 十(9-10)
    strokeRootIndices: [0, 0, 0, 0, 1, 1, 1, 1, 1, 2, 2],
  },
  藹: {
    // 艹(0-3) + 言(4-10) + 日(11-14) + 略勹匕(15-18) + 乚(19)
    strokeRootIndices: [0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 2, 2, 2, 2, -1, -1, -1, -1, 3],
  },
  逸: {
    // ⺈(0-1) + 口(2-4) + (5-6) + 略丶(7) + 辶(8-10)
    strokeRootIndices: [0, 0, 1, 1, 1, 2, 2, -1, 3, 3, 3],
  },
  豐: {
    // 山(0,9,10) + 丰(1-4) + 丰(5-8) + 略一口(11-14) + 䒑(15-17)
    strokeRootIndices: [0, 1, 1, 1, 1, 2, 2, 2, 2, 0, 0, -1, -1, -1, -1, 3, 3, 3],
  },
  廣: {
    // 广(0-2) + (3-6) + 略一(7) + 由(8-12) + 八(13-14)
    strokeRootIndices: [0, 0, 0, 1, 1, 1, 1, -1, 2, 2, 2, 2, 2, 3, 3],
  },
  滯: {
    // 氵(0-2) + 卌(3-6,8) + 一(7) + 略冖(9-10) + 巾(11-13)
    strokeRootIndices: [0, 0, 0, 1, 1, 1, 1, 2, 1, -1, -1, 3, 3, 3],
  },
  饌: {
    // 食(0-7) + 巳(8-10) + 巳(11-13) + 略共(14-17) + 八(18-19)
    strokeRootIndices: [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 2, 2, 2, -1, -1, -1, -1, 3, 3],
  },
  靈: {
    // 雨(0-7) + 口(8-10) + 口(11-13) + 略口一丨人一(14-20,23) + 人(21-22)
    strokeRootIndices: [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 2, 2, 2, -1, -1, -1, -1, -1, -1, -1, 3, 3, -1],
  },
};

export function loadUserHuangtingOverrides(): HuangtingOverrideMap {
  try {
    const raw = localStorage.getItem(USER_OVERRIDES_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return sanitizeOverrideMap(parsed as Record<string, unknown>);
  } catch {
    return {};
  }
}

export function saveUserHuangtingOverrides(map: HuangtingOverrideMap): void {
  try {
    localStorage.setItem(USER_OVERRIDES_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
}

export function sanitizeOverrideMap(raw: Record<string, unknown>): HuangtingOverrideMap {
  const clean: HuangtingOverrideMap = {};
  for (const [char, val] of Object.entries(raw)) {
    if (!char || !val || typeof val !== 'object' || Array.isArray(val)) continue;
    const obj = val as Record<string, unknown>;
    const entry: HuangtingCharOverride = {};
    if (typeof obj.code === 'string' && /^[a-zA-Z]{1,6}$/.test(obj.code.trim())) {
      entry.code = obj.code.trim().toLowerCase();
    }
    if (typeof obj.shortCode === 'string') {
      const sc = obj.shortCode.trim().toLowerCase();
      if (sc === '' || /^[a-z]{1,4}$/.test(sc)) {
        entry.shortCode = sc;
      }
    }
    if (Array.isArray(obj.roots) && obj.roots.every((r) => typeof r === 'string')) {
      const roots = obj.roots.map((r) => r.trim()).filter(Boolean);
      if (roots.length > 0) entry.roots = roots;
    }
    if (Array.isArray(obj.rootCodes) && obj.rootCodes.every((r) => typeof r === 'string')) {
      entry.rootCodes = obj.rootCodes.map((r) => r.trim().toLowerCase());
    }
    if (
      Array.isArray(obj.strokeRootIndices) &&
      obj.strokeRootIndices.every((n) => typeof n === 'number' && Number.isInteger(n) && n >= -1 && n <= 12)
    ) {
      entry.strokeRootIndices = obj.strokeRootIndices;
    }
    if (typeof obj.note === 'string' && obj.note.trim()) {
      entry.note = obj.note.trim();
    }
    if (typeof obj.updatedAt === 'number') {
      entry.updatedAt = obj.updatedAt;
    }
    if (Object.keys(entry).length > 0) {
      clean[char] = entry;
    }
  }
  return clean;
}

export function applyOverrideToCharInfo(
  base: HuangtingCharInfo,
  override?: HuangtingCharOverride
): HuangtingCharInfo {
  if (!override) return base;
  const next: HuangtingCharInfo = { ...base };
  if (override.code) next.code = override.code;
  if (override.shortCode !== undefined) {
    if (override.shortCode) next.shortCode = override.shortCode;
    else delete next.shortCode;
  }
  if (override.roots && override.roots.length > 0) next.roots = override.roots;
  if (override.rootCodes && override.rootCodes.length > 0) next.rootCodes = override.rootCodes;
  if (
    override.strokeRootIndices &&
    base.strokes &&
    override.strokeRootIndices.length === base.strokes.length
  ) {
    next.strokeRootIndices = override.strokeRootIndices;
  }
  return next;
}

/**
 * Resolve the effective HuangtingCharInfo for a character:
 * Static base -> Built-in repo overrides -> User localStorage overrides.
 */
export function resolveHuangtingCharInfo(
  char: string,
  userOverrides: HuangtingOverrideMap
): HuangtingCharInfo | undefined {
  const base = HUANGTING_CHAR_MAP[char];
  if (!base) return undefined;
  const withBuiltin = applyOverrideToCharInfo(base, BUILTIN_HUANGTING_OVERRIDES[char]);
  return applyOverrideToCharInfo(withBuiltin, userOverrides[char]);
}

/**
 * Generate a clean, commit-ready TypeScript snippet for src/data/huangtingOverrides.ts
 * combining all user overrides so corrections can be permanently versioned in git.
 */
export function generateOverridesTsPatch(userOverrides: HuangtingOverrideMap): string {
  const keys = Object.keys(userOverrides);
  if (keys.length === 0) return '// 尚無自訂拆字校訂紀錄';
  const lines = keys.map((ch) => {
    const o = userOverrides[ch];
    const compact: Record<string, unknown> = {};
    if (o.code) compact.code = o.code;
    if (o.shortCode !== undefined) compact.shortCode = o.shortCode;
    if (o.roots) compact.roots = o.roots;
    if (o.rootCodes) compact.rootCodes = o.rootCodes;
    if (o.strokeRootIndices) compact.strokeRootIndices = o.strokeRootIndices;
    if (o.note) compact.note = o.note;
    return `  ${JSON.stringify(ch)}: ${JSON.stringify(compact)},`;
  });
  return `// 可貼入 src/data/huangtingOverrides.ts 的 BUILTIN_HUANGTING_OVERRIDES\n{\n${lines.join('\n')}\n}`;
}
