import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  Download,
  Keyboard,
  Play,
  RotateCcw,
  Search,
  Sparkles,
} from 'lucide-react';
import { CALLIGRAPHY_GESTURE_BY_KEY } from '../data/calligraphyTopology';
import { EIGHT_FINGERS, KEY_MOTOR_VECTORS } from '../data/motorMotifTaxonomy';
import {
  BENCHMARK_SCOPE_OPTIONS,
  BenchmarkScopeId,
  computeSomaticVsLingmingBenchmark,
  encodeSomaticA2Char,
  generateRimeSomaticA2DictYaml,
  generateRimeSomaticA2SchemaYaml,
  getSomaticA2RadicalsByKey,
  getSomaticA2ShortCodes,
  getYuhaoCharRoots,
  simulateSelfDelimitingStream,
  SOMATIC_A2_B_META,
  SOMATIC_A2_KEYS_B_SET,
  SOMATIC_A2_SANDBOX_PRESETS,
} from '../data/somaticA2Scheme';
import { encodeLingmingRoots } from '../data/lingming';
import { THEME_OPTIONS, ThemeMode } from '../data/theme';
import { useUiText } from '../data/uiScript';
import { synth } from '../audio/synth';
import { MirrorFlowStudio, MirrorFlowSubTab } from './MirrorFlowStudio';
import { SomaticA2DecompositionGallery } from './SomaticA2DecompositionGallery';
import { SomaticA2MorphTheater } from './SomaticA2MorphTheater';
import { SomaticA2PalaceView } from './SomaticA2PalaceView';

export interface SomaticA2LabProps {
  themeMode: ThemeMode;
  onChangeThemeMode: (next: ThemeMode) => void;
  onBack: () => void;
  onLaunchA2Dojo: (axis?: 'koch' | 'curriculum') => void;
}

type LabSchemeMode = 'mirror_v2' | 'somatic_a2';
type LabTabId = 'palace' | 'morph' | 'decomp' | 'benchmark' | 'atlas' | 'sandbox';

const KEYBOARD_ROWS: string[][] = [
  ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
  ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'],
  ['z', 'x', 'c', 'v', 'b', 'n', 'm'],
];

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

export const SomaticA2Lab: React.FC<SomaticA2LabProps> = ({
  themeMode,
  onChangeThemeMode,
  onBack,
  onLaunchA2Dojo,
}) => {
  const t = useUiText();
  const isNight = themeMode === 'night';

  const [schemeMode, setSchemeMode] = useState<LabSchemeMode>('mirror_v2');
  const [mirrorTab, setMirrorTab] = useState<MirrorFlowSubTab>('palace');
  const [activeTab, setActiveTab] = useState<LabTabId>('palace');
  const [scopeId, setScopeId] = useState<BenchmarkScopeId>('simp_4651');
  const [selectedKey, setSelectedKey] = useState<string>('d');
  const [focusedDecompChar, setFocusedDecompChar] = useState<string | null>(null);
  const [lookupQuery, setLookupQuery] = useState<string>('');
  const [rawStream, setRawStream] = useState<string>('');
  const [activePresetId, setActivePresetId] = useState<string>(SOMATIC_A2_SANDBOX_PRESETS[0].id);
  const [includeTradInRime, setIncludeTradInRime] = useState<boolean>(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const benchmark = useMemo(() => computeSomaticVsLingmingBenchmark(scopeId), [scopeId]);
  const activeScopeMeta = useMemo(
    () => BENCHMARK_SCOPE_OPTIONS.find((s) => s.id === scopeId) ?? BENCHMARK_SCOPE_OPTIONS[1],
    [scopeId]
  );
  const shortCodes = useMemo(() => getSomaticA2ShortCodes(), []);
  const shortCodeByChar = useMemo(
    () => new Map(shortCodes.map((s) => [s.char, s.shortCode])),
    [shortCodes]
  );

  const selectedKeyRadicals = useMemo(
    () => getSomaticA2RadicalsByKey(selectedKey),
    [selectedKey]
  );

  const lookupResults = useMemo(() => {
    const trimmed = lookupQuery.trim();
    if (!trimmed) return [];
    const chars = Array.from(trimmed).filter((c) => !/\s/.test(c)).slice(0, 12);
    return chars.map((ch) => {
      const roots = getYuhaoCharRoots(ch);
      const a2 = encodeSomaticA2Char(ch);
      const lm = roots ? encodeLingmingRoots(roots).code : null;
      const sc = shortCodeByChar.get(ch) ?? null;
      return { char: ch, roots, a2, lm, shortCode: sc };
    });
  }, [lookupQuery, shortCodeByChar]);

  const activePreset = useMemo(
    () =>
      SOMATIC_A2_SANDBOX_PRESETS.find((p) => p.id === activePresetId) ??
      SOMATIC_A2_SANDBOX_PRESETS[0],
    [activePresetId]
  );

  const activePresetBreakdown = useMemo(() => {
    return Array.from(activePreset.text).map((ch) => {
      const roots = getYuhaoCharRoots(ch) ?? [];
      const a2 = encodeSomaticA2Char(ch);
      const sc = shortCodeByChar.get(ch) ?? null;
      return {
        char: ch,
        roots,
        fullCode: a2?.code ?? '',
        shortCode: sc,
      };
    });
  }, [activePreset, shortCodeByChar]);

  const streamResult = useMemo(() => simulateSelfDelimitingStream(rawStream), [rawStream]);

  const handleCopy = (label: string, text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedKey(label);
    synth.playClick();
    window.setTimeout(() => setCopiedKey((prev) => (prev === label ? null : prev)), 1800);
  };

  const sfbDropPct = Math.round(
    ((benchmark.lingming.sfbPct - benchmark.somaticA2.sfbPct) /
      Math.max(0.01, benchmark.lingming.sfbPct)) *
      100
  );
  const scissorDropPct = Math.round(
    ((benchmark.lingming.scissorPct - benchmark.somaticA2.scissorPct) /
      Math.max(0.01, benchmark.lingming.scissorPct)) *
      100
  );

  const selectedIsB = SOMATIC_A2_KEYS_B_SET.has(selectedKey);
  const selectedGesture = CALLIGRAPHY_GESTURE_BY_KEY.get(selectedKey);
  const selectedBMeta = SOMATIC_A2_B_META[selectedKey];
  const selectedMotorVec = KEY_MOTOR_VECTORS[selectedKey];

  return (
    <div
      className={`relative z-10 w-screen h-screen flex flex-col overflow-hidden ${
        isNight ? 'bg-[#0b1017] text-[#e6edf5]' : 'bg-[#f3f1ec] text-[#1c1b18]'
      }`}
    >
      {/* Top Header */}
      <header className="h-14 px-4 sm:px-6 border-b border-[var(--dojo-border)] bg-[var(--dojo-header)]/96 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => {
              synth.playClick();
              onBack();
            }}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-[var(--dojo-border)] bg-[var(--dojo-surface)] hover:bg-[var(--dojo-surface-2)] text-[var(--dojo-text)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
            <span>{t('返回')}</span>
          </button>

          <div className="min-w-0">
            <div className="flex items-center gap-2 text-sm font-bold text-[var(--dojo-text-bright)] truncate">
              <span className="font-display tracking-wide">
                {schemeMode === 'mirror_v2'
                  ? t('平移流 T12 · 12槽24鍵零同指全盲打方案')
                  : t('肌流 A2 · 25鍵純肌肉自分割方案')}
              </span>
            </div>
            <div className="hidden md:flex items-center gap-2 text-[11px] text-[var(--dojo-text-muted)] font-mono-tabular">
              {schemeMode === 'mirror_v2' ? (
                <>
                  <span>{t('上中排 +5 平移 · 下排 C/N 與 V/M（保留逗句號）')}</span>
                  <span aria-hidden="true">·</span>
                  <span>{t('0.00% 同指 · 0.00% 剪刀 · 獨體 3 鍵 0 重碼 · 99.66% 盲打')}</span>
                </>
              ) : (
                <>
                  <span>{t('20 焦點主體鍵 + 5 自分割定界鍵')}</span>
                  <span aria-hidden="true">·</span>
                  <span>{t('零音托 · 零大根小根 · 零空格頂屏')}</span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="hidden sm:inline-flex items-center p-0.5 rounded-lg bg-[var(--dojo-surface-inset)] border border-[var(--dojo-border)]">
            {THEME_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeThemeMode(opt.id)}
                className={`px-2 py-1 text-xs rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  themeMode === opt.id
                    ? 'bg-[var(--dojo-surface-2)] text-[var(--dojo-text-bright)] font-semibold'
                    : 'text-[var(--dojo-text-sub)] hover:text-[var(--dojo-text)]'
                }`}
              >
                {t(opt.label)}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              synth.playClick();
              if (schemeMode === 'mirror_v2') {
                setMirrorTab('practice');
              } else {
                onLaunchA2Dojo('koch');
              }
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[var(--dojo-ochre)] text-[#0b1017] hover:brightness-110 transition-all whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 fill-current shrink-0" />
            <span>
              {schemeMode === 'mirror_v2'
                ? mirrorTab === 'practice'
                  ? t('正在 T12 跟打練習')
                  : t('進入 T12 跟打練習')
                : t('進入 A2 八指 3D 訓練')}
            </span>
          </button>
        </div>
      </header>

      {/* Workspace Scheme Switcher + Navigation Tabs Strip */}
      <div className="px-4 sm:px-6 border-b border-[var(--dojo-border)] bg-[var(--dojo-surface)]/70 flex flex-wrap items-center justify-between gap-3 py-1.5 shrink-0">
        <div className="flex items-center gap-3 overflow-x-auto">
          <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-[var(--dojo-surface-inset)] border border-[var(--dojo-border)] shrink-0">
            <button
              type="button"
              onClick={() => {
                synth.playClick();
                setSchemeMode('mirror_v2');
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                schemeMode === 'mirror_v2'
                  ? 'bg-[var(--dojo-ochre)] text-[#0b1017] font-semibold'
                  : 'text-[var(--dojo-text-sub)] hover:text-[var(--dojo-text)]'
              }`}
            >
              {t('平移流 T12 · 全盲打')}
            </button>
            <button
              type="button"
              onClick={() => {
                synth.playClick();
                setSchemeMode('somatic_a2');
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                schemeMode === 'somatic_a2'
                  ? 'bg-[var(--dojo-surface-2)] text-[var(--dojo-ochre)] font-semibold'
                  : 'text-[var(--dojo-text-sub)] hover:text-[var(--dojo-text)]'
              }`}
            >
              {t('肌流 A2 · 固定5B鍵')}
            </button>
          </div>

          {schemeMode === 'somatic_a2' && (
            <nav className="flex items-center gap-1" role="tablist">
              {(
                [
                  { id: 'palace', label: '記憶宮殿' },
                  { id: 'morph', label: '焦點演化動畫' },
                  { id: 'decomp', label: '彩墨拆字原理' },
                  { id: 'benchmark', label: '手感對照' },
                  { id: 'atlas', label: '25 鍵空間圖譜' },
                  { id: 'sandbox', label: '沙盒 · Rime 導出' },
                ] as const
              ).map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      synth.playClick();
                      setActiveTab(tab.id);
                    }}
                    className={`relative px-3 py-2 text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      active
                        ? 'text-[var(--dojo-ochre)] font-semibold'
                        : 'text-[var(--dojo-text-sub)] hover:text-[var(--dojo-text)]'
                    }`}
                  >
                    {t(tab.label)}
                    {active && (
                      <span
                        aria-hidden="true"
                        className="absolute bottom-0 inset-x-2 h-0.5 bg-[var(--dojo-ochre)] rounded-full"
                      />
                    )}
                  </button>
                );
              })}
            </nav>
          )}
        </div>

        <div className="hidden lg:flex items-center gap-2 text-xs font-mono-tabular text-[var(--dojo-text-muted)] shrink-0">
          <span>{benchmark.somaticA2.totalChars.toLocaleString()} {t('常用簡體字實測')}</span>
          <span aria-hidden="true">·</span>
          <span>{benchmark.focalAlignment.totalActive} {t('簡體活躍字根')}</span>
          <span aria-hidden="true">·</span>
          <span>{t('含繁體擴展共')} {benchmark.totalMappedWithTrad} {t('根')}</span>
        </div>
      </div>

      {/* Main Scrollable Content */}
      <main className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 py-6">
        <div className="max-w-6xl mx-auto space-y-6">
          {schemeMode === 'mirror_v2' ? (
            <MirrorFlowStudio
              themeMode={themeMode}
              activeTab={mirrorTab}
              onTabChange={setMirrorTab}
            />
          ) : (
            <>
          {/* ==================== TAB 1: MEMORY PALACE ==================== */}
          {activeTab === 'palace' && (
            <SomaticA2PalaceView
              themeMode={themeMode}
              selectedKey={selectedKey}
              onSelectKey={(k) => setSelectedKey(k)}
              onInspectCharInDecomp={(ch) => {
                setFocusedDecompChar(ch);
                setActiveTab('decomp');
              }}
              onOpenMorphTheater={(k) => {
                setSelectedKey(k);
                setActiveTab('morph');
              }}
            />
          )}

          {/* ==================== TAB 2: FOCAL MORPH THEATER ==================== */}
          {activeTab === 'morph' && (
            <SomaticA2MorphTheater
              themeMode={themeMode}
              selectedKey={selectedKey}
              onSelectKey={(k) => setSelectedKey(k)}
              onOpenPalace={(k) => {
                setSelectedKey(k);
                setActiveTab('palace');
              }}
              onInspectCharInDecomp={(ch) => {
                setFocusedDecompChar(ch);
                setActiveTab('decomp');
              }}
            />
          )}

          {/* ==================== TAB 3: COLOR-INK EXEMPLARS & PRINCIPLES ==================== */}
          {activeTab === 'decomp' && (
            <SomaticA2DecompositionGallery
              themeMode={themeMode}
              focusedChar={focusedDecompChar}
              onOpenKeyInPalace={(k) => {
                setSelectedKey(k);
                setActiveTab('palace');
              }}
              onOpenKeyInMorph={(k) => {
                setSelectedKey(k);
                setActiveTab('morph');
              }}
            />
          )}

          {/* ==================== TAB 4: BENCHMARK ==================== */}
          {activeTab === 'benchmark' && (
            <>
              {/* Benchmark Corpus Scope Switcher & Honest Coverage Note */}
              <section className="rounded-2xl border border-[var(--dojo-border)] bg-[var(--dojo-surface)]/75 p-4 flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs font-semibold text-[var(--dojo-text-bright)]">
                    {t('統計字集與權重口徑')}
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
                          className={`px-2.5 py-1.5 text-xs rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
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
                <p className="text-xs leading-relaxed text-[var(--dojo-text-muted)]">
                  {t(activeScopeMeta.shortDesc)}。
                  {t(
                    '說明：本系統內置已校對宇浩拆字表完整覆蓋 GB2312 一級簡體 3,755 字（100%）與 896 個二級簡體字（簡體全集 4,651 字），外加 Big5 常用繁體 2,075 字（總計 6,726 字）；宇浩·靈明官方原表涵蓋更龐大的 8,105《通用規範漢字表》至數萬 CJK 大字集，因生僻二/三級字與繁簡並存需更大編碼冗餘，大字集重碼優勢在「繁簡全字庫 6,726 字」分欄中可見一斑。'
                  )}
                </p>
              </section>

              {/* Hero Metric Comparison Strip */}
              <section className="grid grid-cols-2 lg:grid-cols-4 border border-[var(--dojo-border)] rounded-2xl bg-[var(--dojo-surface)]/80 divide-y lg:divide-y-0 lg:divide-x divide-[var(--dojo-border)] overflow-hidden">
                <div className="p-5">
                  <div className="text-xs text-[var(--dojo-text-muted)]">
                    {t('同指異鍵率 (SFB)')}
                  </div>
                  <div className="mt-1.5 flex items-baseline gap-2 font-mono-tabular">
                    <span className="text-3xl font-bold text-[var(--dojo-pine-text)]">
                      {benchmark.somaticA2.sfbPct}%
                    </span>
                    <span className="text-xs text-[var(--dojo-text-muted)] line-through">
                      {benchmark.lingming.sfbPct}%
                    </span>
                  </div>
                  <div className="mt-1.5 text-xs text-[var(--dojo-text-sub)]">
                    {t('較靈明原版驟降')} <strong className="text-[var(--dojo-pine-text)]">-{sfbDropPct}%</strong>
                  </div>
                </div>

                <div className="p-5">
                  <div className="text-xs text-[var(--dojo-text-muted)]">
                    {t('跨兩排剪刀手 (Scissor)')}
                  </div>
                  <div className="mt-1.5 flex items-baseline gap-2 font-mono-tabular">
                    <span className="text-3xl font-bold text-[var(--dojo-pine-text)]">
                      {benchmark.somaticA2.scissorPct}%
                    </span>
                    <span className="text-xs text-[var(--dojo-text-muted)] line-through">
                      {benchmark.lingming.scissorPct}%
                    </span>
                  </div>
                  <div className="mt-1.5 text-xs text-[var(--dojo-text-sub)]">
                    {t('急劇減少跨排折返')} <strong className="text-[var(--dojo-pine-text)]">-{scissorDropPct}%</strong>
                  </div>
                </div>

                <div className="p-5">
                  <div className="text-xs text-[var(--dojo-text-muted)]">
                    {scopeId === 'freq_weighted'
                      ? t('全碼動態字頻選重率')
                      : `${benchmark.somaticA2.totalChars.toLocaleString()} ${t('字靜態重碼率')}`}
                  </div>
                  <div className="mt-1.5 flex items-baseline gap-2 font-mono-tabular">
                    <span
                      className={`text-3xl font-bold ${
                        benchmark.somaticA2.collisionRatePct <= benchmark.lingming.collisionRatePct
                          ? 'text-[var(--dojo-pine-text)]'
                          : 'text-[var(--dojo-ochre)]'
                      }`}
                    >
                      {benchmark.somaticA2.collisionRatePct}%
                    </span>
                    <span className="text-xs text-[var(--dojo-text-muted)]">
                      vs {benchmark.lingming.collisionRatePct}%
                    </span>
                  </div>
                  <div className="mt-1.5 text-xs text-[var(--dojo-text-sub)]">
                    {scopeId === 'freq_weighted'
                      ? `${t('靜態重碼')} ${benchmark.somaticA2.collisionExtraChars} ${t('字 vs 靈明')} ${benchmark.lingming.collisionExtraChars} ${t('字')}`
                      : benchmark.somaticA2.collisionExtraChars <= benchmark.lingming.collisionExtraChars
                      ? `${t('僅')} ${benchmark.somaticA2.collisionExtraChars} ${t('字重碼（優於靈明')} ${benchmark.lingming.collisionExtraChars} ${t('字）')}`
                      : `${benchmark.somaticA2.collisionExtraChars} ${t('字重碼（靈明原版')} ${benchmark.lingming.collisionExtraChars} ${t('字）')}`}
                  </div>
                </div>

                <div className="p-5">
                  <div className="text-xs text-[var(--dojo-text-muted)]">
                    {t('25 鍵指法特異性熵')}
                  </div>
                  <div className="mt-1.5 flex items-baseline gap-2 font-mono-tabular">
                    <span className="text-3xl font-bold text-[var(--dojo-text-bright)]">
                      {benchmark.somaticA2.entropyBits}
                    </span>
                    <span className="text-xs text-[var(--dojo-text-muted)]">
                      / {benchmark.somaticA2.maxEntropyBits} bit
                    </span>
                  </div>
                  <div className="mt-1.5 text-xs text-[var(--dojo-text-sub)]">
                    {t('達理論極限')} {benchmark.somaticA2.entropyEfficiencyPct}% · Q {t('鍵佔比')} {benchmark.somaticA2.qSharePct}%
                  </div>
                </div>
              </section>

              {/* Architecture & Strict Self-Delimiting Grammar */}
              <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-7 rounded-2xl border border-[var(--dojo-border)] bg-[var(--dojo-surface)]/80 overflow-hidden">
                  <div className="px-5 py-3.5 border-b border-[var(--dojo-border)] flex items-baseline justify-between gap-2">
                    <h2 className="text-sm font-bold text-[var(--dojo-text-bright)]">
                      {t('宇浩·靈明原版 vs 肌流 A2 · 全指標實測')}
                    </h2>
                    <span className="text-[11px] text-[var(--dojo-text-muted)]">
                      {t(activeScopeMeta.label)}
                    </span>
                  </div>

                  <div className="divide-y divide-[var(--dojo-border)] text-xs sm:text-sm">
                    <div className="grid grid-cols-12 px-5 py-2.5 text-[11px] font-medium text-[var(--dojo-text-muted)] bg-[var(--dojo-surface-inset)]/60">
                      <span className="col-span-4">{t('評測維度')}</span>
                      <span className="col-span-4">{t('宇浩·靈明原版')}</span>
                      <span className="col-span-4 text-[var(--dojo-ochre)]">{t('肌流 A2 · 25鍵自分割')}</span>
                    </div>

                    {[
                      {
                        label: '取碼分岐規則',
                        lm: benchmark.lingming.branchingRuleLabel,
                        a2: benchmark.somaticA2.branchingRuleLabel,
                      },
                      {
                        label: '自分割頂功機制',
                        lm: benchmark.lingming.selfDelimitingLabel,
                        a2: benchmark.somaticA2.selfDelimitingLabel,
                      },
                      {
                        label: '手部節拍種類',
                        lm: benchmark.lingming.rhythmCountLabel,
                        a2: benchmark.somaticA2.rhythmCountLabel,
                      },
                      {
                        label: '左右交替 / 同掌順滾',
                        lm: `${benchmark.lingming.handAltPct}% / ${benchmark.lingming.sameHandRollPct}%`,
                        a2: `${benchmark.somaticA2.handAltPct}% / ${benchmark.somaticA2.sameHandRollPct}%`,
                      },
                      {
                        label: '中排基準位佔比',
                        lm: `${benchmark.lingming.homeRowPct}%`,
                        a2: `${benchmark.somaticA2.homeRowPct}%`,
                      },
                      {
                        label: '左右手負荷均衡',
                        lm: `左 ${benchmark.lingming.leftHandPct}% / 右 ${benchmark.lingming.rightHandPct}%`,
                        a2: `左 ${benchmark.somaticA2.leftHandPct}% / 右 ${benchmark.somaticA2.rightHandPct}%`,
                      },
                      {
                        label: '焦點形狀空間吻合',
                        lm: '100% 依原宮殿（高同指代價）',
                        a2: `${benchmark.focalAlignment.alignedPct}%（${benchmark.focalAlignment.exactCount} 本位 + ${benchmark.focalAlignment.nearAxisCount} 鄰軸）`,
                      },
                    ].map((row) => (
                      <div key={row.label} className="grid grid-cols-12 px-5 py-2.5 items-baseline gap-2">
                        <span className="col-span-4 text-[var(--dojo-text-sub)] font-medium">
                          {t(row.label)}
                        </span>
                        <span className="col-span-4 text-[var(--dojo-text-muted)] font-mono-tabular text-xs">
                          {t(row.lm)}
                        </span>
                        <span className="col-span-4 text-[var(--dojo-text-bright)] font-mono-tabular text-xs font-semibold">
                          {t(row.a2)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Right: 8-Finger Load Balance + Strict Grammar Summary */}
                <div className="lg:col-span-5 flex flex-col gap-5">
                  <div className="rounded-2xl border border-[var(--dojo-border)] bg-[var(--dojo-surface)]/80 p-5 space-y-3.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <h2 className="text-sm font-bold text-[var(--dojo-text-bright)]">
                        {t('八指發力特異性分佈')}
                      </h2>
                      <div className="flex items-center gap-3 text-[11px] text-[var(--dojo-text-muted)]">
                        <span className="inline-flex items-center gap-1">
                          <span className="w-2 h-2 rounded-xs bg-[var(--dojo-ochre)]" />
                          {t('肌流 A2')}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <span className="w-2 h-2 rounded-xs bg-[var(--dojo-text-muted)]/45" />
                          {t('靈明')}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-2.5">
                      {EIGHT_FINGERS.map((f) => {
                        const a2Pct = benchmark.somaticA2.fingerShares[f.id];
                        const lmPct = benchmark.lingming.fingerShares[f.id];
                        const maxVal = 30;
                        return (
                          <div key={f.id} className="space-y-1">
                            <div className="flex items-center justify-between text-xs font-mono-tabular">
                              <span className="text-[var(--dojo-text)] font-medium">
                                {t(f.fullLabel)}
                              </span>
                              <span>
                                <strong className="text-[var(--dojo-ochre)]">{a2Pct}%</strong>
                                <span className="text-[var(--dojo-text-muted)] ml-2">
                                  ({lmPct}%)
                                </span>
                              </span>
                            </div>
                            <div className="space-y-0.5">
                              <div className="h-1.5 rounded-full bg-[var(--dojo-surface-2)] overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-[var(--dojo-ochre)]"
                                  style={{ width: `${Math.min(100, (a2Pct / maxVal) * 100)}%` }}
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

                  {/* Self-Delimiting Grammar Card */}
                  <div className="rounded-2xl border border-[var(--dojo-border)] bg-[var(--dojo-surface)]/80 p-5 space-y-3">
                    <div className="text-sm font-bold text-[var(--dojo-text-bright)]">
                      {t('嚴格前綴無關頂功文法（全程零空格）')}
                    </div>
                    <div className="space-y-1.5 text-xs font-mono-tabular">
                      <div className="flex items-center justify-between py-1 border-b border-[var(--dojo-border)]/70">
                        <span className="text-[var(--dojo-text-sub)]">{t('1 根獨體字')}</span>
                        <span className="text-[var(--dojo-text-bright)]">a₁ + a₂ + <strong className="text-[var(--dojo-ochre)]">b₁</strong> (3鍵直上)</span>
                      </div>
                      <div className="flex items-center justify-between py-1 border-b border-[var(--dojo-border)]/70">
                        <span className="text-[var(--dojo-text-sub)]">{t('2 根合體字')}</span>
                        <span className="text-[var(--dojo-text-bright)]">a₁ + a₂ + a₁′ + <strong className="text-[var(--dojo-ochre)]">b₁′</strong> (4鍵直上)</span>
                      </div>
                      <div className="flex items-center justify-between py-1 border-b border-[var(--dojo-border)]/70">
                        <span className="text-[var(--dojo-text-sub)]">{t('3 根合體字')}</span>
                        <span className="text-[var(--dojo-text-bright)]">a₁ + a₁′ + a₁″ + <strong className="text-[var(--dojo-ochre)]">b₁″</strong> (4鍵直上)</span>
                      </div>
                      <div className="flex items-center justify-between py-1 border-b border-[var(--dojo-border)]/70">
                        <span className="text-[var(--dojo-text-sub)]">{t('4+ 根合體字')}</span>
                        <span className="text-[var(--dojo-text-bright)]">a₁ + a₁′ + a₁″ + a₁末 (4鍵頂屏)</span>
                      </div>
                      <div className="flex items-center justify-between py-1">
                        <span className="text-[var(--dojo-text-sub)]">{t('無衝突極速簡碼')}</span>
                        <span className="text-[var(--dojo-pine-text)]">
                          B (5字) · AB ({benchmark.shortCodeCount - 5}字)
                        </span>
                      </div>
                    </div>
                    <p className="text-[11px] leading-relaxed text-[var(--dojo-text-muted)]">
                      {t('A 鍵 (20個焦點形狀鍵) 與 B 鍵 (a/e/u/i/o 純收勢定界鍵) 完全互斥，任何時候敲下 B 鍵或滿 4 鍵即自動截斷上屏，徹底消滅空格鍵與大根免三分支。')}
                    </p>
                  </div>
                </div>
              </section>
            </>
          )}

          {/* ==================== TAB 2: 25-KEY SPATIAL FOCUS ATLAS ==================== */}
          {activeTab === 'atlas' && (
            <div className="space-y-5">
              {/* Instant Character / Radical Lookup Bar */}
              <div className="rounded-2xl border border-[var(--dojo-border)] bg-[var(--dojo-surface)]/80 p-4 space-y-3">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="relative flex-1 min-w-[220px]">
                    <Search className="w-4 h-4 text-[var(--dojo-text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={lookupQuery}
                      onChange={(e) => setLookupQuery(e.target.value)}
                      placeholder={t('輸入任意漢字或字根即時查碼（例如：明思道清靈，對比肌流 A2 與靈明原碼）')}
                      className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-[var(--dojo-border)] bg-[var(--dojo-surface-inset)] text-[var(--dojo-text-bright)] placeholder:text-[var(--dojo-text-muted)] focus:outline-none focus:border-[var(--dojo-ochre)]"
                    />
                  </div>
                  {lookupQuery && (
                    <button
                      type="button"
                      onClick={() => setLookupQuery('')}
                      className="px-3 py-2 text-xs rounded-lg border border-[var(--dojo-border)] bg-[var(--dojo-surface-2)] text-[var(--dojo-text-sub)] hover:text-[var(--dojo-text)] cursor-pointer"
                    >
                      {t('清空')}
                    </button>
                  )}
                </div>

                {lookupResults.length > 0 && (
                  <div className="flex flex-wrap gap-2.5 pt-1">
                    {lookupResults.map((item, idx) => (
                      <div
                        key={`${item.char}-${idx}`}
                        className="px-3 py-2 rounded-xl border border-[var(--dojo-border)] bg-[var(--dojo-surface-inset)]/80 flex items-center gap-3 text-xs"
                      >
                        <span className="font-display text-2xl font-bold text-[var(--dojo-text-bright)]">
                          {item.char}
                        </span>
                        <div className="space-y-0.5 font-mono-tabular">
                          <div className="text-[var(--dojo-text-muted)]">
                            {item.roots ? item.roots.join(' + ') : t('單根 / 未收錄')}
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-[var(--dojo-ochre)] font-bold">
                              A2: {item.a2 ? item.a2.code.toUpperCase() : '—'}
                            </span>
                            {item.shortCode && (
                              <span className="text-[var(--dojo-pine-text)] font-semibold">
                                ({t('簡')} {item.shortCode.toUpperCase()})
                              </span>
                            )}
                            {item.lm && (
                              <span className="text-[var(--dojo-text-muted)]">
                                {t('靈明')} {item.lm.toUpperCase()}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                {/* Left: 25-Key Spatial Focus Keyboard */}
                <div className="lg:col-span-7 rounded-2xl border border-[var(--dojo-border)] bg-[var(--dojo-surface)]/80 p-5 space-y-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-bold text-[var(--dojo-text-bright)]">
                        {t('25 鍵中指軸空間圖譜')}
                      </h2>
                      <p className="text-xs text-[var(--dojo-text-muted)] mt-0.5">
                        {t('以左中指 (D 冂 / C ⊔) 與右中指 (K │，兩翼 J ┫ / L ┣) 為雙軸中心，點擊任意鍵查看字根分配')}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 text-[11px] text-[var(--dojo-text-muted)]">
                      <span>{t('亮邊＝20 焦點主體鍵')}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-[var(--dojo-ochre)]">{t('琥珀頂線＝5 定界收勢鍵')}</span>
                    </div>
                  </div>

                  <div className="space-y-2 select-none">
                    {KEYBOARD_ROWS.map((row, rIdx) => (
                      <div
                        key={rIdx}
                        className="flex items-stretch justify-center gap-1.5"
                        style={{
                          paddingLeft: rIdx === 1 ? '1.2rem' : rIdx === 2 ? '2.4rem' : '0',
                        }}
                      >
                        {row.map((k) => {
                          const isRetired = k === 'z';
                          const isB = SOMATIC_A2_KEYS_B_SET.has(k);
                          const isSelected = selectedKey === k;
                          const gesture = CALLIGRAPHY_GESTURE_BY_KEY.get(k);
                          const bMeta = SOMATIC_A2_B_META[k];
                          const rads = isRetired ? [] : getSomaticA2RadicalsByKey(k);
                          const isAxisCenter = k === 'd' || k === 'k';

                          if (isRetired) {
                            return (
                              <div
                                key={k}
                                className="w-[9.2%] min-w-[44px] h-[68px] rounded-xl border border-dashed border-[var(--dojo-border)]/50 bg-transparent flex flex-col items-center justify-center opacity-35 text-[10px] font-mono-tabular"
                              >
                                <span>Z</span>
                                <span>{t('空置')}</span>
                              </div>
                            );
                          }

                          return (
                            <button
                              key={k}
                              type="button"
                              onClick={() => {
                                synth.playClick();
                                setSelectedKey(k);
                              }}
                              className={`relative w-[9.2%] min-w-[46px] h-[68px] px-1 py-1.5 rounded-xl border text-left flex flex-col justify-between transition-all cursor-pointer ${
                                isSelected
                                  ? 'border-[var(--dojo-ochre)] bg-[var(--dojo-ochre-wash)]/55 ring-1 ring-[var(--dojo-ochre)]/60'
                                  : isB
                                  ? 'border-[var(--dojo-ochre)]/40 bg-[var(--dojo-surface-inset)]/90 hover:border-[var(--dojo-ochre)]/80'
                                  : isAxisCenter
                                  ? 'border-[var(--dojo-pine)]/55 bg-[var(--dojo-surface-2)]/75 hover:border-[var(--dojo-ochre)]/60'
                                  : 'border-[var(--dojo-border)] bg-[var(--dojo-surface-inset)]/75 hover:bg-[var(--dojo-surface-2)]/70'
                              }`}
                            >
                              {isB && (
                                <span
                                  aria-hidden="true"
                                  className="absolute top-0 inset-x-2 h-0.5 rounded-full bg-[var(--dojo-ochre)]"
                                />
                              )}
                              <div className="flex items-center justify-between w-full text-[10px] font-mono-tabular">
                                <span
                                  className={`font-bold ${
                                    isB ? 'text-[var(--dojo-ochre)]' : 'text-[var(--dojo-text-sub)]'
                                  }`}
                                >
                                  {k.toUpperCase()}
                                </span>
                                <span className="text-[10px] text-[var(--dojo-text-muted)]">
                                  {isB ? 'B' : gesture?.topoSymbol ?? ''}
                                </span>
                              </div>

                              <div className="text-center font-display text-lg leading-none font-bold text-[var(--dojo-text-bright)]">
                                {isB ? bMeta?.ultraShortChar : rads[0]?.root ?? gesture?.primaryAnchor ?? ''}
                              </div>

                              <div className="text-[9px] text-center font-mono-tabular text-[var(--dojo-text-muted)] truncate w-full">
                                {isB
                                  ? `${t('定界')}·${rads.length}`
                                  : `${rads.length}${t('根')}`}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    ))}
                  </div>

                  {/* Middle-finger Axis Spatial Design Explanation */}
                  <div className="pt-2 border-t border-[var(--dojo-border)] grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-[var(--dojo-text-sub)]">
                    <div>
                      <span className="font-semibold text-[var(--dojo-text-bright)]">
                        {t('左掌中指軸 (D 冂 · C ⊔)')}：
                      </span>
                      {t('外框「口」穩居中指原位，向下縮指 C 兜底，左食指 F 橫勒、R 雙橫、V 分流，左小指 Q 承擔高辨識穿插根（4.63%）。')}
                    </div>
                    <div>
                      <span className="font-semibold text-[var(--dojo-text-bright)]">
                        {t('右掌中指軸 (K │ · 兩翼 J ┫ / L ┣)')}：
                      </span>
                      {t('中鋒直豎居 K，左右鏡像丁字分列 J/L，中線 G↔H、T↔Y、B↔N 保持雙掌對稱，5 顆定界鍵分駐左右上排與左小指。')}
                    </div>
                  </div>
                </div>

                {/* Right: Selected Key Inspector */}
                <div className="lg:col-span-5 rounded-2xl border border-[var(--dojo-border)] bg-[var(--dojo-surface)]/80 p-5 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-2xl font-mono-tabular font-bold text-[var(--dojo-ochre)]">
                          {selectedKey.toUpperCase()}
                        </span>
                        <span className="text-sm font-bold text-[var(--dojo-text-bright)]">
                          {selectedIsB
                            ? `${t('自分割定界鍵')} · ${t(selectedBMeta?.fingerLabel ?? '')}`
                            : `${selectedGesture?.topoSymbol ?? ''} ${t(selectedGesture?.techniqueName ?? '')}`}
                        </span>
                      </div>
                      <div className="mt-1 text-xs text-[var(--dojo-text-muted)]">
                        {selectedMotorVec
                          ? `${t(selectedMotorVec.hand === 'left' ? '左手' : '右手')} · ${t(
                              selectedIsB ? selectedBMeta?.fingerLabel ?? '' : selectedGesture?.fingerLabel ?? ''
                            )} · ${t(selectedMotorVec.moveLabel)}`
                          : ''}
                      </div>
                    </div>

                    <div className="text-right text-xs font-mono-tabular text-[var(--dojo-text-muted)]">
                      {selectedIsB ? (
                        <>
                          <div>{t('1 鍵直上')}</div>
                          <div className="font-display text-lg font-bold text-[var(--dojo-text-bright)]">
                            {selectedBMeta?.ultraShortChar}
                          </div>
                        </>
                      ) : (
                        <>
                          <div>{t('收錄簡體根')}</div>
                          <div className="text-base font-bold text-[var(--dojo-text-bright)]">
                            {selectedKeyRadicals.length}
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  <p className="text-xs leading-relaxed text-[var(--dojo-text-sub)] border-t border-[var(--dojo-border)] pt-3">
                    {selectedIsB
                      ? t(selectedBMeta?.somaticCue ?? '')
                      : `${t(selectedGesture?.topoBrief ?? '')} — ${t(selectedGesture?.brushEssence ?? '')}`}
                  </p>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-[11px] text-[var(--dojo-text-muted)]">
                      <span>
                        {selectedIsB
                          ? t('以此鍵收尾定界的高頻字根（前 24）')
                          : t('分配至此焦點鍵的活躍字根（按頻率排序）')}
                      </span>
                      <span className="font-mono-tabular">
                        {selectedKeyRadicals.length} {t('個')}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5 max-h-[340px] overflow-y-auto pr-1">
                      {selectedKeyRadicals.slice(0, selectedIsB ? 24 : 60).map((rad) => (
                        <div
                          key={rad.root}
                          className="px-2.5 py-2 rounded-lg border border-[var(--dojo-border)] bg-[var(--dojo-surface-inset)]/70 flex items-center justify-between gap-2"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-display text-lg font-bold text-[var(--dojo-text-bright)] leading-none">
                              {rad.root}
                            </span>
                            <div className="min-w-0">
                              <div className="text-[11px] font-mono-tabular text-[var(--dojo-text-bright)] font-semibold">
                                {rad.a1.toUpperCase()}
                                {rad.a2.toUpperCase()}
                                <span className="text-[var(--dojo-ochre)]">{rad.b1.toUpperCase()}</span>
                              </div>
                              <div className="text-[10px] text-[var(--dojo-text-muted)] truncate">
                                {rad.affinity === 'exact'
                                  ? t('焦點本位')
                                  : rad.affinity === 'near_axis'
                                  ? t('中指軸鄰位')
                                  : t('手感優遷')}
                              </div>
                            </div>
                          </div>
                          <span className="text-[10px] font-mono-tabular text-[var(--dojo-text-muted)] shrink-0">
                            {rad.freq}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ==================== TAB 3: LIVE SANDBOX & RIME EXPORT ==================== */}
          {activeTab === 'sandbox' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Left: Live Zero-Space Self-Delimiting Sandbox */}
              <div className="lg:col-span-7 rounded-2xl border border-[var(--dojo-border)] bg-[var(--dojo-surface)]/80 p-5 space-y-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-bold text-[var(--dojo-text-bright)] flex items-center gap-2">
                      <Keyboard className="w-4 h-4 text-[var(--dojo-ochre)]" />
                      <span>{t('零空格自分割實時試打沙盒')}</span>
                    </h2>
                    <p className="text-xs text-[var(--dojo-text-muted)] mt-0.5">
                      {t('直接連續敲擊 a–y 字母鍵，完全不按空格——系統會在每個 B 鍵 (a/e/u/i/o) 或滿 4 鍵處自動斷字上屏。')}
                    </p>
                  </div>
                </div>

                {/* Clickable Sample Sentences */}
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    {SOMATIC_A2_SANDBOX_PRESETS.map((preset) => {
                      const active = preset.id === activePreset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => {
                            synth.playClick();
                            setActivePresetId(preset.id);
                          }}
                          className={`px-3 py-1.5 text-xs rounded-lg border transition-colors cursor-pointer ${
                            active
                              ? 'border-[var(--dojo-ochre)] bg-[var(--dojo-ochre-wash)]/50 text-[var(--dojo-text-bright)] font-semibold'
                              : 'border-[var(--dojo-border)] bg-[var(--dojo-surface-inset)] text-[var(--dojo-text-sub)] hover:text-[var(--dojo-text)]'
                          }`}
                        >
                          {t(preset.title)}
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => {
                        synth.playClick();
                        const autoStream = activePresetBreakdown
                          .map((c) => c.shortCode ?? c.fullCode)
                          .join('');
                        setRawStream(autoStream);
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg border border-[var(--dojo-pine)]/45 bg-[var(--dojo-pine-wash)]/60 text-[var(--dojo-pine-text)] hover:brightness-110 transition-all cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5 shrink-0" />
                      <span>{t('填入本句連續無空格碼流')}</span>
                    </button>
                  </div>

                  {/* Per-character code guide */}
                  <div className="flex flex-wrap gap-2 p-3 rounded-xl border border-[var(--dojo-border)] bg-[var(--dojo-surface-inset)]/60">
                    {activePresetBreakdown.map((item, idx) => (
                      <div
                        key={`${item.char}-${idx}`}
                        className="px-2 py-1.5 rounded-lg bg-[var(--dojo-surface)] border border-[var(--dojo-border)]/70 text-center min-w-[54px]"
                      >
                        <div className="font-display text-lg font-bold text-[var(--dojo-text-bright)] leading-tight">
                          {item.char}
                        </div>
                        <div className="text-[11px] font-mono-tabular mt-0.5">
                          {item.fullCode.split('').map((ch, ci) => (
                            <span
                              key={ci}
                              className={
                                SOMATIC_A2_KEYS_B_SET.has(ch)
                                  ? 'text-[var(--dojo-ochre)] font-bold'
                                  : 'text-[var(--dojo-text-sub)]'
                              }
                            >
                              {ch}
                            </span>
                          ))}
                        </div>
                        {item.shortCode && (
                          <div className="text-[10px] font-mono-tabular text-[var(--dojo-pine-text)]">
                            {t('簡')}:{item.shortCode}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Live Raw Keystroke Input */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <label
                      htmlFor="somatic-a2-stream-input"
                      className="font-medium text-[var(--dojo-text-sub)]"
                    >
                      {t('連續原始碼流（無空格）')}
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        synth.playClick();
                        setRawStream('');
                      }}
                      className="inline-flex items-center gap-1 text-[11px] text-[var(--dojo-text-muted)] hover:text-[var(--dojo-text)] cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>{t('清空')}</span>
                    </button>
                  </div>
                  <input
                    id="somatic-a2-stream-input"
                    type="text"
                    value={rawStream}
                    onChange={(e) => {
                      const filtered = e.target.value.toLowerCase().replace(/[^a-y]/g, '');
                      setRawStream(filtered);
                    }}
                    placeholder={t('在此連續敲入上面字符對應的字母（例如 hdexjuhdlifkhu），完全不要按空格…')}
                    className="w-full px-3.5 py-2.5 font-mono-tabular text-sm tracking-wider rounded-xl border border-[var(--dojo-border-strong)] bg-[var(--dojo-surface-inset)] text-[var(--dojo-text-bright)] placeholder:text-[var(--dojo-text-muted)] placeholder:tracking-normal focus:outline-none focus:border-[var(--dojo-ochre)]"
                  />
                </div>

                {/* Live Self-Delimiting Output Display */}
                <div className="rounded-xl border border-[var(--dojo-border)] bg-[var(--dojo-surface-inset)]/80 p-4 space-y-3 min-h-[120px]">
                  <div className="flex items-center justify-between text-[11px] text-[var(--dojo-text-muted)] font-mono-tabular">
                    <span>{t('實時自動頂屏結果')}</span>
                    <span>
                      {streamResult.tokens.length} {t('字已上屏')} · {streamResult.totalKeystrokes} {t('擊')}
                      {streamResult.tokens.length > 0 &&
                        ` · ${(streamResult.totalKeystrokes / streamResult.tokens.length).toFixed(2)} ${t('鍵/字')}`}
                    </span>
                  </div>

                  <div className="font-display text-2xl sm:text-3xl leading-relaxed text-[var(--dojo-text-bright)] tracking-wide break-all min-h-[40px]">
                    {streamResult.committedText || (
                      <span className="text-sm font-sans text-[var(--dojo-text-muted)]">
                        {t('開始敲擊任意 a–y 字母，觀察零空格自動切詞上屏…')}
                      </span>
                    )}
                    {streamResult.pendingBuffer && (
                      <span className="ml-1 inline-block font-mono-tabular text-base px-1.5 py-0.5 rounded bg-[var(--dojo-ochre-wash)] text-[var(--dojo-ochre)] align-baseline">
                        {streamResult.pendingBuffer}
                      </span>
                    )}
                  </div>

                  {/* Pending prefix preview */}
                  {streamResult.pendingCandidates.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--dojo-border)]/70 text-xs">
                      <span className="text-[var(--dojo-text-muted)]">{t('當前前綴候選')}：</span>
                      {streamResult.pendingCandidates.map((cand, i) => (
                        <span
                          key={`${cand.code}-${i}`}
                          className="font-mono-tabular text-[var(--dojo-text-sub)]"
                        >
                          <strong className="font-display text-sm text-[var(--dojo-text-bright)] mr-0.5">
                            {cand.char}
                          </strong>
                          {cand.code}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Token segmentation strip */}
                  {streamResult.tokens.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-2 border-t border-[var(--dojo-border)]/70">
                      {streamResult.tokens.map((tok, i) => (
                        <span
                          key={`${tok.code}-${i}`}
                          className="inline-flex items-baseline gap-1 px-2 py-0.5 rounded-md bg-[var(--dojo-surface)] border border-[var(--dojo-border)] text-xs font-mono-tabular"
                        >
                          <span className="font-display text-sm font-bold text-[var(--dojo-text-bright)]">
                            {tok.char}
                          </span>
                          <span className="text-[10px] text-[var(--dojo-text-muted)]">
                            {tok.code}
                          </span>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Right: Rime Export Panel */}
              <div className="lg:col-span-5 rounded-2xl border border-[var(--dojo-border)] bg-[var(--dojo-surface)]/80 p-5 space-y-4">
                <div>
                  <h2 className="text-sm font-bold text-[var(--dojo-text-bright)]">
                    {t('一鍵導出 Rime 輸入法方案')}
                  </h2>
                  <p className="text-xs text-[var(--dojo-text-muted)] mt-1 leading-relaxed">
                    {t('導出標準中州韻（小狼毫 / 鼠鬚管 / fcitx5-rime）方案與碼表，直接投入日常寫作實戰。')}
                  </p>
                </div>

                {/* Scope Toggle */}
                <div className="p-3 rounded-xl border border-[var(--dojo-border)] bg-[var(--dojo-surface-inset)]/70 space-y-2">
                  <div className="text-xs font-medium text-[var(--dojo-text)]">
                    {t('碼表收錄字集')}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        synth.playClick();
                        setIncludeTradInRime(false);
                      }}
                      className={`py-2 px-2.5 text-xs rounded-lg border transition-colors cursor-pointer ${
                        !includeTradInRime
                          ? 'border-[var(--dojo-ochre)] bg-[var(--dojo-surface-2)] text-[var(--dojo-text-bright)] font-semibold'
                          : 'border-[var(--dojo-border)] bg-[var(--dojo-surface)] text-[var(--dojo-text-sub)]'
                      }`}
                    >
                      {t('簡體核心 (4,651 字)')}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        synth.playClick();
                        setIncludeTradInRime(true);
                      }}
                      className={`py-2 px-2.5 text-xs rounded-lg border transition-colors cursor-pointer ${
                        includeTradInRime
                          ? 'border-[var(--dojo-ochre)] bg-[var(--dojo-surface-2)] text-[var(--dojo-text-bright)] font-semibold'
                          : 'border-[var(--dojo-border)] bg-[var(--dojo-surface)] text-[var(--dojo-text-sub)]'
                      }`}
                    >
                      {t('簡繁全庫 (6,726 字)')}
                    </button>
                  </div>
                </div>

                {/* Download Buttons */}
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => {
                      synth.playClick();
                      triggerTextDownload('somatic_a2.schema.yaml', generateRimeSomaticA2SchemaYaml());
                    }}
                    className="w-full flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-[var(--dojo-ochre)] text-[#0b1017] font-semibold text-xs sm:text-sm hover:brightness-110 transition-all cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Download className="w-4 h-4 shrink-0" />
                      <span>{t('下載方案檔')} somatic_a2.schema.yaml</span>
                    </span>
                    <ArrowRight className="w-4 h-4 shrink-0" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      synth.playClick();
                      triggerTextDownload(
                        'somatic_a2.dict.yaml',
                        generateRimeSomaticA2DictYaml(includeTradInRime)
                      );
                    }}
                    className="w-full flex items-center justify-between gap-3 px-4 py-3 rounded-xl border border-[var(--dojo-border-strong)] bg-[var(--dojo-surface-2)] hover:brightness-110 text-[var(--dojo-text-bright)] font-semibold text-xs sm:text-sm transition-all cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Download className="w-4 h-4 text-[var(--dojo-ochre)] shrink-0" />
                      <span>{t('下載碼表檔')} somatic_a2.dict.yaml</span>
                    </span>
                    <span className="text-[11px] font-mono-tabular text-[var(--dojo-text-muted)]">
                      {includeTradInRime ? '6,726' : '4,651'} {t('字')}
                    </span>
                  </button>
                </div>

                {/* Quick Regex Copy */}
                <div className="rounded-xl border border-[var(--dojo-border)] bg-[var(--dojo-surface-inset)]/70 p-3 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] text-[var(--dojo-text-muted)]">
                    <span>{t('Rime 核心自分割正則')}</span>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopy(
                          'regex',
                          "auto_select_pattern: '^[aeuio]$|^[bcdfghjklmnpqrstvwxy]{1,3}[aeuio]$|^[bcdfghjklmnpqrstvwxy]{4}$'"
                        )
                      }
                      className="inline-flex items-center gap-1 text-[var(--dojo-ochre)] hover:underline cursor-pointer"
                    >
                      {copiedKey === 'regex' ? (
                        <>
                          <Check className="w-3 h-3" />
                          <span>{t('已複製')}</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span>{t('複製')}</span>
                        </>
                      )}
                    </button>
                  </div>
                  <code className="block text-[11px] font-mono-tabular text-[var(--dojo-text)] break-all leading-relaxed">
                    ^[aeuio]$|^[bcdfghjklmnpqrstvwxy]{'{1,3}'}[aeuio]$|^[bcdfghjklmnpqrstvwxy]{'{4}'}$
                  </code>
                </div>

                {/* 3-Step Install Guide */}
                <div className="text-xs text-[var(--dojo-text-sub)] space-y-1.5 border-t border-[var(--dojo-border)] pt-3">
                  <div className="font-semibold text-[var(--dojo-text-bright)]">
                    {t('Rime 三步部署')}
                  </div>
                  <ol className="list-decimal list-inside space-y-1 text-[11px] leading-relaxed text-[var(--dojo-text-muted)]">
                    <li>{t('將兩個 .yaml 檔案放入 Rime 用戶資料夾（如 ~/Library/Rime 或 %APPDATA%\\Rime）。')}</li>
                    <li>{t('在 default.custom.yaml 的 schema_list 加入 - schema: somatic_a2。')}</li>
                    <li>{t('點擊「重新部署」，切換至「肌流A2·自分割」即可體驗全程零空格輸入。')}</li>
                  </ol>
                </div>
              </div>
            </div>
          )}
            </>
          )}
        </div>
      </main>
    </div>
  );
};
