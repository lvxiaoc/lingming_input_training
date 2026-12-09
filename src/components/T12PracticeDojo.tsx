import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  Edit3,
  RotateCcw,
  Shuffle,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { synth } from '../audio/synth';
import { HUANGTING_CHAR_MAP } from '../data/huangtingjing';
import {
  loadUserHuangtingOverrides,
  resolveHuangtingCharInfo,
} from '../data/huangtingOverrides';
import { LINGMING_SHORT_CODES } from '../data/lingmingShortCodes';
import {
  encodeMirrorFlowRoots,
  formatTranslationArrow,
  getMirrorFlowRadicalsBySlot,
  getMirrorFlowShortCodes,
  getMirrorFlowSimpRadicals,
  getMirrorKeyVector,
  MIRROR_FLOW_SLOTS,
  MIRROR_LEFT_KEYS_SET,
  MirrorFlowPattern,
  MirrorFlowRadicalInfo,
} from '../data/mirrorFlowScheme';
import { EIGHT_FINGERS } from '../data/motorMotifTaxonomy';
import { getSomaticCorpus, getYuhaoCharRoots } from '../data/somaticA2Scheme';
import { ThemeMode } from '../data/theme';
import { useUiText } from '../data/uiScript';
import { XRAY_HANZI_BY_CHAR } from '../data/xrayHanziData';
import { ColorSplitGlyph, getRootColor, RadicalSymbol } from './ColorSplitGlyph';

export interface T12PracticeDojoProps {
  themeMode: ThemeMode;
}

type PracticeMode = 'gesture' | 'radical' | 'char' | 'article';
type ScaffoldLevel = 'full' | 'roots_only' | 'blind';
type RadicalScopeMode = 'top30' | 'top60' | 'top150' | 'all338' | `slot_${number}`;
type RadicalDrillStyle = 'twin_both' | 'twin_2x' | 'solo_3key';
type CharDeckMode = 'mixed_top100' | 'solo_175' | 'two_root' | 'three_root' | 'four_root' | 'short_151';

interface GestureDrillItem {
  id: string;
  title: string;
  subtitle: string;
  arrow: string;
  leftPair: [string, string];
  rightPair: [string, string];
  cue: string;
}

const GOLDEN_GESTURE_DRILLS: GestureDrillItem[] = [
  {
    id: 'df_kl',
    title: '中排右平滾',
    subtitle: '中指 → 食指 / 無名 · 零同指內滾',
    arrow: '→',
    leftPair: ['d', 'f'],
    rightPair: ['k', 'l'],
    cue: '左手由正中 D 輕滾向右側 F，緊接著右手以完全相同的「→」方向由 K 滾向 L。',
  },
  {
    id: 'fd_lk',
    title: '中排左平滾',
    subtitle: '食指 / 無名 → 中指 · 橫軸回心',
    arrow: '←',
    leftPair: ['f', 'd'],
    rightPair: ['l', 'k'],
    cue: '從橫軸 F/L 輕快向左回勾至正心 D/K，體會雙手在平移畫布上的完全同向手感。',
  },
  {
    id: 'se_ji',
    title: '右上輕挑滾',
    subtitle: '中排偏左 → 上排正中 · 跨 1 排零剪刀',
    arrow: '↗',
    leftPair: ['s', 'e'],
    rightPair: ['j', 'i'],
    cue: '左無名 S 輕挑左中指 E，右手右食指 J 以同樣「↗」向量挑向中指 I。',
  },
  {
    id: 'dv_km',
    title: '右下輕沉滾',
    subtitle: '中排正心 → 下排 V / M · 保留逗句號',
    arrow: '↘',
    leftPair: ['d', 'v'],
    rightPair: ['k', 'm'],
    cue: '從雙中指正心 D/K 往 V/M 輕沉落鍵，既徹底避開逗號句號，又告別 Z/X 小指拉伸。',
  },
  {
    id: 'er_io',
    title: '頂排右滑滾',
    subtitle: '上排正中 → 上排偏右 · 平滑橫推',
    arrow: '→',
    leftPair: ['e', 'r'],
    rightPair: ['i', 'o'],
    cue: '停留在上排直接右滑連滾，不用退回中排，一氣呵成。',
  },
  {
    id: 'gd_sk',
    title: '右緣回心滾',
    subtitle: '最右緣 G / ; → 正中 D / K · 邊緣復位',
    arrow: '←',
    leftPair: ['g', 'd'],
    rightPair: [';', 'k'],
    cue: '由最右緣 G 或右小指原位 ; 順勢向左收歸正心 D/K，打完自然回到放鬆基準姿。',
  },
];

interface ArticlePreset {
  id: string;
  title: string;
  text: string;
}

const ARTICLE_PRESETS: ArticlePreset[] = [
  {
    id: 'calm_flow',
    title: '靜境心流小品',
    text: '日月山水明好清和人心自在笔墨生光',
  },
  {
    id: 'daily_highfreq',
    title: '日常高頻語流',
    text: '我是不了的有你这说我们在工作的时候总想打字如飞',
  },
  {
    id: 'prose_craft',
    title: '字根手勢散文',
    text: '左手基准向右平移五格右手同步展开字形方向丝毫不反写字如水流',
  },
];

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
const RETIRED_KEYS = new Set(['z', 'x', 'b', ',', '.', '/']);
const VALID_24_KEYS = new Set('qwertasdfgcvyuiophjkl;nm'.split(''));

/** Resolve physical QWERTY T12 key even when Chinese IME is active (e.g., full-width ； or Process) */
function resolvePhysicalT12Key(e: KeyboardEvent): string | null {
  const raw = e.key.toLowerCase();
  if (VALID_24_KEYS.has(raw)) return raw;
  if (e.key === '；') return ';';
  if (e.code === 'Semicolon') return ';';
  if (e.code.startsWith('Key') && e.code.length === 4) {
    const ch = e.code[3].toLowerCase();
    if (VALID_24_KEYS.has(ch)) return ch;
  }
  return null;
}

const STORAGE_KEY = 'inkkey_t12_practice_v1';

interface T12PracticeProgress {
  totalCompleted: number;
  totalKeystrokes: number;
  correctKeystrokes: number;
  bestStreak: number;
  masteredRadicals: string[];
}

function loadPracticeProgress(): T12PracticeProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<T12PracticeProgress>;
      return {
        totalCompleted: parsed.totalCompleted ?? 0,
        totalKeystrokes: parsed.totalKeystrokes ?? 0,
        correctKeystrokes: parsed.correctKeystrokes ?? 0,
        bestStreak: parsed.bestStreak ?? 0,
        masteredRadicals: Array.isArray(parsed.masteredRadicals) ? parsed.masteredRadicals : [],
      };
    }
  } catch {
    // Ignore storage issues
  }
  return {
    totalCompleted: 0,
    totalKeystrokes: 0,
    correctKeystrokes: 0,
    bestStreak: 0,
    masteredRadicals: [],
  };
}

function savePracticeProgress(next: T12PracticeProgress): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage issues
  }
}

function getFingerInfo(k: string) {
  const vec = getMirrorKeyVector(k);
  if (!vec) return null;
  const f = EIGHT_FINGERS.find((x) => x.id === vec.fingerId);
  return f ? { id: vec.fingerId, hand: vec.hand, shortLabel: f.shortLabel, row: vec.row } : null;
}

function getSlotByKey(k: string): number {
  return MIRROR_FLOW_SLOTS.find((s) => s.leftKey === k || s.rightKey === k)?.slot ?? -1;
}

export const T12PracticeDojo: React.FC<T12PracticeDojoProps> = ({ themeMode }) => {
  const t = useUiText();

  const [mode, setMode] = useState<PracticeMode>('gesture');
  const [scaffold, setScaffold] = useState<ScaffoldLevel>('full');
  const [sfxEnabled, setSfxEnabled] = useState<boolean>(() => !synth.isMuted());

  // Mode-specific configuration
  const [gestureDrillId, setGestureDrillId] = useState<string>('all');
  const [radicalScope, setRadicalScope] = useState<RadicalScopeMode>('top30');
  const [radicalDrillStyle, setRadicalDrillStyle] = useState<RadicalDrillStyle>('twin_both');
  const [charDeck, setCharDeck] = useState<CharDeckMode>('mixed_top100');
  const [charShuffleTick, setCharShuffleTick] = useState<number>(0);

  const [articleId, setArticleId] = useState<string>(ARTICLE_PRESETS[0].id);
  const [customArticleText, setCustomArticleText] = useState<string>('');
  const [editingCustomArticle, setEditingCustomArticle] = useState<boolean>(false);
  const [articleUseShorts, setArticleUseShorts] = useState<boolean>(true);

  // Live typing cursor & session metrics
  const [itemIndex, setItemIndex] = useState<number>(0);
  const [typedKeys, setTypedKeys] = useState<string>('');
  const [completedFlashCode, setCompletedFlashCode] = useState<string | null>(null);
  const [lastCompletedSummary, setLastCompletedSummary] = useState<string | null>(null);
  const [imeDetected, setImeDetected] = useState<boolean>(false);
  const [recentCapturedKeys, setRecentCapturedKeys] = useState<
    Array<{ id: number; glyph: string; key: string; ok: boolean; stageTag: string }>
  >([]);
  const advanceTimerRef = useRef<number | null>(null);
  const lastKeyEventRef = useRef<{ key: string; ts: number }>({ key: '', ts: 0 });
  const keyLogSeqRef = useRef<number>(0);
  const [mistakeFlash, setMistakeFlash] = useState<{
    pressed: string;
    expected: string;
    customHint?: string;
    tick: number;
  } | null>(null);
  const [justCompletedTick, setJustCompletedTick] = useState<number>(0);

  useEffect(() => {
    return () => {
      if (advanceTimerRef.current !== null) {
        window.clearTimeout(advanceTimerRef.current);
      }
    };
  }, []);

  const [sessionCompleted, setSessionCompleted] = useState<number>(0);
  const [sessionKeystrokes, setSessionKeystrokes] = useState<number>(0);
  const [sessionCorrect, setSessionCorrect] = useState<number>(0);
  const [streak, setStreak] = useState<number>(0);
  const [sessionStartMs, setSessionStartMs] = useState<number | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const [progress, setProgress] = useState<T12PracticeProgress>(() => loadPracticeProgress());

  // Live speed clock while session is active
  useEffect(() => {
    if (!sessionStartMs) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 500);
    return () => window.clearInterval(id);
  }, [sessionStartMs]);

  const userHtOverrides = useMemo(() => loadUserHuangtingOverrides(), []);
  const shortEntryByChar = useMemo(
    () => new Map(LINGMING_SHORT_CODES.map((s) => [s.char, s])),
    []
  );
  const t12Shorts = useMemo(() => getMirrorFlowShortCodes(), []);
  const t12ShortByChar = useMemo(
    () => new Map(t12Shorts.map((s) => [s.char, s])),
    [t12Shorts]
  );

  // ==================== BUILD PRACTICE DECKS ====================

  const gestureQueue = useMemo(() => {
    if (gestureDrillId === 'all') return GOLDEN_GESTURE_DRILLS;
    return GOLDEN_GESTURE_DRILLS.filter((g) => g.id === gestureDrillId);
  }, [gestureDrillId]);

  const radicalQueue = useMemo<MirrorFlowRadicalInfo[]>(() => {
    const all = getMirrorFlowSimpRadicals();
    if (radicalScope === 'top30') return all.slice(0, 30);
    if (radicalScope === 'top60') return all.slice(0, 60);
    if (radicalScope === 'top150') return all.slice(0, 150);
    if (radicalScope === 'all338') return all;
    if (radicalScope.startsWith('slot_')) {
      const s = Number(radicalScope.replace('slot_', ''));
      return getMirrorFlowRadicalsBySlot(Number.isFinite(s) ? s : 7);
    }
    return all.slice(0, 30);
  }, [radicalScope]);

  const charQueue = useMemo(() => {
    const corpus = getSomaticCorpus(false).slice().sort((a, b) => a.rank - b.rank);
    let list: Array<{ char: string; roots: string[]; fullCode: string; shortCode?: string; pattern: MirrorFlowPattern }>;

    if (charDeck === 'short_151') {
      list = t12Shorts
        .filter((s) => s.level === 2)
        .map((s) => ({
          char: s.char,
          roots: s.roots,
          fullCode: s.shortCode,
          shortCode: s.shortCode,
          pattern: encodeMirrorFlowRoots(s.roots).pattern,
        }));
    } else {
      const filtered = corpus.filter((e) => {
        if (charDeck === 'solo_175') return e.roots.length === 1;
        if (charDeck === 'two_root') return e.roots.length === 2;
        if (charDeck === 'three_root') return e.roots.length === 3;
        if (charDeck === 'four_root') return e.roots.length >= 4;
        return true;
      });
      const sliced = charDeck === 'mixed_top100' ? filtered.slice(0, 100) : filtered.slice(0, 220);
      list = sliced.map((e) => ({
        char: e.char,
        roots: e.roots,
        fullCode: encodeMirrorFlowRoots(e.roots).code,
        shortCode: t12ShortByChar.get(e.char)?.shortCode,
        pattern: encodeMirrorFlowRoots(e.roots).pattern,
      }));
    }

    if (charShuffleTick > 0) {
      const copy = [...list];
      // Deterministic Fisher-Yates using charShuffleTick seed
      let seed = charShuffleTick * 9301 + 49297;
      for (let i = copy.length - 1; i > 0; i--) {
        seed = (seed * 16807) % 2147483647;
        const j = seed % (i + 1);
        const tmp = copy[i];
        copy[i] = copy[j];
        copy[j] = tmp;
      }
      return copy;
    }
    return list;
  }, [charDeck, charShuffleTick, t12Shorts, t12ShortByChar]);

  const articleItems = useMemo(() => {
    const raw =
      articleId === 'custom'
        ? customArticleText
        : ARTICLE_PRESETS.find((p) => p.id === articleId)?.text ?? ARTICLE_PRESETS[0].text;
    const chars = Array.from(raw).filter((ch) => Boolean(getYuhaoCharRoots(ch)));
    const fallbackChars = chars.length > 0 ? chars : Array.from(ARTICLE_PRESETS[0].text);
    return fallbackChars.map((ch) => {
      const roots = getYuhaoCharRoots(ch) ?? [];
      const fullCode = encodeMirrorFlowRoots(roots).code;
      const sc = t12ShortByChar.get(ch)?.shortCode;
      return {
        char: ch,
        roots,
        fullCode,
        shortCode: sc,
        targetCode: articleUseShorts && sc ? sc : fullCode,
      };
    });
  }, [articleId, customArticleText, articleUseShorts, t12ShortByChar]);

  // Resolve current item & accepted code(s)
  const currentPrompt = useMemo(() => {
    if (mode === 'gesture') {
      const q = gestureQueue.length > 0 ? gestureQueue : GOLDEN_GESTURE_DRILLS;
      const g = q[itemIndex % q.length];
      const seq = [...g.leftPair, ...g.rightPair];
      return {
        mode: 'gesture' as const,
        gesture: g,
        targetCode: seq.join(''),
        altCode: null as string | null,
        steps: seq.map((k, idx) => {
          const isSecond = idx === 1 || idx === 3;
          return {
            key: k,
            hand: (MIRROR_LEFT_KEYS_SET.has(k) ? 'L' : 'R') as 'L' | 'R',
            arrow: isSecond ? g.arrow : idx === 0 ? '●' : '⇄',
            roleText:
              idx === 0
                ? '左手起手'
                : idx === 1
                ? `左手同向滾 (${g.arrow})`
                : idx === 2
                ? '換右手起手'
                : `右手同向滾 (${g.arrow})`,
            rootIdx: idx < 2 ? 0 : 1,
          };
        }),
      };
    }

    if (mode === 'radical') {
      const q = radicalQueue.length > 0 ? radicalQueue : getMirrorFlowSimpRadicals().slice(0, 30);
      const rad = q[itemIndex % q.length];
      const enc = encodeMirrorFlowRoots([rad.root]);

      if (radicalDrillStyle === 'twin_both' || radicalDrillStyle === 'twin_2x') {
        const leftStep = {
          key: rad.leftKey,
          hand: 'L' as const,
          arrow: '●',
          roleText:
            rad.startHand === 'L'
              ? '打法一 · 左手對應（首根起手）'
              : '打法一 · 左手對應（第 2/4 根交替）',
          rootIdx: 0,
        };
        const rightStep = {
          key: rad.rightKey,
          hand: 'R' as const,
          arrow: '⇄',
          roleText:
            rad.startHand === 'R'
              ? '打法二 · 右手對應（首根起手）'
              : '打法二 · 右手對應（第 2/4 根交替）',
          rootIdx: 0,
        };
        const isTwoRound = radicalDrillStyle === 'twin_2x';
        // Strict deterministic order: Step 1 is ALWAYS Left hand, Step 2 is ALWAYS Right hand (no silent step swapping)
        const baseSteps = [leftStep, rightStep];
        const steps = isTwoRound
          ? [
              { ...baseSteps[0], roleText: `第 1 輪 · ${baseSteps[0].roleText}` },
              { ...baseSteps[1], roleText: `第 1 輪 · ${baseSteps[1].roleText}` },
              { ...baseSteps[0], arrow: '⇄', roleText: `第 2 輪強化 · ${baseSteps[0].roleText}` },
              { ...baseSteps[1], arrow: '⇄', roleText: `第 2 輪強化 · ${baseSteps[1].roleText}` },
            ]
          : baseSteps;
        return {
          mode: 'radical' as const,
          radical: rad,
          targetCode: isTwoRound
            ? `${rad.leftKey}${rad.rightKey}${rad.leftKey}${rad.rightKey}`
            : `${rad.leftKey}${rad.rightKey}`,
          altCode: null as string | null,
          twinPair: [rad.leftKey, rad.rightKey] as [string, string],
          steps,
        };
      }

      return {
        mode: 'radical' as const,
        radical: rad,
        targetCode: enc.code,
        altCode: null as string | null,
        twinPair: [rad.leftKey, rad.rightKey] as [string, string],
        steps: enc.steps.map((st, idx) => ({
          key: st.key,
          hand: st.hand,
          arrow: st.arrow,
          roleText:
            idx === 0
              ? '字根起手'
              : st.transition === 'alt'
              ? '獨體補拍次槽'
              : `獨體同手滾指 (${st.arrow})`,
          rootIdx: 0,
        })),
      };
    }

    if (mode === 'char') {
      const q = charQueue;
      const item = q[itemIndex % q.length];
      const enc = encodeMirrorFlowRoots(item.roots);
      const isShortOnly = charDeck === 'short_151';
      const targetCode = isShortOnly ? item.shortCode ?? item.fullCode : item.fullCode;
      const steps = isShortOnly && item.shortCode
        ? Array.from(item.shortCode).map((k, idx) => {
            const s0 = getSlotByKey(item.shortCode![0]);
            const s1 = getSlotByKey(item.shortCode![1]);
            const arrow = s0 >= 0 && s1 >= 0 ? formatTranslationArrow(s0, s1) : '→';
            return {
              key: k,
              hand: (MIRROR_LEFT_KEYS_SET.has(k) ? 'L' : 'R') as 'L' | 'R',
              arrow: idx === 0 ? '●' : arrow,
              roleText: idx === 0 ? '高頻起手' : `二簡同向滾 (${arrow})`,
              rootIdx: 0,
            };
          })
        : enc.steps.map((st, idx) => ({
            key: st.key,
            hand: st.hand,
            arrow: st.arrow,
            roleText:
              idx === 0
                ? '首根起手'
                : st.transition === 'alt'
                ? st.role === 'root_sub'
                  ? '異手補拍'
                  : '異手交替'
                : `同手滾指 (${st.arrow}) 上屏`,
            rootIdx: st.rootIdx,
          }));
      return {
        mode: 'char' as const,
        charItem: item,
        targetCode,
        altCode: !isShortOnly && item.shortCode ? item.shortCode : null,
        steps,
      };
    }

    // article mode
    const art = articleItems[itemIndex % articleItems.length];
    const enc = encodeMirrorFlowRoots(art.roots);
    const activeCode = art.targetCode;
    const isUsingShort = Boolean(articleUseShorts && art.shortCode && art.targetCode === art.shortCode);
    const steps = isUsingShort
      ? Array.from(activeCode).map((k, idx) => {
          const s0 = getSlotByKey(activeCode[0]);
          const s1 = getSlotByKey(activeCode[1] ?? activeCode[0]);
          const arrow = s0 >= 0 && s1 >= 0 ? formatTranslationArrow(s0, s1) : '→';
          return {
            key: k,
            hand: (MIRROR_LEFT_KEYS_SET.has(k) ? 'L' : 'R') as 'L' | 'R',
            arrow: idx === 0 ? '●' : idx === activeCode.length - 1 ? arrow : '⇄',
            roleText:
              idx === 0
                ? '簡碼起手'
                : idx === activeCode.length - 1
                ? `${activeCode.length} 鍵滾指直出`
                : '異手過渡',
            rootIdx: Math.min(idx, Math.max(0, art.roots.length - 1)),
          };
        })
      : enc.steps.map((st, idx) => ({
          key: st.key,
          hand: st.hand,
          arrow: st.arrow,
          roleText:
            idx === 0
              ? '起手'
              : st.transition === 'alt'
              ? '⇄ 交替'
              : `${st.arrow} 滾斷`,
          rootIdx: st.rootIdx,
        }));

    return {
      mode: 'article' as const,
      articleItem: art,
      targetCode: activeCode,
      altCode: art.fullCode !== activeCode ? art.fullCode : null,
      steps,
    };
  }, [
    mode,
    itemIndex,
    gestureQueue,
    radicalQueue,
    radicalDrillStyle,
    typedKeys,
    completedFlashCode,
    charQueue,
    charDeck,
    articleItems,
    articleUseShorts,
  ]);

  const clearPendingAdvance = useCallback(() => {
    if (advanceTimerRef.current !== null) {
      window.clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
    setCompletedFlashCode(null);
  }, []);

  // Reset item cursor cleanly when switching decks
  const switchDeckAndReset = useCallback(
    (fn: () => void) => {
      clearPendingAdvance();
      fn();
      setItemIndex(0);
      setTypedKeys('');
      setMistakeFlash(null);
      setLastCompletedSummary(null);
      setRecentCapturedKeys([]);
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
    },
    [clearPendingAdvance]
  );

  const effectiveTypedKeys = completedFlashCode ?? typedKeys;

  // Resolve active display code (supports seamlessly finishing via altCode in char/article mode if prefix diverges from targetCode)
  const activeCodeBranch = useMemo(() => {
    const primary = currentPrompt.targetCode;
    const alt = currentPrompt.altCode;
    if (!effectiveTypedKeys) return primary;
    if (primary.startsWith(effectiveTypedKeys)) return primary;
    if (alt && alt.startsWith(effectiveTypedKeys)) return alt;
    return primary;
  }, [currentPrompt.targetCode, currentPrompt.altCode, effectiveTypedKeys]);

  const currentBeatIdx = effectiveTypedKeys.length;
  const expectedKey = activeCodeBranch[currentBeatIdx] ?? '';
  const lookaheadKey = activeCodeBranch[currentBeatIdx + 1] ?? null;

  // ColorSplitGlyph stroke data when in char or article mode
  const activeHanziChar =
    currentPrompt.mode === 'char'
      ? currentPrompt.charItem.char
      : currentPrompt.mode === 'article'
      ? currentPrompt.articleItem.char
      : null;

  const activeHanziStrokes = useMemo(() => {
    if (!activeHanziChar) return null;
    const lsc = shortEntryByChar.get(activeHanziChar);
    if (lsc?.strokes?.length) {
      return { strokes: lsc.strokes, strokeRootIndices: lsc.strokeRootIndices };
    }
    const xray = XRAY_HANZI_BY_CHAR.get(activeHanziChar);
    if (xray?.strokes?.length) {
      return {
        strokes: xray.strokes,
        strokeRootIndices: xray.strokes.map((_, sIdx) =>
          xray.targets.findIndex((tg) => tg.strokeIndices.includes(sIdx))
        ),
      };
    }
    if (HUANGTING_CHAR_MAP[activeHanziChar]) {
      const resolved = resolveHuangtingCharInfo(activeHanziChar, userHtOverrides);
      if (resolved?.strokes?.length) {
        return { strokes: resolved.strokes, strokeRootIndices: resolved.strokeRootIndices };
      }
    }
    return null;
  }, [activeHanziChar, shortEntryByChar, userHtOverrides]);

  // Handle single T12 key input (from hardware keyboard OR virtual click)
  const handlePressKey = useCallback(
    (rawKey: string) => {
      if (completedFlashCode !== null) return;
      const k = rawKey.toLowerCase();
      if (!VALID_24_KEYS.has(k)) return;

      // Guard against duplicate browser/IME firing of the exact same physical key within 35ms
      const now = Date.now();
      if (lastKeyEventRef.current.key === k && now - lastKeyEventRef.current.ts < 35) {
        return;
      }
      lastKeyEventRef.current = { key: k, ts: now };

      const startTime = sessionStartMs ?? now;
      if (!sessionStartMs) {
        setSessionStartMs(startTime);
        setNowMs(startTime);
      }

      const nextTyped = typedKeys + k;
      const matchesPrimary = currentPrompt.targetCode.startsWith(nextTyped);
      const matchesAlt = Boolean(currentPrompt.altCode && currentPrompt.altCode.startsWith(nextTyped));

      const currentGlyphLabel =
        currentPrompt.mode === 'radical'
          ? currentPrompt.radical.root
          : currentPrompt.mode === 'char'
          ? currentPrompt.charItem.char
          : currentPrompt.mode === 'article'
          ? currentPrompt.articleItem.char
          : currentPrompt.gesture.title.slice(0, 2);

      const appendCapturedKey = (ok: boolean, stageTag: string) => {
        keyLogSeqRef.current += 1;
        const entry = {
          id: keyLogSeqRef.current,
          glyph: currentGlyphLabel,
          key: k.toUpperCase(),
          ok,
          stageTag,
        };
        setRecentCapturedKeys((prev) => [...prev.slice(-5), entry]);
      };

      setSessionKeystrokes((v) => v + 1);

      if (matchesPrimary || matchesAlt) {
        const matchedTarget = matchesPrimary ? currentPrompt.targetCode : currentPrompt.altCode!;
        const isComplete = nextTyped === matchedTarget;

        appendCapturedKey(true, `${nextTyped.length}/${matchedTarget.length}`);
        setSessionCorrect((v) => v + 1);
        setMistakeFlash(null);

        const hand = MIRROR_LEFT_KEYS_SET.has(k) ? 'left' : 'right';
        synth.playTactileBeat({
          hand,
          isFinalBeat: isComplete,
          isDemo: false,
          volumeScale: 1.0,
        });

        if (isComplete) {
          const nextStreak = streak + 1;
          setStreak(nextStreak);
          setSessionCompleted((v) => v + 1);
          setJustCompletedTick((tck) => tck + 1);
          if (nextStreak > 0 && nextStreak % 15 === 0) {
            synth.playMilestone();
          }

          const keySeqLabel = Array.from(nextTyped)
            .map((ch) => ch.toUpperCase())
            .join(' → ');
          if (currentPrompt.mode === 'radical') {
            setLastCompletedSummary(
              `✓ 上一根「${currentPrompt.radical.root}」已完成（${nextTyped.length} 拍：${keySeqLabel}），已切換下一字根`
            );
          } else if (currentPrompt.mode === 'char') {
            setLastCompletedSummary(
              `✓ 上一字「${currentPrompt.charItem.char}」已上屏（${keySeqLabel}）`
            );
          } else if (currentPrompt.mode === 'article') {
            setLastCompletedSummary(
              `✓ 上一字「${currentPrompt.articleItem.char}」已無空格上屏（${keySeqLabel}）`
            );
          } else {
            setLastCompletedSummary(`✓ 上一組手勢已完成（${keySeqLabel}）`);
          }

          setProgress((prev) => {
            const mastered =
              currentPrompt.mode === 'radical' &&
              !prev.masteredRadicals.includes(currentPrompt.radical.root)
                ? [...prev.masteredRadicals, currentPrompt.radical.root]
                : prev.masteredRadicals;
            const updated: T12PracticeProgress = {
              totalCompleted: prev.totalCompleted + 1,
              totalKeystrokes: prev.totalKeystrokes + 1,
              correctKeystrokes: prev.correctKeystrokes + 1,
              bestStreak: Math.max(prev.bestStreak, nextStreak),
              masteredRadicals: mastered,
            };
            savePracticeProgress(updated);
            return updated;
          });

          const shouldHoldDualConfirmation =
            currentPrompt.mode === 'radical' &&
            (radicalDrillStyle === 'twin_both' || radicalDrillStyle === 'twin_2x');

          if (shouldHoldDualConfirmation) {
            // Hold 680ms dual-green confirmation so BOTH Left & Right inputs are unmistakably seen before advancing
            setCompletedFlashCode(nextTyped);
            setTypedKeys('');
            advanceTimerRef.current = window.setTimeout(() => {
              advanceTimerRef.current = null;
              setCompletedFlashCode(null);
              setItemIndex((idx) => idx + 1);
            }, 680);
          } else {
            setTypedKeys('');
            setItemIndex((idx) => idx + 1);
          }
        } else {
          setTypedKeys(nextTyped);
          setProgress((prev) => {
            const updated: T12PracticeProgress = {
              ...prev,
              totalKeystrokes: prev.totalKeystrokes + 1,
              correctKeystrokes: prev.correctKeystrokes + 1,
            };
            savePracticeProgress(updated);
            return updated;
          });
        }
      } else {
        // Incorrect key press
        appendCapturedKey(false, '✗');
        synth.playKeyMiss();
        setStreak(0);
        const exp = expectedKey || currentPrompt.targetCode[0] || '';
        let customHint: string | undefined;
        if (
          currentPrompt.mode === 'radical' &&
          (radicalDrillStyle === 'twin_both' || radicalDrillStyle === 'twin_2x') &&
          (k === currentPrompt.radical.leftKey || k === currentPrompt.radical.rightKey)
        ) {
          const leftU = currentPrompt.radical.leftKey.toUpperCase();
          const rightU = currentPrompt.radical.rightKey.toUpperCase();
          if (typedKeys.length === 0 && k === currentPrompt.radical.rightKey) {
            customHint = `目前是第 1 步（打法一 · 左手 ${leftU}），請先敲左手 ${leftU}，隨即換右手敲 ${rightU}！`;
          } else {
            const doneSide = k === currentPrompt.radical.leftKey ? '左手' : '右手';
            const needSide = exp === currentPrompt.radical.leftKey ? '左手' : '右手';
            customHint = `${doneSide} ${k.toUpperCase()} 剛已完成 ✓，現在請換${needSide}敲 ${exp.toUpperCase()} 完成第二種打法！`;
          }
        }
        setMistakeFlash({
          pressed: k,
          expected: exp,
          customHint,
          tick: Date.now(),
        });
        setProgress((prev) => {
          const updated: T12PracticeProgress = {
            ...prev,
            totalKeystrokes: prev.totalKeystrokes + 1,
          };
          savePracticeProgress(updated);
          return updated;
        });
      }
    },
    [
      completedFlashCode,
      sessionStartMs,
      typedKeys,
      currentPrompt,
      radicalDrillStyle,
      streak,
      expectedKey,
    ]
  );

  // Keep latest keydown handler in a ref so window listener binds ONCE and never churns mid-keystroke
  const onKeyDownHandlerRef = useRef<(e: KeyboardEvent) => void>(() => {});
  onKeyDownHandlerRef.current = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const activeTag = document.activeElement?.tagName;
    if (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT') {
      return;
    }

    if (e.key === 'Process' || e.isComposing) {
      setImeDetected(true);
    } else if (VALID_24_KEYS.has(e.key.toLowerCase())) {
      setImeDetected(false);
    }

    if (e.key === 'Backspace') {
      e.preventDefault();
      if (completedFlashCode !== null) return;
      setTypedKeys((prev) => prev.slice(0, -1));
      setMistakeFlash(null);
      return;
    }

    if (e.key === 'Unidentified') return;

    const k = resolvePhysicalT12Key(e);
    if (k) {
      e.preventDefault();
      handlePressKey(k);
    }
  };

  useEffect(() => {
    const stableListener = (e: KeyboardEvent) => onKeyDownHandlerRef.current(e);
    window.addEventListener('keydown', stableListener);
    return () => window.removeEventListener('keydown', stableListener);
  }, []);

  // Measure keyboard keys for crisp SVG motion trajectory arrows across current item's beats
  const kbContainerRef = useRef<HTMLDivElement | null>(null);
  const [keyCenters, setKeyCenters] = useState<Record<string, { x: number; y: number }>>({});

  useEffect(() => {
    const container = kbContainerRef.current;
    if (!container) return;

    const measure = () => {
      const cRect = container.getBoundingClientRect();
      if (cRect.width <= 0 || cRect.height <= 0) return;
      const els = container.querySelectorAll<HTMLElement>('[data-t12-key]');
      const next: Record<string, { x: number; y: number }> = {};
      els.forEach((el) => {
        const k = el.dataset.t12Key?.toLowerCase();
        if (!k) return;
        const r = el.getBoundingClientRect();
        next[k] = {
          x: r.left - cRect.left + r.width / 2,
          y: r.top - cRect.top + r.height / 2,
        };
      });
      setKeyCenters(next);
    };

    const raf = window.requestAnimationFrame(measure);
    const ro = new ResizeObserver(measure);
    ro.observe(container);
    return () => {
      window.cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [mode, expectedKey, scaffold, themeMode, radicalDrillStyle]);

  const accuracyPct =
    sessionKeystrokes > 0 ? ((sessionCorrect / sessionKeystrokes) * 100).toFixed(1) : '100.0';
  const elapsedMin = sessionStartMs ? Math.max(0.08, (nowMs - sessionStartMs) / 60000) : 0;
  const cpm = elapsedMin > 0 ? Math.round(sessionCompleted / elapsedMin) : 0;

  const showHintKeys =
    scaffold === 'full' || (scaffold === 'blind' && mistakeFlash !== null);
  const showDecompRoots = scaffold !== 'blind' || mistakeFlash !== null;

  const expectedFinger = expectedKey ? getFingerInfo(expectedKey) : null;
  const pressedFinger = mistakeFlash?.pressed ? getFingerInfo(mistakeFlash.pressed) : null;

  const resetSession = () => {
    synth.playClick();
    clearPendingAdvance();
    setTypedKeys('');
    setMistakeFlash(null);
    setLastCompletedSummary(null);
    setRecentCapturedKeys([]);
    setImeDetected(false);
    setSessionCompleted(0);
    setSessionKeystrokes(0);
    setSessionCorrect(0);
    setStreak(0);
    setSessionStartMs(null);
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  };

  const renderDojoKeycap = (k: string) => {
    if (RETIRED_KEYS.has(k)) {
      return (
        <div
          key={k}
          className="flex-1 min-w-[42px] h-[58px] rounded-xl border border-dashed border-[var(--dojo-border)]/40 flex flex-col items-center justify-center opacity-30 text-[10px] font-mono-tabular select-none"
        >
          <span>{k.toUpperCase()}</span>
          <span>{t('空置')}</span>
        </div>
      );
    }

    const isTwinMode =
      currentPrompt.mode === 'radical' &&
      (radicalDrillStyle === 'twin_both' || radicalDrillStyle === 'twin_2x');
    const requiredTwinHits = radicalDrillStyle === 'twin_2x' ? 2 : 1;
    const twinHitCount = isTwinMode
      ? Array.from(effectiveTypedKeys).filter((ch) => ch === k).length
      : 0;
    const isTwinKeyCompleted =
      showHintKeys &&
      isTwinMode &&
      (completedFlashCode !== null
        ? k === currentPrompt.radical.leftKey || k === currentPrompt.radical.rightKey
        : twinHitCount >= requiredTwinHits);
    const isExpected = showHintKeys && completedFlashCode === null && expectedKey === k;
    const isLookahead =
      showHintKeys &&
      completedFlashCode === null &&
      !isExpected &&
      !isTwinKeyCompleted &&
      lookaheadKey === k;
    const isMistake = mistakeFlash?.pressed === k;
    const slotIdx = getSlotByKey(k);
    const slotSpec = slotIdx >= 0 ? MIRROR_FLOW_SLOTS[slotIdx] : null;
    const rads = slotIdx >= 0 ? getMirrorFlowRadicalsBySlot(slotIdx) : [];
    // Show the EXACT SAME top radical on both Left & Right twin keys so mapping is visually crystal-clear!
    const leadRad = rads[0]?.root ?? '';

    const activeRootIdx =
      isExpected && currentPrompt.steps[currentBeatIdx]
        ? currentPrompt.steps[currentBeatIdx].rootIdx
        : 0;
    const targetColor = getRootColor(activeRootIdx, themeMode, 0.92);

    return (
      <button
        key={k}
        type="button"
        data-t12-key={k}
        onClick={(e) => {
          e.currentTarget.blur();
          handlePressKey(k);
        }}
        style={
          isExpected
            ? { borderColor: targetColor, boxShadow: `0 0 0 1px ${targetColor}` }
            : undefined
        }
        className={`relative flex-1 min-w-[44px] h-[58px] px-1.5 py-1 rounded-xl border text-left flex flex-col justify-between transition-all cursor-pointer select-none ${
          isMistake
            ? 'border-[var(--dojo-vermilion)] bg-[var(--dojo-vermilion)]/20 text-[var(--dojo-vermilion)]'
            : isTwinKeyCompleted
            ? 'border-[var(--dojo-pine)] bg-[var(--dojo-pine)]/28 font-bold'
            : isExpected
            ? 'bg-[var(--dojo-ochre-wash)]/80 font-bold'
            : isLookahead
            ? 'border-[var(--dojo-pine)]/75 bg-[var(--dojo-pine)]/14'
            : 'border-[var(--dojo-border)] bg-[var(--dojo-surface-inset)]/80 hover:bg-[var(--dojo-surface-2)]/75'
        }`}
      >
        <div className="flex items-center justify-between w-full text-[10px] font-mono-tabular">
          <span
            className="font-bold"
            style={
              isTwinKeyCompleted
                ? { color: 'var(--dojo-pine-text)' }
                : isExpected
                ? { color: targetColor }
                : isMistake
                ? { color: 'var(--dojo-vermilion)' }
                : isLookahead
                ? { color: 'var(--dojo-pine-text)' }
                : { color: 'var(--dojo-text-sub)' }
            }
          >
            {k.toUpperCase()}
          </span>
          <span className="text-[9px] text-[var(--dojo-text-muted)]">
            {isTwinKeyCompleted
              ? t('✓已敲')
              : isExpected
              ? t('當前')
              : isLookahead && isTwinMode
              ? t('第2拍')
              : isLookahead
              ? t('下一')
              : slotSpec?.topoSymbol ?? ''}
          </span>
        </div>

        <div className="text-center font-display text-base leading-none font-bold text-[var(--dojo-text-bright)]">
          <RadicalSymbol glyph={leadRad} />
        </div>

        <div className="text-[9px] text-center font-mono-tabular text-[var(--dojo-text-muted)] truncate w-full">
          {t(slotSpec?.coordLabel ?? '')}
        </div>
      </button>
    );
  };

  return (
    <div className="space-y-5">
      {/* Top Practice Mode & Metrics Bar */}
      <section className="rounded-2xl border border-[var(--dojo-border)] bg-[var(--dojo-surface)]/85 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* 4 Practice Modes */}
          <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[var(--dojo-surface-inset)] border border-[var(--dojo-border)]">
            {(
              [
                { id: 'gesture', label: '雙手滾指手勢' },
                { id: 'radical', label: '338 字根專練' },
                { id: 'char', label: '彩墨拆字跟打' },
                { id: 'article', label: '長文全盲打連打' },
              ] as const
            ).map((m) => {
              const active = mode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() =>
                    switchDeckAndReset(() => {
                      synth.playClick();
                      setMode(m.id);
                    })
                  }
                  className={`px-3 py-1.5 text-xs sm:text-sm rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[var(--dojo-ochre)] text-[#0b1017] font-semibold'
                      : 'text-[var(--dojo-text-sub)] hover:text-[var(--dojo-text)]'
                  }`}
                >
                  {t(m.label)}
                </button>
              );
            })}
          </div>

          {/* Scaffold + Audio + Live Stats */}
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Hint Scaffold Switch */}
            <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-[var(--dojo-surface-inset)] border border-[var(--dojo-border)]">
              {(
                [
                  { id: 'full', label: '全程提示' },
                  { id: 'roots_only', label: '僅顯拆根' },
                  { id: 'blind', label: '純盲打考驗' },
                ] as const
              ).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    synth.playClick();
                    setScaffold(s.id);
                  }}
                  className={`px-2.5 py-1 text-xs rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    scaffold === s.id
                      ? 'bg-[var(--dojo-surface-2)] text-[var(--dojo-ochre)] font-semibold'
                      : 'text-[var(--dojo-text-sub)] hover:text-[var(--dojo-text)]'
                  }`}
                >
                  {t(s.label)}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                const next = !sfxEnabled;
                setSfxEnabled(next);
                synth.setMuted(!next);
                if (next) synth.playClick();
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs rounded-lg border border-[var(--dojo-border)] bg-[var(--dojo-surface-inset)] text-[var(--dojo-text-sub)] hover:text-[var(--dojo-text-bright)] whitespace-nowrap shrink-0 cursor-pointer"
              title={t('切換左右聲道節拍音效')}
            >
              {sfxEnabled ? <Volume2 className="w-3.5 h-3.5 text-[var(--dojo-pine-text)]" /> : <VolumeX className="w-3.5 h-3.5" />}
              <span>{sfxEnabled ? t('節拍音效開') : t('靜音')}</span>
            </button>

            <button
              type="button"
              onClick={resetSession}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-lg border border-[var(--dojo-border)] bg-[var(--dojo-surface-inset)] text-[var(--dojo-text-sub)] hover:text-[var(--dojo-text-bright)] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{t('重置本輪')}</span>
            </button>
          </div>
        </div>

        {/* Sub-Deck Filter Bar + Live Unboxed Telemetry */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--dojo-border)]/70">
          {/* Sub-deck controls per mode */}
          <div className="flex flex-wrap items-center gap-2">
            {mode === 'gesture' && (
              <>
                <button
                  type="button"
                  onClick={() => switchDeckAndReset(() => setGestureDrillId('all'))}
                  className={`px-2.5 py-1 text-xs rounded-lg border whitespace-nowrap shrink-0 cursor-pointer ${
                    gestureDrillId === 'all'
                      ? 'border-[var(--dojo-ochre)] bg-[var(--dojo-ochre-wash)]/70 text-[var(--dojo-text-bright)] font-semibold'
                      : 'border-[var(--dojo-border)] bg-[var(--dojo-surface-inset)] text-[var(--dojo-text-sub)]'
                  }`}
                >
                  {t('全部 6 組循環')}
                </button>
                {GOLDEN_GESTURE_DRILLS.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => switchDeckAndReset(() => setGestureDrillId(g.id))}
                    className={`px-2.5 py-1 text-xs rounded-lg border font-mono-tabular whitespace-nowrap shrink-0 cursor-pointer ${
                      gestureDrillId === g.id
                        ? 'border-[var(--dojo-ochre)] bg-[var(--dojo-ochre-wash)]/70 text-[var(--dojo-text-bright)] font-semibold'
                        : 'border-[var(--dojo-border)] bg-[var(--dojo-surface-inset)] text-[var(--dojo-text-sub)]'
                    }`}
                  >
                    {g.leftPair.map((x) => x.toUpperCase()).join('→')}/
                    {g.rightPair.map((x) => x.toUpperCase()).join('→')} {g.arrow}
                  </button>
                ))}
              </>
            )}

            {mode === 'radical' && (
              <>
                {(
                  [
                    { id: 'top30', label: 'Top 30 核心' },
                    { id: 'top60', label: 'Top 60 常駐' },
                    { id: 'top150', label: 'Top 150 進階' },
                    { id: 'all338', label: '全部 338 字根' },
                  ] as const
                ).map((sc) => (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => switchDeckAndReset(() => setRadicalScope(sc.id))}
                    className={`px-2.5 py-1 text-xs rounded-lg border whitespace-nowrap shrink-0 cursor-pointer ${
                      radicalScope === sc.id
                        ? 'border-[var(--dojo-ochre)] bg-[var(--dojo-ochre-wash)]/70 text-[var(--dojo-text-bright)] font-semibold'
                        : 'border-[var(--dojo-border)] bg-[var(--dojo-surface-inset)] text-[var(--dojo-text-sub)]'
                    }`}
                  >
                    {t(sc.label)}
                  </button>
                ))}

                <select
                  value={radicalScope.startsWith('slot_') ? radicalScope : ''}
                  onChange={(e) => {
                    if (e.target.value) {
                      switchDeckAndReset(() => setRadicalScope(e.target.value as RadicalScopeMode));
                    }
                  }}
                  aria-label={t('按 12 槽指定攻克')}
                  className="px-2.5 py-1 text-xs rounded-lg border border-[var(--dojo-border)] bg-[var(--dojo-surface-inset)] text-[var(--dojo-text)] cursor-pointer"
                >
                  <option value="">{t('按單一平移槽攻克…')}</option>
                  {MIRROR_FLOW_SLOTS.map((s) => (
                    <option key={s.slot} value={`slot_${s.slot}`}>
                      #{String(s.slot + 1).padStart(2, '0')} {s.leftKey.toUpperCase()}→{s.rightKey.toUpperCase()} ({t(s.coordLabel)})
                    </option>
                  ))}
                </select>

                <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-[var(--dojo-surface-inset)] border border-[var(--dojo-border)]">
                  {(
                    [
                      { id: 'twin_both', label: '左右各打 1 次 (2鍵)' },
                      { id: 'twin_2x', label: '左右連打 2 輪 (4鍵)' },
                      { id: 'solo_3key', label: '獨體 3 鍵全碼' },
                    ] as const
                  ).map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => switchDeckAndReset(() => setRadicalDrillStyle(st.id))}
                      className={`px-2 py-1 text-xs rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        radicalDrillStyle === st.id
                          ? 'bg-[var(--dojo-pine)]/20 text-[var(--dojo-pine-text)] font-semibold'
                          : 'text-[var(--dojo-text-sub)] hover:text-[var(--dojo-text)]'
                      }`}
                    >
                      {t(st.label)}
                    </button>
                  ))}
                </div>
              </>
            )}

            {mode === 'char' && (
              <>
                {(
                  [
                    { id: 'mixed_top100', label: 'Top 100 綜合' },
                    { id: 'solo_175', label: '1 根獨體 (175 零重碼)' },
                    { id: 'two_root', label: '2 根合體' },
                    { id: 'three_root', label: '3 根合體' },
                    { id: 'four_root', label: '4+ 根純交替' },
                    { id: 'short_151', label: '140 高頻二簡' },
                  ] as const
                ).map((dk) => (
                  <button
                    key={dk.id}
                    type="button"
                    onClick={() => switchDeckAndReset(() => setCharDeck(dk.id))}
                    className={`px-2.5 py-1 text-xs rounded-lg border whitespace-nowrap shrink-0 cursor-pointer ${
                      charDeck === dk.id
                        ? 'border-[var(--dojo-ochre)] bg-[var(--dojo-ochre-wash)]/70 text-[var(--dojo-text-bright)] font-semibold'
                        : 'border-[var(--dojo-border)] bg-[var(--dojo-surface-inset)] text-[var(--dojo-text-sub)]'
                    }`}
                  >
                    {t(dk.label)}
                  </button>
                ))}

                <button
                  type="button"
                  onClick={() => {
                    synth.playClick();
                    setCharShuffleTick((v) => v + 1);
                    setItemIndex(0);
                    setTypedKeys('');
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded-lg border border-[var(--dojo-border)] bg-[var(--dojo-surface-inset)] text-[var(--dojo-text-sub)] hover:text-[var(--dojo-text-bright)] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  <span>{t('隨機洗牌')}</span>
                </button>
              </>
            )}

            {mode === 'article' && (
              <>
                {ARTICLE_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() =>
                      switchDeckAndReset(() => {
                        setArticleId(p.id);
                        setEditingCustomArticle(false);
                      })
                    }
                    className={`px-2.5 py-1 text-xs rounded-lg border whitespace-nowrap shrink-0 cursor-pointer ${
                      articleId === p.id
                        ? 'border-[var(--dojo-ochre)] bg-[var(--dojo-ochre-wash)]/70 text-[var(--dojo-text-bright)] font-semibold'
                        : 'border-[var(--dojo-border)] bg-[var(--dojo-surface-inset)] text-[var(--dojo-text-sub)]'
                    }`}
                  >
                    {t(p.title)}
                  </button>
                ))}

                <button
                  type="button"
                  onClick={() => {
                    setArticleId('custom');
                    setEditingCustomArticle((v) => !v);
                  }}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded-lg border whitespace-nowrap shrink-0 cursor-pointer ${
                    articleId === 'custom'
                      ? 'border-[var(--dojo-ochre)] bg-[var(--dojo-ochre-wash)]/70 text-[var(--dojo-text-bright)] font-semibold'
                      : 'border-[var(--dojo-border)] bg-[var(--dojo-surface-inset)] text-[var(--dojo-text-sub)]'
                  }`}
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>{t('自訂粘貼文章')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => switchDeckAndReset(() => setArticleUseShorts((v) => !v))}
                  className={`px-2.5 py-1 text-xs rounded-lg border whitespace-nowrap shrink-0 cursor-pointer ${
                    articleUseShorts
                      ? 'border-[var(--dojo-pine)] bg-[var(--dojo-pine)]/15 text-[var(--dojo-pine-text)] font-semibold'
                      : 'border-[var(--dojo-border)] bg-[var(--dojo-surface-inset)] text-[var(--dojo-text-sub)]'
                  }`}
                >
                  {articleUseShorts ? t('高頻簡碼加速：開') : t('僅練純全碼')}
                </button>
              </>
            )}
          </div>

          {/* Unboxed Tabular Live Metrics */}
          <div className="flex flex-wrap items-center gap-2.5 text-xs font-mono-tabular text-[var(--dojo-text-sub)]">
            <span>
              {t('已完成')}{' '}
              <strong className="text-[var(--dojo-text-bright)]">{sessionCompleted}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {t('準確率')}{' '}
              <strong className="text-[var(--dojo-pine-text)]">{accuracyPct}%</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {t('速度')}{' '}
              <strong className="text-[var(--dojo-ochre)]">{cpm}</strong> {t('字/分')}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {t('連擊')}{' '}
              <strong className="text-[var(--dojo-text-bright)]">{streak}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {t('累計熟練字根')}{' '}
              <strong className="text-[var(--dojo-pine-text)]">{progress.masteredRadicals.length}</strong>/338
            </span>
          </div>
        </div>

        {/* Custom Article Editor Drawer */}
        {mode === 'article' && editingCustomArticle && (
          <div className="pt-3 border-t border-[var(--dojo-border)] space-y-2">
            <div className="flex items-center justify-between text-xs text-[var(--dojo-text-muted)]">
              <span>{t('粘貼任意簡體中文文章（完成後點擊「確定開始跟打」即可直接鍵盤盲打）')}</span>
              <button
                type="button"
                onClick={() => {
                  setEditingCustomArticle(false);
                  setItemIndex(0);
                  setTypedKeys('');
                }}
                className="px-3 py-1 rounded-lg bg-[var(--dojo-ochre)] text-[#0b1017] font-semibold cursor-pointer"
              >
                {t('確定開始跟打')}
              </button>
            </div>
            <textarea
              rows={2}
              value={customArticleText}
              onChange={(e) => setCustomArticleText(e.target.value)}
              placeholder={t('在此粘貼想練習的漢字句子，例如：筆鋒行止間指隨心動靈明自在')}
              className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--dojo-border)] bg-[var(--dojo-surface-inset)] text-[var(--dojo-text-bright)] focus:outline-none focus:border-[var(--dojo-ochre)]"
            />
          </div>
        )}
      </section>

      {/* Main 2-Zone Interactive Stage */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left Zone (7 cols): Primary Visual Target Stage */}
        <section className="lg:col-span-7 rounded-2xl border border-[var(--dojo-border)] bg-[var(--dojo-surface)]/90 p-5 sm:p-6 flex flex-col justify-between gap-5">
          {/* Mode-Specific Primary Target Display */}
          {currentPrompt.mode === 'gesture' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs text-[var(--dojo-text-muted)] font-mono-tabular">
                <span>
                  {t('手勢')} {(itemIndex % gestureQueue.length) + 1} / {gestureQueue.length}
                </span>
                <span className="text-[var(--dojo-ochre)] font-semibold">
                  {t('直接敲擊鍵盤或下方按鍵開始')}
                </span>
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-between gap-5 py-3">
                <div className="space-y-1 text-center sm:text-left">
                  <div className="text-xs font-mono-tabular text-[var(--dojo-pine-text)] font-semibold">
                    {t(currentPrompt.gesture.subtitle)}
                  </div>
                  <h3 className="font-display text-2xl sm:text-3xl font-bold text-[var(--dojo-text-bright)]">
                    {t(currentPrompt.gesture.title)}
                  </h3>
                  <p className="text-xs text-[var(--dojo-text-sub)] max-w-md leading-relaxed">
                    {t(currentPrompt.gesture.cue)}
                  </p>
                </div>

                {/* Big Directional Paired Display */}
                <div className="flex items-center gap-3 px-5 py-4 rounded-2xl border border-[var(--dojo-border)] bg-[var(--dojo-surface-inset)]/80 shrink-0">
                  <div className="text-center">
                    <div className="text-[10px] font-mono-tabular text-[var(--dojo-pine-text)] mb-1">
                      {t('左手')}
                    </div>
                    <div className="font-mono-tabular text-2xl font-bold text-[var(--dojo-text-bright)]">
                      {currentPrompt.gesture.leftPair[0].toUpperCase()}{' '}
                      <span className="text-[var(--dojo-ochre)]">{currentPrompt.gesture.arrow}</span>{' '}
                      {currentPrompt.gesture.leftPair[1].toUpperCase()}
                    </div>
                  </div>
                  <div className="text-lg font-mono-tabular text-[var(--dojo-text-muted)] px-1">≡</div>
                  <div className="text-center">
                    <div className="text-[10px] font-mono-tabular text-[var(--dojo-ochre)] mb-1">
                      {t('右手平移')}
                    </div>
                    <div className="font-mono-tabular text-2xl font-bold text-[var(--dojo-text-bright)]">
                      {currentPrompt.gesture.rightPair[0].toUpperCase()}{' '}
                      <span className="text-[var(--dojo-ochre)]">{currentPrompt.gesture.arrow}</span>{' '}
                      {currentPrompt.gesture.rightPair[1].toUpperCase()}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {currentPrompt.mode === 'radical' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs text-[var(--dojo-text-muted)] font-mono-tabular">
                <span>
                  {t('字根')} {(itemIndex % radicalQueue.length) + 1} / {radicalQueue.length} ·{' '}
                  {t('構字頻次')} ×{currentPrompt.radical.freq}
                </span>
                <span className="text-[var(--dojo-ochre)] font-semibold">
                  #{String(currentPrompt.radical.slot + 1).padStart(2, '0')}{' '}
                  {currentPrompt.radical.leftKey.toUpperCase()} ≡ {currentPrompt.radical.rightKey.toUpperCase()} ·{' '}
                  {t(currentPrompt.radical.slotSpec.coordLabel)}
                </span>
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-6 py-2">
                {(() => {
                  const isTwinDrill =
                    radicalDrillStyle === 'twin_both' || radicalDrillStyle === 'twin_2x';
                  const isDualDone = isTwinDrill && completedFlashCode !== null;
                  const isSecondStage = isTwinDrill && !isDualDone && effectiveTypedKeys.length > 0;
                  const leftU = currentPrompt.radical.leftKey.toUpperCase();
                  const rightU = currentPrompt.radical.rightKey.toUpperCase();
                  return (
                    <div
                      className={`w-40 h-40 rounded-2xl border-2 flex flex-col items-center justify-between py-2.5 px-2 shrink-0 transition-all ${
                        isDualDone
                          ? 'border-[var(--dojo-pine)] bg-[var(--dojo-pine)]/20'
                          : isSecondStage
                          ? 'border-[var(--dojo-ochre)] bg-[var(--dojo-ochre-wash)]/75'
                          : 'border-[var(--dojo-border)] bg-[var(--dojo-surface-inset)]'
                      }`}
                    >
                      <div
                        className={`text-[10px] font-mono-tabular font-bold tracking-tight ${
                          isDualDone
                            ? 'text-[var(--dojo-pine-text)]'
                            : isSecondStage
                            ? 'text-[var(--dojo-ochre)]'
                            : 'text-[var(--dojo-text-muted)]'
                        }`}
                      >
                        {isDualDone
                          ? t(`✓ 雙手全過 (${leftU}→${rightU})`)
                          : isSecondStage
                          ? t(
                              `✓ 左 ${leftU} 已過 → 敲${
                                MIRROR_LEFT_KEYS_SET.has(expectedKey) ? '左手' : '右手'
                              } ${expectedKey.toUpperCase()}`
                            )
                          : isTwinDrill
                          ? t(`第 1 步 · 先敲左手 ${leftU}`)
                          : t('獨體 3 鍵全碼')}
                      </div>
                      <div className="text-6xl font-display font-bold text-[var(--dojo-text-bright)] leading-none">
                        <RadicalSymbol glyph={currentPrompt.radical.root} />
                      </div>
                      <div className="text-[11px] font-mono-tabular text-[var(--dojo-ochre)] font-semibold">
                        {isSecondStage
                          ? t(`還差第 ${effectiveTypedKeys.length + 1} 拍：${expectedKey.toUpperCase()}`)
                          : `${leftU} ≡ ${rightU}（${t('同根雙鍵')}）`}
                      </div>
                    </div>
                  );
                })()}

                <div className="space-y-2.5 flex-1 min-w-0">
                  {/* Explicit Beat Progress Banner for Dual-Input Radical Drill */}
                  {(radicalDrillStyle === 'twin_both' || radicalDrillStyle === 'twin_2x') ? (
                    <div
                      className={`rounded-xl border px-3 py-2 text-xs font-mono-tabular flex items-center justify-between gap-2 transition-colors ${
                        completedFlashCode !== null
                          ? 'border-[var(--dojo-pine)] bg-[var(--dojo-pine)]/20 text-[var(--dojo-pine-text)] font-bold'
                          : effectiveTypedKeys.length > 0
                          ? 'border-[var(--dojo-ochre)] bg-[var(--dojo-ochre-wash)]/70 text-[var(--dojo-text-bright)] font-semibold'
                          : 'border-[var(--dojo-border)] bg-[var(--dojo-surface-inset)]/80 text-[var(--dojo-text-sub)]'
                      }`}
                    >
                      <span>
                        {completedFlashCode !== null
                          ? t('✓ 雙手兩種打法皆已完成！')
                          : effectiveTypedKeys.length === 0
                          ? t(
                              `第 1 步：先敲左手 ${currentPrompt.radical.leftKey.toUpperCase()}，再敲右手 ${currentPrompt.radical.rightKey.toUpperCase()}（共 ${activeCodeBranch.length} 拍）`
                            )
                          : t(
                              `✓ 第 ${effectiveTypedKeys.length} 拍已過！請接著敲 ${
                                MIRROR_LEFT_KEYS_SET.has(expectedKey) ? '左手' : '右手'
                              } ${expectedKey.toUpperCase()}（還差 ${
                                activeCodeBranch.length - effectiveTypedKeys.length
                              } 拍）`
                            )}
                      </span>
                      <span className="shrink-0 font-bold">
                        {effectiveTypedKeys.length} / {activeCodeBranch.length}
                      </span>
                    </div>
                  ) : (
                    <div className="text-sm font-bold text-[var(--dojo-text-bright)] text-center sm:text-left">
                      {t('獨體 3 鍵全碼（左手')}
                      <span className="font-mono-tabular text-[var(--dojo-pine-text)] mx-1">
                        {currentPrompt.radical.leftKey.toUpperCase()}
                      </span>
                      {t('與右手')}
                      <span className="font-mono-tabular text-[var(--dojo-ochre)] mx-1">
                        {currentPrompt.radical.rightKey.toUpperCase()}
                      </span>
                      {t('同根雙鍵）')}
                    </div>
                  )}

                  {/* Both Left & Right Twin Input Methods Side-by-Side */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {(['L', 'R'] as const).map((handSide) => {
                      const isLeft = handSide === 'L';
                      const keyChar = isLeft ? currentPrompt.radical.leftKey : currentPrompt.radical.rightKey;
                      const fInfo = getFingerInfo(keyChar);
                      const isStartPreferred = currentPrompt.radical.startHand === handSide;
                      const isTwinStyle =
                        radicalDrillStyle === 'twin_both' || radicalDrillStyle === 'twin_2x';
                      const requiredHits = radicalDrillStyle === 'twin_2x' ? 2 : 1;
                      const hitCount = Array.from(effectiveTypedKeys).filter((ch) => ch === keyChar).length;
                      const isBeatDone = isTwinStyle && hitCount >= requiredHits;
                      const isBeatNext =
                        isTwinStyle &&
                        completedFlashCode === null &&
                        !isBeatDone &&
                        expectedKey === keyChar;

                      return (
                        <div
                          key={handSide}
                          className={`rounded-xl border px-3 py-2.5 transition-all ${
                            isBeatDone
                              ? 'border-[var(--dojo-pine)] bg-[var(--dojo-pine)]/20'
                              : isBeatNext
                              ? 'border-[var(--dojo-ochre)] bg-[var(--dojo-ochre-wash)]/75'
                              : 'border-[var(--dojo-border)] bg-[var(--dojo-surface-inset)]/80'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-xs font-mono-tabular">
                            <span
                              className={`font-bold ${
                                isBeatDone
                                  ? 'text-[var(--dojo-pine-text)]'
                                  : isLeft
                                  ? 'text-[var(--dojo-pine-text)]'
                                  : 'text-[var(--dojo-ochre)]'
                              }`}
                            >
                              {isLeft ? t('打法一 · 左手') : t('打法二 · 右手')}：{keyChar.toUpperCase()}
                            </span>
                            <span
                              className={`text-[10px] font-semibold ${
                                isBeatDone
                                  ? 'text-[var(--dojo-pine-text)]'
                                  : isBeatNext
                                  ? 'text-[var(--dojo-ochre)]'
                                  : 'text-[var(--dojo-text-muted)]'
                              }`}
                            >
                              {isBeatDone
                                ? requiredHits > 1
                                  ? t(`✓ 已敲 ${hitCount}/${requiredHits}`)
                                  : t('✓ 已完成')
                                : isBeatNext
                                ? t('▶ 請敲此鍵')
                                : isStartPreferred
                                ? t('待第2拍 · 首根慣用')
                                : t('待第2拍 · 2/4交替')}
                            </span>
                          </div>
                          <div className="mt-1 text-[11px] text-[var(--dojo-text-sub)] font-mono-tabular">
                            {t(fInfo?.shortLabel ?? '')} · {t(currentPrompt.radical.slotSpec.coordLabel)}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="text-xs font-mono-tabular text-[var(--dojo-text-muted)] text-center sm:text-left">
                    {radicalDrillStyle === 'twin_both'
                      ? t(
                          `嚴格兩步：先敲左手 ${currentPrompt.radical.leftKey.toUpperCase()}，再敲右手 ${currentPrompt.radical.rightKey.toUpperCase()}（2/2 雙綠確認）才會切換下一字根。`
                        )
                      : radicalDrillStyle === 'twin_2x'
                      ? t(
                          `連打兩輪（4 拍）：左右手交替各敲兩遍（${currentPrompt.radical.leftKey.toUpperCase()}→${currentPrompt.radical.rightKey.toUpperCase()}→${currentPrompt.radical.leftKey.toUpperCase()}→${currentPrompt.radical.rightKey.toUpperCase()}）強化雙手同根記憶。`
                        )
                      : t(
                          `獨體全碼：僅該字根「單獨成字」時才補 3 鍵消歧碼 ${currentPrompt.targetCode.toUpperCase()}；合體字中只敲 1 鍵 ${currentPrompt.radical.leftKey.toUpperCase()}/${currentPrompt.radical.rightKey.toUpperCase()}。`
                        )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {currentPrompt.mode === 'char' && activeHanziChar && (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs text-[var(--dojo-text-muted)] font-mono-tabular">
                <span>
                  {t('進度')} {(itemIndex % charQueue.length) + 1} / {charQueue.length}
                </span>
                <span className="text-[var(--dojo-ochre)] font-semibold">
                  {charDeck === 'short_151'
                    ? t('2 鍵無衝突高頻滾指二簡')
                    : currentPrompt.charItem.pattern === 'ROLL_3_SOLO'
                    ? t('1 根獨體 · 3 鍵零重碼')
                    : `${currentPrompt.charItem.roots.length} ${t('根結構 · 自動上屏')}`}
                </span>
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-6">
                <ColorSplitGlyph
                  char={activeHanziChar}
                  strokes={activeHanziStrokes?.strokes}
                  strokeRootIndices={activeHanziStrokes?.strokeRootIndices}
                  themeMode={themeMode}
                  colorMix={showDecompRoots ? 0.92 : 0.0}
                  activeRootIdx={currentPrompt.steps[currentBeatIdx]?.rootIdx ?? null}
                  errorFlash={Boolean(mistakeFlash)}
                  sizeClass="w-36 h-36 sm:w-44 sm:h-44 shrink-0"
                />

                <div className="flex-1 min-w-0 space-y-3 w-full">
                  <div>
                    <div className="text-xs text-[var(--dojo-text-muted)] mb-1.5">
                      {showDecompRoots ? t('彩墨分根序列') : t('盲打模式 · 提示已隱藏（按錯即顯）')}
                    </div>
                    {showDecompRoots && (
                      <div className="flex flex-wrap items-center gap-2">
                        {currentPrompt.charItem.roots.map((r, rIdx) => (
                          <div
                            key={`${r}-${rIdx}`}
                            className="w-11 h-11 rounded-xl border bg-[var(--dojo-surface-inset)] flex items-center justify-center font-display text-2xl font-bold"
                            style={{
                              borderColor: getRootColor(rIdx, themeMode, 0.85),
                              color: getRootColor(rIdx, themeMode, 0.95),
                            }}
                          >
                            <RadicalSymbol glyph={r} />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {currentPrompt.altCode && (
                    <div className="text-xs font-mono-tabular text-[var(--dojo-pine-text)]">
                      {t('本字同時支援高頻二簡')}：
                      <strong>{showHintKeys ? currentPrompt.altCode.toUpperCase() : '**'}</strong>
                      {t('（打簡碼或全碼皆可立刻過關）')}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {currentPrompt.mode === 'article' && activeHanziChar && (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs text-[var(--dojo-text-muted)] font-mono-tabular">
                <span>
                  {t('文章位置')} {(itemIndex % articleItems.length) + 1} / {articleItems.length} ·{' '}
                  {t('無空格連續跟打')}
                </span>
                <span className="text-[var(--dojo-pine-text)] font-semibold">
                  {t('打完當前字最後一拍，自動無縫跳下一字！')}
                </span>
              </div>

              {/* Continuous Passage Streamer */}
              <div className="p-4 rounded-xl border border-[var(--dojo-border)] bg-[var(--dojo-surface-inset)]/75 leading-loose text-xl sm:text-2xl font-display tracking-wider flex flex-wrap gap-1.5">
                {articleItems.map((it, idx) => {
                  const activePos = itemIndex % articleItems.length;
                  const done = idx < activePos;
                  const curr = idx === activePos;
                  return (
                    <span
                      key={`${it.char}-${idx}`}
                      className={`px-1.5 py-0.5 rounded-lg transition-colors ${
                        curr
                          ? 'bg-[var(--dojo-ochre)] text-[#0b1017] font-bold'
                          : done
                          ? 'text-[var(--dojo-pine-text)] opacity-80'
                          : 'text-[var(--dojo-text-sub)]'
                      }`}
                    >
                      {it.char}
                    </span>
                  );
                })}
              </div>

              {/* Focused Active Char Color-Ink Preview */}
              <div className="flex items-center gap-4">
                <ColorSplitGlyph
                  char={activeHanziChar}
                  strokes={activeHanziStrokes?.strokes}
                  strokeRootIndices={activeHanziStrokes?.strokeRootIndices}
                  themeMode={themeMode}
                  colorMix={showDecompRoots ? 0.92 : 0.0}
                  activeRootIdx={currentPrompt.steps[currentBeatIdx]?.rootIdx ?? null}
                  errorFlash={Boolean(mistakeFlash)}
                  sizeClass="w-24 h-24 shrink-0"
                />
                <div className="space-y-1.5 min-w-0">
                  <div className="text-xs text-[var(--dojo-text-muted)]">
                    {t('當前跟打字')}：<strong className="text-base text-[var(--dojo-text-bright)] font-display">{activeHanziChar}</strong>
                    {currentPrompt.altCode && showHintKeys && (
                      <span className="ml-2 font-mono-tabular text-[var(--dojo-pine-text)]">
                        ({t('亦可用全碼')} {currentPrompt.altCode.toUpperCase()})
                      </span>
                    )}
                  </div>
                  {showDecompRoots && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {currentPrompt.articleItem.roots.map((r, rIdx) => (
                        <span
                          key={`${r}-${rIdx}`}
                          className="w-8 h-8 rounded-lg border bg-[var(--dojo-surface-inset)] inline-flex items-center justify-center font-display text-lg font-bold"
                          style={{
                            borderColor: getRootColor(rIdx, themeMode, 0.85),
                            color: getRootColor(rIdx, themeMode, 0.95),
                          }}
                        >
                          <RadicalSymbol glyph={r} />
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Live Typed Keystroke Strip + Rescue Feedback */}
          <div className="pt-3 border-t border-[var(--dojo-border)]/80 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {Array.from(activeCodeBranch).map((ch, idx) => {
                  const isDone = idx < effectiveTypedKeys.length;
                  const isCurr = idx === effectiveTypedKeys.length;
                  return (
                    <div
                      key={`${ch}-${idx}`}
                      className={`w-12 h-12 rounded-xl border flex flex-col items-center justify-center font-mono-tabular transition-all ${
                        isDone
                          ? 'border-[var(--dojo-pine)] bg-[var(--dojo-pine)]/20 text-[var(--dojo-pine-text)] font-bold'
                          : isCurr
                          ? 'border-[var(--dojo-ochre)] bg-[var(--dojo-ochre-wash)]/85 text-[var(--dojo-ochre)] font-bold ring-1 ring-[var(--dojo-ochre)]/50'
                          : 'border-[var(--dojo-border)] bg-[var(--dojo-surface-inset)] text-[var(--dojo-text-muted)]'
                      }`}
                    >
                      <span className="text-lg leading-none">
                        {isDone || showHintKeys ? ch.toUpperCase() : '?'}
                      </span>
                      <span className="text-[9px] mt-0.5">
                        {isDone ? '✓' : MIRROR_LEFT_KEYS_SET.has(ch) ? 'L' : 'R'}
                      </span>
                    </div>
                  );
                })}
              </div>

              {completedFlashCode !== null ? (
                <div className="text-xs font-mono-tabular font-bold text-[var(--dojo-pine-text)]">
                  {t('✓ 雙手打法完成，切換下一字根…')}
                </div>
              ) : (
                expectedFinger &&
                showHintKeys && (
                  <div className="text-xs font-mono-tabular text-[var(--dojo-text-sub)]">
                    {t('下一拍')}：
                    <strong className="text-[var(--dojo-ochre)] ml-1">
                      {expectedKey.toUpperCase()}（{t(expectedFinger.shortLabel)}）
                    </strong>
                  </div>
                )
              )}
            </div>

            {imeDetected && (
              <div className="px-3 py-1.5 rounded-xl border border-[var(--dojo-ochre)]/60 bg-[var(--dojo-ochre-wash)]/55 text-[11px] font-mono-tabular text-[var(--dojo-ochre)]">
                {t('偵測到中文輸入法開啟中，建議按 Shift 切至英文半角，以免輸入法攔截或連發按鍵。')}
              </div>
            )}

            {mistakeFlash ? (
              <div className="px-3 py-2 rounded-xl border border-[var(--dojo-vermilion)]/50 bg-[var(--dojo-vermilion)]/10 text-xs font-mono-tabular text-[var(--dojo-vermilion)] flex items-center justify-between gap-2">
                <span>
                  {mistakeFlash.customHint ? (
                    t(mistakeFlash.customHint)
                  ) : (
                    <>
                      {t('錯鍵提醒')}：{t('剛才按了')}{' '}
                      <strong>{mistakeFlash.pressed.toUpperCase()}</strong>
                      {pressedFinger ? `(${t(pressedFinger.shortLabel)})` : ''}，{t('正確目標是')}{' '}
                      <strong>{mistakeFlash.expected.toUpperCase()}</strong>
                      {expectedFinger ? `(${t(expectedFinger.shortLabel)})` : ''}
                    </>
                  )}
                </span>
                <span className="text-[10px] opacity-80 shrink-0">{t('再敲對的鍵即可繼續')}</span>
              </div>
            ) : (
              <div className="text-[11px] font-mono-tabular text-[var(--dojo-text-muted)] flex items-center justify-between gap-2">
                <span>
                  {lastCompletedSummary
                    ? t(lastCompletedSummary)
                    : justCompletedTick > 0
                    ? t('✓ 上一字已無空格自動上屏！直接敲下一鍵繼續')
                    : t('支援直接用實體鍵盤輸入，或點擊下方鍵帽進行試按')}
                </span>
                <span className="shrink-0">{t('Backspace 可撤回本字誤鍵')}</span>
              </div>
            )}

            {recentCapturedKeys.length > 0 && (
              <div className="text-[11px] font-mono-tabular text-[var(--dojo-text-muted)] flex flex-wrap items-center gap-1.5 pt-0.5">
                <span className="opacity-80">{t('實測鍵序')}：</span>
                {recentCapturedKeys.map((ev, i) => (
                  <span
                    key={ev.id}
                    className={
                      ev.ok
                        ? 'text-[var(--dojo-pine-text)]'
                        : 'text-[var(--dojo-vermilion)]'
                    }
                  >
                    {i > 0 ? '→ ' : ''}
                    {ev.glyph}:{ev.key}({ev.stageTag})
                  </span>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Right Zone (5 cols): Step-by-Step Hand Parity & Translation Trajectory Inspector */}
        <section className="lg:col-span-5 rounded-2xl border border-[var(--dojo-border)] bg-[var(--dojo-surface)]/90 p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[var(--dojo-text-bright)]">
                {t('逐拍指法與平移軌跡分解')}
              </h3>
              <span className="text-[11px] font-mono-tabular text-[var(--dojo-text-muted)]">
                {activeCodeBranch.length} {t('拍完成自動上屏')}
              </span>
            </div>

            <div className="space-y-2">
              {currentPrompt.steps.map((st, idx) => {
                const isDone = idx < effectiveTypedKeys.length;
                const isCurr = idx === effectiveTypedKeys.length;
                const fInfo = getFingerInfo(st.key);
                const slotIdx = getSlotByKey(st.key);
                const slotSpec = slotIdx >= 0 ? MIRROR_FLOW_SLOTS[slotIdx] : null;
                const handIsLeft = st.hand === 'L';

                return (
                  <div
                    key={`${st.key}-${idx}`}
                    className={`flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border transition-all ${
                      isDone
                        ? 'border-[var(--dojo-pine)]/60 bg-[var(--dojo-pine)]/10'
                        : isCurr
                        ? 'border-[var(--dojo-ochre)] bg-[var(--dojo-ochre-wash)]/70'
                        : 'border-[var(--dojo-border)] bg-[var(--dojo-surface-inset)]/65 opacity-80'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-lg border flex items-center justify-center font-mono-tabular text-base font-bold shrink-0 ${
                          handIsLeft
                            ? 'border-[var(--dojo-pine)]/60 text-[var(--dojo-pine-text)] bg-[var(--dojo-pine)]/10'
                            : 'border-[var(--dojo-ochre)]/60 text-[var(--dojo-ochre)] bg-[var(--dojo-ochre)]/10'
                        }`}
                      >
                        {isDone || showHintKeys ? st.key.toUpperCase() : '•'}
                      </div>

                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[var(--dojo-text-bright)] truncate">
                          {t(`第 ${idx + 1} 拍`)} · {t(st.roleText)}
                        </div>
                        <div className="text-[11px] font-mono-tabular text-[var(--dojo-text-muted)] truncate">
                          {handIsLeft ? t('左手') : t('右手')} · {t(fInfo?.shortLabel ?? '')}
                          {slotSpec && (showHintKeys || isDone) ? ` · ${t(slotSpec.coordLabel)}` : ''}
                        </div>
                      </div>
                    </div>

                    <div className="font-mono-tabular text-xs font-bold text-[var(--dojo-ochre)] shrink-0">
                      {isDone ? (
                        <Check className="w-4 h-4 text-[var(--dojo-pine-text)]" />
                      ) : (
                        st.arrow
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="pt-3 border-t border-[var(--dojo-border)]/70 text-[11px] text-[var(--dojo-text-sub)] leading-relaxed">
            {scaffold === 'full'
              ? t('全程提示模式：上方彩色筆畫與下方鍵帽實時亮燈引導指位，幫助建立左右同向平移肌肉記憶。')
              : scaffold === 'roots_only'
              ? t('僅顯拆根模式：隱藏具體字母提示，請憑畫布 12 槽座標盲敲；若對該字節拍存疑可隨時切回全程提示。')
              : t('純盲打考驗模式：所有拆根與鍵帽亮燈皆已隱藏，僅在按錯瞬間閃現指位糾偏。')}
          </div>
        </section>
      </div>

      {/* Bottom Interactive 24-Key Translational Practice Keyboard + Live Trajectory SVG */}
      <section className="rounded-2xl border border-[var(--dojo-border)] bg-[var(--dojo-surface)]/85 p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="font-semibold text-[var(--dojo-text-bright)]">
            {t('24 鍵平移練習畫布（可直敲實體鍵盤，或直接點擊鍵帽驗證指位）')}
          </div>
          <div className="font-mono-tabular text-[var(--dojo-text-muted)]">
            {t('D/K 為雙中指幾何中心 · 下排 C/N 與 V/M（保留逗句號 ,/.）· Z/X/B 空置 · 0% 同指 0% 剪刀手')}
          </div>
        </div>

        <div ref={kbContainerRef} className="relative">
          {/* SVG Motion Trajectory Overlay connecting steps of current code */}
          {showHintKeys && (
            <svg
              className="absolute inset-0 w-full h-full pointer-events-none z-20"
              aria-hidden="true"
            >
              {currentPrompt.steps.map((st, idx) => {
                if (idx === 0) return null;
                const prevKey = currentPrompt.steps[idx - 1].key;
                const p1 = keyCenters[prevKey];
                const p2 = keyCenters[st.key];
                if (!p1 || !p2) return null;
                const sameHand = MIRROR_LEFT_KEYS_SET.has(prevKey) === MIRROR_LEFT_KEYS_SET.has(st.key);
                if (
                  currentPrompt.mode === 'radical' &&
                  radicalDrillStyle === 'twin_2x' &&
                  idx > 1
                ) {
                  return null;
                }
                const isTwinGuide =
                  currentPrompt.mode === 'radical' &&
                  (radicalDrillStyle === 'twin_both' || radicalDrillStyle === 'twin_2x') &&
                  idx === 1;
                const isActiveSeg = idx === currentBeatIdx || isTwinGuide;
                return (
                  <line
                    key={`${prevKey}-${st.key}-${idx}`}
                    x1={p1.x}
                    y1={p1.y}
                    x2={p2.x}
                    y2={p2.y}
                    stroke={sameHand ? '#D97706' : '#2BA68A'}
                    strokeWidth={isActiveSeg ? 3 : 1.75}
                    strokeDasharray={sameHand ? undefined : '5 5'}
                    strokeOpacity={isActiveSeg ? 0.95 : 0.45}
                    strokeLinecap="round"
                  />
                );
              })}
            </svg>
          )}

          <div className="grid grid-cols-1 xl:grid-cols-11 gap-3 items-center relative z-10">
            {/* Left Half (5x3) */}
            <div className="xl:col-span-5 space-y-1.5">
              {LEFT_ROWS.map((row, rIdx) => (
                <div key={`L-${rIdx}`} className="flex gap-1.5">
                  {row.map((k) => renderDojoKeycap(k))}
                </div>
              ))}
            </div>

            {/* Center +5 Translation Badge */}
            <div className="xl:col-span-1 flex xl:flex-col items-center justify-center gap-1 py-1 text-center font-mono-tabular">
              <span className="text-[10px] font-semibold text-[var(--dojo-ochre)]">{t('右移 +5')}</span>
              <ArrowRight className="w-4 h-4 text-[var(--dojo-ochre)]" />
              <span className="text-[10px] text-[var(--dojo-text-muted)]">{t('方向不反')}</span>
            </div>

            {/* Right Half (5x3) */}
            <div className="xl:col-span-5 space-y-1.5">
              {RIGHT_ROWS.map((row, rIdx) => (
                <div key={`R-${rIdx}`} className="flex gap-1.5">
                  {row.map((k) => renderDojoKeycap(k))}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
