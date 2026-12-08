import { useRef, useEffect } from 'react';
import * as THREE from 'three';

/**
 * DataLandscape — 180×180 undulating terrain grid.
 * Sine-wave layers create rolling, organic topography that scrolls toward the camera.
 * Mouse proximity spikes data points upward and flares them white → hot-pink.
 * Renders into an absolute-positioned canvas that fills its parent section.
 */
const DataLandscape = () => {
  const mountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!mountRef.current) return;

    const w = mountRef.current.clientWidth;
    const h = mountRef.current.clientHeight;

    // ── Scene / Camera / Renderer ──────────────────────────────────────────
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(60, w / h, 0.1, 1000);
    camera.position.set(0, 12, 25);
    camera.lookAt(0, -2, 0);

    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    mountRef.current.appendChild(renderer.domElement);

    // ── Config ─────────────────────────────────────────────────────────────
    const gridX   = 180;
    const gridZ   = 180;
    const count   = gridX * gridZ;
    const spacing = 0.6;

    const colorValley        = new THREE.Color('#0c0c1d');
    const colorSlope         = new THREE.Color('#594CE8');
    const colorPeak          = new THREE.Color('#0D4BA8');
    const colorDiscovery     = new THREE.Color('#ffffff');
    const colorDiscoveryTail = new THREE.Color('#c9201d');

    // ── Geometry ───────────────────────────────────────────────────────────
    const positions = new Float32Array(count * 3);
    const colors    = new Float32Array(count * 3);
    const baseXZ: { x: number; z: number }[] = [];

    let idx = 0;
    for (let z = 0; z < gridZ; z++) {
      for (let x = 0; x < gridX; x++) {
        const posX = (x - gridX / 2) * spacing;
        const posZ = (z - gridZ / 2) * spacing;
        baseXZ.push({ x: posX, z: posZ });
        positions[idx * 3]     = posX;
        positions[idx * 3 + 1] = 0;
        positions[idx * 3 + 2] = posZ;
        idx++;
      }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color',    new THREE.BufferAttribute(colors,    3));

    const material = new THREE.PointsMaterial({
      size:         0.08,
      vertexColors: true,
      transparent:  true,
      opacity:      0.9,
      blending:     THREE.AdditiveBlending,
      depthWrite:   false,
    });

    const landscapeMesh = new THREE.Points(geometry, material);
    scene.add(landscapeMesh);

    // ── Interaction ────────────────────────────────────────────────────────
    const raycaster    = new THREE.Raycaster();
    const mouse        = new THREE.Vector2(999, 999);
    const groundPlane  = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const cursorTarget = new THREE.Vector3(999, 0, 999);

    const onMouseMove = (e: MouseEvent) => {
      mouse.x =  (e.clientX / window.innerWidth)  * 2 - 1;
      mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;
    };
    window.addEventListener('mousemove', onMouseMove);

    // ── Animation ──────────────────────────────────────────────────────────
    let animationFrameId: number;
    let time = 0;

    const animate = () => {
      animationFrameId = requestAnimationFrame(animate);
      time += 0.015;

      raycaster.setFromCamera(mouse, camera);
      raycaster.ray.intersectPlane(groundPlane, cursorTarget);

      const posArray = geometry.attributes.position.array as Float32Array;
      const colArray = geometry.attributes.color.array    as Float32Array;

      for (let j = 0; j < count; j++) {
        const j3 = j * 3;
        const x  = baseXZ[j].x;
        const z  = baseXZ[j].z;

        // Layered sine waves — roll toward camera
        let y = Math.sin(x * 0.2 + time * 0.5) * 1.0;
        y    += Math.cos(z * 0.15 - time)        * 1.5;
        y    += Math.sin((x * 0.1 + z * 0.1) * 0.8 - time * 1.2) * 0.8;

        // Mouse discovery
        const dx = x - cursorTarget.x;
        const dz = z - cursorTarget.z;
        const distToCursor = Math.sqrt(dx * dx + dz * dz);

        let interactionLift      = 0;
        let interactionIntensity = 0;
        const interactionRadius  = 4.5;

        if (distToCursor < interactionRadius) {
          interactionIntensity = Math.pow(1 - distToCursor / interactionRadius, 2);
          interactionLift      = interactionIntensity * 4.0;
        }

        posArray[j3 + 1] = y + interactionLift;

        // Colour by height
        const targetColor = new THREE.Color();
        if (y < -0.5) {
          targetColor.lerpColors(colorValley, colorSlope, Math.max(0, (y + 3) / 2.5));
        } else {
          targetColor.lerpColors(colorSlope, colorPeak, Math.min(1, (y + 0.5) / 3.0));
        }

        // Discovery override
        if (interactionIntensity > 0) {
          const highlightColor = new THREE.Color().lerpColors(colorDiscoveryTail, colorDiscovery, interactionIntensity);
          targetColor.lerp(highlightColor, Math.min(1, interactionIntensity * 1.2));
        }

        colArray[j3]     = targetColor.r;
        colArray[j3 + 1] = targetColor.g;
        colArray[j3 + 2] = targetColor.b;
      }

      geometry.attributes.position.needsUpdate = true;
      geometry.attributes.color.needsUpdate    = true;

      // Subtle camera drift
      camera.position.x += (mouse.x * 3       - camera.position.x) * 0.05;
      camera.position.y += (12 + mouse.y * 2  - camera.position.y) * 0.05;
      camera.lookAt(0, -2, 0);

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

  return (
    <div className="absolute inset-0 w-full h-full pointer-events-none">
      <div ref={mountRef} className="w-full h-full" />
      {/* Fade terrain out at bottom and top edges */}
      <div className="absolute inset-0 bg-gradient-to-t from-[#10141A] via-transparent to-transparent opacity-80 pointer-events-none" />
      <div className="absolute inset-0 bg-gradient-to-b from-[#10141A] via-transparent to-transparent opacity-50 pointer-events-none" />
    </div>
  );
};

export default DataLandscape;
