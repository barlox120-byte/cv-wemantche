import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CVDocument, CVTemplate } from '../../types/wemantche';
import { CVRenderer } from '../renderers/CVRenderer';
import { A4_CANONICAL_H, A4_CANONICAL_W } from '../renderers/cvShared';
import { rasterizeDomElementToCanvas } from '../../utils/domToCanvas';
import {
  createCVPaperController,
  DampedSpring,
  type PaperSimPose,
} from '../../utils/cvPaperPhysics';

interface ChemiseDossier3DProps {
  doc: CVDocument;
  template: CVTemplate;
  accentColor: string;
  insertionProgress: number; // 0 = open folder + hovering CV, 1 = seated inside + closed with elastics
  cvPresent?: boolean;
  className?: string;
}

let cachedSoftwareGl: boolean | null = null;

function detectSoftwareGl(): boolean {
  if (cachedSoftwareGl !== null) return cachedSoftwareGl;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) {
      cachedSoftwareGl = true;
      return true;
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    cachedSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    cachedSoftwareGl = true;
  }
  return cachedSoftwareGl;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

// Create a cardstock rectangular shape with rounded outer corners and sharp spine corners on left
function createFolderBoardShape(w: number, h: number, r: number, roundLeft = false): THREE.Shape {
  const shape = new THREE.Shape();
  const rl = roundLeft ? r : 0.025;
  const hh = h / 2;
  shape.moveTo(rl, -hh);
  shape.lineTo(w - r, -hh);
  shape.quadraticCurveTo(w, -hh, w, -hh + r);
  shape.lineTo(w, hh - r);
  shape.quadraticCurveTo(w, hh, w - r, hh);
  shape.lineTo(rl, hh);
  shape.quadraticCurveTo(0, hh, 0, hh - rl);
  shape.lineTo(0, -hh + rl);
  shape.quadraticCurveTo(0, -hh, rl, -hh);
  return shape;
}

// Die-cut interior bottom pocket with classic semicircular thumb-notch
function createDieCutPocketShape(w: number, h: number, r: number): THREE.Shape {
  const shape = new THREE.Shape();
  const notchCenterX = w * 0.52;
  const notchRadius = 0.24;

  shape.moveTo(0.02, 0);
  shape.lineTo(w - r, 0);
  shape.quadraticCurveTo(w, 0, w, r);
  shape.lineTo(w, h - r * 1.4);
  shape.quadraticCurveTo(w, h, w - r * 1.4, h);

  // Top edge moving left toward thumb-notch
  shape.lineTo(notchCenterX + notchRadius, h);
  shape.absarc(notchCenterX, h, notchRadius, 0, Math.PI, true);
  shape.lineTo(0.06, h);

  shape.quadraticCurveTo(0, h, 0, h - 0.06);
  shape.lineTo(0.02, 0);
  return shape;
}

// Angled right fold-in dust flap (rabat latéral)
function createSideFlapShape(w: number, h: number): THREE.Shape {
  const shape = new THREE.Shape();
  const hh = h / 2;
  const taper = 0.34;
  shape.moveTo(0, -hh + 0.04);
  shape.lineTo(-w + 0.08, -hh + taper);
  shape.quadraticCurveTo(-w, -hh + taper + 0.04, -w, -hh + taper + 0.14);
  shape.lineTo(-w, hh - taper - 0.14);
  shape.quadraticCurveTo(-w, hh - taper - 0.04, -w + 0.08, hh - taper);
  shape.lineTo(0, hh - 0.04);
  shape.closePath();
  return shape;
}

// Classic triangular corner retainer flap inside the front cover
function createCornerRetainerShape(size: number): THREE.Shape {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(size, 0);
  shape.lineTo(0, size * 1.15);
  shape.closePath();
  return shape;
}

// Top die-cut index tab (onglet de classement)
function createIndexTabShape(): THREE.Shape {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(0.96, 0);
  shape.quadraticCurveTo(1.04, 0, 1.02, 0.09);
  shape.lineTo(0.96, 0.25);
  shape.quadraticCurveTo(0.94, 0.31, 0.85, 0.31);
  shape.lineTo(0.14, 0.31);
  shape.quadraticCurveTo(0.05, 0.31, 0.03, 0.21);
  shape.lineTo(0, 0);
  return shape;
}

// Procedural fine-grain 350gsm presentation cardstock bump texture
function createCardstockBumpTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 256, 256);
    const img = ctx.getImageData(0, 0, 256, 256);
    const data = img.data;
    for (let i = 0; i < data.length; i += 4) {
      const grain = 122 + Math.floor(Math.random() * 14);
      data[i] = grain;
      data[i + 1] = grain;
      data[i + 2] = grain;
      data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);

    // Subtle vertical linen weave lines
    ctx.strokeStyle = 'rgba(255,255,255,0.035)';
    ctx.lineWidth = 1;
    for (let x = 0; x < 256; x += 4) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 256);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 4);
  return tex;
}

// Realistic printed outer front cover artwork (Wemantche corporate presentation folder)
function createFrontCoverTexture(accent: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 700;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Rich deep executive navy/cobalt gradient
    const bg = ctx.createLinearGradient(0, 0, 512, 700);
    bg.addColorStop(0, '#074280');
    bg.addColorStop(0.55, '#063B73');
    bg.addColorStop(1, '#042952');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 700);

    // Subtle cardstock paper grain overlay
    ctx.fillStyle = 'rgba(255,255,255,0.018)';
    for (let i = 0; i < 1600; i++) {
      ctx.fillRect(Math.random() * 512, Math.random() * 700, 1.5, 1.5);
    }

    // Scored twin hinge crease lines near left spine
    ctx.strokeStyle = 'rgba(2, 16, 36, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(22, 0);
    ctx.lineTo(22, 700);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(24, 0);
    ctx.lineTo(24, 700);
    ctx.stroke();

    // Subtle architectural geometric linework
    ctx.strokeStyle = 'rgba(0, 184, 217, 0.24)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(64, 118);
    ctx.lineTo(448, 118);
    ctx.stroke();

    // Hot-foil accent stripe
    ctx.fillStyle = accent || '#00B8D9';
    ctx.fillRect(64, 152, 54, 5);

    // Printed Corporate Heading
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 34px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('WEMANTCHE', 64, 206);

    ctx.fillStyle = '#BAE6FD';
    ctx.font = '600 15px "DM Sans", sans-serif';
    ctx.fillText('DOSSIER DE CANDIDATURE', 64, 238);

    // Crisp minimalist paper label slot in center-lower section
    ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
    ctx.beginPath();
    ctx.roundRect(64, 342, 340, 112, 8);
    ctx.fill();

    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(72, 350, 324, 96, 5);
    ctx.stroke();

    ctx.fillStyle = '#0057B8';
    ctx.font = 'bold 11px "JetBrains Mono", monospace';
    ctx.fillText('RÉF. ADMISSION · A4 CERTIFIÉ', 88, 378);

    ctx.fillStyle = '#0B1F33';
    ctx.font = 'bold 20px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Curriculum Vitae & Pièces', 88, 408);

    ctx.fillStyle = '#5B7083';
    ctx.font = '500 12px "DM Sans", sans-serif';
    ctx.fillText('Format structuré compatible ATS', 88, 430);

    // Subtle footer emboss
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.font = '600 11px "JetBrains Mono", monospace';
    ctx.fillText('STUDIO PRO 2027 · A4', 64, 642);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// White adhesive label texture for the top index tab
function createIndexLabelTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, 256, 64);
    ctx.strokeStyle = '#DCE7F0';
    ctx.lineWidth = 3;
    ctx.strokeRect(2, 2, 252, 60);
    ctx.fillStyle = '#0057B8';
    ctx.fillRect(10, 10, 8, 44);
    ctx.fillStyle = '#0B1F33';
    ctx.font = 'bold 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('DOSSIER CV', 30, 40);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

async function rasterizeRealCVSheet(
  sheetEl: HTMLElement,
  pageBg: string
): Promise<HTMLCanvasElement | null> {
  try {
    return await rasterizeDomElementToCanvas(sheetEl, 990, 1400, pageBg || '#FFFFFF');
  } catch {
    return null;
  }
}

function drawCVTextureCanvas(
  doc: CVDocument,
  template: CVTemplate,
  accent: string,
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 724;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const pageBg = template.vars.page || '#FFFFFF';
  ctx.fillStyle = pageBg;
  ctx.fillRect(0, 0, 512, 724);
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, 512, 8);
  ctx.fillStyle = '#0B1F33';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText(doc.personal.fullName || 'Koffi Mensah', 28, 52);
  ctx.fillStyle = '#5B7083';
  ctx.font = '500 13px system-ui, sans-serif';
  ctx.fillText(doc.personal.title || '', 28, 76);
  return canvas;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 16, 128, 128, 122);
    grad.addColorStop(0, 'rgba(6, 59, 115, 0.30)');
    grad.addColorStop(0.55, 'rgba(11, 31, 51, 0.12)');
    grad.addColorStop(1, 'rgba(11, 31, 51, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function ChemiseDossier3D({
  doc,
  template,
  accentColor,
  insertionProgress,
  cvPresent = true,
  className = '',
}: ChemiseDossier3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const cvSourceRef = useRef<HTMLDivElement | null>(null);
  const [totalPages, setTotalPages] = useState(1);
  const totalPagesRef = useRef(1);
  totalPagesRef.current = totalPages;

  const progressRef = useRef(insertionProgress);
  const cvPresentRef = useRef(cvPresent);
  const pointerTargetRef = useRef({ x: 0, y: 0 });
  const cvFaceMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const cvTextureRef = useRef<THREE.CanvasTexture | null>(null);
  const coverArtworkMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const coverArtworkTexRef = useRef<THREE.CanvasTexture | null>(null);
  const maxAnisoRef = useRef(1);

  useEffect(() => {
    progressRef.current = insertionProgress;
  }, [insertionProgress]);

  useEffect(() => {
    cvPresentRef.current = cvPresent;
  }, [cvPresent]);

  const syncRealCvTexture = useCallback(async () => {
    const mat = cvFaceMatRef.current;
    const host = cvSourceRef.current;
    if (!mat || !host) return;
    const sheetEl = host.querySelector<HTMLElement>('[data-cv-sheet="true"]');
    if (!sheetEl) return;

    const pageBg = template.vars.page || '#FFFFFF';
    const captured = await rasterizeRealCVSheet(sheetEl, pageBg);
    if (!captured || !cvFaceMatRef.current) return;

    const nextTex = new THREE.CanvasTexture(captured);
    nextTex.colorSpace = THREE.SRGBColorSpace;
    nextTex.anisotropy = maxAnisoRef.current;
    nextTex.minFilter = THREE.LinearMipmapLinearFilter;
    nextTex.magFilter = THREE.LinearFilter;
    nextTex.needsUpdate = true;

    const prevTex = cvTextureRef.current;
    cvTextureRef.current = nextTex;
    cvFaceMatRef.current.map = nextTex;
    cvFaceMatRef.current.needsUpdate = true;
    if (prevTex) prevTex.dispose();
  }, [template.vars.page]);

  // Capture real rendered CV DOM whenever document, template, or accent changes
  useEffect(() => {
    let cancelled = false;
    let timerId = 0;

    const runCapture = () => {
      if (cancelled) return;
      void syncRealCvTexture();
    };

    // Allow CVRenderer measurement pass + paint to finish cleanly before rasterizing
    timerId = window.setTimeout(runCapture, 80);

    const host = cvSourceRef.current;
    const observer =
      host && typeof MutationObserver !== 'undefined'
        ? new MutationObserver(() => {
            window.clearTimeout(timerId);
            timerId = window.setTimeout(runCapture, 60);
          })
        : null;
    if (host && observer) {
      observer.observe(host, { childList: true, subtree: true, attributes: true });
    }

    const coverMat = coverArtworkMatRef.current;
    if (coverMat) {
      const nextCoverTex = createFrontCoverTexture(accentColor);
      nextCoverTex.anisotropy = maxAnisoRef.current;
      nextCoverTex.needsUpdate = true;
      const prevCover = coverArtworkTexRef.current;
      coverArtworkTexRef.current = nextCoverTex;
      coverMat.map = nextCoverTex;
      coverMat.needsUpdate = true;
      if (prevCover) prevCover.dispose();
    }

    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
      observer?.disconnect();
    };
  }, [doc, template, accentColor, syncRealCvTexture]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.84;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.setClearColor(0x000000, 0);

    maxAnisoRef.current = renderer.capabilities.getMaxAnisotropy();

    const width = Math.max(container.clientWidth, 260);
    const height = Math.max(container.clientHeight, 300);
    renderer.setSize(width, height, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.32;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 45);
    camera.position.set(0.05, 0.22, 9.2);
    camera.lookAt(0, 0.12, 0);

    // Soft Balanced Studio Lighting Rig
    const hemi = new THREE.HemisphereLight(0xf8fafc, 0x063b73, 0.56);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfffaf2, 1.12);
    keyLight.position.set(4.5, 6.2, 5.8);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 22;
    keyLight.shadow.camera.left = -4.5;
    keyLight.shadow.camera.right = 4.5;
    keyLight.shadow.camera.top = 4.5;
    keyLight.shadow.camera.bottom = -4.5;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x00b8d9, 0.48);
    rimLight.position.set(-5.0, 2.5, -2.5);
    scene.add(rimLight);

    // Root Pivot Group for Pointer Parallax
    const rootGroup = new THREE.Group();
    rootGroup.position.set(0, -0.06, 0);
    scene.add(rootGroup);

    // Folder Assembly Group (shifts X so open book-like silhouette stays centered)
    const folderGroup = new THREE.Group();
    rootGroup.add(folderGroup);

    // Realistic 350gsm Matte Cardstock & Hardware Materials
    const cardstockBump = createCardstockBumpTexture();

    const outerCardstockMat = new THREE.MeshPhysicalMaterial({
      color: 0x063b73,
      roughness: 0.84,
      metalness: 0.01,
      bumpMap: cardstockBump,
      bumpScale: 0.004,
      clearcoat: 0.02,
      clearcoatRoughness: 0.88,
    });

    const innerCardstockMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.94,
      metalness: 0.0,
      bumpMap: cardstockBump,
      bumpScale: 0.003,
    });

    const pocketCardstockMat = new THREE.MeshStandardMaterial({
      color: 0xeaf2f8,
      roughness: 0.90,
      metalness: 0.0,
      bumpMap: cardstockBump,
      bumpScale: 0.003,
    });

    const spineCreaseMat = new THREE.MeshStandardMaterial({
      color: 0x042952,
      roughness: 0.68,
      metalness: 0.04,
      bumpMap: cardstockBump,
      bumpScale: 0.004,
    });

    const elasticMat = new THREE.MeshStandardMaterial({
      color: 0x0b1f33,
      roughness: 0.78,
      metalness: 0.04,
    });

    const nickelEyeletMat = new THREE.MeshPhysicalMaterial({
      color: 0xdce7f0,
      roughness: 0.22,
      metalness: 0.90,
      clearcoat: 0.4,
    });

    const paperEdgeMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.88,
      metalness: 0.0,
    });

    const BOARD_W = 2.38;
    const BOARD_H = 3.22;
    const HALF_W = BOARD_W / 2;

    // 1. Back Rigid Cardstock Board (outer dark blue + crisp ivory interior)
    const backOuterGeo = new THREE.ExtrudeGeometry(
      createFolderBoardShape(BOARD_W, BOARD_H, 0.09, false),
      {
        depth: 0.022,
        bevelEnabled: true,
        bevelThickness: 0.006,
        bevelSize: 0.006,
        bevelSegments: 2,
      },
    );
    const backOuter = new THREE.Mesh(backOuterGeo, outerCardstockMat);
    backOuter.position.set(-HALF_W, 0, -0.058);
    backOuter.castShadow = true;
    backOuter.receiveShadow = true;
    folderGroup.add(backOuter);

    const backInnerGeo = new THREE.ExtrudeGeometry(
      createFolderBoardShape(BOARD_W - 0.04, BOARD_H - 0.04, 0.08, false),
      {
        depth: 0.012,
        bevelEnabled: false,
      },
    );
    const backInner = new THREE.Mesh(backInnerGeo, innerCardstockMat);
    backInner.position.set(-HALF_W + 0.015, 0, -0.032);
    backInner.receiveShadow = true;
    folderGroup.add(backInner);

    // 2. Top Die-Cut Index Tab + Adhesive White Label
    const tabGeo = new THREE.ExtrudeGeometry(createIndexTabShape(), {
      depth: 0.018,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.004,
      bevelSegments: 2,
    });
    const indexTab = new THREE.Mesh(tabGeo, outerCardstockMat);
    indexTab.position.set(0.06, BOARD_H / 2 - 0.01, -0.052);
    indexTab.castShadow = true;
    folderGroup.add(indexTab);

    const tabLabelTex = createIndexLabelTexture();
    tabLabelTex.anisotropy = maxAnisoRef.current;
    const tabLabelMat = new THREE.MeshStandardMaterial({
      map: tabLabelTex,
      roughness: 0.78,
      metalness: 0.0,
    });
    const tabLabel = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.19), tabLabelMat);
    tabLabel.position.set(0.56, BOARD_H / 2 + 0.145, -0.028);
    folderGroup.add(tabLabel);

    // 3. Creased Left Spine Gusset (bridges back board to front cover cleanly)
    const spineGeo = new THREE.BoxGeometry(0.075, BOARD_H + 0.01, 0.155);
    const spine = new THREE.Mesh(spineGeo, spineCreaseMat);
    spine.position.set(-HALF_W - 0.018, 0, 0.018);
    spine.castShadow = true;
    folderGroup.add(spine);

    // 4. Die-Cut Interior Bottom Pocket (with semicircular thumb-notch & subtle business-card slits)
    const pocketShape = createDieCutPocketShape(BOARD_W - 0.08, 1.18, 0.08);
    const pocketGeo = new THREE.ExtrudeGeometry(pocketShape, {
      depth: 0.014,
      bevelEnabled: true,
      bevelThickness: 0.003,
      bevelSize: 0.003,
      bevelSegments: 2,
    });
    const bottomPocket = new THREE.Mesh(pocketGeo, pocketCardstockMat);
    bottomPocket.position.set(-HALF_W + 0.03, -BOARD_H / 2 + 0.025, 0.026);
    bottomPocket.castShadow = true;
    bottomPocket.receiveShadow = true;
    folderGroup.add(bottomPocket);

    // Subtle business-card corner slits printed/creased onto the bottom pocket
    const slitMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.9 });
    const slitA = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.012, 0.004), slitMat);
    slitA.position.set(-0.62, -0.78, 0.044);
    slitA.rotation.z = 0.78;
    folderGroup.add(slitA);

    const slitB = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.012, 0.004), slitMat);
    slitB.position.set(0.14, -1.24, 0.044);
    slitB.rotation.z = 0.78;
    folderGroup.add(slitB);

    // 5. Fold-in Right Side Dust Flap (Rabat latéral droit)
    const rightFlapPivot = new THREE.Group();
    rightFlapPivot.position.set(HALF_W - 0.02, 0, 0.050);
    folderGroup.add(rightFlapPivot);

    const sideFlapGeo = new THREE.ExtrudeGeometry(createSideFlapShape(0.62, BOARD_H - 0.14), {
      depth: 0.010,
      bevelEnabled: true,
      bevelThickness: 0.002,
      bevelSize: 0.002,
      bevelSegments: 2,
    });
    const sideFlap = new THREE.Mesh(sideFlapGeo, pocketCardstockMat);
    sideFlap.castShadow = true;
    sideFlap.receiveShadow = true;
    rightFlapPivot.add(sideFlap);

    // 6. Hero Animated Full-Scale Real A4 CV Sheet (NeDO WebGPU deformable paper / spring-flex fallback)
    const cvCanvas = drawCVTextureCanvas(doc, template, accentColor);
    const cvTex = new THREE.CanvasTexture(cvCanvas);
    cvTex.colorSpace = THREE.SRGBColorSpace;
    cvTex.anisotropy = maxAnisoRef.current;
    cvTextureRef.current = cvTex;

    const cvFaceMat = new THREE.MeshStandardMaterial({
      map: cvTex,
      roughness: 0.86,
      metalness: 0.0,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    cvFaceMatRef.current = cvFaceMat;

    const initialPose: PaperSimPose = {
      worldX: 0.14,
      worldY: 1.06,
      worldZ: 0.16,
      rotX: 0.04,
      rotY: -0.07,
      rotZ: -0.025,
      scale: 1.0,
      velY: 0,
      velX: 0,
      approach: 0,
      drop: 0,
      close: 0,
      folderOffsetX: 0.68,
      pointerX: 0,
      pointerY: 0,
      elapsed: 0,
    };

    const paperController = createCVPaperController(renderer, cvFaceMat, initialPose);
    folderGroup.add(paperController.mesh);

    const cvBackPage = new THREE.Mesh(
      new THREE.BoxGeometry(2.10, 2.97, 0.008),
      paperEdgeMat,
    );
    cvBackPage.position.set(0.17, 0.716, 0.264);
    cvBackPage.rotation.set(0.04, -0.08, -0.039);
    cvBackPage.castShadow = true;
    cvBackPage.visible = totalPagesRef.current > 1;
    folderGroup.add(cvBackPage);

    // Capture real CVRenderer DOM as soon as canvas material is ready
    window.setTimeout(() => {
      void syncRealCvTexture();
    }, 60);

    // 8. Hinged Left-Spine Front Cover (Outer Corporate Print + Crisp White Inside + Corner Flap)
    const frontCoverPivot = new THREE.Group();
    frontCoverPivot.position.set(-HALF_W - 0.02, 0, 0.088);
    folderGroup.add(frontCoverPivot);

    const frontOuterGeo = new THREE.ExtrudeGeometry(
      createFolderBoardShape(BOARD_W, BOARD_H, 0.09, false),
      {
        depth: 0.020,
        bevelEnabled: true,
        bevelThickness: 0.006,
        bevelSize: 0.006,
        bevelSegments: 2,
      },
    );
    const frontOuter = new THREE.Mesh(frontOuterGeo, outerCardstockMat);
    frontOuter.castShadow = true;
    frontOuter.receiveShadow = true;
    frontCoverPivot.add(frontOuter);

    // Printed front-cover graphic plane
    const coverArtworkTex = createFrontCoverTexture(accentColor);
    coverArtworkTex.anisotropy = maxAnisoRef.current;
    coverArtworkTexRef.current = coverArtworkTex;
    const coverArtworkMat = new THREE.MeshStandardMaterial({
      map: coverArtworkTex,
      roughness: 0.84,
      metalness: 0.01,
      bumpMap: cardstockBump,
      bumpScale: 0.003,
    });
    coverArtworkMatRef.current = coverArtworkMat;

    const frontGraphicPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(BOARD_W - 0.06, BOARD_H - 0.06),
      coverArtworkMat,
    );
    frontGraphicPlane.position.set(HALF_W, 0, 0.027);
    frontCoverPivot.add(frontGraphicPlane);

    // Crisp ivory-white interior lining of the front cover (visible when folder opens)
    const frontInner = new THREE.Mesh(
      new THREE.PlaneGeometry(BOARD_W - 0.06, BOARD_H - 0.06),
      innerCardstockMat,
    );
    frontInner.position.set(HALF_W, 0, -0.007);
    frontInner.rotation.y = Math.PI;
    frontCoverPivot.add(frontInner);

    // Inside triangular corner pocket on front cover interior
    const cornerPocketGeo = new THREE.ExtrudeGeometry(createCornerRetainerShape(1.12), {
      depth: 0.008,
      bevelEnabled: false,
    });
    const cornerPocket = new THREE.Mesh(cornerPocketGeo, pocketCardstockMat);
    cornerPocket.position.set(BOARD_W - 0.04, -BOARD_H / 2 + 0.04, -0.015);
    cornerPocket.rotation.y = Math.PI;
    frontCoverPivot.add(cornerPocket);

    // 9. Metallic Corner Eyelets & Flat Woven Corner Elastic Straps (real chemise à élastiques)
    const eyeletGeo = new THREE.TorusGeometry(0.032, 0.011, 10, 20);
    const topEyelet = new THREE.Mesh(eyeletGeo, nickelEyeletMat);
    topEyelet.position.set(HALF_W - 0.16, BOARD_H / 2 - 0.16, -0.060);
    folderGroup.add(topEyelet);

    const bottomEyelet = new THREE.Mesh(eyeletGeo, nickelEyeletMat);
    bottomEyelet.position.set(HALF_W - 0.16, -BOARD_H / 2 + 0.16, -0.060);
    folderGroup.add(bottomEyelet);

    const topElasticGroup = new THREE.Group();
    topElasticGroup.position.set(HALF_W - 0.02, BOARD_H / 2 - 0.02, 0.022);
    folderGroup.add(topElasticGroup);

    const elasticBarGeo = new THREE.BoxGeometry(0.68, 0.036, 0.014);
    const topElastic = new THREE.Mesh(elasticBarGeo, elasticMat);
    topElastic.position.set(-0.24, -0.24, 0.102);
    topElastic.rotation.z = 0.78;
    topElasticGroup.add(topElastic);

    const bottomElasticGroup = new THREE.Group();
    bottomElasticGroup.position.set(HALF_W - 0.02, -BOARD_H / 2 + 0.02, 0.022);
    folderGroup.add(bottomElasticGroup);

    const bottomElastic = new THREE.Mesh(elasticBarGeo, elasticMat);
    bottomElastic.position.set(-0.24, 0.24, 0.102);
    bottomElastic.rotation.z = -0.78;
    bottomElasticGroup.add(bottomElastic);

    // 10. Grounded Soft Contact Shadow
    const shadowTex = createContactShadowTexture();
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(5.4, 1.45),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
      }),
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.set(0, -1.78, 0.1);
    rootGroup.add(shadowPlane);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(entry.contentRect.width, 1);
      const h = Math.max(entry.contentRect.height, 1);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      if (prefersReducedMotion) renderer.render(scene, camera);
    });
    resizeObserver.observe(container);

    let disposed = false;
    let frameId = 0;
    const timer = new THREE.Timer();
    timer.connect(document);

    // Second-order damped springs for weighted, physical presentation folder & sheet motion
    const initialP = prefersReducedMotion ? 1 : progressRef.current;
    const progressSpring = new DampedSpring(initialP, 135, 22.5);
    const flapSpring = new DampedSpring(2.35, 140, 20.5);
    const coverSpring = new DampedSpring(-2.52, 112, 20.5);
    const elasticSpring = new DampedSpring(0, 180, 22);

    let prevCvX = 0.14;
    let prevCvY = 1.06;

    function afterDraw(cb: () => void) {
      if (disposed) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (gl && typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 80);
      }
    }

    const poseScratch: PaperSimPose = { ...initialPose };

    const applyAnimationPose = (
      p: number,
      elapsed: number,
      dt: number,
      snapSprings = false,
    ) => {
      const clamped = THREE.MathUtils.clamp(p, 0, 1);

      // Continuous full-scale entry from LiveA4PreviewSection into open folder pocket:
      // 0.00..0.34 -> Arrives full-scale poised cleanly above the pocket lip (aligns Z behind pocket)
      // 0.30..0.68 -> Slides vertically into the die-cut bottom pocket behind bottomPocket
      // 0.64..0.84 -> Right dust flap folds smoothly inward over the sheet
      // 0.76..0.96 -> Front cover swings shut on scored spine crease
      // 0.90..1.00 -> Corner elastics snap into place
      const sApproach = smoothstep(0.0, 0.34, clamped);
      const sDrop = smoothstep(0.30, 0.68, clamped);
      const sFlapClose = smoothstep(0.64, 0.84, clamped);
      const sClose = smoothstep(0.76, 0.98, clamped);

      const cvX = 0.14 * (1 - sApproach);
      const cvY =
        1.06 -
        0.16 * sApproach -
        0.88 * sDrop +
        Math.sin(elapsed * 1.4) * 0.01 * (1 - sDrop);
      // Reach pocket slot plane (z = 0.004) cleanly before vertical descent passes the pocket mouth
      const cvZ = 0.16 * (1 - sApproach) + 0.004;

      const safeDt = Math.max(dt, 0.004);
      const velX = (cvX - prevCvX) / safeDt;
      const velY = (cvY - prevCvY) / safeDt;
      prevCvX = cvX;
      prevCvY = cvY;

      const bankCurve = Math.sin(sApproach * Math.PI);
      const cvRotZ = 0.032 * bankCurve - 0.025 * (1 - sApproach);
      const cvRotY = 0.06 * bankCurve - 0.07 * (1 - sApproach);
      const cvRotX = 0.04 * (1 - sApproach) + 0.012 * (1 - sDrop);
      const cvScale = THREE.MathUtils.lerp(1.0, 0.985, sDrop);

      // Independent spring targets: open wide (+2.35 rad) -> fold flat (0.02 rad) over sheet
      const targetFlapAngle = THREE.MathUtils.lerp(2.35, 0.02, sFlapClose);
      const targetCoverAngle = THREE.MathUtils.lerp(-2.52, 0.0, sClose);
      const targetElasticLock = smoothstep(0.91, 1.0, clamped);

      if (snapSprings) {
        flapSpring.snap(targetFlapAngle);
        coverSpring.snap(targetCoverAngle);
        elasticSpring.snap(targetElasticLock);
      } else {
        flapSpring.target = targetFlapAngle;
        coverSpring.target = targetCoverAngle;
        elasticSpring.target = targetElasticLock;
        const substeps = Math.min(4, Math.max(1, Math.ceil(dt / 0.022)));
        const subDt = dt / substeps;
        for (let s = 0; s < substeps; s++) {
          flapSpring.update(subDt);
          coverSpring.update(subDt);
          elasticSpring.update(subDt);
        }
      }

      const folderOffsetX = THREE.MathUtils.lerp(0.68, 0.0, sClose);

      paperController.mesh.visible = cvPresentRef.current;
      poseScratch.worldX = cvX;
      poseScratch.worldY = cvY;
      poseScratch.worldZ = cvZ;
      poseScratch.rotX = cvRotX;
      poseScratch.rotY = cvRotY;
      poseScratch.rotZ = cvRotZ;
      poseScratch.scale = cvScale;
      poseScratch.velX = velX;
      poseScratch.velY = velY;
      poseScratch.approach = sApproach;
      poseScratch.drop = sDrop;
      poseScratch.close = sClose;
      poseScratch.folderOffsetX = folderOffsetX;
      poseScratch.pointerX = pointerTargetRef.current.x;
      poseScratch.pointerY = pointerTargetRef.current.y;
      poseScratch.elapsed = elapsed;
      paperController.step(dt, poseScratch);

      cvBackPage.visible = cvPresentRef.current && totalPagesRef.current > 1;
      cvBackPage.position.set(cvX + 0.028, cvY - 0.022, cvZ - 0.018);
      cvBackPage.rotation.set(cvRotX, cvRotY, cvRotZ - 0.012);
      cvBackPage.scale.setScalar(cvScale);

      rightFlapPivot.rotation.y = flapSpring.value;
      frontCoverPivot.rotation.y = THREE.MathUtils.clamp(coverSpring.value, -2.65, 0.02);
      folderGroup.position.x = folderOffsetX;

      const elasticLock = THREE.MathUtils.clamp(elasticSpring.value, 0, 1.04);
      topElasticGroup.visible = elasticLock > 0.04;
      bottomElasticGroup.visible = elasticLock > 0.04;
      topElasticGroup.scale.setScalar(THREE.MathUtils.lerp(1.16, 1.0, elasticLock));
      bottomElasticGroup.scale.setScalar(THREE.MathUtils.lerp(1.16, 1.0, elasticLock));

      // Ground contact shadow widens when open and tightens when closed
      shadowPlane.scale.x = THREE.MathUtils.lerp(1.15, 0.72, sClose);
      shadowPlane.position.x = THREE.MathUtils.lerp(-0.15, 0.0, sClose);

      // Subtle breathing & pointer parallax
      const targetYaw =
        -0.10 + pointerTargetRef.current.x * 0.16 + Math.sin(elapsed * 0.45) * 0.022;
      const targetPitch = 0.06 + pointerTargetRef.current.y * 0.08;
      rootGroup.rotation.y = THREE.MathUtils.damp(rootGroup.rotation.y, targetYaw, 5, dt);
      rootGroup.rotation.x = THREE.MathUtils.damp(rootGroup.rotation.x, targetPitch, 5, dt);
    };

    const tick = (timestamp?: number) => {
      if (disposed) return;
      timer.update(timestamp);
      const dt = Math.min(timer.getDelta(), 0.11);
      const elapsed = timer.getElapsed();

      progressSpring.target = progressRef.current;
      const pSubsteps = Math.min(4, Math.max(1, Math.ceil(dt / 0.022)));
      const pSubDt = dt / pSubsteps;
      let springP = progressSpring.value;
      for (let s = 0; s < pSubsteps; s++) {
        springP = progressSpring.update(pSubDt);
      }

      applyAnimationPose(springP, elapsed, dt, false);

      renderer.render(scene, camera);

      if (!prefersReducedMotion) {
        if (isSoftwareGl) afterDraw(() => tick());
        else frameId = requestAnimationFrame(tick);
      }
    };

    if (prefersReducedMotion) {
      applyAnimationPose(1, 0, 0.016, true);
      renderer.render(scene, camera);
    } else if (isSoftwareGl) {
      applyAnimationPose(initialP, 0, 0.016, true);
      renderer.render(scene, camera);
      afterDraw(() => tick());
    } else {
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      timer.dispose();
      resizeObserver.disconnect();
      paperController.dispose();

      const disposedMaterials = new Set<THREE.Material>();
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.geometry.dispose();
          if (Array.isArray(mesh.material)) {
            mesh.material.forEach((m) => disposedMaterials.add(m));
          } else if (mesh.material) {
            disposedMaterials.add(mesh.material);
          }
        }
      });
      disposedMaterials.forEach((m) => m.dispose());

      if (cvTextureRef.current) cvTextureRef.current.dispose();
      if (coverArtworkTexRef.current) coverArtworkTexRef.current.dispose();
      cardstockBump.dispose();
      tabLabelTex.dispose();
      shadowTex.dispose();
      envRT.dispose();
      renderer.dispose();

      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    pointerTargetRef.current = {
      x: (e.clientX - rect.left) / rect.width - 0.5,
      y: (e.clientY - rect.top) / rect.height - 0.5,
    };
  };

  const handlePointerLeave = () => {
    pointerTargetRef.current = { x: 0, y: 0 };
  };

  const offscreenCvHost = (
    <div
      ref={cvSourceRef}
      aria-hidden="true"
      className="no-print pointer-events-none select-none"
      style={{
        position: 'fixed',
        left: '-14000px',
        top: 0,
        width: `${A4_CANONICAL_W}px`,
        height: `${A4_CANONICAL_H}px`,
        overflow: 'hidden',
        opacity: 1,
        zIndex: -1,
      }}
    >
      <CVRenderer
        doc={doc}
        templateOverride={template}
        pageIndex={0}
        onPageCountChange={setTotalPages}
        className="!border-0 !shadow-none"
      />
    </div>
  );

  return (
    <>
      {typeof document !== 'undefined'
        ? createPortal(offscreenCvHost, document.body)
        : null}
      <div
        ref={mountRef}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        aria-label="Aperçu 3D de votre chemise dossier à rabats contenant le CV sélectionné"
        className={`w-full h-full select-none cursor-grab active:cursor-grabbing ${className}`}
      />
    </>
  );
}
