import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Compass,
  Eye,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import { speech } from '../audio/speech';
import { synth } from '../audio/synth';
import { CALLIGRAPHY_GESTURE_BY_KEY } from '../data/calligraphyTopology';
import { buildCornerConvergenceData, CornerConvergenceData } from '../data/cornerConvergence';
import { encodeLingmingRoots, LINGMING_ROOT_MAP } from '../data/lingming';
import { EIGHT_FINGERS, KEY_MOTOR_VECTORS } from '../data/motorMotifTaxonomy';
import {
  getSomaticA2Radical,
  getSomaticA2RadicalsByKey,
  getSomaticCorpus,
  SOMATIC_A2_B_META,
  SOMATIC_A2_KEYS_A,
  SOMATIC_A2_KEYS_A_SET,
  SOMATIC_A2_KEYS_B_SET,
  SomaticA2RadicalInfo,
} from '../data/somaticA2Scheme';
import { ThemeMode } from '../data/theme';
import {
  KeyTopologyMorphSpec,
  RadicalMorphNode,
  TWENTY_KEY_MORPH_BY_KEY,
  TWENTY_KEY_MORPHS,
} from '../data/twentyKeysMorph';
import { useUiText } from '../data/uiScript';
import {
  drawCrystallizedCornerMark,
  drawDecayingPillarStroke,
  drawInwardPillarLightStreams,
  drawMiZiPaper,
  sampleCatmullRom,
} from '../utils/topologyBrushRenderer';
import { RadicalSymbol } from './ColorSplitGlyph';

export interface SomaticA2MorphTheaterProps {
  themeMode: ThemeMode;
  selectedKey: string;
  onSelectKey: (key: string) => void;
  onOpenPalace?: (key: string) => void;
  onInspectCharInDecomp?: (char: string) => void;
}

const KEYBOARD_ROWS: string[][] = [
  ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
  ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'],
  ['z', 'x', 'c', 'v', 'b', 'n', 'm'],
];

const LEFT_HAND_KEYS: Array<{ k: string; x: number; y: number }> = [
  { k: 'Q', x: 6, y: 6 },
  { k: 'W', x: 38, y: 6 },
  { k: 'E', x: 70, y: 6 },
  { k: 'R', x: 102, y: 6 },
  { k: 'T', x: 134, y: 6 },
  { k: 'A', x: 13, y: 40 },
  { k: 'S', x: 45, y: 40 },
  { k: 'D', x: 77, y: 40 },
  { k: 'F', x: 109, y: 40 },
  { k: 'G', x: 141, y: 40 },
  { k: 'Z', x: 24, y: 74 },
  { k: 'X', x: 56, y: 74 },
  { k: 'C', x: 88, y: 74 },
  { k: 'V', x: 120, y: 74 },
  { k: 'B', x: 152, y: 74 },
];

const RIGHT_HAND_KEYS: Array<{ k: string; x: number; y: number }> = [
  { k: 'Y', x: 6, y: 6 },
  { k: 'U', x: 38, y: 6 },
  { k: 'I', x: 70, y: 6 },
  { k: 'O', x: 102, y: 6 },
  { k: 'P', x: 134, y: 6 },
  { k: 'H', x: 13, y: 40 },
  { k: 'J', x: 45, y: 40 },
  { k: 'K', x: 77, y: 40 },
  { k: 'L', x: 109, y: 40 },
  { k: ';', x: 141, y: 40 },
  { k: 'N', x: 24, y: 74 },
  { k: 'M', x: 56, y: 74 },
];

function getHomeCharForKey(key: string): 'A' | 'S' | 'D' | 'F' | 'J' | 'K' | 'L' | ';' {
  const vec = KEY_MOTOR_VECTORS[key];
  if (!vec) return 'F';
  switch (vec.fingerId) {
    case 'L4':
      return 'A';
    case 'L3':
      return 'S';
    case 'L2':
      return 'D';
    case 'L1':
      return 'F';
    case 'R1':
      return 'J';
    case 'R2':
      return 'K';
    case 'R3':
      return 'L';
    default:
      return ';';
  }
}

interface A2MorphItem {
  info: SomaticA2RadicalInfo;
  morphKey: string;
  morphSpec: KeyTopologyMorphSpec;
  node: RadicalMorphNode;
  sampleChar: string | null;
}

type MorphFilter = 'all' | 'focal' | 'migrated';
type MorphStage = 'whole' | 'converge' | 'lock' | 'hold';

let globalNodeByRadical: Map<string, { morphKey: string; node: RadicalMorphNode }> | null = null;
function findMorphNodeForRadical(rad: string): { morphKey: string; node: RadicalMorphNode } | null {
  if (!globalNodeByRadical) {
    globalNodeByRadical = new Map();
    for (const spec of TWENTY_KEY_MORPHS) {
      for (const n of spec.nodes) {
        if (!globalNodeByRadical.has(n.radical)) {
          globalNodeByRadical.set(n.radical, { morphKey: spec.key, node: n });
        }
      }
    }
  }
  return globalNodeByRadical.get(rad) ?? null;
}

const SomaticHandReachSvg: React.FC<{
  targetKey: string;
  isWash: boolean;
  phase: MorphStage;
}> = ({ targetKey, isWash, phase }) => {
  const vec = KEY_MOTOR_VECTORS[targetKey];
  const isLeft = vec?.hand === 'left';
  const keys = isLeft ? LEFT_HAND_KEYS : RIGHT_HAND_KEYS;
  const targetChar = targetKey.toUpperCase();
  const homeChar = getHomeCharForKey(targetKey);
  const homePos = keys.find((i) => i.k === homeChar);
  const targetPos = keys.find((i) => i.k === targetChar);
  const isHomePress = homeChar === targetChar;

  const hx = homePos ? homePos.x + 14 : 0;
  const hy = homePos ? homePos.y + 14 : 0;
  const tx = targetPos ? targetPos.x + 14 : 0;
  const ty = targetPos ? targetPos.y + 14 : 0;
  const ang = Math.atan2(ty - hy, tx - hx);
  const dist = Math.hypot(tx - hx, ty - hy);
  const startX = hx + Math.cos(ang) * 9;
  const startY = hy + Math.sin(ang) * 9;
  const endX = tx - Math.cos(ang) * 10;
  const endY = ty - Math.sin(ang) * 10;
  const head = 5.5;
  const p1x = endX - head * Math.cos(ang - 0.55);
  const p1y = endY - head * Math.sin(ang - 0.55);
  const p2x = endX - head * Math.cos(ang + 0.55);
  const p2y = endY - head * Math.sin(ang + 0.55);

  return (
    <svg width="186" height="108" viewBox="0 0 186 108" className="shrink-0" aria-hidden="true">
      {keys.map((item) => {
        const isTarget = item.k === targetChar;
        const isHome = item.k === homeChar;
        const isBump = item.k === 'F' || item.k === 'J';
        return (
          <g key={item.k}>
            <rect
              x={item.x}
              y={item.y}
              width="28"
              height="28"
              rx="6"
              fill={
                isTarget
                  ? isWash
                    ? 'rgba(176, 46, 36, 0.16)'
                    : 'rgba(232, 92, 68, 0.22)'
                  : isHome
                    ? 'var(--dojo-surface-inset)'
                    : 'transparent'
              }
              stroke={
                isTarget
                  ? 'var(--dojo-crimson)'
                  : isHome
                    ? 'var(--dojo-text-sub)'
                    : 'var(--dojo-border)'
              }
              strokeWidth={isTarget ? 1.8 : isHome ? 1.2 : 1}
              strokeDasharray={!isTarget && isHome ? '3 2' : undefined}
            />
            <text
              x={item.x + 14}
              y={item.y + 18}
              textAnchor="middle"
              fontSize="11"
              fontWeight={isTarget ? '700' : '500'}
              fontFamily="JetBrains Mono, monospace"
              fill={isTarget ? 'var(--dojo-crimson-text)' : 'var(--dojo-text-sub)'}
            >
              {item.k}
            </text>
            {isBump && (
              <line
                x1={item.x + 9}
                y1={item.y + 23}
                x2={item.x + 19}
                y2={item.y + 23}
                stroke={isTarget ? 'var(--dojo-crimson)' : 'var(--dojo-text-sub)'}
                strokeWidth="1.4"
                strokeLinecap="round"
              />
            )}
          </g>
        );
      })}

      {homePos && targetPos && !isHomePress && dist > 6 && (
        <g>
          <line
            x1={startX}
            y1={startY}
            x2={endX}
            y2={endY}
            stroke={phase === 'converge' ? 'var(--dojo-ochre)' : 'var(--dojo-crimson)'}
            strokeWidth={phase === 'converge' ? '2.6' : '2.1'}
            strokeLinecap="round"
          />
          <polygon
            points={`${endX + Math.cos(ang) * 3},${endY + Math.sin(ang) * 3} ${p1x},${p1y} ${p2x},${p2y}`}
            fill={phase === 'converge' ? 'var(--dojo-ochre)' : 'var(--dojo-crimson)'}
          />
        </g>
      )}

      {homePos && isHomePress && (
        <circle
          cx={hx}
          cy={hy}
          r={phase === 'lock' ? 19 : 16}
          fill="none"
          stroke={phase === 'lock' ? 'var(--dojo-ochre)' : 'var(--dojo-crimson)'}
          strokeWidth="1.8"
          opacity={0.75}
        />
      )}
    </svg>
  );
};

export const SomaticA2MorphTheater: React.FC<SomaticA2MorphTheaterProps> = ({
  themeMode,
  selectedKey,
  onSelectKey,
  onOpenPalace,
  onInspectCharInDecomp,
}) => {
  const t = useUiText();
  const isWash = themeMode === 'wash';

  const [filterMode, setFilterMode] = useState<MorphFilter>('all');
  const [nodeIndex, setNodeIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [slowMotion, setSlowMotion] = useState<boolean>(false);
  const [replayNonce, setReplayNonce] = useState<number>(0);
  const [stagePhase, setStagePhase] = useState<MorphStage>('whole');

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const isBKey = SOMATIC_A2_KEYS_B_SET.has(selectedKey);
  const bMeta = SOMATIC_A2_B_META[selectedKey];
  const baseSpec = TWENTY_KEY_MORPH_BY_KEY.get(selectedKey) ?? TWENTY_KEY_MORPHS[0];
  const keyRadicals = useMemo(() => getSomaticA2RadicalsByKey(selectedKey), [selectedKey]);

  // First sample character lookup per radical
  const sampleCharByRoot = useMemo(() => {
    const map = new Map<string, string>();
    const corpus = getSomaticCorpus(false);
    for (const entry of corpus) {
      for (const r of entry.roots) {
        if (!map.has(r)) map.set(r, entry.char);
      }
      if (map.size > 380) break;
    }
    return map;
  }, []);

  // Build ordered animation queue for selectedKey combining focal-kept + migrated nodes with true brush strokes
  const morphQueue = useMemo<A2MorphItem[]>(() => {
    if (isBKey) return [];
    const items: A2MorphItem[] = [];
    const seen = new Set<string>();

    // 1. Focal radicals anchored on this key that have brush stroke specs
    for (const r of keyRadicals) {
      const hit = findMorphNodeForRadical(r.root);
      if (!hit) continue;
      if (filterMode === 'focal' && r.affinity === 'ergo_migrated') continue;
      if (filterMode === 'migrated' && r.affinity !== 'ergo_migrated') continue;
      const spec = TWENTY_KEY_MORPH_BY_KEY.get(hit.morphKey) ?? baseSpec;
      items.push({
        info: r,
        morphKey: hit.morphKey,
        morphSpec: spec,
        node: hit.node,
        sampleChar: sampleCharByRoot.get(r.root) ?? null,
      });
      seen.add(r.root);
      if (items.length >= 14) break;
    }

    // 2. Fallback: ensure at least the key's focal mother archetype plays if filter produced 0 migrated nodes
    if (items.length === 0 && baseSpec) {
      for (const n of baseSpec.nodes.slice(0, 6)) {
        if (seen.has(n.radical)) continue;
        const info = getSomaticA2Radical(n.radical) ?? keyRadicals[0];
        if (!info) continue;
        items.push({
          info,
          morphKey: baseSpec.key,
          morphSpec: baseSpec,
          node: n,
          sampleChar: sampleCharByRoot.get(n.radical) ?? null,
        });
      }
    }
    return items;
  }, [isBKey, keyRadicals, filterMode, baseSpec, sampleCharByRoot]);

  useEffect(() => {
    setNodeIndex(0);
    setReplayNonce((n) => n + 1);
  }, [selectedKey, filterMode]);

  // Keyboard listener for 25 keys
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
        const topRad = getSomaticA2RadicalsByKey(k)[0];
        if (topRad) speech.speakGlyph(topRad.root);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onSelectKey]);

  const currentItem = morphQueue[nodeIndex % Math.max(1, morphQueue.length)] ?? null;

  const convergenceData = useMemo<CornerConvergenceData | null>(() => {
    if (!currentItem) return null;
    return buildCornerConvergenceData(currentItem.morphKey, currentItem.node);
  }, [currentItem]);

  // 60fps Xuan-Paper Canvas Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const size = 400;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const speedMul = slowMotion ? 1.85 : 1.0;
    const inkRgb = isWash ? '26, 25, 22' : '236, 231, 222';
    const coreRgb = isWash ? '176, 46, 36' : '232, 92, 68';
    const amberRgb = isWash ? '186, 114, 24' : '242, 178, 72';

    const startTime = performance.now();
    let rafId = 0;

    // B-key dedicated boundary completion pulse animation
    if (isBKey && bMeta) {
      const bRadicals = keyRadicals.slice(0, 6);
      const drawBKeyPulse = (now: number) => {
        const elapsed = isPlaying ? (now - startTime) % (4200 * speedMul) : 2600 * speedMul;
        const cycle = elapsed / (4200 * speedMul);
        const stage: MorphStage =
          cycle < 0.3 ? 'whole' : cycle < 0.72 ? 'converge' : 'lock';
        setStagePhase((prev) => (prev === stage ? prev : stage));

        ctx.clearRect(0, 0, size, size);
        drawMiZiPaper(ctx, size, isWash);

        // Soft watermark of B-key's ultra-short Hanzi
        ctx.save();
        ctx.fillStyle = isWash ? 'rgba(20,20,18,0.05)' : 'rgba(244,239,230,0.05)';
        ctx.font = '700 220px "Noto Serif SC", "Songti SC", serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(bMeta.ultraShortChar, size * 0.5, size * 0.52);
        ctx.restore();

        const cx = size * 0.5;
        const cy = size * 0.5;

        // Expanding rhythmic boundary rings
        const ringR =
          cycle < 0.3
            ? 145 - (cycle / 0.3) * 35
            : cycle < 0.72
              ? 110 - ((cycle - 0.3) / 0.42) * 58
              : 52 + ((cycle - 0.72) / 0.28) * 18;

        ctx.save();
        ctx.strokeStyle = `rgba(${amberRgb}, ${cycle < 0.72 ? 0.55 : 0.9})`;
        ctx.lineWidth = cycle < 0.72 ? 2 : 3.2;
        ctx.setLineDash(cycle < 0.72 ? [6, 5] : []);
        ctx.beginPath();
        ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        // Peripheral satellite ending-beat radicals converging to the B key center
        bRadicals.forEach((br, idx) => {
          const ang = (idx / Math.max(1, bRadicals.length)) * Math.PI * 2 - Math.PI / 2;
          const dist = Math.max(46, ringR + 28);
          const rx = cx + Math.cos(ang) * dist;
          const ry = cy + Math.sin(ang) * dist;
          ctx.fillStyle = isWash ? 'rgba(26,25,22,0.55)' : 'rgba(244,239,230,0.55)';
          ctx.font = '700 20px "Noto Serif SC", serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(br.root, rx, ry);
        });

        // Main 1-key direct word in crisp calligraphy ink / ochre lock
        ctx.fillStyle = `rgb(${cycle > 0.7 ? coreRgb : inkRgb})`;
        ctx.font = '700 108px "Noto Serif SC", "Songti SC", serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(bMeta.ultraShortChar, cx, cy + 4);
        ctx.restore();

        // Top-left label
        ctx.save();
        ctx.fillStyle = `rgba(${amberRgb}, 0.95)`;
        ctx.font = '700 11px "JetBrains Mono", "Noto Serif SC", sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(
          `${selectedKey.toUpperCase()} 鍵收勢定界 · 一簡「${bMeta.ultraShortChar}」`,
          size * 0.11,
          size * 0.105
        );
        ctx.restore();

        // Seal stamp
        ctx.save();
        const sx = size - 42;
        const sy = size - 54;
        ctx.strokeStyle = `rgba(${coreRgb}, 0.75)`;
        ctx.lineWidth = 1.4;
        ctx.strokeRect(sx, sy, 22, 34);
        ctx.fillStyle = `rgba(${coreRgb}, 0.88)`;
        ctx.font = '700 12px "Noto Serif SC", serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('定', sx + 11, sy + 10);
        ctx.fillText('界', sx + 11, sy + 24);
        ctx.restore();

        if (isPlaying) rafId = window.requestAnimationFrame(drawBKeyPulse);
      };

      rafId = window.requestAnimationFrame(drawBKeyPulse);
      return () => window.cancelAnimationFrame(rafId);
    }

    if (!currentItem || !convergenceData) return;

    const wholeDur = 1150 * speedMul;
    const decayDur = 1550 * speedMul;
    const lockDur = 850 * speedMul;
    const holdDur = 1250 * speedMul;
    const totalCycle = wholeDur + decayDur + lockDur + holdDur;
    const cornerArmSampled = convergenceData.cornerArms.map((s) => sampleCatmullRom(s.points, 48));

    const drawConverge = (now: number) => {
      const rawElapsed = isPlaying ? (now - startTime) % totalCycle : wholeDur + decayDur + 200;
      ctx.clearRect(0, 0, size, size);
      drawMiZiPaper(ctx, size, isWash);

      // Subtle watermark of radical on Xuan paper
      ctx.save();
      ctx.fillStyle = isWash ? 'rgba(20, 20, 18, 0.045)' : 'rgba(244, 239, 230, 0.045)';
      ctx.font = '700 264px "Noto Serif SC", "Songti SC", serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(currentItem.node.radical, size * 0.5, size * 0.53);
      ctx.restore();

      const decayEnd = wholeDur + decayDur;
      const lockEnd = decayEnd + lockDur;

      if (rawElapsed < wholeDur) {
        setStagePhase((p) => (p === 'whole' ? p : 'whole'));
        const wt = rawElapsed / Math.max(1, wholeDur);
        convergenceData.sampledStrokes.forEach((st) => {
          drawDecayingPillarStroke(ctx, st.points, size, inkRgb, coreRgb, amberRgb, 0, isWash, false);
        });
        const pad = size * 0.09;
        const inner = size - pad * 2;
        if (convergenceData.targetMode === 'point_corner') {
          const vx = pad + convergenceData.cornerVertex.x * inner;
          const vy = pad + convergenceData.cornerVertex.y * inner;
          ctx.save();
          ctx.strokeStyle = `rgba(${coreRgb}, ${0.24 + wt * 0.36})`;
          ctx.lineWidth = 1.4;
          ctx.setLineDash([3, 3]);
          ctx.beginPath();
          ctx.arc(vx, vy, 20 - wt * 6, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        } else {
          ctx.save();
          ctx.strokeStyle = `rgba(${coreRgb}, ${0.14 + wt * 0.22})`;
          ctx.lineWidth = 10;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          cornerArmSampled.forEach((sampled) => {
            if (sampled.length < 2) return;
            ctx.beginPath();
            sampled.forEach((pt, idx) => {
              const px = pad + pt.x * inner;
              const py = pad + pt.y * inner;
              if (idx === 0) ctx.moveTo(px, py);
              else ctx.lineTo(px, py);
            });
            ctx.stroke();
          });
          ctx.restore();
        }
      } else if (rawElapsed < decayEnd) {
        setStagePhase((p) => (p === 'converge' ? p : 'converge'));
        const rawT = (rawElapsed - wholeDur) / Math.max(1, decayDur);
        const convP = Math.max(0, Math.min(1, Math.pow(rawT, 1.25)));
        convergenceData.sampledStrokes.forEach((st) => {
          drawDecayingPillarStroke(ctx, st.points, size, inkRgb, coreRgb, amberRgb, convP, isWash, false);
        });
        drawInwardPillarLightStreams(ctx, convergenceData, size, coreRgb, amberRgb, convP, isWash);
        drawCrystallizedCornerMark(ctx, convergenceData, cornerArmSampled, size, coreRgb, amberRgb, convP - 1, isWash);
      } else if (rawElapsed < lockEnd) {
        setStagePhase((p) => (p === 'lock' ? p : 'lock'));
        const lt = (rawElapsed - decayEnd) / Math.max(1, lockDur);
        convergenceData.sampledStrokes.forEach((st) => {
          drawDecayingPillarStroke(ctx, st.points, size, inkRgb, coreRgb, amberRgb, 1, isWash, false);
        });
        drawCrystallizedCornerMark(ctx, convergenceData, cornerArmSampled, size, coreRgb, amberRgb, lt, isWash);
      } else {
        setStagePhase((p) => (p === 'hold' ? p : 'hold'));
        const holdSec = (rawElapsed - lockEnd) / 1000;
        convergenceData.sampledStrokes.forEach((st) => {
          drawDecayingPillarStroke(ctx, st.points, size, inkRgb, coreRgb, amberRgb, 1, isWash, false);
        });
        drawCrystallizedCornerMark(
          ctx,
          convergenceData,
          cornerArmSampled,
          size,
          coreRgb,
          amberRgb,
          1.1 + holdSec,
          isWash
        );
      }

      // Top-left label showing A2 placement + original focal geometry
      ctx.save();
      ctx.fillStyle = `rgba(${coreRgb}, 0.92)`;
      ctx.font = '700 11px "JetBrains Mono", "Noto Serif SC", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      const titleSuffix =
        currentItem.info.affinity === 'ergo_migrated'
          ? `自 ${currentItem.morphKey.toUpperCase()} 優遷入 ${selectedKey.toUpperCase()}`
          : `${selectedKey.toUpperCase()} 鍵定形 · ${convergenceData.shapeLabel}`;
      ctx.fillText(titleSuffix, size * 0.11, size * 0.105);
      ctx.restore();

      // Seal stamp
      ctx.save();
      const sx = size - 42;
      const sy = size - 54;
      ctx.strokeStyle = `rgba(${coreRgb}, 0.72)`;
      ctx.lineWidth = 1.4;
      ctx.strokeRect(sx, sy, 22, 34);
      ctx.fillStyle = `rgba(${coreRgb}, 0.86)`;
      ctx.font = '700 12px "Noto Serif SC", serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(currentItem.morphSpec.sealText[0], sx + 11, sy + 10);
      ctx.fillText(currentItem.morphSpec.sealText[1], sx + 11, sy + 24);
      ctx.restore();

      if (isPlaying) rafId = window.requestAnimationFrame(drawConverge);
    };

    rafId = window.requestAnimationFrame(drawConverge);
    return () => window.cancelAnimationFrame(rafId);
  }, [
    isWash,
    isPlaying,
    slowMotion,
    replayNonce,
    isBKey,
    bMeta,
    selectedKey,
    keyRadicals,
    currentItem,
    convergenceData,
  ]);

  const motorVec = KEY_MOTOR_VECTORS[selectedKey];
  const fingerInfo = motorVec ? EIGHT_FINGERS.find((f) => f.id === motorVec.fingerId) ?? null : null;
  const gesture = CALLIGRAPHY_GESTURE_BY_KEY.get(selectedKey);

  const cycleAKey = (dir: -1 | 1) => {
    const idx = SOMATIC_A2_KEYS_A.indexOf(selectedKey as (typeof SOMATIC_A2_KEYS_A)[number]);
    const base = idx >= 0 ? idx : 0;
    const next = SOMATIC_A2_KEYS_A[(base + dir + SOMATIC_A2_KEYS_A.length) % SOMATIC_A2_KEYS_A.length];
    synth.playClick();
    onSelectKey(next);
  };

  return (
    <div className="space-y-4 wash-enter">
      {/* Compact 25-Key Switcher Deck */}
      <section className="rounded-xl border border-[var(--dojo-border)] bg-[var(--dojo-surface)] p-3 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="font-semibold text-[var(--dojo-text-bright)]">
            {t('25 鍵焦點演化與拍尾收勢劇院')}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {!isBKey && (
              <div className="inline-flex items-center p-0.5 rounded-lg border border-[var(--dojo-border)] bg-[var(--dojo-surface-inset)]">
                {(
                  [
                    { id: 'all', label: '本鍵全示範' },
                    { id: 'focal', label: '原焦點群' },
                    { id: 'migrated', label: '跨手優遷根' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => {
                      synth.playClick();
                      setFilterMode(f.id);
                    }}
                    className={`px-2 py-1 text-[11px] rounded-md whitespace-nowrap cursor-pointer transition-colors ${
                      filterMode === f.id
                        ? 'bg-[var(--dojo-surface-2)] text-[var(--dojo-ochre)] font-semibold'
                        : 'text-[var(--dojo-text-sub)] hover:text-[var(--dojo-text)]'
                    }`}
                  >
                    {t(f.label)}
                  </button>
                ))}
              </div>
            )}
            <button
              type="button"
              onClick={() => {
                synth.playClick();
                setSlowMotion((s) => !s);
              }}
              className={`px-2.5 py-1 text-[11px] rounded-lg border whitespace-nowrap cursor-pointer transition-colors ${
                slowMotion
                  ? 'border-[var(--dojo-ochre)] bg-[var(--dojo-ochre-wash)]/75 text-[var(--dojo-ochre)] font-semibold'
                  : 'border-[var(--dojo-border)] bg-[var(--dojo-surface-inset)] text-[var(--dojo-text-sub)]'
              }`}
            >
              {t(slowMotion ? '慢速細看 (1.8×)' : '標準節奏')}
            </button>
            <button
              type="button"
              onClick={() => {
                synth.playClick();
                setIsPlaying((p) => !p);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] rounded-lg border border-[var(--dojo-border)] bg-[var(--dojo-surface-inset)] hover:bg-[var(--dojo-surface-2)] text-[var(--dojo-text-bright)] cursor-pointer whitespace-nowrap"
            >
              {isPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
              <span>{t(isPlaying ? '暫停' : '播放')}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                synth.playClick();
                setReplayNonce((n) => n + 1);
              }}
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] rounded-lg border border-[var(--dojo-border)] bg-[var(--dojo-surface-inset)] hover:bg-[var(--dojo-surface-2)] text-[var(--dojo-text-sub)] cursor-pointer"
              title={t('重播目前演化動畫')}
            >
              <RotateCcw className="w-3 h-3" />
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-1">
          {KEYBOARD_ROWS.map((row, rIdx) => (
            <div
              key={rIdx}
              className={`flex items-center justify-center gap-1 ${rIdx === 1 ? 'pl-3' : rIdx === 2 ? 'pl-7' : ''}`}
            >
              {row.map((k) => {
                if (k === 'z') {
                  return (
                    <span
                      key={k}
                      className="w-9 sm:w-11 h-8 rounded border border-[var(--dojo-border)] bg-[var(--dojo-surface-inset)] opacity-35 flex items-center justify-center font-mono-tabular text-[10px] text-[var(--dojo-text-muted)]"
                    >
                      Z
                    </span>
                  );
                }
                const isSelected = selectedKey === k;
                const isB = SOMATIC_A2_KEYS_B_SET.has(k);
                const topRoot = getSomaticA2RadicalsByKey(k)[0];
                return (
                  <button
                    key={k}
                    type="button"
                    onClick={() => {
                      synth.playClick();
                      onSelectKey(k);
                      if (topRoot) speech.speakGlyph(topRoot.root);
                    }}
                    className={`w-9 sm:w-11 h-8 rounded border flex items-center justify-center gap-0.5 font-mono-tabular text-[11px] cursor-pointer transition-colors ${
                      isSelected
                        ? isB
                          ? 'border-[var(--dojo-ochre)] bg-[var(--dojo-ochre-wash)] text-[var(--dojo-ochre)] font-bold'
                          : 'border-[var(--dojo-pine)] bg-[var(--dojo-pine-wash)] text-[var(--dojo-pine-text)] font-bold'
                        : isB
                          ? 'border-[var(--dojo-ochre)]/35 bg-[var(--dojo-surface-inset)] text-[var(--dojo-ochre)] hover:border-[var(--dojo-ochre)]'
                          : 'border-[var(--dojo-border)] bg-[var(--dojo-surface-inset)] text-[var(--dojo-text-sub)] hover:text-[var(--dojo-text-bright)]'
                    }`}
                  >
                    <span>{k.toUpperCase()}</span>
                    {!isB && topRoot && (
                      <span className="hidden sm:inline text-xs font-display opacity-85">
                        <RadicalSymbol glyph={topRoot.root} />
                      </span>
                    )}
                    {isB && SOMATIC_A2_B_META[k] && (
                      <span className="hidden sm:inline text-[11px] font-display opacity-90">
                        {SOMATIC_A2_B_META[k].ultraShortChar}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </section>

      {/* Main Theater Stage: Left Canvas + Right Telemetry */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 bg-[var(--dojo-surface)] border border-[var(--dojo-border)] rounded-xl p-4 sm:p-5">
        {/* Left: 400x400 Xuan Paper Canvas */}
        <div className="lg:col-span-5 flex flex-col items-center justify-between gap-3 bg-[var(--dojo-surface-inset)] rounded-xl border border-[var(--dojo-border)] p-4">
          {/* 3-Stage Phase Indicator */}
          <div className="w-full flex items-center justify-between text-[11px] font-mono-tabular">
            {(
              isBKey
                ? [
                    { id: 'whole', label: '① 起勢預備' },
                    { id: 'converge', label: '② 拍尾匯聚' },
                    { id: 'lock', label: '③ 定界上屏' },
                  ]
                : [
                    { id: 'whole', label: '① 整字顯形' },
                    { id: 'converge', label: '② 筆勢收斂' },
                    { id: 'lock', label: '③ 焦點定錨' },
                  ]
            ).map((st) => {
              const active =
                stagePhase === st.id || (st.id === 'lock' && stagePhase === 'hold');
              return (
                <span
                  key={st.id}
                  className={
                    active
                      ? 'text-[var(--dojo-crimson-text)] font-bold'
                      : 'text-[var(--dojo-text-muted)]'
                  }
                >
                  {t(st.label)}
                </span>
              );
            })}
          </div>

          <canvas
            ref={canvasRef}
            className="w-full max-w-[380px] aspect-square rounded-xl border border-[var(--dojo-border)] shadow-sm"
          />

          {/* Exemplar Prev / Next Pager */}
          {!isBKey && morphQueue.length > 0 && currentItem ? (
            <div className="w-full flex items-center justify-between gap-2 text-xs">
              <button
                type="button"
                onClick={() => {
                  synth.playClick();
                  setNodeIndex((i) => (i - 1 + morphQueue.length) % morphQueue.length);
                  setReplayNonce((n) => n + 1);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--dojo-border)] bg-[var(--dojo-surface)] hover:bg-[var(--dojo-surface-2)] cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>{t('上一字根')}</span>
              </button>
              <span className="font-mono-tabular text-[var(--dojo-text-sub)]">
                {(nodeIndex % morphQueue.length) + 1} / {morphQueue.length}
              </span>
              <button
                type="button"
                onClick={() => {
                  synth.playClick();
                  setNodeIndex((i) => (i + 1) % morphQueue.length);
                  setReplayNonce((n) => n + 1);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--dojo-border)] bg-[var(--dojo-surface)] hover:bg-[var(--dojo-surface-2)] cursor-pointer"
              >
                <span>{t('下一字根')}</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <div className="w-full flex items-center justify-between gap-2 text-xs">
              <button
                type="button"
                onClick={() => cycleAKey(-1)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--dojo-border)] bg-[var(--dojo-surface)] hover:bg-[var(--dojo-surface-2)] cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>{t('上一個 A 鍵')}</span>
              </button>
              <span className="text-[var(--dojo-text-muted)] font-mono-tabular">
                {t('純拍尾收勢鍵')}
              </span>
              <button
                type="button"
                onClick={() => cycleAKey(1)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--dojo-border)] bg-[var(--dojo-surface)] hover:bg-[var(--dojo-surface-2)] cursor-pointer"
              >
                <span>{t('下一個 A 鍵')}</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Right: Hand Reach Diagram + A2 Morph Insight + Key Exemplars */}
        <div className="lg:col-span-7 flex flex-col justify-between gap-3">
          {/* Top Telemetry Strip */}
          <div className="rounded-xl border border-[var(--dojo-border)] bg-[var(--dojo-surface-inset)] p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1.5 flex-1 min-w-[220px]">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono-tabular text-lg font-bold text-[var(--dojo-ochre)]">
                  {selectedKey.toUpperCase()}
                </span>
                <span className="text-sm font-bold text-[var(--dojo-text-bright)]">
                  {isBKey && bMeta
                    ? `${t(bMeta.reachLabel)} · ${t('一簡「')}${bMeta.ultraShortChar}${t('」')}`
                    : gesture
                      ? `${gesture.topoSymbol} ${t(gesture.techniqueName)}`
                      : ''}
                </span>
                {fingerInfo && (
                  <span className="text-xs text-[var(--dojo-text-sub)] font-mono-tabular">
                    · {t(fingerInfo.fullLabel)}
                  </span>
                )}
              </div>

              <p className="text-xs leading-relaxed text-[var(--dojo-text-sub)]">
                {isBKey && bMeta
                  ? t(
                      `${bMeta.somaticCue}。在肌流 A2 中，5 個 B 鍵完全剝離拼音聲韻負擔，專門負責「拍尾截斷」——只要打到 B 鍵即自動上屏，不需按空格。`
                    )
                  : gesture
                    ? t(
                        `焦點形狀特徵「${gesture.topoBrief}」。本鍵承載 ${keyRadicals.length} 個活躍字根（其中多數字根沿用或鄰軸承接此空間手感，少數高頻根自鄰鍵跨手遷入以消除同指連擊）。`
                      )
                    : ''}
              </p>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                {onOpenPalace && (
                  <button
                    type="button"
                    onClick={() => {
                      synth.playClick();
                      onOpenPalace(selectedKey);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-lg border border-[var(--dojo-border)] bg-[var(--dojo-surface)] hover:bg-[var(--dojo-surface-2)] text-[var(--dojo-text-bright)] cursor-pointer"
                  >
                    <Compass className="w-3 h-3 text-[var(--dojo-pine)]" />
                    <span>{t('在記憶宮殿查看本鍵')}</span>
                  </button>
                )}
                {!isBKey && currentItem?.sampleChar && onInspectCharInDecomp && (
                  <button
                    type="button"
                    onClick={() => {
                      synth.playClick();
                      onInspectCharInDecomp(currentItem.sampleChar!);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-lg border border-[var(--dojo-border)] bg-[var(--dojo-surface)] hover:bg-[var(--dojo-surface-2)] text-[var(--dojo-ochre)] cursor-pointer"
                  >
                    <Eye className="w-3 h-3" />
                    <span>{t(`看「${currentItem.sampleChar}」彩墨拆解`)}</span>
                  </button>
                )}
              </div>
            </div>

            <SomaticHandReachSvg
              targetKey={selectedKey}
              isWash={isWash}
              phase={stagePhase}
            />
          </div>

          {/* Active Radical Evolution Details */}
          {!isBKey && currentItem ? (
            <div className="rounded-xl border border-[var(--dojo-border)] bg-[var(--dojo-surface-inset)] p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-lg border border-[var(--dojo-border)] bg-[var(--dojo-surface)] flex items-center justify-center font-display text-2xl font-bold text-[var(--dojo-text-bright)]">
                    <RadicalSymbol glyph={currentItem.info.root} />
                  </div>
                  <div>
                    <div className="text-sm font-bold text-[var(--dojo-text-bright)]">
                      {t(currentItem.node.title)}
                    </div>
                    <div className="text-xs text-[var(--dojo-text-sub)] font-mono-tabular">
                      {t('A2 三鍵')}: <strong className="text-[var(--dojo-ochre)]">{currentItem.info.code}</strong>
                      {' · '}
                      {t('靈明原碼')}: {LINGMING_ROOT_MAP.get(currentItem.info.root)?.ma ?? currentItem.node.code}
                      {' · '}
                      {currentItem.info.affinity === 'ergo_migrated'
                        ? t(`跨手優遷（自 ${currentItem.morphKey.toUpperCase()} → ${selectedKey.toUpperCase()}）`)
                        : currentItem.info.affinity === 'near_axis'
                          ? t(`中指軸鄰位平滑（自 ${currentItem.morphKey.toUpperCase()} → ${selectedKey.toUpperCase()}）`)
                          : t('焦點原位鎖定')}
                    </div>
                  </div>
                </div>
              </div>
              <p className="text-xs leading-relaxed text-[var(--dojo-text-sub)]">
                {t(currentItem.node.insight)}
              </p>
            </div>
          ) : isBKey && bMeta ? (
            <div className="rounded-xl border border-[var(--dojo-border)] bg-[var(--dojo-surface-inset)] p-4 space-y-2">
              <div className="text-xs font-semibold text-[var(--dojo-ochre)]">
                {t(`${selectedKey.toUpperCase()} 鍵收勢特徵與常用漢字範例`)}
              </div>
              <p className="text-xs text-[var(--dojo-text-sub)] leading-relaxed">
                {t('凡單根、雙根、三根字的最後一根落於此鍵時，系統在第四鍵（或單根第三鍵）即刻完成「音律邊界鎖定」自動上屏。')}
              </p>
            </div>
          ) : null}

          {/* Exemplar Queue Grid */}
          <div className="rounded-xl border border-[var(--dojo-border)] bg-[var(--dojo-surface-inset)] p-3.5 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[var(--dojo-text-bright)]">
                {t(isBKey ? `以 ${selectedKey.toUpperCase()} 收尾的高頻字根` : `點擊切換 ${selectedKey.toUpperCase()} 鍵演化示範字根`)}
              </span>
              <span className="font-mono-tabular text-[11px] text-[var(--dojo-text-muted)]">
                {isBKey ? `${Math.min(12, keyRadicals.length)} / ${keyRadicals.length}` : `${morphQueue.length} ${t('個演化節點')}`}
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {isBKey
                ? keyRadicals.slice(0, 12).map((r) => {
                    const lm = encodeLingmingRoots([r.root]);
                    return (
                      <div
                        key={r.root}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[var(--dojo-border)] bg-[var(--dojo-surface)] text-xs"
                        title={`${t('原靈明')}: ${lm.code}`}
                      >
                        <span className="font-display font-bold text-[var(--dojo-text-bright)]">
                          <RadicalSymbol glyph={r.root} />
                        </span>
                        <span className="font-mono-tabular text-[11px] text-[var(--dojo-ochre)]">
                          {r.code}
                        </span>
                      </div>
                    );
                  })
                : morphQueue.map((item, idx) => {
                    const active = idx === (nodeIndex % Math.max(1, morphQueue.length));
                    const migrated = item.info.affinity === 'ergo_migrated';
                    return (
                      <button
                        key={item.info.root}
                        type="button"
                        onClick={() => {
                          synth.playClick();
                          setNodeIndex(idx);
                          setReplayNonce((n) => n + 1);
                          speech.speakGlyph(item.info.root);
                        }}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs cursor-pointer transition-colors ${
                          active
                            ? 'border-[var(--dojo-crimson)] bg-[var(--dojo-crimson-wash)]/75 text-[var(--dojo-text-bright)] font-semibold'
                            : 'border-[var(--dojo-border)] bg-[var(--dojo-surface)] hover:bg-[var(--dojo-surface-2)] text-[var(--dojo-text)]'
                        }`}
                      >
                        <span className="font-display text-sm font-bold">
                          <RadicalSymbol glyph={item.info.root} />
                        </span>
                        <span className="font-mono-tabular text-[11px] text-[var(--dojo-text-sub)]">
                          {item.info.code}
                        </span>
                        <span
                          className={`text-[10px] ${
                            migrated ? 'text-[var(--dojo-ochre)]' : 'text-[var(--dojo-pine-text)]'
                          }`}
                        >
                          {migrated ? '↗' : '●'}
                        </span>
                      </button>
                    );
                  })}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
