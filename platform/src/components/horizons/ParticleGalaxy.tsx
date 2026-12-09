import { useRef, useEffect } from 'react';
import * as THREE from 'three';

/**
 * ParticleGalaxy — 50,000-particle Three.js spiral galaxy
 * Renders into an absolute-positioned canvas that fills its parent.
 * Mouse movement creates gentle camera parallax.
 */
const ParticleGalaxy = () => {
  const mountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!mountRef.current) return;

    const w = mountRef.current.clientWidth;
    const h = mountRef.current.clientHeight;

    // ── Scene / Camera / Renderer ──────────────────────────────────────────
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(50, w / h, 0.1, 1000);
    camera.position.set(0, 3, 8);

    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    mountRef.current.appendChild(renderer.domElement);

    // ── Galaxy config ──────────────────────────────────────────────────────
    const count           = 50000;
    const radius          = 7;
    const branches        = 5;
    const spin            = 1.2;
    const randomness      = 0.25;
    const randomnessPower = 3;

    const coreColor      = new THREE.Color('#ffffff');
    const lavenderColor  = new THREE.Color('#E1DBFF');
    const lilacColor     = new THREE.Color('#594CE8');
    const darkPurpleColor = new THREE.Color('#323052');
    const darkEdgeColor  = new THREE.Color('#0c0c1d');
    const electricBlue   = new THREE.Color('#0D4BA8');
    const neonOrange     = new THREE.Color('#594CE8');

    const positions = new Float32Array(count * 3);
    const colors    = new Float32Array(count * 3);

    for (let i = 0; i < count; i++) {
      const i3           = i * 3;
      const radiusPoint  = Math.random() * radius;
      const spinAngle    = radiusPoint * spin;
      const branchAngle  = ((i % branches) / branches) * Math.PI * 2;

      const randomX = Math.pow(Math.random(), randomnessPower) * (Math.random() < 0.5 ? 1 : -1) * randomness * radiusPoint;
      const randomZ = Math.pow(Math.random(), randomnessPower) * (Math.random() < 0.5 ? 1 : -1) * randomness * radiusPoint;

      const distanceRatio = radiusPoint / radius;
      const coreBulge     = Math.exp(-Math.pow(distanceRatio * 5, 2)) * 2.5;
      const isHalo        = Math.random() > 0.95;
      const ySpread       = isHalo ? 3.0 : (0.1 + coreBulge);
      const y             = (Math.random() - 0.5) * ySpread;

      positions[i3]     = Math.cos(branchAngle + spinAngle) * radiusPoint + randomX;
      positions[i3 + 1] = y;
      positions[i3 + 2] = Math.sin(branchAngle + spinAngle) * radiusPoint + randomZ;

      // Colour mapping
      const finalColor = new THREE.Color();

      if (distanceRatio < 0.12) {
        finalColor.lerpColors(coreColor, lavenderColor, distanceRatio / 0.12);
      } else {
        const armProgress = Math.min((distanceRatio - 0.12) / 0.88, 1);
        const threadRoll  = Math.random();
        const threadColor = new THREE.Color();

        if      (threadRoll < 0.05) threadColor.copy(coreColor);
        else if (threadRoll < 0.09) threadColor.copy(electricBlue);
        else if (threadRoll < 0.13) threadColor.copy(neonOrange);
        else if (threadRoll < 0.25) threadColor.copy(lavenderColor);
        else if (threadRoll < 0.60) threadColor.copy(lilacColor);
        else                        threadColor.copy(darkPurpleColor);

        finalColor.lerpColors(threadColor, darkEdgeColor, Math.pow(armProgress, 2.0));
      }

      colors[i3]     = finalColor.r;
      colors[i3 + 1] = finalColor.g;
      colors[i3 + 2] = finalColor.b;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color',    new THREE.BufferAttribute(colors,    3));

    const material = new THREE.PointsMaterial({
      size:         0.035,
      vertexColors: true,
      depthWrite:   false,
      blending:     THREE.AdditiveBlending,
      transparent:  true,
      opacity:      0.8,
    });

    const points = new THREE.Points(geometry, material);
    scene.add(points);

    // ── Animation ──────────────────────────────────────────────────────────
    let animationFrameId: number;
    let mouseX = 0;
    let mouseY = 0;

    const onMouseMove = (e: MouseEvent) => {
      mouseX =  (e.clientX / window.innerWidth)  * 2 - 1;
      mouseY = -(e.clientY / window.innerHeight) * 2 + 1;
    };
    window.addEventListener('mousemove', onMouseMove);

    const animate = () => {
      animationFrameId = requestAnimationFrame(animate);

      points.rotation.y -= 0.0015;

      const targetX = mouseX * 4;
      const targetY = 3 + mouseY * 3;

      camera.position.x += (targetX - camera.position.x) * 0.03;
      camera.position.y += (targetY - camera.position.y) * 0.03;
      camera.lookAt(0, 0, 0);

      renderer.render(scene, camera);
    };
    animate();

    // ── Resize ─────────────────────────────────────────────────────────────
    const handleResize = () => {
      if (!mountRef.current) return;
      const width  = mountRef.current.clientWidth;
      const height = mountRef.current.clientHeight;
      renderer.setSize(width, height);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };
    window.addEventListener('resize', handleResize);

    // ── Cleanup ────────────────────────────────────────────────────────────
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('resize', handleResize);
      cancelAnimationFrame(animationFrameId);
      if (mountRef.current && renderer.domElement.parentNode === mountRef.current) {
        mountRef.current.removeChild(renderer.domElement);
      }
      geometry.dispose();
      material.dispose();
      renderer.dispose();
    };
  }, []);

  return <div ref={mountRef} className="absolute inset-0 w-full h-full" />;
};

export default ParticleGalaxy;
