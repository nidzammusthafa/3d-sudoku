import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { arePeers, classifyPeerRelation } from '../game/sudokuEngine';
import { THEMES, ThemeConfig } from '../game/themes';
import {
  CameraPreset,
  CellData,
  FontScale,
  GameMode,
  GameThemeId,
} from '../game/types';
import {
  createContactShadowTexture,
  createMicroBumpTexture,
  createStudioFloorTexture,
  getTileFaceTexture,
} from './textures';

export interface SceneCallbacks {
  onSelectCell: (cellId: string) => void;
  onOpenRadialWheel: (cellId: string, screenX: number, screenY: number) => void;
  onZoomChange?: (zoomPercent: number) => void;
}

interface TileVisualNode {
  cellId: string;
  x: number;
  y: number;
  z: number;
  group: THREE.Group;
  bodyMesh: THREE.Mesh;
  frameMesh: THREE.Mesh;
  topCapMesh: THREE.Mesh;
  frontCapMesh: THREE.Mesh;
  hitProxyMesh: THREE.Mesh;
  bodyMat: THREE.MeshStandardMaterial;
  frameMat: THREE.MeshStandardMaterial;
  capMat: THREE.MeshBasicMaterial;
  baseX: number;
  baseZ: number;
  layerIndex: number;
  currentY: number;
  targetY: number;
  yOffset: number;
  isSameDigit: boolean;
  currentScale: number;
  targetScale: number;
  pulseVelocity: number;
  targetOpacity: number;
  currentOpacity: number;
}

const PARTICLE_POOL_SIZE = 72;

// Pre-allocated scratch math objects (Zero GC in render loop)
const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _vec3Proj = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _scaleVec = new THREE.Vector3();
const _color = new THREE.Color();

export class SudokuSceneManager {
  private container: HTMLElement;
  private callbacks: SceneCallbacks;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private maxAnisotropy: number;

  // Lighting & environment
  private keyLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private floorMesh: THREE.Mesh;
  private floorMat: THREE.MeshStandardMaterial;
  private contactShadowMesh: THREE.Mesh;

  // Board Hierarchy
  private boardRoot: THREE.Group;
  private architectureGroup: THREE.Group;
  private tilesGroup: THREE.Group;
  private beamsGroup: THREE.Group;
  private selectionHalo: THREE.Mesh;

  // Shared Geometries
  private tileBodyGeo: THREE.BufferGeometry;
  private tileFrameGeo: THREE.BufferGeometry;
  private tileCapGeo: THREE.PlaneGeometry;
  private tileFrontCapGeo: THREE.PlaneGeometry;
  private hitProxyGeo: THREE.BoxGeometry;
  private pillarLatheGeo: THREE.LatheGeometry;
  private bumpTexture: THREE.CanvasTexture;

  // Active State
  private mode: GameMode = 'classic9';
  private theme: ThemeConfig = THEMES.normal;
  private fontScale: FontScale = 'normal';
  private cells: CellData[] = [];
  private selectedCellId: string | null = null;
  private highlightedDigit = 0;
  private glowPhase = 0;
  private sameDigitHaloMeshes: THREE.Mesh[] = [];
  private activeLayer: number | null = null; // null = All, 0..3 = isolated layer
  private layerSpread = 0.42; // 0..1
  private currentSpread = 0.42;
  private isTitleShowcase = true;

  // Visual tile map & raycasting
  private tileNodes = new Map<string, TileVisualNode>();
  private hitProxies: THREE.Mesh[] = [];
  private raycaster = new THREE.Raycaster();
  private pointerNDC = new THREE.Vector2();

  // Camera transition, lock & zoom state
  private cameraTransitionActive = false;
  private desiredCamPos = new THREE.Vector3(0, 7.2, 8.2);
  private desiredLookTarget = new THREE.Vector3(0, -0.25, 0);
  private currentPreset: CameraPreset = 'eye';
  private zoomLevel = 1.0; // 0.55 .. 2.0 (1.0 = 100% ideal fit)
  private isDockCollapsed = false;
  private positionLocked = false;

  // Zero-GC Particle Ring Buffer
  private particleMesh: THREE.InstancedMesh;
  private particlePositions = new Float32Array(PARTICLE_POOL_SIZE * 3);
  private particleVelocities = new Float32Array(PARTICLE_POOL_SIZE * 3);
  private particleAges = new Float32Array(PARTICLE_POOL_SIZE);
  private particleMaxAges = new Float32Array(PARTICLE_POOL_SIZE);
  private particleCursor = 0;

  // Pointer & Long-Press Disambiguation
  private pointerDownPos = { x: 0, y: 0 };
  private pointerDownTime = 0;
  private pointerMoved = false;
  private longPressTimer: number | null = null;
  private lastTapTime = 0;
  private lastTapCellId: string | null = null;

  // Loop & lifecycle
  private clock = new THREE.Clock();
  private frameId = 0;
  private disposed = false;
  private resizeObserver: ResizeObserver;

  constructor(container: HTMLElement, callbacks: SceneCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    // 1. Detect software WebGL from GPU renderer string
    this.isSoftwareGl = (() => {
      try {
        const probeCanvas = document.createElement('canvas');
        const gl = probeCanvas.getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    // 2. Initialize WebGLRenderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = Math.max(1, container.clientWidth || window.innerWidth);
    const height = Math.max(1, container.clientHeight || window.innerHeight);
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.setAttribute('data-testid', 'kubo-3d-canvas');
    container.appendChild(this.renderer.domElement);

    this.maxAnisotropy = Math.min(
      8,
      this.renderer.capabilities.getMaxAnisotropy() || 1
    );

    // 3. Initialize Scene & Mandatory Studio RoomEnvironment
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(this.theme.world.bgHex);
    this.scene.fog = new THREE.FogExp2(this.theme.world.fogHex, 0.02);

    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmremGenerator.fromScene(
      new RoomEnvironment(),
      0.04
    ).texture;
    pmremGenerator.dispose();

    // 4. Camera & OrbitControls (Anti-inversion azimuth & polar bounds)
    this.camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 160);
    this.camera.position.set(0, 7.5, 8.5);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.12;
    this.controls.enablePan = false;
    this.controls.minDistance = 3.4;
    this.controls.maxDistance = 65;
    this.controls.zoomSpeed = 1.1;
    this.controls.maxPolarAngle = Math.PI * 0.46;
    this.controls.minPolarAngle = 0.22;
    this.controls.minAzimuthAngle = -Math.PI * 0.42;
    this.controls.maxAzimuthAngle = Math.PI * 0.42;
    this.controls.addEventListener('start', () => {
      this.cameraTransitionActive = false;
    });
    this.controls.addEventListener('change', () => {
      if (!this.cameraTransitionActive && this.callbacks.onZoomChange) {
        const idealDist = this.computeIdealCameraDistance();
        const actualDist = this.camera.position.distanceTo(this.controls.target);
        if (actualDist > 0.1) {
          const derivedZoom = THREE.MathUtils.clamp(
            idealDist / actualDist,
            0.55,
            2.0
          );
          this.zoomLevel = derivedZoom;
          this.callbacks.onZoomChange(Math.round(derivedZoom * 100));
        }
      }
    });

    // 5. Studio 3-Point Lighting Rig
    this.hemiLight = new THREE.HemisphereLight(
      this.theme.world.hemiSkyHex,
      this.theme.world.hemiGroundHex,
      this.theme.world.hemiIntensity
    );
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(
      this.theme.world.keyLightHex,
      this.theme.world.keyLightIntensity
    );
    this.keyLight.position.set(8, 14, 9);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 1;
    this.keyLight.shadow.camera.far = 35;
    const d = 8.5;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(
      this.theme.world.rimLightHex,
      this.theme.world.rimLightIntensity
    );
    this.rimLight.position.set(-8, 6, -9);
    this.scene.add(this.rimLight);

    // 6. Ground Studio Floor & Contact Shadow Plane (disjoint Y depth to prevent Z-fighting)
    const floorY = -2.65;
    this.bumpTexture = createMicroBumpTexture();
    const floorTex = createStudioFloorTexture(this.theme, this.maxAnisotropy);
    this.floorMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: floorTex,
      roughness: 0.78,
      metalness: 0.12,
      bumpMap: this.bumpTexture,
      bumpScale: 0.008,
    });
    this.floorMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(64, 64),
      this.floorMat
    );
    this.floorMesh.rotation.x = -Math.PI / 2;
    this.floorMesh.position.y = floorY;
    this.floorMesh.receiveShadow = !this.isSoftwareGl;
    this.scene.add(this.floorMesh);

    const shadowTex = createContactShadowTexture();
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    this.contactShadowMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(11.5, 11.5),
      shadowMat
    );
    this.contactShadowMesh.rotation.x = -Math.PI / 2;
    this.contactShadowMesh.position.y = floorY + 0.02;
    this.scene.add(this.contactShadowMesh);

    // 7. Shared Procedural Geometries (Composite Multi-Part Tile & Turned Pillars)
    this.tileBodyGeo = this.createChamferedTileGeometry(0.76, 0.28, 0.05);
    this.tileFrameGeo = this.createChamferedTileGeometry(0.68, 0.305, 0.03);
    this.tileCapGeo = new THREE.PlaneGeometry(0.63, 0.63);
    this.tileFrontCapGeo = new THREE.PlaneGeometry(0.56, 0.2);
    this.hitProxyGeo = new THREE.BoxGeometry(0.84, 0.38, 0.84);
    this.pillarLatheGeo = this.createArchitecturalPillarGeometry();

    // 8. Scene Groups
    this.boardRoot = new THREE.Group();
    this.architectureGroup = new THREE.Group();
    this.tilesGroup = new THREE.Group();
    this.beamsGroup = new THREE.Group();
    this.boardRoot.add(this.architectureGroup);
    this.boardRoot.add(this.tilesGroup);
    this.boardRoot.add(this.beamsGroup);
    this.scene.add(this.boardRoot);

    // Selection Halo Ring
    const haloGeo = new THREE.RingGeometry(0.42, 0.49, 32);
    const haloMat = new THREE.MeshBasicMaterial({
      color: this.theme.world.beamSelectedHex,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    this.selectionHalo = new THREE.Mesh(haloGeo, haloMat);
    this.selectionHalo.rotation.x = -Math.PI / 2;
    this.selectionHalo.visible = false;
    this.boardRoot.add(this.selectionHalo);

    // 9. Zero-GC Pooled Particle System
    const partGeo = new THREE.OctahedronGeometry(0.065, 0);
    const partMat = new THREE.MeshStandardMaterial({
      color: this.theme.world.beamSelectedHex,
      emissive: this.theme.world.beamSelectedHex,
      emissiveIntensity: 0.65,
      roughness: 0.2,
      metalness: 0.5,
    });
    this.particleMesh = new THREE.InstancedMesh(
      partGeo,
      partMat,
      PARTICLE_POOL_SIZE
    );
    this.particleMesh.frustumCulled = false;
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      this.particleAges[i] = 999;
      this.particleMaxAges[i] = 1;
      _mat4.makeScale(0, 0, 0);
      this.particleMesh.setMatrixAt(i, _mat4);
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.particleMesh);

    // Configure Raycaster to Layer 1 (dedicated hit proxies)
    this.raycaster.layers.set(1);

    // 10. Bind Pointer & Resize Events
    this.bindPointerEvents();
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);
    this.handleResize();

    // Pre-warm shaders on hardware GPU
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Start render loop
    this.startLoop();
  }

  /**
   * Builds a bevelled ExtrudeGeometry prism centered at (0, 0, 0) aligned horizontally
   */
  private createChamferedTileGeometry(
    width: number,
    height: number,
    bevel: number
  ): THREE.BufferGeometry {
    const w = width - bevel * 2;
    const r = bevel;
    const shape = new THREE.Shape();
    const hw = w / 2;
    shape.moveTo(-hw + r, -hw);
    shape.lineTo(hw - r, -hw);
    shape.quadraticCurveTo(hw, -hw, hw, -hw + r);
    shape.lineTo(hw, hw - r);
    shape.quadraticCurveTo(hw, hw, hw - r, hw);
    shape.lineTo(-hw + r, hw);
    shape.quadraticCurveTo(-hw, hw, -hw, hw - r);
    shape.lineTo(-hw, -hw + r);
    shape.quadraticCurveTo(-hw, -hw, -hw + r, -hw);

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: Math.max(0.04, height - bevel * 2),
      bevelEnabled: true,
      bevelSegments: 2,
      steps: 1,
      bevelSize: bevel,
      bevelThickness: bevel,
    });
    geo.rotateX(Math.PI / 2);
    geo.center();
    return geo;
  }

  /**
   * Creates a turned LatheGeometry profile for architectural corner columns
   */
  private createArchitecturalPillarGeometry(): THREE.LatheGeometry {
    const pts: THREE.Vector2[] = [
      new THREE.Vector2(0.16, 0.0),
      new THREE.Vector2(0.16, 0.06),
      new THREE.Vector2(0.11, 0.1),
      new THREE.Vector2(0.085, 0.16),
      new THREE.Vector2(0.085, 0.84),
      new THREE.Vector2(0.11, 0.9),
      new THREE.Vector2(0.15, 0.95),
      new THREE.Vector2(0.15, 1.0),
    ];
    return new THREE.LatheGeometry(pts, 16);
  }

  /**
   * Rebuilds the 3D board architecture and composite tiles when starting or switching modes
   */
  public loadPuzzle(
    mode: GameMode,
    cells: CellData[],
    selectedCellId: string | null,
    highlightedDigit?: number
  ): void {
    this.mode = mode;
    this.cells = cells;
    this.selectedCellId = selectedCellId;
    this.activeLayer = null;
    this.boardRoot.rotation.y = 0;

    // Clear previous tiles
    this.tileNodes.forEach((node) => {
      node.bodyMat.dispose();
      node.frameMat.dispose();
      node.capMat.dispose();
    });
    this.tileNodes.clear();
    this.hitProxies = [];
    this.tilesGroup.clear();
    this.architectureGroup.clear();
    this.beamsGroup.clear();

    const spacing = mode === 'cube4' ? 1.12 : 0.94;
    const boxGap = mode === 'cube4' ? 0.22 : 0.2;

    // Helper to compute centered X or Z coordinate with sub-box gap
    const computeAxisPos = (idx: number): number => {
      if (mode === 'cube4') {
        const boxIdx = Math.floor(idx / 2);
        const raw = idx * spacing + boxIdx * boxGap;
        const centerOffset = (3 * spacing + boxGap) / 2;
        return raw - centerOffset;
      } else {
        const boxIdx = Math.floor(idx / 3);
        const raw = idx * spacing + boxIdx * boxGap;
        const centerOffset = (8 * spacing + 2 * boxGap) / 2;
        return raw - centerOffset;
      }
    };

    // Build Architectural Pedestal & Corner Pillars (3-12 part composite structure)
    this.buildBoardArchitecture(mode);

    // Create composite 4-part Group for each cell
    for (const cell of cells) {
      const baseX = computeAxisPos(cell.x);
      const baseZ = computeAxisPos(cell.z);
      const targetY = this.computeLayerY(cell.y);

      const group = new THREE.Group();
      group.position.set(baseX, targetY, baseZ);

      // Part 1: Chamfered Plinth Body
      const bodyMat = new THREE.MeshStandardMaterial({
        color: cell.given
          ? this.theme.world.tileGivenBodyHex
          : this.theme.world.tileUserBodyHex,
        roughness: cell.given
          ? this.theme.world.tileRoughnessGiven
          : this.theme.world.tileRoughnessUser,
        metalness: cell.given
          ? this.theme.world.tileMetalnessGiven
          : this.theme.world.tileMetalnessUser,
        bumpMap: this.bumpTexture,
        bumpScale: 0.004,
        transparent: true,
        opacity: 1,
      });
      const bodyMesh = new THREE.Mesh(this.tileBodyGeo, bodyMat);
      bodyMesh.castShadow = !this.isSoftwareGl;
      bodyMesh.receiveShadow = !this.isSoftwareGl;
      group.add(bodyMesh);

      // Part 2: Metallic / Accent Collar Frame
      const frameMat = new THREE.MeshStandardMaterial({
        color: this.theme.world.tileBevelHex,
        roughness: 0.25,
        metalness: 0.72,
        transparent: true,
        opacity: 1,
      });
      const frameMesh = new THREE.Mesh(this.tileFrameGeo, frameMat);
      group.add(frameMesh);

      // Part 3: Top High-Contrast Ceramic Face Plate (populated by updateTilesVisualState below)
      const capMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        toneMapped: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
        transparent: true,
        opacity: 1,
      });
      const topCapMesh = new THREE.Mesh(this.tileCapGeo, capMat);
      topCapMesh.rotation.x = -Math.PI / 2;
      topCapMesh.position.y = 0.156;
      group.add(topCapMesh);

      // Part 4: Front Bevel Accent Trim (no squished duplicate number clutter)
      const frontCapMesh = new THREE.Mesh(this.tileFrontCapGeo, frameMat);
      frontCapMesh.position.set(0, 0, 0.383);
      group.add(frontCapMesh);

      // Part 5: Dedicated Layer-1 Raycast Collision Box
      const hitProxyMesh = new THREE.Mesh(
        this.hitProxyGeo,
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hitProxyMesh.layers.set(1);
      hitProxyMesh.userData.cellId = cell.id;
      group.add(hitProxyMesh);
      this.hitProxies.push(hitProxyMesh);

      this.tilesGroup.add(group);

      this.tileNodes.set(cell.id, {
        cellId: cell.id,
        x: cell.x,
        y: cell.y,
        z: cell.z,
        group,
        bodyMesh,
        frameMesh,
        topCapMesh,
        frontCapMesh,
        hitProxyMesh,
        bodyMat,
        frameMat,
        capMat,
        baseX,
        baseZ,
        layerIndex: cell.y,
        currentY: targetY,
        targetY,
        yOffset: 0,
        isSameDigit: false,
        currentScale: 1,
        targetScale: 1,
        pulseVelocity: 0,
        targetOpacity: 1,
        currentOpacity: 1,
      });
    }

    this.updateTilesVisualState(cells, selectedCellId, highlightedDigit);
    this.frameCameraForViewport(true);
  }

  /**
   * Builds theme-specific 3D pedestal base, sub-grid dividers, and corner columns with finials
   */
  private buildBoardArchitecture(mode: GameMode): void {
    this.architectureGroup.clear();

    const pillarMat = new THREE.MeshStandardMaterial({
      color: this.theme.world.pillarHex,
      metalness: this.theme.world.pillarMetalness,
      roughness: this.theme.world.pillarRoughness,
    });

    const capMat = new THREE.MeshStandardMaterial({
      color: this.theme.world.capHex,
      metalness: 0.65,
      roughness: 0.2,
    });

    const baseMat = new THREE.MeshStandardMaterial({
      color: this.theme.world.tileGivenBodyHex,
      metalness: 0.35,
      roughness: 0.55,
      bumpMap: this.bumpTexture,
      bumpScale: 0.005,
    });

    const span = mode === 'cube4' ? 4.8 : 9.2;
    const baseY = -2.35;

    // 1. Stepped Architectural Base Plinth (2 tiers)
    const lowerPlinth = new THREE.Mesh(
      new THREE.BoxGeometry(span + 0.9, 0.24, span + 0.9),
      baseMat
    );
    lowerPlinth.position.set(0, baseY - 0.12, 0);
    lowerPlinth.receiveShadow = !this.isSoftwareGl;
    this.architectureGroup.add(lowerPlinth);

    const upperTrim = new THREE.Mesh(
      new THREE.BoxGeometry(span + 0.55, 0.1, span + 0.55),
      pillarMat
    );
    upperTrim.position.set(0, baseY + 0.05, 0);
    this.architectureGroup.add(upperTrim);

    // 2. Four Corner Architectural Columns + Theme Finials
    const cornerOffset = span / 2 + 0.15;
    const pillarHeight = mode === 'cube4' ? 4.9 : 0.75;
    const corners: Array<[number, number]> = [
      [-cornerOffset, -cornerOffset],
      [cornerOffset, -cornerOffset],
      [-cornerOffset, cornerOffset],
      [cornerOffset, cornerOffset],
    ];

    for (const [cx, cz] of corners) {
      const colGroup = new THREE.Group();
      colGroup.position.set(cx, baseY + 0.1, cz);

      const shaft = new THREE.Mesh(this.pillarLatheGeo, pillarMat);
      shaft.scale.set(1, pillarHeight, 1);
      shaft.castShadow = !this.isSoftwareGl;
      colGroup.add(shaft);

      // Theme-specific Top Finial Ornament
      let finial: THREE.Mesh;
      if (this.theme.id === 'battle') {
        // Tactical octagonal muzzle crown
        finial = new THREE.Mesh(
          new THREE.CylinderGeometry(0.16, 0.2, 0.22, 8),
          capMat
        );
      } else if (this.theme.id === 'cute') {
        // Pearl sphere finial
        finial = new THREE.Mesh(new THREE.SphereGeometry(0.19, 20, 20), capMat);
      } else {
        // Studio turned brass finial cone/disc
        finial = new THREE.Mesh(
          new THREE.CylinderGeometry(0.06, 0.18, 0.2, 20),
          capMat
        );
      }
      finial.position.y = pillarHeight + 0.11;
      colGroup.add(finial);

      this.architectureGroup.add(colGroup);
    }

    // 3. For Classic 9x9, add sculpted 3x3 metallic sub-block divider rails
    if (mode === 'classic9') {
      const railY = this.computeLayerY(0) - 0.04;
      const railPositions = [-1.51, 1.51];
      for (const pos of railPositions) {
        const railX = new THREE.Mesh(
          new THREE.BoxGeometry(0.07, 0.24, span - 0.3),
          pillarMat
        );
        railX.position.set(pos, railY, 0);
        this.architectureGroup.add(railX);

        const railZ = new THREE.Mesh(
          new THREE.BoxGeometry(span - 0.3, 0.24, 0.07),
          pillarMat
        );
        railZ.position.set(0, railY, pos);
        this.architectureGroup.add(railZ);
      }
    }
  }

  private computeLayerY(layerIdx: number): number {
    if (this.mode === 'classic9') {
      return -1.95;
    }
    // Order layers top-to-bottom: L1 (layerIdx = 0) at TOP, L4 (layerIdx = 3) at BOTTOM
    const minStep = 0.62;
    const maxStep = 1.24;
    const step = THREE.MathUtils.lerp(minStep, maxStep, this.currentSpread);
    return -0.25 + (1.5 - layerIdx) * step;
  }

  /**
   * Synchronizes tile textures, colors, constraint beams, sub-box container, and same-digit glow with game state
   */
  public updateTilesVisualState(
    cells: CellData[],
    selectedCellId: string | null,
    highlightedDigit?: number
  ): void {
    this.cells = cells;
    this.selectedCellId = selectedCellId;
    const maxDigit = this.mode === 'cube4' ? 4 : 9;

    const selectedCell = selectedCellId
      ? cells.find((c) => c.id === selectedCellId) || null
      : null;

    if (typeof highlightedDigit === 'number') {
      this.highlightedDigit = highlightedDigit;
    } else if (selectedCell && selectedCell.value > 0) {
      this.highlightedDigit = selectedCell.value;
    }

    const activeDigit =
      selectedCell && selectedCell.value > 0
        ? selectedCell.value
        : this.highlightedDigit;

    for (const cell of cells) {
      const node = this.tileNodes.get(cell.id);
      if (!node) continue;

      const isSelected = cell.id === selectedCellId;
      const peerRelation = selectedCell
        ? classifyPeerRelation(selectedCell, cell, this.mode)
        : 'none';
      const isPeer = peerRelation !== 'none';
      const isSameDigit =
        activeDigit > 0 && cell.value === activeDigit && !isSelected;

      node.isSameDigit = isSameDigit;
      node.yOffset = isSelected ? 0.065 : isSameDigit ? 0.055 : 0;
      node.targetY = this.computeLayerY(cell.y) + node.yOffset;

      // Update 2D Face Texture with Same-Digit Glow, Row/Col/Box Peer Illumination & Note Highlight
      const tex = getTileFaceTexture(
        {
          value: cell.value,
          given: cell.given,
          notes: cell.notes,
          conflict: cell.conflict,
          selected: isSelected,
          sameDigit: isSameDigit,
          peerRelation,
          highlightedNote: activeDigit,
          maxDigit,
          theme: this.theme,
          fontScale: this.fontScale,
        },
        this.maxAnisotropy
      );
      if (node.capMat.map !== tex) {
        node.capMat.map = tex;
        node.capMat.needsUpdate = true;
      }

      // Determine 3D Body Color & Emissive response
      let bodyHex = cell.given
        ? this.theme.world.tileGivenBodyHex
        : cell.value > 0
        ? this.theme.world.tileUserBodyHex
        : this.theme.world.tileEmptyBodyHex;

      let emissiveHex = 0x000000;
      let emissiveIntensity = 0;

      if (cell.conflict) {
        bodyHex = this.theme.world.tileConflictBodyHex;
        emissiveHex = this.theme.world.beamConflictHex;
        emissiveIntensity = 0.42;
      } else if (isSelected) {
        bodyHex = this.theme.world.tileSelectedBodyHex;
        emissiveHex = this.theme.world.beamSelectedHex;
        emissiveIntensity = 0.38;
      } else if (isSameDigit) {
        bodyHex = this.theme.world.tileSameDigitBodyHex;
        emissiveHex = this.theme.world.beamPeerHex;
        emissiveIntensity = 0.45;
      } else if (isPeer) {
        bodyHex = this.theme.world.tilePeerBodyHex;
        emissiveHex =
          peerRelation === 'box' || peerRelation === 'box_line'
            ? this.theme.world.beamSelectedHex
            : this.theme.world.beamPeerHex;
        emissiveIntensity = 0.14;
      }

      node.bodyMat.color.setHex(bodyHex);
      node.bodyMat.emissive.setHex(emissiveHex);
      node.bodyMat.emissiveIntensity = emissiveIntensity;

      node.frameMat.color.setHex(
        cell.conflict
          ? this.theme.world.beamConflictHex
          : isSelected
          ? this.theme.world.beamSelectedHex
          : isSameDigit
          ? this.theme.world.beamPeerHex
          : peerRelation === 'box' || peerRelation === 'box_line'
          ? this.theme.world.beamSelectedHex
          : isPeer
          ? this.theme.world.beamPeerHex
          : this.theme.world.tileBevelHex
      );

      // Layer isolation opacity & scale
      const isIsolatedOut =
        this.mode === 'cube4' &&
        this.activeLayer !== null &&
        cell.y !== this.activeLayer;

      node.targetOpacity = isIsolatedOut ? 0.14 : 1.0;
      node.targetScale = isSelected
        ? 1.08
        : isSameDigit
        ? 1.055
        : isIsolatedOut
        ? 0.86
        : 1.0;
      node.hitProxyMesh.layers.set(isIsolatedOut ? 2 : 1);
    }

    this.rebuildConstraintBeams(selectedCell);
  }

  /**
   * Builds 3D Horizontal & Vertical Light Guide Rails, Sub-Box Container Frame ("Kotak yang Sewadah"),
   * Same-Digit 3D Luminous Halo Beacons, and Red Conflict Beams
   */
  private rebuildConstraintBeams(selectedCell: CellData | null): void {
    this.beamsGroup.children.forEach((child) => {
      const mesh = child as THREE.Mesh;
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
    });
    this.beamsGroup.clear();
    this.sameDigitHaloMeshes = [];

    const activeDigit =
      selectedCell && selectedCell.value > 0
        ? selectedCell.value
        : this.highlightedDigit;

    if (selectedCell) {
      const selNode = this.tileNodes.get(selectedCell.id);
      if (selNode) {
        const layerBaseY = this.computeLayerY(selectedCell.y);

        this.selectionHalo.visible = true;
        this.selectionHalo.position.set(
          selNode.baseX,
          selNode.targetY - 0.15,
          selNode.baseZ
        );
        (this.selectionHalo.material as THREE.MeshBasicMaterial).color.setHex(
          this.theme.world.beamSelectedHex
        );

        const span = this.mode === 'cube4' ? 4.55 : 8.75;

        // 1. Horizontal Row & Vertical Column Translucent Light Runway Ribbons (Under-tile glow)
        const runwayMat = new THREE.MeshBasicMaterial({
          color: this.theme.world.beamPeerHex,
          transparent: true,
          opacity: 0.18,
          depthWrite: false,
        });

        const rowRunway = new THREE.Mesh(
          new THREE.BoxGeometry(span, 0.018, 0.78),
          runwayMat
        );
        rowRunway.position.set(0, layerBaseY - 0.13, selNode.baseZ);
        this.beamsGroup.add(rowRunway);

        const colRunway = new THREE.Mesh(
          new THREE.BoxGeometry(0.78, 0.018, span),
          runwayMat.clone()
        );
        colRunway.position.set(selNode.baseX, layerBaseY - 0.13, 0);
        this.beamsGroup.add(colRunway);

        // 2. Top-Surface Precision Horizontal & Vertical Laser Guide Rails
        const laserRailMat = new THREE.MeshBasicMaterial({
          color: this.theme.world.beamPeerHex,
          transparent: true,
          opacity: 0.72,
          depthWrite: false,
        });

        const railTopY = layerBaseY + 0.148;
        const railOffset = 0.375;

        for (const sign of [-1, 1]) {
          // Horizontal (Row Z) twin top edge guide rails
          const hRail = new THREE.Mesh(
            new THREE.BoxGeometry(span, 0.022, 0.032),
            laserRailMat.clone()
          );
          hRail.position.set(0, railTopY, selNode.baseZ + sign * railOffset);
          this.beamsGroup.add(hRail);

          // Vertical (Column X) twin top edge guide rails
          const vRail = new THREE.Mesh(
            new THREE.BoxGeometry(0.032, 0.022, span),
            laserRailMat.clone()
          );
          vRail.position.set(selNode.baseX + sign * railOffset, railTopY, 0);
          this.beamsGroup.add(vRail);
        }

        // 3. Sub-Box Container Enclosure ("Kotak yang Sewadah" — 9 cells in 9x9, 4 cells in 4x4x4)
        const boxSize = this.mode === 'cube4' ? 2 : 3;
        const targetBoxX = Math.floor(selectedCell.x / boxSize);
        const targetBoxZ = Math.floor(selectedCell.z / boxSize);
        let minX = Infinity;
        let maxX = -Infinity;
        let minZ = Infinity;
        let maxZ = -Infinity;

        for (const c of this.cells) {
          if (
            c.y === selectedCell.y &&
            Math.floor(c.x / boxSize) === targetBoxX &&
            Math.floor(c.z / boxSize) === targetBoxZ
          ) {
            const n = this.tileNodes.get(c.id);
            if (n) {
              minX = Math.min(minX, n.baseX);
              maxX = Math.max(maxX, n.baseX);
              minZ = Math.min(minZ, n.baseZ);
              maxZ = Math.max(maxZ, n.baseZ);
            }
          }
        }

        if (minX <= maxX && minZ <= maxZ) {
          const boxCX = (minX + maxX) / 2;
          const boxCZ = (minZ + maxZ) / 2;
          const boxW = maxX - minX + 0.86;
          const boxD = maxZ - minZ + 0.86;
          const boxTopY = layerBaseY + 0.155;
          const barThick = 0.052;

          // Sub-Box soft glowing base tray
          const boxTrayMat = new THREE.MeshBasicMaterial({
            color: this.theme.world.beamSelectedHex,
            transparent: true,
            opacity: 0.2,
            depthWrite: false,
          });
          const boxTray = new THREE.Mesh(
            new THREE.BoxGeometry(boxW, 0.02, boxD),
            boxTrayMat
          );
          boxTray.position.set(boxCX, layerBaseY - 0.12, boxCZ);
          this.beamsGroup.add(boxTray);

          // Sub-Box raised 3D luminous perimeter frame (North, South, West, East bars)
          const boxFrameMat = new THREE.MeshBasicMaterial({
            color: this.theme.world.beamSelectedHex,
            transparent: true,
            opacity: 0.88,
            depthWrite: false,
          });

          const northBar = new THREE.Mesh(
            new THREE.BoxGeometry(boxW + barThick, 0.032, barThick),
            boxFrameMat
          );
          northBar.position.set(boxCX, boxTopY, boxCZ - boxD / 2);
          this.beamsGroup.add(northBar);

          const southBar = new THREE.Mesh(
            new THREE.BoxGeometry(boxW + barThick, 0.032, barThick),
            boxFrameMat.clone()
          );
          southBar.position.set(boxCX, boxTopY, boxCZ + boxD / 2);
          this.beamsGroup.add(southBar);

          const westBar = new THREE.Mesh(
            new THREE.BoxGeometry(barThick, 0.032, boxD + barThick),
            boxFrameMat.clone()
          );
          westBar.position.set(boxCX - boxW / 2, boxTopY, boxCZ);
          this.beamsGroup.add(westBar);

          const eastBar = new THREE.Mesh(
            new THREE.BoxGeometry(barThick, 0.032, boxD + barThick),
            boxFrameMat.clone()
          );
          eastBar.position.set(boxCX + boxW / 2, boxTopY, boxCZ);
          this.beamsGroup.add(eastBar);
        }

        // 4. Y-axis 3D Vertical Pillar Beam (Cube 4x4x4)
        if (this.mode === 'cube4') {
          const yA = this.computeLayerY(0);
          const yB = this.computeLayerY(3);
          const h = Math.abs(yA - yB) + 0.4;
          const pillarBeamMat = new THREE.MeshBasicMaterial({
            color: this.theme.world.beamSelectedHex,
            transparent: true,
            opacity: 0.52,
            depthWrite: false,
          });
          const pillarBeam = new THREE.Mesh(
            new THREE.CylinderGeometry(0.048, 0.048, h, 10),
            pillarBeamMat
          );
          pillarBeam.position.set(
            selNode.baseX,
            (yA + yB) / 2,
            selNode.baseZ
          );
          this.beamsGroup.add(pillarBeam);
        }
      }
    } else {
      this.selectionHalo.visible = false;
    }

    // 5. Same-Digit 3D Luminous Halo Beacons around every tile with matching number
    if (activeDigit > 0) {
      for (const cell of this.cells) {
        if (cell.value === activeDigit && !cell.conflict) {
          const node = this.tileNodes.get(cell.id);
          if (!node) continue;
          const isSel = cell.id === this.selectedCellId;
          const ringMat = new THREE.MeshBasicMaterial({
            color: isSel
              ? this.theme.world.beamSelectedHex
              : this.theme.world.beamPeerHex,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.92,
            depthWrite: false,
          });
          const ringMesh = new THREE.Mesh(
            new THREE.RingGeometry(0.38, 0.45, 32),
            ringMat
          );
          ringMesh.rotation.x = -Math.PI / 2;
          ringMesh.position.set(
            node.baseX,
            node.targetY + 0.162,
            node.baseZ
          );
          this.beamsGroup.add(ringMesh);
          this.sameDigitHaloMeshes.push(ringMesh);
        }
      }
    }

    // 6. Conflict warning beams connecting violating cells
    const conflictCells = this.cells.filter((c) => c.conflict && c.value > 0);
    for (let i = 0; i < conflictCells.length; i++) {
      for (let j = i + 1; j < conflictCells.length; j++) {
        const a = conflictCells[i];
        const b = conflictCells[j];
        if (a.value === b.value && arePeers(a, b, this.mode)) {
          const nodeA = this.tileNodes.get(a.id);
          const nodeB = this.tileNodes.get(b.id);
          if (nodeA && nodeB) {
            _vec3A.set(nodeA.baseX, nodeA.targetY + 0.05, nodeA.baseZ);
            _vec3B.set(nodeB.baseX, nodeB.targetY + 0.05, nodeB.baseZ);
            const dist = _vec3A.distanceTo(_vec3B);
            if (dist > 0.01) {
              const confMat = new THREE.MeshBasicMaterial({
                color: this.theme.world.beamConflictHex,
                transparent: true,
                opacity: 0.78,
                depthWrite: false,
              });
              const cyl = new THREE.Mesh(
                new THREE.CylinderGeometry(0.055, 0.055, dist, 8),
                confMat
              );
              cyl.position.copy(_vec3A).add(_vec3B).multiplyScalar(0.5);
              _vec3Proj.subVectors(_vec3B, _vec3A).normalize();
              _quat.setFromUnitVectors(new THREE.Vector3(0, 1, 0), _vec3Proj);
              cyl.quaternion.copy(_quat);
              this.beamsGroup.add(cyl);
            }
          }
        }
      }
    }
  }

  /**
   * Real-time Theme Switching without losing puzzle progress
   */
  public setTheme(themeId: GameThemeId): void {
    this.theme = THEMES[themeId];
    const { world } = this.theme;

    this.scene.background = new THREE.Color(world.bgHex);
    this.scene.fog = new THREE.FogExp2(world.fogHex, 0.026);

    this.keyLight.color.setHex(world.keyLightHex);
    this.keyLight.intensity = world.keyLightIntensity;
    this.hemiLight.color.setHex(world.hemiSkyHex);
    this.hemiLight.groundColor.setHex(world.hemiGroundHex);
    this.hemiLight.intensity = world.hemiIntensity;
    this.rimLight.color.setHex(world.rimLightHex);
    this.rimLight.intensity = world.rimLightIntensity;

    // Update studio floor texture
    if (this.floorMat.map) this.floorMat.map.dispose();
    this.floorMat.map = createStudioFloorTexture(this.theme, this.maxAnisotropy);
    this.floorMat.needsUpdate = true;

    // Update particle material color
    const pMat = this.particleMesh.material as THREE.MeshStandardMaterial;
    pMat.color.setHex(world.beamSelectedHex);
    pMat.emissive.setHex(world.beamSelectedHex);

    // Rebuild corner pillars with theme-matched finials & material
    this.buildBoardArchitecture(this.mode);

    // Update tile roughness/metalness and face textures
    this.tileNodes.forEach((node) => {
      const cell = this.cells.find((c) => c.id === node.cellId);
      if (!cell) return;
      node.bodyMat.roughness = cell.given
        ? world.tileRoughnessGiven
        : world.tileRoughnessUser;
      node.bodyMat.metalness = cell.given
        ? world.tileMetalnessGiven
        : world.tileMetalnessUser;
    });

    this.updateTilesVisualState(this.cells, this.selectedCellId);
  }

  /**
   * Triggers a spring pulse and 3D particle burst at a specific tile
   */
  public pulseTile(
    cellId: string,
    kind: 'place' | 'hint' | 'conflict' | 'victory'
  ): void {
    const node = this.tileNodes.get(cellId);
    if (!node) return;
    node.pulseVelocity = kind === 'conflict' ? -2.2 : 2.8;

    const count = kind === 'victory' ? 24 : kind === 'hint' ? 16 : 10;
    const colorHex =
      kind === 'conflict'
        ? this.theme.world.beamConflictHex
        : kind === 'hint'
        ? this.theme.world.beamPeerHex
        : this.theme.world.beamSelectedHex;

    (this.particleMesh.material as THREE.MeshStandardMaterial).color.setHex(
      colorHex
    );
    (this.particleMesh.material as THREE.MeshStandardMaterial).emissive.setHex(
      colorHex
    );

    for (let i = 0; i < count; i++) {
      const idx = this.particleCursor;
      this.particleCursor = (this.particleCursor + 1) % PARTICLE_POOL_SIZE;

      const i3 = idx * 3;
      this.particlePositions[i3] = node.baseX + (Math.random() - 0.5) * 0.3;
      this.particlePositions[i3 + 1] =
        node.currentY + 0.2 + Math.random() * 0.15;
      this.particlePositions[i3 + 2] = node.baseZ + (Math.random() - 0.5) * 0.3;

      const angle = Math.random() * Math.PI * 2;
      const speed = 1.2 + Math.random() * 2.2;
      this.particleVelocities[i3] = Math.cos(angle) * speed;
      this.particleVelocities[i3 + 1] = 2.0 + Math.random() * 2.6;
      this.particleVelocities[i3 + 2] = Math.sin(angle) * speed;

      this.particleAges[i] = 0;
      this.particleAges[idx] = 0;
      this.particleMaxAges[idx] = 0.45 + Math.random() * 0.35;
    }
  }

  public setLayerSpread(spread: number): void {
    this.layerSpread = THREE.MathUtils.clamp(spread, 0, 1);
  }

  public setActiveLayer(layer: number | null): void {
    this.activeLayer = layer;
    this.updateTilesVisualState(this.cells, this.selectedCellId);
  }

  public setTitleShowcase(isTitle: boolean): void {
    this.isTitleShowcase = isTitle;
    if (!isTitle) {
      this.boardRoot.rotation.y = 0;
    }
    this.frameCameraForViewport(true);
  }

  public setDockCollapsed(collapsed: boolean): void {
    this.isDockCollapsed = collapsed;
    this.setCameraPreset(this.currentPreset, false);
  }

  public setPositionLocked(locked: boolean): void {
    this.positionLocked = locked;
    this.controls.enableRotate = !locked;
    this.controls.enableZoom = !locked;
  }

  public isPositionLocked(): boolean {
    return this.positionLocked;
  }

  public setFontScale(scale: FontScale): void {
    if (this.fontScale === scale) return;
    this.fontScale = scale;
    this.updateTilesVisualState(this.cells, this.selectedCellId);
  }

  public getZoomPercent(): number {
    return Math.round(this.zoomLevel * 100);
  }

  /**
   * Computes the ideal 100%-fit camera distance from target for the dedicated middle 3D viewport
   */
  private computeIdealCameraDistance(): number {
    const width = Math.max(1, this.container.clientWidth || window.innerWidth);
    const height = Math.max(
      1,
      this.container.clientHeight || window.innerHeight
    );
    const aspect = width / height;

    // Low-distortion architectural FOV (34 deg) prevents fisheye layer inversion on mobile phones
    const targetFov = 34;
    if (this.camera.fov !== targetFov) {
      this.camera.fov = targetFov;
      this.camera.updateProjectionMatrix();
    }

    const vFovRad = THREE.MathUtils.degToRad(this.camera.fov);
    const vHalfFov = vFovRad / 2;
    const hHalfFov = Math.atan(Math.tan(vHalfFov) * aspect);

    // Ensure 100% of board width AND height fit comfortably inside the unobstructed canvas viewport
    const radiusH = this.mode === 'cube4' ? 3.55 : 5.45;
    const radiusV = this.mode === 'cube4' ? 3.65 : 5.35;

    const distH = radiusH / Math.max(0.14, Math.sin(hHalfFov));
    const distV = radiusV / Math.max(0.14, Math.sin(vHalfFov));
    return Math.max(distH, distV);
  }

  /**
   * Zooms the board in (positive step, e.g. +0.15) or out (negative step, e.g. -0.15)
   * while preserving the user's current orbit direction
   */
  public zoomByStep(deltaStep: number): number {
    this.zoomLevel = THREE.MathUtils.clamp(
      Math.round((this.zoomLevel + deltaStep) * 20) / 20,
      0.55,
      2.0
    );

    const idealDist = this.computeIdealCameraDistance();
    const targetDist = THREE.MathUtils.clamp(
      idealDist / this.zoomLevel,
      this.controls.minDistance,
      this.controls.maxDistance
    );

    const baseSourcePos = this.cameraTransitionActive
      ? this.desiredCamPos
      : this.camera.position;
    const baseTarget = this.cameraTransitionActive
      ? this.desiredLookTarget
      : this.controls.target;

    _vec3A.subVectors(baseSourcePos, baseTarget);
    if (_vec3A.lengthSq() < 0.001) {
      _vec3A.set(0, 0.72, 0.69);
    }
    _vec3A.normalize().multiplyScalar(targetDist);

    this.desiredLookTarget.copy(baseTarget);
    this.desiredCamPos.copy(baseTarget).add(_vec3A);
    this.cameraTransitionActive = true;

    const pct = this.getZoomPercent();
    this.callbacks.onZoomChange?.(pct);
    return pct;
  }

  /**
   * Resets zoom and camera alignment back to 100% optimal eye-level fit
   */
  public resetZoom(): number {
    this.zoomLevel = 1.0;
    this.boardRoot.rotation.y = 0;
    this.setCameraPreset(this.currentPreset, false);
    const pct = this.getZoomPercent();
    this.callbacks.onZoomChange?.(pct);
    return pct;
  }

  /**
   * Aligns camera to requested preset:
   * - 'eye' (LURUS / Default): Straight aligned with user's eyes (zero horizontal skew, rows parallel to screen)
   * - 'top' (ATAS): Overhead top-down view with slight front bias so layers never invert
   * - 'iso' (3D): Architectural 3D corner perspective view
   */
  public setCameraPreset(preset: CameraPreset, snap = false): void {
    this.currentPreset = preset;
    const width = Math.max(1, this.container.clientWidth || window.innerWidth);
    const height = Math.max(
      1,
      this.container.clientHeight || window.innerHeight
    );
    const aspect = width / height;
    const isPortrait = aspect < 0.88;

    const idealDist = this.computeIdealCameraDistance();
    const dist = THREE.MathUtils.clamp(
      idealDist / this.zoomLevel,
      this.controls.minDistance,
      this.controls.maxDistance
    );

    let targetY = -0.3;
    if (this.mode === 'cube4') {
      targetY = this.isTitleShowcase && isPortrait ? -1.4 : -0.3;
    } else {
      targetY = this.isTitleShowcase && isPortrait ? -3.4 : -1.95;
    }

    this.desiredLookTarget.set(0, targetY, 0);

    if (preset === 'eye') {
      // Straight Eye-Level Alignment (azimuth = 0, board rows straight & square with the user's eyes)
      if (this.mode === 'classic9') {
        _vec3A.set(0, 0.94, 0.34).normalize().multiplyScalar(dist);
      } else {
        _vec3A.set(0, 0.72, 0.69).normalize().multiplyScalar(dist);
      }
      this.desiredCamPos.copy(this.desiredLookTarget).add(_vec3A);
    } else if (preset === 'top') {
      // Overhead view with positive +Z bias so front rows never invert upside-down
      _vec3A.set(0, 0.96, 0.28).normalize().multiplyScalar(dist);
      this.desiredCamPos.copy(this.desiredLookTarget).add(_vec3A);
    } else {
      // 'iso': 3D Isometric perspective view
      const dirX = isPortrait ? 0.32 : 0.46;
      const dirY = 0.66;
      const dirZ = 0.68;
      _vec3A.set(dirX, dirY, dirZ).normalize().multiplyScalar(dist);
      this.desiredCamPos.copy(this.desiredLookTarget).add(_vec3A);
    }

    if (snap) {
      this.camera.position.copy(this.desiredCamPos);
      this.controls.target.copy(this.desiredLookTarget);
      this.controls.update();
      this.cameraTransitionActive = false;
    } else {
      this.cameraTransitionActive = true;
    }
  }

  public frameCameraForViewport(snap = false): void {
    this.setCameraPreset(this.currentPreset, snap);
  }

  /**
   * Projects a tile's 3D world position to 2D viewport pixel coordinates (with frustum guard)
   */
  public getTileScreenCoords(
    cellId: string
  ): { x: number; y: number } | null {
    const node = this.tileNodes.get(cellId);
    if (!node) return null;
    node.group.getWorldPosition(_vec3Proj);
    _vec3Proj.project(this.camera);
    if (_vec3Proj.z < -1 || _vec3Proj.z > 1) return null;

    const rect = this.renderer.domElement.getBoundingClientRect();
    const x = ((_vec3Proj.x + 1) / 2) * rect.width + rect.left;
    const y = (-(_vec3Proj.y - 1) / 2) * rect.height + rect.top;
    return { x, y };
  }

  /**
   * Smart Pointer Disambiguation & Anti-Wobble Lock (FR-05):
   * - Respects positionLocked so board never wobbles when locked
   * - Even when unlocked, suppresses camera orbit during tile taps (< 14px)
   * - Long-press (360ms) or Double-tap opens Radial Number Wheel
   */
  private bindPointerEvents(): void {
    const canvas = this.renderer.domElement;

    const clearLongPress = () => {
      if (this.longPressTimer !== null) {
        window.clearTimeout(this.longPressTimer);
        this.longPressTimer = null;
      }
    };

    const raycastCellAt = (clientX: number, clientY: number): string | null => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      this.pointerNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      this.pointerNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.pointerNDC, this.camera);
      const hits = this.raycaster.intersectObjects(this.hitProxies, false);
      if (hits.length > 0) {
        return (hits[0].object.userData.cellId as string) || null;
      }
      return null;
    };

    canvas.addEventListener(
      'pointerdown',
      (e: PointerEvent) => {
        if (this.isTitleShowcase) return;
        this.pointerDownPos = { x: e.clientX, y: e.clientY };
        this.pointerDownTime = performance.now();
        this.pointerMoved = false;
        clearLongPress();

        const downX = e.clientX;
        const downY = e.clientY;
        const hitOnDown = raycastCellAt(downX, downY);

        // Prevent micro-wobble when tapping a tile by keeping rotation paused until drag threshold
        if (this.positionLocked || hitOnDown) {
          this.controls.enableRotate = false;
        }

        // Schedule 360ms long-press check for Radial Wheel
        this.longPressTimer = window.setTimeout(() => {
          this.longPressTimer = null;
          if (!this.pointerMoved && !this.isTitleShowcase) {
            const hitId = hitOnDown || raycastCellAt(downX, downY);
            if (hitId) {
              const cell = this.cells.find((c) => c.id === hitId);
              this.callbacks.onSelectCell(hitId);
              if (cell && !cell.given) {
                const coords = this.getTileScreenCoords(hitId) || {
                  x: downX,
                  y: downY,
                };
                this.callbacks.onOpenRadialWheel(hitId, coords.x, coords.y);
              }
            }
          }
        }, 360);
      },
      { capture: true }
    );

    canvas.addEventListener('pointermove', (e: PointerEvent) => {
      const dx = e.clientX - this.pointerDownPos.x;
      const dy = e.clientY - this.pointerDownPos.y;
      const dist = Math.hypot(dx, dy);
      const tapThreshold = this.positionLocked ? 28 : 14;
      if (dist >= tapThreshold) {
        this.pointerMoved = true;
        clearLongPress();
        if (!this.positionLocked) {
          this.controls.enableRotate = true;
        }
      }
    });

    canvas.addEventListener('pointerup', (e: PointerEvent) => {
      clearLongPress();
      if (!this.positionLocked) {
        this.controls.enableRotate = true;
      }
      if (this.isTitleShowcase) return;

      const dx = e.clientX - this.pointerDownPos.x;
      const dy = e.clientY - this.pointerDownPos.y;
      const duration = performance.now() - this.pointerDownTime;
      const tapThreshold = this.positionLocked ? 28 : 14;

      if (!this.pointerMoved && Math.hypot(dx, dy) < tapThreshold && duration < 420) {
        const hitId =
          raycastCellAt(e.clientX, e.clientY) ||
          raycastCellAt(this.pointerDownPos.x, this.pointerDownPos.y);
        if (hitId) {
          const now = performance.now();
          const isDoubleTap =
            this.lastTapCellId === hitId && now - this.lastTapTime < 320;
          this.lastTapTime = now;
          this.lastTapCellId = hitId;

          this.callbacks.onSelectCell(hitId);

          if (isDoubleTap) {
            const cell = this.cells.find((c) => c.id === hitId);
            if (cell && !cell.given) {
              const coords = this.getTileScreenCoords(hitId) || {
                x: e.clientX,
                y: e.clientY,
              };
              this.callbacks.onOpenRadialWheel(hitId, coords.x, coords.y);
            }
          }
        }
      }
    });

    canvas.addEventListener('pointercancel', () => {
      clearLongPress();
      if (!this.positionLocked) {
        this.controls.enableRotate = true;
      }
    });
  }

  private handleResize(): void {
    if (this.disposed) return;
    const width = Math.max(1, this.container.clientWidth || window.innerWidth);
    const height = Math.max(
      1,
      this.container.clientHeight || window.innerHeight
    );
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.frameCameraForViewport(true);
  }

  /**
   * Software-WebGL GPU command completion fence (Three.js Skill Section 2.3)
   */
  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private startLoop(): void {
    const tick = () => {
      if (this.disposed) return;
      const rawDt = this.clock.getDelta();
      const dt = Math.min(rawDt, 0.05);

      this.updateSimulation(dt);
      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = window.requestAnimationFrame(tick);
      }
    };

    this.frameId = window.requestAnimationFrame(tick);
  }

  private updateSimulation(dt: number): void {
    // 1. Title screen centerpiece turntable spin
    if (this.isTitleShowcase) {
      this.boardRoot.rotation.y += dt * 0.28;
    } else {
      this.boardRoot.rotation.y = THREE.MathUtils.damp(
        this.boardRoot.rotation.y,
        0,
        8,
        dt
      );
    }

    // 2. Smoothly damp Layer Spread
    const prevSpread = this.currentSpread;
    this.currentSpread = THREE.MathUtils.damp(
      this.currentSpread,
      this.layerSpread,
      10,
      dt
    );
    const spreadChanged = Math.abs(this.currentSpread - prevSpread) > 0.0005;

    // 3. Smoothly damp each tile's vertical Y position, spring pulse scale, isolation opacity, and Same-Digit breathing glow
    this.glowPhase += dt * 4.2;
    const breathWave = 0.5 + 0.5 * Math.sin(this.glowPhase);

    this.tileNodes.forEach((node) => {
      if (spreadChanged) {
        node.targetY = this.computeLayerY(node.layerIndex) + node.yOffset;
      }
      node.currentY = THREE.MathUtils.damp(
        node.currentY,
        node.targetY,
        12,
        dt
      );
      node.group.position.y = node.currentY;

      if (node.isSameDigit) {
        node.bodyMat.emissiveIntensity = 0.32 + breathWave * 0.34;
      }

      if (Math.abs(node.pulseVelocity) > 0.001) {
        node.currentScale += node.pulseVelocity * dt;
        node.pulseVelocity = THREE.MathUtils.damp(
          node.pulseVelocity,
          0,
          14,
          dt
        );
      }
      node.currentScale = THREE.MathUtils.damp(
        node.currentScale,
        node.targetScale,
        12,
        dt
      );
      node.group.scale.setScalar(node.currentScale);

      node.currentOpacity = THREE.MathUtils.damp(
        node.currentOpacity,
        node.targetOpacity,
        10,
        dt
      );
      node.bodyMat.opacity = node.currentOpacity;
      node.frameMat.opacity = node.currentOpacity;
      node.capMat.opacity = node.currentOpacity;
    });

    // Pulse Same-Digit 3D Halo Beacons in unison
    for (let i = 0; i < this.sameDigitHaloMeshes.length; i++) {
      const ring = this.sameDigitHaloMeshes[i];
      const mat = ring.material as THREE.MeshBasicMaterial;
      mat.opacity = 0.62 + breathWave * 0.36;
      const ringScale = 0.96 + breathWave * 0.08;
      ring.scale.set(ringScale, ringScale, 1);
    }

    if (spreadChanged && this.selectedCellId) {
      const sel =
        this.cells.find((c) => c.id === this.selectedCellId) || null;
      this.rebuildConstraintBeams(sel);
    }

    // 4. Update Zero-GC Particle Pool
    let particlesDirty = false;
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      if (this.particleAges[i] < this.particleMaxAges[i]) {
        this.particleAges[i] += dt;
        const i3 = i * 3;
        this.particleVelocities[i3 + 1] -= 6.5 * dt; // Gravity
        this.particlePositions[i3] += this.particleVelocities[i3] * dt;
        this.particlePositions[i3 + 1] +=
          this.particleVelocities[i3 + 1] * dt;
        this.particlePositions[i3 + 2] +=
          this.particleVelocities[i3 + 2] * dt;

        const progress = Math.min(
          1,
          this.particleAges[i] / this.particleMaxAges[i]
        );
        const s = 1 - progress;
        _vec3A.set(
          this.particlePositions[i3],
          this.particlePositions[i3 + 1],
          this.particlePositions[i3 + 2]
        );
        _scaleVec.setScalar(Math.max(0.001, s));
        _quat.identity();
        _mat4.compose(_vec3A, _quat, _scaleVec);
        this.particleMesh.setMatrixAt(i, _mat4);
        particlesDirty = true;
      } else if (this.particleAges[i] < 900) {
        this.particleAges[i] = 999;
        _mat4.makeScale(0, 0, 0);
        this.particleMesh.setMatrixAt(i, _mat4);
        particlesDirty = true;
      }
    }
    if (particlesDirty) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
    }

    // 5. Camera Preset Smooth Interpolation
    if (this.cameraTransitionActive) {
      const factor = 1 - Math.exp(-8 * dt);
      this.camera.position.lerp(this.desiredCamPos, factor);
      this.controls.target.lerp(this.desiredLookTarget, factor);
      if (
        this.camera.position.distanceTo(this.desiredCamPos) < 0.03 &&
        this.controls.target.distanceTo(this.desiredLookTarget) < 0.03
      ) {
        this.camera.position.copy(this.desiredCamPos);
        this.controls.target.copy(this.desiredLookTarget);
        this.cameraTransitionActive = false;
      }
    }

    this.controls.update();
  }

  public dispose(): void {
    this.disposed = true;
    window.cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    this.resizeObserver.disconnect();
    this.controls.dispose();
    this.tileBodyGeo.dispose();
    this.tileFrameGeo.dispose();
    this.tileCapGeo.dispose();
    this.tileFrontCapGeo.dispose();
    this.hitProxyGeo.dispose();
    this.pillarLatheGeo.dispose();
    this.bumpTexture.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode) {
      this.renderer.domElement.parentNode.removeChild(this.renderer.domElement);
    }
  }
}
