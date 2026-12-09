import {
  LINGMING_CHAR_SPLITS,
  LINGMING_ROOT_MAP,
  encodeLingmingRoots,
  normalizeLingmingRoot,
} from './lingming';
import { getExtendedLingmingMap } from './lingmingExtendedSplits';
import { CurriculumDrillUnit, MOTOR_CURRICULUM_STAGES } from './motorCurriculum';
import {
  encodeSomaticA2Roots,
  getSomaticA2Radical,
  MotorSchemeId,
} from './somaticA2Scheme';

export interface KochRadicalEntry {
  radical: string;
  code: string;
  stageNumber: number;
  index: number;
}

export interface KochSample {
  clean: boolean;
  rtMs: number | null;
}

export interface KochProgressStore {
  /** Number of currently unlocked radicals (starts at 4, expands in +2 steps) */
  windowSize: number;
  /** Rolling buffer of recent item completions inside the current Koch window */
  recentSamples: KochSample[];
  /** Number of completed level promotions */
  promotions: number;
  /** Seed counter incremented when refreshing a mixed micro-round */
  roundSeed: number;
}

export interface KochGateEvaluation {
  windowSize: number;
  maxWindowSize: number;
  sampleCount: number;
  minSamples: number;
  accuracyPct: number | null;
  avgRtMs: number | null;
  accuracyTargetPct: number;
  rtTargetMs: number;
  readyToAdvance: boolean;
  canAdvanceMore: boolean;
  nextRadicals: string[];
  unlockedCharsCount: number;
}

export const KOCH_INITIAL_WINDOW = 4;
export const KOCH_STEP_SIZE = 2;
export const KOCH_MIN_SAMPLES = 12;
export const KOCH_ACCURACY_TARGET_PCT = 90;
export const KOCH_RT_TARGET_MS = 680;

const KOCH_STORAGE_KEY = 'inkkey_motor_koch_v1';
const KOCH_STORAGE_KEY_A2 = 'inkkey_motor_koch_a2_v1';

function getKochStorageKey(scheme: MotorSchemeId): string {
  return scheme === 'somatic_a2' ? KOCH_STORAGE_KEY_A2 : KOCH_STORAGE_KEY;
}

// Master ordered sequence of radicals drawn from the 8 biomechanical stages (deduplicated)
export const KOCH_RADICAL_SEQUENCE: KochRadicalEntry[] = (() => {
  const seen = new Set<string>();
  const out: KochRadicalEntry[] = [];
  for (const stage of MOTOR_CURRICULUM_STAGES) {
    for (const raw of stage.newRadicals) {
      const nr = normalizeLingmingRoot(raw);
      if (seen.has(nr)) continue;
      const info = LINGMING_ROOT_MAP.get(nr) ?? LINGMING_ROOT_MAP.get(raw);
      if (!info?.ma) continue;
      seen.add(nr);
      out.push({
        radical: raw,
        code: info.ma.toLowerCase(),
        stageNumber: stage.stageNumber,
        index: out.length,
      });
    }
  }
  return out;
})();

let cachedA2KochSeq: KochRadicalEntry[] | null = null;
export function getKochRadicalSequence(scheme: MotorSchemeId = 'lingming'): KochRadicalEntry[] {
  if (scheme !== 'somatic_a2') return KOCH_RADICAL_SEQUENCE;
  if (cachedA2KochSeq) return cachedA2KochSeq;
  const seen = new Set<string>();
  const out: KochRadicalEntry[] = [];
  for (const stage of MOTOR_CURRICULUM_STAGES) {
    for (const raw of stage.newRadicals) {
      const nr = normalizeLingmingRoot(raw);
      if (seen.has(nr)) continue;
      const a2 = getSomaticA2Radical(nr) ?? getSomaticA2Radical(raw);
      if (!a2?.code) continue;
      seen.add(nr);
      out.push({
        radical: raw,
        code: a2.code.toLowerCase(),
        stageNumber: stage.stageNumber,
        index: out.length,
      });
    }
  }
  cachedA2KochSeq = out;
  return out;
}

let splitCache: Map<string, string[]> | null = null;
function getOfficialRoots(ch: string): string[] | null {
  if (!splitCache) {
    splitCache = new Map<string, string[]>(LINGMING_CHAR_SPLITS);
  }
  const direct = splitCache.get(ch);
  if (direct) return direct.map(normalizeLingmingRoot);
  const ext = getExtendedLingmingMap().get(ch);
  if (ext) return ext.roots.map(normalizeLingmingRoot);
  return null;
}

// Prioritized list of common everyday characters from all 8 curriculum stages
const PRIORITIZED_CURRICULUM_CHARS: string[] = (() => {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const st of MOTOR_CURRICULUM_STAGES) {
    for (const ch of st.chars) {
      if (!seen.has(ch)) {
        seen.add(ch);
        out.push(ch);
      }
    }
  }
  return out;
})();

export function getUnlockedKochRadicals(
  windowSize: number,
  scheme: MotorSchemeId = 'lingming'
): KochRadicalEntry[] {
  const seq = getKochRadicalSequence(scheme);
  const clamped = Math.max(2, Math.min(seq.length, windowSize));
  return seq.slice(0, clamped);
}

/**
 * Find already-unlocked radicals that share the exact same many-to-one finger gesture
 * (never exposes QWERTY letters — purely somatic gesture reuse awareness).
 */
export function getSharedGesturePeers(
  windowSize: number,
  targetRadical: string,
  scheme: MotorSchemeId = 'lingming'
): string[] {
  const unlocked = getUnlockedKochRadicals(windowSize, scheme);
  const normTarget = normalizeLingmingRoot(targetRadical);
  const entry = unlocked.find(
    (e) => e.radical === targetRadical || normalizeLingmingRoot(e.radical) === normTarget
  );
  if (!entry) return [];
  return unlocked
    .filter((e) => e.code === entry.code && e.radical !== entry.radical)
    .map((e) => e.radical);
}

export interface UnlockedKochChar {
  char: string;
  code: string;
  roots: string[];
  usesFrontier: boolean;
}

/**
 * Return real Chinese characters whose roots are 100% covered by the currently unlocked Koch radicals.
 */
export function getUnlockedKochChars(
  windowSize: number,
  scheme: MotorSchemeId = 'lingming'
): UnlockedKochChar[] {
  const unlocked = getUnlockedKochRadicals(windowSize, scheme);
  const unlockedNormSet = new Set<string>(unlocked.map((e) => normalizeLingmingRoot(e.radical)));
  const frontierStart = Math.max(0, unlocked.length - KOCH_STEP_SIZE);
  const frontierNormSet = new Set<string>(
    unlocked.slice(frontierStart).map((e) => normalizeLingmingRoot(e.radical))
  );

  const out: UnlockedKochChar[] = [];
  const seen = new Set<string>();

  const tryAdd = (ch: string) => {
    if (seen.has(ch)) return;
    const roots = getOfficialRoots(ch);
    if (!roots || roots.length === 0) return;
    if (!roots.every((r) => unlockedNormSet.has(r))) return;
    const code =
      scheme === 'somatic_a2'
        ? encodeSomaticA2Roots(roots).code.toLowerCase()
        : encodeLingmingRoots(roots).code.toLowerCase();
    if (!code) return;
    seen.add(ch);
    out.push({
      char: ch,
      code,
      roots,
      usesFrontier: roots.some((r) => frontierNormSet.has(r)),
    });
  };

  for (const ch of PRIORITIZED_CURRICULUM_CHARS) {
    tryAdd(ch);
  }
  for (const [ch] of LINGMING_CHAR_SPLITS) {
    if (out.length >= 60) break;
    tryAdd(ch);
  }

  return out;
}

function makeRadicalUnit(entry: KochRadicalEntry, uid: string): CurriculumDrillUnit {
  return {
    uid,
    layer: 'radicals',
    displayText: entry.radical,
    chars: [
      {
        char: entry.radical,
        code: entry.code,
        roots: [normalizeLingmingRoot(entry.radical)],
        isPunctuation: false,
      },
    ],
    beats: entry.code.split('').map((key, idx) => ({
      charIdx: 0,
      key,
      beatInChar: idx,
      charBeatCount: entry.code.length,
    })),
  };
}

function makeCharUnit(item: UnlockedKochChar, uid: string): CurriculumDrillUnit {
  return {
    uid,
    layer: 'chars',
    displayText: item.char,
    chars: [
      {
        char: item.char,
        code: item.code,
        roots: item.roots,
        isPunctuation: false,
      },
    ],
    beats: item.code.split('').map((key, idx) => ({
      charIdx: 0,
      key,
      beatInChar: idx,
      charBeatCount: item.code.length,
    })),
  };
}

function deterministicRotate<T>(arr: T[], shift: number): T[] {
  if (arr.length <= 1) return arr;
  const k = ((shift % arr.length) + arr.length) % arr.length;
  return [...arr.slice(k), ...arr.slice(0, k)];
}

/**
 * Build a balanced 12-item Koch micro-session deck:
 * - Leads with newly unlocked frontier radicals so you acquire their martial gesture first
 * - Mixes ~40% frontier radicals/chars with ~60% mastered foundation radicals & real closed-loop characters
 */
export function buildKochMicroDeck(
  windowSize: number,
  roundSeed = 0,
  scheme: MotorSchemeId = 'lingming'
): CurriculumDrillUnit[] {
  const unlocked = getUnlockedKochRadicals(windowSize, scheme);
  const frontierCount = Math.min(KOCH_STEP_SIZE, unlocked.length);
  const frontierRads = unlocked.slice(unlocked.length - frontierCount);
  const baseRads = unlocked.slice(0, unlocked.length - frontierCount);

  const allUnlockedChars = getUnlockedKochChars(windowSize, scheme);
  // Prefer compound chars (2+ roots) or distinct real characters so the user feels immediate real-writing mastery
  const unlockedRadGlyphSet = new Set(unlocked.map((u) => u.radical));
  const compoundChars = allUnlockedChars.filter(
    (c) => c.roots.length >= 2 || !unlockedRadGlyphSet.has(c.char)
  );
  const frontierChars = compoundChars.filter((c) => c.usesFrontier);
  const steadyChars = compoundChars.filter((c) => !c.usesFrontier);

  const deck: CurriculumDrillUnit[] = [];
  const usedDisplay = new Set<string>();
  let seq = 0;
  const schemeTag = scheme === 'somatic_a2' ? 'a2-' : '';

  const pushRad = (r: KochRadicalEntry, allowDup = false) => {
    if (!allowDup && usedDisplay.has(r.radical)) return;
    usedDisplay.add(r.radical);
    deck.push(makeRadicalUnit(r, `${schemeTag}koch-${windowSize}-${roundSeed}-r-${seq++}-${r.radical}`));
  };

  const pushChar = (c: UnlockedKochChar, allowDup = false) => {
    if (!allowDup && usedDisplay.has(c.char)) return;
    usedDisplay.add(c.char);
    deck.push(makeCharUnit(c, `${schemeTag}koch-${windowSize}-${roundSeed}-c-${seq++}-${c.char}`));
  };

  // 1. Introduce the frontier radicals cleanly up front
  for (const fr of frontierRads) {
    pushRad(fr, true);
  }

  // 2. Interleave mastered base radicals + frontier compound chars + steady compound chars
  const rotBase = deterministicRotate(baseRads, roundSeed * 2);
  const rotFrontierChars = deterministicRotate(frontierChars, roundSeed);
  const rotSteadyChars = deterministicRotate(steadyChars, roundSeed * 3);

  let bi = 0;
  let fci = 0;
  let sci = 0;
  let fi = 0;

  while (deck.length < 12) {
    const beforeLen = deck.length;
    if (fci < rotFrontierChars.length && deck.length < 12) {
      pushChar(rotFrontierChars[fci++]);
    }
    if (bi < rotBase.length && deck.length < 12) {
      pushRad(rotBase[bi++]);
    }
    if (sci < rotSteadyChars.length && deck.length < 12) {
      pushChar(rotSteadyChars[sci++]);
    }
    if (fi < frontierRads.length && deck.length < 12 && deck.length >= 5) {
      // Reinforce frontier radical a second time mid-session
      pushRad(frontierRads[fi++], true);
    }
    if (deck.length === beforeLen) {
      // Small initial window (e.g., 4 radicals): cycle cleanly through unlocked radicals & chars
      const poolRads = deterministicRotate(unlocked, roundSeed + deck.length);
      if (poolRads.length > 0) {
        pushRad(poolRads[deck.length % poolRads.length], true);
      } else {
        break;
      }
    }
  }

  return deck;
}

export function loadKochProgress(scheme: MotorSchemeId = 'lingming'): KochProgressStore {
  const seq = getKochRadicalSequence(scheme);
  try {
    const raw = localStorage.getItem(getKochStorageKey(scheme));
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<KochProgressStore>;
      const ws =
        typeof parsed.windowSize === 'number' && Number.isFinite(parsed.windowSize)
          ? Math.max(2, Math.min(seq.length, Math.round(parsed.windowSize)))
          : KOCH_INITIAL_WINDOW;
      const samples = Array.isArray(parsed.recentSamples)
        ? parsed.recentSamples
            .filter((s) => s && typeof s.clean === 'boolean')
            .slice(-KOCH_MIN_SAMPLES)
        : [];
      return {
        windowSize: ws,
        recentSamples: samples,
        promotions: typeof parsed.promotions === 'number' ? parsed.promotions : 0,
        roundSeed: typeof parsed.roundSeed === 'number' ? parsed.roundSeed : 0,
      };
    }
  } catch {
    // Ignore storage errors
  }
  return {
    windowSize: KOCH_INITIAL_WINDOW,
    recentSamples: [],
    promotions: 0,
    roundSeed: 0,
  };
}

export function saveKochProgress(
  store: KochProgressStore,
  scheme: MotorSchemeId = 'lingming'
): void {
  try {
    localStorage.setItem(getKochStorageKey(scheme), JSON.stringify(store));
  } catch {
    // Ignore storage errors
  }
}

export function recordKochSample(
  store: KochProgressStore,
  sample: KochSample,
  scheme: MotorSchemeId = 'lingming'
): KochProgressStore {
  const nextSamples = [...store.recentSamples, sample].slice(-KOCH_MIN_SAMPLES);
  const next: KochProgressStore = {
    ...store,
    recentSamples: nextSamples,
  };
  saveKochProgress(next, scheme);
  return next;
}

export function advanceKochWindow(
  store: KochProgressStore,
  delta = KOCH_STEP_SIZE,
  scheme: MotorSchemeId = 'lingming'
): KochProgressStore {
  const seq = getKochRadicalSequence(scheme);
  const nextSize = Math.max(2, Math.min(seq.length, store.windowSize + delta));
  const next: KochProgressStore = {
    windowSize: nextSize,
    recentSamples: [],
    promotions: delta > 0 ? store.promotions + 1 : store.promotions,
    roundSeed: store.roundSeed + 1,
  };
  saveKochProgress(next, scheme);
  return next;
}

export function shuffleKochRound(
  store: KochProgressStore,
  scheme: MotorSchemeId = 'lingming'
): KochProgressStore {
  const next: KochProgressStore = {
    ...store,
    roundSeed: store.roundSeed + 1,
  };
  saveKochProgress(next, scheme);
  return next;
}

export function evaluateKochGate(
  store: KochProgressStore,
  scheme: MotorSchemeId = 'lingming'
): KochGateEvaluation {
  const seq = getKochRadicalSequence(scheme);
  const samples = store.recentSamples;
  const sampleCount = samples.length;
  const cleanCount = samples.filter((s) => s.clean).length;
  const accuracyPct = sampleCount > 0 ? Math.round((cleanCount / sampleCount) * 100) : null;
  const rtValues = samples
    .map((s) => s.rtMs)
    .filter((v): v is number => typeof v === 'number' && v >= 50 && v <= 4500);
  const avgRtMs =
    rtValues.length > 0
      ? Math.round(rtValues.reduce((a, b) => a + b, 0) / rtValues.length)
      : null;

  const canAdvanceMore = store.windowSize < seq.length;
  const nextRadicals = seq
    .slice(store.windowSize, store.windowSize + KOCH_STEP_SIZE)
    .map((e) => e.radical);

  const readyToAdvance =
    canAdvanceMore &&
    sampleCount >= KOCH_MIN_SAMPLES &&
    (accuracyPct ?? 0) >= KOCH_ACCURACY_TARGET_PCT &&
    (avgRtMs === null || avgRtMs <= KOCH_RT_TARGET_MS);

  return {
    windowSize: store.windowSize,
    maxWindowSize: seq.length,
    sampleCount,
    minSamples: KOCH_MIN_SAMPLES,
    accuracyPct,
    avgRtMs,
    accuracyTargetPct: KOCH_ACCURACY_TARGET_PCT,
    rtTargetMs: KOCH_RT_TARGET_MS,
    readyToAdvance,
    canAdvanceMore,
    nextRadicals,
    unlockedCharsCount: getUnlockedKochChars(store.windowSize, scheme).length,
  };
}
