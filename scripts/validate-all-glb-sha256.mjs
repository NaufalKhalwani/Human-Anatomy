import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");
const PUBLIC_MODELS_DIR = path.join(ROOT_DIR, "frontend", "public", "models");
const DIST_MODELS_DIR = path.join(ROOT_DIR, "frontend", "dist", "models");
const CHECK_DIST = process.argv.includes("--check-dist");

function sha256Hex(buf) {
  return crypto.createHash("sha256").update(buf).digest("hex");
}

function assert(cond, message) {
  if (!cond) {
    throw new Error(`GLB integrity check failed: ${message}`);
  }
}

function verifyGlbHeader(buf, label) {
  assert(buf.byteLength >= 12, `${label}: file too small (${buf.byteLength} bytes)`);
  const magic = buf.readUInt32LE(0);
  const version = buf.readUInt32LE(4);
  const totalLen = buf.readUInt32LE(8);
  assert(magic === 0x46546c67, `${label}: invalid glTF magic 0x${magic.toString(16)}`);
  assert(version === 2, `${label}: unsupported glTF version ${version}`);
  assert(totalLen === buf.byteLength, `${label}: declared length ${totalLen} != actual ${buf.byteLength}`);
}

function verifyManifestChunks(manifestRelPath, variantName) {
  const manifestPath = path.join(PUBLIC_MODELS_DIR, manifestRelPath);
  assert(fs.existsSync(manifestPath), `missing manifest ${manifestPath}`);
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));

  let verifiedCount = 0;
  let totalBytes = 0;

  for (const lod of ["desktop", "mobile"]) {
    const entries = manifest.lods?.[lod];
    assert(Array.isArray(entries) && entries.length > 0, `${variantName}: missing ${lod} entries`);
    for (const entry of entries) {
      assert(typeof entry.url === "string" && entry.url.startsWith("/models/"), `${variantName}: invalid url ${entry.url}`);
      const relFromModels = entry.url.slice("/models/".length);
      const filePath = path.join(PUBLIC_MODELS_DIR, relFromModels);
      assert(fs.existsSync(filePath), `${variantName}: missing chunk ${filePath}`);

      const buf = fs.readFileSync(filePath);
      assert(buf.byteLength === entry.fileSizeBytes, `${variantName}/${relFromModels}: size ${buf.byteLength} != ${entry.fileSizeBytes}`);
      verifyGlbHeader(buf, `${variantName}/${relFromModels}`);

      const digest = sha256Hex(buf);
      assert(
        typeof entry.sha256 === "string" && entry.sha256.length >= 16 && digest.startsWith(entry.sha256.toLowerCase()),
        `${variantName}/${relFromModels}: SHA-256 mismatch (expected prefix ${entry.sha256}, got ${digest})`
      );

      if (CHECK_DIST) {
        const distChunkPath = path.join(DIST_MODELS_DIR, relFromModels);
        assert(fs.existsSync(distChunkPath), `dist missing chunk ${distChunkPath}`);
        const distBuf = fs.readFileSync(distChunkPath);
        assert(sha256Hex(distBuf) === digest, `dist chunk hash mismatch for ${relFromModels}`);
      }

      verifiedCount++;
      totalBytes += buf.byteLength;
    }
  }

  return {
    variant: variantName,
    version: manifest.version,
    totalStructures: manifest.totalStructures,
    chunksVerified: verifiedCount,
    totalMB: Number((totalBytes / (1024 * 1024)).toFixed(2)),
  };
}

function main() {
  const male = verifyManifestChunks("chunks/manifest.json", "male_bodyparts3d");
  const female = verifyManifestChunks("chunks-female-hra/manifest.json", "female_hra");

  const protoPath = path.join(PUBLIC_MODELS_DIR, "human-anatomy-mvp.glb");
  assert(fs.existsSync(protoPath), "missing prototype fallback human-anatomy-mvp.glb");
  const protoBuf = fs.readFileSync(protoPath);
  verifyGlbHeader(protoBuf, "human-anatomy-mvp.glb");

  let distLegacyExcluded = null;
  if (CHECK_DIST) {
    assert(fs.existsSync(DIST_MODELS_DIR), "dist/models directory missing; run npm run build first");
    const legacyDistPath = path.join(DIST_MODELS_DIR, "human-anatomy-phase2.glb");
    assert(!fs.existsSync(legacyDistPath), "legacy human-anatomy-phase2.glb must be excluded from production dist/models/");
    distLegacyExcluded = true;
  }

  console.log(
    JSON.stringify(
      {
        ok: true,
        male,
        female,
        prototypeBytes: protoBuf.byteLength,
        totalModularChunksVerified: male.chunksVerified + female.chunksVerified,
        distChecked: CHECK_DIST,
        distLegacyPhase2Excluded: distLegacyExcluded,
      },
      null,
      2
    )
  );
}

main();
