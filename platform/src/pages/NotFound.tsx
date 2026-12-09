import { useLocation, Link } from "react-router-dom";
import React, { useRef, useEffect } from "react";
import * as THREE from "three";

// ---------------------------------------------------------------------------
// 3D Singularity – 250k-particle accretion disk around a void event horizon
// ---------------------------------------------------------------------------
const BlackHole: React.FC = () => {
  const mountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!mountRef.current) return;

    // ---- Scene / Camera / Renderer ----
    const w = window.innerWidth;
    const h = window.innerHeight;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(50, w / h, 0.1, 1000);
    camera.position.set(0, 5, 60);
    camera.lookAt(0, 0, 0);

    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    mountRef.current.appendChild(renderer.domElement);

    // ---- Procedural circle texture (no external assets) ----
    const createCircleTexture = (): THREE.CanvasTexture => {
      const canvas = document.createElement("canvas");
      canvas.width = 32;
      canvas.height = 32;
      const ctx = canvas.getContext("2d")!;
      const gradient = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
      gradient.addColorStop(0, "rgba(255,255,255,1)");
      gradient.addColorStop(0.3, "rgba(255,255,255,0.8)");
      gradient.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, 32, 32);
      const texture = new THREE.CanvasTexture(canvas);
      texture.needsUpdate = true;
      return texture;
    };

    // ---- Physics & colour constants ----
    const count = 250_000;
    const innerRadius = 10.0;
    const outerRadius = 55.0;

    const colorHorizon = new THREE.Color("#ffffff");
    const colorInnerDisk = new THREE.Color("#0D4BA8");
    const colorMidDisk = new THREE.Color("#594CE8");
    const colorOuterOrange = new THREE.Color("#594CE8");
    const colorOuterBlue = new THREE.Color("#0D4BA8");
    const colorOuterPurple = new THREE.Color("#594CE8");

    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);

    interface ParticlePhysics {
      radius: number;
      angle: number;
      speed: number;
      yOffset: number;
    }
    const physicsData: ParticlePhysics[] = [];

    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      const distanceRatio = Math.pow(Math.random(), 1.4);
      const r = innerRadius + distanceRatio * (outerRadius - innerRadius);
      const theta = Math.random() * 2 * Math.PI;

      const thickness = (1.2 - distanceRatio) * 6.0;
      let y = (Math.random() - 0.5) * thickness;
      y += Math.sin(r * 1.5) * 0.5;

      positions[i3] = r * Math.cos(theta);
      positions[i3 + 1] = y;
      positions[i3 + 2] = r * Math.sin(theta);

      // Keplerian velocity
      const speed = (1.0 / Math.pow(r, 0.7)) * 3.5;
      physicsData.push({ radius: r, angle: theta, speed, yOffset: y });

      // Colour mapping by normalised distance
      const targetColor = new THREE.Color();
      const normalizeR = (r - innerRadius) / (outerRadius - innerRadius);

      if (normalizeR < 0.03) {
        targetColor.lerpColors(colorInnerDisk, colorHorizon, (0.03 - normalizeR) / 0.03);
      } else if (normalizeR < 0.15) {
        targetColor.lerpColors(colorMidDisk, colorInnerDisk, (0.15 - normalizeR) / 0.12);
      } else if (normalizeR < 0.35) {
        targetColor.lerpColors(colorOuterPurple, colorMidDisk, (0.35 - normalizeR) / 0.2);
      } else {
        const threadRoll = Math.random();
        const baseOuterColor = new THREE.Color();
        if (threadRoll < 0.3) {
          baseOuterColor.copy(colorOuterOrange);
        } else if (threadRoll < 0.5) {
          baseOuterColor.copy(colorOuterBlue);
        } else {
          baseOuterColor.copy(colorOuterPurple);
        }
        const dimOuter = new THREE.Color("#0c0c1d");
        targetColor.lerpColors(dimOuter, baseOuterColor, (1.0 - normalizeR) / 0.65);
        if (normalizeR > 0.9) {
          targetColor.lerp(new THREE.Color("#000000"), (normalizeR - 0.9) * 10.0);
        }
      }

      colors[i3] = targetColor.r;
      colors[i3 + 1] = targetColor.g;
      colors[i3 + 2] = targetColor.b;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));

    const material = new THREE.PointsMaterial({
      size: 0.22,
      map: createCircleTexture(),
      vertexColors: true,
      transparent: true,
      opacity: 0.6,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const blackHoleMesh = new THREE.Points(geometry, material);
    blackHoleMesh.rotation.x = 0.55;
    blackHoleMesh.rotation.z = -0.15;
    scene.add(blackHoleMesh);

    // ---- Mouse parallax ----
    let mouseX = 0;
    let mouseY = 0;
    const onMouseMove = (event: MouseEvent) => {
      mouseX = (event.clientX / window.innerWidth) * 2 - 1;
      mouseY = -(event.clientY / window.innerHeight) * 2 + 1;
    };
    window.addEventListener("mousemove", onMouseMove);

    // ---- Animation loop ----
    let animationFrameId: number;
    const animate = () => {
      animationFrameId = requestAnimationFrame(animate);
      const posArray = geometry.attributes.position.array as Float32Array;

      for (let i = 0; i < count; i++) {
        const pData = physicsData[i];
        pData.angle -= pData.speed * 0.015;
        const i3 = i * 3;
        posArray[i3] = pData.radius * Math.cos(pData.angle);
        posArray[i3 + 1] = pData.yOffset + Math.sin(pData.angle * 4.0) * 0.15;
        posArray[i3 + 2] = pData.radius * Math.sin(pData.angle);
      }
      geometry.attributes.position.needsUpdate = true;

      camera.position.x += (mouseX * 1.5 - camera.position.x) * 0.05;
      camera.position.y += (5 + mouseY * 1.5 - camera.position.y) * 0.05;
      camera.lookAt(0, 0, 0);

      renderer.render(scene, camera);
    };
    animate();

    // ---- Resize handler ----
    const handleResize = () => {
      if (!mountRef.current) return;
      const width = window.innerWidth;
      const height = window.innerHeight;
      renderer.setSize(width, height);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };
    window.addEventListener("resize", handleResize);

    // ---- Cleanup: dispose GPU resources ----
    return () => {
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("resize", handleResize);
      cancelAnimationFrame(animationFrameId);
      if (mountRef.current && renderer.domElement.parentNode === mountRef.current) {
        mountRef.current.removeChild(renderer.domElement);
      }
      geometry.dispose();
      material.dispose();
      renderer.dispose();
    };
  }, []);

  return (
    <div className="fixed inset-0 bg-[#0c0c1d] z-0 pointer-events-none">
      <div ref={mountRef} className="w-full h-full" />
    </div>
  );
};

// ---------------------------------------------------------------------------
// 404 Page
// ---------------------------------------------------------------------------
const NotFound: React.FC = () => {
  const location = useLocation();

  useEffect(() => {
    console.error("404 Error: User attempted to access non-existent route:", location.pathname);
  }, [location.pathname]);

  return (
    <div className="min-h-screen bg-[#0c0c1d] relative font-jakarta overflow-hidden flex items-center justify-center">
      <BlackHole />

      {/* UI overlay */}
      <div className="relative z-10 text-center px-6 max-w-2xl mx-auto flex flex-col items-center">
        {/* Massive subtle background 404 */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-[15rem] font-black text-corp-violet-white/[0.02] pointer-events-none select-none tracking-tighter">
          404
        </div>

        {/* Vee logo — sits 150px above "Ooops" */}
        <img
          src="/lovable-uploads/Vee_logo-invert.svg"
          alt="Vee"
          className="h-10 w-auto drop-shadow-card"
          style={{ marginBottom: '150px' }}
        />

        <h1 className="text-4xl md:text-5xl font-extrabold text-corp-violet-white tracking-tight mb-4 drop-shadow-card">
          Ooops.
        </h1>
        <p className="text-xl md:text-2xl text-[#C7C7DF] font-medium mb-12 drop-shadow-card">
          You appear to be in a black hole.
        </p>

        <Link
          to="/"
          className="group relative inline-flex items-center justify-center px-8 py-4 font-bold text-corp-violet-white transition-all duration-300 bg-transparent border border-white/20 rounded-none overflow-hidden hover:border-white/60 focus:outline-none focus:ring-2 focus:ring-[#0D4BA8] focus:ring-offset-2 focus:ring-offset-[#0c0c1d]"
        >
          <span className="absolute inset-0 w-full h-full -mt-1 rounded-ds-8 opacity-30 bg-gradient-to-b from-transparent via-transparent to-black" />
          <span className="absolute top-0 left-0 w-full h-full bg-white opacity-0 transition-opacity duration-300 group-hover:opacity-10" />
          <span className="relative flex items-center tracking-widest uppercase text-sm">
            Escape Gravity
            <svg
              className="w-4 h-4 ml-3 transition-transform duration-300 transform group-hover:translate-x-1"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
            </svg>
          </span>
        </Link>
      </div>
    </div>
  );
};

export default NotFound;
