/**
 * TealFaceMorph — teal-tinted variant of the ParticleFaceMorph used on the
 * Public Services home hero. An interactive particle head: on devices with a
 * mouse it follows the cursor; on touch devices (and while the cursor is
 * parked) it glances around on its own. Honours prefers-reduced-motion by
 * rendering a static head.
 */

import { useRef, useEffect, useState, memo } from 'react';
import * as THREE from 'three';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { sampleSurfacePoints, computeFitTransform } from './surfaceSampling';

function TealFaceMorphInner() {
  const mountRef = useRef<HTMLDivElement>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!mountRef.current) return;

    const container = mountRef.current;
    const w = container.clientWidth;
    const h = container.clientHeight;

    const isCoarse = window.matchMedia('(pointer: coarse)').matches;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // Fill-rate is the bottleneck (alpha-blended points, depthTest off), so
    // coarse-pointer devices get a lower dpr cap as well as fewer particles.
    const cappedDpr = Math.min(window.devicePixelRatio, isCoarse ? 1.5 : 2);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, w / h, 0.1, 1000);
    camera.position.set(0, 0, 280);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(w, h);
    renderer.setPixelRatio(cappedDpr);
    container.appendChild(renderer.domElement);

    // Teal palette — matches the Public Services CTA / accent colour.
    // The shadow floor is deliberately DARK (#0F766E): Lambert shading only
    // carves out eyes / nose / lips if shadows have real depth. The dark
    // speckle that once motivated lifting this floor came from back-of-head
    // points bleeding through (depthTest is off) — that's now fixed at the
    // source by the front-hull cull + rear alpha fade below, so deep shadow
    // tones are safe again.
    const colorVoid = new THREE.Color('#0F766E');
    const colorMid = new THREE.Color('#5EEAD4');
    const colorHigh = new THREE.Color('#99F6E4');
    const colorPeak = new THREE.Color('#CCFBF1');

    const loader = new OBJLoader();
    let particlesMesh: THREE.Points | null = null;
    let material: THREE.ShaderMaterial | null = null;
    let geometry: THREE.BufferGeometry | null = null;
    let animationFrameId: number;
    let onPointerMove: ((e: PointerEvent) => void) | null = null;

    // Fixed top-front light direction. Shading each particle by |N·L| turns
    // eye sockets / nose flanks / lip creases / brow (surfaces tilted away
    // from the light) into visibly darker teal, and cheekbones / nose bridge
    // / forehead (facing the light) into brighter teal — this is what makes
    // the features read at all against a uniformly-dense surface.
    // abs() (rather than max(0, ...)) makes us immune to the OBJ's triangle
    // winding: a wrong winding guess with one-sided lighting would render
    // the whole face dark.
    const LIGHT_LEN = Math.hypot(0.4, 0.6, 0.75);
    const LX = 0.4 / LIGHT_LEN;
    const LY = 0.6 / LIGHT_LEN;
    const LZ = 0.75 / LIGHT_LEN;
    const SHADE_MIX = 0.75; // rest goes to depth so front/back still reads
    const FILL = 0.76;      // fraction of frustum the head occupies

    loader.load(
      'https://s3-us-west-2.amazonaws.com/s.cdpn.io/40480/head.obj',
      (object) => {
        // Concatenate every mesh's triangles into one non-indexed soup
        // (9 floats per triangle) for surface sampling.
        const chunks: Float32Array[] = [];
        let totalLen = 0;
        object.traverse((child) => {
          if (child instanceof THREE.Mesh) {
            const geo = child.geometry.index !== null ? child.geometry.toNonIndexed() : child.geometry;
            const arr = geo.attributes.position.array as Float32Array;
            chunks.push(arr);
            totalLen += arr.length;
          }
        });
        if (totalLen === 0) return;
        const rawSoup = new Float32Array(totalLen);
        let offset = 0;
        for (const c of chunks) {
          rawSoup.set(c, offset);
          offset += c.length;
        }

        // Strip interior mouth geometry (teeth, gums, tongue) that would
        // otherwise sample through the lips and read as "false teeth". We
        // bucket triangles by (x,y) on a coarse grid, take the frontmost
        // centroid z per bucket, and drop any triangle whose centroid sits
        // meaningfully behind it. This also drops the back of the skull,
        // which is fine — we only ever look at the front.
        const rawTriCount = Math.floor(rawSoup.length / 9);
        let rMinX = Infinity, rMinY = Infinity, rMinZ = Infinity;
        let rMaxX = -Infinity, rMaxY = -Infinity, rMaxZ = -Infinity;
        for (let i = 0; i < rawSoup.length; i += 3) {
          const x = rawSoup[i], y = rawSoup[i + 1], z = rawSoup[i + 2];
          if (x < rMinX) rMinX = x; if (x > rMaxX) rMaxX = x;
          if (y < rMinY) rMinY = y; if (y > rMaxY) rMaxY = y;
          if (z < rMinZ) rMinZ = z; if (z > rMaxZ) rMaxZ = z;
        }
        const GRID = 96;
        const gx = (rMaxX - rMinX) / GRID;
        const gy = (rMaxY - rMinY) / GRID;
        const frontZ = new Float32Array(GRID * GRID).fill(-Infinity);
        const cent = new Float32Array(rawTriCount * 3);
        for (let t = 0; t < rawTriCount; t++) {
          const o = t * 9;
          const cxT = (rawSoup[o] + rawSoup[o + 3] + rawSoup[o + 6]) / 3;
          const cyT = (rawSoup[o + 1] + rawSoup[o + 4] + rawSoup[o + 7]) / 3;
          const czT = (rawSoup[o + 2] + rawSoup[o + 5] + rawSoup[o + 8]) / 3;
          cent[t * 3] = cxT; cent[t * 3 + 1] = cyT; cent[t * 3 + 2] = czT;
          const ix = Math.min(GRID - 1, Math.max(0, Math.floor((cxT - rMinX) / gx)));
          const iy = Math.min(GRID - 1, Math.max(0, Math.floor((cyT - rMinY) / gy)));
          const k = iy * GRID + ix;
          if (czT > frontZ[k]) frontZ[k] = czT;
        }
        // Threshold: ~4% of head depth. Small enough to preserve nose /
        // brow / lip relief; big enough to catch the mouth cavity, which
        // sits well behind the lip surface.
        const DEPTH_TOL = (rMaxZ - rMinZ) * 0.04;
        const kept: number[] = [];
        for (let t = 0; t < rawTriCount; t++) {
          const cxT = cent[t * 3], cyT = cent[t * 3 + 1], czT = cent[t * 3 + 2];
          const ix = Math.min(GRID - 1, Math.max(0, Math.floor((cxT - rMinX) / gx)));
          const iy = Math.min(GRID - 1, Math.max(0, Math.floor((cyT - rMinY) / gy)));
          if (czT >= frontZ[iy * GRID + ix] - DEPTH_TOL) kept.push(t);
        }
        const soup = new Float32Array(kept.length * 9);
        for (let i = 0; i < kept.length; i++) {
          soup.set(rawSoup.subarray(kept[i] * 9, kept[i] * 9 + 9), i * 9);
        }

        // Points are sampled uniformly across the triangle surfaces (area
        // weighted) rather than at vertices — vertex picking caps the number
        // of distinct dot positions at the mesh's vertex count, which made
        // the head look sparse no matter how many particles were allocated.
        const particleCount = isCoarse ? 70_000 : 180_000;
        const sampled = sampleSurfacePoints(soup, particleCount);

        // Auto-fit the head into the frustum — replaces hand-tuned
        // faceScale/yOffset that always chopped the crown off.
        const fit = computeFitTransform(sampled.positions, 45, w / h, 280, FILL);

        // Depth range on the FITTED cloud, for the small depth mix component.
        let minZ = Infinity, maxZ = -Infinity;
        for (let i = 2; i < sampled.positions.length; i += 3) {
          const z = (sampled.positions[i] - fit.cz) * fit.scale;
          if (z < minZ) minZ = z;
          if (z > maxZ) maxZ = z;
        }
        const zRange = maxZ - minZ || 1;

        geometry = new THREE.BufferGeometry();
        const positions = new Float32Array(particleCount * 3);
        const colors = new Float32Array(particleCount * 3);
        const sizes = new Float32Array(particleCount);
        // Per-point alpha: rear/side-facing points fade toward transparent
        // so they don't crowd the front features with dark speckle.
        const alphas = new Float32Array(particleCount);

        const targetColor = new THREE.Color();
        for (let i = 0; i < particleCount; i++) {
          const i3 = i * 3;
          const px = (sampled.positions[i3] - fit.cx) * fit.scale;
          const py = (sampled.positions[i3 + 1] - fit.cy) * fit.scale;
          const pz = (sampled.positions[i3 + 2] - fit.cz) * fit.scale;
          positions[i3] = px;
          positions[i3 + 1] = py;
          positions[i3 + 2] = pz;

          // Lambertian shade off the surface normal — the "colours etc."
          // fix that makes eyes/nose/mouth visible.
          const nx = sampled.normals[i3];
          const ny = sampled.normals[i3 + 1];
          const nz = sampled.normals[i3 + 2];
          const shade = Math.abs(nx * LX + ny * LY + nz * LZ); // 0..1
          const nZ = (pz - minZ) / zRange;
          const t = SHADE_MIX * shade + (1 - SHADE_MIX) * nZ;

          if (t < 0.25) targetColor.lerpColors(colorVoid, colorMid, t / 0.25);
          else if (t < 0.7) targetColor.lerpColors(colorMid, colorHigh, (t - 0.25) / 0.45);
          else targetColor.lerpColors(colorHigh, colorPeak, (t - 0.7) / 0.3);

          // Sparkle rate dropped 15% → 6%: at 180k points it was noise
          // fighting feature legibility.
          if (Math.random() > 0.94) targetColor.copy(Math.random() > 0.5 ? colorMid : colorHigh);

          sizes[i] = (0.9 + Math.random() * 0.6) * 1.15 * cappedDpr;
          colors[i3] = targetColor.r;
          colors[i3 + 1] = targetColor.g;
          colors[i3 + 2] = targetColor.b;

          // Alpha fade: camera-facing + front-of-head (nZ high) stays opaque;
          // side points drop toward ~0.18 so they read as an airy hint of
          // volume rather than a dark polygonal halo. abs() keeps this
          // winding-immune, like the shading — the rear hemisphere is culled
          // above, so |nz| ≈ max(0, nz) for everything that remains.
          const facing = Math.abs(nz); // 0..1, 1 = normal along view axis
          const a = 0.18 + 0.82 * Math.pow(0.5 * facing + 0.5 * nZ, 1.5);
          alphas[i] = Math.min(1, a);
        }

        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
        geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
        geometry.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));

        material = new THREE.ShaderMaterial({
          uniforms: { uTime: { value: 0 } },
          vertexShader: `
            attribute float size;
            attribute vec3 aColor;
            attribute float aAlpha;
            varying vec3 vColor;
            varying float vAlpha;
            uniform float uTime;
            void main() {
              vColor = aColor;
              vAlpha = aAlpha;
              vec3 finalPos = position;
              finalPos.x += sin(uTime * 1.5 + position.y * 0.1) * 0.5;
              finalPos.y += cos(uTime * 1.0 + position.x * 0.1) * 0.5;
              vec4 mvPosition = modelViewMatrix * vec4(finalPos, 1.0);
              gl_PointSize = size * (300.0 / -mvPosition.z);
              gl_Position = projectionMatrix * mvPosition;
            }
          `,
          fragmentShader: `
            varying vec3 vColor;
            varying float vAlpha;
            void main() {
              float dist = length(gl_PointCoord - vec2(0.5));
              if (dist > 0.5) discard;
              float alpha = 1.0 - smoothstep(0.3, 0.5, dist);
              gl_FragColor = vec4(vColor, alpha * vAlpha * 0.95);
            }
          `,
          transparent: true,
          blending: THREE.NormalBlending,
          depthTest: false,
        });

        particlesMesh = new THREE.Points(geometry, material);
        scene.add(particlesMesh);
        setIsLoading(false);

        camera.lookAt(0, 0, 0);

        // Reduced motion: one static frame, no listeners, no loop. uTime
        // stays 0 so the shader sway terms are fixed per-point offsets.
        if (prefersReduced) {
          renderer.render(scene, camera);
          return;
        }

        // Camera parallax targets, normalised to [-1,1] regardless of window
        // size, times a fixed world-space amplitude.
        const AMP_X = 100;
        const AMP_Y = 55;
        // Cursor follow: fast but smooth. Idle gaze: slow deliberate glide.
        const FOLLOW_K = 9;
        const IDLE_K = 3;
        const IDLE_AFTER_MS = 8000;

        let mode: 'idle' | 'cursor' = 'idle';
        let nx = 0, ny = 0;
        let gazeNx = 0, gazeNy = 0;
        let nextSaccadeAt = 1.0;
        let lastPointerAt = -Infinity;
        let prevT = 0;

        // pointermove + pointerType guard, NOT mousemove: mobile browsers
        // synthesise mouse events on tap, which would kick a touch device
        // out of idle gaze and freeze the head at the tap position.
        onPointerMove = (event: PointerEvent) => {
          if (event.pointerType !== 'mouse') return;
          nx = (event.clientX / window.innerWidth) * 2 - 1;
          ny = (event.clientY / window.innerHeight) * 2 - 1;
          mode = 'cursor';
          lastPointerAt = performance.now();
        };
        window.addEventListener('pointermove', onPointerMove);

        const clock = new THREE.Clock();
        const animate = () => {
          animationFrameId = requestAnimationFrame(animate);
          // Single elapsed-time read per frame; deriving dt from it (rather
          // than calling getDelta() too) keeps the clock consistent. Clamp
          // so a backgrounded tab doesn't snap the camera on resume.
          const t = clock.getElapsedTime();
          const dt = Math.min(Math.max(t - prevT, 0), 0.05);
          prevT = t;
          if (material) material.uniforms.uTime.value = t;

          // Cursor parked → resume looking around.
          if (mode === 'cursor' && performance.now() - lastPointerAt > IDLE_AFTER_MS) mode = 'idle';

          // Idle gaze: saccade to a new target, dwell 1.5–4s. A quarter of
          // glances return near centre so the head keeps "checking back in".
          if (mode === 'idle' && t >= nextSaccadeAt) {
            if (Math.random() < 0.25) {
              gazeNx = (Math.random() - 0.5) * 0.3;
              gazeNy = (Math.random() - 0.5) * 0.3;
            } else {
              gazeNx = Math.random() * 2 - 1;
              gazeNy = (Math.random() * 2 - 1) * 0.7;
            }
            nextSaccadeAt = t + 1.5 + Math.random() * 2.5;
          }

          const tx = mode === 'cursor' ? nx : gazeNx;
          const ty = mode === 'cursor' ? ny : gazeNy;
          // Framerate-independent damping: same feel at 30, 60 or 144fps.
          const alpha = 1 - Math.exp(-(mode === 'cursor' ? FOLLOW_K : IDLE_K) * dt);
          camera.position.x += (-tx * AMP_X - camera.position.x) * alpha;
          camera.position.y += (ty * AMP_Y - camera.position.y) * alpha;
          camera.lookAt(0, 0, 0);
          renderer.render(scene, camera);
        };
        animate();
      },
      undefined,
      (error) => { console.error('Error loading 3D model:', error); setIsLoading(false); }
    );

    const handleResize = () => {
      if (!container || !renderer) return;
      const width = container.clientWidth;
      const height = container.clientHeight;
      renderer.setSize(width, height);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      // No animation loop under reduced motion, so re-render explicitly.
      if (prefersReduced) renderer.render(scene, camera);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      if (onPointerMove) window.removeEventListener('pointermove', onPointerMove);
      if (animationFrameId) cancelAnimationFrame(animationFrameId);
      if (container && renderer.domElement && container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
      if (geometry) geometry.dispose();
      if (material) material.dispose();
      renderer.dispose();
    };
  }, []);

  return (
    <div className="absolute inset-0 pointer-events-none z-0">
      <div ref={mountRef} className="w-full h-full pointer-events-auto" />
      {isLoading && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="w-8 h-8 border-2 border-[#0F766E]/30 border-t-[#0F766E] rounded-full animate-spin" />
        </div>
      )}
    </div>
  );
}

export const TealFaceMorph = memo(TealFaceMorphInner);
