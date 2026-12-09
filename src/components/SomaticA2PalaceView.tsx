import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Crosshair,
  Eye,
  Film,
  Sparkles,
} from 'lucide-react';
import { speech } from '../audio/speech';
import { synth } from '../audio/synth';
import { CALLIGRAPHY_GESTURE_BY_KEY } from '../data/calligraphyTopology';
import { encodeLingmingRoots, LINGMING_ROOT_MAP } from '../data/lingming';
import { EIGHT_FINGERS, KEY_MOTOR_VECTORS } from '../data/motorMotifTaxonomy';
import { PALACE_PDF_CHAMBERS } from '../data/palacePdfData';
import {
  FocalAffinityKind,
  getSomaticA2RadicalsByKey,
  getSomaticA2ShortCodes,
  getSomaticCorpus,
  SOMATIC_A2_B_META,
  SOMATIC_A2_KEYS_A_SET,
  SOMATIC_A2_KEYS_B_SET,
  SomaticA2RadicalInfo,
} from '../data/somaticA2Scheme';
import { ThemeMode } from '../data/theme';
import { useUiText } from '../data/uiScript';
import { isPuaChar, RadicalSymbol } from './ColorSplitGlyph';

export interface SomaticA2PalaceViewProps {
  themeMode: ThemeMode;
  selectedKey: string;
  onSelectKey: (key: string) => void;
  onInspectCharInDecomp?: (char: string) => void;
  onOpenMorphTheater?: (key: string) => void;
}

const KEYBOARD_ROWS: string[][] = [
  ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
  ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'],
  ['z', 'x', 'c', 'v', 'b', 'n', 'm'],
];

const ROW_OFFSETS = ['pl-0', 'pl-2.5 sm:pl-5', 'pl-6 sm:pl-12'];

type AffinityFilter = 'all' | 'focal' | 'migrated';

interface PuaPathSpec {
  path: string;
  cx: number;
  cy: number;
  r: number;
}

let puaSvgCache: Map<string, PuaPathSpec> | null = null;
function getPuaSvgSpec(ch: string): PuaPathSpec | null {
  if (!puaSvgCache) {
    puaSvgCache = new Map<string, PuaPathSpec>();
    for (const chamber of Object.values(PALACE_PDF_CHAMBERS)) {
      if (chamber.monument.rawChar && chamber.monument.path) {
        puaSvgCache.set(chamber.monument.rawChar, {
          path: chamber.monument.path,
          cx: chamber.monument.cx,
          cy: chamber.monument.cy,
          r: chamber.monument.r,
        });
      }
      for (const n of chamber.nodes) {
        if (n.path && !puaSvgCache.has(n.rawChar)) {
          puaSvgCache.set(n.rawChar, {
            path: n.path,
            cx: n.cx,
            cy: n.cy,
            r: n.r,
          });
        }
      }
    }
  }
  return puaSvgCache.get(ch) ?? null;
}

const PUA_UNICODE_MAP: Record<string, string> = {
  '': '纟',
  '': '衤',
  '': '阝',
  '': '礻',
  '': '钅',
  '': '亻',
  '': '饣',
  '': '忄',
  '': '冫',
  '': '扌',
  '': '刂',
  '': '氵',
  '': '犭',
  '': '讠',
};

function getTierColor(idx: number, isWash: boolean): string {
  if (idx === 0) return isWash ? '#1C1A17' : '#F4EFE6';
  if (idx <= 4) return isWash ? '#117A8B' : '#22B8CF';
  if (idx <= 11) return isWash ? '#9E3377' : '#D65DB1';
  return isWash ? '#BA394B' : '#EB5368';
}

function getAffinityText(kind: FocalAffinityKind): string {
  if (kind === 'exact') return '焦點本位';
  if (kind === 'near_axis') return '中指軸鄰位';
  return '手感優遷';
}

const SvgRadicalGlyph: React.FC<{
  glyph: string;
  x: number;
  y: number;
  size: number;
  fill: string;
  opacity?: number;
}> = ({ glyph, x, y, size, fill, opacity = 1 }) => {
  if (isPuaChar(glyph)) {
    const spec = getPuaSvgSpec(glyph);
    if (spec && spec.path) {
      const box = Math.max(spec.r * 2.4, 6.4);
      const scale = size / box;
      return (
        <g
          transform={`translate(${x.toFixed(2)}, ${y.toFixed(2)}) scale(${scale.toFixed(4)}) translate(${(-spec.cx).toFixed(2)}, ${(-spec.cy).toFixed(2)})`}
          opacity={opacity}
        >
          <path d={spec.path} fill={fill} />
        </g>
      );
    }
  }
  const textChar = isPuaChar(glyph) ? PUA_UNICODE_MAP[glyph] ?? glyph : glyph;
  return (
    <text
      x={x}
      y={y + size * 0.34}
      textAnchor="middle"
      fontSize={size}
      fontWeight="700"
      fontFamily="'Noto Serif TC', 'Noto Serif SC', serif"
      fill={fill}
      opacity={opacity}
      style={{ pointerEvents: 'none', userSelect: 'none' }}
    >
      {textChar}
    </text>
  );
};

export const SomaticA2PalaceView: React.FC<SomaticA2PalaceViewProps> = ({
  themeMode,
  selectedKey,
  onSelectKey,
  onInspectCharInDecomp,
  onOpenMorphTheater,
}) => {
  const t = useUiText();
  const isWash = themeMode === 'wash';

  const [affinityFilter, setAffinityFilter] = useState<AffinityFilter>('all');
  const [showOriginLines, setShowOriginLines] = useState<boolean>(true);
  const [selectedRootStr, setSelectedRootStr] = useState<string | null>(null);

  const keyRadicals = useMemo(
    () => getSomaticA2RadicalsByKey(selectedKey),
    [selectedKey]
  );

  // Also precompute per-key summary for all 25 keys (top primary + sub anchors + affinity mix)
  const keySummaryMap = useMemo(() => {
    const map = new Map<
      string,
      {
        radicals: SomaticA2RadicalInfo[];
        primary: SomaticA2RadicalInfo | null;
        subs: string[];
        focalCount: number;
      }
    >();
    const allKeys = [...KEYBOARD_ROWS.flat().filter((k) => k !== 'z')];
    for (const k of allKeys) {
      const list = getSomaticA2RadicalsByKey(k);
      const focalCount = list.filter((r) => r.affinity !== 'ergo_migrated').length;
      map.set(k, {
        radicals: list,
        primary: list[0] ?? null,
        subs: list.slice(1, 4).map((r) => r.root),
        focalCount,
      });
    }
    return map;
  }, []);

  const shortCodes = useMemo(() => getSomaticA2ShortCodes(), []);
  const bShortCodesForKey = useMemo(() => {
    if (!SOMATIC_A2_KEYS_B_SET.has(selectedKey)) return [];
    return shortCodes.filter((s) => s.shortCode.endsWith(selectedKey)).slice(0, 14);
  }, [selectedKey, shortCodes]);

  const filteredRadicals = useMemo(() => {
    if (affinityFilter === 'focal') {
      return keyRadicals.filter((r) => r.affinity !== 'ergo_migrated');
    }
    if (affinityFilter === 'migrated') {
      return keyRadicals.filter((r) => r.affinity === 'ergo_migrated');
    }
    return keyRadicals;
  }, [keyRadicals, affinityFilter]);

  const activeRadical = useMemo(() => {
    if (selectedRootStr) {
      const found = keyRadicals.find((r) => r.root === selectedRootStr);
      if (found) return found;
    }
    return filteredRadicals[0] ?? keyRadicals[0] ?? null;
  }, [keyRadicals, filteredRadicals, selectedRootStr]);

  // Reset selected radical when switching keys
  useEffect(() => {
    setSelectedRootStr(keyRadicals[0]?.root ?? null);
  }, [selectedKey, keyRadicals]);

  // Keyboard listener matching MemoryPalaceCloud
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      const k = e.key.toLowerCase();
      if (SOMATIC_A2_KEYS_A_SET.has(k) || SOMATIC_A2_KEYS_B_SET.has(k)) {
        e.preventDefault();
        synth.playClick();
        onSelectKey(k);
        const primary = keySummaryMap.get(k)?.primary;
        if (primary) speech.speakGlyph(primary.root);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onSelectKey, keySummaryMap]);

  // Example Simplified Hanzi containing activeRadical
  const sampleCharsForRadical = useMemo(() => {
    if (!activeRadical) return [];
    const target = activeRadical.root;
    const corpus = getSomaticCorpus(false);
    const hits: Array<{ char: string; roots: string[] }> = [];
    for (const entry of corpus) {
      if (entry.roots.includes(target)) {
        hits.push({ char: entry.char, roots: entry.roots });
        if (hits.length >= 8) break;
      }
    }
    return hits;
  }, [activeRadical]);

  const isBKey = SOMATIC_A2_KEYS_B_SET.has(selectedKey);
  const bMeta = SOMATIC_A2_B_META[selectedKey];
  const gesture = CALLIGRAPHY_GESTURE_BY_KEY.get(selectedKey);
  const motorVec = KEY_MOTOR_VECTORS[selectedKey];
  const fingerInfo = motorVec ? EIGHT_FINGERS.find((f) => f.id === motorVec.fingerId) ?? null : null;
  const isLeft = motorVec?.hand === 'left';
  const chamberColor = isBKey
    ? isWash
      ? '#B46917'
      : '#E5A84B'
    : isLeft
      ? isWash
        ? '#181817'
        : '#38A885'
      : isWash
        ? '#3E5E8A'
        : '#4F86C6';

  // Constellation node geometry (top 28 frequency-ordered radicals placed in 3 radial rings)
  const constellationNodes = useMemo(() => {
    const visibleList = keyRadicals.slice(0, 29);
    const center = visibleList[0] ?? null;
    const ring1 = visibleList.slice(1, 6);
    const ring2 = visibleList.slice(6, 15);
    const ring3 = visibleList.slice(15, 29);

    const placeRing = (
      items: SomaticA2RadicalInfo[],
      radius: number,
      startAngleDeg: number,
      baseIdx: number
    ) =>
      items.map((item, idx) => {
        const angle =
          ((startAngleDeg + (360 / Math.max(1, items.length)) * idx) * Math.PI) / 180;
        return {
          info: item,
          rankIdx: baseIdx + idx,
          x: Math.cos(angle) * radius,
          y: Math.sin(angle) * radius,
        };
      });

    return {
      center,
      satellites: [
        ...placeRing(ring1, 56, -90, 1),
        ...placeRing(ring2, 98, -68, 6),
        ...placeRing(ring3, 134, -45, 15),
      ],
    };
  }, [keyRadicals]);

  const focalKeptCount = keyRadicals.filter((r) => r.affinity !== 'ergo_migrated').length;
  const migratedCount = keyRadicals.length - focalKeptCount;

  // Group filtered radicals into 4 Pareto tiers matching MemoryPalaceCloud
  const rankTiers = useMemo(() => {
    const indexMap = new Map(keyRadicals.map((r, i) => [r.root, i]));
    const buckets: Array<{ label: string; colorIdx: number; items: SomaticA2RadicalInfo[] }> = [
      { label: '#1 主導核心根', colorIdx: 0, items: [] },
      { label: '第 2–5 高頻骨幹', colorIdx: 2, items: [] },
      { label: '第 6–12 中頻字根', colorIdx: 7, items: [] },
      { label: '第 13+ 其餘擴展', colorIdx: 15, items: [] },
    ];
    for (const r of filteredRadicals) {
      const idx = indexMap.get(r.root) ?? 99;
      if (idx === 0) buckets[0].items.push(r);
      else if (idx <= 4) buckets[1].items.push(r);
      else if (idx <= 11) buckets[2].items.push(r);
      else buckets[3].items.push(r);
    }
    return buckets.filter((b) => b.items.length > 0);
  }, [keyRadicals, filteredRadicals]);

  return (
    <div className="space-y-4 wash-enter">
      {/* Section 1: 25-Key Spatial Memory Palace Matrix */}
      <section aria-label={t('肌流 A2 25 鍵記憶宮殿陣列')}>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5 text-xs text-[var(--dojo-text-sub)]">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5">
              <span className={`w-2.5 h-1 rounded-sm ${isWash ? 'bg-[#181817]' : 'bg-[#38A885]'}`} />
              <span>{t('A 區左手 10 焦點鍵')}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className={`w-2.5 h-1 rounded-sm ${isWash ? 'bg-[#3E5E8A]' : 'bg-[#4F86C6]'}`} />
              <span>{t('A 區右手 10 焦點鍵')}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-1 rounded-sm bg-[var(--dojo-ochre)]" />
              <span>{t('B 區 5 個拍尾收勢鍵（a了 e的 u不 i是 o我）')}</span>
            </span>
            <span className="text-[var(--dojo-text-muted)]">
              {t('點擊或直敲鍵盤切換宮殿 · 保留焦點骨架 ＋ 純手感優遷降重指')}
            </span>
          </div>
          <span className="font-mono-tabular text-[var(--dojo-text-muted)]">
            {t('20A 主體 + 5B 定界 = 25 鍵')}
          </span>
        </div>

        <div className="flex flex-col gap-1.5">
          {KEYBOARD_ROWS.map((row, rIdx) => (
            <div
              key={rIdx}
              className={`flex items-stretch justify-center gap-1.5 sm:gap-2 ${ROW_OFFSETS[rIdx]}`}
            >
              {row.map((k) => {
                if (k === 'z') {
                  return (
                    <div
                      key={k}
                      className="flex flex-col justify-between items-center rounded-lg border border-[var(--dojo-border)] bg-[var(--dojo-surface)] px-1.5 py-1.5 opacity-50"
                      style={{ width: 'clamp(56px, 8.6vw, 96px)', minHeight: '62px' }}
                    >
                      <span className="self-start font-mono-tabular text-[10px] font-bold text-[var(--dojo-text-muted)]">
                        Z
                      </span>
                      <span className="text-[11px] text-[var(--dojo-text-sub)] font-medium">{t('不用')}</span>
                      <span className="font-mono-tabular text-[9px] text-[var(--dojo-text-muted)]">{t('零小指壓')}</span>
                    </div>
                  );
                }

                const summary = keySummaryMap.get(k);
                const isSelected = selectedKey === k;
                const bInfo = SOMATIC_A2_B_META[k];
                const isB = Boolean(bInfo);
                const vec = KEY_MOTOR_VECTORS[k];
                const leftSide = vec?.hand === 'left';
                const accent = isB
                  ? isWash
                    ? '#B46917'
                    : '#E5A84B'
                  : leftSide
                    ? isWash
                      ? '#181817'
                      : '#38A885'
                    : isWash
                      ? '#3E5E8A'
                      : '#4F86C6';

                const radCount = summary?.radicals.length ?? 0;
                const focalPct =
                  radCount > 0 && summary ? Math.round((summary.focalCount / radCount) * 100) : 0;

                return (
                  <button
                    key={k}
                    type="button"
                    onClick={() => {
                      synth.playClick();
                      onSelectKey(k);
                      if (summary?.primary) speech.speakGlyph(summary.primary.root);
                    }}
                    className="keycap-surface relative flex flex-col justify-between items-center rounded-lg border px-1.5 py-1.5 text-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dojo-ochre)]"
                    style={{
                      width: 'clamp(56px, 8.6vw, 96px)',
                      minHeight: '62px',
                      backgroundColor: isSelected
                        ? isB
                          ? 'rgba(229, 168, 75, 0.20)'
                          : leftSide
                            ? isWash
                              ? 'rgba(20, 20, 18, 0.14)'
                              : 'rgba(56, 168, 133, 0.22)'
                            : isWash
                              ? 'rgba(62, 94, 138, 0.14)'
                              : 'rgba(79, 134, 198, 0.22)'
                        : isB
                          ? isWash
                            ? '#FAF2E4'
                            : '#1C1A16'
                          : isWash
                            ? '#F8F7F3'
                            : '#161C27',
                      borderColor: isSelected
                        ? accent
                        : isB
                          ? isWash
                            ? 'rgba(180, 105, 23, 0.35)'
                            : 'rgba(229, 168, 75, 0.35)'
                          : isWash
                            ? 'rgba(20, 20, 18, 0.16)'
                            : 'rgba(242, 238, 230, 0.12)',
                      boxShadow: isSelected
                        ? `0 0 0 1px ${accent}, 0 4px 14px ${isWash ? 'rgba(20,20,18,0.14)' : 'rgba(0,0,0,0.45)'}`
                        : isWash
                          ? '0 2px 0 #C4C2BA'
                          : '0 2px 0 #090C11',
                    }}
                  >
                    <div className="w-full flex items-center justify-between">
                      <span
                        className="font-mono-tabular text-[10px] font-bold"
                        style={{ color: isSelected ? (isWash ? '#12110F' : '#FFFFFF') : accent }}
                      >
                        {k.toUpperCase()}
                      </span>
                      <span className="font-mono-tabular text-[9px] text-[var(--dojo-text-muted)]">
                        {isB ? t('B收勢') : `${radCount}${t('根')}`}
                      </span>
                    </div>

                    {isB && bInfo ? (
                      <>
                        <span className="font-display text-lg font-bold text-[var(--dojo-text-bright)] leading-none my-0.5">
                          {bInfo.ultraShortChar}
                        </span>
                        <span className="text-[9px] text-[var(--dojo-ochre)] truncate max-w-full">
                          {radCount}{t('尾')}
                        </span>
                      </>
                    ) : (
                      <>
                        <span className="font-display text-lg font-bold text-[var(--dojo-text-bright)] leading-none my-0.5">
                          {summary?.primary ? <RadicalSymbol glyph={summary.primary.root} /> : '—'}
                        </span>
                        <span className="text-[9px] text-[var(--dojo-text-sub)] truncate max-w-full leading-tight flex items-center justify-center gap-0.5">
                          {(summary?.subs ?? []).map((s, idx) => (
                            <span key={`${k}_sub_${idx}`}>
                              <RadicalSymbol glyph={s} />
                            </span>
                          ))}
                        </span>
                        <div className="w-full h-[2px] bg-[var(--dojo-border)] rounded-full overflow-hidden mt-1" title={`${t('焦點保留比例')} ${focalPct}%`}>
                          <div
                            className="h-full"
                            style={{
                              width: `${Math.max(12, focalPct)}%`,
                              backgroundColor: accent,
                            }}
                          />
                        </div>
                      </>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </section>

      {/* Section 2: Frequency Constellation Stage + Clustered Inspector (Matching MemoryPalaceCloud layout) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 bg-[var(--dojo-surface)] border border-[var(--dojo-border)] rounded-xl p-4 sm:p-5">
        {/* Left 5 cols: SVG Spatial Frequency Constellation */}
        <div className="lg:col-span-5 flex flex-col justify-between bg-[var(--dojo-surface-inset)] rounded-xl border border-[var(--dojo-border)] p-4">
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="font-mono-tabular text-sm font-bold shrink-0"
                  style={{ color: chamberColor }}
                >
                  {selectedKey.toUpperCase()} {t(isBKey ? '鍵收勢宮殿' : '鍵焦點宮殿')}
                </span>
                <span aria-hidden="true" className="text-[var(--dojo-text-muted)]">·</span>
                <span className="text-[var(--dojo-text-sub)] truncate">
                  {fingerInfo ? t(fingerInfo.fullLabel) : ''}
                </span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <span className="font-mono-tabular text-[var(--dojo-text-muted)]">
                  {keyRadicals.length} {t('根')}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    synth.playClick();
                    setShowOriginLines((v) => !v);
                  }}
                  className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
                    showOriginLines
                      ? 'bg-[var(--dojo-pine-wash)] border-[var(--dojo-pine)]/55 text-[var(--dojo-pine-text)]'
                      : 'bg-[var(--dojo-surface)] border-[var(--dojo-border)] text-[var(--dojo-text-sub)]'
                  }`}
                >
                  <Crosshair className="w-3 h-3" />
                  <span>{t('焦點聯繫線')}</span>
                </button>
              </div>
            </div>

            {/* Frequency Tier + Affinity Legend */}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[var(--dojo-text-sub)]">
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: getTierColor(0, isWash) }} />
                <span>{t('#1 主根')}</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: getTierColor(2, isWash) }} />
                <span>{t('第 2–5')}</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: getTierColor(7, isWash) }} />
                <span>{t('第 6–12')}</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: getTierColor(15, isWash) }} />
                <span>{t('其餘')}</span>
              </span>
              <span className="text-[var(--dojo-text-muted)]">
                · {t('實線環=焦點本位 / 虛線環=手感優遷')}
              </span>
            </div>
          </div>

          {/* Interactive SVG Radial Constellation */}
          <div className="flex-1 min-h-[280px] flex items-center justify-center my-2">
            <svg
              viewBox="-162 -162 324 324"
              className="w-full max-w-[330px] h-auto select-none"
              role="img"
              aria-label={`${selectedKey.toUpperCase()} ${t('鍵頻率字根星雲圖')}`}
            >
              {/* Concentric Frequency Orbit Rings */}
              {[56, 98, 134].map((r) => (
                <circle
                  key={r}
                  cx="0"
                  cy="0"
                  r={r}
                  fill="none"
                  stroke={isWash ? 'rgba(20,20,18,0.1)' : 'rgba(242,238,230,0.09)'}
                  strokeWidth="1"
                  strokeDasharray={r === 134 ? '3 4' : undefined}
                />
              ))}
              <line
                x1="-148"
                y1="0"
                x2="148"
                y2="0"
                stroke={isWash ? 'rgba(20,20,18,0.06)' : 'rgba(242,238,230,0.06)'}
                strokeWidth="1"
              />
              <line
                x1="0"
                y1="-148"
                x2="0"
                y2="148"
                stroke={isWash ? 'rgba(20,20,18,0.06)' : 'rgba(242,238,230,0.06)'}
                strokeWidth="1"
              />

              {/* Origin lines from center focal anchor */}
              {showOriginLines &&
                constellationNodes.satellites.map((sat) => {
                  const isActive = activeRadical?.root === sat.info.root;
                  const isMigrated = sat.info.affinity === 'ergo_migrated';
                  const dimmed =
                    (affinityFilter === 'focal' && isMigrated) ||
                    (affinityFilter === 'migrated' && !isMigrated);
                  if (dimmed) return null;
                  return (
                    <line
                      key={`ray_${sat.info.root}`}
                      x1="0"
                      y1="0"
                      x2={sat.x}
                      y2={sat.y}
                      stroke={isActive ? 'var(--dojo-ochre)' : getTierColor(sat.rankIdx, isWash)}
                      strokeWidth={isActive ? 1.8 : 0.8}
                      strokeDasharray={isMigrated ? '3 3' : undefined}
                      opacity={isActive ? 0.9 : 0.28}
                    />
                  );
                })}

              {/* Center Focal Anchor (#1 Root or B-Key Direct Word) */}
              {constellationNodes.center && (
                <g
                  className="cursor-pointer"
                  onClick={() => {
                    synth.playClick();
                    setSelectedRootStr(constellationNodes.center!.root);
                    speech.speakGlyph(constellationNodes.center!.root);
                  }}
                >
                  <circle
                    cx="0"
                    cy="0"
                    r="28"
                    fill={isWash ? 'rgba(255,252,246,0.9)' : 'rgba(20,26,38,0.9)'}
                    stroke={
                      activeRadical?.root === constellationNodes.center.root
                        ? 'var(--dojo-ochre)'
                        : chamberColor
                    }
                    strokeWidth={activeRadical?.root === constellationNodes.center.root ? 2.4 : 1.5}
                  />
                  {isBKey && bMeta ? (
                    <text
                      x="0"
                      y="10"
                      textAnchor="middle"
                      fontSize="28"
                      fontWeight="700"
                      fontFamily="'Noto Serif TC', serif"
                      fill={isWash ? '#1C1A17' : '#F4EFE6'}
                    >
                      {bMeta.ultraShortChar}
                    </text>
                  ) : (
                    <SvgRadicalGlyph
                      glyph={constellationNodes.center.root}
                      x={0}
                      y={0}
                      size={30}
                      fill={getTierColor(0, isWash)}
                    />
                  )}
                </g>
              )}

              {/* Satellite Radicals */}
              {constellationNodes.satellites.map((sat) => {
                const isActive = activeRadical?.root === sat.info.root;
                const isMigrated = sat.info.affinity === 'ergo_migrated';
                const dimmed =
                  (affinityFilter === 'focal' && isMigrated) ||
                  (affinityFilter === 'migrated' && !isMigrated);
                const color = getTierColor(sat.rankIdx, isWash);
                const nodeRadius = sat.rankIdx <= 4 ? 15.5 : sat.rankIdx <= 11 ? 13.5 : 11.5;

                return (
                  <g
                    key={`sat_${sat.info.root}`}
                    className="cursor-pointer"
                    opacity={dimmed ? 0.16 : 1}
                    onClick={() => {
                      synth.playClick();
                      setSelectedRootStr(sat.info.root);
                      speech.speakGlyph(sat.info.root);
                    }}
                  >
                    <circle
                      cx={sat.x}
                      cy={sat.y}
                      r={isActive ? nodeRadius + 3 : nodeRadius}
                      fill={isWash ? 'rgba(250,248,242,0.94)' : 'rgba(17,23,33,0.92)'}
                      stroke={isActive ? 'var(--dojo-ochre)' : color}
                      strokeWidth={isActive ? 2.2 : 1.15}
                      strokeDasharray={isMigrated ? '2.5 2.5' : undefined}
                    />
                    <SvgRadicalGlyph
                      glyph={sat.info.root}
                      x={sat.x}
                      y={sat.y}
                      size={sat.rankIdx <= 4 ? 17 : 14}
                      fill={isActive ? (isWash ? '#9E540B' : '#F3B248') : color}
                    />
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Focal Archetype Description Footer */}
          <div className="pt-2.5 border-t border-[var(--dojo-border)] text-xs flex items-center justify-between gap-2">
            <div className="min-w-0">
              {isBKey && bMeta ? (
                <div className="text-[var(--dojo-text-sub)] truncate">
                  <span className="font-semibold text-[var(--dojo-ochre)]">{t(bMeta.reachLabel)}</span>
                  <span className="mx-1.5 text-[var(--dojo-text-muted)]">·</span>
                  <span>{t(bMeta.somaticCue)}</span>
                </div>
              ) : (
                <div className="text-[var(--dojo-text-sub)] truncate">
                  <span className="font-semibold text-[var(--dojo-text-bright)]">
                    {gesture ? t(gesture.techniqueName) : ''}
                  </span>
                  <span className="mx-1.5 text-[var(--dojo-text-muted)]">·</span>
                  <span>{gesture ? t(gesture.topoBrief) : ''}</span>
                </div>
              )}
            </div>
            {onOpenMorphTheater && (
              <button
                type="button"
                onClick={() => {
                  synth.playClick();
                  onOpenMorphTheater(selectedKey);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--dojo-border)] bg-[var(--dojo-surface)] hover:bg-[var(--dojo-surface-2)] text-[11px] font-semibold text-[var(--dojo-ochre)] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Film className="w-3 h-3" />
                <span>{t('看演化動畫')}</span>
              </button>
            )}
          </div>
        </div>

        {/* Right 7 cols: Affinity Filter + Tiered Clusters + Deep Radical Inspector */}
        <div className="lg:col-span-7 flex flex-col justify-between gap-3">
          {/* Header summary & filter */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[var(--dojo-border)]">
            <div className="text-xs text-[var(--dojo-text-sub)] font-mono-tabular flex flex-wrap items-center gap-2">
              {isBKey ? (
                <span>
                  {t('收勢一簡')}: <strong className="text-[var(--dojo-ochre)]">{bMeta?.ultraShortChar}({selectedKey})</strong>
                  {' · '}
                  {t('本鍵作為拍尾定界共承載')} {keyRadicals.length} {t('字根')}
                </span>
              ) : (
                <span>
                  {t('焦點本位/鄰軸')}: <strong className="text-[var(--dojo-pine-text)]">{focalKeptCount}</strong>
                  {' · '}
                  {t('跨手手感優遷')}: <strong className="text-[var(--dojo-ochre)]">{migratedCount}</strong>
                </span>
              )}
            </div>

            {!isBKey && (
              <div className="inline-flex items-center p-0.5 rounded-lg border border-[var(--dojo-border)] bg-[var(--dojo-surface-inset)]">
                {(
                  [
                    { id: 'all', label: '全部' },
                    { id: 'focal', label: '保留焦點' },
                    { id: 'migrated', label: '手感優遷' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => {
                      synth.playClick();
                      setAffinityFilter(f.id);
                    }}
                    className={`px-2 py-1 text-[11px] rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      affinityFilter === f.id
                        ? 'bg-[var(--dojo-surface-2)] text-[var(--dojo-text-bright)] font-semibold'
                        : 'text-[var(--dojo-text-sub)] hover:text-[var(--dojo-text)]'
                    }`}
                  >
                    {t(f.label)}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Frequency-Tiered Radical Matrix */}
          <div className="space-y-3 max-h-[290px] overflow-y-auto pr-1">
            {rankTiers.map((tier) => (
              <div key={tier.label} className="space-y-1.5">
                <div className="flex items-center gap-2 text-[11px] font-semibold text-[var(--dojo-text-sub)]">
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: getTierColor(tier.colorIdx, isWash) }}
                  />
                  <span>{t(tier.label)}</span>
                  <span className="font-mono-tabular text-[var(--dojo-text-muted)]">
                    ({tier.items.length})
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {tier.items.map((r) => {
                    const isSelected = activeRadical?.root === r.root;
                    const isMigrated = r.affinity === 'ergo_migrated';
                    return (
                      <button
                        key={r.root}
                        type="button"
                        onClick={() => {
                          synth.playClick();
                          setSelectedRootStr(r.root);
                          speech.speakGlyph(r.root);
                        }}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs transition-colors cursor-pointer ${
                          isSelected
                            ? 'border-[var(--dojo-ochre)] bg-[var(--dojo-ochre-wash)]/75 text-[var(--dojo-text-bright)]'
                            : 'border-[var(--dojo-border)] bg-[var(--dojo-surface-inset)] hover:bg-[var(--dojo-surface-2)] text-[var(--dojo-text)]'
                        }`}
                      >
                        <span className="font-display text-base font-bold leading-none">
                          <RadicalSymbol glyph={r.root} />
                        </span>
                        <span className="font-mono-tabular text-[11px] text-[var(--dojo-text-sub)]">
                          {r.code}
                        </span>
                        <span
                          className={`text-[10px] ${
                            isMigrated ? 'text-[var(--dojo-ochre)]' : 'text-[var(--dojo-pine-text)]'
                          }`}
                          title={t(getAffinityText(r.affinity))}
                        >
                          {isMigrated ? '↗' : '●'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* B-key 2-key conflict-free short code strip when inspecting a B key */}
          {isBKey && bShortCodesForKey.length > 0 && (
            <div className="rounded-lg border border-[var(--dojo-border)] bg-[var(--dojo-surface-inset)] p-3 space-y-1.5">
              <div className="text-[11px] font-semibold text-[var(--dojo-ochre)]">
                {t(`以 ${selectedKey.toUpperCase()} 鍵收勢的無衝突二簡 (AB)`)}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {bShortCodesForKey.map((sc) => (
                  <button
                    key={sc.char}
                    type="button"
                    onClick={() => {
                      synth.playClick();
                      onInspectCharInDecomp?.(sc.char);
                    }}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[var(--dojo-border)] bg-[var(--dojo-surface)] hover:border-[var(--dojo-ochre)] text-xs cursor-pointer"
                  >
                    <span className="font-display font-bold text-[var(--dojo-text-bright)]">{sc.char}</span>
                    <span className="font-mono-tabular text-[11px] text-[var(--dojo-ochre)]">{sc.shortCode}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Deep Radical Inspector Card */}
          {activeRadical && (
            <div className="rounded-xl border border-[var(--dojo-border-strong)] bg-[var(--dojo-surface-inset)] p-3.5 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-14 h-14 rounded-xl border border-[var(--dojo-border)] bg-[var(--dojo-surface)] flex items-center justify-center font-display text-3xl font-bold text-[var(--dojo-text-bright)] shrink-0">
                    <RadicalSymbol glyph={activeRadical.root} />
                  </div>
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono-tabular font-bold text-sm text-[var(--dojo-ochre)]">
                        {activeRadical.a1.toUpperCase()} · {activeRadical.a2.toUpperCase()} · {activeRadical.b1.toUpperCase()}
                      </span>
                      <span className="text-[var(--dojo-text-muted)]">/</span>
                      <span
                        className={`font-semibold ${
                          activeRadical.affinity === 'ergo_migrated'
                            ? 'text-[var(--dojo-ochre)]'
                            : 'text-[var(--dojo-pine-text)]'
                        }`}
                      >
                        {t(getAffinityText(activeRadical.affinity))}
                      </span>
                    </div>
                    <div className="text-xs text-[var(--dojo-text-sub)]">
                      {activeRadical.origFocalKey ? (
                        activeRadical.origFocalKey === activeRadical.a1 ? (
                          <span>
                            {t(`原靈明即在 ${activeRadical.origFocalKey.toUpperCase()} 鍵，A2 直接承接本位焦點，只重排次鍵與收勢拍`)}
                          </span>
                        ) : (
                          <span>
                            {t(
                              `原靈明位於 ${activeRadical.origFocalKey.toUpperCase()} 鍵（原碼 ${
                                LINGMING_ROOT_MAP.get(activeRadical.root)?.ma ?? '—'
                              }）→ A2 遷入 ${activeRadical.a1.toUpperCase()} 鍵（降同指連擊）`
                            )}
                          </span>
                        )
                      ) : (
                        <span>{t(`純肌流新配 A2 鍵位：${activeRadical.code}`)}</span>
                      )}
                    </div>
                  </div>
                </div>

                {/* 3-Beat Finger Flow Breakdown */}
                <div className="flex items-center gap-1.5 text-[11px] font-mono-tabular">
                  {[
                    { slot: 'a1 領起', key: activeRadical.a1, tone: 'a' },
                    { slot: 'a2 次鍵', key: activeRadical.a2, tone: 'a' },
                    { slot: 'b1 收勢', key: activeRadical.b1, tone: 'b' },
                  ].map((step, i) => {
                    const fv = KEY_MOTOR_VECTORS[step.key];
                    const fName = fv ? EIGHT_FINGERS.find((f) => f.id === fv.fingerId)?.shortLabel ?? '' : '';
                    return (
                      <React.Fragment key={step.slot}>
                        {i > 0 && <ArrowRight className="w-3 h-3 text-[var(--dojo-text-muted)]" />}
                        <div className="px-2 py-1 rounded border border-[var(--dojo-border)] bg-[var(--dojo-surface)] text-center">
                          <div className="text-[9px] text-[var(--dojo-text-muted)]">{t(step.slot)}</div>
                          <div
                            className={`font-bold ${
                              step.tone === 'b' ? 'text-[var(--dojo-ochre)]' : 'text-[var(--dojo-pine-text)]'
                            }`}
                          >
                            {step.key.toUpperCase()}
                          </div>
                          <div className="text-[9px] text-[var(--dojo-text-sub)]">{t(fName)}</div>
                        </div>
                      </React.Fragment>
                    );
                  })}
                </div>
              </div>

              {/* Clickable Sample Hanzi strip */}
              {sampleCharsForRadical.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--dojo-border)]">
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    <span className="text-[11px] text-[var(--dojo-text-muted)] flex items-center gap-1">
                      <Sparkles className="w-3 h-3 text-[var(--dojo-ochre)]" />
                      <span>{t('含此根示例（點字看彩墨拆解）：')}</span>
                    </span>
                    {sampleCharsForRadical.map((item) => {
                      const lm = encodeLingmingRoots(item.roots);
                      return (
                        <button
                          key={item.char}
                          type="button"
                          onClick={() => {
                            synth.playClick();
                            onInspectCharInDecomp?.(item.char);
                          }}
                          title={`${t('原靈明')}: ${lm.code}`}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-[var(--dojo-border)] bg-[var(--dojo-surface)] hover:border-[var(--dojo-ochre)] text-xs cursor-pointer transition-colors"
                        >
                          <span className="font-display font-bold text-[var(--dojo-text-bright)]">
                            {item.char}
                          </span>
                          <Eye className="w-3 h-3 text-[var(--dojo-text-muted)]" />
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
