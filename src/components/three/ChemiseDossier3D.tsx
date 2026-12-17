import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CVDocument, CVTemplate } from '../../types/wemantche';

interface ChemiseDossier3DProps {
  doc: CVDocument;
  template: CVTemplate;
  accentColor: string;
  insertionProgress: number; // 0 = open folder + hovering CV, 1 = curved inside + closed with elastics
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
  const sideBg = template.vars.side || '#F4F8FC';
  const isDarkSide =
    sideBg.toLowerCase() === '#0b192c' || sideBg.toLowerCase() === '#0f172a';

  // Crisp A4 Paper Base
  ctx.fillStyle = pageBg;
  ctx.fillRect(0, 0, 512, 724);

  // Subtle paper border
  ctx.strokeStyle = '#DCE7F0';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, 510, 722);

  // Architecture-aware Header & Column Layout
  if (template.layout === 'aside-left') {
    ctx.fillStyle = sideBg;
    ctx.fillRect(0, 0, 162, 724);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 21px "Plus Jakarta Sans", sans-serif';
    ctx.fillText((doc.personal.fullName || 'Koffi Mensah').slice(0, 20), 20, 60);

    ctx.fillStyle = '#93C5FD';
    ctx.font = '600 11px "DM Sans", sans-serif';
    ctx.fillText((doc.personal.title || 'Ingénieur Logiciel').slice(0, 26), 20, 82);

    ctx.fillStyle = 'rgba(255,255,255,0.20)';
    ctx.fillRect(20, 102, 122, 1.5);

    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = isDarkSide ? 'rgba(255,255,255,0.72)' : '#5B7083';
      ctx.fillRect(20, 130 + i * 26, 95 - (i % 3) * 16, 7);
    }

    ctx.fillStyle = accent;
    ctx.fillRect(190, 46, 86, 4);
    ctx.fillStyle = '#0B1F33';
    ctx.font = 'bold 14px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('EXPÉRIENCE PROFESSIONNELLE', 190, 74);
  } else if (template.layout === 'aside-right') {
    ctx.fillStyle = sideBg;
    ctx.fillRect(342, 0, 170, 724);
    ctx.fillStyle = accent;
    ctx.fillRect(0, 0, 512, 84);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 24px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(doc.personal.fullName || 'Koffi Mensah', 28, 42);

    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.font = '500 13px "DM Sans", sans-serif';
    ctx.fillText((doc.personal.title || '').slice(0, 44), 28, 64);

    ctx.fillStyle = accent;
    ctx.font = 'bold 13px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('EXPÉRIENCE & IMPACT', 28, 122);
  } else {
    ctx.fillStyle = accent;
    ctx.fillRect(0, 0, 512, 12);

    ctx.fillStyle = sideBg === '#FFFFFF' ? '#F8FAFC' : sideBg;
    ctx.fillRect(0, 12, 512, 102);

    ctx.fillStyle = '#0B1F33';
    ctx.font = 'bold 25px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(doc.personal.fullName || 'Koffi Mensah', 30, 54);

    ctx.fillStyle = accent;
    ctx.font = '600 13px "DM Sans", sans-serif';
    ctx.fillText((doc.personal.title || 'Ingénieur Logiciel').slice(0, 48), 30, 78);

    ctx.fillStyle = '#5B7083';
    ctx.font = '500 10px "DM Sans", sans-serif';
    ctx.fillText(
      `${doc.personal.email || ''}  ·  ${doc.personal.location || ''}`.slice(0, 62),
      30,
      98,
    );
  }

  const contentX = template.layout === 'aside-left' ? 190 : 30;
  const contentW =
    template.layout === 'aside-left' ? 292 : template.layout === 'aside-right' ? 286 : 452;

  let cursorY = template.layout === 'aside-left' ? 98 : 146;

  ctx.fillStyle = '#CBD5E1';
  for (let i = 0; i < 3; i++) {
    ctx.fillRect(contentX, cursorY + i * 15, contentW - i * 32, 7);
  }
  cursorY += 68;

  ctx.fillStyle = accent;
  ctx.font = 'bold 12px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('EXPÉRIENCES CLÉS', contentX, cursorY);
  ctx.fillRect(contentX, cursorY + 7, contentW, 2);
  cursorY += 26;

  doc.experiences.slice(0, 3).forEach((exp) => {
    ctx.fillStyle = '#0B1F33';
    ctx.font = 'bold 13px "Plus Jakarta Sans", sans-serif';
    ctx.fillText((exp.role || 'Poste').slice(0, 34), contentX, cursorY);

    ctx.fillStyle = '#5B7083';
    ctx.font = '500 10px "DM Sans", sans-serif';
    ctx.fillText(`${exp.company} · ${exp.period}`.slice(0, 40), contentX, cursorY + 16);

    ctx.fillStyle = '#CBD5E1';
    ctx.fillRect(contentX, cursorY + 26, contentW - 18, 6);
    ctx.fillRect(contentX, cursorY + 38, contentW - 58, 6);
    cursorY += 66;
  });

  cursorY += 10;
  ctx.fillStyle = accent;
  ctx.font = 'bold 12px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('FORMATION & COMPÉTENCES', contentX, cursorY);
  ctx.fillRect(contentX, cursorY + 7, contentW, 2);
  cursorY += 28;

  doc.skills.slice(0, 6).forEach((sk, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const sx = contentX + col * (contentW * 0.5);
    const sy = cursorY + row * 28;
    ctx.fillStyle = '#EAF2F8';
    ctx.fillRect(sx, sy, contentW * 0.45, 18);
    ctx.fillStyle = '#0B1F33';
    ctx.font = '600 10px "DM Sans", sans-serif';
    ctx.fillText(sk.name.slice(0, 18), sx + 8, sy + 12.5);
  });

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

  // Dynamically update CV face & folder accent artwork whenever CV or accent changes
  useEffect(() => {
    const mat = cvFaceMatRef.current;
    if (mat) {
      const nextCanvas = drawCVTextureCanvas(doc, template, accentColor);
      const nextTex = new THREE.CanvasTexture(nextCanvas);
      nextTex.colorSpace = THREE.SRGBColorSpace;
      nextTex.anisotropy = maxAnisoRef.current;
      nextTex.needsUpdate = true;

      const prevTex = cvTextureRef.current;
      cvTextureRef.current = nextTex;
      mat.map = nextTex;
      mat.needsUpdate = true;
      if (prevTex) prevTex.dispose();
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
  }, [doc, template, accentColor]);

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

    const camera = new THREE.PerspectiveCamera(35, width / height, 0.1, 45);
    camera.position.set(0.10, 0.34, 8.8);
    camera.lookAt(0, 0.08, 0);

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

    // 6. Hero Animated A4 CV Sheet (Single CV in Folder)
    const cvSheetGroup = new THREE.Group();
    const cvCanvas = drawCVTextureCanvas(doc, template, accentColor);
    const cvTex = new THREE.CanvasTexture(cvCanvas);
    cvTex.colorSpace = THREE.SRGBColorSpace;
    cvTex.anisotropy = maxAnisoRef.current;
    cvTextureRef.current = cvTex;

    const cvFaceMat = new THREE.MeshStandardMaterial({
      map: cvTex,
      roughness: 0.88,
      metalness: 0.0,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    cvFaceMatRef.current = cvFaceMat;

    const cvBody = new THREE.Mesh(new THREE.BoxGeometry(1.94, 2.74, 0.010), paperEdgeMat);
    cvBody.castShadow = true;
    cvBody.receiveShadow = true;
    cvSheetGroup.add(cvBody);

    const cvFrontFace = new THREE.Mesh(new THREE.PlaneGeometry(1.92, 2.72), cvFaceMat);
    cvFrontFace.position.z = 0.006;
    cvSheetGroup.add(cvFrontFace);

    cvSheetGroup.position.set(0.45, 1.35, 0.95);
    folderGroup.add(cvSheetGroup);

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
    let currentProgress = prefersReducedMotion ? 1 : progressRef.current;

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

    const applyAnimationPose = (p: number, elapsed: number, dt: number) => {
      const clamped = THREE.MathUtils.clamp(p, 0, 1);

      // Curved Right-to-Left Arrival Trajectory matching user sketch:
      // 0.00..0.32 -> Sweeps out slightly right-upward & banks clockwise as it arrives from right curve
      // 0.28..0.58 -> Curves cleanly back left to center directly above the open folder pocket
      // 0.56..0.80 -> Slides straight down inside the die-cut white bottom pocket
      // 0.78..1.00 -> Right dust flap tucks, front cover closes, corner elastics snap shut
      const sArcOut = smoothstep(0.0, 0.32, clamped);
      const sSweepIn = smoothstep(0.26, 0.58, clamped);
      const sDrop = smoothstep(0.56, 0.80, clamped);
      const sClose = smoothstep(0.78, 1.0, clamped);

      // Continuous X path: +1.05 -> +1.52 (right arc apex) -> 0.0 (centered directly over pocket)
      const cvX = 1.05 + 0.47 * sArcOut - 1.52 * sSweepIn;

      // Continuous Y path: +1.26 -> +0.96 -> +0.74 -> +0.02 (seated inside pocket)
      const cvY =
        1.26 -
        0.30 * sArcOut -
        0.22 * sSweepIn -
        0.72 * sDrop +
        Math.sin(elapsed * 1.4) * 0.018 * (1 - sDrop);

      // Continuous Z path: approaches in front of open cover, aligns cleanly behind pocket lip (+0.014)
      const cvZ = 1.06 + 0.24 * sArcOut - 1.12 * sSweepIn - 0.166 * sDrop;

      // Aerodynamic banking matching the right-to-left curved entry
      const bankOut = Math.sin(sArcOut * Math.PI);
      const bankIn = Math.sin(sSweepIn * Math.PI);
      const cvRotZ = -0.18 * bankOut + 0.16 * bankIn - 0.06 * (1 - sSweepIn);
      const cvRotY = -0.26 * bankOut + 0.22 * bankIn - 0.16 * (1 - sSweepIn);
      const cvRotX = 0.08 * (1 - sSweepIn) + 0.02 * (1 - sDrop);
      const cvScale = THREE.MathUtils.lerp(0.90, 0.86, sDrop);

      cvSheetGroup.visible = cvPresentRef.current;
      cvSheetGroup.position.set(cvX, cvY, cvZ);
      cvSheetGroup.rotation.set(cvRotX, cvRotY, cvRotZ);
      cvSheetGroup.scale.setScalar(cvScale);

      // Right dust flap opens slightly for clean CV drop, then tucks inward before cover shuts
      const flapOpen = smoothstep(0.56, 0.84, clamped);
      const flapTuck = smoothstep(0.78, 0.92, clamped);
      rightFlapPivot.rotation.y = 0.85 * (1 - flapTuck) + 0.05 * flapOpen;

      // Hinged front cover stays open wide to the left (-2.08 rad), then closes firmly to 0.0 rad
      const coverAngle = THREE.MathUtils.lerp(-2.08, 0.0, sClose);
      frontCoverPivot.rotation.y = coverAngle;

      // Center open folder horizontally in frame (+0.48 when open left -> 0.0 when closed)
      folderGroup.position.x = THREE.MathUtils.lerp(0.48, 0.0, sClose);

      // Corner elastics stay tucked behind while open, then snap over front cover at close
      const elasticLock = smoothstep(0.92, 1.0, clamped);
      topElasticGroup.visible = elasticLock > 0.04;
      bottomElasticGroup.visible = elasticLock > 0.04;
      topElasticGroup.scale.setScalar(THREE.MathUtils.lerp(1.16, 1.0, elasticLock));
      bottomElasticGroup.scale.setScalar(THREE.MathUtils.lerp(1.16, 1.0, elasticLock));

      // Ground contact shadow widens when open and tightens when closed
      shadowPlane.scale.x = THREE.MathUtils.lerp(1.15, 0.72, sClose);
      shadowPlane.position.x = THREE.MathUtils.lerp(-0.15, 0.0, sClose);

      // Subtle breathing & pointer parallax
      const targetYaw = -0.14 + pointerTargetRef.current.x * 0.18 + Math.sin(elapsed * 0.45) * 0.025;
      const targetPitch = 0.07 + pointerTargetRef.current.y * 0.09;
      rootGroup.rotation.y = THREE.MathUtils.damp(rootGroup.rotation.y, targetYaw, 5, dt);
      rootGroup.rotation.x = THREE.MathUtils.damp(rootGroup.rotation.x, targetPitch, 5, dt);
    };

    const tick = (timestamp?: number) => {
      if (disposed) return;
      timer.update(timestamp);
      const dt = Math.min(timer.getDelta(), 0.05);
      const elapsed = timer.getElapsed();

      // Controlled scalar progress advance so clicking buttons traverses the full zig-zag trajectory smoothly
      const diff = progressRef.current - currentProgress;
      if (Math.abs(diff) > 0.0005) {
        const speed = 0.56 + Math.abs(diff) * 0.65;
        const step = Math.min(Math.abs(diff), dt * speed);
        currentProgress += Math.sign(diff) * step;
      } else {
        currentProgress = progressRef.current;
      }

      applyAnimationPose(currentProgress, elapsed, dt);

      renderer.render(scene, camera);

      if (!prefersReducedMotion) {
        if (isSoftwareGl) afterDraw(() => tick());
        else frameId = requestAnimationFrame(tick);
      }
    };

    if (prefersReducedMotion) {
      applyAnimationPose(1, 0, 0.016);
      renderer.render(scene, camera);
    } else if (isSoftwareGl) {
      applyAnimationPose(currentProgress, 0, 0.016);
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

  return (
    <div
      ref={mountRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      aria-label="Aperçu 3D de votre chemise dossier à rabats contenant le CV sélectionné"
      className={`w-full h-full select-none cursor-grab active:cursor-grabbing ${className}`}
    />
  );
}
