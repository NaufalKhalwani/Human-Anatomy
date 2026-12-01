import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");
const MANIFEST_PATH = path.join(ROOT_DIR, "assets", "3d-models", "phase46b-female-hra-manifest.json");
const SOURCES_ROOT = path.join(ROOT_DIR, "assets", "3d-models", "sources", "hubmap-hra");
const GLB_CACHE_DIR = path.join(SOURCES_ROOT, "glb");
const FEMALE_SCENE_PATH = path.join(SOURCES_ROOT, "female-scene.json");
const OUT_CHUNKS_ROOT = path.join(ROOT_DIR, "frontend", "public", "models", "chunks-female-hra");
const OUT_ASSET_MANIFEST = path.join(ROOT_DIR, "assets", "3d-models", "phase46b-female-hra-chunks-manifest.json");
const OUT_PUBLIC_MANIFEST = path.join(OUT_CHUNKS_ROOT, "manifest.json");

function pkgUrl(pkgPath) {
  return pathToFileURL(path.join(ROOT_DIR, "frontend", "node_modules", pkgPath)).href;
}

const { Document, NodeIO } = await import(pkgUrl("@gltf-transform/core/dist/index.js"));
const { EXTMeshoptCompression, KHRMeshQuantization } = await import(pkgUrl("@gltf-transform/extensions/dist/index.js"));
const { dedup, meshopt, normals, prune, quantize, simplify, weld } = await import(
  pkgUrl("@gltf-transform/functions/dist/index.js")
);
const { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } = await import(pkgUrl("meshoptimizer/index.js"));

function sha256(buf) {
  return crypto.createHash("sha256").update(buf).digest("hex");
}

function mulMat4(a, b) {
  const out = new Float64Array(16);
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      out[c * 4 + r] =
        a[0 * 4 + r] * b[c * 4 + 0] +
        a[1 * 4 + r] * b[c * 4 + 1] +
        a[2 * 4 + r] * b[c * 4 + 2] +
        a[3 * 4 + r] * b[c * 4 + 3];
    }
  }
  return out;
}

function transformPoint(m, x, y, z) {
  return [
    m[0] * x + m[4] * y + m[8] * z + m[12],
    m[1] * x + m[5] * y + m[9] * z + m[13],
    m[2] * x + m[6] * y + m[10] * z + m[14],
  ];
}

async function downloadSourceGlbs(manifest) {
  fs.mkdirSync(GLB_CACHE_DIR, { recursive: true });
  const urls = [...new Set(manifest.structures.flatMap((s) => s.sourceFiles))];
  const checksums = {};

  for (const url of urls) {
    const fileName = path.basename(new URL(url).pathname);
    const localPath = path.join(GLB_CACHE_DIR, fileName);
    if (!fs.existsSync(localPath)) {
      console.log(`Downloading ${fileName}...`);
      const res = await fetch(url);
      if (!res.ok) {
        throw new Error(`Failed to fetch ${url}: HTTP ${res.status}`);
      }
      const buf = Buffer.from(await res.arrayBuffer());
      fs.writeFileSync(localPath, buf);
    }
    const data = fs.readFileSync(localPath);
    checksums[fileName] = {
      url,
      bytes: data.byteLength,
      sha256: sha256(data),
    };
  }
  return checksums;
}

function extractTrianglesFromGlb(doc, sceneTransformMatrix, nodeFilter = null) {
  const outPositions = [];
  const includeSet = nodeFilter?.includeNodeNames?.length
    ? new Set(nodeFilter.includeNodeNames)
    : null;
  const excludeSet = nodeFilter?.excludeNodeNames?.length
    ? new Set(nodeFilter.excludeNodeNames)
    : null;
  const sceneMat = sceneTransformMatrix
    ? Float64Array.from(sceneTransformMatrix)
    : Float64Array.from([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);

  function visitNode(node, parentMat) {
    const localMat = Float64Array.from(node.getMatrix());
    const worldMat = mulMat4(parentMat, localMat);
    const nodeName = node.getName();
    const shouldInclude =
      (!includeSet || includeSet.has(nodeName)) && (!excludeSet || !excludeSet.has(nodeName));
    const mesh = node.getMesh();
    if (mesh && shouldInclude) {
      for (const prim of mesh.listPrimitives()) {
        const posAcc = prim.getAttribute("POSITION");
        if (!posAcc) continue;
        const idxAcc = prim.getIndices();
        const vCount = posAcc.getCount();
        const p = [0, 0, 0];

        if (idxAcc) {
          const iCount = idxAcc.getCount();
          for (let i = 0; i + 2 < iCount; i += 3) {
            for (let k = 0; k < 3; k++) {
              const vi = idxAcc.getScalar(i + k);
              posAcc.getElement(vi, p);
              const [wx, wy, wz] = transformPoint(worldMat, p[0], p[1], p[2]);
              outPositions.push(wx, wy, wz);
            }
          }
        } else {
          for (let i = 0; i + 2 < vCount; i += 3) {
            for (let k = 0; k < 3; k++) {
              posAcc.getElement(i + k, p);
              const [wx, wy, wz] = transformPoint(worldMat, p[0], p[1], p[2]);
              outPositions.push(wx, wy, wz);
            }
          }
        }
      }
    }
    for (const child of node.listChildren()) {
      visitNode(child, worldMat);
    }
  }

  for (const scene of doc.getRoot().listScenes()) {
    for (const rootNode of scene.listChildren()) {
      visitNode(rootNode, sceneMat);
    }
  }

  return new Float32Array(outPositions);
}

function simplifyPositions(positions, targetTriangles) {
  const vertCount = positions.length / 3;
  const triCount = Math.floor(vertCount / 3);
  if (triCount <= targetTriangles || triCount < 12) {
    const indices = new Uint32Array(vertCount);
    for (let i = 0; i < vertCount; i++) indices[i] = i;
    return { positions, indices };
  }

  const indices = new Uint32Array(triCount * 3);
  for (let i = 0; i < triCount * 3; i++) indices[i] = i;

  // Compact unique vertices before simplification
  const [simplifiedIndices] = MeshoptSimplifier.simplify(
    indices,
    positions,
    3,
    targetTriangles * 3,
    0.02
  );

  if (simplifiedIndices.length < 9) {
    return { positions, indices };
  }

  // Re-pack referenced vertices only
  const remap = new Map();
  const compactPos = [];
  const compactIdx = new Uint32Array(simplifiedIndices.length);
  for (let i = 0; i < simplifiedIndices.length; i++) {
    const oldV = simplifiedIndices[i];
    let newV = remap.get(oldV);
    if (newV === undefined) {
      newV = compactPos.length / 3;
      remap.set(oldV, newV);
      compactPos.push(positions[oldV * 3], positions[oldV * 3 + 1], positions[oldV * 3 + 2]);
    }
    compactIdx[i] = newV;
  }

  return { positions: new Float32Array(compactPos), indices: compactIdx };
}

async function buildSingleNormalizedMeshDoc({ st, raw, offsets, targetTris }) {
  const tmpDoc = new Document();
  const buf = tmpDoc.createBuffer();
  const shifted = new Float32Array(raw.length);
  for (let i = 0; i < raw.length; i += 3) {
    shifted[i] = raw[i] + offsets.x;
    shifted[i + 1] = raw[i + 1] + offsets.y;
    shifted[i + 2] = raw[i + 2] + offsets.z;
  }
  const vertCount = shifted.length / 3;
  const triCount = Math.floor(vertCount / 3);
  const indices = new Uint32Array(triCount * 3);
  for (let i = 0; i < indices.length; i++) indices[i] = i;

  const posAcc = tmpDoc.createAccessor().setType("VEC3").setArray(shifted).setBuffer(buf);
  const idxAcc = tmpDoc.createAccessor().setType("SCALAR").setArray(indices).setBuffer(buf);
  const prim = tmpDoc.createPrimitive().setAttribute("POSITION", posAcc).setIndices(idxAcc);
  const mesh = tmpDoc.createMesh(st.slug).addPrimitive(prim);
  tmpDoc.createScene().addChild(tmpDoc.createNode(st.slug).setMesh(mesh));

  // Weld duplicate vertices first so MeshoptSimplifier sees connected topology
  await tmpDoc.transform(weld({ tolerance: 0.0005 }));
  if (triCount > targetTris && triCount > 12) {
    const ratio = Math.max(0.01, Math.min(1, targetTris / triCount));
    await tmpDoc.transform(
      simplify({ simplifier: MeshoptSimplifier, ratio, error: 0.05 })
    );
  }

  const outPrim = tmpDoc.getRoot().listMeshes()[0].listPrimitives()[0];
  const outPos = new Float32Array(outPrim.getAttribute("POSITION").getArray());
  const outIdxRaw = outPrim.getIndices()?.getArray();
  const outIdx = outIdxRaw ? new Uint32Array(outIdxRaw) : new Uint32Array(0);
  return { positions: outPos, indices: outIdx };
}

async function buildSystemChunk({ io, manifest, systemSlug, structures, rawMeshes, offsets, lod }) {
  const doc = new Document();
  doc.getRoot().getAsset().extras = {
    generator: `Anatomy Atlas Phase 4.6B Female HRA Pipeline (${lod})`,
    variant: manifest.variant,
    source: manifest.source.name,
    license: manifest.source.license,
    attribution: manifest.source.attribution,
    version: manifest.version,
    system: systemSlug,
    lod,
  };
  const buffer = doc.createBuffer(`female-hra-${systemSlug}-${lod}`);
  const scene = doc.createScene(`FemaleHRA_${systemSlug}_${lod}`);
  doc.getRoot().setDefaultScene(scene);

  for (const st of structures) {
    const raw = rawMeshes.get(st.slug);
    const targetTris = lod === "mobile" ? st.mobileTriangles : st.targetTriangles;
    const { positions, indices } = await buildSingleNormalizedMeshDoc({
      st,
      raw,
      offsets,
      targetTris,
    });

    const posAcc = doc.createAccessor(`${st.slug}_pos`).setType("VEC3").setArray(positions).setBuffer(buffer);
    const idxAcc = doc.createAccessor(`${st.slug}_idx`).setType("SCALAR").setArray(indices).setBuffer(buffer);

    const material = doc
      .createMaterial(`${st.slug}_mat`)
      .setBaseColorFactor([...st.color, 1.0])
      .setRoughnessFactor(st.roughness)
      .setMetallicFactor(0.05)
      .setDoubleSided(true);

    const prim = doc.createPrimitive().setAttribute("POSITION", posAcc).setIndices(idxAcc).setMaterial(material);
    const mesh = doc.createMesh(st.slug).addPrimitive(prim);
    mesh.setExtras({
      anatomicalId: st.slug,
      latinName: st.latinName,
      ta98Code: st.ta98Code,
      ontologyIds: st.ontologyIds,
      system: st.system,
      layer: st.layer,
      variant: manifest.variant,
      source: manifest.source.name,
      license: manifest.source.license,
    });
    const node = doc.createNode(st.slug).setMesh(mesh);
    scene.addChild(node);
  }

  await doc.transform(
    weld({ tolerance: 0.0005 }),
    normals({ overwrite: true }),
    dedup(),
    prune(),
    quantize({ quantizePosition: 14, quantizeNormal: 8 }),
    meshopt({ encoder: MeshoptEncoder, level: "medium" })
  );

  let totalVertices = 0;
  let totalTriangles = 0;
  for (const m of doc.getRoot().listMeshes()) {
    for (const p of m.listPrimitives()) {
      const pos = p.getAttribute("POSITION");
      const idx = p.getIndices();
      if (pos) totalVertices += pos.getCount();
      if (idx) totalTriangles += Math.floor(idx.getCount() / 3);
      else if (pos) totalTriangles += Math.floor(pos.getCount() / 3);
    }
  }

  const glbBytes = Buffer.from(await io.writeBinary(doc));
  return { glbBytes, totalVertices, totalTriangles };
}

async function main() {
  await MeshoptDecoder.ready;
  await MeshoptEncoder.ready;
  await MeshoptSimplifier.ready;

  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf8"));
  const femaleScene = JSON.parse(fs.readFileSync(FEMALE_SCENE_PATH, "utf8"));
  const sceneByUrl = new Map(femaleScene.map((n) => [n.scenegraph, n]));

  const sourceChecksums = await downloadSourceGlbs(manifest);

  const io = new NodeIO()
    .registerExtensions([KHRMeshQuantization, EXTMeshoptCompression])
    .registerDependencies({
      "meshopt.decoder": MeshoptDecoder,
      "meshopt.encoder": MeshoptEncoder,
    });

  // Extract world-space triangles for every structure in HuBMAP HRA female coordinate space
  const docCache = new Map();
  const rawMeshes = new Map();
  let minX = Infinity, maxX = -Infinity;
  let minY = Infinity, maxY = -Infinity;
  let minZ = Infinity, maxZ = -Infinity;

  for (const st of manifest.structures) {
    const combined = [];
    for (const url of st.sourceFiles) {
      const fileName = path.basename(new URL(url).pathname);
      const localPath = path.join(GLB_CACHE_DIR, fileName);
      let doc = docCache.get(localPath);
      if (!doc) {
        doc = await io.read(localPath);
        docCache.set(localPath, doc);
      }
      const sceneNode = sceneByUrl.get(url);
      if (!sceneNode || !sceneNode.transformMatrix) {
        throw new Error(`Missing HuBMAP HRA scene transformMatrix for ${url}`);
      }
      const tris = extractTrianglesFromGlb(doc, sceneNode.transformMatrix, {
        includeNodeNames: st.includeNodeNames,
        excludeNodeNames: st.excludeNodeNames,
      });
      if (tris.length === 0) {
        throw new Error(`Zero triangles extracted for ${st.slug} from ${fileName}`);
      }
      for (let i = 0; i < tris.length; i++) combined.push(tris[i]);
    }

    const arr = new Float32Array(combined);
    for (let i = 0; i < arr.length; i += 3) {
      const x = arr[i], y = arr[i + 1], z = arr[i + 2];
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;
    }
    rawMeshes.set(st.slug, arr);
  }

  // Independent VH_F normalization: center X/Z at 0, center vertical torso-to-head around Y = 1.05m
  // (preserves exact metric proportions of the Visible Human Female subject without altering scale)
  const offsets = {
    x: -((minX + maxX) / 2),
    y: 1.05 - (minY + maxY) / 2,
    z: -((minZ + maxZ) / 2),
  };

  const normalizedBounds = {
    min: [Number((minX + offsets.x).toFixed(4)), Number((minY + offsets.y).toFixed(4)), Number((minZ + offsets.z).toFixed(4))],
    max: [Number((maxX + offsets.x).toFixed(4)), Number((maxY + offsets.y).toFixed(4)), Number((maxZ + offsets.z).toFixed(4))],
    sizeMeters: [
      Number((maxX - minX).toFixed(4)),
      Number((maxY - minY).toFixed(4)),
      Number((maxZ - minZ).toFixed(4)),
    ],
  };

  // Group by system
  const bySystem = new Map();
  for (const st of manifest.structures) {
    if (!bySystem.has(st.system)) bySystem.set(st.system, []);
    bySystem.get(st.system).push(st);
  }

  fs.mkdirSync(OUT_CHUNKS_ROOT, { recursive: true });
  const lods = { desktop: [], mobile: [] };
  const totals = {
    desktop: { chunkCount: 0, totalBytes: 0, totalMB: 0, totalVertices: 0, totalTriangles: 0 },
    mobile: { chunkCount: 0, totalBytes: 0, totalMB: 0, totalVertices: 0, totalTriangles: 0 },
  };

  for (const lod of ["desktop", "mobile"]) {
    for (const [systemSlug, structs] of bySystem.entries()) {
      const { glbBytes, totalVertices, totalTriangles } = await buildSystemChunk({
        io,
        manifest,
        systemSlug,
        structures: structs,
        rawMeshes,
        offsets,
        lod,
      });

      const fileName = `${systemSlug}-${lod}.glb`;
      const outPath = path.join(OUT_CHUNKS_ROOT, fileName);
      fs.writeFileSync(outPath, glbBytes);

      const entry = {
        system: systemSlug,
        lod,
        url: `/models/chunks-female-hra/${fileName}`,
        fileSizeBytes: glbBytes.byteLength,
        meshCount: structs.length,
        totalVertices,
        totalTriangles,
        sha256: sha256(glbBytes),
        structureSlugs: structs.map((s) => s.slug),
      };
      lods[lod].push(entry);
      totals[lod].chunkCount += 1;
      totals[lod].totalBytes += glbBytes.byteLength;
      totals[lod].totalVertices += totalVertices;
      totals[lod].totalTriangles += totalTriangles;
    }
    totals[lod].totalMB = Number((totals[lod].totalBytes / (1024 * 1024)).toFixed(2));
  }

  const outManifest = {
    version: manifest.version,
    variant: manifest.variant,
    generatedAt: new Date().toISOString(),
    source: manifest.source,
    totalStructures: manifest.structures.length,
    systems: [...bySystem.keys()],
    normalizedBounds,
    structures: manifest.structures.map((s) => ({
      slug: s.slug,
      name: s.name,
      latinName: s.latinName,
      ta98Code: s.ta98Code,
      ontologyIds: s.ontologyIds,
      system: s.system,
      layer: s.layer,
      isNewStructure: s.isNewStructure,
    })),
    sourceChecksums,
    lods,
    totals,
  };

  fs.writeFileSync(OUT_ASSET_MANIFEST, JSON.stringify(outManifest, null, 2));
  fs.writeFileSync(OUT_PUBLIC_MANIFEST, JSON.stringify(outManifest, null, 2));

  console.log("Phase 4.6B Female HRA modular chunks built successfully:");
  console.log(JSON.stringify({ systems: outManifest.systems, totalStructures: outManifest.totalStructures, normalizedBounds, totals }, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
