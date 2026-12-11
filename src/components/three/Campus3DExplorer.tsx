import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ChevronDown, ChevronUp, Compass, Moon, Sun, ArrowUpRight, RotateCcw } from 'lucide-react';
import type { ModuleId } from '../../types';

export interface CampusZoneInfo {
  id: string;
  name: string;
  subtitle: string;
  description: string;
  targetModule: ModuleId;
  moduleLabel: string;
  cameraPos: [number, number, number];
  lookAt: [number, number, number];
}

export const CAMPUS_ZONES: CampusZoneInfo[] = [
  {
    id: 'overview',
    name: 'SCET Full Campus Aerial',
    subtitle: 'Suryodaya College of Engineering & Technology · Nagpur',
    description: '360° spatial twin of the main SCET academic facade, computing wings, digital library, smart canteen plaza, and transport hub.',
    targetModule: 'map',
    moduleLabel: 'Open 2D Directory Map',
    cameraPos: [0, 22, 36],
    lookAt: [0, 2, -2],
  },
  {
    id: 'main_block',
    name: 'Main SCET Academic Facade',
    subtitle: 'Departments of CSE, AI-DS, ETC, EE & Admin Offices',
    description: 'Iconic terracotta-crimson & sapphire-glass central block housing smart lecture halls, Principal office, and exam control.',
    targetModule: 'notices',
    moduleLabel: 'Open Smart Notice Board',
    cameraPos: [0, 8, 20],
    lookAt: [0, 4.5, -6],
  },
  {
    id: 'ai_labs',
    name: 'AI, Computing & Robotics Wing',
    subtitle: 'Labs C-201, C-104 & VLSI Studio E-205',
    description: 'High-performance computing clusters, robotics workbench, and solar rooftop microgrid.',
    targetModule: 'labs',
    moduleLabel: 'Check Lab Availability',
    cameraPos: [-18, 9, 12],
    lookAt: [-16, 3.5, -4],
  },
  {
    id: 'library',
    name: 'Central Digital Library & Auditorium',
    subtitle: 'Engineering Knowledge Stack & Seminar Hall A-301',
    description: 'Stepped glass reading rotunda with digital book issue terminals and 240-seat smart seminar auditorium.',
    targetModule: 'library',
    moduleLabel: 'Browse Digital Library',
    cameraPos: [18, 9, 12],
    lookAt: [16, 3.5, -4],
  },
  {
    id: 'canteen',
    name: 'Smart Canteen & Hydration Plaza',
    subtitle: 'Digital Pre-Order Pavilion & Verified RO Station',
    description: 'Student dining courtyard with token display, segregated cleanliness stations, and inspected RO drinking water bay.',
    targetModule: 'canteen',
    moduleLabel: 'Open Smart Canteen',
    cameraPos: [-11, 7, 22],
    lookAt: [-12, 2, 10],
  },
  {
    id: 'bus_bay',
    name: 'Smart Bus Terminal',
    subtitle: 'Nagpur City Routes MH-31 Fleet Bay',
    description: 'Dedicated boarding bay for SCET campus shuttle routes connecting Sitabuldi, Sadar, Dharampeth, and Wardhaman Nagar.',
    targetModule: 'bus',
    moduleLabel: 'View Bus Routes & Pass',
    cameraPos: [14, 7, 24],
    lookAt: [13, 1.8, 11],
  },
];

interface Campus3DExplorerProps {
  onNavigate: (mod: ModuleId) => void;
  compactHero?: boolean;
}

const _camTargetPos = new THREE.Vector3();
const _camLookTarget = new THREE.Vector3();
const _rayMouse = new THREE.Vector2();

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createWindowGridTexture(bgHex: string, winHex: string, cols: number, rows: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 256, 256);

  const padX = 16;
  const padY = 18;
  const cellW = (256 - padX * 2) / cols;
  const cellH = (256 - padY * 2) / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = winHex;
      ctx.fillRect(padX + c * cellW + 4, padY + r * cellH + 5, cellW - 8, cellH - 10);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export const Campus3DExplorer: React.FC<Campus3DExplorerProps> = ({ onNavigate, compactHero = false }) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [selectedZoneId, setSelectedZoneId] = useState<string>('overview');
  const [nightMode, setNightMode] = useState<boolean>(true);
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(false);
  const [webglUnavailable, setWebglUnavailable] = useState<boolean>(false);

  const transitionActiveRef = useRef<boolean>(false);
  const desiredCamPosRef = useRef<[number, number, number]>(CAMPUS_ZONES[0].cameraPos);
  const desiredLookAtRef = useRef<[number, number, number]>(CAMPUS_ZONES[0].lookAt);
  const nightModeRef = useRef<boolean>(true);
  const onSelectZoneRef = useRef<(id: string) => void>(() => {});

  onSelectZoneRef.current = (zoneId: string) => {
    const found = CAMPUS_ZONES.find((z) => z.id === zoneId);
    if (found) {
      setSelectedZoneId(found.id);
      desiredCamPosRef.current = found.cameraPos;
      desiredLookAtRef.current = found.lookAt;
      transitionActiveRef.current = true;
    }
  };

  useEffect(() => {
    nightModeRef.current = nightMode;
  }, [nightMode]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    const width = container.clientWidth || 960;
    const height = container.clientHeight || 540;
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const nightBg = new THREE.Color(0x071022);
    const dayBg = new THREE.Color(0xdbeafe);
    scene.background = nightBg.clone();
    scene.fog = new THREE.FogExp2(0x071022, 0.011);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(46, width / height, 0.5, 180);
    camera.position.set(...CAMPUS_ZONES[0].cameraPos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI / 2 - 0.04;
    controls.minDistance = 8;
    controls.maxDistance = 65;
    controls.target.set(...CAMPUS_ZONES[0].lookAt);

    controls.addEventListener('start', () => {
      transitionActiveRef.current = false;
    });

    // 3-Point Balanced Studio + Architectural Lighting
    const hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x1e293b, 0.85);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff3d6, 2.1);
    keyLight.position.set(24, 34, 22);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -35;
    keyLight.shadow.camera.right = 35;
    keyLight.shadow.camera.top = 35;
    keyLight.shadow.camera.bottom = -35;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.9);
    rimLight.position.set(-22, 16, -24);
    scene.add(rimLight);

    // Textures & Materials
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const wingTex = createWindowGridTexture('#b8444e', '#1e293b', 4, 3);
    wingTex.anisotropy = maxAniso;
    const labTex = createWindowGridTexture('#1e293b', '#38bdf8', 5, 3);
    labTex.anisotropy = maxAniso;

    const terracottaMat = new THREE.MeshStandardMaterial({ map: wingTex, roughness: 0.65, metalness: 0.1 });
    const creamStoneMat = new THREE.MeshStandardMaterial({ color: 0xf1efe7, roughness: 0.72, metalness: 0.05 });
    const whitePillarMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35, metalness: 0.15 });
    const sapphireGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0x0c2d57,
      roughness: 0.14,
      metalness: 0.75,
      clearcoat: 1.0,
      emissive: new THREE.Color(0x0284c7),
      emissiveIntensity: 0.25,
    });
    const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.3, metalness: 0.85 });
    const cyanGlowMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: new THREE.Color(0x06b6d4),
      emissiveIntensity: 1.2,
      roughness: 0.2,
    });

    // Ground Terrain & Courtyard Walkways (Natural open perimeter with horizon fog)
    const groundGeo = new THREE.CircleGeometry(95, 48);
    groundGeo.rotateX(-Math.PI / 2);
    const groundMat = new THREE.MeshStandardMaterial({ color: 0x13221c, roughness: 0.92, metalness: 0.02 });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.receiveShadow = true;
    scene.add(ground);

    const lawnGeo = new THREE.PlaneGeometry(46, 28);
    lawnGeo.rotateX(-Math.PI / 2);
    const lawnMat = new THREE.MeshStandardMaterial({ color: 0x1d3f2e, roughness: 0.88 });
    const lawn = new THREE.Mesh(lawnGeo, lawnMat);
    lawn.position.set(0, 0.02, 6);
    lawn.receiveShadow = true;
    scene.add(lawn);

    const roadMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    const mainDrive = new THREE.Mesh(new THREE.BoxGeometry(52, 0.06, 4.2), roadMat);
    mainDrive.position.set(0, 0.03, 18);
    scene.add(mainDrive);

    const centerWalk = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.06, 18), creamStoneMat);
    centerWalk.position.set(0, 0.04, 7);
    scene.add(centerWalk);

    const interactableProxies: THREE.Mesh[] = [];
    const registerZoneProxy = (zoneId: string, pos: [number, number, number], size: [number, number, number]) => {
      const proxy = new THREE.Mesh(
        new THREE.BoxGeometry(...size),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      proxy.position.set(...pos);
      proxy.userData.zoneId = zoneId;
      scene.add(proxy);
      interactableProxies.push(proxy);
    };

    // 1. MAIN SCET ACADEMIC BLOCK (10-part composite THREE.Group inspired by actual Suryodaya building photo)
    const mainBlock = new THREE.Group();
    mainBlock.position.set(0, 0, -6);

    // Central Sapphire Glass Facade & Terracotta Core
    const centralCore = new THREE.Mesh(new THREE.BoxGeometry(11, 9.2, 6.5), sapphireGlassMat);
    centralCore.position.set(0, 4.6, 0);
    centralCore.castShadow = true;
    centralCore.receiveShadow = true;
    mainBlock.add(centralCore);

    // Top Curved/Angled Suryodaya Header Fascia
    const topFascia = new THREE.Mesh(new THREE.BoxGeometry(11.6, 1.0, 7.0), terracottaMat);
    topFascia.position.set(0, 9.5, 0.15);
    mainBlock.add(topFascia);

    // Mid Portico Banner Fascia
    const midFascia = new THREE.Mesh(new THREE.BoxGeometry(11.8, 0.85, 2.6), terracottaMat);
    midFascia.position.set(0, 3.8, 2.7);
    mainBlock.add(midFascia);

    // 4 Signature White Front Columns
    [-4.6, -1.6, 1.6, 4.6].forEach((xPos) => {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 9.2, 16), whitePillarMat);
      col.position.set(xPos, 4.6, 3.4);
      col.castShadow = true;
      mainBlock.add(col);
    });

    // Entrance Steps
    const steps = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.4, 2.4), darkMetalMat);
    steps.position.set(0, 0.2, 4.1);
    mainBlock.add(steps);

    // Left & Right Terracotta-and-Cream Wings
    [-10.2, 10.2].forEach((wingX) => {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(9.4, 7.8, 5.8), terracottaMat);
      wing.position.set(wingX, 3.9, -0.3);
      wing.castShadow = true;
      wing.receiveShadow = true;
      mainBlock.add(wing);

      // White Vertical Architectural Stripes
      [-2.4, 0, 2.4].forEach((stripeOffset) => {
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.95, 7.85, 5.9), creamStoneMat);
        stripe.position.set(wingX + stripeOffset, 3.9, -0.3);
        mainBlock.add(stripe);
      });

      // Signature Rooftop Pergola Frame (matching photo!)
      const pergolaTop = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.3, 1.8), terracottaMat);
      pergolaTop.position.set(wingX, 8.9, -0.3);
      mainBlock.add(pergolaTop);
      [-2.1, 2.1].forEach((pOff) => {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.1, 0.4), terracottaMat);
        post.position.set(wingX + pOff, 8.3, -0.3);
        mainBlock.add(post);
      });
    });

    // Campus Flagpole in front courtyard
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 7.2, 12), whitePillarMat);
    pole.position.set(0, 3.6, 6.2);
    mainBlock.add(pole);
    const poleBase = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.75, 0.35, 16), whitePillarMat);
    poleBase.position.set(0, 0.175, 6.2);
    mainBlock.add(poleBase);

    scene.add(mainBlock);
    registerZoneProxy('main_block', [0, 4.6, -6], [30, 10, 8]);

    // 2. AI, COMPUTING & ROBOTICS LAB WING (Left Flank)
    const aiWing = new THREE.Group();
    aiWing.position.set(-18, 0, 4);
    const labHull = new THREE.Mesh(
      new THREE.BoxGeometry(7.2, 6.2, 10.5),
      new THREE.MeshStandardMaterial({ map: labTex, roughness: 0.35, metalness: 0.55 })
    );
    labHull.position.set(0, 3.1, 0);
    labHull.castShadow = true;
    aiWing.add(labHull);

    const labRoofRim = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.35, 10.9), cyanGlowMat);
    labRoofRim.position.set(0, 6.3, 0);
    aiWing.add(labRoofRim);

    // Solar Panels Array on Lab Roof
    [-2.5, 0, 2.5].forEach((zOff) => {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.12, 1.8), sapphireGlassMat);
      panel.position.set(0, 6.8, zOff);
      panel.rotation.x = 0.25;
      aiWing.add(panel);
    });
    scene.add(aiWing);
    registerZoneProxy('ai_labs', [-18, 3.5, 4], [8, 7, 11]);

    // 3. CENTRAL DIGITAL LIBRARY & AUDITORIUM ROTUNDA (Right Flank)
    const libGroup = new THREE.Group();
    libGroup.position.set(18, 0, 4);
    const libBase = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.6, 4.6, 24), creamStoneMat);
    libBase.position.set(0, 2.3, 0);
    libBase.castShadow = true;
    libGroup.add(libBase);

    const libGlassTier = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.5, 2.2, 24), sapphireGlassMat);
    libGlassTier.position.set(0, 5.5, 0);
    libGroup.add(libGlassTier);

    const libDome = new THREE.Mesh(
      new THREE.SphereGeometry(4.15, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2),
      darkMetalMat
    );
    libDome.position.set(0, 6.6, 0);
    libGroup.add(libDome);

    const libRing = new THREE.Mesh(new THREE.TorusGeometry(4.3, 0.12, 12, 32), cyanGlowMat);
    libRing.rotation.x = Math.PI / 2;
    libRing.position.set(0, 6.6, 0);
    libGroup.add(libRing);

    scene.add(libGroup);
    registerZoneProxy('library', [18, 3.6, 4], [11, 8, 11]);

    // 4. SMART CANTEEN & HYDRATION PLAZA (Front-Left Courtyard)
    const canteenGroup = new THREE.Group();
    canteenGroup.position.set(-12, 0, 12);
    const canteenDeck = new THREE.Mesh(new THREE.BoxGeometry(9, 0.3, 6.4), creamStoneMat);
    canteenDeck.position.set(0, 0.15, 0);
    canteenGroup.add(canteenDeck);

    const canteenCounter = new THREE.Mesh(new THREE.BoxGeometry(6.8, 3.2, 2.6), terracottaMat);
    canteenCounter.position.set(0, 1.75, -1.4);
    canteenCounter.castShadow = true;
    canteenGroup.add(canteenCounter);

    const canopyRoof = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.25, 6.8), whitePillarMat);
    canopyRoof.position.set(0, 3.6, 0);
    canopyRoof.castShadow = true;
    canteenGroup.add(canopyRoof);

    [
      [-4.1, 2.8],
      [4.1, 2.8],
      [-4.1, -2.8],
      [4.1, -2.8],
    ].forEach(([px, pz]) => {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 3.5, 10), darkMetalMat);
      p.position.set(px, 1.8, pz);
      canteenGroup.add(p);
    });
    scene.add(canteenGroup);
    registerZoneProxy('canteen', [-12, 2, 12], [10, 4.5, 7]);

    // 5. SMART BUS TERMINAL & COMPOSITE 3D SHUTTLE BUSES (Front-Right Plaza)
    const busTerminal = new THREE.Group();
    busTerminal.position.set(13, 0, 13);

    const bayPad = new THREE.Mesh(new THREE.BoxGeometry(11, 0.15, 7.5), roadMat);
    bayPad.position.set(0, 0.08, 0);
    busTerminal.add(bayPad);

    const shelterRoof = new THREE.Mesh(new THREE.BoxGeometry(9.5, 0.22, 2.2), darkMetalMat);
    shelterRoof.position.set(0, 3.2, -2.5);
    busTerminal.add(shelterRoof);

    const busYellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35, metalness: 0.2 });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85 });

    [-3.2, 0.2, 3.6].forEach((bx) => {
      const bus = new THREE.Group();
      bus.position.set(bx, 0.15, 1.1);
      const hull = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.65, 4.6), busYellowMat);
      hull.position.set(0, 1.1, 0);
      hull.castShadow = true;
      bus.add(hull);

      const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.28, 4.62), sapphireGlassMat);
      stripe.position.set(0, 1.05, 0);
      bus.add(stripe);

      const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.65, 0.1), sapphireGlassMat);
      windshield.position.set(0, 1.32, 2.31);
      bus.add(windshield);

      [
        [-0.95, 1.4],
        [0.95, 1.4],
        [-0.95, -1.4],
        [0.95, -1.4],
      ].forEach(([wx, wz]) => {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.28, 14), tireMat);
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(wx, 0.36, wz);
        bus.add(wheel);
      });
      busTerminal.add(bus);
    });

    scene.add(busTerminal);
    registerZoneProxy('bus_bay', [13, 2, 13], [11, 4, 8]);

    // 6. INSTANCED CAMPUS TREES (InstancedMesh for high performance + computeBoundingSphere)
    const treeCount = 28;
    const trunkInst = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.18, 0.26, 1.6, 8),
      new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.9 }),
      treeCount
    );
    const canopyInst = new THREE.InstancedMesh(
      new THREE.DodecahedronGeometry(1.35, 1),
      new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.78 }),
      treeCount
    );

    const dummy = new THREE.Object3D();
    const treeCoords: Array<[number, number]> = [];
    for (let i = 0; i < 14; i++) {
      const angle = (i / 14) * Math.PI * 2;
      treeCoords.push([Math.cos(angle) * 29, Math.sin(angle) * 24 + 2]);
    }
    const innerTrees: Array<[number, number]> = [
      [-6, 6], [6, 6], [-8, 15], [5, 15], [-23, -5], [23, -5], [-23, 12],
      [23, 12], [-16, -11], [16, -11], [-6, 21], [6, 21], [-19, 21], [19, 21],
    ];
    const allCoords = [...treeCoords, ...innerTrees];

    allCoords.slice(0, treeCount).forEach(([tx, tz], idx) => {
      const s = 0.85 + (idx % 4) * 0.1;
      dummy.position.set(tx, 0.8 * s, tz);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(tx, 2.2 * s, tz);
      dummy.scale.set(s, s * 1.15, s);
      dummy.updateMatrix();
      canopyInst.setMatrixAt(idx, dummy.matrix);
    });
    trunkInst.computeBoundingSphere();
    canopyInst.computeBoundingSphere();
    scene.add(trunkInst);
    scene.add(canopyInst);

    // Floating Spatial Beacons over Main Zones
    const beaconGeo = new THREE.OctahedronGeometry(0.42, 0);
    const beacons: THREE.Mesh[] = [];
    [
      [0, 11.2, -6],
      [-18, 8.2, 4],
      [18, 8.4, 4],
      [-12, 5.0, 12],
      [13, 4.8, 13],
    ].forEach(([bx, by, bz]) => {
      const b = new THREE.Mesh(beaconGeo, cyanGlowMat);
      b.position.set(bx, by, bz);
      scene.add(b);
      beacons.push(b);
    });

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Raycasting for Click & Hover Selection
    const raycaster = new THREE.Raycaster();
    let pointerDownX = 0;
    let pointerDownY = 0;

    const onPointerDown = (e: PointerEvent) => {
      pointerDownX = e.clientX;
      pointerDownY = e.clientY;
    };

    const onPointerUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY) > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      _rayMouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _rayMouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(_rayMouse, camera);
      const hits = raycaster.intersectObjects(interactableProxies, false);
      if (hits.length > 0 && hits[0].object.userData.zoneId) {
        onSelectZoneRef.current(String(hits[0].object.userData.zoneId));
      }
    };

    let lastHoverCheck = 0;
    const onPointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastHoverCheck < 60) return;
      lastHoverCheck = now;
      const rect = renderer.domElement.getBoundingClientRect();
      _rayMouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _rayMouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(_rayMouse, camera);
      const hits = raycaster.intersectObjects(interactableProxies, false);
      renderer.domElement.style.cursor = hits.length > 0 ? 'pointer' : 'grab';
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointermove', onPointerMove);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 960;
      const h = container.clientHeight || 540;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    // Render Loop with Software WebGL FenceSync Guard
    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      if (gl.flush) gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (sync && state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 6);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 6);
    }

    function tick() {
      if (disposed) return;
      const delta = Math.min(clock.getDelta(), 0.1);
      const elapsed = clock.getElapsedTime();

      // Animate spatial beacons subtly
      beacons.forEach((b, i) => {
        b.rotation.y = elapsed * 1.1 + i;
        b.position.y += Math.sin(elapsed * 2 + i) * 0.004;
      });

      // Theme sync (Night / Day lighting)
      const targetBg = nightModeRef.current ? nightBg : dayBg;
      (scene.background as THREE.Color).lerp(targetBg, 1 - Math.exp(-4 * delta));
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.copy(scene.background as THREE.Color);
      }
      keyLight.intensity = THREE.MathUtils.damp(keyLight.intensity, nightModeRef.current ? 1.55 : 2.5, 4, delta);
      groundMat.color.setHex(nightModeRef.current ? 0x0b1622 : 0x3f624d);

      // Smooth Exponential Camera Damping for Zone Presets
      if (transitionActiveRef.current) {
        _camTargetPos.set(...desiredCamPosRef.current);
        _camLookTarget.set(...desiredLookAtRef.current);

        camera.position.x = THREE.MathUtils.damp(camera.position.x, _camTargetPos.x, 4.5, delta);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _camTargetPos.y, 4.5, delta);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _camTargetPos.z, 4.5, delta);

        controls.target.x = THREE.MathUtils.damp(controls.target.x, _camLookTarget.x, 5.0, delta);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, _camLookTarget.y, 5.0, delta);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, _camLookTarget.z, 5.0, delta);

        if (camera.position.distanceTo(_camTargetPos) < 0.15) {
          transitionActiveRef.current = false;
        }
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      controls.dispose();
      envRT.dispose();
      wingTex.dispose();
      labTex.dispose();
      renderer.dispose();
    };
  }, []);

  const activeZone = CAMPUS_ZONES.find((z) => z.id === selectedZoneId) || CAMPUS_ZONES[0];

  if (webglUnavailable) {
    return (
      <div className="relative w-full h-[520px] rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-900 flex flex-col items-center justify-center p-8 text-center">
        <Compass className="w-10 h-10 text-cyan-400 mb-3" />
        <h3 className="text-lg font-semibold text-white">Interactive Campus Map Directory</h3>
        <p className="text-sm text-slate-300 max-w-md mt-1">
          3D WebGL acceleration is paused on this display. Use the Campus Zone buttons below to jump straight to any SCET facility.
        </p>
        <div className="flex flex-wrap justify-center gap-2 mt-5">
          {CAMPUS_ZONES.map((z) => (
            <button
              key={z.id}
              onClick={() => onNavigate(z.targetModule)}
              className="px-3.5 py-2 text-xs font-medium rounded-lg bg-slate-800 text-slate-100 hover:bg-cyan-600 transition-colors"
            >
              {z.name}
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div
      className={`relative w-full overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-[#071022] ${
        compactHero ? 'h-[470px] lg:h-[540px]' : 'h-[600px] lg:h-[660px]'
      }`}
    >
      {/* Isolated WebGL Canvas Mount Container */}
      <div ref={mountRef} className="w-full h-full" />

      {/* Minimal Top-Left Spec Title Overlay (No backdrop-filter over WebGL canvas) */}
      <div className="absolute top-4 left-4 z-10 pointer-events-auto max-w-sm rounded-xl bg-[#091326]/92 border border-slate-700/80 px-4 py-3 text-slate-100 shadow-lg">
        <div className="text-xs text-cyan-400 font-medium">
          Interactive 3D Campus Twin · Drag to Orbit · Click Buildings
        </div>
        <h3 className="text-base font-semibold text-white mt-0.5">{activeZone.name}</h3>
        <p className="text-xs text-slate-300 mt-0.5 line-clamp-2">{activeZone.description}</p>
        <button
          onClick={() => onNavigate(activeZone.targetModule)}
          className="mt-2.5 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-semibold transition-colors whitespace-nowrap"
        >
          <span>{activeZone.moduleLabel}</span>
          <ArrowUpRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Unified Collapsible Bottom Control Dock (Zero Left/Right Viewport Occlusion, No backdrop-filter) */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-10 w-[94%] max-w-[900px] pointer-events-auto flex flex-col items-center">
        <button
          onClick={() => setDockCollapsed((c) => !c)}
          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-t-lg bg-[#091326]/95 border border-b-0 border-slate-700/80 text-xs font-medium text-slate-200 hover:text-white transition-colors"
        >
          {dockCollapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          <span>{dockCollapsed ? 'Show 3D Controls' : 'Hide Controls'}</span>
        </button>

        {!dockCollapsed && (
          <div className="w-full rounded-xl bg-[#091326]/95 border border-slate-700/80 px-3 py-2.5 shadow-xl flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
              {CAMPUS_ZONES.map((zone) => {
                const active = zone.id === selectedZoneId;
                return (
                  <button
                    key={zone.id}
                    onClick={() => onSelectZoneRef.current(zone.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-cyan-500 text-slate-950 font-semibold'
                        : 'bg-slate-800/90 text-slate-200 hover:bg-slate-700'
                    }`}
                  >
                    {zone.name.replace('SCET ', '').replace('Central ', '')}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                onClick={() => setNightMode((n) => !n)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 text-slate-200 hover:bg-slate-700 text-xs font-medium whitespace-nowrap"
                title="Switch 3D Campus Sky Lighting"
              >
                {nightMode ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5 text-cyan-400" />}
                <span>{nightMode ? 'Day Sky' : 'Evening Sky'}</span>
              </button>
              <button
                onClick={() => onSelectZoneRef.current('overview')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 text-slate-200 hover:bg-slate-700 text-xs font-medium whitespace-nowrap"
                title="Reset Aerial Camera"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
