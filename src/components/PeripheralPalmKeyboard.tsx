import React, { useEffect, useRef, useState } from 'react';
import { ActiveTargetSnapshot } from '../engine/GameCanvas';
import {
  GhostHandMode,
  GhostHandOverlay,
  useMeasuredKeyPositions,
} from './GhostHandOverlay';

export interface PeripheralStrikeEvent {
  key: string;
  correct: boolean;
  tick: number;
}

interface PeripheralPalmKeyboardProps {
  /** Target snapshot when used inside GameCanvas (Reflex) */
  target?: ActiveTargetSnapshot | null;
  /** Direct target key override when used inside PalmGestureDojo or other stages */
  explicitTargetKey?: string | null;
  /** Optional beat-2 lookahead key on opposite hand */
  lookaheadKey?: string | null;
  /** Optional explicit strike event */
  strikeEvent?: PeripheralStrikeEvent | null;
  /** Optional externally tracked pressed key */
  pressedKey?: string | null;
  /** Translucent hand guidance mode ('guide' | 'reactive' | 'off') */
  ghostHandMode?: GhostHandMode;
  /** Hide even the muted QWERTY letters for pure muscle-gesture mimicry */
  blankKeycaps?: boolean;
  /** Opacity multiplier (0.35..1.2) */
  ghostOpacity?: number;
  /** Show subtle opposite-hand readiness shift */
  showLookahead?: boolean;
  /** Theme flag (Night Ink vs Xuan Paper Wash) */
  isWash: boolean;
  /** Allow mouse/touch clicking on keys (e.g., PalmGestureDojo / Split play) */
  onVirtualKey?: (key: string) => void;
  /** Optional emergency Tab hint key */
  hintKey?: string | null;
  className?: string;
}

const LEFT_ROWS: string[][] = [
  ['q', 'w', 'e', 'r', 't'],
  ['a', 's', 'd', 'f', 'g'],
  ['z', 'x', 'c', 'v', 'b'],
];

const RIGHT_ROWS: string[][] = [
  ['y', 'u', 'i', 'o', 'p'],
  ['h', 'j', 'k', 'l', ';'],
  ['n', 'm', ',', '.', '/'],
];

/**
 * Compact Bottom-Center Peripheral-Gaze Desk Keyboard + Sculpted Translucent Hands.
 *
 * Designed so the learner's central gaze stays calmly on the upper-center glyph
 * while both hands rest compactly together in lower peripheral vision — feeling
 * authentic palm/finger motion and gentle key warmth without looking down.
 */
export const PeripheralPalmKeyboard: React.FC<PeripheralPalmKeyboardProps> = ({
  target = null,
  explicitTargetKey = null,
  lookaheadKey = null,
  strikeEvent = null,
  pressedKey: externalPressedKey = null,
  ghostHandMode = 'guide',
  blankKeycaps = false,
  ghostOpacity = 1,
  showLookahead = true,
  isWash,
  onVirtualKey,
  hintKey = null,
  className = '',
}) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [localPressedKey, setLocalPressedKey] = useState<string | null>(null);
  const [strikeFlash, setStrikeFlash] = useState<PeripheralStrikeEvent | null>(null);

  const pressedKey = externalPressedKey ?? localPressedKey;

  useEffect(() => {
    if (externalPressedKey !== null) return;
    const onDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (/^[a-z;,.\/]$/.test(k)) setLocalPressedKey(k);
    };
    const onUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      setLocalPressedKey((prev) => (prev === k ? null : prev));
    };
    const onBlur = () => setLocalPressedKey(null);
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [externalPressedKey]);

  const effectiveStrikeKey = strikeEvent?.key ?? target?.lastStrikeKey ?? '';
  const effectiveStrikeCorrect = strikeEvent
    ? strikeEvent.correct
    : Boolean(target?.lastStrikeCorrect);
  const effectiveStrikeTick = strikeEvent?.tick ?? target?.lastStrikeTick ?? 0;

  useEffect(() => {
    if (!effectiveStrikeKey || !effectiveStrikeTick) return;
    setStrikeFlash({
      key: effectiveStrikeKey.toLowerCase(),
      correct: effectiveStrikeCorrect,
      tick: effectiveStrikeTick,
    });
    const dur = effectiveStrikeCorrect ? 300 : 380;
    const tid = window.setTimeout(() => {
      setStrikeFlash((prev) => (prev && prev.tick === effectiveStrikeTick ? null : prev));
    }, dur);
    return () => window.clearTimeout(tid);
  }, [effectiveStrikeKey, effectiveStrikeCorrect, effectiveStrikeTick]);

  const resolvedTargetKey =
    explicitTargetKey ??
    target?.nextKey ??
    (hintKey ? hintKey.toLowerCase() : null);
  const resolvedLookaheadKey =
    lookaheadKey ??
    (target && target.code
      ? target.code[target.typed.length + 1]?.toLowerCase() ?? null
      : null);

  const measuredGeo = useMeasuredKeyPositions(
    stageRef,
    '[data-peripheral-key]',
    ghostHandMode !== 'off',
    [blankKeycaps]
  );

  const renderKey = (k: string) => {
    const isPunct = k === ';' || k === ',' || k === '.' || k === '/';
    const isDisabled = k === 'z' || isPunct;
    const isHome = k === 'f' || k === 'j';
    const isPressed = pressedKey === k;
    const isHitCorrect = Boolean(strikeFlash && strikeFlash.key === k && strikeFlash.correct);
    const isHitWrong = Boolean(strikeFlash && strikeFlash.key === k && !strikeFlash.correct);
    const isTarget =
      !isDisabled &&
      (ghostHandMode === 'guide' && resolvedTargetKey === k ||
        Boolean(target?.tabHintActive && target.nextKey === k) ||
        (hintKey && hintKey.toLowerCase() === k));

    const bgColor = isWash
      ? isHitWrong
        ? 'rgba(158, 42, 34, 0.14)'
        : isHitCorrect
          ? 'rgba(24, 24, 23, 0.12)'
          : isTarget
            ? 'rgba(140, 78, 50, 0.10)'
            : isPressed
              ? 'rgba(20, 20, 18, 0.10)'
              : 'rgba(248, 246, 240, 0.42)'
      : isHitWrong
        ? 'rgba(224, 91, 75, 0.20)'
        : isHitCorrect
          ? 'rgba(122, 215, 182, 0.14)'
          : isTarget
            ? 'rgba(235, 195, 120, 0.12)'
            : isPressed
              ? 'rgba(255, 255, 255, 0.08)'
              : 'rgba(255, 255, 255, 0.025)';

    const borderColor = isWash
      ? isHitWrong
        ? 'rgba(158, 42, 34, 0.42)'
        : isTarget
          ? 'rgba(140, 78, 50, 0.36)'
          : 'rgba(20, 20, 18, 0.11)'
      : isHitWrong
        ? 'rgba(224, 91, 75, 0.48)'
        : isHitCorrect
          ? 'rgba(122, 215, 182, 0.36)'
          : isTarget
            ? 'rgba(235, 195, 120, 0.34)'
            : 'rgba(255, 255, 255, 0.075)';

    const boxShadow = isWash
      ? isTarget
        ? '0 0 14px rgba(140, 78, 50, 0.16), inset 0 1px 0 rgba(255,255,255,0.45)'
        : 'inset 0 1px 0 rgba(255,255,255,0.35)'
      : isHitWrong
        ? '0 0 18px rgba(224, 91, 75, 0.25)'
        : isTarget
          ? '0 0 18px rgba(235, 195, 120, 0.16), inset 0 1px 0 rgba(255,255,255,0.08)'
          : 'inset 0 1px 0 rgba(255,255,255,0.04)';

    const InteractiveTag = onVirtualKey && !isDisabled ? 'button' : 'div';

    return (
      <InteractiveTag
        key={k}
        {...(onVirtualKey && !isDisabled
          ? {
              type: 'button' as const,
              onMouseDown: (e: React.MouseEvent) => {
                e.preventDefault();
                onVirtualKey(k);
              },
              'aria-label': k.toUpperCase(),
            }
          : {})}
        data-peripheral-key={k}
        className={`relative flex flex-col items-center justify-center rounded-lg border select-none transition-all duration-150 ${
          onVirtualKey && !isDisabled ? 'pointer-events-auto cursor-pointer' : 'pointer-events-none'
        } ${isPressed ? 'translate-y-[1.5px]' : ''}`}
        style={{
          width: 'clamp(36px, 4.1vw, 52px)',
          height: 'clamp(34px, 4.4vh, 46px)',
          backgroundColor: bgColor,
          borderColor,
          boxShadow,
          opacity: isDisabled ? 0.42 : 1,
        }}
      >
        {/* Whisper-quiet Latin label (completely hidden in blankKeycaps mode) */}
        <span
          className={`font-mono-tabular text-[11px] font-medium leading-none transition-opacity duration-200 ${
            blankKeycaps ? 'opacity-0' : ''
          } ${
            isWash
              ? isTarget
                ? 'text-[#6A361F]/80'
                : 'text-[#181817]/38'
              : isTarget
                ? 'text-[#F5DBA4]/85'
                : 'text-white/28'
          }`}
        >
          {k.toUpperCase()}
        </span>

        {/* Subtle tactile F / J homing ridge */}
        {isHome && (
          <span
            className={`mt-1 block w-2.5 h-[1.5px] rounded-full transition-colors ${
              isWash
                ? isTarget
                  ? 'bg-[#8C4E32]/75'
                  : 'bg-[#181817]/30'
                : isTarget
                  ? 'bg-[#EBC378]/85'
                  : 'bg-[#D89B3C]/45'
            }`}
          />
        )}
      </InteractiveTag>
    );
  };

  const leftRowOffsets = ['pr-0', 'pr-2 sm:pr-3', 'pr-4 sm:pr-5'];
  const rightRowOffsets = ['pl-0', 'pl-2 sm:pl-3', 'pl-4 sm:pl-5'];

  return (
    <div
      className={`pointer-events-none absolute inset-x-0 bottom-0 flex flex-col items-center justify-end overflow-hidden select-none ${className}`}
      aria-hidden={onVirtualKey ? undefined : true}
    >
      {/* Subtle atmospheric desk horizon gradient behind the resting hands */}
      <div
        className="absolute inset-x-0 bottom-0 h-56 pointer-events-none"
        style={{
          background: isWash
            ? 'linear-gradient(to top, rgba(226, 223, 214, 0.72) 0%, rgba(242, 240, 234, 0.28) 58%, transparent 100%)'
            : 'linear-gradient(to top, rgba(6, 9, 14, 0.78) 0%, rgba(10, 14, 22, 0.28) 58%, transparent 100%)',
        }}
      />

      {/* Measured stage container holding perspective keyboard + sculpted glass hands */}
      <div
        ref={stageRef}
        className="relative flex flex-col items-center justify-end pb-5 sm:pb-7 pt-6 px-4"
      >
        {/* Perspective-tilted compact ergonomic split desk keyboard */}
        <div
          className="relative flex flex-col items-center gap-1.5 sm:gap-2"
          style={{
            transform: 'perspective(740px) rotateX(28deg)',
            transformOrigin: 'center bottom',
          }}
        >
          <div className="flex items-start justify-center gap-4 sm:gap-7">
            {/* Left Half (Q-T / A-G / Z-B) */}
            <div className="flex flex-col items-end gap-1.5 sm:gap-2">
              {LEFT_ROWS.map((row, rIdx) => (
                <div
                  key={`L_${rIdx}`}
                  className={`flex items-center justify-end gap-1.5 sm:gap-2 ${leftRowOffsets[rIdx]}`}
                >
                  {row.map(renderKey)}
                </div>
              ))}
            </div>

            {/* Right Half (Y-P / H-; / N-/) */}
            <div className="flex flex-col items-start gap-1.5 sm:gap-2">
              {RIGHT_ROWS.map((row, rIdx) => (
                <div
                  key={`R_${rIdx}`}
                  className={`flex items-center justify-start gap-1.5 sm:gap-2 ${rightRowOffsets[rIdx]}`}
                >
                  {row.map(renderKey)}
                </div>
              ))}
            </div>
          </div>

          {/* Subtle frosted Spacebar silhouette underneath resting thumbs */}
          <div
            className="mt-0.5 rounded-lg border"
            style={{
              width: 'clamp(170px, 22vw, 260px)',
              height: 'clamp(22px, 3vh, 30px)',
              backgroundColor: isWash ? 'rgba(248, 246, 240, 0.26)' : 'rgba(255, 255, 255, 0.015)',
              borderColor: isWash ? 'rgba(20, 20, 18, 0.08)' : 'rgba(255, 255, 255, 0.05)',
            }}
          />
        </div>

        {/* Sculpted 3D Translucent Smoky-Glass Hands resting naturally over the desk keys */}
        {ghostHandMode !== 'off' && (
          <GhostHandOverlay
            geometry={measuredGeo}
            mode={ghostHandMode}
            targetKey={resolvedTargetKey}
            lookaheadKey={resolvedLookaheadKey}
            pressedKey={pressedKey}
            lastStrike={
              effectiveStrikeKey && effectiveStrikeTick
                ? {
                    key: effectiveStrikeKey,
                    correct: effectiveStrikeCorrect,
                    tick: effectiveStrikeTick,
                  }
                : null
            }
            isWash={isWash}
            opacityScale={ghostOpacity}
            showLookahead={showLookahead}
            className="z-20"
          />
        )}
      </div>
    </div>
  );
};
