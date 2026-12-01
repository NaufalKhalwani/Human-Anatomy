import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");
const MANIFEST_PATH = path.join(ROOT_DIR, "assets", "3d-models", "phase42-bodyparts3d-manifest.json");
const SOURCES_DIR = path.join(ROOT_DIR, "assets", "3d-models", "sources", "bodyparts3d");
const STL_DIR = path.join(SOURCES_DIR, "stl");
const COMPOSITE_PATH = path.join(SOURCES_DIR, "composite_parts.txt");
const STL_INDEX_PATH = path.join(SOURCES_DIR, "stl_index.json");
const OUT_CHUNKS_ROOT = path.join(ROOT_DIR, "frontend", "public", "models", "chunks");
const OUT_ASSET_MANIFEST = path.join(ROOT_DIR, "assets", "3d-models", "phase42-chunks-manifest.json");
const OUT_PUBLIC_MANIFEST = path.join(OUT_CHUNKS_ROOT, "manifest.json");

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
  if (buf.byteLength < 84) throw new Error(`Invalid STL file: ${filePath}`);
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

async function buildChunkGlb({ io, manifest, systemSlug, structures, rawMeshes, offsets, lod }) {
  const doc = new Document();
  doc.getRoot().getAsset().extras = {
    generator: `Anatomy Atlas Phase 4.2 Modular Pipeline (${lod})`,
    source: manifest.source.name,
    license: manifest.source.license,
    attribution: manifest.source.attribution,
    version: manifest.version,
    system: systemSlug,
    lod,
  };
  const buffer = doc.createBuffer(`anatomy-${systemSlug}-${lod}`);
  const scene = doc.createScene(`Anatomy_${systemSlug}_${lod}`);
  doc.getRoot().setDefaultScene(scene);

  for (const st of structures) {
    const src = rawMeshes.get(st.slug);
    const positions = new Float32Array(src.length);
    for (let i = 0; i < src.length; i += 3) {
      positions[i] = src[i] + offsets.x;
      positions[i + 1] = src[i + 1] + offsets.y;
      positions[i + 2] = src[i + 2] + offsets.z;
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

    const prim = doc.createPrimitive().setAttribute("POSITION", posAcc).setIndices(idxAcc).setMaterial(material);
    const mesh = doc.createMesh(st.slug).addPrimitive(prim);
    mesh.setExtras({
      anatomicalId: st.slug,
      system: st.system,
      layer: st.layer,
      source: "BodyParts3D",
      fmaIds: st.fmaIds,
    });
    const node = doc.createNode(st.slug).setMesh(mesh);
    node.setExtras({ anatomicalId: st.slug, system: st.system, layer: st.layer });
    scene.addChild(node);
  }

  await doc.transform(weld({ tolerance: 0.0005 }));

  for (const st of structures) {
    const mesh = doc.getRoot().listMeshes().find((m) => m.getName() === st.slug);
    const prim = mesh.listPrimitives()[0];
    let idxAttr = prim.getIndices();
    const posAttr = prim.getAttribute("POSITION");
    if (!idxAttr) {
      const seq = new Uint32Array(posAttr.getCount());
      for (let i = 0; i < seq.length; i++) seq[i] = i;
      idxAttr = doc.createAccessor(`${st.slug}_seq_idx`).setType("SCALAR").setArray(seq).setBuffer(buffer);
      prim.setIndices(idxAttr);
    }

    const targetTris = lod === "mobile" ? st.mobileTriangles : st.targetTriangles;
    const currentTris = idxAttr.getCount() / 3;
    if (currentTris > targetTris) {
      const posArr = posAttr.getArray();
      const idxArr = new Uint32Array(idxAttr.getArray());
      const targetIndices = Math.max(180, Math.floor(targetTris) * 3);
      const [simplifiedIdx] = MeshoptSimplifier.simplify(
        idxArr,
        posArr,
        3,
        targetIndices,
        lod === "mobile" ? 0.08 : 0.05
      );
      idxAttr.setArray(simplifiedIdx);
    }
  }

  await doc.transform(
    prune(),
    normals({ overwrite: true }),
    weld({ tolerance: 0.0001 }),
    dedup(),
    quantize({ quantizePosition: 14, quantizeNormal: 10 }),
    meshopt({ encoder: MeshoptEncoder, level: "medium" })
  );

  const glbBytes = await io.writeBinary(doc);
  let totalVertices = 0;
  let totalTriangles = 0;
  const meshes = [];
  for (const mesh of doc.getRoot().listMeshes()) {
    const prim = mesh.listPrimitives()[0];
    const verts = prim.getAttribute("POSITION").getCount();
    const tris = Math.floor(prim.getIndices().getCount() / 3);
    totalVertices += verts;
    totalTriangles += tris;
    meshes.push({ slug: mesh.getName(), vertices: verts, triangles: tris });
  }

  const outDir = path.join(OUT_CHUNKS_ROOT, lod);
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, `${systemSlug}.glb`);
  fs.writeFileSync(outPath, glbBytes);

  const sha256 = crypto.createHash("sha256").update(glbBytes).digest("hex").slice(0, 16);
  return {
    system: systemSlug,
    lod,
    url: `/models/chunks/${lod}/${systemSlug}.glb`,
    fileSizeBytes: glbBytes.byteLength,
    meshCount: meshes.length,
    totalVertices,
    totalTriangles,
    sha256,
    structureSlugs: meshes.map((m) => m.slug),
  };
}

async function main() {
  await MeshoptEncoder.ready;
  await MeshoptSimplifier.ready;

  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf8"));
  const { compMap, stlSet } = loadCompositeMap();

  const resolvedStructures = manifest.structures.map((entry) => {
    let fmaIds = entry.fmaIds ? [...entry.fmaIds] : [];
    if (entry.compositeFma) {
      fmaIds.push(...(compMap.get(entry.compositeFma) || []));
    }
    fmaIds = [...new Set(fmaIds)].filter((id) => stlSet.has(id));
    if (fmaIds.length === 0) {
      throw new Error(`No BodyParts3D STL files resolved for ${entry.slug}`);
    }
    return { ...entry, fmaIds };
  });

  const allFmaIds = [...new Set(resolvedStructures.flatMap((s) => s.fmaIds))];
  await downloadMissingStls(allFmaIds, manifest.source.mirrorBaseUrl);

  // Compute global bounding box across ALL 62 structures so every per-system chunk aligns identically
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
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
      const x = merged[i], y = merged[i + 1], z = merged[i + 2];
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;
    }
    rawMeshes.set(st.slug, merged);
  }

  const offsets = {
    x: -((minX + maxX) / 2),
    y: -minY + 0.04,
    z: -((minZ + maxZ) / 2),
  };

  const io = new NodeIO()
    .registerExtensions([EXTMeshoptCompression, KHRMeshQuantization])
    .registerDependencies({
      "meshopt.decoder": MeshoptEncoder,
      "meshopt.encoder": MeshoptEncoder,
    });

  const bySystem = new Map();
  for (const st of resolvedStructures) {
    if (!bySystem.has(st.system)) bySystem.set(st.system, []);
    bySystem.get(st.system).push(st);
  }

  const output = {
    version: manifest.version,
    generatedAt: new Date().toISOString(),
    source: manifest.source,
    totalStructures: resolvedStructures.length,
    systems: [...bySystem.keys()],
    lods: { desktop: [], mobile: [] },
    totals: {},
  };

  for (const lod of ["desktop", "mobile"]) {
    let bytes = 0;
    let tris = 0;
    let verts = 0;
    for (const [systemSlug, structs] of bySystem.entries()) {
      const chunkInfo = await buildChunkGlb({
        io,
        manifest,
        systemSlug,
        structures: structs,
        rawMeshes,
        offsets,
        lod,
      });
      output.lods[lod].push(chunkInfo);
      bytes += chunkInfo.fileSizeBytes;
      tris += chunkInfo.totalTriangles;
      verts += chunkInfo.totalVertices;
    }
    output.totals[lod] = {
      chunkCount: output.lods[lod].length,
      totalBytes: bytes,
      totalMB: Number((bytes / (1024 * 1024)).toFixed(2)),
      totalVertices: verts,
      totalTriangles: tris,
    };
  }

  fs.mkdirSync(OUT_CHUNKS_ROOT, { recursive: true });
  fs.writeFileSync(OUT_PUBLIC_MANIFEST, JSON.stringify(output, null, 2));
  fs.writeFileSync(OUT_ASSET_MANIFEST, JSON.stringify(output, null, 2));

  console.log("Phase 4.2 Modular GLB build complete:");
  console.log(JSON.stringify(output.totals, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
