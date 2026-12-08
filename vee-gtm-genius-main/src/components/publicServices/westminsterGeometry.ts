/**
 * Parametric 3D massing of the Palace of Westminster riverfront — Victoria
 * Tower, the palace facade with its repeating bays, the Central Tower spire,
 * Elizabeth Tower (Big Ben), Westminster Bridge and the background block —
 * emitted as a raw triangle soup (9 floats per triangle) ready for
 * `sampleSurfacePoints`.
 *
 * Deliberately three.js-free and pure so the whole skyline can be generated
 * and sanity-checked in a plain Node script. Units are roughly metres;
 * ground/water line is y = 0; the river runs along +z (toward the camera).
 *
 * The goal is a *silhouette-faithful stylisation* of the classic riverfront
 * view, not survey-grade architecture — viewed straight on it should read
 * like the flat illustration; viewed from above it reveals real depth.
 */

export interface WestminsterScene {
  /** Building + bridge triangle soup, 9 floats per triangle. */
  soup: Float32Array;
  /** Clock face centre (front of Elizabeth Tower) and radius. */
  clock: { x: number; y: number; z: number; r: number };
  /** Lamp-glow positions along the bridge parapet. */
  lamps: Array<{ x: number; y: number; z: number }>;
  /** London Eye ring — centre + radius, drawn as faint particles. */
  eye: { x: number; y: number; z: number; r: number };
}

/** Push an axis-aligned box: centre (cx, cz), sitting on baseY, size w×h×d. */
function pushBox(a: number[], cx: number, baseY: number, cz: number, w: number, h: number, d: number) {
  const x0 = cx - w / 2, x1 = cx + w / 2;
  const y0 = baseY, y1 = baseY + h;
  const z0 = cz - d / 2, z1 = cz + d / 2;
  // 6 faces, 2 triangles each. Winding is irrelevant downstream (shading and
  // alpha both use abs()), so keep it simple.
  const quads: number[][] = [
    [x0, y0, z1, x1, y0, z1, x1, y1, z1, x0, y1, z1], // front
    [x1, y0, z0, x0, y0, z0, x0, y1, z0, x1, y1, z0], // back
    [x0, y0, z0, x0, y0, z1, x0, y1, z1, x0, y1, z0], // left
    [x1, y0, z1, x1, y0, z0, x1, y1, z0, x1, y1, z1], // right
    [x0, y1, z1, x1, y1, z1, x1, y1, z0, x0, y1, z0], // top
    [x0, y0, z0, x1, y0, z0, x1, y0, z1, x0, y0, z1], // bottom
  ];
  for (const q of quads) {
    a.push(q[0], q[1], q[2], q[3], q[4], q[5], q[6], q[7], q[8]);
    a.push(q[0], q[1], q[2], q[6], q[7], q[8], q[9], q[10], q[11]);
  }
}

/** Push a pyramid (spire/pinnacle cap): square base w×d on baseY, apex at h. */
function pushPyramid(a: number[], cx: number, baseY: number, cz: number, w: number, d: number, h: number) {
  const x0 = cx - w / 2, x1 = cx + w / 2;
  const z0 = cz - d / 2, z1 = cz + d / 2;
  const ax = cx, ay = baseY + h, az = cz;
  a.push(x0, baseY, z1, x1, baseY, z1, ax, ay, az); // front
  a.push(x1, baseY, z0, x0, baseY, z0, ax, ay, az); // back
  a.push(x0, baseY, z0, x0, baseY, z1, ax, ay, az); // left
  a.push(x1, baseY, z1, x1, baseY, z0, ax, ay, az); // right
}

/** Push a pitched roof: triangular prism running along x, ridge at baseY+h. */
function pushRoof(a: number[], cx: number, baseY: number, cz: number, w: number, h: number, d: number) {
  const x0 = cx - w / 2, x1 = cx + w / 2;
  const z0 = cz - d / 2, z1 = cz + d / 2;
  const ry = baseY + h;
  // Two sloped faces
  a.push(x0, baseY, z1, x1, baseY, z1, x1, ry, cz);
  a.push(x0, baseY, z1, x1, ry, cz, x0, ry, cz);
  a.push(x1, baseY, z0, x0, baseY, z0, x0, ry, cz);
  a.push(x1, baseY, z0, x0, ry, cz, x1, ry, cz);
  // Gable ends
  a.push(x0, baseY, z0, x0, baseY, z1, x0, ry, cz);
  a.push(x1, baseY, z1, x1, baseY, z0, x1, ry, cz);
}

/** Tower topped with a pyramid — the repeating gothic pavilion motif. */
function pushTower(a: number[], cx: number, cz: number, w: number, h: number, spireH: number, d = w) {
  pushBox(a, cx, 0, cz, w, h, d);
  pushPyramid(a, cx, h, cz, w * 1.06, d * 1.06, spireH);
}

export function buildWestminsterScene(): WestminsterScene {
  const a: number[] = [];

  // ── Victoria Tower (far left) ─────────────────────────────────────────
  const VT_X = -62;
  pushBox(a, VT_X, 0, 0, 15, 44, 15);
  for (const [px, pz] of [[-6.2, -6.2], [6.2, -6.2], [-6.2, 6.2], [6.2, 6.2]] as const) {
    pushBox(a, VT_X + px, 44, pz, 2.6, 8, 2.6);
    pushPyramid(a, VT_X + px, 52, pz, 2.9, 2.9, 4);
  }
  pushBox(a, VT_X, 44, 0, 0.5, 12, 0.5);            // flag pole
  pushBox(a, VT_X + 2.6, 53.2, 0, 4.6, 2.8, 0.18);  // flag
  pushBox(a, -73, 0, 0, 6, 9, 12);                  // low wing left of the tower

  // ── Palace facade (Victoria Tower → Elizabeth Tower) ──────────────────
  pushBox(a, -24, 0, 0, 60, 13, 14);       // main river-front block
  pushRoof(a, -24, 13, 0, 58, 4, 10);      // pitched roof
  // Repeating bay pilasters with spirelet caps — the signature rhythm.
  for (let x = -52; x <= 4; x += 4.2) {
    pushBox(a, x, 0, 7.2, 1.2, 15, 0.9);
    pushPyramid(a, x, 15, 7.2, 1.6, 1.6, 2.2);
    pushBox(a, x, 0, -7.2, 1.2, 15, 0.9);
    pushPyramid(a, x, 15, -7.2, 1.6, 1.6, 2.2);
  }
  pushTower(a, -40, 0, 7, 20, 5);          // intermediate pavilion
  pushTower(a, 3, 0, 9, 25, 7);            // Speaker's-end pavilion
  // Central Tower — the octagonal lantern spire over the lobby.
  pushBox(a, -16, 13, 0, 7, 11, 7);
  pushPyramid(a, -16, 24, 0, 7.6, 7.6, 14);

  // ── Elizabeth Tower (Big Ben) ─────────────────────────────────────────
  const BB_X = 26;
  pushBox(a, BB_X, 0, 0, 8, 38, 8);        // shaft
  pushBox(a, BB_X, 38, 0, 10, 10, 10);     // clock stage
  pushBox(a, BB_X, 48, 0, 8.6, 2, 8.6);    // cornice
  pushPyramid(a, BB_X, 50, 0, 8.6, 8.6, 10); // spire
  pushBox(a, BB_X, 60, 0, 0.7, 5, 0.7);    // finial tip
  const clock = { x: BB_X, y: 43, z: 5.15, r: 3.4 };

  pushBox(a, 14, 0, 0, 10, 9, 10);         // ancillary block between palace & tower

  // ── Westminster Bridge (runs off the right edge) ──────────────────────
  const DECK_Y = 5.5;
  pushBox(a, 60, DECK_Y, 6, 56, 1.6, 11);            // deck
  pushBox(a, 60, DECK_Y + 1.6, 6 + 5.1, 56, 1.1, 0.8); // front parapet
  pushBox(a, 60, DECK_Y + 1.6, 6 - 5.1, 56, 1.1, 0.8); // back parapet
  for (const px of [38, 52, 66, 80]) {
    pushBox(a, px, 0, 6, 3.5, DECK_Y, 11);           // piers
  }
  const lamps: WestminsterScene['lamps'] = [];
  for (let x = 36; x <= 84; x += 8) {
    pushBox(a, x, DECK_Y + 2.7, 6 + 5.1, 0.4, 2.4, 0.4); // lamp post
    lamps.push({ x, y: DECK_Y + 5.5, z: 6 + 5.1 });
  }

  // ── Background block across the river (County Hall-ish) ──────────────
  pushBox(a, 68, 4, -14, 34, 13, 10);
  pushRoof(a, 68, 17, -14, 32, 3, 8);
  pushTower(a, 52, -14, 6, 24, 5);
  for (const px of [58, 64, 72, 78]) {
    pushBox(a, px, 17, -14, 1.2, 3.5, 1.2);          // chimney stacks
  }

  // ── Continuous embankment / river wall ───────────────────────────────
  // Ties the whole frontage together at the waterline so the estate reads
  // as one connected riverfront rather than separate blocks with gaps
  // between them on the ground. Spans the full width, low and unbroken.
  pushBox(a, 6, 0, 9.6, 182, 3.4, 3.2);   // embankment wall (Victoria Tower → bridge)
  pushBox(a, 6, 3.4, 8.4, 182, 0.9, 1.0); // capstone lip, a touch forward

  return {
    soup: new Float32Array(a),
    clock,
    lamps,
    eye: { x: 47, y: 24, z: -28, r: 21 },
  };
}
