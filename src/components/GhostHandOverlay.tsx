import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  FingerSlot,
  HandSide,
  KEY_BIOMECHANICS,
  KeyBiomechanicsSpec,
} from '../data/palmGestureKinematics';

export type GhostHandMode = 'off' | 'guide' | 'reactive';

export interface MeasuredKeyBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface MeasuredKeyboardGeometry {
  width: number;
  height: number;
  keys: Record<string, MeasuredKeyBox>;
}

/**
 * Measures post-transform visual keycap centers inside a container so the sculpted
 * translucent hands align pixel-accurately with perspective-tilted, flat, or Alice split keyboards.
 */
export function useMeasuredKeyPositions(
  containerRef: React.RefObject<HTMLElement | null>,
  selector: string,
  enabled: boolean,
  deps: unknown[] = []
): MeasuredKeyboardGeometry {
  const [geo, setGeo] = useState<MeasuredKeyboardGeometry>({
    width: 0,
    height: 0,
    keys: {},
  });

  useEffect(() => {
    if (!enabled) return;
    const container = containerRef.current;
    if (!container) return;

    let rafId = 0;
    const measure = () => {
      const cRect = container.getBoundingClientRect();
      if (cRect.width <= 0 || cRect.height <= 0) return;

      const els = container.querySelectorAll<HTMLElement>(selector);
      const keys: Record<string, MeasuredKeyBox> = {};

      els.forEach((el) => {
        const k = (
          el.dataset.aliceKey ||
          el.dataset.tactileKey ||
          el.dataset.palmKey ||
          el.dataset.peripheralKey ||
          ''
        ).toLowerCase();
        if (!k) return;
        const r = el.getBoundingClientRect();
        if (r.width <= 0 || r.height <= 0) return;
        keys[k] = {
          x: r.left - cRect.left + r.width * 0.5,
          y: r.top - cRect.top + r.height * 0.5,
          w: r.width,
          h: r.height,
        };
      });

      // Synthesize ';' right pinky home key when using Alice wings (which end at 'l')
      if (!keys[';'] && keys['l'] && keys['k']) {
        const dx = keys['l'].x - keys['k'].x;
        const dy = keys['l'].y - keys['k'].y;
        keys[';'] = {
          x: keys['l'].x + dx * 0.96,
          y: keys['l'].y + dy * 0.96,
          w: keys['l'].w,
          h: keys['l'].h,
        };
      }

      setGeo((prev) => {
        if (
          Math.abs(prev.width - cRect.width) < 0.8 &&
          Math.abs(prev.height - cRect.height) < 0.8 &&
          Object.keys(prev.keys).length === Object.keys(keys).length &&
          keys['f'] &&
          prev.keys['f'] &&
          Math.abs(prev.keys['f'].x - keys['f'].x) < 0.6 &&
          Math.abs(prev.keys['f'].y - keys['f'].y) < 0.6
        ) {
          return prev;
        }
        return { width: cRect.width, height: cRect.height, keys };
      });
    };

    const scheduleMeasure = () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(measure);
    };

    scheduleMeasure();
    const ro = new ResizeObserver(scheduleMeasure);
    ro.observe(container);
    window.addEventListener('resize', scheduleMeasure);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener('resize', scheduleMeasure);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [containerRef, selector, enabled, ...deps]);

  return geo;
}

interface Vec2 {
  x: number;
  y: number;
}

interface FingerAnimState {
  x: number;
  y: number;
  curl: number; // -1 = curled down, 0 = resting, +1 = extended up
  press: number; // 0..1 tap depression
  activeWeight: number; // 0..1 peripheral glow weight
  readyWeight: number; // 0..1 gentle opposite-hand anticipation weight
}

interface HandAnimState {
  palmDx: number;
  palmDy: number;
  yawDeg: number;
  fingers: Record<FingerSlot, FingerAnimState>;
}

interface GhostHandOverlayProps {
  geometry: MeasuredKeyboardGeometry;
  mode: GhostHandMode;
  targetKey: string | null;
  lookaheadKey?: string | null;
  pressedKey?: string | null;
  lastStrike?: { key: string; correct: boolean; tick: number } | null;
  isWash: boolean;
  opacityScale?: number;
  showMotionArcs?: boolean;
  showLookahead?: boolean;
  className?: string;
}

const LEFT_SLOTS: FingerSlot[] = ['pinky', 'ring', 'middle', 'index'];
const RIGHT_SLOTS: FingerSlot[] = ['index', 'middle', 'ring', 'pinky'];

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function rotatePoint(p: Vec2, origin: Vec2, rad: number): Vec2 {
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const dx = p.x - origin.x;
  const dy = p.y - origin.y;
  return {
    x: origin.x + dx * cos - dy * sin,
    y: origin.y + dx * sin + dy * cos,
  };
}

function dist(a: Vec2, b: Vec2): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

interface HandAnchorBasis {
  hand: HandSide;
  keyW: number;
  u: Vec2; // unit vector along home row (pinky -> index for left; index -> pinky for right)
  n: Vec2; // outward unit vector pointing downward toward wrist
  restPalmCenter: Vec2;
  restTips: Record<FingerSlot, Vec2>;
  restKnuckles: Record<FingerSlot, Vec2>;
  restThumbTip: Vec2;
  restThumbBase: Vec2;
}

function computeHandBasis(
  hand: HandSide,
  keys: Record<string, MeasuredKeyBox>
): HandAnchorBasis | null {
  if (hand === 'left') {
    const a = keys['a'];
    const s = keys['s'];
    const d = keys['d'];
    const f = keys['f'];
    if (!a || !s || !d || !f) return null;

    const span = dist(a, f);
    const keyW = Math.max(22, span / 3);
    const ux = (f.x - a.x) / Math.max(1, span);
    const uy = (f.y - a.y) / Math.max(1, span);
    const nx = -uy;
    const ny = ux;

    const palmCenter = {
      x: (s.x + d.x) * 0.5 + nx * keyW * 1.48 + ux * keyW * 0.06,
      y: (s.y + d.y) * 0.5 + ny * keyW * 1.48 + uy * keyW * 0.06,
    };

    const restTips: Record<FingerSlot, Vec2> = {
      pinky: { x: a.x, y: a.y },
      ring: { x: s.x, y: s.y },
      middle: { x: d.x, y: d.y },
      index: { x: f.x, y: f.y },
    };

    // Anatomical MCP knuckle arc on the dorsum of the hand
    const restKnuckles: Record<FingerSlot, Vec2> = {
      pinky: {
        x: a.x + nx * keyW * 0.92 - ux * keyW * 0.04,
        y: a.y + ny * keyW * 0.92 - uy * keyW * 0.04,
      },
      ring: {
        x: s.x + nx * keyW * 1.0,
        y: s.y + ny * keyW * 1.0,
      },
      middle: {
        x: d.x + nx * keyW * 1.04,
        y: d.y + ny * keyW * 1.04,
      },
      index: {
        x: f.x + nx * keyW * 0.98 + ux * keyW * 0.04,
        y: f.y + ny * keyW * 0.98 + uy * keyW * 0.04,
      },
    };

    const restThumbBase = {
      x: palmCenter.x + ux * keyW * 1.24 + nx * keyW * 0.36,
      y: palmCenter.y + uy * keyW * 1.24 + ny * keyW * 0.36,
    };
    const restThumbTip = {
      x: f.x + ux * keyW * 1.02 + nx * keyW * 1.18,
      y: f.y + uy * keyW * 1.02 + ny * keyW * 1.18,
    };

    return {
      hand,
      keyW,
      u: { x: ux, y: uy },
      n: { x: nx, y: ny },
      restPalmCenter: palmCenter,
      restTips,
      restKnuckles,
      restThumbTip,
      restThumbBase,
    };
  }

  // RIGHT HAND
  const j = keys['j'];
  const k = keys['k'];
  const l = keys['l'];
  const semi =
    keys[';'] ??
    (l && k ? { x: l.x + (l.x - k.x), y: l.y + (l.y - k.y), w: l.w, h: l.h } : undefined);
  if (!j || !k || !l || !semi) return null;

  const span = dist(j, semi);
  const keyW = Math.max(22, span / 3);
  const ux = (semi.x - j.x) / Math.max(1, span);
  const uy = (semi.y - j.y) / Math.max(1, span);
  const nx = -uy;
  const ny = ux;

  const palmCenter = {
    x: (k.x + l.x) * 0.5 + nx * keyW * 1.48 - ux * keyW * 0.06,
    y: (k.y + l.y) * 0.5 + ny * keyW * 1.48 - uy * keyW * 0.06,
  };

  const restTips: Record<FingerSlot, Vec2> = {
    index: { x: j.x, y: j.y },
    middle: { x: k.x, y: k.y },
    ring: { x: l.x, y: l.y },
    pinky: { x: semi.x, y: semi.y },
  };

  const restKnuckles: Record<FingerSlot, Vec2> = {
    index: {
      x: j.x + nx * keyW * 0.98 - ux * keyW * 0.04,
      y: j.y + ny * keyW * 0.98 - uy * keyW * 0.04,
    },
    middle: {
      x: k.x + nx * keyW * 1.04,
      y: k.y + ny * keyW * 1.04,
    },
    ring: {
      x: l.x + nx * keyW * 1.0,
      y: l.y + ny * keyW * 1.0,
    },
    pinky: {
      x: semi.x + nx * keyW * 0.92 + ux * keyW * 0.04,
      y: semi.y + ny * keyW * 0.92 + uy * keyW * 0.04,
    },
  };

  const restThumbBase = {
    x: palmCenter.x - ux * keyW * 1.24 + nx * keyW * 0.36,
    y: palmCenter.y - uy * keyW * 1.24 + ny * keyW * 0.36,
  };
  const restThumbTip = {
    x: j.x - ux * keyW * 1.02 + nx * keyW * 1.18,
    y: j.y - uy * keyW * 1.02 + ny * keyW * 1.18,
  };

  return {
    hand,
    keyW,
    u: { x: ux, y: uy },
    n: { x: nx, y: ny },
    restPalmCenter: palmCenter,
    restTips,
    restKnuckles,
    restThumbTip,
    restThumbBase,
  };
}

function createInitialHandState(basis: HandAnchorBasis | null): HandAnimState {
  const makeFinger = (slot: FingerSlot): FingerAnimState => ({
    x: basis?.restTips[slot].x ?? 0,
    y: basis?.restTips[slot].y ?? 0,
    curl: 0,
    press: 0,
    activeWeight: 0,
    readyWeight: 0,
  });
  return {
    palmDx: 0,
    palmDy: 0,
    yawDeg: 0,
    fingers: {
      pinky: makeFinger('pinky'),
      ring: makeFinger('ring'),
      middle: makeFinger('middle'),
      index: makeFinger('index'),
    },
  };
}

/**
 * Builds an organic biological closed Bezier silhouette for a human finger
 * tapering from metacarpal root -> PIP mid-joint -> DIP -> rounded fingertip pad.
 */
function buildSculptedFingerPaths(
  knuckle: Vec2,
  midJoint: Vec2,
  tip: Vec2,
  baseHalfW: number
): {
  silhouettePath: string;
  ridgePath: string;
  nailCenter: Vec2;
  nailAngleDeg: number;
  perp: Vec2;
} {
  const dx = tip.x - knuckle.x;
  const dy = tip.y - knuckle.y;
  const len = Math.max(12, Math.hypot(dx, dy));
  const ux = dx / len;
  const uy = dy / len;
  const px = -uy;
  const py = ux;

  // Slightly narrower toward fingertip, subtly rounded at phalanges
  const rBase = baseHalfW * 1.06;
  const rMid = baseHalfW * 0.92;
  const rDistal = baseHalfW * 0.82;
  const rTip = baseHalfW * 0.72;

  const distal = {
    x: lerp(midJoint.x, tip.x, 0.56),
    y: lerp(midJoint.y, tip.y, 0.56),
  };

  const bL = { x: knuckle.x + px * rBase, y: knuckle.y + py * rBase };
  const bR = { x: knuckle.x - px * rBase, y: knuckle.y - py * rBase };

  const mL = { x: midJoint.x + px * rMid, y: midJoint.y + py * rMid };
  const mR = { x: midJoint.x - px * rMid, y: midJoint.y - py * rMid };

  const dL = { x: distal.x + px * rDistal, y: distal.y + py * rDistal };
  const dR = { x: distal.x - px * rDistal, y: distal.y - py * rDistal };

  const tShoulderL = {
    x: tip.x - ux * (rTip * 0.35) + px * rTip,
    y: tip.y - uy * (rTip * 0.35) + py * rTip,
  };
  const tShoulderR = {
    x: tip.x - ux * (rTip * 0.35) - px * rTip,
    y: tip.y - uy * (rTip * 0.35) - py * rTip,
  };
  const tApex = {
    x: tip.x + ux * (rTip * 1.12),
    y: tip.y + uy * (rTip * 1.12),
  };
  const bApex = {
    x: knuckle.x - ux * (rBase * 0.55),
    y: knuckle.y - uy * (rBase * 0.55),
  };

  const silhouettePath = [
    `M ${bL.x.toFixed(1)} ${bL.y.toFixed(1)}`,
    `Q ${mL.x.toFixed(1)} ${mL.y.toFixed(1)}, ${dL.x.toFixed(1)} ${dL.y.toFixed(1)}`,
    `Q ${tShoulderL.x.toFixed(1)} ${tShoulderL.y.toFixed(1)}, ${tApex.x.toFixed(1)} ${tApex.y.toFixed(1)}`,
    `Q ${tShoulderR.x.toFixed(1)} ${tShoulderR.y.toFixed(1)}, ${dR.x.toFixed(1)} ${dR.y.toFixed(1)}`,
    `Q ${mR.x.toFixed(1)} ${mR.y.toFixed(1)}, ${bR.x.toFixed(1)} ${bR.y.toFixed(1)}`,
    `Q ${bApex.x.toFixed(1)} ${bApex.y.toFixed(1)}, ${bL.x.toFixed(1)} ${bL.y.toFixed(1)}`,
    'Z',
  ].join(' ');

  // Soft dorsal highlight ridge running down the center-left light crest of the finger
  const ridgeStart = {
    x: lerp(knuckle.x, midJoint.x, 0.16) + px * (baseHalfW * 0.12),
    y: lerp(knuckle.y, midJoint.y, 0.16) + py * (baseHalfW * 0.12),
  };
  const ridgeMid = {
    x: midJoint.x + px * (baseHalfW * 0.1),
    y: midJoint.y + py * (baseHalfW * 0.1),
  };
  const ridgeEnd = {
    x: tip.x - ux * (rTip * 0.85) + px * (baseHalfW * 0.08),
    y: tip.y - uy * (rTip * 0.85) + py * (baseHalfW * 0.08),
  };
  const ridgePath = `M ${ridgeStart.x.toFixed(1)} ${ridgeStart.y.toFixed(1)} Q ${ridgeMid.x.toFixed(1)} ${ridgeMid.y.toFixed(1)}, ${ridgeEnd.x.toFixed(1)} ${ridgeEnd.y.toFixed(1)}`;

  const nailCenter = {
    x: tip.x + ux * (rTip * 0.15),
    y: tip.y + uy * (rTip * 0.15),
  };
  const nailAngleDeg = (Math.atan2(dy, dx) * 180) / Math.PI + 90;

  return {
    silhouettePath,
    ridgePath,
    nailCenter,
    nailAngleDeg,
    perp: { x: px, y: py },
  };
}

export const GhostHandOverlay: React.FC<GhostHandOverlayProps> = ({
  geometry,
  mode,
  targetKey,
  lookaheadKey = null,
  pressedKey = null,
  lastStrike = null,
  isWash,
  opacityScale = 1,
  showLookahead = true,
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const leftBasis = useMemo(
    () => computeHandBasis('left', geometry.keys),
    [geometry.keys]
  );
  const rightBasis = useMemo(
    () => computeHandBasis('right', geometry.keys),
    [geometry.keys]
  );

  const [strikePulse, setStrikePulse] = useState<{
    key: string;
    correct: boolean;
    tick: number;
  } | null>(null);

  useEffect(() => {
    if (!lastStrike?.key || !lastStrike.tick) return;
    setStrikePulse({
      key: lastStrike.key.toLowerCase(),
      correct: lastStrike.correct,
      tick: lastStrike.tick,
    });
    const tid = window.setTimeout(() => {
      setStrikePulse((prev) => (prev && prev.tick === lastStrike.tick ? null : prev));
    }, 320);
    return () => window.clearTimeout(tid);
  }, [lastStrike?.key, lastStrike?.correct, lastStrike?.tick]);

  const animRef = useRef<{ left: HandAnimState; right: HandAnimState }>({
    left: createInitialHandState(leftBasis),
    right: createInitialHandState(rightBasis),
  });
  const initializedRef = useRef<boolean>(false);

  const [renderedHands, setRenderedHands] = useState<{
    left: HandAnimState;
    right: HandAnimState;
  }>(() => animRef.current);

  const targetNorm = targetKey ? targetKey.toLowerCase() : null;
  const lookNorm = lookaheadKey ? lookaheadKey.toLowerCase() : null;
  const pressedNorm = pressedKey ? pressedKey.toLowerCase() : null;

  const computeGoals = (
    hand: HandSide,
    basis: HandAnchorBasis | null
  ): HandAnimState | null => {
    if (!basis) return null;

    const slots = hand === 'left' ? LEFT_SLOTS : RIGHT_SLOTS;
    const targetSpec: KeyBiomechanicsSpec | null =
      mode === 'guide' && targetNorm ? KEY_BIOMECHANICS[targetNorm] ?? null : null;
    const lookSpec: KeyBiomechanicsSpec | null =
      mode === 'guide' && showLookahead && lookNorm ? KEY_BIOMECHANICS[lookNorm] ?? null : null;
    const struckSpec: KeyBiomechanicsSpec | null =
      strikePulse && KEY_BIOMECHANICS[strikePulse.key]
        ? KEY_BIOMECHANICS[strikePulse.key]
        : null;
    const pressedSpec: KeyBiomechanicsSpec | null =
      pressedNorm && KEY_BIOMECHANICS[pressedNorm] ? KEY_BIOMECHANICS[pressedNorm] : null;

    const handActiveSpec =
      targetSpec?.hand === hand
        ? targetSpec
        : pressedSpec?.hand === hand
          ? pressedSpec
          : struckSpec?.hand === hand
            ? struckSpec
            : null;

    const handReadySpec =
      !handActiveSpec && lookSpec?.hand === hand ? lookSpec : null;

    let palmDx = 0;
    let palmDy = 0;
    let yawDeg = 0;
    if (handActiveSpec) {
      palmDx = handActiveSpec.palmShift.dx * basis.keyW;
      palmDy = handActiveSpec.palmShift.dy * basis.keyW;
      yawDeg = handActiveSpec.palmShift.yawDeg;
    } else if (handReadySpec) {
      // Quiet opposite-hand anticipatory posture shift (52% amplitude, no loud visual badge)
      palmDx = handReadySpec.palmShift.dx * basis.keyW * 0.52;
      palmDy = handReadySpec.palmShift.dy * basis.keyW * 0.52;
      yawDeg = handReadySpec.palmShift.yawDeg * 0.52;
    }

    const yawRad = (yawDeg * Math.PI) / 180;
    const fingers = {} as Record<FingerSlot, FingerAnimState>;

    for (const slot of slots) {
      const restTip = basis.restTips[slot];
      // Resting fingers subtly float along with natural palm translation & wrist roll
      const shiftedRest = rotatePoint(
        { x: restTip.x + palmDx * 0.52, y: restTip.y + palmDy * 0.52 },
        { x: basis.restPalmCenter.x + palmDx, y: basis.restPalmCenter.y + palmDy },
        yawRad * 0.5
      );

      let tipX = shiftedRest.x;
      let tipY = shiftedRest.y;
      let curl = 0;
      let press = 0;
      let activeWeight = 0;
      let readyWeight = 0;

      const isTargetFinger =
        targetSpec?.hand === hand && targetSpec.finger === slot && mode === 'guide';
      const isStruckFinger = struckSpec?.hand === hand && struckSpec.finger === slot;
      const isPressedFinger = pressedSpec?.hand === hand && pressedSpec.finger === slot;
      const isReadyFinger = handReadySpec?.finger === slot;

      if (isTargetFinger && targetSpec) {
        const keyBox = geometry.keys[targetSpec.key];
        if (keyBox) {
          tipX = keyBox.x;
          tipY = keyBox.y;
          curl = targetSpec.extension;
          activeWeight = 1;
        }
      } else if ((isPressedFinger || isStruckFinger) && (pressedSpec || struckSpec)) {
        const spec = (isPressedFinger ? pressedSpec : struckSpec)!;
        const keyBox = geometry.keys[spec.key];
        if (keyBox) {
          tipX = keyBox.x;
          tipY = keyBox.y;
          curl = spec.extension;
          activeWeight = mode === 'reactive' ? 0.92 : 0.72;
        }
      } else if (isReadyFinger && handReadySpec) {
        const keyBox = geometry.keys[handReadySpec.key];
        if (keyBox) {
          tipX = lerp(shiftedRest.x, keyBox.x, 0.72);
          tipY = lerp(shiftedRest.y, keyBox.y, 0.72) - 2.5;
          curl = handReadySpec.extension * 0.6;
          readyWeight = 1;
        }
      }

      if (isPressedFinger) {
        press = 1;
      } else if (isStruckFinger) {
        press = 0.7;
      }

      fingers[slot] = {
        x: tipX,
        y: tipY + press * 3.0,
        curl,
        press,
        activeWeight,
        readyWeight,
      };
    }

    return {
      palmDx,
      palmDy,
      yawDeg,
      fingers,
    };
  };

  useEffect(() => {
    if (mode === 'off' || !leftBasis || !rightBasis) return;

    const goalLeft = computeGoals('left', leftBasis);
    const goalRight = computeGoals('right', rightBasis);
    if (!goalLeft || !goalRight) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (!initializedRef.current || reducedMotion) {
      animRef.current = { left: goalLeft, right: goalRight };
      initializedRef.current = true;
      setRenderedHands({ left: goalLeft, right: goalRight });
      return;
    }

    let rafId = 0;
    let lastTime = performance.now();

    const step = (now: number) => {
      const dt = Math.min(48, Math.max(8, now - lastTime));
      lastTime = now;
      const alpha = 1 - Math.exp(-dt / 44);

      let maxDelta = 0;
      const updateSide = (
        cur: HandAnimState,
        goal: HandAnimState,
        slots: FingerSlot[]
      ): HandAnimState => {
        const nextPalmDx = lerp(cur.palmDx, goal.palmDx, alpha);
        const nextPalmDy = lerp(cur.palmDy, goal.palmDy, alpha);
        const nextYaw = lerp(cur.yawDeg, goal.yawDeg, alpha);
        maxDelta = Math.max(
          maxDelta,
          Math.abs(nextPalmDx - goal.palmDx),
          Math.abs(nextPalmDy - goal.palmDy),
          Math.abs(nextYaw - goal.yawDeg)
        );

        const nextFingers = { ...cur.fingers };
        for (const s of slots) {
          const cf = cur.fingers[s];
          const gf = goal.fingers[s];
          const nx = lerp(cf.x, gf.x, alpha);
          const ny = lerp(cf.y, gf.y, alpha);
          const nc = lerp(cf.curl, gf.curl, alpha);
          const np = lerp(cf.press, gf.press, Math.min(1, alpha * 1.45));
          const na = lerp(cf.activeWeight, gf.activeWeight, alpha);
          const nr = lerp(cf.readyWeight, gf.readyWeight, alpha);
          maxDelta = Math.max(
            maxDelta,
            Math.abs(nx - gf.x),
            Math.abs(ny - gf.y),
            Math.abs(np - gf.press),
            Math.abs(na - gf.activeWeight),
            Math.abs(nr - gf.readyWeight)
          );
          nextFingers[s] = {
            x: nx,
            y: ny,
            curl: nc,
            press: np,
            activeWeight: na,
            readyWeight: nr,
          };
        }
        return {
          palmDx: nextPalmDx,
          palmDy: nextPalmDy,
          yawDeg: nextYaw,
          fingers: nextFingers,
        };
      };

      const nextLeft = updateSide(animRef.current.left, goalLeft, LEFT_SLOTS);
      const nextRight = updateSide(animRef.current.right, goalRight, RIGHT_SLOTS);
      animRef.current = { left: nextLeft, right: nextRight };
      setRenderedHands({ left: nextLeft, right: nextRight });

      if (maxDelta > 0.16) {
        rafId = window.requestAnimationFrame(step);
      }
    };

    rafId = window.requestAnimationFrame(step);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    mode,
    targetNorm,
    lookNorm,
    pressedNorm,
    strikePulse,
    showLookahead,
    leftBasis,
    rightBasis,
    geometry,
  ]);

  if (mode === 'off' || geometry.width <= 0 || geometry.height <= 0 || !leftBasis || !rightBasis) {
    return null;
  }

  // Restrained, non-intrusive peripheral highlights (warm pearl-amber in Night; muted sumi-ochre in Wash)
  const warmGlowColor = isWash ? '#8C4E32' : '#EBC378';
  const confirmGlowColor = isWash ? '#1C1C1A' : '#7AD7B6';
  const errorGlowColor = isWash ? '#9E2A22' : '#E05B4B';

  const renderHandSvg = (
    hand: HandSide,
    basis: HandAnchorBasis,
    state: HandAnimState
  ) => {
    const slots = hand === 'left' ? LEFT_SLOTS : RIGHT_SLOTS;
    const keyW = basis.keyW;
    const fingerHalfW = Math.max(5.5, Math.min(12.5, keyW * 0.215));

    const palmCenter = {
      x: basis.restPalmCenter.x + state.palmDx,
      y: basis.restPalmCenter.y + state.palmDy,
    };
    const yawRad = (state.yawDeg * Math.PI) / 180;
    const uRot = rotatePoint(
      { x: palmCenter.x + basis.u.x, y: palmCenter.y + basis.u.y },
      palmCenter,
      yawRad
    );
    const ux = uRot.x - palmCenter.x;
    const uy = uRot.y - palmCenter.y;
    const nx = -uy;
    const ny = ux;

    const transformPalmPt = (pt: Vec2): Vec2 =>
      rotatePoint(
        { x: pt.x + state.palmDx, y: pt.y + state.palmDy },
        palmCenter,
        yawRad
      );

    const knuckles: Record<FingerSlot, Vec2> = {
      pinky: transformPalmPt(basis.restKnuckles.pinky),
      ring: transformPalmPt(basis.restKnuckles.ring),
      middle: transformPalmPt(basis.restKnuckles.middle),
      index: transformPalmPt(basis.restKnuckles.index),
    };

    const thumbBase = transformPalmPt(basis.restThumbBase);
    const thumbTip = transformPalmPt(basis.restThumbTip);
    const thumbMid = {
      x: lerp(thumbBase.x, thumbTip.x, 0.5) + (hand === 'left' ? ux : -ux) * keyW * 0.16,
      y: lerp(thumbBase.y, thumbTip.y, 0.5) + (hand === 'left' ? uy : -uy) * keyW * 0.16,
    };

    // Sculpted anatomical palm & forearm flowing cleanly off the bottom edge
    const outerSideSign = hand === 'left' ? -1 : 1;
    const outerK = knuckles.pinky;
    const innerK = knuckles.index;
    const wristHalfW = keyW * 1.24;
    const wristCenter = {
      x: palmCenter.x + nx * keyW * 1.54,
      y: palmCenter.y + ny * keyW * 1.54,
    };
    const forearmCenter = {
      x: palmCenter.x + nx * keyW * 3.4,
      y: palmCenter.y + ny * keyW * 3.4,
    };

    const palmOuterTop = {
      x: outerK.x + outerSideSign * ux * keyW * 0.36,
      y: outerK.y + outerSideSign * uy * keyW * 0.36,
    };
    const palmInnerTop = {
      x: innerK.x - outerSideSign * ux * keyW * 0.38,
      y: innerK.y - outerSideSign * uy * keyW * 0.38,
    };
    // Soft hypothenar outer curve & rounded metacarpal bridge
    const palmOuterMid = {
      x: palmCenter.x + outerSideSign * ux * keyW * 1.66 + nx * keyW * 0.18,
      y: palmCenter.y + outerSideSign * uy * keyW * 1.66 + ny * keyW * 0.18,
    };
    const palmInnerMid = {
      x: palmCenter.x - outerSideSign * ux * keyW * 1.54 + nx * keyW * 0.28,
      y: palmCenter.y - outerSideSign * uy * keyW * 1.54 + ny * keyW * 0.28,
    };
    const wristOuter = {
      x: wristCenter.x + outerSideSign * ux * wristHalfW,
      y: wristCenter.y + outerSideSign * uy * wristHalfW,
    };
    const wristInner = {
      x: wristCenter.x - outerSideSign * ux * wristHalfW,
      y: wristCenter.y - outerSideSign * uy * wristHalfW,
    };
    const forearmOuter = {
      x: forearmCenter.x + outerSideSign * ux * (wristHalfW * 1.02),
      y: forearmCenter.y + outerSideSign * uy * (wristHalfW * 1.02),
    };
    const forearmInner = {
      x: forearmCenter.x - outerSideSign * ux * (wristHalfW * 1.02),
      y: forearmCenter.y - outerSideSign * uy * (wristHalfW * 1.02),
    };

    const palmPath = [
      `M ${forearmOuter.x.toFixed(1)} ${forearmOuter.y.toFixed(1)}`,
      `L ${wristOuter.x.toFixed(1)} ${wristOuter.y.toFixed(1)}`,
      `C ${(wristOuter.x + outerSideSign * ux * keyW * 0.35).toFixed(1)} ${(wristOuter.y - ny * keyW * 0.55).toFixed(1)}, ${palmOuterMid.x.toFixed(1)} ${palmOuterMid.y.toFixed(1)}, ${palmOuterTop.x.toFixed(1)} ${palmOuterTop.y.toFixed(1)}`,
      `Q ${knuckles.middle.x.toFixed(1)} ${(knuckles.middle.y - ny * keyW * 0.16).toFixed(1)}, ${palmInnerTop.x.toFixed(1)} ${palmInnerTop.y.toFixed(1)}`,
      `C ${palmInnerMid.x.toFixed(1)} ${palmInnerMid.y.toFixed(1)}, ${(wristInner.x - outerSideSign * ux * keyW * 0.28).toFixed(1)} ${(wristInner.y - ny * keyW * 0.52).toFixed(1)}, ${wristInner.x.toFixed(1)} ${wristInner.y.toFixed(1)}`,
      `L ${forearmInner.x.toFixed(1)} ${forearmInner.y.toFixed(1)}`,
      'Z',
    ].join(' ');

    const palmGradId = `glass_palm_${hand}_${uid}`;
    const palmRimId = `glass_rim_${hand}_${uid}`;
    const palmDomeId = `glass_dome_${hand}_${uid}`;
    const thumbGeo = buildSculptedFingerPaths(thumbBase, thumbMid, thumbTip, fingerHalfW * 1.18);
    const thumbGradId = `glass_thumb_${hand}_${uid}`;

    // Check if this hand has any active finger right now (gives a whisper-gentle hand presence boost)
    const handHasActive = slots.some((s) => state.fingers[s].activeWeight > 0.2);
    const palmBaseOpacity = (handHasActive ? 0.96 : 0.78) * Math.min(1.15, opacityScale);

    return (
      <g key={`glass_hand_${hand}`} style={{ opacity: palmBaseOpacity }}>
        <defs>
          {/* Dorsal palm 3D smoky-glass fade */}
          <linearGradient
            id={palmGradId}
            gradientUnits="userSpaceOnUse"
            x1={knuckles.middle.x}
            y1={knuckles.middle.y - ny * keyW * 0.1}
            x2={forearmCenter.x}
            y2={forearmCenter.y}
          >
            <stop
              offset="0%"
              stopColor={isWash ? '#2B2B28' : '#7D8FA8'}
              stopOpacity={isWash ? 0.24 : 0.36}
            />
            <stop
              offset="34%"
              stopColor={isWash ? '#1E1E1C' : '#3C495E'}
              stopOpacity={isWash ? 0.21 : 0.32}
            />
            <stop
              offset="68%"
              stopColor={isWash ? '#2C2C29' : '#252F40'}
              stopOpacity={isWash ? 0.14 : 0.22}
            />
            <stop
              offset="100%"
              stopColor={isWash ? '#484843' : '#111722'}
              stopOpacity="0"
            />
          </linearGradient>

          {/* Soft anatomical knuckle dome glow */}
          <radialGradient
            id={palmDomeId}
            gradientUnits="userSpaceOnUse"
            cx={lerp(knuckles.middle.x, palmCenter.x, 0.34)}
            cy={lerp(knuckles.middle.y, palmCenter.y, 0.34)}
            r={keyW * 1.9}
          >
            <stop
              offset="0%"
              stopColor={isWash ? '#FAF8F4' : '#DCE7FA'}
              stopOpacity={isWash ? 0.14 : 0.2}
            />
            <stop
              offset="55%"
              stopColor={isWash ? '#2A2A27' : '#657792'}
              stopOpacity={isWash ? 0.06 : 0.08}
            />
            <stop offset="100%" stopColor={isWash ? '#1C1C1A' : '#1E2736'} stopOpacity="0" />
          </radialGradient>

          {/* Rim highlight fading cleanly along the wrist */}
          <linearGradient
            id={palmRimId}
            gradientUnits="userSpaceOnUse"
            x1={knuckles.middle.x}
            y1={knuckles.middle.y}
            x2={forearmCenter.x}
            y2={forearmCenter.y}
          >
            <stop
              offset="0%"
              stopColor={isWash ? '#181817' : '#CFDDF2'}
              stopOpacity={isWash ? 0.24 : 0.32}
            />
            <stop
              offset="58%"
              stopColor={isWash ? '#383834' : '#6A7D9B'}
              stopOpacity={isWash ? 0.12 : 0.15}
            />
            <stop offset="100%" stopColor={isWash ? '#54544E' : '#2C3748'} stopOpacity="0" />
          </linearGradient>

          {/* Cylindrical frosted glass cross-gradient for thumb */}
          <linearGradient
            id={thumbGradId}
            gradientUnits="userSpaceOnUse"
            x1={thumbMid.x - thumbGeo.perp.x * fingerHalfW * 1.2}
            y1={thumbMid.y - thumbGeo.perp.y * fingerHalfW * 1.2}
            x2={thumbMid.x + thumbGeo.perp.x * fingerHalfW * 1.2}
            y2={thumbMid.y + thumbGeo.perp.y * fingerHalfW * 1.2}
          >
            <stop
              offset="0%"
              stopColor={isWash ? '#1C1C1A' : '#1B2330'}
              stopOpacity={isWash ? 0.28 : 0.42}
            />
            <stop
              offset="46%"
              stopColor={isWash ? '#464642' : '#B7C8E2'}
              stopOpacity={isWash ? 0.18 : 0.36}
            />
            <stop
              offset="100%"
              stopColor={isWash ? '#181817' : '#161D28'}
              stopOpacity={isWash ? 0.28 : 0.44}
            />
          </linearGradient>
        </defs>

        {/* Sculpted Palm & Forearm Base */}
        <path
          d={palmPath}
          fill={`url(#${palmGradId})`}
          stroke={`url(#${palmRimId})`}
          strokeWidth={1}
          strokeLinejoin="round"
        />

        {/* Dorsal 3D hand dome shading */}
        <path d={palmPath} fill={`url(#${palmDomeId})`} />

        {/* Soft anatomical MCP knuckle mounds (no geometric circles!) */}
        {slots.map((slot) => {
          const kn = knuckles[slot];
          const fs = state.fingers[slot];
          const isActive = fs.activeWeight > 0.25;
          const knGradId = `knuckle_${hand}_${slot}_${uid}`;
          return (
            <g key={`kn_dome_${hand}_${slot}`}>
              <defs>
                <radialGradient id={knGradId} cx="46%" cy="38%" r="55%">
                  <stop
                    offset="0%"
                    stopColor={
                      isActive
                        ? warmGlowColor
                        : isWash
                          ? '#F5F3EE'
                          : '#E6EFFD'
                    }
                    stopOpacity={isActive ? 0.28 : isWash ? 0.12 : 0.24}
                  />
                  <stop
                    offset="100%"
                    stopColor={isWash ? '#20201E' : '#323F52'}
                    stopOpacity="0"
                  />
                </radialGradient>
              </defs>
              <ellipse
                cx={kn.x}
                cy={kn.y + ny * keyW * 0.04}
                rx={fingerHalfW * 1.22}
                ry={fingerHalfW * 0.92}
                fill={`url(#${knGradId})`}
              />
            </g>
          );
        })}

        {/* Sculpted Anatomical Thumb */}
        <path
          d={thumbGeo.silhouettePath}
          fill={`url(#${thumbGradId})`}
          stroke={isWash ? 'rgba(24,24,23,0.22)' : 'rgba(214,228,250,0.24)'}
          strokeWidth={0.85}
        />
        <path
          d={thumbGeo.ridgePath}
          fill="none"
          stroke={isWash ? 'rgba(255,255,255,0.26)' : 'rgba(235,244,255,0.34)'}
          strokeWidth={fingerHalfW * 0.36}
          strokeLinecap="round"
        />

        {/* Sculpted Articulated 4 Fingers (3D Cylindrical Glass Phalanges + Soft Peripheral Luminescence) */}
        {slots.map((slot) => {
          const kn = knuckles[slot];
          const fs = state.fingers[slot];
          const wScale =
            slot === 'pinky'
              ? 0.85
              : slot === 'ring'
                ? 0.94
                : slot === 'middle'
                  ? 1.0
                  : 0.98;
          const fh = fingerHalfW * wScale;

          const dx = fs.x - kn.x;
          const dy = fs.y - kn.y;
          const fLen = Math.max(1, Math.hypot(dx, dy));
          const dirX = dx / fLen;
          const dirY = dy / fLen;
          // Natural arched PIP knuckle crease when curling downward vs straight reach
          const archShift = fs.curl < -0.18 ? Math.abs(fs.curl) * keyW * 0.11 : 0;
          const midJoint = {
            x: lerp(kn.x, fs.x, 0.52) + outerSideSign * dirY * archShift,
            y:
              lerp(kn.y, fs.y, 0.52) -
              outerSideSign * dirX * archShift -
              (fs.curl < -0.18 ? keyW * 0.07 : 0),
          };

          const geo = buildSculptedFingerPaths(kn, midJoint, fs, fh);

          const isActive = fs.activeWeight > 0.2;
          const isReady = fs.readyWeight > 0.2;
          const isStruckThis =
            Boolean(strikePulse) &&
            KEY_BIOMECHANICS[strikePulse!.key]?.hand === hand &&
            KEY_BIOMECHANICS[strikePulse!.key]?.finger === slot;
          const isStrikeErr = isStruckThis && !strikePulse?.correct;
          const isStrikeOk = isStruckThis && Boolean(strikePulse?.correct);

          const fingerGradId = `finger_cyl_${hand}_${slot}_${uid}`;
          const fingerLenGradId = `finger_len_${hand}_${slot}_${uid}`;
          const tipGlowId = `tip_glow_${hand}_${slot}_${uid}`;

          const activeColor = isStrikeErr
            ? errorGlowColor
            : isStrikeOk
              ? confirmGlowColor
              : warmGlowColor;

          // Subtle ambient glow radius right at the fingertip for calm peripheral cueing
          const showTipBloom = isActive || isReady || isStruckThis;
          const tipBloomOpacity = isStrikeErr
            ? 0.36
            : isActive
              ? 0.28 * fs.activeWeight
              : isStruckThis
                ? 0.24
                : isReady
                  ? 0.11 * fs.readyWeight
                  : 0;

          return (
            <g key={`sculpted_finger_${hand}_${slot}`}>
              <defs>
                {/* Cylindrical 3D cross-shading across finger width */}
                <linearGradient
                  id={fingerGradId}
                  gradientUnits="userSpaceOnUse"
                  x1={midJoint.x - geo.perp.x * fh * 1.15}
                  y1={midJoint.y - geo.perp.y * fh * 1.15}
                  x2={midJoint.x + geo.perp.x * fh * 1.15}
                  y2={midJoint.y + geo.perp.y * fh * 1.15}
                >
                  <stop
                    offset="0%"
                    stopColor={isWash ? '#1C1C1A' : '#18202D'}
                    stopOpacity={isActive ? (isWash ? 0.34 : 0.44) : isWash ? 0.28 : 0.4}
                  />
                  <stop
                    offset="24%"
                    stopColor={isWash ? '#343430' : '#4C5C74'}
                    stopOpacity={isActive ? (isWash ? 0.24 : 0.42) : isWash ? 0.18 : 0.3}
                  />
                  <stop
                    offset="48%"
                    stopColor={
                      isActive
                        ? activeColor
                        : isWash
                          ? '#EAE7DF'
                          : '#DCE7FA'
                    }
                    stopOpacity={isActive ? (isWash ? 0.3 : 0.48) : isWash ? 0.22 : 0.42}
                  />
                  <stop
                    offset="78%"
                    stopColor={isWash ? '#2E2E2B' : '#3E4C62'}
                    stopOpacity={isWash ? 0.2 : 0.32}
                  />
                  <stop
                    offset="100%"
                    stopColor={isWash ? '#141413' : '#131924'}
                    stopOpacity={isWash ? 0.32 : 0.46}
                  />
                </linearGradient>

                {/* Longitudinal warmth gradient toward active fingertip */}
                <linearGradient
                  id={fingerLenGradId}
                  gradientUnits="userSpaceOnUse"
                  x1={kn.x}
                  y1={kn.y}
                  x2={fs.x}
                  y2={fs.y}
                >
                  <stop offset="0%" stopColor={activeColor} stopOpacity="0" />
                  <stop
                    offset="58%"
                    stopColor={activeColor}
                    stopOpacity={isActive ? 0.16 : isReady ? 0.06 : 0}
                  />
                  <stop
                    offset="100%"
                    stopColor={activeColor}
                    stopOpacity={isActive ? 0.38 : isReady ? 0.14 : 0}
                  />
                </linearGradient>

                {/* Soft peripheral fingertip halo */}
                {showTipBloom && (
                  <radialGradient id={tipGlowId} cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor={activeColor} stopOpacity={tipBloomOpacity} />
                    <stop
                      offset="55%"
                      stopColor={activeColor}
                      stopOpacity={tipBloomOpacity * 0.38}
                    />
                    <stop offset="100%" stopColor={activeColor} stopOpacity="0" />
                  </radialGradient>
                )}
              </defs>

              {/* Soft ambient under-finger contact glow (peripheral vision cue without hard rings) */}
              {showTipBloom && (
                <circle
                  cx={fs.x}
                  cy={fs.y}
                  r={keyW * (isActive ? 0.92 : 0.72)}
                  fill={`url(#${tipGlowId})`}
                />
              )}

              {/* Base sculpted 3D translucent glass phalanx */}
              <path
                d={geo.silhouettePath}
                fill={`url(#${fingerGradId})`}
                stroke={
                  isActive
                    ? isWash
                      ? 'rgba(140, 78, 50, 0.42)'
                      : 'rgba(235, 195, 120, 0.46)'
                    : isWash
                      ? 'rgba(24, 24, 23, 0.22)'
                      : 'rgba(206, 222, 248, 0.22)'
                }
                strokeWidth={isActive ? 1.05 : 0.8}
              />

              {/* Warm peripheral fingertip gradient overlay when active or readying */}
              {(isActive || isReady || isStruckThis) && (
                <path d={geo.silhouettePath} fill={`url(#${fingerLenGradId})`} />
              )}

              {/* Smooth dorsal specular highlight crest down the finger */}
              <path
                d={geo.ridgePath}
                fill="none"
                stroke={
                  isActive
                    ? isWash
                      ? 'rgba(255, 246, 235, 0.46)'
                      : 'rgba(255, 242, 206, 0.56)'
                    : isWash
                      ? 'rgba(255, 255, 255, 0.22)'
                      : 'rgba(235, 244, 255, 0.34)'
                }
                strokeWidth={fh * (isActive ? 0.44 : 0.32)}
                strokeLinecap="round"
              />

              {/* Subtle translucent fingernail crescent highlight on the tip */}
              <ellipse
                cx={geo.nailCenter.x}
                cy={geo.nailCenter.y}
                rx={fh * 0.46}
                ry={fh * 0.6}
                transform={`rotate(${geo.nailAngleDeg.toFixed(1)} ${geo.nailCenter.x.toFixed(1)} ${geo.nailCenter.y.toFixed(1)})`}
                fill={
                  isActive
                    ? activeColor
                    : isWash
                      ? 'rgba(250, 248, 242, 0.34)'
                      : 'rgba(228, 239, 255, 0.28)'
                }
                fillOpacity={isActive ? (isWash ? 0.32 : 0.38) : isReady ? 0.2 : 0.18}
              />
            </g>
          );
        })}
      </g>
    );
  };

  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${geometry.width} ${geometry.height}`}
      className={`pointer-events-none absolute inset-0 w-full h-full overflow-visible ${className}`}
    >
      {renderHandSvg('left', leftBasis, renderedHands.left)}
      {renderHandSvg('right', rightBasis, renderedHands.right)}
    </svg>
  );
};
