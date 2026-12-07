import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Pause,
  PenLine,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  buildCustomPalmDeck,
  buildPalmBimanualCharsDeck,
  buildPalmChainDeck,
  buildPalmTwentyAnchorsDeck,
  KEY_BIOMECHANICS,
  PalmDeckCategory,
  PalmDrillItem,
} from '../data/palmGestureKinematics';
import { ScriptMode } from '../data/scriptFilter';
import { THEME_OPTIONS, ThemeMode } from '../data/theme';
import { useUiText } from '../data/uiScript';
import { synth } from '../audio/synth';
import { speech } from '../audio/speech';
import { TrainingShellMode, UnifiedTrainingNav } from './UnifiedTrainingNav';
import { DeskMode3D, HandVisualStyle3D } from './hand3d/hand3dRig';
import {
  CAMERA_PRESETS,
  CameraPresetId,
  CameraTelemetry,
  Hand3DSceneController,
} from './hand3d/hand3dScene';

export interface Hand3DStudioProps {
  scriptMode: ScriptMode;
  onChangeScriptMode: (next: ScriptMode) => void;
  themeMode: ThemeMode;
  onChangeThemeMode: (next: ThemeMode) => void;
  muted: boolean;
  onToggleMute: () => void;
  speechEnabled: boolean;
  onToggleSpeech: () => void;
  onBackToHome: () => void;
  onSwitchTrainingMode: (mode: TrainingShellMode) => void;
}

const HAND_STYLE_OPTIONS: Array<{
  id: HandVisualStyle3D;
  label: string;
  tip: string;
}> = [
  { id: 'frosted_glass', label: '琉璃素描', tip: '溫潤半透雕塑與細膩素描輪廓，光影自然流暢' },
  { id: 'silk_ribbon', label: '水墨工筆', tip: '宣紙工筆淡彩與細緻墨線輪廓，呈現真實手繪質感' },
  { id: 'rim_fresnel', label: '流光線描', tip: '極薄透視體積配清晰邊緣線條，最適合純余光感知' },
  { id: 'tendon_kinetic', label: '肌脈流韻', tip: '半透肌膚透出掌背肌腱起伏與指尖 3D 氣韻軌跡' },
  { id: 'minimal_silhouette', label: '淡墨剪影', tip: '極簡水墨剪影，零雜訊專注模仿自然手部動態' },
];

const DESK_MODE_OPTIONS: Array<{
  id: DeskMode3D;
  label: string;
  tip: string;
}> = [
  { id: 'air', label: '無鍵純掌', tip: '徹底隱藏鍵盤，僅留共焦透視空間與純手部動作' },
  { id: 'phantom', label: '共焦虛鍵', tip: '極淡透視建築線框鍵位，零高亮不搶眼' },
  { id: 'kinetic_keys', label: '沉降觸鍵', tip: '啞光實體鍵帽隨擊鍵微幅物理沉降，無霓虹干擾' },
];

const DECK_OPTIONS: Array<{ id: PalmDeckCategory; label: string }> = [
  { id: 'bimanual', label: '雙手對拍' },
  { id: 'chains', label: '五大指勢' },
  { id: 'anchors', label: '20 鍵掌位' },
  { id: 'custom', label: '自訂字句' },
];

export const Hand3DStudio: React.FC<Hand3DStudioProps> = ({
  scriptMode,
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
  const isNight = themeMode === 'night';

  // 3D Lab Settings
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('first_person');
  const [handStyle, setHandStyle] = useState<HandVisualStyle3D>('frosted_glass');
  const [deskMode, setDeskMode] = useState<DeskMode3D>('kinetic_keys');
  const [opacity, setOpacity] = useState<number>(0.82);
  const [motionAmp, setMotionAmp] = useState<number>(1.15);
  const [warmActiveFinger, setWarmActiveFinger] = useState<boolean>(true);
  const [midPalmFade, setMidPalmFade] = useState<boolean>(true);
  const [hideKeyLetters, setHideKeyLetters] = useState<boolean>(true);
  const [dockExpanded, setDockExpanded] = useState<boolean>(true);
  const [cameraTelemetry, setCameraTelemetry] = useState<CameraTelemetry>({
    pitchDeg: 21,
    yawDeg: 0,
    distance: 16.3,
  });

  // Practice Deck & Drill State
  const [deckCategory, setDeckCategory] = useState<PalmDeckCategory>('bimanual');
  const [customText, setCustomText] = useState<string>('清風明月山川靜意知行合一');
  const [customModalOpen, setCustomModalOpen] = useState<boolean>(false);
  const [customDraft, setCustomDraft] = useState<string>('清風明月山川靜意知行合一');
  const [autoChoreo, setAutoChoreo] = useState<boolean>(true);

  const deck: PalmDrillItem[] = useMemo(() => {
    if (deckCategory === 'chains') return buildPalmChainDeck('all', scriptMode);
    if (deckCategory === 'anchors') return buildPalmTwentyAnchorsDeck(true);
    if (deckCategory === 'custom') {
      const built = buildCustomPalmDeck(customText, scriptMode);
      return built.items.length > 0 ? built.items : buildPalmBimanualCharsDeck(scriptMode);
    }
    return buildPalmBimanualCharsDeck(scriptMode);
  }, [deckCategory, customText, scriptMode]);

  const [itemIndex, setItemIndex] = useState<number>(0);
  const [beatIndex, setBeatIndex] = useState<number>(0);
  const [pressedKey, setPressedKey] = useState<string | null>(null);
  const [missFlash, setMissFlash] = useState<boolean>(false);

  // Quiet session telemetry
  const [hits, setHits] = useState<number>(0);
  const [misses, setMisses] = useState<number>(0);
  const [completedChars, setCompletedChars] = useState<number>(0);
  const [avgKeyMs, setAvgKeyMs] = useState<number | null>(null);
  const lastKeyMsRef = useRef<number | null>(null);
  const keyDurationsRef = useRef<number[]>([]);

  // Reset indices safely whenever deck changes
  useEffect(() => {
    setItemIndex(0);
    setBeatIndex(0);
  }, [deck]);

  const currentItem = deck[itemIndex % Math.max(1, deck.length)] ?? null;
  const nextItem = deck.length > 1 ? deck[(itemIndex + 1) % deck.length] : null;
  const targetKey = currentItem ? currentItem.code[beatIndex] ?? null : null;

  // Determine lookahead key (next beat of same char, or first beat of next char)
  const lookaheadKey = useMemo(() => {
    if (!currentItem) return null;
    if (beatIndex + 1 < currentItem.code.length) {
      return currentItem.code[beatIndex + 1];
    }
    return nextItem?.code[0] ?? null;
  }, [currentItem, nextItem, beatIndex]);

  const targetBio = targetKey ? KEY_BIOMECHANICS[targetKey] : null;

  // Speak new character gently when speech is enabled & user is actively typing
  const lastSpokenUidRef = useRef<string>('');
  useEffect(() => {
    if (!speechEnabled || autoChoreo || !currentItem) return;
    if (lastSpokenUidRef.current === currentItem.uid) return;
    lastSpokenUidRef.current = currentItem.uid;
    speech.speakGlyph(currentItem.displayChar);
  }, [currentItem, speechEnabled, autoChoreo]);

  // WebGL Scene Controller lifecycle (mounted once inside dedicated empty div)
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<Hand3DSceneController | null>(null);

  useEffect(() => {
    const el = canvasMountRef.current;
    if (!el) return;

    const controller = new Hand3DSceneController(
      el,
      {
        targetKey,
        lookaheadKey,
        pressedKey,
        style: handStyle,
        deskMode,
        theme: themeMode,
        opacity,
        motionAmp,
        warmActiveFinger,
        midPalmFade,
        demoAutoPulse: autoChoreo,
      },
      cameraPreset,
      (info) => {
        setCameraTelemetry(info);
      }
    );
    controllerRef.current = controller;

    return () => {
      controller.dispose();
      controllerRef.current = null;
    };
    // Mount WebGL context strictly once; all reactive props flow through controller.updateState()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Push reactive state updates into Three.js scene controller without recreating WebGL context
  useEffect(() => {
    controllerRef.current?.updateState({
      targetKey,
      lookaheadKey,
      pressedKey,
      style: handStyle,
      deskMode,
      theme: themeMode,
      opacity,
      motionAmp,
      warmActiveFinger,
      midPalmFade,
      demoAutoPulse: autoChoreo,
    });
  }, [
    targetKey,
    lookaheadKey,
    pressedKey,
    handStyle,
    deskMode,
    themeMode,
    opacity,
    motionAmp,
    warmActiveFinger,
    midPalmFade,
    autoChoreo,
  ]);

  const handleSelectCameraPreset = useCallback((id: CameraPresetId) => {
    synth.playClick();
    setCameraPreset(id);
    controllerRef.current?.setCameraPreset(id, false);
  }, []);

  const handleResetCamera = useCallback(() => {
    synth.playClick();
    controllerRef.current?.setCameraPreset(cameraPreset, false);
  }, [cameraPreset]);

  // Advance one beat (used by both auto-choreography demo and live typing)
  const advanceBeat = useCallback(
    (isManualTyping: boolean) => {
      if (!currentItem) return;
      const isLastBeat = beatIndex + 1 >= currentItem.code.length;
      if (isLastBeat) {
        if (isManualTyping) {
          setCompletedChars((c) => c + 1);
        }
        setBeatIndex(0);
        setItemIndex((idx) => (idx + 1) % Math.max(1, deck.length));
      } else {
        setBeatIndex((b) => b + 1);
      }
    },
    [beatIndex, currentItem, deck.length]
  );

  // Continuous choreography rhythm loop (so user can inspect camera angles & hand motion hands-free)
  useEffect(() => {
    if (!autoChoreo || customModalOpen || !currentItem) return;
    const intervalMs = 1080;
    const timer = window.setInterval(() => {
      if (targetKey) {
        controllerRef.current?.triggerTapImpulse(targetKey);
      }
      advanceBeat(false);
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [autoChoreo, customModalOpen, currentItem, targetKey, advanceBeat]);

  // Physical keyboard handler (typing + 1..5 camera angle shortcuts + Space demo toggle + Tab dock toggle)
  useEffect(() => {
    if (customModalOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      // Space toggles continuous choreography demo
      if (e.code === 'Space') {
        e.preventDefault();
        synth.playClick();
        setAutoChoreo((v) => !v);
        return;
      }

      // Tab toggles collapsible lab dock cleanly (without colliding with any letter key)
      if (e.key === 'Tab') {
        e.preventDefault();
        setDockExpanded((v) => !v);
        return;
      }

      // Number keys 1..5 switch camera perspectives while hands stay on home row
      if (e.key >= '1' && e.key <= '5') {
        const idx = Number(e.key) - 1;
        const preset = CAMERA_PRESETS[idx];
        if (preset) {
          e.preventDefault();
          handleSelectCameraPreset(preset.id);
        }
        return;
      }

      const k = e.key.toLowerCase();
      if (!/^[a-z]$/.test(k)) return;
      e.preventDefault();

      // Starting to physically type gently pauses auto-demo so the user takes direct control
      if (autoChoreo) {
        setAutoChoreo(false);
      }

      setPressedKey(k);
      controllerRef.current?.triggerTapImpulse(k);

      if (!targetKey) return;

      const now = performance.now();
      if (k === targetKey) {
        const isLastBeat = currentItem ? beatIndex + 1 >= currentItem.code.length : false;
        setMissFlash(false);
        setHits((h) => h + 1);
        synth.playKeyHit(hits + 1, isLastBeat);
        if (lastKeyMsRef.current !== null) {
          const delta = now - lastKeyMsRef.current;
          if (delta > 30 && delta < 4000) {
            keyDurationsRef.current.push(delta);
            if (keyDurationsRef.current.length > 24) keyDurationsRef.current.shift();
            const avg =
              keyDurationsRef.current.reduce((s, v) => s + v, 0) /
              keyDurationsRef.current.length;
            setAvgKeyMs(Math.round(avg));
          }
        }
        lastKeyMsRef.current = now;
        advanceBeat(true);
      } else {
        setMisses((m) => m + 1);
        setMissFlash(true);
        synth.playKeyMiss();
        window.setTimeout(() => setMissFlash(false), 260);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      setPressedKey((prev) => (prev === k ? null : prev));
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [
    customModalOpen,
    autoChoreo,
    targetKey,
    beatIndex,
    currentItem,
    hits,
    advanceBeat,
    handleSelectCameraPreset,
  ]);

  const accuracyPct = useMemo(() => {
    const total = hits + misses;
    if (total === 0) return null;
    return Math.round((hits / total) * 100);
  }, [hits, misses]);

  const activePresetObj = useMemo(
    () => CAMERA_PRESETS.find((p) => p.id === cameraPreset) ?? CAMERA_PRESETS[0],
    [cameraPreset]
  );

  const activeStyleObj = useMemo(
    () => HAND_STYLE_OPTIONS.find((s) => s.id === handStyle) ?? HAND_STYLE_OPTIONS[0],
    [handStyle]
  );

  const surfacePanelClass = isNight
    ? 'bg-[#101721]/95 border-[#243244] text-[#e6edf5]'
    : 'bg-[#f8f4ec]/95 border-[#d8cec0] text-[#26211c]';

  const subtleChipIdle = isNight
    ? 'bg-transparent text-[#94a6b8] hover:text-[#e6edf5] hover:bg-[#192331]'
    : 'bg-transparent text-[#6f6458] hover:text-[#231e19] hover:bg-[#ebe3d6]';

  const subtleChipActive = isNight
    ? 'bg-[#202d3d] text-[#f6cb8b] font-semibold'
    : 'bg-[#e3d7c5] text-[#8d3f18] font-semibold';

  const handleApplyCustomDeck = () => {
    const trimmed = customDraft.trim();
    if (trimmed) {
      setCustomText(trimmed);
      setDeckCategory('custom');
    }
    setCustomModalOpen(false);
  };

  return (
    <div
      className={`relative w-screen h-screen overflow-hidden select-none ${
        isNight ? 'bg-[#0b1017] text-[#e6edf5]' : 'bg-[#f1ece3] text-[#26211c]'
      }`}
    >
      {/* Full-Viewport 3D WebGL Canvas Mount (kept completely empty for Three.js lifecycle) */}
      <div
        ref={canvasMountRef}
        className="absolute inset-0 z-0 cursor-grab active:cursor-grabbing"
        aria-label={t('3D 掌影空間畫布，可拖曳旋轉視角、滾輪縮放')}
      />

      {/* Top Navigation & Minimal Metrics Bar (solid/clean surface, NO backdrop-filter over WebGL) */}
      <header
        className={`relative z-20 flex items-center justify-between gap-3 px-4 py-2.5 border-b ${
          isNight
            ? 'bg-[#0d131b]/95 border-[#1e2a38]'
            : 'bg-[#f5efe6]/95 border-[#dfd5c6]'
        }`}
      >
        <UnifiedTrainingNav
          activeMode="hand_3d"
          onBackToHome={onBackToHome}
          onSelectMode={onSwitchTrainingMode}
        />

        <div className="flex items-center gap-2.5 shrink-0">
          {/* Quiet tabular session stats */}
          <div
            className={`hidden md:flex items-center gap-3 px-3 py-1 rounded-lg border text-xs tabular-nums ${
              isNight
                ? 'bg-[#121a24] border-[#1f2c3c] text-[#9fb0c2]'
                : 'bg-[#efe8dc] border-[#ddd2c2] text-[#6a5f53]'
            }`}
          >
            <span>
              {t('成字')}{' '}
              <strong className={isNight ? 'text-[#e6edf5]' : 'text-[#231e19]'}>
                {completedChars}
              </strong>
            </span>
            <span className="opacity-30">|</span>
            <span>
              {t('準確')}{' '}
              <strong className={isNight ? 'text-[#e6edf5]' : 'text-[#231e19]'}>
                {accuracyPct !== null ? `${accuracyPct}%` : '—'}
              </strong>
            </span>
            <span className="opacity-30">|</span>
            <span>
              {t('均鍵')}{' '}
              <strong className={isNight ? 'text-[#e6edf5]' : 'text-[#231e19]'}>
                {avgKeyMs !== null ? `${avgKeyMs}ms` : '—'}
              </strong>
            </span>
          </div>

          {/* Theme Switcher */}
          <div
            className={`inline-flex items-center p-0.5 rounded-lg border ${
              isNight
                ? 'bg-[#121a24] border-[#223040]'
                : 'bg-[#ebe3d6] border-[#d8cdbc]'
            }`}
          >
            {THEME_OPTIONS.map((opt) => {
              const active = opt.id === themeMode;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    synth.playClick();
                    onChangeThemeMode(opt.id);
                  }}
                  className={`px-2 py-1 text-xs rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active ? subtleChipActive : subtleChipIdle
                  }`}
                >
                  {t(opt.label)}
                </button>
              );
            })}
          </div>

          {/* Speech & Audio Toggles */}
          <button
            type="button"
            onClick={() => {
              synth.playClick();
              onToggleSpeech();
            }}
            title={t(speechEnabled ? '關閉字音朗讀' : '開啟字音朗讀')}
            className={`px-2.5 py-1.5 text-xs rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              speechEnabled
                ? isNight
                  ? 'bg-[#1d2a38] border-[#354b62] text-[#f5c882]'
                  : 'bg-[#e6d9c7] border-[#cbb99f] text-[#8d3f18]'
                : isNight
                  ? 'bg-[#121a24] border-[#223040] text-[#7f92a6]'
                  : 'bg-[#efe8dc] border-[#dad0c0] text-[#7a6f63]'
            }`}
          >
            {t(speechEnabled ? '朗讀開' : '靜音字')}
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            title={t(muted ? '開啟鍵音' : '靜音')}
            className={`p-1.5 rounded-lg border transition-colors shrink-0 cursor-pointer ${
              isNight
                ? 'bg-[#121a24] border-[#223040] text-[#9fb0c2] hover:text-[#e6edf5]'
                : 'bg-[#efe8dc] border-[#dad0c0] text-[#6a5f53] hover:text-[#231e19]'
            }`}
          >
            {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </header>

      {/* Shared Vanishing-Point Focal Chinese Glyph (pointer-events-none so OrbitControls works seamlessly) */}
      {currentItem && (
        <div
          className="pointer-events-none absolute inset-x-0 top-[11vh] sm:top-[12.5vh] z-10 flex flex-col items-center justify-center px-4"
        >
          {/* Main Focal Chinese Character sitting right on the 3D vanishing axis */}
          <div className="flex flex-col items-center">
            <div
              className={`font-serif text-6xl sm:text-7xl leading-none tracking-wide transition-transform duration-150 ${
                missFlash
                  ? 'text-[#d9624f] translate-x-0.5'
                  : isNight
                    ? 'text-[#f3eadb]'
                    : 'text-[#211c17]'
              }`}
              style={{
                textShadow: isNight
                  ? '0 4px 28px rgba(240, 190, 120, 0.16)'
                  : '0 2px 18px rgba(130, 90, 50, 0.12)',
              }}
            >
              {currentItem.displayChar}
            </div>

            {/* Minimal Beat Rhythm Indicator Dots (or subtle code if user turns off blind mode) */}
            <div className="mt-3 flex items-center gap-2">
              {currentItem.code.split('').map((ch, idx) => {
                const isDone = idx < beatIndex;
                const isCur = idx === beatIndex;
                return (
                  <div
                    key={`${currentItem.uid}_b_${idx}`}
                    className={`flex items-center justify-center transition-all duration-150 ${
                      hideKeyLetters
                        ? isCur
                          ? isNight
                            ? 'w-5 h-1.5 rounded-full bg-[#f0be77]'
                            : 'w-5 h-1.5 rounded-full bg-[#b85622]'
                          : isDone
                            ? isNight
                              ? 'w-2 h-1.5 rounded-full bg-[#53687e]'
                              : 'w-2 h-1.5 rounded-full bg-[#a89b8a]'
                            : isNight
                              ? 'w-2 h-1.5 rounded-full bg-[#243242]'
                              : 'w-2 h-1.5 rounded-full bg-[#d3c8b8]'
                        : `px-2 py-0.5 rounded text-xs font-mono uppercase ${
                            isCur
                              ? isNight
                                ? 'bg-[#2a384a] text-[#f6cb8b] font-semibold'
                                : 'bg-[#e3d3be] text-[#8d3f18] font-semibold'
                              : isDone
                                ? isNight
                                  ? 'text-[#5b6f84]'
                                  : 'text-[#a39686]'
                                : isNight
                                  ? 'text-[#7d91a6]'
                                  : 'text-[#7c7062]'
                          }`
                    }`}
                  >
                    {!hideKeyLetters && ch}
                  </div>
                );
              })}
            </div>

            {/* Whisper-quiet biomechanical verb cue (never loud keyboard coordinates) */}
            <div
              className={`mt-2 text-xs tracking-wide ${
                isNight ? 'text-[#7f93a8]' : 'text-[#7c7063]'
              }`}
            >
              {targetBio ? (
                <span>
                  {t(targetBio.hand === 'left' ? '左手' : '右手')} · {t(targetBio.actionVerb)}
                </span>
              ) : null}
              {nextItem ? (
                <span className="ml-3 opacity-55">
                  {t('下字')} {nextItem.displayChar}
                </span>
              ) : null}
            </div>
          </div>
        </div>
      )}

      {/* Collapsible Ergonomic Bottom Lab Control Dock (NO backdrop-blur over WebGL, NO side panels) */}
      <div className="pointer-events-none absolute inset-x-0 bottom-2.5 z-20 flex justify-center px-3">
        <div
          className={`pointer-events-auto w-full max-w-[960px] rounded-xl border shadow-lg transition-all duration-200 ${surfacePanelClass}`}
        >
          {/* Compact Dock Header Bar (always visible) */}
          <div className="flex items-center justify-between gap-2 px-3 py-1.5">
            <div className="flex items-center gap-2 min-w-0">
              <Camera className="w-3.5 h-3.5 shrink-0 opacity-70" />
              <span className="text-xs font-semibold whitespace-nowrap shrink-0">
                {t(activePresetObj.label)}
              </span>
              <span className="text-xs opacity-35">·</span>
              <span className="text-xs opacity-80 whitespace-nowrap shrink-0">
                {t(activeStyleObj.label)}
              </span>
              <span className="hidden sm:inline text-[11px] opacity-55 truncate">
                — {t(activePresetObj.shortDesc)}
              </span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {/* Live camera angle readout */}
              <span
                className={`hidden md:inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-mono tabular-nums ${
                  isNight ? 'bg-[#16202c] text-[#8fa4ba]' : 'bg-[#ede5d8] text-[#6d6154]'
                }`}
              >
                <span>{t('仰角')} {cameraTelemetry.pitchDeg}°</span>
                <span className="opacity-35">/</span>
                <span>{t('偏角')} {cameraTelemetry.yawDeg}°</span>
                <span className="opacity-35">/</span>
                <span>{t('距')} {cameraTelemetry.distance}</span>
              </span>

              {/* Continuous Choreography Auto-Play Button */}
              <button
                type="button"
                onClick={() => {
                  synth.playClick();
                  setAutoChoreo((v) => !v);
                }}
                title={t('連續示範雙手節奏（快捷鍵 Space）')}
                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  autoChoreo ? subtleChipActive : subtleChipIdle
                }`}
              >
                {autoChoreo ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                <span>{t(autoChoreo ? '示範中' : '自動示範')}</span>
              </button>

              {/* Reset Camera */}
              <button
                type="button"
                onClick={handleResetCamera}
                title={t('回到目前預設視角')}
                className={`p-1 rounded-md transition-colors shrink-0 cursor-pointer ${subtleChipIdle}`}
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>

              {/* Expand / Collapse Dock */}
              <button
                type="button"
                onClick={() => setDockExpanded((v) => !v)}
                title={t('收起或展開實驗台（快捷鍵 Tab）')}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer ${subtleChipIdle}`}
              >
                {dockExpanded ? (
                  <>
                    <span>{t('收起')}</span>
                    <ChevronDown className="w-3.5 h-3.5" />
                  </>
                ) : (
                  <>
                    <span>{t('展開調試')}</span>
                    <ChevronUp className="w-3.5 h-3.5" />
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Expanded Compact Lab Controls */}
          {dockExpanded && (
            <div
              className={`border-t px-3 py-1.5 space-y-1.5 ${
                isNight ? 'border-[#1d2a39]' : 'border-[#e2d8c9]'
              }`}
            >
              {/* Row 1: Camera Perspectives (1..5 shortcuts) + Desk Mode */}
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[11px] opacity-60 whitespace-nowrap shrink-0 mr-0.5">
                    {t('視角 1-5')}
                  </span>
                  {CAMERA_PRESETS.map((preset, idx) => {
                    const active = preset.id === cameraPreset;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => handleSelectCameraPreset(preset.id)}
                        title={t(preset.shortDesc)}
                        className={`px-2 py-1 text-xs rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          active ? subtleChipActive : subtleChipIdle
                        }`}
                      >
                        <span className="opacity-50 mr-1 font-mono text-[10px]">{idx + 1}</span>
                        {t(preset.label)}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-1 flex-wrap">
                  <span className="text-[11px] opacity-60 whitespace-nowrap shrink-0 mr-0.5">
                    {t('桌面參照')}
                  </span>
                  {DESK_MODE_OPTIONS.map((opt) => {
                    const active = opt.id === deskMode;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          synth.playClick();
                          setDeskMode(opt.id);
                        }}
                        title={t(opt.tip)}
                        className={`px-2 py-1 text-xs rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          active ? subtleChipActive : subtleChipIdle
                        }`}
                      >
                        {t(opt.label)}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Row 2: 5 3D Hand Rendering Styles + Opacity & Motion Amp Sliders */}
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
                <div className="flex items-center gap-1 flex-wrap">
                  <span className="text-[11px] opacity-60 whitespace-nowrap shrink-0 mr-0.5">
                    {t('手部質感')}
                  </span>
                  {HAND_STYLE_OPTIONS.map((opt) => {
                    const active = opt.id === handStyle;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          synth.playClick();
                          setHandStyle(opt.id);
                        }}
                        title={t(opt.tip)}
                        className={`px-2 py-1 text-xs rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          active ? subtleChipActive : subtleChipIdle
                        }`}
                      >
                        {t(opt.label)}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-3 flex-wrap">
                  <label className="inline-flex items-center gap-1.5 text-[11px] whitespace-nowrap shrink-0">
                    <span className="opacity-65">{t('動作幅度')}</span>
                    <input
                      type="range"
                      min={1.0}
                      max={1.8}
                      step={0.05}
                      value={motionAmp}
                      onChange={(e) => setMotionAmp(Number(e.target.value))}
                      className="w-16 accent-[#d89852] cursor-pointer"
                    />
                    <span className="font-mono tabular-nums w-8 opacity-75">
                      {Math.round(motionAmp * 100)}%
                    </span>
                  </label>

                  <label className="inline-flex items-center gap-1.5 text-[11px] whitespace-nowrap shrink-0">
                    <span className="opacity-65">{t('透明度')}</span>
                    <input
                      type="range"
                      min={0.25}
                      max={1.0}
                      step={0.05}
                      value={opacity}
                      onChange={(e) => setOpacity(Number(e.target.value))}
                      className="w-16 accent-[#d89852] cursor-pointer"
                    />
                    <span className="font-mono tabular-nums w-8 opacity-75">
                      {Math.round(opacity * 100)}%
                    </span>
                  </label>
                </div>
              </div>

              {/* Row 3: Practice Decks + Perceptual Cue Toggles */}
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 pt-0.5">
                <div className="flex items-center gap-1 flex-wrap">
                  <span className="text-[11px] opacity-60 whitespace-nowrap shrink-0 mr-0.5">
                    {t('動作字集')}
                  </span>
                  {DECK_OPTIONS.map((opt) => {
                    const active = opt.id === deckCategory;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          synth.playClick();
                          if (opt.id === 'custom') {
                            setCustomDraft(customText);
                            setCustomModalOpen(true);
                          } else {
                            setDeckCategory(opt.id);
                          }
                        }}
                        className={`inline-flex items-center gap-1 px-2 py-1 text-xs rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          active ? subtleChipActive : subtleChipIdle
                        }`}
                      >
                        {opt.id === 'custom' && <PenLine className="w-3 h-3" />}
                        <span>{t(opt.label)}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-1.5 flex-wrap">
                  <button
                    type="button"
                    onClick={() => {
                      synth.playClick();
                      setMidPalmFade((v) => !v);
                    }}
                    title={t('從手掌中部截面向前漸顯透明，越接近指尖越清晰、後方不遮擋')}
                    className={`px-2 py-0.5 text-xs rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      midPalmFade ? subtleChipActive : subtleChipIdle
                    }`}
                  >
                    {t(midPalmFade ? '掌中截透：開' : '掌中截透：關')}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      synth.playClick();
                      setWarmActiveFinger((v) => !v);
                    }}
                    title={t('開關發力手指的微暖提示（關閉則全靠手部純幾何運動感知）')}
                    className={`px-2 py-0.5 text-xs rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      warmActiveFinger ? subtleChipActive : subtleChipIdle
                    }`}
                  >
                    {t(warmActiveFinger ? '指尖微暖：開' : '指尖微暖：關')}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      synth.playClick();
                      setHideKeyLetters((v) => !v);
                    }}
                    title={t('隱藏鍵位字母，僅用拍點與手部動作引導肌肉模仿')}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 text-xs rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      hideKeyLetters ? subtleChipActive : subtleChipIdle
                    }`}
                  >
                    {hideKeyLetters ? (
                      <EyeOff className="w-3 h-3" />
                    ) : (
                      <Eye className="w-3 h-3" />
                    )}
                    <span>{t(hideKeyLetters ? '隱碼純感' : '微示字碼')}</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Custom Phrase Modal */}
      {customModalOpen && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/55"
          onClick={() => setCustomModalOpen(false)}
        >
          <div
            className={`w-full max-w-md rounded-xl border p-5 shadow-2xl ${surfacePanelClass}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold">{t('自訂 3D 掌影練習字句')}</h3>
              <button
                type="button"
                onClick={() => setCustomModalOpen(false)}
                className={`p-1 rounded-md cursor-pointer ${subtleChipIdle}`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs opacity-70 mb-3">
              {t('輸入任意漢字或字根，系統將自動轉為靈明編碼並以 3D 雙手動作呈現。')}
            </p>
            <textarea
              value={customDraft}
              onChange={(e) => setCustomDraft(e.target.value)}
              rows={3}
              className={`w-full rounded-lg border px-3 py-2 text-sm focus:outline-none ${
                isNight
                  ? 'bg-[#0b1017] border-[#29384a] text-[#e6edf5]'
                  : 'bg-[#fffdf8] border-[#d2c6b4] text-[#231e19]'
              }`}
              placeholder={t('例如：清風明月山川靜意知行合一')}
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCustomModalOpen(false)}
                className={`px-3 py-1.5 text-xs rounded-lg cursor-pointer ${subtleChipIdle}`}
              >
                {t('取消')}
              </button>
              <button
                type="button"
                onClick={handleApplyCustomDeck}
                className={`px-3.5 py-1.5 text-xs rounded-lg font-semibold cursor-pointer ${
                  isNight
                    ? 'bg-[#d99b52] text-[#0d1218] hover:bg-[#e5aa63]'
                    : 'bg-[#a84d1e] text-[#fffaf2] hover:bg-[#914017]'
                }`}
              >
                {t('套用字句')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
