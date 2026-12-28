import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

export type Phase3DVariant = 'sheet' | 'blocks' | 'target' | 'prism';

interface Phase3DIconProps {
  variant: Phase3DVariant;
  hovered?: boolean;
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

function buildPhaseSculpture(variant: Phase3DVariant): {
  group: THREE.Group;
  baseRot: THREE.Euler;
} {
  const group = new THREE.Group();

  if (variant === 'sheet') {
    // Phase 1: Sculptural 3D A4 CV Page with Header Band & Content Lines
    const matCard = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.22,
      metalness: 0.05,
      clearcoat: 0.7,
      clearcoatRoughness: 0.18,
    });
    const matBlue = new THREE.MeshPhysicalMaterial({
      color: 0x0057b8,
      emissive: 0x003c82,
      emissiveIntensity: 0.16,
      roughness: 0.25,
      metalness: 0.18,
      clearcoat: 0.8,
    });
    const matCyan = new THREE.MeshPhysicalMaterial({
      color: 0x00b8d9,
      emissive: 0x0088a8,
      emissiveIntensity: 0.2,
      roughness: 0.2,
      metalness: 0.22,
    });

    const page = new THREE.Mesh(new THREE.BoxGeometry(1.42, 1.88, 0.16), matCard);
    group.add(page);

    const headerBand = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.34, 0.08), matBlue);
    headerBand.position.set(0, 0.62, 0.1);
    group.add(headerBand);

    const line1 = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.14, 0.07), matCyan);
    line1.position.set(-0.06, 0.18, 0.1);
    group.add(line1);

    const line2 = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.12, 0.07), matBlue);
    line2.position.set(-0.16, -0.08, 0.1);
    group.add(line2);

    const line3 = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.12, 0.07), matBlue);
    line3.position.set(-0.06, -0.34, 0.1);
    group.add(line3);

    const badge = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.1, 24), matCyan);
    badge.rotation.x = Math.PI / 2;
    badge.position.set(0.46, -0.62, 0.12);
    group.add(badge);

    return { group, baseRot: new THREE.Euler(0.14, -0.34, -0.06) };
  }

  if (variant === 'blocks') {
    // Phase 2: 3 Modular Interlocking Isometric Blocks
    const matCyan = new THREE.MeshPhysicalMaterial({
      color: 0x00b8d9,
      emissive: 0x006d85,
      emissiveIntensity: 0.15,
      roughness: 0.22,
      metalness: 0.18,
      clearcoat: 0.75,
    });
    const matBlue = new THREE.MeshPhysicalMaterial({
      color: 0x0057b8,
      emissive: 0x003b7a,
      emissiveIntensity: 0.16,
      roughness: 0.25,
      metalness: 0.2,
      clearcoat: 0.7,
    });
    const matViolet = new THREE.MeshPhysicalMaterial({
      color: 0x6c4ce6,
      emissive: 0x4328b8,
      emissiveIntensity: 0.16,
      roughness: 0.24,
      metalness: 0.2,
      clearcoat: 0.75,
    });

    const topBlock = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.42, 0.84), matCyan);
    topBlock.position.set(-0.1, 0.54, 0.08);

    const midBlock = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.42, 0.84), matBlue);
    midBlock.position.set(0.12, 0, -0.04);

    const botBlock = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.42, 0.84), matViolet);
    botBlock.position.set(-0.08, -0.54, 0.1);

    group.add(topBlock, midBlock, botBlock);
    return { group, baseRot: new THREE.Euler(0.32, -0.52, 0.06) };
  }

  if (variant === 'target') {
    // Phase 3: Concentric ATS Precision Rings + Glowing Core Sphere
    const matViolet = new THREE.MeshPhysicalMaterial({
      color: 0x6c4ce6,
      emissive: 0x4527bd,
      emissiveIntensity: 0.18,
      roughness: 0.2,
      metalness: 0.24,
      clearcoat: 0.8,
    });
    const matCyan = new THREE.MeshPhysicalMaterial({
      color: 0x00b8d9,
      emissive: 0x007a94,
      emissiveIntensity: 0.22,
      roughness: 0.18,
      metalness: 0.26,
      clearcoat: 0.85,
    });
    const matWhite = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.15,
      metalness: 0.1,
      clearcoat: 0.9,
    });

    const outerRing = new THREE.Mesh(new THREE.TorusGeometry(0.88, 0.15, 20, 56), matViolet);
    const innerRing = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.13, 18, 48), matCyan);
    innerRing.position.z = 0.14;

    const core = new THREE.Mesh(new THREE.SphereGeometry(0.24, 24, 24), matWhite);
    core.position.z = 0.24;

    group.add(outerRing, innerRing, core);
    return { group, baseRot: new THREE.Euler(0.22, -0.35, 0.08) };
  }

  // Phase 4 ('prism'): Luminous Faceted Crystal Diamond + Orbital Ring (high contrast on blue/violet orb)
  const matCrystal = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    emissive: 0x8ad8ff,
    emissiveIntensity: 0.22,
    roughness: 0.12,
    metalness: 0.18,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
  });
  const matOrbit = new THREE.MeshPhysicalMaterial({
    color: 0x00e0ff,
    emissive: 0x0099c4,
    emissiveIntensity: 0.3,
    roughness: 0.18,
    metalness: 0.35,
    clearcoat: 0.85,
  });

  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.76, 0), matCrystal);
  gem.scale.set(0.92, 1.15, 0.92);

  const halo = new THREE.Mesh(new THREE.TorusGeometry(1.02, 0.09, 16, 56), matOrbit);
  halo.rotation.x = Math.PI / 2.4;
  halo.rotation.y = 0.35;

  group.add(gem, halo);
  return { group, baseRot: new THREE.Euler(0.24, 0.42, -0.08) };
}

export function Phase3DIcon({ variant, hovered = false }: Phase3DIconProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const hoveredRef = useRef(hovered);
  const visibleRef = useRef(true);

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
        powerPreference: 'default',
      });
    } catch {
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.22;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);

    const width = Math.max(container.clientWidth, 56);
    const height = Math.max(container.clientHeight, 56);
    renderer.setSize(width, height, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 20);
    camera.position.set(0, 0.1, 4.4);
    camera.lookAt(0, 0, 0);

    const hemi = new THREE.HemisphereLight(0xffffff, 0x1e3a8a, 1.35);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
    keyLight.position.set(3, 4, 4);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x00b8d9, 1.6);
    rimLight.position.set(-3.5, -1.5, 2);
    scene.add(rimLight);

    const { group, baseRot } = buildPhaseSculpture(variant);
    group.rotation.copy(baseRot);
    scene.add(group);

    const observer = new IntersectionObserver(
      (entries) => {
        visibleRef.current = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.05 },
    );
    observer.observe(container);

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(entry.contentRect.width, 1);
      const h = Math.max(entry.contentRect.height, 1);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      renderer.render(scene, camera);
    });
    resizeObserver.observe(container);

    let disposed = false;
    let frameId = 0;
    const timer = new THREE.Timer();
    timer.connect(document);

    const tick = (timestamp?: number) => {
      if (disposed) return;

      timer.update(timestamp);
      const dt = Math.min(timer.getDelta(), 0.05);
      const elapsed = timer.getElapsed();
      const isHovered = hoveredRef.current;

      if (visibleRef.current) {
        const spinSpeed = isHovered ? 1.6 : 0.65;
        const targetRotY =
          baseRot.y + Math.sin(elapsed * spinSpeed) * 0.34 + (isHovered ? 0.35 : 0);
        const targetRotX =
          baseRot.x + Math.cos(elapsed * 0.75) * 0.14 + (isHovered ? -0.14 : 0);
        const targetY = Math.sin(elapsed * 1.6) * 0.07 + (isHovered ? 0.06 : 0);
        const targetScale = isHovered ? 1.12 : 1;

        group.rotation.y = THREE.MathUtils.damp(group.rotation.y, targetRotY, 5, dt);
        group.rotation.x = THREE.MathUtils.damp(group.rotation.x, targetRotX, 5, dt);
        group.position.y = THREE.MathUtils.damp(group.position.y, targetY, 5, dt);
        const s = THREE.MathUtils.damp(group.scale.x, targetScale, 6, dt);
        group.scale.setScalar(s);

        renderer.render(scene, camera);
      }

      if (!prefersReducedMotion) {
        if (isSoftwareGl) {
          frameId = window.setTimeout(() => tick(), 90);
        } else {
          frameId = requestAnimationFrame(tick);
        }
      }
    };

    renderer.render(scene, camera);
    if (!prefersReducedMotion) {
      if (isSoftwareGl) {
        frameId = window.setTimeout(() => tick(), 90);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      timer.dispose();
      observer.disconnect();
      resizeObserver.disconnect();

      const mats = new Set<THREE.Material>();
      group.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.geometry.dispose();
          if (Array.isArray(mesh.material)) mesh.material.forEach((m) => mats.add(m));
          else if (mesh.material) mats.add(mesh.material);
        }
      });
      mats.forEach((m) => m.dispose());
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
      className="pointer-events-none w-12 h-12 sm:w-14 sm:h-14 xl:w-16 xl:h-16 select-none"
    />
  );
}
