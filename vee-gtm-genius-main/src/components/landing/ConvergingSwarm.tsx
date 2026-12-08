import { useRef, useEffect } from 'react';
import * as THREE from 'three';

/**
 * ConvergingSwarm — 40,000-particle chaos-to-order animation.
 * Starts as a scattered purple/pink cloud; converges to a Fibonacci sphere as the
 * user scrolls. Mouse parallax shifts the camera gently.
 * Renders into an absolute-positioned canvas that fills its parent section.
 */
const ConvergingSwarm = () => {
  const mountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!mountRef.current) return;

    const w = mountRef.current.clientWidth;
    const h = mountRef.current.clientHeight;

    // ── Scene / Camera / Renderer ──────────────────────────────────────────
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(55, w / h, 0.1, 1000);
    camera.position.set(0, 0, 16);

    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    mountRef.current.appendChild(renderer.domElement);

    // ── Config ─────────────────────────────────────────────────────────────
    const count        = 40000;
    const orderedRadius = 5;
    const chaosSpread  = 35;

    const chaosColor     = new THREE.Color('#594CE8');
    const chaosHighlight = new THREE.Color('#c9201d');
    const orderCore      = new THREE.Color('#ffffff');
    const orderPrimary   = new THREE.Color('#c9201d');
    const orderSecondary = new THREE.Color('#594CE8');

    const chaosPositions   = new Float32Array(count * 3);
    const orderPositions   = new Float32Array(count * 3);
    const currentPositions = new Float32Array(count * 3);
    const chaosColors      = new Float32Array(count * 3);
    const orderColors      = new Float32Array(count * 3);
    const currentColors    = new Float32Array(count * 3);
    const randomDrifts: { x: number; y: number; z: number }[] = [];

    const phi = Math.PI * (3 - Math.sqrt(5)); // golden angle

    for (let i = 0; i < count; i++) {
      const i3 = i * 3;

      // Chaos: random sphere
      const rChaos    = chaosSpread * Math.cbrt(Math.random());
      const tChaos    = Math.random() * 2 * Math.PI;
      const pChaos    = Math.acos(2 * Math.random() - 1);
      chaosPositions[i3]     = rChaos * Math.sin(pChaos) * Math.cos(tChaos);
      chaosPositions[i3 + 1] = rChaos * Math.sin(pChaos) * Math.sin(tChaos);
      chaosPositions[i3 + 2] = rChaos * Math.cos(pChaos);

      const cColor = Math.random() > 0.8 ? chaosHighlight : chaosColor;
      chaosColors[i3]     = cColor.r;
      chaosColors[i3 + 1] = cColor.g;
      chaosColors[i3 + 2] = cColor.b;

      randomDrifts.push({
        x: (Math.random() - 0.5) * 0.02,
        y: (Math.random() - 0.5) * 0.02,
        z: (Math.random() - 0.5) * 0.02,
      });

      // Order: Fibonacci sphere
      const yOrd     = 1 - (i / (count - 1)) * 2;
      const rAtY     = Math.sqrt(1 - yOrd * yOrd);
      const tOrd     = phi * i;
      const shell    = 1.0 + Math.random() * 0.5;

      orderPositions[i3]     = Math.cos(tOrd) * rAtY * orderedRadius * shell;
      orderPositions[i3 + 1] = yOrd * orderedRadius * shell;
      orderPositions[i3 + 2] = Math.sin(tOrd) * rAtY * orderedRadius * shell;

      const oColor  = new THREE.Color();
      const cRoll   = Math.random();
      if (shell < 1.1)       oColor.copy(orderCore);
      else if (cRoll < 0.7)  oColor.copy(orderPrimary);
      else                   oColor.copy(orderSecondary);

      orderColors[i3]     = oColor.r;
      orderColors[i3 + 1] = oColor.g;
      orderColors[i3 + 2] = oColor.b;

      // Init as chaos
      currentPositions[i3]     = chaosPositions[i3];
      currentPositions[i3 + 1] = chaosPositions[i3 + 1];
      currentPositions[i3 + 2] = chaosPositions[i3 + 2];
      currentColors[i3]         = chaosColors[i3];
      currentColors[i3 + 1]     = chaosColors[i3 + 1];
      currentColors[i3 + 2]     = chaosColors[i3 + 2];
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(currentPositions, 3));
    geometry.setAttribute('color',    new THREE.BufferAttribute(currentColors,    3));

    const material = new THREE.PointsMaterial({
      size:         0.055,
      vertexColors: true,
      transparent:  true,
      opacity:      0.8,
      blending:     THREE.AdditiveBlending,
      depthWrite:   false,
    });

    const swarmMesh = new THREE.Points(geometry, material);
    scene.add(swarmMesh);

    // ── Scroll tracking ────────────────────────────────────────────────────
    let targetScrollProgress  = 0;
    let currentScrollProgress = 0;

    const onScroll = () => {
      const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
      targetScrollProgress = Math.max(0, Math.min(1, window.scrollY / maxScroll));
    };
    window.addEventListener('scroll', onScroll);

    let mouseX = 0;
    let mouseY = 0;
    const onMouseMove = (e: MouseEvent) => {
      mouseX =  (e.clientX / window.innerWidth)  * 2 - 1;
      mouseY = -(e.clientY / window.innerHeight) * 2 + 1;
    };
    window.addEventListener('mousemove', onMouseMove);

    // ── Animation ──────────────────────────────────────────────────────────
    let animationFrameId: number;

    const animate = () => {
      animationFrameId = requestAnimationFrame(animate);

      currentScrollProgress += (targetScrollProgress - currentScrollProgress) * 0.05;

      const speed = 0.001 + currentScrollProgress * 0.003;
      swarmMesh.rotation.y += speed;
      swarmMesh.rotation.z += speed * 0.5;

      const positions = geometry.attributes.position.array as Float32Array;
      const colors    = geometry.attributes.color.array    as Float32Array;

      for (let i = 0; i < count; i++) {
        const i3 = i * 3;

        chaosPositions[i3]     += randomDrifts[i].x;
        chaosPositions[i3 + 1] += randomDrifts[i].y;
        chaosPositions[i3 + 2] += randomDrifts[i].z;

        if (Math.abs(chaosPositions[i3])     > chaosSpread) randomDrifts[i].x *= -1;
        if (Math.abs(chaosPositions[i3 + 1]) > chaosSpread) randomDrifts[i].y *= -1;
        if (Math.abs(chaosPositions[i3 + 2]) > chaosSpread) randomDrifts[i].z *= -1;

        const t = currentScrollProgress;
        const easeT = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

        positions[i3]     = chaosPositions[i3]     + (orderPositions[i3]     - chaosPositions[i3])     * easeT;
        positions[i3 + 1] = chaosPositions[i3 + 1] + (orderPositions[i3 + 1] - chaosPositions[i3 + 1]) * easeT;
        positions[i3 + 2] = chaosPositions[i3 + 2] + (orderPositions[i3 + 2] - chaosPositions[i3 + 2]) * easeT;

        colors[i3]     = chaosColors[i3]     + (orderColors[i3]     - chaosColors[i3])     * easeT;
        colors[i3 + 1] = chaosColors[i3 + 1] + (orderColors[i3 + 1] - chaosColors[i3 + 1]) * easeT;
        colors[i3 + 2] = chaosColors[i3 + 2] + (orderColors[i3 + 2] - chaosColors[i3 + 2]) * easeT;
      }

      geometry.attributes.position.needsUpdate = true;
      geometry.attributes.color.needsUpdate    = true;

      camera.position.x += (mouseX * 2 - camera.position.x) * 0.02;
      camera.position.y += (mouseY * 2 - camera.position.y) * 0.02;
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
    handleResize();

    // ── Cleanup ────────────────────────────────────────────────────────────
    return () => {
      window.removeEventListener('scroll', onScroll);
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

  return <div ref={mountRef} className="absolute inset-0 w-full h-full pointer-events-none" />;
};

export default ConvergingSwarm;
