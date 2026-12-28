import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export type Card3DVariant = 'ribbon' | 'gear' | 'rings';

interface Card3DShapeProps {
  variant: Card3DVariant;
  hovered: boolean;
}

let cachedIsSoftwareGl: boolean | null = null;

function detectSoftwareGl(): boolean {
  if (cachedIsSoftwareGl !== null) return cachedIsSoftwareGl;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) {
      cachedIsSoftwareGl = true;
      return true;
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    cachedIsSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    cachedIsSoftwareGl = true;
  }
  return cachedIsSoftwareGl;
}

function createGearShape(outerR: number, rootR: number, boreR: number, teeth: number): THREE.Shape {
  const shape = new THREE.Shape();
  const step = (Math.PI * 2) / teeth;

  for (let i = 0; i < teeth; i++) {
    const a0 = i * step;
    const a1 = a0 + step * 0.16;
    const a2 = a0 + step * 0.30;
    const a3 = a0 + step * 0.56;
    const a4 = a0 + step * 0.70;

    const p0x = Math.cos(a0) * rootR;
    const p0y = Math.sin(a0) * rootR;
    if (i === 0) shape.moveTo(p0x, p0y);
    else shape.lineTo(p0x, p0y);

    shape.lineTo(Math.cos(a1) * rootR, Math.sin(a1) * rootR);
    shape.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
    shape.lineTo(Math.cos(a3) * outerR, Math.sin(a3) * outerR);
    shape.lineTo(Math.cos(a4) * rootR, Math.sin(a4) * rootR);
  }
  shape.closePath();

  const hole = new THREE.Path();
  hole.absarc(0, 0, boreR, 0, Math.PI * 2, true);
  shape.holes.push(hole);

  return shape;
}

function buildSculpture(variant: Card3DVariant): {
  group: THREE.Group;
  baseRot: THREE.Euler;
  basePos: THREE.Vector3;
} {
  const group = new THREE.Group();

  const matPrimary = new THREE.MeshPhysicalMaterial({
    color: 0x0b66d1,
    roughness: 0.32,
    metalness: 0.12,
    clearcoat: 0.55,
    clearcoatRoughness: 0.24,
  });

  const matDeep = new THREE.MeshStandardMaterial({
    color: 0x063b73,
    roughness: 0.62,
    metalness: 0.08,
  });

  const matAccent = new THREE.MeshPhysicalMaterial({
    color: 0x1688f0,
    emissive: 0x0057b8,
    emissiveIntensity: 0.14,
    roughness: 0.22,
    metalness: 0.28,
    clearcoat: 0.75,
    clearcoatRoughness: 0.15,
  });

  if (variant === 'ribbon') {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-2.35, -1.55, -0.45),
      new THREE.Vector3(-1.15, -0.95, 0.25),
      new THREE.Vector3(-0.25, -0.45, -0.35),
      new THREE.Vector3(0.58, -0.68, 0.42),
      new THREE.Vector3(1.42, 0.22, -0.15),
      new THREE.Vector3(2.35, 0.48, 0.2),
    ]);

    const mainTubeGeo = new THREE.TubeGeometry(curve, 110, 0.46, 32, false);
    const mainTube = new THREE.Mesh(mainTubeGeo, matPrimary);
    mainTube.castShadow = true;
    mainTube.receiveShadow = true;
    group.add(mainTube);

    const ridgeCurve = new THREE.CatmullRomCurve3(
      curve.getPoints(18).map((p) => new THREE.Vector3(p.x - 0.04, p.y + 0.31, p.z + 0.26)),
    );
    const ridgeGeo = new THREE.TubeGeometry(ridgeCurve, 80, 0.12, 18, false);
    const ridgeMesh = new THREE.Mesh(ridgeGeo, matAccent);
    group.add(ridgeMesh);

    const capGeo = new THREE.SphereGeometry(0.46, 24, 24);
    const startCap = new THREE.Mesh(capGeo, matDeep);
    startCap.position.copy(curve.getPoint(0));
    const endCap = new THREE.Mesh(capGeo, matPrimary);
    endCap.position.copy(curve.getPoint(1));
    group.add(startCap, endCap);

    return {
      group,
      baseRot: new THREE.Euler(0.14, -0.18, -0.04),
      basePos: new THREE.Vector3(0.12, -0.32, 0),
    };
  }

  if (variant === 'gear') {
    const outerShape = createGearShape(1.56, 1.14, 0.62, 8);
    const gearGeo = new THREE.ExtrudeGeometry(outerShape, {
      depth: 0.46,
      bevelEnabled: true,
      bevelThickness: 0.13,
      bevelSize: 0.09,
      bevelSegments: 5,
      curveSegments: 32,
    });
    gearGeo.center();

    const gearBody = new THREE.Mesh(gearGeo, matPrimary);
    gearBody.castShadow = true;
    gearBody.receiveShadow = true;
    group.add(gearBody);

    const collarGeo = new THREE.TorusGeometry(0.68, 0.1, 20, 48);
    const collar = new THREE.Mesh(collarGeo, matDeep);
    collar.position.z = 0.25;
    group.add(collar);

    const innerRingGeo = new THREE.TorusGeometry(0.54, 0.07, 18, 48);
    const innerRing = new THREE.Mesh(innerRingGeo, matAccent);
    innerRing.position.z = 0.3;
    group.add(innerRing);

    const backPlateGeo = new THREE.CylinderGeometry(0.98, 0.98, 0.26, 36);
    backPlateGeo.rotateX(Math.PI / 2);
    const backPlate = new THREE.Mesh(backPlateGeo, matDeep);
    backPlate.position.z = -0.19;
    group.add(backPlate);

    return {
      group,
      baseRot: new THREE.Euler(-0.16, -0.38, 0.12),
      basePos: new THREE.Vector3(0.06, -0.78, 0),
    };
  }

  // 'rings': Stepped concentric 3D rings framed in lower-right
  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(1.34, 0.25, 28, 72), matDeep);
  ring1.position.set(-0.24, -0.18, -0.34);
  ring1.castShadow = true;
  ring1.receiveShadow = true;

  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.98, 0.22, 28, 64), matPrimary);
  ring2.position.set(0.04, 0.02, 0.06);
  ring2.castShadow = true;
  ring2.receiveShadow = true;

  const ring3 = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.18, 24, 56), matAccent);
  ring3.position.set(0.32, 0.2, 0.44);
  ring3.castShadow = true;
  ring3.receiveShadow = true;

  const coreGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.22, 36);
  coreGeo.rotateX(Math.PI / 2);
  const core = new THREE.Mesh(coreGeo, matDeep);
  core.position.set(0.32, 0.2, 0.42);

  group.add(ring1, ring2, ring3, core);

  return {
    group,
    baseRot: new THREE.Euler(-0.28, -0.52, 0.16),
    basePos: new THREE.Vector3(0.46, -0.62, 0),
  };
}

export function Card3DShape({ variant, hovered }: Card3DShapeProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const hoveredRef = useRef(hovered);

  useEffect(() => {
    hoveredRef.current = hovered;
  }, [hovered]);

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
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.setClearColor(0x000000, 0);

    const width = Math.max(container.clientWidth, 160);
    const height = Math.max(container.clientHeight, 160);
    renderer.setSize(width, height, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 40);
    camera.position.set(0, 0.15, 6.8);
    camera.lookAt(0, 0, 0);

    // 3-Point Studio Lighting Rig
    const hemi = new THREE.HemisphereLight(0xeaf2f8, 0x063b73, 0.9);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfffaf2, 2.2);
    keyLight.position.set(3.5, 4.5, 4.5);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(512, 512);
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 16;
    keyLight.shadow.camera.left = -3;
    keyLight.shadow.camera.right = 3;
    keyLight.shadow.camera.top = 3;
    keyLight.shadow.camera.bottom = -3;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x00b8d9, 1.5);
    rimLight.position.set(-4, 2, -2.5);
    scene.add(rimLight);

    const { group, baseRot, basePos } = buildSculpture(variant);
    group.rotation.copy(baseRot);
    group.position.copy(basePos);
    scene.add(group);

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
      if (prefersReducedMotion) {
        renderer.render(scene, camera);
      }
    });
    resizeObserver.observe(container);

    let disposed = false;
    let frameId = 0;
    const timer = new THREE.Timer();
    timer.connect(document);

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

    const tick = (timestamp?: number) => {
      if (disposed) return;
      timer.update(timestamp);
      const dt = Math.min(timer.getDelta(), 0.05);
      const elapsed = timer.getElapsed();
      const isHovered = hoveredRef.current;

      const targetRotY =
        baseRot.y + Math.sin(elapsed * 0.55) * 0.06 + (isHovered ? 0.16 : 0);
      const targetRotX =
        baseRot.x + Math.cos(elapsed * 0.45) * 0.04 + (isHovered ? -0.06 : 0);
      const targetPosY =
        basePos.y + Math.sin(elapsed * 0.8) * 0.04 + (isHovered ? 0.05 : 0);
      const targetScale = isHovered ? 1.04 : 1;

      group.rotation.y = THREE.MathUtils.damp(group.rotation.y, targetRotY, 4.5, dt);
      group.rotation.x = THREE.MathUtils.damp(group.rotation.x, targetRotX, 4.5, dt);
      group.position.y = THREE.MathUtils.damp(group.position.y, targetPosY, 4.5, dt);
      const s = THREE.MathUtils.damp(group.scale.x, targetScale, 5.5, dt);
      group.scale.setScalar(s);

      renderer.render(scene, camera);

      if (!prefersReducedMotion) {
        if (isSoftwareGl) afterDraw(() => tick());
        else frameId = requestAnimationFrame(tick);
      }
    };

    if (prefersReducedMotion) {
      renderer.render(scene, camera);
    } else if (isSoftwareGl) {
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
      group.traverse((obj) => {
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

      envRT.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [variant]);

  return (
    <div
      ref={mountRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full select-none"
    />
  );
}
