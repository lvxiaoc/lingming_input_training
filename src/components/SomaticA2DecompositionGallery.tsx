import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Compass,
  Film,
  Search,
  Sparkles,
} from 'lucide-react';
import { synth } from '../audio/synth';
import { HUANGTING_CHAR_MAP } from '../data/huangtingjing';
import {
  loadUserHuangtingOverrides,
  resolveHuangtingCharInfo,
} from '../data/huangtingOverrides';
import { encodeLingmingRoots, LINGMING_ROOT_MAP } from '../data/lingming';
import { LINGMING_SHORT_CODES } from '../data/lingmingShortCodes';
import { EIGHT_FINGERS, KEY_MOTOR_VECTORS } from '../data/motorMotifTaxonomy';
import {
  encodeSomaticA2Roots,
  getSomaticA2Radical,
  getSomaticA2ShortCodes,
  getYuhaoCharRoots,
  SOMATIC_A2_KEYS_B_SET,
  SomaticA2RhythmPattern,
} from '../data/somaticA2Scheme';
import { ThemeMode } from '../data/theme';
import { useUiText } from '../data/uiScript';
import { XRAY_HANZI_BY_CHAR } from '../data/xrayHanziData';
import { ColorSplitGlyph, getRootColor, RadicalSymbol } from './ColorSplitGlyph';

export interface SomaticA2DecompositionGalleryProps {
  themeMode: ThemeMode;
  focusedChar?: string | null;
  onOpenKeyInPalace?: (key: string) => void;
  onOpenKeyInMorph?: (key: string) => void;
}

type PatternFilter = 'all' | SomaticA2RhythmPattern | 'short';

interface CuratedExemplar {
  char: string;
  tag: string;
  whyNote: string;
}

const CURATED_EXEMPLARS: CuratedExemplar[] = [
  // 1-root AAB & 1-key short
  { char: '了', tag: '獨體 · B 一簡', whyNote: '獨體單根直接取 a1·a2·b1 (hke)，高頻一簡落 A 鍵直上。' },
  { char: '不', tag: '獨體 · B 一簡', whyNote: '獨體字根 a1=j 與鄰鍵平衡，高頻一簡落 U 鍵一指直出。' },
  { char: '山', tag: '獨體 · AAB', whyNote: '單根三鍵 sko，保留靈明原焦點 s 鍵，不再記聲韻。' },
  { char: '日', tag: '獨體 · AAB', whyNote: '單根三鍵 hde，H 鍵起勢右中→左中→左中，手型乾淨。' },
  { char: '水', tag: '獨體 · AAB', whyNote: '單根四筆取 dli，不必記憶大/小根特例。' },
  { char: '火', tag: '獨體 · AAB', whyNote: '獨體火取 pku，P 鍵包夾雙點焦點與靈明脈絡一致。' },

  // 2-root AA'AB (4 keys)
  { char: '灵', tag: '雙根 · AA\'AB', whyNote: '首根彐(bk·)補次鍵再接末根火(·pu) → bkpu，零大根免三判斷。' },
  { char: '明', tag: '雙根 · AA\'AB', whyNote: '日(hd)+月(li) → hdli，日字雙鍵省去原本右同指拉伸。' },
  { char: '好', tag: '雙根 · AA\'AB', whyNote: '女(fk)+子(ru) → fkru，全程左右手高低錯落 0 次同指。' },
  { char: '和', tag: '雙根 · AA\'AB', whyNote: '禾自 W 優遷至 Y 接口(da) → yfda，避開左無名連續上抬。' },
  { char: '休', tag: '雙根 · AA\'AB', whyNote: '亻(jw)+木(xu) → jwxu，直接按首根雙鍵+末根首尾，毫無條件分支。' },
  { char: '对', tag: '雙根 · AA\'AB', whyNote: '又(qk)+寸(je) → qkje，Q 與 J/E 形成舒適對角交替。' },

  // 3-root AAAB (4 keys)
  { char: '你', tag: '三根 · AAAB', whyNote: '亻(j)+⺈(k)+小(ne) → jkne，前三根只取 a1，末根補 b1 收勢。' },
  { char: '但', tag: '三根 · AAAB', whyNote: '亻(j)+日(h)+一(fo) → jhfo，三根全部留在靈明原焦點鍵上。' },
  { char: '清', tag: '三根 · AAAB', whyNote: '氵(v)+青上(s)+月(li) → vsli，完整保留三部首結構且無重碼。' },
  { char: '格', tag: '三根 · AAAB', whyNote: '木(x)+夊(y)+口(da) → xyda，三根四鍵落 A 收尾零空格上屏。' },
  { char: '是', tag: '三根 · B 一簡', whyNote: '全碼 hfku（日一𤴔），高頻寫作可一鍵 I 直出「是」。' },
  { char: '我', tag: '三根 · B 一簡', whyNote: '全碼 ktme（丿扌戈），全根留在原焦點，同時享有單鍵 O 直出。' },

  // 4+ root AAAA (4 keys, no B needed)
  { char: '说', tag: '四根 · AAAA', whyNote: '讠(w)+丷(k)+口(d)+儿(p) → wkdp，第 4 枚 A 鍵落定自動上屏。' },
  { char: '两', tag: '四根 · AAAA', whyNote: '一(f)+冂(l)+人(n)+人(n) → flnn，與靈明原版編碼完全一致。' },
  { char: '得', tag: '四根 · AAAA', whyNote: '彳(d)+日(h)+一(f)+寸(j) → dhfj，彳遷入 D 鍵順接右左手切換。' },
  { char: '能', tag: '四根 · AAAA', whyNote: '厶(g)+月(l)+匕(v)+匕(v) → glvv，四鍵純 A 節奏乾脆。' },
  { char: '影', tag: '四根 · AAAA', whyNote: '日(h)+亠/𠅃(d)+小(n)+彡(k) → hdnk，首二三末直取首碼。' },
];

const PRINCIPLE_CARDS = [
  {
    step: '原則一',
    title: '只留筆順拆字 · 廢除大小根與音托',
    formula: '每根唯一 (a1, a2, b1)',
    compare: '靈明需背每根聲韻與大/小根差別；A2 沿用宇浩現有拆字筆順，但 100% 字根統一為「焦點首鍵 a1 + 次鍵 a2 + 收勢鍵 b1」。',
  },
  {
    step: '原則二',
    title: '20A 與 5B 嚴格互斥 · 永不與太空鍵搶位',
    formula: 'L = B ∪ AB ∪ AAB ∪ AAAB ∪ AAAA',
    compare: '20 個形態鍵（含 Q 避 Z）只在詞中前段出現；5 個 B 鍵 (a e u i o) 只當結尾截斷拍，無需「大根免三」特例即可 100% 自分割。',
  },
  {
    step: '原則三',
    title: '按字根數量 4 種極簡無腦公式',
    formula: '1根 AAB · 2根 AA\'AB · 3根 AAAB · 4+根 AAAA',
    compare: '1 根取全元組 (3鍵)；2 根首取 a1·a2 末取 a1·b1 (4鍵)；3 根取三首 a1 再加末 b1 (4鍵)；4 根以上取首二三末各 a1 (4鍵)。',
  },
  {
    step: '原則四',
    title: '一二簡與全碼天然前綴正交 · 零延遲上屏',
    formula: '一簡 B (5字) · 二簡 AB (100字)',
    compare: '因為任何 3/4 碼全碼都以 AA 起頭，B 與 AB 一二簡絕不與全碼衝突；打「了(a) 的(e) 不(u) 是(i) 我(o)」瞬間直上。',
  },
];

function getPatternHumanLabel(pat: SomaticA2RhythmPattern): string {
  switch (pat) {
    case 'AAB':
      return '1 根直出 · AAB (3 鍵)';
    case 'AAAB_2R':
      return '2 根結構 · AA\'AB (4 鍵)';
    case 'AAAB_3R':
      return '3 根結構 · AAAB (4 鍵)';
    case 'AAAA':
      return '4 根以上 · AAAA (4 鍵無B)';
  }
}

function getTakenSlotsForRoot(
  rootIdx: number,
  totalRoots: number,
  pattern: SomaticA2RhythmPattern
): Array<'a1' | 'a2' | 'b1'> {
  if (pattern === 'AAB') return ['a1', 'a2', 'b1'];
  if (pattern === 'AAAB_2R') {
    return rootIdx === 0 ? ['a1', 'a2'] : ['a1', 'b1'];
  }
  if (pattern === 'AAAB_3R') {
    if (rootIdx === 0 || rootIdx === 1) return ['a1'];
    if (rootIdx === 2) return ['a1', 'b1'];
    return [];
  }
  // AAAA (4+ roots): takes a1 of r0, r1, r2, and rLast
  if (rootIdx === 0 || rootIdx === 1 || rootIdx === 2 || rootIdx === totalRoots - 1) {
    return ['a1'];
  }
  return [];
}

function countSameFingerBigrams(code: string): number {
  let count = 0;
  for (let i = 0; i < code.length - 1; i++) {
    const f1 = KEY_MOTOR_VECTORS[code[i]]?.fingerId;
    const f2 = KEY_MOTOR_VECTORS[code[i + 1]]?.fingerId;
    if (f1 && f2 && f1 === f2 && code[i] !== code[i + 1]) count++;
  }
  return count;
}

export const SomaticA2DecompositionGallery: React.FC<SomaticA2DecompositionGalleryProps> = ({
  themeMode,
  focusedChar = null,
  onOpenKeyInPalace,
  onOpenKeyInMorph,
}) => {
  const t = useUiText();
  const [patternFilter, setPatternFilter] = useState<PatternFilter>('all');
  const [selectedChar, setSelectedChar] = useState<string>(focusedChar || '灵');
  const [searchInput, setSearchInput] = useState<string>('');
  const [hoveredRootIdx, setHoveredRootIdx] = useState<number | null>(null);

  useEffect(() => {
    if (focusedChar && focusedChar.trim()) {
      setSelectedChar(focusedChar.trim()[0]);
    }
  }, [focusedChar]);

  const shortCodeByChar = useMemo(() => {
    const map = new Map<string, string>();
    for (const sc of getSomaticA2ShortCodes()) {
      map.set(sc.char, sc.shortCode);
    }
    return map;
  }, []);

  const shortEntryByChar = useMemo(
    () => new Map(LINGMING_SHORT_CODES.map((s) => [s.char, s])),
    []
  );

  const userHtOverrides = useMemo(() => loadUserHuangtingOverrides(), []);

  // Resolve full stroke SVG paths + root mapping + A2 & Lingming encoding for ANY Hanzi
  const resolveCharInspection = useMemo(() => {
    return (ch: string) => {
      const roots = getYuhaoCharRoots(ch) ?? [];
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

      // If roots exceed 4 (skipped middle roots in 5+-root Hanzi), map stroke index > 2 & < last cleanly
      const rootInfos = roots.map((r, idx) => {
        const info = getSomaticA2Radical(r);
        const origKey = LINGMING_ROOT_MAP.get(r)?.chamberKey ?? info?.origFocalKey ?? null;
        const origMa = LINGMING_ROOT_MAP.get(r)?.ma ?? '—';
        const takenSlots = a2
          ? getTakenSlotsForRoot(idx, roots.length, a2.pattern)
          : [];
        return {
          root: r,
          idx,
          info,
          origKey,
          origMa,
          takenSlots,
        };
      });

      const curatedNote = CURATED_EXEMPLARS.find((e) => e.char === ch)?.whyNote ?? null;

      return {
        char: ch,
        roots,
        a2,
        lm,
        shortCode: sc,
        strokes,
        strokeRootIndices,
        rootInfos,
        curatedNote,
      };
    };
  }, [shortCodeByChar, shortEntryByChar, userHtOverrides]);

  const activeData = useMemo(
    () => resolveCharInspection(selectedChar),
    [resolveCharInspection, selectedChar]
  );

  const filteredGallery = useMemo(() => {
    return CURATED_EXEMPLARS.map((item) => ({
      item,
      data: resolveCharInspection(item.char),
    })).filter(({ data }) => {
      if (patternFilter === 'all') return true;
      if (patternFilter === 'short') return Boolean(data.shortCode);
      return data.a2?.pattern === patternFilter;
    });
  }, [patternFilter, resolveCharInspection]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = searchInput.trim();
    if (!cleaned) return;
    const firstHanzi = Array.from(cleaned).find((c) => !/\s/.test(c));
    if (firstHanzi) {
      synth.playClick();
      setSelectedChar(firstHanzi);
      setHoveredRootIdx(null);
    }
  };

  const a2SfbCount = activeData.a2 ? countSameFingerBigrams(activeData.a2.code) : 0;
  const lmSfbCount = activeData.lm ? countSameFingerBigrams(activeData.lm.code) : 0;

  return (
    <div className="space-y-6 wash-enter">
      {/* Section 1: 4 Architectural Principles */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-[var(--dojo-text-bright)]">
            {t('肌流 A2 拆字原理 · 四步看懂字根分布與編碼流')}
          </h2>
          <span className="text-xs text-[var(--dojo-text-muted)] font-mono-tabular">
            {t('字根拆分保留宇浩原順序 · 只重排字根按鍵與收勢邊界')}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          {PRINCIPLE_CARDS.map((card) => (
            <div
              key={card.step}
              className="rounded-xl border border-[var(--dojo-border)] bg-[var(--dojo-surface)] p-4 flex flex-col justify-between gap-2.5"
            >
              <div className="space-y-1.5">
                <div className="text-[11px] font-mono-tabular font-semibold text-[var(--dojo-ochre)]">
                  {t(card.step)}
                </div>
                <h3 className="text-xs sm:text-sm font-bold text-[var(--dojo-text-bright)] leading-snug">
                  {t(card.title)}
                </h3>
                <div className="px-2.5 py-1.5 rounded-lg border border-[var(--dojo-border)] bg-[var(--dojo-surface-inset)] font-mono-tabular text-[11px] font-semibold text-[var(--dojo-pine-text)]">
                  {t(card.formula)}
                </div>
              </div>
              <p className="text-xs leading-relaxed text-[var(--dojo-text-sub)]">
                {t(card.compare)}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Section 2: Featured Color-Ink Hanzi Deep Inspector */}
      <section className="rounded-2xl border border-[var(--dojo-border-strong)] bg-[var(--dojo-surface)] p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--dojo-border)]">
          <div className="flex items-center gap-2 text-sm font-bold text-[var(--dojo-text-bright)]">
            <Sparkles className="w-4 h-4 text-[var(--dojo-ochre)]" />
            <span>{t('彩墨拆字交互透視台')}</span>
            <span className="font-mono-tabular text-xs font-normal text-[var(--dojo-text-muted)]">
              · {t('懸停下方任一字根卡，即可高亮對應筆畫')}
            </span>
          </div>

          {/* Search ANY Simplified Hanzi */}
          <form onSubmit={handleSearchSubmit} className="flex items-center gap-1.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[var(--dojo-text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder={t('輸入任意漢字 (如 灵 明 智 影)...')}
                className="pl-8 pr-3 py-1.5 w-52 sm:w-64 rounded-lg border border-[var(--dojo-border)] bg-[var(--dojo-surface-inset)] text-xs text-[var(--dojo-text-bright)] placeholder:text-[var(--dojo-text-muted)] focus:outline-none focus:border-[var(--dojo-ochre)]"
              />
            </div>
            <button
              type="submit"
              className="px-3 py-1.5 rounded-lg bg-[var(--dojo-ochre)] text-[#0b1017] text-xs font-semibold hover:brightness-110 cursor-pointer whitespace-nowrap"
            >
              {t('拆字檢視')}
            </button>
          </form>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left 4 cols: Large Color-Split SVG Stage */}
          <div className="lg:col-span-4 flex flex-col items-center gap-3 rounded-xl border border-[var(--dojo-border)] bg-[var(--dojo-surface-inset)] p-4">
            <ColorSplitGlyph
              char={activeData.char}
              strokes={activeData.strokes}
              strokeRootIndices={activeData.strokeRootIndices}
              themeMode={themeMode}
              colorMix={1}
              activeRootIdx={hoveredRootIdx}
              sizeClass="w-44 h-44 sm:w-52 sm:h-52"
            />

            <div className="w-full text-center space-y-1">
              <div className="text-xs font-mono-tabular text-[var(--dojo-text-sub)]">
                {activeData.a2
                  ? t(getPatternHumanLabel(activeData.a2.pattern))
                  : t('暫無宇浩拆字數據')}
              </div>
              {!activeData.strokes && (
                <div className="text-[11px] text-[var(--dojo-text-muted)]">
                  {t('（此字未附逐筆彩色矢量輪廓，右欄仍顯示完整根序與編碼計算）')}
                </div>
              )}
            </div>

            {activeData.curatedNote && (
              <p className="w-full text-xs leading-relaxed text-[var(--dojo-text-sub)] pt-2 border-t border-[var(--dojo-border)]">
                {t(activeData.curatedNote)}
              </p>
            )}
          </div>

          {/* Right 8 cols: Root Extraction Pipeline + Keystroke Flow Comparison */}
          <div className="lg:col-span-8 space-y-4">
            {/* Step-by-Step Root Tuples */}
            <div className="space-y-2">
              <div className="text-xs font-semibold text-[var(--dojo-text-bright)]">
                {t(`逐根分解與鍵位取碼（共 ${activeData.roots.length} 個字根）`)}
              </div>

              {activeData.rootInfos.length === 0 ? (
                <div className="rounded-lg border border-[var(--dojo-border)] bg-[var(--dojo-surface-inset)] p-4 text-xs text-[var(--dojo-text-muted)]">
                  {t('字庫中暫未收錄此字的宇浩拆分序列，請改輸入常用簡體或繁體字。')}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {activeData.rootInfos.map((ri) => {
                    const color = getRootColor(ri.idx, themeMode, 1);
                    const isFocused = hoveredRootIdx === ri.idx;
                    const tuple = ri.info
                      ? [
                          { slot: 'a1' as const, k: ri.info.a1, label: '焦點領起' },
                          { slot: 'a2' as const, k: ri.info.a2, label: '次鍵消歧' },
                          { slot: 'b1' as const, k: ri.info.b1, label: '拍尾定界' },
                        ]
                      : [];
                    const isMigrated = ri.info?.affinity === 'ergo_migrated';

                    return (
                      <div
                        key={`${activeData.char}_root_${ri.idx}`}
                        onMouseEnter={() => setHoveredRootIdx(ri.idx)}
                        onMouseLeave={() => setHoveredRootIdx(null)}
                        className={`rounded-xl border p-3 transition-colors ${
                          isFocused
                            ? 'border-[var(--dojo-ochre)] bg-[var(--dojo-ochre-wash)]/35'
                            : 'border-[var(--dojo-border)] bg-[var(--dojo-surface-inset)]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <div
                              className="w-10 h-10 rounded-lg border border-[var(--dojo-border)] bg-[var(--dojo-surface)] flex items-center justify-center font-display text-2xl font-bold shrink-0"
                              style={{ color }}
                            >
                              <RadicalSymbol glyph={ri.root} />
                            </div>
                            <div className="space-y-0.5">
                              <div className="text-xs font-semibold text-[var(--dojo-text-bright)]">
                                {t(`第 ${ri.idx + 1} 根`)}
                                <span className="mx-1.5 text-[var(--dojo-text-muted)]">·</span>
                                <span
                                  className={
                                    isMigrated ? 'text-[var(--dojo-ochre)]' : 'text-[var(--dojo-pine-text)]'
                                  }
                                >
                                  {ri.info?.affinity === 'exact'
                                    ? t('保留原焦點')
                                    : ri.info?.affinity === 'near_axis'
                                      ? t('中指軸鄰位')
                                      : t(`優遷 (原 ${ri.origKey?.toUpperCase() ?? '?'} → ${ri.info?.a1.toUpperCase()})`)}
                                </span>
                              </div>
                              <div className="text-[11px] font-mono-tabular text-[var(--dojo-text-muted)]">
                                {t('原靈明碼')}: {ri.origMa}
                              </div>
                            </div>
                          </div>

                          {ri.info && (
                            <div className="flex items-center gap-1 shrink-0">
                              {onOpenKeyInPalace && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    synth.playClick();
                                    onOpenKeyInPalace(ri.info!.a1);
                                  }}
                                  title={t(`在記憶宮殿查看 ${ri.info.a1.toUpperCase()} 鍵`)}
                                  className="p-1.5 rounded border border-[var(--dojo-border)] bg-[var(--dojo-surface)] hover:border-[var(--dojo-pine)] text-[var(--dojo-pine-text)] cursor-pointer"
                                >
                                  <Compass className="w-3.5 h-3.5" />
                                </button>
                              )}
                              {onOpenKeyInMorph && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    synth.playClick();
                                    onOpenKeyInMorph(ri.info!.a1);
                                  }}
                                  title={t(`在演化動畫查看 ${ri.info.a1.toUpperCase()} 鍵`)}
                                  className="p-1.5 rounded border border-[var(--dojo-border)] bg-[var(--dojo-surface)] hover:border-[var(--dojo-ochre)] text-[var(--dojo-ochre)] cursor-pointer"
                                >
                                  <Film className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          )}
                        </div>

                        {/* Tuple with taken vs skipped slots */}
                        <div className="mt-2.5 flex items-center gap-1.5 font-mono-tabular text-xs">
                          {tuple.map((slot) => {
                            const taken = ri.takenSlots.includes(slot.slot);
                            return (
                              <div
                                key={slot.slot}
                                className={`flex-1 px-2 py-1 rounded border text-center transition-opacity ${
                                  taken
                                    ? slot.slot === 'b1'
                                      ? 'border-[var(--dojo-ochre)] bg-[var(--dojo-ochre-wash)] text-[var(--dojo-ochre)] font-bold'
                                      : 'border-[var(--dojo-pine)]/60 bg-[var(--dojo-pine-wash)] text-[var(--dojo-pine-text)] font-bold'
                                    : 'border-[var(--dojo-border)] bg-[var(--dojo-surface)] text-[var(--dojo-text-muted)] opacity-35 line-through'
                                }`}
                              >
                                <div className="text-[9px] leading-none mb-0.5">{slot.slot}</div>
                                <div>{slot.k.toUpperCase()}</div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Keystroke Finger Sequence & Lingming Side-by-Side Comparison */}
            {activeData.a2 && (
              <div className="rounded-xl border border-[var(--dojo-border)] bg-[var(--dojo-surface-inset)] p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="font-semibold text-[var(--dojo-text-bright)]">
                    {t('指法流動總覽與雙案對照')}
                  </div>
                  <div className="font-mono-tabular text-[11px] text-[var(--dojo-text-sub)]">
                    {t('A2 同指連擊')}:{' '}
                    <strong className={a2SfbCount === 0 ? 'text-[var(--dojo-pine-text)]' : 'text-[var(--dojo-ochre)]'}>
                      {a2SfbCount} {t('次')}
                    </strong>
                    {' · '}
                    {t('靈明同指連擊')}:{' '}
                    <strong className="text-[var(--dojo-text-bright)]">
                      {lmSfbCount} {t('次')}
                    </strong>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {Array.from(activeData.a2.code).map((ch, idx) => {
                    const isB = SOMATIC_A2_KEYS_B_SET.has(ch);
                    const fv = KEY_MOTOR_VECTORS[ch];
                    const fingerLabel = fv ? EIGHT_FINGERS.find((f) => f.id === fv.fingerId)?.shortLabel ?? '' : '';
                    return (
                      <React.Fragment key={`${ch}_${idx}`}>
                        {idx > 0 && <ArrowRight className="w-3.5 h-3.5 text-[var(--dojo-text-muted)]" />}
                        <button
                          type="button"
                          onClick={() => {
                            synth.playClick();
                            onOpenKeyInPalace?.(ch);
                          }}
                          className={`px-3 py-1.5 rounded-lg border text-center cursor-pointer transition-colors ${
                            isB
                              ? 'border-[var(--dojo-ochre)] bg-[var(--dojo-ochre-wash)] text-[var(--dojo-ochre)]'
                              : 'border-[var(--dojo-pine)]/55 bg-[var(--dojo-pine-wash)] text-[var(--dojo-pine-text)]'
                          }`}
                        >
                          <div className="font-mono-tabular text-sm font-bold leading-none">
                            {ch.toUpperCase()}
                          </div>
                          <div className="text-[10px] text-[var(--dojo-text-sub)] mt-1">
                            {t(fingerLabel)} · {isB ? 'B' : 'A'}
                          </div>
                        </button>
                      </React.Fragment>
                    );
                  })}

                  <div className="ml-auto flex flex-wrap items-center gap-3 text-xs font-mono-tabular">
                    {activeData.shortCode && (
                      <div className="px-2.5 py-1.5 rounded-lg border border-[var(--dojo-ochre)]/50 bg-[var(--dojo-ochre-wash)]/45">
                        <span className="text-[var(--dojo-text-sub)]">{t('無衝突簡碼')}: </span>
                        <strong className="text-[var(--dojo-ochre)]">{activeData.shortCode}</strong>
                      </div>
                    )}
                    {activeData.lm && (
                      <div className="px-2.5 py-1.5 rounded-lg border border-[var(--dojo-border)] bg-[var(--dojo-surface)]">
                        <span className="text-[var(--dojo-text-muted)]">{t('靈明原版')}: </span>
                        <strong className="text-[var(--dojo-text-bright)]">{activeData.lm.code}</strong>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Section 3: Filterable Simplified Color-Ink Exemplar Gallery */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-sm font-bold text-[var(--dojo-text-bright)]">
            {t('簡體彩墨拆字範例庫（點選任意字卡立即透視）')}
          </div>

          <div className="flex flex-wrap items-center gap-1">
            {(
              [
                { id: 'all', label: '全部範例' },
                { id: 'AAB', label: '1 根 · AAB' },
                { id: 'AAAB_2R', label: "2 根 · AA'AB" },
                { id: 'AAAB_3R', label: '3 根 · AAAB' },
                { id: 'AAAA', label: '4 根 · AAAA' },
                { id: 'short', label: '一二簡 B/AB' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => {
                  synth.playClick();
                  setPatternFilter(f.id);
                }}
                className={`px-2.5 py-1 text-xs rounded-lg border whitespace-nowrap cursor-pointer transition-colors ${
                  patternFilter === f.id
                    ? 'border-[var(--dojo-ochre)] bg-[var(--dojo-ochre-wash)]/75 text-[var(--dojo-text-bright)] font-semibold'
                    : 'border-[var(--dojo-border)] bg-[var(--dojo-surface)] text-[var(--dojo-text-sub)] hover:text-[var(--dojo-text)]'
                }`}
              >
                {t(f.label)}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
          {filteredGallery.map(({ item, data }) => {
            const isSelected = selectedChar === item.char;
            return (
              <button
                key={item.char}
                type="button"
                onClick={() => {
                  synth.playClick();
                  setSelectedChar(item.char);
                  setHoveredRootIdx(null);
                }}
                className={`rounded-xl border p-3 flex flex-col items-center text-center gap-2 cursor-pointer transition-all ${
                  isSelected
                    ? 'border-[var(--dojo-ochre)] bg-[var(--dojo-ochre-wash)]/45 shadow-sm'
                    : 'border-[var(--dojo-border)] bg-[var(--dojo-surface)] hover:border-[var(--dojo-border-strong)]'
                }`}
              >
                <ColorSplitGlyph
                  char={data.char}
                  strokes={data.strokes}
                  strokeRootIndices={data.strokeRootIndices}
                  themeMode={themeMode}
                  colorMix={1}
                  sizeClass="w-20 h-20"
                />

                {/* Colored Root Sequence */}
                <div className="flex flex-wrap items-center justify-center gap-1 text-xs">
                  {data.roots.map((r, rIdx) => (
                    <span
                      key={`${item.char}_g_${rIdx}`}
                      className="font-display font-bold"
                      style={{ color: getRootColor(rIdx, themeMode, 1) }}
                    >
                      <RadicalSymbol glyph={r} />
                    </span>
                  ))}
                </div>

                {/* Code Comparison */}
                <div className="w-full pt-1.5 border-t border-[var(--dojo-border)] space-y-0.5 font-mono-tabular">
                  <div className="text-xs font-bold text-[var(--dojo-ochre)]">
                    {data.a2?.code}
                    {data.shortCode && (
                      <span className="ml-1.5 text-[var(--dojo-pine-text)]">
                        [{data.shortCode}]
                      </span>
                    )}
                  </div>
                  <div className="text-[10px] text-[var(--dojo-text-muted)]">
                    {t('靈明')}: {data.lm?.code ?? '—'} · {t(item.tag)}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
