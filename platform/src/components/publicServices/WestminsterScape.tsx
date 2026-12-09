/**
 * WestminsterScape — a 3D particle rendering of the Palace of Westminster
 * riverfront (Victoria Tower → palace facade → Big Ben → Westminster Bridge,
 * with a faint London Eye and water reflections), in the same particle design
 * language as the hero face, the DNA strand and the Horizons galaxy.
 *
 * Camera: starts slightly elevated looking down at the estate, and settles to
 * the classic straight-on riverfront view as the section scrolls its first
 * ~33% of the viewport into place. Subtle horizontal cursor parallax on top.
 * prefers-reduced-motion renders the straight-on view as a single static frame.
 *
 * All geometry is procedural (westminsterGeometry.ts) — no external model to
 * fetch, unlike the head OBJ.
 */

import { useRef, useEffect, memo } from 'react';
import * as THREE from 'three';
import { sampleSurfacePoints, computeFitTransform } from './surfaceSampling';
import { buildWestminsterScene } from './westminsterGeometry';

function WestminsterScapeInner() {
  const mountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!mountRef.current) return;

    const container = mountRef.current;
    const w = container.clientWidth;
    const h = container.clientHeight;

    const isCoarse = window.matchMedia('(pointer: coarse)').matches;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const cappedDpr = Math.min(window.devicePixelRatio, isCoarse ? 1.5 : 2);

    const DIST = 280;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, w / h, 0.1, 1000);
    camera.position.set(0, 0, DIST);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(w, h);
    renderer.setPixelRatio(cappedDpr);
    renderer.autoClear = false; // sky pass + scene pass share the frame
    renderer.setClearColor(0x000000, 0); // stay transparent so the page shows through
    container.appendChild(renderer.domElement);

    // ── Ambient sky ───────────────────────────────────────────────────────
    // A faint full-screen backdrop rendered BEHIND the skyline: soft teal
    // ribbons drifting slowly across the upper sky in several directions, so
    // the background feels alive without ever competing with the buildings.
    // It's a screen-space pass (its own ortho camera + fullscreen quad), so
    // it stays put behind the 3D estate regardless of the camera move, and
    // its low alpha lets the pale page show through — an atmosphere, not a
    // fill.
    const skyScene = new THREE.Scene();
    const skyCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const skyMat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uAspect: { value: w / h } },
      transparent: true,
      depthTest: false,
      depthWrite: false,
      vertexShader: `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
      `,
      fragmentShader: `
        varying vec2 vUv;
        uniform float uTime;
        uniform float uAspect;
        // Broad, soft band travelling along 'dir' — an aurora wash, not a
        // sharp line (low exponent = wide, feathered crest).
        float band(vec2 p, vec2 dir, float freq, float speed) {
          float ph = dot(p, normalize(dir)) * freq - uTime * speed;
          float m = fract(ph) - 0.5;
          return exp(-m * m * 26.0); // soft but discernible waves
        }
        void main() {
          vec2 p = vUv * vec2(uAspect, 1.0);
          float r = 0.0;
          r = max(r, band(p, vec2( 1.0,  0.35), 2.6,  0.030));
          r = max(r, band(p, vec2(-0.30, 1.00), 3.4, -0.021));
          r = max(r, band(p, vec2( 0.80, -0.45), 3.0,  0.016));
          // Concentrate the ribbons in the upper sky and fade them out toward
          // the waterline so they never crowd the buildings' base.
          r *= smoothstep(-0.05, 0.65, vUv.y);
          vec3 col = vec3(0.60, 0.93, 0.85); // pale teal light
          gl_FragColor = vec4(col, r * 0.14); // deliberately faint
        }
      `,
    });
    const skyQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), skyMat);
    skyQuad.frustumCulled = false;
    skyScene.add(skyQuad);

    // Draw the sky first (cleared), then the estate on top, every frame.
    const renderAll = () => {
      renderer.clear();
      renderer.render(skyScene, skyCam);
      renderer.render(scene, camera);
    };

    // ── Palette — the same teal ramp as the hero face (TealFaceMorph), so
    // the two set-pieces read as one system: deep teal shadows through
    // aqua to near-white highlights, with grey reserved for the Eye.
    const tealVoid = new THREE.Color('#0F766E');
    const tealMid = new THREE.Color('#5EEAD4');
    const tealHigh = new THREE.Color('#99F6E4');
    const tealPeak = new THREE.Color('#CCFBF1');
    const windowRecess = new THREE.Color('#0B5D57'); // darker-than-void glazing
    const clockFace = new THREE.Color('#F8F6EE');
    const lampGlow = new THREE.Color('#FFE9B8');
    const eyeGrey = new THREE.Color('#93A8A2');

    // Fixed front-top light for the relief shading (same trick as the face).
    const LIGHT_LEN = Math.hypot(0.3, 0.75, 0.6);
    const LX = 0.3 / LIGHT_LEN, LY = 0.75 / LIGHT_LEN, LZ = 0.6 / LIGHT_LEN;

    // ── Build + sample the estate ─────────────────────────────────────────
    const model = buildWestminsterScene();
    // Density sits near the useful ceiling: at hero size × dpr 2 the estate
    // covers roughly 1.5–2M device pixels, so ~1.65M points ≈ one point per
    // rendered pixel. Beyond that, extra points land on top of each other
    // and are literally invisible — they only add GPU memory (~36 B/point),
    // seconds of buffer-assembly jank on load, and vertex-shader cost that
    // stutters integrated GPUs. More perceived fidelity now comes from finer
    // GEOMETRY (westminsterGeometry.ts), not more samples.
    const buildingCount = isCoarse ? 240_000 : 1_650_000;
    const sampled = sampleSurfacePoints(model.soup, buildingCount);

    // Accent particle budgets. Reflection fraction drops with the density
    // boost — mirrored water doesn't need building-grade resolution.
    const REFLECT_FRACTION = 0.15;
    const reflectCount = Math.floor(buildingCount * REFLECT_FRACTION);
    const clockCount = 650;
    const handCount = 130;
    const lampCount = model.lamps.length * 34;
    const eyeCount = isCoarse ? 1400 : 2800;
    const horizonCount = isCoarse ? 1600 : 4200;
    const total = buildingCount + reflectCount + clockCount + handCount + lampCount + eyeCount + horizonCount;

    const positions = new Float32Array(total * 3);
    const colors = new Float32Array(total * 3);
    const sizes = new Float32Array(total);
    const alphas = new Float32Array(total);
    const ripples = new Float32Array(total); // 1 → water-ripple sway in shader

    const c = new THREE.Color();
    let pi = 0; // particle write index

    const put = (x: number, y: number, z: number, col: THREE.Color, size: number, alpha: number, ripple = 0) => {
      const i3 = pi * 3;
      positions[i3] = x;
      positions[i3 + 1] = y;
      positions[i3 + 2] = z;
      colors[i3] = col.r;
      colors[i3 + 1] = col.g;
      colors[i3 + 2] = col.b;
      sizes[pi] = size;
      alphas[pi] = alpha;
      ripples[pi] = ripple;
      pi++;
    };

    // Procedural fenestration: on wall faces, points landing inside a
    // regular window-cell grid tint dark (recessed glazing), with a small
    // deterministic fraction of cells warmly lit. This is what makes 10×
    // density read as *windows* rather than just a smoother surface.
    const WIN_U = 2.3, WIN_V = 3.1; // cell pitch (width, storey height)
    const cellHash = (ci: number, cj: number) => {
      const s = Math.sin(ci * 127.1 + cj * 311.7) * 43758.5453;
      return s - Math.floor(s);
    };
    // Returns 0 = masonry, 1 = recessed window, 2 = lit window.
    const windowKind = (x: number, y: number, z: number, wnx: number, wny: number, wnz: number): 0 | 1 | 2 => {
      if (Math.abs(wny) > 0.4 || y < 1.6) return 0; // roofs, spires, plinths
      const u = Math.abs(wnz) >= 0.7 ? x : Math.abs(wnx) >= 0.7 ? z : NaN; // front/back vs side walls
      if (Number.isNaN(u)) return 0;
      const fu = u / WIN_U - Math.floor(u / WIN_U);
      const fv = y / WIN_V - Math.floor(y / WIN_V);
      if (fu < 0.28 || fu > 0.72 || fv < 0.22 || fv > 0.76) return 0; // mullions & spandrels
      return cellHash(Math.floor(u / WIN_U), Math.floor(y / WIN_V)) < 0.08 ? 2 : 1;
    };

    // Buildings — the face's teal ramp driven by |N·L| so facades/roofs
    // read from above too; windows punched in via the grid above.
    for (let i = 0; i < buildingCount; i++) {
      const i3 = i * 3;
      const x = sampled.positions[i3], y = sampled.positions[i3 + 1], z = sampled.positions[i3 + 2];
      const wnx = sampled.normals[i3], wny = sampled.normals[i3 + 1], wnz = sampled.normals[i3 + 2];
      const shade = Math.abs(wnx * LX + wny * LY + wnz * LZ);
      if (shade < 0.25) c.lerpColors(tealVoid, tealMid, shade / 0.25);
      else if (shade < 0.7) c.lerpColors(tealMid, tealHigh, (shade - 0.25) / 0.45);
      else c.lerpColors(tealHigh, tealPeak, (shade - 0.7) / 0.3);
      const kind = windowKind(x, y, z, wnx, wny, wnz);
      if (kind === 1) c.lerp(windowRecess, 0.85);
      else if (kind === 2) c.copy(lampGlow);
      else if (Math.random() > 0.985) c.copy(Math.random() > 0.5 ? tealMid : tealHigh);
      put(x, y, z, c, (0.75 + Math.random() * 0.5) * 0.42 * cappedDpr, 1);
    }

    // Water reflections — a mirrored subset, faint, with shader ripple.
    for (let i = 0; i < reflectCount; i++) {
      const src = Math.floor(Math.random() * buildingCount) * 3;
      const x = positions[src], y = positions[src + 1], z = positions[src + 2];
      c.setRGB(colors[src], colors[src + 1], colors[src + 2]);
      put(x, -y * 0.9 - 0.6, z, c, sizes[Math.floor(src / 3)], 0.09, 1);
    }

    // Clock face — cream disc + dark hands on the front of Elizabeth Tower.
    for (let i = 0; i < clockCount; i++) {
      const r = model.clock.r * Math.sqrt(Math.random());
      const th = Math.random() * Math.PI * 2;
      put(model.clock.x + Math.cos(th) * r, model.clock.y + Math.sin(th) * r, model.clock.z,
          clockFace, 1.5 * cappedDpr, 0.95);
    }
    for (let i = 0; i < handCount; i++) {
      const minute = i < handCount * 0.55;
      const t = Math.random();
      const len = minute ? model.clock.r * 0.82 : model.clock.r * 0.55;
      const ang = minute ? Math.PI / 2 : Math.PI / 2 - 2.1; // ~ ten past ten
      put(model.clock.x + Math.cos(ang) * len * t, model.clock.y + Math.sin(ang) * len * t,
          model.clock.z + 0.1, tealVoid, 1.4 * cappedDpr, 1);
    }

    // Bridge lamps — warm gaussian glows.
    for (const lamp of model.lamps) {
      for (let i = 0; i < 34; i++) {
        const gx = (Math.random() + Math.random() + Math.random() - 1.5) * 0.55;
        const gy = (Math.random() + Math.random() + Math.random() - 1.5) * 0.55;
        put(lamp.x + gx, lamp.y + gy, lamp.z + 0.3, lampGlow, (1.1 + Math.random()) * cappedDpr, 0.5);
      }
    }

    // London Eye — faint ring + spokes + pods, far behind the bridge.
    const spokes = 16;
    for (let i = 0; i < eyeCount; i++) {
      const roll = Math.random();
      let ex: number, ey: number;
      if (roll < 0.62) { // rim
        const th = Math.random() * Math.PI * 2;
        const rr = model.eye.r * (1 + (Math.random() - 0.5) * 0.035);
        ex = Math.cos(th) * rr; ey = Math.sin(th) * rr;
      } else if (roll < 0.94) { // spokes
        const th = (Math.floor(Math.random() * spokes) / spokes) * Math.PI * 2;
        const rr = model.eye.r * Math.random();
        ex = Math.cos(th) * rr; ey = Math.sin(th) * rr;
      } else { // pods on the rim
        const th = (Math.floor(Math.random() * 24) / 24) * Math.PI * 2;
        ex = Math.cos(th) * model.eye.r * 1.045; ey = Math.sin(th) * model.eye.r * 1.045;
      }
      const pod = roll >= 0.94;
      put(model.eye.x + ex, Math.max(model.eye.y + ey, 0.5), model.eye.z,
          eyeGrey, (pod ? 1.6 : 0.9) * cappedDpr, pod ? 0.22 : 0.13);
    }

    // Horizon — a thin particle line along the waterline, running a little
    // past the buildings on both sides, so the water edge reads as a line
    // rather than the reflections just fading into the page background.
    let hMinX = Infinity, hMaxX = -Infinity;
    for (let i = 0; i < model.soup.length; i += 3) {
      const sx = model.soup[i];
      if (sx < hMinX) hMinX = sx;
      if (sx > hMaxX) hMaxX = sx;
    }
    for (let i = 0; i < horizonCount; i++) {
      const hx = hMinX - 12 + Math.random() * (hMaxX - hMinX + 24);
      const hy = (Math.random() - 0.5) * 0.24;
      put(hx, hy, 8, tealVoid, (0.8 + Math.random() * 0.4) * 0.6 * cappedDpr, 0.5);
    }

    // ── Fit to the BUILDINGS only (not the reflections) so the skyline
    // fills the frame edge-to-edge. Including the mirrored reflection made
    // the cloud twice as tall, so height bound the fit and left big empty
    // margins left and right; fitting to the buildings lets the width bind
    // and the estate spans the hero. The reflection simply bleeds off the
    // bottom (it fades out anyway). fill 0.94 pushes it near the edges.
    const fit = computeFitTransform(positions.subarray(0, buildingCount * 3), 45, w / h, DIST, 0.94);
    // Lift the whole composition a little inside the frame so the estate's
    // base (and the top of its reflection) clears the bottom edge of the
    // canvas — the eyebrow copy sits right below it in the page flow.
    const Y_LIFT = 9;
    for (let i = 0; i < total; i++) {
      const i3 = i * 3;
      positions[i3] = (positions[i3] - fit.cx) * fit.scale;
      positions[i3 + 1] = (positions[i3 + 1] - fit.cy) * fit.scale + Y_LIFT;
      positions[i3 + 2] = (positions[i3 + 2] - fit.cz) * fit.scale;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
    geometry.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));
    geometry.setAttribute('aRipple', new THREE.BufferAttribute(ripples, 1));

    const material = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 } },
      vertexShader: `
        attribute float size;
        attribute vec3 aColor;
        attribute float aAlpha;
        attribute float aRipple;
        varying vec3 vColor;
        varying float vAlpha;
        uniform float uTime;
        void main() {
          vColor = aColor;
          vAlpha = aAlpha;
          vec3 finalPos = position;
          // Architecture stays perfectly still; only reflections shimmer.
          finalPos.x += aRipple * sin(uTime * 1.4 + position.y * 0.55 + position.x * 0.13) * 0.9;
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

    const points = new THREE.Points(geometry, material);
    scene.add(points);

    // ── Camera choreography ───────────────────────────────────────────────
    // Pitch: starts PITCH0 above looking down, settles straight-on once the
    // page has scrolled ~33% of a viewport height. Progress is measured
    // against the section's OWN first-seen position (captured lazily on the
    // first frame) rather than its position relative to the fold — this is
    // what lets the same component work as a hero pinned at the very top of
    // the page (starts elevated on load, straightens out as the visitor
    // scrolls down) just as well as a section scrolling up from below.
    const PITCH0 = 0.55;          // rad, ≈31° elevated start. Paired with the
                                  // dolly below the move is unmistakable —
                                  // pitch alone at 24° was still being missed.
    const DOLLY0 = 1.16;          // start 16% further away and glide in as the
                                  // pitch drops. A translation + rotation reads
                                  // far stronger than rotation alone: the
                                  // estate visibly rises AND grows as you
                                  // scroll, instead of just shearing slightly.
    const SCROLL_RANGE = 0.4;     // fraction of viewport height for the move
    const PARALLAX_X = 26;        // world units of cursor sway
    const PITCH_K = 5;            // damping for the scroll move
    const PAN_K = 6;              // damping for cursor parallax

    let initialTop: number | null = null;
    const scrollProgress = () => {
      const rect = container.getBoundingClientRect();
      if (initialTop === null) initialTop = rect.top;
      const winH = window.innerHeight || 1;
      const scrolled = initialTop - rect.top; // positive once the page has scrolled down
      return Math.min(1, Math.max(0, scrolled / (SCROLL_RANGE * winH)));
    };
    const offscreen = () => {
      const rect = container.getBoundingClientRect();
      const winH = window.innerHeight || 1;
      return rect.bottom < -0.25 * winH || rect.top > 1.25 * winH;
    };

    let animationFrameId = 0;
    let onPointerMove: ((e: PointerEvent) => void) | null = null;

    if (prefersReduced) {
      // Static straight-on frame — the classic riverfront view.
      camera.position.set(0, 0, DIST);
      camera.lookAt(0, 0, 0);
      renderAll();
    } else {
      let nx = 0;
      onPointerMove = (event: PointerEvent) => {
        if (event.pointerType !== 'mouse') return;
        nx = (event.clientX / window.innerWidth) * 2 - 1;
      };
      window.addEventListener('pointermove', onPointerMove);

      let pitch = PITCH0;
      let panX = 0;
      let prevT = 0;
      const clock = new THREE.Clock();
      const animate = () => {
        animationFrameId = requestAnimationFrame(animate);
        const t = clock.getElapsedTime();
        const dt = Math.min(Math.max(t - prevT, 0), 0.05);
        prevT = t;
        if (offscreen()) return; // keep the loop but skip GPU work off-screen

        material.uniforms.uTime.value = t;
        skyMat.uniforms.uTime.value = t;

        const targetPitch = (1 - scrollProgress()) * PITCH0;
        pitch += (targetPitch - pitch) * (1 - Math.exp(-PITCH_K * dt));
        panX += (nx * PARALLAX_X - panX) * (1 - Math.exp(-PAN_K * dt));

        // Dolly follows the pitch: full distance boost at the elevated start,
        // settling to DIST exactly as the view reaches straight-on.
        const dist = DIST * (1 + (DOLLY0 - 1) * (pitch / PITCH0));
        camera.position.set(panX, Math.sin(pitch) * dist, Math.cos(pitch) * dist);
        camera.lookAt(0, 0, 0);
        renderAll();
      };
      animate();
    }

    const handleResize = () => {
      if (!container || !renderer) return;
      const width = container.clientWidth;
      const height = container.clientHeight;
      renderer.setSize(width, height);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      skyMat.uniforms.uAspect.value = width / height;
      if (prefersReduced) renderAll();
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      if (onPointerMove) window.removeEventListener('pointermove', onPointerMove);
      if (animationFrameId) cancelAnimationFrame(animationFrameId);
      if (container && renderer.domElement && container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
      geometry.dispose();
      material.dispose();
      skyQuad.geometry.dispose();
      skyMat.dispose();
      renderer.dispose();
    };
  }, []);

  return <div ref={mountRef} className="absolute inset-0 w-full h-full" aria-hidden />;
}

export const WestminsterScape = memo(WestminsterScapeInner);
