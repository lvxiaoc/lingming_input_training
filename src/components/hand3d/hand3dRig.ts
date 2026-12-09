import * as THREE from 'three';
import {
  FingerSlot,
  HandSide,
  KEY_BIOMECHANICS,
  KeyBiomechanicsSpec,
} from '../../data/palmGestureKinematics';

export type HandVisualStyle3D =
  | 'frosted_glass'
  | 'silk_ribbon'
  | 'rim_fresnel'
  | 'tendon_kinetic'
  | 'minimal_silhouette';

export type DeskMode3D = 'air' | 'phantom' | 'kinetic_keys';

export type Hand3DTheme = 'night' | 'wash';

export interface Key3DCoord {
  key: string;
  x: number;
  z: number;
  row: 'top' | 'home' | 'bot';
  hand: HandSide;
  finger: FingerSlot;
  isHomeAnchor: boolean;
  isDisabled: boolean;
}

/**
 * 3D ergonomic keyboard coordinate map (1 unit = 1 key pitch ≈ 19 mm).
 * +X = right, +Y = up, -Z = forward toward the shared vanishing point.
 */
export const KEY_3D_COORDS: Record<string, Key3DCoord> = {
  // Left top
  q: { key: 'q', x: -4.74, z: -1.04, row: 'top', hand: 'left', finger: 'pinky', isHomeAnchor: false, isDisabled: false },
  w: { key: 'w', x: -3.74, z: -1.04, row: 'top', hand: 'left', finger: 'ring', isHomeAnchor: false, isDisabled: false },
  e: { key: 'e', x: -2.74, z: -1.04, row: 'top', hand: 'left', finger: 'middle', isHomeAnchor: false, isDisabled: false },
  r: { key: 'r', x: -1.74, z: -1.04, row: 'top', hand: 'left', finger: 'index', isHomeAnchor: false, isDisabled: false },
  t: { key: 't', x: -0.74, z: -1.04, row: 'top', hand: 'left', finger: 'index', isHomeAnchor: false, isDisabled: false },

  // Right top
  y: { key: 'y', x: 0.74, z: -1.04, row: 'top', hand: 'right', finger: 'index', isHomeAnchor: false, isDisabled: false },
  u: { key: 'u', x: 1.74, z: -1.04, row: 'top', hand: 'right', finger: 'index', isHomeAnchor: false, isDisabled: false },
  i: { key: 'i', x: 2.74, z: -1.04, row: 'top', hand: 'right', finger: 'middle', isHomeAnchor: false, isDisabled: false },
  o: { key: 'o', x: 3.74, z: -1.04, row: 'top', hand: 'right', finger: 'ring', isHomeAnchor: false, isDisabled: false },
  p: { key: 'p', x: 4.74, z: -1.04, row: 'top', hand: 'right', finger: 'pinky', isHomeAnchor: false, isDisabled: false },

  // Left home
  a: { key: 'a', x: -4.52, z: 0.0, row: 'home', hand: 'left', finger: 'pinky', isHomeAnchor: true, isDisabled: false },
  s: { key: 's', x: -3.52, z: 0.0, row: 'home', hand: 'left', finger: 'ring', isHomeAnchor: true, isDisabled: false },
  d: { key: 'd', x: -2.52, z: 0.0, row: 'home', hand: 'left', finger: 'middle', isHomeAnchor: true, isDisabled: false },
  f: { key: 'f', x: -1.52, z: 0.0, row: 'home', hand: 'left', finger: 'index', isHomeAnchor: true, isDisabled: false },
  g: { key: 'g', x: -0.52, z: 0.0, row: 'home', hand: 'left', finger: 'index', isHomeAnchor: false, isDisabled: false },

  // Right home
  h: { key: 'h', x: 0.52, z: 0.0, row: 'home', hand: 'right', finger: 'index', isHomeAnchor: false, isDisabled: false },
  j: { key: 'j', x: 1.52, z: 0.0, row: 'home', hand: 'right', finger: 'index', isHomeAnchor: true, isDisabled: false },
  k: { key: 'k', x: 2.52, z: 0.0, row: 'home', hand: 'right', finger: 'middle', isHomeAnchor: true, isDisabled: false },
  l: { key: 'l', x: 3.52, z: 0.0, row: 'home', hand: 'right', finger: 'ring', isHomeAnchor: true, isDisabled: false },

  // Left bottom
  z: { key: 'z', x: -4.08, z: 1.04, row: 'bot', hand: 'left', finger: 'pinky', isHomeAnchor: false, isDisabled: true },
  x: { key: 'x', x: -3.08, z: 1.04, row: 'bot', hand: 'left', finger: 'ring', isHomeAnchor: false, isDisabled: false },
  c: { key: 'c', x: -2.08, z: 1.04, row: 'bot', hand: 'left', finger: 'middle', isHomeAnchor: false, isDisabled: false },
  v: { key: 'v', x: -1.08, z: 1.04, row: 'bot', hand: 'left', finger: 'index', isHomeAnchor: false, isDisabled: false },
  b: { key: 'b', x: -0.08, z: 1.04, row: 'bot', hand: 'left', finger: 'index', isHomeAnchor: false, isDisabled: false },

  // Right bottom
  n: { key: 'n', x: 0.92, z: 1.04, row: 'bot', hand: 'right', finger: 'index', isHomeAnchor: false, isDisabled: false },
  m: { key: 'm', x: 1.92, z: 1.04, row: 'bot', hand: 'right', finger: 'index', isHomeAnchor: false, isDisabled: false },
};

export const KEY_3D_LIST: Key3DCoord[] = Object.values(KEY_3D_COORDS);

export const FINGER_ORDER: FingerSlot[] = ['pinky', 'ring', 'middle', 'index'];

const FINGER_HOME_COORDS: Record<HandSide, Record<FingerSlot, { x: number; z: number }>> = {
  left: {
    pinky: { x: -4.52, z: 0.0 },
    ring: { x: -3.52, z: 0.0 },
    middle: { x: -2.52, z: 0.0 },
    index: { x: -1.52, z: 0.0 },
  },
  right: {
    index: { x: 1.52, z: 0.0 },
    middle: { x: 2.52, z: 0.0 },
    ring: { x: 3.52, z: 0.0 },
    pinky: { x: 4.52, z: 0.0 },
  },
};

interface FingerDimensions {
  slot: FingerSlot;
  fingerIdx: number;
  mcpBoneIdx: number;
  pipBoneIdx: number;
  dipBoneIdx: number;
  /** Medial-oriented local X on left hand (mirrored by s = +1 left / -1 right) */
  localX: number;
  mcpY: number;
  mcpZ: number;
  proxLen: number;
  midLen: number;
  distLen: number;
  baseRadius: number;
}

/**
 * Natural anatomical human hand proportions (1 unit ≈ 19 mm).
 * Cross-sectional radii & knuckle spacing match real finger fullness over standard 19 mm keycaps.
 */
const FINGER_SPECS: Record<FingerSlot, FingerDimensions> = {
  pinky: {
    slot: 'pinky',
    fingerIdx: 0,
    mcpBoneIdx: 1,
    pipBoneIdx: 2,
    dipBoneIdx: 3,
    localX: -1.42,
    mcpY: -0.02,
    mcpZ: -2.18,
    proxLen: 0.94,
    midLen: 0.62,
    distLen: 0.5,
    baseRadius: 0.268,
  },
  ring: {
    slot: 'ring',
    fingerIdx: 1,
    mcpBoneIdx: 4,
    pipBoneIdx: 5,
    dipBoneIdx: 6,
    localX: -0.47,
    mcpY: 0.09,
    mcpZ: -2.42,
    proxLen: 1.18,
    midLen: 0.76,
    distLen: 0.56,
    baseRadius: 0.305,
  },
  middle: {
    slot: 'middle',
    fingerIdx: 2,
    mcpBoneIdx: 7,
    pipBoneIdx: 8,
    dipBoneIdx: 9,
    localX: 0.49,
    mcpY: 0.14,
    mcpZ: -2.54,
    proxLen: 1.28,
    midLen: 0.82,
    distLen: 0.58,
    baseRadius: 0.324,
  },
  index: {
    slot: 'index',
    fingerIdx: 3,
    mcpBoneIdx: 10,
    pipBoneIdx: 11,
    dipBoneIdx: 12,
    localX: 1.44,
    mcpY: 0.08,
    mcpZ: -2.42,
    proxLen: 1.14,
    midLen: 0.74,
    distLen: 0.56,
    baseRadius: 0.318,
  },
};

export interface FingerBoneRig {
  slot: FingerSlot;
  mcpBone: THREE.Bone;
  pipBone: THREE.Bone;
  dipBone: THREE.Bone;
  tipMarker: THREE.Object3D;
  accentWeight: number;
  touchWeight: number;
  /** -1 = bottom curl, 0 = home drop, +1 = top forward push */
  rowSign: number;
  /** Traveling force wave front [0..1] along dorsal tendon -> fingertip */
  chargeWave: number;
  /** Overall kinetic energy flow intensity [0..1] */
  energyStrength: number;
}

export interface FingerAngles {
  mcpYaw: number;
  mcpPitch: number;
  pipPitch: number;
  dipPitch: number;
  tipX: number;
  tipY: number;
  tipZ: number;
}

export interface HandPoseState {
  x: number;
  y: number;
  z: number;
  pitch: number;
  yaw: number;
  roll: number;
  fingers: Record<FingerSlot, FingerAngles>;
}

export interface HandRig3D {
  side: HandSide;
  root: THREE.Group;
  wristPivot: THREE.Group;
  palmBone: THREE.Bone;
  thumbCmcBone: THREE.Bone;
  thumbMcpBone: THREE.Bone;
  thumbIpBone: THREE.Bone;
  fingers: Record<FingerSlot, FingerBoneRig>;
  depthMesh: THREE.SkinnedMesh;
  artMesh: THREE.SkinnedMesh;
  depthMaterial: THREE.ShaderMaterial;
  artMaterial: THREE.ShaderMaterial;
  restWorldX: number;
  restWorldY: number;
  restWorldZ: number;
  state: HandPoseState;
  dispose: () => void;
}

interface MeshBuilderBuffers {
  positions: number[];
  indices: number[];
  skinIndices: number[];
  skinWeights: number[];
  progress: number[];
  fingerIds: number[];
  tendonFingerIds: number[];
  creases: number[];
  ridges: number[];
  nailMask: number[];
}

function createBuffers(): MeshBuilderBuffers {
  return {
    positions: [],
    indices: [],
    skinIndices: [],
    skinWeights: [],
    progress: [],
    fingerIds: [],
    tendonFingerIds: [],
    creases: [],
    ridges: [],
    nailMask: [],
  };
}

function pushVertex(
  buf: MeshBuilderBuffers,
  x: number,
  y: number,
  z: number,
  b0: number,
  w0: number,
  b1: number,
  w1: number,
  prog: number,
  fingerId: number,
  crease: number,
  ridge: number,
  nail = 0,
  tendonFingerId = fingerId
): number {
  const idx = buf.positions.length / 3;
  const sum = w0 + w1;
  const nw0 = sum > 0.0001 ? w0 / sum : 1;
  const nw1 = sum > 0.0001 ? w1 / sum : 0;
  buf.positions.push(x, y, z);
  buf.skinIndices.push(b0, b1, 0, 0);
  buf.skinWeights.push(nw0, nw1, 0, 0);
  buf.progress.push(prog);
  buf.fingerIds.push(fingerId);
  buf.tendonFingerIds.push(tendonFingerId);
  buf.creases.push(crease);
  buf.ridges.push(ridge);
  buf.nailMask.push(nail);
  return idx;
}

function pushTri(
  buf: MeshBuilderBuffers,
  a: number,
  b: number,
  c: number,
  flipWinding: boolean
): void {
  if (a === b || b === c || a === c) return;
  if (flipWinding) {
    buf.indices.push(a, c, b);
  } else {
    buf.indices.push(a, b, c);
  }
}

function pushQuad(
  buf: MeshBuilderBuffers,
  a: number,
  b: number,
  c: number,
  d: number,
  flipWinding: boolean
): void {
  pushTri(buf, a, b, c, flipWinding);
  pushTri(buf, a, c, d, flipWinding);
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Evaluate anatomical distal contour across the 61 palm columns (`c = 0 .. 60`) at row `v ∈ [0, 1]`.
 *
 * Column topology (`61` columns):
 *  - `0..12`:  Pinky (`12` segments)
 *  - `12..16`: Web 1 (Pinky–Ring interdigital skin saddle)
 *  - `16..28`: Ring
 *  - `28..32`: Web 2 (Ring–Middle saddle)
 *  - `32..44`: Middle
 *  - `44..48`: Web 3 (Middle–Index saddle)
 *  - `48..60`: Index
 *
 * Every vertex on the palm-to-finger rings and palm-to-thumb collar is SHARED by index,
 * producing ONE single watertight manifold human hand mesh with ZERO jagged glove cuts or seams!
 */
function buildUnifiedHandGeometry(
  side: HandSide,
  thumbCmcPos: THREE.Vector3,
  thumbCmcQuat: THREE.Quaternion
): THREE.BufferGeometry {
  const s = side === 'left' ? 1 : -1;
  const flip = s < 0;
  const buf = createBuffers();

  const F_SEG = 12;
  const W_SEG = 4;
  const COLS = 60; // 0..60 (61 columns)
  const PALM_ROWS = 18; // iz = 0 (mid-palm) .. 18 (distal web/knuckle boundary)

  const FINGER_LIST: FingerDimensions[] = [
    FINGER_SPECS.pinky,
    FINGER_SPECS.ring,
    FINGER_SPECS.middle,
    FINGER_SPECS.index,
  ];
  const F_STARTS = [0, 16, 32, 48];
  const WEB_STARTS = [12, 28, 44];

  const isWebInteriorCol = (c: number): boolean =>
    (c > 12 && c < 16) || (c > 28 && c < 32) || (c > 44 && c < 48);

  const dGrid: number[][] = Array.from({ length: PALM_ROWS + 1 }, () => new Array(COLS + 1).fill(-1));
  const pGrid: number[][] = Array.from({ length: PALM_ROWS + 1 }, () => new Array(COLS + 1).fill(-1));

  // Helper: map column c ∈ [0..60] to distal target (x, yCenter, zFront, rX, rY, fingerBone, isWeb, webDepth)
  interface DistalColInfo {
    x: number;
    yCenter: number;
    zDistal: number;
    dyOval: number;
    boneIdx: number;
    boneBlend: number;
    webVal: number;
    knuckleDome: number;
  }

  const evalDistalCol = (c: number): DistalColInfo => {
    // Check if c belongs to one of the 4 fingers (inclusive of edges 0,12,16,28,32,44,48,60)
    for (let f = 0; f < 4; f++) {
      const c0 = F_STARTS[f];
      const c1 = c0 + F_SEG;
      if (c >= c0 && c <= c1) {
        const spec = FINGER_LIST[f];
        const u = (c - c0) / F_SEG; // 0 .. 1
        const theta = u * Math.PI;
        const rX = spec.baseRadius * 1.03;
        const rY = spec.baseRadius * 0.94;
        return {
          x: spec.localX - Math.cos(theta) * rX,
          yCenter: spec.mcpY,
          zDistal: spec.mcpZ + 0.04,
          dyOval: Math.sin(theta) * rY,
          boneIdx: spec.mcpBoneIdx,
          boneBlend: 0.9,
          webVal: 0,
          knuckleDome: Math.sin(theta),
        };
      }
    }

    // Otherwise c lies strictly inside one of the 3 interdigital webs (13..15, 29..31, 45..47)
    for (let w = 0; w < 3; w++) {
      const w0 = WEB_STARTS[w];
      if (c > w0 && c < w0 + W_SEG) {
        const fL = FINGER_LIST[w];
        const fR = FINGER_LIST[w + 1];
        const u = (c - w0) / W_SEG; // 0.25, 0.5, 0.75
        const xL = fL.localX + fL.baseRadius * 1.03;
        const xR = fR.localX - fR.baseRadius * 1.03;
        const zL = fL.mcpZ + 0.04;
        const zR = fR.mcpZ + 0.04;
        // Web saddle U-curve recesses gently behind the finger MCP pockets
        const arch = Math.sin(u * Math.PI);
        const yMid = THREE.MathUtils.lerp(fL.mcpY, fR.mcpY, u) - arch * 0.075;
        const zWeb = THREE.MathUtils.lerp(zL, zR, u) + arch * 0.28;
        return {
          x: THREE.MathUtils.lerp(xL, xR, u),
          yCenter: yMid,
          zDistal: zWeb,
          dyOval: 0, // dorsal & palmar weld cleanly at iz = PALM_ROWS!
          boneIdx: u < 0.5 ? fL.mcpBoneIdx : fR.mcpBoneIdx,
          boneBlend: 0.35,
          webVal: arch,
          knuckleDome: 0,
        };
      }
    }

    return {
      x: 0,
      yCenter: 0,
      zDistal: -2.3,
      dyOval: 0,
      boneIdx: 0,
      boneBlend: 0,
      webVal: 0,
      knuckleDome: 0,
    };
  };

  const distalCols: DistalColInfo[] = [];
  for (let c = 0; c <= COLS; c++) {
    distalCols.push(evalDistalCol(c));
  }

  // Thumb collar runs along radial palm border c = 60, iz = 2 .. 10
  const THUMB_START_IZ = 2;
  const THUMB_END_IZ = 10;

  // 1. Build unified Dorsal & Palmar grid vertices for the Palm (iz = 0 .. PALM_ROWS)
  const zMidPalmRear = -0.52;
  for (let iz = 0; iz <= PALM_ROWS; iz++) {
    const v = iz / PALM_ROWS; // 0 = rear mid-palm, 1 = distal knuckles/webs
    const vSmooth = smoothstep(0.0, 1.0, v);

    // Thumb collar profile along c = 60 (iz = 2..10 opens smoothly into thumb!)
    const inThumbPort = iz > THUMB_START_IZ && iz < THUMB_END_IZ;
    const thumbU = inThumbPort
      ? (iz - THUMB_START_IZ) / (THUMB_END_IZ - THUMB_START_IZ)
      : 0;
    const thumbOpen = inThumbPort ? Math.sin(thumbU * Math.PI) : 0;

    for (let c = 0; c <= COLS; c++) {
      const colFrac = c / COLS; // 0 (pinky) .. 1 (index/thumb)
      const dist = distalCols[c];

      // Mid-palm rear cross section matches fuller metacarpal breadth (-1.54 .. +1.64)
      const xRear = THREE.MathUtils.lerp(-1.54, 1.64, colFrac);
      const xLocal = THREE.MathUtils.lerp(xRear, dist.x, vSmooth);

      // Gentle carpal rear curve (outer edges curve softly backward)
      const zRear = zMidPalmRear + 0.14 * Math.pow((colFrac - 0.52) * 2, 2);
      const zLocal = THREE.MathUtils.lerp(zRear, dist.zDistal, v);

      // Transverse metacarpal arch (back of hand arches gently higher in middle)
      const archY =
        (0.14 * Math.sin(colFrac * Math.PI) - 0.05 * (1 - colFrac)) * (1 - v * 0.25);

      // Rear cross-section thickness tapers smoothly to 0 at edges c=0 and c=60
      const edgeEnv = Math.sin(colFrac * Math.PI);
      const rearHalfH = 0.4 * Math.pow(edgeEnv, 0.56);

      // Distal half-thickness: finger ovals keep dyOval, webs taper smoothly to 0 at iz = PALM_ROWS
      const webRound = isWebInteriorCol(c)
        ? Math.sqrt(Math.max(0, 1 - v * v)) * 0.2 * dist.webVal
        : 0;

      // Subtle dorsal metacarpal tendon cords fanning gracefully from wrist to each knuckle
      let tendonRidge = 0;
      let bestTendonFinger = -1;
      let bestTendonStrength = 0;
      for (let f = 0; f < 4; f++) {
        const spec = FINGER_LIST[f];
        const tendonX = THREE.MathUtils.lerp(spec.localX * 0.58 + 0.06, spec.localX, v);
        const dxT = xLocal - tendonX;
        const tVal = Math.exp(-(dxT * dxT) / (2 * 0.16 * 0.16));
        tendonRidge += tVal;
        if (tVal > bestTendonStrength) {
          bestTendonStrength = tVal;
          bestTendonFinger = spec.fingerIdx;
        }
      }
      const dorsalTendonOwner = bestTendonStrength > 0.24 ? bestTendonFinger : -1;
      tendonRidge =
        Math.min(1, tendonRidge) *
        smoothstep(0.05, 0.72, v) *
        (1 - smoothstep(0.84, 1.0, v) * 0.45) *
        edgeEnv;

      // Subtle anatomical knuckle swell just behind the MCP line (v ≈ 0.85..0.96)
      const knuckleHill =
        dist.knuckleDome * 0.048 * Math.exp(-Math.pow((v - 0.88) / 0.11, 2));

      // Gentle palmar hollow & thenar pad
      const palmarHollow = -0.045 * Math.sin(colFrac * Math.PI) * Math.sin(v * Math.PI);
      const thenarPad =
        0.17 *
        smoothstep(0.55, 0.92, colFrac) *
        (1 - smoothstep(0.15, 0.75, v)) *
        Math.sin(v * Math.PI);

      const yCenter = THREE.MathUtils.lerp(archY, dist.yCenter, vSmooth);
      const halfHDorsal =
        THREE.MathUtils.lerp(rearHalfH, dist.dyOval, vSmooth) +
        webRound +
        tendonRidge * 0.036 +
        knuckleHill;
      const halfHPalmar =
        THREE.MathUtils.lerp(rearHalfH * 1.05, dist.dyOval, vSmooth) +
        webRound +
        palmarHollow +
        thenarPad;

      // Smooth thumb collar opening along c = 60, iz = 3..9
      const collarSpread = c === COLS ? 0.28 * thumbOpen : 0;
      const yDorsal = yCenter + halfHDorsal + collarSpread * 0.85;
      const yPalmar = yCenter - halfHPalmar - collarSpread * 1.15;

      // Smooth skin weight blending toward finger MCP near distal boundary
      const boneW =
        iz === PALM_ROWS
          ? dist.boneBlend
          : smoothstep(0.68, 1.0, v) * dist.boneBlend * 0.75;

      const prog = THREE.MathUtils.lerp(0.0, 0.36, v);
      const dorsalCrease =
        dist.webVal * smoothstep(0.7, 1.0, v) * 0.38 +
        dist.knuckleDome * Math.exp(-Math.pow((v - 0.88) / 0.06, 2)) * 0.16;
      const palmarCrease =
        dist.webVal * smoothstep(0.7, 1.0, v) * 0.42 +
        0.14 * Math.exp(-Math.pow((v - 0.52) / 0.08, 2));

      // Check if dorsal & palmar share the exact same boundary vertex
      const isSharedOuterEdge =
        (c === 0) ||
        (c === COLS && !inThumbPort) ||
        (iz === PALM_ROWS && dist.dyOval < 0.0001);

      if (isSharedOuterEdge) {
        const yAvg = 0.5 * (yDorsal + yPalmar);
        const idx = pushVertex(
          buf,
          xLocal * s,
          yAvg,
          zLocal,
          0,
          1 - boneW,
          dist.boneIdx,
          boneW,
          prog,
          -1,
          Math.max(dorsalCrease, palmarCrease),
          tendonRidge * 0.6,
          0,
          dorsalTendonOwner
        );
        dGrid[iz][c] = idx;
        pGrid[iz][c] = idx;
      } else {
        dGrid[iz][c] = pushVertex(
          buf,
          xLocal * s,
          yDorsal,
          zLocal,
          0,
          1 - boneW,
          dist.boneIdx,
          boneW,
          prog,
          -1,
          dorsalCrease,
          tendonRidge,
          0,
          dorsalTendonOwner
        );
        pGrid[iz][c] = pushVertex(
          buf,
          xLocal * s,
          yPalmar,
          zLocal,
          0,
          1 - boneW,
          dist.boneIdx,
          boneW,
          prog,
          -1,
          palmarCrease,
          0,
          0,
          -1
        );
      }
    }
  }

  // Build Palm triangles (dorsal faces +Y, palmar faces -Y)
  for (let iz = 0; iz < PALM_ROWS; iz++) {
    for (let c = 0; c < COLS; c++) {
      // Dorsal quad: (a, d, cV, b) -> outward +Y
      pushQuad(
        buf,
        dGrid[iz][c],
        dGrid[iz][c + 1],
        dGrid[iz + 1][c + 1],
        dGrid[iz + 1][c],
        flip
      );
      // Palmar quad: (a, b, cV, d) -> outward -Y
      pushQuad(
        buf,
        pGrid[iz][c],
        pGrid[iz + 1][c],
        pGrid[iz + 1][c + 1],
        pGrid[iz][c + 1],
        flip
      );
    }
  }

  // 2. Extrude ALL 4 FINGERS seamlessly from their exact shared 24-vertex base rings at iz = PALM_ROWS!
  for (let f = 0; f < 4; f++) {
    const spec = FINGER_LIST[f];
    const cStart = F_STARTS[f];

    // Ring 0 = exact shared 24-vertex base loop from the distal palm (iz = PALM_ROWS)
    const ring0: number[] = [];
    for (let j = 0; j < F_SEG; j++) ring0.push(dGrid[PALM_ROWS][cStart + j]); // top 0..11 (+X)
    for (let j = F_SEG; j > 0; j--) ring0.push(pGrid[PALM_ROWS][cStart + j]); // bottom 12..1 (-X)

    const L1 = spec.proxLen;
    const L2 = spec.midLen;
    const L3 = spec.distLen;
    const totalLen = L1 + L2 + L3;
    const axialRings = 30;
    const RING_VERTS = F_SEG * 2; // 24

    let prevRing = ring0;

    for (let ia = 1; ia <= axialRings; ia++) {
      const t = ia / axialRings; // > 0 .. 1
      const distFromMcp = t * totalLen;
      const u = t;

      const uPip = L1 / totalLen;
      const uDip = (L1 + L2) / totalLen;

      // Taper smoothly along natural human finger silhouette (avoid overly pinched phalanges)
      let rW = spec.baseRadius;
      const baseTaper = THREE.MathUtils.lerp(1.03, 0.78, Math.pow(u, 0.85));
      const proxWaist = -0.025 * Math.sin(THREE.MathUtils.clamp(u / uPip, 0, 1) * Math.PI);
      const midWaist =
        -0.02 * Math.sin(THREE.MathUtils.clamp((u - uPip) / (uDip - uPip), 0, 1) * Math.PI);
      // Gentle anatomical PIP & DIP knuckle contour (subtle definition, zero balls)
      const pipSwell = 0.036 * Math.exp(-Math.pow((u - uPip) / 0.06, 2));
      const dipSwell = 0.024 * Math.exp(-Math.pow((u - uDip) / 0.05, 2));
      rW *= baseTaper + proxWaist + midWaist + pipSwell + dipSwell;

      // Almond fingertip dome over distal 15%
      let tipCap = 1.0;
      if (u > 0.85) {
        const kt = (u - 0.85) / 0.15;
        tipCap = Math.max(0.02, Math.sqrt(Math.max(0, 1 - kt * kt * 0.985)));
      }
      const finalRW = rW * tipCap;
      const finalRH = finalRW * THREE.MathUtils.lerp(0.94, 0.85, u);

      // Smooth bone skin weights: Palm -> MCP -> PIP -> DIP
      let b0 = spec.mcpBoneIdx;
      let w0 = 1.0;
      let b1 = spec.mcpBoneIdx;
      let w1 = 0.0;

      if (distFromMcp < 0.24) {
        const blend = smoothstep(0.0, 0.24, distFromMcp);
        b0 = 0;
        w0 = 1 - blend;
        b1 = spec.mcpBoneIdx;
        w1 = blend;
      } else if (distFromMcp < L1 + 0.18) {
        const blend = smoothstep(L1 - 0.18, L1 + 0.18, distFromMcp);
        b0 = spec.mcpBoneIdx;
        w0 = 1 - blend;
        b1 = spec.pipBoneIdx;
        w1 = blend;
      } else {
        const blend = smoothstep(L1 + L2 - 0.14, L1 + L2 + 0.14, distFromMcp);
        b0 = spec.pipBoneIdx;
        w0 = 1 - blend;
        b1 = spec.dipBoneIdx;
        w1 = blend;
      }

      const prog = THREE.MathUtils.lerp(0.36, 1.0, Math.pow(u, 0.82));
      const pipBand = Math.exp(-Math.pow((u - uPip) / 0.028, 2));
      const dipBand = Math.exp(-Math.pow((u - uDip) / 0.025, 2));
      const nailCuticleBand = Math.exp(-Math.pow((u - 0.83) / 0.018, 2));

      const curRing: number[] = [];
      for (let j = 0; j < RING_VERTS; j++) {
        // Angle theta matches ring0: j=0 -> π (left edge -X), j=6 -> π/2 (top), j=12 -> 0 (right edge +X), j=18 -> 3π/2 (bottom)
        const theta = Math.PI - (j / RING_VERTS) * Math.PI * 2;
        const cx = Math.cos(theta);
        const sy = Math.sin(theta);

        const lx = cx * finalRW;
        let ly = sy * finalRH;

        // Subtle anatomical nail bed & soft crescent plate
        let nailVal = 0;
        if (u > 0.82 && u < 0.985 && sy > 0.34) {
          const uNail = smoothstep(0.82, 0.87, u) * (1 - smoothstep(0.95, 0.99, u));
          const latNail = smoothstep(0.34, 0.65, sy);
          nailVal = uNail * latNail;
          ly -= 0.014 * nailVal * tipCap;
        }

        // Convex palmar fingertip pulp pad
        if (u > 0.78 && sy < -0.15) {
          const padArc = Math.sin(THREE.MathUtils.clamp((u - 0.78) / 0.21, 0, 1) * Math.PI);
          ly -= 0.032 * padArc * Math.abs(sy);
        }

        const dorsalFold =
          sy > 0.25 ? (pipBand * 0.26 + dipBand * 0.2) * smoothstep(0.25, 0.8, sy) : 0;
        const palmarFold =
          sy < -0.25 ? (pipBand * 0.3 + dipBand * 0.22) * smoothstep(-0.25, -0.8, sy) : 0;
        const nailCrease = sy > 0.32 ? nailCuticleBand * 0.34 * smoothstep(0.32, 0.7, sy) : 0;
        const crease = Math.min(1, dorsalFold + palmarFold + nailCrease);
        const ridge = sy > 0.68 ? smoothstep(0.68, 0.98, sy) * (1 - u * 0.45) * 0.55 : 0;

        // Smooth transition from shared palm ring0 z (+0.04) into exact finger bone Z
        const zOffset = THREE.MathUtils.lerp(0.04, 0.0, smoothstep(0.0, 0.16, t));
        const vx = (spec.localX + lx) * s;
        const vy = spec.mcpY + ly;
        const vz = spec.mcpZ + zOffset - distFromMcp;

        curRing.push(
          pushVertex(buf, vx, vy, vz, b0, w0, b1, w1, prog, spec.fingerIdx, crease, ridge, nailVal)
        );
      }

      // Connect prevRing -> curRing cleanly with outward normals
      for (let j = 0; j < RING_VERTS; j++) {
        const jNext = (j + 1) % RING_VERTS;
        pushQuad(buf, prevRing[j], prevRing[jNext], curRing[jNext], curRing[j], flip);
      }
      prevRing = curRing;
    }

    // Close tiny apex cap at fingertip tip center
    const apexIdx = pushVertex(
      buf,
      spec.localX * s,
      spec.mcpY,
      spec.mcpZ - totalLen - 0.01,
      spec.dipBoneIdx,
      1,
      spec.dipBoneIdx,
      0,
      1.0,
      spec.fingerIdx,
      0,
      0,
      0
    );
    for (let j = 0; j < RING_VERTS; j++) {
      const jNext = (j + 1) % RING_VERTS;
      pushTri(buf, prevRing[j], prevRing[jNext], apexIdx, flip);
    }
  }

  // 3. Extrude THUMB seamlessly from its exact 16-vertex shared collar on the medial palm border!
  const thumbCollar: number[] = [];
  thumbCollar.push(dGrid[THUMB_START_IZ][COLS]); // iz=2 (shared rear corner)
  for (let iz = THUMB_START_IZ + 1; iz < THUMB_END_IZ; iz++) thumbCollar.push(dGrid[iz][COLS]); // dorsal 3..9
  thumbCollar.push(dGrid[THUMB_END_IZ][COLS]); // iz=10 (shared 虎口 web saddle)
  for (let iz = THUMB_END_IZ - 1; iz > THUMB_START_IZ; iz--) thumbCollar.push(pGrid[iz][COLS]); // palmar 9..3

  const THUMB_VERTS = thumbCollar.length; // 16
  const TL1 = 0.78;
  const TL2 = 0.64;
  const TL3 = 0.5;
  const thumbTotal = TL1 + TL2 + TL3;
  const thumbRings = 20;

  // Read exact collar vertex world-palm coordinates so Ring 1..5 morph seamlessly out of the palm!
  const collarCoords: THREE.Vector3[] = thumbCollar.map(
    (vi) =>
      new THREE.Vector3(
        buf.positions[vi * 3],
        buf.positions[vi * 3 + 1],
        buf.positions[vi * 3 + 2]
      )
  );

  const _vThumb = new THREE.Vector3();
  const _vCyl = new THREE.Vector3();
  let prevThumbRing = thumbCollar;

  for (let ia = 1; ia <= thumbRings; ia++) {
    const t = ia / thumbRings;
    const dist = t * thumbTotal;
    const zT = -dist;

    let rW = 0.345 * THREE.MathUtils.lerp(1.12, 0.78, Math.pow(t, 0.84));
    const uMcp = TL1 / thumbTotal;
    const uIp = (TL1 + TL2) / thumbTotal;
    rW *=
      1.0 +
      0.03 * Math.exp(-Math.pow((t - uMcp) / 0.06, 2)) +
      0.022 * Math.exp(-Math.pow((t - uIp) / 0.05, 2));

    const tipCap =
      t > 0.84
        ? Math.max(0.02, Math.sqrt(Math.max(0, 1 - Math.pow((t - 0.84) / 0.16, 2) * 0.985)))
        : 1.0;
    const finalRW = rW * tipCap;
    const finalRH = finalRW * 0.9;

    let b0 = 13;
    let w0 = 1;
    let b1 = 13;
    let w1 = 0;
    if (dist < 0.4) {
      const bl = smoothstep(0.0, 0.4, dist);
      b0 = 0;
      w0 = 1 - bl;
      b1 = 13;
      w1 = bl;
    } else if (dist < TL1 + 0.16) {
      const bl = smoothstep(TL1 - 0.16, TL1 + 0.16, dist);
      b0 = 13;
      w0 = 1 - bl;
      b1 = 14;
      w1 = bl;
    } else {
      const bl = smoothstep(TL1 + TL2 - 0.15, TL1 + TL2 + 0.15, dist);
      b0 = 14;
      w0 = 1 - bl;
      b1 = 15;
      w1 = bl;
    }

    const prog = THREE.MathUtils.lerp(0.16, 0.72, Math.pow(t, 0.9));
    const morphBlend = smoothstep(0.0, 0.28, t);

    const curThumbRing: number[] = [];
    for (let j = 0; j < THUMB_VERTS; j++) {
      // Match collar angular ordering: j=0 -> rear (π), j=4 -> top (π/2), j=8 -> front web (0), j=12 -> bottom (3π/2)
      const angle = Math.PI - (j / THUMB_VERTS) * Math.PI * 2;
      const lx = Math.cos(angle) * finalRW;
      const ly = Math.sin(angle) * finalRH;

      _vCyl.set(lx * s, ly, zT).applyQuaternion(thumbCmcQuat).add(thumbCmcPos);
      // Morph cleanly from exact palm collar coordinates into tubular thumb shaft!
      _vThumb.copy(collarCoords[j]).lerp(_vCyl, morphBlend);

      const crease =
        0.18 * Math.exp(-Math.pow((t - uIp) / 0.03, 2)) +
        (Math.sin(angle) < -0.35 ? 0.12 : 0);
      const nailVal =
        t > 0.83 && t < 0.985 && Math.sin(angle) > 0.38
          ? smoothstep(0.83, 0.88, t) * smoothstep(0.38, 0.7, Math.sin(angle))
          : 0;

      curThumbRing.push(
        pushVertex(
          buf,
          _vThumb.x,
          _vThumb.y,
          _vThumb.z,
          b0,
          w0,
          b1,
          w1,
          prog,
          -1,
          crease,
          0,
          nailVal
        )
      );
    }

    for (let j = 0; j < THUMB_VERTS; j++) {
      const jNext = (j + 1) % THUMB_VERTS;
      pushQuad(buf, prevThumbRing[j], curThumbRing[j], curThumbRing[jNext], prevThumbRing[jNext], flip);
    }
    prevThumbRing = curThumbRing;
  }

  // Close thumb apex cap
  _vCyl.set(0, 0, -thumbTotal - 0.01).applyQuaternion(thumbCmcQuat).add(thumbCmcPos);
  const thumbApex = pushVertex(
    buf,
    _vCyl.x,
    _vCyl.y,
    _vCyl.z,
    15,
    1,
    15,
    0,
    0.72,
    -1,
    0,
    0,
    0
  );
  for (let j = 0; j < THUMB_VERTS; j++) {
    const jNext = (j + 1) % THUMB_VERTS;
    pushTri(buf, prevThumbRing[j], thumbApex, prevThumbRing[jNext], flip);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(buf.positions, 3));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(buf.skinIndices, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(buf.skinWeights, 4));
  geo.setAttribute('aProgress', new THREE.Float32BufferAttribute(buf.progress, 1));
  geo.setAttribute('aFingerId', new THREE.Float32BufferAttribute(buf.fingerIds, 1));
  geo.setAttribute('aTendonFingerId', new THREE.Float32BufferAttribute(buf.tendonFingerIds, 1));
  geo.setAttribute('aCrease', new THREE.Float32BufferAttribute(buf.creases, 1));
  geo.setAttribute('aRidge', new THREE.Float32BufferAttribute(buf.ridges, 1));
  geo.setAttribute('aNail', new THREE.Float32BufferAttribute(buf.nailMask, 1));
  geo.setIndex(buf.indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Pass 1: Depth Pre-Pass Skinned Shader (colorWrite: false, depthWrite: true).
 * Prevents internal face/joint double-alpha overlapping while NEVER blocking the keyboard underneath!
 */
function createDepthPrePassMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    colorWrite: false,
    depthWrite: true,
    depthTest: true,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
    uniforms: {
      uMidPalmFade: { value: 1.0 },
    },
    vertexShader: `
      #include <skinning_pars_vertex>
      void main() {
        vec3 transformed = vec3( position );
        #include <skinbase_vertex>
        #include <skinning_vertex>
        gl_Position = projectionMatrix * modelViewMatrix * vec4( transformed, 1.0 );
      }
    `,
    fragmentShader: `
      void main() {
        gl_FragColor = vec4(0.0);
      }
    `,
  });
}

export interface FineArtPalette {
  litColor: number;
  shadowColor: number;
  rimColor: number;
  accentColor: number;
  accentLitColor: number;
  creaseColor: number;
  ridgeColor: number;
  nailColor: number;
  fillAlpha: number;
  rimStrength: number;
  contourStrength: number;
  sssStrength: number;
  ridgeGlow: number;
}

/**
 * Pre-linguistic directional force-flow colors shared across hand shader, cross-finger arcs, and impact ripples:
 * - Top row (forward push): Luminous Cyan-Jade
 * - Home row (grounded drop): Warm Amber-Gold
 * - Bottom row (inward curl): Coral-Vermilion
 */
export function getRowEnergyHex(
  row: 'top' | 'home' | 'bot',
  theme: Hand3DTheme
): { core: number; lit: number } {
  const isNight = theme === 'night';
  if (row === 'top') {
    return isNight ? { core: 0x4fd4e8, lit: 0xc9fbff } : { core: 0x107d94, lit: 0x52c2d6 };
  }
  if (row === 'bot') {
    return isNight ? { core: 0xf07867, lit: 0xffd0c7 } : { core: 0xb6362c, lit: 0xe36b60 };
  }
  return isNight ? { core: 0xf4b96c, lit: 0xffe9c2 } : { core: 0xc0521e, lit: 0xe68852 };
}

/**
 * Calibrated translucent fine-art palettes:
 * Every mode maintains clear see-through transparency (`0.16..0.44` base fill + crisp silhouette contours)
 * so the keyboard underneath remains legible while hands look like refined sculptural glass / ink-wash art.
 */
export function getFineArtPalette(style: HandVisualStyle3D, theme: Hand3DTheme): FineArtPalette {
  const isNight = theme === 'night';
  switch (style) {
    case 'frosted_glass':
      return {
        litColor: isNight ? 0xdfe9f3 : 0x7e8791,
        shadowColor: isNight ? 0x5c7289 : 0x444b52,
        rimColor: isNight ? 0xeef7ff : 0x262e36,
        accentColor: isNight ? 0xf4b96c : 0xc0521e,
        accentLitColor: isNight ? 0xffe5bd : 0xe3844e,
        creaseColor: isNight ? 0x35485c : 0x2e343b,
        ridgeColor: isNight ? 0xc8dff4 : 0x5a646e,
        nailColor: isNight ? 0xf2f7fc : 0xbdb7ad,
        fillAlpha: isNight ? 0.34 : 0.32,
        rimStrength: isNight ? 0.72 : 0.62,
        contourStrength: isNight ? 0.44 : 0.64,
        sssStrength: 0.45,
        ridgeGlow: 0.16,
      };
    case 'silk_ribbon':
      // Rice-Paper & Gongbi Ink-Wash Translucent Hand (水墨工筆)
      return {
        litColor: isNight ? 0xd0d6de : 0x9b9285,
        shadowColor: isNight ? 0x4c5664 : 0x574e44,
        rimColor: isNight ? 0xeaf0f7 : 0x1e1a16,
        accentColor: isNight ? 0xebb26c : 0xb64a1c,
        accentLitColor: isNight ? 0xffdfb2 : 0xdc7d48,
        creaseColor: isNight ? 0x2b323d : 0x332b24,
        ridgeColor: isNight ? 0xaab4c0 : 0x4f463d,
        nailColor: isNight ? 0xe2e7ee : 0xcbc3b7,
        fillAlpha: isNight ? 0.42 : 0.4,
        rimStrength: 0.36,
        contourStrength: isNight ? 0.72 : 0.88,
        sssStrength: 0.24,
        ridgeGlow: 0.1,
      };
    case 'rim_fresnel':
      // Ultra-Clear Line-Art Glass Contour (流光線描)
      return {
        litColor: isNight ? 0x3a5168 : 0x7b8691,
        shadowColor: isNight ? 0x1a2836 : 0x535e69,
        rimColor: isNight ? 0xdaf0ff : 0x1c2834,
        accentColor: isNight ? 0xffc67a : 0xb84616,
        accentLitColor: isNight ? 0xffe4b8 : 0xde723c,
        creaseColor: isNight ? 0x26384a : 0x283440,
        ridgeColor: isNight ? 0x9ac6ea : 0x384959,
        nailColor: isNight ? 0xc2ddf2 : 0x62707d,
        fillAlpha: 0.13,
        rimStrength: 0.92,
        contourStrength: 0.94,
        sssStrength: 0.18,
        ridgeGlow: 0.24,
      };
    case 'tendon_kinetic':
      // Translucent Tendon & Qi Flow (肌脈流韻)
      return {
        litColor: isNight ? 0x96aec4 : 0x767d85,
        shadowColor: isNight ? 0x3b4e63 : 0x474d54,
        rimColor: isNight ? 0xcce4fa : 0x23303b,
        accentColor: isNight ? 0xffc470 : 0xc04c18,
        accentLitColor: isNight ? 0xffe2b0 : 0xe37d44,
        creaseColor: isNight ? 0x263647 : 0x2e353d,
        ridgeColor: isNight ? 0xffd088 : 0xc25420,
        nailColor: isNight ? 0xd2e1ee : 0xa9a399,
        fillAlpha: 0.26,
        rimStrength: 0.75,
        contourStrength: 0.56,
        sssStrength: 0.35,
        ridgeGlow: 0.92,
      };
    case 'minimal_silhouette':
      // Translucent Biological Motion Shadow (淡墨剪影)
      return {
        litColor: isNight ? 0x667b92 : 0x464b52,
        shadowColor: isNight ? 0x344457 : 0x282b30,
        rimColor: isNight ? 0xa3bad0 : 0x191b1f,
        accentColor: isNight ? 0xdfae70 : 0xa6461c,
        accentLitColor: isNight ? 0xf2cfa0 : 0xc96938,
        creaseColor: isNight ? 0x1e2836 : 0x1b1d21,
        ridgeColor: isNight ? 0x7b90a6 : 0x41454c,
        nailColor: isNight ? 0x7b90a6 : 0x52575e,
        fillAlpha: 0.45,
        rimStrength: 0.34,
        contourStrength: 0.48,
        sssStrength: 0.12,
        ridgeGlow: 0.0,
      };
  }
}

function createArtisticHandMaterial(
  palette: FineArtPalette,
  theme: Hand3DTheme,
  masterOpacity: number,
  midPalmFade: boolean
): THREE.ShaderMaterial {
  const topHex = getRowEnergyHex('top', theme);
  const botHex = getRowEnergyHex('bot', theme);
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: true,
    depthFunc: THREE.LessEqualDepth,
    side: THREE.FrontSide,
    uniforms: {
      uLitColor: { value: new THREE.Color(palette.litColor) },
      uShadowColor: { value: new THREE.Color(palette.shadowColor) },
      uRimColor: { value: new THREE.Color(palette.rimColor) },
      uAccentColor: { value: new THREE.Color(palette.accentColor) },
      uAccentLitColor: { value: new THREE.Color(palette.accentLitColor) },
      uTopColor: { value: new THREE.Color(topHex.core) },
      uTopLitColor: { value: new THREE.Color(topHex.lit) },
      uBotColor: { value: new THREE.Color(botHex.core) },
      uBotLitColor: { value: new THREE.Color(botHex.lit) },
      uCreaseColor: { value: new THREE.Color(palette.creaseColor) },
      uRidgeColor: { value: new THREE.Color(palette.ridgeColor) },
      uNailColor: { value: new THREE.Color(palette.nailColor) },
      uFillAlpha: { value: palette.fillAlpha },
      uRimStrength: { value: palette.rimStrength },
      uContourStrength: { value: palette.contourStrength },
      uSssStrength: { value: palette.sssStrength },
      uRidgeGlow: { value: palette.ridgeGlow },
      uMasterOpacity: { value: masterOpacity },
      uMidPalmFade: { value: midPalmFade ? 1.0 : 0.0 },
      uWarmActive: { value: 1.0 },
      uKineticFlow: { value: 1.0 },
      uFingerAccent: { value: new THREE.Vector4(0, 0, 0, 0) },
      uFingerTouch: { value: new THREE.Vector4(0, 0, 0, 0) },
      uFingerRow: { value: new THREE.Vector4(0, 0, 0, 0) },
      uFingerCharge: { value: new THREE.Vector4(0, 0, 0, 0) },
      uFingerEnergy: { value: new THREE.Vector4(0, 0, 0, 0) },
      uKeyDir: { value: new THREE.Vector3(0.36, 0.8, 0.48).normalize() },
      uRimDir: { value: new THREE.Vector3(-0.42, 0.56, -0.71).normalize() },
    },
    vertexShader: `
      #include <skinning_pars_vertex>
      attribute float aProgress;
      attribute float aFingerId;
      attribute float aTendonFingerId;
      attribute float aCrease;
      attribute float aRidge;
      attribute float aNail;

      varying vec3 vNormalView;
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;
      varying float vProgress;
      varying float vFingerId;
      varying float vTendonFingerId;
      varying float vCrease;
      varying float vRidge;
      varying float vNail;

      void main() {
        vec3 objectNormal = vec3( normal );
        vec3 transformed = vec3( position );
        #include <skinbase_vertex>
        #include <skinnormal_vertex>
        #include <skinning_vertex>

        vec4 mvPosition = modelViewMatrix * vec4( transformed, 1.0 );
        vNormalView = normalize( normalMatrix * objectNormal );
        vWorldNormal = normalize( mat3( modelMatrix ) * objectNormal );
        vViewDir = normalize( -mvPosition.xyz );
        vProgress = aProgress;
        vFingerId = aFingerId;
        vTendonFingerId = aTendonFingerId;
        vCrease = aCrease;
        vRidge = aRidge;
        vNail = aNail;
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      uniform vec3 uLitColor;
      uniform vec3 uShadowColor;
      uniform vec3 uRimColor;
      uniform vec3 uAccentColor;
      uniform vec3 uAccentLitColor;
      uniform vec3 uTopColor;
      uniform vec3 uTopLitColor;
      uniform vec3 uBotColor;
      uniform vec3 uBotLitColor;
      uniform vec3 uCreaseColor;
      uniform vec3 uRidgeColor;
      uniform vec3 uNailColor;

      uniform float uFillAlpha;
      uniform float uRimStrength;
      uniform float uContourStrength;
      uniform float uSssStrength;
      uniform float uRidgeGlow;
      uniform float uMasterOpacity;
      uniform float uMidPalmFade;
      uniform float uWarmActive;
      uniform float uKineticFlow;
      uniform vec4 uFingerAccent;
      uniform vec4 uFingerTouch;
      uniform vec4 uFingerRow;
      uniform vec4 uFingerCharge;
      uniform vec4 uFingerEnergy;
      uniform vec3 uKeyDir;
      uniform vec3 uRimDir;

      varying vec3 vNormalView;
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;
      varying float vProgress;
      varying float vFingerId;
      varying float vTendonFingerId;
      varying float vCrease;
      varying float vRidge;
      varying float vNail;

      float getFingerScalar(vec4 v, float fid) {
        if (fid < -0.5) return 0.0;
        if (fid < 0.5) return v.x;
        if (fid < 1.5) return v.y;
        if (fid < 2.5) return v.z;
        return v.w;
      }

      void main() {
        // Ultra-smooth mid-palm cross-section forward dissolve (0% at rear -> 100% crisp fingertips!)
        float forwardReveal = mix(
          1.0,
          smoothstep(0.0, 0.34, vProgress) * mix(0.32, 1.0, smoothstep(0.24, 0.94, vProgress)),
          uMidPalmFade
        );
        if (forwardReveal < 0.008) discard;

        vec3 N = normalize(vNormalView);
        vec3 NW = normalize(vWorldNormal);
        vec3 V = normalize(vViewDir);
        float ndotv = clamp(abs(dot(N, V)), 0.0, 1.0);

        float rawAccent = getFingerScalar(uFingerAccent, vFingerId);
        float rawTouch = getFingerScalar(uFingerTouch, vFingerId);
        float ownerId = vFingerId >= -0.5 ? vFingerId : vTendonFingerId;
        float rowVal = getFingerScalar(uFingerRow, ownerId);
        float chargePos = getFingerScalar(uFingerCharge, ownerId);
        float energyAmt = getFingerScalar(uFingerEnergy, ownerId) * uKineticFlow;

        // Directional row hue (Top = cyan push, Home = amber anchor, Bot = coral curl)
        float topMix = clamp(rowVal, 0.0, 1.0) * uKineticFlow;
        float botMix = clamp(-rowVal, 0.0, 1.0) * uKineticFlow;
        vec3 dirColor = mix(uAccentColor, uTopColor, topMix);
        dirColor = mix(dirColor, uBotColor, botMix);
        vec3 dirLitColor = mix(uAccentLitColor, uTopLitColor, topMix);
        dirLitColor = mix(dirLitColor, uBotLitColor, botMix);

        float tipFocus = smoothstep(0.26, 0.94, vProgress);
        float accent = rawAccent * uWarmActive * tipFocus;
        float touchGlow = rawTouch * smoothstep(0.72, 0.98, vProgress);

        // Traveling kinetic force wave: gathers at dorsal palm tendon -> surges through phalanges -> snaps at fingertip
        float waveCenter = mix(0.14, 1.04, clamp(chargePos, 0.0, 1.0));
        float distWave = vProgress - waveCenter;
        float sigma = distWave > 0.0 ? 0.075 : 0.22;
        float waveBand = exp(-(distWave * distWave) / (2.0 * sigma * sigma));
        float isPalmTendon = (vFingerId < -0.5 && vTendonFingerId >= -0.5) ? 1.0 : 0.0;
        float tendonMask = isPalmTendon > 0.5
          ? smoothstep(0.12, 0.62, vRidge) * smoothstep(0.06, 0.34, vProgress) * 1.15
          : mix(0.72, 1.22, vRidge);
        float energyWave = waveBand * energyAmt * tendonMask;

        // Wrapped artistic diffuse
        float wrapLight = clamp(dot(NW, uKeyDir) * 0.52 + 0.48, 0.0, 1.0);
        float softTone = smoothstep(0.08, 0.96, wrapLight);
        vec3 baseShade = mix(uShadowColor, uLitColor, softTone);

        // Delicate anatomical crease shading & fingernail plate luster
        baseShade = mix(baseShade, uCreaseColor, clamp(vCrease * 0.42, 0.0, 0.44));
        baseShade = mix(baseShade, uNailColor, clamp(vNail * 0.42, 0.0, 0.42));

        // Subsurface glow along thin finger sides
        float backLight = pow(clamp(dot(NW, uRimDir) * 0.5 + 0.5, 0.0, 1.0), 2.2);
        baseShade += uLitColor * (backLight * uSssStrength * 0.22);

        // Directional active-finger force coloration + traveling Qi wave + fingertip impact bloom
        vec3 activeShade = mix(dirColor, dirLitColor, softTone);
        vec3 col = mix(baseShade, activeShade, clamp(accent * 0.82, 0.0, 0.92));
        col = mix(col, dirLitColor, clamp(energyWave * 0.72 + touchGlow * 0.62, 0.0, 0.94));
        col += dirLitColor * (energyWave * 0.24 + touchGlow * 0.28);

        // Dorsal metacarpal tendons (energized on active finger)
        float tendonEnergyBoost = isPalmTendon > 0.5 ? energyWave * 0.95 : energyWave * 0.4;
        float ridgeFactor = vRidge * uRidgeGlow * (0.45 + 0.55 * max(rawAccent, 0.15));
        vec3 ridgeTint = mix(uRidgeColor, dirLitColor, clamp(energyAmt * 0.85, 0.0, 0.92));
        col = mix(col, ridgeTint, clamp(ridgeFactor * 0.72 + tendonEnergyBoost * 0.65, 0.0, 0.9));

        // Fine silverpoint / gongbi contour edge
        float fresnel = pow(1.0 - ndotv, 2.3);
        float inkContour = smoothstep(0.5, 0.88, 1.0 - ndotv) * uContourStrength;
        vec3 contourTint = mix(uRimColor, dirLitColor, clamp(accent * 0.82 + energyWave * 0.65, 0.0, 0.95));
        col = mix(col, contourTint, clamp(inkContour * 0.78 + fresnel * uRimStrength * 0.38, 0.0, 0.94));

        // See-through glass translucency with crisp energy pulse punch
        float rimAlphaBoost = fresnel * uRimStrength * 0.46 + inkContour * 0.34;
        float accentAlphaBoost =
          rawAccent * tipFocus * 0.18 +
          touchGlow * 0.2 +
          energyWave * 0.24 +
          ridgeFactor * 0.22;
        float finalAlpha = clamp(
          (uFillAlpha + rimAlphaBoost + accentAlphaBoost) * forwardReveal * uMasterOpacity,
          0.0,
          0.9
        );

        gl_FragColor = vec4(col, finalAlpha);
      }
    `,
  });
}

function createDefaultPose(side: HandSide): HandPoseState {
  const homes = FINGER_HOME_COORDS[side];
  return {
    x: side === 'left' ? -3.02 : 3.02,
    y: 1.12,
    z: 4.18,
    pitch: -0.1,
    yaw: side === 'left' ? -0.025 : 0.025,
    roll: side === 'left' ? -0.04 : 0.04,
    fingers: {
      pinky: { mcpYaw: 0, mcpPitch: -0.1, pipPitch: -0.46, dipPitch: -0.32, tipX: homes.pinky.x, tipY: 0.24, tipZ: homes.pinky.z },
      ring: { mcpYaw: 0, mcpPitch: -0.12, pipPitch: -0.5, dipPitch: -0.34, tipX: homes.ring.x, tipY: 0.24, tipZ: homes.ring.z },
      middle: { mcpYaw: 0, mcpPitch: -0.13, pipPitch: -0.52, dipPitch: -0.36, tipX: homes.middle.x, tipY: 0.24, tipZ: homes.middle.z },
      index: { mcpYaw: 0, mcpPitch: -0.12, pipPitch: -0.48, dipPitch: -0.33, tipX: homes.index.x, tipY: 0.24, tipZ: homes.index.z },
    },
  };
}

/**
 * Create a seamless, single-manifold, depth-peeled translucent 3D anatomical hand.
 */
export function createArticulatedHand3D(
  side: HandSide,
  initialStyle: HandVisualStyle3D,
  theme: Hand3DTheme,
  _isSoftwareGl: boolean,
  midPalmFade = true
): HandRig3D {
  const s = side === 'left' ? 1 : -1;

  const root = new THREE.Group();
  root.name = `hand3d_${side}`;

  const wristPivot = new THREE.Group();
  root.add(wristPivot);

  const bones: THREE.Bone[] = [];

  // Bone 0: Palm root
  const palmBone = new THREE.Bone();
  palmBone.name = `${side}_palm`;
  bones.push(palmBone);

  const fingers = {} as Record<FingerSlot, FingerBoneRig>;

  // Bones 1..12: 4 fingers x 3 bones (MCP -> PIP -> DIP)
  for (const slot of FINGER_ORDER) {
    const spec = FINGER_SPECS[slot];

    const mcpBone = new THREE.Bone();
    mcpBone.name = `${side}_${slot}_mcp`;
    mcpBone.position.set(spec.localX * s, spec.mcpY, spec.mcpZ);
    palmBone.add(mcpBone);

    const pipBone = new THREE.Bone();
    pipBone.name = `${side}_${slot}_pip`;
    pipBone.position.set(0, 0, -spec.proxLen);
    mcpBone.add(pipBone);

    const dipBone = new THREE.Bone();
    dipBone.name = `${side}_${slot}_dip`;
    dipBone.position.set(0, 0, -spec.midLen);
    pipBone.add(dipBone);

    const tipMarker = new THREE.Object3D();
    tipMarker.position.set(0, -spec.baseRadius * 0.38, -spec.distLen * 0.96);
    dipBone.add(tipMarker);

    bones.push(mcpBone, pipBone, dipBone);

    fingers[slot] = {
      slot,
      mcpBone,
      pipBone,
      dipBone,
      tipMarker,
      accentWeight: 0,
      touchWeight: 0,
      rowSign: 0,
      chargeWave: 0,
      energyStrength: 0,
    };
  }

  // Bones 13..15: Naturally posed thumb angled gently forward-inward over spacebar
  const thumbCmcPos = new THREE.Vector3(1.62 * s, -0.16, -1.06);
  const thumbCmcEuler = new THREE.Euler(-0.14, -0.34 * s, 0.28 * s, 'XYZ');
  const thumbCmcQuat = new THREE.Quaternion().setFromEuler(thumbCmcEuler);

  const thumbCmcBone = new THREE.Bone();
  thumbCmcBone.name = `${side}_thumb_cmc`;
  thumbCmcBone.position.copy(thumbCmcPos);
  thumbCmcBone.quaternion.copy(thumbCmcQuat);
  palmBone.add(thumbCmcBone);

  const thumbMcpBone = new THREE.Bone();
  thumbMcpBone.name = `${side}_thumb_mcp`;
  thumbMcpBone.position.set(0, 0, -0.78);
  thumbCmcBone.add(thumbMcpBone);

  const thumbIpBone = new THREE.Bone();
  thumbIpBone.name = `${side}_thumb_ip`;
  thumbIpBone.position.set(0, 0, -0.64);
  thumbMcpBone.add(thumbIpBone);

  bones.push(thumbCmcBone, thumbMcpBone, thumbIpBone);

  const geometry = buildUnifiedHandGeometry(side, thumbCmcPos, thumbCmcQuat);
  const skeleton = new THREE.Skeleton(bones);
  wristPivot.add(palmBone);
  wristPivot.updateMatrixWorld(true);

  const palette = getFineArtPalette(initialStyle, theme);
  const depthMaterial = createDepthPrePassMaterial();
  const artMaterial = createArtisticHandMaterial(palette, theme, 0.85, midPalmFade);

  // Pass 1: Outer-surface Depth Pre-Pass (peels away interior overlaps; runs AFTER keyboard so keys shine through!)
  const depthMesh = new THREE.SkinnedMesh(geometry, depthMaterial);
  depthMesh.frustumCulled = false;
  depthMesh.renderOrder = 10;
  depthMesh.bind(skeleton);
  wristPivot.add(depthMesh);

  // Pass 2: Fine-Art Translucent Hand Mesh
  const artMesh = new THREE.SkinnedMesh(geometry, artMaterial);
  artMesh.frustumCulled = false;
  artMesh.renderOrder = 11;
  artMesh.bind(skeleton);
  wristPivot.add(artMesh);

  thumbMcpBone.rotation.set(-0.08, 0.14 * s, 0.04 * s);
  thumbIpBone.rotation.set(-0.06, 0.05 * s, 0);

  const restPose = createDefaultPose(side);
  root.position.set(restPose.x, restPose.y, restPose.z);

  const rig: HandRig3D = {
    side,
    root,
    wristPivot,
    palmBone,
    thumbCmcBone,
    thumbMcpBone,
    thumbIpBone,
    fingers,
    depthMesh,
    artMesh,
    depthMaterial,
    artMaterial,
    restWorldX: restPose.x,
    restWorldY: restPose.y,
    restWorldZ: restPose.z,
    state: restPose,
    dispose: () => {
      geometry.dispose();
      depthMaterial.dispose();
      artMaterial.dispose();
      skeleton.dispose();
    },
  };

  applyHandStyle3D(rig, initialStyle, theme, 0.85, true, midPalmFade, false);
  return rig;
}

export function applyHandStyle3D(
  rig: HandRig3D,
  style: HandVisualStyle3D,
  theme: Hand3DTheme,
  masterOpacity: number,
  warmActiveFinger: boolean,
  midPalmFade: boolean,
  _isSoftwareGl: boolean,
  kineticFlowEnabled = true
): void {
  const p = getFineArtPalette(style, theme);
  const topHex = getRowEnergyHex('top', theme);
  const botHex = getRowEnergyHex('bot', theme);
  const u = rig.artMaterial.uniforms;

  u.uLitColor.value.setHex(p.litColor);
  u.uShadowColor.value.setHex(p.shadowColor);
  u.uRimColor.value.setHex(p.rimColor);
  u.uAccentColor.value.setHex(p.accentColor);
  u.uAccentLitColor.value.setHex(p.accentLitColor);
  u.uTopColor.value.setHex(topHex.core);
  u.uTopLitColor.value.setHex(topHex.lit);
  u.uBotColor.value.setHex(botHex.core);
  u.uBotLitColor.value.setHex(botHex.lit);
  u.uCreaseColor.value.setHex(p.creaseColor);
  u.uRidgeColor.value.setHex(p.ridgeColor);
  u.uNailColor.value.setHex(p.nailColor);

  u.uFillAlpha.value = p.fillAlpha;
  u.uRimStrength.value = p.rimStrength;
  u.uContourStrength.value = p.contourStrength;
  u.uSssStrength.value = p.sssStrength;
  u.uRidgeGlow.value = p.ridgeGlow;

  u.uMasterOpacity.value = THREE.MathUtils.clamp(masterOpacity, 0.18, 1.0);
  u.uMidPalmFade.value = midPalmFade ? 1.0 : 0.0;
  u.uWarmActive.value = warmActiveFinger ? 1.0 : 0.0;
  u.uKineticFlow.value = kineticFlowEnabled ? 1.0 : 0.0;

  rig.depthMaterial.uniforms.uMidPalmFade.value = midPalmFade ? 1.0 : 0.0;
}

export function updateHandAccentShading(
  rig: HandRig3D,
  _style: HandVisualStyle3D,
  _theme: Hand3DTheme,
  _masterOpacity: number,
  _warmActiveFinger: boolean,
  _midPalmFade: boolean,
  _isSoftwareGl: boolean
): void {
  const accentVec = rig.artMaterial.uniforms.uFingerAccent.value as THREE.Vector4;
  accentVec.set(
    rig.fingers.pinky.accentWeight,
    rig.fingers.ring.accentWeight,
    rig.fingers.middle.accentWeight,
    rig.fingers.index.accentWeight
  );

  const touchVec = rig.artMaterial.uniforms.uFingerTouch.value as THREE.Vector4;
  touchVec.set(
    rig.fingers.pinky.touchWeight,
    rig.fingers.ring.touchWeight,
    rig.fingers.middle.touchWeight,
    rig.fingers.index.touchWeight
  );

  const rowVec = rig.artMaterial.uniforms.uFingerRow.value as THREE.Vector4;
  rowVec.set(
    rig.fingers.pinky.rowSign,
    rig.fingers.ring.rowSign,
    rig.fingers.middle.rowSign,
    rig.fingers.index.rowSign
  );

  const chargeVec = rig.artMaterial.uniforms.uFingerCharge.value as THREE.Vector4;
  chargeVec.set(
    rig.fingers.pinky.chargeWave,
    rig.fingers.ring.chargeWave,
    rig.fingers.middle.chargeWave,
    rig.fingers.index.chargeWave
  );

  const energyVec = rig.artMaterial.uniforms.uFingerEnergy.value as THREE.Vector4;
  energyVec.set(
    rig.fingers.pinky.energyStrength,
    rig.fingers.ring.energyStrength,
    rig.fingers.middle.energyStrength,
    rig.fingers.index.energyStrength
  );
}

export interface KinematicsSolveInput {
  targetKey: string | null;
  lookaheadKey: string | null;
  pressedKey: string | null;
  elapsed: number;
  motionAmp: number;
  demoStrikePhase: number;
  /** Beat-normalized progress [0..1] for traveling tendon->fingertip Qi wave during demo */
  demoBeatProgress?: number;
  /** Multiplier for visual energy wave punch (e.g. 1.0 on Pass 1 -> 0.72 on Pass 3) */
  kineticEnergyAmp?: number;
  tapImpact: number;
  dt: number;
  /** When keyboard is hidden, accentuate row/column posture so movements read unmistakably */
  airClearance?: boolean;
  /** Current demo beat duration in ms; scales joint responsiveness cleanly down to ~150ms/beat */
  tempoMs?: number;
}

export interface ActiveFingerContact {
  active: boolean;
  x: number;
  y: number;
  z: number;
  intensity: number;
  row: 'top' | 'home' | 'bot';
  finger: FingerSlot | null;
}

const _palmQuat = new THREE.Quaternion();
const _palmQuatInv = new THREE.Quaternion();
const _palmEuler = new THREE.Euler(0, 0, 0, 'XYZ');
const _palmPos = new THREE.Vector3();
const _mcpLocal = new THREE.Vector3();
const _mcpWorld = new THREE.Vector3();
const _targetWorld = new THREE.Vector3();
const _diffLocal = new THREE.Vector3();

function solveFingerIK(
  spec: FingerDimensions,
  s: number,
  palmPos: THREE.Vector3,
  palmQuat: THREE.Quaternion,
  palmQuatInv: THREE.Quaternion,
  targetWorld: THREE.Vector3,
  outAngles: FingerAngles
): void {
  _mcpLocal.set(spec.localX * s, spec.mcpY, spec.mcpZ);
  _mcpWorld.copy(_mcpLocal).applyQuaternion(palmQuat).add(palmPos);

  _diffLocal.subVectors(targetWorld, _mcpWorld).applyQuaternion(palmQuatInv);

  const forwardDist = Math.max(0.28, -_diffLocal.z);
  const rawYaw = Math.atan2(-_diffLocal.x, forwardDist);
  const mcpYaw = THREE.MathUtils.clamp(rawYaw, -0.4, 0.4);

  const r = Math.hypot(_diffLocal.x, forwardDist);
  const h = _diffLocal.y;
  const distTarget = Math.hypot(r, h);

  const L1 = spec.proxLen;
  const L2 = spec.midLen;
  const L3 = spec.distLen;
  const DIP_RATIO = 0.68;

  const evalReach = (beta: number): number => {
    const gamma = beta * DIP_RATIO;
    const u = L1 + L2 * Math.cos(beta) + L3 * Math.cos(beta + gamma);
    const v = -(L2 * Math.sin(beta) + L3 * Math.sin(beta + gamma));
    return Math.hypot(u, v);
  };

  let lo = 0.14;
  let hi = 1.44;
  const rMax = evalReach(lo);
  const rMin = evalReach(hi);
  const clampedDist = THREE.MathUtils.clamp(distTarget, rMin, rMax);

  for (let i = 0; i < 9; i++) {
    const mid = 0.5 * (lo + hi);
    if (evalReach(mid) > clampedDist) {
      lo = mid;
    } else {
      hi = mid;
    }
  }

  const beta = 0.5 * (lo + hi);
  const gamma = beta * DIP_RATIO;

  const u = L1 + L2 * Math.cos(beta) + L3 * Math.cos(beta + gamma);
  const v = -(L2 * Math.sin(beta) + L3 * Math.sin(beta + gamma));

  const thetaTarget = Math.atan2(h, r);
  const thetaChain = Math.atan2(v, u);
  const mcpPitch = THREE.MathUtils.clamp(thetaTarget - thetaChain, -0.72, 0.42);

  outAngles.mcpYaw = mcpYaw;
  outAngles.mcpPitch = mcpPitch;
  outAngles.pipPitch = -beta;
  outAngles.dipPitch = -gamma;
}

const _ikScratch: FingerAngles = {
  mcpYaw: 0,
  mcpPitch: 0,
  pipPitch: 0,
  dipPitch: 0,
  tipX: 0,
  tipY: 0,
  tipZ: 0,
};

/**
 * Step smooth, relaxed human typist kinematics via exact 3-joint Finger IK.
 * Resting fingers poise gracefully just above their home keycaps while the active finger
 * arcs cleanly onto its target key.
 */
export function stepHandKinematics3D(
  rig: HandRig3D,
  input: KinematicsSolveInput,
  outContact?: ActiveFingerContact
): void {
  const s = rig.side === 'left' ? 1 : -1;
  const homes = FINGER_HOME_COORDS[rig.side];
  const liftScale = THREE.MathUtils.clamp(input.motionAmp, 1.0, 1.8);
  const air = Boolean(input.airClearance);
  // Scale kinematic responsiveness cleanly when demo speeds up toward conditioned reflex (<220ms/beat)
  // and boost further when synchronously mirroring real user keystrokes
  const tempoSpeedMult = input.tempoMs
    ? THREE.MathUtils.clamp(380 / Math.max(120, input.tempoMs), 0.72, 2.2)
    : 1.0;

  const breathe = Math.sin(input.elapsed * 1.4 + (rig.side === 'left' ? 0 : 0.9));

  let tgtPalmX = rig.restWorldX;
  let tgtPalmY = rig.restWorldY + breathe * 0.02;
  let tgtPalmZ = rig.restWorldZ;
  let tgtPalmPitch = -0.1 + breathe * 0.006;
  let tgtPalmYaw = rig.side === 'left' ? -0.025 : 0.025;
  let tgtPalmRoll = (rig.side === 'left' ? -0.04 : 0.04) + breathe * 0.005;

  const activeKey = input.pressedKey ?? input.targetKey;
  const spec: KeyBiomechanicsSpec | undefined = activeKey ? KEY_BIOMECHANICS[activeKey] : undefined;
  const lookSpec: KeyBiomechanicsSpec | undefined =
    !spec && input.lookaheadKey ? KEY_BIOMECHANICS[input.lookaheadKey] : undefined;

  let activeFinger: FingerSlot | null = null;
  let accentStrength = 0;
  let strikeAmount = 0;
  let preLiftAmount = 0;

  if (outContact) {
    outContact.active = false;
    outContact.intensity = 0;
  }

  if (spec && spec.hand === rig.side) {
    activeFinger = spec.finger;
    accentStrength = 1.0;

    const keyCoord = KEY_3D_COORDS[spec.key];
    const homeCoord = homes[spec.finger];
    const dxKey = keyCoord ? keyCoord.x - homeCoord.x : 0;
    const dzKey = keyCoord ? keyCoord.z - homeCoord.z : 0;

    const isPressing = input.pressedKey === spec.key;
    strikeAmount = isPressing ? 1.0 : Math.max(input.tapImpact, input.demoStrikePhase);
    preLiftAmount = isPressing ? 0.0 : Math.max(0, 1.0 - strikeAmount * 1.4);

    // Expressive whole-palm glide — accentuated in pure-air mode so row & column shifts read immediately without a keyboard
    tgtPalmX += dxKey * (air ? 0.68 : 0.5);
    tgtPalmZ += dzKey * (air ? 0.72 : 0.5);

    if (spec.row === 'top') {
      // Top row: whole palm extends forward and tilts slightly flat, finger stretches forward-up
      tgtPalmY += (air ? 0.08 : 0.05) - strikeAmount * 0.06;
      tgtPalmPitch -= (air ? 0.085 : 0.035) + strikeAmount * 0.035;
    } else if (spec.row === 'bot') {
      // Bottom row: whole palm retracts and arches higher while flexing wrist so active finger unmistakably tucks under
      tgtPalmY += (air ? 0.25 : 0.12) - strikeAmount * 0.05;
      tgtPalmPitch += air ? 0.165 : 0.08;
    } else {
      // Home row: calm anchored palm level, pure vertical tap
      tgtPalmY += 0.01 - strikeAmount * 0.06;
    }

    if (spec.isInnerBridge) {
      // Inner bridge column (T/G/B/Y/H/N): clear medial sweep + slight wrist pronation toward centerline
      tgtPalmYaw += (air ? -0.17 : -0.11) * s;
      tgtPalmRoll += (air ? 0.15 : 0.1) * s;
    } else {
      const rollBias: Record<FingerSlot, number> = {
        pinky: -0.095 * s,
        ring: -0.035 * s,
        middle: 0.01 * s,
        index: 0.055 * s,
      };
      tgtPalmRoll += rollBias[spec.finger];
    }
  } else if (lookSpec && lookSpec.hand === rig.side) {
    activeFinger = lookSpec.finger;
    accentStrength = 0.34;
    const lookCoord = KEY_3D_COORDS[lookSpec.key];
    const homeCoord = homes[lookSpec.finger];
    if (lookCoord) {
      tgtPalmX += (lookCoord.x - homeCoord.x) * (air ? 0.34 : 0.24);
      tgtPalmZ += (lookCoord.z - homeCoord.z) * (air ? 0.34 : 0.22);
    }
    tgtPalmY += 0.03;
  }

  const isUserPressing = Boolean(input.pressedKey && spec && spec.hand === rig.side);
  const kSpeedMult = isUserPressing ? Math.max(tempoSpeedMult, 2.3) : tempoSpeedMult;

  const st = rig.state;
  const lambdaPalm = 13.5 * kSpeedMult;
  st.x = THREE.MathUtils.damp(st.x, tgtPalmX, lambdaPalm, input.dt);
  st.y = THREE.MathUtils.damp(st.y, tgtPalmY, lambdaPalm, input.dt);
  st.z = THREE.MathUtils.damp(st.z, tgtPalmZ, lambdaPalm, input.dt);
  st.pitch = THREE.MathUtils.damp(st.pitch, tgtPalmPitch, lambdaPalm, input.dt);
  st.yaw = THREE.MathUtils.damp(st.yaw, tgtPalmYaw, lambdaPalm, input.dt);
  st.roll = THREE.MathUtils.damp(st.roll, tgtPalmRoll, lambdaPalm, input.dt);

  rig.root.position.set(st.x, st.y, st.z);
  rig.wristPivot.rotation.set(st.pitch, st.yaw, st.roll);

  rig.thumbMcpBone.rotation.x = -0.08 + breathe * 0.015 - strikeAmount * 0.03;

  _palmPos.set(st.x, st.y, st.z);
  _palmEuler.set(st.pitch, st.yaw, st.roll, 'XYZ');
  _palmQuat.setFromEuler(_palmEuler);
  _palmQuatInv.copy(_palmQuat).invert();

  const activeIdx = activeFinger ? FINGER_ORDER.indexOf(activeFinger) : -1;
  const lambdaTip = 21.0 * kSpeedMult;
  const lambdaAccent = 15.0 * kSpeedMult;

  for (let i = 0; i < FINGER_ORDER.length; i++) {
    const slot = FINGER_ORDER[i];
    const f = rig.fingers[slot];
    const fSpec = FINGER_SPECS[slot];
    const home = homes[slot];

    // Resting fingers sit calmly and naturally poised close to their home line
    let tgtTipX = home.x;
    let tgtTipZ = home.z;
    let tgtTipY = 0.22 + breathe * 0.012;
    let touchNow = 0;

    if (spec && spec.hand === rig.side && slot === spec.finger) {
      const keyCoord = KEY_3D_COORDS[spec.key];
      if (keyCoord) {
        const extraAirZ = air
          ? spec.row === 'top'
            ? -0.26
            : spec.row === 'bot'
            ? 0.24
            : 0.0
          : 0.0;
        const extraAirX = air && spec.isInnerBridge ? 0.24 * s : 0.0;
        tgtTipX = keyCoord.x + extraAirX;
        tgtTipZ = keyCoord.z + extraAirZ;
        const hoverPeak = (spec.row === 'top' && air ? 0.46 : 0.32) + 0.22 * liftScale;
        const pressY = 0.02;
        tgtTipY = THREE.MathUtils.lerp(
          0.26 + preLiftAmount * (hoverPeak - 0.26),
          pressY,
          strikeAmount
        );
        touchNow = Math.max(0, (strikeAmount - 0.4) / 0.6);

        if (outContact) {
          outContact.active = true;
          outContact.x = tgtTipX;
          outContact.y = -0.04;
          outContact.z = tgtTipZ;
          outContact.intensity = touchNow;
          outContact.row = spec.row;
          outContact.finger = spec.finger;
        }
      }
    } else if (lookSpec && lookSpec.hand === rig.side && slot === lookSpec.finger) {
      const lookCoord = KEY_3D_COORDS[lookSpec.key];
      if (lookCoord) {
        tgtTipX = THREE.MathUtils.lerp(home.x, lookCoord.x, 0.54);
        tgtTipZ = THREE.MathUtils.lerp(home.z, lookCoord.z, 0.54);
        tgtTipY = 0.28;
      }
    } else if (spec && spec.hand === rig.side && activeIdx >= 0) {
      const dist = Math.abs(i - activeIdx);
      const couple = dist === 1 ? 0.24 : dist === 2 ? 0.08 : 0.02;
      const keyCoord = KEY_3D_COORDS[spec.key];
      if (keyCoord) {
        tgtTipX += (keyCoord.x - homes[spec.finger].x) * couple * 0.36;
        tgtTipZ += (keyCoord.z - homes[spec.finger].z) * couple * 0.36;
      }
      tgtTipY += (0.09 * couple + preLiftAmount * 0.09 * couple) * liftScale;
    }

    const cur = st.fingers[slot];
    cur.tipX = THREE.MathUtils.damp(cur.tipX, tgtTipX, lambdaTip, input.dt);
    cur.tipY = THREE.MathUtils.damp(cur.tipY, tgtTipY, lambdaTip, input.dt);
    cur.tipZ = THREE.MathUtils.damp(cur.tipZ, tgtTipZ, lambdaTip, input.dt);

    _targetWorld.set(cur.tipX, cur.tipY, cur.tipZ);
    solveFingerIK(fSpec, s, _palmPos, _palmQuat, _palmQuatInv, _targetWorld, _ikScratch);

    cur.mcpYaw = _ikScratch.mcpYaw;
    cur.mcpPitch = _ikScratch.mcpPitch;
    cur.pipPitch = _ikScratch.pipPitch;
    cur.dipPitch = _ikScratch.dipPitch;

    f.mcpBone.rotation.set(cur.mcpPitch, cur.mcpYaw, 0);
    f.pipBone.rotation.set(cur.pipPitch, 0, 0);
    f.dipBone.rotation.set(cur.dipPitch, 0, 0);

    const targetAccent = slot === activeFinger ? accentStrength : 0;
    f.accentWeight = THREE.MathUtils.damp(f.accentWeight, targetAccent, lambdaAccent, input.dt);
    f.touchWeight = THREE.MathUtils.damp(f.touchWeight, touchNow, 18.0, input.dt);

    // Directional row sign + traveling tendon-to-fingertip Qi wave
    const isActiveMatch = Boolean(spec && spec.hand === rig.side && slot === spec.finger);
    const isLookMatch = Boolean(!isActiveMatch && lookSpec && lookSpec.hand === rig.side && slot === lookSpec.finger);
    const kineticAmp = input.kineticEnergyAmp ?? 1.0;

    if (isActiveMatch && spec) {
      const targetRowSign = spec.row === 'top' ? 1.0 : spec.row === 'bot' ? -1.0 : 0.0;
      f.rowSign = THREE.MathUtils.damp(f.rowSign, targetRowSign, 24.0, input.dt);
      const isPressing = input.pressedKey === spec.key;
      if (isPressing) {
        f.chargeWave = THREE.MathUtils.damp(f.chargeWave, 0.96, 26.0, input.dt);
        f.energyStrength = THREE.MathUtils.damp(f.energyStrength, 0.85 * kineticAmp, 22.0, input.dt);
      } else {
        // Traveling wave runs from palm tendon (0.0) -> fingertip impact (0.98) synced to beat progress
        const beatP =
          typeof input.demoBeatProgress === 'number'
            ? THREE.MathUtils.clamp(input.demoBeatProgress / 0.68, 0.0, 1.0)
            : THREE.MathUtils.clamp(strikeAmount, 0.0, 1.0);
        // Snap smoothly forward so a new beat resets from dorsal tendon cleanly
        if (beatP < 0.14 && f.chargeWave > 0.72) {
          f.chargeWave = beatP;
        } else {
          f.chargeWave = THREE.MathUtils.damp(f.chargeWave, beatP, 26.0, input.dt);
        }
        const waveEnvelope = 0.45 + 0.55 * Math.sin(Math.min(1, beatP) * Math.PI * 0.85);
        f.energyStrength = THREE.MathUtils.damp(
          f.energyStrength,
          waveEnvelope * kineticAmp,
          18.0,
          input.dt
        );
      }
    } else if (isLookMatch && lookSpec) {
      const lookRow = lookSpec.row === 'top' ? 1.0 : lookSpec.row === 'bot' ? -1.0 : 0.0;
      f.rowSign = THREE.MathUtils.damp(f.rowSign, lookRow, 16.0, input.dt);
      f.chargeWave = THREE.MathUtils.damp(f.chargeWave, 0.16, 12.0, input.dt);
      f.energyStrength = THREE.MathUtils.damp(f.energyStrength, 0.32 * kineticAmp, 12.0, input.dt);
    } else {
      f.energyStrength = THREE.MathUtils.damp(f.energyStrength, 0.0, 12.0, input.dt);
    }
  }
}
