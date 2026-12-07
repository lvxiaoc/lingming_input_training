import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Eye,
  EyeOff,
  PenLine,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { LINGMING_SCHEME, ShapeCodeScheme } from '../data/schemes';
import { SchemeMasteryStore } from '../engine/mastery';
import {
  buildCustomPalmDeck,
  buildPalmBimanualCharsDeck,
  buildPalmChainDeck,
  buildPalmTwentyAnchorsDeck,
  KEY_BIOMECHANICS,
  PALM_GESTURE_CHAINS,
  PalmDeckCategory,
  PalmDrillItem,
} from '../data/palmGestureKinematics';
import { SCRIPT_MODE_OPTIONS, ScriptMode } from '../data/scriptFilter';
import { THEME_OPTIONS, ThemeMode } from '../data/theme';
import { useUiText } from '../data/uiScript';
import { synth } from '../audio/synth';
import { speech } from '../audio/speech';
import {
  GhostHandMode,
  GhostHandOverlay,
  useMeasuredKeyPositions,
} from './GhostHandOverlay';
import { PeripheralPalmKeyboard } from './PeripheralPalmKeyboard';
import { TrainingShellMode, UnifiedTrainingNav } from './UnifiedTrainingNav';

interface PalmGestureDojoProps {
  scheme?: ShapeCodeScheme;
  mastery?: SchemeMasteryStore;
  scriptMode: ScriptMode;
  onChangeScriptMode: (next: ScriptMode) => void;
  themeMode: ThemeMode;
  onChangeThemeMode: (next: ThemeMode) => void;
  muted: boolean;
  onToggleMute: () => void;
  speechEnabled: boolean;
  onToggleSpeech: () => void;
  onBackToHome: () => void;
  onSwitchTrainingMode?: (mode: TrainingShellMode) => void;
}

type KeyboardShape = 'peripheral' | 'flat' | 'alice';

const FLAT_PALM_ROWS: string[][] = [
  ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
  ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', ';'],
  ['z', 'x', 'c', 'v', 'b', 'n', 'm', ',', '.', '/'],
];

const ALICE_LEFT_ROWS: string[][] = [
  ['q', 'w', 'e', 'r', 't'],
  ['a', 's', 'd', 'f', 'g'],
  ['z', 'x', 'c', 'v', 'b'],
];

const ALICE_RIGHT_ROWS: string[][] = [
  ['y', 'u', 'i', 'o', 'p'],
  ['h', 'j', 'k', 'l'],
  ['n', 'm'],
];

const CUSTOM_PRESETS = [
  { label: '核心單字流', text: '木土口一水大人日月明好林思和' },
  { label: '山水寫意集', text: '明月山水間回因秋香如天旦' },
  { label: '高頻基礎根', text: '木水火土人口手心山日月中大小' },
];

export const PalmGestureDojo: React.FC<PalmGestureDojoProps> = ({
  scheme = LINGMING_SCHEME,
  scriptMode,
  onChangeScriptMode,
  themeMode,
  onChangeThemeMode,
  muted,
  onToggleMute,
  speechEnabled,
  onToggleSpeech,
  onBackToHome,
  onSwitchTrainingMode,
}) => {
  const t = useUiText();
  const isWash = themeMode === 'wash';

  const [deckCategory, setDeckCategory] = useState<PalmDeckCategory>('bimanual');
  const [selectedChainId, setSelectedChainId] = useState<string>('earth_tree_walk');
  const [keyboardShape, setKeyboardShape] = useState<KeyboardShape>('peripheral');
  const [ghostMode, setGhostMode] = useState<GhostHandMode>('guide');
  const [blankKeycaps, setBlankKeycaps] = useState<boolean>(false);
  const [ghostOpacity, setGhostOpacity] = useState<number>(1.0);
  const [showLookahead, setShowLookahead] = useState<boolean>(true);
  const [includeFullCode, setIncludeFullCode] = useState<boolean>(true);
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);

  // Custom phrase input
  const [customInputOpen, setCustomInputOpen] = useState<boolean>(false);
  const [customDraft, setCustomDraft] = useState<string>(CUSTOM_PRESETS[0].text);
  const [customItems, setCustomItems] = useState<PalmDrillItem[]>(() =>
    buildCustomPalmDeck(CUSTOM_PRESETS[0].text, scriptMode).items
  );
  const [customNotice, setCustomNotice] = useState<string | null>(null);

  // Active drill state
  const [activeIdx, setActiveIdx] = useState<number>(0);
  const [typedCode, setTypedCode] = useState<string>('');
  const [pressedKey, setPressedKey] = useState<string | null>(null);
  const [lastStrike, setLastStrike] = useState<{
    key: string;
    correct: boolean;
    tick: number;
  } | null>(null);
  const [errorCue, setErrorCue] = useState<string | null>(null);
  const [roundDone, setRoundDone] = useState<boolean>(false);

  // Choreography Demo playback state
  const [demoStepIdx, setDemoStepIdx] = useState<number | null>(null);

  // Metrics
  const [hits, setHits] = useState<number>(0);
  const [misses, setMisses] = useState<number>(0);
  const [latencies, setLatencies] = useState<number[]>([]);
  const [alternations, setAlternations] = useState<{ alt: number; total: number }>({
    alt: 0,
    total: 0,
  });

  const lastKeyTimeRef = useRef<number>(performance.now());
  const prevHandRef = useRef<'left' | 'right' | null>(null);
  const keyboardStageRef = useRef<HTMLDivElement | null>(null);

  const deck = useMemo<PalmDrillItem[]>(() => {
    if (deckCategory === 'chains') {
      return buildPalmChainDeck(selectedChainId, scriptMode, includeFullCode);
    }
    if (deckCategory === 'anchors') {
      return buildPalmTwentyAnchorsDeck(includeFullCode);
    }
    if (deckCategory === 'bimanual') {
      return buildPalmBimanualCharsDeck(scriptMode);
    }
    return customItems.length > 0
      ? customItems
      : buildPalmBimanualCharsDeck(scriptMode);
  }, [deckCategory, selectedChainId, scriptMode, includeFullCode, customItems]);

  const activeItem = deck[activeIdx] ?? deck[0] ?? null;

  const resetSession = useCallback(() => {
    setActiveIdx(0);
    setTypedCode('');
    setLastStrike(null);
    setErrorCue(null);
    setRoundDone(false);
    setDemoStepIdx(null);
    setHits(0);
    setMisses(0);
    setLatencies([]);
    setAlternations({ alt: 0, total: 0 });
    prevHandRef.current = null;
    lastKeyTimeRef.current = performance.now();
  }, []);

  useEffect(() => {
    resetSession();
  }, [deck, resetSession]);

  // Measured key positions for fallback flat/Alice layouts
  const measuredGeo = useMeasuredKeyPositions(
    keyboardStageRef,
    '[data-palm-key]',
    keyboardShape !== 'peripheral' && ghostMode !== 'off',
    [keyboardShape, deckCategory, activeIdx]
  );

  const effectiveCursorIdx = demoStepIdx !== null ? demoStepIdx : typedCode.length;
  const activeTargetKey =
    !roundDone && activeItem
      ? activeItem.code[effectiveCursorIdx]?.toLowerCase() ?? null
      : null;
  const activeLookaheadKey =
    !roundDone && activeItem
      ? activeItem.code[effectiveCursorIdx + 1]?.toLowerCase() ?? null
      : null;

  const activeBiomech = activeTargetKey ? KEY_BIOMECHANICS[activeTargetKey] ?? null : null;

  const startChoreographyDemo = useCallback(() => {
    if (!activeItem || roundDone) return;
    synth.playClick();
    setDemoStepIdx(0);
  }, [activeItem, roundDone]);

  useEffect(() => {
    if (demoStepIdx === null || !activeItem) return;
    const code = activeItem.code;
    if (demoStepIdx >= code.length) {
      setDemoStepIdx(null);
      return;
    }
    const stepKey = code[demoStepIdx]?.toLowerCase();
    if (stepKey) {
      setLastStrike({ key: stepKey, correct: true, tick: performance.now() });
    }
    const tid = window.setTimeout(() => {
      if (demoStepIdx + 1 < code.length) {
        setDemoStepIdx(demoStepIdx + 1);
      } else {
        setDemoStepIdx(null);
      }
    }, 520);
    return () => window.clearTimeout(tid);
  }, [demoStepIdx, activeItem]);

  useEffect(() => {
    if (speechEnabled && activeItem && !roundDone) {
      speech.speakGlyph(activeItem.displayChar);
    }
  }, [activeItem?.uid, speechEnabled, roundDone]);

  const handleKeyAttempt = useCallback(
    (rawKey: string) => {
      if (roundDone || !activeItem) return;
      const k = rawKey.toLowerCase();
      if (!/^[a-z]$/.test(k)) return;
      if (k === 'z') return;

      if (demoStepIdx !== null) {
        setDemoStepIdx(null);
      }

      const expected = activeItem.code[typedCode.length]?.toLowerCase();
      if (!expected) return;

      const now = performance.now();
      const dt = Math.min(2500, Math.max(60, Math.round(now - lastKeyTimeRef.current)));
      lastKeyTimeRef.current = now;

      const pressedHand = KEY_BIOMECHANICS[k]?.hand ?? null;
      if (pressedHand && prevHandRef.current) {
        setAlternations((prev) => ({
          alt: prev.alt + (prevHandRef.current !== pressedHand ? 1 : 0),
          total: prev.total + 1,
        }));
      }
      if (pressedHand) {
        prevHandRef.current = pressedHand;
      }

      if (k === expected) {
        const nextTyped = typedCode + k;
        const completedItem = nextTyped.length >= activeItem.code.length;
        synth.playKeyHit(typedCode.length, completedItem);
        setLastStrike({ key: k, correct: true, tick: now });
        setErrorCue(null);
        setHits((h) => h + 1);
        setLatencies((prev) => [...prev.slice(-49), dt]);

        if (completedItem) {
          setTypedCode('');
          if (activeIdx + 1 >= deck.length) {
            setRoundDone(true);
          } else {
            setActiveIdx((i) => i + 1);
          }
        } else {
          setTypedCode(nextTyped);
        }
      } else {
        synth.playKeyMiss();
        setLastStrike({ key: k, correct: false, tick: now });
        setMisses((m) => m + 1);
        const expBio = KEY_BIOMECHANICS[expected];
        setErrorCue(
          expBio
            ? `${t(expBio.fingerLabel)} · ${t(expBio.actionVerb)}`
            : `${t('請按')} ${expected.toUpperCase()}`
        );
      }
    },
    [activeIdx, activeItem, deck.length, demoStepIdx, roundDone, t, typedCode]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (customInputOpen) return;
      const targetEl = e.target as HTMLElement | null;
      if (
        targetEl &&
        (targetEl.tagName === 'INPUT' ||
          targetEl.tagName === 'TEXTAREA' ||
          targetEl.isContentEditable)
      ) {
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === ' ') {
        e.preventDefault();
        startChoreographyDemo();
        return;
      }
      if (e.key === 'Tab') {
        e.preventDefault();
        setBlankKeycaps((b) => !b);
        return;
      }
      const k = e.key.toLowerCase();
      if (/^[a-z]$/.test(k)) {
        e.preventDefault();
        setPressedKey(k);
        handleKeyAttempt(k);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      setPressedKey((p) => (p === k ? null : p));
    };
    const onBlur = () => setPressedKey(null);

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [customInputOpen, handleKeyAttempt, startChoreographyDemo]);

  const applyCustomPhrase = (text: string) => {
    const { items, skipped } = buildCustomPalmDeck(text, scriptMode);
    if (items.length === 0) {
      setCustomNotice(t('未辨識到靈明可拆字根，請輸入中文短句或字根（如：明月山水間）'));
      return;
    }
    synth.playClick();
    setCustomNotice(
      skipped.length > 0 ? `${t('已跳過非字根符號：')}${skipped.slice(0, 6).join('')}` : null
    );
    setCustomItems(items);
    setDeckCategory('custom');
    setCustomInputOpen(false);
  };

  const accuracy = useMemo(() => {
    const total = hits + misses;
    return total === 0 ? 100 : Math.round((hits / total) * 100);
  }, [hits, misses]);

  const avgMs = useMemo(() => {
    if (latencies.length === 0) return 0;
    return Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length);
  }, [latencies]);

  const altRate = useMemo(() => {
    if (alternations.total === 0) return 0;
    return Math.round((alternations.alt / alternations.total) * 100);
  }, [alternations]);

  const renderFallbackKeyButton = (k: string, compactAlice = false) => {
    const isPunct = k === ';' || k === ',' || k === '.' || k === '/';
    const def = isPunct ? null : scheme.keyMap[k];
    const isDisabled = Boolean(def?.isDisabled) || isPunct;
    const isHome = k === 'f' || k === 'j';
    const isPressed = pressedKey === k;
    const isStruckHit = Boolean(lastStrike && lastStrike.key === k && lastStrike.correct);
    const isStruckErr = Boolean(lastStrike && lastStrike.key === k && !lastStrike.correct);
    const isActiveTarget = ghostMode === 'guide' && activeTargetKey === k;

    return (
      <button
        key={k}
        type="button"
        data-palm-key={k}
        disabled={isDisabled}
        onMouseDown={(e) => {
          if (isDisabled) return;
          e.preventDefault();
          setPressedKey(k);
          handleKeyAttempt(k);
        }}
        onMouseUp={() => setPressedKey(null)}
        onMouseLeave={() => setPressedKey((p) => (p === k ? null : p))}
        aria-label={k.toUpperCase()}
        className={`relative flex flex-col items-center justify-center rounded-lg border select-none transition-all duration-120 ${
          isPressed && !isDisabled ? 'translate-y-[1.5px]' : ''
        } ${isDisabled ? 'opacity-35 cursor-default' : 'cursor-pointer'}`}
        style={{
          width: compactAlice ? 'clamp(42px, 4.8vw, 60px)' : 'clamp(40px, 5.2vw, 62px)',
          height: compactAlice ? 'clamp(42px, 6.2vh, 56px)' : 'clamp(42px, 6.2vh, 54px)',
          backgroundColor: isWash
            ? isStruckErr
              ? 'rgba(158, 42, 34, 0.14)'
              : isActiveTarget
                ? 'rgba(140, 78, 50, 0.10)'
                : 'rgba(248, 246, 240, 0.65)'
            : isStruckErr
              ? 'rgba(224, 91, 75, 0.22)'
              : isStruckHit
                ? 'rgba(122, 215, 182, 0.14)'
                : isActiveTarget
                  ? 'rgba(235, 195, 120, 0.14)'
                  : 'rgba(255, 255, 255, 0.03)',
          borderColor: isWash
            ? isActiveTarget
              ? 'rgba(140, 78, 50, 0.38)'
              : 'rgba(20, 20, 18, 0.12)'
            : isActiveTarget
              ? 'rgba(235, 195, 120, 0.35)'
              : 'rgba(255, 255, 255, 0.08)',
        }}
      >
        <span
          className={`font-mono-tabular text-[11px] font-medium leading-none transition-opacity ${
            blankKeycaps ? 'opacity-0' : isWash ? 'text-[#181817]/40' : 'text-white/30'
          }`}
        >
          {k.toUpperCase()}
        </span>
        {isHome && (
          <span
            className={`mt-1 block w-2.5 h-[1.5px] rounded-full ${
              isWash ? 'bg-[#181817]/35' : 'bg-[#D89B3C]/50'
            }`}
          />
        )}
      </button>
    );
  };

  return (
    <div className="relative z-10 w-full h-full flex flex-col bg-[var(--dojo-canvas)] text-[var(--dojo-text)] overflow-hidden">
      {/* Top Unified Header */}
      <header className="shrink-0 h-12 px-4 sm:px-6 bg-[var(--dojo-header)] wash:bg-[var(--dojo-header)]/88 wash:backdrop-blur-sm border-b border-[var(--dojo-border)] flex items-center justify-between gap-2.5 z-30">
        <UnifiedTrainingNav
          activeMode="palm_gesture"
          onBackToHome={onBackToHome}
          onSelectMode={(m) => onSwitchTrainingMode?.(m)}
        />

        {/* Quiet Tabular Metrics */}
        <div className="hidden md:flex items-center gap-4 text-xs font-mono-tabular tabular-nums whitespace-nowrap">
          <div className="flex items-baseline gap-1">
            <span className="text-[var(--dojo-text-muted)] font-sans">{t('進度')}</span>
            <span className="font-semibold text-[var(--dojo-text-bright)]">
              {Math.min(activeIdx + (roundDone ? 1 : 0), deck.length)}/{deck.length}
            </span>
          </div>
          <div className="flex items-baseline gap-1">
            <span className="text-[var(--dojo-text-muted)] font-sans">{t('準確')}</span>
            <span className="font-semibold text-[var(--dojo-pine-text)]">{accuracy}%</span>
          </div>
          <div className="flex items-baseline gap-1">
            <span className="text-[var(--dojo-text-muted)] font-sans">{t('均鍵')}</span>
            <span className="font-semibold text-[var(--dojo-ochre)]">
              {avgMs > 0 ? `${avgMs}ms` : '--'}
            </span>
          </div>
          <div className="hidden xl:flex items-baseline gap-1">
            <span className="text-[var(--dojo-text-muted)] font-sans">{t('雙手交替')}</span>
            <span className="font-semibold text-[var(--dojo-text)]">
              {alternations.total > 0 ? `${altRate}%` : '--'}
            </span>
          </div>
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={startChoreographyDemo}
            disabled={!activeItem || roundDone}
            title={t('於下方余光示範雙手掌勢動作 (Space)')}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-[var(--dojo-border)] bg-[var(--dojo-surface)] hover:bg-[var(--dojo-surface-2)] text-[var(--dojo-text-sub)] hover:text-[var(--dojo-text-bright)] transition-colors whitespace-nowrap cursor-pointer disabled:opacity-40"
          >
            <Play className="w-3.5 h-3.5 text-[var(--dojo-ochre)]" />
            <span className="hidden sm:inline">{t(demoStepIdx !== null ? '示範中' : '示範掌勢')}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              synth.playClick();
              setBlankKeycaps((b) => !b);
            }}
            title={t('隱藏鍵帽字母，純以余光模仿手掌動作 (Tab)')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
              blankKeycaps
                ? 'bg-[var(--dojo-pine-wash)] border-[var(--dojo-pine)]/45 text-[var(--dojo-pine-text)]'
                : 'bg-[var(--dojo-surface)] hover:bg-[var(--dojo-surface-2)] border-[var(--dojo-border)] text-[var(--dojo-text-sub)]'
            }`}
          >
            {blankKeycaps ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{t(blankKeycaps ? '無字盲鍵' : '淡字鍵位')}</span>
          </button>

          {/* Settings Popover */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                synth.playClick();
                setSettingsOpen((v) => !v);
              }}
              aria-expanded={settingsOpen}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                settingsOpen
                  ? 'bg-[var(--dojo-surface-2)] border-[var(--dojo-border-strong)] text-[var(--dojo-text-bright)]'
                  : 'bg-[var(--dojo-surface)] hover:bg-[var(--dojo-surface-2)] border-[var(--dojo-border)] text-[var(--dojo-text-sub)]'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t('手影參數')}</span>
            </button>

            {settingsOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setSettingsOpen(false)} />
                <div className="absolute right-0 mt-2 w-80 z-50 rounded-xl border border-[var(--dojo-border-strong)] bg-[var(--dojo-surface)] shadow-2xl p-4 flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[var(--dojo-text-bright)]">
                      {t('掌影余光設定')}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSettingsOpen(false)}
                      aria-label={t('關閉參數')}
                      className="p-1 text-[var(--dojo-text-muted)] hover:text-[var(--dojo-text-bright)] cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Keyboard perspective shape */}
                  <div className="flex flex-col gap-1.5">
                    <span className="text-xs text-[var(--dojo-text-sub)]">{t('鍵盤視野佈局')}</span>
                    <div className="grid grid-cols-3 p-0.5 rounded-md border border-[var(--dojo-border)] bg-[var(--dojo-surface-inset)]">
                      {(
                        [
                          { id: 'peripheral', label: '余光透視' },
                          { id: 'flat', label: '標準三排' },
                          { id: 'alice', label: 'Alice 分翼' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            synth.playClick();
                            setKeyboardShape(opt.id);
                          }}
                          className={`px-2 py-1 text-[11px] rounded cursor-pointer whitespace-nowrap ${
                            keyboardShape === opt.id
                              ? 'bg-[var(--dojo-surface-2)] text-[var(--dojo-text-bright)] font-semibold'
                              : 'text-[var(--dojo-text-muted)]'
                          }`}
                        >
                          {t(opt.label)}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Ghost Mode */}
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-[var(--dojo-text-sub)]">{t('手影提示方式')}</span>
                    <div className="inline-flex p-0.5 rounded-md border border-[var(--dojo-border)] bg-[var(--dojo-surface-inset)]">
                      {(
                        [
                          { id: 'guide', label: '掌動引導' },
                          { id: 'reactive', label: '純映手' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            synth.playClick();
                            setGhostMode(opt.id);
                          }}
                          className={`px-2 py-1 text-[11px] rounded cursor-pointer whitespace-nowrap ${
                            ghostMode === opt.id
                              ? 'bg-[var(--dojo-surface-2)] text-[var(--dojo-text-bright)] font-semibold'
                              : 'text-[var(--dojo-text-muted)]'
                          }`}
                        >
                          {t(opt.label)}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Opacity Slider with explicit % value */}
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <label htmlFor="ghost-opacity-slider" className="text-[var(--dojo-text-sub)]">
                        {t('手掌濃淡度')}
                      </label>
                      <span className="font-mono-tabular font-semibold text-[var(--dojo-ochre)]">
                        {Math.round(ghostOpacity * 100)}%
                      </span>
                    </div>
                    <input
                      id="ghost-opacity-slider"
                      type="range"
                      min={40}
                      max={120}
                      step={5}
                      value={Math.round(ghostOpacity * 100)}
                      onChange={(e) => setGhostOpacity(Number(e.target.value) / 100)}
                      className="w-full accent-[var(--dojo-ochre)] cursor-pointer"
                    />
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-[var(--dojo-text-sub)]">{t('異手次拍微動預備')}</span>
                    <button
                      type="button"
                      onClick={() => setShowLookahead((v) => !v)}
                      className={`px-2.5 py-1 text-[11px] font-medium rounded-md border cursor-pointer ${
                        showLookahead
                          ? 'bg-[var(--dojo-pine-wash)] border-[var(--dojo-pine)]/45 text-[var(--dojo-pine-text)]'
                          : 'bg-[var(--dojo-surface-inset)] border-[var(--dojo-border)] text-[var(--dojo-text-sub)]'
                      }`}
                    >
                      {t(showLookahead ? '已開啟' : '已隱藏')}
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-[var(--dojo-text-sub)]">{t('字根練整碼 (大+聲+韻)')}</span>
                    <button
                      type="button"
                      onClick={() => setIncludeFullCode((v) => !v)}
                      className={`px-2.5 py-1 text-[11px] font-medium rounded-md border cursor-pointer ${
                        includeFullCode
                          ? 'bg-[var(--dojo-pine-wash)] border-[var(--dojo-pine)]/45 text-[var(--dojo-pine-text)]'
                          : 'bg-[var(--dojo-surface-inset)] border-[var(--dojo-border)] text-[var(--dojo-text-sub)]'
                      }`}
                    >
                      {t(includeFullCode ? '完整碼節奏' : '僅大碼 1 鍵')}
                    </button>
                  </div>

                  {/* Script mode */}
                  <div className="pt-2 border-t border-[var(--dojo-border)] flex items-center justify-between gap-2">
                    <span className="text-xs text-[var(--dojo-text-sub)]">{t('繁簡範圍')}</span>
                    <div className="inline-flex p-0.5 rounded-md border border-[var(--dojo-border)] bg-[var(--dojo-surface-inset)]">
                      {SCRIPT_MODE_OPTIONS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => onChangeScriptMode(opt.id)}
                          className={`px-2 py-1 text-[11px] rounded cursor-pointer ${
                            scriptMode === opt.id
                              ? 'bg-[var(--dojo-surface-2)] text-[var(--dojo-text-bright)] font-semibold'
                              : 'text-[var(--dojo-text-muted)]'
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

          {/* Compact Theme Switcher */}
          <div className="hidden sm:inline-flex items-center p-0.5 rounded-lg border border-[var(--dojo-border)] bg-[var(--dojo-surface)]">
            {THEME_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeThemeMode(opt.id)}
                className={`px-2 py-1 text-[11px] font-medium rounded cursor-pointer whitespace-nowrap ${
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
            onClick={onToggleSpeech}
            title={t(speechEnabled ? '字根發音：開' : '字根發音：關')}
            className={`hidden sm:inline-flex items-center justify-center w-8 h-8 rounded-lg border cursor-pointer shrink-0 ${
              speechEnabled
                ? 'bg-[var(--dojo-pine-wash)] border-[var(--dojo-pine)]/45 text-[var(--dojo-pine-text)]'
                : 'bg-[var(--dojo-surface)] border-[var(--dojo-border)] text-[var(--dojo-text-muted)]'
            }`}
          >
            <Volume2 className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={t(muted ? '開啟音效' : '靜音')}
            className="w-8 h-8 flex items-center justify-center rounded-lg border border-[var(--dojo-border)] bg-[var(--dojo-surface)] hover:bg-[var(--dojo-surface-2)] text-[var(--dojo-text-sub)] cursor-pointer shrink-0"
          >
            {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </header>

      {/* Quiet Sub-Toolbar: Deck Switcher tucked cleanly near top so middle & bottom stay tranquil */}
      <div className="shrink-0 px-4 sm:px-8 pt-2.5 pb-1 flex flex-wrap items-center justify-between gap-2 z-20">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center p-0.5 rounded-lg border border-[var(--dojo-border)] bg-[var(--dojo-surface)]/80">
            {(
              [
                { id: 'bimanual', label: '雙手對拍連字' },
                { id: 'chains', label: '五大指勢鏈' },
                { id: 'anchors', label: '20 鍵掌位' },
                { id: 'custom', label: '自訂字句' },
              ] as const
            ).map((tab) => {
              const active = deckCategory === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    synth.playClick();
                    if (tab.id === 'custom') {
                      setCustomInputOpen(true);
                    } else {
                      setDeckCategory(tab.id);
                    }
                  }}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-[var(--dojo-surface-2)] text-[var(--dojo-text-bright)] font-semibold'
                      : 'text-[var(--dojo-text-muted)] hover:text-[var(--dojo-text)]'
                  }`}
                >
                  {t(tab.label)}
                </button>
              );
            })}
          </div>

          {deckCategory === 'chains' && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {PALM_GESTURE_CHAINS.map((chain) => {
                const active = selectedChainId === chain.id;
                return (
                  <button
                    key={chain.id}
                    type="button"
                    onClick={() => {
                      synth.playClick();
                      setSelectedChainId(chain.id);
                    }}
                    className={`py-0.5 border-b transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'border-[var(--dojo-ochre)] text-[var(--dojo-text-bright)] font-semibold'
                        : 'border-transparent text-[var(--dojo-text-muted)] hover:text-[var(--dojo-text)]'
                    }`}
                  >
                    {t(chain.title.split(' · ')[0])}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => {
                  synth.playClick();
                  setSelectedChainId('all');
                }}
                className={`py-0.5 border-b transition-colors whitespace-nowrap cursor-pointer ${
                  selectedChainId === 'all'
                    ? 'border-[var(--dojo-ochre)] text-[var(--dojo-ochre)] font-semibold'
                    : 'border-transparent text-[var(--dojo-text-muted)] hover:text-[var(--dojo-text)]'
                }`}
              >
                {t('全部連練')}
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              synth.playClick();
              setCustomInputOpen(true);
            }}
            className="inline-flex items-center gap-1 px-2 py-1 text-xs text-[var(--dojo-text-muted)] hover:text-[var(--dojo-text-bright)] cursor-pointer whitespace-nowrap"
          >
            <PenLine className="w-3 h-3" />
            <span>{t('自訂詞句')}</span>
          </button>
          <span aria-hidden="true" className="text-[var(--dojo-border-strong)]">·</span>
          <button
            type="button"
            onClick={() => {
              synth.playClick();
              resetSession();
            }}
            className="inline-flex items-center gap-1 px-2 py-1 text-xs text-[var(--dojo-text-muted)] hover:text-[var(--dojo-text-bright)] cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3 h-3" />
            <span>{t('重來')}</span>
          </button>
        </div>
      </div>

      {/* MAIN PERIPHERAL GAZE SANCTUARY */}
      <main className="relative flex-1 min-h-0 flex flex-col items-center overflow-hidden">
        {/* Upper-Center Foveal Gaze Target — calm, spacious, unobstructed */}
        <div className="relative z-20 flex flex-col items-center justify-center pt-[10vh] sm:pt-[12vh] px-4 select-none pointer-events-none">
          {!roundDone && activeItem ? (
            <div className="flex flex-col items-center text-center">
              <div
                className={`font-display font-bold leading-none tracking-tight transition-transform duration-150 ${
                  isWash ? 'text-[#141413]' : 'text-[#F5F2EB]'
                }`}
                style={{ fontSize: 'clamp(64px, 9.5vw, 108px)' }}
              >
                {activeItem.displayChar}
              </div>

              {/* Minimal beat progress dots (unboxed, non-distracting) */}
              <div className="mt-4 flex items-center gap-2">
                {Array.from(activeItem.code).map((_, idx) => {
                  const isDone = idx < typedCode.length;
                  const isCurrent = idx === effectiveCursorIdx;
                  return (
                    <span
                      key={`${activeItem.uid}_dot_${idx}`}
                      className={`rounded-full transition-all duration-150 ${
                        isDone
                          ? 'w-2 h-2 bg-[var(--dojo-pine)]'
                          : isCurrent
                            ? 'w-2.5 h-2.5 bg-[var(--dojo-ochre)]'
                            : 'w-1.5 h-1.5 bg-[var(--dojo-text-muted)]/35'
                      }`}
                    />
                  );
                })}
              </div>

              {/* Whisper-quiet single-line context */}
              <div className="mt-2.5 text-xs text-[var(--dojo-text-muted)] flex items-center gap-2">
                {errorCue ? (
                  <span className="text-[var(--dojo-crimson-text)] font-medium">
                    {errorCue}
                  </span>
                ) : (
                  <>
                    <span>{t(activeItem.parts.join(' + '))}</span>
                    {!blankKeycaps && activeBiomech && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="opacity-75">
                          {t(activeBiomech.fingerLabel)} {t(activeBiomech.actionVerb)}
                        </span>
                      </>
                    )}
                  </>
                )}
              </div>
            </div>
          ) : (
            /* Calm Round Completed Summary */
            <div className="pointer-events-auto flex flex-col items-center text-center max-w-md px-6 py-5 rounded-2xl border border-[var(--dojo-border)] bg-[var(--dojo-surface)]/85 backdrop-blur-sm">
              <h2 className="font-display text-2xl font-bold text-[var(--dojo-text-bright)]">
                {t('本輪余光掌勢完成')}
              </h2>
              <p className="mt-1.5 text-xs text-[var(--dojo-text-sub)] font-mono-tabular tabular-nums">
                {t('準確率')} {accuracy}% · {t('均鍵')} {avgMs || '--'}ms · {t('雙手交替')} {altRate}%
              </p>
              <div className="mt-4 flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={resetSession}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[var(--dojo-crimson)] hover:bg-[var(--dojo-crimson-hover)] text-white cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{t('再練一遍')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const nextCat: PalmDeckCategory =
                      deckCategory === 'bimanual'
                        ? 'chains'
                        : deckCategory === 'chains'
                          ? 'anchors'
                          : 'bimanual';
                    setDeckCategory(nextCat);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg border border-[var(--dojo-border-strong)] bg-[var(--dojo-surface-2)] text-[var(--dojo-text-bright)] cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[var(--dojo-ochre)]" />
                  <span>{t('切換下一組')}</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Lower Peripheral Field: Perspective Frosted Glass Keyboard + Sculpted Translucent Hands */}
        {keyboardShape === 'peripheral' ? (
          <PeripheralPalmKeyboard
            explicitTargetKey={activeTargetKey}
            lookaheadKey={activeLookaheadKey}
            pressedKey={pressedKey}
            strikeEvent={lastStrike}
            ghostHandMode={ghostMode}
            blankKeycaps={blankKeycaps}
            ghostOpacity={ghostOpacity}
            showLookahead={showLookahead}
            isWash={isWash}
            onVirtualKey={(k) => handleKeyAttempt(k)}
          />
        ) : (
          <div className="absolute inset-x-0 bottom-0 pb-6 px-4 flex flex-col items-center justify-end">
            <div
              ref={keyboardStageRef}
              className="relative w-full max-w-4xl flex flex-col items-center justify-center"
            >
              {keyboardShape === 'flat' ? (
                <div className="flex flex-col gap-1.5 sm:gap-2">
                  {FLAT_PALM_ROWS.map((row, rIdx) => {
                    const offsets = ['pl-0', 'pl-5 sm:pl-7', 'pl-10 sm:pl-14'];
                    return (
                      <div
                        key={rIdx}
                        className={`flex items-center justify-center gap-1.5 sm:gap-2 ${offsets[rIdx]}`}
                      >
                        {row.map((k) => renderFallbackKeyButton(k, false))}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="w-full flex items-center justify-center">
                  <div
                    className="flex flex-col items-end gap-1.5 shrink-0"
                    style={{
                      transform: 'perspective(1100px) rotateX(8deg) rotateZ(7deg)',
                      transformOrigin: 'right center',
                    }}
                  >
                    {ALICE_LEFT_ROWS.map((row, rIdx) => {
                      const st = ['pr-0', 'pr-2 sm:pr-3', 'pr-4 sm:pr-6'];
                      return (
                        <div key={rIdx} className={`flex items-center justify-end gap-1.5 ${st[rIdx]}`}>
                          {row.map((k) => renderFallbackKeyButton(k, true))}
                        </div>
                      );
                    })}
                  </div>
                  <div className="shrink-0 w-[clamp(70px,10vw,140px)]" />
                  <div
                    className="flex flex-col items-start gap-1.5 shrink-0"
                    style={{
                      transform: 'perspective(1100px) rotateX(8deg) rotateZ(-7deg)',
                      transformOrigin: 'left center',
                    }}
                  >
                    {ALICE_RIGHT_ROWS.map((row, rIdx) => {
                      const st = ['pl-0', 'pl-2 sm:pl-3', 'pl-5 sm:pl-8'];
                      return (
                        <div key={rIdx} className={`flex items-center justify-start gap-1.5 ${st[rIdx]}`}>
                          {row.map((k) => renderFallbackKeyButton(k, true))}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <GhostHandOverlay
                geometry={measuredGeo}
                mode={ghostMode}
                targetKey={activeTargetKey}
                lookaheadKey={activeLookaheadKey}
                pressedKey={pressedKey}
                lastStrike={lastStrike}
                isWash={isWash}
                opacityScale={ghostOpacity}
                showLookahead={showLookahead}
                className="z-30"
              />
            </div>
          </div>
        )}
      </main>

      {/* Custom Phrase Modal */}
      {customInputOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
          onClick={() => setCustomInputOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl border border-[var(--dojo-border-strong)] bg-[var(--dojo-surface)] shadow-2xl p-5 flex flex-col gap-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold text-[var(--dojo-text-bright)]">
                {t('自訂字句 · 掌影仿動練習')}
              </h2>
              <button
                type="button"
                onClick={() => setCustomInputOpen(false)}
                aria-label={t('關閉')}
                className="p-1 text-[var(--dojo-text-muted)] hover:text-[var(--dojo-text-bright)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <textarea
              rows={3}
              value={customDraft}
              onChange={(e) => {
                setCustomDraft(e.target.value);
                setCustomNotice(null);
              }}
              placeholder={t('輸入漢字或詞句（例如：明月山水間回因秋香）')}
              className="w-full rounded-xl border border-[var(--dojo-border-strong)] bg-[var(--dojo-surface-inset)] px-3.5 py-2.5 text-sm font-display text-[var(--dojo-text-bright)] focus:outline-none focus:border-[var(--dojo-ochre)] resize-none"
            />
            {customNotice && (
              <p className="text-xs text-[var(--dojo-crimson-text)]">{customNotice}</p>
            )}

            <div className="flex flex-wrap gap-1.5">
              {CUSTOM_PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => {
                    setCustomDraft(p.text);
                    applyCustomPhrase(p.text);
                  }}
                  className="px-2.5 py-1 text-xs rounded-lg border border-[var(--dojo-border)] bg-[var(--dojo-surface-inset)] hover:bg-[var(--dojo-surface-2)] text-[var(--dojo-text-sub)] hover:text-[var(--dojo-text-bright)] cursor-pointer"
                >
                  {t(p.label)}
                </button>
              ))}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--dojo-border)]">
              <button
                type="button"
                onClick={() => setCustomInputOpen(false)}
                className="px-3.5 py-2 text-xs rounded-lg border border-[var(--dojo-border)] text-[var(--dojo-text-sub)] cursor-pointer"
              >
                {t('取消')}
              </button>
              <button
                type="button"
                onClick={() => applyCustomPhrase(customDraft)}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-[var(--dojo-crimson)] hover:bg-[var(--dojo-crimson-hover)] text-white cursor-pointer"
              >
                {t('載入練習')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
