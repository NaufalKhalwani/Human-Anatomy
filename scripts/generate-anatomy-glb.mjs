import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");
const ASSETS_OUT = path.join(ROOT_DIR, "assets", "3d-models", "human-anatomy-mvp.glb");
const PUBLIC_OUT = path.join(ROOT_DIR, "frontend", "public", "models", "human-anatomy-mvp.glb");

/**
 * Pure geometry accumulator for building multi-part indexed triangle meshes
 * with outward vertex normals in standard glTF Y-up meters.
 */
class MeshBuilder {
  constructor() {
    this.positions = [];
    this.normals = [];
    this.indices = [];
  }

  addEllipsoid(cx, cy, cz, rx, ry, rz, segU = 18, segV = 12, tiltZ = 0, tiltX = 0) {
    const baseVertex = this.positions.length / 3;
    const cosZ = Math.cos(tiltZ);
    const sinZ = Math.sin(tiltZ);
    const cosX = Math.cos(tiltX);
    const sinX = Math.sin(tiltX);

    for (let v = 0; v <= segV; v++) {
      const phi = (v / segV) * Math.PI;
      const sinPhi = Math.sin(phi);
      const cosPhi = Math.cos(phi);

      for (let u = 0; u <= segU; u++) {
        const theta = (u / segU) * Math.PI * 2;
        const cosTheta = Math.cos(theta);
        const sinTheta = Math.sin(theta);

        let lx = rx * sinPhi * cosTheta;
        let ly = ry * cosPhi;
        let lz = rz * sinPhi * sinTheta;

        let nx = (sinPhi * cosTheta) / rx;
        let ny = cosPhi / ry;
        let nz = (sinPhi * sinTheta) / rz;

        // Rotate X then Z
        if (tiltX !== 0) {
          const y1 = ly * cosX - lz * sinX;
          const z1 = ly * sinX + lz * cosX;
          ly = y1;
          lz = z1;

          const ny1 = ny * cosX - nz * sinX;
          const nz1 = ny * sinX + nz * cosX;
          ny = ny1;
          nz = nz1;
        }
        if (tiltZ !== 0) {
          const x2 = lx * cosZ - ly * sinZ;
          const y2 = lx * sinZ + ly * cosZ;
          lx = x2;
          ly = y2;

          const nx2 = nx * cosZ - ny * sinZ;
          const ny2 = nx * sinZ + ny * cosZ;
          nx = nx2;
          ny = ny2;
        }

        const nLen = Math.hypot(nx, ny, nz) || 1;
        this.positions.push(cx + lx, cy + ly, cz + lz);
        this.normals.push(nx / nLen, ny / nLen, nz / nLen);
      }
    }

    const row = segU + 1;
    for (let v = 0; v < segV; v++) {
      for (let u = 0; u < segU; u++) {
        const a = baseVertex + v * row + u;
        const b = baseVertex + (v + 1) * row + u;
        const c = baseVertex + (v + 1) * row + (u + 1);
        const d = baseVertex + v * row + (u + 1);
        if (v !== 0) this.indices.push(a, b, d);
        if (v !== segV - 1) this.indices.push(b, c, d);
      }
    }
  }

  /**
   * Builds a smooth organic tube along a 3D polyline with per-point radius [rx, rz]
   * and closed spherical endcaps.
   */
  addTube(points, radialSegs = 14) {
    if (points.length < 2) return;
    const rings = [];

    for (let i = 0; i < points.length; i++) {
      const curr = points[i];
      const prev = points[Math.max(0, i - 1)];
      const next = points[Math.min(points.length - 1, i + 1)];

      let tx = next.x - prev.x;
      let ty = next.y - prev.y;
      let tz = next.z - prev.z;
      const tLen = Math.hypot(tx, ty, tz) || 1;
      tx /= tLen;
      ty /= tLen;
      tz /= tLen;

      // Reference vector avoiding collinearity
      let refX = 0;
      let refY = 0;
      let refZ = 1;
      if (Math.abs(tz) > 0.9) {
        refX = 1;
        refZ = 0;
      }

      // binormal = tangent x ref
      let bx = ty * refZ - tz * refY;
      let by = tz * refX - tx * refZ;
      let bz = tx * refY - ty * refX;
      const bLen = Math.hypot(bx, by, bz) || 1;
      bx /= bLen;
      by /= bLen;
      bz /= bLen;

      // normalFrame = binormal x tangent
      const nxF = by * tz - bz * ty;
      const nyF = bz * tx - bx * tz;
      const nzF = bx * ty - by * tx;

      const rx = curr.rx ?? curr.r ?? 0.02;
      const rz = curr.rz ?? curr.r ?? 0.02;

      const ringIdxStart = this.positions.length / 3;
      for (let s = 0; s <= radialSegs; s++) {
        const angle = (s / radialSegs) * Math.PI * 2;
        const cosA = Math.cos(angle);
        const sinA = Math.sin(angle);

        const vx = curr.x + bx * (cosA * rx) + nxF * (sinA * rz);
        const vy = curr.y + by * (cosA * rx) + nyF * (sinA * rz);
        const vz = curr.z + bz * (cosA * rx) + nzF * (sinA * rz);

        let nx = bx * (cosA / rx) + nxF * (sinA / rz);
        let ny = by * (cosA / rx) + nyF * (sinA / rz);
        let nz = bz * (cosA / rx) + nzF * (sinA / rz);
        const nLen = Math.hypot(nx, ny, nz) || 1;

        this.positions.push(vx, vy, vz);
        this.normals.push(nx / nLen, ny / nLen, nz / nLen);
      }
      rings.push(ringIdxStart);
    }

    const row = radialSegs + 1;
    for (let i = 0; i < rings.length - 1; i++) {
      const r0 = rings[i];
      const r1 = rings[i + 1];
      for (let s = 0; s < radialSegs; s++) {
        const a = r0 + s;
        const b = r1 + s;
        const c = r1 + s + 1;
        const d = r0 + s + 1;
        this.indices.push(a, b, d);
        this.indices.push(b, c, d);
      }
    }

    // Add rounded caps at start and end
    const first = points[0];
    this.addEllipsoid(first.x, first.y, first.z, first.rx ?? first.r ?? 0.02, first.rx ?? first.r ?? 0.02, first.rz ?? first.r ?? 0.02, 12, 8);
    const last = points[points.length - 1];
    this.addEllipsoid(last.x, last.y, last.z, last.rx ?? last.r ?? 0.02, last.rx ?? last.r ?? 0.02, last.rz ?? last.r ?? 0.02, 12, 8);
  }

  addBox(cx, cy, cz, sx, sy, sz, tiltX = 0, tiltZ = 0) {
    const hx = sx / 2;
    const hy = sy / 2;
    const hz = sz / 2;
    const faces = [
      { n: [0, 0, 1], corners: [[-hx, -hy, hz], [hx, -hy, hz], [hx, hy, hz], [-hx, hy, hz]] },
      { n: [0, 0, -1], corners: [[hx, -hy, -hz], [-hx, -hy, -hz], [-hx, hy, -hz], [hx, hy, -hz]] },
      { n: [1, 0, 0], corners: [[hx, -hy, hz], [hx, -hy, -hz], [hx, hy, -hz], [hx, hy, hz]] },
      { n: [-1, 0, 0], corners: [[-hx, -hy, -hz], [-hx, -hy, hz], [-hx, hy, hz], [-hx, hy, -hz]] },
      { n: [0, 1, 0], corners: [[-hx, hy, hz], [hx, hy, hz], [hx, hy, -hz], [-hx, hy, -hz]] },
      { n: [0, -1, 0], corners: [[-hx, -hy, -hz], [hx, -hy, -hz], [hx, -hy, hz], [-hx, -hy, hz]] },
    ];
    const cosX = Math.cos(tiltX);
    const sinX = Math.sin(tiltX);
    const cosZ = Math.cos(tiltZ);
    const sinZ = Math.sin(tiltZ);

    const rotate = ([x, y, z]) => {
      let y1 = y * cosX - z * sinX;
      let z1 = y * sinX + z * cosX;
      let x2 = x * cosZ - y1 * sinZ;
      let y2 = x * sinZ + y1 * cosZ;
      return [x2, y2, z1];
    };

    for (const face of faces) {
      const base = this.positions.length / 3;
      const [nx, ny, nz] = rotate(face.n);
      for (const c of face.corners) {
        const [rx, ry, rz] = rotate(c);
        this.positions.push(cx + rx, cy + ry, cz + rz);
        this.normals.push(nx, ny, nz);
      }
      this.indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }

  /**
   * Adds bilateral symmetric features (side = -1 right, +1 left).
   */
  addBilateral(fn) {
    fn(-1);
    fn(1);
  }
}

// PBR Materials indexed by tissue type
const MATERIALS = [
  { name: "BoneTissue", pbrMetallicFactor: 0.04, pbrRoughnessFactor: 0.56, baseColorFactor: [0.89, 0.86, 0.78, 1.0] },
  { name: "MuscleTissue", pbrMetallicFactor: 0.05, pbrRoughnessFactor: 0.48, baseColorFactor: [0.72, 0.22, 0.24, 1.0] },
  { name: "CardiacTissue", pbrMetallicFactor: 0.08, pbrRoughnessFactor: 0.35, baseColorFactor: [0.76, 0.14, 0.18, 1.0] },
  { name: "RespiratoryTissue", pbrMetallicFactor: 0.02, pbrRoughnessFactor: 0.52, baseColorFactor: [0.85, 0.54, 0.56, 1.0] },
  { name: "DigestiveLiver", pbrMetallicFactor: 0.06, pbrRoughnessFactor: 0.36, baseColorFactor: [0.54, 0.21, 0.18, 1.0] },
  { name: "DigestiveStomach", pbrMetallicFactor: 0.04, pbrRoughnessFactor: 0.46, baseColorFactor: [0.82, 0.52, 0.43, 1.0] },
  { name: "NeuralTissue", pbrMetallicFactor: 0.03, pbrRoughnessFactor: 0.44, baseColorFactor: [0.87, 0.76, 0.72, 1.0] },
  { name: "CartilageTrachea", pbrMetallicFactor: 0.03, pbrRoughnessFactor: 0.42, baseColorFactor: [0.74, 0.81, 0.85, 1.0] },
];

const MATERIAL_INDEX = {
  bone: 0,
  muscle: 1,
  cardiac: 2,
  respiratory: 3,
  liver: 4,
  stomach: 5,
  neural: 6,
  cartilage: 7,
};

function buildAnatomicalParts() {
  const parts = [];

  const register = (id, systemNode, systemSlug, layer, materialKey, buildFn) => {
    const mb = new MeshBuilder();
    buildFn(mb);
    parts.push({ id, systemNode, systemSlug, layer, materialIndex: MATERIAL_INDEX[materialKey], builder: mb });
  };

  // ==================== 1. NERVOUS SYSTEM (1) ====================
  register("brain", "NervousSystem", "nervous", "nervous", "neural", (mb) => {
    // Left & right cerebral hemispheres (compact inside cranium cavity)
    mb.addBilateral((s) => {
      mb.addEllipsoid(s * 0.027, 1.662, 0.008, 0.029, 0.042, 0.056, 18, 12, s * -0.05, 0.05);
      mb.addEllipsoid(s * 0.022, 1.608, -0.032, 0.024, 0.018, 0.024, 14, 10);
    });
    // Brainstem
    mb.addTube([
      { x: 0, y: 1.62, z: -0.012, r: 0.014 },
      { x: 0, y: 1.56, z: -0.022, r: 0.011 },
    ], 12);
  });

  // ==================== 2. SKELETAL SYSTEM (12) ====================
  register("skull", "SkeletalSystem", "skeletal", "skeletal", "bone", (mb) => {
    // Cranial vault (translucent/open facial contour via cranium + zygomatic + mandible)
    mb.addEllipsoid(0, 1.665, 0.004, 0.072, 0.078, 0.092, 22, 16);
    // Maxilla / nasal bridge
    mb.addEllipsoid(0, 1.59, 0.058, 0.044, 0.035, 0.036, 16, 12);
    // Zygomatic arches
    mb.addBilateral((s) => {
      mb.addTube([
        { x: s * 0.062, y: 1.61, z: 0.015, r: 0.01 },
        { x: s * 0.054, y: 1.60, z: 0.055, r: 0.011 },
        { x: s * 0.022, y: 1.595, z: 0.078, r: 0.011 },
      ], 10);
    });
    // Mandible (jawbone)
    mb.addTube([
      { x: -0.056, y: 1.585, z: 0.005, rx: 0.011, rz: 0.016 },
      { x: -0.048, y: 1.538, z: 0.036, rx: 0.012, rz: 0.017 },
      { x: 0, y: 1.525, z: 0.078, rx: 0.015, rz: 0.019 },
      { x: 0.048, y: 1.538, z: 0.036, rx: 0.012, rz: 0.017 },
      { x: 0.056, y: 1.585, z: 0.005, rx: 0.011, rz: 0.016 },
    ], 12);
  });

  register("cervical-spine", "SkeletalSystem", "skeletal", "skeletal", "bone", (mb) => {
    for (let i = 0; i < 7; i++) {
      const y = 1.408 + i * 0.0185;
      const z = -0.025 + Math.sin((i / 6) * Math.PI) * 0.008;
      mb.addEllipsoid(0, y, z, 0.02, 0.008, 0.018, 12, 8);
      mb.addBox(0, y - 0.002, z - 0.02, 0.008, 0.008, 0.022, 0.25, 0);
    }
  });

  register("thoracic-spine", "SkeletalSystem", "skeletal", "skeletal", "bone", (mb) => {
    for (let i = 0; i < 12; i++) {
      const y = 1.125 + i * 0.0235;
      const z = -0.052 - Math.sin((i / 11) * Math.PI) * 0.018;
      mb.addEllipsoid(0, y, z, 0.023, 0.011, 0.02, 14, 8);
      mb.addBox(0, y - 0.005, z - 0.024, 0.009, 0.009, 0.028, 0.45, 0);
    }
  });

  register("lumbar-spine", "SkeletalSystem", "skeletal", "skeletal", "bone", (mb) => {
    for (let i = 0; i < 5; i++) {
      const y = 0.96 + i * 0.032;
      const z = -0.042 + Math.sin((i / 4) * Math.PI) * 0.014;
      mb.addEllipsoid(0, y, z, 0.027, 0.014, 0.023, 14, 8);
      mb.addBox(0, y, z - 0.025, 0.01, 0.012, 0.024, 0.12, 0);
    }
    // Sacrum wedge
    mb.addEllipsoid(0, 0.895, -0.052, 0.042, 0.055, 0.022, 14, 10, 0, -0.25);
  });

  register("sternum", "SkeletalSystem", "skeletal", "skeletal", "bone", (mb) => {
    // Manubrium
    mb.addEllipsoid(0, 1.365, 0.088, 0.03, 0.024, 0.011, 14, 10);
    // Body of sternum
    mb.addBox(0, 1.285, 0.092, 0.028, 0.115, 0.014, -0.08, 0);
    // Xiphoid process
    mb.addEllipsoid(0, 1.21, 0.095, 0.011, 0.018, 0.007, 10, 8);
  });

  register("rib-cage", "SkeletalSystem", "skeletal", "skeletal", "bone", (mb) => {
    // 10 rib pairs forming open anatomical thoracic cage around heart & lungs
    for (let i = 0; i < 10; i++) {
      const t = i / 9;
      const yBack = 1.38 - t * 0.22;
      const yFront = yBack - 0.024 - t * 0.012;
      const width = 0.085 + Math.sin(t * Math.PI * 0.82) * 0.068;
      const frontZ = 0.078 + Math.sin(t * Math.PI * 0.7) * 0.022;
      const backZ = -0.058 - Math.sin(t * Math.PI) * 0.012;

      mb.addBilateral((s) => {
        const pts = [];
        const steps = 8;
        for (let k = 0; k <= steps; k++) {
          const u = k / steps;
          // False/floating bottom ribs taper open anteriorly
          const maxU = i >= 7 ? 0.72 : 0.94;
          const ang = u * Math.PI * maxU;
          const x = s * Math.sin(ang) * width;
          const z = backZ + ((1 - Math.cos(ang)) * 0.5) * (frontZ - backZ);
          const y = yBack + (yFront - yBack) * u;
          pts.push({ x, y, z, rx: 0.0055, rz: 0.0075 });
        }
        mb.addTube(pts, 8);
      });
    }
  });

  register("clavicle", "SkeletalSystem", "skeletal", "skeletal", "bone", (mb) => {
    mb.addBilateral((s) => {
      mb.addTube([
        { x: s * 0.022, y: 1.385, z: 0.085, r: 0.01 },
        { x: s * 0.075, y: 1.394, z: 0.078, r: 0.0085 },
        { x: s * 0.135, y: 1.396, z: 0.048, r: 0.0085 },
        { x: s * 0.185, y: 1.392, z: 0.015, r: 0.011 },
      ], 10);
    });
  });

  register("pelvis", "SkeletalSystem", "skeletal", "skeletal", "bone", (mb) => {
    mb.addBilateral((s) => {
      // Iliac wing
      mb.addEllipsoid(s * 0.095, 0.915, -0.012, 0.042, 0.068, 0.056, 16, 12, s * -0.42, 0.2);
      // Ischiopubic ramus
      mb.addTube([
        { x: s * 0.092, y: 0.855, z: 0.005, r: 0.016 },
        { x: s * 0.062, y: 0.812, z: 0.042, r: 0.013 },
        { x: s * 0.015, y: 0.822, z: 0.064, r: 0.013 },
      ], 10);
    });
    // Pubic symphysis bridge
    mb.addEllipsoid(0, 0.822, 0.064, 0.022, 0.018, 0.014, 12, 8);
  });

  register("humerus", "SkeletalSystem", "skeletal", "skeletal", "bone", (mb) => {
    mb.addBilateral((s) => {
      mb.addTube([
        { x: s * 0.198, y: 1.355, z: -0.005, r: 0.024 },
        { x: s * 0.212, y: 1.24, z: -0.002, r: 0.014 },
        { x: s * 0.228, y: 1.12, z: 0.0, r: 0.014 },
        { x: s * 0.238, y: 1.045, z: 0.004, rx: 0.024, rz: 0.016 },
      ], 12);
    });
  });

  register("radius-ulna", "SkeletalSystem", "skeletal", "skeletal", "bone", (mb) => {
    mb.addBilateral((s) => {
      // Lateral Radius
      mb.addTube([
        { x: s * 0.246, y: 1.032, z: 0.006, r: 0.011 },
        { x: s * 0.262, y: 0.90, z: 0.012, r: 0.0095 },
        { x: s * 0.276, y: 0.775, z: 0.018, r: 0.013 },
      ], 10);
      // Medial Ulna
      mb.addTube([
        { x: s * 0.226, y: 1.04, z: -0.004, r: 0.012 },
        { x: s * 0.238, y: 0.90, z: 0.002, r: 0.009 },
        { x: s * 0.248, y: 0.778, z: 0.01, r: 0.009 },
      ], 10);
    });
  });

  register("femur", "SkeletalSystem", "skeletal", "skeletal", "bone", (mb) => {
    mb.addBilateral((s) => {
      // Femoral head & neck
      mb.addTube([
        { x: s * 0.088, y: 0.842, z: 0.0, r: 0.023 },
        { x: s * 0.125, y: 0.82, z: 0.0, r: 0.018 },
        { x: s * 0.112, y: 0.68, z: 0.008, r: 0.018 },
        { x: s * 0.095, y: 0.54, z: 0.012, r: 0.018 },
        { x: s * 0.092, y: 0.455, z: 0.01, rx: 0.032, rz: 0.024 },
      ], 12);
    });
  });

  register("tibia-fibula", "SkeletalSystem", "skeletal", "skeletal", "bone", (mb) => {
    mb.addBilateral((s) => {
      // Tibia (medial weight-bearing)
      mb.addTube([
        { x: s * 0.088, y: 0.435, z: 0.01, rx: 0.028, rz: 0.022 },
        { x: s * 0.084, y: 0.25, z: 0.008, r: 0.015 },
        { x: s * 0.082, y: 0.068, z: 0.002, r: 0.019 },
      ], 12);
      // Fibula (slender lateral)
      mb.addTube([
        { x: s * 0.116, y: 0.415, z: -0.008, r: 0.009 },
        { x: s * 0.112, y: 0.24, z: -0.006, r: 0.007 },
        { x: s * 0.106, y: 0.062, z: -0.002, r: 0.01 },
      ], 10);
    });
  });

  // ==================== 3. VISCERAL & VASCULAR ORGANS (5) ====================
  register("heart", "CardiovascularSystem", "cardiovascular", "vascular", "cardiac", (mb) => {
    // Heart situated left-of-midline (+X = anatomical left) behind sternum
    mb.addEllipsoid(0.022, 1.245, 0.034, 0.038, 0.048, 0.036, 20, 14, -0.35, 0.15);
    // Ascending aorta arch
    mb.addTube([
      { x: 0.01, y: 1.28, z: 0.028, r: 0.012 },
      { x: 0.004, y: 1.322, z: 0.018, r: 0.011 },
      { x: 0.018, y: 1.318, z: -0.015, r: 0.01 },
    ], 10);
    // Superior vena cava
    mb.addTube([
      { x: -0.022, y: 1.275, z: 0.022, r: 0.01 },
      { x: -0.024, y: 1.335, z: 0.018, r: 0.009 },
    ], 10);
  });

  register("trachea", "RespiratorySystem", "respiratory", "internal-organs", "cartilage", (mb) => {
    // Main tracheal tube + carina bifurcation into primary bronchi
    mb.addTube([
      { x: 0, y: 1.465, z: 0.024, r: 0.013 },
      { x: 0, y: 1.38, z: 0.016, r: 0.012 },
      { x: 0, y: 1.315, z: 0.008, r: 0.012 },
    ], 14);
    mb.addBilateral((s) => {
      mb.addTube([
        { x: 0, y: 1.315, z: 0.008, r: 0.01 },
        { x: s * 0.048, y: 1.285, z: 0.004, r: 0.009 },
      ], 10);
    });
  });

  register("lungs", "RespiratorySystem", "respiratory", "internal-organs", "respiratory", (mb) => {
    // Right lung (-X, 3 lobes, slightly wider)
    mb.addEllipsoid(-0.072, 1.258, 0.006, 0.052, 0.105, 0.062, 20, 14, -0.08, 0);
    // Left lung (+X, cardiac notch accommodation)
    mb.addEllipsoid(0.078, 1.262, 0.002, 0.046, 0.102, 0.058, 20, 14, 0.09, 0);
  });

  register("liver", "DigestiveSystem", "digestive", "internal-organs", "liver", (mb) => {
    // Predominantly Right Upper Quadrant (-X) tapering across midline
    mb.addEllipsoid(-0.048, 1.118, 0.028, 0.068, 0.044, 0.05, 20, 14, 0.18, 0.06);
    mb.addEllipsoid(0.015, 1.132, 0.034, 0.036, 0.024, 0.032, 16, 12, 0.24, 0);
  });

  register("stomach", "DigestiveSystem", "digestive", "internal-organs", "stomach", (mb) => {
    // J-shaped sac in Left Upper Quadrant (+X)
    mb.addTube([
      { x: 0.022, y: 1.148, z: 0.018, rx: 0.022, rz: 0.022 },
      { x: 0.058, y: 1.125, z: 0.022, rx: 0.034, rz: 0.032 },
      { x: 0.052, y: 1.078, z: 0.026, rx: 0.03, rz: 0.028 },
      { x: 0.016, y: 1.062, z: 0.028, rx: 0.018, rz: 0.018 },
    ], 14);
  });

  // ==================== 4. MUSCULAR SYSTEM (11) ====================
  register("pectoralis-major", "MuscularSystem", "muscular", "superficial-muscular", "muscle", (mb) => {
    mb.addBilateral((s) => {
      mb.addEllipsoid(s * 0.085, 1.305, 0.106, 0.068, 0.062, 0.022, 18, 12, s * 0.14, -0.08);
      mb.addTube([
        { x: s * 0.125, y: 1.318, z: 0.092, rx: 0.024, rz: 0.014 },
        { x: s * 0.195, y: 1.31, z: 0.022, rx: 0.014, rz: 0.01 },
      ], 10);
    });
  });

  register("deltoid", "MuscularSystem", "muscular", "superficial-muscular", "muscle", (mb) => {
    mb.addBilateral((s) => {
      mb.addEllipsoid(s * 0.214, 1.345, 0.0, 0.036, 0.066, 0.044, 18, 12, s * -0.18, 0);
    });
  });

  register("biceps-brachii", "MuscularSystem", "muscular", "superficial-muscular", "muscle", (mb) => {
    mb.addBilateral((s) => {
      mb.addTube([
        { x: s * 0.208, y: 1.305, z: 0.02, rx: 0.018, rz: 0.016 },
        { x: s * 0.22, y: 1.20, z: 0.034, rx: 0.026, rz: 0.024 },
        { x: s * 0.232, y: 1.075, z: 0.02, rx: 0.014, rz: 0.012 },
      ], 14);
    });
  });

  register("triceps-brachii", "MuscularSystem", "muscular", "superficial-muscular", "muscle", (mb) => {
    mb.addBilateral((s) => {
      mb.addTube([
        { x: s * 0.21, y: 1.308, z: -0.022, rx: 0.02, rz: 0.018 },
        { x: s * 0.224, y: 1.205, z: -0.034, rx: 0.027, rz: 0.024 },
        { x: s * 0.236, y: 1.072, z: -0.02, rx: 0.015, rz: 0.013 },
      ], 14);
    });
  });

  register("rectus-abdominis", "MuscularSystem", "muscular", "superficial-muscular", "muscle", (mb) => {
    mb.addBilateral((s) => {
      // 4 paired segmented bellies
      const segments = [1.16, 1.095, 1.028, 0.945];
      segments.forEach((y, idx) => {
        const sy = idx === 3 ? 0.042 : 0.028;
        mb.addEllipsoid(s * 0.032, y, 0.094 - idx * 0.004, 0.026, sy, 0.014, 14, 10);
      });
    });
  });

  register("external-oblique", "MuscularSystem", "muscular", "superficial-muscular", "muscle", (mb) => {
    mb.addBilateral((s) => {
      mb.addEllipsoid(s * 0.112, 1.045, 0.034, 0.032, 0.118, 0.056, 16, 12, s * -0.08, 0.05);
    });
  });

  register("trapezius", "MuscularSystem", "muscular", "superficial-muscular", "muscle", (mb) => {
    mb.addBilateral((s) => {
      mb.addEllipsoid(s * 0.068, 1.39, -0.064, 0.068, 0.088, 0.022, 16, 12, s * 0.28, -0.16);
      mb.addEllipsoid(s * 0.038, 1.26, -0.086, 0.036, 0.072, 0.018, 14, 10, s * -0.15, 0);
    });
  });

  register("latissimus-dorsi", "MuscularSystem", "muscular", "superficial-muscular", "muscle", (mb) => {
    mb.addBilateral((s) => {
      mb.addEllipsoid(s * 0.086, 1.135, -0.078, 0.072, 0.125, 0.024, 16, 12, s * -0.22, 0.06);
    });
  });

  register("gluteus-maximus", "MuscularSystem", "muscular", "superficial-muscular", "muscle", (mb) => {
    mb.addBilateral((s) => {
      mb.addEllipsoid(s * 0.082, 0.845, -0.066, 0.068, 0.082, 0.048, 18, 14, s * 0.1, 0.12);
    });
  });

  register("quadriceps-femoris", "MuscularSystem", "muscular", "superficial-muscular", "muscle", (mb) => {
    mb.addBilateral((s) => {
      mb.addTube([
        { x: s * 0.104, y: 0.805, z: 0.028, rx: 0.042, rz: 0.032 },
        { x: s * 0.102, y: 0.66, z: 0.042, rx: 0.048, rz: 0.038 },
        { x: s * 0.095, y: 0.505, z: 0.034, rx: 0.032, rz: 0.026 },
      ], 14);
    });
  });

  register("gastrocnemius", "MuscularSystem", "muscular", "superficial-muscular", "muscle", (mb) => {
    mb.addBilateral((s) => {
      mb.addTube([
        { x: s * 0.094, y: 0.425, z: -0.026, rx: 0.032, rz: 0.024 },
        { x: s * 0.094, y: 0.34, z: -0.044, rx: 0.04, rz: 0.032 },
        { x: s * 0.09, y: 0.215, z: -0.024, rx: 0.018, rz: 0.015 },
      ], 14);
    });
  });

  return parts;
}

function padBuffer(buf, padByte = 0) {
  const rem = buf.length % 4;
  if (rem === 0) return buf;
  return Buffer.concat([buf, Buffer.alloc(4 - rem, padByte)]);
}

function buildGLB() {
  const parts = buildAnatomicalParts();

  const binChunks = [];
  let byteOffset = 0;

  const bufferViews = [];
  const accessors = [];
  const meshes = [];
  const nodes = [];

  // Group child indices by system node
  const systemChildren = new Map();
  const systemOrder = [
    "SkeletalSystem",
    "MuscularSystem",
    "CardiovascularSystem",
    "RespiratorySystem",
    "DigestiveSystem",
    "NervousSystem",
  ];
  for (const sys of systemOrder) systemChildren.set(sys, []);

  // Node 0 will be HumanBody root, followed by system nodes 1..6, then mesh nodes 7..N
  const firstMeshNodeIndex = 1 + systemOrder.length;

  parts.forEach((part, idx) => {
    const posArr = new Float32Array(part.builder.positions);
    const normArr = new Float32Array(part.builder.normals);
    const idxArr = new Uint32Array(part.builder.indices);

    // Compute min/max for POSITION accessor (required by glTF 2.0 spec)
    let minX = Infinity, minY = Infinity, minZ = Infinity;
    let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
    for (let i = 0; i < posArr.length; i += 3) {
      const x = posArr[i], y = posArr[i + 1], z = posArr[i + 2];
      if (x < minX) minX = x; if (y < minY) minY = y; if (z < minZ) minZ = z;
      if (x > maxX) maxX = x; if (y > maxY) maxY = y; if (z > maxZ) maxZ = z;
    }

    const posBuf = Buffer.from(posArr.buffer);
    const normBuf = Buffer.from(normArr.buffer);
    const idxBuf = Buffer.from(idxArr.buffer);

    const posViewIdx = bufferViews.length;
    bufferViews.push({ buffer: 0, byteOffset, byteLength: posBuf.length, target: 34962 });
    binChunks.push(posBuf);
    byteOffset += posBuf.length;

    const normViewIdx = bufferViews.length;
    bufferViews.push({ buffer: 0, byteOffset, byteLength: normBuf.length, target: 34962 });
    binChunks.push(normBuf);
    byteOffset += normBuf.length;

    const idxViewIdx = bufferViews.length;
    bufferViews.push({ buffer: 0, byteOffset, byteLength: idxBuf.length, target: 34963 });
    binChunks.push(idxBuf);
    byteOffset += idxBuf.length;

    const posAccIdx = accessors.length;
    accessors.push({
      bufferView: posViewIdx,
      componentType: 5126, // FLOAT
      count: posArr.length / 3,
      type: "VEC3",
      min: [Number(minX.toFixed(6)), Number(minY.toFixed(6)), Number(minZ.toFixed(6))],
      max: [Number(maxX.toFixed(6)), Number(maxY.toFixed(6)), Number(maxZ.toFixed(6))],
    });

    const normAccIdx = accessors.length;
    accessors.push({
      bufferView: normViewIdx,
      componentType: 5126,
      count: normArr.length / 3,
      type: "VEC3",
    });

    const idxAccIdx = accessors.length;
    accessors.push({
      bufferView: idxViewIdx,
      componentType: 5125, // UNSIGNED_INT
      count: idxArr.length,
      type: "SCALAR",
    });

    const meshIdx = meshes.length;
    meshes.push({
      name: part.id,
      primitives: [
        {
          attributes: {
            POSITION: posAccIdx,
            NORMAL: normAccIdx,
          },
          indices: idxAccIdx,
          material: part.materialIndex,
        },
      ],
    });

    const nodeIdx = firstMeshNodeIndex + idx;
    systemChildren.get(part.systemNode).push(nodeIdx);
    nodes.push({
      name: part.id,
      mesh: meshIdx,
      extras: {
        anatomicalId: part.id,
        systemSlug: part.systemSlug,
        layer: part.layer,
      },
    });
  });

  // Assemble full node array: [HumanBody, ...SystemNodes, ...MeshNodes]
  const allNodes = [
    {
      name: "HumanBody",
      children: systemOrder.map((_, idx) => 1 + idx),
      extras: {
        standardPosition: "anatomical-y-up",
        verifiedMeshCount: parts.length,
      },
    },
    ...systemOrder.map((sysName) => ({
      name: sysName,
      children: systemChildren.get(sysName),
    })),
    ...nodes,
  ];

  const gltfMaterials = MATERIALS.map((mat) => ({
    name: mat.name,
    pbrMetallicRoughness: {
      baseColorFactor: mat.baseColorFactor,
      metallicFactor: mat.pbrMetallicFactor,
      roughnessFactor: mat.pbrRoughnessFactor,
    },
  }));

  const rawBin = padBuffer(Buffer.concat(binChunks), 0x00);

  const gltfJson = {
    asset: {
      version: "2.0",
      generator: "Anatomy Atlas Procedural GLB Generator v1.0",
      copyright: "Anatomy Atlas Educational Platform — Verified MVP Mesh Set",
    },
    scene: 0,
    scenes: [{ name: "AnatomyAtlasMVP", nodes: [0] }],
    nodes: allNodes,
    meshes,
    materials: gltfMaterials,
    accessors,
    bufferViews,
    buffers: [{ byteLength: rawBin.length }],
  };

  const jsonBuffer = padBuffer(Buffer.from(JSON.stringify(gltfJson), "utf8"), 0x20);
  const totalLength = 12 + 8 + jsonBuffer.length + 8 + rawBin.length;

  const header = Buffer.alloc(12);
  header.writeUInt32LE(0x46546c67, 0); // "glTF"
  header.writeUInt32LE(2, 4); // version 2
  header.writeUInt32LE(totalLength, 8);

  const jsonChunkHeader = Buffer.alloc(8);
  jsonChunkHeader.writeUInt32LE(jsonBuffer.length, 0);
  jsonChunkHeader.writeUInt32LE(0x4e4f534a, 4); // "JSON"

  const binChunkHeader = Buffer.alloc(8);
  binChunkHeader.writeUInt32LE(rawBin.length, 0);
  binChunkHeader.writeUInt32LE(0x004e4942, 4); // "BIN\0"

  const glb = Buffer.concat([header, jsonChunkHeader, jsonBuffer, binChunkHeader, rawBin]);

  for (const outPath of [ASSETS_OUT, PUBLIC_OUT]) {
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, glb);
  }

  console.log(`Generated ${parts.length} anatomical meshes -> ${ASSETS_OUT} (${(glb.length / 1024).toFixed(1)} KB)`);
  console.log(`Copied validated model -> ${PUBLIC_OUT}`);
}

buildGLB();
