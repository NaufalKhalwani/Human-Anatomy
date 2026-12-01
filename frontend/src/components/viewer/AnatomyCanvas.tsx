import { useCallback, useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Grid, OrbitControls } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { FALLBACK_STRUCTURES } from "../../data/anatomyCatalog";
import {
  FEMALE_REPRODUCTIVE_FALLBACK_STRUCTURES,
  MODEL_VARIANTS,
} from "../../data/modelVariants";
import { useAnatomyStore } from "../../store/useAnatomyStore";
import { getCachedChunkCount, resolveEffectiveLod } from "../../lib/chunkLoader";
import { HumanAnatomyModel, type MeshBoundsEntry } from "./HumanAnatomyModel";
import { OrientationCompass, type CameraOrientationAngles } from "./OrientationCompass";
import { ViewerErrorBoundary } from "./ViewerErrorBoundary";

const MODEL_BASE_URL = import.meta.env.VITE_MODEL_BASE_URL?.replace(/\/$/, "") || "/models";
const MODULAR_MANIFEST_URL = `${MODEL_BASE_URL}/chunks/manifest.json`;
const PHASE2_MODEL_URL = `${MODEL_BASE_URL}/human-anatomy-phase2.glb`;
const PROTOTYPE_MODEL_URL = `${MODEL_BASE_URL}/human-anatomy-mvp.glb`;

function resolveSafeModelUrl(): string {
  if (typeof window === "undefined") return MODULAR_MANIFEST_URL;
  const params = new URLSearchParams(window.location.search);
  const override = params.get("modelUrl");
  if (override && override.startsWith("/") && !override.startsWith("//")) {
    return override;
  }
  const modelParam = params.get("model");
  if (modelParam === "prototype") {
    return PROTOTYPE_MODEL_URL;
  }
  if (modelParam === "phase2") {
    return PHASE2_MODEL_URL;
  }
  return MODULAR_MANIFEST_URL;
}

declare global {
  interface Window {
    __ANATOMY_DIAGNOSTICS__?: {
      getLoadedMeshes: () => Array<{
        slug: string;
        visible: boolean;
        emissiveIntensity: number;
        emissiveHex: string;
        opacity: number;
        transparent: boolean;
        colorHex: string;
      }>;
      projectMeshToScreen: (
        slug: string
      ) => { x: number; y: number; inFront: boolean; width: number; height: number } | null;
      getCameraState: () => {
        position: [number, number, number];
        target: [number, number, number];
      };
      getRendererInfo: () => { renderer: string; vendor: string };
      getSpatialState: () => {
        clippingAxis: string;
        clippingOffset: number;
        clippingInverted: boolean;
        pinnedMeshes: string[];
        comparePinnedOnly: boolean;
        peelDepth: number;
        visibleMeshCount: number;
      };
      getChunkTelemetry: () => {
        activeLod: string;
        lodMode: string;
        cachedChunkCount: number;
        loadedMeshCount: number;
        totalTriangles: number;
        totalBytes: number;
      };
      getTourState: () => {
        activeTourSlug: string | null;
        activeTourStepIndex: number;
        tourAutoPlaying: boolean;
        selectedStructureSlug: string | null;
        isolatedMesh: string | null;
        xrayMode: boolean;
      };
      getVariantState: () => {
        modelVariant: string;
        modelUrl: string;
        loadedMeshCount: number;
        verifiedMeshSlugs: string[];
        activeLod: string;
        totalTriangles: number;
        totalBytes: number;
        selectedStructureSlug: string | null;
        isolatedMesh: string | null;
      };
    };
  }
}

const DEFAULT_TARGET = new THREE.Vector3(0, 0.92, 0);
const CAMERA_PRESETS: Record<string, THREE.Vector3> = {
  reset: new THREE.Vector3(0, 1.04, 2.45),
  front: new THREE.Vector3(0, 1.0, 2.35),
  back: new THREE.Vector3(0, 1.0, -2.35),
  left: new THREE.Vector3(2.35, 1.0, 0),
  right: new THREE.Vector3(-2.35, 1.0, 0),
};

interface CameraRigProps {
  boundsMapRef: React.RefObject<Map<string, MeshBoundsEntry>>;
  meshesRef: React.RefObject<THREE.Mesh[]>;
  boundsVersion: number;
  onOrientationChange?: (angles: CameraOrientationAngles) => void;
}

function CameraRig({
  boundsMapRef,
  meshesRef,
  boundsVersion,
  onOrientationChange,
}: CameraRigProps) {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera, gl } = useThree();
  const lastOrientationRef = useRef<CameraOrientationAngles>({ azimuthDeg: 0, elevationDeg: 0 });
  const tmpOffsetRef = useRef(new THREE.Vector3());

  const cameraView = useAnatomyStore((s) => s.cameraView);
  const cameraTrigger = useAnatomyStore((s) => s.cameraTrigger);
  const selectedSlug = useAnatomyStore((s) => s.selectedStructureSlug);

  const desiredPos = useRef(new THREE.Vector3(0, 1.04, 2.45));
  const desiredTarget = useRef(new THREE.Vector3(0, 0.92, 0));
  const isAnimating = useRef(false);

  useEffect(() => {
    window.__ANATOMY_DIAGNOSTICS__ = {
      getLoadedMeshes: () =>
        meshesRef.current.map((mesh) => {
          const mat = mesh.material as THREE.MeshStandardMaterial;
          return {
            slug: String(mesh.userData.anatomicalId || mesh.name),
            visible: mesh.visible,
            emissiveIntensity: mat?.emissiveIntensity ?? 0,
            emissiveHex: mat?.emissive ? `#${mat.emissive.getHexString()}` : "#000000",
            opacity: mat?.opacity ?? 1,
            transparent: Boolean(mat?.transparent),
            colorHex: mat?.color ? `#${mat.color.getHexString()}` : "",
          };
        }),
      projectMeshToScreen: (slug: string) => {
        const entry = boundsMapRef.current.get(slug);
        if (!entry) return null;
        camera.updateMatrixWorld();
        const projected = entry.pickPoint.clone().project(camera);
        const rect = gl.domElement.getBoundingClientRect();
        return {
          x: rect.left + ((projected.x + 1) * 0.5) * rect.width,
          y: rect.top + ((-projected.y + 1) * 0.5) * rect.height,
          inFront: projected.z >= -1 && projected.z <= 1,
          width: rect.width,
          height: rect.height,
        };
      },
      getCameraState: () => ({
        position: [camera.position.x, camera.position.y, camera.position.z],
        target: controlsRef.current
          ? [
              controlsRef.current.target.x,
              controlsRef.current.target.y,
              controlsRef.current.target.z,
            ]
          : [0, 0.92, 0],
      }),
      getRendererInfo: () => {
        const ctx = gl.getContext();
        const dbg = ctx.getExtension("WEBGL_debug_renderer_info");
        return {
          renderer: dbg
            ? String(ctx.getParameter(dbg.UNMASKED_RENDERER_WEBGL))
            : String(ctx.getParameter(ctx.RENDERER)),
          vendor: dbg
            ? String(ctx.getParameter(dbg.UNMASKED_VENDOR_WEBGL))
            : String(ctx.getParameter(ctx.VENDOR)),
        };
      },
      getSpatialState: () => {
        const st = useAnatomyStore.getState();
        return {
          clippingAxis: st.clippingPlane.axis,
          clippingOffset: st.clippingPlane.offset,
          clippingInverted: st.clippingPlane.inverted,
          pinnedMeshes: st.pinnedMeshes,
          comparePinnedOnly: st.comparePinnedOnly,
          peelDepth: st.peelDepth,
          visibleMeshCount: meshesRef.current.filter((m) => m.visible).length,
        };
      },
      getChunkTelemetry: () => {
        const st = useAnatomyStore.getState();
        const report = st.modelValidationReport;
        return {
          activeLod: resolveEffectiveLod(st.lodMode, true),
          lodMode: st.lodMode,
          cachedChunkCount: getCachedChunkCount(),
          loadedMeshCount: meshesRef.current.length,
          totalTriangles: report?.totalTriangles ?? 0,
          totalBytes: report?.fileSizeBytes ?? 0,
        };
      },
      getTourState: () => {
        const st = useAnatomyStore.getState();
        return {
          activeTourSlug: st.activeTourSlug,
          activeTourStepIndex: st.activeTourStepIndex,
          tourAutoPlaying: st.tourAutoPlaying,
          selectedStructureSlug: st.selectedStructureSlug,
          isolatedMesh: st.isolatedMesh,
          xrayMode: st.xrayMode,
        };
      },
      getVariantState: () => {
        const st = useAnatomyStore.getState();
        const report = st.modelValidationReport;
        return {
          modelVariant: st.modelVariant,
          modelUrl: report?.modelUrl ?? "",
          loadedMeshCount: meshesRef.current.length,
          verifiedMeshSlugs: report?.verifiedIds ?? [],
          activeLod: resolveEffectiveLod(st.lodMode, true),
          totalTriangles: report?.totalTriangles ?? 0,
          totalBytes: report?.fileSizeBytes ?? 0,
          selectedStructureSlug: st.selectedStructureSlug,
          isolatedMesh: st.isolatedMesh,
        };
      },
    };
    return () => {
      delete window.__ANATOMY_DIAGNOSTICS__;
    };
  }, [boundsMapRef, meshesRef, camera, gl]);

  useEffect(() => {
    if (cameraTrigger === 0 && cameraView === "reset") return;

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    if (cameraView === "focus") {
      if (!selectedSlug) return;
      const entry = boundsMapRef.current.get(selectedSlug);
      if (entry) {
        const maxDim = Math.max(entry.size.x, entry.size.y, entry.size.z, 0.14);
        const isBilateral = !entry.pickPoint.equals(entry.center);
        const targetPt = isBilateral ? entry.pickPoint : entry.center;
        const distance = isBilateral
          ? Math.min(Math.max(entry.size.y * 1.9, 0.55), 1.45)
          : Math.min(Math.max(maxDim * 2.5, 0.45), 1.9);
        const offsetDir = new THREE.Vector3(isBilateral ? 0.35 : 0.24, 0.12, 1).normalize();
        desiredTarget.current.copy(targetPt);
        desiredPos.current.copy(targetPt).addScaledVector(offsetDir, distance);
        if (prefersReducedMotion && controlsRef.current) {
          camera.position.copy(desiredPos.current);
          controlsRef.current.target.copy(desiredTarget.current);
          controlsRef.current.update();
          isAnimating.current = false;
        } else {
          isAnimating.current = true;
        }
        return;
      }
    }

    const preset = CAMERA_PRESETS[cameraView] || CAMERA_PRESETS.reset;
    desiredPos.current.copy(preset);
    desiredTarget.current.copy(DEFAULT_TARGET);
    if (prefersReducedMotion && controlsRef.current) {
      camera.position.copy(desiredPos.current);
      controlsRef.current.target.copy(desiredTarget.current);
      controlsRef.current.update();
      isAnimating.current = false;
    } else {
      isAnimating.current = true;
    }
  }, [cameraView, cameraTrigger, selectedSlug, boundsMapRef, boundsVersion, camera]);

  useFrame((_, delta) => {
    if (isAnimating.current && controlsRef.current) {
      const alpha = Math.min(1, delta * 6.5);
      camera.position.lerp(desiredPos.current, alpha);
      controlsRef.current.target.lerp(desiredTarget.current, alpha);
      controlsRef.current.update();

      if (
        camera.position.distanceTo(desiredPos.current) < 0.008 &&
        controlsRef.current.target.distanceTo(desiredTarget.current) < 0.008
      ) {
        isAnimating.current = false;
      }
    }

    if (onOrientationChange && controlsRef.current) {
      const offset = tmpOffsetRef.current.subVectors(camera.position, controlsRef.current.target);
      const horiz = Math.hypot(offset.x, offset.z);
      const azimuthDeg = Math.round(Math.atan2(offset.x, offset.z) * (180 / Math.PI));
      const elevationDeg = Math.round(Math.atan2(offset.y, Math.max(0.0001, horiz)) * (180 / Math.PI));
      const prev = lastOrientationRef.current;
      if (Math.abs(azimuthDeg - prev.azimuthDeg) >= 2 || Math.abs(elevationDeg - prev.elevationDeg) >= 2) {
        lastOrientationRef.current = { azimuthDeg, elevationDeg };
        onOrientationChange({ azimuthDeg, elevationDeg });
      }
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.07}
      minDistance={0.35}
      maxDistance={4.8}
      target={[0, 0.92, 0]}
      onStart={() => {
        isAnimating.current = false;
        if (useAnatomyStore.getState().tourAutoPlaying) {
          useAnatomyStore.getState().setTourAutoPlaying(false);
        }
      }}
    />
  );
}

const STRUCTURE_LOOKUP = new Map(
  [...FALLBACK_STRUCTURES, ...FEMALE_REPRODUCTIVE_FALLBACK_STRUCTURES].map((s) => [s.slug, s])
);

interface AnatomyCanvasProps {
  interactive?: boolean;
  autoRotate?: boolean;
  heightClass?: string;
  hideHoverTooltip?: boolean;
  stageTone?: "theme" | "specimen";
}

export function AnatomyCanvas({
  interactive = true,
  autoRotate = false,
  heightClass = "h-full w-full",
  hideHoverTooltip = false,
  stageTone = "theme",
}: AnatomyCanvasProps) {
  const [isLoading, setIsLoading] = useState(true);
  const [resetKey, setResetKey] = useState(0);
  const [boundsVersion, setBoundsVersion] = useState(0);
  const [orientation, setOrientation] = useState<CameraOrientationAngles>({
    azimuthDeg: 0,
    elevationDeg: 3,
  });
  const boundsMapRef = useRef<Map<string, MeshBoundsEntry>>(new Map());
  const meshesRef = useRef<THREE.Mesh[]>([]);
  const modelVariant = useAnatomyStore((s) => s.modelVariant);
  const baseModelUrl = resolveSafeModelUrl();
  const activeModelUrl = baseModelUrl.endsWith("/chunks/manifest.json")
    ? MODEL_VARIANTS[modelVariant].manifestUrl
    : baseModelUrl;

  const theme = useAnatomyStore((s) => s.theme);
  const hoveredSlug = useAnatomyStore((s) => s.hoveredStructureSlug);
  const modelLoadError = useAnatomyStore((s) => s.modelLoadError);
  const setModelLoadError = useAnatomyStore((s) => s.setModelLoadError);
  const selectStructure = useAnatomyStore((s) => s.selectStructure);

  const hoveredMeta = hoveredSlug ? STRUCTURE_LOOKUP.get(hoveredSlug) : null;

  const handleBoundsReady = useCallback((map: Map<string, MeshBoundsEntry>) => {
    boundsMapRef.current = map;
    setBoundsVersion((v) => v + 1);
  }, []);

  const handleMeshesReady = useCallback((meshes: THREE.Mesh[]) => {
    meshesRef.current = meshes;
  }, []);

  const handleLoaded = useCallback(() => {
    setIsLoading(false);
  }, []);

  const isSpecimenStage = stageTone === "specimen";
  const canvasBg = isSpecimenStage ? "#0F1216" : theme === "dark" ? "#0B0E13" : "#EFEDE6";
  const gridCell = isSpecimenStage ? "#242A34" : theme === "dark" ? "#19202B" : "#D8D5CA";
  const gridSection = isSpecimenStage ? "#313946" : theme === "dark" ? "#273142" : "#BEB9AA";

  return (
    <div
      className={`relative ${heightClass} overflow-hidden ${
        isSpecimenStage ? "bg-transparent" : "bg-[var(--canvas-bg)]"
      } select-none`}
    >
      <ViewerErrorBoundary
        key={resetKey}
        onReset={() => {
          setModelLoadError(null);
          setIsLoading(true);
          setResetKey((k) => k + 1);
        }}
      >
        <Canvas
          dpr={[1, 1.75]}
          gl={{ alpha: isSpecimenStage, localClippingEnabled: true }}
          camera={{ position: [0, 1.04, 2.45], fov: 42, near: 0.05, far: 30 }}
          onPointerMissed={() => {
            if (interactive) selectStructure(null);
          }}
        >
          {!isSpecimenStage ? <color attach="background" args={[canvasBg]} /> : null}

          {/* Studio medical lighting calibrated for both dark and light laboratory themes */}
          <ambientLight intensity={theme === "dark" || isSpecimenStage ? 0.68 : 0.8} />
          <hemisphereLight args={["#E0F2FE", "#1E293B", 0.7]} />
          <directionalLight position={[2.6, 4.2, 3.2]} intensity={1.45} />
          <directionalLight position={[-2.4, 2.2, -2.5]} intensity={0.65} color="#BAE6FD" />
          <directionalLight position={[0, -1.5, 1.5]} intensity={0.25} />

          <HumanAnatomyModel
            modelUrl={activeModelUrl}
            interactive={interactive}
            autoRotate={autoRotate}
            onBoundsReady={handleBoundsReady}
            onMeshesReady={handleMeshesReady}
            onLoaded={handleLoaded}
          />

          <Grid
            position={[0, 0.02, 0]}
            args={[6, 6]}
            cellSize={0.25}
            cellThickness={0.5}
            cellColor={gridCell}
            sectionSize={1}
            sectionThickness={1}
            sectionColor={gridSection}
            fadeDistance={6.5}
            fadeStrength={1.2}
          />

          {interactive ? (
            <CameraRig
              boundsMapRef={boundsMapRef}
              meshesRef={meshesRef}
              boundsVersion={boundsVersion}
              onOrientationChange={setOrientation}
            />
          ) : (
            <OrbitControls enableZoom={false} enablePan={false} target={[0, 0.94, 0]} />
          )}
        </Canvas>
      </ViewerErrorBoundary>

      {isLoading && !modelLoadError && (
        <div
          className={`pointer-events-none absolute inset-0 flex items-center justify-center ${
            isSpecimenStage ? "bg-[#0F1216]/90" : "bg-[var(--canvas-bg)]/85"
          }`}
        >
          <div
            className={`rounded-md border px-4 py-3 text-center ${
              isSpecimenStage
                ? "border-white/15 bg-[#141820] text-[#F7F6F2]"
                : "border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
            }`}
          >
            <div className="mx-auto mb-2 h-5 w-5 animate-spin rounded-full border-2 border-[var(--accent)] border-t-transparent" />
            <p className="text-xs font-medium">
              Loading Validated 3D Anatomy Model
            </p>
            <p
              className={`font-mono-tech mt-0.5 text-[11px] ${
                isSpecimenStage ? "text-[#9BA3AF]" : "text-[var(--text-muted)]"
              }`}
            >
              {MODEL_VARIANTS[modelVariant].sourceName} • {MODEL_VARIANTS[modelVariant].subjectLabel}
            </p>
          </div>
        </div>
      )}

      {modelLoadError && (
        <div className="absolute inset-0 flex items-center justify-center bg-[var(--canvas-bg)]/95 p-6 text-center">
          <div className="max-w-sm rounded border border-red-500/40 bg-[var(--bg-surface)] p-5">
            <p className="text-sm font-semibold text-[var(--text-primary)]">
              3D Model Asset Unavailable
            </p>
            <p className="mt-1.5 text-xs text-[var(--text-secondary)]">{modelLoadError}</p>
            <button
              type="button"
              onClick={() => {
                setModelLoadError(null);
                setIsLoading(true);
                setResetKey((k) => k + 1);
              }}
              className="mt-3 rounded bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-medium text-slate-950"
            >
              Retry Asset Load
            </button>
          </div>
        </div>
      )}

      {interactive && !hideHoverTooltip && (
        <div className="pointer-events-none absolute bottom-16 left-3 z-20">
          <OrientationCompass orientation={orientation} />
        </div>
      )}

      {interactive && hoveredMeta && !hideHoverTooltip && (
        <div className="pointer-events-none absolute left-4 top-4 z-20 rounded border border-[var(--border-strong)] bg-[var(--bg-surface)]/95 px-3 py-2 shadow-sm">
          <p className="text-xs font-semibold text-[var(--text-primary)]">{hoveredMeta.name}</p>
          <p className="font-mono-tech text-[11px] italic text-[var(--accent-primary)]">
            {hoveredMeta.latin_name}
          </p>
          <p className="mt-0.5 text-[10px] text-[var(--text-muted)]">
            {hoveredMeta.system?.name} • Click to inspect
          </p>
        </div>
      )}
    </div>
  );
}
