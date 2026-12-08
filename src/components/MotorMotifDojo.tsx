import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowRight,
  Check,
  PanelRightClose,
  PanelRightOpen,
  Pin,
  PinOff,
  Play,
  RotateCcw,
  SkipForward,
  Target,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  EIGHT_FINGERS,
  FingerId,
  getAvailableReachesForFinger,
  getFingerCounts,
  getMotifsByFinger,
  getMotifsByPattern,
  getPatternCounts,
  KEY_MOTOR_VECTORS,
  MOTOR_PATTERN_CATALOG,
  MotorMotifItem,
  MotorPatternId,
  PATTERN_META_BY_ID,
  REACH_LABELS,
  ReachVector,
} from '../data/motorMotifTaxonomy';
import {
  buildStageLayerDeck,
  CURRICULUM_LAYERS,
  CurriculumDrillUnit,
  CurriculumLayerId,
  CurriculumProgressStore,
  getCumulativeRadicalCount,
  getFamiliarityTier,
  getStageCompletedLayerCount,
  loadCurriculumProgress,
  loadMotorFamiliarityStore,
  markCurriculumLayerDone,
  MOTOR_CURRICULUM_STAGES,
  MotorFamiliarityStore,
  recordCharFamiliarityOutcome,
} from '../data/motorCurriculum';
import {
  analyzeMotorDiagnostics,
  buildReinforceUnits,
  classifyMotorError,
  createEmptyMotorDiagnostics,
  loadMotorDiagnosticsStore,
  MOTOR_REINFORCE_GRADUATE_STREAK,
  MotorDiagnosticsStore,
  recordMotorCharDiagnostic,
  recordMotorKeyOutcome,
  REFLEX_ACCURACY_TARGET_PCT,
  REFLEX_IKI_TARGET_MS,
  REFLEX_START_RT_TARGET_MS,
  saveMotorDiagnosticsStore,
} from '../data/motorDiagnostics';
import { LINGMING_SCHEME } from '../data/schemes';
import {
  loadMasteryStore,
  recordGlyphCompletion,
  recordKeyResult,
  saveMasteryStore,
  SchemeMasteryStore,
} from '../engine/mastery';
import { KEY_BIOMECHANICS } from '../data/palmGestureKinematics';
import { THEME_OPTIONS, ThemeMode } from '../data/theme';
import { useUiText } from '../data/uiScript';
import { synth } from '../audio/synth';
import { TrainingShellMode, UnifiedTrainingNav } from './UnifiedTrainingNav';
import { DeskMode3D, HandVisualStyle3D } from './hand3d/hand3dRig';
import { CameraPresetId, Hand3DSceneController } from './hand3d/hand3dScene';

export interface MotorMotifDojoProps {
  themeMode: ThemeMode;
  onChangeThemeMode: (next: ThemeMode) => void;
  onBackToHome: () => void;
  onSwitchTrainingMode: (mode: TrainingShellMode) => void;
  initialBrowseAxis?: BrowseAxis;
}

export type BrowseAxis = 'curriculum' | 'pattern' | 'finger' | 'reinforce';
type SensoryChannel = 'spatial_silent' | 'kinetic_audio';
type ScaffoldPolicy = 'adaptive' | 'demo' | 'shadow' | 'blind';
type VisualScaffold = 'demo' | 'shadow' | 'blind';
type RepLockCount = 1 | 3 | 5;

interface ChannelTelemetry {
  samples: number;
  rtSum: number;
  ikiSamples: number;
  ikiSum: number;
}

const IDLE_REDEMO_MS = 5000;
const USER_STRIKE_HOLD_MS = 145;
const AUTO_HIDE_CHROME_MS = 2200;

const HAND_STYLE_OPTIONS: Array<{ id: HandVisualStyle3D; label: string }> = [
  { id: 'frosted_glass', label: '琉璃素描' },
  { id: 'silk_ribbon', label: '水墨工筆' },
  { id: 'rim_fresnel', label: '流光線描' },
];

const CAMERA_OPTIONS: Array<{ id: CameraPresetId; label: string }> = [
  { id: 'first_person', label: '第一視角' },
  { id: 'over_shoulder', label: '高俯全景' },
  { id: 'low_horizon', label: '貼桌平視' },
];

function motifToDrillUnit(m: MotorMotifItem): CurriculumDrillUnit {
  const code = m.code.toLowerCase();
  return {
    uid: m.uid,
    layer: m.isCombo ? 'chars' : 'radicals',
    displayText: m.displayGlyph,
    chars: [
      {
        char: m.displayGlyph,
        code,
        roots: m.comboParts ?? [m.displayGlyph],
        isPunctuation: false,
      },
    ],
    beats: code.split('').map((key, idx) => ({
      charIdx: 0,
      key,
      beatInChar: idx,
      charBeatCount: code.length,
    })),
  };
}

export const MotorMotifDojo: React.FC<MotorMotifDojoProps> = ({
  themeMode,
  onChangeThemeMode,
  onBackToHome,
  onSwitchTrainingMode,
  initialBrowseAxis = 'curriculum',
}) => {
  const t = useUiText();
  const isNight = themeMode === 'night';

  // Persisted 8-stage curriculum + per-character familiarity + biomechanical diagnostics stores
  const [progress, setProgress] = useState<CurriculumProgressStore>(() =>
    loadCurriculumProgress()
  );
  const [familiarityStore, setFamiliarityStore] = useState<MotorFamiliarityStore>(() =>
    loadMotorFamiliarityStore()
  );
  const [diagnosticsStore, setDiagnosticsStore] = useState<MotorDiagnosticsStore>(() =>
    loadMotorDiagnosticsStore()
  );
  const sharedMasteryRef = useRef<SchemeMasteryStore>(loadMasteryStore(LINGMING_SCHEME.id));

  // Navigation Axis
  const [browseAxis, setBrowseAxis] = useState<BrowseAxis>(initialBrowseAxis);
  const [stageId, setStageId] = useState<string>(() => progress.lastStageId || 'stage-1');
  const [layerId, setLayerId] = useState<CurriculumLayerId>(() => progress.lastLayer || 'radicals');

  // Pattern & Finger auxiliary axes
  const [selectedPattern, setSelectedPattern] = useState<MotorPatternId>('mirror_clap');
  const [selectedFinger, setSelectedFinger] = useState<FingerId>('L1');
  const [selectedReach, setSelectedReach] = useState<ReachVector | 'all'>('all');

  // Targeted Reinforcement Deck snapshot (kept stable during active practice so fastCleanStreak updates don't reset deck position)
  const [reinforceDeckUnits, setReinforceDeckUnits] = useState<CurriculumDrillUnit[]>(() => {
    if (initialBrowseAxis !== 'reinforce') return [];
    const diag = analyzeMotorDiagnostics(loadMotorDiagnosticsStore(), loadMotorFamiliarityStore());
    return diag.reinforceItems.length > 0 ? buildReinforceUnits(diag.reinforceItems) : [];
  });
  const [reinforceFocusLabel, setReinforceFocusLabel] = useState<string | null>(null);

  // Pure 3D Master Hand Visual Settings (Defaults to pure no-keyboard spatial hands!)
  const [deskMode, setDeskMode] = useState<DeskMode3D>('air');
  const [handStyle, setHandStyle] = useState<HandVisualStyle3D>('frosted_glass');
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('first_person');
  const [autoMasterDemo, setAutoMasterDemo] = useState<boolean>(true);
  const [sensoryChannel, setSensoryChannel] = useState<SensoryChannel>('spatial_silent');
  const [scaffoldPolicy, setScaffoldPolicy] = useState<ScaffoldPolicy>('adaptive');
  const [repTarget, setRepTarget] = useState<RepLockCount>(3);
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);
  const [autoHideMenus, setAutoHideMenus] = useState<boolean>(true);
  const [chromeVisible, setChromeVisible] = useState<boolean>(false);

  const autoHideMenusRef = useRef<boolean>(autoHideMenus);
  autoHideMenusRef.current = autoHideMenus;
  const drawerOpenRef = useRef<boolean>(drawerOpen);
  drawerOpenRef.current = drawerOpen;
  const chromePinnedHoverRef = useRef<boolean>(false);
  const chromeHideTimerRef = useRef<number | null>(null);
  const lastPointerPosRef = useRef<{ x: number; y: number } | null>(null);

  const clearChromeHideTimer = useCallback(() => {
    if (chromeHideTimerRef.current !== null) {
      window.clearTimeout(chromeHideTimerRef.current);
      chromeHideTimerRef.current = null;
    }
  }, []);

  const scheduleChromeAutoHide = useCallback(() => {
    clearChromeHideTimer();
    if (!autoHideMenusRef.current || chromePinnedHoverRef.current) return;
    chromeHideTimerRef.current = window.setTimeout(() => {
      chromeHideTimerRef.current = null;
      if (autoHideMenusRef.current && !chromePinnedHoverRef.current) {
        setChromeVisible(false);
        setDrawerOpen(false);
      }
    }, AUTO_HIDE_CHROME_MS);
  }, [clearChromeHideTimer]);

  const wakeChrome = useCallback(() => {
    setChromeVisible(true);
    scheduleChromeAutoHide();
  }, [scheduleChromeAutoHide]);

  const hideAllMenusNow = useCallback(() => {
    clearChromeHideTimer();
    chromePinnedHoverRef.current = false;
    setChromeVisible(false);
    setDrawerOpen(false);
    const activeEl = document.activeElement as HTMLElement | null;
    if (activeEl && activeEl !== document.body && typeof activeEl.blur === 'function') {
      activeEl.blur();
    }
  }, [clearChromeHideTimer]);

  const handleChromeEnter = useCallback(() => {
    chromePinnedHoverRef.current = true;
    clearChromeHideTimer();
  }, [clearChromeHideTimer]);

  const handleChromeLeave = useCallback(() => {
    chromePinnedHoverRef.current = false;
    scheduleChromeAutoHide();
  }, [scheduleChromeAutoHide]);

  useEffect(() => {
    if (!autoHideMenus) {
      clearChromeHideTimer();
      setChromeVisible(true);
    } else {
      scheduleChromeAutoHide();
    }
  }, [autoHideMenus, clearChromeHideTimer, scheduleChromeAutoHide]);

  useEffect(() => {
    return () => {
      clearChromeHideTimer();
    };
  }, [clearChromeHideTimer]);

  const patternCounts = useMemo(() => getPatternCounts(), []);
  const fingerCounts = useMemo(() => getFingerCounts(), []);
  const availableReaches = useMemo(
    () => getAvailableReachesForFinger(selectedFinger),
    [selectedFinger]
  );

  const diagnosticsAnalysis = useMemo(
    () => analyzeMotorDiagnostics(diagnosticsStore, familiarityStore),
    [diagnosticsStore, familiarityStore]
  );

  useEffect(() => {
    if (selectedReach !== 'all' && !availableReaches.includes(selectedReach)) {
      setSelectedReach('all');
    }
  }, [availableReaches, selectedReach]);

  const handleSelectCurriculumLayer = useCallback(
    (nextStageId: string, nextLayer: CurriculumLayerId) => {
      setStageId(nextStageId);
      setLayerId(nextLayer);
      setRepTarget(nextLayer === 'words' || nextLayer === 'sentences' ? 1 : 3);
      setLayerCompletedBanner(false);
    },
    []
  );

  const startReinforceDeck = useCallback(
    (opts?: { focusKey?: string | null; focusLabel?: string | null }) => {
      const focusKey = opts?.focusKey ?? null;
      let units = buildReinforceUnits(diagnosticsAnalysis.reinforceItems, focusKey);
      if (units.length === 0 && focusKey) {
        const vec = KEY_MOTOR_VECTORS[focusKey];
        if (vec) {
          const reachMotifs = getMotifsByFinger(vec.fingerId, vec.reach, false);
          const fallbackMotifs =
            reachMotifs.length > 0 ? reachMotifs : getMotifsByFinger(vec.fingerId, 'all', false);
          units = fallbackMotifs.slice(0, 12).map(motifToDrillUnit);
        }
      }
      if (units.length === 0) {
        units = diagnosticsAnalysis.weakVectors
          .slice(0, 3)
          .flatMap((v) => getMotifsByFinger(v.fingerId, v.reach, false).slice(0, 4))
          .map(motifToDrillUnit);
      }
      if (units.length === 0) {
        units = buildStageLayerDeck(stageId, 'radicals').slice(0, 8);
      }
      setReinforceDeckUnits(units);
      setReinforceFocusLabel(opts?.focusLabel ?? null);
      setRepTarget(3);
      setLayerCompletedBanner(false);
      setBrowseAxis('reinforce');
    },
    [diagnosticsAnalysis.reinforceItems, diagnosticsAnalysis.weakVectors, stageId]
  );

  const deck: CurriculumDrillUnit[] = useMemo(() => {
    if (browseAxis === 'reinforce') {
      if (reinforceDeckUnits.length > 0) return reinforceDeckUnits;
      return buildStageLayerDeck(stageId, 'radicals').slice(0, 8);
    }
    if (browseAxis === 'curriculum') {
      return buildStageLayerDeck(stageId, layerId);
    }
    if (browseAxis === 'pattern') {
      return getMotifsByPattern(selectedPattern, false).map(motifToDrillUnit);
    }
    return getMotifsByFinger(selectedFinger, selectedReach, false).map(motifToDrillUnit);
  }, [
    browseAxis,
    reinforceDeckUnits,
    stageId,
    layerId,
    selectedPattern,
    selectedFinger,
    selectedReach,
  ]);

  // Drill Execution State
  const [itemIndex, setItemIndex] = useState<number>(0);
  const [repIndex, setRepIndex] = useState<number>(0);
  const [beatIndex, setBeatIndex] = useState<number>(0);
  const [pressedLeftKey, setPressedLeftKey] = useState<string | null>(null);
  const [pressedRightKey, setPressedRightKey] = useState<string | null>(null);
  const [missPulse, setMissPulse] = useState<boolean>(false);
  const [layerCompletedBanner, setLayerCompletedBanner] = useState<boolean>(false);

  // Three-Pass Slow-to-Fast Master Choreography State (plays 3 accelerating passes on entry, miss, or >5s idle, then waits for user input)
  const [demoActive, setDemoActive] = useState<boolean>(true);
  const [demoTriggerId, setDemoTriggerId] = useState<number>(0);
  const [demoReason, setDemoReason] = useState<'entry' | 'error'>('entry');
  const [demoStartBeatInChar, setDemoStartBeatInChar] = useState<number>(0);
  const [demoPassIndex, setDemoPassIndex] = useState<number>(0);
  const [demoBeatIndex, setDemoBeatIndex] = useState<number | null>(null);
  const [demoStrikeWave, setDemoStrikeWave] = useState<number>(0);
  const [inputActivityTick, setInputActivityTick] = useState<number>(0);

  // Reflex Telemetry
  const [hits, setHits] = useState<number>(0);
  const [misses, setMisses] = useState<number>(0);
  const [completedUnits, setCompletedUnits] = useState<number>(0);
  const [lastRtMs, setLastRtMs] = useState<number | null>(null);
  const [lastIkiMs, setLastIkiMs] = useState<number | null>(null);
  const [channelStats, setChannelStats] = useState<Record<SensoryChannel, ChannelTelemetry>>({
    spatial_silent: { samples: 0, rtSum: 0, ikiSamples: 0, ikiSum: 0 },
    kinetic_audio: { samples: 0, rtSum: 0, ikiSamples: 0, ikiSum: 0 },
  });

  const charShownAtRef = useRef<number>(performance.now());
  const activeCharStartAtRef = useRef<number>(performance.now());
  const prevBeatAtRef = useRef<number | null>(null);
  const activeCharRtRef = useRef<number | null>(null);
  const activeCharIkiSumRef = useRef<number>(0);
  const activeCharIkiCountRef = useRef<number>(0);
  const activeCharHadMissRef = useRef<boolean>(false);
  const lastCharConfusionRef = useRef<string | undefined>(undefined);

  const heldKeysRef = useRef<Set<string>>(new Set());
  const leftHoldUntilRef = useRef<number>(0);
  const rightHoldUntilRef = useRef<number>(0);
  const leftReleaseTimerRef = useRef<number | null>(null);
  const rightReleaseTimerRef = useRef<number | null>(null);
  const missDemoTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (leftReleaseTimerRef.current !== null) window.clearTimeout(leftReleaseTimerRef.current);
      if (rightReleaseTimerRef.current !== null) window.clearTimeout(rightReleaseTimerRef.current);
      if (missDemoTimerRef.current !== null) window.clearTimeout(missDemoTimerRef.current);
    };
  }, []);

  const currentUnit = deck[itemIndex % Math.max(1, deck.length)] ?? null;
  const nextUnit = deck.length > 1 ? deck[(itemIndex + 1) % deck.length] : null;
  const activeBeat = currentUnit?.beats[beatIndex] ?? null;
  const activeCharObj =
    currentUnit && activeBeat ? currentUnit.chars[activeBeat.charIdx] ?? null : null;

  // Per-character adaptive familiarity & reflex tempo tier
  const activeCharFamiliarity = useMemo(() => {
    if (!activeCharObj) return 0.08;
    return familiarityStore[activeCharObj.char]?.score ?? 0.08;
  }, [activeCharObj, familiarityStore]);

  const familiarityTier = useMemo(
    () => getFamiliarityTier(activeCharFamiliarity),
    [activeCharFamiliarity]
  );

  // Effective fading scaffold driven by adaptive familiarity (or explicit user override)
  const effectiveScaffold: VisualScaffold = useMemo(() => {
    if (scaffoldPolicy !== 'adaptive') return scaffoldPolicy;
    return familiarityTier.scaffold;
  }, [scaffoldPolicy, familiarityTier.scaffold]);

  // Adaptive Demo Tempo (ms per beat), accelerating smoothly toward conditioned reflex speed
  const effectiveBeatMs = useMemo(() => {
    if (scaffoldPolicy === 'demo') {
      return Math.max(200, familiarityTier.beatMs || 320);
    }
    if (scaffoldPolicy === 'shadow') {
      return 190;
    }
    if (scaffoldPolicy === 'blind') {
      return 0;
    }
    return familiarityTier.beatMs;
  }, [scaffoldPolicy, familiarityTier.beatMs]);

  const autoMasterDemoRef = useRef<boolean>(autoMasterDemo);
  autoMasterDemoRef.current = autoMasterDemo;
  const scaffoldPolicyRef = useRef<ScaffoldPolicy>(scaffoldPolicy);
  scaffoldPolicyRef.current = scaffoldPolicy;

  const fireThreePassDemo = useCallback(
    (opts?: { reason?: 'entry' | 'error'; startBeatInChar?: number }) => {
      setDemoReason(opts?.reason ?? 'entry');
      setDemoStartBeatInChar(opts?.startBeatInChar ?? 0);
      setDemoPassIndex(0);
      setDemoActive(true);
      setDemoTriggerId((id) => id + 1);
    },
    []
  );

  // Reset cursor cleanly when deck changes and always play the 3-pass slow-to-fast demo on entry
  useEffect(() => {
    if (missDemoTimerRef.current !== null) {
      window.clearTimeout(missDemoTimerRef.current);
      missDemoTimerRef.current = null;
    }
    setItemIndex(0);
    setRepIndex(0);
    setBeatIndex(0);
    setPressedLeftKey(null);
    setPressedRightKey(null);
    heldKeysRef.current.clear();
    setMissPulse(false);
    setLayerCompletedBanner(false);
    setDemoReason('entry');
    setDemoStartBeatInChar(0);
    setDemoPassIndex(0);
    setDemoBeatIndex(null);
    setDemoStrikeWave(0);
    setInputActivityTick((tTick) => tTick + 1);
    charShownAtRef.current = performance.now();
    activeCharStartAtRef.current = performance.now();
    prevBeatAtRef.current = null;
    activeCharRtRef.current = null;
    activeCharIkiSumRef.current = 0;
    activeCharIkiCountRef.current = 0;
    activeCharHadMissRef.current = false;
    lastCharConfusionRef.current = undefined;

    const shouldAuto =
      autoMasterDemoRef.current && scaffoldPolicyRef.current !== 'blind' && deck.length > 0;
    if (shouldAuto) {
      setDemoActive(true);
      setDemoTriggerId((id) => id + 1);
    } else {
      setDemoActive(false);
    }
  }, [deck]);

  // Active character beats for the 3-pass slow-to-fast master choreography
  const activeCharBeatRange = useMemo(() => {
    if (!currentUnit || !activeBeat) return [];
    const targetCharIdx = activeBeat.charIdx;
    return currentUnit.beats
      .map((b, globalIdx) => ({ ...b, globalIdx }))
      .filter((b) => b.charIdx === targetCharIdx);
  }, [currentUnit, activeBeat]);

  const demoBeatRange = useMemo(() => {
    if (demoReason === 'error' && activeCharBeatRange.length > 0) {
      const startOffset = Math.min(demoStartBeatInChar, activeCharBeatRange.length - 1);
      return activeCharBeatRange.slice(startOffset);
    }
    return activeCharBeatRange;
  }, [activeCharBeatRange, demoReason, demoStartBeatInChar]);

  const canvas3dRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<Hand3DSceneController | null>(null);

  // 3-pass accelerating beat schedule [Pass 1 Slow, Pass 2 Medium, Pass 3 Fast Reflex]
  const demoPassSchedule = useMemo<[number, number, number]>(() => {
    if (scaffoldPolicy === 'demo') return [480, 330, 220];
    if (scaffoldPolicy === 'shadow') return [340, 235, 170];
    if (scaffoldPolicy === 'blind') return [300, 215, 160];
    switch (familiarityTier.id) {
      case 'learning':
        return [480, 330, 220];
      case 'accelerating':
        return [420, 290, 195];
      case 'reflex_edge':
        return [360, 250, 175];
      case 'conditioned':
      default:
        return [320, 225, 165];
    }
  }, [scaffoldPolicy, familiarityTier.id]);

  const currentPassBeatMs = demoPassSchedule[demoPassIndex] ?? demoPassSchedule[0];

  // Three-Pass Slow -> Medium -> Fast Master Demonstration (then settles into waiting for user input)
  const isPlayingThreePassDemo =
    demoActive && demoBeatRange.length > 0 && !layerCompletedBanner;

  useEffect(() => {
    if (!isPlayingThreePassDemo) {
      setDemoBeatIndex(null);
      setDemoStrikeWave(0);
      setDemoPassIndex(0);
      return;
    }

    const nBeats = demoBeatRange.length;
    setDemoBeatIndex(demoBeatRange[0].globalIdx);

    const segments = demoPassSchedule.map((passBeatMs, pIdx) => {
      const playMs = nBeats * passBeatMs;
      const gapMs =
        pIdx < demoPassSchedule.length - 1
          ? Math.max(150, Math.round(passBeatMs * 0.5))
          : Math.max(130, Math.round(passBeatMs * 0.38));
      return {
        passIdx: pIdx,
        passBeatMs,
        playMs,
        totalSegmentMs: playMs + gapMs,
      };
    });

    const totalSequenceMs = segments.reduce((acc, seg) => acc + seg.totalSegmentMs, 0);
    let startMs: number | null = null;
    let rafId = 0;

    const stepThreePass = (now: number) => {
      if (startMs === null) {
        startMs = now;
      }
      const elapsed = Math.max(0, now - startMs);
      if (elapsed >= totalSequenceMs) {
        setDemoBeatIndex(null);
        setDemoStrikeWave(0);
        setDemoPassIndex(0);
        setDemoReason('entry');
        setDemoStartBeatInChar(0);
        setDemoActive(false);
        return;
      }

      let cursor = elapsed;
      let activeSeg = segments[segments.length - 1];
      for (const seg of segments) {
        if (cursor < seg.totalSegmentMs) {
          activeSeg = seg;
          break;
        }
        cursor -= seg.totalSegmentMs;
      }

      setDemoPassIndex(activeSeg.passIdx);

      if (cursor < activeSeg.playMs) {
        const localBeatPos = Math.max(0, cursor / activeSeg.passBeatMs);
        const stepIdx = Math.max(0, Math.min(nBeats - 1, Math.floor(localBeatPos)));
        const u = localBeatPos - stepIdx; // 0..1 within current beat
        setDemoBeatIndex(demoBeatRange[stepIdx].globalIdx);

        // 0..0.16 quick pre-raise -> 0.16..0.84 crisp strike wave -> 0.84..1.00 coarticulated release
        let wave = 0;
        if (u > 0.16 && u < 0.84) {
          wave = Math.sin(((u - 0.16) / 0.68) * Math.PI);
        }
        setDemoStrikeWave(wave);
      } else {
        // Brief rhythmic breath before accelerating to next pass (or settling after Pass 3)
        setDemoBeatIndex(demoBeatRange[nBeats - 1].globalIdx);
        setDemoStrikeWave(0);
      }

      rafId = requestAnimationFrame(stepThreePass);
    };

    rafId = requestAnimationFrame(stepThreePass);
    return () => cancelAnimationFrame(rafId);
  }, [isPlayingThreePassDemo, demoTriggerId, demoBeatRange, demoPassSchedule]);

  // 5-Second Inactivity Re-Demo Timer: while waiting for user input, if >5s pass with no input, play 3-pass slow->fast demo again
  useEffect(() => {
    if (isPlayingThreePassDemo || !currentUnit || layerCompletedBanner || activeCharBeatRange.length === 0) {
      return;
    }
    const timer = window.setTimeout(() => {
      fireThreePassDemo();
    }, IDLE_REDEMO_MS);
    return () => window.clearTimeout(timer);
  }, [
    isPlayingThreePassDemo,
    inputActivityTick,
    itemIndex,
    beatIndex,
    currentUnit,
    layerCompletedBanner,
    activeCharBeatRange.length,
    fireThreePassDemo,
  ]);

  // Resolve exact 3D hand state:
  // - During 3-pass demo: targetKey drives the master hand cleanly from Beat 0 (trailing pressed keys muted so they never mask Beat 0)
  // - While waiting / user typing: targetKey = null (neutral stance), user's live key presses mirror synchronously!
  const displayedBeat = isPlayingThreePassDemo
    ? currentUnit?.beats[demoBeatIndex ?? demoBeatRange[0]?.globalIdx ?? 0] ?? null
    : null;

  const targetKey3d = isPlayingThreePassDemo ? displayedBeat?.key ?? null : null;
  const lookaheadKey3d = null;
  const activePressedLeft = isPlayingThreePassDemo ? null : pressedLeftKey;
  const activePressedRight = isPlayingThreePassDemo ? null : pressedRightKey;
  const isUserPressingNow = Boolean(activePressedLeft || activePressedRight);

  const effectiveOpacity3d = useMemo(() => {
    if (isUserPressingNow) {
      return 0.86;
    }
    if (isPlayingThreePassDemo) {
      if (demoReason === 'error') return 0.9;
      if (scaffoldPolicy === 'demo') return 0.88;
      if (scaffoldPolicy === 'shadow') return 0.76;
      if (scaffoldPolicy === 'blind') return 0.72;
      switch (familiarityTier.id) {
        case 'learning':
          return 0.90;
        case 'accelerating':
          return 0.85;
        case 'reflex_edge':
          return 0.78;
        case 'conditioned':
        default:
          return 0.72;
      }
    }
    // Calm waiting posture awaiting user mimicry
    return 0.66;
  }, [isUserPressingNow, isPlayingThreePassDemo, demoReason, scaffoldPolicy, familiarityTier.id]);

  // Mount WebGL Hand3DSceneController strictly once
  useEffect(() => {
    const el = canvas3dRef.current;
    if (!el) return;

    const controller = new Hand3DSceneController(
      el,
      {
        targetKey: targetKey3d,
        lookaheadKey: lookaheadKey3d,
        pressedKey: activePressedLeft ?? activePressedRight,
        pressedLeftKey: activePressedLeft,
        pressedRightKey: activePressedRight,
        style: handStyle,
        deskMode,
        theme: themeMode,
        opacity: effectiveOpacity3d,
        motionAmp: 1.28,
        warmActiveFinger: true,
        midPalmFade: true,
        demoAutoPulse: false,
        hideKeyLegends: true,
        showContactRipple: false,
        showFingertipTrail: false,
        demoStrikePhase: isPlayingThreePassDemo ? demoStrikeWave : 0,
        tempoMs: currentPassBeatMs,
      },
      cameraPreset
    );
    controllerRef.current = controller;

    return () => {
      controller.dispose();
      controllerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Push reactive state & 60fps demoStrikePhase + live user hand echo into 3D scene
  useEffect(() => {
    controllerRef.current?.updateState({
      targetKey: targetKey3d,
      lookaheadKey: lookaheadKey3d,
      pressedKey: activePressedLeft ?? activePressedRight,
      pressedLeftKey: activePressedLeft,
      pressedRightKey: activePressedRight,
      style: handStyle,
      deskMode,
      theme: themeMode,
      opacity: effectiveOpacity3d,
      motionAmp: 1.28,
      warmActiveFinger: true,
      midPalmFade: true,
      demoAutoPulse: false,
      hideKeyLegends: true,
      showContactRipple: false,
      showFingertipTrail: false,
      demoStrikePhase: isPlayingThreePassDemo ? demoStrikeWave : 0,
      tempoMs: currentPassBeatMs,
    });
  }, [
    targetKey3d,
    lookaheadKey3d,
    activePressedLeft,
    activePressedRight,
    handStyle,
    deskMode,
    themeMode,
    effectiveOpacity3d,
    isPlayingThreePassDemo,
    demoStrikeWave,
    currentPassBeatMs,
  ]);

  const handleSelectCamera = useCallback((id: CameraPresetId) => {
    synth.playClick();
    setCameraPreset(id);
    controllerRef.current?.setCameraPreset(id, false);
  }, []);

  const nextCurriculumStep = useMemo<{
    stageId: string;
    layer: CurriculumLayerId;
    label: string;
  } | null>(() => {
    if (browseAxis !== 'curriculum') return null;
    const layerIdx = CURRICULUM_LAYERS.findIndex((l) => l.id === layerId);
    if (layerIdx >= 0 && layerIdx + 1 < CURRICULUM_LAYERS.length) {
      const nextL = CURRICULUM_LAYERS[layerIdx + 1];
      return {
        stageId,
        layer: nextL.id,
        label: `無縫進入 ${nextL.index} ${nextL.label}`,
      };
    }
    const stIdx = MOTOR_CURRICULUM_STAGES.findIndex((s) => s.id === stageId);
    if (stIdx >= 0 && stIdx + 1 < MOTOR_CURRICULUM_STAGES.length) {
      const nextS = MOTOR_CURRICULUM_STAGES[stIdx + 1];
      return {
        stageId: nextS.id,
        layer: 'radicals',
        label: `進階至第 ${nextS.stageNumber} 階 · 字根起勢`,
      };
    }
    return null;
  }, [browseAxis, stageId, layerId]);

  const triggerInitialItemDemo = useCallback(
    (unit: CurriculumDrillUnit | null) => {
      if (!unit || !autoMasterDemoRef.current || scaffoldPolicyRef.current === 'blind') {
        setDemoActive(false);
        return;
      }
      fireThreePassDemo();
    },
    [fireThreePassDemo]
  );

  const jumpToUnit = useCallback(
    (idx: number) => {
      if (missDemoTimerRef.current !== null) {
        window.clearTimeout(missDemoTimerRef.current);
        missDemoTimerRef.current = null;
      }
      if (leftReleaseTimerRef.current !== null) {
        window.clearTimeout(leftReleaseTimerRef.current);
        leftReleaseTimerRef.current = null;
      }
      if (rightReleaseTimerRef.current !== null) {
        window.clearTimeout(rightReleaseTimerRef.current);
        rightReleaseTimerRef.current = null;
      }
      setPressedLeftKey(null);
      setPressedRightKey(null);
      setItemIndex(idx);
      setRepIndex(0);
      setBeatIndex(0);
      setMissPulse(false);
      setLayerCompletedBanner(false);
      setInputActivityTick((tTick) => tTick + 1);
      charShownAtRef.current = performance.now();
      activeCharStartAtRef.current = performance.now();
      prevBeatAtRef.current = null;
      activeCharRtRef.current = null;
      activeCharIkiSumRef.current = 0;
      activeCharIkiCountRef.current = 0;
      activeCharHadMissRef.current = false;
      lastCharConfusionRef.current = undefined;
      const targetUnit = deck[idx % Math.max(1, deck.length)] ?? null;
      triggerInitialItemDemo(targetUnit);
    },
    [deck, triggerInitialItemDemo]
  );

  const skipUnit = useCallback(() => {
    jumpToUnit((itemIndex + 1) % Math.max(1, deck.length));
  }, [jumpToUnit, itemIndex, deck.length]);

  const handleEscalateNextLayer = useCallback(() => {
    if (!nextCurriculumStep) return;
    synth.playClick();
    handleSelectCurriculumLayer(nextCurriculumStep.stageId, nextCurriculumStep.layer);
  }, [nextCurriculumStep, handleSelectCurriculumLayer]);

  // Physical Keyboard Handler — echoes user's actual hand/finger gestures synchronously in 3D
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.isComposing || e.keyCode === 229) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (e.key === 'Escape') {
        e.preventDefault();
        if (drawerOpenRef.current) {
          setDrawerOpen(false);
          scheduleChromeAutoHide();
        } else if (chromeVisible) {
          hideAllMenusNow();
        } else {
          wakeChrome();
        }
        return;
      }

      if (e.key === 'Enter' && layerCompletedBanner && nextCurriculumStep) {
        e.preventDefault();
        if (missDemoTimerRef.current !== null) {
          window.clearTimeout(missDemoTimerRef.current);
          missDemoTimerRef.current = null;
        }
        handleEscalateNextLayer();
        return;
      }

      // Space toggles / replays the 3-pass slow-to-fast master gesture demonstration
      if (e.code === 'Space') {
        e.preventDefault();
        if (autoHideMenusRef.current) {
          hideAllMenusNow();
        }
        if (missDemoTimerRef.current !== null) {
          window.clearTimeout(missDemoTimerRef.current);
          missDemoTimerRef.current = null;
        }
        setInputActivityTick((tTick) => tTick + 1);
        if (demoActive) {
          setDemoActive(false);
          setDemoStrikeWave(0);
          setDemoBeatIndex(null);
          setDemoPassIndex(0);
          setDemoReason('entry');
          setDemoStartBeatInChar(0);
        } else {
          fireThreePassDemo();
        }
        const tsNow = performance.now();
        charShownAtRef.current = tsNow;
        activeCharStartAtRef.current = tsNow;
        return;
      }

      if (e.key === 'Tab') {
        e.preventDefault();
        if (autoHideMenusRef.current) {
          hideAllMenusNow();
        }
        skipUnit();
        return;
      }

      const k = e.key.toLowerCase();
      if (!/^[a-z]$/.test(k)) return;
      e.preventDefault();
      if (e.repeat) return;

      if (autoHideMenusRef.current) {
        hideAllMenusNow();
      }

      const now = performance.now();
      setInputActivityTick((tTick) => tTick + 1);
      if (missDemoTimerRef.current !== null) {
        window.clearTimeout(missDemoTimerRef.current);
        missDemoTimerRef.current = null;
      }

      // Any real keystroke stops active demo immediately and switches into synchronous user-follow gesture mode
      if (demoActive) {
        setDemoActive(false);
        setDemoStrikeWave(0);
        setDemoBeatIndex(null);
        setDemoPassIndex(0);
        setDemoReason('entry');
        setDemoStartBeatInChar(0);
      }

      heldKeysRef.current.add(k);
      const spec = KEY_BIOMECHANICS[k];
      if (spec?.hand === 'left') {
        if (leftReleaseTimerRef.current !== null) {
          window.clearTimeout(leftReleaseTimerRef.current);
          leftReleaseTimerRef.current = null;
        }
        leftHoldUntilRef.current = now + USER_STRIKE_HOLD_MS;
        setPressedLeftKey(k);
      } else if (spec?.hand === 'right') {
        if (rightReleaseTimerRef.current !== null) {
          window.clearTimeout(rightReleaseTimerRef.current);
          rightReleaseTimerRef.current = null;
        }
        rightHoldUntilRef.current = now + USER_STRIKE_HOLD_MS;
        setPressedRightKey(k);
      }
      controllerRef.current?.triggerTapImpulse(k);

      if (!currentUnit || !activeBeat) return;

      const isHit = k === activeBeat.key;
      const isStartBeat = activeBeat.beatInChar === 0;
      const rawBeatLatency = isStartBeat
        ? Math.round(now - charShownAtRef.current)
        : Math.round(now - (prevBeatAtRef.current ?? charShownAtRef.current));

      setDiagnosticsStore((prev) =>
        recordMotorKeyOutcome(prev, {
          expectedKey: activeBeat.key,
          actualKey: k,
          correct: isHit,
          latencyMs: rawBeatLatency,
          isStartBeat,
        }).nextStore
      );
      sharedMasteryRef.current = recordKeyResult(
        sharedMasteryRef.current,
        activeBeat.key,
        isHit,
        rawBeatLatency
      );
      saveMasteryStore(LINGMING_SCHEME.id, sharedMasteryRef.current);

      if (isHit) {
        const isFirstBeatOfChar = activeBeat.beatInChar === 0;
        const isLastBeatOfChar = activeBeat.beatInChar + 1 >= activeBeat.charBeatCount;
        const isLastBeatOfUnit = beatIndex + 1 >= currentUnit.beats.length;

        setMissPulse(false);
        setHits((h) => h + 1);

        if (sensoryChannel === 'kinetic_audio') {
          const vec = KEY_MOTOR_VECTORS[k];
          const prevBeat = beatIndex > 0 ? currentUnit.beats[beatIndex - 1] : null;
          const prevVec = prevBeat ? KEY_MOTOR_VECTORS[prevBeat.key] : null;
          const isSfb = Boolean(prevVec && vec && prevVec.fingerId === vec.fingerId);
          if (vec) {
            synth.playKineticVector({
              hand: vec.hand,
              fingerRank: vec.rank,
              row: vec.row,
              isInnerBridge: vec.isInnerBridge,
              isSfbRecoil: isSfb,
              isMotifComplete: isLastBeatOfChar,
            });
          }
        }

        if (isFirstBeatOfChar) {
          activeCharStartAtRef.current = now;
          const rt = Math.round(now - charShownAtRef.current);
          activeCharRtRef.current = rt >= 55 && rt <= 4500 ? rt : null;
          activeCharIkiSumRef.current = 0;
          activeCharIkiCountRef.current = 0;
          if (activeCharRtRef.current !== null) {
            setLastRtMs(activeCharRtRef.current);
            setChannelStats((prev) => ({
              ...prev,
              [sensoryChannel]: {
                ...prev[sensoryChannel],
                samples: prev[sensoryChannel].samples + 1,
                rtSum: prev[sensoryChannel].rtSum + (activeCharRtRef.current ?? 0),
              },
            }));
          }
          prevBeatAtRef.current = now;
        } else if (prevBeatAtRef.current !== null) {
          const iki = Math.round(now - prevBeatAtRef.current);
          if (iki >= 25 && iki <= 2500) {
            activeCharIkiSumRef.current += iki;
            activeCharIkiCountRef.current += 1;
            setLastIkiMs(iki);
            setChannelStats((prev) => ({
              ...prev,
              [sensoryChannel]: {
                ...prev[sensoryChannel],
                ikiSamples: prev[sensoryChannel].ikiSamples + 1,
                ikiSum: prev[sensoryChannel].ikiSum + iki,
              },
            }));
          }
          prevBeatAtRef.current = now;
        }

        // Character boundary completed -> update Adaptive Familiarity + Diagnostics Reinforce Pool!
        if (isLastBeatOfChar && activeCharObj) {
          const avgIki =
            activeCharIkiCountRef.current > 0
              ? Math.round(activeCharIkiSumRef.current / activeCharIkiCountRef.current)
              : null;
          const totalCharMs = Math.max(
            140,
            Math.round((activeCharRtRef.current ?? 0) + (now - activeCharStartAtRef.current))
          );
          const charHadMiss = activeCharHadMissRef.current;
          const charRt = activeCharRtRef.current;
          const confusionNote = lastCharConfusionRef.current;

          setFamiliarityStore((prev) =>
            recordCharFamiliarityOutcome(prev, activeCharObj.char, {
              clean: !charHadMiss,
              rtMs: charRt,
              ikiMs: avgIki,
            })
          );
          setDiagnosticsStore((prev) =>
            recordMotorCharDiagnostic(prev, {
              char: activeCharObj.char,
              code: activeCharObj.code,
              roots: activeCharObj.roots,
              layer: currentUnit.layer,
              hadError: charHadMiss,
              rtMs: charRt,
              avgIkiMs: avgIki,
              totalCharMs,
              lastConfusionLabel: confusionNote,
            }).nextStore
          );
          const { nextStore: nextMastery } = recordGlyphCompletion(
            sharedMasteryRef.current,
            activeCharObj.char,
            charHadMiss,
            totalCharMs,
            activeCharObj.code.length
          );
          sharedMasteryRef.current = nextMastery;
          saveMasteryStore(LINGMING_SCHEME.id, nextMastery);

          activeCharHadMissRef.current = false;
          activeCharRtRef.current = null;
          lastCharConfusionRef.current = undefined;
        }

        if (isLastBeatOfUnit) {
          setCompletedUnits((c) => c + 1);
          if (repIndex + 1 < repTarget) {
            // Same item repeated: stay in user-follow waiting stance (re-demos automatically if idle >5s)
            setRepIndex((r) => r + 1);
            setBeatIndex(0);
          } else {
            const isEndOfDeck = itemIndex + 1 >= deck.length;
            const showEndBanner = isEndOfDeck && browseAxis === 'curriculum';
            if (showEndBanner) {
              setProgress((prev) => markCurriculumLayerDone(prev, stageId, layerId));
              setLayerCompletedBanner(true);
            }
            const nextIdx = (itemIndex + 1) % Math.max(1, deck.length);
            setRepIndex(0);
            setBeatIndex(0);
            setItemIndex(nextIdx);
            // Always demonstrate the incoming next radical/character 3 times (slow -> fast) unless explicitly blinded/toggled off
            if (!showEndBanner && autoMasterDemoRef.current && scaffoldPolicy !== 'blind') {
              if (leftReleaseTimerRef.current !== null) {
                window.clearTimeout(leftReleaseTimerRef.current);
                leftReleaseTimerRef.current = null;
              }
              if (rightReleaseTimerRef.current !== null) {
                window.clearTimeout(rightReleaseTimerRef.current);
                rightReleaseTimerRef.current = null;
              }
              setPressedLeftKey(null);
              setPressedRightKey(null);
              fireThreePassDemo();
            }
          }
          charShownAtRef.current = performance.now();
          activeCharStartAtRef.current = performance.now();
          prevBeatAtRef.current = null;
        } else {
          if (isLastBeatOfChar) {
            charShownAtRef.current = performance.now();
            activeCharStartAtRef.current = performance.now();
          }
          setBeatIndex((b) => b + 1);
        }
      } else {
        setMisses((m) => m + 1);
        setMissPulse(true);
        activeCharHadMissRef.current = true;
        const errInfo = classifyMotorError(activeBeat.key, k);
        lastCharConfusionRef.current = `${errInfo.label}（誤作${errInfo.somaticActual}）`;
        if (activeCharObj) {
          setFamiliarityStore((prev) =>
            recordCharFamiliarityOutcome(prev, activeCharObj.char, { clean: false })
          );
        }
        if (sensoryChannel === 'kinetic_audio') {
          synth.playKeyMiss();
        }
        window.setTimeout(() => setMissPulse(false), 260);

        // Wrong key: after showing the brief wrong tap (~135ms), move the 3D hand directly into the corrective gesture from the missed beat
        const missedBeatInChar = activeBeat.beatInChar;
        missDemoTimerRef.current = window.setTimeout(() => {
          missDemoTimerRef.current = null;
          if (leftReleaseTimerRef.current !== null) {
            window.clearTimeout(leftReleaseTimerRef.current);
            leftReleaseTimerRef.current = null;
          }
          if (rightReleaseTimerRef.current !== null) {
            window.clearTimeout(rightReleaseTimerRef.current);
            rightReleaseTimerRef.current = null;
          }
          setPressedLeftKey(null);
          setPressedRightKey(null);
          fireThreePassDemo({ reason: 'error', startBeatInChar: missedBeatInChar });
        }, 135);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (!/^[a-z]$/.test(k)) return;
      heldKeysRef.current.delete(k);

      const spec = KEY_BIOMECHANICS[k];
      if (spec?.hand === 'left') {
        const remaining = Math.max(0, leftHoldUntilRef.current - performance.now());
        if (remaining === 0) {
          setPressedLeftKey((prev) => (prev === k ? null : prev));
        } else {
          leftReleaseTimerRef.current = window.setTimeout(() => {
            setPressedLeftKey((prev) => (prev === k && !heldKeysRef.current.has(k) ? null : prev));
          }, remaining);
        }
      } else if (spec?.hand === 'right') {
        const remaining = Math.max(0, rightHoldUntilRef.current - performance.now());
        if (remaining === 0) {
          setPressedRightKey((prev) => (prev === k ? null : prev));
        } else {
          rightReleaseTimerRef.current = window.setTimeout(() => {
            setPressedRightKey((prev) => (prev === k && !heldKeysRef.current.has(k) ? null : prev));
          }, remaining);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [
    layerCompletedBanner,
    nextCurriculumStep,
    handleEscalateNextLayer,
    skipUnit,
    demoActive,
    fireThreePassDemo,
    currentUnit,
    activeBeat,
    activeCharObj,
    beatIndex,
    repIndex,
    repTarget,
    itemIndex,
    deck,
    browseAxis,
    stageId,
    layerId,
    sensoryChannel,
    scaffoldPolicy,
    chromeVisible,
    wakeChrome,
    hideAllMenusNow,
    scheduleChromeAutoHide,
  ]);

  const activeStageSpec = useMemo(
    () => MOTOR_CURRICULUM_STAGES.find((s) => s.id === stageId) ?? MOTOR_CURRICULUM_STAGES[0],
    [stageId]
  );

  const accuracyPct = useMemo(() => {
    const total = hits + misses;
    return total > 0 ? Math.round((hits / total) * 100) : null;
  }, [hits, misses]);

  const phaseHintLabel = useMemo(() => {
    if (isPlayingThreePassDemo) {
      if (demoReason === 'error') {
        return `${t('錯鍵糾正示範')} ${demoPassIndex + 1}/3 · ${currentPassBeatMs}ms/${t('拍')}（${t('直接跟打即切回同步手勢')}）`;
      }
      return `${t(familiarityTier.label)} · ${t('由慢到快示範')} ${demoPassIndex + 1}/3 · ${currentPassBeatMs}ms/${t('拍')}（${t('隨時按鍵即轉跟手模式')}）`;
    }
    return `${t(familiarityTier.label)} · ${t('跟手輸入中 · 同步顯示手勢（停頓 5 秒再示範 · Space 重看）')}`;
  }, [isPlayingThreePassDemo, demoReason, familiarityTier.label, demoPassIndex, currentPassBeatMs, t]);

  const silentAvgRt =
    channelStats.spatial_silent.samples > 0
      ? Math.round(channelStats.spatial_silent.rtSum / channelStats.spatial_silent.samples)
      : null;
  const audioAvgRt =
    channelStats.kinetic_audio.samples > 0
      ? Math.round(channelStats.kinetic_audio.rtSum / channelStats.kinetic_audio.samples)
      : null;

  const isMultiCharUnit = Boolean(currentUnit && currentUnit.chars.length > 1);
  const familiarityPct = Math.round(activeCharFamiliarity * 100);

  const menusShown = !autoHideMenus || chromeVisible || drawerOpen;

  return (
    <div
      onPointerMove={(e) => {
        if (e.pointerType !== 'mouse') return;
        const prev = lastPointerPosRef.current;
        const nextPos = { x: e.clientX, y: e.clientY };
        lastPointerPosRef.current = nextPos;
        if (!prev) return;
        const distSq = (nextPos.x - prev.x) ** 2 + (nextPos.y - prev.y) ** 2;
        if (distSq >= 36) {
          wakeChrome();
        }
      }}
      onTouchStart={() => {
        wakeChrome();
      }}
      className={`relative w-screen h-screen overflow-hidden select-none ${
        isNight ? 'bg-[#0b1017] text-[#e6edf5]' : 'bg-[#f1ece3] text-[#26211c]'
      }`}
    >
      {/* ==================== TOP BAR (AUTO-HIDE IN DISTRACTION-FREE MODE) ==================== */}
      <header
        onPointerEnter={handleChromeEnter}
        onPointerLeave={handleChromeLeave}
        className={`absolute top-0 inset-x-0 z-30 h-12 px-4 sm:px-6 bg-[var(--dojo-header)]/92 backdrop-blur-md border-b border-[var(--dojo-border)] flex items-center justify-between gap-4 transition-[transform,opacity] duration-200 ease-out ${
          menusShown
            ? 'opacity-100 translate-y-0 pointer-events-auto'
            : 'opacity-0 -translate-y-full pointer-events-none'
        }`}
      >
        <UnifiedTrainingNav
          activeMode="motor_motif"
          onBackToHome={onBackToHome}
          onSelectMode={onSwitchTrainingMode}
        />

        <div className="flex items-center gap-2 shrink-0">
          {/* Sensory Channel A/B Toggle */}
          <div
            title={t('感官實驗對比：純空間靜音模仿 vs 非語音立體力學聲紋')}
            className="hidden md:inline-flex items-center p-0.5 rounded-lg bg-[var(--dojo-surface-inset)] border border-[var(--dojo-border)]"
          >
            <button
              type="button"
              onClick={() => setSensoryChannel('spatial_silent')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                sensoryChannel === 'spatial_silent'
                  ? 'bg-[var(--dojo-surface-2)] text-[var(--dojo-text-bright)] font-semibold'
                  : 'text-[var(--dojo-text-sub)] hover:text-[var(--dojo-text)]'
              }`}
            >
              <VolumeX className="w-3.5 h-3.5 shrink-0" />
              <span>{t('純空間靜音')}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSensoryChannel('kinetic_audio');
                synth.playKineticVector({
                  hand: 'right',
                  fingerRank: 2,
                  row: 'home',
                  isInnerBridge: false,
                  isSfbRecoil: false,
                  isMotifComplete: false,
                });
              }}
              className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                sensoryChannel === 'kinetic_audio'
                  ? 'bg-[var(--dojo-surface-2)] text-[var(--dojo-text-bright)] font-semibold'
                  : 'text-[var(--dojo-text-sub)] hover:text-[var(--dojo-text)]'
              }`}
            >
              <Volume2 className="w-3.5 h-3.5 shrink-0" />
              <span>{t('力學聲紋')}</span>
            </button>
          </div>

          {/* Theme Switch */}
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

          {/* Auto-Hide / Pin Menus Toggle */}
          <button
            type="button"
            onClick={() => {
              synth.playClick();
              setAutoHideMenus((v) => !v);
            }}
            title={t('切換無打擾自動隱藏菜單（移動鼠標或按 Esc 隨時喚出）')}
            className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
              autoHideMenus
                ? 'border-[var(--dojo-border)] bg-[var(--dojo-surface)] hover:bg-[var(--dojo-surface-2)] text-[var(--dojo-text-sub)] hover:text-[var(--dojo-text)]'
                : 'border-[var(--dojo-ochre)]/60 bg-[var(--dojo-surface-2)] text-[var(--dojo-ochre)]'
            }`}
          >
            {autoHideMenus ? (
              <PinOff className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <Pin className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>{autoHideMenus ? t('自動隱藏') : t('菜單常駐')}</span>
          </button>

          {/* Side Curriculum Drawer Toggle */}
          <button
            type="button"
            onClick={() => {
              synth.playClick();
              setDrawerOpen((v) => !v);
            }}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-[var(--dojo-border)] bg-[var(--dojo-surface)] hover:bg-[var(--dojo-surface-2)] text-[var(--dojo-text)] transition-colors whitespace-nowrap cursor-pointer"
          >
            {drawerOpen ? (
              <PanelRightClose className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <PanelRightOpen className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>{drawerOpen ? t('收起課程') : t('展開課程')}</span>
          </button>
        </div>
      </header>

      {/* ==================== FULL-BLEED 3D DISTRACTION-FREE STAGE ==================== */}
      <div className="relative w-full h-full">
        <main className="relative w-full h-full overflow-hidden">
          <div ref={canvas3dRef} className="absolute inset-0 w-full h-full" />

          {/* Edge Hot-Zones to effortlessly summon auto-hidden chrome when hovering edges */}
          {autoHideMenus && !menusShown && (
            <>
              <div
                aria-hidden="true"
                onPointerEnter={wakeChrome}
                className="absolute top-0 inset-x-0 h-3 z-20"
              />
              <div
                aria-hidden="true"
                onPointerEnter={wakeChrome}
                className="absolute bottom-0 inset-x-0 h-3 z-20"
              />
              <div
                aria-hidden="true"
                onPointerEnter={wakeChrome}
                className="absolute top-3 right-0 bottom-3 w-3 z-20"
              />
            </>
          )}

          {/* Top Floating Curriculum Layer Rail + Telemetry (Auto-hides cleanly with zero layout jump on focal glyph) */}
          <div
            onPointerEnter={handleChromeEnter}
            onPointerLeave={handleChromeLeave}
            className={`absolute inset-x-0 top-14 z-20 flex flex-col items-center px-6 transition-[transform,opacity] duration-200 ease-out ${
              menusShown
                ? 'opacity-100 translate-y-0 pointer-events-auto'
                : 'opacity-0 -translate-y-3 pointer-events-none'
            }`}
          >
            {browseAxis === 'curriculum' && (
              <div className="inline-flex items-center gap-1 p-1 rounded-lg border border-[var(--dojo-border)] bg-[var(--dojo-surface)]/85 backdrop-blur-md">
                {CURRICULUM_LAYERS.map((l, idx) => {
                  const isActive = layerId === l.id;
                  const isDone = (progress.completed[`${stageId}:${l.id}`] ?? 0) > 0;
                  return (
                    <React.Fragment key={l.id}>
                      {idx > 0 && (
                        <span
                          aria-hidden="true"
                          className="text-[11px] text-[var(--dojo-text-muted)] px-0.5"
                        >
                          →
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          synth.playClick();
                          handleSelectCurriculumLayer(stageId, l.id);
                        }}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                          isActive
                            ? 'bg-[var(--dojo-surface-2)] text-[var(--dojo-text-bright)] font-semibold'
                            : 'text-[var(--dojo-text-sub)] hover:text-[var(--dojo-text)]'
                        }`}
                      >
                        <span className="font-mono-tabular opacity-65">{l.index}</span>
                        <span>{t(l.label)}</span>
                        {isDone && (
                          <Check className="w-3 h-3 text-[var(--dojo-pine-text)] shrink-0" />
                        )}
                      </button>
                    </React.Fragment>
                  );
                })}
              </div>
            )}

            {/* Quiet Unboxed Telemetry & Adaptive Familiarity Line (hidden in distraction-free mode) */}
            <div className="mt-2 flex items-center gap-2 text-xs text-[var(--dojo-text-sub)] pointer-events-none">
              <span>
                {browseAxis === 'reinforce'
                  ? reinforceFocusLabel
                    ? `${t('靶向特訓')} · ${t(reinforceFocusLabel)}`
                    : t('錯慢弱項強化')
                  : browseAxis === 'curriculum'
                  ? t(activeStageSpec.title)
                  : browseAxis === 'pattern'
                  ? t(PATTERN_META_BY_ID[selectedPattern].title)
                  : t(EIGHT_FINGERS.find((f) => f.id === selectedFinger)?.fullLabel ?? '')}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">
                {itemIndex + 1}/{deck.length}
              </span>
              {repTarget > 1 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-tabular">
                    {t('第')} {repIndex + 1}/{repTarget} {t('遍')}
                  </span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">
                {t('熟悉度')} {familiarityPct}%
              </span>
              {lastRtMs !== null && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-tabular">
                    {t('起手')} {lastRtMs}ms
                  </span>
                </>
              )}
              {lastIkiMs !== null && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-tabular">
                    {t('銜接')} {lastIkiMs}ms
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Centered Pure Focal Glyph Stage (Fixed serene coordinate with zero vertical jump when chrome fades) */}
          <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex flex-col items-center pt-28 sm:pt-[122px] px-6">

            {/* Dominant Visual Focal Anchor */}
            {currentUnit && !isMultiCharUnit ? (
              <div className="mt-3 flex items-baseline justify-center gap-6">
                <div
                  className={`font-display text-7xl sm:text-8xl leading-none font-normal tracking-tight transition-transform duration-150 ${
                    missPulse
                      ? 'text-[var(--dojo-crimson-text)] scale-[0.96]'
                      : 'text-[var(--dojo-text-bright)]'
                  }`}
                >
                  {currentUnit.displayText}
                </div>

                {nextUnit && !isMultiCharUnit && (
                  <div className="flex flex-col items-start text-left opacity-35">
                    <span className="text-[11px] text-[var(--dojo-text-muted)]">{t('下字')}</span>
                    <span className="font-display text-3xl leading-none text-[var(--dojo-text)]">
                      {nextUnit.displayText}
                    </span>
                  </div>
                )}
              </div>
            ) : currentUnit ? (
              <div className="mt-4 max-w-2xl px-5 py-3 rounded-xl bg-[var(--dojo-surface)]/72 backdrop-blur-md border border-[var(--dojo-border)] flex flex-wrap items-baseline justify-center gap-x-1.5 gap-y-1">
                {currentUnit.chars.map((chObj, cIdx) => {
                  const activeCharIdx = activeBeat?.charIdx ?? 0;
                  const isDone = cIdx < activeCharIdx;
                  const isCurrent = cIdx === activeCharIdx;

                  if (chObj.isPunctuation) {
                    return (
                      <span
                        key={`ch-${cIdx}`}
                        className="font-display text-2xl sm:text-3xl text-[var(--dojo-text-muted)] opacity-55 mr-1"
                      >
                        {chObj.char}
                      </span>
                    );
                  }

                  return (
                    <span
                      key={`ch-${cIdx}`}
                      className={`font-display transition-all duration-150 ${
                        isCurrent
                          ? missPulse
                            ? 'text-5xl sm:text-6xl text-[var(--dojo-crimson-text)] px-1'
                            : 'text-5xl sm:text-6xl text-[var(--dojo-text-bright)] px-1'
                          : isDone
                          ? 'text-3xl sm:text-4xl text-[var(--dojo-pine-text)] opacity-65'
                          : 'text-3xl sm:text-4xl text-[var(--dojo-text-sub)] opacity-55'
                      }`}
                    >
                      {chObj.char}
                    </span>
                  );
                })}
              </div>
            ) : null}

            {/* Live Beat Progress Dots (synchronized to either 3-pass demo OR user strike) */}
            {activeBeat && (
              <div className="mt-3 flex items-center gap-2" aria-label={t('本字拍數')}>
                {Array.from({ length: activeBeat.charBeatCount }).map((_, idx) => {
                  const activeInChar =
                    isPlayingThreePassDemo && demoBeatIndex !== null
                      ? currentUnit?.beats[demoBeatIndex]?.beatInChar ?? 0
                      : activeBeat.beatInChar;
                  const isDone = !isPlayingThreePassDemo && idx < activeInChar;
                  const isCurrent = idx === activeInChar;
                  return (
                    <span
                      key={`char-beat-${idx}`}
                      className={`transition-all duration-100 rounded-full ${
                        isCurrent
                          ? 'w-7 h-2 bg-[var(--dojo-ochre)]'
                          : isDone
                          ? 'w-2 h-2 bg-[var(--dojo-pine)]'
                          : 'w-2 h-2 bg-[var(--dojo-border-strong)]'
                      }`}
                    />
                  );
                })}
              </div>
            )}

            {/* Quiet Adaptive Tempo & Phase Note */}
            <div className="mt-2 min-h-[20px] flex items-center gap-2 text-xs text-[var(--dojo-text-muted)]">
              {effectiveScaffold === 'demo' &&
                activeCharObj &&
                activeCharObj.roots.length > 1 && (
                  <>
                    <span className="font-display text-sm text-[var(--dojo-text-sub)] tracking-widest">
                      {activeCharObj.roots.join(' · ')}
                    </span>
                    <span aria-hidden="true">·</span>
                  </>
                )}
              <span>{phaseHintLabel}</span>
            </div>
          </div>

          {/* Seamless Layer Completion Escalation Bar */}
          {layerCompletedBanner && nextCurriculumStep && (
            <div className="absolute inset-x-0 bottom-16 z-30 flex justify-center px-4">
              <div className="flex items-center gap-4 px-5 py-2.5 rounded-xl border border-[var(--dojo-ochre)]/60 bg-[var(--dojo-surface)]/95 backdrop-blur-md shadow-lg">
                <span className="text-xs text-[var(--dojo-text)]">
                  {t('本層全數完成 · 肌肉序列已銜接就緒')}
                </span>
                <button
                  type="button"
                  onClick={handleEscalateNextLayer}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[var(--dojo-ochre)] text-[#0b1017] hover:brightness-110 transition-all whitespace-nowrap cursor-pointer"
                >
                  <span>{t(nextCurriculumStep.label)}</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                </button>
              </div>
            </div>
          )}

          {/* Bottom Floating Quiet Control Bar (Auto-hides in Distraction-Free Mode) */}
          <footer
            onPointerEnter={handleChromeEnter}
            onPointerLeave={handleChromeLeave}
            className={`absolute inset-x-0 bottom-0 z-20 px-4 sm:px-6 py-2.5 bg-gradient-to-t from-[var(--dojo-canvas)] via-[var(--dojo-canvas)]/88 to-transparent flex flex-wrap items-center justify-between gap-2.5 transition-[transform,opacity] duration-200 ease-out ${
              menusShown
                ? 'opacity-100 translate-y-0 pointer-events-auto'
                : 'opacity-0 translate-y-full pointer-events-none'
            }`}
          >
            <div className="flex items-center gap-2 flex-wrap">
              {/* Surface Mode: No-Keyboard Pure Motion (primary) vs Blank Matte Keys */}
              <div className="inline-flex items-center p-0.5 rounded-lg bg-[var(--dojo-surface)]/85 border border-[var(--dojo-border)] backdrop-blur-xs">
                <button
                  type="button"
                  onClick={() => {
                    synth.playClick();
                    setDeskMode('air');
                  }}
                  className={`px-2.5 py-1 text-xs rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    deskMode === 'air'
                      ? 'bg-[var(--dojo-surface-2)] text-[var(--dojo-text-bright)] font-semibold'
                      : 'text-[var(--dojo-text-sub)] hover:text-[var(--dojo-text)]'
                  }`}
                >
                  {t('無鍵純掌')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    synth.playClick();
                    setDeskMode('kinetic_keys');
                  }}
                  className={`px-2.5 py-1 text-xs rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    deskMode === 'kinetic_keys'
                      ? 'bg-[var(--dojo-surface-2)] text-[var(--dojo-text-bright)] font-semibold'
                      : 'text-[var(--dojo-text-sub)] hover:text-[var(--dojo-text)]'
                  }`}
                >
                  {t('無字啞光鍵')}
                </button>
              </div>

              {/* 3D Sculpted Hand Style */}
              <div className="hidden lg:inline-flex items-center p-0.5 rounded-lg bg-[var(--dojo-surface)]/85 border border-[var(--dojo-border)] backdrop-blur-xs">
                {HAND_STYLE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      synth.playClick();
                      setHandStyle(opt.id);
                    }}
                    className={`px-2 py-1 text-xs rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      handStyle === opt.id
                        ? 'bg-[var(--dojo-surface-2)] text-[var(--dojo-text-bright)] font-semibold'
                        : 'text-[var(--dojo-text-sub)] hover:text-[var(--dojo-text)]'
                    }`}
                  >
                    {t(opt.label)}
                  </button>
                ))}
              </div>

              {/* Camera Angle */}
              <div className="hidden xl:inline-flex items-center p-0.5 rounded-lg bg-[var(--dojo-surface)]/85 border border-[var(--dojo-border)] backdrop-blur-xs">
                {CAMERA_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleSelectCamera(opt.id)}
                    className={`px-2 py-1 text-xs rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      cameraPreset === opt.id
                        ? 'bg-[var(--dojo-surface-2)] text-[var(--dojo-text-bright)] font-semibold'
                        : 'text-[var(--dojo-text-sub)] hover:text-[var(--dojo-text)]'
                    }`}
                  >
                    {t(opt.label)}
                  </button>
                ))}
              </div>

              {/* Rep Lock */}
              <div className="inline-flex items-center p-0.5 rounded-lg bg-[var(--dojo-surface)]/85 border border-[var(--dojo-border)] backdrop-blur-xs">
                {([1, 3, 5] as RepLockCount[]).map((cnt) => (
                  <button
                    key={cnt}
                    type="button"
                    onClick={() => {
                      synth.playClick();
                      setRepTarget(cnt);
                      setRepIndex(0);
                    }}
                    className={`px-2 py-1 text-xs rounded-md transition-colors whitespace-nowrap cursor-pointer font-mono-tabular ${
                      repTarget === cnt
                        ? 'bg-[var(--dojo-surface-2)] text-[var(--dojo-text-bright)] font-semibold'
                        : 'text-[var(--dojo-text-sub)] hover:text-[var(--dojo-text)]'
                    }`}
                  >
                    {cnt}×
                  </button>
                ))}
              </div>

              {/* Adaptive / Explicit Scaffold Policy */}
              <div className="inline-flex items-center p-0.5 rounded-lg bg-[var(--dojo-surface)]/85 border border-[var(--dojo-border)] backdrop-blur-xs">
                {(
                  [
                    { id: 'adaptive', label: '自適應漸隱' },
                    { id: 'demo', label: '示範' },
                    { id: 'shadow', label: '餘光' },
                    { id: 'blind', label: '純盲' },
                  ] as Array<{ id: ScaffoldPolicy; label: string }>
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      synth.playClick();
                      setScaffoldPolicy(opt.id);
                      if (opt.id === 'blind') {
                        setDemoActive(false);
                      } else {
                        fireThreePassDemo();
                      }
                    }}
                    className={`px-2 py-1 text-xs rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      scaffoldPolicy === opt.id
                        ? 'bg-[var(--dojo-surface-2)] text-[var(--dojo-text-bright)] font-semibold'
                        : 'text-[var(--dojo-text-sub)] hover:text-[var(--dojo-text)]'
                    }`}
                  >
                    {t(opt.label)}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  synth.playClick();
                  setAutoMasterDemo((v) => !v);
                }}
                className={`px-2.5 py-1.5 text-xs rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                  autoMasterDemo
                    ? 'border-[var(--dojo-border-strong)] bg-[var(--dojo-surface-2)] text-[var(--dojo-text-bright)] font-medium'
                    : 'border-[var(--dojo-border)] bg-[var(--dojo-surface)]/75 text-[var(--dojo-text-sub)]'
                }`}
              >
                {autoMasterDemo ? t('自動示範：慢→快3遍') : t('自動示範：關')}
              </button>

              <button
                type="button"
                onClick={() => {
                  setInputActivityTick((tTick) => tTick + 1);
                  if (demoActive) {
                    setDemoActive(false);
                    setDemoStrikeWave(0);
                    setDemoBeatIndex(null);
                    setDemoPassIndex(0);
                  } else {
                    fireThreePassDemo();
                  }
                }}
                title={t('重看本招由慢到快三次示範 (Space)')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-lg border border-[var(--dojo-border)] bg-[var(--dojo-surface)]/85 hover:bg-[var(--dojo-surface-2)] text-[var(--dojo-text)] transition-colors whitespace-nowrap cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 shrink-0" />
                <span>{isPlayingThreePassDemo ? t('停止示範') : t('重看示範')}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  synth.playClick();
                  jumpToUnit(itemIndex);
                }}
                title={t('重練本項')}
                className="inline-flex items-center gap-1 px-2 py-1.5 text-xs rounded-lg border border-[var(--dojo-border)] bg-[var(--dojo-surface)]/85 hover:bg-[var(--dojo-surface-2)] text-[var(--dojo-text)] transition-colors whitespace-nowrap cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5 shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => {
                  synth.playClick();
                  skipUnit();
                }}
                title={t('跳至下一項 (Tab)')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-lg border border-[var(--dojo-border)] bg-[var(--dojo-surface)]/85 hover:bg-[var(--dojo-surface-2)] text-[var(--dojo-text)] transition-colors whitespace-nowrap cursor-pointer"
              >
                <SkipForward className="w-3.5 h-3.5 shrink-0" />
                <span>{t('下項')}</span>
              </button>
            </div>
          </footer>
        </main>

        {/* ==================== RIGHT OVERLAY DRAWER: 8-STAGE CURRICULUM + PATTERNS + FINGERS + DIAGNOSTICS ==================== */}
        {drawerOpen && (
          <aside
            onPointerEnter={handleChromeEnter}
            onPointerLeave={handleChromeLeave}
            className="absolute top-12 right-0 bottom-0 z-40 w-[368px] xl:w-[396px] border-l border-[var(--dojo-border)] bg-[var(--dojo-surface)]/95 backdrop-blur-md shadow-2xl flex flex-col min-h-0"
          >
            <div className="shrink-0 p-3.5 border-b border-[var(--dojo-border)]">
              <div className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-[var(--dojo-surface-inset)] border border-[var(--dojo-border)]">
                {(
                  [
                    { id: 'curriculum', label: '循序教程' },
                    { id: 'pattern', label: '力學套路' },
                    { id: 'finger', label: '八指分練' },
                    { id: 'reinforce', label: '錯慢強化' },
                  ] as Array<{ id: BrowseAxis; label: string }>
                ).map((tab) => {
                  const isReinforce = tab.id === 'reinforce';
                  const reinforceCount = diagnosticsAnalysis.reinforceItems.length;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        synth.playClick();
                        if (isReinforce) {
                          startReinforceDeck();
                        } else {
                          setBrowseAxis(tab.id);
                        }
                      }}
                      className={`inline-flex items-center justify-center gap-1 py-1.5 px-1 text-[11px] xl:text-xs rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                        browseAxis === tab.id
                          ? 'bg-[var(--dojo-surface-2)] text-[var(--dojo-text-bright)] font-semibold'
                          : 'text-[var(--dojo-text-sub)] hover:text-[var(--dojo-text)]'
                      }`}
                    >
                      <span>{t(tab.label)}</span>
                      {isReinforce && reinforceCount > 0 && (
                        <span
                          className={`px-1 rounded text-[10px] font-mono-tabular leading-tight ${
                            browseAxis === 'reinforce'
                              ? 'bg-[var(--dojo-ochre)] text-[#0b1017] font-bold'
                              : 'bg-[var(--dojo-ochre-wash)] text-[var(--dojo-ochre)]'
                          }`}
                        >
                          {reinforceCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto px-4 py-3 space-y-4">
              {browseAxis === 'curriculum' && (
                <div className="divide-y divide-[var(--dojo-border)]">
                  {MOTOR_CURRICULUM_STAGES.map((st, sIdx) => {
                    const isActive = stageId === st.id;
                    const doneLayers = getStageCompletedLayerCount(progress, st.id);
                    const cumRads = getCumulativeRadicalCount(sIdx);
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => {
                          synth.playClick();
                          handleSelectCurriculumLayer(st.id, 'radicals');
                        }}
                        className={`w-full text-left py-2.5 px-2.5 -mx-2.5 rounded-lg transition-colors cursor-pointer ${
                          isActive
                            ? 'bg-[var(--dojo-surface-2)]'
                            : 'hover:bg-[var(--dojo-surface-2)]/50'
                        }`}
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <span
                            className={`text-sm font-semibold ${
                              isActive
                                ? 'text-[var(--dojo-ochre)]'
                                : 'text-[var(--dojo-text-bright)]'
                            }`}
                          >
                            {t(st.title)}
                          </span>
                          <span className="text-xs text-[var(--dojo-text-muted)] font-mono-tabular shrink-0">
                            {cumRads} {t('根')} · {doneLayers}/4
                          </span>
                        </div>
                        <div className="mt-0.5 text-xs text-[var(--dojo-text-sub)]">
                          {t(st.subtitle)}
                        </div>
                        {isActive && (
                          <p className="mt-1.5 text-xs leading-relaxed text-[var(--dojo-text-muted)]">
                            {t(st.focusBiomechanics)}
                          </p>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              {browseAxis === 'pattern' && (
                <div className="divide-y divide-[var(--dojo-border)]">
                  {MOTOR_PATTERN_CATALOG.map((pat) => {
                    const isActive = selectedPattern === pat.id;
                    return (
                      <button
                        key={pat.id}
                        type="button"
                        onClick={() => {
                          synth.playClick();
                          setSelectedPattern(pat.id);
                        }}
                        className={`w-full text-left py-3 px-2.5 -mx-2.5 rounded-lg transition-colors cursor-pointer ${
                          isActive
                            ? 'bg-[var(--dojo-surface-2)]'
                            : 'hover:bg-[var(--dojo-surface-2)]/50'
                        }`}
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <span
                            className={`text-sm font-semibold ${
                              isActive
                                ? 'text-[var(--dojo-ochre)]'
                                : 'text-[var(--dojo-text-bright)]'
                            }`}
                          >
                            {t(pat.title)}
                          </span>
                          <span className="text-xs text-[var(--dojo-text-muted)] font-mono-tabular shrink-0">
                            {patternCounts[pat.id]} {t('招')}
                          </span>
                        </div>
                        <div className="mt-0.5 text-xs text-[var(--dojo-text-sub)]">
                          {t(pat.subtitle)}
                        </div>
                        {isActive && (
                          <p className="mt-1.5 text-xs leading-relaxed text-[var(--dojo-text-muted)]">
                            {t(pat.trainingInsight)}
                          </p>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              {browseAxis === 'finger' && (
                <div className="space-y-3">
                  <div className="text-xs text-[var(--dojo-text-sub)]">
                    {t('選定任一手指起手，透過 3D 掌影直接模仿後續連招')}
                  </div>

                  <div className="space-y-1.5">
                    <div className="text-[11px] text-[var(--dojo-text-muted)]">{t('左掌四指')}</div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {EIGHT_FINGERS.slice(0, 4).map((f) => {
                        const active = selectedFinger === f.id;
                        return (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => {
                              synth.playClick();
                              setSelectedFinger(f.id);
                            }}
                            className={`py-2 px-1 rounded-lg border text-center transition-colors cursor-pointer ${
                              active
                                ? 'border-[var(--dojo-ochre)] bg-[var(--dojo-surface-2)] text-[var(--dojo-text-bright)] font-semibold'
                                : 'border-[var(--dojo-border)] bg-[var(--dojo-surface-inset)] text-[var(--dojo-text-sub)] hover:text-[var(--dojo-text)]'
                            }`}
                          >
                            <div className="text-xs">{t(f.shortLabel)}</div>
                            <div className="text-[11px] text-[var(--dojo-text-muted)] font-mono-tabular mt-0.5">
                              {fingerCounts[f.id]}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="text-[11px] text-[var(--dojo-text-muted)]">{t('右掌四指')}</div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {EIGHT_FINGERS.slice(4, 8).map((f) => {
                        const active = selectedFinger === f.id;
                        return (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => {
                              synth.playClick();
                              setSelectedFinger(f.id);
                            }}
                            className={`py-2 px-1 rounded-lg border text-center transition-colors cursor-pointer ${
                              active
                                ? 'border-[var(--dojo-ochre)] bg-[var(--dojo-surface-2)] text-[var(--dojo-text-bright)] font-semibold'
                                : 'border-[var(--dojo-border)] bg-[var(--dojo-surface-inset)] text-[var(--dojo-text-sub)] hover:text-[var(--dojo-text)]'
                            }`}
                          >
                            <div className="text-xs">{t(f.shortLabel)}</div>
                            <div className="text-[11px] text-[var(--dojo-text-muted)] font-mono-tabular mt-0.5">
                              {fingerCounts[f.id]}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        synth.playClick();
                        setSelectedReach('all');
                      }}
                      className={`px-2.5 py-1 text-xs rounded-md border transition-colors cursor-pointer ${
                        selectedReach === 'all'
                          ? 'border-[var(--dojo-ochre)] bg-[var(--dojo-surface-2)] text-[var(--dojo-text-bright)] font-medium'
                          : 'border-[var(--dojo-border)] text-[var(--dojo-text-sub)] hover:text-[var(--dojo-text)]'
                      }`}
                    >
                      {t('全部起勢')}
                    </button>
                    {availableReaches.map((reach) => {
                      const info = REACH_LABELS[reach];
                      const active = selectedReach === reach;
                      return (
                        <button
                          key={reach}
                          type="button"
                          onClick={() => {
                            synth.playClick();
                            setSelectedReach(reach);
                          }}
                          className={`px-2.5 py-1 text-xs rounded-md border transition-colors cursor-pointer ${
                            active
                              ? 'border-[var(--dojo-ochre)] bg-[var(--dojo-surface-2)] text-[var(--dojo-text-bright)] font-medium'
                              : 'border-[var(--dojo-border)] text-[var(--dojo-text-sub)] hover:text-[var(--dojo-text)]'
                          }`}
                        >
                          {t(info.label)}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {browseAxis === 'reinforce' && (
                <div className="space-y-3.5">
                  {/* 1. Distance to Muscle Memory Overview Card */}
                  <div className="p-3 rounded-xl border border-[var(--dojo-border)] bg-[var(--dojo-surface-inset)]/70 space-y-2.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-xs font-semibold text-[var(--dojo-text-bright)]">
                        {t('肌肉記憶達成度')}
                      </span>
                      {diagnosticsAnalysis.hasData ? (
                        <div className="flex items-baseline gap-1.5 font-mono-tabular">
                          <span className="text-base font-bold text-[var(--dojo-text-bright)]">
                            {diagnosticsAnalysis.overallReadinessPct}%
                          </span>
                          <span
                            className={`text-[11px] ${
                              diagnosticsAnalysis.overallReadinessPct >= 82
                                ? 'text-[var(--dojo-pine-text)]'
                                : 'text-[var(--dojo-ochre)]'
                            }`}
                          >
                            {diagnosticsAnalysis.gapToMuscleMemoryPct === 0
                              ? t('已達反射閾值')
                              : `${t('距滿分差')} ${diagnosticsAnalysis.gapToMuscleMemoryPct}%`}
                          </span>
                        </div>
                      ) : (
                        <span className="text-[11px] text-[var(--dojo-text-muted)]">
                          {t('待累積擊鍵')}
                        </span>
                      )}
                    </div>

                    {/* Progress bar with 80% conditioned reflex reference marker */}
                    <div className="relative h-2 rounded-full bg-[var(--dojo-surface-2)] overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          diagnosticsAnalysis.overallReadinessPct >= 82
                            ? 'bg-[var(--dojo-pine)]'
                            : 'bg-[var(--dojo-ochre)]'
                        }`}
                        style={{ width: `${diagnosticsAnalysis.overallReadinessPct}%` }}
                      />
                      <div
                        title={t('80% 條件反射門檻')}
                        className="absolute inset-y-0 left-[80%] w-px bg-[var(--dojo-text-bright)]/45"
                      />
                    </div>

                    <div className="space-y-0.5">
                      <div className="text-xs font-medium text-[var(--dojo-text)]">
                        {t(diagnosticsAnalysis.verdictTitle)}
                      </div>
                      <p className="text-[11px] leading-relaxed text-[var(--dojo-text-muted)]">
                        {t(diagnosticsAnalysis.verdictDetail)}
                      </p>
                    </div>

                    {/* 4 Pillars vs Conditioned Targets */}
                    <div className="grid grid-cols-2 gap-1.5 pt-1">
                      <div className="px-2.5 py-1.5 rounded-lg bg-[var(--dojo-surface)]/80 border border-[var(--dojo-border)]">
                        <div className="text-[10px] text-[var(--dojo-text-muted)]">
                          {t('起手反射')}
                        </div>
                        <div className="flex items-baseline justify-between gap-1 mt-0.5 font-mono-tabular">
                          <span className="text-xs font-semibold text-[var(--dojo-text-bright)]">
                            {diagnosticsAnalysis.avgStartRtMs !== null
                              ? `${diagnosticsAnalysis.avgStartRtMs}ms`
                              : '—'}
                          </span>
                          <span
                            className={`text-[10px] ${
                              diagnosticsAnalysis.rtGapMs === 0 &&
                              diagnosticsAnalysis.avgStartRtMs !== null
                                ? 'text-[var(--dojo-pine-text)]'
                                : 'text-[var(--dojo-text-muted)]'
                            }`}
                          >
                            {diagnosticsAnalysis.avgStartRtMs === null
                              ? `≤${REFLEX_START_RT_TARGET_MS}ms`
                              : diagnosticsAnalysis.rtGapMs === 0
                              ? t('達標')
                              : `+${diagnosticsAnalysis.rtGapMs}ms`}
                          </span>
                        </div>
                      </div>

                      <div className="px-2.5 py-1.5 rounded-lg bg-[var(--dojo-surface)]/80 border border-[var(--dojo-border)]">
                        <div className="text-[10px] text-[var(--dojo-text-muted)]">
                          {t('連招銜接')}
                        </div>
                        <div className="flex items-baseline justify-between gap-1 mt-0.5 font-mono-tabular">
                          <span className="text-xs font-semibold text-[var(--dojo-text-bright)]">
                            {diagnosticsAnalysis.avgIkiMs !== null
                              ? `${diagnosticsAnalysis.avgIkiMs}ms`
                              : '—'}
                          </span>
                          <span
                            className={`text-[10px] ${
                              diagnosticsAnalysis.ikiGapMs === 0 &&
                              diagnosticsAnalysis.avgIkiMs !== null
                                ? 'text-[var(--dojo-pine-text)]'
                                : 'text-[var(--dojo-text-muted)]'
                            }`}
                          >
                            {diagnosticsAnalysis.avgIkiMs === null
                              ? `≤${REFLEX_IKI_TARGET_MS}ms`
                              : diagnosticsAnalysis.ikiGapMs === 0
                              ? t('達標')
                              : `+${diagnosticsAnalysis.ikiGapMs}ms`}
                          </span>
                        </div>
                      </div>

                      <div className="px-2.5 py-1.5 rounded-lg bg-[var(--dojo-surface)]/80 border border-[var(--dojo-border)]">
                        <div className="text-[10px] text-[var(--dojo-text-muted)]">
                          {t('零錯純度')}
                        </div>
                        <div className="flex items-baseline justify-between gap-1 mt-0.5 font-mono-tabular">
                          <span className="text-xs font-semibold text-[var(--dojo-text-bright)]">
                            {diagnosticsAnalysis.accuracyPct !== null
                              ? `${diagnosticsAnalysis.accuracyPct}%`
                              : '—'}
                          </span>
                          <span
                            className={`text-[10px] ${
                              diagnosticsAnalysis.accGapPct === 0 &&
                              diagnosticsAnalysis.accuracyPct !== null
                                ? 'text-[var(--dojo-pine-text)]'
                                : 'text-[var(--dojo-crimson-text)]'
                            }`}
                          >
                            {diagnosticsAnalysis.accuracyPct === null
                              ? `≥${REFLEX_ACCURACY_TARGET_PCT}%`
                              : diagnosticsAnalysis.accGapPct === 0
                              ? t('達標')
                              : `${t('差')} ${diagnosticsAnalysis.accGapPct}%`}
                          </span>
                        </div>
                      </div>

                      <div className="px-2.5 py-1.5 rounded-lg bg-[var(--dojo-surface)]/80 border border-[var(--dojo-border)]">
                        <div className="text-[10px] text-[var(--dojo-text-muted)]">
                          {t('自動化字根')}
                        </div>
                        <div className="flex items-baseline justify-between gap-1 mt-0.5 font-mono-tabular">
                          <span className="text-xs font-semibold text-[var(--dojo-text-bright)]">
                            {diagnosticsAnalysis.conditionedCount}/{diagnosticsAnalysis.practicedCharCount}
                          </span>
                          <span className="text-[10px] text-[var(--dojo-text-muted)]">
                            {diagnosticsAnalysis.todayCpm !== null
                              ? `${diagnosticsAnalysis.todayCpm} 字/分`
                              : `${t('今日')} ${diagnosticsAnalysis.todayChars}${t('字')}`}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* 2. Dominant Biomechanical Error Pattern */}
                  {diagnosticsAnalysis.dominantError && (
                    <div className="p-2.5 rounded-xl border border-[var(--dojo-crimson-text)]/30 bg-[var(--dojo-crimson-wash)]/25 space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-[var(--dojo-crimson-text)]">
                          {t('主要失誤')}：{t(diagnosticsAnalysis.dominantError.label)}
                        </span>
                        <span className="font-mono-tabular text-[11px] text-[var(--dojo-text-sub)]">
                          {diagnosticsAnalysis.dominantError.sharePct}%（
                          {diagnosticsAnalysis.dominantError.count}
                          {t('次')}）
                        </span>
                      </div>
                      <p className="text-[11px] leading-relaxed text-[var(--dojo-text-sub)]">
                        {t(diagnosticsAnalysis.dominantError.tip)}
                      </p>
                    </div>
                  )}

                  {/* 3. Eight-Finger Readiness Bar */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] text-[var(--dojo-text-muted)]">
                      <span>{t('八指節律就緒度')}</span>
                      <span>{t('標黃為待強化手指')}</span>
                    </div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {diagnosticsAnalysis.fingerSummaries.map((f) => (
                        <button
                          key={f.fingerId}
                          type="button"
                          onClick={() => {
                            synth.playClick();
                            setSelectedFinger(f.fingerId);
                            setSelectedReach('all');
                            setBrowseAxis('finger');
                          }}
                          className={`px-1.5 py-1.5 rounded-lg border text-center transition-colors cursor-pointer ${
                            f.needsFocus
                              ? 'border-[var(--dojo-ochre)] bg-[var(--dojo-ochre-wash)]/40 text-[var(--dojo-text-bright)]'
                              : f.attempts > 0
                              ? 'border-[var(--dojo-border)] bg-[var(--dojo-surface-inset)]/70 text-[var(--dojo-text)] hover:bg-[var(--dojo-surface-2)]'
                              : 'border-[var(--dojo-border)] bg-[var(--dojo-surface-inset)]/30 text-[var(--dojo-text-muted)]'
                          }`}
                        >
                          <div className="text-[11px] font-medium">{t(f.shortLabel)}</div>
                          <div className="text-[10px] font-mono-tabular text-[var(--dojo-text-sub)]">
                            {f.attempts > 0 ? `${f.readinessPct}%` : '—'}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* 4. Weakest Somatic Movements (Zero QWERTY letters) */}
                  {diagnosticsAnalysis.weakVectors.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="text-xs font-medium text-[var(--dojo-text-sub)]">
                        {t('最需強化的手指動作')}
                      </div>
                      <div className="space-y-1.5">
                        {diagnosticsAnalysis.weakVectors.slice(0, 5).map((vec) => (
                          <div
                            key={vec.key}
                            className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border border-[var(--dojo-border)] bg-[var(--dojo-surface-inset)]/60"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--dojo-text-bright)]">
                                <span>{t(vec.somaticLabel)}</span>
                                <span className="font-mono-tabular text-[11px] text-[var(--dojo-text-muted)]">
                                  {Math.round(vec.errorRate * 100)}%{t('錯')} · {vec.emaLatencyMs}ms
                                </span>
                              </div>
                              {vec.topConfusionLabel && (
                                <div className="text-[11px] text-[var(--dojo-ochre)] truncate">
                                  {t(vec.topConfusionLabel)}
                                </div>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                synth.playClick();
                                startReinforceDeck({
                                  focusKey: vec.key,
                                  focusLabel: vec.somaticLabel,
                                });
                              }}
                              className="shrink-0 inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-md border border-[var(--dojo-ochre)]/60 text-[var(--dojo-ochre)] hover:bg-[var(--dojo-ochre-wash)] transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <Target className="w-3 h-3 shrink-0" />
                              <span>{t('特訓')}</span>
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* 5. Auto-Collected Slow / Error Reinforcement Pool */}
                  <div className="space-y-2 pt-1 border-t border-[var(--dojo-border)]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-[var(--dojo-text-sub)]">
                        {t('錯慢強化池')}（{diagnosticsAnalysis.reinforceItems.length}）
                      </span>
                      <div className="flex items-center gap-1.5">
                        {diagnosticsAnalysis.reinforceItems.length > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              synth.playClick();
                              startReinforceDeck();
                            }}
                            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded-md bg-[var(--dojo-ochre)] text-[#0b1017] hover:brightness-110 transition-all cursor-pointer whitespace-nowrap"
                          >
                            <span>
                              {reinforceFocusLabel
                                ? t('切回全部強化')
                                : `${t('刷新特訓')} (${diagnosticsAnalysis.reinforceItems.length})`}
                            </span>
                          </button>
                        )}
                        {diagnosticsAnalysis.hasData && (
                          <button
                            type="button"
                            onClick={() => {
                              synth.playClick();
                              const empty = createEmptyMotorDiagnostics();
                              saveMotorDiagnosticsStore(empty);
                              setDiagnosticsStore(empty);
                              setReinforceDeckUnits([]);
                              setReinforceFocusLabel(null);
                            }}
                            className="px-1.5 py-1 text-[11px] text-[var(--dojo-text-muted)] hover:text-[var(--dojo-text)] transition-colors cursor-pointer"
                          >
                            {t('歸零')}
                          </button>
                        )}
                      </div>
                    </div>

                    {diagnosticsAnalysis.reinforceItems.length === 0 ? (
                      <div className="px-3 py-3 rounded-lg border border-dashed border-[var(--dojo-border)] text-[11px] leading-relaxed text-[var(--dojo-text-muted)] text-center">
                        {diagnosticsAnalysis.hasData
                          ? t('目前無待強化錯慢項，節奏乾淨！繼續練習若有誤觸或起手超過 780ms 將自動收入此處。')
                          : t('練習過程中凡發生誤觸、或起手猶豫超過 780ms 的字根與漢字，會自動進入此處；無錯快打 3 次後自動畢業移出。')}
                      </div>
                    ) : (
                      <div className="space-y-1.5 max-h-[200px] overflow-y-auto pr-0.5">
                        {diagnosticsAnalysis.reinforceItems.map((item) => {
                          const deckIdx = deck.findIndex((u) => u.displayText === item.char);
                          return (
                            <button
                              key={item.char}
                              type="button"
                              onClick={() => {
                                synth.playClick();
                                if (deckIdx >= 0) {
                                  jumpToUnit(deckIdx);
                                } else {
                                  startReinforceDeck();
                                }
                              }}
                              className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border border-[var(--dojo-border)] bg-[var(--dojo-surface-inset)]/60 hover:bg-[var(--dojo-surface-2)] transition-colors text-left cursor-pointer"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="font-display text-lg leading-none text-[var(--dojo-text-bright)] shrink-0">
                                  {item.char}
                                </span>
                                <div className="min-w-0">
                                  <div className="text-[11px] text-[var(--dojo-text-sub)] truncate">
                                    {t(item.lastConfusionLabel)}
                                  </div>
                                  <div className="text-[10px] font-mono-tabular text-[var(--dojo-text-muted)]">
                                    {item.errorCount > 0 ? `${item.errorCount}${t('錯')} ` : ''}
                                    {item.hesitationCount > 0 ? `${item.hesitationCount}${t('慢')} ` : ''}
                                    · {item.lastLatencyMs}ms
                                  </div>
                                </div>
                              </div>
                              <div
                                className="shrink-0 flex items-center gap-1"
                                title={t(`連對 ${MOTOR_REINFORCE_GRADUATE_STREAK} 次達標移出`)}
                              >
                                {Array.from({ length: MOTOR_REINFORCE_GRADUATE_STREAK }).map((_, i) => (
                                  <span
                                    key={i}
                                    className={`w-2 h-2 rounded-full ${
                                      i < item.fastCleanStreak
                                        ? 'bg-[var(--dojo-pine)]'
                                        : 'bg-[var(--dojo-border-strong)]'
                                    }`}
                                  />
                                ))}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Active Deck Clean Roster (with subtle per-item familiarity dot) */}
              <div className="pt-3 border-t border-[var(--dojo-border)]">
                <div className="flex items-center justify-between text-xs text-[var(--dojo-text-sub)] mb-2">
                  <span>
                    {browseAxis === 'reinforce'
                      ? reinforceFocusLabel
                        ? `${t('當前靶向隊列')} · ${t(reinforceFocusLabel)}`
                        : t('當前強化隊列')
                      : t('本層內容速覽')}
                  </span>
                  <span className="font-mono-tabular text-[var(--dojo-text-muted)]">
                    {deck.length} {t('項')}
                  </span>
                </div>

                {browseAxis === 'curriculum' && layerId === 'sentences' ? (
                  <div className="space-y-1.5">
                    {deck.map((item, idx) => {
                      const isCurrent = idx === itemIndex % Math.max(1, deck.length);
                      return (
                        <button
                          key={item.uid}
                          type="button"
                          onClick={() => {
                            synth.playClick();
                            jumpToUnit(idx);
                          }}
                          className={`w-full text-left px-3 py-2 rounded-lg border font-display text-sm transition-colors cursor-pointer ${
                            isCurrent
                              ? 'border-[var(--dojo-ochre)] bg-[var(--dojo-surface-2)] text-[var(--dojo-text-bright)]'
                              : 'border-[var(--dojo-border)] bg-[var(--dojo-surface-inset)]/60 text-[var(--dojo-text)] hover:bg-[var(--dojo-surface-2)]'
                          }`}
                        >
                          {item.displayText}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div
                    className={`grid gap-1.5 max-h-[220px] overflow-y-auto pr-0.5 ${
                      browseAxis === 'curriculum' && layerId === 'words'
                        ? 'grid-cols-3'
                        : 'grid-cols-5'
                    }`}
                  >
                    {deck.map((item, idx) => {
                      const isCurrent = idx === itemIndex % Math.max(1, deck.length);
                      const firstCh = item.chars.find((c) => !c.isPunctuation)?.char;
                      const score = firstCh ? familiarityStore[firstCh]?.score ?? 0.08 : 0.08;
                      const tier = getFamiliarityTier(score);
                      return (
                        <button
                          key={item.uid}
                          type="button"
                          onClick={() => {
                            synth.playClick();
                            jumpToUnit(idx);
                          }}
                          className={`relative flex items-center justify-center py-2 px-1 rounded-lg border font-display transition-colors cursor-pointer ${
                            browseAxis === 'curriculum' && layerId === 'words'
                              ? 'text-sm'
                              : 'text-lg leading-none'
                          } ${
                            isCurrent
                              ? 'border-[var(--dojo-ochre)] bg-[var(--dojo-surface-2)] text-[var(--dojo-text-bright)]'
                              : tier.id === 'conditioned'
                              ? 'border-[var(--dojo-pine)]/35 bg-[var(--dojo-pine-wash)]/40 text-[var(--dojo-text)]'
                              : 'border-[var(--dojo-border)] bg-[var(--dojo-surface-inset)]/60 text-[var(--dojo-text)] hover:bg-[var(--dojo-surface-2)]'
                          }`}
                        >
                          {item.displayText}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Footer Reflex Telemetry & Distance-to-Muscle-Memory Status */}
            <div className="shrink-0 px-4 py-3 border-t border-[var(--dojo-border)] bg-[var(--dojo-surface-inset)]/50 space-y-1.5">
              <div className="flex items-center justify-between text-xs gap-2">
                <span className="inline-flex items-center gap-1.5 text-[var(--dojo-text-sub)] font-medium">
                  <Activity className="w-3.5 h-3.5 text-[var(--dojo-pine-text)] shrink-0" />
                  {diagnosticsAnalysis.hasData ? (
                    <span className="font-mono-tabular">
                      {t('肌肉記憶')} {diagnosticsAnalysis.overallReadinessPct}% ·{' '}
                      <span
                        className={
                          diagnosticsAnalysis.overallReadinessPct >= 82
                            ? 'text-[var(--dojo-pine-text)]'
                            : 'text-[var(--dojo-ochre)]'
                        }
                      >
                        {t('差')} {diagnosticsAnalysis.gapToMuscleMemoryPct}%
                      </span>
                    </span>
                  ) : (
                    <span>{t('肌肉反射實測')}</span>
                  )}
                </span>
                {diagnosticsAnalysis.reinforceItems.length > 0 && browseAxis !== 'reinforce' ? (
                  <button
                    type="button"
                    onClick={() => {
                      synth.playClick();
                      startReinforceDeck();
                    }}
                    className="px-2 py-0.5 text-[11px] font-medium rounded-md bg-[var(--dojo-ochre-wash)] text-[var(--dojo-ochre)] hover:brightness-110 transition-all cursor-pointer whitespace-nowrap"
                  >
                    {t('強化')} {diagnosticsAnalysis.reinforceItems.length} {t('項')}
                  </button>
                ) : (
                  <span className="font-mono-tabular text-[var(--dojo-text-muted)]">
                    {t('完成')} {completedUnits} · {accuracyPct !== null ? `${accuracyPct}%` : '—'}
                  </span>
                )}
              </div>
              <div className="flex items-center justify-between text-[11px] text-[var(--dojo-text-muted)] font-mono-tabular">
                <span>
                  {t('純空間靜音')}：{silentAvgRt !== null ? `${silentAvgRt}ms` : '—'}
                </span>
                <span>
                  {t('力學聲紋')}：{audioAvgRt !== null ? `${audioAvgRt}ms` : '—'}
                </span>
              </div>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
};
