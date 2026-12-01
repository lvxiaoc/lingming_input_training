import React from 'react';
import {
  SymbolPalaceChamberModel,
  SymbolPalaceStep,
} from '../data/symbolPalace';
import { PdfStrokeTier } from '../data/palacePdfData';
import { PDF_TIER_COLORS } from './StrokeCloudStage';
import {
  resolveCloudStepFocal,
  TopologyFocalSvgOverlay,
} from './TopologyFocalSvgOverlay';

interface SymbolPalaceSvgProps {
  model: SymbolPalaceChamberModel;
  isWash: boolean;
  /** Interactive trainer props (omit for static atlas card rendering) */
  activeNodeId?: string | null;
  completedIds?: Set<string>;
  roundDone?: boolean;
  errorFlash?: boolean;
  shouldBreatheCentered?: boolean;
  showTopoFocus?: boolean;
  showStrokeFlow?: boolean;
  showFingerVector?: boolean;
  showCodes?: boolean;
  compact?: boolean;
  onStepClick?: (step: SymbolPalaceStep) => void;
  className?: string;
}

// Identical calm celadon/jade ink palette to PalaceCloudTrainer (基本雲圖) on Xuan paper
const WASH_TIER_COLORS: Record<PdfStrokeTier, string> = {
  primary: '#2A3330',
  var_primary: '#5C8A28',
  rank2_5: '#3D9C8C',
  var_2_5: '#4AA896',
  rank6_9: '#59A8B8',
  var_6_9: '#5D8CB8',
  rest: '#8F6A5E',
};

function renderArrowHeadPath(
  tipX: number,
  tipY: number,
  ux: number,
  uy: number,
  size: number
): string {
  const px = -uy;
  const py = ux;
  const bx = tipX - ux * size;
  const by = tipY - uy * size;
  const lx = bx + px * (size * 0.56);
  const ly = by + py * (size * 0.56);
  const rx = bx - px * (size * 0.56);
  const ry = by - py * (size * 0.56);
  return `M${lx.toFixed(2)} ${ly.toFixed(2)} L${tipX.toFixed(2)} ${tipY.toFixed(2)} L${rx.toFixed(2)} ${ry.toFixed(2)}`;
}

export const SymbolPalaceSvg: React.FC<SymbolPalaceSvgProps> = ({
  model,
  isWash,
  activeNodeId = null,
  completedIds,
  roundDone = false,
  errorFlash = false,
  shouldBreatheCentered = false,
  showTopoFocus = false,
  showStrokeFlow = false,
  showFingerVector = false,
  showCodes = false,
  compact = false,
  onStepClick,
  className = 'w-full h-full overflow-visible',
}) => {
  const { spec, svgPaths, terminalTangent, steps } = model;
  const uid = `sympal_${spec.key}_${compact ? 'c' : 'f'}`;

  // Exact same calm ink silhouette & jade/celadon visual language as PalaceCloudTrainer (基本雲圖)
  const monumentInk = isWash ? '#2E3633' : '#466163';
  const monumentOpacity = roundDone
    ? isWash
      ? 0.24
      : 0.36
    : isWash
      ? 0.24
      : 0.34;
  // Restrained warm clay-ink for T/Y kinetic thrust pillar to contrast calmly with the cool slate resistance wall
  const thrustInk = isWash ? '#9A5442' : '#A46453';
  const thrustOpacity = roundDone
    ? isWash
      ? 0.32
      : 0.44
    : isWash
      ? 0.34
      : 0.46;
  const activeJade = isWash ? '#0D7A67' : '#43E8B0';
  const activeGlowColor = errorFlash
    ? isWash
      ? '#B83B2A'
      : '#EE6B5A'
    : activeJade;
  const doneTint = isWash ? '#2E8B78' : '#32A884';
  const topoFocalColor = isWash ? '#C43125' : '#FF6B57';
  const topoHaloColor = isWash ? '#F2F6F4' : '#0A1019';
  const cushionBg = isWash ? '#F2F6F4' : '#0A1019';

  const isInteractive = Boolean(onStepClick || activeNodeId !== null);
  const strokeW = compact ? 7.8 : 8.4;

  // Subtle frequency sequence trail path (shown only when showStrokeFlow is enabled)
  const flowTrailPath =
    showStrokeFlow && steps.length > 1
      ? steps
          .map((s, idx) => `${idx === 0 ? 'M' : 'L'}${s.cx.toFixed(2)} ${s.cy.toFixed(2)}`)
          .join(' ')
      : '';

  return (
    <svg
      viewBox="0 0 100 100"
      className={className}
      role="img"
      aria-label={`${spec.key.toUpperCase()} ${spec.symbol} ${spec.name} 焦形記憶宮殿`}
    >
      <defs>
        {/* Identical calm celadon mist halo to PalaceCloudTrainer */}
        <radialGradient id={`${uid}_aura`} cx="50%" cy="50%" r="52%">
          <stop
            offset="0%"
            stopColor={isWash ? '#2F7D6E' : '#2FA88B'}
            stopOpacity={isWash ? '0.10' : '0.11'}
          />
          <stop
            offset="55%"
            stopColor={isWash ? '#559187' : '#162F38'}
            stopOpacity={isWash ? '0.04' : '0.04'}
          />
          <stop
            offset="100%"
            stopColor={isWash ? '#F4F5F2' : '#090D14'}
            stopOpacity="0"
          />
        </radialGradient>

        {/* Soft local cushion used ONLY behind the active target radical */}
        <radialGradient id={`${uid}_cushion`} cx="50%" cy="50%" r="50%">
          <stop
            offset="0%"
            stopColor={cushionBg}
            stopOpacity={isWash ? '0.86' : '0.78'}
          />
          <stop
            offset="58%"
            stopColor={cushionBg}
            stopOpacity={isWash ? '0.45' : '0.34'}
          />
          <stop offset="100%" stopColor={cushionBg} stopOpacity="0" />
        </radialGradient>

        {!compact && (
          <filter id={`${uid}_glow`} x="-45%" y="-45%" width="190%" height="190%">
            <feGaussianBlur stdDeviation={isWash ? '0.65' : '1.05'} result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        )}
      </defs>

      {/* Ambient Palace Aura */}
      <circle cx="50" cy="50" r="56" fill={`url(#${uid}_aura)`} />

      {/* ==================== MONUMENTAL STANDARDIZED FOCAL SYMBOL (Calm Unified Ink Silhouette) ==================== */}
      <g className="pointer-events-none">
        {svgPaths.map((d, idx) => {
          const isThrustPillar = spec.accentStrokeIndex === idx;
          return (
            <path
              key={`spine_${idx}`}
              d={d}
              fill="none"
              stroke={isThrustPillar ? thrustInk : monumentInk}
              strokeOpacity={isThrustPillar ? thrustOpacity : monumentOpacity}
              strokeWidth={strokeW}
              strokeLinecap="round"
              strokeLinejoin="round"
              shapeRendering="geometricPrecision"
            />
          );
        })}

        {/* Terminal arrowhead for directional symbols (B ↘, N ↙, V ↓) */}
        {spec.terminalArrow && terminalTangent && (
          <path
            d={renderArrowHeadPath(
              terminalTangent.tip.x,
              terminalTangent.tip.y,
              terminalTangent.ux,
              terminalTangent.uy,
              compact ? 8.0 : 8.4
            )}
            fill="none"
            stroke={monumentInk}
            strokeOpacity={monumentOpacity}
            strokeWidth={strokeW * 0.74}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {/* Flanking ink beads for V (·↓· 悬针分流) */}
        {spec.accentBeads?.map((b, idx) => (
          <circle
            key={`bead_${idx}`}
            cx={b.x}
            cy={b.y}
            r={compact ? 3.2 : 3.4}
            fill={monumentInk}
            fillOpacity={monumentOpacity}
          />
        ))}

        {/* Subtle secondary upward micro-trough for J (向 / 倒同) */}
        {spec.secondaryTrough && spec.secondaryTrough.length >= 2 && (
          <path
            d={spec.secondaryTrough
              .map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x} ${p.y}`)
              .join(' ')}
            fill="none"
            stroke={monumentInk}
            strokeOpacity={monumentOpacity * 0.78}
            strokeWidth={compact ? 2.4 : 2.6}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
      </g>

      {/* Optional Finger-Movement Vector (OFF by default on Zen stage; toggleable inside Atlas modal) */}
      {showFingerVector && spec.vectorArrow && (() => {
        const { from, to } = spec.vectorArrow;
        const dx = to.x - from.x;
        const dy = to.y - from.y;
        const len = Math.hypot(dx, dy) || 1;
        const ux = dx / len;
        const uy = dy / len;
        return (
          <g className="pointer-events-none" opacity={isWash ? 0.34 : 0.38}>
            <line
              x1={from.x}
              y1={from.y}
              x2={to.x}
              y2={to.y}
              stroke={monumentInk}
              strokeWidth={compact ? 0.95 : 0.8}
              strokeDasharray="2.2 1.8"
              strokeLinecap="round"
            />
            <path
              d={renderArrowHeadPath(to.x, to.y, ux, uy, compact ? 3.6 : 3.2)}
              fill="none"
              stroke={monumentInk}
              strokeWidth={compact ? 1.05 : 0.85}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        );
      })()}

      {/* Optional Frequency Sequence Guiding Wire */}
      {flowTrailPath && (
        <path
          d={flowTrailPath}
          fill="none"
          stroke={isWash ? '#2E8B78' : '#43E8B0'}
          strokeWidth={0.45}
          strokeDasharray="1.8 2.2"
          strokeOpacity={isWash ? 0.42 : 0.38}
          className="pointer-events-none"
        />
      )}

      {/* ==================== FREQUENCY-ORDERED RADICALS HUGGING SYMBOL SILHOUETTE ==================== */}
      {steps.map((step) => {
        const isActive = isInteractive && !roundDone && activeNodeId === step.nodeId;
        const isDone = Boolean(completedIds?.has(step.nodeId));
        const nodeBreathes = isActive && shouldBreatheCentered;

        const baseSize = compact ? step.glyphSize * 1.12 : step.glyphSize;
        const fontSize = baseSize * (isActive ? 1.42 : 1);

        const tierColor = isWash
          ? WASH_TIER_COLORS[step.tier]
          : PDF_TIER_COLORS[step.tier];

        const fill = isActive
          ? activeGlowColor
          : isDone
            ? doneTint
            : tierColor;

        const opacity = !isInteractive
          ? step.symbolFreqTier === 'high'
            ? isWash
              ? 0.92
              : 0.86
            : step.symbolFreqTier === 'mid'
              ? isWash
                ? 0.82
                : 0.72
              : isWash
                ? 0.72
                : 0.62
          : roundDone
            ? 0.85
            : isActive
              ? 1
              : isDone
                ? isWash
                  ? 0.44
                  : 0.36
                : step.symbolFreqTier === 'high'
                  ? isWash
                    ? 0.78
                    : 0.62
                  : isWash
                    ? 0.68
                    : 0.48;

        const stepFocal =
          !compact && showTopoFocus
            ? resolveCloudStepFocal(spec.key, step.char, step.parentChar, step.ma)
            : null;
        const focalHalf = Math.max(2.6, fontSize * 0.52);

        return (
          <g
            key={step.nodeId}
            transform={`translate(${step.cx.toFixed(2)} ${step.cy.toFixed(2)})`}
            onClick={onStepClick ? () => onStepClick(step) : undefined}
            className={onStepClick ? 'cursor-pointer' : undefined}
          >
            {/* Invisible comfortable tap/click target */}
            <circle cx={0} cy={0} r={Math.max(4.6, fontSize * 0.78)} fill="transparent" />

            {/* Soft cushion ONLY on the active radical (identical to 基本雲圖) */}
            {isActive && (
              <circle
                key={nodeBreathes ? `cush_${step.nodeId}` : `cush_static_${step.nodeId}`}
                cx={0}
                cy={0}
                r={Math.max(6.8, fontSize * 1.05)}
                fill={`url(#${uid}_cushion)`}
                className={nodeBreathes ? 'palace-cushion-breathe' : undefined}
              />
            )}

            {nodeBreathes && (
              <circle
                key={`ring_${step.nodeId}`}
                cx={0}
                cy={0}
                r={Math.max(5.4, fontSize * 0.84)}
                fill="none"
                stroke={showTopoFocus ? topoFocalColor : activeGlowColor}
                strokeWidth="0.32"
                className="palace-breath-ring pointer-events-none"
              />
            )}

            <g
              key={nodeBreathes ? `breathe_${step.nodeId}` : `still_${step.nodeId}`}
              className={nodeBreathes ? 'palace-radical-breathe' : undefined}
            >
              <text
                x={0}
                y={fontSize * 0.34}
                textAnchor="middle"
                fontSize={fontSize}
                fontWeight={isActive || step.freqIndex === 0 ? 600 : 500}
                fontFamily="'Noto Serif SC', 'Noto Serif TC', 'Songti SC', serif"
                fill={fill}
                fillOpacity={showTopoFocus ? opacity * (isActive ? 0.56 : 0.62) : opacity}
                filter={!compact && isActive && !showTopoFocus ? `url(#${uid}_glow)` : undefined}
                style={{ transition: 'font-size 220ms ease, fill 220ms ease, fill-opacity 220ms ease' }}
              >
                {step.char}
              </text>

              {/* Optional mini Lingming code label (for Atlas study / print mode) */}
              {showCodes && (
                <text
                  x={0}
                  y={fontSize * 0.34 + (compact ? 3.3 : 3.0)}
                  textAnchor="middle"
                  fontSize={compact ? 2.45 : 2.15}
                  fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                  fontWeight={600}
                  fill={isWash ? '#55625E' : '#8A9BB0'}
                  fillOpacity={0.82}
                >
                  {step.ma.toUpperCase()}
                </text>
              )}

              {/* Optional topological focal shape overlay */}
              {!compact && showTopoFocus && stepFocal && (
                <TopologyFocalSvgOverlay
                  focal={stepFocal}
                  targetRect={{
                    x: -focalHalf,
                    y: -focalHalf,
                    w: focalHalf * 2,
                    h: focalHalf * 2,
                  }}
                  strokeColor={topoFocalColor}
                  haloColor={topoHaloColor}
                  strokeWidth={isActive ? 0.62 : 0.42}
                  opacity={roundDone ? 0.9 : isActive ? 1 : isDone ? 0.48 : 0.84}
                />
              )}
            </g>
          </g>
        );
      })}
    </svg>
  );
};
