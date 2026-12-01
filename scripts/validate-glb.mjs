import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");
const MODEL_PATH = path.join(ROOT_DIR, "assets", "3d-models", "human-anatomy-mvp.glb");
const REPORT_PATH = path.join(ROOT_DIR, "assets", "3d-models", "validation-report.json");

const EXPECTED_MESH_COUNT = 29;

function validateGLB(filePath) {
  if (!fs.existsSync(filePath)) {
    throw new Error(`GLB asset not found at ${filePath}`);
  }

  const buffer = fs.readFileSync(filePath);
  if (buffer.length < 20) {
    throw new Error("File too small to be a valid GLB container");
  }

  const magic = buffer.readUInt32LE(0);
  const version = buffer.readUInt32LE(4);
  const declaredLength = buffer.readUInt32LE(8);

  if (magic !== 0x46546c67) {
    throw new Error(`Invalid GLB magic header: 0x${magic.toString(16)}`);
  }
  if (version !== 2) {
    throw new Error(`Unsupported glTF version: ${version}`);
  }
  if (declaredLength !== buffer.length) {
    throw new Error(`GLB length mismatch: declared ${declaredLength}, actual ${buffer.length}`);
  }

  const jsonLength = buffer.readUInt32LE(12);
  const jsonType = buffer.readUInt32LE(16);
  if (jsonType !== 0x4e4f534a) {
    throw new Error(`Expected JSON chunk first, got 0x${jsonType.toString(16)}`);
  }

  const jsonRaw = buffer.subarray(20, 20 + jsonLength).toString("utf8");
  const gltf = JSON.parse(jsonRaw);

  const binOffset = 20 + jsonLength;
  const binLength = buffer.readUInt32LE(binOffset);
  const binType = buffer.readUInt32LE(binOffset + 4);
  if (binType !== 0x004e4942) {
    throw new Error(`Expected BIN chunk second, got 0x${binType.toString(16)}`);
  }

  if (!Array.isArray(gltf.meshes) || gltf.meshes.length < 25) {
    throw new Error(`Single merged or incomplete mesh detected: count=${gltf.meshes?.length ?? 0}`);
  }
  if (gltf.meshes.length !== EXPECTED_MESH_COUNT) {
    throw new Error(`Expected ${EXPECTED_MESH_COUNT} anatomical meshes, found ${gltf.meshes.length}`);
  }

  const seenIds = new Set();
  const meshReport = [];
  let totalVertices = 0;
  let totalTriangles = 0;

  for (const node of gltf.nodes ?? []) {
    if (typeof node.mesh !== "number") continue;
    const mesh = gltf.meshes[node.mesh];
    const id = node.extras?.anatomicalId || node.name;
    if (!id || seenIds.has(id)) {
      throw new Error(`Duplicate or missing anatomical mesh identifier: ${id}`);
    }
    seenIds.add(id);

    let meshVerts = 0;
    let meshTris = 0;
    let bboxMin = [Infinity, Infinity, Infinity];
    let bboxMax = [-Infinity, -Infinity, -Infinity];

    for (const prim of mesh.primitives) {
      if (typeof prim.attributes?.POSITION !== "number") {
        throw new Error(`Mesh ${id} missing POSITION accessor`);
      }
      if (typeof prim.attributes?.NORMAL !== "number") {
        throw new Error(`Mesh ${id} missing NORMAL accessor`);
      }
      if (typeof prim.material !== "number") {
        throw new Error(`Mesh ${id} missing PBR material assignment`);
      }

      const posAcc = gltf.accessors[prim.attributes.POSITION];
      if (!posAcc?.min || !posAcc?.max) {
        throw new Error(`Mesh ${id} missing bounding box min/max`);
      }
      meshVerts += posAcc.count;

      for (let i = 0; i < 3; i++) {
        bboxMin[i] = Math.min(bboxMin[i], posAcc.min[i]);
        bboxMax[i] = Math.max(bboxMax[i], posAcc.max[i]);
      }

      if (typeof prim.indices === "number") {
        const idxAcc = gltf.accessors[prim.indices];
        meshTris += Math.floor(idxAcc.count / 3);
      } else {
        meshTris += Math.floor(posAcc.count / 3);
      }
    }

    if (meshTris === 0 || meshVerts === 0) {
      throw new Error(`Mesh ${id} contains zero geometry`);
    }

    totalVertices += meshVerts;
    totalTriangles += meshTris;
    meshReport.push({
      mesh_identifier: id,
      mesh_name: mesh.name,
      system_slug: node.extras?.systemSlug ?? "unknown",
      layer: node.extras?.layer ?? "unknown",
      vertices: meshVerts,
      triangles: meshTris,
      bounds: { min: bboxMin, max: bboxMax },
    });
  }

  const report = {
    model_name: "human-anatomy-mvp",
    format: "GLB",
    gltf_version: gltf.asset?.version,
    status: "validated",
    file_size_bytes: buffer.length,
    binary_chunk_bytes: binLength,
    mesh_count: meshReport.length,
    material_count: gltf.materials?.length ?? 0,
    total_vertices: totalVertices,
    total_triangles: totalTriangles,
    validated_at: new Date().toISOString(),
    meshes: meshReport,
  };

  fs.writeFileSync(REPORT_PATH, JSON.stringify(report, null, 2));
  console.log(`GLB validation PASSED: ${report.mesh_count} meshes, ${report.total_vertices} vertices, ${report.total_triangles} triangles (${(report.file_size_bytes / 1024).toFixed(1)} KB)`);
  console.log(`Report written -> ${REPORT_PATH}`);
}

try {
  validateGLB(MODEL_PATH);
} catch (err) {
  console.error(`GLB validation FAILED: ${err.message}`);
  process.exit(1);
}
