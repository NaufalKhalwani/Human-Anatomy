import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { Html } from "@react-three/drei";
import type { ThreeEvent } from "@react-three/fiber";
import { FALLBACK_STRUCTURES, VALIDATED_STRUCTURE_SLUGS } from "../../data/anatomyCatalog";
import {
  FEMALE_EXPANSION_FALLBACK_STRUCTURES,
  FEMALE_HRA_SLUG_SET,
} from "../../data/modelVariants";

const ALL_VALIDATED_SLUGS = new Set<string>([
  ...VALIDATED_STRUCTURE_SLUGS,
  ...FEMALE_HRA_SLUG_SET,
]);
import {
  fetchCachedChunkBuffer,
  fetchModularManifest,
  resolveEffectiveLod,
  resolveModelUrl,
} from "../../lib/chunkLoader";
import { inspectLoadedAnatomyScene, verifyGlbBinaryHeader } from "../../lib/glbValidator";
import { useAnatomyStore } from "../../store/useAnatomyStore";
import type { LayerId } from "../../types/anatomy";

export interface MeshBoundsEntry {
  center: THREE.Vector3;
  pickPoint: THREE.Vector3;
  size: THREE.Vector3;
}

/**
 * Computes a surface-accurate pick & focus point. For bilateral meshes split across X=0
 * (e.g., biceps-brachii, femur, radius-ulna), selects the centroid of the anatomical left (+X) side,
 * then snaps to the nearest actual triangle centroid on the mesh so raycasting never hits an inter-bone gap.
 */
function computeMeshAnchors(mesh: THREE.Mesh, box: THREE.Box3): MeshBoundsEntry {
  const center = new THREE.Vector3();
  const size = new THREE.Vector3();
  box.getCenter(center);
  box.getSize(size);

  const posAttr = mesh.geometry?.getAttribute("position");
  if (!posAttr || posAttr.count === 0) {
    return { center, pickPoint: center.clone(), size };
  }

  let midlineCount = 0;
  let leftSumX = 0;
  let leftSumY = 0;
  let leftSumZ = 0;
  let leftCount = 0;
  const tmpVec = new THREE.Vector3();

  for (let i = 0; i < posAttr.count; i++) {
    tmpVec.fromBufferAttribute(posAttr, i).applyMatrix4(mesh.matrixWorld);
    const vx = tmpVec.x;
    const vy = tmpVec.y;
    const vz = tmpVec.z;
    if (Math.abs(vx) < 0.005) {
      midlineCount++;
    }
    if (vx > 0.015) {
      leftSumX += vx;
      leftSumY += vy;
      leftSumZ += vz;
      leftCount++;
    }
  }

  // Treat as bilateral if spanning across X=0 with < 8% of vertices in the 1cm midline seam
  const isBilateral =
    midlineCount / Math.max(1, posAttr.count) < 0.08 &&
    box.min.x < -0.04 &&
    box.max.x > 0.04 &&
    leftCount > 0;
  const candidate = isBilateral
    ? new THREE.Vector3(leftSumX / leftCount, leftSumY / leftCount, leftSumZ / leftCount)
    : center.clone();

  // Compute a raycast-verified anterior surface anchor along the exact Focus camera view direction
  const idxAttr = mesh.geometry.getIndex();
  const focusDir = new THREE.Vector3(isBilateral ? 0.35 : 0.24, 0.12, 1).normalize();
  const rayDir = focusDir.clone().negate();
  const raycaster = new THREE.Raycaster();
  const rayOrigin = new THREE.Vector3();

  // First try raycasting directly through candidate (hits solid anterior organs/bones immediately)
  const prevSide =
    mesh.material instanceof THREE.MeshStandardMaterial ? mesh.material.side : THREE.FrontSide;
  if (mesh.material instanceof THREE.MeshStandardMaterial) {
    mesh.material.side = THREE.DoubleSide;
  }

  rayOrigin.copy(candidate).addScaledVector(focusDir, 2.0);
  raycaster.set(rayOrigin, rayDir);
  const directHits = raycaster.intersectObject(mesh, false);
  if (directHits.length > 0) {
    if (mesh.material instanceof THREE.MeshStandardMaterial) {
      mesh.material.side = prevSide;
    }
    return { center, pickPoint: directHits[0].point.clone(), size };
  }

  // Fallback for hollow/curved meshes: snap to closest broad anterior-facing triangle, then verify via raycast
  const bestPoint = candidate.clone();
  let bestScore = Infinity;
  const vA = new THREE.Vector3();
  const vB = new THREE.Vector3();
  const vC = new THREE.Vector3();
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  const cross = new THREE.Vector3();

  if (idxAttr && idxAttr.count >= 3) {
    for (let i = 0; i < idxAttr.count; i += 3) {
      const a = idxAttr.getX(i);
      const b = idxAttr.getX(i + 1);
      const c = idxAttr.getX(i + 2);
      vA.fromBufferAttribute(posAttr, a).applyMatrix4(mesh.matrixWorld);
      vB.fromBufferAttribute(posAttr, b).applyMatrix4(mesh.matrixWorld);
      vC.fromBufferAttribute(posAttr, c).applyMatrix4(mesh.matrixWorld);
      e1.subVectors(vB, vA);
      e2.subVectors(vC, vA);
      cross.crossVectors(e1, e2);
      const doubleArea = cross.length();
      const area = doubleArea * 0.5;
      if (area < 1e-6) continue;
      const nz = Math.abs(cross.z / doubleArea);
      const cx = (vA.x + vB.x + vC.x) / 3;
      const cy = (vA.y + vB.y + vC.y) / 3;
      const cz = (vA.z + vB.z + vC.z) / 3;
      if (isBilateral && cx <= 0.015) continue;
      const dSq =
        (cx - candidate.x) ** 2 + (cy - candidate.y) ** 2 + (cz - candidate.z) ** 2;
      const score = (dSq + 2e-4) / (Math.sqrt(area) * (0.25 + nz));
      if (score < bestScore) {
        bestScore = score;
        bestPoint.set(cx, cy, cz);
      }
    }
  }

  // Re-verify snapped point along Focus ray so pickPoint lies on the front-most surface facing the camera
  rayOrigin.copy(bestPoint).addScaledVector(focusDir, 2.0);
  raycaster.set(rayOrigin, rayDir);
  const verifiedHits = raycaster.intersectObject(mesh, false);
  if (mesh.material instanceof THREE.MeshStandardMaterial) {
    mesh.material.side = prevSide;
  }

  return {
    center,
    pickPoint: verifiedHits.length > 0 ? verifiedHits[0].point.clone() : bestPoint,
    size,
  };
}

function isObjectVisibleInHierarchy(obj: THREE.Object3D): boolean {
  let curr: THREE.Object3D | null = obj;
  while (curr) {
    if (!curr.visible) return false;
    curr = curr.parent;
  }
  return true;
}

function findFirstVisibleSlug(e: ThreeEvent<MouseEvent | PointerEvent>): string | null {
  for (const hit of e.intersections) {
    if (!isObjectVisibleInHierarchy(hit.object)) continue;
    const slug = hit.object.userData?.anatomicalId || hit.object.name;
    if (typeof slug === "string" && ALL_VALIDATED_SLUGS.has(slug)) {
      return slug;
    }
  }
  return null;
}

interface MaterialSnapshot {
  color: THREE.Color;
  emissive: THREE.Color;
  emissiveIntensity: number;
  roughness: number;
  opacity: number;
  transparent: boolean;
}

interface HumanAnatomyModelProps {
  modelUrl: string;
  interactive?: boolean;
  autoRotate?: boolean;
  onBoundsReady?: (boundsMap: Map<string, MeshBoundsEntry>) => void;
  onMeshesReady?: (meshes: THREE.Mesh[]) => void;
  onLoaded?: () => void;
}

const STRUCTURE_META_BY_SLUG = new Map(
  [...FALLBACK_STRUCTURES, ...FEMALE_EXPANSION_FALLBACK_STRUCTURES].map((s) => [s.slug, s])
);
const HIGHLIGHT_COLOR = new THREE.Color("#38BDF8");
const HOVER_COLOR = new THREE.Color("#0284C7");
const PINNED_COLOR = new THREE.Color("#F59E0B");

export function HumanAnatomyModel({
  modelUrl,
  interactive = true,
  autoRotate = false,
  onBoundsReady,
  onMeshesReady,
  onLoaded,
}: HumanAnatomyModelProps) {
  const [sceneGroup, setSceneGroup] = useState<THREE.Group | null>(null);
  const [meshList, setMeshList] = useState<THREE.Mesh[]>([]);
  const [labelAnchors, setLabelAnchors] = useState<Array<{ slug: string; name: string; pos: [number, number, number] }>>([]);

  const groupRef = useRef<THREE.Group>(null);
  const snapshotsRef = useRef<Map<string, MaterialSnapshot>>(new Map());

  const selectedSlug = useAnatomyStore((s) => s.selectedStructureSlug);
  const hoveredSlug = useAnatomyStore((s) => s.hoveredStructureSlug);
  const activeSystems = useAnatomyStore((s) => s.activeSystems);
  const activeLayers = useAnatomyStore((s) => s.activeLayers);
  const hiddenMeshes = useAnatomyStore((s) => s.hiddenMeshes);
  const isolatedMesh = useAnatomyStore((s) => s.isolatedMesh);
  const pinnedMeshes = useAnatomyStore((s) => s.pinnedMeshes);
  const comparePinnedOnly = useAnatomyStore((s) => s.comparePinnedOnly);
  const clippingPlane = useAnatomyStore((s) => s.clippingPlane);
  const lodMode = useAnatomyStore((s) => s.lodMode);
  const xrayMode = useAnatomyStore((s) => s.xrayMode);
  const showLabels = useAnatomyStore((s) => s.showLabels);

  const selectStructure = useAnatomyStore((s) => s.selectStructure);
  const setHoveredStructure = useAnatomyStore((s) => s.setHoveredStructure);
  const setModelValidationReport = useAnatomyStore((s) => s.setModelValidationReport);
  const setModelLoadError = useAnatomyStore((s) => s.setModelLoadError);

  const isModularManifest = modelUrl.endsWith(".json");
  const effectiveLod = resolveEffectiveLod(lodMode, interactive);
  const requestedSystemsKey = useMemo(() => {
    if (!isModularManifest) return "monolithic";
    if (!interactive) return "all";
    return [...activeSystems].sort().join(",");
  }, [isModularManifest, interactive, activeSystems]);

  useEffect(() => {
    let cancelled = false;
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);

    async function loadAndValidate() {
      try {
        let loadedRoot: THREE.Group;
        let totalBytes = 0;

        if (isModularManifest) {
          const manifest = await fetchModularManifest(modelUrl);
          if (cancelled) return;

          const allChunks = manifest.lods[effectiveLod] ?? manifest.lods.desktop;
          const requestedSet =
            requestedSystemsKey === "all"
              ? new Set(manifest.systems)
              : new Set(requestedSystemsKey.split(",").filter(Boolean));
          const chunksToLoad = allChunks.filter((c) => requestedSet.has(c.system));

          const combinedRoot = new THREE.Group();
          combinedRoot.name = `ModularAnatomy_${effectiveLod}`;

          const parsedChunks = await Promise.all(
            chunksToLoad.map(async (chunk) => {
              const buf = await fetchCachedChunkBuffer(chunk.url, chunk.sha256);
              const gltf = await loader.parseAsync(buf.slice(0), "");
              return { chunk, scene: gltf.scene, bytes: buf.byteLength };
            })
          );
          if (cancelled) return;

          for (const item of parsedChunks) {
            totalBytes += item.bytes;
            combinedRoot.add(item.scene);
          }
          loadedRoot = combinedRoot;
        } else {
          const resolvedFallbackUrl = resolveModelUrl(modelUrl);
          const res = await fetch(resolvedFallbackUrl);
          if (!res.ok) {
            throw new Error(`Model fetch failed with HTTP ${res.status} (${resolvedFallbackUrl})`);
          }
          const buffer = await res.arrayBuffer();
          const headerCheck = verifyGlbBinaryHeader(buffer);
          if (!headerCheck.valid) {
            throw new Error(headerCheck.reason || "Invalid GLB binary header");
          }

          const gltf = await loader.parseAsync(buffer, "");
          if (cancelled) return;
          loadedRoot = gltf.scene;
          totalBytes = buffer.byteLength;
        }

        loadedRoot.updateMatrixWorld(true);

        const meshes: THREE.Mesh[] = [];
        const snapshots = new Map<string, MaterialSnapshot>();
        const boundsMap = new Map<string, MeshBoundsEntry>();
        const anchors: Array<{ slug: string; name: string; pos: [number, number, number] }> = [];

        loadedRoot.traverse((obj) => {
          if (!(obj instanceof THREE.Mesh)) return;
          const slug =
            (typeof obj.userData?.anatomicalId === "string" && obj.userData.anatomicalId) ||
            obj.name;
          if (!slug) return;

          // Clone material once so selection/hover/X-ray never mutates the shared asset material
          if (obj.material instanceof THREE.MeshStandardMaterial) {
            const cloned = obj.material.clone();
            cloned.side = THREE.DoubleSide;
            obj.material = cloned;
            snapshots.set(slug, {
              color: cloned.color.clone(),
              emissive: cloned.emissive.clone(),
              emissiveIntensity: cloned.emissiveIntensity,
              roughness: cloned.roughness,
              opacity: cloned.opacity,
              transparent: cloned.transparent,
            });
          }

          obj.userData.anatomicalId = slug;

          const box = new THREE.Box3().setFromObject(obj);
          const anchorEntry = computeMeshAnchors(obj, box);
          boundsMap.set(slug, anchorEntry);

          const meta = STRUCTURE_META_BY_SLUG.get(slug);
          if (meta) {
            anchors.push({
              slug,
              name: meta.name,
              pos: [anchorEntry.pickPoint.x, anchorEntry.pickPoint.y, anchorEntry.pickPoint.z],
            });
          }
          meshes.push(obj);
        });

        const summary = inspectLoadedAnatomyScene(
          loadedRoot,
          ALL_VALIDATED_SLUGS,
          isModularManifest ? `${modelUrl}?lod=${effectiveLod}` : modelUrl,
          totalBytes
        );

        snapshotsRef.current = snapshots;
        setMeshList(meshes);
        setLabelAnchors(anchors);
        setSceneGroup(loadedRoot);
        setModelValidationReport(summary);
        onBoundsReady?.(boundsMap);
        onMeshesReady?.(meshes);
        onLoaded?.();
      } catch (err) {
        if (cancelled) return;
        const message = err instanceof Error ? err.message : "Failed to load 3D anatomy asset";
        setModelLoadError(message);
      }
    }

    loadAndValidate();

    return () => {
      cancelled = true;
    };
  }, [
    modelUrl,
    isModularManifest,
    effectiveLod,
    requestedSystemsKey,
    onBoundsReady,
    onMeshesReady,
    onLoaded,
    setModelLoadError,
    setModelValidationReport,
  ]);

  // Dispose cloned GPU resources cleanly on unmount
  useEffect(() => {
    return () => {
      if (!sceneGroup) return;
      sceneGroup.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry?.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material?.dispose();
          }
        }
      });
    };
  }, [sceneGroup]);

  // Synchronize visibility, highlight, hover, multi-pin comparison, clipping planes, and X-Ray
  useEffect(() => {
    const activeClipPlanes: THREE.Plane[] = [];
    if (interactive && clippingPlane.axis !== "none") {
      const sign = clippingPlane.inverted ? 1 : -1;
      if (clippingPlane.axis === "sagittal") {
        activeClipPlanes.push(new THREE.Plane(new THREE.Vector3(sign, 0, 0), -sign * clippingPlane.offset));
      } else if (clippingPlane.axis === "coronal") {
        activeClipPlanes.push(new THREE.Plane(new THREE.Vector3(0, 0, sign), -sign * clippingPlane.offset));
      } else if (clippingPlane.axis === "axial") {
        activeClipPlanes.push(new THREE.Plane(new THREE.Vector3(0, sign, 0), -sign * clippingPlane.offset));
      }
    }

    const usePinnedFilter = interactive && comparePinnedOnly && pinnedMeshes.length > 0;

    for (const mesh of meshList) {
      const slug = String(mesh.userData.anatomicalId || mesh.name);
      const meta = STRUCTURE_META_BY_SLUG.get(slug);
      const systemSlug = String(mesh.userData.systemSlug || meta?.system?.slug || "");
      const layer = String(mesh.userData.layer || meta?.layer || "") as LayerId;

      let visible = true;
      if (isolatedMesh) {
        visible = slug === isolatedMesh;
      } else if (usePinnedFilter) {
        visible = pinnedMeshes.includes(slug);
      } else {
        if (systemSlug && !activeSystems.includes(systemSlug)) visible = false;
        if (layer && !activeLayers.includes(layer)) visible = false;
        if (hiddenMeshes.includes(slug)) visible = false;
      }

      mesh.visible = visible;
      // Assign hidden meshes to layer 1 so Three.js Raycaster skips them completely
      mesh.layers.set(visible ? 0 : 1);

      const mat = mesh.material;
      const snap = snapshotsRef.current.get(slug);
      if (!(mat instanceof THREE.MeshStandardMaterial) || !snap) continue;

      mat.clippingPlanes = activeClipPlanes;

      const isSelected = interactive && selectedSlug === slug;
      const isHovered = interactive && hoveredSlug === slug;
      const isPinned = interactive && pinnedMeshes.includes(slug);

      if (isSelected) {
        mat.color.copy(snap.color).lerp(HIGHLIGHT_COLOR, 0.38);
        mat.emissive.copy(HIGHLIGHT_COLOR);
        mat.emissiveIntensity = 0.45;
        mat.opacity = 1.0;
        mat.transparent = false;
        mat.depthWrite = true;
      } else if (isHovered) {
        mat.color.copy(snap.color).lerp(HOVER_COLOR, 0.25);
        mat.emissive.copy(HOVER_COLOR);
        mat.emissiveIntensity = 0.25;
        mat.opacity = 1.0;
        mat.transparent = false;
        mat.depthWrite = true;
      } else if (isPinned) {
        mat.color.copy(snap.color).lerp(PINNED_COLOR, 0.22);
        mat.emissive.copy(PINNED_COLOR);
        mat.emissiveIntensity = 0.16;
        mat.opacity = 1.0;
        mat.transparent = false;
        mat.depthWrite = true;
      } else if (interactive && xrayMode && !isolatedMesh && !usePinnedFilter) {
        mat.color.copy(snap.color);
        mat.emissive.copy(snap.emissive);
        mat.emissiveIntensity = snap.emissiveIntensity;
        mat.opacity = 0.18;
        mat.transparent = true;
        mat.depthWrite = false;
      } else {
        mat.color.copy(snap.color);
        mat.emissive.copy(snap.emissive);
        mat.emissiveIntensity = snap.emissiveIntensity;
        mat.opacity = snap.opacity;
        mat.transparent = snap.transparent;
        mat.depthWrite = true;
      }

      mat.needsUpdate = true;
    }
  }, [
    meshList,
    selectedSlug,
    hoveredSlug,
    activeSystems,
    activeLayers,
    hiddenMeshes,
    isolatedMesh,
    pinnedMeshes,
    comparePinnedOnly,
    clippingPlane,
    xrayMode,
    interactive,
  ]);

  // Subtle idle rotation strictly for homepage hero preview (respects reduced motion)
  useEffect(() => {
    if (!autoRotate || !groupRef.current) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }
    let rafId = 0;
    const tick = () => {
      if (groupRef.current) {
        groupRef.current.rotation.y += 0.003;
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [autoRotate]);

  const visibleLabels = useMemo(() => {
    if (!interactive || !showLabels) return [];
    return labelAnchors.filter((anchor) => {
      if (isolatedMesh) return anchor.slug === isolatedMesh;
      const meta = STRUCTURE_META_BY_SLUG.get(anchor.slug);
      if (!meta) return false;
      const sysSlug = meta.system?.slug ?? "";
      return (
        activeSystems.includes(sysSlug) &&
        activeLayers.includes(meta.layer as LayerId) &&
        !hiddenMeshes.includes(anchor.slug)
      );
    });
  }, [interactive, showLabels, labelAnchors, isolatedMesh, activeSystems, activeLayers, hiddenMeshes]);

  if (!sceneGroup) return null;

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    if (!interactive) return;
    e.stopPropagation();
    const slug = findFirstVisibleSlug(e);
    if (slug) {
      selectStructure(slug);
    } else {
      selectStructure(null);
    }
  };

  const handlePointerOver = (e: ThreeEvent<PointerEvent>) => {
    if (!interactive) return;
    e.stopPropagation();
    const slug = findFirstVisibleSlug(e);
    if (slug) {
      document.body.style.cursor = "pointer";
      setHoveredStructure(slug);
    } else {
      document.body.style.cursor = "default";
      setHoveredStructure(null);
    }
  };

  const handlePointerOut = () => {
    if (!interactive) return;
    document.body.style.cursor = "default";
    setHoveredStructure(null);
  };

  return (
    <group ref={groupRef}>
      <primitive
        object={sceneGroup}
        onClick={handleClick}
        onPointerOver={handlePointerOver}
        onPointerOut={handlePointerOut}
      />
      {visibleLabels.map((lbl) => {
        const isSelected = selectedSlug === lbl.slug;
        return (
          <Html key={lbl.slug} position={lbl.pos} center distanceFactor={2.6} zIndexRange={[10, 0]}>
            <button
              type="button"
              onClick={() => selectStructure(lbl.slug)}
              className={`whitespace-nowrap rounded px-1.5 py-0.5 text-[10px] font-medium shadow-sm transition-colors border ${
                isSelected
                  ? "border-[var(--accent-primary)] bg-[var(--accent-primary)] text-slate-950"
                  : "border-[var(--border-strong)] bg-[var(--bg-primary)]/90 text-[var(--text-primary)] hover:border-[var(--accent-primary)]"
              }`}
            >
              {lbl.name.split(" (")[0]}
            </button>
          </Html>
        );
      })}
    </group>
  );
}
