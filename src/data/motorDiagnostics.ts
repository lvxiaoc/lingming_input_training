import { CurriculumDrillUnit, CurriculumLayerId, getFamiliarityTier, MotorFamiliarityStore } from './motorCurriculum';
import { EIGHT_FINGERS, FINGER_BY_ID, FingerId, KEY_MOTOR_VECTORS, REACH_LABELS, ReachVector } from './motorMotifTaxonomy';
import { getLocalDateKey } from '../engine/mastery';

export type MotorErrorKind =
  | 'same_finger_row'
  | 'adjacent_finger'
  | 'mirror_hand'
  | 'cross_hand'
  | 'inner_bridge';

export const MOTOR_ERROR_KIND_META: Record<
  MotorErrorKind,
  { label: string; tip: string }
> = {
  same_finger_row: {
    label: '同指上下行偏',
    tip: '該指伸展或回縮幅度不足／過度，建議感受手掌前後平推帶動指尖落點。',
  },
  adjacent_finger: {
    label: '鄰指串位誤觸',
    tip: '相鄰手指肌腱連動牽扯，放慢起拍並微抬相鄰手指即可切斷串位。',
  },
  mirror_hand: {
    label: '左右鏡像錯手',
    tip: '雙掌對稱手指神經訊號同時激活，先定住左／右掌起勢重心再下鍵。',
  },
  cross_hand: {
    label: '跨掌手別混淆',
    tip: '先看 3D 雙掌起勢方向（左掌／右掌）再跟隨落指，勿急於搶拍。',
  },
  inner_bridge: {
    label: '食指內展偏移',
    tip: '食指內側橋接需配合微幅內旋伸展，留意掌心向中線輕轉的手型。',
  },
};

export interface SomaticKeyDiagnostic {
  key: string;
  attempts: number;
  errors: number;
  emaLatencyMs: number;
  lastErrorAt: number;
  mistypedAs: Record<string, number>;
}

export interface ReinforceItemRecord {
  char: string;
  code: string;
  roots: string[];
  layer: CurriculumLayerId;
  errorCount: number;
  hesitationCount: number;
  lastLatencyMs: number;
  fastCleanStreak: number;
  reason: 'error' | 'slow';
  lastConfusionLabel: string;
  updatedAt: number;
}

export interface DailyMotorStat {
  date: string;
  hits: number;
  misses: number;
  charsCleared: number;
  totalCharMs: number;
  rtSamples: number;
  totalRtMs: number;
  ikiSamples: number;
  totalIkiMs: number;
}

export interface MotorDiagnosticsStore {
  keyStats: Record<string, SomaticKeyDiagnostic>;
  errorKinds: Record<MotorErrorKind, number>;
  reinforcePool: Record<string, ReinforceItemRecord>;
  daily: Record<string, DailyMotorStat>;
  totalHits: number;
  totalMisses: number;
}

export const MOTOR_REINFORCE_GRADUATE_STREAK = 3;
export const REFLEX_START_RT_TARGET_MS = 350;
export const REFLEX_IKI_TARGET_MS = 220;
export const REFLEX_ACCURACY_TARGET_PCT = 95;
export const HESITATION_CHAR_RT_MS = 780;
export const HESITATION_CHAR_IKI_MS = 460;

const DIAGNOSTICS_STORAGE_KEY = 'inkkey_motor_diagnostics_v1';
const MAX_DAILY_DAYS = 30;

function createEmptyErrorKinds(): Record<MotorErrorKind, number> {
  return {
    same_finger_row: 0,
    adjacent_finger: 0,
    mirror_hand: 0,
    cross_hand: 0,
    inner_bridge: 0,
  };
}

function createEmptyDaily(date: string): DailyMotorStat {
  return {
    date,
    hits: 0,
    misses: 0,
    charsCleared: 0,
    totalCharMs: 0,
    rtSamples: 0,
    totalRtMs: 0,
    ikiSamples: 0,
    totalIkiMs: 0,
  };
}

function pruneDaily(daily: Record<string, DailyMotorStat>): Record<string, DailyMotorStat> {
  const keys = Object.keys(daily);
  if (keys.length <= MAX_DAILY_DAYS) return daily;
  const kept = keys.sort().slice(-MAX_DAILY_DAYS);
  const next: Record<string, DailyMotorStat> = {};
  for (const k of kept) next[k] = daily[k];
  return next;
}

export function createEmptyMotorDiagnostics(): MotorDiagnosticsStore {
  return {
    keyStats: {},
    errorKinds: createEmptyErrorKinds(),
    reinforcePool: {},
    daily: {},
    totalHits: 0,
    totalMisses: 0,
  };
}

export function loadMotorDiagnosticsStore(): MotorDiagnosticsStore {
  try {
    const raw = localStorage.getItem(DIAGNOSTICS_STORAGE_KEY);
    if (!raw) return createEmptyMotorDiagnostics();
    const parsed = JSON.parse(raw) as Partial<MotorDiagnosticsStore>;
    return {
      keyStats: parsed.keyStats && typeof parsed.keyStats === 'object' ? parsed.keyStats : {},
      errorKinds: {
        ...createEmptyErrorKinds(),
        ...(parsed.errorKinds && typeof parsed.errorKinds === 'object' ? parsed.errorKinds : {}),
      },
      reinforcePool:
        parsed.reinforcePool && typeof parsed.reinforcePool === 'object'
          ? parsed.reinforcePool
          : {},
      daily: parsed.daily && typeof parsed.daily === 'object' ? parsed.daily : {},
      totalHits: typeof parsed.totalHits === 'number' ? parsed.totalHits : 0,
      totalMisses: typeof parsed.totalMisses === 'number' ? parsed.totalMisses : 0,
    };
  } catch {
    return createEmptyMotorDiagnostics();
  }
}

export function saveMotorDiagnosticsStore(store: MotorDiagnosticsStore): void {
  try {
    localStorage.setItem(DIAGNOSTICS_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage quota errors
  }
}

export function classifyMotorError(
  expectedKey: string,
  actualKey: string
): { kind: MotorErrorKind; label: string; somaticActual: string } {
  const exp = KEY_MOTOR_VECTORS[expectedKey.toLowerCase()];
  const act = KEY_MOTOR_VECTORS[actualKey.toLowerCase()];

  const somaticActual = act
    ? `${FINGER_BY_ID[act.fingerId].shortLabel}${act.moveLabel}`
    : '非指位鍵';

  if (!exp || !act) {
    return { kind: 'cross_hand', label: '手位偏離', somaticActual };
  }

  if (exp.hand !== act.hand) {
    if (exp.rank === act.rank && exp.reach === act.reach) {
      return { kind: 'mirror_hand', label: '左右鏡像錯手', somaticActual };
    }
    return { kind: 'cross_hand', label: '跨掌手別混淆', somaticActual };
  }

  if (exp.fingerId === act.fingerId) {
    if ((exp.isInnerBridge || act.isInnerBridge) && exp.isInnerBridge !== act.isInnerBridge) {
      return { kind: 'inner_bridge', label: '食指內展偏移', somaticActual };
    }
    return { kind: 'same_finger_row', label: '同指上下行偏', somaticActual };
  }

  return { kind: 'adjacent_finger', label: '鄰指串位誤觸', somaticActual };
}

export function recordMotorKeyOutcome(
  store: MotorDiagnosticsStore,
  params: {
    expectedKey: string;
    actualKey: string;
    correct: boolean;
    latencyMs: number;
    isStartBeat: boolean;
  }
): {
  nextStore: MotorDiagnosticsStore;
  classification?: { kind: MotorErrorKind; label: string; somaticActual: string };
} {
  const expKey = params.expectedKey.toLowerCase();
  const actKey = params.actualKey.toLowerCase();
  const prev = store.keyStats[expKey] ?? {
    key: expKey,
    attempts: 0,
    errors: 0,
    emaLatencyMs: 560,
    lastErrorAt: 0,
    mistypedAs: {},
  };

  const clampedMs = Math.min(2500, Math.max(70, Math.round(params.latencyMs)));
  const nextEma = params.correct
    ? prev.attempts === 0
      ? clampedMs
      : Math.round(prev.emaLatencyMs * 0.72 + clampedMs * 0.28)
    : Math.min(2500, Math.round(prev.emaLatencyMs * 1.12));

  const todayKey = getLocalDateKey();
  const prevToday = store.daily[todayKey] ?? createEmptyDaily(todayKey);

  let nextDailyToday: DailyMotorStat = {
    ...prevToday,
    hits: prevToday.hits + (params.correct ? 1 : 0),
    misses: prevToday.misses + (params.correct ? 0 : 1),
  };

  if (params.correct) {
    if (params.isStartBeat && params.latencyMs >= 45 && params.latencyMs <= 4500) {
      nextDailyToday = {
        ...nextDailyToday,
        rtSamples: nextDailyToday.rtSamples + 1,
        totalRtMs: nextDailyToday.totalRtMs + Math.round(params.latencyMs),
      };
    } else if (!params.isStartBeat && params.latencyMs >= 25 && params.latencyMs <= 2500) {
      nextDailyToday = {
        ...nextDailyToday,
        ikiSamples: nextDailyToday.ikiSamples + 1,
        totalIkiMs: nextDailyToday.totalIkiMs + Math.round(params.latencyMs),
      };
    }
  }

  let classification: { kind: MotorErrorKind; label: string; somaticActual: string } | undefined;
  const nextErrorKinds = { ...store.errorKinds };
  const nextMistypedAs = { ...prev.mistypedAs };

  if (!params.correct) {
    classification = classifyMotorError(expKey, actKey);
    nextErrorKinds[classification.kind] = (nextErrorKinds[classification.kind] ?? 0) + 1;
    nextMistypedAs[actKey] = (nextMistypedAs[actKey] ?? 0) + 1;
  }

  const nextStore: MotorDiagnosticsStore = {
    ...store,
    totalHits: store.totalHits + (params.correct ? 1 : 0),
    totalMisses: store.totalMisses + (params.correct ? 0 : 1),
    errorKinds: nextErrorKinds,
    daily: pruneDaily({
      ...store.daily,
      [todayKey]: nextDailyToday,
    }),
    keyStats: {
      ...store.keyStats,
      [expKey]: {
        ...prev,
        attempts: prev.attempts + 1,
        errors: prev.errors + (params.correct ? 0 : 1),
        emaLatencyMs: nextEma,
        lastErrorAt: params.correct ? prev.lastErrorAt : Date.now(),
        mistypedAs: nextMistypedAs,
      },
    },
  };

  saveMotorDiagnosticsStore(nextStore);
  return { nextStore, classification };
}

export function recordMotorCharDiagnostic(
  store: MotorDiagnosticsStore,
  params: {
    char: string;
    code: string;
    roots: string[];
    layer: CurriculumLayerId;
    hadError: boolean;
    rtMs: number | null;
    avgIkiMs: number | null;
    totalCharMs: number;
    lastConfusionLabel?: string;
  }
): { nextStore: MotorDiagnosticsStore; graduated: boolean } {
  const { char, code, roots, layer, hadError, rtMs, avgIkiMs, totalCharMs, lastConfusionLabel } =
    params;
  const todayKey = getLocalDateKey();
  const prevToday = store.daily[todayKey] ?? createEmptyDaily(todayKey);
  const clampedCharMs = Math.min(12000, Math.max(140, Math.round(totalCharMs)));

  const nextDaily = pruneDaily({
    ...store.daily,
    [todayKey]: {
      ...prevToday,
      charsCleared: prevToday.charsCleared + 1,
      totalCharMs: prevToday.totalCharMs + clampedCharMs,
    },
  });

  const isSlowRt = rtMs !== null && rtMs > HESITATION_CHAR_RT_MS;
  const isSlowIki = avgIkiMs !== null && avgIkiMs > HESITATION_CHAR_IKI_MS;
  const isSlow = isSlowRt || isSlowIki;
  const effectiveLatency = rtMs ?? Math.round(totalCharMs / Math.max(1, code.length));

  const prevPool = store.reinforcePool;
  const existing = prevPool[char];
  let nextPool = prevPool;
  let graduated = false;

  if (hadError || isSlow) {
    nextPool = {
      ...prevPool,
      [char]: {
        char,
        code,
        roots,
        layer,
        errorCount: (existing?.errorCount ?? 0) + (hadError ? 1 : 0),
        hesitationCount: (existing?.hesitationCount ?? 0) + (isSlow ? 1 : 0),
        lastLatencyMs: effectiveLatency,
        fastCleanStreak: 0,
        reason: hadError ? 'error' : 'slow',
        lastConfusionLabel: lastConfusionLabel || existing?.lastConfusionLabel || (isSlow ? '起手猶豫偏慢' : '誤觸重練'),
        updatedAt: Date.now(),
      },
    };
  } else if (existing) {
    const isFastClean =
      (rtMs === null || rtMs <= 650) && (avgIkiMs === null || avgIkiMs <= 380);
    const nextStreak = isFastClean ? existing.fastCleanStreak + 1 : existing.fastCleanStreak;
    if (nextStreak >= MOTOR_REINFORCE_GRADUATE_STREAK) {
      const copy = { ...prevPool };
      delete copy[char];
      nextPool = copy;
      graduated = true;
    } else {
      nextPool = {
        ...prevPool,
        [char]: {
          ...existing,
          lastLatencyMs: effectiveLatency,
          fastCleanStreak: nextStreak,
          updatedAt: Date.now(),
        },
      };
    }
  }

  const nextStore: MotorDiagnosticsStore = {
    ...store,
    daily: nextDaily,
    reinforcePool: nextPool,
  };
  saveMotorDiagnosticsStore(nextStore);
  return { nextStore, graduated };
}

export interface FingerDiagnosticSummary {
  fingerId: FingerId;
  shortLabel: string;
  fullLabel: string;
  attempts: number;
  errors: number;
  errorRate: number;
  emaLatencyMs: number;
  readinessPct: number;
  needsFocus: boolean;
}

export interface SomaticVectorBottleneck {
  key: string;
  fingerId: FingerId;
  reach: ReachVector;
  somaticLabel: string;
  attempts: number;
  errors: number;
  errorRate: number;
  emaLatencyMs: number;
  weaknessScore: number;
  readinessPct: number;
  topConfusionLabel: string | null;
}

export interface MotorDiagnosticsAnalysis {
  hasData: boolean;
  totalAttempts: number;
  totalErrors: number;
  accuracyPct: number | null;
  avgStartRtMs: number | null;
  avgIkiMs: number | null;
  todayChars: number;
  todayCpm: number | null;
  rtGapMs: number;
  ikiGapMs: number;
  accGapPct: number;
  conditionedCount: number;
  practicedCharCount: number;
  overallReadinessPct: number;
  gapToMuscleMemoryPct: number;
  fingerSummaries: FingerDiagnosticSummary[];
  weakVectors: SomaticVectorBottleneck[];
  dominantError: {
    kind: MotorErrorKind;
    label: string;
    count: number;
    sharePct: number;
    tip: string;
  } | null;
  reinforceItems: ReinforceItemRecord[];
  verdictTitle: string;
  verdictDetail: string;
}

function computeKeyReadinessPct(attempts: number, errorRate: number, emaMs: number): number {
  if (attempts <= 0) return 0;
  const speedScore = Math.max(0, Math.min(1, (1050 - emaMs) / (1050 - 220)));
  const accScore = Math.max(0, 1 - errorRate * 2.2);
  const confidence = 0.45 + 0.55 * Math.min(1, attempts / 10);
  return Math.round(Math.max(8, Math.min(99, (speedScore * 0.55 + accScore * 0.45) * confidence * 100)));
}

export function analyzeMotorDiagnostics(
  store: MotorDiagnosticsStore,
  familiarityStore: MotorFamiliarityStore
): MotorDiagnosticsAnalysis {
  const totalAttempts = store.totalHits + store.totalMisses;
  const totalErrors = store.totalMisses;
  const accuracyPct =
    totalAttempts > 0 ? Math.round((store.totalHits / totalAttempts) * 100) : null;

  // Aggregate RT & IKI across recent days (weighted toward recent sessions)
  const dailyList = Object.values(store.daily).sort((a, b) => a.date.localeCompare(b.date));
  let rtCount = 0;
  let rtSum = 0;
  let ikiCount = 0;
  let ikiSum = 0;
  for (const d of dailyList.slice(-7)) {
    rtCount += d.rtSamples;
    rtSum += d.totalRtMs;
    ikiCount += d.ikiSamples;
    ikiSum += d.totalIkiMs;
  }
  const avgStartRtMs = rtCount > 0 ? Math.round(rtSum / rtCount) : null;
  const avgIkiMs = ikiCount > 0 ? Math.round(ikiSum / ikiCount) : null;

  const todayKey = getLocalDateKey();
  const todayStat = store.daily[todayKey];
  const todayChars = todayStat?.charsCleared ?? 0;
  const todayCpm =
    todayStat && todayStat.charsCleared > 0 && todayStat.totalCharMs > 0
      ? Math.min(240, Math.max(1, Math.round((todayStat.charsCleared * 60000) / todayStat.totalCharMs)))
      : null;

  // Per-finger aggregation
  const fingerSummaries: FingerDiagnosticSummary[] = EIGHT_FINGERS.map((f) => {
    let attempts = 0;
    let errors = 0;
    let weightedMs = 0;
    for (const vec of Object.values(KEY_MOTOR_VECTORS)) {
      if (vec.fingerId !== f.id) continue;
      const ks = store.keyStats[vec.key];
      if (!ks || ks.attempts <= 0) continue;
      attempts += ks.attempts;
      errors += ks.errors;
      weightedMs += ks.emaLatencyMs * ks.attempts;
    }
    const emaLatencyMs = attempts > 0 ? Math.round(weightedMs / attempts) : 0;
    const errorRate = attempts > 0 ? errors / attempts : 0;
    const readinessPct = computeKeyReadinessPct(attempts, errorRate, emaLatencyMs || 650);
    const needsFocus = attempts >= 3 && (errorRate >= 0.12 || emaLatencyMs > 520);
    return {
      fingerId: f.id,
      shortLabel: f.shortLabel,
      fullLabel: f.fullLabel,
      attempts,
      errors,
      errorRate,
      emaLatencyMs,
      readinessPct,
      needsFocus,
    };
  });

  // Per-(finger, reach) bottlenecks sorted by weaknessScore (exact same family as mastery.ts)
  const weakVectors: SomaticVectorBottleneck[] = [];
  for (const ks of Object.values(store.keyStats)) {
    if (ks.attempts <= 0) continue;
    const vec = KEY_MOTOR_VECTORS[ks.key];
    if (!vec) continue;
    const errorRate = ks.errors / ks.attempts;
    const weaknessScore =
      errorRate * 580 + Math.max(0, ks.emaLatencyMs - 260) + (ks.errors > 0 ? 45 : 0);

    // Pick top confusion somatic move
    let topConfusionLabel: string | null = null;
    const entries = Object.entries(ks.mistypedAs);
    if (entries.length > 0) {
      entries.sort((a, b) => b[1] - a[1]);
      const topWrongKey = entries[0][0];
      const wrongVec = KEY_MOTOR_VECTORS[topWrongKey];
      if (wrongVec) {
        topConfusionLabel = `常誤為 ${FINGER_BY_ID[wrongVec.fingerId].shortLabel}${wrongVec.moveLabel}`;
      }
    }

    weakVectors.push({
      key: ks.key,
      fingerId: vec.fingerId,
      reach: vec.reach,
      somaticLabel: `${FINGER_BY_ID[vec.fingerId].shortLabel}${vec.moveLabel}`,
      attempts: ks.attempts,
      errors: ks.errors,
      errorRate,
      emaLatencyMs: ks.emaLatencyMs,
      weaknessScore,
      readinessPct: computeKeyReadinessPct(ks.attempts, errorRate, ks.emaLatencyMs),
      topConfusionLabel,
    });
  }
  weakVectors.sort((a, b) => b.weaknessScore - a.weaknessScore);

  // Dominant error classification
  let dominantError: MotorDiagnosticsAnalysis['dominantError'] = null;
  const errTotalByKind = Object.values(store.errorKinds).reduce((a, b) => a + b, 0);
  if (errTotalByKind > 0) {
    const sortedKinds = (Object.entries(store.errorKinds) as Array<[MotorErrorKind, number]>).sort(
      (a, b) => b[1] - a[1]
    );
    const [topKind, topCount] = sortedKinds[0];
    if (topCount > 0) {
      dominantError = {
        kind: topKind,
        label: MOTOR_ERROR_KIND_META[topKind].label,
        count: topCount,
        sharePct: Math.round((topCount / errTotalByKind) * 100),
        tip: MOTOR_ERROR_KIND_META[topKind].tip,
      };
    }
  }

  // Conditioned familiarity stats across practiced radicals/chars
  const famRecords = Object.values(familiarityStore);
  const practicedCharCount = famRecords.length;
  const conditionedCount = famRecords.filter(
    (r) => getFamiliarityTier(r.score).id === 'conditioned'
  ).length;

  // Distance to muscle memory (4 weighted pillars -> 0..100%)
  const rtGapMs =
    avgStartRtMs !== null ? Math.max(0, avgStartRtMs - REFLEX_START_RT_TARGET_MS) : 0;
  const ikiGapMs = avgIkiMs !== null ? Math.max(0, avgIkiMs - REFLEX_IKI_TARGET_MS) : 0;
  const accGapPct =
    accuracyPct !== null ? Math.max(0, REFLEX_ACCURACY_TARGET_PCT - accuracyPct) : 0;

  let overallReadinessPct = 0;
  if (totalAttempts > 0) {
    const accComp = accuracyPct !== null ? Math.min(1, accuracyPct / REFLEX_ACCURACY_TARGET_PCT) : 0.7;
    const rtComp =
      avgStartRtMs !== null
        ? Math.max(0.08, Math.min(1, (1050 - avgStartRtMs) / (1050 - REFLEX_START_RT_TARGET_MS)))
        : 0.4;
    const ikiComp =
      avgIkiMs !== null
        ? Math.max(0.1, Math.min(1, (650 - avgIkiMs) / (650 - REFLEX_IKI_TARGET_MS)))
        : rtComp;
    const autoComp =
      practicedCharCount > 0 ? Math.min(1, conditionedCount / Math.max(6, practicedCharCount)) : 0;
    const volumeConfidence = Math.min(1, totalAttempts / 24);
    const rawScore = (accComp * 0.34 + rtComp * 0.30 + ikiComp * 0.20 + autoComp * 0.16) * (0.45 + 0.55 * volumeConfidence);
    overallReadinessPct = Math.round(Math.max(4, Math.min(100, rawScore * 100)));
  }

  const gapToMuscleMemoryPct = Math.max(0, 100 - overallReadinessPct);

  const reinforceItems = Object.values(store.reinforcePool).sort((a, b) => {
    const scoreA = a.errorCount * 3.5 + a.hesitationCount * 1.4 - a.fastCleanStreak * 1.2;
    const scoreB = b.errorCount * 3.5 + b.hesitationCount * 1.4 - b.fastCleanStreak * 1.2;
    return scoreB - scoreA;
  });

  // Automatic diagnosis & reinforcement recommendation
  let verdictTitle = '完成幾組擊鍵後自動測出肌肉記憶距離';
  let verdictDetail = '系統會靜默追蹤每根手指的起拍時延、誤觸類型與猶豫字根，並自動彙整成專屬強化清單。';

  if (totalAttempts > 0) {
    if (accuracyPct !== null && accuracyPct < 90 && totalAttempts >= 3) {
      verdictTitle = '優先降速清錯，切勿帶著誤觸衝速';
      verdictDetail = dominantError
        ? `目前純度 ${accuracyPct}%（距 95% 差 ${accGapPct}%），主要失誤為「${dominantError.label}」，先練下方待強化池。`
        : `目前純度 ${accuracyPct}%，建議先看三遍慢速示範並清除下方錯字池。`;
    } else if (reinforceItems.length >= 3) {
      const topWeak = weakVectors[0];
      verdictTitle = `發現 ${reinforceItems.length} 項卡點字根／字形待強化`;
      verdictDetail = topWeak
        ? `最需加強「${topWeak.somaticLabel}」（誤率 ${Math.round(topWeak.errorRate * 100)}%，均延 ${topWeak.emaLatencyMs}ms），連對 3 次達標即自動移出。`
        : '建議一鍵啟動「弱項強化特訓」，每項在 650ms 內連對 3 次即可畢業。';
    } else if (rtGapMs > 120 && (accuracyPct === null || accuracyPct >= 90)) {
      verdictTitle = `起手反射距 350ms 門檻還差 +${rtGapMs}ms`;
      verdictDetail =
        '準確率已穩，下一步請借助第 3 遍快節拍示範，直接跟隨手部起落節奏縮短腦內反應空窗。';
    } else if (overallReadinessPct >= 82) {
      verdictTitle = '已逼近條件反射區（可轉入熟字成詞／成句流）';
      verdictDetail =
        '起拍時延與純度皆已到位，繼續保持無猶豫連打即可進入完全無意識反射。';
    } else {
      verdictTitle = `肌肉記憶成型中 · 距條件反射差 ${gapToMuscleMemoryPct}%`;
      verdictDetail =
        '持續零干擾模仿手部移動，每項無錯快打即可把「初識慢描」逐步推向無意識「條件反射」。';
    }
  }

  return {
    hasData: totalAttempts > 0,
    totalAttempts,
    totalErrors,
    accuracyPct,
    avgStartRtMs,
    avgIkiMs,
    todayChars,
    todayCpm,
    rtGapMs,
    ikiGapMs,
    accGapPct,
    conditionedCount,
    practicedCharCount,
    overallReadinessPct,
    gapToMuscleMemoryPct,
    fingerSummaries,
    weakVectors,
    dominantError,
    reinforceItems,
    verdictTitle,
    verdictDetail,
  };
}

export function buildReinforceUnits(
  items: ReinforceItemRecord[],
  focusKey?: string | null
): CurriculumDrillUnit[] {
  const filtered = focusKey
    ? items.filter((it) => it.code.includes(focusKey))
    : items;

  const list: CurriculumDrillUnit[] = filtered.map((it, idx) => ({
    uid: `reinforce-${it.char}-${idx}`,
    layer: it.layer,
    displayText: it.char,
    chars: [
      {
        char: it.char,
        code: it.code,
        roots: it.roots.length > 0 ? it.roots : [it.char],
        isPunctuation: false,
      },
    ],
    beats: it.code.split('').map((key, bIdx) => ({
      charIdx: 0,
      key,
      beatInChar: bIdx,
      charBeatCount: it.code.length,
    })),
  }));

  return list;
}

export function formatVectorLabel(fingerId: FingerId, reach: ReachVector): string {
  const f = FINGER_BY_ID[fingerId];
  const r = REACH_LABELS[reach];
  return `${f.shortLabel}${r.label}`;
}
