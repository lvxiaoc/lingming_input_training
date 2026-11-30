import React from 'react';
import {
  SymbolFreqTier,
  SymbolPalaceChamberModel,
  SymbolPalaceStep,
} from '../data/symbolPalace';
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

const DARK_FREQ_COLORS: Record<SymbolFreqTier, string> = {
  high: '#EEF6F2',
  mid: '#7ED2C6',
  low: '#B99F84',
};

const WASH_FREQ_COLORS: Record<SymbolFreqTier, string> = {
  high: '#1D2926',
  mid: '#237A6E',
  low: '#8B6854',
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
  showFingerVector = true,
  showCodes = false,
  compact = false,
  onStepClick,
  className = 'w-full h-full overflow-visible',
}) => {
  const { spec, cluster, svgPaths, startPoint, terminalTangent, steps } = model;
  const uid = `sympal_${spec.key}_${compact ? 'c' : 'f'}`;

  const spineAccent = isWash ? cluster.washAccentHex : cluster.accentHex;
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
  const freqPalette = isWash ? WASH_FREQ_COLORS : DARK_FREQ_COLORS;

  const isInteractive = Boolean(onStepClick || activeNodeId !== null);

  // Subtle frequency sequence trail path (shown when showStrokeFlow is enabled)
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
        <radialGradient id={`${uid}_aura`} cx="50%" cy="50%" r="52%">
          <stop
            offset="0%"
            stopColor={spineAccent}
            stopOpacity={isWash ? '0.09' : '0.11'}
          />
          <stop
            offset="58%"
            stopColor={spineAccent}
            stopOpacity={isWash ? '0.03' : '0.04'}
          />
          <stop offset="100%" stopColor={cushionBg} stopOpacity="0" />
        </radialGradient>

        <radialGradient id={`${uid}_cushion`} cx="50%" cy="50%" r="50%">
          <stop
            offset="0%"
            stopColor={cushionBg}
            stopOpacity={isWash ? '0.92' : '0.86'}
          />
          <stop
            offset="62%"
            stopColor={cushionBg}
            stopOpacity={isWash ? '0.52' : '0.44'}
          />
          <stop offset="100%" stopColor={cushionBg} stopOpacity="0" />
        </radialGradient>

        {!compact && (
          <filter id={`${uid}_glow`} x="-45%" y="-45%" width="190%" height="190%">
            <feGaussianBlur stdDeviation={isWash ? '0.6' : '1.0'} result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        )}
      </defs>

      {/* Ambient Cluster-Tinted Mist */}
      <circle cx="50" cy="50" r="54" fill={`url(#${uid}_aura)`} />

      {/* Subtle architectural crosshair (whisper-quiet spatial anchor) */}
      <g
        stroke={isWash ? 'rgba(28,36,33,0.08)' : 'rgba(226,232,240,0.06)'}
        strokeWidth={compact ? 0.35 : 0.25}
        strokeDasharray="1.8 2.4"
        className="pointer-events-none"
      >
        <line x1="50" y1="8" x2="50" y2="92" />
        <line x1="8" y1="50" x2="92" y2="50" />
      </g>

      {/* ==================== MONUMENTAL STANDARDIZED TOPOLOGICAL SYMBOL ==================== */}
      <g className="pointer-events-none">
        {/* Broad translucent calligraphic ink body of the standardized focal symbol */}
        {svgPaths.map((d, idx) => (
          <g key={`spine_${idx}`}>
            <path
              d={d}
              fill="none"
              stroke={spineAccent}
              strokeWidth={compact ? 6.2 : 5.4}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeOpacity={isWash ? 0.17 : 0.22}
            />
            <path
              d={d}
              fill="none"
              stroke={spineAccent}
              strokeWidth={compact ? 1.55 : 1.15}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeOpacity={isWash ? 0.44 : 0.54}
            />
          </g>
        ))}

        {/* Terminal arrowhead for pure directional symbols (B ↘, N ↙, V ↓) */}
        {spec.terminalArrow && terminalTangent && (
          <path
            d={renderArrowHeadPath(
              terminalTangent.tip.x,
              terminalTangent.tip.y,
              terminalTangent.ux,
              terminalTangent.uy,
              compact ? 6.2 : 5.2
            )}
            fill="none"
            stroke={spineAccent}
            strokeWidth={compact ? 1.8 : 1.35}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeOpacity={isWash ? 0.56 : 0.66}
          />
        )}

        {/* Flanking luminous beads for V (·↓· 悬针分流) */}
        {spec.accentBeads?.map((b, idx) => (
          <g key={`bead_${idx}`}>
            <circle
              cx={b.x}
              cy={b.y}
              r={compact ? 4.2 : 3.6}
              fill={spineAccent}
              fillOpacity={isWash ? 0.16 : 0.2}
            />
            <circle
              cx={b.x}
              cy={b.y}
              r={compact ? 1.9 : 1.5}
              fill={spineAccent}
              fillOpacity={isWash ? 0.55 : 0.7}
            />
          </g>
        ))}

        {/* Curved kinetic shield shock-arc for T / Y (右上/左上推墙) */}
        {spec.shockArc && (
          <path
            d={`M${spec.shockArc.start.x} ${spec.shockArc.start.y} Q${spec.shockArc.ctrl.x} ${spec.shockArc.ctrl.y} ${spec.shockArc.end.x} ${spec.shockArc.end.y}`}
            fill="none"
            stroke={spineAccent}
            strokeWidth={compact ? 1.4 : 1.0}
            strokeLinecap="round"
            strokeOpacity={isWash ? 0.48 : 0.58}
          />
        )}

        {/* Secondary unified micro-trough for J (向上小槽 向/倒同) */}
        {spec.secondaryTrough && spec.secondaryTrough.length >= 2 && (
          <path
            d={spec.secondaryTrough
              .map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x} ${p.y}`)
              .join(' ')}
            fill="none"
            stroke={spineAccent}
            strokeWidth={compact ? 1.15 : 0.9}
            strokeDasharray="2.2 1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeOpacity={isWash ? 0.34 : 0.38}
          />
        )}

        {/* Subtle start-of-frequency anchor halo (`起`) */}
        <circle
          cx={startPoint.x}
          cy={startPoint.y}
          r={compact ? 2.5 : 2.1}
          fill="none"
          stroke={spineAccent}
          strokeWidth={compact ? 0.9 : 0.7}
          strokeOpacity={isWash ? 0.5 : 0.6}
        />

        {/* Optional Finger Movement / Muscle-Force Vector Arrow */}
        {showFingerVector && spec.vectorArrow && (() => {
          const { from, to } = spec.vectorArrow;
          const dx = to.x - from.x;
          const dy = to.y - from.y;
          const len = Math.hypot(dx, dy) || 1;
          const ux = dx / len;
          const uy = dy / len;
          return (
            <g opacity={isWash ? 0.42 : 0.46}>
              <line
                x1={from.x}
                y1={from.y}
                x2={to.x}
                y2={to.y}
                stroke={spineAccent}
                strokeWidth={compact ? 0.95 : 0.75}
                strokeDasharray="2.2 1.8"
                strokeLinecap="round"
              />
              <path
                d={renderArrowHeadPath(to.x, to.y, ux, uy, compact ? 3.8 : 3.2)}
                fill="none"
                stroke={spineAccent}
                strokeWidth={compact ? 1.05 : 0.8}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
          );
        })()}
      </g>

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

      {/* ==================== FREQUENCY-ORDERED RADICALS ALONG SYMBOL SPINE ==================== */}
      {steps.map((step) => {
        const isActive = isInteractive && !roundDone && activeNodeId === step.nodeId;
        const isDone = Boolean(completedIds?.has(step.nodeId));
        const nodeBreathes = isActive && shouldBreatheCentered;

        const baseSize = compact ? step.glyphSize * 1.14 : step.glyphSize;
        const fontSize = baseSize * (isActive ? 1.46 : 1);
        const cushionRadius = Math.max(compact ? 4.4 : 4.2, fontSize * 0.72);

        const fill = isActive
          ? activeGlowColor
          : isDone
            ? doneTint
            : freqPalette[step.symbolFreqTier];

        const opacity = !isInteractive
          ? step.symbolFreqTier === 'high'
            ? 0.98
            : step.symbolFreqTier === 'mid'
              ? 0.88
              : 0.76
          : roundDone
            ? 0.9
            : isActive
              ? 1
              : isDone
                ? isWash
                  ? 0.42
                  : 0.35
                : step.symbolFreqTier === 'high'
                  ? isWash
                    ? 0.88
                    : 0.82
                  : step.symbolFreqTier === 'mid'
                    ? isWash
                      ? 0.72
                      : 0.62
                    : isWash
                      ? 0.58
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
            {/* Subtle local ink-paper cushion so each radical stays razor-crisp over the monumental symbol spine */}
            <circle
              cx={0}
              cy={0}
              r={isActive ? Math.max(6.8, fontSize * 1.05) : cushionRadius}
              fill={`url(#${uid}_cushion)`}
              className={nodeBreathes ? 'palace-cushion-breathe' : undefined}
            />

            {nodeBreathes && (
              <circle
                key={`ring_${step.nodeId}`}
                cx={0}
                cy={0}
                r={Math.max(5.4, fontSize * 0.86)}
                fill="none"
                stroke={showTopoFocus ? topoFocalColor : activeGlowColor}
                strokeWidth="0.34"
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
                fontWeight={
                  isActive || step.symbolFreqTier === 'high'
                    ? 700
                    : step.symbolFreqTier === 'mid'
                      ? 600
                      : 500
                }
                fontFamily="'Noto Serif SC', 'Noto Serif TC', 'Songti SC', serif"
                fill={fill}
                fillOpacity={showTopoFocus ? opacity * (isActive ? 0.56 : 0.64) : opacity}
                filter={!compact && isActive && !showTopoFocus ? `url(#${uid}_glow)` : undefined}
                style={{ transition: 'font-size 220ms ease, fill 220ms ease, fill-opacity 220ms ease' }}
              >
                {step.char}
              </text>

              {/* High-frequency #1 subtle ring accent in static atlas view */}
              {!isInteractive && step.freqIndex === 0 && (
                <circle
                  cx={0}
                  cy={0}
                  r={fontSize * 0.62}
                  fill="none"
                  stroke={spineAccent}
                  strokeWidth={compact ? 0.45 : 0.35}
                  strokeOpacity={0.55}
                />
              )}

              {/* Optional mini Lingming code label (for Atlas study / print mode) */}
              {showCodes && (
                <text
                  x={0}
                  y={fontSize * 0.34 + (compact ? 3.5 : 3.2)}
                  textAnchor="middle"
                  fontSize={compact ? 2.55 : 2.25}
                  fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                  fontWeight={600}
                  fill={isWash ? '#55625E' : '#8A9BB0'}
                  fillOpacity={0.85}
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
