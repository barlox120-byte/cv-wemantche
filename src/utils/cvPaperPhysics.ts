import * as THREE from 'three';
import {
  ClothPresets,
  createClothGrid,
  createWorld,
  validateClothMesh,
  weldSurfaceMesh,
  type ClothBody,
  type Collider,
  type World,
} from 'nedo-web-sim';
import {
  createGeometryFromCloth,
  createThreeBinding,
  createThreeSyncGroup,
  type ThreeBinding,
  type ThreeSyncGroup,
} from 'nedo-web-sim/three';

// Canonical A4 sheet simulated at real 1:1 SI metric scale (210mm x 297mm)
// so NeDO's pretrained cloth material & DAT contact parameters operate in native SI units,
// then rendered at 10x scale in the Three.js scene (2.10 x 2.97 units).
export const A4_SIM_SCALE = 10;
export const A4_SIM_W = 0.21;
export const A4_SIM_H = 0.297;
const SEG_X = 10;
const SEG_Y = 14;

/**
 * Second-order damped spring for weighty, critically damped UI & mechanical motion
 * (zero per-frame heap allocations).
 */
export class DampedSpring {
  value: number;
  velocity = 0;
  target: number;
  stiffness: number;
  damping: number;

  constructor(initial: number, stiffness = 90, damping = 18) {
    this.value = initial;
    this.target = initial;
    this.stiffness = stiffness;
    this.damping = damping;
  }

  snap(val: number) {
    this.value = val;
    this.target = val;
    this.velocity = 0;
  }

  update(dt: number): number {
    const safeDt = Math.min(dt, 0.033);
    const force = -this.stiffness * (this.value - this.target);
    const dampForce = -this.damping * this.velocity;
    this.velocity += (force + dampForce) * safeDt;
    this.value += this.velocity * safeDt;
    return this.value;
  }
}

export interface PaperSimPose {
  worldX: number;
  worldY: number;
  worldZ: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  scale: number;
  velY: number;
  velX: number;
  approach: number;
  drop: number;
  close: number;
  folderOffsetX: number;
  pointerX: number;
  pointerY: number;
  elapsed: number;
}

export interface CVPaperController {
  readonly mesh: THREE.Mesh;
  readonly isWebGpuSimActive: () => boolean;
  step(dt: number, pose: PaperSimPose): void;
  dispose(): void;
}

// Reusable module-scope math scratch buffers (Zero GC in render loop)
const _euler = new THREE.Euler();
const _quat = new THREE.Quaternion();
const _localPos = new THREE.Vector3();

export function createCVPaperController(
  renderer: THREE.WebGLRenderer,
  material: THREE.Material,
  initialPose: PaperSimPose,
): CVPaperController {
  // Build welded subdivided A4 sheet centered at origin via nedo-web-sim's canonical mesh primitives
  const grid = createClothGrid({
    width: A4_SIM_W,
    height: A4_SIM_H,
    segmentsX: SEG_X,
    segmentsY: SEG_Y,
    center: [0, 0, 0],
    orientation: 'xy',
  });
  const welded = weldSurfaceMesh(grid.positions, grid.triangles, 1e-4);
  const report = validateClothMesh(welded.simPositions, welded.simTriangles);
  if (!report.valid) {
    throw new Error(report.issues.map((i) => i.message).join('; '));
  }

  const geometry = createGeometryFromCloth(
    welded.simPositions,
    welded.simTriangles,
    grid.uvs,
  );
  // Keep clean immutable rest copy for both analytical fallback and reset recovery
  const restPositions = new Float32Array(welded.simPositions);
  const simVertCount = restPositions.length / 3;

  // Pin the top 2 horizontal rows of the sheet (held grip region entering the pocket)
  const pinIndicesList: number[] = [];
  const topThreshold = A4_SIM_H * 0.5 - (A4_SIM_H / SEG_Y) * 1.35;
  for (let i = 0; i < simVertCount; i++) {
    if (restPositions[i * 3 + 1] >= topThreshold) {
      pinIndicesList.push(i);
    }
  }
  const pinIndices = new Uint32Array(pinIndicesList);
  const pinTargets = new Float32Array(pinIndices.length * 3);

  const mesh = new THREE.Mesh(geometry, material);
  mesh.scale.setScalar(A4_SIM_SCALE);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;

  let disposed = false;
  let webgpuActive = false;
  let firstSimStep = true;
  let ownedDevice: { destroy?: () => void } | null = null;
  let world: World | null = null;
  let cloth: ClothBody | null = null;
  let binding: ThreeBinding | null = null;
  let syncGroup: ThreeSyncGroup | null = null;
  let backBoardCollider: Collider | null = null;
  let pocketCollider: Collider | null = null;

  const computePinTargetsFromPose = (pose: PaperSimPose) => {
    _euler.set(pose.rotX, pose.rotY, pose.rotZ, 'XYZ');
    _quat.setFromEuler(_euler);
    const px = pose.worldX / A4_SIM_SCALE;
    const py = pose.worldY / A4_SIM_SCALE;
    const pz = pose.worldZ / A4_SIM_SCALE;

    for (let k = 0; k < pinIndices.length; k++) {
      const vi = pinIndices[k];
      _localPos
        .set(
          restPositions[vi * 3] * pose.scale,
          restPositions[vi * 3 + 1] * pose.scale,
          restPositions[vi * 3 + 2] * pose.scale,
        )
        .applyQuaternion(_quat);
      pinTargets[k * 3] = px + _localPos.x;
      pinTargets[k * 3 + 1] = py + _localPos.y;
      pinTargets[k * 3 + 2] = pz + _localPos.z;
    }
  };

  // Async non-blocking WebGPU NeDO initialization (requesting adapter without powerPreference avoids Chrome/Windows warning)
  void (async () => {
    try {
      type NedoDevice = NonNullable<NonNullable<Parameters<typeof createWorld>[0]>['device']>;
      type GpuLike = {
        requestAdapter?: () => Promise<{
          features?: { has(name: string): boolean };
          requestDevice(desc?: { requiredFeatures?: string[] }): Promise<NedoDevice>;
        } | null>;
      };
      const gpu = (navigator as unknown as { gpu?: GpuLike }).gpu;
      if (!gpu?.requestAdapter) return;

      const adapter = await gpu.requestAdapter();
      if (disposed || !adapter) return;

      const hasF16 = Boolean(adapter.features?.has?.('shader-f16'));
      const device = await adapter.requestDevice(
        hasF16 ? { requiredFeatures: ['shader-f16'] } : undefined,
      );
      if (disposed) {
        (device as unknown as { destroy?: () => void }).destroy?.();
        return;
      }
      ownedDevice = device as unknown as { destroy?: () => void };

      const nextWorld = await createWorld({
        device,
        fixedDt: 1 / 240,
        maxSubsteps: 4,
        solverIterations: 5,
        precision: hasF16 ? 'auto' : 'fp32',
        gravity: [0, -2.4, 0],
        kinematicInterpolation: true,
        contact: {
          refreshMode: 'dat-exact',
          analyticSurfaceContact: true,
          selfContact: false,
          bodyContactRadius: 0.0035,
          bodyContactStiffness: 900,
          clothContactRadius: 0.0015,
          queryRadius: 0.012,
          restExclusionRadius: 0.014,
        },
        preloadPipelines: ['cloth', 'analyticSurface'],
      });

      if (disposed) {
        nextWorld.dispose();
        ownedDevice?.destroy?.();
        ownedDevice = null;
        return;
      }

      computePinTargetsFromPose(initialPose);
      const initVerts = new Float32Array(restPositions.length);
      _euler.set(initialPose.rotX, initialPose.rotY, initialPose.rotZ, 'XYZ');
      _quat.setFromEuler(_euler);
      const px = initialPose.worldX / A4_SIM_SCALE;
      const py = initialPose.worldY / A4_SIM_SCALE;
      const pz = initialPose.worldZ / A4_SIM_SCALE;
      for (let i = 0; i < simVertCount; i++) {
        _localPos
          .set(
            restPositions[i * 3] * initialPose.scale,
            restPositions[i * 3 + 1] * initialPose.scale,
            restPositions[i * 3 + 2] * initialPose.scale,
          )
          .applyQuaternion(_quat);
        initVerts[i * 3] = px + _localPos.x;
        initVerts[i * 3 + 1] = py + _localPos.y;
        initVerts[i * 3 + 2] = pz + _localPos.z;
      }

      const nextCloth = nextWorld.addCloth({
        positions: restPositions,
        triangles: welded.simTriangles,
        initialPositions: initVerts,
        pinnedVertices: pinIndices,
        selfContact: false,
        material: {
          ...ClothPresets.canvas,
          density: 0.14,
          triKe: 45,
          triKa: 90,
          edgeKe: 0.0028,
          friction: 0.42,
          dampingRate: 0.9,
          strainDamping: 0.0032,
          contactRadius: 0.003,
        },
      });
      nextCloth.setPinTargets(pinIndices, pinTargets, { teleport: true });

      // Back folder board collider & die-cut front pocket wall collider (in SI metric space)
      const nextBackCollider = nextWorld.addCollider({
        type: 'box',
        center: [0, 0, -0.004],
        halfExtents: [0.125, 0.165, 0.0025],
        friction: 0.35,
      });
      const nextPocketCollider = nextWorld.addCollider({
        type: 'box',
        center: [0, -0.102, 0.004],
        halfExtents: [0.118, 0.058, 0.0018],
        friction: 0.3,
      });

      const nextBinding = createThreeBinding({
        renderer,
        world: nextWorld,
        body: nextCloth,
        mesh,
        renderToSim: welded.renderToSim,
        syncNormals: true,
        disableFrustumCulling: true,
      });
      const nextSyncGroup = createThreeSyncGroup({
        renderer,
        world: nextWorld,
        bindings: [nextBinding],
      });

      nextWorld.on('nanDetected', () => {
        if (!nextWorld.isDisposed) {
          nextCloth.reset();
          firstSimStep = true;
        }
      });
      nextWorld.on('deviceLost', () => {
        webgpuActive = false;
      });

      world = nextWorld;
      cloth = nextCloth;
      backBoardCollider = nextBackCollider;
      pocketCollider = nextPocketCollider;
      binding = nextBinding;
      syncGroup = nextSyncGroup;
      firstSimStep = true;
      webgpuActive = true;
      // Put mesh at world origin because NeDO positions are already in world metric space * 10
      mesh.position.set(0, 0, 0);
      mesh.rotation.set(0, 0, 0);
      mesh.scale.setScalar(A4_SIM_SCALE);
    } catch {
      webgpuActive = false;
    }
  })();

  const applyAnalyticalPaperFlex = (pose: PaperSimPose) => {
    // Same subdivided geometry driven by velocity-reactive paper curl & corner flutter
    mesh.position.set(pose.worldX, pose.worldY, pose.worldZ);
    mesh.rotation.set(pose.rotX, pose.rotY, pose.rotZ);
    mesh.scale.setScalar(pose.scale * A4_SIM_SCALE);

    const posAttr = geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    const airDrag = THREE.MathUtils.clamp(-pose.velY * 0.006, -0.007, 0.009);
    const flutterPhase = pose.elapsed * 3.1;
    // Taper out-of-plane flex smoothly before the lower half of the sheet enters the pocket
    const freeMobility = 1 - THREE.MathUtils.smoothstep(pose.drop, 0.05, 0.42);
    const breeze = (pose.pointerX * 0.0055 + Math.sin(flutterPhase) * 0.0016) * freeMobility;

    for (let i = 0; i < simVertCount; i++) {
      const rx = restPositions[i * 3];
      const ry = restPositions[i * 3 + 1];
      // Normalized 0 at held top edge -> 1 at free bottom edge
      const vNorm = THREE.MathUtils.clamp((A4_SIM_H * 0.5 - ry) / A4_SIM_H, 0, 1);
      const uNorm = rx / (A4_SIM_W * 0.5); // -1..1
      const flexWeight = vNorm * vNorm;

      const cornerCurl =
        (uNorm * uNorm * 0.48 + uNorm * pose.velX * 0.05) *
        flexWeight *
        (0.0042 * freeMobility + Math.abs(airDrag) * 0.45 * freeMobility);
      const wave =
        Math.sin(flutterPhase + uNorm * 1.4 - vNorm * 2.2) *
        0.0014 *
        flexWeight *
        freeMobility;
      const rawBowZ =
        (airDrag * flexWeight * freeMobility) +
        cornerCurl +
        wave +
        breeze * uNorm * flexWeight;

      // Once entering the pocket, clamp forward Z deflection to stay strictly behind the pocket wall
      const maxForwardBow = THREE.MathUtils.lerp(0.012, 0.0008, THREE.MathUtils.smoothstep(pose.drop, 0.08, 0.35));
      const bowZ = THREE.MathUtils.clamp(rawBowZ, -0.009, maxForwardBow);

      arr[i * 3] = rx;
      arr[i * 3 + 1] = ry;
      arr[i * 3 + 2] = restPositions[i * 3 + 2] + bowZ;
    }

    posAttr.needsUpdate = true;
    geometry.computeVertexNormals();
  };

  return {
    mesh,
    isWebGpuSimActive: () => webgpuActive,
    step(dt: number, pose: PaperSimPose) {
      if (disposed) return;

      if (webgpuActive && world && !world.isDisposed && cloth && syncGroup) {
        // When WebGPU NeDO is active, mesh sits at group origin and cloth vertices track world space * 10
        mesh.position.set(0, 0, 0);
        mesh.rotation.set(0, 0, 0);
        mesh.scale.setScalar(A4_SIM_SCALE);

        const opts = firstSimStep ? { teleport: true } : undefined;
        computePinTargetsFromPose(pose);
        cloth.setPinTargets(pinIndices, pinTargets, opts);

        backBoardCollider?.setTransform([0, 0, -0.004], undefined, opts);
        pocketCollider?.setTransform([0, -0.102, 0.004], undefined, opts);

        firstSimStep = false;
        syncGroup.advanceAndSync(Math.min(dt, 0.033));
        return;
      }

      applyAnalyticalPaperFlex(pose);
    },
    dispose() {
      disposed = true;
      webgpuActive = false;
      try {
        syncGroup?.dispose();
        binding?.dispose();
        world?.dispose();
        ownedDevice?.destroy?.();
      } catch {
        // Ignore cleanup errors on already-lost GPU contexts
      }
      ownedDevice = null;
      syncGroup = null;
      binding = null;
      cloth = null;
      backBoardCollider = null;
      pocketCollider = null;
      world = null;
    },
  };
}
