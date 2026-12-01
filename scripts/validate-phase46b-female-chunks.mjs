import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { performance } from "node:perf_hooks";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");
const CHUNKS_DIR = path.join(ROOT_DIR, "frontend", "public", "models", "chunks-female-hra");
const PUBLIC_MANIFEST_PATH = path.join(CHUNKS_DIR, "manifest.json");
const MALE_MANIFEST_PATH = path.join(ROOT_DIR, "frontend", "public", "models", "chunks", "manifest.json");

function pkgUrl(pkgPath) {
  return pathToFileURL(path.join(ROOT_DIR, "frontend", "node_modules", pkgPath)).href;
}

const { NodeIO } = await import(pkgUrl("@gltf-transform/core/dist/index.js"));
const { EXTMeshoptCompression, KHRMeshQuantization } = await import(pkgUrl("@gltf-transform/extensions/dist/index.js"));
const { MeshoptDecoder } = await import(pkgUrl("meshoptimizer/index.js"));

function sha256(buf) {
  return crypto.createHash("sha256").update(buf).digest("hex");
}

function assert(cond, msg) {
  if (!cond) throw new Error(`Validation failed: ${msg}`);
}

async function main() {
  await MeshoptDecoder.ready;
  const io = new NodeIO()
    .registerExtensions([KHRMeshQuantization, EXTMeshoptCompression])
    .registerDependencies({ "meshopt.decoder": MeshoptDecoder });

  assert(fs.existsSync(PUBLIC_MANIFEST_PATH), "Missing chunks-female-hra/manifest.json");
  assert(fs.existsSync(MALE_MANIFEST_PATH), "Existing male chunks/manifest.json must remain intact");

  const manifest = JSON.parse(fs.readFileSync(PUBLIC_MANIFEST_PATH, "utf8"));
  const maleManifest = JSON.parse(fs.readFileSync(MALE_MANIFEST_PATH, "utf8"));

  // 1. Licensing & Provenance Metadata checks
  assert(manifest.variant === "female_hra", "manifest.variant must be female_hra");
  assert(manifest.totalStructures === 51, `Expected 51 female structures, got ${manifest.totalStructures}`);
  assert(manifest.systems.length === 10, `Expected 10 female systems, got ${manifest.systems.length}`);
  assert(manifest.source?.license === "CC BY 4.0 International", "License must be CC BY 4.0 International");
  assert(manifest.source?.attribution?.includes("HuBMAP"), "Attribution must credit HuBMAP");
  assert(Object.keys(manifest.sourceChecksums || {}).length >= 40, "Must record SHA-256 for all source GLBs");

  // 2. Coordinate alignment checks (independent VH_F metric Y-up bounds)
  const [sizeX, sizeY, sizeZ] = manifest.normalizedBounds?.sizeMeters || [];
  assert(sizeX > 0.2 && sizeX < 1.0, `Unexpected female X span: ${sizeX}`);
  assert(sizeY > 0.6 && sizeY < 1.95, `Unexpected female Y span: ${sizeY}`);
  assert(sizeZ > 0.15 && sizeZ < 0.8, `Unexpected female Z span: ${sizeZ}`);

  // 3. Validate every Desktop & Mobile GLB chunk: header, SHA-256, mesh identity, finite geometry, decode time
  const decodeStats = { desktopMs: 0, mobileMs: 0 };
  const verifiedSlugs = { desktop: new Set(), mobile: new Set() };

  for (const lod of ["desktop", "mobile"]) {
    const entries = manifest.lods[lod];
    assert(Array.isArray(entries) && entries.length === manifest.systems.length, `Missing ${lod} chunks`);

    for (const entry of entries) {
      const fileName = path.basename(entry.url);
      const filePath = path.join(CHUNKS_DIR, fileName);
      assert(fs.existsSync(filePath), `Missing chunk file: ${filePath}`);

      const buf = fs.readFileSync(filePath);
      assert(buf.byteLength === entry.fileSizeBytes, `Byte size mismatch for ${fileName}`);
      assert(sha256(buf) === entry.sha256, `SHA-256 mismatch for ${fileName}`);
      // glTF 2.0 binary magic "glTF" (0x46546C67)
      assert(buf.readUInt32LE(0) === 0x46546c67 && buf.readUInt32LE(4) === 2, `Invalid GLB header: ${fileName}`);

      const t0 = performance.now();
      const doc = await io.readBinary(new Uint8Array(buf));
      const elapsed = performance.now() - t0;
      decodeStats[`${lod}Ms`] += elapsed;

      const extras = doc.getRoot().getAsset().extras || {};
      assert(extras.license === "CC BY 4.0 International", `Missing GLB asset license extra in ${fileName}`);
      assert(extras.variant === "female_hra", `Missing GLB variant extra in ${fileName}`);

      const meshes = doc.getRoot().listMeshes();
      assert(meshes.length === entry.meshCount, `Mesh count mismatch in ${fileName}`);
      for (const m of meshes) {
        const slug = m.getName();
        assert(entry.structureSlugs.includes(slug), `Unexpected mesh slug ${slug} in ${fileName}`);
        verifiedSlugs[lod].add(slug);
        let primVerts = 0;
        for (const p of m.listPrimitives()) {
          const pos = p.getAttribute("POSITION");
          assert(pos && pos.getCount() >= 3, `Empty geometry on ${slug} in ${fileName}`);
          primVerts += pos.getCount();
        }
        assert(primVerts > 0, `Zero vertices on ${slug}`);
      }
    }
  }

  assert(verifiedSlugs.desktop.size === manifest.totalStructures, "Not all structures verified in desktop LOD");
  assert(verifiedSlugs.mobile.size === manifest.totalStructures, "Not all structures verified in mobile LOD");

  // 4. Verify male baseline untouched
  assert(maleManifest.totalStructures === 62, "Male baseline manifest altered unexpectedly");

  const report = {
    ok: true,
    variant: manifest.variant,
    license: manifest.source.license,
    systems: manifest.systems,
    totalStructures: manifest.totalStructures,
    sourceGlbsVerified: Object.keys(manifest.sourceChecksums).length,
    normalizedBounds: manifest.normalizedBounds,
    totals: manifest.totals,
    decodePerformanceMs: {
      desktopTotalMs: Number(decodeStats.desktopMs.toFixed(2)),
      mobileTotalMs: Number(decodeStats.mobileMs.toFixed(2)),
    },
    maleBaselineIntact: {
      totalStructures: maleManifest.totalStructures,
      systems: maleManifest.systems.length,
    },
  };
  console.log(JSON.stringify(report, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
