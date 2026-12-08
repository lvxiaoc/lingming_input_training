import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Flame,
  Layers,
  RotateCcw,
  ScrollText,
  Search,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  encodeLingmingRoots,
  getLingmingCharScript,
  LINGMING_CHAMBER_BY_KEY,
  LINGMING_CHAR_SPLITS,
  LINGMING_ROOT_MAP,
} from '../data/lingming';
import { getExtendedLingmingMap } from '../data/lingmingExtendedSplits';
import { LINGMING_SHORT_CODES } from '../data/lingmingShortCodes';
import { ALL_DRILL_CHARS } from '../data/drillLexicon';
import { HUANGTING_CHAR_MAP } from '../data/huangtingjing';
import {
  loadUserHuangtingOverrides,
  resolveHuangtingCharInfo,
} from '../data/huangtingOverrides';
import { XRAY_HANZI_BY_CHAR } from '../data/xrayHanziData';
import {
  computeTakenRootSpans,
  resolveDaSlotFromRootCodes,
  TakenRootSpan,
  useKeystrokeCloud,
  useKeystrokeCloudPulse,
} from '../data/keystrokeCloud';
import {
  CharScript,
  matchesScript,
  SCRIPT_MODE_OPTIONS,
  ScriptMode,
} from '../data/scriptFilter';
import { LINGMING_SCHEME, ShapeCodeScheme } from '../data/schemes';
import { SchemeMasteryStore } from '../engine/mastery';
import { THEME_OPTIONS, ThemeMode } from '../data/theme';
import { useUiText } from '../data/uiScript';
import { synth } from '../audio/synth';
import { AliceStrikeEvent, BlurredKeyboardBackdrop } from './BlurredKeyboardBackdrop';
import { ColorSplitGlyph, getRootColor, RadicalSymbol } from './ColorSplitGlyph';
import { KeystrokeCloudToggle, KeystrokePalaceCloud } from './KeystrokePalaceCloud';
import { TrainingShellMode, UnifiedTrainingNav } from './UnifiedTrainingNav';

export type DecompositionTab = 'rules' | 'lookup' | 'check';

interface DecompositionLabProps {
  initialTab?: DecompositionTab;
  scheme?: ShapeCodeScheme;
  mastery?: SchemeMasteryStore;
  scriptMode: ScriptMode;
  onChangeScriptMode: (next: ScriptMode) => void;
  themeMode: ThemeMode;
  onChangeThemeMode: (next: ThemeMode) => void;
  muted: boolean;
  onToggleMute: () => void;
  onBack: () => void;
  onSwitchTrainingMode?: (mode: TrainingShellMode) => void;
  onOpenDrillStudio: () => void;
  onOpenHuangtingDojo: () => void;
}

export interface UnifiedCharBreakdown {
  char: string;
  code: string;
  shortCode?: string;
  roots: string[];
  rootCodes: string[];
  strokes?: string[];
  strokeRootIndices?: number[];
  script: CharScript;
  isHardSplit?: boolean;
  sourcePriority: number;
}

interface RuleSpec {
  id: 'order' | 'big' | 'cap4' | 'short';
  indexLabel: string;
  title: string;
  formula: string;
  summary: string;
  bullets: string[];
  samples: string[];
}

const RULE_SPECS: RuleSpec[] = [
  {
    id: 'order',
    indexLabel: '原則一',
    title: '依書寫筆順取根',
    formula: '先左後右 · 先上後下 · 先外後內',
    summary:
      '不需要背特殊順序表，完全順著平常寫漢字的落筆方向依序認出字根，手眼才會自然一致。',
    bullets: [
      '左右結構：左部先取，右部隨後（如：明、好、休、清）',
      '上下結構：頂部先取，底部件承接（如：字、安、思、香）',
      '包圍與走之底：被包圍或右上主體先寫時依筆順取，辶 作為末筆墊底（如：國、問、這、道）',
    ],
    samples: ['明', '好', '字', '思', '國', '這', '問', '道'],
  },
  {
    id: 'big',
    indexLabel: '原則二',
    title: '取大優先 · 完整字根不拆碎',
    formula: '先框最大整根 · 絕不把現成字根砍散',
    summary:
      '當一組筆畫已經完整對應記憶宮殿裡的某個字根時，就整塊直接取走，不去拆成更細碎的單筆畫。',
    bullets: [
      '「香」上方整塊是「禾」，下方整塊是「日」，二根直取，不拆成丿+木',
      '「意」拆成「立 + 日 + 心」，中間直接鎖定「日」根',
      '「拿」上半整塊「合」直接成根，再接下方「手」根',
    ],
    samples: ['香', '是', '意', '拿', '墨', '休', '鮮', '時'],
  },
  {
    id: 'cap4',
    indexLabel: '原則三',
    title: '數根取碼與四碼封頂',
    formula: '1 根全取 · 2 根合滿 · 3+ 根取一二(三)末，最長 4 鍵',
    summary:
      '無論漢字多複雜，最多只按 4 鍵。心裡默念口訣，依各根所在宮殿（大碼）與輔助鍵落指即可：',
    bullets: [
      '獨體字根字（1 根）：直接敲該字根全碼（如：木 xu、白 kba、大 yda）',
      '兩根合體字：首根大碼(1) + 末根全碼(2–3)，或雙大根各取 2 鍵補滿 4 碼',
      '三根字：取第 1、2 根與末根湊足 4 碼；四根以上：取「一、二、三、末」或大碼免三，絕不超過 4 碼',
    ],
    samples: ['木', '白', '林', '理', '想', '墨', '韶', '霞'],
  },
  {
    id: 'short',
    indexLabel: '原則四',
    title: '高頻字自結束簡碼（不求快但求順）',
    formula: '五韻母一簡 + 韻母鍵收尾的二／三碼直上',
    summary:
      '真正去寫作時，最常用的虛詞和連接詞不必打滿 4 碼：只要最後落到韻母鍵（a e i o u），系統就自動上屏，行文節奏絲滑。',
    bullets: [
      '一碼直上（五個高頻虛詞）：了(a) · 的(e) · 是(i) · 我(o) · 不(u)',
      '二碼直上：首根大碼 ＋ 末根韻母鍵（如：有 me · 這 ho · 你 ja · 在 fu）',
      '三碼直上：前兩鍵 ＋ 末根韻母鍵（如：道 cno · 們 jme · 爲/為 依實際詞表）',
    ],
    samples: ['的', '了', '是', '我', '不', '有', '這', '你', '道', '說'],
  },
];

const QUICK_LOOKUP_GROUPS: Array<{ id: string; label: string; chars: string[] }> = [
  {
    id: 'principles',
    label: '原則代表字',
    chars: ['明', '好', '香', '是', '意', '國', '這', '墨', '韶', '道', '理', '想'],
  },
  {
    id: 'hardsplit',
    label: '常見易猶豫字',
    chars: ['我', '在', '那', '看', '着', '爲', '發', '體', '經', '虛', '霞', '靈'],
  },
  {
    id: 'short',
    label: '高頻簡碼字',
    chars: ['的', '了', '是', '我', '不', '有', '這', '你', '說', '就', '很', '知'],
  },
];

function buildUnifiedLexicon(): Map<string, UnifiedCharBreakdown> {
  const map = new Map<string, UnifiedCharBreakdown>();

  const upsert = (entry: UnifiedCharBreakdown) => {
    const prev = map.get(entry.char);
    if (!prev || entry.sourcePriority > prev.sourcePriority) {
      map.set(entry.char, {
        ...(prev || {}),
        ...entry,
        shortCode: entry.shortCode || prev?.shortCode,
        strokes: entry.strokes && entry.strokes.length > 0 ? entry.strokes : prev?.strokes,
        strokeRootIndices:
          entry.strokeRootIndices && entry.strokeRootIndices.length > 0
            ? entry.strokeRootIndices
            : prev?.strokeRootIndices,
      });
    } else if (prev) {
      // Enrich missing stroke/shortCode metadata from lower-priority entries
      if (!prev.shortCode && entry.shortCode) prev.shortCode = entry.shortCode;
      if ((!prev.strokes || prev.strokes.length === 0) && entry.strokes?.length) {
        prev.strokes = entry.strokes;
        prev.strokeRootIndices = entry.strokeRootIndices;
      }
    }
  };

  // Priority 0: Complete 6,722 everyday Simplified & Traditional Hanzi from official Lingming tables
  for (const [char, ext] of getExtendedLingmingMap().entries()) {
    const encoded = encodeLingmingRoots(ext.roots);
    upsert({
      char,
      code: encoded.code,
      shortCode: ext.shortCode,
      roots: ext.roots,
      rootCodes: ext.roots.map((r) => LINGMING_ROOT_MAP.get(r)?.ma || ''),
      script: ext.script,
      isHardSplit: ext.roots.length >= 3,
      sourcePriority: 0,
    });
  }

  // Priority 1: LINGMING_CHAR_SPLITS
  for (const [char, roots] of LINGMING_CHAR_SPLITS) {
    const encoded = encodeLingmingRoots(roots);
    const xray = XRAY_HANZI_BY_CHAR.get(char);
    let strokeRootIndices: number[] | undefined;
    if (xray) {
      strokeRootIndices = xray.strokes.map((_, sIdx) =>
        xray.targets.findIndex((tg) => tg.strokeIndices.includes(sIdx))
      );
    }
    upsert({
      char,
      code: encoded.code,
      roots,
      rootCodes: roots.map((r) => LINGMING_ROOT_MAP.get(r)?.ma || ''),
      strokes: xray?.strokes,
      strokeRootIndices,
      script: getLingmingCharScript(char),
      sourcePriority: 1,
    });
  }

  // Priority 2: ALL_DRILL_CHARS
  for (const d of ALL_DRILL_CHARS) {
    let strokeRootIndices: number[] | undefined;
    if (d.xray) {
      strokeRootIndices = d.xray.strokes.map((_, sIdx) =>
        d.xray!.targets.findIndex((tg) => tg.strokeIndices.includes(sIdx))
      );
    }
    upsert({
      char: d.char,
      code: d.code,
      roots: d.parts,
      rootCodes: d.rootDetails.map((rd) => rd.ma),
      strokes: d.xray?.strokes,
      strokeRootIndices,
      script: d.script,
      isHardSplit: d.isHardSplit,
      sourcePriority: 2,
    });
  }

  // Priority 3: HUANGTING_CHAR_MAP (hundreds of rich literary Hanzi with verified roots + MakeMeAHanzi strokes)
  const userOverrides = loadUserHuangtingOverrides();
  for (const ch of Object.keys(HUANGTING_CHAR_MAP)) {
    const resolved = resolveHuangtingCharInfo(ch, userOverrides);
    if (!resolved) continue;
    upsert({
      char: ch,
      code: resolved.code,
      shortCode: resolved.shortCode,
      roots: resolved.roots,
      rootCodes: resolved.rootCodes,
      strokes: resolved.strokes,
      strokeRootIndices: resolved.strokeRootIndices,
      script: getLingmingCharScript(ch),
      sourcePriority: 3,
    });
  }

  // Priority 4: LINGMING_SHORT_CODES (official fullCode + shortCode + strokes)
  for (const sc of LINGMING_SHORT_CODES) {
    upsert({
      char: sc.char,
      code: sc.fullCode,
      shortCode: sc.shortCode,
      roots: sc.roots,
      rootCodes: sc.rootCodes,
      strokes: sc.strokes,
      strokeRootIndices: sc.strokeRootIndices,
      script: getLingmingCharScript(sc.char),
      sourcePriority: 4,
    });
  }

  return map;
}

function buildRoleTags(code: string, spans: TakenRootSpan[]): Array<'da' | 'sheng' | 'yun'> {
  const tags: Array<'da' | 'sheng' | 'yun'> = [];
  for (let i = 0; i < code.length; i++) {
    const ch = code[i];
    if ('aeiou'.includes(ch)) {
      tags.push('yun');
      continue;
    }
    const sp = spans.find((s) => s.codeStart >= 0 && i >= s.codeStart && i < s.codeEnd);
    if (sp) {
      const inRootIdx = sp.matchStart + (i - sp.codeStart);
      tags.push(inRootIdx === 0 ? 'da' : 'sheng');
    } else {
      tags.push(i === 0 ? 'da' : 'sheng');
    }
  }
  return tags;
}

function renderRoleLabel(role: 'da' | 'sheng' | 'yun', t: (s: string) => string): string {
  if (role === 'da') return t('大碼');
  if (role === 'yun') return t('韻碼');
  return t('聲碼');
}

function shuffleSlice<T>(items: T[], count: number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, count);
}

export const DecompositionLab: React.FC<DecompositionLabProps> = ({
  initialTab = 'rules',
  scheme = LINGMING_SCHEME,
  mastery,
  scriptMode,
  onChangeScriptMode,
  themeMode,
  onChangeThemeMode,
  muted,
  onToggleMute,
  onBack,
  onSwitchTrainingMode,
  onOpenDrillStudio,
  onOpenHuangtingDojo,
}) => {
  const t = useUiText();
  const isWash = themeMode === 'wash';
  const { enabled: keystrokeCloudEnabled } = useKeystrokeCloud();
  const { pulse, visible, trigger, clear } = useKeystrokeCloudPulse(keystrokeCloudEnabled);

  const lexicon = useMemo(() => buildUnifiedLexicon(), []);

  const [tab, setTab] = useState<DecompositionTab>(initialTab);
  const [activeRuleId, setActiveRuleId] = useState<RuleSpec['id']>('order');
  const [selectedChar, setSelectedChar] = useState<string>('明');
  const [lookupQuery, setLookupQuery] = useState<string>('明好香國這意');
  const [quickGroupId, setQuickGroupId] = useState<string>('principles');
  const [useShortPractice, setUseShortPractice] = useState<boolean>(false);

  // Interactive practice state (shared cleanly across tabs)
  const [typed, setTyped] = useState<string>('');
  const [errorCue, setErrorCue] = useState<string | null>(null);
  const [imeWarning, setImeWarning] = useState<boolean>(false);
  const [completedFlash, setCompletedFlash] = useState<boolean>(false);
  const [aliceStrike, setAliceStrike] = useState<AliceStrikeEvent | null>(null);
  const [showAliceKeyboard, setShowAliceKeyboard] = useState<boolean>(true);
  const [ruleDetailsOpen, setRuleDetailsOpen] = useState<boolean>(false);
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);

  // Check-tab state
  const checkPool = useMemo(() => {
    const all = Array.from(lexicon.values()).filter(
      (entry) =>
        matchesScript(entry.script, scriptMode) &&
        entry.roots.length >= 1 &&
        /^[a-z]{1,4}$/.test(entry.code)
    );
    // Prefer entries that have full stroke SVG paths so X-ray reveal is maximally helpful
    const withStrokes = all.filter((e) => e.strokes && e.strokes.length > 0);
    return withStrokes.length >= 16 ? withStrokes : all;
  }, [lexicon, scriptMode]);

  const [checkDeck, setCheckDeck] = useState<UnifiedCharBreakdown[]>([]);
  const [checkIdx, setCheckIdx] = useState<number>(0);
  const [checkReveal, setCheckReveal] = useState<boolean>(false);
  const [checkClearedCount, setCheckClearedCount] = useState<number>(0);

  const buildNewCheckDeck = useCallback(() => {
    const picked = shuffleSlice(checkPool, 12);
    setCheckDeck(picked);
    setCheckIdx(0);
    setCheckReveal(false);
    setCheckClearedCount(0);
    setTyped('');
    setErrorCue(null);
    clear();
  }, [checkPool, clear]);

  useEffect(() => {
    buildNewCheckDeck();
  }, [buildNewCheckDeck]);

  const activeRule = useMemo(
    () => RULE_SPECS.find((r) => r.id === activeRuleId) ?? RULE_SPECS[0],
    [activeRuleId]
  );

  // Resolve active breakdown entry based on current tab
  const lookupChars = useMemo(() => {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const ch of Array.from(lookupQuery)) {
      if (/[\u4e00-\u9fff]/.test(ch) && !seen.has(ch)) {
        seen.add(ch);
        out.push(ch);
      }
    }
    return out;
  }, [lookupQuery]);

  const activeEntry: UnifiedCharBreakdown | null = useMemo(() => {
    if (tab === 'check') {
      return checkDeck[checkIdx] ?? null;
    }
    const found = lexicon.get(selectedChar);
    if (found) return found;
    return lexicon.get('明') ?? Array.from(lexicon.values())[0] ?? null;
  }, [tab, checkDeck, checkIdx, lexicon, selectedChar]);

  const targetCode = useMemo(() => {
    if (!activeEntry) return '';
    if (tab === 'rules' && activeRuleId === 'short' && activeEntry.shortCode) {
      return activeEntry.shortCode;
    }
    if (tab !== 'check' && useShortPractice && activeEntry.shortCode) {
      return activeEntry.shortCode;
    }
    return activeEntry.code;
  }, [activeEntry, tab, activeRuleId, useShortPractice]);

  const spans = useMemo(() => {
    if (!activeEntry) return [];
    return computeTakenRootSpans(activeEntry.code, activeEntry.rootCodes);
  }, [activeEntry]);

  const roleTags = useMemo(() => buildRoleTags(targetCode, spans), [targetCode, spans]);

  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const selectCharacter = useCallback(
    (ch: string) => {
      synth.playClick();
      setSelectedChar(ch);
      setTyped('');
      setErrorCue(null);
      setCompletedFlash(false);
      clear();
    },
    [clear]
  );

  // Reset typed buffer when switching tabs, rule, or character
  useEffect(() => {
    setTyped('');
    setErrorCue(null);
    setCompletedFlash(false);
    clear();
  }, [tab, activeRuleId, useShortPractice, checkIdx, clear]);

  // Ensure selecting a rule automatically selects its first sample char if current isn't in rule
  const handleSelectRule = (rule: RuleSpec) => {
    synth.playClick();
    setActiveRuleId(rule.id);
    if (rule.samples.length > 0 && !rule.samples.includes(selectedChar)) {
      setSelectedChar(rule.samples[0]);
    }
  };

  // Keyboard listener for hands-on practice inside DecompositionLab
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const targetEl = e.target as HTMLElement | null;
      if (
        targetEl &&
        (targetEl.tagName === 'INPUT' ||
          targetEl.tagName === 'TEXTAREA' ||
          targetEl.tagName === 'SELECT' ||
          targetEl.isContentEditable)
      ) {
        return;
      }

      if (e.key === 'Escape') {
        e.preventDefault();
        if (settingsOpen) {
          setSettingsOpen(false);
          return;
        }
        if (ruleDetailsOpen) {
          setRuleDetailsOpen(false);
          return;
        }
        onBack();
        return;
      }

      if (!activeEntry || !targetCode) return;

      if (e.key === 'Tab' && tab === 'check') {
        e.preventDefault();
        synth.playClick();
        setCheckReveal((prev) => !prev);
        return;
      }

      if (e.key === ' ') {
        e.preventDefault();
        setTyped('');
        setErrorCue(null);
        clear();
        return;
      }

      if (e.key === 'Backspace') {
        e.preventDefault();
        setTyped((prev) => prev.slice(0, -1));
        setErrorCue(null);
        return;
      }

      if (e.key === 'Process' || e.isComposing) {
        setImeWarning(true);
        window.setTimeout(() => setImeWarning(false), 2600);
        return;
      }

      if (e.metaKey || e.ctrlKey || e.altKey || !/^[a-zA-Z]$/.test(e.key)) {
        return;
      }

      e.preventDefault();
      setImeWarning(false);
      const letter = e.key.toLowerCase();
      const pos = typed.length;
      const expected = targetCode[pos];
      if (!expected) return;

      const daSlot = resolveDaSlotFromRootCodes(
        activeEntry.code,
        activeEntry.roots,
        activeEntry.rootCodes,
        pos,
        spans
      );

      if (letter === expected) {
        setErrorCue(null);
        setAliceStrike({ key: letter, correct: true, tick: Date.now() });
        const nextTyped = typed + letter;
        if (daSlot) {
          trigger(
            daSlot.chamberKey,
            daSlot.radical,
            'hit',
            letter,
            nextTyped.length >= targetCode.length ? 1500 : 2100
          );
        }

        if (nextTyped.length >= targetCode.length) {
          synth.playKeyHit(0, true);
          setTyped('');
          setCompletedFlash(true);
          window.setTimeout(() => setCompletedFlash(false), 750);

          if (tab === 'check') {
            setCheckClearedCount((n) => n + 1);
            window.setTimeout(() => {
              setCheckReveal(false);
              setCheckIdx((prev) => (prev + 1 < checkDeck.length ? prev + 1 : 0));
            }, 340);
          } else if (tab === 'rules') {
            // Advance gently to next sample in the active rule
            const idx = activeRule.samples.indexOf(activeEntry.char);
            if (idx >= 0) {
              const nextChar = activeRule.samples[(idx + 1) % activeRule.samples.length];
              window.setTimeout(() => {
                setSelectedChar(nextChar);
              }, 420);
            }
          }
        } else {
          synth.playKeyHit(0, false);
          setTyped(nextTyped);
        }
      } else {
        synth.playKeyMiss();
        setAliceStrike({ key: letter, correct: false, tick: Date.now() });
        setErrorCue(
          `${t('應按')} ${expected.toUpperCase()}${
            LINGMING_CHAMBER_BY_KEY[expected]
              ? `（${LINGMING_CHAMBER_BY_KEY[expected].primaryAnchor}${t('宮')}）`
              : ''
          }`
        );
        if (daSlot) {
          trigger(daSlot.chamberKey, daSlot.radical, 'miss', letter, 2500);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeEntry,
    targetCode,
    tab,
    typed,
    spans,
    trigger,
    clear,
    onBack,
    activeRule,
    checkDeck.length,
    settingsOpen,
    ruleDetailsOpen,
    t,
  ]);

  const rootGlyphTextColor = (idx: number) => getRootColor(idx, themeMode, 1);

  const aliceHintKey = useMemo(() => {
    if (!activeEntry || !targetCode) return null;
    if (tab === 'check' && !checkReveal && !errorCue) return null;
    return targetCode[typed.length] ?? null;
  }, [activeEntry, targetCode, tab, checkReveal, errorCue, typed.length]);

  const showEquation = Boolean(activeEntry && (tab !== 'check' || checkReveal));
  const showColoredGlyph = Boolean(
    activeEntry &&
      activeEntry.strokes &&
      activeEntry.strokes.length > 0 &&
      (tab !== 'check' || checkReveal)
  );

  return (
    <div
      data-next-key={targetCode[typed.length] ?? ''}
      className="relative z-10 w-full h-full flex flex-col bg-[var(--dojo-canvas)] wash:bg-transparent text-[var(--dojo-text)] overflow-hidden"
      style={{
        background: isWash
          ? 'radial-gradient(circle at 50% 48%, #F8F7F2 0%, #F3F1EA 58%, #ECE9E0 100%)'
          : 'radial-gradient(circle at 50% 48%, #0E1420 0%, #090D14 62%, #070A10 100%)',
      }}
    >
      {/* Unified Single-Row Top Bar — Identical height & rhythm across all 4 core training modes */}
      <header className="relative z-30 shrink-0 h-12 px-4 sm:px-6 border-b border-[var(--dojo-border)] bg-[var(--dojo-header)] wash:bg-[var(--dojo-header)]/88 backdrop-blur-md flex items-center justify-between gap-3">
        {/* Zone 1: Unified Home Return + 4-Mode Switcher */}
        <UnifiedTrainingNav
          activeMode="decomposition"
          onBackToHome={onBack}
          onSelectMode={(nextMode) => {
            if (onSwitchTrainingMode) onSwitchTrainingMode(nextMode);
            else if (nextMode !== 'decomposition') onBack();
          }}
        />

        {/* Zone 2: Clean Segmented Sub-Mode Tabs */}
        <nav
          aria-label={t('拆字學習階段')}
          className="inline-flex items-center p-0.5 rounded-lg bg-[var(--dojo-surface-inset)] border border-[var(--dojo-border)] shrink-0"
        >
          {(
            [
              { id: 'rules', label: '拆字四則' },
              { id: 'lookup', label: '查字拆碼' },
              { id: 'check', label: '通理自測' },
            ] as const
          ).map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  synth.playClick();
                  setTab(item.id);
                  setRuleDetailsOpen(false);
                }}
                className={`px-2.5 sm:px-3.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[var(--dojo-surface-2)] text-[var(--dojo-text-bright)] shadow-xs'
                    : 'text-[var(--dojo-text-sub)] hover:text-[var(--dojo-text)]'
                }`}
              >
                {t(item.label)}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Unified Minimal Right Controls (Settings Popover + Theme + Mute) */}
        <div className="flex items-center gap-1.5 shrink-0">
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                synth.playClick();
                setSettingsOpen((v) => !v);
                setRuleDetailsOpen(false);
              }}
              aria-expanded={settingsOpen}
              title={t('拆字訓練設定')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                settingsOpen
                  ? 'bg-[var(--dojo-surface-2)] border-[var(--dojo-border-strong)] text-[var(--dojo-text-bright)]'
                  : 'bg-[var(--dojo-surface)] hover:bg-[var(--dojo-surface-2)] border-[var(--dojo-border)] text-[var(--dojo-text-sub)] hover:text-[var(--dojo-text-bright)]'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">{t('設定')}</span>
            </button>

            {settingsOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setSettingsOpen(false)}
                />
                <div className="absolute right-0 mt-2 w-72 z-50 rounded-xl border border-[var(--dojo-border-strong)] bg-[var(--dojo-surface)] shadow-2xl p-3.5 flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[var(--dojo-text-bright)]">
                      {t('拆字訓練設定')}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSettingsOpen(false)}
                      aria-label={t('關閉設定')}
                      className="p-1 rounded text-[var(--dojo-text-muted)] hover:text-[var(--dojo-text-bright)] cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Alice Split Keyboard Toggle */}
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-[var(--dojo-text-sub)] inline-flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5 text-[var(--dojo-ochre)]" />
                      <span>{t('兩側 Alice 鍵盤景深')}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        synth.playClick();
                        setShowAliceKeyboard((v) => !v);
                      }}
                      className={`px-2.5 py-1 text-[11px] font-medium rounded-md border transition-colors cursor-pointer ${
                        showAliceKeyboard
                          ? 'bg-[var(--dojo-pine-wash)] border-[var(--dojo-pine)]/45 text-[var(--dojo-pine-text)]'
                          : 'bg-[var(--dojo-surface-inset)] border-[var(--dojo-border)] text-[var(--dojo-text-sub)]'
                      }`}
                    >
                      {t(showAliceKeyboard ? '已開啟' : '已隱藏')}
                    </button>
                  </div>

                  {/* Keystroke Cloud Toggle */}
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-[var(--dojo-text-sub)]">
                      {t('擊鍵宮殿雲圖重合')}
                    </span>
                    <KeystrokeCloudToggle compact />
                  </div>

                  {/* Script Filter */}
                  <div className="flex flex-col gap-1.5 pt-2 border-t border-[var(--dojo-border)]">
                    <span className="text-[11px] text-[var(--dojo-text-muted)]">
                      {t('出題繁簡字集')}
                    </span>
                    <div
                      role="group"
                      aria-label={t('切換繁簡顯示')}
                      className="grid grid-cols-3 gap-1 p-0.5 rounded-lg border border-[var(--dojo-border)] bg-[var(--dojo-surface-inset)]"
                    >
                      {SCRIPT_MODE_OPTIONS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            synth.playClick();
                            onChangeScriptMode(opt.id);
                          }}
                          className={`py-1 text-[11px] font-medium rounded transition-colors cursor-pointer ${
                            scriptMode === opt.id
                              ? 'bg-[var(--dojo-surface-2)] text-[var(--dojo-text-bright)]'
                              : 'text-[var(--dojo-text-muted)] hover:text-[var(--dojo-text)]'
                          }`}
                        >
                          {t(opt.short)}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>

          <div
            role="group"
            aria-label={t('切換視覺色調')}
            className="hidden sm:inline-flex items-center p-0.5 rounded-lg border border-[var(--dojo-border)] bg-[var(--dojo-surface)]"
          >
            {THEME_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeThemeMode(opt.id)}
                className={`px-2 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                  themeMode === opt.id
                    ? 'bg-[var(--dojo-surface-2)] text-[var(--dojo-text-bright)]'
                    : 'text-[var(--dojo-text-muted)] hover:text-[var(--dojo-text)]'
                }`}
              >
                {t(opt.short)}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onToggleMute}
            title={t(muted ? '按鍵音效：已關閉' : '按鍵音效：已開啟')}
            aria-label={t(muted ? '開啟按鍵音效' : '關閉按鍵音效')}
            className="w-8 h-8 flex items-center justify-center rounded-lg border border-[var(--dojo-border)] bg-[var(--dojo-surface)] hover:bg-[var(--dojo-surface-2)] text-[var(--dojo-text-sub)] hover:text-[var(--dojo-text-bright)] transition-colors cursor-pointer"
          >
            {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </header>

      {/* ==================== FULL-VIEWPORT OPEN ZEN STAGE (Matches 宫殿反射) ==================== */}
      <main className="relative flex-1 min-h-0 w-full flex flex-col items-center justify-between overflow-hidden px-4 sm:px-6 py-3">
        {/* Layer 0: Flanking Alice Ergonomic Split Keyboard Backdrop */}
        {showAliceKeyboard && (
          <div className="hidden lg:block absolute inset-0 z-0 pointer-events-none opacity-90">
            <BlurredKeyboardBackdrop
              scheme={scheme}
              mastery={mastery}
              strikeEvent={aliceStrike}
              hintKey={aliceHintKey}
              compact
              centerSanctuaryWidth="clamp(330px, 34vw, 440px)"
              hideLegend
            />
          </div>
        )}

        {/* Layer 1 (Top-Center Quiet Context Ribbon — zero heavy boxed walls) */}
        <div className="relative z-20 w-full max-w-2xl flex flex-col items-center gap-2 pt-0.5">
          {tab === 'rules' && (
            <>
              <div className="flex flex-wrap items-center justify-center gap-1.5">
                {RULE_SPECS.map((rule, idx) => {
                  const isActive = rule.id === activeRuleId;
                  const shortTitle =
                    idx === 0
                      ? '一·筆順取根'
                      : idx === 1
                        ? '二·取大優先'
                        : idx === 2
                          ? '三·四碼封頂'
                          : '四·高頻簡碼';
                  return (
                    <button
                      key={rule.id}
                      type="button"
                      onClick={() => handleSelectRule(rule)}
                      className={`px-2.5 py-1 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer backdrop-blur-xs ${
                        isActive
                          ? 'bg-[var(--dojo-surface-2)]/95 border-[var(--dojo-ochre)]/55 text-[var(--dojo-text-bright)]'
                          : 'bg-[var(--dojo-surface)]/70 hover:bg-[var(--dojo-surface-2)]/85 border-[var(--dojo-border)] text-[var(--dojo-text-sub)] hover:text-[var(--dojo-text)]'
                      }`}
                    >
                      {t(shortTitle)}
                    </button>
                  );
                })}

                <div className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      synth.playClick();
                      setRuleDetailsOpen((v) => !v);
                    }}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer backdrop-blur-xs ${
                      ruleDetailsOpen
                        ? 'bg-[var(--dojo-ochre-wash)] border-[var(--dojo-ochre)]/55 text-[var(--dojo-text-bright)]'
                        : 'bg-[var(--dojo-surface)]/70 hover:bg-[var(--dojo-surface-2)]/85 border-[var(--dojo-border)] text-[var(--dojo-text-sub)] hover:text-[var(--dojo-text)]'
                    }`}
                  >
                    <BookOpen className="w-3.5 h-3.5 text-[var(--dojo-ochre)]" />
                    <span>{t('規則詳解')}</span>
                  </button>

                  {ruleDetailsOpen && (
                    <>
                      <div
                        className="fixed inset-0 z-30"
                        onClick={() => setRuleDetailsOpen(false)}
                      />
                      <div className="absolute left-1/2 -translate-x-1/2 mt-2 w-80 sm:w-96 z-40 rounded-xl border border-[var(--dojo-border-strong)] bg-[var(--dojo-surface)]/98 shadow-2xl p-4 text-left backdrop-blur-md">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-[11px] font-mono-tabular text-[var(--dojo-ochre)]">
                              {t(activeRule.indexLabel)} · {t(activeRule.formula)}
                            </div>
                            <h3 className="mt-0.5 font-display text-base font-bold text-[var(--dojo-text-bright)]">
                              {t(activeRule.title)}
                            </h3>
                          </div>
                          <button
                            type="button"
                            onClick={() => setRuleDetailsOpen(false)}
                            aria-label={t('關閉詳解')}
                            className="p-1 rounded text-[var(--dojo-text-muted)] hover:text-[var(--dojo-text-bright)] cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <p className="mt-2 text-xs leading-relaxed text-[var(--dojo-text-sub)]">
                          {t(activeRule.summary)}
                        </p>
                        <ul className="mt-2.5 pt-2.5 border-t border-[var(--dojo-border)] space-y-1.5">
                          {activeRule.bullets.map((b, i) => (
                            <li
                              key={i}
                              className="text-xs leading-relaxed text-[var(--dojo-text)] flex items-start gap-2"
                            >
                              <span
                                aria-hidden="true"
                                className="mt-1.5 w-1 h-1 rounded-full bg-[var(--dojo-ochre)] shrink-0"
                              />
                              <span>{t(b)}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* Centered Sample Character Selector + Quiet Formula Line */}
              <div className="flex flex-wrap items-center justify-center gap-1.5">
                {activeRule.samples.map((ch) => {
                  const active = activeEntry?.char === ch;
                  return (
                    <button
                      key={ch}
                      type="button"
                      onClick={() => selectCharacter(ch)}
                      className={`w-8 h-8 rounded-lg border font-display text-sm font-bold transition-all cursor-pointer backdrop-blur-xs ${
                        active
                          ? 'bg-[var(--dojo-crimson)] border-[var(--dojo-crimson)] text-white shadow-xs'
                          : 'bg-[var(--dojo-surface)]/70 hover:bg-[var(--dojo-surface-2)] border-[var(--dojo-border)] text-[var(--dojo-text)]'
                      }`}
                    >
                      {ch}
                    </button>
                  );
                })}

                {activeEntry?.shortCode && activeRuleId !== 'short' && (
                  <button
                    type="button"
                    onClick={() => setUseShortPractice((v) => !v)}
                    className={`ml-1 px-2.5 py-1 text-[11px] rounded-lg border transition-colors whitespace-nowrap cursor-pointer backdrop-blur-xs ${
                      useShortPractice
                        ? 'bg-[var(--dojo-pine-wash)] border-[var(--dojo-pine)]/45 text-[var(--dojo-pine-text)]'
                        : 'bg-[var(--dojo-surface)]/70 border-[var(--dojo-border)] text-[var(--dojo-text-sub)] hover:text-[var(--dojo-text)]'
                    }`}
                  >
                    {t(
                      useShortPractice
                        ? `簡碼 (${activeEntry.shortCode.toUpperCase()})`
                        : `切簡碼 (${activeEntry.shortCode.toUpperCase()})`
                    )}
                  </button>
                )}
              </div>
            </>
          )}

          {tab === 'lookup' && (
            <>
              {/* Centered Compact Search Input + Quick Presets */}
              <div className="w-full max-w-md flex flex-col items-center gap-1.5">
                <div className="relative w-full flex items-center">
                  <Search className="w-3.5 h-3.5 text-[var(--dojo-text-muted)] absolute left-3 pointer-events-none" />
                  <input
                    ref={searchInputRef}
                    id="lingming-lookup-input"
                    type="text"
                    value={lookupQuery}
                    onChange={(e) => {
                      const val = e.target.value;
                      setLookupQuery(val);
                      const firstMatch = Array.from(val).find(
                        (ch) => /[\u4e00-\u9fff]/.test(ch) && lexicon.has(ch)
                      );
                      if (firstMatch) {
                        setSelectedChar(firstMatch);
                        setTyped('');
                        setErrorCue(null);
                      }
                    }}
                    placeholder={t(`輸入或貼上漢字查拆碼（內建 ${lexicon.size} 字）…`)}
                    className="w-full pl-8 pr-8 py-1.5 text-xs rounded-lg border border-[var(--dojo-border-strong)] bg-[var(--dojo-surface)]/85 backdrop-blur-sm text-[var(--dojo-text-bright)] placeholder:text-[var(--dojo-text-muted)] focus:outline-none focus:border-[var(--dojo-ochre)]"
                  />
                  {lookupQuery && (
                    <button
                      type="button"
                      onClick={() => setLookupQuery('')}
                      aria-label={t('清空輸入')}
                      className="absolute right-2 p-1 text-[var(--dojo-text-muted)] hover:text-[var(--dojo-text-bright)] cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  {QUICK_LOOKUP_GROUPS.map((grp) => {
                    const active = quickGroupId === grp.id;
                    return (
                      <button
                        key={grp.id}
                        type="button"
                        onClick={() => {
                          synth.playClick();
                          setQuickGroupId(grp.id);
                          setLookupQuery(grp.chars.join(''));
                          const firstValid = grp.chars.find((c) => lexicon.has(c));
                          if (firstValid) selectCharacter(firstValid);
                          searchInputRef.current?.blur();
                        }}
                        className={`px-2 py-0.5 text-[11px] rounded-md border transition-colors cursor-pointer backdrop-blur-xs ${
                          active
                            ? 'bg-[var(--dojo-ochre-wash)] border-[var(--dojo-ochre)]/50 text-[var(--dojo-text-bright)]'
                            : 'bg-[var(--dojo-surface)]/65 border-[var(--dojo-border)] text-[var(--dojo-text-sub)] hover:text-[var(--dojo-text)]'
                        }`}
                      >
                        {t(grp.label)}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Centered Clickable Result Character Strip */}
              <div className="flex flex-wrap items-center justify-center gap-1.5 max-w-xl">
                {lookupChars.slice(0, 14).map((ch) => {
                  const item = lexicon.get(ch);
                  const isSel = selectedChar === ch;
                  if (!item) {
                    return (
                      <span
                        key={ch}
                        title={t('未收錄於精簡詞表')}
                        className="px-2 py-1 rounded-lg border border-dashed border-[var(--dojo-border)] text-xs font-display text-[var(--dojo-text-muted)] opacity-55"
                      >
                        {ch}
                      </span>
                    );
                  }
                  return (
                    <button
                      key={ch}
                      type="button"
                      onClick={() => {
                        selectCharacter(ch);
                        searchInputRef.current?.blur();
                      }}
                      className={`inline-flex items-baseline gap-1 px-2.5 py-1 rounded-lg border transition-all cursor-pointer backdrop-blur-xs ${
                        isSel
                          ? 'bg-[var(--dojo-crimson)] border-[var(--dojo-crimson)] text-white shadow-xs'
                          : 'bg-[var(--dojo-surface)]/75 hover:bg-[var(--dojo-surface-2)] border-[var(--dojo-border)] text-[var(--dojo-text)]'
                      }`}
                    >
                      <span className="font-display text-sm font-bold">{item.char}</span>
                      <span
                        className={`font-mono-tabular text-[10px] uppercase ${
                          isSel ? 'text-white/85' : 'text-[var(--dojo-ochre)]'
                        }`}
                      >
                        {item.shortCode ?? item.code}
                      </span>
                    </button>
                  );
                })}
                {activeEntry?.shortCode && (
                  <button
                    type="button"
                    onClick={() => {
                      setUseShortPractice((v) => !v);
                      searchInputRef.current?.blur();
                    }}
                    className={`px-2 py-1 text-[11px] rounded-lg border transition-colors whitespace-nowrap cursor-pointer backdrop-blur-xs ${
                      useShortPractice
                        ? 'bg-[var(--dojo-pine-wash)] border-[var(--dojo-pine)]/45 text-[var(--dojo-pine-text)]'
                        : 'bg-[var(--dojo-surface)]/70 border-[var(--dojo-border)] text-[var(--dojo-text-sub)]'
                    }`}
                  >
                    {t(
                      useShortPractice
                        ? `簡碼 (${activeEntry.shortCode.toUpperCase()})`
                        : `切簡碼 (${activeEntry.shortCode.toUpperCase()})`
                    )}
                  </button>
                )}
              </div>
            </>
          )}

          {tab === 'check' && (
            <div className="flex flex-wrap items-center justify-center gap-2.5 text-xs">
              <span className="font-mono-tabular text-[var(--dojo-text-sub)]">
                {t('第')} {checkIdx + 1} / {checkDeck.length} {t('字')}
                <span className="mx-1.5 opacity-40">·</span>
                {t('已順過')} {checkClearedCount} {t('字')}
              </span>
              <button
                type="button"
                onClick={() => {
                  synth.playClick();
                  setCheckReveal((v) => !v);
                }}
                className={`px-2.5 py-1 text-xs font-medium rounded-lg border transition-colors cursor-pointer backdrop-blur-xs ${
                  checkReveal
                    ? 'bg-[var(--dojo-ochre-wash)] border-[var(--dojo-ochre)] text-[var(--dojo-text-bright)]'
                    : 'bg-[var(--dojo-surface)]/75 hover:bg-[var(--dojo-surface-2)] border-[var(--dojo-border)] text-[var(--dojo-text-sub)]'
                }`}
              >
                {t(checkReveal ? '收起拆法 (Tab)' : '閃視彩墨拆法 (Tab)')}
              </button>
              <button
                type="button"
                onClick={() => {
                  synth.playClick();
                  buildNewCheckDeck();
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-lg border border-[var(--dojo-border)] bg-[var(--dojo-surface)]/75 hover:bg-[var(--dojo-surface-2)] text-[var(--dojo-text-sub)] hover:text-[var(--dojo-text-bright)] transition-colors cursor-pointer backdrop-blur-xs"
              >
                <RotateCcw className="w-3 h-3" />
                <span>{t('換一組 12 字')}</span>
              </button>
            </div>
          )}
        </div>

        {/* Layer 2 (DEAD-CENTER FOCAL SANCTUARY — 50% X, 50% Y across ALL 3 tabs) */}
        {activeEntry && (
          <div className="relative z-20 flex-1 w-full flex flex-col items-center justify-center">
            {/* Dedicated dead-center glyph anchor so KeystrokePalaceCloud locks 100% onto the Hanzi */}
            <div
              data-decomp-target-anchor={tab}
              className="relative flex items-center justify-center w-40 h-40"
            >
              <KeystrokePalaceCloud
                pulse={pulse}
                visible={visible}
                scriptMode={scriptMode}
                placement="coincident"
                boxPx={340}
                className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-10"
              />

              <div
                className={`relative z-20 flex items-center justify-center transition-transform duration-150 ${
                  completedFlash ? 'scale-105' : 'scale-100'
                }`}
              >
                {showColoredGlyph ? (
                  <ColorSplitGlyph
                    char={activeEntry.char}
                    strokes={activeEntry.strokes!}
                    strokeRootIndices={activeEntry.strokeRootIndices}
                    themeMode={themeMode}
                    colorMix={1}
                    sizeClass="w-36 h-36"
                  />
                ) : (
                  <div className="font-display text-[112px] leading-none font-bold text-[var(--dojo-text-bright)] select-none">
                    {activeEntry.char}
                  </div>
                )}
              </div>
            </div>

            {/* Centered Keystroke Input Slots */}
            <div className="relative z-20 mt-4 flex items-center justify-center gap-2">
              {Array.from(targetCode).map((expectedChar, idx) => {
                const isFilled = idx < typed.length;
                const isNext = idx === typed.length;
                const role = roleTags[idx] ?? 'da';
                const hideLetter = tab === 'check' && !checkReveal && !isFilled;
                return (
                  <div key={idx} className="flex flex-col items-center gap-1">
                    <div
                      className={`w-11 h-12 rounded-lg border flex items-center justify-center font-mono-tabular text-lg font-bold uppercase transition-colors backdrop-blur-xs ${
                        isFilled
                          ? 'bg-[var(--dojo-pine-wash)] border-[var(--dojo-pine)] text-[var(--dojo-pine-text)]'
                          : isNext && errorCue
                            ? 'bg-[var(--dojo-crimson-wash)] border-[var(--dojo-crimson)] text-[var(--dojo-crimson-text)]'
                            : isNext
                              ? 'bg-[var(--dojo-surface-2)]/95 border-[var(--dojo-ochre)] text-[var(--dojo-text-bright)]'
                              : 'bg-[var(--dojo-surface-inset)]/80 border-[var(--dojo-border)] text-[var(--dojo-text-sub)]'
                      }`}
                    >
                      {isFilled ? typed[idx] : hideLetter ? '·' : expectedChar}
                    </div>
                    {tab !== 'check' && (
                      <span className="text-[10px] text-[var(--dojo-text-muted)] whitespace-nowrap">
                        {renderRoleLabel(role, t)}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Quiet Status Cue */}
            <div className="relative z-20 h-5 mt-2 text-xs flex items-center justify-center">
              {completedFlash ? (
                <span className="text-[var(--dojo-pine-text)] font-medium">
                  {t(tab === 'check' ? '落筆成形' : '成字順暢')}
                </span>
              ) : errorCue ? (
                <span className="text-[var(--dojo-crimson-text)]">{errorCue}</span>
              ) : imeWarning ? (
                <span className="text-[var(--dojo-ochre)]">
                  {t('請將系統輸入法切換至英文狀態直敲字根')}
                </span>
              ) : (
                <span className="text-[var(--dojo-text-muted)]">
                  {t(
                    tab === 'check'
                      ? '依拆字直覺盲敲全碼 · 卡殼按 Tab 閃看彩墨拆法'
                      : tab === 'rules'
                        ? activeRule.formula
                        : '直接敲擊上方字根鍵，宮殿雲圖將重合目標顯影'
                  )}
                </span>
              )}
            </div>

            {/* Centered Root-by-Root Decomposition Equation (Floats cleanly beneath slots) */}
            <div className="relative z-20 mt-3 min-h-[58px] flex flex-col items-center justify-center gap-1.5">
              {showEquation && (
                <>
                  <div className="flex flex-wrap items-center justify-center gap-1.5">
                    {activeEntry.roots.map((rootChar, idx) => {
                      const rc = activeEntry.rootCodes[idx] || '';
                      const sp = spans[idx];
                      const chamberKey = rc[0] || '';
                      const color = rootGlyphTextColor(idx);
                      return (
                        <React.Fragment key={`${rootChar}-${idx}`}>
                          {idx > 0 && (
                            <span
                              aria-hidden="true"
                              className="text-xs font-mono-tabular text-[var(--dojo-text-muted)] opacity-55"
                            >
                              +
                            </span>
                          )}
                          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[var(--dojo-border)]/80 bg-[var(--dojo-surface)]/75 backdrop-blur-xs">
                            <RadicalSymbol
                              glyph={rootChar}
                              style={{ color }}
                              className="text-lg font-bold"
                            />
                            <div className="text-xs font-mono-tabular">
                              <span className="text-[var(--dojo-text-sub)] uppercase">
                                {chamberKey}
                                {LINGMING_CHAMBER_BY_KEY[chamberKey]
                                  ? `(${LINGMING_CHAMBER_BY_KEY[chamberKey].primaryAnchor})`
                                  : ''}
                              </span>
                              {rc ? (
                                <>
                                  <span className="mx-1 text-[var(--dojo-text-muted)]">·</span>
                                  <span className="uppercase">
                                    {Array.from(rc).map((l, li) => {
                                      const taken =
                                        sp && li >= sp.matchStart && li < sp.matchEnd;
                                      return (
                                        <span
                                          key={li}
                                          className={
                                            taken
                                              ? 'font-bold text-[var(--dojo-text-bright)] underline decoration-[var(--dojo-ochre)] underline-offset-2'
                                              : 'text-[var(--dojo-text-muted)]'
                                          }
                                        >
                                          {l}
                                        </span>
                                      );
                                    })}
                                  </span>
                                </>
                              ) : null}
                            </div>
                          </div>
                        </React.Fragment>
                      );
                    })}
                  </div>

                  <div className="text-[11px] font-mono-tabular text-[var(--dojo-text-muted)] whitespace-nowrap">
                    {t('全碼')}{' '}
                    <span className="font-bold uppercase text-[var(--dojo-text-bright)]">
                      {activeEntry.code}
                    </span>
                    {activeEntry.shortCode && (
                      <>
                        <span className="mx-1.5 opacity-40">·</span>
                        {t('簡碼')}{' '}
                        <span className="font-bold uppercase text-[var(--dojo-pine-text)]">
                          {activeEntry.shortCode}
                        </span>
                      </>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* Layer 3: Quiet Bottom Strip */}
        <footer className="relative z-20 w-full flex items-center justify-between gap-3 text-[11px] text-[var(--dojo-text-muted)] pt-1">
          <span className="hidden sm:inline font-mono-tabular">
            {t('Space 重置 · Backspace 退格 · Esc 返回首頁')}
          </span>
          <span className="sm:hidden font-mono-tabular">{t('Esc 返回首頁')}</span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                synth.playClick();
                onOpenDrillStudio();
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[var(--dojo-border)] bg-[var(--dojo-surface)]/75 hover:bg-[var(--dojo-surface-2)] text-[var(--dojo-text-sub)] hover:text-[var(--dojo-text-bright)] transition-colors cursor-pointer"
            >
              <Flame className="w-3 h-3 text-[var(--dojo-ochre)]" />
              <span>{t('彩墨實戰短文')}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                synth.playClick();
                onOpenHuangtingDojo();
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[var(--dojo-ochre)]/35 bg-[var(--dojo-surface)]/75 hover:bg-[var(--dojo-ochre-wash)] text-[var(--dojo-text)] hover:text-[var(--dojo-text-bright)] transition-colors cursor-pointer"
            >
              <ScrollText className="w-3 h-3 text-[var(--dojo-ochre)]" />
              <span>{t('靜心抄經')}</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>
        </footer>
      </main>
    </div>
  );
};
