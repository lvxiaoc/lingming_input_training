import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { KEY_BIOMECHANICS } from '../../data/palmGestureKinematics';
import {
  ActiveFingerContact,
  applyHandStyle3D,
  createArticulatedHand3D,
  DeskMode3D,
  getRowEnergyHex,
  Hand3DTheme,
  HandRig3D,
  HandVisualStyle3D,
  KEY_3D_COORDS,
  KEY_3D_LIST,
  stepHandKinematics3D,
  updateHandAccentShading,
} from './hand3dRig';

export type CameraPresetId =
  | 'first_person'
  | 'over_shoulder'
  | 'low_horizon'
  | 'oblique_45'
  | 'top_zen';

export interface CameraPresetSpec {
  id: CameraPresetId;
  label: string;
  shortDesc: string;
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
}

export const CAMERA_PRESETS: CameraPresetSpec[] = [
  {
    id: 'first_person',
    label: '第一視角',
    shortDesc: '坐姿平視 · 目標居中、雙掌自然落於視線下方餘光區',
    position: [0, 5.05, 13.9],
    target: [0, 1.85, -0.8],
    fov: 35,
  },
  {
    id: 'over_shoulder',
    label: '高俯全景',
    shortDesc: '掌背全景 · 一目了然校驗上伸、原位、下捲精準落點',
    position: [0, 10.6, 9.6],
    target: [0, 0.25, -0.5],
    fov: 36,
  },
  {
    id: 'low_horizon',
    label: '貼桌平視',
    shortDesc: '指節起落 · 縱深透視收斂，凸顯指尖抬落弧度',
    position: [0, 2.85, 12.8],
    target: [0, 0.85, -2.2],
    fov: 35,
  },
  {
    id: 'oblique_45',
    label: '側前 45°',
    shortDesc: '立體曲度 · 側面檢視三節指骨自然彎折與觸鍵軌跡',
    position: [8.4, 6.2, 10.6],
    target: [-0.2, 0.5, 0.0],
    fov: 36,
  },
  {
    id: 'top_zen',
    label: '正俯對照',
    shortDesc: '空間對照 · 垂直校驗每一根手指是否精準落在鍵心',
    position: [0, 15.8, 2.4],
    target: [0, 0.0, -0.15],
    fov: 35,
  },
];

export const CAMERA_PRESET_MAP: Record<CameraPresetId, CameraPresetSpec> = CAMERA_PRESETS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<CameraPresetId, CameraPresetSpec>
);

export interface Hand3DSceneState {
  targetKey: string | null;
  lookaheadKey: string | null;
  pressedKey: string | null;
  style: HandVisualStyle3D;
  deskMode: DeskMode3D;
  theme: Hand3DTheme;
  opacity: number;
  motionAmp: number;
  warmActiveFinger: boolean;
  midPalmFade: boolean;
  demoAutoPulse: boolean;
  hideKeyLegends?: boolean;
  /** Optional independently tracked live user keys for synchronous bimanual feedback */
  pressedLeftKey?: string | null;
  pressedRightKey?: string | null;
  /** Whether to draw floor contact ripple circles/dots (default true; false disables extra plane anchors) */
  showContactRipple?: boolean;
  /** Whether to draw key-to-key fingertip connecting trail ribbon (default true; false disables extra connecting anchors) */
  showFingertipTrail?: boolean;
  /** Optional externally synchronized strike wave [0..1] for continuous beat-locked choreography */
  demoStrikePhase?: number;
  /** Optional beat-normalized phase [0..1] driving the dorsal tendon -> fingertip Qi charge wave */
  demoBeatProgress?: number;
  /** Intensity multiplier for kinetic energy flow (e.g. 1.0 slow pass -> 0.72 fast reflex pass) */
  kineticEnergyAmp?: number;
  /** Enable directional finger color energy flow & fingertip peak glow (default true) */
  kineticFlowEnabled?: boolean;
  /** Current demo beat duration in ms to scale hand joint responsiveness */
  tempoMs?: number;
}

export interface CameraTelemetry {
  pitchDeg: number;
  yawDeg: number;
  distance: number;
}

interface Keycap3DEntry {
  key: string;
  mesh: THREE.Mesh;
  outline: THREE.LineSegments;
  legendPlane: THREE.Mesh;
  legendMat: THREE.MeshBasicMaterial;
  baseY: number;
  currentPress: number;
  isHomeAnchor: boolean;
  isDisabled: boolean;
}

const TRAIL_POINTS = 24;

function detectSoftwareWebGL(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (!ext) return false;
    const rendererStr = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) ?? '');
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererStr);
  } catch {
    return false;
  }
}

export class Hand3DSceneController {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private isSoftwareGl: boolean;
  private envRenderTarget: THREE.WebGLRenderTarget | null = null;

  private leftHand: HandRig3D;
  private rightHand: HandRig3D;

  // Lights & Environment references
  private hemiLight: THREE.HemisphereLight;
  private keyLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private fillLight: THREE.DirectionalLight;
  private fog: THREE.FogExp2;

  // Desk, vanishing-point perspective corridor & keycaps
  private deskMesh: THREE.Mesh;
  private deskMat: THREE.MeshStandardMaterial;
  private corridorLines: THREE.LineSegments;
  private corridorMat: THREE.LineBasicMaterial;
  private horizonDisc: THREE.Mesh;
  private horizonDiscMat: THREE.MeshBasicMaterial;
  private keycapGroup: THREE.Group;
  private keycaps: Keycap3DEntry[] = [];
  private keycapMatIdle: THREE.MeshStandardMaterial;
  private keycapMatHome: THREE.MeshStandardMaterial;
  private keycapMatDisabled: THREE.MeshStandardMaterial;
  private keycapEdgeMat: THREE.LineBasicMaterial;

  // Subtle air-plane fingertip contact ripple ring (gives tactile spatial precision in pure air mode)
  private contactRipple: THREE.Mesh;
  private contactRippleMat: THREE.MeshBasicMaterial;
  private contactDot: THREE.Mesh;
  private contactDotMat: THREE.MeshBasicMaterial;
  private leftHandShadow: THREE.Mesh;
  private rightHandShadow: THREE.Mesh;
  private handShadowMat: THREE.MeshBasicMaterial;
  private airRowLines: THREE.LineSegments;
  private airRowMat: THREE.LineBasicMaterial;
  private rippleSmoothX = 0;
  private rippleSmoothZ = 0;
  private rippleSmoothIntensity = 0;

  // 3D fingertip motion trail
  private trailLine: THREE.Line;
  private trailPositions: Float32Array;
  private trailMat: THREE.LineBasicMaterial;
  private trailFilled = false;


  // Fingertip Peak Force Halo Sprites (left & right)
  private leftTipHalo: THREE.Sprite;
  private leftTipHaloMat: THREE.SpriteMaterial;
  private rightTipHalo: THREE.Sprite;
  private rightTipHaloMat: THREE.SpriteMaterial;

  // State & animation
  private state: Hand3DSceneState;
  private targetCameraPos = new THREE.Vector3();
  private targetCameraLook = new THREE.Vector3();
  private targetFov = 36;
  private transitionActive = false;

  private disposed = false;
  private contextLost = false;
  private rafId: number | null = null;
  private timerId: number | null = null;
  private lastFrameMs = 0;
  private elapsed = 0;
  private tapImpactLeft = 0;
  private tapImpactRight = 0;
  private resizeObserver: ResizeObserver;
  private onCameraTelemetry?: (info: CameraTelemetry) => void;
  private telemetryTickAccum = 0;

  // Pre-allocated scratch helpers (zero GC in loop)
  private readonly _tipWorld = new THREE.Vector3();
  private readonly _camOffset = new THREE.Vector3();
  private readonly _contactLeft: ActiveFingerContact = {
    active: false,
    x: 0,
    y: 0,
    z: 0,
    intensity: 0,
    row: 'home',
    finger: null,
  };
  private readonly _contactRight: ActiveFingerContact = {
    active: false,
    x: 0,
    y: 0,
    z: 0,
    intensity: 0,
    row: 'home',
    finger: null,
  };
  private readonly _geometriesToDispose: THREE.BufferGeometry[] = [];
  private readonly _materialsToDispose: THREE.Material[] = [];
  private readonly _texturesToDispose: THREE.Texture[] = [];

  constructor(
    container: HTMLElement,
    initialState: Hand3DSceneState,
    initialPreset: CameraPresetId,
    onCameraTelemetry?: (info: CameraTelemetry) => void
  ) {
    this.container = container;
    this.state = { ...initialState };
    this.onCameraTelemetry = onCameraTelemetry;

    // 1. Renderer with Software WebGL Guard
    const probeCanvas = document.createElement('canvas');
    const probeGl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    this.isSoftwareGl = probeGl ? detectSoftwareWebGL(probeGl) : false;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.04;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    if (!this.isSoftwareGl) {
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }

    const rect = container.getBoundingClientRect();
    const width = Math.max(1, rect.width);
    const height = Math.max(1, rect.height);
    this.renderer.setSize(width, height, false);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.touchAction = 'none';
    container.appendChild(this.renderer.domElement);

    // 2. Scene, Fog & Studio IBL
    this.scene = new THREE.Scene();
    this.fog = new THREE.FogExp2(0x0c1118, 0.028);
    this.scene.fog = this.fog;

    if (!this.isSoftwareGl) {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      const roomEnv = new RoomEnvironment();
      this.envRenderTarget = pmrem.fromScene(roomEnv, 0.04);
      this.scene.environment = this.envRenderTarget.texture;
      roomEnv.dispose();
      pmrem.dispose();
    }

    // 3. Camera & OrbitControls
    const preset = CAMERA_PRESET_MAP[initialPreset] ?? CAMERA_PRESETS[0];
    this.camera = new THREE.PerspectiveCamera(preset.fov, width / height, 0.2, 95);
    this.camera.position.set(...preset.position);
    this.targetCameraPos.set(...preset.position);
    this.targetCameraLook.set(...preset.target);
    this.targetFov = preset.fov;

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(...preset.target);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.07;
    this.controls.enablePan = true;
    this.controls.maxPolarAngle = Math.PI * 0.485;
    this.controls.minPolarAngle = 0.08;
    this.controls.minDistance = 6.5;
    this.controls.maxDistance = 26.0;
    this.controls.addEventListener('start', this.handleUserOrbitStart);
    this.controls.update();

    // 4. Studio 3-Point Lighting
    this.hemiLight = new THREE.HemisphereLight(0xdbe8f6, 0x1a212b, 0.95);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff4e2, 2.0);
    this.keyLight.position.set(5.5, 11.5, 7.2);
    if (!this.isSoftwareGl) {
      this.keyLight.castShadow = true;
      this.keyLight.shadow.mapSize.set(1024, 1024);
      this.keyLight.shadow.camera.near = 2;
      this.keyLight.shadow.camera.far = 28;
      this.keyLight.shadow.camera.left = -9;
      this.keyLight.shadow.camera.right = 9;
      this.keyLight.shadow.camera.top = 7;
      this.keyLight.shadow.camera.bottom = -7;
      this.keyLight.shadow.bias = -0.0008;
      this.keyLight.shadow.normalBias = 0.03;
    }
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0x9bc4e8, 1.05);
    this.rimLight.position.set(-6.5, 5.2, -10.0);
    this.scene.add(this.rimLight);

    this.fillLight = new THREE.DirectionalLight(0xf2d9b8, 0.48);
    this.fillLight.position.set(-7.5, 4.0, 6.0);
    this.scene.add(this.fillLight);

    // 5. Shared Vanishing-Point Desk & Perspective Corridor
    const deskGeo = this.trackGeo(new THREE.PlaneGeometry(240, 240));
    deskGeo.rotateX(-Math.PI / 2);
    this.deskMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x0f151d,
        roughness: 0.88,
        metalness: 0.05,
      })
    );
    this.deskMesh = new THREE.Mesh(deskGeo, this.deskMat);
    this.deskMesh.position.set(0, -0.26, -6);
    this.deskMesh.receiveShadow = !this.isSoftwareGl;
    this.scene.add(this.deskMesh);

    const { corridorLines, corridorMat } = this.buildVanishingCorridor();
    this.corridorLines = corridorLines;
    this.corridorMat = corridorMat;
    this.scene.add(this.corridorLines);

    const discTex = this.createRadialGlowTexture();
    this._texturesToDispose.push(discTex);
    const discGeo = this.trackGeo(new THREE.PlaneGeometry(18, 14));
    this.horizonDiscMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        map: discTex,
        color: 0xd9a86c,
        transparent: true,
        opacity: 0.14,
        depthWrite: false,
      })
    );
    this.horizonDisc = new THREE.Mesh(discGeo, this.horizonDiscMat);
    this.horizonDisc.position.set(0, 3.2, -14.5);
    this.scene.add(this.horizonDisc);

    // 6. Subtle Air-Plane Touch Contact Ripple & Anchor Dot
    const rippleGeo = this.trackGeo(new THREE.RingGeometry(0.22, 0.34, 32));
    rippleGeo.rotateX(-Math.PI / 2);
    this.contactRippleMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xd68942,
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
      })
    );
    this.contactRipple = new THREE.Mesh(rippleGeo, this.contactRippleMat);
    this.contactRipple.position.set(0, -0.22, 0);
    this.contactRipple.renderOrder = 5;
    this.scene.add(this.contactRipple);

    const dotGeo = this.trackGeo(new THREE.CircleGeometry(0.11, 20));
    dotGeo.rotateX(-Math.PI / 2);
    this.contactDotMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xd68942,
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
      })
    );
    this.contactDot = new THREE.Mesh(dotGeo, this.contactDotMat);
    this.contactDot.position.set(0, -0.215, 0);
    this.contactDot.renderOrder = 5;
    this.scene.add(this.contactDot);

    // Soft feathered ambient grounding shadows beneath both hovering hands
    const shadowPlaneGeo = this.trackGeo(new THREE.PlaneGeometry(5.8, 4.4));
    shadowPlaneGeo.rotateX(-Math.PI / 2);
    this.handShadowMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        map: discTex,
        color: 0x05080d,
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
      })
    );
    this.leftHandShadow = new THREE.Mesh(shadowPlaneGeo, this.handShadowMat);
    this.leftHandShadow.position.set(-3.0, -0.24, 0.8);
    this.leftHandShadow.renderOrder = 4;
    this.scene.add(this.leftHandShadow);

    this.rightHandShadow = new THREE.Mesh(shadowPlaneGeo, this.handShadowMat);
    this.rightHandShadow.position.set(3.0, -0.24, 0.8);
    this.rightHandShadow.renderOrder = 4;
    this.scene.add(this.rightHandShadow);

    // 7. Optional 3D Keyboard with subtle etched legends (for phantom & kinetic_keys verification)
    this.keycapMatIdle = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x1b2430,
        roughness: 0.74,
        metalness: 0.06,
        transparent: true,
        opacity: 0.72,
      })
    );
    this.keycapMatHome = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x253242,
        roughness: 0.66,
        metalness: 0.08,
        transparent: true,
        opacity: 0.84,
      })
    );
    this.keycapMatDisabled = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x131922,
        roughness: 0.9,
        metalness: 0.0,
        transparent: true,
        opacity: 0.25,
      })
    );
    this.keycapEdgeMat = this.trackMat(
      new THREE.LineBasicMaterial({
        color: 0x6f869c,
        transparent: true,
        opacity: 0.24,
      })
    );
    this.keycapGroup = this.buildKeycaps3D();
    this.scene.add(this.keycapGroup);

    // 7b. Ultra-subtle 3-band spatial depth reference hairlines + center seam for No-Keyboard ("air") mode
    // Gives peripheral vision an instant spatial baseline (Top / Home / Bot) without drawing any keyboard!
    const airVerts: number[] = [
      // Home resting ridge (slightly more distinct)
      -5.3, -0.228, 0.0, 5.3, -0.228, 0.0,
      // Upper reach depth hairline
      -5.3, -0.228, -1.24, 5.3, -0.228, -1.24,
      // Lower tuck depth hairline
      -5.3, -0.228, 1.24, 5.3, -0.228, 1.24,
      // Soft center hand-gap tick
      0.0, -0.228, -1.45, 0.0, -0.228, 1.45,
    ];
    const airGeo = this.trackGeo(new THREE.BufferGeometry());
    airGeo.setAttribute('position', new THREE.Float32BufferAttribute(airVerts, 3));
    this.airRowMat = this.trackMat(
      new THREE.LineBasicMaterial({
        color: 0x7a92a8,
        transparent: true,
        opacity: 0.22,
      })
    );
    this.airRowLines = new THREE.LineSegments(airGeo, this.airRowMat);
    this.airRowLines.visible = initialState.deskMode === 'air';
    this.scene.add(this.airRowLines);

    // 8. Articulated 3D Left & Right Hands (mid-palm forward fade + exact Finger IK)
    this.leftHand = createArticulatedHand3D(
      'left',
      initialState.style,
      initialState.theme,
      this.isSoftwareGl,
      initialState.midPalmFade
    );
    this.rightHand = createArticulatedHand3D(
      'right',
      initialState.style,
      initialState.theme,
      this.isSoftwareGl,
      initialState.midPalmFade
    );
    this.scene.add(this.leftHand.root);
    this.scene.add(this.rightHand.root);

    // 9. Fingertip 3D motion trajectory ribbon
    this.trailPositions = new Float32Array(TRAIL_POINTS * 3);
    const trailGeo = this.trackGeo(new THREE.BufferGeometry());
    trailGeo.setAttribute('position', new THREE.BufferAttribute(this.trailPositions, 3));
    this.trailMat = this.trackMat(
      new THREE.LineBasicMaterial({
        color: 0xf4bd74,
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
      })
    );
    this.trailLine = new THREE.Line(trailGeo, this.trailMat);
    this.trailLine.frustumCulled = false;
    this.scene.add(this.trailLine);


    // 12. Fingertip Peak Force Halos (left & right)
    this.leftTipHaloMat = this.trackMat(
      new THREE.SpriteMaterial({
        map: discTex,
        color: 0xffe9c2,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        depthTest: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.leftTipHalo = new THREE.Sprite(this.leftTipHaloMat);
    this.leftTipHalo.visible = false;
    this.leftTipHalo.renderOrder = 15;
    this.scene.add(this.leftTipHalo);

    this.rightTipHaloMat = this.trackMat(
      new THREE.SpriteMaterial({
        map: discTex,
        color: 0xffe9c2,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        depthTest: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.rightTipHalo = new THREE.Sprite(this.rightTipHaloMat);
    this.rightTipHalo.visible = false;
    this.rightTipHalo.renderOrder = 15;
    this.scene.add(this.rightTipHalo);

    this.applyTheme(initialState.theme);
    this.applyDeskMode(initialState.deskMode);
    this.applyVisualSettings();

    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored);

    this.resizeObserver = new ResizeObserver(this.handleResize);
    this.resizeObserver.observe(this.container);

    this.lastFrameMs = performance.now();
    this.scheduleNextFrame();
  }


  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this._geometriesToDispose.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this._materialsToDispose.push(m);
    return m;
  }

  private createRadialGlowTexture(): THREE.CanvasTexture {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
      grad.addColorStop(0, 'rgba(255,255,255,0.9)');
      grad.addColorStop(0.45, 'rgba(255,255,255,0.28)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  /**
   * Create crisp understated etched keycap legend texture (white ink on alpha so material color tints it per theme).
   */
  private createKeyLegendTexture(letter: string, isHomingFJ: boolean): THREE.CanvasTexture {
    const size = 96;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, size, size);
      ctx.fillStyle = '#ffffff';
      ctx.font = '600 36px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(letter.toUpperCase(), size / 2, size / 2 - (isHomingFJ ? 4 : 0));
      if (isHomingFJ) {
        ctx.fillRect(size / 2 - 14, size - 20, 28, 3.5);
      }
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    this._texturesToDispose.push(tex);
    return tex;
  }

  private buildVanishingCorridor(): {
    corridorLines: THREE.LineSegments;
    corridorMat: THREE.LineBasicMaterial;
  } {
    const verts: number[] = [];
    const y = -0.245;
    const zNear = 10.0;
    const zFar = -26.0;

    const xStarts = [-8.5, -5.2, -3.0, -0.15, 0.15, 3.0, 5.2, 8.5];
    for (const x0 of xStarts) {
      const x1 = x0 * 0.14;
      verts.push(x0, y, zNear, x1, y, zFar);
    }

    const zRungs = [3.6, 1.55, 0.0, -1.6, -3.8, -7.0, -11.5, -17.5];
    for (const zr of zRungs) {
      const t = (zNear - zr) / (zNear - zFar);
      const halfSpan = THREE.MathUtils.lerp(8.5, 1.2, t);
      verts.push(-halfSpan, y, zr, halfSpan, y, zr);
    }

    const geo = this.trackGeo(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    const mat = this.trackMat(
      new THREE.LineBasicMaterial({
        color: 0x6f879d,
        transparent: true,
        opacity: 0.14,
      })
    );
    return { corridorLines: new THREE.LineSegments(geo, mat), corridorMat: mat };
  }

  private buildKeycaps3D(): THREE.Group {
    const group = new THREE.Group();
    const capGeo = this.trackGeo(new THREE.BoxGeometry(0.84, 0.2, 0.84));
    const edgesGeo = this.trackGeo(new THREE.EdgesGeometry(capGeo));
    const legendGeo = this.trackGeo(new THREE.PlaneGeometry(0.68, 0.68));
    legendGeo.rotateX(-Math.PI / 2);

    for (const coord of KEY_3D_LIST) {
      const mat = coord.isDisabled
        ? this.keycapMatDisabled
        : coord.isHomeAnchor
          ? this.keycapMatHome
          : this.keycapMatIdle;
      const baseY = -0.15;
      const mesh = new THREE.Mesh(capGeo, mat);
      mesh.position.set(coord.x, baseY, coord.z);
      mesh.receiveShadow = !this.isSoftwareGl;
      mesh.renderOrder = 1;
      group.add(mesh);

      const outline = new THREE.LineSegments(edgesGeo, this.keycapEdgeMat);
      outline.position.set(coord.x, baseY, coord.z);
      outline.renderOrder = 2;
      group.add(outline);

      const legendTex = this.createKeyLegendTexture(
        coord.key,
        coord.key === 'f' || coord.key === 'j'
      );
      const legendMat = this.trackMat(
        new THREE.MeshBasicMaterial({
          map: legendTex,
          color: 0x9bb0c4,
          transparent: true,
          opacity: coord.isDisabled ? 0.14 : 0.46,
          depthWrite: false,
        })
      );
      const legendPlane = new THREE.Mesh(legendGeo, legendMat);
      legendPlane.position.set(coord.x, baseY + 0.106, coord.z);
      legendPlane.renderOrder = 3;
      group.add(legendPlane);

      this.keycaps.push({
        key: coord.key,
        mesh,
        outline,
        legendPlane,
        legendMat,
        baseY,
        currentPress: 0,
        isHomeAnchor: coord.isHomeAnchor,
        isDisabled: coord.isDisabled,
      });
    }

    return group;
  }

  public updateState(next: Partial<Hand3DSceneState>): void {
    const prevTheme = this.state.theme;
    const prevStyle = this.state.style;
    const prevDesk = this.state.deskMode;
    const prevHideLegends = this.state.hideKeyLegends;
    const prevOpacity = this.state.opacity;
    const prevWarm = this.state.warmActiveFinger;
    const prevFade = this.state.midPalmFade;
    const prevKinetic = this.state.kineticFlowEnabled;

    this.state = { ...this.state, ...next };

    if (this.state.theme !== prevTheme) {
      this.applyTheme(this.state.theme);
    }
    if (this.state.deskMode !== prevDesk || this.state.hideKeyLegends !== prevHideLegends) {
      this.applyDeskMode(this.state.deskMode);
    }
    if (
      this.state.theme !== prevTheme ||
      this.state.style !== prevStyle ||
      this.state.opacity !== prevOpacity ||
      this.state.warmActiveFinger !== prevWarm ||
      this.state.midPalmFade !== prevFade ||
      this.state.kineticFlowEnabled !== prevKinetic
    ) {
      this.applyVisualSettings();
    }
  }

  public triggerTapImpulse(key: string): void {
    const spec = KEY_BIOMECHANICS[key.toLowerCase()];
    if (!spec) return;
    if (spec.hand === 'left') {
      this.tapImpactLeft = 1.0;
    } else {
      this.tapImpactRight = 1.0;
    }
  }

  public setCameraPreset(presetId: CameraPresetId, immediate = false): void {
    const preset = CAMERA_PRESET_MAP[presetId] ?? CAMERA_PRESETS[0];
    this.targetCameraPos.set(...preset.position);
    this.targetCameraLook.set(...preset.target);
    this.targetFov = preset.fov;

    if (immediate) {
      this.camera.position.copy(this.targetCameraPos);
      this.controls.target.copy(this.targetCameraLook);
      this.camera.fov = preset.fov;
      this.camera.updateProjectionMatrix();
      this.controls.update();
      this.transitionActive = false;
    } else {
      this.transitionActive = true;
    }
  }

  private applyTheme(theme: Hand3DTheme): void {
    const isNight = theme === 'night';
    const bgColor = isNight ? 0x0b1017 : 0xf1ece3;
    this.scene.background = new THREE.Color(bgColor);
    this.fog.color.setHex(bgColor);
    this.fog.density = isNight ? 0.028 : 0.024;

    this.deskMat.color.setHex(isNight ? 0x0e141c : 0xeae3d7);
    this.deskMat.roughness = isNight ? 0.88 : 0.92;

    this.corridorMat.color.setHex(isNight ? 0x6f879d : 0x8e806e);
    this.corridorMat.opacity = isNight ? 0.14 : 0.16;

    this.horizonDiscMat.color.setHex(isNight ? 0xd9a86c : 0xc98a52);
    this.horizonDiscMat.opacity = isNight ? 0.13 : 0.13;

    this.hemiLight.color.setHex(isNight ? 0xdbe8f6 : 0xfffaf0);
    this.hemiLight.groundColor.setHex(isNight ? 0x18202a : 0xafa495);
    this.hemiLight.intensity = isNight ? 0.95 : 1.05;

    this.keyLight.color.setHex(isNight ? 0xfff3df : 0xfff8ed);
    this.keyLight.intensity = isNight ? 2.0 : 1.95;

    this.rimLight.color.setHex(isNight ? 0x9ac4e8 : 0x8ca2b4);
    this.rimLight.intensity = isNight ? 1.05 : 0.85;

    this.keycapMatIdle.color.setHex(isNight ? 0x18212c : 0xdfd7ca);
    this.keycapMatHome.color.setHex(isNight ? 0x222f3f : 0xd3c8b7);
    this.keycapMatDisabled.color.setHex(isNight ? 0x111720 : 0xe6dfd3);
    this.keycapEdgeMat.color.setHex(isNight ? 0x738ba1 : 0x877b6a);

    const legendColor = isNight ? 0xc2d4e6 : 0x473d33;
    for (const cap of this.keycaps) {
      cap.legendMat.color.setHex(legendColor);
    }

    const accentHex = isNight ? 0xf6c177 : 0xbc5120;
    this.trailMat.color.setHex(accentHex);
    this.contactRippleMat.color.setHex(accentHex);
    this.contactDotMat.color.setHex(accentHex);

    this.handShadowMat.color.setHex(isNight ? 0x04070c : 0x6f6457);
    this.handShadowMat.opacity = isNight ? 0.28 : 0.14;

    this.airRowMat.color.setHex(isNight ? 0x7c95ac : 0x7d7060);
    this.airRowMat.opacity = isNight ? 0.22 : 0.24;
  }

  private applyDeskMode(mode: DeskMode3D): void {
    this.airRowLines.visible = mode === 'air';
    if (mode === 'air') {
      this.keycapGroup.visible = false;
      return;
    }
    this.keycapGroup.visible = true;
    const isPhantom = mode === 'phantom';
    this.keycapMatIdle.opacity = isPhantom ? 0.16 : 0.86;
    this.keycapMatHome.opacity = isPhantom ? 0.24 : 0.94;
    this.keycapMatDisabled.opacity = isPhantom ? 0.06 : 0.28;
    this.keycapEdgeMat.opacity = isPhantom ? 0.32 : 0.38;

    for (const cap of this.keycaps) {
      cap.mesh.visible = !isPhantom;
      cap.outline.visible = true;
      cap.legendPlane.visible = !this.state.hideKeyLegends;
      cap.legendMat.opacity = cap.isDisabled
        ? 0.14
        : isPhantom
          ? 0.52
          : 0.68;
    }
  }

  private applyVisualSettings(): void {
    const kineticOn = this.state.kineticFlowEnabled !== false;
    applyHandStyle3D(
      this.leftHand,
      this.state.style,
      this.state.theme,
      this.state.opacity,
      this.state.warmActiveFinger,
      this.state.midPalmFade,
      this.isSoftwareGl,
      kineticOn
    );
    applyHandStyle3D(
      this.rightHand,
      this.state.style,
      this.state.theme,
      this.state.opacity,
      this.state.warmActiveFinger,
      this.state.midPalmFade,
      this.isSoftwareGl,
      kineticOn
    );
  }

  private handleUserOrbitStart = (): void => {
    this.transitionActive = false;
  };

  private handleResize = (): void => {
    if (this.disposed) return;
    const rect = this.container.getBoundingClientRect();
    const width = Math.max(1, rect.width);
    const height = Math.max(1, rect.height);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.contextLost = true;
    this.cancelScheduledFrame();
  };

  private handleContextRestored = (): void => {
    this.contextLost = false;
    this.lastFrameMs = performance.now();
    this.scheduleNextFrame();
  };

  private cancelScheduledFrame(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.timerId !== null) {
      window.clearTimeout(this.timerId);
      this.timerId = null;
    }
  }

  private scheduleNextFrame(): void {
    if (this.disposed || this.contextLost) return;
    if (this.isSoftwareGl) {
      const gl = this.renderer.getContext();
      if (gl instanceof WebGL2RenderingContext) {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        if (sync) {
          gl.flush();
          const poll = () => {
            if (this.disposed || this.contextLost) {
              gl.deleteSync(sync);
              return;
            }
            const status = gl.clientWaitSync(sync, 0, 0);
            if (status === gl.TIMEOUT_EXPIRED) {
              this.timerId = window.setTimeout(poll, 16);
            } else {
              gl.deleteSync(sync);
              this.timerId = window.setTimeout(this.tick, 80);
            }
          };
          this.timerId = window.setTimeout(poll, 16);
          return;
        }
      }
      this.timerId = window.setTimeout(this.tick, 80);
    } else {
      this.rafId = requestAnimationFrame(this.tick);
    }
  }

  private tick = (): void => {
    if (this.disposed || this.contextLost) return;

    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameMs) / 1000));
    this.lastFrameMs = now;
    this.elapsed += dt;

    // 1. Damped camera preset transition
    if (this.transitionActive) {
      const camLambda = 6.5;
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, this.targetCameraPos.x, camLambda, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, this.targetCameraPos.y, camLambda, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, this.targetCameraPos.z, camLambda, dt);
      this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, this.targetCameraLook.x, camLambda, dt);
      this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, this.targetCameraLook.y, camLambda, dt);
      this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, this.targetCameraLook.z, camLambda, dt);

      if (Math.abs(this.camera.fov - this.targetFov) > 0.05) {
        this.camera.fov = THREE.MathUtils.damp(this.camera.fov, this.targetFov, camLambda, dt);
        this.camera.updateProjectionMatrix();
      }

      if (
        this.camera.position.distanceToSquared(this.targetCameraPos) < 0.0008 &&
        this.controls.target.distanceToSquared(this.targetCameraLook) < 0.0008
      ) {
        this.transitionActive = false;
      }
    }

    this.controls.update();

    // 2. Decay tap impulses
    this.tapImpactLeft = THREE.MathUtils.damp(this.tapImpactLeft, 0, 10.5, dt);
    this.tapImpactRight = THREE.MathUtils.damp(this.tapImpactRight, 0, 10.5, dt);

    // 3. Rhythmic anticipatory strike wave (use external beat-locked wave if provided)
    let demoWave = 0;
    if (typeof this.state.demoStrikePhase === 'number') {
      demoWave = this.state.demoStrikePhase;
    } else {
      const cycle = (this.elapsed * (this.state.demoAutoPulse ? 1.48 : 1.0)) % 1.0;
      if (cycle > 0.46 && cycle < 0.84) {
        const p = (cycle - 0.46) / 0.38;
        demoWave = Math.sin(p * Math.PI);
      }
    }

    const targetSpec = this.state.targetKey ? KEY_BIOMECHANICS[this.state.targetKey] : undefined;
    const lookSpec = this.state.lookaheadKey ? KEY_BIOMECHANICS[this.state.lookaheadKey] : undefined;
    const pressedSpec = this.state.pressedKey ? KEY_BIOMECHANICS[this.state.pressedKey] : undefined;
    const leftPressedKey =
      this.state.pressedLeftKey !== undefined
        ? this.state.pressedLeftKey
        : pressedSpec?.hand === 'left'
        ? pressedSpec.key
        : null;
    const rightPressedKey =
      this.state.pressedRightKey !== undefined
        ? this.state.pressedRightKey
        : pressedSpec?.hand === 'right'
        ? pressedSpec.key
        : null;
    const isAirMode = this.state.deskMode === 'air';

    // 4. Step exact 3-joint Finger IK for both hands
    stepHandKinematics3D(
      this.leftHand,
      {
        targetKey: targetSpec?.hand === 'left' ? targetSpec.key : null,
        lookaheadKey: lookSpec?.hand === 'left' ? lookSpec.key : null,
        pressedKey: leftPressedKey,
        elapsed: this.elapsed,
        motionAmp: this.state.motionAmp,
        demoStrikePhase: demoWave,
        demoBeatProgress: this.state.demoBeatProgress,
        kineticEnergyAmp: this.state.kineticEnergyAmp,
        tapImpact: this.tapImpactLeft,
        dt,
        airClearance: isAirMode,
        tempoMs: this.state.tempoMs,
      },
      this._contactLeft
    );

    stepHandKinematics3D(
      this.rightHand,
      {
        targetKey: targetSpec?.hand === 'right' ? targetSpec.key : null,
        lookaheadKey: lookSpec?.hand === 'right' ? lookSpec.key : null,
        pressedKey: rightPressedKey,
        elapsed: this.elapsed,
        motionAmp: this.state.motionAmp,
        demoStrikePhase: demoWave,
        demoBeatProgress: this.state.demoBeatProgress,
        kineticEnergyAmp: this.state.kineticEnergyAmp,
        tapImpact: this.tapImpactRight,
        dt,
        airClearance: isAirMode,
        tempoMs: this.state.tempoMs,
      },
      this._contactRight
    );


    updateHandAccentShading(
      this.leftHand,
      this.state.style,
      this.state.theme,
      this.state.opacity,
      this.state.warmActiveFinger,
      this.state.midPalmFade,
      this.isSoftwareGl
    );
    updateHandAccentShading(
      this.rightHand,
      this.state.style,
      this.state.theme,
      this.state.opacity,
      this.state.warmActiveFinger,
      this.state.midPalmFade,
      this.isSoftwareGl
    );

    // Keep soft grounding shadows anchored gracefully beneath each hovering hand
    this.leftHandShadow.position.set(this.leftHand.state.x, -0.24, this.leftHand.state.z - 3.0);
    this.rightHandShadow.position.set(this.rightHand.state.x, -0.24, this.rightHand.state.z - 3.0);

    // 5. Update Fingertip Peak Force Halo Sprites (left & right)
    this.updateTipHalo(this.leftHand, this._contactLeft, this.leftTipHalo, this.leftTipHaloMat);
    this.updateTipHalo(this.rightHand, this._contactRight, this.rightTipHalo, this.rightTipHaloMat);

    // 5d. Optional subtle legacy contact ripple ring (disabled when showContactRipple === false)
    const activeContact = this._contactLeft.active
      ? this._contactLeft
      : this._contactRight.active
        ? this._contactRight
        : null;
    if (activeContact && this.state.deskMode === 'air' && this.state.showContactRipple !== false) {
      this.rippleSmoothX = THREE.MathUtils.damp(this.rippleSmoothX, activeContact.x, 18, dt);
      this.rippleSmoothZ = THREE.MathUtils.damp(this.rippleSmoothZ, activeContact.z, 18, dt);
      this.rippleSmoothIntensity = THREE.MathUtils.damp(
        this.rippleSmoothIntensity,
        activeContact.intensity,
        16,
        dt
      );
      const scale = 0.72 + this.rippleSmoothIntensity * 0.95;
      this.contactRipple.visible = true;
      this.contactRipple.position.set(this.rippleSmoothX, -0.21, this.rippleSmoothZ);
      this.contactRipple.scale.setScalar(scale);
      this.contactRippleMat.opacity = this.rippleSmoothIntensity * 0.42;

      this.contactDot.visible = true;
      this.contactDot.position.set(this.rippleSmoothX, -0.205, this.rippleSmoothZ);
      this.contactDotMat.opacity = 0.14 + this.rippleSmoothIntensity * 0.48;
    } else {
      this.contactRipple.visible = false;
      this.contactDot.visible = false;
    }

    // 6. Physical keycap depression in kinetic_keys mode
    if (this.state.deskMode === 'kinetic_keys') {
      const userPressed = leftPressedKey ?? rightPressedKey;
      const strikeKey = userPressed ?? (demoWave > 0.45 ? this.state.targetKey : null);
      for (const cap of this.keycaps) {
        const isUserDepressed = cap.key === leftPressedKey || cap.key === rightPressedKey;
        const isDepressed = isUserDepressed || cap.key === strikeKey;
        const targetPress = isDepressed ? (isUserDepressed ? 1.0 : demoWave) : 0.0;
        cap.currentPress = THREE.MathUtils.damp(cap.currentPress, targetPress, 20.0, dt);
        const y = cap.baseY - cap.currentPress * 0.14;
        cap.mesh.position.y = y;
        cap.outline.position.y = y;
        cap.legendPlane.position.y = y + 0.106;
      }
    }

    // 7. 3D fingertip motion trail (disabled cleanly when showFingertipTrail === false)
    this.updateFingertipTrail(targetSpec?.hand ?? null, targetSpec?.finger ?? null, dt);

    // 8. Render frame
    this.renderer.render(this.scene, this.camera);

    // 9. Report live camera angles (~10Hz)
    if (this.onCameraTelemetry) {
      this.telemetryTickAccum += dt;
      if (this.telemetryTickAccum >= 0.1) {
        this.telemetryTickAccum = 0;
        this._camOffset.subVectors(this.camera.position, this.controls.target);
        const dist = this._camOffset.length();
        const horiz = Math.hypot(this._camOffset.x, this._camOffset.z);
        const pitchDeg = Math.round(THREE.MathUtils.radToDeg(Math.atan2(this._camOffset.y, horiz)));
        const yawDeg = Math.round(THREE.MathUtils.radToDeg(Math.atan2(this._camOffset.x, this._camOffset.z)));
        this.onCameraTelemetry({
          pitchDeg,
          yawDeg,
          distance: Number(dist.toFixed(1)),
        });
      }
    }

    this.scheduleNextFrame();
  };

  private updateTipHalo(
    rig: HandRig3D,
    contact: ActiveFingerContact,
    sprite: THREE.Sprite,
    mat: THREE.SpriteMaterial
  ): void {
    if (
      this.state.kineticFlowEnabled === false ||
      !contact.active ||
      !contact.finger ||
      contact.intensity < 0.08
    ) {
      sprite.visible = false;
      return;
    }
    const fRig = rig.fingers[contact.finger];
    rig.root.updateMatrixWorld(true);
    fRig.tipMarker.getWorldPosition(this._tipWorld);
    const hex = getRowEnergyHex(contact.row, this.state.theme);
    const isNight = this.state.theme === 'night';
    const amp = this.state.kineticEnergyAmp ?? 1.0;

    sprite.visible = true;
    sprite.position.copy(this._tipWorld);
    const s = 0.65 + contact.intensity * 0.65;
    sprite.scale.set(s, s, 1);
    mat.color.setHex(hex.lit);
    mat.blending = isNight ? THREE.AdditiveBlending : THREE.NormalBlending;
    mat.opacity = contact.intensity * amp * (isNight ? 0.56 : 0.38);
  }

  private updateFingertipTrail(
    activeHand: 'left' | 'right' | null,
    activeFinger: 'pinky' | 'ring' | 'middle' | 'index' | null,
    dt: number
  ): void {
    const hasActiveTarget = activeHand !== null && activeFinger !== null;
    const showTrail =
      this.state.showFingertipTrail !== false &&
      (this.state.style === 'tendon_kinetic' || this.state.deskMode === 'air') &&
      hasActiveTarget;
    this.trailLine.visible = showTrail || this.trailMat.opacity > 0.005;
    const baseOp = this.state.style === 'tendon_kinetic' ? 0.62 : 0.34;
    const targetOpacity = showTrail ? baseOp * Math.max(0.45, this.state.opacity) : 0.0;
    this.trailMat.opacity = THREE.MathUtils.damp(this.trailMat.opacity, targetOpacity, 10, dt);

    if (!showTrail || !activeHand || !activeFinger) {
      this.trailFilled = false;
      return;
    }

    const rig = activeHand === 'left' ? this.leftHand : this.rightHand;
    rig.root.updateMatrixWorld(true);
    rig.fingers[activeFinger].tipMarker.getWorldPosition(this._tipWorld);

    if (!this.trailFilled) {
      for (let i = 0; i < TRAIL_POINTS; i++) {
        this.trailPositions[i * 3] = this._tipWorld.x;
        this.trailPositions[i * 3 + 1] = this._tipWorld.y;
        this.trailPositions[i * 3 + 2] = this._tipWorld.z;
      }
      this.trailFilled = true;
    } else {
      for (let i = TRAIL_POINTS - 1; i > 0; i--) {
        this.trailPositions[i * 3] = this.trailPositions[(i - 1) * 3];
        this.trailPositions[i * 3 + 1] = this.trailPositions[(i - 1) * 3 + 1];
        this.trailPositions[i * 3 + 2] = this.trailPositions[(i - 1) * 3 + 2];
      }
      this.trailPositions[0] = this._tipWorld.x;
      this.trailPositions[1] = this._tipWorld.y;
      this.trailPositions[2] = this._tipWorld.z;
    }

    const posAttr = this.trailLine.geometry.getAttribute('position') as THREE.BufferAttribute;
    posAttr.needsUpdate = true;
  }

  public getTargetKeyWorldCoord(key: string): { x: number; z: number } | null {
    const c = KEY_3D_COORDS[key];
    return c ? { x: c.x, z: c.z } : null;
  }

  public dispose(): void {
    this.disposed = true;
    this.cancelScheduledFrame();
    this.resizeObserver.disconnect();
    this.controls.removeEventListener('start', this.handleUserOrbitStart);
    this.controls.dispose();

    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestored);

    this.leftHand.dispose();
    this.rightHand.dispose();

    for (const g of this._geometriesToDispose) g.dispose();
    for (const m of this._materialsToDispose) m.dispose();
    for (const t of this._texturesToDispose) t.dispose();

    if (this.envRenderTarget) {
      this.envRenderTarget.dispose();
      this.envRenderTarget = null;
    }

    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
