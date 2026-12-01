import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");
const MANIFEST_PATH = path.join(ROOT_DIR, "assets", "3d-models", "phase2-bodyparts3d-manifest.json");
const SOURCES_DIR = path.join(ROOT_DIR, "assets", "3d-models", "sources", "bodyparts3d");
const STL_DIR = path.join(SOURCES_DIR, "stl");
const COMPOSITE_PATH = path.join(SOURCES_DIR, "composite_parts.txt");
const STL_INDEX_PATH = path.join(SOURCES_DIR, "stl_index.json");
const OUT_ASSET_GLB = path.join(ROOT_DIR, "assets", "3d-models", "human-anatomy-phase2.glb");
const OUT_PUBLIC_GLB = path.join(ROOT_DIR, "frontend", "public", "models", "human-anatomy-phase2.glb");
const OUT_REPORT = path.join(ROOT_DIR, "assets", "3d-models", "phase2-validation-report.json");

function pkgUrl(pkgPath) {
  return pathToFileURL(path.join(ROOT_DIR, "frontend", "node_modules", pkgPath)).href;
}

const { Document, NodeIO } = await import(pkgUrl("@gltf-transform/core/dist/index.js"));
const { EXTMeshoptCompression, KHRMeshQuantization } = await import(pkgUrl("@gltf-transform/extensions/dist/index.js"));
const { dedup, meshopt, normals, prune, quantize, weld } = await import(
  pkgUrl("@gltf-transform/functions/dist/index.js")
);
const { MeshoptEncoder, MeshoptSimplifier } = await import(pkgUrl("meshoptimizer/index.js"));

function loadCompositeMap() {
  const stlSet = new Set(
    JSON.parse(fs.readFileSync(STL_INDEX_PATH, "utf8")).map((x) => x.name.replace(/\.stl$/i, ""))
  );
  const compMap = new Map();
  const lines = fs.readFileSync(COMPOSITE_PATH, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const cols = line.split("\t");
    if (cols.length < 4) continue;
    const [compId, , primId] = cols;
    if (!stlSet.has(primId)) continue;
    if (!compMap.has(compId)) compMap.set(compId, []);
    const list = compMap.get(compId);
    if (!list.includes(primId)) list.push(primId);
  }
  return { compMap, stlSet };
}

async function downloadMissingStls(fmaIds, baseUrl) {
  fs.mkdirSync(STL_DIR, { recursive: true });
  const missing = fmaIds.filter((id) => !fs.existsSync(path.join(STL_DIR, `${id}.stl`)));
  if (missing.length === 0) return;

  console.log(`Downloading ${missing.length} BodyParts3D STL files...`);
  const concurrency = 8;
  for (let i = 0; i < missing.length; i += concurrency) {
    const batch = missing.slice(i, i + concurrency);
    await Promise.all(
      batch.map(async (id) => {
        const url = `${baseUrl}/${id}.stl`;
        const res = await fetch(url);
        if (!res.ok) {
          throw new Error(`Failed to fetch ${url}: HTTP ${res.status}`);
        }
        const buf = Buffer.from(await res.arrayBuffer());
        fs.writeFileSync(path.join(STL_DIR, `${id}.stl`), buf);
      })
    );
  }
}

function parseBinaryStl(filePath) {
  const buf = fs.readFileSync(filePath);
  if (buf.byteLength < 84) {
    throw new Error(`Invalid STL file: ${filePath}`);
  }
  const triCount = buf.readUInt32LE(80);
  const expectedBytes = 84 + triCount * 50;
  if (buf.byteLength < expectedBytes) {
    throw new Error(`Truncated binary STL ${filePath}: ${buf.byteLength} < ${expectedBytes}`);
  }

  const positions = new Float32Array(triCount * 9);
  for (let i = 0; i < triCount; i++) {
    const off = 84 + i * 50;
    for (let v = 0; v < 3; v++) {
      const vOff = off + 12 + v * 12;
      const x = buf.readFloatLE(vOff) * 0.001;
      const y = buf.readFloatLE(vOff + 4) * 0.001;
      const z = buf.readFloatLE(vOff + 8) * 0.001;
      // BodyParts3D (X=Left, Y=-Anterior, Z=Superior) -> glTF (X=Left, Y=Superior, Z=Anterior)
      const dst = (i * 3 + v) * 3;
      positions[dst] = x;
      positions[dst + 1] = z;
      positions[dst + 2] = -y;
    }
  }
  return { positions, triCount };
}

async function main() {
  await MeshoptEncoder.ready;
  await MeshoptSimplifier.ready;

  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf8"));
  const { compMap, stlSet } = loadCompositeMap();

  const resolvedStructures = manifest.structures.map((entry) => {
    let fmaIds = entry.fmaIds ? [...entry.fmaIds] : [];
    if (entry.compositeFma) {
      const resolved = compMap.get(entry.compositeFma) || [];
      fmaIds.push(...resolved);
    }
    fmaIds = [...new Set(fmaIds)].filter((id) => stlSet.has(id));
    if (fmaIds.length === 0) {
      throw new Error(`No BodyParts3D STL files resolved for ${entry.slug}`);
    }
    return { ...entry, fmaIds };
  });

  const allFmaIds = [...new Set(resolvedStructures.flatMap((s) => s.fmaIds))];
  await downloadMissingStls(allFmaIds, manifest.source.mirrorBaseUrl);

  // First pass: load raw positions and compute global bounds for consistent centering
  let minX = Infinity,
    maxX = -Infinity,
    minY = Infinity,
    maxY = -Infinity,
    minZ = Infinity,
    maxZ = -Infinity;

  const rawMeshes = new Map();
  for (const st of resolvedStructures) {
    const chunks = st.fmaIds.map((id) => parseBinaryStl(path.join(STL_DIR, `${id}.stl`)));
    const totalFloats = chunks.reduce((sum, c) => sum + c.positions.length, 0);
    const merged = new Float32Array(totalFloats);
    let offset = 0;
    for (const c of chunks) {
      merged.set(c.positions, offset);
      offset += c.positions.length;
    }
    for (let i = 0; i < merged.length; i += 3) {
      const x = merged[i],
        y = merged[i + 1],
        z = merged[i + 2];
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;
    }
    rawMeshes.set(st.slug, merged);
  }

  const offsetX = -((minX + maxX) / 2);
  const offsetY = -minY + 0.04;
  const offsetZ = -((minZ + maxZ) / 2);

  const io = new NodeIO()
    .registerExtensions([EXTMeshoptCompression, KHRMeshQuantization])
    .registerDependencies({
      "meshopt.decoder": MeshoptEncoder,
      "meshopt.encoder": MeshoptEncoder,
    });

  const doc = new Document();
  doc.getRoot().getAsset().extras = {
    generator: "Anatomy Atlas Phase 2 BodyParts3D Pipeline",
    source: manifest.source.name,
    license: manifest.source.license,
    attribution: manifest.source.attribution,
    version: manifest.version,
  };
  const buffer = doc.createBuffer("anatomy-phase2-buffer");
  const scene = doc.createScene("HumanAnatomyPhase2");
  doc.getRoot().setDefaultScene(scene);

  const reportMeshes = [];

  for (const st of resolvedStructures) {
    const positions = rawMeshes.get(st.slug);
    for (let i = 0; i < positions.length; i += 3) {
      positions[i] += offsetX;
      positions[i + 1] += offsetY;
      positions[i + 2] += offsetZ;
    }

    const vertCount = positions.length / 3;
    const indices = new Uint32Array(vertCount);
    for (let i = 0; i < vertCount; i++) indices[i] = i;

    const posAcc = doc.createAccessor(`${st.slug}_pos`).setType("VEC3").setArray(positions).setBuffer(buffer);
    const idxAcc = doc.createAccessor(`${st.slug}_idx`).setType("SCALAR").setArray(indices).setBuffer(buffer);

    const material = doc
      .createMaterial(`${st.slug}_mat`)
      .setBaseColorFactor([...st.color, 1.0])
      .setRoughnessFactor(st.roughness)
      .setMetallicFactor(0.05);

    const prim = doc
      .createPrimitive()
      .setAttribute("POSITION", posAcc)
      .setIndices(idxAcc)
      .setMaterial(material);

    const mesh = doc.createMesh(st.slug).addPrimitive(prim);
    mesh.setExtras({
      anatomicalId: st.slug,
      system: st.system,
      layer: st.layer,
      source: "BodyParts3D",
      fmaIds: st.fmaIds,
    });

    const node = doc.createNode(st.slug).setMesh(mesh);
    node.setExtras({
      anatomicalId: st.slug,
      system: st.system,
      layer: st.layer,
    });
    scene.addChild(node);
  }

  // Weld duplicate positions first so MeshoptSimplifier can collapse edges cleanly across shared vertices
  await doc.transform(weld({ tolerance: 0.0005 }));

  for (const st of resolvedStructures) {
    const mesh = doc.getRoot().listMeshes().find((m) => m.getName() === st.slug);
    const prim = mesh.listPrimitives()[0];
    let idxAttr = prim.getIndices();
    const posAttr = prim.getAttribute("POSITION");
    if (!idxAttr) {
      const vCount = posAttr.getCount();
      const seq = new Uint32Array(vCount);
      for (let i = 0; i < vCount; i++) seq[i] = i;
      idxAttr = doc.createAccessor(`${st.slug}_seq_idx`).setType("SCALAR").setArray(seq).setBuffer(buffer);
      prim.setIndices(idxAttr);
    }

    const currentTris = idxAttr.getCount() / 3;
    if (currentTris > st.targetTriangles) {
      const posArr = posAttr.getArray();
      const idxArr = new Uint32Array(idxAttr.getArray());
      const targetIndices = Math.max(300, Math.floor(st.targetTriangles) * 3);
      const [simplifiedIdx] = MeshoptSimplifier.simplify(
        idxArr,
        posArr,
        3,
        targetIndices,
        0.05
      );
      idxAttr.setArray(simplifiedIdx);
    }
  }

  // Recompute smooth normals, re-weld into indexed geometry, prune unreferenced vertices, quantize & Meshopt-compress
  await doc.transform(
    prune(),
    normals({ overwrite: true }),
    weld({ tolerance: 0.0001 }),
    dedup(),
    quantize({ quantizePosition: 14, quantizeNormal: 10 }),
    meshopt({ encoder: MeshoptEncoder, level: "medium" })
  );

  for (const st of resolvedStructures) {
    const mesh = doc.getRoot().listMeshes().find((m) => m.getName() === st.slug);
    const prim = mesh.listPrimitives()[0];
    const finalVerts = prim.getAttribute("POSITION").getCount();
    const finalIdx = prim.getIndices();
    const finalTris = finalIdx ? finalIdx.getCount() / 3 : finalVerts / 3;
    reportMeshes.push({
      slug: st.slug,
      system: st.system,
      layer: st.layer,
      fmaCount: st.fmaIds.length,
      fmaIds: st.fmaIds,
      vertices: finalVerts,
      triangles: finalTris,
    });
  }

  fs.mkdirSync(path.dirname(OUT_ASSET_GLB), { recursive: true });
  fs.mkdirSync(path.dirname(OUT_PUBLIC_GLB), { recursive: true });

  await io.write(OUT_ASSET_GLB, doc);
  fs.copyFileSync(OUT_ASSET_GLB, OUT_PUBLIC_GLB);

  const fileSizeBytes = fs.statSync(OUT_ASSET_GLB).size;
  const totalVertices = reportMeshes.reduce((s, m) => s + m.vertices, 0);
  const totalTriangles = reportMeshes.reduce((s, m) => s + m.triangles, 0);

  const report = {
    generatedAt: new Date().toISOString(),
    asset: "human-anatomy-phase2.glb",
    source: manifest.source,
    fileSizeBytes,
    fileSizeMB: Number((fileSizeBytes / (1024 * 1024)).toFixed(2)),
    meshCount: reportMeshes.length,
    totalVertices,
    totalTriangles,
    compression: "EXT_meshopt_compression + KHR_mesh_quantization",
    meshes: reportMeshes,
  };
  fs.writeFileSync(OUT_REPORT, JSON.stringify(report, null, 2));

  console.log(
    JSON.stringify(
      {
        ok: true,
        fileSizeBytes,
        fileSizeMB: report.fileSizeMB,
        meshCount: report.meshCount,
        totalVertices,
        totalTriangles,
      },
      null,
      2
    )
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
