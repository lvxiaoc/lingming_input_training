import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  Copy,
  Download,
  Keyboard,
  RotateCcw,
  Search,
} from 'lucide-react';
import { synth } from '../audio/synth';
import { HUANGTING_CHAR_MAP } from '../data/huangtingjing';
import {
  loadUserHuangtingOverrides,
  resolveHuangtingCharInfo,
} from '../data/huangtingOverrides';
import { encodeLingmingRoots } from '../data/lingming';
import { LINGMING_SHORT_CODES } from '../data/lingmingShortCodes';
import { EIGHT_FINGERS } from '../data/motorMotifTaxonomy';
import {
  computeThreeWayBenchmark,
  encodeMirrorFlowRoots,
  formatTranslationArrow,
  generateRimeMirrorFlowDictYaml,
  generateRimeMirrorFlowSchemaYaml,
  getCleanRollsForKey,
  getMirrorFlowRadical,
  getMirrorFlowRadicalsBySlot,
  getMirrorFlowShortCodes,
  getMirrorKeyVector,
  MIRROR_ALL_24_KEYS_SET,
  MIRROR_FLOW_SANDBOX_PRESETS,
  MIRROR_FLOW_SLOTS,
  MIRROR_LEFT_KEYS_SET,
  MirrorFlowPattern,
  MirrorFlowRadicalInfo,
  simulateMirrorFlowStream,
} from '../data/mirrorFlowScheme';
import {
  BENCHMARK_SCOPE_OPTIONS,
  BenchmarkScopeId,
  encodeSomaticA2Roots,
  getSomaticCorpus,
  getYuhaoCharRoots,
} from '../data/somaticA2Scheme';
import { ThemeMode } from '../data/theme';
import { useUiText } from '../data/uiScript';
import { XRAY_HANZI_BY_CHAR } from '../data/xrayHanziData';
import { ColorSplitGlyph, getRootColor, RadicalSymbol } from './ColorSplitGlyph';
import { T12ManualModal } from './T12ManualModal';
import { T12PracticeDojo } from './T12PracticeDojo';

export type MirrorFlowSubTab = 'palace' | 'practice' | 'benchmark_decomp' | 'sandbox';

export interface MirrorFlowStudioProps {
  themeMode: ThemeMode;
  activeTab?: MirrorFlowSubTab;
  onTabChange?: (tab: MirrorFlowSubTab) => void;
}

type StudioSubTab = MirrorFlowSubTab;
type PalaceHandView = 'both' | 'left_rolls' | 'right_rolls';

// Exact 5x3 translational canvas halves (Right = Left shifted +5 columns)
const TRANSLATED_LEFT_ROWS: string[][] = [
  ['q', 'w', 'e', 'r', 't'],
  ['a', 's', 'd', 'f', 'g'],
  ['z', 'x', 'c', 'v', 'b'],
];

const TRANSLATED_RIGHT_ROWS: string[][] = [
  ['y', 'u', 'i', 'o', 'p'],
  ['h', 'j', 'k', 'l', ';'],
  ['n', 'm', ',', '.', '/'],
];

const RETIRED_KEYS = new Set<string>(['z', 'x', 'b', ',', '.', '/']);

const SLOT_GROUPS: Array<{ title: string; subtitle: string; slots: number[] }> = [
  { title: '上排 5 槽（Q–T → Y–P）', subtitle: '畫布上方 5 列完整向右平移', slots: [0, 1, 2, 3, 4] },
  { title: '中排 5 槽（A–G → H–;）', subtitle: '中排基準全滿 5 列，D→K 居幾何正心', slots: [5, 6, 7, 8, 9] },
  { title: '下排 2 槽（C–V → N–M）', subtitle: '保留 ,/. 標點同時淘汰 Z/X 小指負擔', slots: [10, 11] },
];

interface CuratedMirrorExemplar {
  char: string;
  group: MirrorFlowPattern;
  note: string;
}

const CURATED_MIRROR_EXEMPLARS: CuratedMirrorExemplar[] = [
  // 1-root ROLL_3_SOLO (3 keys zero-collision solo + 2-key short)
  { char: '日', group: 'ROLL_3_SOLO', note: '獨體全碼 3 鍵零重碼（175 獨體 0 撞車），同時享有高頻 2 鍵滾指二簡！' },
  { char: '月', group: 'ROLL_3_SOLO', note: '獨體全碼 3 鍵「起手→異手補拍→同手平移滾指」，高頻可 2 鍵直出。' },
  { char: '心', group: 'ROLL_3_SOLO', note: '升級 3 鍵獨體後徹底與「方」分離，盲打寫作絕不跳選重！' },
  { char: '自', group: 'ROLL_3_SOLO', note: '與「火」完全分流零重碼，同時保留高頻 2 鍵極速二簡。' },
  // 2-root ALT_ROLL_2R (4 keys: L -> R -> L -> L')
  { char: '明', group: 'ALT_ROLL_2R', note: '日與月形成左右平移接力，尾拍按同一畫布方向滾指收筆自動上屏。' },
  { char: '灵', group: 'ALT_ROLL_2R', note: '彐與火全程 0 同指 0 剪刀，最後一拍同手平移滾指瞬間截斷。' },
  { char: '好', group: 'ALT_ROLL_2R', note: '女與子全碼 4 鍵無重碼，日常寫作亦享有 2 鍵或 3 鍵滾指簡碼。' },
  { char: '和', group: 'ALT_ROLL_2R', note: '禾口雙根結構，左右手在完全相同的平移畫布上來回接力。' },
  // 3-root ALT_ROLL_3R (4 keys: L -> R -> L -> L')
  { char: '清', group: 'ALT_ROLL_3R', note: '氵、青上、月三拍左右交替，末根月按平移方向輕滾一拍上屏。' },
  { char: '你', group: 'ALT_ROLL_3R', note: '三部首各取平移畫布第 1 碼，高頻字更直接享有 2 鍵滾指二簡。' },
  { char: '但', group: 'ALT_ROLL_3R', note: '亻、日、一前三拍左右交替拼根，第 4 拍同手滾指無空格斷字。' },
  { char: '格', group: 'ALT_ROLL_3R', note: '木、夊、口三根交替展開，尾拍平移方向在左右手 100% 一致。' },
  // 4+ root ALT_4 (4 keys pure alternation: L -> R -> L -> R)
  { char: '说', group: 'ALT_4', note: '讠、丷、口、儿四根嚴格左右交替 4 拍滿碼直出，連尾碼都不用！' },
  { char: '笔', group: 'ALT_4', note: '多部件字只需跟隨四拍左右交替，滿 4 鍵即刻盲打上屏。' },
  { char: '得', group: 'ALT_4', note: '彳、日、一、寸在 41,472 個四根碼位中零撞車，全程 0 同指。' },
  { char: '影', group: 'ALT_4', note: '首二三末直取平移槽第 1 碼，雙手如鐘擺來回零遲滯。' },
];

const PATTERN_LABELS: Record<MirrorFlowPattern, string> = {
  ROLL_3_SOLO: '1 根獨體 · 3 鍵零重碼',
  ALT_ROLL_2R: '2 根結構 · 交替收滾 4 鍵',
  ALT_ROLL_3R: '3 根結構 · 交替收滾 4 鍵',
  ALT_4: '4+ 根結構 · 左右全交替 4 鍵',
};

function triggerTextDownload(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/yaml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function getFingerShortLabel(key: string): string {
  const vec = getMirrorKeyVector(key);
  if (!vec) return '';
  return EIGHT_FINGERS.find((f) => f.id === vec.fingerId)?.shortLabel ?? '';
}

function getTransitionLabel(tr: 'start' | 'alt' | 'roll_right' | 'roll_left', arrow: string): string {
  switch (tr) {
    case 'start':
      return '起手落位';
    case 'alt':
      return '異手交替續寫';
    case 'roll_right':
      return `同手平移滾指 (${arrow}) 斷字`;
    case 'roll_left':
      return `同手平移滾指 (${arrow}) 斷字`;
  }
}

export const MirrorFlowStudio: React.FC<MirrorFlowStudioProps> = ({
  themeMode,
  activeTab,
  onTabChange,
}) => {
  const t = useUiText();

  const [internalSubTab, setInternalSubTab] = useState<StudioSubTab>('palace');
  const subTab = activeTab ?? internalSubTab;
  const setSubTab = (next: StudioSubTab) => {
    setInternalSubTab(next);
    onTabChange?.(next);
  };
  const [selectedSlot, setSelectedSlot] = useState<number>(7); // Default to D->K geometric center!
  const [palaceHandView, setPalaceHandView] = useState<PalaceHandView>('both');

  // Benchmark + Color-Ink Inspector state
  const [scopeId, setScopeId] = useState<BenchmarkScopeId>('simp_4651');
  const [selectedChar, setSelectedChar] = useState<string>('日');
  const [charSearch, setCharSearch] = useState<string>('');
  const [hoveredRootIdx, setHoveredRootIdx] = useState<number | null>(null);

  // Sandbox + Rime state
  const [activePresetId, setActivePresetId] = useState<string>(MIRROR_FLOW_SANDBOX_PRESETS[2].id);
  const [rawStream, setRawStream] = useState<string>('');
  const [includeTradInRime, setIncludeTradInRime] = useState<boolean>(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [manualOpen, setManualOpen] = useState<boolean>(false);

  // Lookup maps
  const slotByKey = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of MIRROR_FLOW_SLOTS) {
      map.set(s.leftKey, s.slot);
      map.set(s.rightKey, s.slot);
    }
    return map;
  }, []);

  const shortCodes = useMemo(() => getMirrorFlowShortCodes(), []);
  const shortCodeByChar = useMemo(
    () => new Map(shortCodes.map((s) => [s.char, s])),
    [shortCodes]
  );

  const shortEntryByChar = useMemo(
    () => new Map(LINGMING_SHORT_CODES.map((s) => [s.char, s])),
    []
  );
  const userHtOverrides = useMemo(() => loadUserHuangtingOverrides(), []);

  // Example char index by radical for quick jump from Palace to Color-Ink Inspector
  const exampleCharByRoot = useMemo(() => {
    const map = new Map<string, string>();
    const corpus = getSomaticCorpus(false).slice().sort((a, b) => a.rank - b.rank);
    for (const entry of corpus) {
      for (const r of entry.roots) {
        if (!map.has(r)) {
          map.set(r, entry.char);
        }
      }
    }
    return map;
  }, []);

  const activeSlotSpec = MIRROR_FLOW_SLOTS[selectedSlot] ?? MIRROR_FLOW_SLOTS[7];
  const activeSlotRadicals = useMemo(
    () => getMirrorFlowRadicalsBySlot(selectedSlot),
    [selectedSlot]
  );
  const leftStartRadicals = useMemo(
    () => activeSlotRadicals.filter((r) => r.startHand === 'L'),
    [activeSlotRadicals]
  );
  const rightStartRadicals = useMemo(
    () => activeSlotRadicals.filter((r) => r.startHand === 'R'),
    [activeSlotRadicals]
  );

  const leftCleanRolls = useMemo(
    () => new Set(getCleanRollsForKey(activeSlotSpec.leftKey)),
    [activeSlotSpec.leftKey]
  );
  const rightCleanRolls = useMemo(
    () => new Set(getCleanRollsForKey(activeSlotSpec.rightKey)),
    [activeSlotSpec.rightKey]
  );

  // 3-way benchmark
  const benchmark = useMemo(() => computeThreeWayBenchmark(scopeId), [scopeId]);
  const activeScopeMeta = useMemo(
    () => BENCHMARK_SCOPE_OPTIONS.find((s) => s.id === scopeId) ?? BENCHMARK_SCOPE_OPTIONS[1],
    [scopeId]
  );

  // Resolve Color-Ink + T12 / A2 / Lingming breakdown for selectedChar
  const charInspection = useMemo(() => {
    const ch = selectedChar;
    const roots = getYuhaoCharRoots(ch) ?? [];
    const mf = roots.length > 0 ? encodeMirrorFlowRoots(roots) : null;
    const a2 = roots.length > 0 ? encodeSomaticA2Roots(roots) : null;
    const lm = roots.length > 0 ? encodeLingmingRoots(roots) : null;
    const sc = shortCodeByChar.get(ch) ?? null;

    let strokes: string[] | undefined;
    let strokeRootIndices: number[] | undefined;

    const lsc = shortEntryByChar.get(ch);
    if (lsc?.strokes?.length) {
      strokes = lsc.strokes;
      strokeRootIndices = lsc.strokeRootIndices;
    } else {
      const xray = XRAY_HANZI_BY_CHAR.get(ch);
      if (xray?.strokes?.length) {
        strokes = xray.strokes;
        strokeRootIndices = xray.strokes.map((_, sIdx) =>
          xray.targets.findIndex((tg) => tg.strokeIndices.includes(sIdx))
        );
      } else if (HUANGTING_CHAR_MAP[ch]) {
        const resolved = resolveHuangtingCharInfo(ch, userHtOverrides);
        if (resolved?.strokes?.length) {
          strokes = resolved.strokes;
          strokeRootIndices = resolved.strokeRootIndices;
        }
      }
    }

    const rootInfos: Array<{ root: string; info: MirrorFlowRadicalInfo | null }> = roots.map((r) => ({
      root: r,
      info: getMirrorFlowRadical(r),
    }));

    return { char: ch, roots, rootInfos, mf, a2, lm, shortItem: sc, strokes, strokeRootIndices };
  }, [selectedChar, shortCodeByChar, shortEntryByChar, userHtOverrides]);

  // Sandbox preset breakdown & live decode
  const activePreset = useMemo(
    () =>
      MIRROR_FLOW_SANDBOX_PRESETS.find((p) => p.id === activePresetId) ??
      MIRROR_FLOW_SANDBOX_PRESETS[0],
    [activePresetId]
  );

  const activePresetItems = useMemo(() => {
    return Array.from(activePreset.text).map((ch) => {
      const roots = getYuhaoCharRoots(ch) ?? [];
      const mf = encodeMirrorFlowRoots(roots);
      const sc = shortCodeByChar.get(ch) ?? null;
      return {
        char: ch,
        roots,
        fullCode: mf.code,
        shortCode: sc?.shortCode ?? null,
        shortLevel: sc?.level ?? null,
        pattern: mf.pattern,
      };
    });
  }, [activePreset, shortCodeByChar]);

  const presetFullStream = useMemo(
    () => activePresetItems.map((it) => it.fullCode).join(''),
    [activePresetItems]
  );
  const presetShortStream = useMemo(
    () => activePresetItems.map((it) => it.shortCode ?? it.fullCode).join(''),
    [activePresetItems]
  );

  const streamResult = useMemo(() => simulateMirrorFlowStream(rawStream), [rawStream]);

  const rimeRegex = useMemo(() => {
    const L = 'qwertasdfgcv';
    const R = 'yuiophjkl;nm';
    const ALL = `${L}${R}`;
    return `^[${L}]{2}$|^[${R}]{2}$|^[${L}][${R}]{2}$|^[${R}][${L}]{2}$|^[${L}][${R}][${L}][${ALL}]$|^[${R}][${L}][${R}][${ALL}]$`;
  }, []);

  const handleCopy = (label: string, text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedKey(label);
    synth.playClick();
    window.setTimeout(() => setCopiedKey((prev) => (prev === label ? null : prev)), 1800);
  };

  const handleSearchCharSubmit = (value: string) => {
    setCharSearch(value);
    const trimmed = value.trim();
    if (!trimmed) return;
    const first = Array.from(trimmed)[0];
    if (first && getYuhaoCharRoots(first)) {
      setSelectedChar(first);
    }
  };

  const renderTranslatedKeycap = (k: string, side: 'L' | 'R') => {
    if (RETIRED_KEYS.has(k)) {
      return (
        <div
          key={k}
          className="flex-1 min-w-[44px] h-[66px] rounded-xl border border-dashed border-[var(--dojo-border)]/40 flex flex-col items-center justify-center opacity-30 text-[10px] font-mono-tabular select-none"
        >
          <span>{k.toUpperCase()}</span>
          <span>{t('空置')}</span>
        </div>
      );
    }

    const slotIdx = slotByKey.get(k);
    const isActiveSlotKey = slotIdx === selectedSlot;
    const isLeftRollTarget =
      side === 'L' &&
      (palaceHandView === 'both' || palaceHandView === 'left_rolls') &&
      leftCleanRolls.has(k);
    const isRightRollTarget =
      side === 'R' &&
      (palaceHandView === 'both' || palaceHandView === 'right_rolls') &&
      rightCleanRolls.has(k);
    const isRollHighlight = !isActiveSlotKey && (isLeftRollTarget || isRightRollTarget);

    const spec = slotIdx !== undefined ? MIRROR_FLOW_SLOTS[slotIdx] : null;
    const radsInSlot = slotIdx !== undefined ? getMirrorFlowRadicalsBySlot(slotIdx) : [];
    // Show the EXACT SAME top radical on both Left & Right translated twin keys so visual mapping is unambiguous!
    const leadRad = radsInSlot[0]?.root ?? '';

    const rollArrow =
      isRollHighlight && slotIdx !== undefined
        ? formatTranslationArrow(selectedSlot, slotIdx)
        : '';

    return (
      <button
        key={k}
        type="button"
        onClick={() => {
          if (slotIdx !== undefined) {
            synth.playClick();
            setSelectedSlot(slotIdx);
          }
        }}
        className={`relative flex-1 min-w-[46px] h-[66px] px-1.5 py-1.5 rounded-xl border text-left flex flex-col justify-between transition-all cursor-pointer ${
          isActiveSlotKey
            ? 'border-[var(--dojo-ochre)] bg-[var(--dojo-ochre-wash)]/75 ring-1 ring-[var(--dojo-ochre)]/65 shadow-xs'
            : isRollHighlight
            ? 'border-[var(--dojo-pine)] bg-[var(--dojo-pine)]/14 hover:border-[var(--dojo-pine)]'
            : 'border-[var(--dojo-border)] bg-[var(--dojo-surface-inset)]/80 hover:bg-[var(--dojo-surface-2)]/75'
        }`}
      >
        <div className="flex items-center justify-between w-full text-[10px] font-mono-tabular">
          <span
            className={`font-bold ${
              isActiveSlotKey
                ? 'text-[var(--dojo-ochre)]'
                : isRollHighlight
                ? 'text-[var(--dojo-pine-text)]'
                : 'text-[var(--dojo-text-sub)]'
            }`}
          >
            {k.toUpperCase()}
          </span>
          <span
            className={`text-[10px] ${
              isRollHighlight ? 'text-[var(--dojo-pine-text)] font-bold' : 'text-[var(--dojo-text-muted)]'
            }`}
          >
            {isRollHighlight ? rollArrow : spec?.topoSymbol ?? ''}
          </span>
        </div>

        <div className="text-center font-display text-lg leading-none font-bold text-[var(--dojo-text-bright)]">
          <RadicalSymbol glyph={leadRad} />
        </div>

        <div className="text-[9px] text-center font-mono-tabular truncate w-full">
          {isActiveSlotKey ? (
            <span className="text-[var(--dojo-ochre)] font-semibold">
              {side === 'L' ? t('左畫布') : t('右平移')}
            </span>
          ) : isRollHighlight ? (
            <span className="text-[var(--dojo-pine-text)] font-semibold">
              {rollArrow} {t('同向滾')}
            </span>
          ) : (
            <span className="text-[var(--dojo-text-muted)]">
              {t(spec?.coordLabel ?? '')}
            </span>
          )}
        </div>
      </button>
    );
  };

  return (
    <div className="space-y-6">
      {/* Sub-navigation bar + Honest First-Principles Summary Line */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--dojo-border)] pb-3">
        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[var(--dojo-surface-inset)] border border-[var(--dojo-border)]">
          {(
            [
              { id: 'palace', label: '12 槽平移畫布' },
              { id: 'practice', label: '跟打練習道場' },
              { id: 'benchmark_decomp', label: '三案實測 · 彩墨拆字' },
              { id: 'sandbox', label: '全盲打沙盒 · Rime 導出' },
            ] as const
          ).map((tab) => {
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  synth.playClick();
                  setSubTab(tab.id);
                }}
                className={`px-3.5 py-1.5 text-xs sm:text-sm rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[var(--dojo-surface-2)] text-[var(--dojo-ochre)] font-semibold'
                    : 'text-[var(--dojo-text-sub)] hover:text-[var(--dojo-text)]'
                }`}
              >
                {t(tab.label)}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="hidden xl:flex items-center gap-2 text-xs font-mono-tabular text-[var(--dojo-text-muted)]">
            <span className="text-[var(--dojo-pine-text)] font-semibold">0.00% {t('同指')}</span>
            <span aria-hidden="true">·</span>
            <span className="text-[var(--dojo-pine-text)] font-semibold">0.00% {t('剪刀手')}</span>
            <span aria-hidden="true">·</span>
            <span className="text-[var(--dojo-ochre)] font-semibold">99.66% {t('實戰盲打')}</span>
            <span aria-hidden="true">·</span>
            <span>{t('獨體 3 鍵 0 重碼')}</span>
          </div>

          <button
            type="button"
            onClick={() => {
              synth.playClick();
              setManualOpen(true);
            }}
            className="inline-flex items-center gap-2 px-3.5 py-1.5 text-xs sm:text-sm font-semibold rounded-xl bg-[var(--dojo-ochre)] text-[#0b1017] hover:brightness-110 transition-all whitespace-nowrap shrink-0 cursor-pointer"
          >
            <BookOpen className="w-4 h-4" />
            <span>{t('完整 PDF 說明書 · 列印總表')}</span>
          </button>
        </div>
      </div>

      {/* ==================== SUB-TAB 2: DEDICATED PRACTICE DOJO ==================== */}
      {subTab === 'practice' && <T12PracticeDojo themeMode={themeMode} />}

      {/* ==================== SUB-TAB 1: 12-SLOT PURE TRANSLATION CANVAS ==================== */}
      {subTab === 'palace' && (
        <div className="space-y-6">
          {/* Dominant Visual Anchor: 24-Key Pure Translational Keyboard */}
          <section className="rounded-2xl border border-[var(--dojo-border)] bg-[var(--dojo-surface)]/85 p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-[var(--dojo-text-bright)]">
                  {t('12 槽 24 鍵畫布（上中排右移 +5 · 下排 C→N / V→M 保留標點）')}
                </h2>
                <p className="text-xs text-[var(--dojo-text-muted)] mt-0.5">
                  {t('左右對應鍵（如 Q≡Y、W≡U、D≡K、C≡N、V≡M）裝的是完全相同的字根！下表 [L/R] 僅指它作「第 1 根」時的首選起手，作「第 2 根」時會自動換手按對側對應鍵。')}
                </p>
              </div>

              <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-[var(--dojo-surface-inset)] border border-[var(--dojo-border)]">
                {(
                  [
                    { id: 'both', label: '雙手同向總覽' },
                    { id: 'left_rolls', label: '僅看左手滾指' },
                    { id: 'right_rolls', label: '僅看右手滾指' },
                  ] as const
                ).map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => {
                      synth.playClick();
                      setPalaceHandView(mode.id);
                    }}
                    className={`px-2.5 py-1 text-xs rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      palaceHandView === mode.id
                        ? 'bg-[var(--dojo-surface-2)] text-[var(--dojo-text-bright)] font-semibold'
                        : 'text-[var(--dojo-text-sub)] hover:text-[var(--dojo-text)]'
                    }`}
                  >
                    {t(mode.label)}
                  </button>
                ))}
              </div>
            </div>

            {/* Split 5x3 Translated Keyboard Stage */}
            <div className="grid grid-cols-1 lg:grid-cols-11 gap-3 items-center pt-1">
              {/* Left 5x3 Canvas */}
              <div className="lg:col-span-5 space-y-1.5">
                <div className="flex items-center justify-between text-[11px] text-[var(--dojo-text-muted)] px-1">
                  <span className="font-semibold text-[var(--dojo-text-sub)]">
                    {t('左半塊畫布 · Q–T / A–G / C–V')}
                  </span>
                  <span className="font-mono-tabular">L (12{t('鍵')})</span>
                </div>
                {TRANSLATED_LEFT_ROWS.map((row, idx) => (
                  <div
                    key={idx}
                    className="flex items-stretch gap-1.5"
                    style={{
                      paddingLeft: idx === 1 ? '0.5rem' : idx === 2 ? '1rem' : '0',
                    }}
                  >
                    {row.map((k) => renderTranslatedKeycap(k, 'L'))}
                  </div>
                ))}
              </div>

              {/* Center Translation Spine */}
              <div className="lg:col-span-1 flex lg:flex-col items-center justify-center gap-1.5 py-2 text-center">
                <div className="hidden lg:block w-px h-10 bg-[var(--dojo-border)]" />
                <ArrowRight className="w-4 h-4 text-[var(--dojo-ochre)] shrink-0" />
                <div className="font-mono-tabular text-xs font-bold text-[var(--dojo-ochre)] whitespace-nowrap">
                  {activeSlotSpec.leftKey.toUpperCase()} → {activeSlotSpec.rightKey.toUpperCase()}
                </div>
                <div className="text-[10px] text-[var(--dojo-text-muted)] whitespace-nowrap">
                  {t(activeSlotSpec.coordLabel)}
                </div>
                <div className="hidden lg:block w-px h-10 bg-[var(--dojo-border)]" />
              </div>

              {/* Right 5x3 Translated Canvas */}
              <div className="lg:col-span-5 space-y-1.5">
                <div className="flex items-center justify-between text-[11px] text-[var(--dojo-text-muted)] px-1">
                  <span className="font-mono-tabular">R (12{t('鍵')})</span>
                  <span className="font-semibold text-[var(--dojo-text-sub)]">
                    {t('右半塊畫布 · Y–P / H–; / N–M')}
                  </span>
                </div>
                {TRANSLATED_RIGHT_ROWS.map((row, idx) => (
                  <div
                    key={idx}
                    className="flex items-stretch gap-1.5"
                    style={{
                      paddingLeft: idx === 1 ? '0.5rem' : idx === 2 ? '1rem' : '0',
                    }}
                  >
                    {row.map((k) => renderTranslatedKeycap(k, 'R'))}
                  </div>
                ))}
              </div>
            </div>

            {/* Legend Line (Zero-pill clean text) */}
            <div className="pt-3 border-t border-[var(--dojo-border)] flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--dojo-text-muted)]">
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-[var(--dojo-ochre)] font-semibold">
                  {t('琥珀雙鍵 ＝ 當前對應槽')} ({activeSlotSpec.leftKey.toUpperCase()}→{activeSlotSpec.rightKey.toUpperCase()})
                </span>
                <span aria-hidden="true">·</span>
                <span className="text-[var(--dojo-pine-text)] font-semibold">
                  {t('松青鍵 ＝ 左右手 0 同指 0 剪刀滾指目標')}
                </span>
                <span aria-hidden="true">·</span>
                <span>{t('Z / X / B 與 , / . / / 空置不用 · 逗號句號 100% 完整保留')}</span>
              </div>
              <div className="font-mono-tabular">
                {t('雙手對等平移滾指')} {leftCleanRolls.size} {t('方向')}
              </div>
            </div>
          </section>

          {/* Bottom Split: 12-Slot Selector Directory + Selected Slot Radical Inspector */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left: 12 Translated Slots Directory */}
            <div className="lg:col-span-5 rounded-2xl border border-[var(--dojo-border)] bg-[var(--dojo-surface)]/80 p-5 space-y-4">
              <div>
                <h3 className="text-sm font-bold text-[var(--dojo-text-bright)]">
                  {t('12 槽平移座標目錄')}
                </h3>
                <p className="text-xs text-[var(--dojo-text-muted)] mt-0.5">
                  {t('主根位置與收筆滾指方向在左右手均為純平移關係：左手往右滾一格，右手亦往右滾一格，零方向翻轉。')}
                </p>
              </div>

              <div className="space-y-4">
                {SLOT_GROUPS.map((grp) => (
                  <div key={grp.title} className="space-y-1.5">
                    <div className="flex items-baseline justify-between gap-2 text-[11px]">
                      <span className="font-semibold text-[var(--dojo-text-sub)]">{t(grp.title)}</span>
                      <span className="text-[var(--dojo-text-muted)]">{t(grp.subtitle)}</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-1.5">
                      {grp.slots.map((sIdx) => {
                        const s = MIRROR_FLOW_SLOTS[sIdx];
                        const count = getMirrorFlowRadicalsBySlot(sIdx).length;
                        const active = selectedSlot === sIdx;
                        return (
                          <button
                            key={sIdx}
                            type="button"
                            onClick={() => {
                              synth.playClick();
                              setSelectedSlot(sIdx);
                            }}
                            className={`w-full px-3 py-2 rounded-xl border text-left transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                              active
                                ? 'border-[var(--dojo-ochre)] bg-[var(--dojo-ochre-wash)]/55'
                                : 'border-[var(--dojo-border)] bg-[var(--dojo-surface-inset)]/70 hover:bg-[var(--dojo-surface-2)]/70'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span
                                className={`font-mono-tabular text-xs font-bold shrink-0 w-11 ${
                                  active ? 'text-[var(--dojo-ochre)]' : 'text-[var(--dojo-text-sub)]'
                                }`}
                              >
                                {s.leftKey.toUpperCase()}→{s.rightKey.toUpperCase()}
                              </span>
                              <div className="min-w-0">
                                <div className="text-xs font-semibold text-[var(--dojo-text-bright)] truncate">
                                  {s.topoSymbol} {t(s.familyName)}
                                </div>
                                <div className="text-[11px] text-[var(--dojo-text-muted)] truncate">
                                  {t(s.coordLabel)} · {t(s.motionCue)}
                                </div>
                              </div>
                            </div>
                            <span className="font-mono-tabular text-[11px] text-[var(--dojo-text-muted)] shrink-0">
                              {count} {t('根')}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Right: Selected Translated Slot Deep Inspector */}
            <div className="lg:col-span-7 rounded-2xl border border-[var(--dojo-border)] bg-[var(--dojo-surface)]/80 p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--dojo-border)] pb-4">
                <div>
                  <div className="flex items-baseline gap-2.5">
                    <span className="font-mono-tabular text-2xl font-bold text-[var(--dojo-ochre)]">
                      {activeSlotSpec.leftKey.toUpperCase()} → {activeSlotSpec.rightKey.toUpperCase()}
                    </span>
                    <h3 className="text-base font-bold text-[var(--dojo-text-bright)]">
                      {activeSlotSpec.topoSymbol} {t(activeSlotSpec.familyName)}
                    </h3>
                  </div>
                  <div className="mt-1 text-xs text-[var(--dojo-text-muted)]">
                    {t(activeSlotSpec.coordLabel)} · {t(activeSlotSpec.fingerPairLabel)}
                  </div>
                </div>
                <div className="text-right font-mono-tabular text-xs text-[var(--dojo-text-muted)]">
                  <div>{t('收錄簡體活躍字根')}</div>
                  <div className="text-lg font-bold text-[var(--dojo-text-bright)]">
                    {activeSlotRadicals.length}
                  </div>
                </div>
              </div>

              <p className="text-xs leading-relaxed text-[var(--dojo-text-sub)]">
                {t(activeSlotSpec.qiShiDesc)}。
                {t('每個字根只需記 1 個平移滾指方向（左右手同向），點擊任意字根即可在「彩墨拆字」查看實際組合鍵。')}
              </p>

              {/* Left-Start vs Right-Start Radicals */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {[
                  {
                    title: `左手起勢 (${activeSlotSpec.leftKey.toUpperCase()})`,
                    items: leftStartRadicals,
                  },
                  {
                    title: `右手起勢 (${activeSlotSpec.rightKey.toUpperCase()})`,
                    items: rightStartRadicals,
                  },
                ].map((col) => (
                  <div key={col.title} className="space-y-2">
                    <div className="flex items-center justify-between text-xs border-b border-[var(--dojo-border)]/70 pb-1.5">
                      <span className="font-semibold text-[var(--dojo-text-bright)]">{t(col.title)}</span>
                      <span className="font-mono-tabular text-[var(--dojo-text-muted)]">
                        {col.items.length} {t('根')}
                      </span>
                    </div>

                    <div className="space-y-1.5 max-h-[440px] overflow-y-auto pr-1">
                      {col.items.map((rad) => {
                        const sampleChar = exampleCharByRoot.get(rad.root);
                        return (
                          <button
                            key={rad.root}
                            type="button"
                            onClick={() => {
                              synth.playClick();
                              if (sampleChar) {
                                setSelectedChar(sampleChar);
                                setSubTab('benchmark_decomp');
                              }
                            }}
                            className="w-full px-3 py-2 rounded-xl border border-[var(--dojo-border)] bg-[var(--dojo-surface-inset)]/70 hover:border-[var(--dojo-ochre)]/70 hover:bg-[var(--dojo-surface-2)]/60 transition-colors text-left flex items-center justify-between gap-2 cursor-pointer"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span className="font-display text-xl font-bold text-[var(--dojo-text-bright)] leading-none w-6 text-center shrink-0">
                                <RadicalSymbol glyph={rad.root} />
                              </span>
                              <div className="min-w-0">
                                <div className="font-mono-tabular text-xs font-semibold text-[var(--dojo-text-bright)]">
                                  {rad.leftKey.toUpperCase()}→<span className="text-[var(--dojo-pine-text)]">{rad.rollL.toUpperCase()}</span>
                                  <span className="text-[var(--dojo-text-muted)] mx-1">/</span>
                                  {rad.rightKey.toUpperCase()}→<span className="text-[var(--dojo-pine-text)]">{rad.rollR.toUpperCase()}</span>
                                </div>
                                <div className="text-[10px] text-[var(--dojo-text-muted)] truncate">
                                  {t(rad.rollVectorLabel)} · {t('補拍')}:{rad.secondKey.toUpperCase()}
                                  {sampleChar ? ` · ${t('例')}:${sampleChar}` : ''}
                                </div>
                              </div>
                            </div>
                            <span className="font-mono-tabular text-[10px] text-[var(--dojo-text-muted)] shrink-0">
                              {rad.freq}{t('字')}
                            </span>
                          </button>
                        );
                      })}
                      {col.items.length === 0 && (
                        <div className="py-6 text-center text-xs text-[var(--dojo-text-muted)]">
                          {t('此手起勢暫無分配字根')}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </div>
      )}

      {/* ==================== SUB-TAB 2: 3-WAY BENCHMARK + COLOR-INK DECOMPOSITION ==================== */}
      {subTab === 'benchmark_decomp' && (
        <div className="space-y-6">
          {/* Scope Selector */}
          <section className="rounded-2xl border border-[var(--dojo-border)] bg-[var(--dojo-surface)]/80 p-4 flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs font-semibold text-[var(--dojo-text-bright)]">
                {t('三案同場實測口徑（靈明原版 vs 肌流 A2 vs 平移流 T12 全盲打）')}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {BENCHMARK_SCOPE_OPTIONS.map((opt) => {
                  const active = scopeId === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        synth.playClick();
                        setScopeId(opt.id);
                      }}
                      className={`px-2.5 py-1.5 text-xs rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'border-[var(--dojo-ochre)] bg-[var(--dojo-ochre-wash)]/75 text-[var(--dojo-text-bright)] font-semibold'
                          : 'border-[var(--dojo-border)] bg-[var(--dojo-surface-inset)] text-[var(--dojo-text-sub)] hover:text-[var(--dojo-text)]'
                      }`}
                    >
                      {t(opt.label)}
                    </button>
                  );
                })}
              </div>
            </div>
            <p className="text-xs text-[var(--dojo-text-muted)] leading-relaxed">
              {t(activeScopeMeta.shortDesc)}。{t('三套方案在完全相同的宇浩拆字表與頻率權重下即時實算，零人工估算。')}
            </p>
          </section>

          {/* 4-Column Hero KPI Strip */}
          <section className="grid grid-cols-2 lg:grid-cols-4 border border-[var(--dojo-border)] rounded-2xl bg-[var(--dojo-surface)]/85 divide-y lg:divide-y-0 lg:divide-x divide-[var(--dojo-border)] overflow-hidden">
            <div className="p-5">
              <div className="text-xs text-[var(--dojo-text-muted)]">{t('同指異鍵 / 剪刀手')}</div>
              <div className="mt-1.5 flex items-baseline gap-2 font-mono-tabular">
                <span className="text-3xl font-bold text-[var(--dojo-pine-text)]">
                  0.00%
                </span>
                <span className="text-xs text-[var(--dojo-text-muted)]">
                  / 0.00%
                </span>
              </div>
              <div className="mt-1 text-xs text-[var(--dojo-text-sub)]">
                {t('雙零物理保證（靈明同指')} {benchmark.lingming.sfbPct}% · {t('剪刀')} {benchmark.lingming.scissorPct}%{t('）')}
              </div>
            </div>

            <div className="p-5">
              <div className="text-xs text-[var(--dojo-text-muted)]">
                {scopeId === 'freq_weighted' ? t('實戰字頻選重率') : t('全集靜態重碼率')}
              </div>
              <div className="mt-1.5 flex items-baseline gap-2 font-mono-tabular">
                <span className="text-3xl font-bold text-[var(--dojo-pine-text)]">
                  {benchmark.mirrorFlow.collisionRatePct}%
                </span>
                <span className="text-xs text-[var(--dojo-text-muted)]">
                  ({benchmark.mirrorFlow.collisionExtraChars}{t('字')})
                </span>
              </div>
              <div className="mt-1 text-xs text-[var(--dojo-text-sub)]">
                {t('獨體 175 字重碼')} <strong className="text-[var(--dojo-pine-text)]">{benchmark.mirrorFlow.soloCollisionCount}</strong> · {t('實戰盲打率')} {(100 - benchmark.mirrorFlow.collisionRatePct).toFixed(2)}%
              </div>
            </div>

            <div className="p-5">
              <div className="text-xs text-[var(--dojo-text-muted)]">{t('實戰均碼（含 500 滾指簡碼）')}</div>
              <div className="mt-1.5 flex items-baseline gap-2 font-mono-tabular">
                <span className="text-3xl font-bold text-[var(--dojo-ochre)]">
                  {benchmark.mirrorFlow.zipfWithNaturalShortsLen}
                </span>
                <span className="text-xs text-[var(--dojo-text-muted)]">
                  {t('鍵/字')}
                </span>
              </div>
              <div className="mt-1 text-xs text-[var(--dojo-text-sub)] font-mono-tabular">
                {t('含 140 個 2 鍵高頻二簡 · 360 個 3 鍵三簡')}
              </div>
            </div>

            <div className="p-5">
              <div className="text-xs text-[var(--dojo-text-muted)]">{t('交替順流與邊緣鍵輕載')}</div>
              <div className="mt-1.5 flex items-baseline gap-2 font-mono-tabular">
                <span className="text-3xl font-bold text-[var(--dojo-text-bright)]">
                  {(benchmark.mirrorFlow.handAltPct + benchmark.mirrorFlow.sameHandRollPct).toFixed(1)}%
                </span>
              </div>
              <div className="mt-1 text-xs text-[var(--dojo-text-sub)] font-mono-tabular">
                C {benchmark.mirrorFlow.cSharePct}% · V {benchmark.mirrorFlow.vSharePct}% · N {benchmark.mirrorFlow.nSharePct}% · M {benchmark.mirrorFlow.mSharePct}% · ; {benchmark.mirrorFlow.semiSharePct}% · {t('中排')} {benchmark.mirrorFlow.homeRowPct}%
              </div>
            </div>
          </section>

          {/* 3-Way Comparison Table + 8-Finger Load Balance */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 rounded-2xl border border-[var(--dojo-border)] bg-[var(--dojo-surface)]/80 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[var(--dojo-border)] flex items-baseline justify-between gap-2">
                <h3 className="text-sm font-bold text-[var(--dojo-text-bright)]">
                  {t('三方案核心人體工學與盲打率對照')}
                </h3>
                <span className="text-[11px] text-[var(--dojo-text-muted)]">
                  {t(activeScopeMeta.label)}
                </span>
              </div>

              <div className="divide-y divide-[var(--dojo-border)] text-xs">
                <div className="grid grid-cols-12 px-5 py-2.5 text-[11px] font-medium text-[var(--dojo-text-muted)] bg-[var(--dojo-surface-inset)]/60">
                  <span className="col-span-3">{t('指標')}</span>
                  <span className="col-span-3">{t('靈明原版')}</span>
                  <span className="col-span-3">{t('肌流 A2')}</span>
                  <span className="col-span-3 text-[var(--dojo-ochre)] font-semibold">{t('平移流 T12')}</span>
                </div>

                {[
                  {
                    label: '同指異鍵 (SFB)',
                    lm: `${benchmark.lingming.sfbPct}%`,
                    a2: `${benchmark.somaticA2.sfbPct}%`,
                    mf: `${benchmark.mirrorFlow.sfbPct.toFixed(2)}%`,
                    highlight: true,
                  },
                  {
                    label: '跨排剪刀手',
                    lm: `${benchmark.lingming.scissorPct}%`,
                    a2: `${benchmark.somaticA2.scissorPct}%`,
                    mf: `${benchmark.mirrorFlow.scissorPct.toFixed(2)}%`,
                    highlight: true,
                  },
                  {
                    label: '重碼率 / 字數',
                    lm: `${benchmark.lingming.collisionRatePct}% (${benchmark.lingming.collisionExtraChars})`,
                    a2: `${benchmark.somaticA2.collisionRatePct}% (${benchmark.somaticA2.collisionExtraChars})`,
                    mf: `${benchmark.mirrorFlow.collisionRatePct}% (${benchmark.mirrorFlow.collisionExtraChars})`,
                    highlight: true,
                  },
                  {
                    label: '左右交替 / 順滾',
                    lm: `${benchmark.lingming.handAltPct}% / ${benchmark.lingming.sameHandRollPct}%`,
                    a2: `${benchmark.somaticA2.handAltPct}% / ${benchmark.somaticA2.sameHandRollPct}%`,
                    mf: `${benchmark.mirrorFlow.handAltPct}% / ${benchmark.mirrorFlow.sameHandRollPct}%`,
                  },
                  {
                    label: '左右手均衡',
                    lm: `${benchmark.lingming.leftHandPct} / ${benchmark.lingming.rightHandPct}`,
                    a2: `${benchmark.somaticA2.leftHandPct} / ${benchmark.somaticA2.rightHandPct}`,
                    mf: `${benchmark.mirrorFlow.leftHandPct} / ${benchmark.mirrorFlow.rightHandPct}`,
                  },
                  {
                    label: '中排基準位',
                    lm: `${benchmark.lingming.homeRowPct}%`,
                    a2: `${benchmark.somaticA2.homeRowPct}%`,
                    mf: `${benchmark.mirrorFlow.homeRowPct}%`,
                  },
                  {
                    label: '空間方向模型',
                    lm: '20 聲 + 5 韻',
                    a2: '20 A + 5 固定 B',
                    mf: '12 槽純平移 (24鍵)',
                  },
                  {
                    label: '獨體字規則',
                    lm: '大根免三 / 2-3鍵',
                    a2: '統一 3 鍵 (AAB)',
                    mf: '3 鍵 0 重碼 + 2 鍵二簡',
                  },
                ].map((row) => (
                  <div key={row.label} className="grid grid-cols-12 px-5 py-2.5 items-baseline gap-2 font-mono-tabular">
                    <span className="col-span-3 font-sans text-[var(--dojo-text-sub)] font-medium">
                      {t(row.label)}
                    </span>
                    <span className="col-span-3 text-[var(--dojo-text-muted)]">{t(row.lm)}</span>
                    <span className="col-span-3 text-[var(--dojo-text)]">{t(row.a2)}</span>
                    <span
                      className={`col-span-3 font-semibold ${
                        row.highlight ? 'text-[var(--dojo-pine-text)]' : 'text-[var(--dojo-ochre)]'
                      }`}
                    >
                      {t(row.mf)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* 8-Finger Load Balance */}
            <div className="lg:col-span-5 rounded-2xl border border-[var(--dojo-border)] bg-[var(--dojo-surface)]/80 p-5 space-y-3.5">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-sm font-bold text-[var(--dojo-text-bright)]">
                  {t('八指負荷分佈對照')}
                </h3>
                <div className="flex items-center gap-3 text-[11px] text-[var(--dojo-text-muted)]">
                  <span className="text-[var(--dojo-ochre)] font-semibold">{t('平移流 T12')}</span>
                  <span aria-hidden="true">·</span>
                  <span>{t('靈明原版')}</span>
                </div>
              </div>

              <div className="space-y-2.5">
                {EIGHT_FINGERS.map((f) => {
                  const mfPct = benchmark.mirrorFlow.fingerShares[f.id];
                  const lmPct = benchmark.lingming.fingerShares[f.id];
                  const maxVal = 35;
                  return (
                    <div key={f.id} className="space-y-1">
                      <div className="flex items-center justify-between text-xs font-mono-tabular">
                        <span className="text-[var(--dojo-text)] font-medium">{t(f.fullLabel)}</span>
                        <span>
                          <strong className="text-[var(--dojo-ochre)]">{mfPct}%</strong>
                          <span className="text-[var(--dojo-text-muted)] ml-2">({lmPct}%)</span>
                        </span>
                      </div>
                      <div className="space-y-0.5">
                        <div className="h-1.5 rounded-full bg-[var(--dojo-surface-2)] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[var(--dojo-ochre)]"
                            style={{ width: `${Math.min(100, (mfPct / maxVal) * 100)}%` }}
                          />
                        </div>
                        <div className="h-1 rounded-full bg-[var(--dojo-surface-2)]/60 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[var(--dojo-text-muted)]/45"
                            style={{ width: `${Math.min(100, (lmPct / maxVal) * 100)}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Color-Ink Decomposition & Translational Trajectory Inspector */}
          <section className="rounded-2xl border border-[var(--dojo-border)] bg-[var(--dojo-surface)]/85 p-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--dojo-border)] pb-4">
              <div>
                <h3 className="text-base font-bold text-[var(--dojo-text-bright)]">
                  {t('彩墨拆字 · 左右平移交替與同向滾指軌跡')}
                </h3>
                <p className="text-xs text-[var(--dojo-text-muted)] mt-0.5">
                  {t('挑選示例或輸入任意漢字，即時查看每一拍的實際按鍵、平移滾指箭頭與三案編碼對照。')}
                </p>
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-[var(--dojo-text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={charSearch}
                  onChange={(e) => handleSearchCharSubmit(e.target.value)}
                  placeholder={t('輸入任意漢字查軌跡（如：道、清、心）')}
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-[var(--dojo-border)] bg-[var(--dojo-surface-inset)] text-[var(--dojo-text-bright)] placeholder:text-[var(--dojo-text-muted)] focus:outline-none focus:border-[var(--dojo-ochre)]"
                />
              </div>
            </div>

            {/* Exemplar Quick-Pick Strip */}
            <div className="flex flex-wrap items-center gap-1.5">
              {CURATED_MIRROR_EXEMPLARS.map((ex) => {
                const active = selectedChar === ex.char;
                return (
                  <button
                    key={ex.char}
                    type="button"
                    onClick={() => {
                      synth.playClick();
                      setSelectedChar(ex.char);
                      setHoveredRootIdx(null);
                    }}
                    className={`px-2.5 py-1.5 rounded-lg border text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                      active
                        ? 'border-[var(--dojo-ochre)] bg-[var(--dojo-ochre-wash)]/70 text-[var(--dojo-text-bright)] font-bold'
                        : 'border-[var(--dojo-border)] bg-[var(--dojo-surface-inset)]/70 text-[var(--dojo-text-sub)] hover:text-[var(--dojo-text)]'
                    }`}
                  >
                    <span className="font-display text-sm">{ex.char}</span>
                    <span className="font-mono-tabular text-[10px] text-[var(--dojo-text-muted)]">
                      {ex.group === 'ROLL_3_SOLO'
                        ? '獨3'
                        : ex.group === 'ALT_ROLL_2R'
                        ? '2根'
                        : ex.group === 'ALT_ROLL_3R'
                        ? '3根'
                        : '4交'}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Two-Zone Visual Breakdown Stage */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
              {/* Left: ColorSplitGlyph Stage */}
              <div className="lg:col-span-5 rounded-xl border border-[var(--dojo-border)] bg-[var(--dojo-surface-inset)]/70 p-5 flex flex-col items-center justify-between gap-4">
                <div className="w-full flex items-center justify-between text-xs text-[var(--dojo-text-muted)]">
                  <span className="font-semibold text-[var(--dojo-text-bright)]">
                    {charInspection.mf ? t(PATTERN_LABELS[charInspection.mf.pattern]) : t('未收錄漢字')}
                  </span>
                  <span className="font-mono-tabular">
                    {charInspection.roots.length} {t('字根')}
                  </span>
                </div>

                <ColorSplitGlyph
                  char={charInspection.char}
                  strokes={charInspection.strokes}
                  strokeRootIndices={charInspection.strokeRootIndices}
                  themeMode={themeMode}
                  colorMix={1}
                  activeRootIdx={hoveredRootIdx}
                  sizeClass="w-48 h-48 sm:w-56 sm:h-56"
                />

                {/* Root Sequence Strip with Color Swatches */}
                <div className="w-full flex flex-wrap items-center justify-center gap-2 pt-2 border-t border-[var(--dojo-border)]/70">
                  {charInspection.rootInfos.map((ri, idx) => {
                    const color = getRootColor(idx, themeMode, 1);
                    return (
                      <button
                        key={`${ri.root}-${idx}`}
                        type="button"
                        onMouseEnter={() => setHoveredRootIdx(idx)}
                        onMouseLeave={() => setHoveredRootIdx(null)}
                        onClick={() => {
                          if (ri.info) {
                            synth.playClick();
                            setSelectedSlot(ri.info.slot);
                            setSubTab('palace');
                          }
                        }}
                        className="px-2.5 py-1.5 rounded-lg border border-[var(--dojo-border)] bg-[var(--dojo-surface)]/80 hover:border-[var(--dojo-ochre)] transition-colors flex items-center gap-1.5 text-xs cursor-pointer"
                      >
                        <span
                          className="font-display text-lg font-bold leading-none"
                          style={{ color }}
                        >
                          <RadicalSymbol glyph={ri.root} />
                        </span>
                        <span className="font-mono-tabular text-[11px] text-[var(--dojo-text-muted)]">
                          {ri.info
                            ? `${ri.info.leftKey.toUpperCase()}→${ri.info.rightKey.toUpperCase()}`
                            : '—'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Right: Step-by-Step Translational Alternation & Roll Timeline */}
              <div className="lg:col-span-7 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div className="flex items-baseline gap-3">
                      <span className="font-mono-tabular text-2xl font-bold text-[var(--dojo-ochre)] tracking-widest">
                        {charInspection.mf ? charInspection.mf.code.toUpperCase() : '—'}
                      </span>
                      {charInspection.shortItem && (
                        <span className="font-mono-tabular text-xs font-semibold text-[var(--dojo-pine-text)]">
                          {charInspection.shortItem.level === 2 ? t('無衝突高頻二簡') : t('無衝突滾指三簡')}: {charInspection.shortItem.shortCode.toUpperCase()}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 text-xs font-mono-tabular text-[var(--dojo-text-muted)]">
                      <span>A2: {charInspection.a2?.code.toUpperCase() ?? '—'}</span>
                      <span aria-hidden="true">·</span>
                      <span>{t('靈明')}: {charInspection.lm?.code.toUpperCase() ?? '—'}</span>
                    </div>
                  </div>

                  {/* Step cards */}
                  <div className="space-y-2">
                    {charInspection.mf?.steps.map((st, idx) => {
                      const isRollEnd = st.role === 'roll_end';
                      const rootColor = getRootColor(st.rootIdx, themeMode, 1);
                      const rootGlyph = charInspection.roots[st.rootIdx] ?? '';
                      return (
                        <div
                          key={idx}
                          onMouseEnter={() => setHoveredRootIdx(st.rootIdx)}
                          onMouseLeave={() => setHoveredRootIdx(null)}
                          className={`px-4 py-3 rounded-xl border flex items-center justify-between gap-3 transition-colors ${
                            isRollEnd
                              ? 'border-[var(--dojo-pine)]/60 bg-[var(--dojo-pine)]/10'
                              : 'border-[var(--dojo-border)] bg-[var(--dojo-surface-inset)]/70'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="font-mono-tabular text-xs text-[var(--dojo-text-muted)] w-5 shrink-0">
                              0{idx + 1}
                            </span>
                            <span className="w-9 h-9 rounded-lg border border-[var(--dojo-border)] bg-[var(--dojo-surface)] flex items-center justify-center font-mono-tabular text-base font-bold text-[var(--dojo-text-bright)] shrink-0">
                              {st.key.toUpperCase()}
                            </span>
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-[var(--dojo-text-bright)] flex items-center gap-2">
                                <span>{st.hand === 'L' ? t('左手') : t('右手')}</span>
                                <span aria-hidden="true">·</span>
                                <span>{t(getFingerShortLabel(st.key))}</span>
                                <span aria-hidden="true">·</span>
                                <span
                                  className={
                                    isRollEnd
                                      ? 'text-[var(--dojo-pine-text)]'
                                      : 'text-[var(--dojo-ochre)]'
                                  }
                                >
                                  {t(getTransitionLabel(st.transition, st.arrow))}
                                </span>
                              </div>
                              <div className="text-[11px] text-[var(--dojo-text-muted)] mt-0.5">
                                {st.role === 'roll_end'
                                  ? t('同手沿固定畫布方向跨指滾動，自動觸發字尾斷界上屏')
                                  : st.role === 'root_sub'
                                  ? t('獨體與雙根字專屬異手補拍，徹底拉開空間消滅重碼')
                                  : t('依當前手序自動取該字根於左/右平移畫布對應之同一坐標')}
                              </div>
                            </div>
                          </div>

                          <div
                            className="flex items-center gap-1.5 shrink-0 font-display text-lg font-bold"
                            style={{ color: rootColor }}
                          >
                            <RadicalSymbol glyph={rootGlyph} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Curated Note or Structural Guarantee Footer */}
                <div className="pt-3 border-t border-[var(--dojo-border)] text-xs text-[var(--dojo-text-sub)] leading-relaxed">
                  {t(
                    CURATED_MIRROR_EXEMPLARS.find((e) => e.char === selectedChar)?.note ??
                      '左右交替即續寫下一拍；只要出現「同手平移滾指」或滿 4 拍即自動完成一字截斷，全程零空格、零同指、零剪刀手。'
                  )}
                </div>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* ==================== SUB-TAB 3: ZERO-TAIL SANDBOX + RIME EXPORT ==================== */}
      {subTab === 'sandbox' && (
        <div className="space-y-6">
          <section className="rounded-2xl border border-[var(--dojo-border)] bg-[var(--dojo-surface)]/85 p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-[var(--dojo-text-bright)]">
                  {t('平移流 T12 全盲打沙盒（全程零空格 · 支援 C/V 與 N/M · 保留逗句號）')}
                </h2>
                <p className="text-xs text-[var(--dojo-text-muted)] mt-0.5">
                  {t('連續敲擊 24 個有效鍵（Q–T / A–G / C–V 與 Y–P / H–; / N–M）：左右交替續寫、同手滾指自動斷字，含 140 個高頻 2 鍵二簡。')}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {MIRROR_FLOW_SANDBOX_PRESETS.map((preset) => {
                  const active = activePresetId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        synth.playClick();
                        setActivePresetId(preset.id);
                      }}
                      className={`px-2.5 py-1.5 text-xs rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'border-[var(--dojo-ochre)] bg-[var(--dojo-ochre-wash)]/70 text-[var(--dojo-text-bright)] font-semibold'
                          : 'border-[var(--dojo-border)] bg-[var(--dojo-surface-inset)] text-[var(--dojo-text-sub)] hover:text-[var(--dojo-text)]'
                      }`}
                    >
                      {t(preset.title)}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Preset Reference Strip */}
            <div className="rounded-xl border border-[var(--dojo-border)] bg-[var(--dojo-surface-inset)]/70 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs text-[var(--dojo-text-sub)] font-medium">
                  {t('示範句碼表')}：{activePreset.text}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      synth.playClick();
                      setRawStream(presetFullStream);
                    }}
                    className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-[var(--dojo-ochre)] text-[#0b1017] hover:brightness-110 transition-all whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {t('一鍵試打全碼')} ({presetFullStream.length}{t('鍵')})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      synth.playClick();
                      setRawStream(presetShortStream);
                    }}
                    className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-[var(--dojo-pine)] bg-[var(--dojo-pine)]/15 text-[var(--dojo-pine-text)] hover:bg-[var(--dojo-pine)]/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {t('含 2/3 鍵滾指簡碼')} ({presetShortStream.length}{t('鍵')} · {(presetShortStream.length / activePresetItems.length).toFixed(2)}{t('鍵/字')})
                  </button>
                  {rawStream && (
                    <button
                      type="button"
                      onClick={() => {
                        synth.playClick();
                        setRawStream('');
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-lg border border-[var(--dojo-border)] bg-[var(--dojo-surface-2)] text-[var(--dojo-text-sub)] hover:text-[var(--dojo-text)] cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>{t('清空')}</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {activePresetItems.map((it, idx) => (
                  <div
                    key={`${it.char}-${idx}`}
                    className="px-2.5 py-1.5 rounded-lg border border-[var(--dojo-border)] bg-[var(--dojo-surface)]/80 flex items-center gap-2 text-xs"
                  >
                    <span className="font-display text-base font-bold text-[var(--dojo-text-bright)]">
                      {it.char}
                    </span>
                    <div className="font-mono-tabular leading-tight">
                      <div className="text-[11px] font-semibold text-[var(--dojo-ochre)]">
                        {it.fullCode.toUpperCase()}
                      </div>
                      {it.shortCode && (
                        <div className="text-[10px] text-[var(--dojo-pine-text)]">
                          {it.shortLevel === 2 ? t('二簡') : t('三簡')} {it.shortCode.toUpperCase()}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Interactive Keystroke Stream Input */}
            <div className="space-y-3">
              <div className="relative">
                <Keyboard className="w-4 h-4 text-[var(--dojo-text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={rawStream}
                  onChange={(e) =>
                    setRawStream(
                      Array.from(e.target.value.toLowerCase())
                        .filter((ch) => MIRROR_ALL_24_KEYS_SET.has(ch))
                        .join('')
                    )
                  }
                  placeholder={t('在此連續敲擊 24 鍵編碼流（保留 , / . 標點不佔用，或點擊上方「一鍵試打」驗證零重碼全盲打）')}
                  className="w-full pl-10 pr-4 py-3 text-sm font-mono-tabular tracking-widest rounded-xl border border-[var(--dojo-border)] bg-[var(--dojo-surface-inset)] text-[var(--dojo-text-bright)] placeholder:text-[var(--dojo-text-muted)] focus:outline-none focus:border-[var(--dojo-ochre)]"
                />
              </div>

              {/* Live Decoded Output & Real-time Biomechanical Verification */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className="lg:col-span-8 rounded-xl border border-[var(--dojo-border)] bg-[var(--dojo-surface-inset)]/65 p-4 space-y-3">
                  <div className="flex items-center justify-between text-xs text-[var(--dojo-text-muted)]">
                    <span>{t('即時上屏漢字流')}</span>
                    <span className="font-mono-tabular">
                      {streamResult.tokens.length} {t('字已自動上屏')}
                      {streamResult.pendingBuffer ? ` · ${t('續寫中')}: ${streamResult.pendingBuffer.toUpperCase()}` : ''}
                    </span>
                  </div>

                  <div className="min-h-[56px] font-display text-2xl sm:text-3xl font-bold tracking-wider text-[var(--dojo-text-bright)] break-all">
                    {streamResult.committedText || (
                      <span className="text-sm font-sans font-normal text-[var(--dojo-text-muted)]">
                        {t('尚無輸入——敲擊上方按鍵流，見證無空格、無固定尾鍵、零同指全盲打上屏')}
                      </span>
                    )}
                    {streamResult.pendingBuffer && (
                      <span className="ml-1.5 text-base font-mono-tabular text-[var(--dojo-ochre)] underline underline-offset-4">
                        {streamResult.pendingBuffer.toUpperCase()}
                      </span>
                    )}
                  </div>

                  {/* Pending prefix candidates if user is mid-character */}
                  {streamResult.pendingCandidates.length > 0 && (
                    <div className="pt-2 border-t border-[var(--dojo-border)]/70 flex flex-wrap items-center gap-3 text-xs">
                      <span className="text-[var(--dojo-text-muted)]">{t('候選預測')}:</span>
                      {streamResult.pendingCandidates.map((cand, idx) => (
                        <span key={`${cand.char}-${idx}`} className="font-mono-tabular">
                          <strong className="font-display text-sm text-[var(--dojo-text-bright)] mr-1">
                            {cand.char}
                          </strong>
                          <span className="text-[var(--dojo-text-muted)]">{cand.code.toUpperCase()}</span>
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Tokenized Hand-Parity Trace */}
                  {streamResult.tokens.length > 0 && (
                    <div className="pt-2 border-t border-[var(--dojo-border)]/70 flex flex-wrap gap-2">
                      {streamResult.tokens.map((tok, idx) => {
                        const hands = tok.code
                          .split('')
                          .map((c) => (MIRROR_LEFT_KEYS_SET.has(c) ? 'L' : 'R'))
                          .join('→');
                        return (
                          <div
                            key={`${tok.code}-${idx}`}
                            className="px-2.5 py-1.5 rounded-lg border border-[var(--dojo-border)] bg-[var(--dojo-surface)]/80 text-xs flex items-center gap-2"
                          >
                            <span className="font-display text-base font-bold text-[var(--dojo-text-bright)]">
                              {tok.char}
                            </span>
                            <div className="font-mono-tabular leading-tight">
                              <div className="text-[11px] font-semibold text-[var(--dojo-ochre)]">
                                {tok.code.toUpperCase()}
                              </div>
                              <div className="text-[10px] text-[var(--dojo-text-muted)]">{hands}</div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Live Biomechanical Readout */}
                <div className="lg:col-span-4 rounded-xl border border-[var(--dojo-border)] bg-[var(--dojo-surface-inset)]/65 p-4 flex flex-col justify-between gap-3 font-mono-tabular">
                  <div className="text-xs font-sans font-semibold text-[var(--dojo-text-bright)]">
                    {t('本次連打實時體感驗證')}
                  </div>
                  <div className="space-y-2 text-xs">
                    <div className="flex items-center justify-between py-1 border-b border-[var(--dojo-border)]/70">
                      <span className="font-sans text-[var(--dojo-text-sub)]">{t('總擊鍵 / 平均碼長')}</span>
                      <span className="font-bold text-[var(--dojo-text-bright)]">
                        {streamResult.totalKeystrokes} ·{' '}
                        {streamResult.tokens.length > 0
                          ? (streamResult.totalKeystrokes / streamResult.tokens.length).toFixed(2)
                          : '0.00'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between py-1 border-b border-[var(--dojo-border)]/70">
                      <span className="font-sans text-[var(--dojo-text-sub)]">{t('字內同指異鍵 (SFB)')}</span>
                      <span
                        className={`font-bold ${
                          streamResult.sfbCount === 0
                            ? 'text-[var(--dojo-pine-text)]'
                            : 'text-[var(--dojo-ochre)]'
                        }`}
                      >
                        {streamResult.sfbCount} {t('次')}
                      </span>
                    </div>
                    <div className="flex items-center justify-between py-1">
                      <span className="font-sans text-[var(--dojo-text-sub)]">{t('字內跨排剪刀手')}</span>
                      <span
                        className={`font-bold ${
                          streamResult.scissorCount === 0
                            ? 'text-[var(--dojo-pine-text)]'
                            : 'text-[var(--dojo-ochre)]'
                        }`}
                      >
                        {streamResult.scissorCount} {t('次')}
                      </span>
                    </div>
                  </div>
                  <div className="text-[11px] font-sans text-[var(--dojo-text-muted)] leading-relaxed">
                    {t('2 鍵高頻二簡、3 鍵零重碼獨體、4 鍵合體全由順序正則瞬間切分，寫作全程不看候選框。')}
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Rime Real-World Configuration Export */}
          <section className="rounded-2xl border border-[var(--dojo-border)] bg-[var(--dojo-surface)]/80 p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-[var(--dojo-text-bright)]">
                  {t('導出 Rime 實戰方案（translation_flow_t12）')}
                </h3>
                <p className="text-xs text-[var(--dojo-text-muted)] mt-0.5">
                  {t('下載後放入 Rime 用戶文件夾並重新部署，即可在小狼毫 / 鼠鬚管 / 同文輸入法直接使用「12 槽純平移全盲打」。')}
                </p>
              </div>

              <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-[var(--dojo-surface-inset)] border border-[var(--dojo-border)]">
                <button
                  type="button"
                  onClick={() => setIncludeTradInRime(false)}
                  className={`px-2.5 py-1 text-xs rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    !includeTradInRime
                      ? 'bg-[var(--dojo-surface-2)] text-[var(--dojo-text-bright)] font-semibold'
                      : 'text-[var(--dojo-text-sub)]'
                  }`}
                >
                  {t('簡體核心 4,651 字')}
                </button>
                <button
                  type="button"
                  onClick={() => setIncludeTradInRime(true)}
                  className={`px-2.5 py-1 text-xs rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    includeTradInRime
                      ? 'bg-[var(--dojo-surface-2)] text-[var(--dojo-text-bright)] font-semibold'
                      : 'text-[var(--dojo-text-sub)]'
                  }`}
                >
                  {t('繁簡全字庫 6,726 字')}
                </button>
              </div>
            </div>

            {/* Rime Sequence-Constraint Regex Preview */}
            <div className="rounded-xl border border-[var(--dojo-border)] bg-[var(--dojo-surface-inset)]/80 p-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="text-[11px] text-[var(--dojo-text-muted)] mb-1">
                  {t('Rime 核心順序約束自動上屏正則 (auto_select_pattern)')}
                </div>
                <code className="block font-mono-tabular text-xs text-[var(--dojo-ochre)] break-all">
                  {rimeRegex}
                </code>
              </div>
              <button
                type="button"
                onClick={() => handleCopy('regex', rimeRegex)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg border border-[var(--dojo-border)] bg-[var(--dojo-surface-2)] text-[var(--dojo-text)] hover:border-[var(--dojo-ochre)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copiedKey === 'regex' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[var(--dojo-pine-text)]" />
                    <span>{t('已複製')}</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>{t('複製正則')}</span>
                  </>
                )}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  synth.playClick();
                  triggerTextDownload(
                    'translation_flow_t12.schema.yaml',
                    generateRimeMirrorFlowSchemaYaml()
                  );
                }}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl bg-[var(--dojo-ochre)] text-[#0b1017] hover:brightness-110 transition-all whitespace-nowrap cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>{t('下載')} translation_flow_t12.schema.yaml</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  synth.playClick();
                  triggerTextDownload(
                    'translation_flow_t12.dict.yaml',
                    generateRimeMirrorFlowDictYaml(includeTradInRime)
                  );
                }}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl border border-[var(--dojo-border)] bg-[var(--dojo-surface-2)] text-[var(--dojo-text-bright)] hover:border-[var(--dojo-ochre)] transition-colors whitespace-nowrap cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>
                  {t('下載')} translation_flow_t12.dict.yaml ({includeTradInRime ? '6,726' : '4,651'}{t('字 + 500簡碼')})
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  synth.playClick();
                  setManualOpen(true);
                }}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl border border-[var(--dojo-ochre)]/60 bg-[var(--dojo-ochre-wash)]/70 text-[var(--dojo-ochre)] hover:bg-[var(--dojo-ochre-wash)] transition-colors whitespace-nowrap cursor-pointer"
              >
                <BookOpen className="w-4 h-4" />
                <span>{t('預覽並下載 A4 完整 PDF 說明書')}</span>
              </button>
            </div>
          </section>
        </div>
      )}

      <T12ManualModal open={manualOpen} onClose={() => setManualOpen(false)} />
    </div>
  );
};
