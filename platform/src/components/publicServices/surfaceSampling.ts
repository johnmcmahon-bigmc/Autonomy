/**
 * Area-weighted uniform sampling of points on a triangle soup, with per-point
 * flat surface normals.
 *
 * Used by TealFaceMorph to scatter particles evenly across the head's *skin*
 * (rather than piling onto mesh vertices) AND to shade each particle by the
 * angle of the surface it sits on — that's what makes eyes, nose and mouth
 * read as features instead of a flat green silhouette. The normal is
 * essentially free: we already compute each triangle's cross product for area
 * weighting; normalising it IS the surface normal.
 *
 * Deliberately three.js-free and pure (injectable RNG) so it can be exercised
 * by a plain Node script without WebGL or a test runner.
 */

export interface SampledSurface {
  /** Flat xyz array — 3 floats per point. */
  positions: Float32Array;
  /** Flat xyz array — 3 floats per point. Unit-length flat triangle normals. */
  normals: Float32Array;
}

/**
 * @param triangles Non-indexed positions — 9 floats (3 vertices) per triangle,
 *                  as produced by OBJLoader geometry.
 * @param count     Number of points to generate.
 * @param random    RNG in [0,1); injectable for deterministic tests.
 */
export function sampleSurfacePoints(
  triangles: Float32Array,
  count: number,
  random: () => number = Math.random,
): SampledSurface {
  const triCount = Math.floor(triangles.length / 9);
  const positions = new Float32Array(count * 3);
  const normals = new Float32Array(count * 3);
  if (triCount === 0 || count === 0) return { positions, normals };

  // Cumulative area table + per-triangle unit normal cache. Degenerate
  // triangles get ~zero mass and effectively never get picked.
  const cumArea = new Float64Array(triCount);
  const triNormals = new Float32Array(triCount * 3);
  let total = 0;
  for (let t = 0; t < triCount; t++) {
    const o = t * 9;
    const e1x = triangles[o + 3] - triangles[o];
    const e1y = triangles[o + 4] - triangles[o + 1];
    const e1z = triangles[o + 5] - triangles[o + 2];
    const e2x = triangles[o + 6] - triangles[o];
    const e2y = triangles[o + 7] - triangles[o + 1];
    const e2z = triangles[o + 8] - triangles[o + 2];
    const cx = e1y * e2z - e1z * e2y;
    const cy = e1z * e2x - e1x * e2z;
    const cz = e1x * e2y - e1y * e2x;
    const len = Math.hypot(cx, cy, cz);
    total += 0.5 * len;
    cumArea[t] = total;
    const n = t * 3;
    if (len > 0) {
      triNormals[n] = cx / len;
      triNormals[n + 1] = cy / len;
      triNormals[n + 2] = cz / len;
    } else {
      // Degenerate → defined fallback so downstream shading stays finite.
      triNormals[n] = 0;
      triNormals[n + 1] = 0;
      triNormals[n + 2] = 1;
    }
  }

  // All-degenerate soup: fall back to picking existing vertices with a
  // defined +Z normal so callers still get finite positions/normals.
  if (total === 0) {
    const vertexCount = Math.floor(triangles.length / 3);
    for (let i = 0; i < count; i++) {
      const o = Math.floor(random() * vertexCount) * 3;
      const p = i * 3;
      positions[p] = triangles[o];
      positions[p + 1] = triangles[o + 1];
      positions[p + 2] = triangles[o + 2];
      normals[p] = 0;
      normals[p + 1] = 0;
      normals[p + 2] = 1;
    }
    return { positions, normals };
  }

  for (let i = 0; i < count; i++) {
    // Pick a triangle with probability proportional to its area.
    const r = random() * total;
    let lo = 0;
    let hi = triCount - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (cumArea[mid] < r) lo = mid + 1;
      else hi = mid;
    }
    const o = lo * 9;
    const n = lo * 3;

    // Uniform barycentric sample (fold the unit square onto the triangle).
    let u = random();
    let v = random();
    if (u + v > 1) {
      u = 1 - u;
      v = 1 - v;
    }
    const w = 1 - u - v;
    const p = i * 3;
    positions[p] = triangles[o] * w + triangles[o + 3] * u + triangles[o + 6] * v;
    positions[p + 1] = triangles[o + 1] * w + triangles[o + 4] * u + triangles[o + 7] * v;
    positions[p + 2] = triangles[o + 2] * w + triangles[o + 5] * u + triangles[o + 8] * v;
    normals[p] = triNormals[n];
    normals[p + 1] = triNormals[n + 1];
    normals[p + 2] = triNormals[n + 2];
  }
  return { positions, normals };
}

/**
 * Uniform fit transform for a point cloud into the camera frustum at a fixed
 * distance. Replaces hand-tuned faceScale/yOffset magic numbers — guarantees
 * the whole head sits inside the visible frame with room for parallax swing.
 *
 * @param positions Flat xyz array to fit.
 * @param fovDeg    Vertical field of view in degrees.
 * @param aspect    Viewport aspect (width / height).
 * @param distance  Camera distance from origin along +Z.
 * @param fill      Fraction of the frustum the cloud should occupy (0..1).
 *                  Default 0.76 leaves ~24% margin for parallax + sway.
 */
export function computeFitTransform(
  positions: Float32Array,
  fovDeg: number,
  aspect: number,
  distance: number,
  fill = 0.76,
): { scale: number; cx: number; cy: number; cz: number } {
  if (positions.length < 3) return { scale: 1, cx: 0, cy: 0, cz: 0 };
  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i], y = positions[i + 1], z = positions[i + 2];
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
    if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
  }
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const cz = (minZ + maxZ) / 2;
  const dx = Math.max(maxX - minX, 1e-6);
  const dy = Math.max(maxY - minY, 1e-6);

  // Half-extents of the frustum at the given distance.
  const halfH = Math.tan((fovDeg * Math.PI) / 180 / 2) * distance;
  const halfW = halfH * aspect;
  const targetH = halfH * 2 * fill;
  const targetW = halfW * 2 * fill;

  const scale = Math.min(targetH / dy, targetW / dx);
  return { scale, cx, cy, cz };
}
