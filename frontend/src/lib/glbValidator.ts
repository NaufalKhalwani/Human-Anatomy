import * as THREE from "three";
import type { ModelValidationSummary, ValidatedMeshInfo } from "../types/anatomy";

/**
 * Validates that an ArrayBuffer begins with the glTF 2.0 binary magic header ("glTF")
 * and version 2, preventing corrupt HTML/404 responses from entering GLTFLoader.
 */
export function verifyGlbBinaryHeader(buffer: ArrayBuffer): {
  valid: boolean;
  version: number;
  declaredLength: number;
  reason?: string;
} {
  if (buffer.byteLength < 20) {
    return { valid: false, version: 0, declaredLength: 0, reason: "Payload shorter than 20-byte GLB header" };
  }
  const view = new DataView(buffer);
  const magic = view.getUint32(0, true);
  const version = view.getUint32(4, true);
  const declaredLength = view.getUint32(8, true);

  if (magic !== 0x46546c67) {
    return {
      valid: false,
      version,
      declaredLength,
      reason: `Invalid GLB magic bytes (expected 0x46546c67, got 0x${magic.toString(16)})`,
    };
  }
  if (version !== 2) {
    return { valid: false, version, declaredLength, reason: `Unsupported glTF version ${version}` };
  }
  if (declaredLength !== buffer.byteLength) {
    return {
      valid: false,
      version,
      declaredLength,
      reason: `GLB length mismatch (${declaredLength} declared vs ${buffer.byteLength} received)`,
    };
  }
  return { valid: true, version, declaredLength };
}

/**
 * Traverses a loaded Three.js scene graph, verifies each mesh node against the known
 * validated structure identifiers, and builds a runtime validation summary.
 */
export function inspectLoadedAnatomyScene(
  root: THREE.Object3D,
  knownStructureIds: Set<string>,
  modelUrl: string,
  fileSizeBytes: number
): ModelValidationSummary {
  const meshes: ValidatedMeshInfo[] = [];
  const verifiedIds: string[] = [];
  const unmappedMeshIds: string[] = [];
  let totalVertices = 0;
  let totalTriangles = 0;

  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    const id =
      (typeof obj.userData?.anatomicalId === "string" && obj.userData.anatomicalId) ||
      obj.name;
    if (!id) return;

    const posAttr = obj.geometry?.getAttribute("position");
    const vertexCount = posAttr ? posAttr.count : 0;
    const indexAttr = obj.geometry?.getIndex();
    const triangleCount = indexAttr
      ? Math.floor(indexAttr.count / 3)
      : Math.floor(vertexCount / 3);

    totalVertices += vertexCount;
    totalTriangles += triangleCount;

    meshes.push({
      meshIdentifier: id,
      systemSlug: String(obj.userData?.systemSlug ?? "unknown"),
      layer: String(obj.userData?.layer ?? "unknown"),
      vertexCount,
      triangleCount,
    });

    if (knownStructureIds.has(id)) {
      verifiedIds.push(id);
    } else {
      unmappedMeshIds.push(id);
    }
  });

  return {
    modelUrl,
    validHeader: true,
    fileSizeBytes,
    meshCount: meshes.length,
    verifiedIds,
    unmappedMeshIds,
    totalVertices,
    totalTriangles,
    meshes,
  };
}
